import { z } from "zod";

// Productos o implantes que se aplicaron o colocaron en una consulta de
// cirugía plástica (ver usaProcedimientos()), para la trazabilidad: ante una
// complicación o una alerta del fabricante hay que poder saber qué lote tiene
// cada paciente. Se guardan en PatientEvolucion.procedimientos (JSON).
export type Procedimiento = {
  // Producto con su marca (ej. "Toxina botulínica Botox", "Implante redondo
  // Motiva 325 cc").
  producto: string;
  // Lote o número de serie.
  lote: string;
  vencimiento: string;
  // Unidades, mililitros, jeringas... con la unidad (ej. "20 U", "1 ml").
  cantidad: string;
  zona: string;
};

export const MAX_PROCEDIMIENTOS = 30;

const texto = (max: number) => z.string().trim().max(max, `Máximo ${max} caracteres.`);

export const procedimientoSchema = z.object({
  producto: texto(200).min(1, "Indicá el producto de cada procedimiento."),
  lote: texto(100).default(""),
  vencimiento: texto(40).default(""),
  cantidad: texto(60).default(""),
  zona: texto(200).default(""),
});

export const procedimientosSchema = z
  .array(procedimientoSchema)
  .max(MAX_PROCEDIMIENTOS, `Máximo ${MAX_PROCEDIMIENTOS} procedimientos por consulta.`);

// Lo guardado en la base (JSON de Postgres, que reordena las claves) como
// lista con las claves siempre en el mismo orden. Descarta lo que no tenga
// forma de procedimiento.
export function procedimientosDesdeDb(value: unknown): Procedimiento[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const parsed = procedimientoSchema.safeParse(item);
    if (!parsed.success) return [];
    const { producto, lote, vencimiento, cantidad, zona } = parsed.data;
    return [{ producto, lote, vencimiento, cantidad, zona }];
  });
}

export function procedimientoVacio(): Procedimiento {
  return { producto: "", lote: "", vencimiento: "", cantidad: "", zona: "" };
}

// Una línea por procedimiento: "Toxina Botox · 20 U · Glabela · Lote C1234 ·
// Vence 03/2027".
export function describirProcedimiento(p: Procedimiento): string {
  return [
    p.producto,
    p.cantidad,
    p.zona,
    p.lote && `Lote ${p.lote}`,
    p.vencimiento && `Vence ${p.vencimiento}`,
  ]
    .filter(Boolean)
    .join(" · ");
}
