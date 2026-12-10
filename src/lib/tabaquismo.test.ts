import { describe, expect, it } from "vitest";
import { datosTabaquismo, formatPaquetesAnio, paquetesAnio } from "./tabaquismo";

describe("paquetesAnio", () => {
  it("calcula cigarrillos por día / 20 x años", () => {
    expect(paquetesAnio("20", "30")).toBe(30);
    expect(paquetesAnio("10", "15")).toBe(7.5);
    expect(paquetesAnio("15", "7")).toBe(5.3);
  });

  it("acepta coma decimal y espacios", () => {
    expect(paquetesAnio(" 20 ", "2,5")).toBe(2.5);
  });

  it("sin alguno de los dos datos (o con texto) no calcula", () => {
    expect(paquetesAnio("", "30")).toBeNull();
    expect(paquetesAnio("20", null)).toBeNull();
    expect(paquetesAnio("muchos", "30")).toBeNull();
    expect(paquetesAnio("0", "30")).toBeNull();
  });

  it("se escribe en formato argentino", () => {
    expect(formatPaquetesAnio(7.5)).toBe("7,5 paquetes-año");
    expect(formatPaquetesAnio(30)).toBe("30 paquetes-año");
  });
});

describe("datosTabaquismo", () => {
  it("ex fumador: cantidades, carga tabáquica y año en que dejó", () => {
    expect(
      datosTabaquismo({
        tabaquismo: "EX",
        tabacoCigarrillosDia: "20",
        tabacoAnios: "30",
        tabacoAnioCese: "2015",
        tabacoVapeo: false,
      })
    ).toEqual([
      { label: "Tabaquismo", value: "Ex fumador" },
      { label: "Cigarrillos por día", value: "20" },
      { label: "Años fumando", value: "30" },
      { label: "Carga tabáquica", value: "30 paquetes-año" },
      { label: "Año en que dejó", value: "2015" },
    ]);
  });

  it("quien nunca fumó no muestra cantidades viejas, pero sí el vapeo", () => {
    expect(
      datosTabaquismo({ tabaquismo: "NUNCA", tabacoCigarrillosDia: "10", tabacoAnios: "5", tabacoVapeo: true })
    ).toEqual([
      { label: "Tabaquismo", value: "Nunca fumó" },
      { label: "Cigarrillo electrónico", value: "Sí" },
    ]);
  });

  it("fumador actual no muestra año de cese", () => {
    expect(
      datosTabaquismo({ tabaquismo: "ACTUAL", tabacoCigarrillosDia: "10", tabacoAnioCese: "2015" }).map((d) => d.label)
    ).toEqual(["Tabaquismo", "Cigarrillos por día"]);
  });

  it("sin nada cargado, vacío", () => {
    expect(datosTabaquismo({})).toEqual([]);
  });
});
