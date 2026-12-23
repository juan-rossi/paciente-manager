"use client";

import { Banknote, CircleCheck, Download, ExternalLink, Loader2, Sparkles, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { TIPO_PDF } from "@/lib/estudio-clinico";
import { ETIQUETA_DEVOLUCION } from "@/lib/sena-reserva";
import { formatMonto } from "@/lib/teleconsulta-cobro";
import type { AnalisisComprobante } from "@/lib/sena-comprobante-ia";
import type { TurnoInfo } from "./types";

// Seña de una reserva online (o pago por adelantado de una teleconsulta,
// adjuntado al confirmar desde el link del recordatorio) en el modal del
// turno: monto, estado y la acción
// de marcar el pago como verificado. El comprobante en sí se muestra aparte,
// en `ComprobanteVisor` (columna derecha del modal). Ver `src/lib/sena-reserva.ts`.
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
            <span className="text-muted-foreground">{turno.teleconsulta ? "Pago:" : "Seña:"}</span>{" "}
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

      {turno.senaAnalisisIA && <LecturaIA analisis={turno.senaAnalisisIA} concepto={turno.teleconsulta ? "el pago" : "la seña"} />}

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

// El comprobante que adjuntó el paciente, ocupando toda la columna: PDF en un
// iframe sin la barra ni el panel de miniaturas del visor del navegador
// (`#toolbar=0&navpanes=0`; "Abrir" lo muestra con el visor completo) e
// imagen como imagen.
export function ComprobanteVisor({ turno, className }: { turno: TurnoInfo; className?: string }) {
  if (turno.senaMonto == null) return null;
  const url = `/api/turnos/${turno.id}/comprobante`;
  const titulo = `Comprobante de pago de ${turno.nombreYApellido}`;
  return (
    <div className={cn("overflow-hidden rounded-md border border-border bg-muted/40", className)}>
      {turno.senaComprobanteTipo === TIPO_PDF ? (
        <iframe src={`${url}#toolbar=0&navpanes=0&view=FitH`} title={titulo} className="size-full bg-white" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- archivo privado servido por la API, no pasa por next/image
        <img src={url} alt={titulo} className="size-full object-contain" />
      )}
    </div>
  );
}

function formatFechaLectura(fecha: string): string {
  const [anio, mes, dia] = fecha.split("-");
  return `${Number(dia)}/${Number(mes)}/${anio.slice(2)}`;
}

// Lo que leyó la IA del comprobante al reservar (ver
// `src/lib/sena-comprobante-ia.ts`). Ayuda a revisar: no prueba que la plata
// haya llegado, por eso la verificación sigue siendo a mano.
function LecturaIA({ analisis, concepto }: { analisis: AnalisisComprobante; concepto: string }) {
  const coincide = analisis.veredicto === "COINCIDE";
  const datos = [
    analisis.monto != null ? formatMonto(Math.round(analisis.monto)) : null,
    analisis.fecha ? formatFechaLectura(analisis.fecha) : null,
    analisis.destinatario ? `a ${analisis.destinatario}` : null,
  ].filter(Boolean);
  return (
    <div className="flex flex-col gap-1 rounded-md border border-border/70 bg-background/70 px-2.5 py-2 text-xs">
      <span className="flex items-center gap-1.5 font-semibold">
        {coincide ? (
          <Sparkles className="size-3.5 text-emerald-600" />
        ) : (
          <TriangleAlert className="size-3.5 text-amber-600" />
        )}
        <span className={coincide ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300"}>
          {coincide ? `El comprobante coincide con ${concepto}` : "Revisá el comprobante"}
        </span>
      </span>
      {datos.length > 0 && <span className="text-muted-foreground">Leído: {datos.join(" · ")}</span>}
      {!coincide && (
        <ul className="list-disc pl-4 text-amber-800 dark:text-amber-200">
          {analisis.motivos.map((motivo) => (
            <li key={motivo}>{motivo}</li>
          ))}
        </ul>
      )}
      <span className="text-[11px] text-muted-foreground">
        Lectura automática con IA. Confirmá en tu cuenta que la plata haya llegado antes de verificar.
      </span>
    </div>
  );
}
