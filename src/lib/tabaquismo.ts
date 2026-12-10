// Detalle del tabaquismo de la historia clínica de neumonología (ver
// esNeumonologica()). Los valores llegan como texto (igual que el resto de la
// historia clínica) y acá se calculan los paquetes-año.

export const TABAQUISMO_OPTIONS = [
  { value: "NUNCA", label: "Nunca fumó" },
  { value: "ACTUAL", label: "Fuma" },
  { value: "EX", label: "Ex fumador" },
] as const;

export type EstadoTabaquismo = (typeof TABAQUISMO_OPTIONS)[number]["value"];

export const TABAQUISMO_LABELS: ReadonlyMap<string, string> = new Map(
  TABAQUISMO_OPTIONS.map((o) => [o.value, o.label])
);

function numero(texto: string | null | undefined): number | null {
  const limpio = texto?.trim().replace(",", ".");
  if (!limpio) return null;
  const n = Number(limpio);
  return Number.isFinite(n) && n > 0 ? n : null;
}

// Desde cuántos paquetes-año el tamizaje de cáncer de pulmón con TC de baja
// dosis está indicado (USPSTF 2021: 50 a 80 años, y si dejó, hace menos de
// 15). La ficha lo avisa al lado de la carga tabáquica.
export const UMBRAL_TAMIZAJE_PAQUETES_ANIO = 20;

// Paquetes-año = (cigarrillos por día / 20) x años fumando. Sin alguno de los
// dos datos no se puede calcular.
export function paquetesAnio(
  cigarrillosDia: string | null | undefined,
  anios: string | null | undefined
): number | null {
  const cigarrillos = numero(cigarrillosDia);
  const a = numero(anios);
  if (cigarrillos == null || a == null) return null;
  return Math.round((cigarrillos / 20) * a * 10) / 10;
}

export function formatPaquetesAnio(valor: number): string {
  return `${valor.toLocaleString("es-AR", { maximumFractionDigits: 1 })} paquetes-año`;
}

type DatosTabaquismo = {
  tabaquismo?: string | null;
  tabacoCigarrillosDia?: string | null;
  tabacoAnios?: string | null;
  tabacoAnioCese?: string | null;
  tabacoVapeo?: boolean | null;
};

// Lo cargado del tabaquismo, listo para la ficha y la copia de la historia
// clínica (solo lo que tiene valor). Para quien nunca fumó no se muestran
// cantidades aunque hayan quedado cargadas de antes.
export function datosTabaquismo(p: DatosTabaquismo): { label: string; value: string }[] {
  const estado = p.tabaquismo ? TABAQUISMO_LABELS.get(p.tabaquismo) : undefined;
  const fumo = p.tabaquismo === "ACTUAL" || p.tabaquismo === "EX";
  const paquetes = fumo ? paquetesAnio(p.tabacoCigarrillosDia, p.tabacoAnios) : null;
  const datos = [
    { label: "Tabaquismo", value: estado },
    { label: "Cigarrillos por día", value: fumo ? p.tabacoCigarrillosDia : null },
    { label: "Años fumando", value: fumo ? p.tabacoAnios : null },
    { label: "Carga tabáquica", value: paquetes != null ? formatPaquetesAnio(paquetes) : null },
    { label: "Año en que dejó", value: p.tabaquismo === "EX" ? p.tabacoAnioCese : null },
    { label: "Cigarrillo electrónico", value: p.tabacoVapeo ? "Sí" : null },
  ];
  return datos.filter((d): d is { label: string; value: string } => Boolean(d.value?.trim()));
}
