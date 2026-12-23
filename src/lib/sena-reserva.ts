// Seña al reservar desde la agenda pública: el paciente transfiere una parte
// (o el total) de la consulta particular al alias del médico y adjunta el
// comprobante. El turno queda "Pendiente de comprobación de pago" hasta que el
// médico/asistente lo revisa. Reglas puras (sin dependencias de servidor):
// las usan la API, Configuración, el perfil público y la agenda.

import { formatMonto } from "@/lib/teleconsulta-cobro";

export const SENA_PORCENTAJE_MIN = 10;
export const SENA_PORCENTAJE_MAX = 100;
export const SENA_PORCENTAJE_PASO = 5;

// Hasta cuántas horas antes del turno se devuelve la seña si el paciente
// cancela. null = no se devuelve; 0 = siempre (mientras pueda cancelar online).
export const SENA_DEVOLUCION_OPCIONES = [null, 0, 24, 48, 72] as const;
export type SenaDevolucionHoras = (typeof SENA_DEVOLUCION_OPCIONES)[number];

export function esDevolucionHorasValida(valor: unknown): valor is SenaDevolucionHoras {
  return (SENA_DEVOLUCION_OPCIONES as readonly unknown[]).includes(valor);
}

// Lo que se guarda en el médico (ver `User.sena*`).
export type ConfigSena = {
  senaHabilitada: boolean;
  senaPorcentaje: number;
  senaSoloParticulares: boolean;
  senaDevolucionHoras: number | null;
  montoConsultaParticular: number | null;
  aliasCobro: string | null;
  titularCobro: string | null;
};

// Lo que ve el paciente en el perfil público.
export type SenaPublica = {
  monto: number;
  montoConsulta: number;
  porcentaje: number;
  alias: string;
  titular: string | null;
  soloParticulares: boolean;
  devolucionHoras: number | null;
};

export function montoSena(montoConsulta: number, porcentaje: number): number {
  return Math.round((montoConsulta * porcentaje) / 100);
}

/**
 * La seña rige solo si el médico la prendió Y tiene cargados el monto de la
 * consulta particular y el alias. Si después borra alguno, la agenda vuelve a
 * reservar sin pago (no queda una reserva imposible de completar).
 */
export function senaPublicaDe(config: ConfigSena): SenaPublica | null {
  const { montoConsultaParticular: monto, aliasCobro: alias } = config;
  if (!config.senaHabilitada || !monto || monto <= 0 || !alias) return null;
  const porcentaje = Math.min(
    SENA_PORCENTAJE_MAX,
    Math.max(SENA_PORCENTAJE_MIN, config.senaPorcentaje)
  );
  return {
    monto: montoSena(monto, porcentaje),
    montoConsulta: monto,
    porcentaje,
    alias,
    titular: config.titularCobro,
    soloParticulares: config.senaSoloParticulares,
    devolucionHoras: config.senaDevolucionHoras,
  };
}

/**
 * Si ESTA reserva lleva seña. La teleconsulta tiene su propio cobro
 * (Configuración > Teleconsulta), así que un lugar VIRTUAL nunca la pide.
 * `obraSocial` vacío = Particular.
 */
export function reservaRequiereSena(
  sena: SenaPublica | null,
  reserva: { lugarTipo: string | null | undefined; obraSocial: string | null | undefined }
): boolean {
  if (!sena) return false;
  if (reserva.lugarTipo === "VIRTUAL") return false;
  if (sena.soloParticulares && reserva.obraSocial) return false;
  return true;
}

export function textoPoliticaDevolucion(horas: number | null): string {
  if (horas === null) return "La seña no se devuelve si cancelás.";
  if (horas === 0) return "Si cancelás el turno, te devuelven la seña.";
  return `Si cancelás hasta ${horas} h antes del turno, te devuelven la seña.`;
}

// Para Configuración (habla el médico, no el paciente).
export const ETIQUETA_DEVOLUCION: Record<string, string> = {
  null: "No se devuelve",
  "0": "Siempre que cancele",
  "24": "Hasta 24 h antes",
  "48": "Hasta 48 h antes",
  "72": "Hasta 72 h antes",
};

/** Si al paciente le corresponde la devolución cancelando en `momento`. */
export function devolucionAlCancelar(inicio: Date, horas: number | null, momento: Date): boolean {
  if (horas === null) return false;
  return inicio.getTime() - momento.getTime() >= horas * 60 * 60 * 1000;
}

export type EstadoDevolucion = "DEVUELTA" | "CORRESPONDE" | "NO_CORRESPONDE";

/**
 * Qué pasa con la seña de un turno cancelado. Si lo canceló el médico o el
 * asistente (`canceladoPorPacienteAt` null), corresponde siempre: el paciente
 * no tuvo la culpa. Null si el turno no tuvo seña o sigue vigente.
 */
export function estadoDevolucionSena(turno: {
  estado: string;
  inicio: string | Date;
  senaMonto: number | null;
  senaDevolucionHoras: number | null;
  canceladoPorPacienteAt: string | Date | null;
  senaDevueltaAt: string | Date | null;
}): EstadoDevolucion | null {
  if (turno.estado !== "CANCELADO" || turno.senaMonto == null) return null;
  if (turno.senaDevueltaAt) return "DEVUELTA";
  if (!turno.canceladoPorPacienteAt) return "CORRESPONDE";
  return devolucionAlCancelar(
    new Date(turno.inicio),
    turno.senaDevolucionHoras,
    new Date(turno.canceladoPorPacienteAt)
  )
    ? "CORRESPONDE"
    : "NO_CORRESPONDE";
}

/**
 * Lo que se le dice al paciente antes de cancelar un turno con seña. Null si
 * el turno no tuvo seña. `concepto`: "el pago" para una teleconsulta pagada
 * por adelantado (ver `pagoAdelantadoTeleconsulta`), que se devuelve siempre
 * que cancele online.
 */
export function avisoSenaAlCancelar(
  sena: { monto: number; devolucionHoras: number | null } | null,
  inicio: Date,
  ahora: Date = new Date(),
  concepto: "la seña" | "el pago" = "la seña"
): string | null {
  if (!sena) return null;
  return devolucionAlCancelar(inicio, sena.devolucionHoras, ahora)
    ? `Te corresponde la devolución ${concepto === "el pago" ? "del pago" : "de la seña"} (${formatMonto(sena.monto)}). El consultorio se va a comunicar con vos.`
    : `Cancelando ahora no se devuelve ${concepto} (${formatMonto(sena.monto)}). ${textoPoliticaDevolucion(sena.devolucionHoras)}`;
}

export function textoSena(sena: Pick<SenaPublica, "monto" | "porcentaje" | "montoConsulta">): string {
  return sena.porcentaje >= 100
    ? `Consulta completa (${formatMonto(sena.montoConsulta)}).`
    : `Seña del ${sena.porcentaje}% de la consulta particular (${formatMonto(sena.montoConsulta)}). El resto se abona en la consulta.`;
}
