import { describe, expect, it } from "vitest";
import {
  CAMPOS_CONTROL,
  calcularMeld,
  camposPara,
  compararControles,
  controlFromDb,
  controlInput,
  formatCambio,
  formatIndicador,
  formatValor,
  indicadoresPara,
  parseValor,
  unidadIndicador,
} from "./controles";

const vacio = Object.fromEntries(CAMPOS_CONTROL.map((c) => [c, null]));

describe("indicadoresPara", () => {
  it("cada grupo sigue lo suyo", () => {
    expect(indicadoresPara("PEDIATRICA").map((i) => i.id)).toEqual(["peso", "talla", "perimetroCefalico"]);
    expect(camposPara("GINECOLOGICA")).toContain("alturaUterina");
    expect(camposPara("PSIQUIATRICA")).toContain("litemia");
    expect(camposPara("OFTALMOLOGICA")).toEqual(["pioOd", "pioOi"]);
    expect(camposPara("LOCOMOTOR")).toEqual(["eva", "peso"]);
    expect(camposPara("ONCOLOGICA")).toEqual(["peso", "ecog", "hemoglobina", "plaquetas", "leucocitos"]);
    expect(camposPara("MEDICA")).toEqual(
      expect.arrayContaining(["peso", "presionSistolica", "presionDiastolica", "glucemia"])
    );
  });

  it("en el grupo médico, cada especialidad sigue sus valores", () => {
    expect(camposPara("MEDICA", "CARDIOLOGIA")).toContain("ldl");
    expect(camposPara("MEDICA", "NEFROLOGIA")).toEqual(
      expect.arrayContaining(["creatinina", "filtradoGlomerular"])
    );
    expect(camposPara("MEDICA", "INFECTOLOGIA")).toEqual(["peso", "cd4", "cargaViral"]);
    expect(camposPara("MEDICA", "CLINICA_MEDICA")).toEqual(camposPara("MEDICA"));
    expect(camposPara("GERIATRICA")).toEqual(["peso", "presionSistolica", "presionDiastolica", "barthel"]);
  });

  it("neumonología sigue la espirometría, la saturación y las escalas de síntomas", () => {
    expect(camposPara("RESPIRATORIA")).toEqual(["saturacion", "vef1", "cvf", "vef1Cvf", "mmrc", "cat", "act", "peso"]);
    expect(indicadoresPara("RESPIRATORIA").find((i) => i.id === "cat")?.escala).toEqual({ min: 0, max: 40 });
  });

  it("neurología sigue la presión, el MoCA, las crisis, la cefalea y el EDSS", () => {
    expect(camposPara("NEUROLOGICA")).toEqual([
      "presionSistolica",
      "presionDiastolica",
      "moca",
      "crisisMes",
      "diasCefaleaMes",
      "edss",
      "peso",
    ]);
    expect(indicadoresPara("NEUROLOGICA").find((i) => i.id === "edss")?.escala).toEqual({ min: 0, max: 10 });
  });

  it("cirugía plástica sigue el peso y la presión", () => {
    expect(camposPara("ESTETICA")).toEqual(["peso", "presionSistolica", "presionDiastolica"]);
  });

  it("psicología, fonoaudiología y odontología no tienen controles", () => {
    expect(indicadoresPara("PSICOLOGIA")).toEqual([]);
    expect(indicadoresPara("FONOAUDIOLOGIA")).toEqual([]);
    expect(indicadoresPara("ODONTOLOGICA")).toEqual([]);
  });

  it("kinesiología sigue el dolor (EVA)", () => {
    expect(camposPara("KINESIOLOGIA")).toEqual(["eva"]);
  });
});

describe("parseValor y formatValor", () => {
  it("acepta coma o punto; vacío es null y lo que no es número, NaN", () => {
    expect(parseValor("72,5")).toBe(72.5);
    expect(parseValor(" 120 ")).toBe(120);
    expect(parseValor("")).toBeNull();
    expect(parseValor("72 kg")).toBeNaN();
  });

  it("en los campos sin decimales, el punto es separador de miles", () => {
    expect(parseValor("145.000", "plaquetas")).toBe(145000);
    expect(parseValor("1.250.000", "plaquetas")).toBe(1250000);
    expect(parseValor("10,5", "hemoglobina")).toBe(10.5);
    expect(parseValor("0", "ecog")).toBe(0);
  });

  it("formatea con los decimales del campo", () => {
    expect(formatValor("peso", 72.5)).toBe("72,5");
    expect(formatValor("presionSistolica", 120)).toBe("120");
    expect(formatValor("litemia", 0.85)).toBe("0,85");
  });
});

describe("controlInput", () => {
  it("acepta un control con al menos un valor", () => {
    const r = controlInput.safeParse({ ...vacio, fecha: "2026-11-21", peso: 72.5, nota: "" });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.nota).toBeNull();
  });

  it("rechaza una presión con la máxima menor o igual que la mínima (cargada al revés)", () => {
    const invertida = controlInput.safeParse({ ...vacio, fecha: "2026-11-21", presionSistolica: 60, presionDiastolica: 65, nota: null });
    expect(invertida.success).toBe(false);
    if (!invertida.success) expect(invertida.error.issues[0].message).toContain("máxima");
    expect(controlInput.safeParse({ ...vacio, fecha: "2026-11-21", presionSistolica: 120, presionDiastolica: 80, nota: null }).success).toBe(true);
    expect(controlInput.safeParse({ ...vacio, fecha: "2026-11-21", presionSistolica: 120, nota: null }).success).toBe(true);
  });

  it("rechaza un control vacío o con valores fuera de rango", () => {
    expect(controlInput.safeParse({ ...vacio, fecha: "2026-11-21", nota: null }).success).toBe(false);
    const fuera = controlInput.safeParse({ ...vacio, fecha: "2026-11-21", peso: 7000, nota: null });
    expect(fuera.success).toBe(false);
    if (!fuera.success) expect(fuera.error.issues[0].message).toContain("Peso");
  });
});

describe("formatIndicador y formatCambio", () => {
  const [pio] = indicadoresPara("OFTALMOLOGICA");
  const presion = indicadoresPara("MEDICA").find((i) => i.id === "presion")!;
  const peso = indicadoresPara("MEDICA").find((i) => i.id === "peso")!;

  it("la PIO nombra cada ojo (9/10 se leería como agudeza visual); la presión va con barra", () => {
    expect(formatIndicador(pio, { pioOd: 9, pioOi: 10 })).toBe("OD 9 · OI 10");
    expect(formatIndicador(pio, { pioOd: 9, pioOi: null })).toBe("OD 9");
    expect(formatIndicador(presion, { presionSistolica: 120, presionDiastolica: 80 })).toBe("120/80");
    expect(formatIndicador(peso, { peso: 72.5 })).toBe("72,5");
    expect(formatIndicador(peso, { peso: null })).toBeNull();
  });

  it("el cambio muestra cada campo que se movió", () => {
    expect(formatCambio(pio, { pioOd: 9, pioOi: 10 }, { pioOd: 8, pioOi: 7 })).toBe("OD +1 · OI +3");
    expect(formatCambio(pio, { pioOd: 9, pioOi: 7 }, { pioOd: 8, pioOi: 7 })).toBe("OD +1");
    expect(formatCambio(peso, { peso: 101 }, { peso: 106 })).toBe("−5");
    expect(formatCambio(peso, { peso: 70 }, { peso: 70 })).toBeNull();
  });
});

describe("unidadIndicador", () => {
  it("las escalas muestran su rango, no una unidad", () => {
    const [eva, peso] = indicadoresPara("LOCOMOTOR");
    expect(unidadIndicador(eva, "valor")).toBe("de 10");
    expect(unidadIndicador(eva, "rango")).toBe("0 a 10");
    expect(unidadIndicador(eva, "corto")).toBe("0–10");
    expect(unidadIndicador(peso, "valor")).toBe("kg");
  });
});

describe("compararControles", () => {
  it("ordena por fecha y, el mismo día, por orden de carga", () => {
    const a = controlFromDb({ id: "a", fecha: "2026-11-21", createdAt: "2026-11-21T15:00:00Z" });
    const b = controlFromDb({ id: "b", fecha: "2026-11-21", createdAt: "2026-11-21T14:00:00Z" });
    const c = controlFromDb({ id: "c", fecha: "2026-11-20", createdAt: "2026-11-22T10:00:00Z" });
    expect([a, b, c].sort(compararControles).map((x) => x.id)).toEqual(["c", "b", "a"]);
  });
});

describe("controlFromDb", () => {
  it("normaliza la fecha y los valores ausentes", () => {
    const c = controlFromDb({ id: "c1", fecha: new Date("2026-11-21T00:00:00Z"), peso: 70, nota: null });
    expect(c.fecha).toBe("2026-11-21");
    expect(c.peso).toBe(70);
    expect(c.talla).toBeNull();
  });
});

describe("hepatología, andrología y alergia", () => {
  it("cada una sigue sus valores", () => {
    expect(camposPara("MEDICA", "HEPATOLOGIA")).toEqual([
      "meld",
      "bilirrubina",
      "rin",
      "creatinina",
      "albumina",
      "plaquetas",
      "peso",
    ]);
    expect(camposPara("MEDICA", "ANDROLOGIA")).toEqual([
      "testosterona",
      "hematocrito",
      "psa",
      "peso",
      "presionSistolica",
      "presionDiastolica",
    ]);
    expect(camposPara("MEDICA", "ALERGIA_E_INMUNOLOGIA")).toEqual(["act", "eosinofilos", "ige", "peso"]);
    expect(indicadoresPara("MEDICA", "HEPATOLOGIA").find((i) => i.id === "meld")?.calculado).toBe(true);
  });

  it("calcula el MELD clásico", () => {
    expect(calcularMeld(1, 1, 1)).toBe(6);
    // Valores por debajo de 1 cuentan como 1.
    expect(calcularMeld(0.5, 0.9, 0.7)).toBe(6);
    expect(calcularMeld(3, 1.8, 1.5)).toBe(21);
    // Creatinina tope 4 y MELD tope 40.
    expect(calcularMeld(2, 1.5, 8)).toBe(calcularMeld(2, 1.5, 4));
    expect(calcularMeld(40, 8, 4)).toBe(40);
    expect(calcularMeld(2, null, 1)).toBeNull();
  });

  it("el MELD se calcula al guardar, no se toma del cliente", () => {
    const parsed = controlInput.parse({
      ...vacio,
      fecha: "2026-12-01",
      nota: "",
      bilirrubina: 3,
      rin: 1.8,
      creatinina: 1.5,
      meld: 7,
    });
    expect(parsed.meld).toBe(21);
    const sinValores = controlInput.parse({ ...vacio, fecha: "2026-12-01", nota: "", peso: 70, meld: 30 });
    expect(sinValores.meld).toBeNull();
  });
});

describe("gastroenterología, urología y medicina del deporte", () => {
  it("cada una sigue sus valores", () => {
    expect(camposPara("MEDICA", "GASTROENTEROLOGIA")).toEqual(["peso", "hemoglobina", "calprotectina", "pcr"]);
    expect(camposPara("MEDICA", "COLOPROCTOLOGIA")).toEqual(camposPara("MEDICA", "GASTROENTEROLOGIA"));
    expect(camposPara("UROLOGICA")).toEqual(["psa", "ipss", "peso"]);
    expect(indicadoresPara("UROLOGICA").find((i) => i.id === "ipss")?.escala).toEqual({ min: 0, max: 35 });
    expect(camposPara("LOCOMOTOR", "MEDICINA_DEL_DEPORTE")).toEqual([
      "eva",
      "peso",
      "porcentajeGrasa",
      "frecuenciaCardiaca",
    ]);
    expect(camposPara("LOCOMOTOR", "TRAUMATOLOGIA_Y_ORTOPEDIA")).toEqual(["eva", "peso"]);
  });
});
