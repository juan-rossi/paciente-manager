/**
 * Costo del hosting (Vercel) para `/admin/finanzas`.
 *
 * Plan Pro desde diciembre 2026: cargo fijo por asiento (un solo miembro que
 * deploya), que ya incluye USD 20 de crédito de uso. No se consulta la API de
 * Vercel: mientras el consumo no pase el crédito incluido, el costo es el fijo.
 * Si se suman asientos o aparecen cargos por uso, actualizar `VERCEL_PRO`.
 * Los meses anteriores (plan Hobby) no tuvieron cargo.
 */

export const VERCEL_PRO = {
  desdeMes: "2026-12", // "YYYY-MM": primer mes facturado en Pro
  usdPorAsiento: 20,
  asientos: 1,
} as const;

export function vercelEsPro(mes: string): boolean {
  return mes >= VERCEL_PRO.desdeMes;
}

export function costoVercelDelMes(mes: string): number {
  return vercelEsPro(mes) ? VERCEL_PRO.usdPorAsiento * VERCEL_PRO.asientos : 0;
}
