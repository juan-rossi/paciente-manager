import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ORIGENES_BUSQUEDA } from "@/lib/metricas-busqueda-origen";
import { registrarMetricaBusqueda } from "@/lib/metricas-busqueda";
import { rateLimitOk } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/request-ip";

// Impresiones y visitas de los médicos en los resultados del directorio y la
// orientación. Lo manda `RastreoBusqueda` con `navigator.sendBeacon`, que
// postea texto plano: el cuerpo se lee como texto y se parsea a mano. Las
// reservas no pasan por acá: las cuenta `/api/directorio/[slug]/reservar`
// cuando el turno se crea de verdad.
const inputSchema = z.object({
  origen: z.enum(ORIGENES_BUSQUEDA),
  tipo: z.enum(["impresiones", "visitas"]),
  doctorIds: z.array(z.string().min(1).max(40)).min(1).max(60),
});

// Crawlers que ejecutan JS (Googlebot renderiza las páginas) no son visitantes.
const BOT_UA = /bot|crawl|spider|slurp|headless|lighthouse|preview/i;

export async function POST(request: NextRequest) {
  if (BOT_UA.test(request.headers.get("user-agent") ?? "")) {
    return new NextResponse(null, { status: 204 });
  }
  const ip = getClientIp(request);
  let body: unknown = null;
  try {
    body = JSON.parse(await request.text());
  } catch {
    // cuerpo inválido: lo rechaza el schema
  }
  const parsed = inputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }
  if (!(await rateLimitOk(ip, "global", "metricas-busqueda"))) {
    return NextResponse.json({ error: "Demasiados pedidos." }, { status: 429 });
  }
  const { origen, tipo, doctorIds } = parsed.data;
  // Una visita es un médico puntual: no se acepta un lote.
  await registrarMetricaBusqueda(tipo === "visitas" ? doctorIds.slice(0, 1) : doctorIds, origen, tipo);
  return new NextResponse(null, { status: 204 });
}
