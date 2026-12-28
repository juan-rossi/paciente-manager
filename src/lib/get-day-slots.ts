import { prisma } from "@/lib/prisma";
import { diaSemanaFromDate, generarSlots } from "@/lib/slots";
import { serializeTurno } from "@/lib/turno-serialize";
import { getAperturasDelDia } from "@/lib/horario-excepcional";
import { formatDateParamBA, startOfDayBA } from "@/lib/timezone";
import type { UserRole } from "@/lib/auth";
import type { DiaSemana } from "@/lib/slots";
import type { AnalisisComprobante } from "@/lib/sena-comprobante-ia";

export type SerializedTurno = {
  id: string;
  estado: string;
  origen: string;
  nombreYApellido: string;
  fechaNacimiento: string | null;
  dni: string | null;
  telefono: string;
  obraSocial: string | null;
  obraSocialNro: string | null;
  patientId?: string | null;
  recordatorioEnviado: boolean;
  confirmadoAt: string | null;
  // El turno se atiende por videollamada (ver `Turno.teleconsulta`).
  teleconsulta: boolean;
  // Seña de la reserva online (ver `src/lib/sena-reserva.ts`).
  senaMonto: number | null;
  senaDevolucionHoras: number | null;
  senaComprobanteTipo: string | null;
  senaVerificadaAt: string | null;
  senaDevueltaAt: string | null;
  // Lectura del comprobante con IA (ver `src/lib/sena-comprobante-ia.ts`).
  senaAnalisisIA: AnalisisComprobante | null;
};

export type DaySlot = {
  inicio: string;
  fin: string;
  lugarId: string;
  turno: SerializedTurno | null;
  bloqueado: { bloqueoId: string; motivo: string | null } | null;
  // Turno que el paciente canceló (link del recordatorio o perfil público)
  // en este horario, que sigue libre -- la grilla lo muestra como
  // "Cancelado" para que se vea, sin dejar de poder reservarse.
  cancelado: { nombreYApellido: string } | null;
};

export type LugarInfo = {
  id: string;
  nombre: string | null;
  tipo: string;
  ciudad: string | null;
  // Ver `LugarDeTrabajo.permiteTeleconsulta`.
  permiteTeleconsulta: boolean;
};

export type BloqueoDelDia = {
  id: string;
  lugarId: string | null;
  inicio: string;
  fin: string;
  motivo: string | null;
};

export async function getDaySlots(
  date: Date,
  role: UserRole,
  tenantId: string,
  // Solo aplica a un SECRETARY (ver `resolveActiveLugarId`): `undefined` no
  // restringe nada (un DOCTOR siempre pasa esto así); un `lugarId` acota la
  // grilla a ese lugar; `null` significa que el asistente no tiene ningún
  // lugar asignado -- no ve nada, en vez de ver todo el médico sin filtrar.
  lugarId?: string | null
): Promise<{
  slots: DaySlot[];
  sobreturnos: DaySlot[];
  sinConfigurar: boolean;
  diasConHorario: DiaSemana[];
  // Fechas puntuales (fuera del patrón semanal de `diasConHorario`) que
  // igual tienen que poder navegarse -- turnos movidos a un día sin
  // horario configurado vía "Mover a un día libre" (ver
  // bloqueo-conflictos.ts). Sin esto, esos turnos quedan inalcanzables:
  // el date-picker los deshabilita y "Anterior"/"Siguiente" los saltea.
  diasEspeciales: string[];
  sobreturnosHabilitados: boolean;
  lugares: LugarInfo[];
  bloqueosDelDia: BloqueoDelDia[];
}> {
  const vacio = (sobreturnosHabilitados: boolean) => ({
    slots: [],
    sobreturnos: [],
    sinConfigurar: true,
    diasConHorario: [],
    diasEspeciales: [],
    sobreturnosHabilitados,
    lugares: [],
    bloqueosDelDia: [],
  });
  const doctorSelect = { slotDurationMinutes: true, sobreturnosHabilitados: true } as const;

  if (lugarId === null) {
    const doctor = await prisma.user.findUnique({ where: { id: tenantId }, select: doctorSelect });
    return vacio(doctor?.sobreturnosHabilitados ?? false);
  }

  const dayStart = startOfDayBA(date);
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
  const hoy = startOfDayBA(new Date());

  // Todas las consultas son independientes entre sí (solo dependen de
  // `tenantId`, `lugarId` y la fecha): van juntas en vez de una tras otra.
  const [
    doctor,
    lugares,
    blocks,
    aperturasDelDia,
    turnosFueraDeHorario,
    aperturasFuturas,
    turnos,
    bloqueos,
    canceladosPorPaciente,
  ] = await Promise.all([
    prisma.user.findUnique({ where: { id: tenantId }, select: doctorSelect }),
    prisma.lugarDeTrabajo.findMany({
      where: { userId: tenantId, deletedAt: null, ...(lugarId ? { id: lugarId } : {}) },
      select: { id: true, nombre: true, tipo: true, ciudad: true, permiteTeleconsulta: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.workScheduleBlock.findMany({
      where: { userId: tenantId, ...(lugarId ? { lugarId } : {}) },
    }),
    getAperturasDelDia(tenantId, date, lugarId ?? undefined),
    // Turnos futuros que cayeron en un día de semana sin `WorkScheduleBlock`
    // (típicamente por "Mover a un día libre") -- se buscan en TODO el
    // futuro, no solo `date`, porque esta lista se usa para habilitar la
    // navegación hacia cualquiera de esos días, sin importar cuál se esté
    // mirando ahora. Una `HorarioExcepcional` futura hace lo mismo, aunque
    // todavía no tenga ningún turno reservado -- el día tiene que poder
    // navegarse igual para poder reservar en él.
    prisma.turno.findMany({
      where: {
        doctorId: tenantId,
        estado: "CONFIRMADO",
        inicio: { gte: hoy },
        ...(lugarId ? { lugarId } : {}),
      },
      select: { inicio: true },
    }),
    prisma.horarioExcepcional.findMany({
      where: {
        userId: tenantId,
        inicio: { gte: hoy },
        ...(lugarId ? { lugarId } : {}),
      },
      select: { inicio: true },
    }),
    prisma.turno.findMany({
      where: {
        doctorId: tenantId,
        inicio: { gte: dayStart, lt: dayEnd },
        estado: "CONFIRMADO",
        ...(lugarId ? { lugarId } : {}),
      },
      orderBy: { createdAt: "asc" },
    }),
    // `OR` explícito (no el mismo spread condicional que `blocks`/`turnos`)
    // porque un bloqueo "Día completo" de un médico tiene `lugarId: null` --
    // filtrar por `{lugarId}` a secas lo excluiría mal cuando se está viendo
    // la grilla acotada al lugar de un asistente.
    prisma.bloqueoHorario.findMany({
      where: {
        userId: tenantId,
        inicio: { lt: dayEnd },
        fin: { gt: dayStart },
        ...(lugarId ? { OR: [{ lugarId }, { lugarId: null }] } : {}),
      },
    }),
    // Solo los que canceló el paciente: los que cancela el médico/asistente
    // ya los sabe quien los canceló. Si hay varios en el mismo horario, el
    // último que se canceló.
    prisma.turno.findMany({
      where: {
        doctorId: tenantId,
        inicio: { gte: dayStart, lt: dayEnd },
        estado: "CANCELADO",
        canceladoPorPacienteAt: { not: null },
        ...(lugarId ? { lugarId } : {}),
      },
      orderBy: { canceladoPorPacienteAt: "asc" },
      select: { inicio: true, lugarId: true, nombreYApellido: true },
    }),
  ]);
  if (!doctor) return vacio(false);

  const diasConHorario = [...new Set(blocks.map((b) => b.diaSemana as DiaSemana))];
  const slots = generarSlots(date, blocks, doctor.slotDurationMinutes, aperturasDelDia);

  const diasEspeciales = [
    ...new Set([
      ...turnosFueraDeHorario
        .filter((t) => !diasConHorario.includes(diaSemanaFromDate(t.inicio)))
        .map((t) => formatDateParamBA(t.inicio)),
      ...aperturasFuturas.map((a) => formatDateParamBA(a.inicio)),
    ]),
  ];

  function bloqueoQueAplica(slotInicio: Date, slotLugarId: string) {
    return (
      bloqueos.find(
        (b) => (b.lugarId === null || b.lugarId === slotLugarId) && slotInicio >= b.inicio && slotInicio < b.fin
      ) ?? null
    );
  }

  function serialize(turno: (typeof turnos)[number]) {
    return serializeTurno(
      {
        ...turno,
        fechaNacimiento: turno.fechaNacimiento?.toISOString() ?? null,
        confirmadoAt: turno.confirmadoAt?.toISOString() ?? null,
        senaVerificadaAt: turno.senaVerificadaAt?.toISOString() ?? null,
        senaDevueltaAt: turno.senaDevueltaAt?.toISOString() ?? null,
      },
      role
    ) as SerializedTurno;
  }

  // Un sobreturno puede caer justo en el mismo instante que un turno ya
  // reservado (se permite a propósito, ver `esSobreturno` en
  // `turno-schema.ts`) -- por eso puede haber más de un turno con el mismo
  // `inicio`. El primero creado (orden `createdAt`) es el que ocupa la fila
  // de la grilla; cualquier otro que comparta ese instante pasa a
  // `sobreturnos`, igual que uno con horario fuera de la grilla. Un turno
  // solo puede ocupar la grilla si su `inicio` corresponde a un slot real
  // (un sobreturno "al final de la lista" cae después del último slot y no
  // corresponde a ninguno -- por eso nunca debe marcarse a sí mismo como
  // ocupante de grilla, o desaparecería de ambas listas).
  const slotInicios = new Set(slots.map((slot) => slot.inicio.getTime()));
  const turnoDeGrillaPorInicio = new Map<number, (typeof turnos)[number]>();
  for (const turno of turnos) {
    const key = turno.inicio.getTime();
    if (!slotInicios.has(key)) continue;
    if (!turnoDeGrillaPorInicio.has(key)) turnoDeGrillaPorInicio.set(key, turno);
  }

  const canceladoPorInicio = new Map(
    canceladosPorPaciente.map((t) => [`${t.lugarId}|${t.inicio.getTime()}`, t])
  );

  const result: DaySlot[] = slots.map((slot) => {
    const turno = turnoDeGrillaPorInicio.get(slot.inicio.getTime());
    const bloqueo = turno ? null : bloqueoQueAplica(slot.inicio, slot.lugarId);
    const cancelado =
      turno || bloqueo ? undefined : canceladoPorInicio.get(`${slot.lugarId}|${slot.inicio.getTime()}`);
    return {
      inicio: slot.inicio.toISOString(),
      fin: slot.fin.toISOString(),
      lugarId: slot.lugarId,
      turno: turno ? serialize(turno) : null,
      bloqueado: bloqueo ? { bloqueoId: bloqueo.id, motivo: bloqueo.motivo } : null,
      cancelado: cancelado ? { nombreYApellido: cancelado.nombreYApellido } : null,
    };
  });

  const sobreturnos: DaySlot[] = turnos
    .filter((turno) => turnoDeGrillaPorInicio.get(turno.inicio.getTime())?.id !== turno.id)
    .map((turno) => ({
      inicio: turno.inicio.toISOString(),
      fin: turno.fin.toISOString(),
      lugarId: turno.lugarId,
      turno: serialize(turno),
      bloqueado: null,
      cancelado: null,
    }));

  const bloqueosDelDia: BloqueoDelDia[] = bloqueos.map((b) => ({
    id: b.id,
    lugarId: b.lugarId,
    inicio: b.inicio.toISOString(),
    fin: b.fin.toISOString(),
    motivo: b.motivo,
  }));

  return {
    slots: result,
    sobreturnos,
    sinConfigurar: blocks.length === 0,
    diasConHorario,
    diasEspeciales,
    sobreturnosHabilitados: doctor.sobreturnosHabilitados,
    lugares,
    bloqueosDelDia,
  };
}
