import Link from "next/link";
import { textoPlano } from "@/lib/evolucion-formato";
import type { ComponentType, ReactNode } from "react";
import {
  AlertTriangle,
  Camera,
  Apple,
  ClipboardCheck,
  FileText,
  History,
  MessageCircle,
  MessageSquareText,
  NotebookPen,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
} from "lucide-react";
import type { Prisma } from "@/generated/prisma/client";
import { cn } from "@/lib/utils";
import { TIME_ZONE } from "@/lib/timezone";
import { Button } from "@/components/ui/button";
import { BreadcrumbTitle } from "@/components/breadcrumb";
import { FormSection } from "@/components/patient-form/fields";
import {
  ANTECEDENTE_LABELS,
  ETIQUETAS_KINESIOLOGIA,
  ETIQUETAS_PSICOLOGIA,
  etiquetasHistoriaClinica,
  alertasClinicas,
  esAntecedenteCritico,
  datosEvaluacionNutricional,
  datosGinecoObstetricos,
  esSaludMental,
  ETIQUETAS_NUTRICION,
  ETIQUETAS_GINECOLOGIA,
  ASISTENCIA_LABELS,
  MODALIDAD_LABELS,
  RIESGO_LABELS,
  riesgoDestacado,
  usaSesiones,
  vocabularioEvolucion,
} from "@/components/patient-form/constants";
import {
  edadLegible,
  esMenorDeEdad,
  camposSesionFromApi,
  formatFechaCorta,
} from "@/components/patient-form/utils";
import { DictadoCompleto } from "@/components/patient-form/dictado-completo";
import type { EvolucionValue, PatientFormValues } from "@/components/patient-form/types";
import { EvolucionManager } from "@/components/evolucion-manager";
import { ControlesManager } from "@/components/controles/controles-manager";
import { FotosConsultaInicial } from "@/components/fotos/fotos-consulta-inicial";
import type { FotoValue } from "@/lib/foto-clinica";
import { EstudiosPaciente } from "@/components/estudios/estudios-paciente";
import { FotosPaciente } from "@/components/fotos/fotos-paciente";
import type { EstudioValue } from "@/lib/estudio-clinico";
import { CAMPO_CONTROL_INFO, CAMPOS_CONTROL, controlFromDb, indicadoresPara } from "@/lib/controles";
import { ConsentimientoManager, type ConsentimientoValue } from "@/components/consentimiento-manager";
import { plantillasConsentimiento } from "@/lib/consentimiento-plantillas";
import type { Especialidad, GrupoEspecialidad } from "@/lib/especialidad";
import { usaProcedimientos } from "@/lib/especialidad";
import { describirProcedimiento, procedimientosDesdeDb } from "@/lib/procedimientos";
import { AlertasClinicas } from "@/components/alertas-clinicas";
import { DeletePatientButton } from "@/components/delete-patient-button";
import { PatientTurnoDiffSection } from "@/components/patient-turno-diff-section";
import type { TurnoDiff } from "@/lib/patient-turno-diff";
import { describirDatosOdontograma } from "@/lib/odontograma";
import { AuditHistoryList } from "@/components/audit-history-list";
import {
  OdontogramaResumen,
  type OdontogramaResumenProps,
} from "@/components/odontograma/odontograma-resumen";
import { OdontogramaVisitas } from "@/components/odontograma/odontograma-visitas";
import { Presupuestos, type PresupuestosProps } from "@/components/odontograma/presupuestos";
import { TeleconsultaAhora } from "@/components/teleconsulta/teleconsulta-ahora";
import { FichaTabs, IrAPestana, type FichaTab } from "@/components/ficha-tabs";
import { BotonEditarFicha } from "@/components/editar-ficha";
import { buildWhatsAppHref } from "@/lib/recordatorio-mensaje";
import { datosTabaquismo } from "@/lib/tabaquismo";
import { describirChequeoPreventivo, usaChequeoPreventivo } from "@/lib/chequeo-preventivo";
import { ChequeoPreventivoResumen } from "@/components/chequeo-preventivo-resumen";

type PatientWithRelations = Prisma.PatientGetPayload<{
  include: { antecedentes: true; evoluciones: true; controles: true; consentimientos: true };
}>;

type AuditEntry = Prisma.AuditLogGetPayload<{
  include: { actor: { select: { nombre: true; apellido: true } } };
}>;

// Ley 26.529 art. 13: texto legible para cada entrada del historial de
// auditoría (quién hizo qué). Ver prisma/schema.prisma (modelo AuditLog).
const AUDIT_LABELS: Record<string, string> = {
  CREAR_PACIENTE: "creó la ficha del paciente",
  MODIFICAR_PACIENTE: "modificó los datos del paciente",
  ELIMINAR_PACIENTE: "eliminó al paciente",
  RESTAURAR_PACIENTE: "restauró al paciente",
  CREAR_EVOLUCION: "agregó una evolución clínica",
  MODIFICAR_EVOLUCION: "modificó una evolución clínica",
  ELIMINAR_EVOLUCION: "eliminó una evolución clínica",
  RESTAURAR_EVOLUCION: "restauró una evolución clínica",
  CREAR_CONTROL: "registró un control",
  CREAR_FOTO: "agregó una foto clínica",
  ELIMINAR_FOTO: "eliminó una foto clínica",
  CREAR_ESTUDIO: "adjuntó un estudio",
  ELIMINAR_ESTUDIO: "eliminó un estudio adjunto",
  MODIFICAR_CONTROL: "modificó un control",
  ELIMINAR_CONTROL: "eliminó un control",
  EXPORTAR_PACIENTE: "generó una copia de la historia clínica",
  CREAR_CONSENTIMIENTO: "registró un consentimiento informado",
  MODIFICAR_CONSENTIMIENTO: "revocó un consentimiento informado",
  ELIMINAR_CONSENTIMIENTO: "eliminó un consentimiento informado",
  RESTAURAR_CONSENTIMIENTO: "restauró un consentimiento informado",
  EXPORTAR_CONSENTIMIENTO: "imprimió el consentimiento informado para su firma",
  CREAR_ODONTOGRAMA: "registró un odontograma",
  MODIFICAR_ODONTOGRAMA: "modificó un odontograma",
  ELIMINAR_ODONTOGRAMA: "eliminó un odontograma",
  CREAR_PRACTICA_ODONTOLOGICA: "registró una práctica odontológica",
  ELIMINAR_PRACTICA_ODONTOLOGICA: "eliminó una práctica odontológica",
  CREAR_PRESUPUESTO: "armó un presupuesto",
  MODIFICAR_PRESUPUESTO: "cambió el estado de un presupuesto",
  ELIMINAR_PRESUPUESTO: "eliminó un presupuesto",
  EXPORTAR_PRESUPUESTO: "imprimió un presupuesto",
};

// Ícono y color de cada entrada del historial según la acción.
const AUDIT_ESTILOS: Record<string, { icon: ComponentType<{ className?: string }>; clase: string }> = {
  CREAR: { icon: Plus, clase: "bg-primary/10 text-primary" },
  MODIFICAR: { icon: Pencil, clase: "bg-amber-500/10 text-amber-700 dark:text-amber-400" },
  ELIMINAR: { icon: Trash2, clase: "bg-destructive/10 text-destructive" },
  RESTAURAR: { icon: RotateCcw, clase: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" },
  EXPORTAR: { icon: Printer, clase: "bg-muted text-muted-foreground" },
};
const AUDIT_ESTILO_DEFAULT = { icon: History, clase: "bg-muted text-muted-foreground" };

// Los timestamps de auditoría son instantes reales (no fechas de calendario
// puras) -- hay que fijar el huso horario explícitamente, porque en
// producción (Vercel) el proceso corre en UTC, no en horario de Argentina.
function formatAuditFecha(fecha: Date): string {
  const dia = fecha.toLocaleDateString("es-AR", { timeZone: TIME_ZONE });
  const hora = fecha.toLocaleTimeString("es-AR", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return `${dia}, ${hora} hs`;
}

// Etiquetas para los campos que más comúnmente aparecen en `detalleAnterior`
// (ver src/lib/audit-log.ts). Para cualquier otro campo, se humaniza el
// nombre camelCase como fallback razonable en vez de mantener acá un mapa
// de los ~70 campos posibles del paciente.
const CAMPO_LABELS: Record<string, string> = {
  nombreYApellido: "Nombre y Apellido",
  fechaNacimiento: "Fecha de nacimiento",
  nroDocumento: "DNI",
  domicilio: "Domicilio",
  telefono: "Teléfono",
  obraSocial: "Obra Social",
  obraSocialNro: "Nro Obra Social",
  motivoConsulta: "Motivo de Consulta",
  antecedentesEnfermedad: "Antecedentes de la enfermedad actual",
  antecedentesEnfermedadDictado: "Dictado de antecedentes de la enfermedad actual",
  diagnosticoPresuntivo: "Diagnóstico Presuntivo",
  metodosComplementarios: "Métodos Complementarios",
  tratamiento: "Tratamiento",
  ...ETIQUETAS_PSICOLOGIA,
  ...ETIQUETAS_GINECOLOGIA,
  kinDiagnosticoMedico: ETIQUETAS_KINESIOLOGIA.diagnosticoMedico,
  kinSesionesIndicadas: ETIQUETAS_KINESIOLOGIA.sesionesIndicadas,
  ...Object.fromEntries(CAMPOS_CONTROL.map((c) => [c, CAMPO_CONTROL_INFO[c].label])),
  fecha: "Fecha",
  contenido: "Contenido",
  contenidoDictado: "Dictado",
  asistencia: "Asistencia",
  modalidad: "Modalidad",
  riesgo: "Riesgo",
  notasPrivadas: "Notas privadas",
  procedimientos: "Procedimientos realizados",
  revocadoEn: "Fecha de revocación",
  revocadoMotivo: "Motivo de revocación",
  datos: "Piezas que cambiaron (estado anterior)",
  antecedentes: "Antecedentes que cambiaron (estado anterior)",
  chequeoPreventivo: "Chequeo preventivo",
  nota: "Nota",
};

function humanizarCampo(campo: string): string {
  if (CAMPO_LABELS[campo]) return CAMPO_LABELS[campo];
  const espaciado = campo.replace(/([A-Z])/g, " $1");
  return espaciado.charAt(0).toUpperCase() + espaciado.slice(1);
}

function formatDetalleValor(entidad: string, campo: string, value: unknown): string {
  if (entidad === "ODONTOGRAMA" && campo === "datos") return describirDatosOdontograma(value);
  if (entidad === "ODONTOGRAMA" && campo === "tipo") {
    if (value === "INICIAL") return "Inicial";
    if (value === "CONTROL") return "Control";
  }
  if (value === null || value === undefined || value === "") return "—";
  if (entidad === "PACIENTE" && campo === "chequeoPreventivo") return describirChequeoPreventivo(value);
  if (entidad === "EVOLUCION" && campo === "procedimientos") {
    const lista = procedimientosDesdeDb(value);
    return lista.length > 0 ? lista.map(describirProcedimiento).join("; ") : "—";
  }
  if (entidad === "EVOLUCION" && typeof value === "string") {
    const etiqueta =
      (campo === "asistencia" && ASISTENCIA_LABELS.get(value)) ||
      (campo === "modalidad" && MODALIDAD_LABELS.get(value)) ||
      (campo === "riesgo" && RIESGO_LABELS.get(value));
    if (etiqueta) return etiqueta;
    // El historial muestra el texto, no las marcas de formato.
    if (campo === "contenido") return textoPlano(value);
  }
  if (typeof value === "boolean") return value ? "Sí" : "No";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    const fecha = new Date(value);
    if (!Number.isNaN(fecha.getTime())) {
      return fecha.toLocaleDateString("es-AR", { timeZone: "UTC" });
    }
  }
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

// Un campo de texto libre de la ficha (motivo de consulta, diagnóstico...).
// No pinta nada si está vacío.
function Bloque({
  label,
  value,
  children,
}: {
  label: string;
  value: string | null;
  children?: ReactNode;
}) {
  if (!value?.trim()) return null;
  return (
    <div className="col-span-full flex flex-col gap-1">
      <span className="text-xs font-bold text-foreground">{label}</span>
      <p className="whitespace-pre-wrap text-sm">{value}</p>
      {children}
    </div>
  );
}

function InfoField({
  label,
  value,
  className,
}: {
  label: string;
  value: string | null;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <span className="text-xs font-bold text-foreground">{label}</span>
      <span className="text-sm">{value && value.trim() ? value : "—"}</span>
    </div>
  );
}

export function PatientSummary({
  patient,
  diffs = [],
  patientValues,
  auditEntries = [],
  transcripcionHabilitada = false,
  resumirEvolucionesAlTerminar = false,
  evolucionHabilitada = true,
  odontograma = null,
  presupuestos = null,
  fotos = null,
  estudios = [],
  grupo = "MEDICA",
  especialidad = null,
  teleconsultaAhora = false,
  tabInicial,
  enSala = false,
}: {
  patient: PatientWithRelations;
  diffs?: TurnoDiff[];
  patientValues?: PatientFormValues;
  auditEntries?: AuditEntry[];
  transcripcionHabilitada?: boolean;
  resumirEvolucionesAlTerminar?: boolean;
  // false para odontólogos (ver esOdontologica()): no usan evolución clínica.
  evolucionHabilitada?: boolean;
  // Solo odontólogos: última visita del odontograma. Cambia la disposición de
  // la ficha (columna lateral de datos clínicos + odontograma; consentimientos
  // y auditoría plegados).
  odontograma?: OdontogramaResumenProps | null;
  // Solo odontólogos: presupuestos del plan de tratamiento.
  presupuestos?: PresupuestosProps | null;
  // Dermatología: fotos clínicas (null = la especialidad no las usa).
  fotos?: FotoValue[] | null;
  // Estudios adjuntos (PDF o imagen), sueltos o de una evolución.
  estudios?: EstudioValue[];
  // Grupo de la especialidad (ver grupoEspecialidad()): otros nombres y
  // campos propios en consulta inicial, antecedentes y diagnóstico.
  grupo?: GrupoEspecialidad;
  // Afina los controles del grupo médico (ver indicadoresPara()).
  especialidad?: Especialidad | null;
  // Botón "Videollamada ahora" (ver `lugarParaTeleconsultaAhora`).
  teleconsultaAhora?: boolean;
  // Pestaña abierta al entrar (`?tab=evolucion`); solo en la ficha general.
  tabInicial?: string;
  // Dentro de la sala de la teleconsulta: sin el encabezado de la página
  // (la sala tiene el suyo) y sin links que salgan de la sala.
  enSala?: boolean;
}) {
  const saludMental = esSaludMental(grupo);
  const sesiones = usaSesiones(grupo);
  const etiquetas = etiquetasHistoriaClinica(grupo);
  // Antecedentes que cambian la atención (odontología, pediatría), arriba de
  // todo.
  const alertas = alertasClinicas(grupo, patient.antecedentes);
  const hay = (value: string | null) => Boolean(value?.trim());
  const edad = edadLegible(patient.fechaNacimiento?.toISOString() ?? "");
  const antecedentesPositivos = patient.antecedentes.filter((a) => a.respuesta);
  const tieneConsultaInicial = [
    patient.motivoConsulta,
    patient.antecedentesEnfermedad,
    patient.derivadoPor,
    patient.kinDiagnosticoMedico,
    patient.kinSesionesIndicadas,
    patient.expectativasTratamiento,
    patient.encuadre,
  ].some(hay);
  const tieneHistoriaPersonal = hay(patient.grupoFamiliar) || hay(patient.historiaVital);
  const evaluacionNutricional =
    grupo === "NUTRICION"
      ? datosEvaluacionNutricional(
          patient,
          esMenorDeEdad(patient.fechaNacimiento?.toISOString().slice(0, 10) ?? "")
        )
      : [];
  const tieneEvaluacionNutricional =
    evaluacionNutricional.length > 0 || hay(patient.habitosAlimentarios) || hay(patient.recordatorio24h);
  const tabaquismo = datosTabaquismo(patient);
  const ginecoObstetricos = datosGinecoObstetricos(
    patient,
    patient.antecedentes.some((a) => a.tipo === "EMBARAZO" && a.respuesta)
  );
  const tieneDiagnostico = [
    patient.diagnosticoPresuntivo,
    patient.enfoqueTerapeutico,
    patient.metodosComplementarios,
    patient.tratamiento,
  ].some(hay);

  const evolucionValues: EvolucionValue[] = patient.evoluciones.map((e) => ({
    id: e.id,
    fecha: e.fecha.toISOString().slice(0, 10),
    contenido: e.contenido,
    contenidoDictado: e.contenidoDictado,
    ...camposSesionFromApi(e),
  }));

  // Salud mental: el último riesgo registrado manda (si la evolución
  // siguiente lo bajó, deja de alertar). Moderado o alto se avisa arriba de
  // todo.
  const ultimoRiesgo = saludMental
    ? evolucionValues
        .filter((e) => e.riesgo)
        .sort((a, b) => a.fecha.localeCompare(b.fecha))
        .at(-1)
    : undefined;
  const alertaRiesgo = ultimoRiesgo && riesgoDestacado(ultimoRiesgo.riesgo) && (
    <div
      role="alert"
      className={cn(
        "flex items-center gap-3 rounded-xl border px-4 py-3 text-sm",
        ultimoRiesgo.riesgo === "ALTO"
          ? "border-destructive/40 bg-destructive/10 text-destructive"
          : "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300"
      )}
    >
      <AlertTriangle className="size-4 shrink-0" />
      <span>
        <strong>{RIESGO_LABELS.get(ultimoRiesgo.riesgo!)}</strong> registrado en {sesiones ? "la sesión" : "la consulta"} del{" "}
        {formatFechaCorta(ultimoRiesgo.fecha)}.
      </span>
    </div>
  );

  const consentimientoValues: ConsentimientoValue[] = patient.consentimientos.map((c) => ({
    id: c.id,
    procedimiento: c.procedimiento,
    riesgosBeneficios: c.riesgosBeneficios,
    alternativas: c.alternativas,
    tipo: c.tipo,
    estado: c.estado,
    fecha: c.fecha.toISOString().slice(0, 10),
    revocadoEn: c.revocadoEn ? c.revocadoEn.toISOString() : null,
    revocadoMotivo: c.revocadoMotivo,
    deletedAt: c.deletedAt ? c.deletedAt.toISOString() : null,
  }));

  const consentimientosActivos = patient.consentimientos.filter((c) => !c.deletedAt).length;

  const encabezado = (
    <div className="sticky top-0 z-20 -mx-4 -mt-6 flex flex-col gap-4 bg-background px-4 py-3 sm:flex-row sm:items-center sm:justify-between print:static">
      <BreadcrumbTitle items={[{ label: "Pacientes", href: "/dashboard" }]} title={patient.nombreYApellido} />
      <div className="flex flex-wrap items-center gap-2">
        {/* En mobile, eliminar va al final: es la acción menos usada. */}
        <div className="order-last flex sm:order-first">
          <DeletePatientButton patientId={patient.id} patientName={patient.nombreYApellido} />
        </div>
        <Button
          variant="outline"
          nativeButton={false}
          className="hidden sm:inline-flex"
          render={<Link href={`/patients/${patient.id}/historia-clinica`} target="_blank" />}
        >
          <FileText className="size-4" />
          Copia para el paciente
        </Button>
        <Button
          variant={teleconsultaAhora ? "outline" : "default"}
          nativeButton={false}
          render={<Link href={`/patients/${patient.id}/edit`} />}
        >
          <Pencil className="size-4" />
          Editar
        </Button>
        {teleconsultaAhora && (
          <TeleconsultaAhora
            variante="ficha"
            paciente={{ id: patient.id, nombreYApellido: patient.nombreYApellido, telefono: patient.telefono }}
          />
        )}
      </div>
    </div>
  );

  // Menores de edad: adulto responsable (ver datos-personales-tab.tsx).
  const responsable = patient.responsableNombre?.trim()
    ? `${patient.responsableNombre}${patient.responsableVinculo ? ` (${patient.responsableVinculo})` : ""}`
    : null;

  // Fecha de calendario pura: se guarda a medianoche UTC.
  const fechaNacimiento = patient.fechaNacimiento?.toLocaleDateString("es-AR", { timeZone: "UTC" }) ?? null;

  // Los críticos del grupo (los de las alertas) primero y en ámbar; el
  // detalle (medicación, desde cuándo) en el tooltip.
  const antecedentesOrdenados = [...antecedentesPositivos].sort(
    (a, b) => Number(esAntecedenteCritico(grupo, b.tipo)) - Number(esAntecedenteCritico(grupo, a.tipo))
  );

  // Datos del paciente en una grilla: cada dato en su celda, rótulo arriba y
  // valor abajo, siempre en el mismo lugar. Desde sm, una sola fila; en mobile,
  // 2 columnas (si quedan impares, la última ocupa el ancho). Las líneas entre
  // celdas son el fondo del contenedor asomando por el gap de 1px.
  const franjaPaciente = (
    <div className="overflow-hidden rounded-xl border border-border/60 bg-card">
      <dl
        className={cn(
          "grid grid-cols-2 gap-px bg-border/60 [&>*:last-child:nth-child(odd)]:col-span-2",
          // En la sala la ficha ocupa la mitad de la pantalla: las columnas
          // siguen el ancho del panel (container queries), no el de la ventana.
          enSala
            ? "@2xl:auto-cols-fr @2xl:grid-flow-col @2xl:grid-cols-none @2xl:[&>*:last-child:nth-child(odd)]:col-span-1"
            : "sm:auto-cols-fr sm:grid-flow-col sm:grid-cols-none sm:[&>*:last-child:nth-child(odd)]:col-span-1"
        )}
      >
        <DatoFranja label="Edad" value={edad || null} detalle={fechaNacimiento} />
        <DatoFranja label="DNI" value={patient.nroDocumento} numerico />
        <DatoFranja
          label="Teléfono"
          value={patient.telefono}
          accion={
            hay(patient.telefono) && (
              <a
                href={buildWhatsAppHref(patient.telefono!, "")}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Escribir por WhatsApp a ${patient.nombreYApellido}`}
                title="Escribir por WhatsApp"
                className="-my-1 inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-emerald-500/10 hover:text-emerald-700 focus-visible:outline-2 focus-visible:outline-ring dark:hover:text-emerald-400 print:hidden"
              >
                <MessageCircle className="size-4" />
              </a>
            )
          }
        />
        <DatoFranja
          label="Obra social"
          value={patient.obraSocial}
          detalle={hay(patient.obraSocialNro) ? `Nro ${patient.obraSocialNro}` : null}
        />
        {responsable && (
          <DatoFranja label="Responsable" value={responsable} detalle={patient.responsableTelefono} />
        )}
      </dl>
      {antecedentesOrdenados.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border/60 px-4 py-2.5 sm:px-5">
          <span className="text-xs font-medium text-muted-foreground">Antecedentes</span>
          <ul className="flex flex-wrap gap-1.5" aria-label="Antecedentes personales">
            {antecedentesOrdenados.map((a) => {
              const detalle = [a.fechaInicio, a.descripcion, a.medicacion, a.resolucion]
                .filter(Boolean)
                .join(" · ");
              const critico = esAntecedenteCritico(grupo, a.tipo);
              return (
                <li
                  key={a.tipo}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
                    critico
                      ? "bg-amber-500/12 text-amber-800 dark:text-amber-300"
                      : "bg-muted text-foreground"
                  )}
                  title={detalle || undefined}
                >
                  {critico && <AlertTriangle aria-hidden className="size-3" />}
                  {ANTECEDENTE_LABELS.get(a.tipo) ?? a.tipo}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );

  const diferenciasTurno = diffs.length > 0 && patientValues && (
    <PatientTurnoDiffSection patientId={patient.id} patientValues={patientValues} diffs={diffs} />
  );

  // Nutrición: la evaluación (con el IMC) va en la ficha, a la vista.
  const nutricional = tieneEvaluacionNutricional && (
    <FormSection title="Evaluación nutricional" icon={Apple} contentClassName="bg-card">
      {evaluacionNutricional.length > 0 && (
        <div className="col-span-full grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
          {evaluacionNutricional.map((d) => (
            <InfoField key={d.label} label={d.label} value={d.value} />
          ))}
        </div>
      )}
      <Bloque label={ETIQUETAS_NUTRICION.habitosAlimentarios} value={patient.habitosAlimentarios} />
      <Bloque label={ETIQUETAS_NUTRICION.recordatorio24h} value={patient.recordatorio24h} />
    </FormSection>
  );

  const diagnostico = tieneDiagnostico && (
    <FormSection title="Diagnóstico" icon={ClipboardCheck} contentClassName="bg-card">
      <Bloque label={etiquetas.diagnosticoPresuntivo} value={patient.diagnosticoPresuntivo} />
      <Bloque label={ETIQUETAS_PSICOLOGIA.enfoqueTerapeutico} value={patient.enfoqueTerapeutico} />
      <Bloque label={etiquetas.tratamiento} value={patient.tratamiento} />
      <Bloque label={etiquetas.metodosComplementarios} value={patient.metodosComplementarios} />
    </FormSection>
  );

  const listaAuditoria = (
    <AuditHistoryList
      items={auditEntries.map((entry) => {
        const clave = `${entry.accion}_${entry.entidad}`;
        const actorNombre = `${entry.actor.nombre} ${entry.actor.apellido}`.trim();
        const detalle = entry.detalleAnterior as Record<string, unknown> | null;
        const estilo = AUDIT_ESTILOS[entry.accion] ?? AUDIT_ESTILO_DEFAULT;
        return (
          <div key={entry.id} className="flex gap-3 px-4 py-3">
            <span
              className={cn(
                "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full",
                estilo.clase,
              )}
              aria-hidden
            >
              <estilo.icon className="size-3.5" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="text-sm">
              <strong className="font-semibold">{actorNombre}</strong> {(entry.entidad === "EVOLUCION"
                ? AUDIT_LABELS[clave]?.replace("una evolución clínica", vocabularioEvolucion(sesiones).una)
                : AUDIT_LABELS[clave]) ?? clave.toLowerCase()}.
            </p>
            <time dateTime={entry.createdAt.toISOString()} className="text-xs text-muted-foreground tabular-nums">
              {formatAuditFecha(entry.createdAt)}
            </time>
            {detalle && Object.keys(detalle).length > 0 && (
              <details className="mt-1">
                <summary className="w-fit cursor-pointer text-xs font-medium text-primary select-none">
                  Ver versión anterior
                </summary>
                <dl className="mt-1 flex flex-col gap-1.5 rounded-md bg-muted/40 p-2">
                  {Object.entries(detalle).map(([campo, valor]) => (
                    <div key={campo} className="flex flex-col gap-0.5">
                      <dt className="text-xs font-semibold text-muted-foreground">
                        {humanizarCampo(campo)}
                      </dt>
                      <dd className="whitespace-pre-wrap text-xs">
                        {formatDetalleValor(entry.entidad, campo, valor)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </details>
            )}
            </div>
          </div>
        );
      })}
    />
  );

  const consultaInicial = tieneConsultaInicial && (
    <FormSection
      title="Consulta Inicial"
      icon={MessageSquareText}
      contentClassName="bg-card"
      headerExtra={
        <span className="text-xs font-normal text-muted-foreground">
          Creado el {patient.createdAt.toLocaleDateString("es-AR", { timeZone: TIME_ZONE })}
        </span>
      }
    >
      <Bloque label={ETIQUETAS_PSICOLOGIA.derivadoPor} value={patient.derivadoPor} />
      <Bloque label={ETIQUETAS_KINESIOLOGIA.diagnosticoMedico} value={patient.kinDiagnosticoMedico} />
      <Bloque label={ETIQUETAS_KINESIOLOGIA.sesionesIndicadas} value={patient.kinSesionesIndicadas} />
      <Bloque label={etiquetas.motivoConsulta} value={patient.motivoConsulta} />
      <Bloque label={etiquetas.antecedentesEnfermedad} value={patient.antecedentesEnfermedad}>
        <DictadoCompleto dictado={patient.antecedentesEnfermedadDictado} />
      </Bloque>
      <Bloque
        label={ETIQUETAS_PSICOLOGIA.expectativasTratamiento}
        value={patient.expectativasTratamiento}
      />
      <Bloque label={ETIQUETAS_PSICOLOGIA.encuadre} value={patient.encuadre} />
    </FormSection>
  );

  const consentimientos = (
    <ConsentimientoManager
      patientId={patient.id}
      initialConsentimientos={consentimientoValues}
      plantillas={plantillasConsentimiento(grupo)}
    />
  );

  // Datos del paciente en una franja compacta y el resto en pestañas (Resumen,
  // Evolución, Controles, Estudios, Consentimientos, Auditoría), para no tener
  // que scrollear toda la historia clínica. Odontología usa la misma ficha con
  // otro Resumen (odontograma + prácticas) y Presupuestos en vez de Evolución.
  const vocabulario = vocabularioEvolucion(sesiones);
  const tieneControles = indicadoresPara(grupo, especialidad).length > 0;
  const ultimaEvolucion = evolucionHabilitada ? evolucionValues.at(-1) : undefined;
  const fotosConsultaInicial = fotos && fotos.some((f) => f.evolucionId === null);
  // Lo que la franja no muestra de los antecedentes (gineco-obstétricos,
  // historia personal) va en el resumen.
  const antecedentesResumen = (tieneHistoriaPersonal || ginecoObstetricos.length > 0 || tabaquismo.length > 0) && (
    <FormSection title="Antecedentes Personales" icon={History} contentClassName="bg-card">
      {tabaquismo.length > 0 && (
        <div className="col-span-full grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
          {tabaquismo.map((d) => (
            <InfoField key={d.label} label={d.label} value={d.value} />
          ))}
        </div>
      )}
      {ginecoObstetricos.length > 0 && (
        <div className="col-span-full grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
          {ginecoObstetricos.map((d) => (
            <InfoField key={d.label} label={d.label} value={d.value} />
          ))}
        </div>
      )}
      <Bloque label={ETIQUETAS_PSICOLOGIA.grupoFamiliar} value={patient.grupoFamiliar} />
      <Bloque label={ETIQUETAS_PSICOLOGIA.historiaVital} value={patient.historiaVital} />
    </FormSection>
  );

  const tarjetaUltimaEvolucion = evolucionHabilitada && (
    <FormSection
      title={sesiones ? "Última sesión" : "Última evolución"}
      icon={NotebookPen}
      contentClassName="bg-card"
      headerExtra={
        ultimaEvolucion && (
          <span className="text-xs font-normal text-muted-foreground">
            {formatFechaCorta(ultimaEvolucion.fecha)}
          </span>
        )
      }
    >
      <div className="col-span-full flex flex-col gap-3">
        {ultimaEvolucion ? (
          <p className="line-clamp-5 whitespace-pre-wrap text-sm">
            {textoPlano(ultimaEvolucion.contenido) || "—"}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">{vocabulario.vacio}</p>
        )}
        <div className="flex flex-wrap gap-x-5 gap-y-1">
          {evolucionValues.length > 1 && (
            <IrAPestana value="evolucion">
              Ver las {evolucionValues.length} {sesiones ? "sesiones" : "evoluciones"}
            </IrAPestana>
          )}
          <IrAPestana value="evolucion">+ {vocabulario.nueva}</IrAPestana>
        </div>
      </div>
    </FormSection>
  );

  const resumenVacio =
    !consultaInicial && !diagnostico && !antecedentesResumen && !nutricional && !fotosConsultaInicial;

  const completarFicha = resumenVacio && (
    <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-border px-5 py-6 text-sm text-muted-foreground">
      Todavía no se cargó la consulta inicial ni el diagnóstico.
      <BotonEditarFicha patientId={patient.id} variant="outline" size="sm">
        <Pencil className="size-4" />
        Completar la ficha
      </BotonEditarFicha>
    </div>
  );

  const resumen = odontograma ? (
    // Odontología: el odontograma (lo que más se usa) va primero y ancho; los
    // datos clínicos, en una columna angosta al costado. Debajo de xl se apilan.
    <div
      className={cn(
        "grid grid-cols-1 gap-6",
        enSala
          ? "@5xl:grid-cols-[minmax(0,3fr)_minmax(0,1fr)] @5xl:items-start"
          : "xl:grid-cols-[minmax(0,3fr)_minmax(0,1fr)] xl:items-start"
      )}
    >
      <div className="flex min-w-0 flex-col gap-6">
        <OdontogramaResumen {...odontograma} />
      </div>
      <div
        className={cn(
          "grid min-w-0 grid-cols-1 gap-6",
          enSala
            ? "@2xl:grid-cols-2 @2xl:items-start @5xl:flex @5xl:flex-col @5xl:items-stretch"
            : "md:grid-cols-2 md:items-start xl:flex xl:flex-col xl:items-stretch"
        )}
      >
        {consultaInicial}
        {antecedentesResumen}
        {diagnostico}
        {completarFicha}
      </div>
    </div>
  ) : (
    <div
      className={cn(
        "grid grid-cols-1 gap-6",
        enSala ? "@3xl:grid-cols-2 @3xl:items-start" : "lg:grid-cols-2 lg:items-start"
      )}
    >
      <div className="flex min-w-0 flex-col gap-6">
        {consultaInicial}
        {fotosConsultaInicial && (
          <FormSection title="Fotos de la consulta inicial" icon={Camera} contentClassName="bg-card">
            <div className="col-span-full">
              <FotosConsultaInicial patientId={patient.id} fotos={fotos} editable={false} />
            </div>
          </FormSection>
        )}
        {antecedentesResumen}
        {nutricional}
        {completarFicha}
      </div>
      <div className="flex min-w-0 flex-col gap-6">
        {diagnostico}
        {usaChequeoPreventivo(especialidad) && (
          <ChequeoPreventivoResumen patientId={patient.id} patient={patient} />
        )}
        {tarjetaUltimaEvolucion}
      </div>
    </div>
  );

  const pestanas: FichaTab[] = [
    { value: "resumen", label: "Resumen", content: resumen },
    ...(odontograma
      ? [
          {
            value: "practicas",
            label: "Prácticas",
            count: odontograma.historial.reduce((n, v) => n + v.practicas.length, 0),
            content: <OdontogramaVisitas patientId={odontograma.patientId} visitas={odontograma.historial} />,
          },
        ]
      : []),
    ...(presupuestos
      ? [
          {
            value: "presupuestos",
            label: "Presupuestos",
            count: presupuestos.initialPresupuestos.filter((p) => !p.deletedAt).length,
            content: <Presupuestos {...presupuestos} />,
          },
        ]
      : []),
    ...(evolucionHabilitada
      ? [
          {
            value: "evolucion",
            label: sesiones ? "Sesiones" : "Evolución",
            count: evolucionValues.length,
            content: (
              <EvolucionManager
                patientId={patient.id}
                initialEvoluciones={evolucionValues}
                transcripcionHabilitada={transcripcionHabilitada}
                resumirAlTerminar={resumirEvolucionesAlTerminar}
                sesiones={sesiones}
                saludMental={saludMental}
                fotosHabilitadas={fotos !== null}
                fotosIniciales={fotos ?? undefined}
                estudiosIniciales={estudios}
                procedimientosHabilitados={usaProcedimientos(grupo)}
              />
            ),
          },
        ]
      : []),
    // Dermatología y cirugía plástica: todas las fotos (consulta inicial y
    // evoluciones) juntas, para comparar cada zona en el tiempo.
    ...(fotos !== null
      ? [
          {
            value: "fotos",
            label: "Fotos",
            count: fotos.length,
            content: (
              <FotosPaciente patientId={patient.id} fotos={fotos} nombreConsulta={sesiones ? "sesión" : "evolución"} />
            ),
          },
        ]
      : []),
    ...(tieneControles
      ? [
          {
            value: "controles",
            label: "Controles",
            count: patient.controles.length,
            content: (
              <ControlesManager
                patientId={patient.id}
                grupo={grupo}
                especialidad={especialidad}
                initialControles={patient.controles.map(controlFromDb)}
                fechaNacimiento={patient.fechaNacimiento?.toISOString().slice(0, 10) ?? null}
                fum={patient.fum}
                estatura={patient.estatura}
                sexo={patient.sexo}
              />
            ),
          },
        ]
      : []),
    {
      value: "estudios",
      label: "Estudios",
      count: estudios.length,
      content: (
        <EstudiosPaciente
          patientId={patient.id}
          estudios={estudios}
          nombreConsulta={sesiones ? "sesión" : "evolución"}
        />
      ),
    },
    {
      value: "consentimientos",
      label: "Consentimientos",
      count: consentimientosActivos,
      content: consentimientos,
    },
    ...(auditEntries.length > 0
      ? [{ value: "auditoria", label: "Auditoría", content: listaAuditoria }]
      : []),
  ];

  return (
    <div className="flex flex-col gap-6">
      {!enSala && encabezado}

      <AlertasClinicas alertas={alertas} />

      {alertaRiesgo}

      {diferenciasTurno}

      {franjaPaciente}

      <FichaTabs tabs={pestanas} initialTab={tabInicial} />
    </div>
  );
}

// Una celda de la grilla de datos del paciente. Vacía muestra un guion, para
// que cada dato quede siempre en el mismo lugar.
function DatoFranja({
  label,
  value,
  detalle,
  accion,
  numerico = false,
}: {
  label: string;
  value: string | null;
  detalle?: string | null;
  accion?: ReactNode;
  numerico?: boolean;
}) {
  const tiene = Boolean(value?.trim());
  return (
    <div className="flex min-w-0 flex-col gap-0.5 bg-card px-4 py-3 sm:px-5">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 items-center gap-1">
        <span
          className={cn(
            "min-w-0 break-words text-sm font-semibold",
            numerico && "tabular-nums",
            !tiene && "font-normal text-muted-foreground"
          )}
        >
          {tiene ? value : "—"}
        </span>
        {tiene && accion}
      </dd>
      {detalle?.trim() && <dd className="text-xs text-muted-foreground">{detalle}</dd>}
    </div>
  );
}
