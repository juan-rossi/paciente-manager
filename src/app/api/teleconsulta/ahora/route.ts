import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireDoctor } from "@/lib/api-auth";
import { teleconsultaHabilitada } from "@/lib/feature-flags";
import { ubicarTeleconsultaAhora } from "@/lib/teleconsulta-ahora";
import { getRecordatorioTeleconsulta } from "@/lib/teleconsulta-medico";
import { DURACION_LLAMADA_MINUTOS } from "@/lib/teleconsulta";
import { asegurarLinkCodigos, linkPaciente } from "@/lib/turno-link-paciente";
import { buildMensajeRecordatorio } from "@/lib/recordatorio-mensaje";

const teleconsultaAhoraSchema = z.object({
  patientId: z.string().trim().min(1),
  // El paciente aceptó la atención por videollamada (Ley 27.553), igual que
  // al pasar un turno a teleconsulta desde la agenda.
  consentimientoRemoto: z.boolean().optional(),
});

// POST: "Teleconsulta ahora". Crea un turno de teleconsulta que empieza en
// este momento para un paciente ya cargado y devuelve el mensaje de WhatsApp
// con el link de la sala. Solo el médico: el asistente nunca entra a la sala.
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

  const patient = await prisma.patient.findFirst({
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
  });
  if (!patient) {
    return NextResponse.json({ error: "Paciente no encontrado." }, { status: 404 });
  }

  const { lugarId, inicio, fin } = ubicacion;
  const telefono = patient.telefono?.trim() || patient.responsableTelefono?.trim() || "";

  const turno = await prisma.turno.create({
    data: {
      inicio,
      fin,
      nombreYApellido: patient.nombreYApellido,
      fechaNacimiento: patient.fechaNacimiento,
      dni: patient.nroDocumento,
      telefono,
      obraSocial: patient.obraSocial,
      obraSocialNro: patient.obraSocialNro,
      patientId: patient.id,
      creadoPorId: user.id,
      doctorId: tenantId,
      lugarId,
      teleconsulta: true,
      consentimientoRemotoAt: parsed.data.consentimientoRemoto ? ahora : null,
      // El paciente pidió que lo atiendan ya y el link se le manda desde el
      // mismo diálogo: no tiene sentido que aparezca para confirmar ni como
      // recordatorio pendiente en Recordatorios.
      confirmadoAt: ahora,
      recordatorioEnviado: true,
    },
    select: { id: true, linkCodigo: true },
  });

  const codigo = (await asegurarLinkCodigos([turno])).get(turno.id)!;
  const sala = linkPaciente(codigo, "sala");
  const { plantilla, cobro } = await getRecordatorioTeleconsulta(tenantId);
  const mensaje = buildMensajeRecordatorio(
    plantilla,
    patient.nombreYApellido,
    inicio,
    ahora,
    { confirmar: linkPaciente(codigo, "si"), cancelar: linkPaciente(codigo, "no"), videollamada: sala },
    cobro
  );

  return NextResponse.json(
    {
      turnoId: turno.id,
      nombreYApellido: patient.nombreYApellido,
      telefono,
      sala,
      mensaje,
      duracionMinutos: DURACION_LLAMADA_MINUTOS,
    },
    { status: 201 }
  );
}
