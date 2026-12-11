"use client";

import { Banknote, CircleCheck, Download, ExternalLink, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TIPO_PDF } from "@/lib/estudio-clinico";
import { ETIQUETA_DEVOLUCION } from "@/lib/sena-reserva";
import { formatMonto } from "@/lib/teleconsulta-cobro";
import type { TurnoInfo } from "./types";

// Seña de una reserva online en el modal del turno: el comprobante que
// adjuntó el paciente (PDF en un iframe, imagen como imagen) y la acción de
// marcar el pago como verificado. Ver `src/lib/sena-reserva.ts`.
export function SenaTurnoPanel({
  turno,
  verificando,
  onToggleVerificada,
}: {
  turno: TurnoInfo;
  verificando: boolean;
  onToggleVerificada: () => void;
}) {
  if (turno.senaMonto == null) return null;
  const url = `/api/turnos/${turno.id}/comprobante`;
  const verificada = !!turno.senaVerificadaAt;
  const politica = ETIQUETA_DEVOLUCION[String(turno.senaDevolucionHoras ?? null)];

  return (
    <div
      className={
        verificada
          ? "flex flex-col gap-3 rounded-md border border-emerald-300 bg-emerald-50/60 px-3 py-2.5 dark:border-emerald-700 dark:bg-emerald-950/30"
          : "flex flex-col gap-3 rounded-md border border-orange-300 bg-orange-50/60 px-3 py-2.5 dark:border-orange-700 dark:bg-orange-950/30"
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm">
          {verificada ? (
            <CircleCheck className="size-4 text-emerald-600" />
          ) : (
            <Banknote className="size-4 text-orange-600" />
          )}
          <span>
            <span className="text-muted-foreground">Seña:</span>{" "}
            <strong className="font-semibold tabular-nums">{formatMonto(turno.senaMonto)}</strong>
            {" · "}
            <span className={verificada ? "text-emerald-700 dark:text-emerald-300" : "text-orange-700 dark:text-orange-300"}>
              {verificada ? "Pago verificado" : "Pendiente de comprobación"}
            </span>
          </span>
        </span>
        <Button
          type="button"
          size="sm"
          variant={verificada ? "outline" : "default"}
          onClick={onToggleVerificada}
          disabled={verificando}
        >
          {verificando && <Loader2 className="size-4 animate-spin" />}
          {verificada ? "Quitar verificación" : "Marcar pago verificado"}
        </Button>
      </div>

      {turno.senaComprobanteTipo === TIPO_PDF ? (
        <iframe
          src={url}
          title={`Comprobante de pago de ${turno.nombreYApellido}`}
          className="h-80 w-full rounded border border-border bg-white"
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- archivo privado servido por la API, no pasa por next/image
        <img
          src={url}
          alt={`Comprobante de pago de ${turno.nombreYApellido}`}
          className="max-h-80 w-full rounded border border-border bg-white object-contain"
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>Devolución si cancela: {politica?.toLowerCase() ?? "—"}</span>
        <span className="flex items-center gap-3">
          <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
            <ExternalLink className="size-3.5" />
            Abrir
          </a>
          <a href={`${url}?descargar=1`} className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
            <Download className="size-3.5" />
            Descargar
          </a>
        </span>
      </div>
    </div>
  );
}
