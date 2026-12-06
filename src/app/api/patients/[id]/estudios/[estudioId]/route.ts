import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireDoctor } from "@/lib/api-auth";
import { registrarAuditoria } from "@/lib/audit-log";
import { TIPO_PDF } from "@/lib/estudio-clinico";

type RouteParams = { params: Promise<{ id: string; estudioId: string }> };

// El archivo de un estudio, para verlo en el navegador (`?descargar=1` para
// bajarlo). Solo el médico dueño del paciente; nunca se cachea en un proxy
// compartido.
export async function GET(request: NextRequest, { params }: RouteParams) {
  const { tenantId, response } = await requireDoctor();
  if (response) return response;

  const { id, estudioId } = await params;
  const estudio = await prisma.patientEstudio.findFirst({
    where: { id: estudioId, patientId: id, deletedAt: null, patient: { doctorId: tenantId, deletedAt: null } },
    select: { datos: true, tipo: true, nombre: true },
  });
  if (!estudio) return new Response(null, { status: 404 });

  const disposicion = request.nextUrl.searchParams.get("descargar") ? "attachment" : "inline";
  // El nombre puede tener acentos: va en ASCII y, completo, en filename*.
  const ascii = estudio.nombre.normalize("NFD").replace(/[^\x20-\x7e]/g, "").replace(/["\\]/g, "");
  return new Response(new Uint8Array(estudio.datos), {
    headers: {
      // Solo PDF o JPEG: se validó por los bytes al subirlo.
      "Content-Type": estudio.tipo,
      "Content-Disposition": `${disposicion}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(estudio.nombre)}`,
      // Un estudio no cambia nunca (solo se puede eliminar): se puede cachear
      // en el navegador del médico, pero no en proxies ni CDN.
      "Cache-Control": "private, max-age=86400, immutable",
      // Con `nosniff` y el tipo validado, el navegador nunca lo interpreta
      // como HTML. Al PDF no se le pone CSP: con `sandbox` (y otras
      // restricciones) el visor de PDF del navegador no lo muestra.
      "X-Content-Type-Options": "nosniff",
      ...(estudio.tipo === TIPO_PDF ? {} : { "Content-Security-Policy": "default-src 'none'; sandbox" }),
    },
  });
}

export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  const { user, tenantId, response } = await requireDoctor({ escritura: true });
  if (response) return response;

  const { id, estudioId } = await params;
  // Ley 26.529 art. 12/18: como el resto de la historia clínica, un estudio
  // nunca se borra físicamente, solo se oculta.
  const result = await prisma.patientEstudio.updateMany({
    where: { id: estudioId, patientId: id, deletedAt: null, patient: { doctorId: tenantId, deletedAt: null } },
    data: { deletedAt: new Date() },
  });
  if (result.count === 0) {
    return NextResponse.json({ error: "Estudio no encontrado." }, { status: 404 });
  }

  await registrarAuditoria(prisma, {
    doctorId: tenantId,
    actorId: user.id,
    accion: "ELIMINAR",
    entidad: "ESTUDIO",
    entidadId: estudioId,
  });

  return NextResponse.json({ ok: true });
}
