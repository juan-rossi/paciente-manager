import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { estudioInput, nombreArchivoEstudio, TIPO_JPEG, TIPO_PDF } from "@/lib/estudio-clinico";
import { normalizarArchivoEstudio } from "@/lib/estudio-archivo";

const PDF_MINIMO = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");

describe("normalizarArchivoEstudio", () => {
  it("guarda un PDF tal cual", async () => {
    const r = await normalizarArchivoEstudio(PDF_MINIMO);
    expect(r?.tipo).toBe(TIPO_PDF);
    expect(r?.datos.equals(PDF_MINIMO)).toBe(true);
  });

  it("acepta un PDF con basura antes de la cabecera", async () => {
    const r = await normalizarArchivoEstudio(Buffer.concat([Buffer.from("\r\n  "), PDF_MINIMO]));
    expect(r?.tipo).toBe(TIPO_PDF);
  });

  it("re-codifica una imagen PNG a JPEG", async () => {
    const png = await sharp({ create: { width: 40, height: 30, channels: 3, background: "#fff" } })
      .png()
      .toBuffer();
    const r = await normalizarArchivoEstudio(png);
    expect(r?.tipo).toBe(TIPO_JPEG);
    expect(r?.datos.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))).toBe(true);
  });

  it("rechaza lo que no es PDF ni imagen, aunque diga serlo", async () => {
    expect(await normalizarArchivoEstudio(Buffer.from("<html><script>alert(1)</script>"))).toBeNull();
    expect(await normalizarArchivoEstudio(Buffer.from([0xff, 0xd8, 0xff, 0x00, 0x01]))).toBeNull();
  });
});

describe("nombreArchivoEstudio", () => {
  it("saca la ruta y pone la extensión del contenido guardado", () => {
    expect(nombreArchivoEstudio("C:\\fakepath\\Eco abdominal.PDF", TIPO_PDF)).toBe("Eco abdominal.pdf");
    expect(nombreArchivoEstudio("laboratorio.png", TIPO_JPEG)).toBe("laboratorio.jpg");
  });

  it("descarta caracteres que romperían el encabezado", () => {
    expect(nombreArchivoEstudio('a"b;\r\nc.pdf', TIPO_PDF)).toBe("abc.pdf");
    expect(nombreArchivoEstudio("", TIPO_PDF)).toBe("estudio.pdf");
  });
});

describe("estudioInput", () => {
  it("pide fecha si no viene de una evolución", () => {
    expect(estudioInput.safeParse({ titulo: "Laboratorio", fecha: "" }).success).toBe(false);
    expect(estudioInput.safeParse({ titulo: "Laboratorio", fecha: "2026-02-30" }).success).toBe(false);
    expect(estudioInput.safeParse({ titulo: "Laboratorio", fecha: "2026-12-01" }).success).toBe(true);
  });

  it("desde una evolución la fecha es opcional", () => {
    expect(estudioInput.safeParse({ titulo: "Laboratorio", evolucionId: "abc", fecha: "" }).success).toBe(true);
  });

  it("pide el título", () => {
    expect(estudioInput.safeParse({ titulo: "  ", fecha: "2026-12-01" }).success).toBe(false);
  });
});
