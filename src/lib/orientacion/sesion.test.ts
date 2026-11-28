import { beforeAll, describe, expect, it } from "vitest";
import { crearSesionOrientacion, sesionOrientacionValida } from "./sesion";

beforeAll(() => {
  process.env.AUTH_SECRET ??= "secreto-de-prueba";
});

describe("sesión de orientación", () => {
  it("acepta una sesión recién creada", () => {
    expect(sesionOrientacionValida(crearSesionOrientacion())).toBe(true);
  });

  it("rechaza una sesión vencida", () => {
    const hace1h = Date.now() - 60 * 60_000;
    expect(sesionOrientacionValida(crearSesionOrientacion(hace1h))).toBe(false);
  });

  it("rechaza una sesión con la fecha adulterada", () => {
    const [, firma] = crearSesionOrientacion().split(".");
    const otraFecha = String(Date.now() + 10 * 24 * 60 * 60_000);
    expect(sesionOrientacionValida(`${otraFecha}.${firma}`)).toBe(false);
  });

  it("rechaza basura", () => {
    expect(sesionOrientacionValida(undefined)).toBe(false);
    expect(sesionOrientacionValida("")).toBe(false);
    expect(sesionOrientacionValida("abc.def")).toBe(false);
  });
});
