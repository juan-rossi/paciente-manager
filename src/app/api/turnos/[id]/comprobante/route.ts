import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/api-auth";
import { TIPO_PDF } from "@/lib/estudio-clinico";

type RouteParams = { params: Promise<{ id: string }> };

// Comprobante de la seña que adjuntó el paciente al reservar online (ver
// `TurnoComprobante`). Lo ven el médico y el asistente del lugar del turno:
// es un dato administrativo de la agenda, no de la historia clínica. Se
// muestra embebido en el modal del turno: next.config.ts permite enmarcar
// ESTA ruta solo desde nuestro propio origen. `?descargar=1` lo baja.
export async function GET(request: NextRequest, { params }: RouteParams) {
  const { user, tenantId, activeLugarId, response } = await requireUser();
  if (response) return response;
  if (user.role === "SECRETARY" && activeLugarId === null) return new Response(null, { status: 404 });

  const { id } = await params;
  const comprobante = await prisma.turnoComprobante.findFirst({
    where: {
      turno: {
        id,
        doctorId: tenantId,
        ...(user.role === "SECRETARY" ? { lugarId: activeLugarId! } : {}),
      },
    },
    select: { datos: true, tipo: true, nombre: true },
  });
  if (!comprobante) return new Response(null, { status: 404 });

  const disposicion = request.nextUrl.searchParams.get("descargar") ? "attachment" : "inline";
  // El nombre puede tener acentos: va en ASCII y, completo, en filename*.
  const ascii = comprobante.nombre.normalize("NFD").replace(/[^\x20-\x7e]/g, "").replace(/["\\]/g, "");
  return new Response(new Uint8Array(comprobante.datos), {
    headers: {
      // Solo PDF o JPEG: se validó por los bytes al subirlo.
      "Content-Type": comprobante.tipo,
      "Content-Disposition": `${disposicion}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(comprobante.nombre)}`,
      // Un comprobante no cambia nunca: cache solo en el navegador.
      "Cache-Control": "private, max-age=86400, immutable",
      "X-Content-Type-Options": "nosniff",
      // Igual que los estudios: al PDF no se le pone `sandbox` (el visor del
      // navegador no lo mostraría); a la imagen sí.
      ...(comprobante.tipo === TIPO_PDF ? {} : { "Content-Security-Policy": "default-src 'none'; sandbox" }),
    },
  });
}
