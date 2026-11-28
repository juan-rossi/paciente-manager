import Anthropic from "@anthropic-ai/sdk";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { Especialidad } from "@/lib/especialidad";
import { orientacionIaHabilitada } from "@/lib/feature-flags";
import { detectarBanderaRoja } from "@/lib/orientacion/banderas-rojas";
import { clasificarRelato, MAX_ACLARACIONES, type Clasificacion, type ParaQuien } from "@/lib/orientacion/clasificar";
import { buscarMedicosParaDerivar, generalistasPara } from "@/lib/orientacion/derivar";
import { crearSesionOrientacion, leerSesionOrientacion } from "@/lib/orientacion/sesion";
import type { RespuestaOrientacion } from "@/lib/orientacion/tipos";
import { prisma } from "@/lib/prisma";
import { rateLimitOk } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/request-ip";
import { verifyTurnstileToken } from "@/lib/turnstile";

// Una clasificación con Haiku tarda unos segundos; el margen cubre reintentos
// del SDK ante un 429/5xx de Anthropic.
export const maxDuration = 30;

// Slug fijo de los topes globales de gasto (ver LIMITES en rate-limit.ts).
const SLUG_GLOBAL = "global";

const ERROR_CUPO_GLOBAL = "Hay muchas consultas en este momento. Probá de nuevo más tarde.";

const inputSchema = z.object({
  relato: z.string().trim().min(10, "Contanos un poco más para poder orientarte.").max(2000),
  paraQuien: z.enum(["adulto", "nino", "mayor"]),
  ciudad: z
    .object({ nombre: z.string().trim().max(120), lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) })
    .nullish(),
  aclaraciones: z
    .array(z.object({ pregunta: z.string().trim().max(300), respuesta: z.string().trim().min(1).max(500) }))
    .max(MAX_ACLARACIONES)
    .default([]),
  // Sin consentimiento explícito no se procesa nada: el relato es un dato de salud.
  consentimiento: z.literal(true),
  // El paciente vio la pantalla de urgencia y eligió seguir igual.
  descartoUrgencia: z.boolean().default(false),
  turnstileToken: z.string().max(4096).optional(),
  sesion: z.string().max(200).optional(),
});

type Evento = {
  paraQuien: ParaQuien;
  resultado: "urgencia" | "pregunta" | "derivacion";
  bandera?: string;
  clasificacion?: Clasificacion | null;
  especialidad?: Especialidad;
  ciudad?: string;
  cantidadMedicos?: number;
  aclaraciones: number;
};

// Solo métricas del embudo, nunca el texto (ver `OrientacionEvento`). Si falla
// no le corta la respuesta al paciente.
async function registrarEvento(e: Evento) {
  try {
    await prisma.orientacionEvento.create({
      data: {
        paraQuien: e.paraQuien,
        resultado: e.resultado,
        bandera: e.bandera ?? null,
        urgencia: e.clasificacion?.urgencia ?? null,
        confianza: e.clasificacion?.confianza ?? null,
        especialidadIa: e.clasificacion?.especialidad ?? null,
        especialidad: e.especialidad ?? null,
        ciudad: e.ciudad ?? null,
        cantidadMedicos: e.cantidadMedicos ?? null,
        aclaraciones: e.aclaraciones,
      },
    });
  } catch (error) {
    console.error("[orientacion] no se pudo registrar el evento", error);
  }
}

function responder(body: RespuestaOrientacion) {
  return NextResponse.json(body);
}

export async function POST(request: NextRequest) {
  if (!orientacionIaHabilitada()) {
    return NextResponse.json({ error: "No encontrado." }, { status: 404 });
  }

  const ip = getClientIp(request);
  const parsed = inputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const primerError = parsed.error.issues[0];
    const mensaje =
      primerError?.path[0] === "consentimiento"
        ? "Para orientarte necesitamos que aceptes cómo usamos lo que nos contás."
        : primerError?.path[0] === "relato" && primerError.message
          ? primerError.message
          : "Revisá los datos e intentá de nuevo.";
    return NextResponse.json({ error: mensaje }, { status: 400 });
  }
  const input = parsed.data;

  // La sesión se reusa tal cual (no se renueva): un captcha, una consulta.
  let sesion: string;
  let sesionId: string;
  const idPrevio = leerSesionOrientacion(input.sesion);
  if (idPrevio && input.sesion) {
    sesion = input.sesion;
    sesionId = idPrevio;
  } else {
    if (!(await verifyTurnstileToken(input.turnstileToken ?? "", ip))) {
      return NextResponse.json(
        { error: "No pudimos verificar que sos una persona. Volvé a intentar.", code: "VERIFICACION" },
        { status: 400 }
      );
    }
    sesion = crearSesionOrientacion();
    sesionId = leerSesionOrientacion(sesion)!;
  }

  // Por IP y por sesión. Va después del captcha: sin verificar no se cuenta.
  if (!(await rateLimitOk(ip, sesionId, "orientacion"))) {
    return NextResponse.json(
      {
        error: "Llegaste al máximo de consultas seguidas. Volvé a empezar o probá de nuevo en un rato.",
        code: "VERIFICACION",
      },
      { status: 429 }
    );
  }
  const base = { paraQuien: input.paraQuien, ciudad: input.ciudad?.nombre, aclaraciones: input.aclaraciones.length };

  // 1. Reglas fijas, antes de la IA.
  if (!input.descartoUrgencia) {
    const textoCompleto = [input.relato, ...input.aclaraciones.map((a) => a.respuesta)].join("\n");
    const bandera = detectarBanderaRoja(textoCompleto);
    if (bandera) {
      await registrarEvento({ ...base, resultado: "urgencia", bandera });
      return responder({ sesion, tipo: "urgencia", motivo: bandera });
    }
  }

  // 2. Clasificación. Los topes globales de gasto se cuentan recién acá: solo
  // los pedidos que de verdad llaman a la IA consumen cupo.
  const [cupoHora, cupoDia] = await Promise.all([
    rateLimitOk(ip, SLUG_GLOBAL, "orientacion-hora"),
    rateLimitOk(ip, SLUG_GLOBAL, "orientacion-dia"),
  ]);
  if (!cupoHora || !cupoDia) {
    console.error(`[orientacion] tope global de ${cupoDia ? "la hora" : "el día"} alcanzado`);
    return NextResponse.json({ error: ERROR_CUPO_GLOBAL }, { status: 429 });
  }

  let clasificacion: Clasificacion | null;
  try {
    clasificacion = await clasificarRelato({
      relato: input.relato,
      paraQuien: input.paraQuien,
      aclaraciones: input.aclaraciones,
    });
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) {
      return NextResponse.json(
        { error: "Hay muchas consultas en este momento. Probá de nuevo en unos segundos." },
        { status: 429 }
      );
    }
    // Solo el error: nunca el relato en los logs.
    console.error("[orientacion] error llamando a Anthropic", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "No pudimos procesar tu consulta. Probá de nuevo." }, { status: 502 });
  }

  if (clasificacion?.urgencia === "emergencia" && !input.descartoUrgencia) {
    await registrarEvento({ ...base, resultado: "urgencia", clasificacion });
    return responder({ sesion, tipo: "urgencia", motivo: "emergencia" });
  }

  if (clasificacion?.pregunta && clasificacion.confianza !== "alta") {
    await registrarEvento({ ...base, resultado: "pregunta", clasificacion });
    return responder({ sesion, tipo: "pregunta", pregunta: clasificacion.pregunta });
  }

  // 3. Derivación. Si la IA se negó o no respondió algo legible, generalista.
  const especialidad = clasificacion?.especialidad ?? generalistasPara(input.paraQuien)[0];
  const motivo =
    clasificacion?.motivo ??
    "Un médico generalista puede evaluarte en persona y, si hace falta, derivarte al especialista indicado.";
  const derivacion = await buscarMedicosParaDerivar({
    especialidad,
    paraQuien: input.paraQuien,
    lat: input.ciudad?.lat,
    lng: input.ciudad?.lng,
  });

  await registrarEvento({
    ...base,
    resultado: "derivacion",
    clasificacion,
    especialidad: derivacion.especialidad,
    cantidadMedicos: derivacion.doctores.length,
  });

  return responder({
    sesion,
    tipo: "resultado",
    urgencia: clasificacion?.urgencia ?? "programada",
    especialidad,
    especialidadMedicos: derivacion.especialidad,
    motivo,
    doctores: derivacion.doctores,
  });
}
