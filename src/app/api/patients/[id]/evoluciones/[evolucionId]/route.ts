import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireDoctor } from "@/lib/api-auth";
import { calcularDiffAnterior, registrarAuditoria } from "@/lib/audit-log";
import { camposProcedimientos, camposSesion, evolucionInput } from "@/lib/evolucion-schema";
import { procedimientosDesdeDb } from "@/lib/procedimientos";

type RouteParams = { params: Promise<{ id: string; evolucionId: string }> };

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  const { user, tenantId, response } = await requireDoctor({ escritura: true });
  if (response) return response;

  const { id, evolucionId } = await params;
  const body = await request.json().catch(() => null);
  const parsed = evolucionInput.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Datos inválidos.", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const antes = await prisma.patientEvolucion.findFirst({
    where: { id: evolucionId, patientId: id, deletedAt: null, patient: { doctorId: tenantId, deletedAt: null } },
  });
  if (!antes) {
    return NextResponse.json({ error: "Evolución no encontrada." }, { status: 404 });
  }

  const nuevaFecha = new Date(parsed.data.fecha);
  await prisma.patientEvolucion.update({
    where: { id: evolucionId },
    data: {
      fecha: nuevaFecha,
      contenido: parsed.data.contenido,
      contenidoDictado: parsed.data.contenidoDictado,
      ...camposSesion(parsed.data),
      ...camposProcedimientos(parsed.data),
    },
  });

  // Las fotos de la evolución llevan su fecha.
  if (nuevaFecha.getTime() !== antes.fecha.getTime()) {
    await prisma.patientFoto.updateMany({ where: { evolucionId }, data: { fecha: nuevaFecha } });
  }

  // Los procedimientos se comparan normalizados: Postgres guarda el JSON con
  // las claves en otro orden y daría un cambio que no hubo.
  const detalleAnterior = calcularDiffAnterior({ ...antes, procedimientos: procedimientosDesdeDb(antes.procedimientos) }, {
    fecha: nuevaFecha,
    contenido: parsed.data.contenido,
    ...(parsed.data.contenidoDictado !== undefined
      ? { contenidoDictado: parsed.data.contenidoDictado }
      : {}),
    ...camposSesion(parsed.data),
    ...(parsed.data.procedimientos !== undefined ? { procedimientos: parsed.data.procedimientos } : {}),
  });
  if (detalleAnterior) {
    await registrarAuditoria(prisma, {
      doctorId: tenantId,
      actorId: user.id,
      accion: "MODIFICAR",
      entidad: "EVOLUCION",
      entidadId: evolucionId,
      detalleAnterior,
    });
  }

  const evolucion = await prisma.patientEvolucion.findUniqueOrThrow({
    where: { id: evolucionId },
  });

  return NextResponse.json({ evolucion });
}

export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  const { user, tenantId, response } = await requireDoctor({ escritura: true });
  if (response) return response;

  const { id, evolucionId } = await params;

  // Ley 26.529 art. 12/18: idem Patient.deletedAt -- una evolución nunca se
  // borra físicamente, solo se oculta.
  const result = await prisma.patientEvolucion.updateMany({
    where: { id: evolucionId, patientId: id, deletedAt: null, patient: { doctorId: tenantId, deletedAt: null } },
    data: { deletedAt: new Date() },
  });

  if (result.count === 0) {
    return NextResponse.json({ error: "Evolución no encontrada." }, { status: 404 });
  }

  await registrarAuditoria(prisma, {
    doctorId: tenantId,
    actorId: user.id,
    accion: "ELIMINAR",
    entidad: "EVOLUCION",
    entidadId: evolucionId,
  });

  const evolucion = await prisma.patientEvolucion.findUniqueOrThrow({
    where: { id: evolucionId },
  });

  return NextResponse.json({ evolucion });
}
