import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireDoctor } from "@/lib/api-auth";

type RouteParams = { params: Promise<{ id: string }> };

const schema = z.object({ patientId: z.string().trim().min(1) });

// PATCH: vincula el turno con una ficha. Lo usa la sala de la teleconsulta
// cuando el médico crea la ficha de un paciente nuevo durante la consulta
// ("Teleconsulta ahora" con paciente nuevo): el turno toma los datos del
// paciente, así en la agenda deja de decir "Paciente nuevo". Solo el
// médico (la ficha es HC) y solo para turnos sin paciente: no reasigna uno
// que ya tiene.
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  const { tenantId, response } = await requireDoctor({ escritura: true });
  if (response) return response;
  const { id } = await params;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }

  const [turno, patient] = await Promise.all([
    prisma.turno.findFirst({ where: { id, doctorId: tenantId }, select: { id: true, patientId: true } }),
    prisma.patient.findFirst({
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
    }),
  ]);
  if (!turno) return NextResponse.json({ error: "Turno no encontrado." }, { status: 404 });
  if (!patient) return NextResponse.json({ error: "Paciente no encontrado." }, { status: 404 });
  if (turno.patientId && turno.patientId !== patient.id) {
    return NextResponse.json({ error: "Este turno ya tiene un paciente." }, { status: 409 });
  }

  await prisma.turno.update({
    where: { id },
    data: {
      patientId: patient.id,
      nombreYApellido: patient.nombreYApellido,
      fechaNacimiento: patient.fechaNacimiento,
      dni: patient.nroDocumento,
      telefono: patient.telefono?.trim() || patient.responsableTelefono?.trim() || "",
      obraSocial: patient.obraSocial,
      obraSocialNro: patient.obraSocialNro,
    },
  });

  return NextResponse.json({ ok: true });
}
