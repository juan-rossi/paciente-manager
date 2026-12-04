import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  calcularUpgradePremium,
  diasParaFecha,
  diasRestantesDePagoUnico,
  diasRestantesDeTrial,
  esActivo,
  fechaVencimientoRelevante,
  nuevaFechaFinTrial,
  precioTotalDuracion,
  trialActivo,
} from "@/lib/plan";

const AHORA = new Date("2026-10-10T15:00:00Z");
const enDias = (n: number) => new Date(AHORA.getTime() + n * 86_400_000);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(AHORA);
});
afterEach(() => {
  vi.useRealTimers();
});

describe("trial", () => {
  it("trialActivo y diasRestantesDeTrial", () => {
    const user = { plan: "BASICA" as const, trialEndsAt: enDias(3.5) };
    expect(trialActivo(user)).toBe(true);
    expect(diasRestantesDeTrial(user)).toBe(4);
  });

  it("un trial vencido da 0 días, nunca negativo", () => {
    const user = { plan: "BASICA" as const, trialEndsAt: enDias(-10) };
    expect(trialActivo(user)).toBe(false);
    expect(diasRestantesDeTrial(user)).toBe(0);
  });

  it("sin trial", () => {
    expect(diasRestantesDeTrial({ plan: "PREMIUM", trialEndsAt: null })).toBeNull();
  });

  it("nuevaFechaFinTrial: 60 días Básico, 30 Premium", () => {
    expect(diasRestantesDeTrial({ plan: "BASICA", trialEndsAt: nuevaFechaFinTrial("BASICA") })).toBe(60);
    expect(diasRestantesDeTrial({ plan: "PREMIUM", trialEndsAt: nuevaFechaFinTrial("PREMIUM") })).toBe(30);
  });
});

describe("diasRestantesDePagoUnico", () => {
  it("aplica solo a pagos únicos de 6 meses o más", () => {
    expect(diasRestantesDePagoUnico({ planDuracion: "SEMESTRAL", planEndsAt: enDias(10) })).toBe(10);
    expect(diasRestantesDePagoUnico({ planDuracion: "MENSUAL", planEndsAt: enDias(10) })).toBeNull();
    expect(diasRestantesDePagoUnico({ planDuracion: "ANUAL", planEndsAt: null })).toBeNull();
  });
});

describe("precioTotalDuracion", () => {
  it("multiplica el precio mensual con descuento por los meses", () => {
    expect(precioTotalDuracion("BASICA", "MENSUAL")).toBe(29800);
    expect(precioTotalDuracion("BASICA", "SEMESTRAL")).toBe(28310 * 6);
    expect(precioTotalDuracion("PREMIUM", "BIANUAL")).toBe(35680 * 24);
  });
});

describe("calcularUpgradePremium", () => {
  it("cobra solo la diferencia por el tiempo que queda", () => {
    const calculo = calcularUpgradePremium({ planDuracion: "SEMESTRAL", planEndsAt: enDias(61) }, AHORA)!;
    expect(calculo.diasRestantes).toBe(61);
    expect(calculo.aPagar).toBe(calculo.totalPremium - calculo.creditoBasico);
    // (42370 - 28310) por ~2 meses.
    expect(calculo.aPagar).toBeGreaterThan(28000);
    expect(calculo.aPagar).toBeLessThan(28500);
  });

  it("no aplica a la suscripción mensual, sin fecha o ya vencido", () => {
    expect(calcularUpgradePremium({ planDuracion: "MENSUAL", planEndsAt: enDias(20) }, AHORA)).toBeNull();
    expect(calcularUpgradePremium({ planDuracion: "ANUAL", planEndsAt: null }, AHORA)).toBeNull();
    expect(calcularUpgradePremium({ planDuracion: "ANUAL", planEndsAt: enDias(-1) }, AHORA)).toBeNull();
  });
});

describe("estado de cuenta", () => {
  it("esActivo con trial o plan vigente", () => {
    expect(esActivo({ trialEndsAt: enDias(1), planEndsAt: null, bonificado: false })).toBe(true);
    expect(esActivo({ trialEndsAt: enDias(-1), planEndsAt: enDias(1), bonificado: false })).toBe(true);
    expect(esActivo({ trialEndsAt: enDias(-1), planEndsAt: enDias(-1), bonificado: false })).toBe(false);
  });

  it("fechaVencimientoRelevante prioriza el plan pago sobre el trial", () => {
    expect(fechaVencimientoRelevante({ trialEndsAt: enDias(5), planEndsAt: enDias(90), bonificado: false })).toEqual(enDias(90));
    expect(fechaVencimientoRelevante({ trialEndsAt: enDias(5), planEndsAt: null, bonificado: false })).toEqual(enDias(5));
    expect(fechaVencimientoRelevante({ trialEndsAt: enDias(-30), planEndsAt: enDias(90), bonificado: false })).toEqual(enDias(90));
  });

  it("fechaVencimientoRelevante usa el trial si el plan pago ya venció y el trial sigue vigente", () => {
    expect(fechaVencimientoRelevante({ trialEndsAt: enDias(5), planEndsAt: enDias(-10), bonificado: false })).toEqual(enDias(5));
  });

  it("un bonificado está activo y no vence nunca, aunque el trial y el plan hayan vencido", () => {
    const bonificado = { trialEndsAt: enDias(-30), planEndsAt: enDias(-10), bonificado: true };
    expect(esActivo(bonificado)).toBe(true);
    expect(fechaVencimientoRelevante(bonificado)).toBeNull();
    expect(esActivo({ trialEndsAt: null, planEndsAt: null, bonificado: true })).toBe(true);
  });

  it("diasParaFecha", () => {
    expect(diasParaFecha(enDias(2.1), AHORA)).toBe(3);
    expect(diasParaFecha(null, AHORA)).toBeNull();
  });
});
