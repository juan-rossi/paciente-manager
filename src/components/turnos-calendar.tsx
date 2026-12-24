"use client";

import { useEffect, useRef, useState } from "react";
import { es } from "date-fns/locale";
import {
  formatCaption as defaultFormatCaption,
  formatWeekdayName as defaultFormatWeekdayName,
} from "react-day-picker";
import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  Lock,
} from "lucide-react";
import { diaSemanaFromDate, type DiaSemana } from "@/lib/slots";
import { nextDiaConHorario } from "@/lib/dia-nav";
import { agruparPorLugar, bloquesDelDia } from "@/lib/bloques-dia";
import {
  TIME_ZONE,
  dateParamToDateBA,
  formatDateParamBA,
  isSameDayBA,
  startOfDayBA,
} from "@/lib/timezone";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/lib/auth";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { CompartirAgendaButton } from "@/components/compartir-agenda-button";
import { TurnosCanceladosOnline } from "@/components/turnos-cancelados-online";
import type { TurnoCanceladoPorPaciente } from "@/lib/turnos-cancelados-por-pacientes";
import { Card, CardContent } from "@/components/ui/card";
import type { BloqueoDelDia, LugarInfo, Slot } from "@/components/turnos-calendar/types";
import {
  EstadosLeyenda,
  LugarIcon,
  capitalize,
  formatHora,
  lugarNombre,
  tipoLabel,
} from "@/components/turnos-calendar/utils";
import { LugarDayGrid } from "@/components/turnos-calendar/day-grid";
import { useTurnoForm } from "@/components/turnos-calendar/use-turno-form";
import { useSobreturno } from "@/components/turnos-calendar/use-sobreturno";
import { useBloqueo } from "@/components/turnos-calendar/use-bloqueo";
import { TurnoDialogs } from "@/components/turnos-calendar/turno-dialogs";
import { SobreturnoDialog } from "@/components/turnos-calendar/sobreturno-dialog";
import { BloqueoDialogs } from "@/components/turnos-calendar/bloqueo-dialogs";
import type { AvisoPasoTeleconsulta } from "@/lib/recordatorio-mensaje";

type Props = {
  role: UserRole;
  // Identifican de quién son los turnos que se están mostrando -- una
  // asistente puede cambiar de médico y/o de lugar activo sin salir de
  // esta pantalla (ver doctor-switcher.tsx/lugar-switcher.tsx en el
  // header). El efecto más abajo los usa para refetchear sin resetear el
  // día que se está mirando.
  tenantId: string;
  activeLugarId?: string | null;
  // Permiso específico de la relación médico-asistente (ver
  // `DoctorSecretaria.puedeBloquearHorarios`) -- un DOCTOR siempre puede.
  puedeBloquearHorarios: boolean;
  initialDate: string;
  initialSlots: Slot[];
  initialSobreturnos: Slot[];
  initialSinConfigurar: boolean;
  initialDiasConHorario: DiaSemana[];
  // Fechas puntuales fuera de `diasConHorario` (turnos movidos vía "Mover a
  // un día libre") que igual tienen que poder navegarse -- ver
  // get-day-slots.ts.
  initialDiasEspeciales: string[];
  initialSobreturnosHabilitados: boolean;
  initialLugares: LugarInfo[];
  initialBloqueosDelDia: BloqueoDelDia[];
  // Turnos del día que el paciente canceló (registro debajo de la grilla).
  initialCanceladosPorPacientes: TurnoCanceladoPorPaciente[];
  // Nombres de las prepagas con las que trabaja el médico (opciones del
  // desplegable de Obra Social).
  prepagas: string[];
  // Las que no acepta por teleconsulta (aviso en turnos por videollamada).
  prepagasSinTeleconsulta: string[];
  // Link público de reserva para compartir; null si la agenda pública no
  // está habilitada.
  compartir: { url: string; nombreMedico: string; lugarNombre: string | null } | null;
  // Flag TELECONSULTA_HABILITADA: permite volver a presencial un turno que
  // se pasó a teleconsulta, desde el diálogo del turno.
  teleconsultaHabilitada: boolean;
  // Configuración > Teleconsulta del médico: permite pasar turnos
  // presenciales a teleconsulta (además, el lugar del turno tiene que
  // tenerlo habilitado -- `LugarInfo.permiteTeleconsulta`).
  puedePasarATeleconsulta: boolean;
  // Plantilla (Configuración > Mensajería) y cobro del médico para el
  // WhatsApp de "pasó a teleconsulta". null si no puede pasar turnos.
  avisoPasoTeleconsulta: AvisoPasoTeleconsulta | null;
  // Plantilla del recordatorio de teleconsulta y cobro, para ofrecer el
  // WhatsApp al reservar en un lugar de Teleconsulta. null sin ese lugar.
  recordatorioTeleconsulta: AvisoPasoTeleconsulta | null;
};

export function TurnosCalendar({
  role,
  tenantId,
  activeLugarId,
  puedeBloquearHorarios,
  initialDate,
  initialSlots,
  initialSobreturnos,
  initialSinConfigurar,
  initialDiasConHorario,
  initialDiasEspeciales,
  initialSobreturnosHabilitados,
  initialLugares,
  initialBloqueosDelDia,
  initialCanceladosPorPacientes,
  prepagas,
  prepagasSinTeleconsulta,
  compartir,
  teleconsultaHabilitada,
  puedePasarATeleconsulta,
  avisoPasoTeleconsulta,
  recordatorioTeleconsulta,
}: Props) {
  const [selectedDate, setSelectedDate] = useState<Date>(
    () => dateParamToDateBA(initialDate) ?? new Date()
  );
  // Mes que muestra el mini-calendario -- separado de `selectedDate` para
  // que navegar con "Anterior"/"Siguiente" (que puede cruzar de mes) lo
  // siga, sin perder la posición si el usuario lo hojea a mano sin elegir
  // un día (ver `onMonthChange` más abajo).
  const [calendarMonth, setCalendarMonth] = useState<Date>(selectedDate);
  const [slots, setSlots] = useState<Slot[]>(initialSlots);
  const [sobreturnos, setSobreturnos] = useState<Slot[]>(initialSobreturnos);
  const [sinConfigurar, setSinConfigurar] = useState(initialSinConfigurar);
  const [diasConHorario, setDiasConHorario] = useState<DiaSemana[]>(initialDiasConHorario);
  const [diasEspeciales, setDiasEspeciales] = useState<string[]>(initialDiasEspeciales);
  const [sobreturnosHabilitados, setSobreturnosHabilitados] = useState(
    initialSobreturnosHabilitados
  );
  const [lugares, setLugares] = useState<LugarInfo[]>(initialLugares);
  const [bloqueosDelDia, setBloqueosDelDia] = useState<BloqueoDelDia[]>(initialBloqueosDelDia);
  const [canceladosPorPacientes, setCanceladosPorPacientes] = useState<TurnoCanceladoPorPaciente[]>(
    initialCanceladosPorPacientes
  );
  const [loading, setLoading] = useState(false);
  // En mobile arranca colapsado para no ocupar toda la pantalla con el
  // calendario -- en desktop (lg+) siempre se muestra, sin importar este
  // estado (ver el className del contenedor más abajo).
  const [calendarOpen, setCalendarOpen] = useState(false);

  const todayStart = startOfDayBA(new Date());

  async function loadSlots(date: Date) {
    setLoading(true);
    try {
      const response = await fetch(`/api/turnos?date=${formatDateParamBA(date)}`);
      const data = await response.json();
      setSlots(data.slots ?? []);
      setSobreturnos(data.sobreturnos ?? []);
      setSinConfigurar(Boolean(data.sinConfigurar));
      setDiasConHorario(data.diasConHorario ?? []);
      setDiasEspeciales(data.diasEspeciales ?? []);
      setSobreturnosHabilitados(Boolean(data.sobreturnosHabilitados));
      setLugares(data.lugares ?? []);
      setBloqueosDelDia(data.bloqueosDelDia ?? []);
      setCanceladosPorPacientes(data.canceladosPorPacientes ?? []);
    } finally {
      setLoading(false);
    }
  }

  // Cambiar de médico o de lugar activo (asistente) no debe hacer perder
  // el día que se está mirando -- solo hay que traer de nuevo los turnos de
  // ESE día, pero para el nuevo médico/lugar. `selectedDateRef` evita que
  // este efecto dependa de `selectedDate` (que ya se refetchea solo al
  // navegar de día) y solo dispare ante un cambio real de médico/lugar.
  const selectedDateRef = useRef(selectedDate);
  useEffect(() => {
    selectedDateRef.current = selectedDate;
  });
  // Se compara contra el médico/lugar anterior en vez de "saltear el primer
  // render": en desarrollo React corre los efectos dos veces al montar, y con
  // una bandera la segunda corrida refetcheaba el día recién traído por el
  // servidor (la grilla aparecía, se ocultaba con "Cargando..." y volvía).
  const tenantLugarAnterior = useRef({ tenantId, activeLugarId });
  useEffect(() => {
    const anterior = tenantLugarAnterior.current;
    if (anterior.tenantId === tenantId && anterior.activeLugarId === activeLugarId) return;
    tenantLugarAnterior.current = { tenantId, activeLugarId };
    loadSlots(selectedDateRef.current);
  }, [tenantId, activeLugarId]);

  async function handleSelectDate(date: Date | undefined) {
    if (!date) return;
    setSelectedDate(date);
    setCalendarMonth(date);
    await loadSlots(date);
  }

  const lugaresPorId = new Map(lugares.map((l) => [l.id, l]));
  const grupos = agruparPorLugar(slots, sobreturnos);
  const bloques = bloquesDelDia(grupos);
  // Se muestra el encabezado de cada tarjeta apenas el médico tiene más de
  // una práctica configurada -- aunque ese día en particular solo una tenga
  // horarios cargados -- para que quede claro a qué lugar corresponde sin
  // tener que ir día por día hasta encontrar uno con dos. El caso común (un
  // solo lugar, o ninguno todavía asignado) se sigue viendo exactamente
  // igual que antes de esta feature.
  const mostrarEncabezadosPorLugar = lugares.length > 1;

  const turnoForm = useTurnoForm({ selectedDate, loadSlots });
  const { openBooking, openEdit } = turnoForm;
  const sobreturno = useSobreturno({ bloques, selectedDate, loadSlots });
  const { openSobreturnoDialog } = sobreturno;
  const bloqueo = useBloqueo({ role, bloques, selectedDate, loadSlots });
  const { openBloqueoDialog, requestUnblock } = bloqueo;

  const today = new Date();
  const isToday = isSameDayBA(selectedDate, today);
  const isPastDay = selectedDate < todayStart;

  return (
    <div className="flex flex-1 min-h-0 flex-col gap-4">
      <div className="flex flex-1 min-h-0 flex-col gap-6 lg:flex-row">
        <div className="flex flex-col gap-3 lg:self-start">
          <Card>
            <CardContent className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setCalendarOpen((open) => !open)}
                className="flex items-center justify-between gap-2 text-sm font-medium lg:hidden"
              >
                <span className="flex items-center gap-2">
                  <CalendarDays className="size-4" />
                  {capitalize(
                    selectedDate.toLocaleDateString("es-AR", {
                      month: "long",
                      year: "numeric",
                      timeZone: TIME_ZONE,
                    })
                  )}
                </span>
                <ChevronDown
                  className={cn("size-4 transition-transform", calendarOpen && "rotate-180")}
                />
              </button>
              <div
                className={cn(
                  "justify-center lg:flex",
                  calendarOpen ? "flex" : "hidden"
                )}
              >
                {/* `timeZone`: los días se arman en hora de Argentina también al
                    renderizar en el servidor (Vercel corre en UTC). Sin esto el
                    HTML del servidor traía los días corridos uno (un médico que
                    atiende los lunes veía habilitados los martes) y React no
                    corrige el atributo `disabled` al hidratar. */}
                <Calendar
                  mode="single"
                  timeZone={TIME_ZONE}
                  locale={es}
                  formatters={{
                    formatCaption: (month, options) =>
                      capitalize(defaultFormatCaption(month, options)),
                    formatWeekdayName: (weekday, options) =>
                      capitalize(defaultFormatWeekdayName(weekday, options)),
                  }}
                  selected={selectedDate}
                  onSelect={handleSelectDate}
                  month={calendarMonth}
                  onMonthChange={setCalendarMonth}
                  disabled={(date) =>
                    !diasConHorario.includes(diaSemanaFromDate(date)) &&
                    !diasEspeciales.includes(formatDateParamBA(date))
                  }
                  modifiers={{ past: (date) => date < todayStart }}
                  modifiersClassNames={{ past: "text-muted-foreground opacity-50" }}
                />
              </div>
            </CardContent>
          </Card>
          <div className="grid grid-cols-5 gap-2 lg:flex lg:flex-col lg:gap-3">
            {sobreturnosHabilitados && (
              <Button
                type="button"
                className={cn(
                  sobreturnosHabilitados && puedeBloquearHorarios ? "col-span-3" : "col-span-5",
                  "lg:w-full"
                )}
                disabled={isPastDay || bloques.length === 0}
                onClick={openSobreturnoDialog}
              >
                + Sobreturno
              </Button>
            )}
            {puedeBloquearHorarios && (
              <Button
                type="button"
                variant="outline"
                className={cn(
                  sobreturnosHabilitados && puedeBloquearHorarios ? "col-span-2" : "col-span-5",
                  "lg:w-full bg-card shadow-sm"
                )}
                disabled={isPastDay || bloques.length === 0}
                onClick={openBloqueoDialog}
              >
                <Lock className="size-4" />
                Bloquear<span className="hidden lg:inline"> horarios</span>
              </Button>
            )}
            {compartir && (
              <CompartirAgendaButton
                {...compartir}
                size="default"
                className="col-span-5 bg-card shadow-sm lg:w-full"
              />
            )}
          </div>
        </div>

        <div className="flex flex-1 min-h-0 flex-col gap-3">
          <div className="flex shrink-0 items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shadow-sm"
              onClick={() =>
                handleSelectDate(nextDiaConHorario(selectedDate, -1, diasConHorario, diasEspeciales))
              }
            >
              <ChevronLeft className="size-4" />
              <span className="hidden sm:inline">Anterior</span>
            </Button>
            <h2 className="min-w-0 flex-1 truncate text-center text-xs font-semibold sm:text-lg">
              {capitalize(
                selectedDate.toLocaleDateString("es-AR", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })
              )}
            </h2>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shadow-sm"
              onClick={() =>
                handleSelectDate(nextDiaConHorario(selectedDate, 1, diasConHorario, diasEspeciales))
              }
            >
              <span className="hidden sm:inline">Siguiente</span>
              <ChevronRight className="size-4" />
            </Button>
          </div>

          {(() => {
            // Con más de una práctica configurada, cada lugar ya es su
            // propia tarjeta con su propio borde -- envolverlas además en
            // la caja blanca de siempre era una caja dentro de otra caja,
            // de más. Sin esa envoltura, quedan directamente apoyadas
            // sobre el fondo de la página (igual que en el mockup
            // aprobado). Con un solo lugar (el caso común) se mantiene la
            // caja blanca de toda la vida, sin cambios.
            const contenido = (
              <>
                {loading && (
                  <div
                    role="status"
                    className={cn(
                      "flex min-h-64 flex-1 flex-col items-center justify-center gap-3.5",
                      mostrarEncabezadosPorLugar && "rounded-xl border border-border bg-card shadow-sm"
                    )}
                  >
                    <LoaderCircle className="size-8 animate-spin text-primary" aria-hidden="true" />
                    <div className="flex flex-col items-center gap-1">
                      <span className="text-[15px] font-semibold text-foreground">Cargando turnos</span>
                      <span className="text-sm text-muted-foreground">
                        {capitalize(
                          selectedDate.toLocaleDateString("es-AR", {
                            weekday: "long",
                            day: "numeric",
                            month: "long",
                            timeZone: TIME_ZONE,
                          })
                        ).replace(",", "")}
                      </span>
                    </div>
                  </div>
                )}

                {!loading && sinConfigurar && (
                  <SinHorarioAviso
                    titulo="Todavía no definiste tus horarios"
                    tituloAsistente="El médico todavía no definió sus horarios"
                    puedeConfigurar={role === "DOCTOR"}
                  />
                )}

                {!loading && !sinConfigurar && slots.length === 0 && sobreturnos.length === 0 && (
                  <SinHorarioAviso
                    titulo={`No atendés los ${diaPlural(selectedDate)}`}
                    tituloAsistente={`El médico no atiende los ${diaPlural(selectedDate)}`}
                    puedeConfigurar={role === "DOCTOR"}
                  />
                )}

                {!loading && (slots.length > 0 || sobreturnos.length > 0) && (
                  <div className="flex flex-1 min-h-0 flex-col gap-5">
                    {grupos.map((grupo) => {
                      const lugar = lugaresPorId.get(grupo.lugarId);
                      const todosLosItems = [...grupo.slots, ...grupo.sobreturnos];
                      const primerInicio = todosLosItems.reduce(
                        (min, s) => (s.inicio < min ? s.inicio : min),
                        todosLosItems[0]?.inicio ?? ""
                      );
                      const ultimoFin = todosLosItems.reduce(
                        (max, s) => (s.fin > max ? s.fin : max),
                        todosLosItems[0]?.fin ?? ""
                      );

                      return (
                        <div
                          key={grupo.lugarId}
                          className={cn(
                            "flex min-h-0 flex-col",
                            mostrarEncabezadosPorLugar
                              ? "flex-none overflow-hidden rounded-xl border border-border bg-card"
                              : "flex-1"
                          )}
                        >
                          {mostrarEncabezadosPorLugar && (
                            <div className="flex shrink-0 items-center gap-2 border-b border-border bg-muted/40 px-3 py-2">
                              <LugarIcon tipo={lugar?.tipo} />
                              <span className="text-sm font-semibold text-foreground">
                                {lugarNombre(lugar)}
                              </span>
                              {lugar && (
                                <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">
                                  {tipoLabel(lugar.tipo)}
                                </span>
                              )}
                              <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                                {formatHora(primerInicio)} – {formatHora(ultimoFin)}
                              </span>
                            </div>
                          )}
                          <div
                            className={cn(
                              "flex flex-1 min-h-0 flex-col",
                              mostrarEncabezadosPorLugar && "px-2 pt-4 pb-3 lg:px-(--card-spacing)"
                            )}
                          >
                            <LugarDayGrid
                              slots={grupo.slots}
                              sobreturnos={grupo.sobreturnos}
                              role={role}
                              isPastDay={isPastDay}
                              isToday={isToday}
                              onOpenEdit={openEdit}
                              onOpenBooking={openBooking}
                              onUnblock={(bloqueoId, lugarId, rango, rangoInicio, rangoFin) =>
                                requestUnblock(
                                  bloqueoId,
                                  `${lugarNombre(lugaresPorId.get(lugarId))} · ${rango}`,
                                  lugarId,
                                  rangoInicio,
                                  rangoFin
                                )
                              }
                              puedeBloquearHorarios={puedeBloquearHorarios}
                            />
                          </div>
                        </div>
                      );
                    })}
                    <EstadosLeyenda />
                  </div>
                )}
              </>
            );

            return mostrarEncabezadosPorLugar ? (
              <div className="flex flex-1 min-h-0 flex-col">{contenido}</div>
            ) : (
              <Card className="-mx-4 flex-1 min-h-0 rounded-none border-0 bg-card py-0 shadow-none lg:mx-0 lg:rounded-xl lg:border lg:border-border lg:py-(--card-spacing) lg:shadow-sm">
                <CardContent className="flex flex-1 min-h-0 flex-col px-2 pt-2 lg:px-(--card-spacing) lg:pt-3">
                  {contenido}
                </CardContent>
              </Card>
            );
          })()}
        </div>
      </div>

      {!loading && <TurnosCanceladosOnline turnos={canceladosPorPacientes} />}

      <TurnoDialogs
        state={turnoForm}
        selectedDate={selectedDate}
        prepagas={prepagas}
        prepagasSinTeleconsulta={prepagasSinTeleconsulta}
        lugarTipo={turnoForm.formSlot ? lugaresPorId.get(turnoForm.formSlot.lugarId)?.tipo : undefined}
        esMedico={role === "DOCTOR"}
        teleconsultaHabilitada={teleconsultaHabilitada}
        puedePasarATeleconsulta={
          puedePasarATeleconsulta &&
          !!turnoForm.formSlot &&
          !!lugaresPorId.get(turnoForm.formSlot.lugarId)?.permiteTeleconsulta
        }
        avisoPasoTeleconsulta={avisoPasoTeleconsulta}
        recordatorioTeleconsulta={recordatorioTeleconsulta}
      />

      <SobreturnoDialog
        state={sobreturno}
        selectedDate={selectedDate}
        prepagas={prepagas}
        prepagasSinTeleconsulta={prepagasSinTeleconsulta}
        bloques={bloques}
        lugaresPorId={lugaresPorId}
      />

      <BloqueoDialogs
        state={bloqueo}
        role={role}
        selectedDate={selectedDate}
        bloques={bloques}
        lugaresPorId={lugaresPorId}
        bloqueosDelDia={bloqueosDelDia}
      />
    </div>
  );
}

// "miércoles" / "sábados": el día de la semana en plural, para "No atendés los …".
function diaPlural(date: Date) {
  const dia = date.toLocaleDateString("es-AR", { weekday: "long", timeZone: TIME_ZONE });
  return dia.endsWith("s") ? dia : `${dia}s`;
}

// Día sin horario: lleva a Mi práctica a definirlo. La asistente no puede
// configurar prácticas, así que a ella solo se le explica por qué no hay turnos.
function SinHorarioAviso({
  titulo,
  tituloAsistente,
  puedeConfigurar,
}: {
  titulo: string;
  tituloAsistente: string;
  puedeConfigurar: boolean;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-card px-6 py-8 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-primary/10">
        <CalendarClock className="size-6 text-primary" aria-hidden="true" />
      </div>
      <div className="flex flex-col items-center gap-1">
        <p className="text-base font-semibold">{puedeConfigurar ? titulo : tituloAsistente}</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          {puedeConfigurar
            ? "Definí en Mi práctica los días y horarios en que atendés para empezar a recibir turnos este día."
            : "Por eso no se pueden agendar turnos este día."}
        </p>
      </div>
      {puedeConfigurar && (
        <Button
          size="sm"
          className="mt-1"
          nativeButton={false}
          render={<Link href="/configuracion?tab=practica" />}
        >
          Configurar horarios
          <ArrowRight className="size-4" />
        </Button>
      )}
    </div>
  );
}
