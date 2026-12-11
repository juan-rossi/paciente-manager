"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatHoraBA, TIME_ZONE } from "@/lib/timezone";
import { formatMonto } from "@/lib/teleconsulta-cobro";
import type { EstadoDevolucion } from "@/lib/sena-reserva";
import type { TurnoCanceladoPorPaciente } from "@/lib/turnos-cancelados-por-pacientes";

function fecha(date: Date) {
  return date.toLocaleDateString("es-AR", { timeZone: TIME_ZONE, day: "numeric", month: "numeric", year: "numeric" });
}

const TEXTO_DEVOLUCION: Record<EstadoDevolucion, string> = {
  CORRESPONDE: "corresponde devolverla",
  NO_CORRESPONDE: "no corresponde devolverla (canceló fuera de plazo)",
  DEVUELTA: "devuelta",
};

// Seña de un turno cancelado: si hay que devolverla, y marcarla como devuelta
// (ver `estadoDevolucionSena`).
function SenaCancelada({ turnoId, sena }: { turnoId: string; sena: NonNullable<TurnoCanceladoPorPaciente["sena"]> }) {
  const [devolucion, setDevolucion] = useState(sena.devolucion);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function marcarDevuelta(devuelta: boolean) {
    setGuardando(true);
    setError(null);
    try {
      const response = await fetch(`/api/turnos/${turnoId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senaDevuelta: devuelta }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        setError(data?.error ?? "No se pudo actualizar.");
        return;
      }
      setDevolucion(devuelta ? "DEVUELTA" : "CORRESPONDE");
    } catch {
      setError("No se pudo conectar con el servidor.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-border pt-1.5">
      <p className="text-xs">
        <span className="text-muted-foreground">Seña {formatMonto(sena.monto)}:</span>{" "}
        <strong
          className={
            devolucion === "CORRESPONDE"
              ? "font-semibold text-orange-700 dark:text-orange-300"
              : devolucion === "DEVUELTA"
                ? "font-semibold text-emerald-700 dark:text-emerald-300"
                : "font-medium text-muted-foreground"
          }
        >
          {TEXTO_DEVOLUCION[devolucion]}
        </strong>
        {" · "}
        <a
          href={`/api/turnos/${turnoId}/comprobante`}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-primary hover:underline"
        >
          Ver comprobante
        </a>
      </p>
      {devolucion !== "NO_CORRESPONDE" && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-7"
          disabled={guardando}
          onClick={() => marcarDevuelta(devolucion !== "DEVUELTA")}
        >
          {guardando && <Loader2 className="size-3.5 animate-spin" />}
          {devolucion === "DEVUELTA" ? "Deshacer" : "Marcar devuelta"}
        </Button>
      )}
      {error && <p className="w-full text-xs text-destructive">{error}</p>}
    </div>
  );
}

// Registro al final de Turnos: los turnos que el paciente canceló (perfil
// público o link `{cancelar}` del recordatorio). Esos horarios ya están libres.
export function TurnosCanceladosOnline({ turnos }: { turnos: TurnoCanceladoPorPaciente[] }) {
  if (turnos.length === 0) return null;

  return (
    <section className="flex flex-col gap-2.5">
      <div>
        <h2 className="text-sm font-semibold">Cancelados por pacientes</h2>
        <p className="text-xs text-muted-foreground">
          Turnos que el paciente canceló desde tu perfil o desde el link del recordatorio. El horario ya quedó libre en la agenda.
        </p>
      </div>
      <ul className="flex flex-col gap-2">
        {turnos.map((t) => {
          const inicio = new Date(t.inicio);
          const canceladoAt = new Date(t.canceladoAt);
          return (
            <li key={t.id} className="flex flex-col gap-0.5 rounded-md border border-border border-l-[3px] border-l-destructive bg-card p-2.5 shadow-sm sm:p-3">
              <p className="truncate text-sm font-medium">{t.nombreYApellido}</p>
              <p className="text-xs text-muted-foreground">
                Era el {fecha(inicio)} a las {formatHoraBA(inicio)}
                {t.lugarNombre && ` · ${t.lugarNombre}`}
              </p>
              <p className="text-xs text-muted-foreground">
                Canceló el {fecha(canceladoAt)} a las {formatHoraBA(canceladoAt)} · Tel. {t.telefono}
              </p>
              {t.sena && <SenaCancelada key={`${t.id}-${t.sena.devolucion}`} turnoId={t.id} sena={t.sena} />}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
