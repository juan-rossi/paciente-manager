import { cache } from "react";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { ESPECIALIDAD_VALUES, type Especialidad } from "@/lib/especialidad";
import type { TituloCortesia } from "@/lib/titulo-cortesia";
import { distanciaKm } from "@/lib/geo";
import { esActivo, esDestacadoEnDirectorio } from "@/lib/plan";
import { fotoDoctorPath } from "@/lib/site-url";
import { formatDateParamBA } from "@/lib/timezone";
import { getDisponibilidadPublica } from "@/lib/public-booking";
import { SIN_SANCION } from "@/lib/sanciones";
import { getTeleconsultaDelMedico } from "@/lib/teleconsulta-medico";
import { senaPublicaDe, type ConfigSena } from "@/lib/sena-reserva";

const doctorPublicoSelect = {
  id: true,
  publicSlug: true,
  tituloCortesia: true,
  nombre: true,
  apellido: true,
  especialidad: true,
  ciudad: true,
  // Siempre la versión ya moderada, nunca lo último que cargó el médico
  // (ver `src/lib/moderacion.ts`).
  biografiaPublica: true,
  reservaPublicaHabilitada: true,
} as const;

// La reserva online solo se ofrece si el médico tiene la cuenta activa
// (bonificado, trial o plan vigente, ver `esActivo`), aunque su agenda esté
// configurada como pública. Se calcula en cada consulta, nunca se guarda.
const cuentaSelect = { trialEndsAt: true, planEndsAt: true, bonificado: true } as const;

// La foto se guarda como data URL en la fila; hacia afuera solo sale la ruta
// que la sirve como imagen real (cacheable e indexable), nunca el base64.
function fotoUrlDe(slug: string | null, tieneFoto: boolean): string | null {
  return slug && tieneFoto ? fotoDoctorPath(slug) : null;
}

// Qué médicos tienen foto pública, sin traer la foto (base64, cientos de KB
// cada una): antes el listado del directorio se traía la de TODOS los médicos
// públicos en cada visita solo para saber si había una.
async function idsConFotoPublica(ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const rows = await prisma.user.findMany({
    where: { id: { in: ids }, fotoPublicaBase64: { not: null } },
    select: { id: true },
  });
  return new Set(rows.map((r) => r.id));
}

function pickDoctorPublico(row: {
  id: string;
  publicSlug: string | null;
  tituloCortesia: TituloCortesia | null;
  nombre: string;
  apellido: string;
  especialidad: Especialidad | null;
  ciudad: string | null;
  biografiaPublica: string | null;
  tieneFoto: boolean;
  reservaPublicaHabilitada: boolean;
  destacado: boolean;
  prepagas: { prepaga: { nombre: string } }[];
}): Omit<DoctorPublico, "distanciaKm" | "ciudades" | "lugarIdMasCercano" | "proximoTurno"> {
  return {
    id: row.id,
    publicSlug: row.publicSlug,
    tituloCortesia: row.tituloCortesia,
    nombre: row.nombre,
    apellido: row.apellido,
    especialidad: row.especialidad,
    ciudad: row.ciudad,
    biografia: row.biografiaPublica,
    fotoUrl: fotoUrlDe(row.publicSlug, row.tieneFoto),
    reservaPublicaHabilitada: row.reservaPublicaHabilitada,
    destacado: row.destacado,
    prepagas: row.destacado ? row.prepagas.map(({ prepaga }) => prepaga.nombre) : [],
  };
}

export type DoctorPublico = {
  id: string;
  publicSlug: string | null;
  tituloCortesia: TituloCortesia | null;
  nombre: string;
  apellido: string;
  especialidad: Especialidad | null;
  // La ciudad "relevante" para mostrar: la del punto que matcheó una
  // búsqueda por ubicación, o la del perfil si no hay búsqueda activa.
  ciudad: string | null;
  // Todas las ciudades distintas donde atiende (perfil + lugares con
  // `ciudad` cargada) -- sin una búsqueda por ubicación activa, la tarjeta
  // las muestra todas en vez de solo la del perfil, para que un médico que
  // atiende en más de una ciudad no parezca que solo atiende en una.
  ciudades: string[];
  biografia: string | null;
  fotoUrl: string | null;
  reservaPublicaHabilitada: boolean;
  // Beneficio de Premium, solo para bonificados o médicos que ya pagan (el
  // trial no cuenta, ver `esDestacadoEnDirectorio`): gana lugares en el listado (ver
  // `getDoctoresPublicos`) y su tarjeta sale ampliada, con el badge
  // "Destacado" (ver DoctorCard).
  destacado: boolean;
  // Coberturas que acepta y primer horario libre de su agenda pública (ISO) --
  // solo se calculan para los destacados, que son los únicos cuya tarjeta los
  // muestra: para el resto quedan en `[]` / `null`.
  prepagas: string[];
  proximoTurno: string | null;
  distanciaKm: number | null;
  // El `LugarDeTrabajo` que matcheó la búsqueda por ubicación (`null` si
  // matcheó por el perfil, o si no hubo búsqueda activa) -- se propaga como
  // query param al link "Ver perfil" (ver DoctorCard) para que el
  // calendario de reserva pública arranque con ese lugar destacado.
  lugarIdMasCercano: string | null;
};

function ciudadesDe(doctor: { ciudad: string | null; lugaresDeTrabajo: { ciudad: string | null }[] }): string[] {
  const ciudades = new Set<string>();
  if (doctor.ciudad) ciudades.add(doctor.ciudad);
  for (const lugar of doctor.lugaresDeTrabajo) {
    if (lugar.ciudad) ciudades.add(lugar.ciudad);
  }
  return [...ciudades];
}

// Radio máximo para considerar un médico "de la zona" al buscar por ciudad --
// sin este corte, una búsqueda sin resultados cercanos terminaba mostrando
// igual al médico menos lejano del país entero (p.ej. a 800km), lo cual
// confunde más de lo que ayuda. Cubre una ciudad más su área metropolitana;
// por fuera de eso, mejor no mostrar nada que mostrar algo irrelevante.
const RADIO_MAXIMO_KM = 50;

// Al buscar por ciudad, la distancia de un destacado cuenta por este factor
// para ordenar: un Premium a 3 km compite como si estuviera a 1,5 km (le gana
// a un Básico a 2 km, no a uno a 800 m). El radio máximo se aplica siempre
// sobre la distancia real, y la tarjeta muestra la real.
const FACTOR_DISTANCIA_DESTACADO = 0.5;

type Punto = { latitud: number; longitud: number; ciudad: string | null; lugarId: string | null };

function tienePunto(p: {
  latitud: number | null;
  longitud: number | null;
  ciudad: string | null;
  lugarId: string | null;
}): p is Punto {
  return p.latitud != null && p.longitud != null;
}

// Listado del directorio -- solo médicos que habilitaron "Perfil público" en
// Mi Perfil, y solo los que ya tienen `publicSlug` (se genera al activar el
// toggle, ver `src/app/api/perfil/route.ts`).
//
// Cuando se busca por ciudad (lat/lng de la ciudad elegida en el
// autocompletado, ver `CiudadAutocomplete`), el filtro no es un match exacto
// de texto: se ordena por distancia real, se descartan los que quedan a más
// de `RADIO_MAXIMO_KM`, y se excluyen los médicos sin ningún punto ubicable.
// Un médico puede atender en varios `LugarDeTrabajo` además de la dirección
// de su perfil (potencialmente en ciudades distintas) -- la distancia que
// cuenta es la del punto más cercano de TODOS los que tiene, no solo la de
// su perfil, así que la búsqueda no filtra por `User.latitud`/`longitud` en
// la query: trae todos los candidatos y calcula en memoria contra el
// conjunto {perfil, lugares activos}. Sin ciudad, se listan todos
// alfabéticamente.
//
// Los destacados (Premium bonificado o pago vigente) ganan lugares: con búsqueda por ciudad,
// por `FACTOR_DISTANCIA_DESTACADO`; sin búsqueda, van todos primero, en un
// orden que rota cada día (ver `rotacionDelDia`) para que el alfabético no
// favorezca siempre al mismo.
//
// Antes que todo eso pesa `prioridadDirectorio` (mayor primero), que se carga a
// mano desde la ficha del médico en /admin. Solo reordena: el filtro por
// especialidad y el radio máximo se aplican igual.
export async function getDoctoresPublicos(filtros: {
  especialidad?: string;
  lat?: number;
  lng?: number;
}): Promise<DoctorPublico[]> {
  const buscandoPorUbicacion = filtros.lat != null && filtros.lng != null;

  const candidatos = await prisma.user.findMany({
    where: {
      role: "DOCTOR",
      perfilPublico: true,
      perfilPublicadoAt: { not: null },
      publicSlug: { not: null },
      ...SIN_SANCION,
      // Sin prácticas visibles no hay dirección ni teléfono para mostrar, así
      // que el perfil no se publica aunque tenga el toggle activo (ver la
      // alerta en "Información pública" de Mi perfil).
      lugaresDeTrabajo: { some: { deletedAt: null, perfilVisible: true } },
      ...(filtros.especialidad ? { especialidad: filtros.especialidad as Especialidad } : {}),
    },
    select: {
      ...doctorPublicoSelect,
      ...cuentaSelect,
      plan: true,
      prioridadDirectorio: true,
      slotDurationMinutes: true,
      reservaPublicaSemanas: true,
      prepagas: {
        select: { prepaga: { select: { nombre: true } } },
        orderBy: { prepaga: { nombre: "asc" } },
      },
      latitud: true,
      longitud: true,
      lugaresDeTrabajo: {
        where: { deletedAt: null },
        select: {
          id: true,
          latitud: true,
          longitud: true,
          ciudad: true,
          perfilVisible: true,
          reservaPublicaHabilitada: true,
        },
      },
    },
    orderBy: { apellido: "asc" },
  });
  const conFoto = await idsConFotoPublica(candidatos.map((d) => d.id));

  // Solo cuentan los lugares que el médico eligió mostrar: ciudades, distancia
  // y "Reserva online" salen de ahí, nunca de un lugar oculto. La ubicación
  // del perfil (`User.latitud`/`ciudad`, legado) se descarta si hay algún
  // lugar oculto, porque podría ser justo la de ese lugar.
  const doctores = candidatos.map((doctor) => {
    const visibles = doctor.lugaresDeTrabajo.filter((l) => l.perfilVisible);
    const activo = esActivo(doctor);
    return {
      ...doctor,
      lugaresDeTrabajo: visibles,
      ciudad: visibles.length === doctor.lugaresDeTrabajo.length ? doctor.ciudad : null,
      latitud: visibles.length === doctor.lugaresDeTrabajo.length ? doctor.latitud : null,
      longitud: visibles.length === doctor.lugaresDeTrabajo.length ? doctor.longitud : null,
      reservaPublicaHabilitada:
        activo &&
        doctor.reservaPublicaHabilitada &&
        visibles.some((l) => l.reservaPublicaHabilitada),
      destacado: esDestacadoEnDirectorio(doctor),
      tieneFoto: conFoto.has(doctor.id),
    };
  });

  const agendaPorId = new Map(candidatos.map((d) => [d.id, d]));
  // Prioridad manual cargada desde /admin (ver `prioridadDirectorio` en el
  // schema): primer criterio de orden en los dos modos. Queda fuera de
  // `DoctorPublico` para que no viaje al cliente.
  const prioridadPorId = new Map(candidatos.map((d) => [d.id, d.prioridadDirectorio]));
  const porPrioridad = (a: { id: string }, b: { id: string }) =>
    (prioridadPorId.get(b.id) ?? 0) - (prioridadPorId.get(a.id) ?? 0);
  return conProximoTurno(ordenar(), agendaPorId);

  function ordenar(): Omit<DoctorPublico, "proximoTurno">[] {
    if (!buscandoPorUbicacion) {
      const hoy = formatDateParamBA(new Date());
      // `sort` es estable: a igual prioridad, los no destacados quedan en el
      // orden por apellido de la query.
      return doctores
        .map((doctor) => ({
          ...pickDoctorPublico(doctor),
          ciudades: ciudadesDe(doctor),
          distanciaKm: null,
          lugarIdMasCercano: null,
        }))
        .sort(
          (a, b) =>
            porPrioridad(a, b) ||
            Number(b.destacado) - Number(a.destacado) ||
            (a.destacado ? rotacionDelDia(a.id, hoy) - rotacionDelDia(b.id, hoy) : 0)
        );
    }

    return doctores
      .map((doctor) => {
        const ciudades = ciudadesDe(doctor);
        const puntos = [
          { latitud: doctor.latitud, longitud: doctor.longitud, ciudad: doctor.ciudad, lugarId: null as string | null },
          ...doctor.lugaresDeTrabajo.map((l) => ({
            latitud: l.latitud,
            longitud: l.longitud,
            ciudad: l.ciudad,
            lugarId: l.id as string | null,
          })),
        ].filter(tienePunto);

        if (puntos.length === 0) {
          return { ...pickDoctorPublico(doctor), ciudades, distanciaKm: null, lugarIdMasCercano: null };
        }

        // La ciudad que se muestra es la del punto que efectivamente matcheó
        // (perfil o alguno de los lugares), no siempre la del perfil -- si no,
        // un médico que aparece por un consultorio en otra ciudad mostraría
        // "Bariloche · a 0 m" al buscar en Buenos Aires, lo cual es
        // contradictorio. `lugarId` viaja junto para poder destacar ese mismo
        // lugar en el calendario de reserva del perfil (ver DoctorCard).
        const masCercano = puntos
          .map((p) => ({
            ciudad: p.ciudad,
            lugarId: p.lugarId,
            distanciaKm: distanciaKm(filtros.lat!, filtros.lng!, p.latitud, p.longitud),
          }))
          .reduce((min, p) => (p.distanciaKm < min.distanciaKm ? p : min));

        return {
          ...pickDoctorPublico(doctor),
          // Ojo: NO cae a `doctor.ciudad` si el punto que matcheó no tiene su
          // propia ciudad cargada -- eso mezclaría la ciudad de un lugar con
          // la distancia de otro (ej. un lugar en San Luis sin `ciudad`
          // cargada mostrando "Corrientes", la ciudad del perfil, a pesar de
          // que la distancia sí es la de San Luis).
          ciudad: masCercano.ciudad,
          ciudades,
          distanciaKm: masCercano.distanciaKm,
          lugarIdMasCercano: masCercano.lugarId,
        };
      })
      .filter(
        (doctor): doctor is Omit<DoctorPublico, "proximoTurno"> & { distanciaKm: number } =>
          doctor.distanciaKm !== null
      )
      .filter((doctor) => doctor.distanciaKm <= RADIO_MAXIMO_KM)
      .sort((a, b) => porPrioridad(a, b) || distanciaParaOrdenar(a) - distanciaParaOrdenar(b));
  }
}

function distanciaParaOrdenar(doctor: { destacado: boolean; distanciaKm: number }): number {
  return doctor.destacado ? doctor.distanciaKm * FACTOR_DISTANCIA_DESTACADO : doctor.distanciaKm;
}

// Orden pseudoaleatorio entre destacados, fijo durante el día (en horario de
// Argentina) y distinto al siguiente: hash FNV-1a de `día:id`. Así el mismo
// paciente ve el mismo orden si recarga, pero ningún Premium queda siempre
// último entre los destacados.
function rotacionDelDia(id: string, dia: string): number {
  let hash = 0x811c9dc5;
  for (const char of `${dia}:${id}`) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

// El "Próximo turno" de la tarjeta sale de la misma disponibilidad que ve el
// paciente en el calendario del perfil (`getDisponibilidadPublica`), así que
// nunca promete un horario que después no se puede reservar. Solo para
// destacados con reserva online, en paralelo.
async function conProximoTurno(
  doctores: Omit<DoctorPublico, "proximoTurno">[],
  agendaPorId: Map<string, { id: string; slotDurationMinutes: number; reservaPublicaSemanas: number }>
): Promise<DoctorPublico[]> {
  return Promise.all(
    doctores.map(async (doctor) => {
      const agenda = agendaPorId.get(doctor.id);
      if (!doctor.destacado || !doctor.reservaPublicaHabilitada || !agenda) {
        return { ...doctor, proximoTurno: null };
      }
      const proximoTurno = await proximoTurnoCacheado(agenda.id, agenda.slotDurationMinutes, agenda.reservaPublicaSemanas);
      return { ...doctor, proximoTurno };
    })
  );
}

// Calcular la disponibilidad de cada destacado son varias consultas por médico,
// en cada visita al directorio: se cachea 60 s por médico (y su agenda), entre
// todos los visitantes y las instancias. Un turno recién reservado puede
// seguir figurando como "próximo" hasta un minuto; el calendario del perfil y
// la reserva consultan la disponibilidad en vivo, así que no se puede reservar
// un horario ocupado.
const proximoTurnoCacheado = unstable_cache(
  async (doctorId: string, slotDurationMinutes: number, reservaPublicaSemanas: number): Promise<string | null> => {
    const dias = await getDisponibilidadPublica({ id: doctorId, slotDurationMinutes, reservaPublicaSemanas });
    return dias.find((d) => d.horarios.length > 0)?.horarios[0]?.inicio ?? null;
  },
  ["directorio-proximo-turno"],
  { revalidate: 60 }
);

// Alcanzable con `perfilPublico: false` si el médico igual habilitó la
// reserva pública -- ese caso no aparece en el listado del directorio (ver
// `getDoctoresPublicos`, que sigue filtrando por `perfilPublico`), pero el
// link directo a su agenda (compartido a mano, no descubierto navegando)
// tiene que seguir funcionando. El componente oculta la sección "Sobre mí"
// en ese caso -- ver `doctor.perfilPublico` en la página.
export async function getDoctorPublicoPorSlug(slug: string) {
  const doctor = await prisma.user.findFirst({
    where: {
      role: "DOCTOR",
      publicSlug: slug,
      OR: [{ perfilPublico: true, perfilPublicadoAt: { not: null } }, { reservaPublicaHabilitada: true }],
      ...SIN_SANCION,
    },
    select: {
      ...doctorPublicoSelect,
      ...cuentaSelect,
      perfilPublico: true,
      perfilPublicadoAt: true,
      montoConsultaParticular: true,
      montoConsultaVisible: true,
      senaHabilitada: true,
      senaPorcentaje: true,
      senaSoloParticulares: true,
      senaDevolucionHoras: true,
      aliasCobro: true,
      titularCobro: true,
      whatsappComunidadUrl: true,
      instagramUrl: true,
      facebookUrl: true,
      tiktokUrl: true,
      youtubeUrl: true,
      atencionTipo: true,
      nombreConsultorio: true,
      telefono: true,
      direccion: true,
      prepagas: {
        select: { aceptaTeleconsulta: true, prepaga: { select: { id: true, nombre: true, nombreCompleto: true } } },
        orderBy: { prepaga: { nombre: "asc" } },
      },
      lugaresDeTrabajo: {
        where: { deletedAt: null },
        select: {
          id: true,
          tipo: true,
          nombre: true,
          ciudad: true,
          direccion: true,
          telefono: true,
          publicSlug: true,
          perfilVisible: true,
          reservaPublicaHabilitada: true,
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!doctor) return null;

  // `bonificado` se saca acá también para que nunca llegue a la página pública.
  const { trialEndsAt, planEndsAt, bonificado, biografiaPublica, perfilPublicadoAt, ...resto } = doctor;
  const activo = esActivo({ trialEndsAt, planEndsAt, bonificado });
  // Perfil prendido pero todavía sin aprobar la primera vez (ver
  // `perfilPublicadoAt`): para la página es como si no fuera público -- solo
  // queda la agenda, si está habilitada.
  resto.perfilPublico = resto.perfilPublico && perfilPublicadoAt !== null;
  // Sin plan activo y sin perfil público, el link directo a la agenda deja de
  // ser un motivo para exponer la página.
  if (!activo && !resto.perfilPublico) return null;
  // El lugar de Teleconsulta solo se muestra si el médico la tiene
  // disponible (plan Premium + Configuración > Teleconsulta).
  if (resto.lugaresDeTrabajo.some((l) => l.tipo === "VIRTUAL")) {
    const teleconsulta = await getTeleconsultaDelMedico(resto.id);
    if (!teleconsulta.lugarVirtual) {
      resto.lugaresDeTrabajo = resto.lugaresDeTrabajo.filter((l) => l.tipo !== "VIRTUAL");
    }
  }
  return {
    ...resto,
    biografia: biografiaPublica,
    fotoUrl: fotoUrlDe(resto.publicSlug, (await idsConFotoPublica([resto.id])).has(resto.id)),
    reservaPublicaHabilitada: resto.reservaPublicaHabilitada && activo,
  };
}

// Especialidades con al menos un perfil publicado (mismo criterio que
// `getDoctoresPublicos`), en el orden de `ESPECIALIDAD_LABELS`. Alimenta los
// links internos del directorio y el sitemap: una página de especialidad
// vacía no se enlaza ni se indexa.
// `cache`: la piden la metadata y la página en el mismo request.
// `unstable_cache`: además se comparte 5 min entre visitantes -- una
// especialidad que gana o pierde su único médico tarda eso en aparecer o
// desaparecer de los links.
export const getEspecialidadesConMedicos = cache(
  unstable_cache(getEspecialidadesConMedicosSinCache, ["directorio-especialidades"], { revalidate: 300 })
);

async function getEspecialidadesConMedicosSinCache(): Promise<
  { especialidad: Especialidad; cantidad: number }[]
> {
  const grupos = await prisma.user.groupBy({
    by: ["especialidad"],
    where: {
      role: "DOCTOR",
      perfilPublico: true,
      perfilPublicadoAt: { not: null },
      publicSlug: { not: null },
      especialidad: { not: null },
      ...SIN_SANCION,
      lugaresDeTrabajo: { some: { deletedAt: null, perfilVisible: true } },
    },
    _count: { _all: true },
  });
  const cantidadPor = new Map(grupos.map((g) => [g.especialidad, g._count._all]));
  return ESPECIALIDAD_VALUES.filter((e) => cantidadPor.has(e)).map((especialidad) => ({
    especialidad,
    cantidad: cantidadPor.get(especialidad)!,
  }));
}

// Slugs de los perfiles que se publican en el sitemap: los mismos que lista
// `getDoctoresPublicos` (perfil público activado y al menos un lugar visible).
export async function getSlugsPerfilesPublicos(): Promise<{ slug: string; publicadoAt: Date }[]> {
  const rows = await prisma.user.findMany({
    where: {
      role: "DOCTOR",
      perfilPublico: true,
      perfilPublicadoAt: { not: null },
      publicSlug: { not: null },
      ...SIN_SANCION,
      lugaresDeTrabajo: { some: { deletedAt: null, perfilVisible: true } },
    },
    select: { publicSlug: true, perfilPublicadoAt: true },
    orderBy: { apellido: "asc" },
  });
  return rows.map((r) => ({ slug: r.publicSlug!, publicadoAt: r.perfilPublicadoAt! }));
}

// Precio de la consulta particular para el perfil público: solo con el perfil
// público prendido y si el médico eligió mostrarlo (arranca oculto). Si pide
// seña al reservar (ver `src/lib/sena-reserva.ts`) se muestra siempre: el
// paciente tiene que saber sobre qué monto se calcula lo que transfiere.
export function montoConsultaPublico(doctor: ConfigSena & {
  perfilPublico: boolean;
  montoConsultaVisible: boolean;
  reservaPublicaHabilitada: boolean;
}): number | null {
  if (doctor.reservaPublicaHabilitada && senaPublicaDe(doctor)) return doctor.montoConsultaParticular;
  return doctor.perfilPublico && doctor.montoConsultaVisible ? doctor.montoConsultaParticular : null;
}
