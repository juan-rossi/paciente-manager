import { beforeAll, describe, expect, it } from "vitest";
import { crearSesionOrientacion, leerSesionOrientacion } from "./sesion";

beforeAll(() => {
  process.env.AUTH_SECRET ??= "secreto-de-prueba";
});

describe("sesión de orientación", () => {
  it("acepta una sesión recién creada y devuelve su id", () => {
    const sesion = crearSesionOrientacion();
    const id = leerSesionOrientacion(sesion);
    expect(id).toBeTruthy();
    expect(id).toBe(sesion.split(".")[1]);
  });

  it("cada sesión tiene un id distinto", () => {
    expect(leerSesionOrientacion(crearSesionOrientacion())).not.toBe(leerSesionOrientacion(crearSesionOrientacion()));
  });

  it("rechaza una sesión vencida", () => {
    const hace1h = Date.now() - 60 * 60_000;
    expect(leerSesionOrientacion(crearSesionOrientacion(hace1h))).toBeNull();
  });

  it("rechaza una sesión con la fecha adulterada", () => {
    const [, id, firma] = crearSesionOrientacion().split(".");
    const otraFecha = String(Date.now() + 10 * 24 * 60 * 60_000);
    expect(leerSesionOrientacion(`${otraFecha}.${id}.${firma}`)).toBeNull();
  });

  it("rechaza una sesión con el id adulterado (para esquivar el tope de usos)", () => {
    const [vence, , firma] = crearSesionOrientacion().split(".");
    expect(leerSesionOrientacion(`${vence}.otroId.${firma}`)).toBeNull();
  });

  it("rechaza basura y el formato viejo sin id", () => {
    expect(leerSesionOrientacion(undefined)).toBeNull();
    expect(leerSesionOrientacion("")).toBeNull();
    expect(leerSesionOrientacion("abc.def")).toBeNull();
    expect(leerSesionOrientacion(`${Date.now() + 60_000}.firma`)).toBeNull();
    expect(leerSesionOrientacion("1.a.b.c")).toBeNull();
  });
});
