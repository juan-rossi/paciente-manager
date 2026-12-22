"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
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
// chicas no entran las dos: la HC ocupa todo y la videollamada se abre en
// otra pestaña del navegador. Con un paciente existente se ve su ficha (la misma del detalle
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
  const escritorio = useEsEscritorio();
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [entrando, setEntrando] = useState(false);
  const [errorVideo, setErrorVideo] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  // Pasos de la sala en el celular (mandar el link, abrir la videollamada).
  // Se guardan por turno en la sesión del navegador: el celular puede
  // recargar esta pestaña mientras el médico está en la de la llamada.
  const [pasos, setPasos] = useState({
    linkEnviado: false,
    videoAbierto: false,
  });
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
  const pasosKey = `sala-teleconsulta-pasos-${turnoId}`;

  useEffect(() => {
    try {
      const guardado = JSON.parse(sessionStorage.getItem(pasosKey) ?? "null");
      if (!guardado) return;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPasos({
        linkEnviado: !!guardado.linkEnviado,
        videoAbierto: !!guardado.videoAbierto,
      });
    } catch {
      // Sin sessionStorage: los pasos arrancan de cero.
    }
  }, [pasosKey]);

  function marcarPaso(paso: "linkEnviado" | "videoAbierto") {
    setPasos((actual) => {
      const nuevo = { ...actual, [paso]: true };
      try {
        sessionStorage.setItem(pasosKey, JSON.stringify(nuevo));
      } catch {
        // Sin sessionStorage: solo queda en memoria.
      }
      return nuevo;
    });
  }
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

  // Pantallas chicas: la videollamada se abre en otra pestaña del navegador
  // (no entra al lado de la HC). La pestaña se abre en el clic, antes del
  // fetch: si se abre después, el navegador la bloquea como popup.
  async function abrirEnPestana() {
    setErrorVideo(null);
    const pestana = window.open("", "_blank");
    if (!pestana) {
      setErrorVideo(
        "El navegador bloqueó la pestaña nueva. Permití las ventanas emergentes y probá de nuevo.",
      );
      return;
    }
    pestana.opener = null;
    setEntrando(true);
    try {
      const response = await fetch(`/api/turnos/${turnoId}/sala`, {
        method: "POST",
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.url) {
        pestana.close();
        setErrorVideo(
          data.error ?? "No se pudo abrir la videollamada. Probá de nuevo.",
        );
        return;
      }
      pestana.location.href = data.url;
      marcarPaso("videoAbierto");
    } catch {
      pestana.close();
      setErrorVideo("No se pudo conectar con el servidor.");
    } finally {
      setEntrando(false);
    }
  }

  // Viniendo de "Teleconsulta ahora" se conecta sola, pero solo en
  // escritorio: en pantallas chicas abrir otra pestaña sin un clic lo
  // bloquea el navegador.
  useEffect(() => {
    if (!autoEntrar || !escritorio || autoEntrado.current) return;
    autoEntrado.current = true;
    void entrar();
  }, [autoEntrar, escritorio, entrar]);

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
      marcarPaso("linkEnviado");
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
        {/* En el celular, enviar y copiar van en los pasos de abajo. */}
        <div className="flex flex-wrap items-center gap-2 max-lg:hidden">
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
        {/* Pantallas chicas: la HC ocupa todo y la videollamada va en otra
            pestaña. Pasos numerados con texto en cada botón: primero el
            link al paciente, después la llamada. */}
        {/* Fondo lila de borde a borde (anula el padding del header), para
            separar los pasos del header y de la ficha de abajo. */}
        <div className="-mx-3 -mb-2 w-[calc(100%+1.5rem)] border-t border-primary/15 bg-primary/6 px-3 py-4 sm:-mx-4 sm:w-[calc(100%+2rem)] sm:px-4 lg:hidden">
          {pasos.videoAbierto ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2 text-sm">
                <Video className="size-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                <span className="flex-1">
                  Videollamada abierta en otra pestaña
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  onClick={abrirEnPestana}
                  disabled={entrando}
                >
                  {entrando ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <ExternalLink className="size-4" />
                  )}
                  Volver a abrirla
                </Button>
                <Button
                  variant="outline"
                  nativeButton={false}
                  render={
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                    />
                  }
                >
                  <MessageCircle className="size-4" />
                  Reenviar link
                </Button>
              </div>
              {errorVideo && (
                <p className="text-xs text-destructive">{errorVideo}</p>
              )}
            </div>
          ) : (
            <ol className="flex flex-col gap-4 py-1">
              <li className="flex gap-3">
                <NumeroPaso
                  numero={1}
                  estado={pasos.linkEnviado ? "hecho" : "actual"}
                />
                {pasos.linkEnviado ? (
                  <div className="flex min-h-7 flex-1 items-center justify-between gap-2">
                    <span className="text-sm font-semibold">Link enviado</span>
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-medium text-primary underline underline-offset-2"
                    >
                      Reenviar
                    </a>
                  </div>
                ) : (
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="text-[15px] leading-7 font-semibold">
                      Mandale el link al paciente
                    </span>
                    <span className="mb-2.5 text-sm text-muted-foreground">
                      Le llega por WhatsApp y entra con un toque, sin instalar
                      nada.
                    </span>
                    <Button
                      size="lg"
                      nativeButton={false}
                      className="h-12 w-full bg-emerald-700 text-[15px] text-white hover:bg-emerald-800"
                      render={
                        <a
                          href={whatsappHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => marcarPaso("linkEnviado")}
                        />
                      }
                    >
                      <MessageCircle className="size-5" />
                      Enviar link por WhatsApp
                    </Button>
                    <button
                      type="button"
                      onClick={copiarLink}
                      className="mt-2 self-start text-sm font-medium text-primary underline underline-offset-2"
                    >
                      {copiado ? "Link copiado" : "o copiar el link"}
                    </button>
                  </div>
                )}
              </li>
              <li className="flex gap-3">
                <NumeroPaso
                  numero={2}
                  estado={pasos.linkEnviado ? "actual" : "pendiente"}
                />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span
                    className={cn(
                      "text-[15px] leading-7 font-semibold",
                      !pasos.linkEnviado && "text-muted-foreground",
                    )}
                  >
                    Abrí la videollamada
                  </span>
                  <span className="text-sm text-muted-foreground">
                    Se abre en otra pestaña. Volvé a esta para escribir en la
                    historia clínica.
                  </span>
                  {/* Antes de mandar el link el botón también anda (el
                      médico puede habérselo mandado por otro lado), pero
                      queda en segundo plano. */}
                  <Button
                    size="lg"
                    variant={pasos.linkEnviado ? "default" : "outline"}
                    onClick={abrirEnPestana}
                    disabled={entrando}
                    className="mt-2.5 h-12 w-full text-[15px]"
                  >
                    {entrando ? (
                      <Loader2 className="size-5 animate-spin" />
                    ) : (
                      <Video className="size-5" />
                    )}
                    {entrando ? "Abriendo..." : "Abrir videollamada"}
                    {!entrando && (
                      <ExternalLink className="size-4 opacity-70" />
                    )}
                  </Button>
                  {errorVideo && (
                    <p className="mt-1.5 text-xs text-destructive">
                      {errorVideo}
                    </p>
                  )}
                </div>
              </li>
            </ol>
          )}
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
            "block min-h-0 min-w-0 flex-1 overflow-y-auto lg:w-(--ancho-hc) lg:flex-none",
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
            "relative hidden min-h-0 min-w-0 flex-1 bg-neutral-950 lg:block",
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

const CONSULTA_ESCRITORIO = "(min-width: 64rem)"; // el breakpoint `lg`

function suscribirEscritorio(avisar: () => void) {
  const consulta = window.matchMedia(CONSULTA_ESCRITORIO);
  consulta.addEventListener("change", avisar);
  return () => consulta.removeEventListener("change", avisar);
}

// ¿Entran la HC y la videollamada una al lado de la otra?
function useEsEscritorio() {
  return useSyncExternalStore(
    suscribirEscritorio,
    () => window.matchMedia(CONSULTA_ESCRITORIO).matches,
    () => true,
  );
}

function NumeroPaso({
  numero,
  estado,
}: {
  numero: number;
  estado: "actual" | "hecho" | "pendiente";
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold",
        estado === "actual" && "bg-background text-primary shadow-xs",
        estado === "hecho" &&
          "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400",
        estado === "pendiente" && "bg-muted text-muted-foreground",
      )}
    >
      {estado === "hecho" ? (
        <Check className="size-4" strokeWidth={2.5} />
      ) : (
        numero
      )}
    </span>
  );
}
