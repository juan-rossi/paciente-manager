import { describe, expect, it } from "vitest";
import {
  ITEM_PREVENTIVO_IDS,
  ITEMS_PREVENTIVOS,
  chequeoPreventivoDesdeDb,
  datosChequeoPreventivo,
  describirChequeoPreventivo,
  estadoPreventivo,
  filasPreventivas,
  normalizarFechaPreventiva,
  pacientePreventivo,
  parsearFechaPreventiva,
  resumenPreventivo,
  usaChequeoPreventivo,
  type ItemPreventivoId,
} from "./chequeo-preventivo";
import { calcularDiffAnterior } from "./audit-log";

const HOY = { year: 2026, month: 12 };
const item = (id: ItemPreventivoId) => ITEMS_PREVENTIVOS.find((i) => i.id === id)!;
const ids = (filas: { item: { id: string } }[]) => filas.map((f) => f.item.id);

describe("chequeo preventivo", () => {
  it("lo usan clínica médica, medicina familiar y geriatría", () => {
    expect(usaChequeoPreventivo("CLINICA_MEDICA")).toBe(true);
    expect(usaChequeoPreventivo("MEDICINA_FAMILIAR_GENERAL")).toBe(true);
    expect(usaChequeoPreventivo("GERIATRIA")).toBe(true);
    expect(usaChequeoPreventivo("CARDIOLOGIA")).toBe(false);
    expect(usaChequeoPreventivo(null)).toBe(false);
  });

  it("la lista de ids y la de ítems coinciden", () => {
    expect(ITEMS_PREVENTIVOS.map((i) => i.id)).toEqual([...ITEM_PREVENTIVO_IDS]);
  });

  it("lee las fechas como mes y año", () => {
    expect(parsearFechaPreventiva("03/2024", HOY)).toEqual({ year: 2024, month: 3 });
    expect(parsearFechaPreventiva("3-24", HOY)).toEqual({ year: 2024, month: 3 });
    expect(parsearFechaPreventiva("15/03/2024", HOY)).toEqual({ year: 2024, month: 3 });
    expect(parsearFechaPreventiva("2024-03-15", HOY)).toEqual({ year: 2024, month: 3 });
    expect(parsearFechaPreventiva("2024", HOY)).toEqual({ year: 2024, month: 1 });
    // Dos dígitos que serían futuro: siglo pasado.
    expect(parsearFechaPreventiva("5/98", HOY)).toEqual({ year: 1998, month: 5 });
    expect(parsearFechaPreventiva("13/2024", HOY)).toBeNull();
    expect(parsearFechaPreventiva("marzo", HOY)).toBeNull();
  });

  it("normaliza a mm/aaaa y deja solo el año como está", () => {
    expect(normalizarFechaPreventiva("3/24", HOY)).toBe("03/2024");
    expect(normalizarFechaPreventiva("2024", HOY)).toBe("2024");
    expect(normalizarFechaPreventiva("hace poco", HOY)).toBe("hace poco");
  });

  it("aplica por edad, sexo y tabaquismo", () => {
    const mujer30 = filasPreventivas({ edad: 30, sexo: "FEMENINO", fumador: false }, {}, HOY);
    expect(ids(mujer30)).toEqual(["dobleAdultos", "hepatitisB", "serologias", "pap"]);

    const hombre70Fumador = filasPreventivas({ edad: 70, sexo: "MASCULINO", fumador: true }, {}, HOY);
    expect(ids(hombre70Fumador)).toEqual([
      "antigripal",
      "neumococo",
      "dobleAdultos",
      "hepatitisB",
      "lipidos",
      "glucemia",
      "serologias",
      "somf",
      "colonoscopia",
      "tcTorax",
      "aorta",
    ]);

    // Un adolescente no tiene ninguno.
    expect(filasPreventivas({ edad: 15, sexo: "MASCULINO", fumador: false }, {}, HOY)).toEqual([]);
  });

  it("muestra igual un ítem que no corresponde si tiene algo cargado", () => {
    const filas = filasPreventivas(
      { edad: 30, sexo: "FEMENINO", fumador: false },
      { mamografia: { fecha: "2025", nota: "" } },
      HOY,
    );
    expect(ids(filas)).toContain("mamografia");
  });

  it("calcula vencido, por vencer y al día con el intervalo", () => {
    const mamo = item("mamografia"); // cada 24 meses
    expect(estadoPreventivo(mamo, {}, HOY)).toEqual({ tipo: "pendiente" });
    expect(estadoPreventivo(mamo, { mamografia: { fecha: "12/2024", nota: "" } }, HOY)).toEqual({
      tipo: "vencido",
      vence: { year: 2026, month: 12 },
    });
    expect(estadoPreventivo(mamo, { mamografia: { fecha: "02/2025", nota: "" } }, HOY)).toEqual({
      tipo: "por-vencer",
      vence: { year: 2027, month: 2 },
    });
    expect(estadoPreventivo(mamo, { mamografia: { fecha: "06/2025", nota: "" } }, HOY)).toEqual({
      tipo: "al-dia",
      vence: { year: 2027, month: 6 },
    });
    expect(estadoPreventivo(mamo, { mamografia: { fecha: "01/2027", nota: "" } }, HOY)).toEqual({
      tipo: "fecha-futura",
    });
    expect(estadoPreventivo(mamo, { mamografia: { fecha: "ayer", nota: "" } }, HOY)).toEqual({
      tipo: "fecha-invalida",
    });
  });

  it("los de una sola vez quedan realizados", () => {
    expect(estadoPreventivo(item("neumococo"), { neumococo: { fecha: "2015", nota: "" } }, HOY)).toEqual({
      tipo: "realizado",
    });
  });

  it("la colonoscopía al día cubre la SOMFi y viceversa", () => {
    const chequeo = { colonoscopia: { fecha: "05/2022", nota: "sin pólipos" } };
    expect(estadoPreventivo(item("somf"), chequeo, HOY)).toEqual({ tipo: "cubierto", por: "Colonoscopía" });
    const filas = filasPreventivas({ edad: 60, sexo: "MASCULINO", fumador: false }, chequeo, HOY);
    expect(resumenPreventivo(filas)).toBe("5 sin registrar");
  });

  it("resume vencidos y sin registrar", () => {
    const filas = filasPreventivas(
      { edad: 30, sexo: "FEMENINO", fumador: false },
      { pap: { fecha: "2020", nota: "" }, dobleAdultos: { fecha: "2020", nota: "" } },
      HOY,
    );
    expect(resumenPreventivo(filas)).toBe("1 vencido · 2 sin registrar");
  });

  it("arma el paciente desde la ficha", () => {
    expect(pacientePreventivo({ edad: "", sexo: null, tabaquismo: "EX" })).toEqual({
      edad: null,
      sexo: "",
      fumador: true,
    });
    expect(pacientePreventivo({ edad: "52", sexo: "FEMENINO", habitoCigarrillos: false })).toEqual({
      edad: 52,
      sexo: "FEMENINO",
      fumador: false,
    });
  });

  it("ignora lo que no tiene la forma esperada al leer de la base", () => {
    expect(
      chequeoPreventivoDesdeDb({
        antigripal: { fecha: "04/2025", nota: "" },
        pap: { fecha: "", nota: "" },
        inventado: { fecha: "2020", nota: "" },
        mamografia: "2020",
      }),
    ).toEqual({ antigripal: { fecha: "04/2025", nota: "" } });
    expect(chequeoPreventivoDesdeDb(null)).toEqual({});
  });

  it("describe el chequeo para el historial", () => {
    expect(
      describirChequeoPreventivo({
        pap: { fecha: "03/2024", nota: "HPV negativo" },
        antigripal: { fecha: "04/2025", nota: "" },
      }),
    ).toBe("Antigripal: 04/2025; PAP o test de HPV: 03/2024 (HPV negativo)");
    expect(describirChequeoPreventivo({})).toBe("—");
  });

  it("la auditoría no ve un cambio cuando la base devuelve las claves en otro orden", () => {
    const antes = { chequeoPreventivo: { pap: { nota: "ok", fecha: "2024" } } };
    const despues = { chequeoPreventivo: { pap: { fecha: "2024", nota: "ok" } } };
    expect(calcularDiffAnterior(antes, despues)).toBeNull();
  });

  it("arma los datos para la copia de la historia clínica", () => {
    expect(
      datosChequeoPreventivo({
        pap: { fecha: "03/2024", nota: "HPV negativo" },
        antigripal: { fecha: "", nota: "no quiso" },
      }),
    ).toEqual([
      { label: "Antigripal", value: "no quiso" },
      { label: "PAP o test de HPV", value: "03/2024 · HPV negativo" },
    ]);
  });
});
