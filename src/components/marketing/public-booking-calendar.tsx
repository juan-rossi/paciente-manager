"use client";

import { useEffect, useState } from "react";
import { LUGAR_TIPO_LABEL, nombreLugar, type LugarTrabajoTipo } from "@/lib/lugar-tipo";
import { Banknote, CalendarDays, Check, Copy, FileText, Loader2, MapPin, Phone, Upload, X, Video } from "lucide-react";
import { ObraSocialSelect } from "@/components/obra-social-select";
import { LUGAR_TIPO_ICON } from "@/components/lugar-tipo-icon";
import { Checkbox } from "@/components/ui/checkbox";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { formatDateParamBA, formatHoraBA, TIME_ZONE } from "@/lib/timezone";
import { CANCELACION_ANTELACION_MINUTOS, puedeCancelarOnline } from "@/lib/turno-cancelacion-reglas";
import { filterTelefono } from "@/lib/utils";
import { DNI_ERROR_MESSAGE, DNI_REGEX } from "@/lib/dni";
import { leerOrigenBusqueda } from "@/lib/metricas-busqueda-origen";
import { TurnstileWidget } from "./turnstile-widget";
import type { RechazoComprobante } from "@/lib/sena-comprobante-ia";
import { formatMonto } from "@/lib/teleconsulta-cobro";
import { BYTES_MAXIMOS_ESTUDIO } from "@/lib/estudio-clinico";
import {
  avisoSenaAlCancelar,
  reservaRequiereSena,
  textoPoliticaDevolucion,
  textoSena,
  type SenaPublica,
} from "@/lib/sena-reserva";

type HorarioDisponible = { inicio: string; lugarId: string | null };
type DisponibilidadDia = { fecha: string; horarios: HorarioDisponible[] };
type LugarOption = {
  id: string;
  tipo: LugarTrabajoTipo;
  nombre: string | null;
  ciudad: string | null;
  direccion?: string | null;
  telefono?: string | null;
};

const TIMEOUT_RESERVA_MS = 60_000;

function lugarLabel(lugar: LugarOption | undefined): string {
  return nombreLugar(lugar);
}

function filtrarPorLugar(dias: DisponibilidadDia[], lugarId: string): DisponibilidadDia[] {
  return dias.map((d) => ({ ...d, horarios: d.horarios.filter((h) => h.lugarId === lugarId) }));
}

function primerDiaConHorarios(dias: DisponibilidadDia[]): string | null {
  return (dias.find((d) => d.horarios.length > 0) ?? dias[0])?.fecha ?? null;
}

function formatDiaChip(fecha: string): string {
  const date = new Date(`${fecha}T12:00:00`);
  const parts = new Intl.DateTimeFormat("es-AR", {
    timeZone: TIME_ZONE,
    weekday: "short",
    day: "numeric",
    month: "numeric",
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const dia = get("weekday").replace(".", "");
  return `${dia.charAt(0).toUpperCase()}${dia.slice(1)} ${get("day")}/${get("month")}`;
}

function formatDiaCompleto(fecha: string): string {
  const date = new Date(`${fecha}T12:00:00`);
  const label = date.toLocaleDateString("es-AR", {
    timeZone: TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

// Turno vigente del visitante (el de la cookie). `lugarNombre`/`direccion`
// son para mostrar; la regla de cancelación se revalida en el server.
export type TurnoVigente = {
  inicio: string;
  lugarNombre: string | null;
  direccion: string | null;
  // Seña de la reserva (ver `src/lib/sena-reserva.ts`): para el aviso de
  // pago pendiente y de devolución al cancelar.
  sena?: { monto: number; devolucionHoras: number | null; verificada: boolean } | null;
};

type Props = {
  slug: string;
  // Turno que el visitante ya tenía reservado al cargar la página.
  turnoActivo?: TurnoVigente | null;
  lugares: LugarOption[];
  lugarDestacado?: string;
  // Prepagas con las que trabaja el médico (opciones de Obra Social).
  prepagas?: string[];
  // Las que el médico no acepta por teleconsulta: no se ofrecen si el lugar es de Teleconsulta.
  prepagasSinTeleconsulta?: string[];
  // En mobile abre el wizard de turnos apenas carga la página.
  abrirWizardEnMobile?: boolean;
  // Seña al reservar: null si el médico no la pide (ver `senaPublicaDe`).
  sena?: SenaPublica | null;
};

export function PublicBookingCalendar({ slug, turnoActivo = null, lugares, lugarDestacado, prepagas = [], prepagasSinTeleconsulta = [], abrirWizardEnMobile = false, sena = null }: Props) {
  // Con más de un lugar se elige con pestañas. Arranca en el lugar que ya
  // matcheó la búsqueda por ciudad (lugarDestacado) o, si no hay, en el
  // primero con turnos disponibles una vez cargada la disponibilidad.
  const [lugarSeleccionado, setLugarSeleccionado] = useState<string | null>(() =>
    lugarDestacado && lugares.some((l) => l.id === lugarDestacado) ? lugarDestacado : (lugares[0]?.id ?? null)
  );
  const lugarElegido = lugares.find((l) => l.id === lugarSeleccionado);

  const [dias, setDias] = useState<DisponibilidadDia[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [fechaSeleccionada, setFechaSeleccionada] = useState<string | null>(null);
  const [horarioElegido, setHorarioElegido] = useState<string | null>(null);
  const [turno, setTurno] = useState<TurnoVigente | null>(turnoActivo);
  const [exitoAbierto, setExitoAbierto] = useState(false);
  const [confirmarCancelAbierto, setConfirmarCancelAbierto] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelado, setCancelado] = useState(false);

  const [nombreYApellido, setNombreYApellido] = useState("");
  const [dni, setDni] = useState("");
  const [telefono, setTelefono] = useState("");
  const [obraSocial, setObraSocial] = useState("");
  const [triedSubmit, setTriedSubmit] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [consentimientoRemoto, setConsentimientoRemoto] = useState(false);
  const [comprobante, setComprobante] = useState<File | null>(null);
  // El server leyó el comprobante y no es el de esta seña (ver
  // `src/lib/sena-comprobante-ia.ts`): se muestra pegado al archivo y no se
  // puede reservar hasta cambiarlo.
  const [rechazoComprobante, setRechazoComprobante] = useState<RechazoComprobante | null>(null);
  // Un token de Turnstile sirve una sola vez: después de un intento fallido
  // se vuelve a montar el widget para que el reintento tenga uno nuevo.
  const [turnstileKey, setTurnstileKey] = useState(0);
  const [aliasCopiado, setAliasCopiado] = useState(false);

  // Mobile: el calendario se reemplaza por un botón fijo abajo que abre un
  // modal a pantalla completa con la reserva en pasos (día, horario, datos).
  const [movilAbierto, setMovilAbierto] = useState(false);
  const [paso, setPaso] = useState<1 | 2 | 3>(1);
  // Diálogo de escritorio: con seña se parte en dos pasos (datos, pago) para
  // que no quede un modal larguísimo con scroll.
  const [pasoDialogo, setPasoDialogo] = useState<1 | 2>(1);

  useEffect(() => {
    if (!movilAbierto) return;
    const overflowPrevio = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") cerrarMovil();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = overflowPrevio;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [movilAbierto]);

  async function cargarDisponibilidad(lugarInicial: string | null) {
    try {
      const response = await fetch(`/api/directorio/${slug}/disponibilidad`);
      if (!response.ok) {
        setLoadError("No se pudo cargar la disponibilidad.");
        return;
      }
      const data = await response.json();
      const dias: DisponibilidadDia[] = data.dias ?? [];
      setDias(dias);
      let lugarActivo = lugarInicial;
      const destacado = !!lugarDestacado && lugares.some((l) => l.id === lugarDestacado);
      if (!destacado && lugarActivo !== null && lugares.length > 1) {
        const conTurnos = lugares.find((l) => dias.some((d) => d.horarios.some((h) => h.lugarId === l.id)));
        if (conTurnos) lugarActivo = conTurnos.id;
      }
      if (lugarActivo !== null) {
        setLugarSeleccionado(lugarActivo);
        setFechaSeleccionada(primerDiaConHorarios(filtrarPorLugar(dias, lugarActivo)));
      }
    } catch {
      setLoadError("No se pudo conectar con el servidor.");
    }
  }

  useEffect(() => {
    // Con un turno vigente no se ofrece calendario: se carga recién si lo cancela.
    if (turnoActivo) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    cargarDisponibilidad(lugarSeleccionado);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  // Link de un lugar puntual en mobile: el wizard arranca abierto, con ese
  // lugar ya elegido. Se evalúa una sola vez al montar.
  useEffect(() => {
    if (abrirWizardEnMobile && window.matchMedia("(max-width: 767px)").matches) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMovilAbierto(true);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function elegirLugar(lugarId: string) {
    setLugarSeleccionado(lugarId);
    setHorarioElegido(null);
    if (dias) setFechaSeleccionada(primerDiaConHorarios(filtrarPorLugar(dias, lugarId)));
  }

  function abrirFormulario(horario: string) {
    setHorarioElegido(horario);
    setPasoDialogo(1);
    setNombreYApellido("");
    setDni("");
    setTelefono("");
    setObraSocial("");
    setTriedSubmit(false);
    setError(null);
    setTurnstileToken("");
    setComprobante(null);
    setRechazoComprobante(null);
  }

  function abrirMovil() {
    setPaso(1);
    setHorarioElegido(null);
    setNombreYApellido("");
    setDni("");
    setTelefono("");
    setObraSocial("");
    setTriedSubmit(false);
    setError(null);
    setTurnstileToken("");
    setComprobante(null);
    setRechazoComprobante(null);
    setMovilAbierto(true);
  }

  // Se limpia el horario: con el modal cerrado un horario elegido abriría el
  // diálogo de escritorio.
  function cerrarMovil() {
    setMovilAbierto(false);
    setHorarioElegido(null);
  }

  function elegirDia(fecha: string) {
    setFechaSeleccionada(fecha);
    setHorarioElegido(null);
  }

  // Seña: depende del lugar y de la cobertura elegida (el server lo vuelve a
  // decidir con los mismos datos, ver `reservaRequiereSena`).
  const requiereSena = reservaRequiereSena(sena, { lugarTipo: lugarElegido?.tipo, obraSocial });

  function validarDatos(): boolean {
    setTriedSubmit(true);
    if (!nombreYApellido.trim() || !dni.trim() || !telefono.trim() || !horarioElegido) {
      setError("Completá los campos obligatorios.");
      return false;
    }
    if (!DNI_REGEX.test(dni)) {
      setError(DNI_ERROR_MESSAGE);
      return false;
    }
    if (lugarElegido?.tipo === "VIRTUAL" && !consentimientoRemoto) {
      setError("Para una teleconsulta tenés que aceptar la atención por videollamada.");
      return false;
    }
    setError(null);
    return true;
  }

  function elegirComprobante(archivo: File | null) {
    if (archivo && archivo.size > BYTES_MAXIMOS_ESTUDIO) {
      setError("El comprobante pesa más de 4 MB. Probá con una captura de pantalla.");
      return;
    }
    setError(null);
    setRechazoComprobante(null);
    setComprobante(archivo);
  }

  async function copiarAlias() {
    if (!sena) return;
    try {
      await navigator.clipboard.writeText(sena.alias);
      setAliasCopiado(true);
      setTimeout(() => setAliasCopiado(false), 2000);
    } catch {
      // Sin permiso de portapapeles: el alias igual está a la vista.
    }
  }

  async function handleSubmitForm() {
    if (!validarDatos()) return;
    if (requiereSena && !comprobante) {
      setError("Adjuntá el comprobante de la transferencia.");
      return;
    }
    if (requiereSena && rechazoComprobante) return;
    if (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && !turnstileToken) {
      setError("Completá la verificación de seguridad.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const datos = {
        inicio: horarioElegido,
        nombreYApellido,
        dni,
        telefono,
        obraSocial: obraSocial || undefined,
        turnstileToken,
        consentimientoRemoto: lugarElegido?.tipo === "VIRTUAL" ? consentimientoRemoto : undefined,
        // Si llegó al perfil desde el directorio o la orientación, para
        // las métricas del médico (ver `RastreoBusqueda`).
        origenBusqueda: leerOrigenBusqueda(slug) ?? undefined,
      };
      let cuerpo: BodyInit;
      let headers: HeadersInit | undefined;
      if (requiereSena && comprobante) {
        const form = new FormData();
        form.set("datos", JSON.stringify(datos));
        form.set("comprobante", comprobante);
        cuerpo = form;
      } else {
        cuerpo = JSON.stringify(datos);
        headers = { "Content-Type": "application/json" };
      }
      // Con seña el server lee el comprobante con IA (unos segundos). Si algo
      // se cuelga, mejor cortar y avisar que dejar "Reservando..." para
      // siempre: reintentar es seguro (un paciente no puede tener dos turnos
      // futuros con el mismo médico).
      const response = await fetch(`/api/directorio/${slug}/reservar`, {
        method: "POST",
        headers,
        body: cuerpo,
        signal: AbortSignal.timeout(TIMEOUT_RESERVA_MS),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setTurnstileToken("");
        setTurnstileKey((k) => k + 1);
        if (data?.rechazoComprobante) {
          setRechazoComprobante(data.rechazoComprobante);
          return;
        }
        setError(data?.error ?? "No se pudo reservar el turno.");
        if (response.status === 409) {
          await cargarDisponibilidad(lugarSeleccionado);
        }
        return;
      }
      setTurno({
        inicio: horarioElegido!,
        lugarNombre: lugarElegido ? lugarLabel(lugarElegido) : null,
        direccion: lugarElegido?.direccion ?? null,
        sena:
          data?.pagoPendiente && sena
            ? { monto: sena.monto, devolucionHoras: sena.devolucionHoras, verificada: false }
            : null,
      });
      setComprobante(null);
      setCancelado(false);
      setHorarioElegido(null);
      setMovilAbierto(false);
      setExitoAbierto(true);
    } catch (err) {
      setTurnstileToken("");
      setTurnstileKey((k) => k + 1);
      setError(
        err instanceof DOMException && err.name === "TimeoutError"
          ? "La reserva está tardando demasiado. Probá de nuevo en unos segundos."
          : "No se pudo conectar con el servidor."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleCancelarTurno() {
    setCancelando(true);
    setCancelError(null);
    try {
      const response = await fetch(`/api/directorio/${slug}/turno`, { method: "DELETE" });
      const data = await response.json().catch(() => null);
      if (!response.ok && response.status !== 404) {
        setCancelError(data?.error ?? "No se pudo cancelar el turno.");
        return;
      }
      // 404: el turno ya no existía (vencido o cancelado en otra pestaña);
      // en ambos casos se vuelve al calendario.
      setConfirmarCancelAbierto(false);
      setExitoAbierto(false);
      setTurno(null);
      setCancelado(response.ok);
      setDias(null);
      await cargarDisponibilidad(lugarSeleccionado);
    } catch {
      setCancelError("No se pudo conectar con el servidor.");
    } finally {
      setCancelando(false);
    }
  }

  // Reservado: el éxito se muestra en un modal y, al cerrarlo, queda la
  // tarjeta inline. Sin calendario ni botón fijo de "Solicitar turno".
  if (turno) {
    const inicio = new Date(turno.inicio);
    const puedeCancelar = puedeCancelarOnline(inicio);
    const detalle = (
      <>
        <p className="text-sm text-muted-foreground">
          Tu turno está confirmado para el <strong>{formatDiaCompleto(formatDateParamBA(inicio))}</strong> a
          las <strong>{formatHoraBA(inicio)}hs</strong>.
        </p>
        {turno.lugarNombre && (
          <p className="text-sm text-muted-foreground">
            Lugar: <strong>{turno.lugarNombre}</strong>
            {turno.direccion && ` · ${turno.direccion}`}
          </p>
        )}
        {turno.sena && !turno.sena.verificada && (
          <p className="max-w-sm text-xs text-muted-foreground">
            Recibimos tu comprobante de {formatMonto(turno.sena.monto)}. El consultorio lo va a revisar.
          </p>
        )}
      </>
    );
    const avisoCancelacion = avisoSenaAlCancelar(turno.sena ?? null, inicio);
    return (
      <>
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-brand-accent/30 bg-brand-accent/5 p-8 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-brand-accent text-white">
            <CalendarDays className="size-6" />
          </span>
          <h2 className="font-heading text-lg font-bold">Tenés un turno reservado</h2>
          {detalle}
          {puedeCancelar ? (
            <Button
              type="button"
              variant="outline"
              className="mt-2 border-destructive/40 text-destructive hover:bg-destructive/5"
              onClick={() => {
                setCancelError(null);
                setConfirmarCancelAbierto(true);
              }}
            >
              Cancelar turno
            </Button>
          ) : (
            <p className="mt-2 max-w-sm text-xs text-muted-foreground">
              Faltan menos de {CANCELACION_ANTELACION_MINUTOS / 60} hora para tu turno, por eso ya no se puede
              cancelar online. Si no podés asistir, contactá al médico directamente.
            </p>
          )}
        </div>
        <Dialog open={exitoAbierto} onOpenChange={setExitoAbierto}>
          <DialogContent className="items-center text-center">
            <div className="flex flex-col items-center gap-3 pt-2">
              <span className="flex size-12 items-center justify-center rounded-full bg-brand-accent text-white">
                <CalendarDays className="size-6" />
              </span>
              <DialogTitle className="text-lg font-bold">¡Turno reservado!</DialogTitle>
              {detalle}
              <p className="text-xs text-muted-foreground">
                Si tenés un inconveniente, podés cancelarlo desde esta misma página hasta{" "}
                {CANCELACION_ANTELACION_MINUTOS / 60} hora antes.
              </p>
            </div>
            <Button type="button" onClick={() => setExitoAbierto(false)}>
              Entendido
            </Button>
          </DialogContent>
        </Dialog>
        <Dialog open={confirmarCancelAbierto} onOpenChange={(open) => !cancelando && setConfirmarCancelAbierto(open)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>¿Cancelar tu turno?</DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground">
              Se libera el horario del {formatDiaCompleto(formatDateParamBA(inicio))} a las{" "}
              {formatHoraBA(inicio)}hs. Después vas a poder reservar otro.
            </p>
            {avisoCancelacion && (
              <p className="rounded-lg border border-border bg-muted/50 px-3 py-2 text-sm">{avisoCancelacion}</p>
            )}
            {cancelError && <p className="text-sm text-destructive">{cancelError}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" disabled={cancelando} onClick={() => setConfirmarCancelAbierto(false)}>
                Mantener turno
              </Button>
              <Button type="button" variant="destructive" disabled={cancelando} onClick={handleCancelarTurno}>
                {cancelando ? "Cancelando..." : "Sí, cancelar"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  if (loadError) {
    return <p className="hidden text-sm text-muted-foreground md:block">{loadError}</p>;
  }

  if (!dias) {
    return (
      <div className="hidden items-center justify-center gap-2 rounded-2xl border border-border/60 bg-card p-8 text-sm text-muted-foreground md:flex">
        <Loader2 className="size-4 animate-spin" />
        Cargando disponibilidad...
      </div>
    );
  }

  // Con un lugar elegido (incluso si es el único) solo se ven sus horarios:
  // el link de un lugar puntual nunca debe ofrecer turnos de otro.
  const diasVista = lugarSeleccionado ? filtrarPorLugar(dias, lugarSeleccionado) : dias;
  // Un día sin ningún horario cargado (nunca se configuró en "Mi práctica")
  // ni siquiera se muestra como chip deshabilitado -- no aporta nada
  // clickearlo si ya se sabe que no hay nada ahí.
  const diasConTurnos = diasVista.filter((d) => d.horarios.length > 0);
  const diaActivo = diasConTurnos.find((d) => d.fecha === fechaSeleccionada) ?? null;

  const lugarTabs = lugares.length > 1 && (
    <div role="tablist" aria-label="Lugar de atención" className="mt-4 flex gap-1 overflow-x-auto rounded-xl border border-border/60 bg-muted/40 p-1">
      {lugares.map((lugar) => {
        const activo = lugar.id === lugarSeleccionado;
        const tieneDisponibilidad = dias.some((d) => d.horarios.some((h) => h.lugarId === lugar.id));
        const Icono = LUGAR_TIPO_ICON[lugar.tipo];
        return (
          <button
            key={lugar.id}
            type="button"
            role="tab"
            aria-selected={activo}
            onClick={() => elegirLugar(lugar.id)}
            className={
              activo
                ? "flex min-w-0 flex-1 items-center gap-2.5 rounded-lg bg-card px-3 py-2 text-left shadow-sm"
                : "flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-3 py-2 text-left transition-colors hover:bg-card/60"
            }
          >
            <Icono
              aria-hidden
              className={`size-4 shrink-0 ${activo ? "text-primary" : "text-muted-foreground"}`}
            />
            <span className="min-w-0">
              <span className={`block truncate text-[13px] font-bold ${activo ? "text-primary" : "text-foreground"}`}>
                {lugarLabel(lugar)}
              </span>
              <span className="block truncate text-[11.5px] text-muted-foreground">
                {LUGAR_TIPO_LABEL[lugar.tipo]}
                {lugar.ciudad && ` · ${lugar.ciudad}`}
                {!tieneDisponibilidad && " · sin turnos"}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );

  const lugarInfo = lugarElegido && (
    <div className="mt-4 flex flex-col gap-1.5 text-[13px]">
      {lugares.length === 1 && <span className="font-bold">{lugarLabel(lugarElegido)}</span>}
      {lugarElegido.tipo === "VIRTUAL" && (
        <span className="flex items-start gap-2">
          <Video className="mt-0.5 size-3.5 shrink-0 text-primary" />
          <span>Consulta por videollamada: entrás con el link que te llega antes del turno.</span>
        </span>
      )}
      {lugarElegido.direccion && (
        <span className="flex items-start gap-2">
          <MapPin className="mt-0.5 size-3.5 shrink-0 text-primary" />
          <span>
            {lugarElegido.direccion}
            <span className="hidden sm:inline">{" · "}</span>
            <br className="sm:hidden" />
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lugarElegido.direccion)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-primary hover:underline"
            >
              Ver en mapa
            </a>
          </span>
        </span>
      )}
      {lugarElegido.telefono && (
        <span className="flex items-center gap-2">
          <Phone className="size-3.5 shrink-0 text-primary" />
          {lugarElegido.telefono}
        </span>
      )}
      {sena && lugarElegido.tipo !== "VIRTUAL" && (
        <div className="mt-2 flex items-start gap-2.5 rounded-xl border border-primary/20 bg-primary/5 p-3">
          <Banknote className="mt-0.5 size-4 shrink-0 text-primary" />
          <span className="flex flex-col gap-0.5">
            <span className="font-semibold">
              {sena.soloParticulares ? "Si reservás como particular, el turno" : "Este turno"} requiere{" "}
              {sena.porcentaje >= 100 ? "el pago de la consulta" : "una seña"} de {formatMonto(sena.monto)}
            </span>
            <span className="text-xs text-muted-foreground">
              Se paga por transferencia y adjuntás el comprobante al reservar.
            </span>
          </span>
        </div>
      )}
    </div>
  );

  // Datos de la transferencia + comprobante (ver `src/lib/sena-reserva.ts`).
  const bloquePago = sena && requiereSena && (
    <div className="flex flex-col gap-3 rounded-xl border border-border/60 bg-card p-4">
      <div className="flex flex-col gap-0.5">
        <span className="text-[13px] text-muted-foreground">Para confirmar el turno transferí</span>
        <span className="font-heading text-2xl font-bold tabular-nums">{formatMonto(sena.monto)}</span>
        <span className="text-xs text-muted-foreground">{textoSena(sena)}</span>
      </div>
      <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/60 py-2 pr-2 pl-3">
        <span className="flex min-w-0 flex-col">
          <span className="text-[11px] text-muted-foreground">
            {/^\d{22}$/.test(sena.alias) ? "CBU / CVU" : "Alias"}
            {sena.titular && ` · ${sena.titular}`}
          </span>
          <span className="truncate text-sm font-semibold">{sena.alias}</span>
        </span>
        <Button type="button" variant="outline" size="sm" className="h-9 shrink-0" onClick={copiarAlias}>
          {aliasCopiado ? <Check className="size-4" /> : <Copy className="size-4" />}
          {aliasCopiado ? "Copiado" : "Copiar"}
        </Button>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="comprobante-sena">Comprobante de la transferencia *</Label>
        <input
          id="comprobante-sena"
          type="file"
          accept="application/pdf,image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(e) => {
            elegirComprobante(e.target.files?.[0] ?? null);
            e.target.value = "";
          }}
        />
        {comprobante && rechazoComprobante ? (
          <div role="alert" className="overflow-hidden rounded-lg border border-amber-300 dark:border-amber-500/40">
            <div className="flex items-center gap-3 bg-amber-50 p-2.5 dark:bg-amber-500/10">
              <FileText className="size-5 shrink-0 text-amber-700 dark:text-amber-300" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-semibold">{comprobante.name}</span>
                <span className="text-xs text-amber-800 dark:text-amber-200">{rechazoComprobante.titulo}</span>
              </span>
            </div>
            <ul className="flex flex-col gap-1 bg-card px-3 pt-2.5 pb-2 text-[13px] leading-snug text-muted-foreground">
              {rechazoComprobante.problemas.map((problema) => (
                <li key={problema} className="flex items-start gap-1.5">
                  <span aria-hidden="true" className="mt-[7px] size-1.5 shrink-0 rounded-full bg-amber-500" />
                  <span>{problema}</span>
                </li>
              ))}
            </ul>
            <div className="bg-card px-3 pb-3">
              <label
                htmlFor="comprobante-sena"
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
              htmlFor="comprobante-sena"
              className="cursor-pointer rounded-md px-2 py-1.5 text-sm font-semibold text-primary hover:bg-primary/10"
            >
              Cambiar
            </label>
          </div>
        ) : (
          <label
            htmlFor="comprobante-sena"
            className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-[1.5px] border-dashed bg-white p-4 text-center text-primary hover:bg-primary/5 dark:bg-white ${
              triedSubmit && !comprobante ? "border-destructive" : "border-primary/40"
            }`}
          >
            <Upload className="size-5" />
            <span className="text-sm font-semibold">Subir foto o PDF</span>
            <span className="text-xs text-muted-foreground">Captura, JPG, PNG o PDF · hasta 4 MB</span>
          </label>
        )}
      </div>
      <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
        {textoPoliticaDevolucion(sena.devolucionHoras)}
      </p>
    </div>
  );

  // Día, hora y lugar en una línea, arriba del pago (último paso con seña).
  const resumenTurno = (
    <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-card p-3 text-sm">
      <CalendarDays className="size-5 shrink-0 text-primary" />
      <span className="flex min-w-0 flex-col">
        <strong>
          {fechaSeleccionada && formatDiaCompleto(fechaSeleccionada)}
          {horarioElegido && ` · ${formatHoraBA(new Date(horarioElegido))}hs`}
        </strong>
        {lugarElegido && <span className="truncate text-xs text-muted-foreground">{lugarLabel(lugarElegido)}</span>}
      </span>
    </div>
  );

  const selectorDia = (apilado: boolean) => (
    <>
      <span className="mt-4 block text-sm font-semibold text-muted-foreground">Elegí un día</span>
      {diasConTurnos.length > 0 ? (
        <div
          className={
            apilado
              ? "mt-2 grid grid-cols-3 gap-2 [&>button]:px-2"
              : "mt-2 flex flex-wrap items-center gap-2"
          }
        >
          {diasConTurnos.map((d) => (
            <button
              key={d.fecha}
              onClick={() => elegirDia(d.fecha)}
              className={
                d.fecha === fechaSeleccionada
                  ? "shrink-0 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"
                  : "shrink-0 rounded-xl border border-border/60 bg-white px-4 py-2 text-sm font-medium text-foreground hover:bg-muted dark:bg-white"
              }
            >
              {formatDiaChip(d.fecha)}
            </button>
          ))}
        </div>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">
          No hay días disponibles en las próximas semanas.
        </p>
      )}
    </>
  );

  const horariosDelDia = (onElegir: (inicio: string) => void) => (
    <>
      {diaActivo && (
        <span className="text-sm font-semibold">
          Horarios disponibles -- {formatDiaCompleto(diaActivo.fecha)}
        </span>
      )}
      {diaActivo && diaActivo.horarios.length === 0 && (
        <p className="mt-3 text-sm text-muted-foreground">Sin turnos disponibles este día.</p>
      )}
      {diaActivo && diaActivo.horarios.length > 0 && (
        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {diaActivo.horarios.map((h) => (
            <button
              key={h.inicio}
              onClick={() => onElegir(h.inicio)}
              className={
                h.inicio === horarioElegido
                  ? "rounded-lg border border-primary bg-primary px-3 py-2 text-sm font-bold text-primary-foreground"
                  : "rounded-lg border border-border/60 bg-white px-3 py-2 text-sm font-medium text-foreground hover:bg-muted dark:bg-white"
              }
            >
              {formatHoraBA(new Date(h.inicio))}
            </button>
          ))}
        </div>
      )}
      {!diaActivo && (
        <p className="mt-3 text-sm text-muted-foreground">
          No hay horarios disponibles en los próximos días.
        </p>
      )}
    </>
  );

  const campoNombre = (
    <div className="flex flex-col gap-1.5">
      <Label>Nombre completo *</Label>
      <Input
        value={nombreYApellido}
        onChange={(e) => setNombreYApellido(e.target.value)}
        className={`bg-white dark:bg-white ${triedSubmit && !nombreYApellido.trim() ? "border-destructive" : ""}`}
      />
    </div>
  );
  const campoDni = (
    <div className="flex flex-col gap-1.5">
      <Label>DNI *</Label>
      <Input
        inputMode="numeric"
        maxLength={8}
        value={dni}
        onChange={(e) => setDni(e.target.value.replace(/\D/g, ""))}
        className={`bg-white dark:bg-white ${triedSubmit && !DNI_REGEX.test(dni) ? "border-destructive" : ""}`}
      />
    </div>
  );
  const campoTelefono = (
    <div className="flex flex-col gap-1.5">
      <Label>Teléfono *</Label>
      <Input
        inputMode="numeric"
        value={telefono}
        onChange={(e) => setTelefono(filterTelefono(e.target.value))}
        className={`bg-white dark:bg-white ${triedSubmit && !telefono.trim() ? "border-destructive" : ""}`}
      />
    </div>
  );
  // Teleconsulta: solo las coberturas que el médico acepta por videollamada
  // (Configuración > Coberturas); el resto no se ofrece.
  const prepagasDelLugar =
    lugarElegido?.tipo === "VIRTUAL" ? prepagas.filter((p) => !prepagasSinTeleconsulta.includes(p)) : prepagas;
  const campoObraSocial = (
    <div className="flex flex-col gap-1.5">
      <Label>Obra Social</Label>
      <ObraSocialSelect value={obraSocial} onChange={setObraSocial} prepagas={prepagasDelLugar} triggerClassName="bg-white dark:bg-white" />
    </div>
  );

  // Ley 27.553: la atención remota requiere el consentimiento del paciente.
  const campoConsentimientoRemoto = lugarElegido?.tipo === "VIRTUAL" && (
    <div
      className={`flex items-start gap-2.5 rounded-lg border p-3 ${
        triedSubmit && !consentimientoRemoto ? "border-destructive" : "border-border/60"
      }`}
    >
      <Checkbox
        id="consentimiento-remoto"
        checked={consentimientoRemoto}
        onCheckedChange={(checked) => setConsentimientoRemoto(checked === true)}
        className="mt-0.5"
      />
      <Label htmlFor="consentimiento-remoto" className="block text-xs leading-snug font-normal">
        Acepto ser atendido/a por videollamada. Antes del turno vas a recibir el link para entrar
        a la consulta desde el celular o la computadora, sin descargar nada.
      </Label>
    </div>
  );

  const totalPasos = requiereSena ? 3 : 2;
  const tituloPaso =
    paso === 1
      ? "Elegí día y horario"
      : paso === 2
        ? "Tus datos"
        : sena && sena.porcentaje >= 100
          ? "Pago de la consulta"
          : "Pago de la seña";

  return (
    <>
      {cancelado && (
        <p className="mb-3 rounded-xl border border-brand-accent/30 bg-brand-accent/5 px-4 py-3 text-sm">
          Cancelamos tu turno. Si querés, podés reservar otro.
        </p>
      )}
      <div className="hidden rounded-2xl border border-border/60 bg-card p-6 md:block">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-accent text-white">
            <CalendarDays className="size-4.5" />
          </span>
          <span className="font-heading block text-[15px] font-bold">Reservar turno online</span>
        </div>

        {lugarTabs}
        {lugarInfo}
        {selectorDia(false)}

        <div className="mt-5 border-t border-dashed border-border pt-5">{horariosDelDia(abrirFormulario)}</div>

        <Dialog
          open={horarioElegido !== null && !movilAbierto}
          onOpenChange={(open) => !open && setHorarioElegido(null)}
        >
          {/* `DialogContent` es una grilla: sin `min-w-0` en sus hijos, un texto
              que no corta (el nombre del comprobante, con `truncate`) estira la
              columna más allá del modal y aparece scroll horizontal. */}
          <DialogContent className="max-h-[90dvh] overflow-y-auto [&>*]:min-w-0">
            <DialogHeader>
              <DialogTitle>Reservar turno</DialogTitle>
            </DialogHeader>
            {requiereSena && (
              <div className="flex flex-col gap-2">
                <div className="flex gap-1.5" aria-hidden>
                  {[1, 2].map((n) => (
                    <span key={n} className={`h-1 flex-1 rounded-full ${n <= pasoDialogo ? "bg-primary" : "bg-border"}`} />
                  ))}
                </div>
                <span className="text-xs font-semibold text-muted-foreground">
                  Paso {pasoDialogo} de 2 · {pasoDialogo === 1 ? "Tus datos" : "Pago de la seña"}
                </span>
              </div>
            )}
            {pasoDialogo === 1 || !requiereSena ? (
              <div className="flex flex-col gap-3">
                {lugarElegido && (
                  <div className="flex flex-col gap-1">
                    <Label>Lugar</Label>
                    <strong className="text-sm">{lugarLabel(lugarElegido)}</strong>
                    {lugarElegido.direccion && (
                      <span className="text-xs text-muted-foreground">{lugarElegido.direccion}</span>
                    )}
                  </div>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-1">
                    <Label>Día</Label>
                    <strong className="text-sm">
                      {fechaSeleccionada && formatDiaCompleto(fechaSeleccionada)}
                    </strong>
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label>Hora</Label>
                    <strong className="text-sm">
                      {horarioElegido && `${formatHoraBA(new Date(horarioElegido))}hs`}
                    </strong>
                  </div>
                </div>
                <hr className="mt-2 mb-2" />
                {campoNombre}
                <div className="grid gap-3 sm:grid-cols-2">
                  {campoDni}
                  {campoTelefono}
                </div>
                {campoObraSocial}
                {campoConsentimientoRemoto}
                {!requiereSena && <TurnstileWidget key={turnstileKey} onToken={setTurnstileToken} />}
                {error && <p className="text-sm text-destructive">{error}</p>}
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {resumenTurno}
                {bloquePago}
                <TurnstileWidget key={turnstileKey} onToken={setTurnstileToken} />
                {error && <p className="text-sm text-destructive">{error}</p>}
              </div>
            )}
            <DialogFooter>
              {requiereSena && pasoDialogo === 2 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setError(null);
                    setPasoDialogo(1);
                  }}
                  disabled={saving}
                >
                  Atrás
                </Button>
              )}
              {requiereSena && pasoDialogo === 1 ? (
                <Button
                  type="button"
                  onClick={() => {
                    if (validarDatos()) {
                      setTriedSubmit(false);
                      setError(null);
                      setPasoDialogo(2);
                    }
                  }}
                >
                  Siguiente
                </Button>
              ) : (
                <Button type="button" onClick={handleSubmitForm} disabled={saving || (requiereSena && !!rechazoComprobante)}>
                  {saving ? "Reservando..." : "Reservar"}
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Mobile: botón fijo abajo + reserva en pantalla completa. */}
      <div className="h-20 md:hidden" aria-hidden />
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border/60 bg-card/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-6px_20px_rgba(0,0,0,0.08)] backdrop-blur md:hidden">
        <Button type="button" size="lg" className="h-12 w-full text-[15px] font-bold" onClick={abrirMovil}>
          <CalendarDays className="size-4.5" />
          Solicitar turno
        </Button>
      </div>

      {movilAbierto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Solicitar turno"
          className="fixed inset-0 z-50 flex h-dvh flex-col bg-background md:hidden"
        >
          <div className="flex items-center gap-2 border-b border-border/60 bg-card px-4 py-3">
            <span className="font-heading text-[15px] font-bold">Solicitar turno</span>
            <button
              type="button"
              onClick={cerrarMovil}
              aria-label="Cerrar"
              className="ml-auto flex size-8 items-center justify-center rounded-full bg-muted text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="flex flex-col gap-1.5 px-4 pt-3">
            <div className="flex gap-1">
              {Array.from({ length: totalPasos }, (_, i) => i + 1).map((n) => (
                <span key={n} className={`h-1 flex-1 rounded-full ${n <= paso ? "bg-primary" : "bg-border"}`} />
              ))}
            </div>
            <span className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
              Paso {paso} de {totalPasos} · {tituloPaso}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto px-4 pt-1 pb-6">
            {paso === 1 && (
              <>
                {lugarTabs}
                {lugarInfo}
                {selectorDia(true)}
                <div className="mt-5 border-t border-dashed border-border pt-5">
                  {horariosDelDia((inicio) => {
                    setHorarioElegido(inicio);
                    setError(null);
                  })}
                </div>
              </>
            )}

            {paso === 2 && (
              <div className="mt-3 flex flex-col gap-3">
                <div className="flex flex-col gap-1 rounded-xl border border-border/60 bg-card p-3 text-sm">
                  {lugarElegido && <strong>{lugarLabel(lugarElegido)}</strong>}
                  {lugarElegido?.direccion && (
                    <span className="text-xs text-muted-foreground">{lugarElegido.direccion}</span>
                  )}
                  <span>
                    {fechaSeleccionada && formatDiaCompleto(fechaSeleccionada)}
                    {horarioElegido && ` · ${formatHoraBA(new Date(horarioElegido))}hs`}
                  </span>
                </div>
                {campoNombre}
                {campoDni}
                {campoTelefono}
                {campoObraSocial}
                {campoConsentimientoRemoto}
                {!requiereSena && <TurnstileWidget key={turnstileKey} onToken={setTurnstileToken} />}
                {error && <p className="text-sm text-destructive">{error}</p>}
              </div>
            )}

            {paso === 3 && requiereSena && (
              <div className="mt-3 flex flex-col gap-3">
                {resumenTurno}
                {bloquePago}
                <TurnstileWidget key={turnstileKey} onToken={setTurnstileToken} />
                {error && <p className="text-sm text-destructive">{error}</p>}
              </div>
            )}
          </div>

          <div className="flex gap-2 border-t border-border/60 bg-card px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
            {paso > 1 && (
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="h-12"
                onClick={() => {
                  setError(null);
                  setPaso(paso === 3 ? 2 : 1);
                }}
              >
                Atrás
              </Button>
            )}
            {paso === 1 ? (
              <Button
                type="button"
                size="lg"
                className="h-12 flex-1"
                disabled={!horarioElegido}
                onClick={() => setPaso(2)}
              >
                Siguiente
              </Button>
            ) : paso === 2 && requiereSena ? (
              <Button
                type="button"
                size="lg"
                className="h-12 flex-1"
                onClick={() => {
                  if (validarDatos()) {
                    setTriedSubmit(false);
                    setPaso(3);
                  }
                }}
              >
                Siguiente
              </Button>
            ) : (
              <Button type="button" size="lg" className="h-12 flex-1" onClick={handleSubmitForm} disabled={saving || (requiereSena && !!rechazoComprobante)}>
                {saving ? "Reservando..." : "Confirmar turno"}
              </Button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
