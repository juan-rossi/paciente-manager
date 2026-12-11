import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireDoctor } from "@/lib/api-auth";
import { normalizarAliasCobro } from "@/lib/teleconsulta-cobro";
import {
  esDevolucionHorasValida,
  SENA_PORCENTAJE_MAX,
  SENA_PORCENTAJE_MIN,
} from "@/lib/sena-reserva";

// Configuración > Visibilidad > Agenda pública > Seña al reservar (ver
// `src/lib/sena-reserva.ts`). El alias es el mismo de la teleconsulta
// (`User.aliasCobro`): cargarlo acá también lo cambia allá.
const senaSchema = z.object({
  senaHabilitada: z.boolean(),
  senaPorcentaje: z.number().int().min(SENA_PORCENTAJE_MIN).max(SENA_PORCENTAJE_MAX),
  senaSoloParticulares: z.boolean(),
  senaDevolucionHoras: z.number().int().nullable().refine(esDevolucionHorasValida, "Política inválida."),
  aliasCobro: z.string().max(60).nullable(),
  titularCobro: z.string().trim().max(80).nullable(),
});

export async function PATCH(request: NextRequest) {
  const { user, response } = await requireDoctor({ escritura: true });
  if (response) return response;

  const body = await request.json().catch(() => null);
  const parsed = senaSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
  }

  const alias = normalizarAliasCobro(parsed.data.aliasCobro);
  if (!alias.ok) return NextResponse.json({ error: alias.error }, { status: 400 });

  // Sin monto o sin alias el paciente no sabe cuánto ni a dónde transferir.
  if (parsed.data.senaHabilitada) {
    if (!user.montoConsultaParticular) {
      return NextResponse.json(
        { error: "Cargá el valor de la consulta particular en Coberturas para pedir seña." },
        { status: 400 }
      );
    }
    if (!alias.valor) {
      return NextResponse.json({ error: "Cargá tu alias, CBU o CVU para pedir seña." }, { status: 400 });
    }
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      senaHabilitada: parsed.data.senaHabilitada,
      senaPorcentaje: parsed.data.senaPorcentaje,
      senaSoloParticulares: parsed.data.senaSoloParticulares,
      senaDevolucionHoras: parsed.data.senaDevolucionHoras,
      aliasCobro: alias.valor,
      titularCobro: parsed.data.titularCobro || null,
    },
    select: {
      senaHabilitada: true,
      senaPorcentaje: true,
      senaSoloParticulares: true,
      senaDevolucionHoras: true,
      aliasCobro: true,
      titularCobro: true,
    },
  });
  return NextResponse.json(updated);
}
