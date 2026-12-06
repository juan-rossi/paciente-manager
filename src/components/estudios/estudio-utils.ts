"use client";

import { achicarFoto } from "@/components/fotos/foto-utils";
import {
  BYTES_MAXIMOS_ESTUDIO,
  LADO_MAXIMO_IMAGEN_ESTUDIO,
  TIPO_PDF,
  type EstudioValue,
} from "@/lib/estudio-clinico";

export const ACCEPT_ESTUDIO = "application/pdf,image/jpeg,image/png,image/webp";

export function esPdf(estudio: Pick<EstudioValue, "tipo">): boolean {
  return estudio.tipo === TIPO_PDF;
}

export function urlEstudio(patientId: string, estudio: Pick<EstudioValue, "id">, descargar = false): string {
  return `/api/patients/${patientId}/estudios/${estudio.id}${descargar ? "?descargar=1" : ""}`;
}

export function formatTamano(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString("es-AR", { maximumFractionDigits: 1 })} MB`;
}

function esArchivoPdf(archivo: File): boolean {
  return archivo.type === TIPO_PDF || /\.pdf$/i.test(archivo.name);
}

// Lo que se puede saber antes de subir: si es PDF o imagen y, si es PDF, si
// entra (las imágenes se achican en el navegador, así que siempre entran).
// Null si está bien.
export function problemaArchivoEstudio(archivo: File): string | null {
  if (esArchivoPdf(archivo)) {
    if (archivo.size > BYTES_MAXIMOS_ESTUDIO) {
      return `«${archivo.name}» pesa ${formatTamano(archivo.size)} y el máximo es ${formatTamano(BYTES_MAXIMOS_ESTUDIO)}. Probá comprimirlo o escanearlo con menos resolución.`;
    }
    return null;
  }
  if (/^image\/(jpeg|png|webp)$/.test(archivo.type)) return null;
  return `«${archivo.name}» no es un PDF ni una imagen (JPG o PNG).`;
}

// El título sugerido a partir del nombre del archivo ("eco abdominal.pdf" ->
// "eco abdominal"), salvo los nombres genéricos de cámaras y escáneres.
export function tituloDesdeArchivo(archivo: File): string {
  const base = archivo.name.replace(/\.[^.]*$/, "").replace(/[_-]+/g, " ").trim();
  if (/^(img|dsc|scan|scanned|document|documento|whatsapp image|image|pxl|photo|foto)\b/i.test(base)) return "";
  if (/^[\d\s.]+$/.test(base)) return "";
  return base.slice(0, 80);
}

// Un estudio elegido en el diálogo de una evolución, todavía sin subir (se
// sube al guardar la evolución).
export type EstudioPendiente = { clave: string; archivo: File; titulo: string };

// Sube un archivo como estudio. Las imágenes se achican antes (Vercel corta
// los cuerpos de más de 4,5 MB); el servidor igual las valida y re-codifica.
export async function subirEstudio(
  patientId: string,
  archivo: File,
  campos: { titulo: string; nota?: string; fecha?: string; evolucionId?: string }
): Promise<EstudioValue> {
  const problema = problemaArchivoEstudio(archivo);
  if (problema) throw new Error(problema);

  let contenido: Blob = archivo;
  let nombre = archivo.name;
  if (!esArchivoPdf(archivo)) {
    try {
      contenido = await achicarFoto(archivo, LADO_MAXIMO_IMAGEN_ESTUDIO);
      nombre = nombre.replace(/\.[^.]*$/, "") + ".jpg";
    } catch {
      throw new Error(`No se pudo leer la imagen «${archivo.name}». Probá con un JPG o un PDF.`);
    }
  }

  const datos = new FormData();
  datos.append("archivo", contenido, nombre);
  datos.append("titulo", campos.titulo.trim());
  if (campos.nota) datos.append("nota", campos.nota);
  if (campos.fecha) datos.append("fecha", campos.fecha);
  if (campos.evolucionId) datos.append("evolucionId", campos.evolucionId);

  let res: Response;
  try {
    res = await fetch(`/api/patients/${patientId}/estudios`, { method: "POST", body: datos });
  } catch {
    throw new Error("No se pudo subir el estudio. Revisá la conexión.");
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? "No se pudo subir el estudio.");
  return body.estudio;
}

// Sube los estudios pendientes a una evolución ya guardada. Devuelve los que
// se subieron y los que fallaron (con el motivo de la primera falla).
export async function subirEstudiosPendientes(
  patientId: string,
  evolucionId: string,
  pendientes: readonly EstudioPendiente[]
): Promise<{ subidos: EstudioValue[]; fallidos: EstudioPendiente[]; motivo: string | null }> {
  const subidos: EstudioValue[] = [];
  const fallidos: EstudioPendiente[] = [];
  let motivo: string | null = null;
  for (const p of pendientes) {
    try {
      subidos.push(await subirEstudio(patientId, p.archivo, { titulo: p.titulo, evolucionId }));
    } catch (e) {
      fallidos.push(p);
      motivo ??= e instanceof Error ? e.message : "No se pudo subir el estudio.";
    }
  }
  return { subidos, fallidos, motivo };
}
