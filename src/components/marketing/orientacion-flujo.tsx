"use client";

import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, HeartHandshake, Loader2, Phone, RotateCcw, ShieldCheck, Sparkles, Stethoscope } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CiudadAutocomplete, type CiudadResult } from "@/components/marketing/ciudad-autocomplete";
import { DoctorCard } from "@/components/marketing/doctor-card";
import { RastreoBusqueda } from "@/components/marketing/rastreo-busqueda";
import { TurnstileWidget } from "@/components/marketing/turnstile-widget";
import { ESPECIALIDAD_LABELS, especialidadPath } from "@/lib/especialidad";
import type { RespuestaOrientacion } from "@/lib/orientacion/tipos";
import { cn } from "@/lib/utils";

type ParaQuien = "adulto" | "nino" | "mayor";
type Aclaracion = { pregunta: string; respuesta: string };
type Resultado = Extract<RespuestaOrientacion, { tipo: "resultado" }>;

type Paso =
  | { tipo: "formulario" }
  | { tipo: "pregunta"; pregunta: string }
  | { tipo: "urgencia"; motivo: "emergencia" | "salud_mental" }
  | { tipo: "resultado"; resultado: Resultado };

const PARA_QUIEN: { value: ParaQuien; label: string }[] = [
  { value: "adulto", label: "Para mí / un adulto" },
  { value: "nino", label: "Un chico o chica" },
  { value: "mayor", label: "Alguien de 65+" },
];

const MAX_RELATO = 2000;

// `presentacion`: título, sellos y "cómo funciona" de la página. Solo se
// muestra junto al formulario (a la izquierda en escritorio, arriba en el
// celular); en la repregunta, la urgencia y el resultado ese paso ocupa todo.
export function OrientacionFlujo({ presentacion }: { presentacion?: ReactNode }) {
  const [paso, setPaso] = useState<Paso>({ tipo: "formulario" });
  const [relato, setRelato] = useState("");
  const [paraQuien, setParaQuien] = useState<ParaQuien>("adulto");
  const [ciudadTexto, setCiudadTexto] = useState("");
  const [ciudad, setCiudad] = useState<{ nombre: string; lat: number; lng: number } | null>(null);
  const [consentimiento, setConsentimiento] = useState(false);
  const [aclaraciones, setAclaraciones] = useState<Aclaracion[]>([]);
  const [respuesta, setRespuesta] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileKey, setTurnstileKey] = useState(0);
  const [sesion, setSesion] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const arriba = useRef<HTMLDivElement>(null);

  async function enviar(opciones: { aclaraciones: Aclaracion[]; descartoUrgencia?: boolean }) {
    setCargando(true);
    setError(null);
    try {
      const response = await fetch("/api/orientacion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relato,
          paraQuien,
          ciudad,
          aclaraciones: opciones.aclaraciones,
          consentimiento,
          descartoUrgencia: opciones.descartoUrgencia ?? false,
          ...(sesion ? { sesion } : { turnstileToken }),
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        if (data?.code === "VERIFICACION") {
          setSesion(null);
          setTurnstileToken("");
          setTurnstileKey((k) => k + 1);
          setPaso({ tipo: "formulario" });
        }
        setError(data?.error ?? "No pudimos procesar tu consulta. Probá de nuevo.");
        return;
      }
      const body = data as RespuestaOrientacion;
      setSesion(body.sesion);
      setAclaraciones(opciones.aclaraciones);
      setRespuesta("");
      if (body.tipo === "pregunta") setPaso({ tipo: "pregunta", pregunta: body.pregunta });
      else if (body.tipo === "urgencia") setPaso({ tipo: "urgencia", motivo: body.motivo });
      else setPaso({ tipo: "resultado", resultado: body });
      arriba.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch {
      setError("No pudimos conectarnos. Revisá tu conexión y probá de nuevo.");
    } finally {
      setCargando(false);
    }
  }

  function empezarDeNuevo() {
    // Cada consulta nueva vuelve a pasar el captcha: la sesión tiene un tope
    // de pasos pensado para UNA consulta (ver `orientacion/sesion.ts`).
    setSesion(null);
    setTurnstileToken("");
    setTurnstileKey((k) => k + 1);
    setPaso({ tipo: "formulario" });
    setRelato("");
    setAclaraciones([]);
    setRespuesta("");
    setError(null);
  }

  const relatoValido = relato.trim().length >= 10;
  const necesitaCaptcha = !sesion && !!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const puedeEnviar = relatoValido && consentimiento && (!necesitaCaptcha || !!turnstileToken) && !cargando;

  const alerta = error && (
    <p role="alert" className="mx-auto mb-4 w-full max-w-2xl rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
      {error}
    </p>
  );

  return (
    <div ref={arriba} className="scroll-mt-24">
      {paso.tipo !== "formulario" && alerta}

      {paso.tipo === "formulario" && (
        // Escritorio: presentación a la izquierda y formulario a la derecha,
        // para que el botón quede arriba del pliegue. Celular: apilados.
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,37.5rem)] lg:items-start lg:gap-14">
          {presentacion}
          <div className="flex min-w-0 flex-col">
            {alerta}
            <form
              className="mx-auto flex w-full max-w-2xl flex-col gap-5 rounded-2xl border border-border/60 bg-card p-5 shadow-lg shadow-primary/10 sm:p-7 lg:max-w-none"
              onSubmit={(e) => {
                e.preventDefault();
                if (puedeEnviar) enviar({ aclaraciones: [] });
              }}
            >
              <div className="flex flex-col gap-2">
                <Label htmlFor="orientacion-relato" className="text-base font-semibold">
                  ¿Qué te pasa?
                </Label>
                <Textarea
                  id="orientacion-relato"
                  value={relato}
                  onChange={(e) => setRelato(e.target.value.slice(0, MAX_RELATO))}
                  placeholder="Ej.: hace dos semanas me duele la rodilla derecha cuando subo escaleras, y a la noche se me hincha."
                  rows={5}
                  className="min-h-32 resize-y text-base"
                  required
                />
                <p className="text-xs text-muted-foreground">
                  Contá con tus palabras qué sentís, desde cuándo y qué lo empeora o lo mejora.
                </p>
              </div>

              <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-sm font-semibold">¿Para quién es la consulta?</legend>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {PARA_QUIEN.map((opcion) => (
                    <label
                      key={opcion.value}
                      className={cn(
                        "flex cursor-pointer items-center justify-center rounded-xl border px-3 py-2.5 text-center text-sm font-medium transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
                        paraQuien === opcion.value
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border/70 hover:border-primary/40"
                      )}
                    >
                      <input
                        type="radio"
                        name="paraQuien"
                        value={opcion.value}
                        checked={paraQuien === opcion.value}
                        onChange={() => setParaQuien(opcion.value)}
                        className="sr-only"
                      />
                      {opcion.label}
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="flex flex-col gap-2">
                <Label htmlFor="orientacion-ciudad" className="text-sm font-semibold">
                  ¿Dónde te queda cómodo atenderte? <span className="font-normal text-muted-foreground">(opcional)</span>
                </Label>
                <CiudadAutocomplete
                  id="orientacion-ciudad"
                  value={ciudadTexto}
                  onChangeText={(text) => {
                    setCiudadTexto(text);
                    setCiudad(null);
                  }}
                  onSelect={(r: CiudadResult) => {
                    setCiudadTexto(r.ciudad);
                    setCiudad({ nombre: r.ciudad, lat: r.latitud, lng: r.longitud });
                  }}
                  onClear={() => {
                    setCiudadTexto("");
                    setCiudad(null);
                  }}
                  className="h-11"
                />
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border bg-muted/30 p-3.5">
                <Checkbox
                  id="orientacion-consentimiento"
                  checked={consentimiento}
                  onCheckedChange={(checked) => setConsentimiento(checked === true)}
                  className="mt-0.5"
                />
                <Label htmlFor="orientacion-consentimiento" className="block text-xs leading-relaxed font-normal text-muted-foreground">
                  Acepto que lo que escribo se procese con un servicio de inteligencia artificial (Anthropic) solo para orientarme.
                  Semio360 no lo guarda ni lo asocia a mi identidad. Entiendo que esto es una orientación y{" "}
                  <strong className="font-semibold text-foreground">no reemplaza una consulta médica ni es un diagnóstico</strong>.
                </Label>
              </div>

              {necesitaCaptcha && <TurnstileWidget key={turnstileKey} onToken={setTurnstileToken} />}

              <Button type="submit" size="lg" disabled={!puedeEnviar} className="h-12 text-base">
                {cargando ? (
                  <>
                    <Loader2 className="animate-spin" /> Analizando lo que nos contaste…
                  </>
                ) : (
                  <>
                    Ver a quién consultar <ArrowRight data-icon="inline-end" />
                  </>
                )}
              </Button>

              <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
                Si es una emergencia, no esperes: llamá al 107 o al 911, o andá a la guardia más cercana.
              </p>
            </form>
          </div>
        </div>
      )}

      {paso.tipo === "pregunta" && (
        <form
          className="mx-auto flex max-w-2xl flex-col gap-5 rounded-2xl border border-border/60 bg-card p-5 shadow-lg shadow-primary/10 sm:p-7"
          onSubmit={(e) => {
            e.preventDefault();
            if (!respuesta.trim() || cargando) return;
            enviar({ aclaraciones: [...aclaraciones, { pregunta: paso.pregunta, respuesta: respuesta.trim() }] });
          }}
        >
          <div className="flex items-center gap-2 text-sm font-medium text-primary">
            <Sparkles className="size-4" /> Una pregunta más para orientarte mejor
          </div>
          <Label htmlFor="orientacion-respuesta" className="text-lg leading-snug font-semibold">
            {paso.pregunta}
          </Label>
          <Textarea
            id="orientacion-respuesta"
            value={respuesta}
            onChange={(e) => setRespuesta(e.target.value.slice(0, 500))}
            rows={2}
            className="text-base"
            autoFocus
            required
          />
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
            <Button type="button" variant="ghost" onClick={empezarDeNuevo} disabled={cargando}>
              <RotateCcw data-icon="inline-start" /> Empezar de nuevo
            </Button>
            <Button type="submit" size="lg" disabled={!respuesta.trim() || cargando} className="h-11 px-5">
              {cargando ? <Loader2 className="animate-spin" /> : null}
              Continuar
            </Button>
          </div>
        </form>
      )}

      {paso.tipo === "urgencia" && (
        <PantallaUrgencia
          motivo={paso.motivo}
          cargando={cargando}
          onSeguir={() => enviar({ aclaraciones, descartoUrgencia: true })}
        />
      )}

      {paso.tipo === "resultado" && (
        <PantallaResultado resultado={paso.resultado} ciudad={ciudad} onReiniciar={empezarDeNuevo} />
      )}
    </div>
  );
}

function PantallaUrgencia({
  motivo,
  cargando,
  onSeguir,
}: {
  motivo: "emergencia" | "salud_mental";
  cargando: boolean;
  onSeguir: () => void;
}) {
  const saludMental = motivo === "salud_mental";
  return (
    <section
      aria-live="polite"
      className="mx-auto flex max-w-2xl flex-col gap-5 rounded-2xl border-2 border-destructive/40 bg-card p-5 shadow-lg sm:p-7"
    >
      <div className="flex items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          {saludMental ? <HeartHandshake className="size-6" /> : <AlertTriangle className="size-6" />}
        </span>
        <h2 className="text-xl font-semibold tracking-tight">
          {saludMental ? "No estás solo. Hablá con alguien ahora." : "Esto puede necesitar atención inmediata"}
        </h2>
      </div>
      <p className="leading-relaxed text-muted-foreground">
        {saludMental
          ? "Por lo que contás, lo más importante ahora es que hables con alguien que te pueda acompañar. Hay líneas gratuitas que atienden todos los días, las 24 horas."
          : "Por lo que contás, no conviene esperar un turno. Llamá a una ambulancia o andá a la guardia más cercana."}
      </p>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {saludMental ? (
          <>
            <TelefonoUrgencia href="tel:135" titulo="135" detalle="Salud mental · CABA y GBA, gratis" />
            <TelefonoUrgencia href="tel:+541152751135" titulo="(011) 5275-1135" detalle="Desde todo el país" />
          </>
        ) : (
          <>
            <TelefonoUrgencia href="tel:107" titulo="107" detalle="Emergencias médicas (SAME)" />
            <TelefonoUrgencia href="tel:911" titulo="911" detalle="Emergencias" />
          </>
        )}
      </div>
      <div className="border-t pt-4">
        <Button type="button" variant="ghost" onClick={onSeguir} disabled={cargando} className="h-auto px-0 text-sm text-muted-foreground hover:bg-transparent hover:text-foreground">
          {cargando ? <Loader2 className="animate-spin" /> : null}
          No es una urgencia, quiero ver a qué profesional consultar
        </Button>
      </div>
    </section>
  );
}

function TelefonoUrgencia({ href, titulo, detalle }: { href: string; titulo: string; detalle: string }) {
  return (
    <a
      href={href}
      className="flex items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 transition-colors hover:bg-destructive/10"
    >
      <Phone className="size-5 text-destructive" />
      <span className="flex flex-col">
        <span className="text-lg font-semibold tabular-nums">{titulo}</span>
        <span className="text-xs text-muted-foreground">{detalle}</span>
      </span>
    </a>
  );
}

function PantallaResultado({
  resultado,
  ciudad,
  onReiniciar,
}: {
  resultado: Resultado;
  ciudad: { nombre: string; lat: number; lng: number } | null;
  onReiniciar: () => void;
}) {
  const sugerida = ESPECIALIDAD_LABELS[resultado.especialidad];
  const deMedicos = ESPECIALIDAD_LABELS[resultado.especialidadMedicos];
  const esAlternativa = resultado.especialidad !== resultado.especialidadMedicos;
  const qs = ciudad ? `?${new URLSearchParams({ ciudad: ciudad.nombre, lat: String(ciudad.lat), lng: String(ciudad.lng) })}` : "";
  const masProfesionalesHref = `${especialidadPath(resultado.especialidadMedicos)}${qs}`;

  return (
    <div className="flex flex-col gap-10">
      <section aria-live="polite" className="mx-auto flex w-full max-w-2xl flex-col gap-4 rounded-2xl border border-border/60 bg-card p-5 shadow-lg shadow-primary/10 sm:p-7">
        <div className="flex items-center gap-2 text-sm font-medium text-primary">
          <Stethoscope className="size-4" /> Te recomendamos consultar con
        </div>
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{sugerida}</h2>
        <p className="leading-relaxed text-muted-foreground">{resultado.motivo}</p>

        {resultado.urgencia === "emergencia" && (
          <p className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-sm text-destructive">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            Por lo que contás, te recomendamos no esperar un turno: si empeora, llamá al 107 o andá a una guardia.
          </p>
        )}
        {resultado.urgencia === "pronto" && (
          <p className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-3 text-sm text-amber-800 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            Tratá de conseguir un turno en los próximos días.
          </p>
        )}
        {esAlternativa && resultado.doctores.length > 0 && (
          <p className="rounded-xl bg-muted/50 px-3.5 py-3 text-sm text-muted-foreground">
            Todavía no tenemos profesionales de {sugerida} {ciudad ? "en tu zona" : "en el directorio"}. Mientras tanto, un
            profesional de {deMedicos} puede evaluarte y derivarte si hace falta.
          </p>
        )}

        <p className="flex items-start gap-2 border-t pt-4 text-xs leading-relaxed text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />
          Es una orientación generada automáticamente, no un diagnóstico. Quien te atienda va a evaluar tu caso.
        </p>
      </section>

      <section aria-labelledby="orientacion-medicos" className="flex flex-col gap-5">
        <div className="flex flex-col gap-1 text-center">
          <h2 id="orientacion-medicos" className="text-lg font-semibold tracking-tight">
            {resultado.doctores.length > 0 ? `Profesionales de ${deMedicos}${ciudad ? ` cerca de ${ciudad.nombre}` : ""}` : "Profesionales"}
          </h2>
          {resultado.doctores.length > 0 && (
            <p className="text-sm text-muted-foreground">Elegí uno y reservá tu turno online cuando esté disponible.</p>
          )}
        </div>

        {resultado.doctores.length === 0 ? (
          <p className="mx-auto max-w-md py-6 text-center text-muted-foreground">
            Todavía no tenemos profesionales de {sugerida} {ciudad ? "en tu zona" : "en el directorio"}. Probá sin ciudad o
            consultá con un médico clínico.
          </p>
        ) : (
          <RastreoBusqueda origen="orientacion" clave={resultado.doctores.map((d) => d.id).join(",")}>
            <ul className="flex flex-wrap justify-center gap-5">
              {resultado.doctores.map((doctor) => (
                <li
                  key={doctor.id}
                  className="flex w-full min-w-0 sm:w-[calc((100%-1.25rem)/2)] lg:w-[calc((100%-2.5rem)/3)]"
                >
                  <DoctorCard doctor={doctor} />
                </li>
              ))}
            </ul>
          </RastreoBusqueda>
        )}

        <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          {resultado.doctores.length > 0 && (
            <Link href={masProfesionalesHref} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 px-5")}>
              Ver más profesionales de {deMedicos}
            </Link>
          )}
          <Button type="button" variant="ghost" size="lg" onClick={onReiniciar} className="h-11 px-5">
            <RotateCcw data-icon="inline-start" /> Hacer otra consulta
          </Button>
        </div>
      </section>
    </div>
  );
}
