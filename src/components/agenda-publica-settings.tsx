"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Check, Copy, Layers, MapPin, ShieldX, TriangleAlert } from "lucide-react";
import { type LugarTrabajoTipo, nombreLugar } from "@/lib/lugar-tipo";
import { SettingsSection } from "@/components/settings-section";
import { SenaReservaSettings, type SenaConfigInicial } from "@/components/sena-reserva-settings";
import { CompartirAgendaButton } from "@/components/compartir-agenda-button";
import { irAConfiguracionTab } from "@/lib/configuracion-tabs";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { RESERVA_PUBLICA_SEMANAS_OPCIONES } from "@/lib/perfil-schema";

const sinSuscripcion = () => () => {};

type LugarAgenda = {
  id: string;
  tipo: LugarTrabajoTipo;
  nombre: string | null;
  reservaPublicaHabilitada: boolean;
  publicSlug: string | null;
  // Si tiene al menos un bloque de horario cargado en "Mi práctica".
  tieneHorarios: boolean;
};

type Props = {
  // "Dr. Juan Pérez" -- para el texto al compartir el link de la agenda.
  nombreMedico: string;
  lugares: LugarAgenda[];
  // Se carga en "Coberturas" (la seña es un porcentaje de este monto).
  montoConsultaParticular: number | null;
  initialReservaPublicaHabilitada: boolean;
  initialReservaPublicaSemanas: number;
  initialPublicSlug: string | null;
  // Motivo, si un admin lo sacó del directorio (ver `src/lib/sanciones.ts`):
  // la agenda pública queda apagada y no se puede prender.
  fueraDelDirectorioMotivo: string | null;
  // Seña al reservar (ver `src/lib/sena-reserva.ts`).
  initialSena: SenaConfigInicial;
};

// Configuración > Agenda pública: reserva de turnos online desde el link
// público (todo se guarda al instante, salvo la seña, que tiene su botón).
export function AgendaPublicaSettings({
  nombreMedico,
  lugares,
  montoConsultaParticular,
  initialReservaPublicaHabilitada,
  initialReservaPublicaSemanas,
  initialPublicSlug,
  fueraDelDirectorioMotivo,
  initialSena,
}: Props) {
  const fueraDelDirectorio = fueraDelDirectorioMotivo !== null;
  const router = useRouter();
  const variosLugares = lugares.length > 1;
  const [reservaPublicaHabilitada, setReservaPublicaHabilitada] = useState(
    initialReservaPublicaHabilitada,
  );
  const [reservaPublicaSemanas, setReservaPublicaSemanas] = useState(
    initialReservaPublicaSemanas,
  );
  const [publicSlug, setPublicSlug] = useState(initialPublicSlug);
  const [agendaPublicaSaving, setAgendaPublicaSaving] = useState(false);
  const [agendaPublicaError, setAgendaPublicaError] = useState<string | null>(
    null,
  );
  // Qué link se acaba de copiar (`"general"` o el id de un lugar), para
  // mostrar "¡Copiado!" solo en ese botón.
  const [copiado, setCopiado] = useState<string | null>(null);
  // Qué se copió, en palabras ("el link de Consultorio Centro"): los links no
  // están a la vista, así que el aviso tiene que decir cuál fue.
  const [etiquetaCopiado, setEtiquetaCopiado] = useState("");
  // Si el portapapeles falla, el link que no se pudo copiar (se muestra para
  // copiarlo a mano).
  const [copiaFallida, setCopiaFallida] = useState<string | null>(null);
  // Turnos online por lugar -- se guardan al instante, como el switch general.
  const [reservaPorLugar, setReservaPorLugar] = useState<
    Record<string, boolean>
  >(() =>
    Object.fromEntries(lugares.map((l) => [l.id, l.reservaPublicaHabilitada])),
  );
  const [lugarAgendaSaving, setLugarAgendaSaving] = useState<string | null>(
    null,
  );
  // Sin ningún lugar con horarios no hay turnos que ofrecer: los links no sirven.
  const sinLugaresConHorarios = !lugares.some((l) => l.tieneHorarios);

  async function handleToggleReservaPublica(checked: boolean) {
    const previous = reservaPublicaHabilitada;
    setReservaPublicaHabilitada(checked);
    setAgendaPublicaSaving(true);
    setAgendaPublicaError(null);
    try {
      const response = await fetch("/api/perfil/agenda-publica", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reservaPublicaHabilitada: checked }),
      });
      const data = await response.json();
      if (!response.ok) {
        setReservaPublicaHabilitada(previous);
        setAgendaPublicaError(data.error ?? "No se pudo guardar el cambio.");
        return;
      }
      setReservaPublicaHabilitada(data.reservaPublicaHabilitada);
      setPublicSlug(data.publicSlug);
      if (data.reservaPublicaHabilitada) {
        setReservaPorLugar(
          Object.fromEntries(lugares.map((l) => [l.id, true])),
        );
        router.refresh();
      }
    } catch {
      setReservaPublicaHabilitada(previous);
      setAgendaPublicaError("No se pudo conectar con el servidor.");
    } finally {
      setAgendaPublicaSaving(false);
    }
  }

  async function handleCambiarSemanas(semanas: number) {
    const previous = reservaPublicaSemanas;
    if (semanas === previous) return;
    setReservaPublicaSemanas(semanas);
    setAgendaPublicaSaving(true);
    setAgendaPublicaError(null);
    try {
      const response = await fetch("/api/perfil/agenda-publica", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reservaPublicaSemanas: semanas }),
      });
      const data = await response.json();
      if (!response.ok) {
        setReservaPublicaSemanas(previous);
        setAgendaPublicaError(data.error ?? "No se pudo guardar el cambio.");
        return;
      }
      setReservaPublicaSemanas(data.reservaPublicaSemanas);
    } catch {
      setReservaPublicaSemanas(previous);
      setAgendaPublicaError("No se pudo conectar con el servidor.");
    } finally {
      setAgendaPublicaSaving(false);
    }
  }

  // Último día que ve el paciente (hoy + N semanas - 1), en hora de Buenos
  // Aires para que server y cliente rendericen lo mismo.
  const [hoy] = useState(() => Date.now());
  const fechaLimiteReserva = new Date(
    hoy + (reservaPublicaSemanas * 7 - 1) * 24 * 60 * 60 * 1000,
  ).toLocaleDateString("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "America/Argentina/Buenos_Aires",
  });

  // El server no conoce `window.location.origin` -- arranca mostrando el
  // dominio de producción (igual en server y cliente, sin mismatch de
  // hidratación) y recién en el cliente, ya montado, lo corrige al origin
  // real (útil para probar el link en local).
  const origin = useSyncExternalStore(
    sinSuscripcion,
    () => window.location.origin,
    () => null
  );

  const publicLink = publicSlug
    ? `${origin ?? "semio360.com"}/directorio/${publicSlug}`
    : null;

  async function handleToggleReservaLugar(lugarId: string, checked: boolean) {
    const previous = reservaPorLugar[lugarId];
    setReservaPorLugar((prev) => ({ ...prev, [lugarId]: checked }));
    setLugarAgendaSaving(lugarId);
    setAgendaPublicaError(null);
    try {
      const response = await fetch(
        `/api/lugares-trabajo/${lugarId}/agenda-publica`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reservaPublicaHabilitada: checked }),
        },
      );
      const data = await response.json();
      if (!response.ok) {
        setReservaPorLugar((prev) => ({ ...prev, [lugarId]: previous }));
        setAgendaPublicaError(data.error ?? "No se pudo guardar el cambio.");
        return;
      }
      // Sin ningún lugar con turnos online, la agenda pública no tiene sentido.
      const quedaAlguno = lugares.some((l) =>
        l.id === lugarId ? checked : (reservaPorLugar[l.id] ?? false),
      );
      if (!checked && !quedaAlguno && reservaPublicaHabilitada) {
        await handleToggleReservaPublica(false);
      }
    } catch {
      setReservaPorLugar((prev) => ({ ...prev, [lugarId]: previous }));
      setAgendaPublicaError("No se pudo conectar con el servidor.");
    } finally {
      setLugarAgendaSaving(null);
    }
  }

  async function handleCopiar(clave: string, link: string, etiqueta: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopiaFallida(null);
      setCopiado(clave);
      setEtiquetaCopiado(etiqueta);
      setTimeout(() => setCopiado((actual) => (actual === clave ? null : actual)), 2500);
    } catch {
      // Portapapeles no disponible (permiso denegado, contexto no seguro,
      // etc.): el link no está a la vista, así que se muestra para copiarlo
      // a mano.
      setCopiado(null);
      setCopiaFallida(link);
    }
  }

  // Copiar + Compartir, solo íconos: el link en sí no se muestra (se ve al
  // pasar el mouse y en el aviso de copiado).
  function accionesLink(
    clave: string,
    link: string,
    etiqueta: string,
    lugarNombre?: string | null,
  ) {
    const recienCopiado = copiado === clave;
    return (
      <div className="flex shrink-0 items-center gap-1">
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          onClick={() => handleCopiar(clave, link, etiqueta)}
          aria-label={`Copiar ${etiqueta}`}
          title={recienCopiado ? "¡Copiado!" : `Copiar ${link}`}
          className={cn(recienCopiado && "text-primary")}
        >
          {recienCopiado ? <Check className="size-4" /> : <Copy className="size-4" />}
        </Button>
        <CompartirAgendaButton
          url={link}
          nombreMedico={nombreMedico}
          lugarNombre={lugarNombre}
          variant="ghost"
          iconOnly
          ariaLabel={`Compartir ${etiqueta}`}
        />
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-5">
      {fueraDelDirectorio && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-destructive"
        >
          <ShieldX className="mt-0.5 size-4 shrink-0" />
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold">Tu perfil fue quitado del directorio</span>
            <span className="text-xs">Motivo: {fueraDelDirectorioMotivo}. La agenda pública queda desactivada.</span>
          </div>
        </div>
      )}
      <SettingsSection title="Agenda pública" icon={CalendarDays}>
        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold">
              Permitir que cualquiera reserve un turno
            </span>
            <p className="max-w-md text-xs text-muted-foreground">
              Los visitantes podrán agendar un turno desde tu link público, sin
              necesidad de contactarte.
            </p>
          </div>
          <Switch
            checked={reservaPublicaHabilitada && !fueraDelDirectorio}
            onCheckedChange={handleToggleReservaPublica}
            disabled={agendaPublicaSaving || fueraDelDirectorio}
          />
        </div>
        {agendaPublicaError && (
          <p className="text-xs text-destructive">{agendaPublicaError}</p>
        )}

        {reservaPublicaHabilitada && sinLugaresConHorarios && (
          <div
            role="alert"
            className="flex flex-wrap items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200"
          >
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />
            <div className="flex min-w-48 flex-1 flex-col gap-0.5">
              <span className="text-sm font-semibold">
                Tu agenda todavía no está disponible
              </span>
              <span className="text-xs">
                Nadie podrá reservar turnos hasta que configures al menos un
                lugar de atención con horarios.
              </span>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => irAConfiguracionTab("practica")}
            >
              Configurar lugares
            </Button>
          </div>
        )}

        {reservaPublicaHabilitada && !sinLugaresConHorarios && (
          <div className="flex flex-col gap-2">
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold">
                {variosLugares ? "Links para compartir" : "Link de tu agenda"}
              </span>
              <p className="text-xs text-muted-foreground">
                {variosLugares
                  ? "Mandale a cada paciente el link del lugar donde lo atendés, así no se confunde de consultorio."
                  : "Compartilo con tus pacientes para que reserven un turno."}
              </p>
            </div>
            <ul className="flex flex-col divide-y divide-border/60 rounded-lg border border-border/60">
              {publicLink && (
                <li className="flex items-center gap-3 px-3 py-2.5">
                  <Layers className="size-4 shrink-0 text-primary" />
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-sm font-medium">
                      {variosLugares ? "Todos los lugares" : "Agenda online"}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {variosLugares
                        ? "Link general · el paciente elige dónde"
                        : "Link general de tu agenda"}
                    </span>
                  </div>
                  {accionesLink(
                    "general",
                    publicLink,
                    variosLugares ? "el link general" : "el link de tu agenda",
                  )}
                  {/* Mismo ancho que un switch, para alinear los íconos. */}
                  {variosLugares && <span aria-hidden className="w-9 shrink-0" />}
                </li>
              )}
              {variosLugares &&
                lugares.map((lugar) => {
                  const habilitado = reservaPorLugar[lugar.id] ?? false;
                  const nombreLugarTxt = nombreLugar(lugar);
                  const linkLugar =
                    publicSlug && lugar.publicSlug
                      ? `${origin ?? "semio360.com"}/directorio/${publicSlug}/${lugar.publicSlug}`
                      : null;
                  return (
                    <li
                      key={lugar.id}
                      className="flex items-center gap-3 px-3 py-2.5"
                    >
                      <MapPin
                        className={cn(
                          "size-4 shrink-0",
                          habilitado ? "text-primary" : "text-muted-foreground",
                        )}
                      />
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span
                          className={cn(
                            "truncate text-sm font-medium",
                            !habilitado && "text-muted-foreground",
                          )}
                        >
                          {nombreLugarTxt}
                        </span>
                        {!habilitado && (
                          <span className="text-xs text-muted-foreground">
                            Sin turnos online
                          </span>
                        )}
                      </div>
                      {habilitado &&
                        linkLugar &&
                        accionesLink(
                          lugar.id,
                          linkLugar,
                          `el link de ${nombreLugarTxt}`,
                          lugar.nombre,
                        )}
                      <Switch
                        checked={habilitado}
                        onCheckedChange={(checked) =>
                          handleToggleReservaLugar(lugar.id, checked)
                        }
                        disabled={lugarAgendaSaving === lugar.id}
                        aria-label={`Turnos online en ${nombreLugarTxt}`}
                      />
                    </li>
                  );
                })}
            </ul>
            <p
              role="status"
              aria-live="polite"
              className={cn(
                "min-h-4 text-xs",
                copiaFallida ? "break-all text-destructive" : "text-primary",
              )}
            >
              {copiaFallida
                ? `No se pudo copiar. Copialo a mano: ${copiaFallida}`
                : copiado
                  ? `Copiaste ${etiquetaCopiado}.`
                  : ""}
            </p>
          </div>
        )}

        {reservaPublicaHabilitada && !sinLugaresConHorarios && (
          <div className="flex flex-col gap-2">
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold">
                Cuánto tiempo hacia adelante se puede reservar
              </span>
              <p className="text-xs text-muted-foreground">
                Los pacientes solo verán turnos libres dentro de este período.
              </p>
            </div>
            <div
              role="group"
              aria-label="Semanas visibles en la agenda pública"
              className="inline-flex w-fit flex-wrap gap-0.5 rounded-lg border border-border bg-muted p-[3px]"
            >
              {RESERVA_PUBLICA_SEMANAS_OPCIONES.map((semanas) => {
                const activo = semanas === reservaPublicaSemanas;
                return (
                  <button
                    key={semanas}
                    type="button"
                    aria-pressed={activo}
                    disabled={agendaPublicaSaving}
                    onClick={() => handleCambiarSemanas(semanas)}
                    className={cn(
                      "rounded-md border px-3 py-1.5 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-default",
                      activo
                        ? "border-border bg-card font-semibold text-foreground shadow"
                        : "border-transparent font-medium text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {semanas === 1 ? "1 semana" : `${semanas} semanas`}
                  </button>
                );
              })}
            </div>
            <p
              className="text-xs text-muted-foreground"
              suppressHydrationWarning
            >
              Hoy podrían reservar hasta el {fechaLimiteReserva}.
            </p>
          </div>
        )}

        {reservaPublicaHabilitada && !sinLugaresConHorarios && (
          <SenaReservaSettings montoConsultaParticular={montoConsultaParticular} initial={initialSena} />
        )}
      </SettingsSection>
    </div>
  );
}
