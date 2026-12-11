import { describe, expect, it } from "vitest";
import {
  avisoSenaAlCancelar,
  devolucionAlCancelar,
  estadoDevolucionSena,
  reservaRequiereSena,
  senaPublicaDe,
  type ConfigSena,
} from "@/lib/sena-reserva";
import { estadoVisualTurno } from "@/lib/turno-estado";

const config: ConfigSena = {
  senaHabilitada: true,
  senaPorcentaje: 50,
  senaSoloParticulares: false,
  senaDevolucionHoras: 24,
  montoConsultaParticular: 30000,
  aliasCobro: "consultorio.gonzalez",
  titularCobro: null,
};

const HORA = 60 * 60 * 1000;

describe("senaPublicaDe", () => {
  it("calcula el monto según el porcentaje", () => {
    expect(senaPublicaDe(config)?.monto).toBe(15000);
    expect(senaPublicaDe({ ...config, senaPorcentaje: 100 })?.monto).toBe(30000);
  });

  it("no rige sin monto, sin alias o apagada", () => {
    expect(senaPublicaDe({ ...config, montoConsultaParticular: null })).toBeNull();
    expect(senaPublicaDe({ ...config, aliasCobro: null })).toBeNull();
    expect(senaPublicaDe({ ...config, senaHabilitada: false })).toBeNull();
  });
});

describe("reservaRequiereSena", () => {
  const sena = senaPublicaDe(config);

  it("nunca en teleconsulta", () => {
    expect(reservaRequiereSena(sena, { lugarTipo: "VIRTUAL", obraSocial: "" })).toBe(false);
  });

  it("solo a particulares cuando así se configuró", () => {
    const soloParticulares = senaPublicaDe({ ...config, senaSoloParticulares: true });
    expect(reservaRequiereSena(soloParticulares, { lugarTipo: "CONSULTORIO", obraSocial: "OSDE" })).toBe(false);
    expect(reservaRequiereSena(soloParticulares, { lugarTipo: "CONSULTORIO", obraSocial: "" })).toBe(true);
    expect(reservaRequiereSena(sena, { lugarTipo: "CONSULTORIO", obraSocial: "OSDE" })).toBe(true);
  });
});

describe("política de devolución", () => {
  const inicio = new Date("2026-12-20T13:00:00Z");

  it("respeta el plazo en horas", () => {
    expect(devolucionAlCancelar(inicio, 24, new Date(inicio.getTime() - 25 * HORA))).toBe(true);
    expect(devolucionAlCancelar(inicio, 24, new Date(inicio.getTime() - 23 * HORA))).toBe(false);
    expect(devolucionAlCancelar(inicio, 0, new Date(inicio.getTime() - HORA))).toBe(true);
    expect(devolucionAlCancelar(inicio, null, new Date(inicio.getTime() - 100 * HORA))).toBe(false);
  });

  it("si cancela el consultorio corresponde siempre", () => {
    const base = { estado: "CANCELADO", inicio, senaMonto: 15000, senaDevolucionHoras: null, senaDevueltaAt: null };
    expect(estadoDevolucionSena({ ...base, canceladoPorPacienteAt: null })).toBe("CORRESPONDE");
    expect(estadoDevolucionSena({ ...base, canceladoPorPacienteAt: new Date(inicio.getTime() - 48 * HORA) })).toBe(
      "NO_CORRESPONDE"
    );
    expect(estadoDevolucionSena({ ...base, canceladoPorPacienteAt: null, senaDevueltaAt: new Date() })).toBe("DEVUELTA");
  });

  it("avisa al paciente antes de cancelar", () => {
    const sena = { monto: 15000, devolucionHoras: 24 };
    expect(avisoSenaAlCancelar(sena, inicio, new Date(inicio.getTime() - 30 * HORA))).toMatch(/corresponde la devolución/);
    expect(avisoSenaAlCancelar(sena, inicio, new Date(inicio.getTime() - 2 * HORA))).toMatch(/no se devuelve/);
    expect(avisoSenaAlCancelar(null, inicio)).toBeNull();
  });
});

describe("estado visual con seña", () => {
  const turno = { estado: "CONFIRMADO", recordatorioEnviado: false, confirmadoAt: null };

  it("queda pendiente hasta verificar el pago, aunque el paciente confirme", () => {
    expect(estadoVisualTurno({ ...turno, senaMonto: 15000, senaVerificadaAt: null })).toBe("PAGO_PENDIENTE");
    expect(estadoVisualTurno({ ...turno, confirmadoAt: new Date(), senaMonto: 15000, senaVerificadaAt: null })).toBe(
      "PAGO_PENDIENTE"
    );
    expect(estadoVisualTurno({ ...turno, senaMonto: 15000, senaVerificadaAt: new Date() })).toBe("NUEVO");
    expect(estadoVisualTurno(turno)).toBe("NUEVO");
  });
});
