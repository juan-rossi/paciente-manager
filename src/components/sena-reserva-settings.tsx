"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { irAConfiguracionTab } from "@/lib/configuracion-tabs";
import { formatMonto } from "@/lib/teleconsulta-cobro";
import {
  ETIQUETA_DEVOLUCION,
  montoSena,
  SENA_DEVOLUCION_OPCIONES,
  SENA_PORCENTAJE_MAX,
  SENA_PORCENTAJE_MIN,
  SENA_PORCENTAJE_PASO,
} from "@/lib/sena-reserva";
import { cn } from "@/lib/utils";

export type SenaConfigInicial = {
  senaHabilitada: boolean;
  senaPorcentaje: number;
  senaSoloParticulares: boolean;
  senaDevolucionHoras: number | null;
  aliasCobro: string | null;
  titularCobro: string | null;
};

const segmentoClass = (activo: boolean) =>
  cn(
    "rounded-md border px-3 py-1.5 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
    activo
      ? "border-border bg-card font-semibold text-foreground shadow"
      : "border-transparent font-medium text-muted-foreground hover:text-foreground"
  );

function Requisito({ listo, children }: { listo: boolean; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span
        aria-hidden
        className={cn(
          "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full",
          listo ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" : "border-2 border-border"
        )}
      >
        {listo && <Check className="size-3" strokeWidth={3} />}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">{children}</div>
    </div>
  );
}

// Configuración > Visibilidad > Agenda pública: pedir el comprobante de una
// seña al reservar (ver `src/lib/sena-reserva.ts`). El interruptor se habilita
// recién con el valor de la consulta (Coberturas) y el alias cargados.
export function SenaReservaSettings({
  montoConsultaParticular,
  initial,
}: {
  montoConsultaParticular: number | null;
  initial: SenaConfigInicial;
}) {
  const router = useRouter();
  const [guardado, setGuardado] = useState(initial);
  const [habilitada, setHabilitada] = useState(initial.senaHabilitada);
  const [porcentaje, setPorcentaje] = useState(initial.senaPorcentaje);
  const [soloParticulares, setSoloParticulares] = useState(initial.senaSoloParticulares);
  const [devolucionHoras, setDevolucionHoras] = useState(initial.senaDevolucionHoras);
  const [alias, setAlias] = useState(initial.aliasCobro ?? "");
  const [titular, setTitular] = useState(initial.titularCobro ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  const tieneMonto = !!montoConsultaParticular && montoConsultaParticular > 0;
  const tieneAlias = alias.trim().length > 0;
  const requisitosListos = tieneMonto && tieneAlias;
  const cantidadListos = Number(tieneMonto) + Number(tieneAlias);

  const hayCambios =
    habilitada !== guardado.senaHabilitada ||
    porcentaje !== guardado.senaPorcentaje ||
    soloParticulares !== guardado.senaSoloParticulares ||
    devolucionHoras !== guardado.senaDevolucionHoras ||
    alias.trim() !== (guardado.aliasCobro ?? "") ||
    titular.trim() !== (guardado.titularCobro ?? "");

  async function handleGuardar() {
    setSaving(true);
    setError(null);
    setOk(false);
    try {
      const response = await fetch("/api/perfil/sena", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          senaHabilitada: habilitada,
          senaPorcentaje: porcentaje,
          senaSoloParticulares: soloParticulares,
          senaDevolucionHoras: devolucionHoras,
          aliasCobro: alias.trim() || null,
          titularCobro: titular.trim() || null,
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setError(data?.error ?? "No se pudo guardar.");
        return;
      }
      setGuardado(data);
      setHabilitada(data.senaHabilitada);
      setAlias(data.aliasCobro ?? "");
      setTitular(data.titularCobro ?? "");
      setOk(true);
      // El alias también se usa en Teleconsulta: que esa sección lo vea.
      router.refresh();
    } catch {
      setError("No se pudo conectar con el servidor.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-4 border-t border-dashed border-border pt-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <span id="sena-habilitada-label" className="text-sm font-semibold">
            Pedir comprobante de pago al reservar
          </span>
          <p className="max-w-md text-xs text-muted-foreground">
            El paciente transfiere una seña y adjunta el comprobante. El turno queda pendiente hasta que lo revises.
          </p>
        </div>
        <Switch
          aria-labelledby="sena-habilitada-label"
          checked={habilitada}
          onCheckedChange={(checked) => {
            setHabilitada(checked);
            setError(null);
          }}
          disabled={saving}
        />
      </div>

      {habilitada && (
        <div className="flex flex-col gap-4 rounded-lg border border-border/60 bg-muted/40 p-4">
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold">Datos para cobrar · {cantidadListos} de 2 listos</span>
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-border">
              <span
                className="block h-full rounded-full bg-primary transition-[width]"
                style={{ width: `${cantidadListos * 50}%` }}
              />
            </span>
          </div>

          <Requisito listo={tieneMonto}>
            <span className="text-sm font-semibold">Valor de la consulta particular</span>
            <p className="text-xs text-muted-foreground">
              {tieneMonto ? (
                <>
                  <span className="font-semibold text-foreground tabular-nums">
                    {formatMonto(montoConsultaParticular!)}
                  </span>{" "}
                  · cargado en Coberturas.{" "}
                </>
              ) : (
                "Todavía no lo cargaste. "
              )}
              <button
                type="button"
                onClick={() => irAConfiguracionTab("coberturas", "coberturas-monto-consulta")}
                className="font-semibold text-primary hover:underline"
              >
                {tieneMonto ? "Cambiar" : "Cargar en Coberturas"}
              </button>
            </p>
          </Requisito>

          <Requisito listo={tieneAlias}>
            <Label htmlFor="sena-alias" className="text-sm font-semibold">
              Alias, CBU o CVU para transferencias
            </Label>
            <Input
              id="sena-alias"
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              placeholder="ej. consultorio.gonzalez"
              className="max-w-sm bg-card"
              maxLength={60}
            />
            <p className="text-xs text-muted-foreground">
              Es el mismo que usás para cobrar teleconsultas.
            </p>
          </Requisito>
        </div>
      )}

      {requisitosListos && habilitada && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Label htmlFor="sena-porcentaje" className="text-sm font-semibold">
              Cuánto pagan al reservar
            </Label>
            <div className="flex items-center gap-4">
              <input
                id="sena-porcentaje"
                type="range"
                min={SENA_PORCENTAJE_MIN}
                max={SENA_PORCENTAJE_MAX}
                step={SENA_PORCENTAJE_PASO}
                value={porcentaje}
                onChange={(e) => setPorcentaje(Number(e.target.value))}
                className="h-2 flex-1 cursor-pointer accent-primary"
              />
              <span className="w-16 rounded-md border border-border bg-card py-1.5 text-center text-sm font-semibold tabular-nums">
                {porcentaje}%
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              {porcentaje >= 100 ? "La consulta completa: " : "Seña: "}
              <strong className="text-foreground tabular-nums">
                {formatMonto(montoSena(montoConsultaParticular!, porcentaje))}
              </strong>
              {porcentaje < 100 && ` de ${formatMonto(montoConsultaParticular!)}. El resto se abona en la consulta.`}
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold">A quién se le pide</span>
            <div role="group" aria-label="A quién se le pide la seña" className="inline-flex w-fit flex-wrap gap-0.5 rounded-lg border border-border bg-muted p-[3px]">
              <button type="button" aria-pressed={!soloParticulares} onClick={() => setSoloParticulares(false)} className={segmentoClass(!soloParticulares)}>
                A todos los pacientes
              </button>
              <button type="button" aria-pressed={soloParticulares} onClick={() => setSoloParticulares(true)} className={segmentoClass(soloParticulares)}>
                Solo particulares
              </button>
            </div>
            <p className="text-xs text-muted-foreground">
              Las teleconsultas no piden seña: usan el cobro de Configuración › Teleconsulta.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold">Si el paciente cancela, la seña…</span>
            <div role="group" aria-label="Política de devolución de la seña" className="inline-flex w-fit flex-wrap gap-0.5 rounded-lg border border-border bg-muted p-[3px]">
              {SENA_DEVOLUCION_OPCIONES.map((horas) => (
                <button
                  key={String(horas)}
                  type="button"
                  aria-pressed={devolucionHoras === horas}
                  onClick={() => setDevolucionHoras(horas)}
                  className={segmentoClass(devolucionHoras === horas)}
                >
                  {ETIQUETA_DEVOLUCION[String(horas)]}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              El paciente la ve antes de pagar. Si cancelás vos, siempre corresponde devolverla.
            </p>
          </div>

          <div className="flex max-w-sm flex-col gap-1.5">
            <Label htmlFor="sena-titular" className="text-sm font-semibold">
              Titular de la cuenta <span className="font-normal text-muted-foreground">(opcional)</span>
            </Label>
            <Input
              id="sena-titular"
              value={titular}
              onChange={(e) => setTitular(e.target.value)}
              placeholder="ej. Carlos Gonzalez · Banco Nación"
              maxLength={80}
              className="bg-card"
            />
            <p className="text-xs text-muted-foreground">Ayuda al paciente a verificar a quién le transfiere.</p>
          </div>

          <p className="rounded-md border border-border/60 bg-card px-3 py-2 text-xs text-muted-foreground">
            Mientras pidas seña, el valor de la consulta y tu alias se muestran en tu perfil público.
          </p>
        </div>
      )}

      {habilitada && !requisitosListos && (
        <p className="text-xs text-muted-foreground">
          Para guardar, completá {!tieneMonto && !tieneAlias ? "el valor de la consulta y el alias" : !tieneMonto ? "el valor de la consulta en Coberturas" : "el alias"}.
        </p>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
      <div className="flex items-center justify-end gap-3">
        {ok && !hayCambios && <span className="text-xs text-muted-foreground">Guardado.</span>}
        <Button type="button" onClick={handleGuardar} disabled={saving || !hayCambios || (habilitada && !requisitosListos)}>
          {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
          {saving ? "Guardando..." : "Guardar cambios"}
        </Button>
      </div>
    </div>
  );
}
