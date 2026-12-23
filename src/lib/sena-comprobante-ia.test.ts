import { describe, expect, it } from "vitest";
import { evaluarLectura, type LecturaComprobante } from "./sena-comprobante-ia";

const ahora = new Date("2026-12-12T15:00:00Z"); // 12/12 12:00 en Buenos Aires
const lectura: LecturaComprobante = {
  esComprobante: true,
  monto: 15000,
  fecha: "2026-12-12",
  destinatarioNombre: "Juan Pérez",
  destinatarioCuenta: "juan.perez.mp",
  numeroOperacion: "123456",
  destinoCoincide: "SI",
};
const ctx = { montoEsperado: 15000, ahora, duplicadoDe: null };

describe("evaluarLectura", () => {
  it("coincide cuando todo cierra", () => {
    const r = evaluarLectura(lectura, ctx);
    expect(r.veredicto).toBe("COINCIDE");
    expect(r.motivos).toEqual([]);
    expect(r.rechazo).toBeNull();
    expect(r.destinatario).toBe("Juan Pérez");
  });

  it("no es comprobante", () => {
    expect(evaluarLectura({ ...lectura, esComprobante: false }, ctx).veredicto).toBe("NO_ES_COMPROBANTE");
  });

  it("acepta un monto mayor y marca uno menor", () => {
    expect(evaluarLectura({ ...lectura, monto: 20000 }, ctx).veredicto).toBe("COINCIDE");
    const r = evaluarLectura({ ...lectura, monto: 10000 }, ctx);
    expect(r.veredicto).toBe("REVISAR");
    expect(r.motivos[0]).toContain("menor a la seña");
  });

  it("habla de la consulta para el pago de una teleconsulta", () => {
    const r = evaluarLectura({ ...lectura, monto: 10000 }, { ...ctx, concepto: "la consulta" });
    expect(r.motivos[0]).toContain("menor a la consulta");
    expect(r.rechazo?.titulo).toBe("Parece que este comprobante no coincide con la consulta");
  });

  it("marca destinatario distinto o que no se ve", () => {
    expect(evaluarLectura({ ...lectura, destinoCoincide: "NO" }, ctx).veredicto).toBe("REVISAR");
    expect(evaluarLectura({ ...lectura, destinoCoincide: "NO_SE_VE" }, ctx).veredicto).toBe("REVISAR");
  });

  it("marca fechas viejas, futuras o ilegibles", () => {
    expect(evaluarLectura({ ...lectura, fecha: "2026-12-09" }, ctx).veredicto).toBe("COINCIDE");
    expect(evaluarLectura({ ...lectura, fecha: "2026-12-01" }, ctx).motivos[0]).toContain("hace 11 días");
    expect(evaluarLectura({ ...lectura, fecha: "2026-12-14" }, ctx).veredicto).toBe("REVISAR");
    expect(evaluarLectura({ ...lectura, fecha: "12/12/2026" }, ctx).motivos[0]).toContain("fecha");
  });

  it("marca un número de operación ya usado", () => {
    const r = evaluarLectura(lectura, { ...ctx, duplicadoDe: new Date("2026-12-05T13:00:00Z") });
    expect(r.veredicto).toBe("REVISAR");
    expect(r.motivos[0]).toContain("5/12");
  });

  it("rechaza lo que claramente no es la seña y deja pasar lo ilegible", () => {
    const r = evaluarLectura(
      { ...lectura, monto: 1800, destinoCoincide: "NO", destinatarioNombre: "Fabian Pietroski", fecha: "2026-12-07" },
      { ...ctx, montoEsperado: 50000, alias: "trompeta.mp" }
    );
    expect(r.rechazo?.problemas).toEqual([
      "Monto: $1.800 (la seña es $50.000)",
      "Destinatario: Fabian Pietroski (no es trompeta.mp)",
      "Fecha: 7/12, hace 5 días",
    ]);
    expect(evaluarLectura({ ...lectura, monto: null, destinoCoincide: "NO_SE_VE" }, ctx).rechazo).toBeNull();
    expect(evaluarLectura({ ...lectura, esComprobante: false }, ctx).rechazo?.titulo).toContain("No pudimos reconocer");
  });
});
