import { getCurrentUser } from "@/lib/session";
import { getDaySlots } from "@/lib/get-day-slots";
import { getTenantId, resolveActiveLugarId, resolvePuedeBloquearHorarios } from "@/lib/tenant";
import { formatDateParamBA } from "@/lib/timezone";
import { prisma } from "@/lib/prisma";
import { TurnosCalendar } from "@/components/turnos-calendar";
import { getTurnosCanceladosPorPacientes } from "@/lib/turnos-cancelados-por-pacientes";
import { nombreDoctor } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site-url";
import { PageEnter } from "@/components/page-transition";
import { teleconsultaHabilitada } from "@/lib/feature-flags";
import {
  getAvisoPasoTeleconsulta,
  getRecordatorioTeleconsulta,
  getTeleconsultaDelMedico,
} from "@/lib/teleconsulta-medico";

export const dynamic = "force-dynamic";

export default async function TurnosPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const tenantId = getTenantId(user);
  const today = new Date();

  // Dos rondas en paralelo en vez de ~10 consultas una tras otra: la segunda
  // depende del lugar activo (asistente) y de la configuración de teleconsulta.
  const [activeLugarId, puedeBloquearHorarios, coberturas, doctorPublico, teleconsulta] = await Promise.all([
    resolveActiveLugarId(user),
    resolvePuedeBloquearHorarios(user),
    prisma.doctorPrepaga.findMany({
      where: { doctorId: tenantId },
      select: { aceptaTeleconsulta: true, prepaga: { select: { nombre: true } } },
      orderBy: { prepaga: { nombre: "asc" } },
    }),
    // Link público de reserva para el botón "Compartir". El asistente solo
    // comparte el de su lugar activo; el médico, el general.
    prisma.user.findUnique({
      where: { id: tenantId },
      select: {
        publicSlug: true,
        reservaPublicaHabilitada: true,
        tituloCortesia: true,
        nombre: true,
        apellido: true,
      },
    }),
    // El asistente usa la configuración del médico.
    getTeleconsultaDelMedico(tenantId),
  ]);

  const reservaPublica = Boolean(doctorPublico?.publicSlug && doctorPublico.reservaPublicaHabilitada);

  const [
    {
      slots,
      sobreturnos,
      sinConfigurar,
      diasConHorario,
      diasEspeciales,
      sobreturnosHabilitados,
      lugares,
      bloqueosDelDia,
    },
    lugarCompartido,
    canceladosPorPacientes,
    avisoPasoTeleconsulta,
    recordatorioTeleconsulta,
  ] = await Promise.all([
    getDaySlots(today, user.role, tenantId, activeLugarId),
    reservaPublica && activeLugarId
      ? prisma.lugarDeTrabajo.findFirst({
          where: { id: activeLugarId, userId: tenantId, deletedAt: null, reservaPublicaHabilitada: true },
          select: { publicSlug: true, nombre: true },
        })
      : null,
    getTurnosCanceladosPorPacientes(today, tenantId, activeLugarId),
    teleconsulta.pasarPresenciales ? getAvisoPasoTeleconsulta(tenantId) : null,
    // WhatsApp opcional al reservar un turno en un lugar de Teleconsulta.
    teleconsulta.lugarVirtual ? getRecordatorioTeleconsulta(tenantId) : null,
  ]);

  const prepagas = coberturas.map((d) => d.prepaga.nombre);
  const prepagasSinTeleconsulta = coberturas.filter((d) => !d.aceptaTeleconsulta).map((d) => d.prepaga.nombre);

  let compartir: { url: string; nombreMedico: string; lugarNombre: string | null } | null = null;
  if (doctorPublico?.publicSlug && reservaPublica) {
    const nombreMedico = nombreDoctor(doctorPublico);
    if (activeLugarId) {
      if (lugarCompartido?.publicSlug) {
        compartir = {
          url: absoluteUrl(`/directorio/${doctorPublico.publicSlug}/${lugarCompartido.publicSlug}`),
          nombreMedico,
          lugarNombre: lugarCompartido.nombre,
        };
      }
    } else {
      compartir = {
        url: absoluteUrl(`/directorio/${doctorPublico.publicSlug}`),
        nombreMedico,
        lugarNombre: null,
      };
    }
  }

  return (
    <PageEnter>
      <TurnosCalendar
        role={user.role}
        tenantId={tenantId}
        activeLugarId={activeLugarId}
        puedeBloquearHorarios={puedeBloquearHorarios}
        initialDate={formatDateParamBA(today)}
        initialSlots={slots}
        initialSobreturnos={sobreturnos}
        initialSinConfigurar={sinConfigurar}
        initialDiasConHorario={diasConHorario}
        initialDiasEspeciales={diasEspeciales}
        initialSobreturnosHabilitados={sobreturnosHabilitados}
        initialLugares={lugares}
        initialBloqueosDelDia={bloqueosDelDia}
        initialCanceladosPorPacientes={canceladosPorPacientes}
        prepagas={prepagas}
        prepagasSinTeleconsulta={prepagasSinTeleconsulta}
        compartir={compartir}
        teleconsultaHabilitada={teleconsultaHabilitada()}
        puedePasarATeleconsulta={teleconsulta.pasarPresenciales}
        avisoPasoTeleconsulta={avisoPasoTeleconsulta}
        recordatorioTeleconsulta={recordatorioTeleconsulta}
      />
    </PageEnter>
  );
}
