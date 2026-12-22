"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Columns2, Loader2, Search, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type PacienteElegido = { id: string; nombreYApellido: string; telefono: string | null };

type PacienteFila = PacienteElegido & { nroDocumento: string | null };

const SEARCH_DEBOUNCE_MS = 400;

// "Teleconsulta ahora": crea un turno de teleconsulta que empieza en el
// momento (ver POST /api/teleconsulta/ahora) y entra directo a la sala, que
// tiene la historia clínica al lado y desde donde se manda el link por
// WhatsApp. Dos usos:
// - header (`paciente` sin pasar): paciente existente (se busca) o nuevo
//   (no se carga nada: la ficha se completa en la sala, durante la consulta).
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
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [modo, setModo] = useState<"existente" | "nuevo">("existente");
  const [elegido, setElegido] = useState<PacienteElegido | null>(paciente ?? null);
  const [consentimiento, setConsentimiento] = useState(false);
  const [creando, setCreando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // El diálogo vive en el header (o en la ficha), que no se desmonta al
  // navegar a la sala: hay que cerrarlo cuando la navegación termina.
  const pathname = usePathname();
  const [pathnameAnterior, setPathnameAnterior] = useState(pathname);
  if (pathname !== pathnameAnterior) {
    setPathnameAnterior(pathname);
    setOpen(false);
    setCreando(false);
  }

  function abrir() {
    setModo("existente");
    setElegido(paciente ?? null);
    setConsentimiento(false);
    setError(null);
    setOpen(true);
  }

  const nuevo = !paciente && modo === "nuevo";
  const listo = nuevo || elegido !== null;

  async function entrar() {
    if (!listo) return;
    setCreando(true);
    setError(null);
    try {
      const response = await fetch("/api/teleconsulta/ahora", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(nuevo ? {} : { patientId: elegido!.id }),
          consentimientoRemoto: consentimiento,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.turnoId) {
        setError(data.error ?? "No se pudo crear la sala. Probá de nuevo.");
        setCreando(false);
        return;
      }
      // `entrar=1`: la sala se conecta sola a la videollamada (el médico ya
      // eligió entrar acá). El diálogo queda en "Entrando..." hasta que
      // cambia la página (ver el efecto sobre `pathname`).
      router.push(`/turnos/${data.turnoId}/sala?entrar=1`);
    } catch {
      setError("No se pudo crear la sala. Probá de nuevo.");
      setCreando(false);
    }
  }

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
            <DialogTitle>Teleconsulta ahora</DialogTitle>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            {!paciente && (
              <div role="tablist" aria-label="Paciente" className="grid grid-cols-2 rounded-lg bg-muted p-1">
                {(
                  [
                    ["existente", "Paciente existente"],
                    ["nuevo", "Paciente nuevo"],
                  ] as const
                ).map(([valor, texto]) => (
                  <button
                    key={valor}
                    type="button"
                    role="tab"
                    aria-selected={modo === valor}
                    onClick={() => {
                      setModo(valor);
                      setError(null);
                    }}
                    className={cn(
                      "h-9 rounded-md text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                      modo === valor
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {texto}
                  </button>
                ))}
              </div>
            )}

            {nuevo ? (
              <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/40 p-3.5 text-sm leading-relaxed">
                <Columns2 className="mt-0.5 size-5 shrink-0 text-primary" />
                <p>
                  No hace falta cargar nada ahora. En la sala tenés la{" "}
                  <strong>historia clínica a la izquierda</strong> y la videollamada a la derecha: los
                  datos del paciente los cargás mientras hablan.
                </p>
              </div>
            ) : elegido ? (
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

            {listo && (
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
            {listo && (
              <p className="text-xs text-muted-foreground">
                El link para el paciente se lo mandás desde la sala, por WhatsApp o copiándolo.
              </p>
            )}
            {error && <p className="text-sm text-destructive">{error}</p>}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={creando}>
              Cancelar
            </Button>
            <Button type="button" onClick={entrar} disabled={!listo || creando}>
              {creando ? <Loader2 className="size-4 animate-spin" /> : <Video className="size-4" />}
              {creando ? "Iniciando..." : "Iniciar consulta"}
            </Button>
          </DialogFooter>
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
