import type { Especialidad } from "@/lib/especialidad";

// Chequeo preventivo del adulto (vacunas y rastreos según edad y sexo), para
// clínica médica, medicina familiar y geriatría. Cada ítem guarda cuándo se
// hizo por última vez (texto libre "mm/aaaa" o "aaaa": el médico rara vez
// sabe el día) y una nota con el resultado; de ahí sale si está al día,
// vencido o sin registrar. Se guarda en Patient.chequeoPreventivo (Json).
//
// Las recomendaciones siguen las guías del Ministerio de Salud de la Nación
// (calendario de vacunación del adulto, programas de cáncer cervicouterino,
// de mama y colorrectal) y la USPSTF donde el Ministerio no fija intervalo.
// Son un recordatorio, no una indicación: cada texto dice el criterio para
// que el médico decida.

export function usaChequeoPreventivo(especialidad: Especialidad | null | undefined): boolean {
  return (
    especialidad === "CLINICA_MEDICA" ||
    especialidad === "MEDICINA_FAMILIAR_GENERAL" ||
    especialidad === "GERIATRIA"
  );
}

export const ITEM_PREVENTIVO_IDS = [
  "antigripal",
  "neumococo",
  "dobleAdultos",
  "hepatitisB",
  "lipidos",
  "glucemia",
  "serologias",
  "pap",
  "mamografia",
  "somf",
  "colonoscopia",
  "densitometria",
  "tcTorax",
  "aorta",
] as const;

export type ItemPreventivoId = (typeof ITEM_PREVENTIVO_IDS)[number];

export type RegistroPreventivo = { fecha: string; nota: string };
export type ChequeoPreventivo = Partial<Record<ItemPreventivoId, RegistroPreventivo>>;

export type CategoriaPreventiva = "VACUNAS" | "RASTREOS";

export const CATEGORIA_PREVENTIVA_LABELS: Record<CategoriaPreventiva, string> = {
  VACUNAS: "Vacunas",
  RASTREOS: "Rastreos",
};

export type ItemPreventivo = {
  id: ItemPreventivoId;
  label: string;
  categoria: CategoriaPreventiva;
  // El criterio, tal cual se le muestra al médico.
  recomendacion: string;
  // Cada cuánto se repite. null = alcanza con una vez (o el esquema completo).
  intervaloMeses: number | null;
  edadDesde?: number;
  edadHasta?: number;
  sexo?: "MASCULINO" | "FEMENINO";
  // Solo si fuma o fumó (TC de tórax, aorta).
  soloFumadores?: boolean;
  // Otro ítem que cumple el mismo rastreo (SOMFi o colonoscopía): si ese está
  // al día, este no hace falta.
  alternativa?: ItemPreventivoId;
  placeholderNota?: string;
};

export const ITEMS_PREVENTIVOS: readonly ItemPreventivo[] = [
  {
    id: "antigripal",
    label: "Antigripal",
    categoria: "VACUNAS",
    recomendacion: "Anual desde los 65 años (antes, con factores de riesgo)",
    intervaloMeses: 12,
    edadDesde: 65,
  },
  {
    id: "neumococo",
    label: "Neumococo",
    categoria: "VACUNAS",
    recomendacion: "Desde los 65 años (antes, con factores de riesgo)",
    intervaloMeses: null,
    edadDesde: 65,
    placeholderNota: "Ej. VCN20, o VCN13 + VPN23",
  },
  {
    id: "dobleAdultos",
    label: "Doble adultos (dT)",
    categoria: "VACUNAS",
    recomendacion: "Refuerzo cada 10 años",
    intervaloMeses: 120,
    edadDesde: 18,
  },
  {
    id: "hepatitisB",
    label: "Hepatitis B",
    categoria: "VACUNAS",
    recomendacion: "Esquema de 3 dosis, si no está vacunado",
    intervaloMeses: null,
    edadDesde: 18,
    placeholderNota: "Ej. 3 dosis completas",
  },
  {
    id: "lipidos",
    label: "Perfil lipídico y riesgo cardiovascular",
    categoria: "RASTREOS",
    recomendacion: "Cada 5 años, de 40 a 75 años",
    intervaloMeses: 60,
    edadDesde: 40,
    edadHasta: 75,
    placeholderNota: "Ej. LDL 130, riesgo bajo",
  },
  {
    id: "glucemia",
    label: "Glucemia",
    categoria: "RASTREOS",
    recomendacion: "Cada 3 años desde los 45 (antes, con sobrepeso u otro factor de riesgo)",
    intervaloMeses: 36,
    edadDesde: 45,
  },
  {
    id: "serologias",
    label: "HIV, hepatitis C y sífilis",
    categoria: "RASTREOS",
    recomendacion: "Al menos una vez en la vida adulta",
    intervaloMeses: null,
    edadDesde: 18,
    placeholderNota: "Ej. no reactivas",
  },
  {
    id: "pap",
    label: "PAP o test de HPV",
    categoria: "RASTREOS",
    recomendacion: "PAP cada 3 años desde los 25; test de HPV cada 5 años de 30 a 64",
    intervaloMeses: 36,
    edadDesde: 25,
    edadHasta: 64,
    sexo: "FEMENINO",
    placeholderNota: "Ej. HPV negativo",
  },
  {
    id: "mamografia",
    label: "Mamografía",
    categoria: "RASTREOS",
    recomendacion: "Cada 2 años, de 50 a 69 años",
    intervaloMeses: 24,
    edadDesde: 50,
    edadHasta: 69,
    sexo: "FEMENINO",
    placeholderNota: "Ej. BI-RADS 2",
  },
  {
    id: "somf",
    label: "Sangre oculta en materia fecal (SOMFi)",
    categoria: "RASTREOS",
    recomendacion: "Anual de 50 a 75 años, o colonoscopía cada 10",
    intervaloMeses: 12,
    edadDesde: 50,
    edadHasta: 75,
    alternativa: "colonoscopia",
  },
  {
    id: "colonoscopia",
    label: "Colonoscopía",
    categoria: "RASTREOS",
    recomendacion: "Cada 10 años de 50 a 75, o SOMFi anual",
    intervaloMeses: 120,
    edadDesde: 50,
    edadHasta: 75,
    alternativa: "somf",
    placeholderNota: "Ej. sin pólipos",
  },
  {
    id: "densitometria",
    label: "Densitometría ósea",
    categoria: "RASTREOS",
    recomendacion: "Desde los 65 años (antes, con riesgo de fractura); repetir según el resultado",
    intervaloMeses: null,
    edadDesde: 65,
    sexo: "FEMENINO",
    placeholderNota: "Ej. T-score -1,8",
  },
  {
    id: "tcTorax",
    label: "TC de tórax de baja dosis",
    categoria: "RASTREOS",
    recomendacion: "Anual de 50 a 80 años con 20 o más paquetes-año (si dejó, hace menos de 15)",
    intervaloMeses: 12,
    edadDesde: 50,
    edadHasta: 80,
    soloFumadores: true,
  },
  {
    id: "aorta",
    label: "Ecografía de aorta abdominal",
    categoria: "RASTREOS",
    recomendacion: "Una vez de 65 a 75 años en hombres que fumaron",
    intervaloMeses: null,
    edadDesde: 65,
    edadHasta: 75,
    sexo: "MASCULINO",
    soloFumadores: true,
  },
];

const ITEM_POR_ID = new Map(ITEMS_PREVENTIVOS.map((i) => [i.id, i]));

export type PacientePreventivo = {
  // null = sin fecha de nacimiento: se muestran todos los de su sexo.
  edad: number | null;
  // Vacío = sin sexo cargado: se muestran los de ambos.
  sexo: "MASCULINO" | "FEMENINO" | "" | null | undefined;
  fumador: boolean;
};

export function itemAplica(item: ItemPreventivo, p: PacientePreventivo): boolean {
  if (item.sexo && p.sexo && item.sexo !== p.sexo) return false;
  if (item.soloFumadores && !p.fumador) return false;
  if (p.edad != null) {
    if (item.edadDesde != null && p.edad < item.edadDesde) return false;
    if (item.edadHasta != null && p.edad > item.edadHasta) return false;
  }
  return true;
}

// Mes del año (1-12). Las fechas cargadas solo con el año cuentan desde enero:
// mejor avisar unos meses antes que tarde.
export type MesAnio = { year: number; month: number };

function indiceMes(m: MesAnio): number {
  return m.year * 12 + (m.month - 1);
}

function desdeIndice(i: number): MesAnio {
  return { year: Math.floor(i / 12), month: (i % 12) + 1 };
}

// "03/2024", "3/2024", "3-24", "15/03/2024", "2024", "2024-03" o
// "2024-03-15" -> mes y año. Cualquier otra cosa, null.
export function parsearFechaPreventiva(texto: string, hoy: MesAnio): MesAnio | null {
  const t = texto.trim();
  if (!t) return null;
  const anio = (s: string) => {
    if (s.length === 4) return Number(s);
    // Dos dígitos: el siglo que no la deja en el futuro.
    const n = Number(s) + 2000;
    return n > hoy.year ? n - 100 : n;
  };
  let m: RegExpMatchArray | null;
  let r: MesAnio | null = null;
  if ((m = t.match(/^(\d{4})$/))) r = { year: Number(m[1]), month: 1 };
  else if ((m = t.match(/^(\d{4})-(\d{1,2})(?:-\d{1,2})?$/))) r = { year: Number(m[1]), month: Number(m[2]) };
  else if ((m = t.match(/^(?:\d{1,2}[/.-])?(\d{1,2})[/.-](\d{4}|\d{2})$/))) r = { year: anio(m[2]), month: Number(m[1]) };
  if (!r || r.month < 1 || r.month > 12 || r.year < 1900) return null;
  return r;
}

export function formatMesAnio(m: MesAnio): string {
  return `${String(m.month).padStart(2, "0")}/${m.year}`;
}

export type EstadoPreventivo =
  | { tipo: "pendiente" }
  | { tipo: "fecha-invalida" }
  | { tipo: "fecha-futura" }
  // Los de una sola vez: ya está.
  | { tipo: "realizado" }
  | { tipo: "al-dia"; vence: MesAnio }
  // Vence en los próximos 2 meses.
  | { tipo: "por-vencer"; vence: MesAnio }
  | { tipo: "vencido"; vence: MesAnio }
  // No hace falta: la alternativa (ej. colonoscopía para la SOMFi) está al día.
  | { tipo: "cubierto"; por: string };

const MESES_AVISO = 2;

function estadoPropio(item: ItemPreventivo, registro: RegistroPreventivo | undefined, hoy: MesAnio): EstadoPreventivo {
  if (!registro?.fecha.trim()) return { tipo: "pendiente" };
  const fecha = parsearFechaPreventiva(registro.fecha, hoy);
  if (!fecha) return { tipo: "fecha-invalida" };
  if (indiceMes(fecha) > indiceMes(hoy)) return { tipo: "fecha-futura" };
  if (item.intervaloMeses == null) return { tipo: "realizado" };
  const vence = desdeIndice(indiceMes(fecha) + item.intervaloMeses);
  const faltan = indiceMes(vence) - indiceMes(hoy);
  if (faltan <= 0) return { tipo: "vencido", vence };
  if (faltan <= MESES_AVISO) return { tipo: "por-vencer", vence };
  return { tipo: "al-dia", vence };
}

export function estadoPreventivo(
  item: ItemPreventivo,
  chequeo: ChequeoPreventivo,
  hoy: MesAnio
): EstadoPreventivo {
  const propio = estadoPropio(item, chequeo[item.id], hoy);
  if (propio.tipo !== "pendiente" && propio.tipo !== "vencido") return propio;
  const alternativa = item.alternativa && ITEM_POR_ID.get(item.alternativa);
  if (alternativa) {
    const otro = estadoPropio(alternativa, chequeo[alternativa.id], hoy);
    if (otro.tipo === "al-dia" || otro.tipo === "por-vencer" || otro.tipo === "realizado") {
      return { tipo: "cubierto", por: alternativa.label };
    }
  }
  return propio;
}

// Lo que necesita atención: vencido o nunca registrado.
export function requiereAtencion(estado: EstadoPreventivo): boolean {
  return estado.tipo === "vencido" || estado.tipo === "pendiente";
}

export type FilaPreventiva = {
  item: ItemPreventivo;
  registro: RegistroPreventivo | undefined;
  estado: EstadoPreventivo;
};

function tieneRegistro(r: RegistroPreventivo | undefined): boolean {
  return Boolean(r && (r.fecha.trim() || r.nota.trim()));
}

// Los ítems que corresponden al paciente, en el orden de la lista. Uno que no
// corresponde pero tiene algo cargado se muestra igual, para no esconder un
// dato.
export function filasPreventivas(
  paciente: PacientePreventivo,
  chequeo: ChequeoPreventivo,
  hoy: MesAnio
): FilaPreventiva[] {
  return ITEMS_PREVENTIVOS.filter((item) => itemAplica(item, paciente) || tieneRegistro(chequeo[item.id])).map(
    (item) => ({ item, registro: chequeo[item.id], estado: estadoPreventivo(item, chequeo, hoy) })
  );
}

// Lo que viene de la base (Json) -> chequeo válido. Ignora claves y valores
// que no son de la forma esperada.
export function chequeoPreventivoDesdeDb(json: unknown): ChequeoPreventivo {
  if (!json || typeof json !== "object" || Array.isArray(json)) return {};
  const chequeo: ChequeoPreventivo = {};
  for (const id of ITEM_PREVENTIVO_IDS) {
    const r = (json as Record<string, unknown>)[id];
    if (!r || typeof r !== "object") continue;
    const { fecha, nota } = r as Record<string, unknown>;
    const registro = {
      fecha: typeof fecha === "string" ? fecha : "",
      nota: typeof nota === "string" ? nota : "",
    };
    if (tieneRegistro(registro)) chequeo[id] = registro;
  }
  return chequeo;
}

// Para el historial de auditoría: "Antigripal: 04/2025 (sin reacciones); ...".
export function describirChequeoPreventivo(json: unknown): string {
  const chequeo = chequeoPreventivoDesdeDb(json);
  const partes = ITEMS_PREVENTIVOS.filter((i) => chequeo[i.id]).map((i) => {
    const r = chequeo[i.id]!;
    const fecha = r.fecha.trim() || "sin fecha";
    return r.nota.trim() ? `${i.label}: ${fecha} (${r.nota.trim()})` : `${i.label}: ${fecha}`;
  });
  return partes.length > 0 ? partes.join("; ") : "—";
}

// Lo que se tipeó -> "mm/aaaa" (ej. "3/24" -> "03/2024"). Solo el año queda
// como está; lo que no se entiende, también (el estado avisa).
export function normalizarFechaPreventiva(texto: string, hoy: MesAnio): string {
  const t = texto.trim();
  if (/^\d{4}$/.test(t)) return t;
  const fecha = parsearFechaPreventiva(t, hoy);
  return fecha ? formatMesAnio(fecha) : t;
}

export function textoEstadoPreventivo(estado: EstadoPreventivo): string {
  switch (estado.tipo) {
    case "pendiente":
      return "Sin registrar";
    case "fecha-invalida":
      return "Fecha no reconocida";
    case "fecha-futura":
      return "Fecha a futuro";
    case "realizado":
      return "Realizado";
    case "al-dia":
      return `Al día hasta ${formatMesAnio(estado.vence)}`;
    case "por-vencer":
      return `Vence ${formatMesAnio(estado.vence)}`;
    case "vencido":
      return `Vencido desde ${formatMesAnio(estado.vence)}`;
    case "cubierto":
      return `Cubierto por ${estado.por.split(" (")[0].toLowerCase()}`;
  }
}

// "2 vencidos · 3 sin registrar", o null si está todo en orden.
export function resumenPreventivo(filas: readonly FilaPreventiva[]): string | null {
  const vencidos = filas.filter((f) => f.estado.tipo === "vencido").length;
  const pendientes = filas.filter((f) => f.estado.tipo === "pendiente").length;
  const partes = [
    vencidos > 0 && `${vencidos} ${vencidos === 1 ? "vencido" : "vencidos"}`,
    pendientes > 0 && `${pendientes} sin registrar`,
  ].filter(Boolean);
  return partes.length > 0 ? partes.join(" · ") : null;
}

export function pacientePreventivo(p: {
  edad: string | number | null | undefined;
  sexo: string | null | undefined;
  tabaquismo?: string | null;
  habitoCigarrillos?: boolean | null;
}): PacientePreventivo {
  const edad = p.edad === "" || p.edad == null ? null : Number(p.edad);
  return {
    edad: edad != null && Number.isFinite(edad) ? edad : null,
    sexo: p.sexo === "MASCULINO" || p.sexo === "FEMENINO" ? p.sexo : "",
    fumador: p.tabaquismo === "ACTUAL" || p.tabaquismo === "EX" || Boolean(p.habitoCigarrillos),
  };
}

// Ancla de la sección del formulario (el link "Actualizar" de la ficha).
export const ANCLA_CHEQUEO_PREVENTIVO = "chequeo-preventivo";

// Para la copia de la historia clínica: lo cargado, en el orden de la lista
// ("03/2024 · HPV negativo"). Sin el estado: depende del día en que se mira.
export function datosChequeoPreventivo(json: unknown): { label: string; value: string }[] {
  const chequeo = chequeoPreventivoDesdeDb(json);
  return ITEMS_PREVENTIVOS.filter((i) => chequeo[i.id]).map((i) => {
    const r = chequeo[i.id]!;
    return { label: i.label, value: [r.fecha.trim(), r.nota.trim()].filter(Boolean).join(" · ") };
  });
}
