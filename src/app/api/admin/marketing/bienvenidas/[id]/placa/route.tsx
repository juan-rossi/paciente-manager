import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/api-auth";
import {
  esFormatoPlaca,
  generoDeTitulo,
  palabraBienvenida,
  type FormatoPlaca,
  type GeneroPlaca,
} from "@/lib/marketing-bienvenidas-texto";
import {
  medicoConAgendaVirtual,
  medicoEnDirectorio,
  PLACA_MEDICO_SELECT,
  renderPlaca,
} from "@/lib/placa-redes";

type RouteParams = { params: Promise<{ id: string }> };

// Placa de bienvenida que publica Semio360 en sus redes. El diseño es el
// compartido con la placa que el médico comparte desde Mi perfil
// (src/lib/placa-redes.tsx); acá cambian el saludo y la llamada.
export async function GET(request: NextRequest, { params }: RouteParams) {
  const { response } = await requireAdmin();
  if (response) return response;

  const { id } = await params;
  const medico = await prisma.user.findFirst({
    where: { id, role: "DOCTOR" },
    select: PLACA_MEDICO_SELECT,
  });
  if (!medico) {
    return NextResponse.json({ error: "Médico no encontrado." }, { status: 404 });
  }

  const generoParam = request.nextUrl.searchParams.get("genero");
  const genero: GeneroPlaca | null =
    generoParam === "MASCULINO" || generoParam === "FEMENINO"
      ? generoParam
      : generoDeTitulo(medico.tituloCortesia);

  const formatoParam = request.nextUrl.searchParams.get("formato");
  const formato: FormatoPlaca = esFormatoPlaca(formatoParam) ? formatoParam : "vertical";

  // Se puede preparar la placa de un médico que todavía no figura en el
  // directorio; ahí el pie no manda a un perfil que no existe.
  const llamada = !medicoEnDirectorio(medico)
    ? "Conocé más en semio360.com"
    : medicoConAgendaVirtual(medico)
      ? "Reservá turno online"
      : `${genero === "FEMENINO" ? "Encontrala" : "Encontralo"} en el directorio`;

  return renderPlaca({
    medico,
    formato,
    encabezado: `${palabraBienvenida(genero)} a Semio360`,
    llamada,
    headers: {
      "Cache-Control": "private, no-store",
      ...(request.nextUrl.searchParams.get("descargar") === "1"
        ? { "Content-Disposition": `attachment; filename="bienvenida-${id}-${formato}.png"` }
        : {}),
    },
  });
}
