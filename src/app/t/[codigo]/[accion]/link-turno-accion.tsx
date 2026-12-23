"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Copy, FileText, Loader2, Upload, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { BYTES_MAXIMOS_ESTUDIO } from "@/lib/estudio-clinico";
import type { RechazoComprobante } from "@/lib/sena-comprobante-ia";
import { formatMonto, tipoAliasCobro, type PagoAdelantado } from "@/lib/teleconsulta-cobro";

type Props = {
  codigo: string;
  accion: "si" | "no";
  yaConfirmado: boolean;
  puedeCancelar: boolean;
  // Turno con seña: si cancelando ahora se devuelve o no (ver `avisoSenaAlCancelar`).
  avisoSena: string | null;
  // Teleconsulta cobrada por adelantado (ver `pagoParaConfirmar`): para
  // confirmar hay que adjuntar el comprobante de la transferencia.
  pago: PagoAdelantado | null;
};

// El botón de la página del link: recién acá se confirma o cancela. Desde
// cada página hay un link chico a la otra acción, por si el paciente tocó
// la que no era.
export function LinkTurnoAccion({ codigo, accion, yaConfirmado, puedeCancelar, avisoSena, pago }: Props) {
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState<"si" | "no" | null>(accion === "si" && yaConfirmado ? "si" : null);
  const [error, setError] = useState<string | null>(null);
  const [comprobante, setComprobante] = useState<File | null>(null);
  // El server leyó el comprobante y no es el pago de esta consulta (ver
  // `src/lib/sena-comprobante-ia.ts`): se muestra pegado al archivo.
  const [rechazo, setRechazo] = useState<RechazoComprobante | null>(null);
  const [aliasCopiado, setAliasCopiado] = useState(false);
  // Se confirmó con comprobante: el éxito avisa que el consultorio lo revisa.
  const [pagoEnviado, setPagoEnviado] = useState(false);

  const requierePago = accion === "si" && pago !== null;
  const faltaComprobante = requierePago && (!comprobante || rechazo !== null);

  function elegirComprobante(archivo: File | null) {
    if (archivo && archivo.size > BYTES_MAXIMOS_ESTUDIO) {
      setError("El comprobante pesa más de 4 MB. Probá con una captura de pantalla.");
      return;
    }
    setError(null);
    setRechazo(null);
    setComprobante(archivo);
  }

  async function copiarAlias() {
    if (!pago) return;
    try {
      await navigator.clipboard.writeText(pago.alias);
      setAliasCopiado(true);
      setTimeout(() => setAliasCopiado(false), 2000);
    } catch {
      // Sin permiso de portapapeles: el alias igual está a la vista.
    }
  }

  async function enviar() {
    if (faltaComprobante) return;
    setEnviando(true);
    setError(null);
    try {
      let init: RequestInit;
      if (requierePago && comprobante) {
        const form = new FormData();
        form.set("accion", accion);
        form.set("comprobante", comprobante);
        init = { method: "POST", body: form };
      } else {
        init = { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accion }) };
      }
      const response = await fetch(`/api/t/${codigo}`, init);
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        if (data?.rechazoComprobante) {
          setRechazo(data.rechazoComprobante);
          return;
        }
        setError(data.error ?? "No se pudo completar. Probá de nuevo.");
        return;
      }
      if (requierePago) setPagoEnviado(true);
      setListo(accion);
    } finally {
      setEnviando(false);
    }
  }

  if (listo === "si") {
    return (
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="grid size-12 place-items-center rounded-full bg-emerald-600 text-white">
          <Check className="size-6" />
        </span>
        <div>
          <p className="font-semibold">¡Listo, te esperamos!</p>
          <p className="text-sm text-muted-foreground">Tu asistencia quedó confirmada.</p>
        </div>
        {pagoEnviado && pago && (
          <p className="rounded-md bg-muted px-3 py-2.5 text-sm text-muted-foreground">
            Recibimos tu comprobante de {formatMonto(pago.monto)}. El consultorio lo va a revisar.
          </p>
        )}
        {puedeCancelar && (
          <Link href={`/t/${codigo}/no`} className="text-xs text-muted-foreground underline-offset-2 hover:underline">
            ¿Al final no podés ir? Cancelá el turno
          </Link>
        )}
      </div>
    );
  }

  if (listo === "no") {
    return (
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="grid size-12 place-items-center rounded-full bg-destructive text-white">
          <X className="size-6" />
        </span>
        <div>
          <p className="font-semibold">Turno cancelado</p>
          <p className="text-sm text-muted-foreground">Gracias por avisar. El horario quedó libre para otro paciente.</p>
          {avisoSena && <p className="mt-2 text-sm text-muted-foreground">{avisoSena}</p>}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {accion === "no" && avisoSena && (
        <p className="rounded-lg border border-border bg-muted/50 px-3 py-2 text-center text-sm">{avisoSena}</p>
      )}
      {requierePago && pago && (
        <BloquePago
          pago={pago}
          comprobante={comprobante}
          rechazo={rechazo}
          aliasCopiado={aliasCopiado}
          deshabilitado={enviando}
          onCopiarAlias={copiarAlias}
          onElegir={elegirComprobante}
        />
      )}
      {accion === "si" ? (
        <Button
          size="lg"
          className="mt-2 w-full bg-emerald-600 text-white hover:bg-emerald-700"
          onClick={enviar}
          disabled={enviando || faltaComprobante}
        >
          {enviando ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
          {/* Con comprobante el server lo lee con IA: tarda unos segundos. */}
          {enviando ? (requierePago ? "Enviando comprobante..." : "Confirmando...") : "Confirmar asistencia"}
        </Button>
      ) : (
        <Button size="lg" variant="destructive" className="w-full" onClick={enviar} disabled={enviando}>
          {enviando ? <Loader2 className="size-4 animate-spin" /> : <X className="size-4" />}
          {enviando ? "Cancelando..." : "Cancelar turno"}
        </Button>
      )}
      {error && <p className="text-center text-sm text-destructive">{error}</p>}
      {requierePago && !comprobante && !error && (
        <p className="text-center text-xs text-muted-foreground">Adjuntá el comprobante para poder confirmar.</p>
      )}
      {accion === "si" && puedeCancelar && (
        <Link
          href={`/t/${codigo}/no`}
          className="text-center text-xs text-muted-foreground underline-offset-2 hover:underline"
        >
          No puedo ir, quiero cancelar el turno
        </Link>
      )}
      {accion === "no" && (
        <Link
          href={`/t/${codigo}/si`}
          className="text-center text-xs text-muted-foreground underline-offset-2 hover:underline"
        >
          Sí voy a ir, quiero confirmar
        </Link>
      )}
    </div>
  );
}

// Datos de la transferencia y el comprobante, como en la seña de la agenda
// online (ver `PublicBookingCalendar`).
function BloquePago({
  pago,
  comprobante,
  rechazo,
  aliasCopiado,
  deshabilitado,
  onCopiarAlias,
  onElegir,
}: {
  pago: PagoAdelantado;
  comprobante: File | null;
  rechazo: RechazoComprobante | null;
  aliasCopiado: boolean;
  deshabilitado: boolean;
  onCopiarAlias: () => void;
  onElegir: (archivo: File | null) => void;
}) {
  const tipo = tipoAliasCobro(pago.alias);
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border/60 bg-muted/30 p-4">
      <div className="flex flex-col gap-0.5">
        <span className="text-[13px] text-muted-foreground">Para confirmar, aboná la consulta</span>
        <span className="font-heading text-2xl font-bold tabular-nums">{formatMonto(pago.monto)}</span>
        <span className="text-xs text-muted-foreground">Por transferencia, antes del turno.</span>
      </div>
      <div className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-card py-2 pr-2 pl-3">
        <span className="flex min-w-0 flex-col">
          <span className="text-[11px] text-muted-foreground">
            {tipo === "alias" ? "Alias" : tipo}
            {pago.titular && ` · ${pago.titular}`}
          </span>
          <span className="truncate text-sm font-semibold">{pago.alias}</span>
        </span>
        <Button type="button" variant="outline" size="sm" className="h-9 shrink-0" onClick={onCopiarAlias}>
          {aliasCopiado ? <Check className="size-4" /> : <Copy className="size-4" />}
          {aliasCopiado ? "Copiado" : "Copiar"}
        </Button>
      </div>
      <input
        id="comprobante-pago"
        type="file"
        accept="application/pdf,image/jpeg,image/png,image/webp"
        className="sr-only"
        disabled={deshabilitado}
        onChange={(e) => {
          onElegir(e.target.files?.[0] ?? null);
          e.target.value = "";
        }}
      />
      {comprobante && rechazo ? (
        <div role="alert" className="overflow-hidden rounded-lg border border-amber-300 dark:border-amber-500/40">
          <div className="flex items-center gap-3 bg-amber-50 p-2.5 dark:bg-amber-500/10">
            <FileText className="size-5 shrink-0 text-amber-700 dark:text-amber-300" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-semibold">{comprobante.name}</span>
              <span className="text-xs text-amber-800 dark:text-amber-200">{rechazo.titulo}</span>
            </span>
          </div>
          <ul className="flex flex-col gap-1 bg-card px-3 pt-2.5 pb-2 text-[13px] leading-snug text-muted-foreground">
            {rechazo.problemas.map((problema) => (
              <li key={problema} className="flex items-start gap-1.5">
                <span aria-hidden="true" className="mt-[7px] size-1.5 shrink-0 rounded-full bg-amber-500" />
                <span>{problema}</span>
              </li>
            ))}
          </ul>
          <div className="bg-card px-3 pb-3">
            <label
              htmlFor="comprobante-pago"
              className={buttonVariants({ variant: "outline", className: "h-9 w-full cursor-pointer justify-center" })}
            >
              <Upload className="size-4" />
              Subir otro comprobante
            </label>
          </div>
        </div>
      ) : comprobante ? (
        <div className="flex items-center gap-3 rounded-lg border border-primary/30 bg-primary/5 p-2.5">
          <FileText className="size-5 shrink-0 text-primary" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-semibold">{comprobante.name}</span>
            <span className="text-xs text-muted-foreground">{Math.max(1, Math.round(comprobante.size / 1024))} KB</span>
          </span>
          <label
            htmlFor="comprobante-pago"
            className="cursor-pointer rounded-md px-2 py-1.5 text-sm font-semibold text-primary hover:bg-primary/10"
          >
            Cambiar
          </label>
        </div>
      ) : (
        <label
          htmlFor="comprobante-pago"
          className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-[1.5px] border-dashed border-primary/40 bg-card p-4 text-center text-primary hover:bg-primary/5"
        >
          <Upload className="size-5" />
          <span className="text-sm font-semibold">Adjuntá el comprobante</span>
          <span className="text-xs text-muted-foreground">Captura, JPG, PNG o PDF · hasta 4 MB</span>
        </label>
      )}
    </div>
  );
}
