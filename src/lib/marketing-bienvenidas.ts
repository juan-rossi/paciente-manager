import { prisma } from "@/lib/prisma";
import { SIN_SANCION } from "@/lib/sanciones";
import type { Prisma } from "@/generated/prisma/client";
import { ESPECIALIDAD_LABELS } from "@/lib/especialidad";
import { absoluteUrl } from "@/lib/site-url";
import {
  generoDeTitulo,
  nombreConTitulo,
  type GeneroPlaca,
} from "@/lib/marketing-bienvenidas-texto";

export type EstadoBienvenida = "pendientes" | "publicadas";

export type BienvenidaMedico = {
  id: string;
  nombreCompleto: string;
  especialidad: string;
  ciudades: string[];
  agendaVirtual: boolean;
  // Link al perfil del directorio; null si todavía no figura ahí (perfil no
  // público, esperando moderación o sacado por una sanción).
  url: string | null;
  // Sugerido por el título (Dr./Dra.…); null si el título no lo define.
  generoSugerido: GeneroPlaca | null;
  // Con el que salió la placa; solo en las ya publicadas.
  genero: GeneroPlaca | null;
  altaAt: Date;
  publicadaAt: Date | null;
};

// Médico que no cumple todos los requisitos: no aparece en Pendientes, pero el
// admin puede preparar su placa igual sabiendo qué le falta.
export type MedicoExcluido = BienvenidaMedico & { faltantes: string[] };

// Un médico entra a Bienvenidas cuando ya completó todo lo que lo hace
// presentable en redes: perfil completo (título, nombre, especialidad,
// matrícula), foto, biografía, perfil público y al menos un lugar de atención
// activo con horarios cargados.
const ELEGIBLE: Prisma.UserWhereInput = {
  role: "DOCTOR",
  perfilPublico: true,
  perfilPublicadoAt: { not: null },
  publicSlug: { not: null },
  ...SIN_SANCION,
  tituloCortesia: { not: null },
  especialidad: { not: null },
  nombre: { not: "" },
  apellido: { not: "" },
  nroMatricula: { not: "" },
  // Lo que se publica en redes es lo mismo que el directorio: la versión ya
  // moderada (ver `src/lib/moderacion.ts`).
  fotoPublicaBase64: { not: null },
  biografiaPublica: { not: null },
  lugaresDeTrabajo: { some: { deletedAt: null, bloques: { some: {} } } },
};

const SELECT = {
  id: true,
  nombre: true,
  apellido: true,
  tituloCortesia: true,
  especialidad: true,
  nroMatricula: true,
  biografiaPublica: true,
  perfilPublico: true,
  perfilPublicadoAt: true,
  suspendidoAt: true,
  fueraDelDirectorioAt: true,
  ciudad: true,
  publicSlug: true,
  reservaPublicaHabilitada: true,
  createdAt: true,
  lugaresDeTrabajo: {
    where: { deletedAt: null },
    select: {
      ciudad: true,
      perfilVisible: true,
      reservaPublicaHabilitada: true,
      publicSlug: true,
      _count: { select: { bloques: true } },
    },
  },
  marketingBienvenida: { select: { genero: true, publicadaAt: true } },
} satisfies Prisma.UserSelect;

type Fila = Prisma.UserGetPayload<{ select: typeof SELECT }>;

function enDirectorio(m: Fila): boolean {
  return (
    m.perfilPublico &&
    m.perfilPublicadoAt !== null &&
    !!m.publicSlug &&
    m.suspendidoAt === null &&
    m.fueraDelDirectorioAt === null
  );
}

function aBienvenida(m: Fila): BienvenidaMedico {
  const lugares = m.lugaresDeTrabajo.filter((l) => l.perfilVisible);
  const ciudades = [...new Set(lugares.map((l) => l.ciudad).filter((c): c is string => !!c))];
  if (ciudades.length === 0 && m.ciudad) ciudades.push(m.ciudad);

  return {
    id: m.id,
    nombreCompleto: nombreConTitulo(m),
    especialidad: m.especialidad ? ESPECIALIDAD_LABELS[m.especialidad] : "",
    ciudades,
    agendaVirtual:
      m.reservaPublicaHabilitada &&
      lugares.some((l) => l.reservaPublicaHabilitada && !!l.publicSlug),
    url: enDirectorio(m) ? absoluteUrl(`/directorio/${m.publicSlug}`) : null,
    generoSugerido: generoDeTitulo(m.tituloCortesia),
    genero: m.marketingBienvenida?.genero ?? null,
    altaAt: m.createdAt,
    publicadaAt: m.marketingBienvenida?.publicadaAt ?? null,
  };
}

export async function getBienvenidas(estado: EstadoBienvenida): Promise<BienvenidaMedico[]> {
  if (estado === "publicadas") {
    const filas = await prisma.user.findMany({
      where: { role: "DOCTOR", marketingBienvenida: { isNot: null } },
      select: SELECT,
      orderBy: { marketingBienvenida: { publicadaAt: "desc" } },
    });
    return filas.map(aBienvenida);
  }

  const filas = await prisma.user.findMany({
    where: { ...ELEGIBLE, marketingBienvenida: { is: null } },
    select: SELECT,
    orderBy: { createdAt: "desc" },
  });
  // Una biografía de solo espacios no cuenta como completa.
  return filas.filter((m) => m.biografiaPublica?.trim()).map(aBienvenida);
}

export async function contarBienvenidas(): Promise<{ pendientes: number; publicadas: number }> {
  const [publicadas, pendientes] = await Promise.all([
    prisma.user.count({ where: { role: "DOCTOR", marketingBienvenida: { isNot: null } } }),
    getBienvenidas("pendientes").then((l) => l.length),
  ]);
  return { pendientes, publicadas };
}

const MAX_EXCLUIDOS = 15;

// Médicos que todavía no aparecen en la lista y qué les falta, para que el
// admin no tenga que adivinar por qué falta alguien y pueda preparar la placa
// igual. Los sancionados no se ofrecen. Los más nuevos primero.
export async function getExcluidos(): Promise<{ total: number; medicos: MedicoExcluido[] }> {
  const [medicos, conFoto] = await Promise.all([
    prisma.user.findMany({
      where: { role: "DOCTOR", ...SIN_SANCION, marketingBienvenida: { is: null } },
      select: SELECT,
      orderBy: { createdAt: "desc" },
    }),
    // La foto se consulta aparte para no traer los base64 de todos.
    prisma.user.findMany({
      where: { role: "DOCTOR", fotoPublicaBase64: { not: null } },
      select: { id: true },
    }),
  ]);
  const idsConFoto = new Set(conFoto.map((u) => u.id));

  const excluidos: MedicoExcluido[] = [];
  for (const m of medicos) {
    const faltantes: string[] = [];
    if (!m.perfilPublico || !m.publicSlug) faltantes.push("Perfil no público");
    else if (!m.perfilPublicadoAt) faltantes.push("Perfil esperando moderación");
    if (!m.tituloCortesia || !m.especialidad || !m.nroMatricula || !m.nombre || !m.apellido) {
      faltantes.push("Perfil incompleto");
    }
    if (!idsConFoto.has(m.id)) faltantes.push("Sin foto de perfil");
    if (!m.biografiaPublica?.trim()) faltantes.push("Sin biografía");
    if (!m.lugaresDeTrabajo.some((l) => l._count.bloques > 0)) faltantes.push("Sin lugar con horarios");
    if (faltantes.length > 0) {
      excluidos.push({ ...aBienvenida(m), faltantes });
    }
  }
  return { total: excluidos.length, medicos: excluidos.slice(0, MAX_EXCLUIDOS) };
}
