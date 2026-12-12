import { z } from "zod";
import type { Especialidad, GrupoEspecialidad } from "@/lib/especialidad";
import { esFechaValida, MENSAJE_FECHA_INVALIDA, TEXTO_MEDIO } from "@/lib/limites-texto";

// Controles con fecha (ver PatientControl en prisma/schema.prisma). Cada
// columna numérica es un "campo"; un "indicador" es lo que se muestra junto
// (la presión son dos campos en un mismo gráfico).

export const CAMPOS_CONTROL = [
  "peso",
  "talla",
  "perimetroCefalico",
  "cintura",
  "porcentajeGrasa",
  "presionSistolica",
  "presionDiastolica",
  "frecuenciaCardiaca",
  "glucemia",
  "hba1c",
  "litemia",
  "alturaUterina",
  "frecuenciaCardiacaFetal",
  "pioOd",
  "pioOi",
  "eva",
  "ecog",
  "hemoglobina",
  "plaquetas",
  "leucocitos",
  "ldl",
  "tsh",
  "creatinina",
  "filtradoGlomerular",
  "saturacion",
  "vef1",
  "cvf",
  "vef1Cvf",
  "mmrc",
  "cat",
  "act",
  "cd4",
  "cargaViral",
  "psa",
  "barthel",
  "moca",
  "crisisMes",
  "diasCefaleaMes",
  "edss",
  "bilirrubina",
  "albumina",
  "rin",
  "meld",
  "testosterona",
  "hematocrito",
  "eosinofilos",
  "ige",
  "calprotectina",
  "pcr",
  "ipss",
] as const;

export type CampoControl = (typeof CAMPOS_CONTROL)[number];

// Rango aceptado y decimales de cada campo. El rango es para frenar errores
// de tipeo (un peso de 7000), no un rango clínico normal.
export const CAMPO_CONTROL_INFO: Record<
  CampoControl,
  // `ejemplo`: placeholder del campo cuando el formato no es obvio (los
  // laboratorios informan las plaquetas como 250.000 o como 250 x10³).
  { label: string; corto: string; min: number; max: number; decimales: number; ejemplo?: string }
> = {
  peso: { label: "Peso", corto: "Peso", min: 0.3, max: 400, decimales: 1 },
  talla: { label: "Talla", corto: "Talla", min: 20, max: 250, decimales: 1 },
  perimetroCefalico: { label: "Perímetro cefálico", corto: "PC", min: 20, max: 70, decimales: 1 },
  cintura: { label: "Circunferencia de cintura", corto: "Cintura", min: 30, max: 250, decimales: 1 },
  porcentajeGrasa: { label: "Masa grasa", corto: "Grasa", min: 1, max: 80, decimales: 1 },
  presionSistolica: { label: "Presión máxima", corto: "Máx", min: 50, max: 300, decimales: 0 },
  presionDiastolica: { label: "Presión mínima", corto: "Mín", min: 20, max: 200, decimales: 0 },
  frecuenciaCardiaca: { label: "Frecuencia cardíaca", corto: "FC", min: 20, max: 250, decimales: 0 },
  glucemia: { label: "Glucemia", corto: "Glucemia", min: 10, max: 1000, decimales: 0 },
  hba1c: { label: "HbA1c", corto: "HbA1c", min: 3, max: 20, decimales: 1 },
  litemia: { label: "Litemia", corto: "Litemia", min: 0.01, max: 5, decimales: 2 },
  alturaUterina: { label: "Altura uterina", corto: "AU", min: 5, max: 50, decimales: 0 },
  frecuenciaCardiacaFetal: { label: "Latidos fetales", corto: "FCF", min: 60, max: 240, decimales: 0 },
  pioOd: { label: "Presión intraocular OD", corto: "OD", min: 1, max: 80, decimales: 0 },
  pioOi: { label: "Presión intraocular OI", corto: "OI", min: 1, max: 80, decimales: 0 },
  eva: { label: "Dolor (EVA)", corto: "EVA", min: 0, max: 10, decimales: 0 },
  ecog: { label: "ECOG", corto: "ECOG", min: 0, max: 4, decimales: 0 },
  hemoglobina: { label: "Hemoglobina", corto: "Hb", min: 1, max: 25, decimales: 1, ejemplo: "Ej. 13,5" },
  plaquetas: { label: "Plaquetas", corto: "Plaq.", min: 1000, max: 2_000_000, decimales: 0, ejemplo: "Ej. 250.000" },
  leucocitos: { label: "Leucocitos", corto: "GB", min: 100, max: 500_000, decimales: 0, ejemplo: "Ej. 7.000" },
  ldl: { label: "Colesterol LDL", corto: "LDL", min: 10, max: 500, decimales: 0 },
  tsh: { label: "TSH", corto: "TSH", min: 0.01, max: 100, decimales: 2, ejemplo: "Ej. 2,5" },
  creatinina: { label: "Creatinina", corto: "Creat.", min: 0.1, max: 20, decimales: 2, ejemplo: "Ej. 0,9" },
  filtradoGlomerular: { label: "Filtrado glomerular", corto: "FG", min: 1, max: 200, decimales: 0 },
  saturacion: { label: "Saturación de O₂", corto: "SatO₂", min: 50, max: 100, decimales: 0 },
  vef1: { label: "VEF1", corto: "VEF1", min: 5, max: 150, decimales: 0, ejemplo: "% del predicho" },
  cvf: { label: "CVF", corto: "CVF", min: 5, max: 150, decimales: 0, ejemplo: "% del predicho" },
  // En porcentaje, como lo informa la espirometría (0,65 se carga como 65).
  vef1Cvf: { label: "VEF1/CVF", corto: "VEF1/CVF", min: 20, max: 120, decimales: 0, ejemplo: "Ej. 65" },
  mmrc: { label: "Disnea (mMRC)", corto: "mMRC", min: 0, max: 4, decimales: 0 },
  cat: { label: "CAT (EPOC)", corto: "CAT", min: 0, max: 40, decimales: 0 },
  act: { label: "ACT (asma)", corto: "ACT", min: 5, max: 25, decimales: 0 },
  cd4: { label: "CD4", corto: "CD4", min: 0, max: 5000, decimales: 0 },
  cargaViral: { label: "Carga viral", corto: "CV", min: 0, max: 10_000_000, decimales: 0, ejemplo: "Indetectable: 0" },
  psa: { label: "PSA", corto: "PSA", min: 0, max: 1000, decimales: 2, ejemplo: "Ej. 1,8" },
  barthel: { label: "Índice de Barthel", corto: "Barthel", min: 0, max: 100, decimales: 0 },
  moca: { label: "MoCA", corto: "MoCA", min: 0, max: 30, decimales: 0 },
  crisisMes: { label: "Crisis por mes", corto: "Crisis", min: 0, max: 1000, decimales: 0 },
  diasCefaleaMes: { label: "Días de cefalea por mes", corto: "Cefalea", min: 0, max: 31, decimales: 0 },
  // De a medio punto (ej. 3,5).
  edss: { label: "EDSS", corto: "EDSS", min: 0, max: 10, decimales: 1, ejemplo: "Ej. 3,5" },
  bilirrubina: { label: "Bilirrubina total", corto: "BT", min: 0.1, max: 60, decimales: 1, ejemplo: "Ej. 1,2" },
  albumina: { label: "Albúmina", corto: "Alb.", min: 0.5, max: 7, decimales: 1, ejemplo: "Ej. 3,5" },
  rin: { label: "RIN", corto: "RIN", min: 0.5, max: 15, decimales: 2, ejemplo: "Ej. 1,2" },
  // Se calcula al guardar (ver calcularMeld()); no se tipea.
  meld: { label: "MELD", corto: "MELD", min: 6, max: 40, decimales: 0 },
  testosterona: { label: "Testosterona total", corto: "Testo.", min: 1, max: 3000, decimales: 0, ejemplo: "Ej. 450" },
  hematocrito: { label: "Hematocrito", corto: "Hto", min: 10, max: 75, decimales: 1, ejemplo: "Ej. 45" },
  eosinofilos: { label: "Eosinófilos", corto: "Eos.", min: 0, max: 50_000, decimales: 0, ejemplo: "Ej. 450" },
  ige: { label: "IgE total", corto: "IgE", min: 0, max: 50_000, decimales: 0, ejemplo: "Ej. 120" },
  calprotectina: { label: "Calprotectina fecal", corto: "Calpro.", min: 0, max: 10_000, decimales: 0, ejemplo: "Ej. 150" },
  // En mg/l (lo más común en los laboratorios de acá; 0,5 mg/dl = 5 mg/l).
  pcr: { label: "PCR", corto: "PCR", min: 0, max: 600, decimales: 1, ejemplo: "Ej. 5 (mg/l)" },
  ipss: { label: "IPSS (síntomas prostáticos)", corto: "IPSS", min: 0, max: 35, decimales: 0 },
};

export type Indicador = {
  id: string;
  label: string;
  // Para encabezados angostos (la tabla de controles de la ficha).
  corto: string;
  unidad: string;
  // Con dos campos: "barra" los escribe como la presión arterial ("120/80");
  // si no, cada uno con su nombre ("OD 16 · OI 18"), porque en la PIO "9/10"
  // se confunde con una agudeza visual.
  formato?: "barra";
  // Escala con puntaje fijo (EVA 0-10, ECOG 0-4): no tiene unidad, se lee
  // "5 de 10" y el gráfico va siempre de punta a punta de la escala (si se
  // ajustara a los datos, pasar de 4 a 5 parecería un salto enorme).
  escala?: { min: number; max: number };
  campos: readonly CampoControl[];
  // Se calcula de otros campos al guardar (MELD): el formulario no lo pide.
  calculado?: boolean;
};

const INDICADORES = {
  peso: { id: "peso",
    corto: "Peso", label: "Peso", unidad: "kg", campos: ["peso"] },
  talla: { id: "talla",
    corto: "Talla", label: "Talla", unidad: "cm", campos: ["talla"] },
  perimetroCefalico: {
    id: "perimetroCefalico",
    corto: "PC",
    label: "Perímetro cefálico",
    unidad: "cm",
    campos: ["perimetroCefalico"],
  },
  cintura: { id: "cintura",
    corto: "Cintura", label: "Cintura", unidad: "cm", campos: ["cintura"] },
  porcentajeGrasa: { id: "porcentajeGrasa",
    corto: "Grasa", label: "Masa grasa", unidad: "%", campos: ["porcentajeGrasa"] },
  presion: {
    id: "presion",
    corto: "PA",
    label: "Presión arterial",
    unidad: "mmHg",
    campos: ["presionSistolica", "presionDiastolica"],
    formato: "barra",
  },
  frecuenciaCardiaca: {
    id: "frecuenciaCardiaca",
    corto: "FC",
    label: "Frecuencia cardíaca",
    unidad: "lpm",
    campos: ["frecuenciaCardiaca"],
  },
  glucemia: { id: "glucemia",
    corto: "Gluc.", label: "Glucemia", unidad: "mg/dl", campos: ["glucemia"] },
  hba1c: { id: "hba1c",
    corto: "HbA1c", label: "HbA1c", unidad: "%", campos: ["hba1c"] },
  litemia: { id: "litemia",
    corto: "Litemia", label: "Litemia", unidad: "mEq/l", campos: ["litemia"] },
  alturaUterina: { id: "alturaUterina",
    corto: "AU", label: "Altura uterina", unidad: "cm", campos: ["alturaUterina"] },
  frecuenciaCardiacaFetal: {
    id: "frecuenciaCardiacaFetal",
    corto: "FCF",
    label: "Latidos fetales",
    unidad: "lpm",
    campos: ["frecuenciaCardiacaFetal"],
  },
  pio: {
    id: "pio",
    corto: "PIO",
    label: "Presión intraocular",
    unidad: "mmHg",
    campos: ["pioOd", "pioOi"],
  },
  eva: { id: "eva", corto: "EVA", label: "Dolor (EVA)", unidad: "", escala: { min: 0, max: 10 }, campos: ["eva"] },
  ecog: { id: "ecog", corto: "ECOG", label: "ECOG", unidad: "", escala: { min: 0, max: 4 }, campos: ["ecog"] },
  hemoglobina: { id: "hemoglobina", corto: "Hb", label: "Hemoglobina", unidad: "g/dl", campos: ["hemoglobina"] },
  plaquetas: { id: "plaquetas", corto: "Plaq.", label: "Plaquetas", unidad: "/mm³", campos: ["plaquetas"] },
  leucocitos: { id: "leucocitos", corto: "GB", label: "Leucocitos", unidad: "/mm³", campos: ["leucocitos"] },
  ldl: { id: "ldl", corto: "LDL", label: "Colesterol LDL", unidad: "mg/dl", campos: ["ldl"] },
  tsh: { id: "tsh", corto: "TSH", label: "TSH", unidad: "µUI/ml", campos: ["tsh"] },
  creatinina: { id: "creatinina", corto: "Creat.", label: "Creatinina", unidad: "mg/dl", campos: ["creatinina"] },
  filtradoGlomerular: {
    id: "filtradoGlomerular",
    corto: "FG",
    label: "Filtrado glomerular",
    unidad: "ml/min",
    campos: ["filtradoGlomerular"],
  },
  saturacion: { id: "saturacion", corto: "SatO₂", label: "Saturación de O₂", unidad: "%", campos: ["saturacion"] },
  // VEF1 y CVF en el mismo gráfico: los dos en % del predicho.
  espirometria: {
    id: "espirometria",
    corto: "Espirom.",
    label: "Espirometría",
    unidad: "% pred.",
    campos: ["vef1", "cvf"],
  },
  vef1Cvf: { id: "vef1Cvf", corto: "VEF1/CVF", label: "Relación VEF1/CVF", unidad: "%", campos: ["vef1Cvf"] },
  mmrc: { id: "mmrc", corto: "mMRC", label: "Disnea (mMRC)", unidad: "", escala: { min: 0, max: 4 }, campos: ["mmrc"] },
  cat: { id: "cat", corto: "CAT", label: "CAT (EPOC)", unidad: "", escala: { min: 0, max: 40 }, campos: ["cat"] },
  act: { id: "act", corto: "ACT", label: "ACT (asma)", unidad: "", escala: { min: 5, max: 25 }, campos: ["act"] },
  cd4: { id: "cd4", corto: "CD4", label: "CD4", unidad: "/mm³", campos: ["cd4"] },
  cargaViral: { id: "cargaViral", corto: "CV", label: "Carga viral", unidad: "copias/ml", campos: ["cargaViral"] },
  psa: { id: "psa", corto: "PSA", label: "PSA", unidad: "ng/ml", campos: ["psa"] },
  barthel: {
    id: "barthel",
    corto: "Barthel",
    label: "Índice de Barthel",
    unidad: "",
    escala: { min: 0, max: 100 },
    campos: ["barthel"],
  },
  moca: { id: "moca", corto: "MoCA", label: "MoCA", unidad: "", escala: { min: 0, max: 30 }, campos: ["moca"] },
  crisisMes: { id: "crisisMes", corto: "Crisis", label: "Crisis por mes", unidad: "por mes", campos: ["crisisMes"] },
  diasCefaleaMes: {
    id: "diasCefaleaMes",
    corto: "Cefalea",
    label: "Días de cefalea por mes",
    unidad: "días",
    campos: ["diasCefaleaMes"],
  },
  edss: { id: "edss", corto: "EDSS", label: "EDSS", unidad: "", escala: { min: 0, max: 10 }, campos: ["edss"] },
  meld: {
    id: "meld",
    corto: "MELD",
    label: "MELD",
    unidad: "",
    escala: { min: 6, max: 40 },
    campos: ["meld"],
    calculado: true,
  },
  bilirrubina: { id: "bilirrubina", corto: "BT", label: "Bilirrubina total", unidad: "mg/dl", campos: ["bilirrubina"] },
  albumina: { id: "albumina", corto: "Alb.", label: "Albúmina", unidad: "g/dl", campos: ["albumina"] },
  rin: { id: "rin", corto: "RIN", label: "RIN", unidad: "", campos: ["rin"] },
  testosterona: {
    id: "testosterona",
    corto: "Testo.",
    label: "Testosterona total",
    unidad: "ng/dl",
    campos: ["testosterona"],
  },
  hematocrito: { id: "hematocrito", corto: "Hto", label: "Hematocrito", unidad: "%", campos: ["hematocrito"] },
  eosinofilos: { id: "eosinofilos", corto: "Eos.", label: "Eosinófilos", unidad: "/mm³", campos: ["eosinofilos"] },
  ige: { id: "ige", corto: "IgE", label: "IgE total", unidad: "UI/ml", campos: ["ige"] },
  calprotectina: {
    id: "calprotectina",
    corto: "Calpro.",
    label: "Calprotectina fecal",
    unidad: "µg/g",
    campos: ["calprotectina"],
  },
  pcr: { id: "pcr", corto: "PCR", label: "PCR", unidad: "mg/l", campos: ["pcr"] },
  ipss: {
    id: "ipss",
    corto: "IPSS",
    // Corto: en el formulario va en media columna, junto a su escala.
    label: "IPSS",
    unidad: "",
    escala: { min: 0, max: 35 },
    campos: ["ipss"],
  },
} as const satisfies Record<string, Indicador>;

// Todos los indicadores, para la copia de la historia clínica: muestra lo
// cargado aunque el profesional haya cambiado de especialidad.
export const TODOS_LOS_INDICADORES: readonly Indicador[] = Object.values(INDICADORES);

// Las especialidades médicas sin grupo propio comparten la historia clínica,
// pero cada una sigue en el tiempo sus propios valores. Las que no figuran
// usan los controles generales (peso, presión, FC, glucemia, HbA1c).
function indicadoresMedicos(especialidad: Especialidad | null | undefined): readonly Indicador[] {
  const i = INDICADORES;
  switch (especialidad) {
    case "CARDIOLOGIA":
      return [i.presion, i.frecuenciaCardiaca, i.peso, i.ldl];
    case "DIABETOLOGIA":
      return [i.glucemia, i.hba1c, i.peso, i.presion];
    case "ENDOCRINOLOGIA":
      return [i.peso, i.tsh, i.glucemia, i.hba1c];
    case "NEFROLOGIA":
      return [i.presion, i.creatinina, i.filtradoGlomerular, i.peso];
    case "INFECTOLOGIA":
      return [i.peso, i.cd4, i.cargaViral];
    // Hepatología: el MELD (sale de bilirrubina, RIN y creatinina), la
    // albúmina (Child-Pugh) y las plaquetas (hipertensión portal).
    case "HEPATOLOGIA":
      return [i.meld, i.bilirrubina, i.rin, i.creatinina, i.albumina, i.plaquetas, i.peso];
    // Gastroenterología y coloproctología: peso y, en la enfermedad
    // inflamatoria intestinal, hemoglobina, calprotectina fecal y PCR.
    case "GASTROENTEROLOGIA":
    case "COLOPROCTOLOGIA":
      return [i.peso, i.hemoglobina, i.calprotectina, i.pcr];
    // Andrología: testosterona y, con tratamiento de reemplazo, hematocrito
    // y PSA.
    case "ANDROLOGIA":
      return [i.testosterona, i.hematocrito, i.psa, i.peso, i.presion];
    // Alergia: control del asma (ACT), eosinófilos e IgE total.
    case "ALERGIA_E_INMUNOLOGIA":
      return [i.act, i.eosinofilos, i.ige, i.peso];
    case "FLEBOLOGIA":
      return [i.peso, i.presion];
    default:
      return [i.peso, i.presion, i.frecuenciaCardiaca, i.glucemia, i.hba1c];
  }
}

// Qué sigue cada grupo en el tiempo. Los grupos sin indicadores no muestran
// controles (psicología, fonoaudiología, odontología). Kinesiología sigue solo
// el dolor (EVA): la goniometría y la fuerza van en la evolución.
// En el grupo médico, la especialidad afina qué se sigue (ver
// indicadoresMedicos()).
export function indicadoresPara(
  grupo: GrupoEspecialidad,
  especialidad?: Especialidad | null
): readonly Indicador[] {
  const i = INDICADORES;
  switch (grupo) {
    case "MEDICA":
      return indicadoresMedicos(especialidad);
    case "PEDIATRICA":
      return [i.peso, i.talla, i.perimetroCefalico];
    case "GINECOLOGICA":
      return [i.peso, i.presion, i.alturaUterina, i.frecuenciaCardiacaFetal];
    case "PSIQUIATRICA":
      // FC: taquicardia con clozapina y otros psicofármacos.
      return [i.peso, i.presion, i.frecuenciaCardiaca, i.cintura, i.litemia];
    case "NUTRICION":
      return [i.peso, i.cintura, i.porcentajeGrasa];
    case "OFTALMOLOGICA":
      return [i.pio];
    // Medicina del deporte suma la composición corporal y la FC de reposo.
    case "LOCOMOTOR":
      return especialidad === "MEDICINA_DEL_DEPORTE"
        ? [i.eva, i.peso, i.porcentajeGrasa, i.frecuenciaCardiaca]
        : [i.eva, i.peso];
    case "KINESIOLOGIA":
      return [i.eva];
    case "ONCOLOGICA":
      return [i.peso, i.ecog, i.hemoglobina, i.plaquetas, i.leucocitos];
    case "GERIATRICA":
      return [i.peso, i.presion, i.barthel];
    // Neumonología: espirometría, saturación y las escalas de síntomas
    // (mMRC para la disnea, CAT en EPOC, ACT en asma). La frecuencia cardíaca
    // que se cargó antes de que tuviera grupo propio sigue en la copia de la
    // historia clínica (ver TODOS_LOS_INDICADORES).
    // Cirugía plástica: el peso (estable antes de un contorno corporal) y la
    // presión (prequirúrgico).
    case "ESTETICA":
      return [i.peso, i.presion];
    case "RESPIRATORIA":
      return [i.saturacion, i.espirometria, i.vef1Cvf, i.mmrc, i.cat, i.act, i.peso];
    // Neurología: presión (ACV), cognición (MoCA), frecuencia de crisis
    // (epilepsia), días de cefalea (migraña) y discapacidad en esclerosis
    // múltiple (EDSS). Cada paciente carga los que le corresponden.
    // Urología: PSA y síntomas prostáticos (IPSS).
    case "UROLOGICA":
      return [i.psa, i.ipss, i.peso];
    case "NEUROLOGICA":
      return [i.presion, i.moca, i.crisisMes, i.diasCefaleaMes, i.edss, i.peso];
    default:
      return [];
  }
}

export function camposPara(grupo: GrupoEspecialidad, especialidad?: Especialidad | null): CampoControl[] {
  return indicadoresPara(grupo, especialidad).flatMap((i) => i.campos);
}

// "72,5" con los decimales del campo, en formato argentino.
export function formatValor(campo: CampoControl, valor: number): string {
  const decimales = CAMPO_CONTROL_INFO[campo].decimales;
  return valor.toLocaleString("es-AR", { minimumFractionDigits: 0, maximumFractionDigits: decimales });
}

type ValoresControl = Partial<Record<CampoControl, number | null>>;

// Cómo se nombra lo que acompaña al valor: la unidad ("kg") o, en una
// escala, su rango. `donde` elige la forma: "rango" ("0 a 10", para el
// formulario y la copia), "corto" ("0–10", encabezado de la tabla) o "valor"
// ("de 10", al lado del número).
export function unidadIndicador(indicador: Indicador, donde: "rango" | "corto" | "valor"): string {
  const e = indicador.escala;
  if (!e) return indicador.unidad;
  if (donde === "valor") return `de ${e.max}`;
  return donde === "corto" ? `${e.min}–${e.max}` : `${e.min} a ${e.max}`;
}

// El valor de un indicador en un control, listo para mostrar: "72,5",
// "120/80" o "OD 16 · OI 18". Null si el control no lo tiene.
export function formatIndicador(indicador: Indicador, c: ValoresControl): string | null {
  const valores = indicador.campos.map((campo) => (c[campo] == null ? null : formatValor(campo, c[campo]!)));
  if (valores.every((v) => v == null)) return null;
  if (indicador.campos.length === 1) return valores[0];
  if (indicador.formato === "barra") return valores.map((v) => v ?? "–").join("/");
  return indicador.campos
    .map((campo, k) => (valores[k] == null ? null : `${CAMPO_CONTROL_INFO[campo].corto} ${valores[k]}`))
    .filter(Boolean)
    .join(" · ");
}

// Cuánto cambió cada campo del indicador desde el control anterior: "+1",
// o con dos campos "OD +1 · OI +3" (los que no cambiaron no se nombran).
// Null si no hay nada que comparar o nada cambió.
export function formatCambio(indicador: Indicador, ultimo: ValoresControl, anterior: ValoresControl): string | null {
  const partes = indicador.campos.flatMap((campo) => {
    const a = ultimo[campo];
    const b = anterior[campo];
    if (a == null || b == null || a === b) return [];
    const delta = `${a > b ? "+" : "−"}${formatValor(campo, Math.abs(a - b))}`;
    return [indicador.campos.length > 1 ? `${CAMPO_CONTROL_INFO[campo].corto} ${delta}` : delta];
  });
  return partes.length > 0 ? partes.join(" · ") : null;
}

// Lo que tipea el médico ("72,5") -> número, o null si está vacío. NaN si no
// es un número.
// Con `campo`, en los que no llevan decimales (plaquetas, leucocitos) el punto
// y la coma son separadores de miles: "145.000" es 145000.
export function parseValor(texto: string, campo?: CampoControl): number | null {
  const sinMiles =
    campo && CAMPO_CONTROL_INFO[campo].decimales === 0 ? texto.replace(/[.,](?=\d{3}(\D|$))/g, "") : texto;
  const limpio = sinMiles.trim().replace(",", ".");
  if (limpio === "") return null;
  return /^\d+(\.\d+)?$/.test(limpio) ? Number(limpio) : Number.NaN;
}

const valoresSchema = Object.fromEntries(
  CAMPOS_CONTROL.map((campo) => {
    const { label, min, max } = CAMPO_CONTROL_INFO[campo];
    return [
      campo,
      z
        .number()
        .min(min, `${label}: el valor mínimo es ${min}.`)
        .max(max, `${label}: el valor máximo es ${max}.`)
        .nullable(),
    ];
  })
) as Record<CampoControl, z.ZodNullable<z.ZodNumber>>;

// La máxima (sistólica) siempre es mayor que la mínima (diastólica): si no,
// casi seguro se cargaron al revés.
export const MENSAJE_PRESION_INVERTIDA = "La presión máxima tiene que ser mayor que la mínima.";

export function presionCoherente(sistolica: number | null | undefined, diastolica: number | null | undefined): boolean {
  return sistolica == null || diastolica == null || sistolica > diastolica;
}

// MELD clásico (UNOS): 3,78·ln(bilirrubina) + 11,2·ln(RIN) + 9,57·ln(creatinina)
// + 6,43, con cada valor en 1 como mínimo y la creatinina en 4 como máximo,
// redondeado y acotado a 6-40. Sin los tres valores, null. No es el MELD-Na
// (haría falta el sodio) ni contempla la diálisis (que lleva la creatinina a 4).
export function calcularMeld(
  bilirrubina: number | null | undefined,
  rin: number | null | undefined,
  creatinina: number | null | undefined
): number | null {
  if (bilirrubina == null || rin == null || creatinina == null) return null;
  const b = Math.max(bilirrubina, 1);
  const r = Math.max(rin, 1);
  const c = Math.min(Math.max(creatinina, 1), 4);
  const meld = Math.round(3.78 * Math.log(b) + 11.2 * Math.log(r) + 9.57 * Math.log(c) + 6.43);
  return Math.min(Math.max(meld, 6), 40);
}

// Alta y edición de un control. Viajan todos los campos (null = vacío): la
// edición reemplaza el control entero.
export const controlInput = z
  .object({
    fecha: z.string().trim().min(1, "La fecha es obligatoria.").refine(esFechaValida, MENSAJE_FECHA_INVALIDA),
    ...valoresSchema,
    nota: z
      .string()
      .trim()
      .max(TEXTO_MEDIO, `Máximo ${TEXTO_MEDIO} caracteres.`)
      .transform((v) => (v.length === 0 ? null : v))
      .nullable(),
  })
  .refine((data) => CAMPOS_CONTROL.some((campo) => data[campo] != null), {
    message: "Cargá al menos un valor.",
    path: ["fecha"],
  })
  .refine((data) => presionCoherente(data.presionSistolica, data.presionDiastolica), {
    message: MENSAJE_PRESION_INVERTIDA,
    path: ["presionSistolica"],
  })
  // El MELD nunca se toma de lo que manda el cliente: sale de los valores.
  .transform((data) => ({ ...data, meld: calcularMeld(data.bilirrubina, data.rin, data.creatinina) }));

export type ControlInput = z.infer<typeof controlInput>;

// `creado` (ISO) desempata dos controles del mismo día: el último cargado es
// el más reciente.
export type ControlValue = { id: string; fecha: string; nota: string | null; creado: string } & Record<
  CampoControl,
  number | null
>;

// Un PatientControl (de Prisma o de la API) -> valor para la UI.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function controlFromDb(c: any): ControlValue {
  const fecha = typeof c.fecha === "string" ? c.fecha : new Date(c.fecha).toISOString();
  return {
    id: c.id,
    fecha: fecha.slice(0, 10),
    nota: c.nota ?? null,
    creado: c.createdAt ? new Date(c.createdAt).toISOString() : "",
    ...(Object.fromEntries(CAMPOS_CONTROL.map((campo) => [campo, c[campo] ?? null])) as Record<
      CampoControl,
      number | null
    >),
  };
}

// Orden cronológico: por fecha y, el mismo día, por orden de carga.
export function compararControles(a: ControlValue, b: ControlValue): number {
  return a.fecha.localeCompare(b.fecha) || a.creado.localeCompare(b.creado);
}

// Los valores del control listos para Prisma.
export function datosControl(data: ControlInput) {
  return {
    fecha: new Date(data.fecha),
    nota: data.nota,
    ...(Object.fromEntries(CAMPOS_CONTROL.map((campo) => [campo, data[campo]])) as Record<
      CampoControl,
      number | null
    >),
  };
}
