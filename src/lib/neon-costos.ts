import { unstable_cache } from "next/cache";
import { mesActual, sumarMeses } from "@/lib/admin-costos-ia";

/**
 * Costo de la base de datos (Neon, plan Launch) para `/admin/finanzas`.
 *
 * La API de consumo de Neon (`/consumption_history/v2/projects`) devuelve uso
 * crudo, no plata: el costo se calcula acá con las tarifas del plan Launch
 * (https://neon.com/pricing, https://neon.com/docs/introduction/usage-calculations).
 * Si Neon cambia precios o se cambia de plan, actualizar `TARIFAS_LAUNCH`.
 *
 * Se cuentan todos los proyectos de la organización (`NEON_ORG_ID`), porque
 * es lo que llega en la factura. Consultar la API no despierta los computes.
 *
 * Vercel no se consulta: el plan Hobby no tiene cargos.
 */

export const TARIFAS_LAUNCH = {
  cuHora: 0.106, // USD por CU-hora
  storageGbMes: 0.35, // USD por GB-mes (root y child)
  restoreGbMes: 0.2, // USD por GB-mes de historial (instant restore)
  snapshotGbMes: 0.09, // USD por GB-mes
  transferenciaGb: 0.09, // USD por GB por encima de lo incluido
  transferenciaIncluidaGb: 500, // por proyecto y por mes
  branchMes: 1.5, // USD por branch-mes extra
  branchesIncluidasPorProyecto: 10, // contando la root
} as const;

// Neon factura el mes como 744 h fijas (31 × 24).
const HORAS_MES_FACTURACION = 744;
const GB = 1_000_000_000;
// Cache de la respuesta: el costo del mes en curso cambia lento, y así la
// página no llama a Neon en cada visita.
const REVALIDAR_SEGUNDOS = 3 * 60 * 60;
// La API acepta granularidad mensual hasta 1 año para atrás.
const MESES_HISTORIA = 12;

const METRICAS = [
  "compute_unit_seconds",
  "root_branch_bytes_month",
  "child_branch_bytes_month",
  "instant_restore_bytes_month",
  "snapshot_storage_bytes_month",
  "public_network_transfer_bytes",
  "extra_branches_month",
] as const;
type Metrica = (typeof METRICAS)[number];

export type DetalleCostoNeon = {
  computo: number;
  storage: number;
  restore: number;
  snapshots: number;
  transferencia: number;
  branches: number;
};

export type CostoNeonProyecto = {
  projectId: string;
  nombre: string;
  usd: number;
  cuHoras: number;
  storageGb: number;
  detalle: DetalleCostoNeon;
};

export type CostoNeonMes = {
  mes: string; // "YYYY-MM"
  usd: number;
  proyectos: CostoNeonProyecto[]; // ordenados por costo, mayor primero
};

export type CostosNeon =
  | { estado: "ok"; meses: CostoNeonMes[]; actualizado: string }
  | { estado: "sin-configurar" }
  | { estado: "error"; mensaje: string };

type RespuestaConsumo = {
  projects: {
    project_id: string;
    periods: {
      consumption: {
        timeframe_start: string;
        metrics: { metric_name: string; value: number }[];
      }[];
    }[];
  }[];
  pagination?: { cursor?: string };
};

type RespuestaProyectos = { projects: { id: string; name: string }[] };

const API = "https://console.neon.tech/api/v2";

async function neonGet<T>(path: string, params: Record<string, string>, apiKey: string): Promise<T> {
  const url = `${API}${path}?${new URLSearchParams(params)}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Neon respondió ${res.status} en ${path}`);
  return res.json() as Promise<T>;
}

function horasDelMes(mes: string): number {
  const [anio, m] = mes.split("-").map(Number);
  return new Date(Date.UTC(anio, m, 0)).getUTCDate() * 24;
}

export function calcularCostoNeon(
  metricas: Partial<Record<Metrica, number>>,
  mes: string
): Omit<CostoNeonProyecto, "projectId" | "nombre"> {
  const t = TARIFAS_LAUNCH;
  const v = (k: Metrica) => metricas[k] ?? 0;

  const cuHoras = v("compute_unit_seconds") / 3600;
  const storageGb = (v("root_branch_bytes_month") + v("child_branch_bytes_month")) / GB;
  const transferenciaGb = v("public_network_transfer_bytes") / GB;
  // `extra_branches_month` viene en branch-horas de todas las child branches;
  // las incluidas (todas menos la root) no se cobran.
  const branchHorasIncluidas = (t.branchesIncluidasPorProyecto - 1) * horasDelMes(mes);
  const branchesMes = Math.max(0, v("extra_branches_month") - branchHorasIncluidas) / HORAS_MES_FACTURACION;

  const detalle: DetalleCostoNeon = {
    computo: cuHoras * t.cuHora,
    storage: storageGb * t.storageGbMes,
    restore: (v("instant_restore_bytes_month") / GB) * t.restoreGbMes,
    snapshots: (v("snapshot_storage_bytes_month") / GB) * t.snapshotGbMes,
    transferencia: Math.max(0, transferenciaGb - t.transferenciaIncluidaGb) * t.transferenciaGb,
    branches: branchesMes * t.branchMes,
  };
  const usd = Object.values(detalle).reduce((s, x) => s + x, 0);
  return { usd, cuHoras, storageGb, detalle };
}

async function traerCostosNeon(apiKey: string, orgId: string, hastaMes: string): Promise<CostoNeonMes[]> {
  const desdeMes = sumarMeses(hastaMes, -(MESES_HISTORIA - 1));
  const base = {
    from: `${desdeMes}-01T00:00:00Z`,
    to: `${sumarMeses(hastaMes, 1)}-01T00:00:00Z`,
    granularity: "monthly",
    org_id: orgId,
    metrics: METRICAS.join(","),
    limit: "100",
  };

  // project_id -> mes -> métrica -> valor
  const uso = new Map<string, Map<string, Partial<Record<Metrica, number>>>>();
  let cursor: string | undefined;
  for (let pagina = 0; pagina < 20; pagina++) {
    const data = await neonGet<RespuestaConsumo>(
      "/consumption_history/v2/projects",
      cursor ? { ...base, cursor } : base,
      apiKey
    );
    for (const p of data.projects) {
      const porMes = uso.get(p.project_id) ?? new Map();
      uso.set(p.project_id, porMes);
      // Un mismo mes puede aparecer en más de un período (p. ej. el cambio de
      // plan): se suma por `timeframe_start`.
      for (const periodo of p.periods) {
        for (const c of periodo.consumption) {
          const mes = c.timeframe_start.slice(0, 7);
          const acc = porMes.get(mes) ?? {};
          for (const m of c.metrics) {
            const k = m.metric_name as Metrica;
            acc[k] = (acc[k] ?? 0) + m.value;
          }
          porMes.set(mes, acc);
        }
      }
    }
    cursor = data.pagination?.cursor;
    if (!cursor || data.projects.length < Number(base.limit)) break;
  }

  const { projects } = await neonGet<RespuestaProyectos>("/projects", { org_id: orgId, limit: "400" }, apiKey);
  const nombres = new Map(projects.map((p) => [p.id, p.name]));

  const meses: CostoNeonMes[] = [];
  for (let i = 0; i < MESES_HISTORIA; i++) {
    const mes = sumarMeses(desdeMes, i);
    const proyectos: CostoNeonProyecto[] = [];
    for (const [projectId, porMes] of uso) {
      const metricas = porMes.get(mes);
      if (!metricas) continue;
      proyectos.push({ projectId, nombre: nombres.get(projectId) ?? projectId, ...calcularCostoNeon(metricas, mes) });
    }
    proyectos.sort((a, b) => b.usd - a.usd);
    meses.push({ mes, usd: proyectos.reduce((s, p) => s + p.usd, 0), proyectos });
  }
  return meses;
}

const traerCostosNeonCacheado = unstable_cache(
  async (orgId: string, hastaMes: string) => ({
    meses: await traerCostosNeon(process.env.NEON_API_KEY!, orgId, hastaMes),
    actualizado: new Date().toISOString(),
  }),
  ["neon-costos"],
  { revalidate: REVALIDAR_SEGUNDOS }
);

/** Costos de Neon de los últimos 12 meses (hasta el mes en curso). Nunca tira. */
export async function getCostosNeon(): Promise<CostosNeon> {
  const apiKey = process.env.NEON_API_KEY;
  const orgId = process.env.NEON_ORG_ID;
  if (!apiKey || !orgId) return { estado: "sin-configurar" };
  try {
    const { meses, actualizado } = await traerCostosNeonCacheado(orgId, mesActual());
    return { estado: "ok", meses, actualizado };
  } catch (error) {
    console.error("[neon-costos]", error);
    return { estado: "error", mensaje: "No se pudo consultar el consumo de Neon." };
  }
}

export function costoNeonDelMes(costos: CostosNeon, mes: string): number | null {
  if (costos.estado !== "ok") return null;
  return costos.meses.find((m) => m.mes === mes)?.usd ?? 0;
}
