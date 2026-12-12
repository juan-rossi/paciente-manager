import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { reservaPublicaInputSchema } from "@/lib/turno-schema";
import { getDoctorParaReserva, buscarSlotValido } from "@/lib/public-booking";
import { getClientIp } from "@/lib/request-ip";
import { rateLimitOk } from "@/lib/rate-limit";
import { verifyTurnstileToken } from "@/lib/turnstile";
import {
  generarTokenCancelacion,
  nombreCookieTurno,
  opcionesCookieTurno,
} from "@/lib/turno-cancelacion-publica";
import { conAgendaDelMedico } from "@/lib/agenda-lock";
import { esOrigenBusqueda } from "@/lib/metricas-busqueda-origen";
import { registrarMetricaBusqueda } from "@/lib/metricas-busqueda";
import { reservaRequiereSena, senaPublicaDe } from "@/lib/sena-reserva";
import { BYTES_MAXIMOS_ESTUDIO, nombreArchivoEstudio } from "@/lib/estudio-clinico";
import { normalizarArchivoEstudio, type ArchivoEstudio } from "@/lib/estudio-archivo";
import { analizarComprobanteSena, type AnalisisComprobante } from "@/lib/sena-comprobante-ia";

type RouteParams = { params: Promise<{ slug: string }> };

export async function POST(request: NextRequest, { params }: RouteParams) {
  const { slug } = await params;
  const ip = getClientIp(request);

  if (!(await rateLimitOk(ip, slug, "reservar"))) {
    return NextResponse.json(
      { error: "Demasiados intentos. Probá de nuevo en unos minutos." },
      { status: 429 }
    );
  }

  // Con seña (ver `src/lib/sena-reserva.ts`) llega como multipart: los datos
  // en `datos` (el mismo JSON de siempre) y el archivo en `comprobante`.
  let body: unknown = null;
  let archivo: Blob | null = null;
  if (request.headers.get("content-type")?.includes("multipart/form-data")) {
    const form = await request.formData().catch(() => null);
    const datos = form?.get("datos");
    try {
      body = typeof datos === "string" ? JSON.parse(datos) : null;
    } catch {
      body = null;
    }
    const adjunto = form?.get("comprobante");
    archivo = adjunto instanceof Blob && adjunto.size > 0 ? adjunto : null;
  } else {
    body = await request.json().catch(() => null);
  }
  // `turnstileToken` no es un dato del turno -- se saca aparte antes de
  // validar el resto contra `reservaPublicaInputSchema`, que no lo conoce.
  const turnstileToken =
    body && typeof body === "object" && typeof (body as Record<string, unknown>).turnstileToken === "string"
      ? ((body as Record<string, unknown>).turnstileToken as string)
      : "";
  // Igual que el token: el consentimiento de teleconsulta no es un dato del
  // turno en el schema compartido, se lee aparte.
  const consentimientoRemoto =
    body && typeof body === "object" && (body as Record<string, unknown>).consentimientoRemoto === true;
  // Tampoco es un dato del turno: de qué búsqueda pública llegó el paciente
  // al perfil (para las métricas del médico en /admin).
  const origenBusqueda =
    body && typeof body === "object" ? (body as Record<string, unknown>).origenBusqueda : undefined;
  const parsed = reservaPublicaInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Datos inválidos.", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  if (!(await verifyTurnstileToken(turnstileToken, ip))) {
    return NextResponse.json(
      { error: "No pudimos verificar que sos una persona. Volvé a intentar." },
      { status: 400 }
    );
  }

  const doctor = await getDoctorParaReserva(slug);
  if (!doctor) {
    return NextResponse.json({ error: "Médico no encontrado." }, { status: 404 });
  }

  const inicio = new Date(parsed.data.inicio);
  if (Number.isNaN(inicio.getTime())) {
    return NextResponse.json({ error: "Fecha y hora inválidas." }, { status: 400 });
  }
  if (inicio.getTime() < Date.now()) {
    return NextResponse.json({ error: "Elegí un horario futuro." }, { status: 400 });
  }

  // Una reserva pública nunca puede ser un sobreturno -- solo puede ocupar
  // un slot realmente libre de la grilla. El `lugarId` del turno sale de
  // acá, nunca del body -- un cliente no autenticado no es una fuente
  // confiable para ese dato.
  const slotValido = await buscarSlotValido(doctor, inicio);
  if (!slotValido) {
    return NextResponse.json({ error: "Ese horario ya no está disponible." }, { status: 409 });
  }

  // Teleconsulta: sin el consentimiento del paciente (Ley 27.553) no se
  // reserva. El tipo sale del lugar del slot, no del body.
  const lugar = await prisma.lugarDeTrabajo.findUnique({
    where: { id: slotValido.lugarId },
    select: { tipo: true },
  });
  const esTeleconsulta = lugar?.tipo === "VIRTUAL";
  if (esTeleconsulta && !consentimientoRemoto) {
    return NextResponse.json(
      { error: "Para una teleconsulta tenés que aceptar la atención por videollamada." },
      { status: 400 }
    );
  }

  // Teleconsulta: el formulario solo ofrece las coberturas que el médico
  // acepta por videollamada; cualquier otra se rechaza.
  if (esTeleconsulta && parsed.data.obraSocial) {
    const cobertura = await prisma.doctorPrepaga.findFirst({
      where: { doctorId: doctor.id, aceptaTeleconsulta: true, prepaga: { nombre: parsed.data.obraSocial } },
      select: { prepagaId: true },
    });
    if (!cobertura) {
      return NextResponse.json(
        { error: "Este profesional no atiende esa cobertura por teleconsulta. Elegí otra o Particular." },
        { status: 400 }
      );
    }
  }

  // Seña: se decide con la configuración del médico, el lugar del slot y la
  // cobertura elegida, nunca con algo que diga el cliente. El archivo se
  // valida por sus bytes (PDF, o imagen que se re-codifica a JPEG sin
  // metadatos) antes de tomar la agenda, que es lo caro.
  const sena = senaPublicaDe(doctor);
  const requiereSena = reservaRequiereSena(sena, {
    lugarTipo: lugar?.tipo,
    obraSocial: parsed.data.obraSocial,
  });
  let comprobante: (ArchivoEstudio & { nombre: string }) | null = null;
  let analisis: AnalisisComprobante | null = null;
  if (requiereSena && sena) {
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
    comprobante = {
      ...normalizado,
      nombre: nombreArchivoEstudio(original || "comprobante", normalizado.tipo),
    };

    // Lectura con IA (ayuda para el médico, ver `src/lib/sena-comprobante-ia.ts`).
    // Si falla o tarda, la reserva sigue sin análisis. Frena la reserva lo que
    // claramente no es la seña (no es un comprobante, monto menor, otro
    // destinatario, fecha vieja, comprobante repetido): el paciente lo
    // corrige y vuelve a intentar.
    analisis = await analizarComprobanteSena({
      doctor,
      datos: normalizado.datos,
      tipo: normalizado.tipo,
      montoEsperado: sena.monto,
      alias: sena.alias,
      titular: sena.titular,
      buscarDuplicado: async (numeroOperacion) =>
        (
          await prisma.turno.findFirst({
            where: { doctorId: doctor.id, senaNumeroOperacion: numeroOperacion },
            orderBy: { createdAt: "desc" },
            select: { inicio: true },
          })
        )?.inicio ?? null,
    });
    if (analisis?.rechazo) {
      // `rechazoComprobante` lo muestra el formulario pegado al archivo; `error`
      // queda para un cliente viejo.
      return NextResponse.json(
        {
          error: `${analisis.rechazo.titulo}: ${analisis.rechazo.problemas.map((p) => p.replace(/\.$/, "")).join("; ")}.`,
          rechazoComprobante: analisis.rechazo,
        },
        { status: 422 }
      );
    }
  }

  const fin = new Date(inicio.getTime() + doctor.slotDurationMinutes * 60_000);

  const patient = parsed.data.dni
    ? await prisma.patient.findFirst({
        where: { doctorId: doctor.id, nroDocumento: parsed.data.dni, deletedAt: null },
        select: { id: true },
      })
    : null;

  const { token, hash } = generarTokenCancelacion();

  // Los chequeos que dependen de otros turnos y el alta van con la agenda
  // del médico tomada: dos pacientes reservando el mismo horario a la vez no
  // pueden quedarse ambos con él (ver `conAgendaDelMedico`).
  const resultado = await conAgendaDelMedico(doctor.id, async (tx) => {
    const existente = await tx.turno.findFirst({
      where: { doctorId: doctor.id, inicio, estado: "CONFIRMADO" },
      select: { id: true },
    });
    if (existente) return { error: "Ese turno ya fue reservado. Elegí otro horario." } as const;

    // Un visitante no autenticado no puede reservar un turno nuevo si ya
    // tiene uno futuro con este médico -- sin esto, alguien con un DNI fijo
    // (real o inventado) podría ocupar muchos horarios distintos en una
    // sola tanda de reservas. No aplica a turnos cargados desde el panel
    // (esos sí pueden acumular varios a propósito, ej. controles seguidos).
    //
    // Va DESPUÉS de validar el horario a propósito: si fuera antes, con un
    // horario inventado se podía preguntar gratis y sin dejar rastro si un
    // DNI ajeno tiene turno con este médico (un dato de salud: "se atiende
    // con un psiquiatra"). Así, cada consulta exige un horario real y libre,
    // y si el DNI no tenía turno se crea una reserva que el médico ve.
    const turnoFuturoDelPaciente = await tx.turno.findFirst({
      where: {
        doctorId: doctor.id,
        dni: parsed.data.dni,
        estado: "CONFIRMADO",
        inicio: { gte: new Date() },
      },
      select: { id: true },
    });
    if (turnoFuturoDelPaciente) {
      return {
        error: "Ya tenés un turno reservado con este médico. Si necesitás cambiarlo, contactalo directamente.",
      } as const;
    }

    const turno = await tx.turno.create({
      data: {
        cancelTokenHash: hash,
        inicio,
        fin,
        nombreYApellido: parsed.data.nombreYApellido,
        fechaNacimiento: parsed.data.fechaNacimiento ? new Date(parsed.data.fechaNacimiento) : null,
        dni: parsed.data.dni,
        telefono: parsed.data.telefono,
        obraSocial: parsed.data.obraSocial,
        obraSocialNro: parsed.data.obraSocialNro,
        patientId: patient?.id ?? null,
        creadoPorId: doctor.id,
        doctorId: doctor.id,
        lugarId: slotValido.lugarId,
        origen: "ONLINE",
        teleconsulta: esTeleconsulta,
        consentimientoRemotoAt: esTeleconsulta ? new Date() : null,
        // Queda "Pendiente de comprobación de pago" hasta que el médico o
        // el asistente revise el comprobante (`senaVerificadaAt`).
        ...(sena && comprobante
          ? {
              senaMonto: sena.monto,
              senaDevolucionHoras: sena.devolucionHoras,
              senaComprobanteTipo: comprobante.tipo,
              ...(analisis
                ? { senaAnalisisIA: analisis, senaNumeroOperacion: analisis.numeroOperacion }
                : {}),
              comprobante: {
                create: {
                  nombre: comprobante.nombre,
                  tipo: comprobante.tipo,
                  tamano: comprobante.datos.length,
                  datos: new Uint8Array(comprobante.datos),
                },
              },
            }
          : {}),
      },
    });
    return { turno } as const;
  });

  if ("error" in resultado) {
    return NextResponse.json({ error: resultado.error }, { status: 409 });
  }
  const { turno } = resultado;

  if (esOrigenBusqueda(origenBusqueda)) {
    await registrarMetricaBusqueda([doctor.id], origenBusqueda, "reservas");
  }

  const res = NextResponse.json(
    {
      ok: true,
      inicio: turno.inicio.toISOString(),
      fin: turno.fin.toISOString(),
      pagoPendiente: turno.senaMonto != null,
    },
    { status: 201 }
  );
  res.cookies.set(nombreCookieTurno(slug), token, opcionesCookieTurno(turno.fin));
  return res;
}
