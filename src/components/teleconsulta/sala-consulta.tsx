"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  Loader2,
  MessageCircle,
  Pencil,
  PhoneOff,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { EditarFichaContext } from "@/components/editar-ficha";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PatientForm } from "@/components/patient-form/patient-form";
import {
  buildWhatsAppHref,
  buildWhatsAppShareHref,
} from "@/lib/recordatorio-mensaje";
import { cn } from "@/lib/utils";

type FormProps = ComponentProps<typeof PatientForm>;

type Props = {
  turnoId: string;
  titulo: string;
  subtitulo: string;
  // Link de la sala del paciente y el mensaje de WhatsApp que lo lleva.
  linkSala: string;
  mensaje: string;
  telefono: string;
  // Viene de "Teleconsulta ahora": se conecta sola a la videollamada.
  autoEntrar: boolean;
  notaVideo: string;
  hc:
    // `ficha`: la ficha del paciente (PatientSummary, armada en el server).
    | {
        tipo: "existente";
        patientId: string;
        ficha: ReactNode;
        form: FormProps;
      }
    | { tipo: "nueva"; form: FormProps };
};

const ANCHO_KEY = "sala-teleconsulta-ancho-hc";
const ANCHO_DEFAULT = 55;
const ANCHO_MIN = 30;
const ANCHO_MAX = 75;

function acotar(ancho: number) {
  return Math.min(ANCHO_MAX, Math.max(ANCHO_MIN, Math.round(ancho)));
}

// Sala de la teleconsulta del médico: pantalla completa con la historia
// clínica a la izquierda y la videollamada a la derecha, para ir cargando la
// HC mientras habla con el paciente. El divisor se arrastra (o se mueve con
// las flechas) y el ancho queda guardado en este navegador. En pantallas
// chicas no entran las dos: se alterna entre una y otra sin cortar la
// llamada. Con un paciente existente se ve su ficha (la misma del detalle
// del paciente, donde se cargan evoluciones) y "Editar" abre el formulario
// completo al lado, sin salir de la sala. Con un paciente nuevo la HC arranca vacía: al guardarla se crea
// la ficha y el turno queda vinculado a ella (ver /api/turnos/[id]/paciente).
export function SalaConsulta({
  turnoId,
  titulo,
  subtitulo,
  linkSala,
  mensaje,
  telefono,
  autoEntrar,
  notaVideo,
  hc,
}: Props) {
  const router = useRouter();
  const [ancho, setAncho] = useState(ANCHO_DEFAULT);
  const [arrastrando, setArrastrando] = useState(false);
  const [vista, setVista] = useState<"hc" | "video">("video");
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [entrando, setEntrando] = useState(false);
  const [errorVideo, setErrorVideo] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [errorHc, setErrorHc] = useState<string | null>(null);
  const [panel, setPanel] = useState<"ficha" | "editar">("ficha");
  const [cambiosSinGuardar, setCambiosSinGuardar] = useState(false);
  // El tipo queda puesto al cerrar, para que el texto no cambie durante la
  // animación de salida del diálogo.
  const [confirmacion, setConfirmacion] = useState<"salir" | "descartar">(
    "salir",
  );
  const [confirmacionAbierta, setConfirmacionAbierta] = useState(false);
  // Paciente nuevo guardado: la página vuelve con la ficha, que arranca en
  // "ficha" (cambia el `key` de abajo y el panel se reinicia).
  const [patientIdAnterior, setPatientIdAnterior] = useState(
    hc.tipo === "existente" ? hc.patientId : null,
  );
  const patientIdActual = hc.tipo === "existente" ? hc.patientId : null;
  if (patientIdActual !== patientIdAnterior) {
    setPatientIdAnterior(patientIdActual);
    setPanel("ficha");
    setCambiosSinGuardar(false);
  }
  const cuerpoRef = useRef<HTMLDivElement>(null);
  const autoEntrado = useRef(false);

  useEffect(() => {
    const guardado = Number(localStorage.getItem(ANCHO_KEY));
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (guardado) setAncho(acotar(guardado));
  }, []);

  function cambiarAncho(nuevo: number) {
    const valor = acotar(nuevo);
    setAncho(valor);
    localStorage.setItem(ANCHO_KEY, String(valor));
  }

  const entrar = useCallback(async () => {
    setEntrando(true);
    setErrorVideo(null);
    try {
      const response = await fetch(`/api/turnos/${turnoId}/sala`, {
        method: "POST",
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.url) {
        setErrorVideo(
          data.error ?? "No se pudo abrir la videollamada. Probá de nuevo.",
        );
        return;
      }
      setVideoUrl(data.url);
    } catch {
      setErrorVideo("No se pudo conectar con el servidor.");
    } finally {
      setEntrando(false);
    }
  }, [turnoId]);

  useEffect(() => {
    if (!autoEntrar || autoEntrado.current) return;
    autoEntrado.current = true;
    void entrar();
  }, [autoEntrar, entrar]);

  // Arrastre del divisor. El iframe de la videollamada se traga los eventos
  // del mouse cuando el puntero pasa por encima: mientras se arrastra se le
  // apagan (`pointer-events-none`).
  function empezarArrastre(e: React.PointerEvent<HTMLDivElement>) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setArrastrando(true);
  }

  function moverArrastre(e: React.PointerEvent<HTMLDivElement>) {
    if (!arrastrando || !cuerpoRef.current) return;
    const rect = cuerpoRef.current.getBoundingClientRect();
    cambiarAncho(((e.clientX - rect.left) / rect.width) * 100);
  }

  function teclaDivisor(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === "ArrowLeft") cambiarAncho(ancho - 5);
    else if (e.key === "ArrowRight") cambiarAncho(ancho + 5);
    else return;
    e.preventDefault();
  }

  async function copiarLink() {
    const link = /^https?:\/\//.test(linkSala)
      ? linkSala
      : `https://${linkSala}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Sin permiso de portapapeles: no hay mucho más que hacer.
    }
  }

  // Salir con la llamada en curso o con la HC a medio cargar se confirma
  // (con el diálogo de la app, no el confirm del navegador).
  function salir(e: React.MouseEvent) {
    if (!videoUrl && !cambiosSinGuardar) return;
    e.preventDefault();
    setConfirmacion("salir");
    setConfirmacionAbierta(true);
  }

  const editarFicha = useCallback(() => setPanel("editar"), []);

  function verFicha() {
    if (cambiosSinGuardar) {
      setConfirmacion("descartar");
      setConfirmacionAbierta(true);
    } else setPanel("ficha");
  }

  function confirmar() {
    if (confirmacion === "salir") {
      router.push("/turnos");
      return;
    }
    setConfirmacionAbierta(false);
    setCambiosSinGuardar(false);
    setPanel("ficha");
  }

  async function hcGuardada(patient: { id: string }) {
    setErrorHc(null);
    if (hc.tipo === "nueva") {
      const response = await fetch(`/api/turnos/${turnoId}/paciente`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patientId: patient.id }),
      }).catch(() => null);
      if (!response?.ok) {
        setErrorHc(
          "La ficha se creó, pero no se pudo vincular con este turno.",
        );
      }
    }
    // Recarga los datos del server (título, ficha recién creada o
    // actualizada) sin tocar la videollamada, y vuelve a la ficha.
    setCambiosSinGuardar(false);
    setPanel("ficha");
    router.refresh();
  }

  const whatsappHref = telefono
    ? buildWhatsAppHref(telefono, mensaje)
    : buildWhatsAppShareHref(mensaje);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background">
      <header className="flex min-h-14 shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-3 py-2 sm:px-4">
        <Button
          variant="outline"
          size="sm"
          nativeButton={false}
          render={<Link href="/turnos" onClick={salir} />}
        >
          <ArrowLeft className="size-4" />
          Salir
        </Button>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-semibold">{titulo}</span>
          <span className="truncate text-xs text-muted-foreground">
            {subtitulo}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            nativeButton={false}
            className="bg-emerald-700 text-white hover:bg-emerald-800"
            render={
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
              />
            }
          >
            <MessageCircle className="size-4" />
            <span className="max-sm:sr-only">Enviar link por WhatsApp</span>
          </Button>
          <Button variant="outline" size="sm" onClick={copiarLink}>
            {copiado ? (
              <Check className="size-4" />
            ) : (
              <Copy className="size-4" />
            )}
            <span className="max-sm:sr-only">
              {copiado ? "Link copiado" : "Copiar link"}
            </span>
          </Button>
        </div>
        {/* Pantallas chicas: una cosa a la vez. */}
        <div
          role="tablist"
          aria-label="Vista"
          className="grid w-full grid-cols-2 rounded-lg bg-muted p-1 lg:hidden"
        >
          {(
            [
              ["hc", "Historia clínica"],
              ["video", "Videollamada"],
            ] as const
          ).map(([valor, texto]) => (
            <button
              key={valor}
              type="button"
              role="tab"
              aria-selected={vista === valor}
              onClick={() => setVista(valor)}
              className={cn(
                "h-8 rounded-md text-sm font-medium",
                vista === valor
                  ? "bg-background shadow-sm"
                  : "text-muted-foreground",
              )}
            >
              {texto}
            </button>
          ))}
        </div>
      </header>

      <div
        ref={cuerpoRef}
        className="flex min-h-0 flex-1"
        style={{ "--ancho-hc": `${ancho}%` } as React.CSSProperties}
      >
        <section
          aria-label="Historia clínica"
          className={cn(
            "min-h-0 min-w-0 flex-1 overflow-y-auto lg:block lg:w-(--ancho-hc) lg:flex-none",
            vista === "hc" ? "block" : "hidden",
          )}
        >
          <div className="flex flex-col gap-4 p-4 sm:p-5">
            {hc.tipo === "nueva" ? (
              <>
                <p className="rounded-lg bg-primary/8 px-3.5 py-2.5 text-sm leading-relaxed text-foreground">
                  <strong>Paciente nuevo.</strong> Cargá sus datos mientras
                  hablan; al guardar se crea la ficha y queda vinculada a esta
                  consulta.
                </p>
                {errorHc && (
                  <p className="text-sm text-destructive">{errorHc}</p>
                )}
                <PatientForm
                  key="nueva"
                  {...hc.form}
                  onSaved={hcGuardada}
                  onCambiosSinGuardar={setCambiosSinGuardar}
                />
              </>
            ) : (
              <>
                <div className="flex items-center justify-between gap-3">
                  <div
                    role="tablist"
                    aria-label="Historia clínica"
                    className="inline-flex rounded-lg bg-muted p-1"
                  >
                    {(
                      [
                        ["ficha", "Ficha"],
                        ["editar", "Editar historia clínica"],
                      ] as const
                    ).map(([valor, texto]) => (
                      <button
                        key={valor}
                        type="button"
                        role="tab"
                        aria-selected={panel === valor}
                        onClick={() =>
                          valor === "ficha" ? verFicha() : setPanel("editar")
                        }
                        className={cn(
                          "inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors",
                          panel === valor
                            ? "bg-background shadow-sm"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {valor === "editar" && <Pencil className="size-3.5" />}
                        {texto}
                      </button>
                    ))}
                  </div>
                </div>
                {errorHc && (
                  <p className="text-sm text-destructive">{errorHc}</p>
                )}
                {/* La ficha queda montada mientras se edita: no se pierde una
                    evolución a medio escribir. El formulario se monta al
                    abrirlo, así arranca con los datos al día. */}
                <div
                  className={cn("@container", panel !== "ficha" && "hidden")}
                >
                  <EditarFichaContext.Provider value={editarFicha}>
                    {hc.ficha}
                  </EditarFichaContext.Provider>
                </div>
                {panel === "editar" && (
                  <PatientForm
                    key={hc.patientId}
                    {...hc.form}
                    onSaved={hcGuardada}
                    onCambiosSinGuardar={setCambiosSinGuardar}
                  />
                )}
              </>
            )}
          </div>
        </section>

        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Ancho de la historia clínica"
          aria-valuemin={ANCHO_MIN}
          aria-valuemax={ANCHO_MAX}
          aria-valuenow={ancho}
          tabIndex={0}
          onPointerDown={empezarArrastre}
          onPointerMove={moverArrastre}
          onPointerUp={() => setArrastrando(false)}
          onPointerCancel={() => setArrastrando(false)}
          onKeyDown={teclaDivisor}
          className={cn(
            "hidden w-3 shrink-0 cursor-col-resize touch-none items-center justify-center bg-border/60 transition-colors hover:bg-border focus-visible:bg-primary/30 focus-visible:outline-none lg:flex",
            arrastrando && "bg-primary/30",
          )}
        >
          <span className="h-10 w-1 rounded-full bg-muted-foreground/50" />
        </div>

        <section
          aria-label="Videollamada"
          className={cn(
            "relative min-h-0 min-w-0 flex-1 bg-neutral-950 lg:block",
            vista === "video" ? "block" : "hidden",
          )}
        >
          {videoUrl ? (
            <iframe
              src={videoUrl}
              title="Videollamada"
              allow="camera; microphone; fullscreen; display-capture; autoplay"
              className={cn(
                "absolute inset-0 size-full border-0",
                arrastrando && "pointer-events-none",
              )}
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center text-neutral-200">
              <Video className="size-10 text-neutral-500" />
              <Button size="lg" onClick={entrar} disabled={entrando}>
                {entrando ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Video className="size-4" />
                )}
                {entrando ? "Conectando..." : "Entrar a la videollamada"}
              </Button>
              {errorVideo && (
                <p className="text-sm text-red-300">{errorVideo}</p>
              )}
              <p className="max-w-sm text-xs leading-relaxed text-neutral-400">
                {notaVideo} Cuando el navegador lo pida, permití el acceso a la
                cámara y al micrófono.
              </p>
            </div>
          )}
        </section>
      </div>

      <Dialog
        open={confirmacionAbierta}
        onOpenChange={(abierto) => !abierto && setConfirmacionAbierta(false)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirmacion === "salir"
                ? "¿Salir de la sala?"
                : "¿Descartar los cambios?"}
            </DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-2 text-sm leading-relaxed text-muted-foreground">
            {confirmacion === "salir" ? (
              <>
                {videoUrl && (
                  <p>
                    Se corta la videollamada. Mientras la sala siga abierta,
                    podés volver a entrar desde Turnos.
                  </p>
                )}
                {cambiosSinGuardar && (
                  <p className="text-foreground">
                    Tenés cambios sin guardar en la historia clínica: se van a
                    perder.
                  </p>
                )}
              </>
            ) : (
              <p>
                Lo que cargaste en la historia clínica y no guardaste se va a
                perder.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmacionAbierta(false)}
            >
              {confirmacion === "salir"
                ? "Seguir en la sala"
                : "Seguir editando"}
            </Button>
            <Button type="button" variant="destructive" onClick={confirmar}>
              {confirmacion === "salir" ? (
                <>
                  <PhoneOff className="size-4" />
                  Salir de la sala
                </>
              ) : (
                "Descartar cambios"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
