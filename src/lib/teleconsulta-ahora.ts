import { prisma } from "@/lib/prisma";
import { getTeleconsultaDelMedico } from "@/lib/teleconsulta-medico";
import { generarSlots } from "@/lib/slots";
import { getAperturasDelDia } from "@/lib/horario-excepcional";

// "Teleconsulta ahora" (botón del header y de la ficha del paciente): crea un
// turno de teleconsulta que empieza en el momento. Todo turno necesita un
// lugar: el de Teleconsulta si el médico lo tiene, si no un consultorio o
// particular que permita pasar turnos a teleconsulta (el turno queda ahí con
// `teleconsulta: true`, igual que uno pasado a mano). null = el médico no
// puede atender por videollamada en este momento (flag, plan, Configuración >
// Teleconsulta, o ningún lugar que lo permita): el botón no se muestra.
export async function lugarParaTeleconsultaAhora(doctorId: string): Promise<string | null> {
  const teleconsulta = await getTeleconsultaDelMedico(doctorId);
  if (!teleconsulta.habilitada) return null;

  if (teleconsulta.lugarVirtual) {
    const virtual = await prisma.lugarDeTrabajo.findFirst({
      where: { userId: doctorId, tipo: "VIRTUAL", deletedAt: null },
      select: { id: true },
      orderBy: { createdAt: "asc" },
    });
    if (virtual) return virtual.id;
  }

  if (teleconsulta.pasarPresenciales) {
    const presencial = await prisma.lugarDeTrabajo.findFirst({
      where: { userId: doctorId, tipo: { not: "VIRTUAL" }, permiteTeleconsulta: true, deletedAt: null },
      select: { id: true },
      orderBy: { createdAt: "asc" },
    });
    if (presencial) return presencial.id;
  }

  return null;
}

// Dónde y cuándo queda el turno de "Teleconsulta ahora" en la agenda: ocupa
// UN solo slot, el que está corriendo en este momento, así la grilla lo
// muestra como un turno más -- o como sobreturno si ese slot ya tenía
// turno (`getDaySlots` deja en la grilla al primero creado con ese
// `inicio` y manda el resto a sobreturnos). Usa el slot del lugar elegido
// por `lugarParaTeleconsultaAhora` o, si a esta hora el médico está
// atendiendo en otro lugar que también admite teleconsulta, el de ese
// lugar. Fuera de horario no hay slot: arranca ahora (al minuto) y dura lo
// que un slot, por fuera de la grilla. La duración de la videollamada no
// depende de esto (ver `cierreLlamada`).
export async function ubicarTeleconsultaAhora(
  doctorId: string,
  ahora: Date
): Promise<{ lugarId: string; inicio: Date; fin: Date } | null> {
  const lugarId = await lugarParaTeleconsultaAhora(doctorId);
  if (!lugarId) return null;

  const [doctor, teleconsulta, blocks, aperturas, lugaresPermitidos] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: doctorId }, select: { slotDurationMinutes: true } }),
    getTeleconsultaDelMedico(doctorId),
    prisma.workScheduleBlock.findMany({ where: { userId: doctorId } }),
    getAperturasDelDia(doctorId, ahora),
    prisma.lugarDeTrabajo.findMany({
      where: { userId: doctorId, deletedAt: null },
      select: { id: true, tipo: true, permiteTeleconsulta: true },
    }),
  ]);

  const admiteTeleconsulta = new Set(
    lugaresPermitidos
      .filter((l) =>
        l.tipo === "VIRTUAL"
          ? teleconsulta.lugarVirtual
          : teleconsulta.pasarPresenciales && l.permiteTeleconsulta
      )
      .map((l) => l.id)
  );

  const enCurso = generarSlots(ahora, blocks, doctor.slotDurationMinutes, aperturas).filter(
    (s) => s.inicio <= ahora && ahora < s.fin
  );
  const slot =
    enCurso.find((s) => s.lugarId === lugarId) ?? enCurso.find((s) => admiteTeleconsulta.has(s.lugarId));
  if (slot) return { lugarId: slot.lugarId, inicio: slot.inicio, fin: slot.fin };

  // Al minuto: así se ve prolijo en la agenda ("15:42", no "15:42:37").
  const inicio = new Date(Math.floor(ahora.getTime() / 60_000) * 60_000);
  return { lugarId, inicio, fin: new Date(inicio.getTime() + doctor.slotDurationMinutes * 60_000) };
}
