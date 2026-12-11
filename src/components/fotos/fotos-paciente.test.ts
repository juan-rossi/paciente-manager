import { describe, expect, it } from "vitest";
import { porFecha, porZona } from "./fotos-paciente";
import type { FotoValue } from "@/lib/foto-clinica";

const foto = (id: string, zona: string, fecha: string, evolucionId: string | null = "e"): FotoValue => ({
  id,
  zona,
  fecha,
  evolucionId,
  nota: null,
  ancho: 100,
  alto: 100,
});

describe("porZona", () => {
  it("agrupa sin distinguir mayúsculas, ordena cada zona de vieja a nueva y la zona más reciente primero", () => {
    const grupos = porZona([
      foto("1", "Labios", "2026-10-01", null),
      foto("2", "abdomen", "2026-09-01"),
      foto("3", "labios ", "2026-11-01"),
      foto("4", "Abdomen", "2026-08-01"),
    ]);
    expect(grupos.map((g) => g.titulo)).toEqual(["labios", "abdomen"]);
    expect(grupos[0].fotos.map((f) => f.id)).toEqual(["1", "3"]);
    expect(grupos[1].fotos.map((f) => f.id)).toEqual(["4", "2"]);
  });
});

describe("porFecha", () => {
  it("una fila por fecha, la más reciente primero, marcando la consulta inicial", () => {
    const grupos = porFecha([
      foto("1", "Labios", "2026-10-01", null),
      foto("2", "Abdomen", "2026-11-01"),
      foto("3", "Mentón", "2026-10-01", null),
    ]);
    expect(grupos.map((g) => g.fotos.length)).toEqual([1, 2]);
    expect(grupos[1].titulo).toContain("Consulta inicial");
  });
});
