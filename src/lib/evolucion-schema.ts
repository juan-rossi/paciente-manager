import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { procedimientosSchema } from "@/lib/procedimientos";
import { esFechaValida, MENSAJE_FECHA_INVALIDA, TEXTO_LARGO } from "@/lib/limites-texto";

const optionalText = z
  .string()
  .trim()
  .max(TEXTO_LARGO, `Máximo ${TEXTO_LARGO} caracteres.`)
  .transform((value) => (value.length === 0 ? null : value))
  .nullable()
  .optional();

// Alta y edición de una entrada de evolución (sesión, para psicología). Sin
// un campo opcional, no se toca; vacío, se borra.
export const evolucionInput = z
  .object({
    fecha: z.string().trim().min(1, "La fecha es obligatoria.").refine(esFechaValida, MENSAJE_FECHA_INVALIDA),
    contenido: z.string().trim().max(TEXTO_LARGO, `Máximo ${TEXTO_LARGO} caracteres.`),
    // Dictado original cuando `contenido` es un resumen de IA.
    contenidoDictado: optionalText,
    // Solo sesiones de psicología.
    asistencia: z.enum(["PRESENTE", "AUSENTE", "CANCELADA"]).nullable().optional(),
    modalidad: z.enum(["PRESENCIAL", "ONLINE"]).nullable().optional(),
    riesgo: z.enum(["SIN_RIESGO", "BAJO", "MODERADO", "ALTO"]).nullable().optional(),
    notasPrivadas: optionalText,
    // Solo cirugía plástica (ver usaProcedimientos()). Vacío, se borra.
    procedimientos: procedimientosSchema.optional(),
  })
  // Una sesión a la que el consultante no vino puede no tener notas.
  .refine(
    (data) =>
      data.contenido.length > 0 || data.asistencia === "AUSENTE" || data.asistencia === "CANCELADA",
    { message: "El contenido es obligatorio.", path: ["contenido"] }
  );

export type EvolucionInput = z.infer<typeof evolucionInput>;

// Los campos de sesión que vinieron en el pedido, listos para Prisma (los
// que no vinieron no se tocan).
export function camposSesion(data: EvolucionInput) {
  const campos: Partial<Pick<EvolucionInput, "asistencia" | "modalidad" | "riesgo" | "notasPrivadas">> = {};
  if (data.asistencia !== undefined) campos.asistencia = data.asistencia;
  if (data.modalidad !== undefined) campos.modalidad = data.modalidad;
  if (data.riesgo !== undefined) campos.riesgo = data.riesgo;
  if (data.notasPrivadas !== undefined) campos.notasPrivadas = data.notasPrivadas;
  return campos;
}

// Los procedimientos (cirugía plástica) listos para Prisma: sin el campo en
// el pedido no se tocan; una lista vacía borra la columna.
export function camposProcedimientos(data: EvolucionInput) {
  if (data.procedimientos === undefined) return {};
  return { procedimientos: data.procedimientos.length > 0 ? data.procedimientos : Prisma.DbNull };
}
