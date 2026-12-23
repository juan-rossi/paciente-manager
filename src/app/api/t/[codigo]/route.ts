import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/request-ip";
import { rateLimitOk } from "@/lib/rate-limit";
import { limpiarAperturasSinTurnos } from "@/lib/horario-excepcional";
import { buscarTurnoPorLinkCodigo, LINK_CODIGO_REGEX, pagoParaConfirmar } from "@/lib/turno-link-paciente";
import { BYTES_MAXIMOS_ESTUDIO, nombreArchivoEstudio } from "@/lib/estudio-clinico";
import { normalizarArchivoEstudio } from "@/lib/estudio-archivo";
import { analizarComprobanteSena } from "@/lib/sena-comprobante-ia";
import { CANCELACION_ANTELACION_MINUTOS, puedeCancelarOnline } from "@/lib/turno-cancelacion-reglas";

type RouteParams = { params: Promise<{ codigo: string }> };

const bodySchema = z.object({ accion: z.enum(["si", "no"]) });

// El paciente confirma o cancela desde el link del recordatorio. Abrir el
// link (GET de la página) nunca cambia nada -- WhatsApp lo abre solo para
// armar la vista previa --, solo este POST que dispara el botón.
//
// Teleconsulta cobrada por adelantado (ver `pagoParaConfirmar`): confirmar
// llega como multipart, con `accion` y el comprobante en `comprobante`, y se
// guarda igual que la seña de una reserva online (`senaMonto`, `comprobante`,
// lectura con IA): el turno queda "Pendiente de comprobación" en la agenda.
export async function POST(request: NextRequest, { params }: RouteParams) {
  const { codigo } = await params;

  if (!(await rateLimitOk(getClientIp(request), codigo, "link-turno"))) {
    return NextResponse.json(
      { error: "Demasiados intentos. Probá de nuevo en unos minutos." },
      { status: 429 }
    );
  }

  let body: unknown = null;
  let archivo: Blob | null = null;
  if (request.headers.get("content-type")?.includes("multipart/form-data")) {
    const form = await request.formData().catch(() => null);
    body = { accion: form?.get("accion") };
    const adjunto = form?.get("comprobante");
    archivo = adjunto instanceof Blob && adjunto.size > 0 ? adjunto : null;
  } else {
    body = await request.json().catch(() => null);
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success || !LINK_CODIGO_REGEX.test(codigo)) {
    return NextResponse.json({ error: "Link inválido." }, { status: 400 });
  }

  const turno = await buscarTurnoPorLinkCodigo(codigo);
  if (!turno || turno.estado !== "CONFIRMADO" || turno.inicio <= new Date()) {
    return NextResponse.json({ error: "Este turno ya no se puede modificar." }, { status: 409 });
  }

  if (parsed.data.accion === "si") {
    const pago = pagoParaConfirmar(turno);
    if (pago) return confirmarConPago(turno, pago, archivo);

    // `confirmadoAt: null` en el where: confirmar dos veces no pisa la
    // fecha de la primera confirmación.
    await prisma.turno.updateMany({
      where: { id: turno.id, estado: "CONFIRMADO", confirmadoAt: null },
      data: { confirmadoAt: new Date() },
    });
    return NextResponse.json({ ok: true });
  }

  if (!puedeCancelarOnline(turno.inicio)) {
    return NextResponse.json(
      {
        error: `Ya no se puede cancelar online (hasta ${CANCELACION_ANTELACION_MINUTOS / 60} hora antes del turno). Comunicate con el consultorio.`,
      },
      { status: 409 }
    );
  }

  // Mismo efecto que cancelar desde el perfil público (ver
  // /api/directorio/[slug]/turno): libera el horario y aparece en
  // "Cancelados por pacientes".
  const { count } = await prisma.turno.updateMany({
    where: { id: turno.id, estado: "CONFIRMADO" },
    data: { estado: "CANCELADO", canceladoPorPacienteAt: new Date(), cancelTokenHash: null },
  });
  if (count > 0) await limpiarAperturasSinTurnos(turno.doctorId, turno.lugarId, turno.inicio);

  return NextResponse.json({ ok: true });
}

type TurnoDelLink = NonNullable<Awaited<ReturnType<typeof buscarTurnoPorLinkCodigo>>>;

async function confirmarConPago(
  turno: TurnoDelLink,
  pago: NonNullable<ReturnType<typeof pagoParaConfirmar>>,
  archivo: Blob | null
) {
  // El archivo se valida por sus bytes (PDF, o imagen que se re-codifica a
  // JPEG sin metadatos), igual que en la reserva online.
  if (!archivo) {
    return NextResponse.json({ error: "Adjuntá el comprobante de la transferencia." }, { status: 400 });
  }
  if (archivo.size > BYTES_MAXIMOS_ESTUDIO) {
    return NextResponse.json({ error: "El comprobante pesa más de 4 MB." }, { status: 413 });
  }
  const normalizado = await normalizarArchivoEstudio(Buffer.from(await archivo.arrayBuffer()));
  if (!normalizado) {
    return NextResponse.json(
      { error: "El comprobante tiene que ser un PDF o una imagen (JPG o PNG)." },
      { status: 400 }
    );
  }
  const original = archivo instanceof File ? archivo.name : "";
  const nombre = nombreArchivoEstudio(original || "comprobante", normalizado.tipo);

  // Lectura con IA (ver `src/lib/sena-comprobante-ia.ts`): frena lo que
  // claramente no es el pago de la consulta; si falla o tarda, se confirma
  // sin análisis y el consultorio lo revisa a mano.
  const analisis = await analizarComprobanteSena({
    doctor: { id: turno.doctorId, topeIAUsd: turno.doctor.topeIAUsd },
    datos: normalizado.datos,
    tipo: normalizado.tipo,
    montoEsperado: pago.monto,
    alias: pago.alias,
    titular: pago.titular,
    concepto: "la consulta",
    buscarDuplicado: async (numeroOperacion) =>
      (
        await prisma.turno.findFirst({
          where: { doctorId: turno.doctorId, senaNumeroOperacion: numeroOperacion, id: { not: turno.id } },
          orderBy: { createdAt: "desc" },
          select: { inicio: true },
        })
      )?.inicio ?? null,
  });
  if (analisis?.rechazo) {
    return NextResponse.json(
      {
        error: `${analisis.rechazo.titulo}: ${analisis.rechazo.problemas.map((p) => p.replace(/\.$/, "")).join("; ")}.`,
        rechazoComprobante: analisis.rechazo,
      },
      { status: 422 }
    );
  }

  // Todo junto: el turno queda confirmado con su pago "Pendiente de
  // comprobación" o no cambia nada. El where evita que dos envíos a la vez
  // carguen dos comprobantes.
  const confirmado = await prisma.$transaction(async (tx) => {
    const { count } = await tx.turno.updateMany({
      where: { id: turno.id, estado: "CONFIRMADO", confirmadoAt: null, senaComprobanteTipo: null },
      data: {
        confirmadoAt: new Date(),
        senaMonto: pago.monto,
        // La teleconsulta pagada se devuelve siempre que el paciente cancele
        // online (hasta 1 h antes, ver `puedeCancelarOnline`).
        senaDevolucionHoras: 0,
        senaComprobanteTipo: normalizado.tipo,
        ...(analisis ? { senaAnalisisIA: analisis, senaNumeroOperacion: analisis.numeroOperacion } : {}),
      },
    });
    if (count === 0) return false;
    await tx.turnoComprobante.create({
      data: {
        turnoId: turno.id,
        nombre,
        tipo: normalizado.tipo,
        tamano: normalizado.datos.length,
        datos: new Uint8Array(normalizado.datos),
      },
    });
    return true;
  });
  if (!confirmado) {
    return NextResponse.json({ error: "Este turno ya fue confirmado." }, { status: 409 });
  }
  return NextResponse.json({ ok: true, pagoPendiente: true });
}
