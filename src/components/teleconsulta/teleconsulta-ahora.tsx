"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CircleCheck, Loader2, MessageCircle, Search, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CopiarLinkSala } from "@/components/teleconsulta/copiar-link-sala";
import { buildWhatsAppHref, buildWhatsAppShareHref } from "@/lib/recordatorio-mensaje";
import { cn } from "@/lib/utils";

type PacienteElegido = { id: string; nombreYApellido: string; telefono: string | null };

type PacienteFila = PacienteElegido & { nroDocumento: string | null };

type SalaCreada = {
  turnoId: string;
  nombreYApellido: string;
  telefono: string;
  mensaje: string;
  duracionMinutos: number;
};

const SEARCH_DEBOUNCE_MS = 400;

// "Teleconsulta ahora": crea un turno de teleconsulta que empieza en el
// momento (ver POST /api/teleconsulta/ahora) y deja el link listo para
// mandar por WhatsApp. Dos usos:
// - header (`paciente` sin pasar): primero se elige el paciente.
// - ficha del paciente (`paciente` pasado): va directo a confirmar.
// Solo se renderiza para el médico con la teleconsulta disponible (lo decide
// el server con `lugarParaTeleconsultaAhora`).
export function TeleconsultaAhora({
  paciente,
  variante,
}: {
  paciente?: PacienteElegido;
  variante: "header" | "ficha";
}) {
  const [open, setOpen] = useState(false);
  const [elegido, setElegido] = useState<PacienteElegido | null>(paciente ?? null);
  const [consentimiento, setConsentimiento] = useState(false);
  const [creando, setCreando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sala, setSala] = useState<SalaCreada | null>(null);

  function abrir() {
    setElegido(paciente ?? null);
    setConsentimiento(false);
    setError(null);
    setSala(null);
    setOpen(true);
  }

  async function crearSala() {
    if (!elegido) return;
    setCreando(true);
    setError(null);
    try {
      const response = await fetch("/api/teleconsulta/ahora", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patientId: elegido.id, consentimientoRemoto: consentimiento }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error ?? "No se pudo crear la sala. Probá de nuevo.");
        return;
      }
      setSala(data as SalaCreada);
    } catch {
      setError("No se pudo crear la sala. Probá de nuevo.");
    } finally {
      setCreando(false);
    }
  }

  const whatsappHref = sala
    ? sala.telefono
      ? buildWhatsAppHref(sala.telefono, sala.mensaje)
      : buildWhatsAppShareHref(sala.mensaje)
    : null;

  return (
    <>
      {variante === "header" ? (
        <Button
          type="button"
          onClick={abrir}
          aria-label="Teleconsulta ahora"
          className="size-9 rounded-full px-0 sm:h-9 sm:w-auto sm:px-3.5"
        >
          <Video className="size-4" />
          <span className="hidden sm:inline">Teleconsulta ahora</span>
        </Button>
      ) : (
        <Button type="button" onClick={abrir}>
          <Video className="size-4" />
          Videollamada ahora
        </Button>
      )}

      <Dialog open={open} onOpenChange={(o) => !creando && setOpen(o)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{sala ? "Sala lista" : "Teleconsulta ahora"}</DialogTitle>
          </DialogHeader>

          {sala ? (
            <div className="flex flex-col gap-4">
              <div className="flex items-start gap-3">
                <CircleCheck className="mt-0.5 size-5 shrink-0 text-emerald-600" />
                <p className="text-sm">
                  La videollamada con <strong>{sala.nombreYApellido}</strong> ya está creada y quedó en la agenda
                  de hoy.
                </p>
              </div>
              <ol className="flex flex-col gap-4">
                <li className="flex flex-col gap-2">
                  <span className="text-sm font-medium">1. Mandale el link</span>
                  <div className="flex flex-wrap items-center gap-2">
                    {whatsappHref && (
                      <Button
                        nativeButton={false}
                        className="bg-emerald-700 text-white hover:bg-emerald-800"
                        render={<a href={whatsappHref} target="_blank" rel="noopener noreferrer" />}
                      >
                        <MessageCircle className="size-4" />
                        Enviar por WhatsApp
                      </Button>
                    )}
                    <CopiarLinkSala turnoId={sala.turnoId} />
                  </div>
                  {!sala.telefono && (
                    <span className="text-xs text-muted-foreground">
                      El paciente no tiene teléfono cargado: elegí el chat al abrir WhatsApp.
                    </span>
                  )}
                </li>
                <li className="flex flex-col gap-2">
                  <span className="text-sm font-medium">2. Entrá vos</span>
                  <Button
                    nativeButton={false}
                    className="h-10 w-full"
                    render={<Link href={`/turnos/${sala.turnoId}/sala`} onClick={() => setOpen(false)} />}
                  >
                    <Video className="size-4" />
                    Entrar a la sala
                  </Button>
                </li>
              </ol>
              <p className="text-xs text-muted-foreground">
                La videollamada dura hasta {sala.duracionMinutos} minutos desde que entrás.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <p className="text-sm text-muted-foreground">
                Se crea un turno de teleconsulta que empieza ahora, con el link de la sala para mandarle al paciente.
              </p>
              {elegido ? (
                <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-muted/40 px-3 py-2.5">
                  <span className="flex flex-col">
                    <span className="text-xs text-muted-foreground">Paciente</span>
                    <strong className="text-sm font-semibold">{elegido.nombreYApellido}</strong>
                  </span>
                  {!paciente && (
                    <Button type="button" variant="outline" size="sm" onClick={() => setElegido(null)}>
                      Cambiar
                    </Button>
                  )}
                </div>
              ) : (
                <BuscadorPaciente onElegir={setElegido} />
              )}
              {elegido && (
                <div className="flex items-start gap-2.5 rounded-md border border-border p-3">
                  <Checkbox
                    id="consentimiento-remoto-ahora"
                    checked={consentimiento}
                    onCheckedChange={(checked) => setConsentimiento(checked === true)}
                    className="mt-0.5"
                  />
                  <Label htmlFor="consentimiento-remoto-ahora" className="block text-sm leading-snug font-normal">
                    El paciente aceptó ser atendido por videollamada
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      Queda registrado en la sala de la teleconsulta.
                    </span>
                  </Label>
                </div>
              )}
              {error && <p className="text-sm text-destructive">{error}</p>}
            </div>
          )}

          {!sala && (
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={creando}>
                Cancelar
              </Button>
              <Button type="button" onClick={crearSala} disabled={!elegido || creando}>
                {creando && <Loader2 className="size-4 animate-spin" />}
                {creando ? "Creando..." : "Crear sala"}
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

// Buscador de pacientes del médico (misma API que la búsqueda de Pacientes):
// sin texto muestra los últimos vistos.
function BuscadorPaciente({ onElegir }: { onElegir: (p: PacienteElegido) => void }) {
  const [query, setQuery] = useState("");
  const [pacientes, setPacientes] = useState<PacienteFila[]>([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    const q = query.trim();
    let cancelado = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCargando(true);
    const timer = setTimeout(
      async () => {
        try {
          const response = await fetch(`/api/patients?q=${encodeURIComponent(q)}`);
          const data = await response.json().catch(() => ({}));
          if (!cancelado) setPacientes((data.patients ?? []).slice(0, 8));
        } finally {
          if (!cancelado) setCargando(false);
        }
      },
      q ? SEARCH_DEBOUNCE_MS : 0
    );
    return () => {
      cancelado = true;
      clearTimeout(timer);
    };
  }, [query]);

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="buscar-paciente-teleconsulta">¿Con quién?</Label>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id="buscar-paciente-teleconsulta"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por nombre o DNI"
          className="pl-8"
        />
      </div>
      <span className="text-xs text-muted-foreground">{query.trim() ? "Resultados" : "Vistos recientemente"}</span>
      <div className="flex max-h-64 flex-col overflow-y-auto rounded-md border border-border">
        {cargando ? (
          <span className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Buscando...
          </span>
        ) : pacientes.length === 0 ? (
          <span className="py-6 text-center text-sm text-muted-foreground">
            {query.trim() ? "No hay pacientes con ese nombre o DNI." : "Todavía no hay pacientes."}
          </span>
        ) : (
          pacientes.map((p, i) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onElegir({ id: p.id, nombreYApellido: p.nombreYApellido, telefono: p.telefono })}
              className={cn(
                "flex min-h-11 items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-accent focus-visible:bg-accent focus-visible:outline-none",
                i > 0 && "border-t border-border"
              )}
            >
              <span className="font-medium">{p.nombreYApellido}</span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {p.nroDocumento ? `DNI ${p.nroDocumento}` : p.telefono ? "" : "sin teléfono"}
              </span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
