import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireDoctor } from "@/lib/api-auth";
import { registrarAuditoria } from "@/lib/audit-log";
import {
  BYTES_MAXIMOS_ESTUDIO,
  estudioFromDb,
  estudioInput,
  nombreArchivoEstudio,
  SELECT_ESTUDIO_SIN_DATOS,
} from "@/lib/estudio-clinico";
import { normalizarArchivoEstudio } from "@/lib/estudio-archivo";

type RouteParams = { params: Promise<{ id: string }> };

// Estudios adjuntos. Son historia clínica: solo el médico (requireDoctor),
// nunca el asistente.
export async function POST(request: NextRequest, { params }: RouteParams) {
  const { user, tenantId, response } = await requireDoctor({ escritura: true });
  if (response) return response;

  const { id } = await params;
  const owned = await prisma.patient.findFirst({
    where: { id, doctorId: tenantId, deletedAt: null },
    select: { id: true },
  });
  if (!owned) {
    return NextResponse.json({ error: "Paciente no encontrado." }, { status: 404 });
  }

  const form = await request.formData().catch(() => null);
  const archivo = form?.get("archivo");
  if (!(archivo instanceof Blob) || archivo.size === 0) {
    return NextResponse.json({ error: "No se recibió el archivo." }, { status: 400 });
  }
  if (archivo.size > BYTES_MAXIMOS_ESTUDIO) {
    return NextResponse.json({ error: "El archivo pesa más de 4 MB." }, { status: 413 });
  }

  const parsed = estudioInput.safeParse({
    evolucionId: form?.get("evolucionId") ?? "",
    fecha: form?.get("fecha") ?? "",
    titulo: form?.get("titulo") ?? "",
    nota: form?.get("nota") ?? "",
  });
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Datos inválidos." }, { status: 400 });
  }

  // Con evolución: tiene que ser de este paciente y estar vigente; si no vino
  // fecha, el estudio toma la de la consulta.
  let fecha = parsed.data.fecha ? new Date(parsed.data.fecha) : null;
  if (parsed.data.evolucionId) {
    const evolucion = await prisma.patientEvolucion.findFirst({
      where: { id: parsed.data.evolucionId, patientId: id, deletedAt: null },
      select: { fecha: true },
    });
    if (!evolucion) {
      return NextResponse.json({ error: "Evolución no encontrada." }, { status: 404 });
    }
    fecha ??= evolucion.fecha;
  }

  const normalizado = await normalizarArchivoEstudio(Buffer.from(await archivo.arrayBuffer()));
  if (!normalizado) {
    return NextResponse.json(
      { error: "El archivo no es un PDF ni una imagen válida (JPG o PNG)." },
      { status: 400 }
    );
  }

  const creado = await prisma.patientEstudio.create({
    data: {
      patientId: id,
      evolucionId: parsed.data.evolucionId ?? null,
      fecha: fecha!,
      titulo: parsed.data.titulo,
      nota: parsed.data.nota ?? null,
      nombre: nombreArchivoEstudio(archivo instanceof File ? archivo.name : "", normalizado.tipo),
      tipo: normalizado.tipo,
      tamano: normalizado.datos.length,
      datos: new Uint8Array(normalizado.datos),
    },
    select: SELECT_ESTUDIO_SIN_DATOS,
  });

  await registrarAuditoria(prisma, {
    doctorId: tenantId,
    actorId: user.id,
    accion: "CREAR",
    entidad: "ESTUDIO",
    entidadId: creado.id,
  });

  return NextResponse.json({ estudio: estudioFromDb(creado) }, { status: 201 });
}
