import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireDoctor } from "@/lib/api-auth";
import { teleconsultaHabilitada } from "@/lib/feature-flags";
import { ubicarTeleconsultaAhora } from "@/lib/teleconsulta-ahora";
import { NOMBRE_PACIENTE_NUEVO } from "@/lib/teleconsulta-mensaje";

const teleconsultaAhoraSchema = z.object({
  // Sin paciente = paciente nuevo: el turno queda sin ficha (como uno pedido
  // por la web) y la ficha se crea desde la sala, durante la consulta.
  patientId: z.string().trim().min(1).optional(),
  // El paciente aceptó la atención por videollamada (Ley 27.553), igual que
  // al pasar un turno a teleconsulta desde la agenda.
  consentimientoRemoto: z.boolean().optional(),
});

// POST: "Teleconsulta ahora". Crea un turno de teleconsulta que empieza en
// este momento, con un paciente ya cargado o con uno nuevo, y devuelve el id
// del turno: el médico entra directo a la sala (/turnos/[id]/sala), que
// tiene la historia clínica al lado y desde donde se manda el link por
// WhatsApp. Solo el médico: el asistente nunca entra a la sala.
// Ocupa el slot que está corriendo (ver `ubicarTeleconsultaAhora`): si ya
// tenía turno queda como sobreturno. No chequea si el horario está libre ni
// bloqueado, porque es el médico decidiendo atender ya.
export async function POST(request: NextRequest) {
  const { user, tenantId, response } = await requireDoctor({ escritura: true });
  if (response) return response;

  if (!teleconsultaHabilitada()) {
    return NextResponse.json({ error: "La teleconsulta no está disponible." }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = teleconsultaAhoraSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }

  const ahora = new Date();
  const ubicacion = await ubicarTeleconsultaAhora(tenantId, ahora);
  if (!ubicacion) {
    return NextResponse.json(
      { error: "La teleconsulta no está activada en Configuración > Teleconsulta." },
      { status: 403 }
    );
  }

  const patient = parsed.data.patientId
    ? await prisma.patient.findFirst({
        where: { id: parsed.data.patientId, doctorId: tenantId, deletedAt: null },
        select: {
          id: true,
          nombreYApellido: true,
          fechaNacimiento: true,
          nroDocumento: true,
          telefono: true,
          responsableTelefono: true,
          obraSocial: true,
          obraSocialNro: true,
        },
      })
    : null;
  if (parsed.data.patientId && !patient) {
    return NextResponse.json({ error: "Paciente no encontrado." }, { status: 404 });
  }

  const { lugarId, inicio, fin } = ubicacion;

  const turno = await prisma.turno.create({
    data: {
      inicio,
      fin,
      ...(patient
        ? {
            nombreYApellido: patient.nombreYApellido,
            fechaNacimiento: patient.fechaNacimiento,
            dni: patient.nroDocumento,
            telefono: patient.telefono?.trim() || patient.responsableTelefono?.trim() || "",
            obraSocial: patient.obraSocial,
            obraSocialNro: patient.obraSocialNro,
            patientId: patient.id,
          }
        : { nombreYApellido: NOMBRE_PACIENTE_NUEVO, telefono: "" }),
      creadoPorId: user.id,
      doctorId: tenantId,
      lugarId,
      teleconsulta: true,
      consentimientoRemotoAt: parsed.data.consentimientoRemoto ? ahora : null,
      // El paciente pidió que lo atiendan ya y el link se le manda desde la
      // sala: no tiene sentido que aparezca para confirmar ni como
      // recordatorio pendiente en Recordatorios.
      confirmadoAt: ahora,
      recordatorioEnviado: true,
    },
    select: { id: true },
  });

  return NextResponse.json({ turnoId: turno.id }, { status: 201 });
}
