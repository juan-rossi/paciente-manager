// Compartido entre el navegador (`RastreoBusqueda`, el calendario de reserva)
// y el server (`metricas-busqueda.ts`): sin imports de servidor.

export const ORIGENES_BUSQUEDA = ["orientacion", "directorio"] as const;
export type OrigenBusqueda = (typeof ORIGENES_BUSQUEDA)[number];

export function esOrigenBusqueda(value: unknown): value is OrigenBusqueda {
  return typeof value === "string" && (ORIGENES_BUSQUEDA as readonly string[]).includes(value);
}

// sessionStorage: de qué búsqueda llegó el visitante al perfil de cada médico
// (por slug). La lee el calendario de reserva para atribuir el turno. Dura lo
// que la pestaña: un turno reservado días después en otra visita ya no cuenta.
const CLAVE = "semio360:origen-busqueda";

export function guardarOrigenBusqueda(slug: string, origen: OrigenBusqueda) {
  try {
    const actual = JSON.parse(sessionStorage.getItem(CLAVE) ?? "{}") as Record<string, string>;
    actual[slug] = origen;
    sessionStorage.setItem(CLAVE, JSON.stringify(actual));
  } catch {
    // Sin storage (modo privado, bloqueado): la reserva simplemente no se atribuye.
  }
}

export function leerOrigenBusqueda(slug: string): OrigenBusqueda | null {
  try {
    const valor = (JSON.parse(sessionStorage.getItem(CLAVE) ?? "{}") as Record<string, unknown>)[slug];
    return esOrigenBusqueda(valor) ? valor : null;
  } catch {
    return null;
  }
}
