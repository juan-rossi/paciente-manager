import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireDoctor } from "@/lib/api-auth";
import { esFormatoPlaca, type FormatoPlaca } from "@/lib/marketing-bienvenidas-texto";
import {
  medicoConAgendaVirtual,
  medicoEnDirectorio,
  PLACA_MEDICO_SELECT,
  qrDataUrl,
  renderPlaca,
} from "@/lib/placa-redes";
import { absoluteUrl, getSiteUrl } from "@/lib/site-url";

// Placa para redes que el médico comparte desde Configuración › Perfil público. Solo
// la propia: el id sale de la sesión, nunca de la URL. Mismo diseño que la
// bienvenida del admin, con la voz del médico en el encabezado.
//
// ?formato=cuadrado|vertical|historia  ?qr=1 (QR al perfil)  ?descargar=1
export async function GET(request: NextRequest) {
  const { user, response } = await requireDoctor();
  if (response) return response;

  const medico = await prisma.user.findUnique({
    where: { id: user.id },
    select: PLACA_MEDICO_SELECT,
  });
  if (!medico) {
    return NextResponse.json({ error: "Médico no encontrado." }, { status: 404 });
  }
  // La placa manda al perfil: sin perfil en el directorio no hay a dónde.
  if (!medicoEnDirectorio(medico) || !medico.publicSlug) {
    return NextResponse.json(
      { error: "Tu perfil todavía no está publicado en el directorio." },
      { status: 409 }
    );
  }

  const params = request.nextUrl.searchParams;
  const formatoParam = params.get("formato");
  const formato: FormatoPlaca = esFormatoPlaca(formatoParam) ? formatoParam : "vertical";
  const conQr = params.get("qr") === "1";

  const agendaVirtual = medicoConAgendaVirtual(medico);
  // En la imagen el link no se puede tocar: se nombra el sitio (el de QA en
  // QA) y el link de verdad va en el texto que acompaña la publicación.
  const sitio = new URL(getSiteUrl()).host;
  const llamada = conQr
    ? agendaVirtual
      ? "Escaneá y sacá turno"
      : "Escaneá y conocé mi perfil"
    : agendaVirtual
      ? `Turnos online en ${sitio}`
      : `Encontrame en ${sitio}`;

  const qr = conQr ? await qrDataUrl(absoluteUrl(`/directorio/${medico.publicSlug}`)) : null;

  return renderPlaca({
    medico,
    formato,
    encabezado: agendaVirtual ? "Reservá tu turno online con" : "Conocé el perfil profesional de",
    llamada,
    qr,
    headers: {
      "Cache-Control": "private, no-store",
      ...(params.get("descargar") === "1"
        ? { "Content-Disposition": `attachment; filename="placa-${medico.publicSlug}-${formato}.png"` }
        : {}),
    },
  });
}
