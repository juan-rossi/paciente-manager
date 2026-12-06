import { z } from "zod";
import { esFechaValida, TEXTO_CORTO, TEXTO_MEDIO } from "@/lib/limites-texto";

// Estudios adjuntos a la historia clínica (ver PatientEstudio en
// prisma/schema.prisma): un PDF o una imagen (la foto de un estudio impreso).
// Este módulo lo usa también el cliente: la validación de los bytes (con
// sharp) está aparte, en estudio-archivo.ts.

// Vercel corta los cuerpos de más de 4,5 MB; esto es el tope del servidor
// (el cliente avisa antes de subir).
export const BYTES_MAXIMOS_ESTUDIO = 4 * 1024 * 1024;
// Más que una foto clínica: tiene que leerse el texto de un informe.
export const LADO_MAXIMO_IMAGEN_ESTUDIO = 2400;

export const TIPO_PDF = "application/pdf";
export const TIPO_JPEG = "image/jpeg";

// Nombre con el que se descarga: el original sin la ruta ni caracteres raros,
// con la extensión que corresponde al contenido guardado.
export function nombreArchivoEstudio(original: string, tipo: string): string {
  const base =
    original
      .split(/[\\/]/)
      .pop()!
      .replace(/\.[^.]*$/, "")
      .replace(/[^\p{L}\p{N} ._()-]/gu, "")
      .trim()
      .slice(0, 120) || "estudio";
  return `${base}.${tipo === TIPO_PDF ? "pdf" : "jpg"}`;
}

const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres.`)
    .transform((v) => (v.length === 0 ? null : v))
    .nullable()
    .optional();

// Los campos de texto que acompañan el archivo (vienen en el FormData). Desde
// una evolución la fecha es opcional: si falta, toma la de la evolución.
export const estudioInput = z
  .object({
    evolucionId: textoOpcional(TEXTO_CORTO),
    fecha: textoOpcional(TEXTO_CORTO),
    titulo: z
      .string()
      .trim()
      .min(1, "Indicá qué estudio es.")
      .max(TEXTO_CORTO, `Máximo ${TEXTO_CORTO} caracteres.`),
    nota: textoOpcional(TEXTO_MEDIO),
  })
  .refine((d) => (d.fecha == null ? d.evolucionId != null : esFechaValida(d.fecha)), {
    message: "Indicá la fecha del estudio.",
    path: ["fecha"],
  });

// Lo que la UI necesita de un estudio (sin los bytes: esos se piden aparte).
export type EstudioValue = {
  id: string;
  evolucionId: string | null;
  fecha: string;
  titulo: string;
  nota: string | null;
  nombre: string;
  tipo: string;
  tamano: number;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function estudioFromDb(e: any): EstudioValue {
  const fecha = typeof e.fecha === "string" ? e.fecha : new Date(e.fecha).toISOString();
  return {
    id: e.id,
    evolucionId: e.evolucionId ?? null,
    fecha: fecha.slice(0, 10),
    titulo: e.titulo,
    nota: e.nota ?? null,
    nombre: e.nombre,
    tipo: e.tipo,
    tamano: e.tamano,
  };
}

// Estudios visibles: no eliminados y de una evolución que tampoco lo esté.
export const WHERE_ESTUDIO_VISIBLE = {
  deletedAt: null,
  OR: [{ evolucionId: null }, { evolucion: { deletedAt: null } }],
};

// Campos de PatientEstudio sin los bytes, para listarlos.
export const SELECT_ESTUDIO_SIN_DATOS = {
  id: true,
  evolucionId: true,
  fecha: true,
  titulo: true,
  nota: true,
  nombre: true,
  tipo: true,
  tamano: true,
} as const;

// Sugerencias para el título (se puede escribir cualquier otro).
export const TITULOS_ESTUDIO_SUGERIDOS = [
  "Laboratorio",
  "Ecografía",
  "Radiografía",
  "Tomografía",
  "Resonancia magnética",
  "Electrocardiograma",
  "Ecocardiograma",
  "Mamografía",
  "Densitometría",
  "Espirometría",
  "Anatomía patológica",
  "Informe de interconsulta",
] as const;
