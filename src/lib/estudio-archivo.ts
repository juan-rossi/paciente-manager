import sharp from "sharp";
import { detectarFormato } from "@/lib/imagen-perfil";
import { LADO_MAXIMO_IMAGEN_ESTUDIO, TIPO_JPEG, TIPO_PDF } from "@/lib/estudio-clinico";

// Validación y normalización del archivo de un estudio (ver estudio-clinico.ts).
// Nunca se confía en el tipo que manda el cliente: se valida por los bytes.

const PIXELES_MAXIMOS = 60_000_000;

// La cabecera "%PDF-" tiene que estar en el primer KB (la especificación
// tolera basura antes, y algunos escáneres la dejan).
function esPdf(b: Uint8Array): boolean {
  const limite = Math.min(b.length - 5, 1024);
  for (let i = 0; i <= limite; i++) {
    if (b[i] === 0x25 && b[i + 1] === 0x50 && b[i + 2] === 0x44 && b[i + 3] === 0x46 && b[i + 4] === 0x2d) {
      return true;
    }
  }
  return false;
}

function esWebp(b: Uint8Array): boolean {
  return (
    b.length >= 12 &&
    b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && // RIFF
    b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50 // WEBP
  );
}

export type ArchivoEstudio = { datos: Buffer; tipo: typeof TIPO_PDF | typeof TIPO_JPEG };

// PDF -> tal cual. JPEG/PNG/WebP -> JPEG re-codificado (sin EXIF ni GPS) de
// hasta 2400 px. Null si no es ninguna de las dos cosas.
export async function normalizarArchivoEstudio(original: Buffer): Promise<ArchivoEstudio | null> {
  if (esPdf(original)) return { datos: original, tipo: TIPO_PDF };
  if (!detectarFormato(original) && !esWebp(original)) return null;
  try {
    const datos = await sharp(original, { limitInputPixels: PIXELES_MAXIMOS, failOn: "error" })
      .rotate()
      .resize({
        width: LADO_MAXIMO_IMAGEN_ESTUDIO,
        height: LADO_MAXIMO_IMAGEN_ESTUDIO,
        fit: "inside",
        withoutEnlargement: true,
      })
      .jpeg({ quality: 85, mozjpeg: true })
      .toBuffer();
    return { datos, tipo: TIPO_JPEG };
  } catch {
    return null;
  }
}
