import { antecedentesPara } from "./constants";
import type { GrupoEspecialidad } from "@/lib/especialidad";
import type { AntecedenteValue, EvolucionValue, OdontogramaValue, PatientFormValues } from "./types";
import { todayPartsBA } from "@/lib/timezone";
import { parseDatos } from "@/lib/odontograma";
import { practicaVisitaFromDb } from "@/lib/practica-odontologica";
import { procedimientosDesdeDb } from "@/lib/procedimientos";
import { chequeoPreventivoDesdeDb } from "@/lib/chequeo-preventivo";

const TEXT_FIELDS = [
  "nombreYApellido",
  "profesion",
  "nroDocumento",
  "nacionalidad",
  "obraSocial",
  "obraSocialNro",
  "domicilio",
  "telefono",
  "contactoEmergencia",
  "telefonoEmergencia",
  "responsableNombre",
  "responsableVinculo",
  "responsableDni",
  "responsableTelefono",
  "autoValidoTotal",
  "autoValidoParcial",
  "dependiente",
  "motivoConsulta",
  "antecedentesEnfermedad",
  "antecedentesEnfermedadDictado",
  "derivadoPor",
  "expectativasTratamiento",
  "encuadre",
  "grupoFamiliar",
  "historiaVital",
  "enfoqueTerapeutico",
  "menarca",
  "ritmoMenstrual",
  "fum",
  "menopausia",
  "gestas",
  "partos",
  "cesareas",
  "abortos",
  "metodoAnticonceptivo",
  "ultimoPap",
  "ultimaMamografia",
  "epAspecto",
  "epConciencia",
  "epAtencionMemoria",
  "epPensamiento",
  "epSensopercepcion",
  "epAfectividad",
  "epPsicomotricidad",
  "epSuenoApetito",
  "epJuicio",
  "circunferenciaCintura",
  "circunferenciaCadera",
  "porcentajeGrasa",
  "pesoObjetivo",
  "actividadFisica",
  "habitosAlimentarios",
  "recordatorio24h",
  "tabacoCigarrillosDia",
  "tabacoAnios",
  "tabacoAnioCese",
  "ofAvScOd",
  "ofAvScOi",
  "ofAvCcOd",
  "ofAvCcOi",
  "ofRefraccionOd",
  "ofRefraccionOi",
  "ofPioOd",
  "ofPioOi",
  "ofBiomicroscopiaOd",
  "ofBiomicroscopiaOi",
  "ofFondoOjoOd",
  "ofFondoOjoOi",
  "ofMotilidad",
  "ofPupilas",
  "orlOtoscopiaOd",
  "orlOtoscopiaOi",
  "orlRinoscopia",
  "orlOrofaringe",
  "orlLaringoscopia",
  "orlCuello",
  "orlAcumetria",
  "orlAudiometria",
  "orlVestibular",
  "dermFototipo",
  "dermLesiones",
  "dermLocalizacion",
  "dermDescripcion",
  "dermDermatoscopia",
  "dermFaneras",
  "dermMucosas",
  "locEva",
  "locDolor",
  "locRegion",
  "locInspeccion",
  "locPalpacion",
  "locMovilidad",
  "locFuerza",
  "locManiobras",
  "locNeurovascular",
  "locMarcha",
  "locFuncional",
  "locArticulaciones",
  "kinPostura",
  "kinEquilibrio",
  "kinRespiratorio",
  "kinDiagnosticoMedico",
  "kinSesionesIndicadas",
  "estZona",
  "estPiel",
  "estFacial",
  "estCorporal",
  "estCicatrices",
  "estExpectativas",
  "estPlan",
  "neuConciencia",
  "neuCognitivo",
  "neuLenguaje",
  "neuParesCraneales",
  "neuFuerzaDer",
  "neuFuerzaIzq",
  "neuTonoDer",
  "neuTonoIzq",
  "neuReflejosDer",
  "neuReflejosIzq",
  "neuPlantarDer",
  "neuPlantarIzq",
  "neuSensibilidadDer",
  "neuSensibilidadIzq",
  "neuMovimientos",
  "neuCoordinacion",
  "neuMarcha",
  "neuMeningeos",
  "neuEscalas",
  "uroPunoPercusionDer",
  "uroPunoPercusionIzq",
  "uroAbdomen",
  "uroTesticuloDer",
  "uroTesticuloIzq",
  "uroCordonDer",
  "uroCordonIzq",
  "uroPene",
  "uroPerine",
  "uroTactoRectal",
  "uroProstata",
  "uroOrina",
  "uroResiduo",
  "uroFlujometria",
  "frecuenciaCardiaca",
  "pulsoRadial",
  "ritmo",
  "presionArterial",
  "frecuenciaRespiratoria",
  "pesoActual",
  "pesoHabitual",
  "estatura",
  "temperatura",
  "craneo",
  "ojo",
  "oido",
  "pcfg",
  "toraxForma",
  "toraxMamas",
  "auscultacionMV",
  "auscultacionVV",
  "rales",
  "excursion",
  "acvR1",
  "acvR2",
  "soplos",
  "carotideo",
  "radial",
  "femoral",
  "pedio",
  "ppRenalDerecha",
  "ppRenalIzquierda",
  "mamas",
  "cuelloPalpacion",
  "cuelloTamanio",
  "cuelloAuscultacion",
  "abdomenInspeccion",
  "abdomenPalpacion",
  "abdomenAuscultacion",
  "columnaCervical",
  "dorsal",
  "lumbar",
  "articulaciones",
  "movilidad",
  "dolor",
  "tumefaccion",
  "sensorio",
  "lenguaje",
  "marcha",
  "temblor",
  "taxia",
  "reflejosFotomotor",
  "reflejosAcomodacion",
  "osteotendinosos",
  "sensibilidad",
  "diagnosticoPresuntivo",
  "metodosComplementarios",
  "tratamiento",
] as const satisfies readonly (keyof PatientFormValues)[];

// `patient.fechaNacimiento`/`evolucion.fecha` llegan como Date reales cuando este
// helper corre server-side (directo desde Prisma). `String(date)` da el formato
// verboso ("Tue Nov 12 1989...") y no un valor válido para <input type="date">.
function toDateInputValue(value: unknown): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

// Cada historia clínica (médica, odontológica o de psicología) tiene su
// propia lista de antecedentes: el formulario solo maneja los de la suya.
function emptyAntecedentes(grupo: GrupoEspecialidad): AntecedenteValue[] {
  return antecedentesPara(grupo).orden.map(({ tipo }) => ({
    tipo,
    respuesta: false,
    descripcion: "",
    fechaInicio: "",
    medicacion: "",
    resolucion: "",
  }));
}

export function emptyPatientFormValues(grupo: GrupoEspecialidad = "MEDICA"): PatientFormValues {
  const base = Object.fromEntries(TEXT_FIELDS.map((field) => [field, ""])) as Record<
    (typeof TEXT_FIELDS)[number],
    string
  >;

  return {
    ...base,
    fechaNacimiento: "",
    sexo: "",
    estadoCivil: "",
    habitoAlcohol: false,
    habitoCigarrillos: false,
    habitoDrogas: false,
    tabaquismo: "",
    tabacoVapeo: false,
    chequeoPreventivo: {},
    antecedentes: emptyAntecedentes(grupo),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function patientFromApi(patient: any, grupo: GrupoEspecialidad = "MEDICA"): {
  values: PatientFormValues;
  evoluciones: EvolucionValue[];
  evolucionesEliminadas: EvolucionValue[];
} {
  const base = emptyPatientFormValues(grupo);

  for (const field of TEXT_FIELDS) {
    if (typeof patient[field] === "string") {
      base[field] = patient[field];
    }
  }

  base.fechaNacimiento = toDateInputValue(patient.fechaNacimiento);
  base.sexo = patient.sexo ?? "";
  base.estadoCivil = patient.estadoCivil ?? "";
  base.habitoAlcohol = Boolean(patient.habitoAlcohol);
  base.habitoCigarrillos = Boolean(patient.habitoCigarrillos);
  base.habitoDrogas = Boolean(patient.habitoDrogas);
  base.tabaquismo = patient.tabaquismo ?? "";
  base.tabacoVapeo = Boolean(patient.tabacoVapeo);
  base.chequeoPreventivo = chequeoPreventivoDesdeDb(patient.chequeoPreventivo);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const antecedentesByTipo = new Map<string, any>(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (patient.antecedentes ?? []).map((a: any) => [a.tipo, a] as const)
  );

  base.antecedentes = antecedentesPara(grupo).orden.map(({ tipo }) => {
    const existing = antecedentesByTipo.get(tipo);
    return {
      tipo,
      respuesta: existing ? Boolean(existing.respuesta) : false,
      descripcion: existing?.descripcion ?? "",
      fechaInicio: existing?.fechaInicio ?? "",
      medicacion: existing?.medicacion ?? "",
      resolucion: existing?.resolucion ?? "",
    };
  });

  const todasLasEvoluciones: EvolucionValue[] = (patient.evoluciones ?? []).map(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (e: any) => ({
      id: e.id,
      fecha: toDateInputValue(e.fecha),
      contenido: e.contenido ?? "",
      contenidoDictado: e.contenidoDictado ?? null,
      ...camposSesionFromApi(e),
      deletedAt: e.deletedAt ?? null,
    })
  );

  const evoluciones = todasLasEvoluciones.filter((e) => !e.deletedAt);
  const evolucionesEliminadas = todasLasEvoluciones.filter((e) => e.deletedAt);

  return { values: base, evoluciones, evolucionesEliminadas };
}

// Parsea "YYYY-MM-DD" a sus partes sin construir un `Date` — `new Date("YYYY-MM-DD")`
// se interpreta como medianoche UTC, y leerlo de nuevo con getFullYear/getMonth/getDate
// (locales) corre el día para atrás en cualquier huso horario negativo (ej. Argentina).
function parseFechaISO(fecha: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(fecha);
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

export function formatFechaCorta(fecha: string): string {
  const parts = parseFechaISO(fecha);
  return parts ? `${parts.day}/${parts.month}/${parts.year}` : fecha;
}

// Días transcurridos entre "hoy" (en Buenos Aires, no en el TZ del proceso --
// en producción el proceso corre en UTC) y `fecha` -- ambos como medianoche
// del mismo huso, para que la diferencia sea siempre un número entero de
// días sin importar la hora en que se calcule.
export function formatFechaRelativa(fecha: string): string {
  const parts = parseFechaISO(fecha);
  if (!parts) return "";

  const entryDate = new Date(parts.year, parts.month - 1, parts.day);
  const hoy = todayPartsBA();
  const today = new Date(hoy.year, hoy.month - 1, hoy.day);
  const diffDias = Math.round((today.getTime() - entryDate.getTime()) / 86_400_000);

  if (diffDias <= 0) return "Hoy";
  if (diffDias === 1) return "Ayer";
  if (diffDias < 7) return `Hace ${diffDias} días`;

  if (diffDias <= 56) {
    // 8 semanas
    const semanas = Math.floor(diffDias / 7);
    return `Hace ${semanas} ${semanas === 1 ? "semana" : "semanas"}`;
  }

  if (diffDias <= 365) {
    const meses = Math.floor(diffDias / 30);
    const semanas = Math.floor((diffDias - meses * 30) / 7);
    const mesesTexto = `${meses} ${meses === 1 ? "mes" : "meses"}`;
    if (semanas === 0) return `Hace ${mesesTexto}`;
    return `Hace ${mesesTexto} y ${semanas} ${semanas === 1 ? "semana" : "semanas"}`;
  }

  const anios = Math.floor(diffDias / 365);
  const meses = Math.floor((diffDias - anios * 365) / 30);
  const aniosTexto = `${anios} ${anios === 1 ? "año" : "años"}`;
  if (meses === 0) return `Hace ${aniosTexto}`;
  return `Hace ${aniosTexto} y ${meses} ${meses === 1 ? "mes" : "meses"}`;
}

export function calcularEdad(fechaNacimiento: string): string {
  const nacimiento = parseFechaISO(fechaNacimiento);
  if (!nacimiento) return "";

  const hoy = todayPartsBA();
  let edad = hoy.year - nacimiento.year;
  const mes = hoy.month - nacimiento.month;
  if (mes < 0 || (mes === 0 && hoy.day < nacimiento.day)) {
    edad -= 1;
  }
  return edad >= 0 ? String(edad) : "";
}

function plural(n: number, singular: string, pluralForm: string): string {
  return `${n} ${n === 1 ? singular : pluralForm}`;
}

// Edad para mostrar: en días el primer mes, en meses el primer año, en años y
// meses hasta los 3 (lo que usa un pediatra) y en años de ahí en adelante.
// `hoy` es para los tests. Sin fecha (o con una fecha futura), "".
export function edadLegible(
  fechaNacimiento: string,
  hoy: { year: number; month: number; day: number } = todayPartsBA()
): string {
  const nacimiento = parseFechaISO(fechaNacimiento);
  if (!nacimiento) return "";

  const meses =
    (hoy.year - nacimiento.year) * 12 + (hoy.month - nacimiento.month) - (hoy.day < nacimiento.day ? 1 : 0);
  if (meses < 0) return "";
  if (meses === 0) {
    const dias = Math.round(
      (Date.UTC(hoy.year, hoy.month - 1, hoy.day) -
        Date.UTC(nacimiento.year, nacimiento.month - 1, nacimiento.day)) /
        86_400_000
    );
    if (dias < 0) return "";
    return dias === 0 ? "Recién nacido" : plural(dias, "día", "días");
  }
  if (meses < 12) return plural(meses, "mes", "meses");
  const anios = Math.floor(meses / 12);
  const resto = meses % 12;
  if (anios < 3 && resto > 0) return `${plural(anios, "año", "años")} y ${plural(resto, "mes", "meses")}`;
  return plural(anios, "año", "años");
}

// Un PatientOdontograma (de Prisma o de la API) -> valor del formulario.
// Vive acá y no en odontograma-tab.tsx porque lo usa también la página de
// edición (server component).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function odontogramaFromApi(o: any): OdontogramaValue {
  const fecha = typeof o.fecha === "string" ? o.fecha : new Date(o.fecha).toISOString();
  return {
    id: o.id,
    tipo: o.tipo,
    fecha: fecha.slice(0, 10),
    nota: o.nota ?? "",
    datos: parseDatos(o.datos),
    ...(Array.isArray(o.practicas) ? { practicas: o.practicas.map(practicaVisitaFromDb) } : {}),
  };
}

// Campos de sesión de psicología de una PatientEvolucion (de Prisma o de la
// API) -> valor del formulario. Para el resto de las especialidades vienen
// todos en null.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function camposSesionFromApi(e: any): Pick<
  EvolucionValue,
  "asistencia" | "modalidad" | "riesgo" | "notasPrivadas" | "procedimientos"
> {
  return {
    asistencia: e.asistencia ?? null,
    modalidad: e.modalidad ?? null,
    riesgo: e.riesgo ?? null,
    notasPrivadas: e.notasPrivadas ?? null,
    procedimientos: procedimientosDesdeDb(e.procedimientos),
  };
}

// Campos del examen físico general (pestaña "Exámen Físico").
export const CAMPOS_EXAMEN_FISICO = [
  "frecuenciaCardiaca",
  "pulsoRadial",
  "ritmo",
  "presionArterial",
  "frecuenciaRespiratoria",
  "pesoActual",
  "pesoHabitual",
  "estatura",
  "temperatura",
  "craneo",
  "ojo",
  "oido",
  "pcfg",
  "cuelloPalpacion",
  "cuelloTamanio",
  "cuelloAuscultacion",
  "toraxForma",
  "toraxMamas",
  "auscultacionMV",
  "auscultacionVV",
  "rales",
  "excursion",
  "acvR1",
  "acvR2",
  "soplos",
  "carotideo",
  "radial",
  "femoral",
  "pedio",
  "abdomenInspeccion",
  "abdomenPalpacion",
  "abdomenAuscultacion",
  "ppRenalDerecha",
  "ppRenalIzquierda",
  "mamas",
  "sensorio",
  "lenguaje",
  "marcha",
  "temblor",
  "taxia",
  "reflejosFotomotor",
  "reflejosAcomodacion",
  "osteotendinosos",
  "sensibilidad",
  "columnaCervical",
  "dorsal",
  "lumbar",
  "movilidad",
  "dolor",
  "tumefaccion",
] as const;

// Signos vitales que algunos grupos cargan desde su propia pestaña (estatura
// en psiquiatría, antropometría de nutrición): no cuentan como "examen físico
// cargado". Psiquiatría además ignora peso, presión y FC: su pestaña los
// cargaba antes de que pasaran a los controles, y no había psiquiatras usando
// la app cuando se sacaron, así que no abren el examen físico.
const SIGNOS_PROPIOS: Partial<Record<GrupoEspecialidad, readonly string[]>> = {
  PSIQUIATRICA: ["pesoActual", "estatura", "presionArterial", "frecuenciaCardiaca"],
  NUTRICION: ["pesoActual", "pesoHabitual", "estatura"],
};

// Red de seguridad para las especialidades que reemplazaron el examen físico
// por uno propio (psiquiatría, nutrición, oftalmología, ORL, dermatología):
// si el paciente ya tiene algo cargado en el examen físico (de antes del
// cambio, o de otra especialidad), la pestaña se sigue mostrando para que ese
// dato no quede invisible e imposible de corregir.
export function tieneExamenFisicoCargado(
  paciente: Record<string, unknown>,
  grupo: GrupoEspecialidad
): boolean {
  const propios = SIGNOS_PROPIOS[grupo] ?? [];
  return CAMPOS_EXAMEN_FISICO.some((campo) => {
    if (propios.includes(campo)) return false;
    const v = paciente[campo];
    return typeof v === "string" && v.trim() !== "";
  });
}

// Menor de edad según la fecha de nacimiento ("YYYY-MM-DD"). Sin fecha, no.
export function esMenorDeEdad(fechaNacimiento: string): boolean {
  const edad = calcularEdad(fechaNacimiento);
  return edad !== "" && Number(edad) < 18;
}
