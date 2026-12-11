import { describe, expect, it } from "vitest";
import { describirProcedimiento, procedimientosDesdeDb, procedimientosSchema } from "./procedimientos";

describe("procedimientosDesdeDb", () => {
  it("devuelve las claves siempre en el mismo orden (Postgres las reordena)", () => {
    const deLaBase = [{ zona: "Labios", lote: "L1", producto: "Ácido hialurónico", cantidad: "1 ml", vencimiento: "03/2027" }];
    expect(JSON.stringify(procedimientosDesdeDb(deLaBase))).toBe(
      JSON.stringify([{ producto: "Ácido hialurónico", lote: "L1", vencimiento: "03/2027", cantidad: "1 ml", zona: "Labios" }])
    );
  });

  it("sin datos o con datos sin forma de procedimiento, lista vacía", () => {
    expect(procedimientosDesdeDb(null)).toEqual([]);
    expect(procedimientosDesdeDb("x")).toEqual([]);
    expect(procedimientosDesdeDb([{ lote: "sin producto" }])).toEqual([]);
  });
});

describe("procedimientosSchema", () => {
  it("el producto es obligatorio; el resto, opcional", () => {
    expect(procedimientosSchema.safeParse([{ producto: "Toxina botulínica" }]).success).toBe(true);
    expect(procedimientosSchema.safeParse([{ producto: "  ", lote: "L1" }]).success).toBe(false);
  });
});

describe("describirProcedimiento", () => {
  it("arma una línea con lo cargado", () => {
    expect(
      describirProcedimiento({ producto: "Toxina Botox", cantidad: "20 U", zona: "Glabela", lote: "C1234", vencimiento: "03/2027" })
    ).toBe("Toxina Botox · 20 U · Glabela · Lote C1234 · Vence 03/2027");
    expect(describirProcedimiento({ producto: "Implante", cantidad: "", zona: "", lote: "", vencimiento: "" })).toBe("Implante");
  });
});
