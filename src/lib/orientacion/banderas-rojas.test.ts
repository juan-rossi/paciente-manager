import { describe, expect, it } from "vitest";
import { detectarBanderaRoja, normalizarTexto } from "./banderas-rojas";

describe("normalizarTexto", () => {
  it("saca tildes, signos y mayúsculas", () => {
    expect(normalizarTexto("¡Me DUELE el pecho!!  ")).toBe("me duele el pecho");
    expect(normalizarTexto("Perdí la visión")).toBe("perdi la vision");
  });
});

describe("detectarBanderaRoja", () => {
  it.each([
    "Tengo un dolor fuerte en el pecho desde hace una hora",
    "siento opresión en el pecho y me transpiran las manos",
    "No puedo respirar bien, me estoy ahogando",
    "A mi papá se le ve la cara torcida y no puedo mover el brazo",
    "Es el peor dolor de cabeza de mi vida",
    "Mi hijo tuvo una convulsión",
    "Me desmayé dos veces hoy",
    "Estoy vomitando sangre",
    "Creo que me intoxiqué con algo",
    "Tomé muchas pastillas",
    "se me hincha la lengua después de comer maní",
    "Estoy embarazada de 20 semanas y tengo sangrado",
    "Mi bebé de 2 meses tiene fiebre",
  ])("emergencia: %s", (texto) => {
    expect(detectarBanderaRoja(texto)).toBe("emergencia");
  });

  it.each([
    "Últimamente pienso en suicidarme",
    "no quiero seguir viviendo",
    "Tengo ganas de hacerme daño",
    "quiero terminar con todo",
  ])("salud mental: %s", (texto) => {
    expect(detectarBanderaRoja(texto)).toBe("salud_mental");
  });

  it.each([
    "Me duele la rodilla cuando corro desde hace un mes",
    "Tengo manchas en la piel que pican",
    "Estoy embarazada y quiero hacer los controles",
    "Me cuesta dormir y estoy muy ansioso con el trabajo",
    "Quiero cortarme el pelo pero se me cae mucho",
    "Tengo acidez después de comer",
    "Mi bebé tiene una erupción en el pañal",
  ])("sin bandera roja: %s", (texto) => {
    expect(detectarBanderaRoja(texto)).toBeNull();
  });
});
