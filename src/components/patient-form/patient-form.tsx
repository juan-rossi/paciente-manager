"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Apple,
  ScanSearch,
  Brain,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  History,
  ListChecks,
  Save,
  Smile,
  Stethoscope,
  TrendingUp,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DatosPersonalesTab } from "./datos-personales-tab";
import { ConsultaInicialTab } from "./consulta-inicial-tab";
import { AntecedentesTab } from "./antecedentes-tab";
import { ExamenFisicoTab } from "./examen-fisico-tab";
import { DiagnosticoTab } from "./diagnostico-tab";
import { ExamenPsiquicoTab } from "./examen-psiquico-tab";
import { EvaluacionNutricionalTab } from "./evaluacion-nutricional-tab";
import { ExamenEspecialidadTab } from "./examen-especialidad-tab";
import { examenEspecialidad } from "./examenes-especialidad";
import { EvolucionTab } from "./evolucion-tab";
import { HistorialPracticasTab } from "./historial-practicas-tab";
import {
  OdontogramaHistorialTab,
  OdontogramaInicialTab,
  odontogramaVacio,
} from "./odontograma-tab";
import { tieneMarcas } from "@/lib/odontograma";
import { emptyPatientFormValues } from "./utils";
import { alertasOdontologicas, esSaludMental, usaSesiones, vocabularioEvolucion } from "./constants";
import { AlertasClinicas } from "@/components/alertas-clinicas";
import type { GrupoEspecialidad } from "@/lib/especialidad";
import { usaProcedimientos } from "@/lib/especialidad";
import type { FotoValue } from "@/lib/foto-clinica";
import type { EstudioValue } from "@/lib/estudio-clinico";
import type {
  AntecedenteValue,
  EvolucionValue,
  OdontogramaValue,
  PatientFormValues,
  ResumenAutomatico,
} from "./types";
import { DNI_ERROR_MESSAGE, DNI_REGEX } from "@/lib/dni";

type Props = {
  mode: "create" | "edit";
  patientId?: string;
  initialValues?: PatientFormValues;
  initialEvoluciones?: EvolucionValue[];
  initialEvolucionesEliminadas?: EvolucionValue[];
  transcripcionHabilitada?: boolean;
  resumenAutomatico?: ResumenAutomatico;
  // Solo médicos con especialidad odontológica (ver esOdontologica()).
  odontogramaHabilitado?: boolean;
  // false para odontólogos y psicólogos (ver usaExamenFisico()).
  examenFisicoHabilitado?: boolean;
  // Grupo de la especialidad (ver grupoEspecialidad()): cambia los campos y
  // etiquetas de Consulta inicial, Antecedentes y Diagnóstico.
  grupo?: GrupoEspecialidad;
  // Clínica médica, medicina familiar y geriatría: vacunas y rastreos en
  // Antecedentes (ver usaChequeoPreventivo()).
  chequeoPreventivo?: boolean;
  // Dermatología: fotos clínicas de las evoluciones (null = no se usan).
  fotos?: FotoValue[] | null;
  // Estudios adjuntos a las evoluciones (solo al editar).
  estudios?: EstudioValue[];
  initialOdontogramas?: OdontogramaValue[];
  // Pestaña con la que abre (ej. ?tab=odontograma desde el detalle). Se ignora
  // si no existe para este modo/especialidad.
  initialTab?: string;
  // Sala de la teleconsulta: al guardar se avisa acá en vez de ir a la ficha
  // (el médico sigue en la videollamada). Sin esto, guardar navega a la ficha.
  onSaved?: (patient: { id: string; nombreYApellido: string }) => void | Promise<void>;
  // Sala de la teleconsulta: avisa si hay cambios sin guardar (para no
  // descartarlos sin preguntar al volver a la ficha).
  onCambiosSinGuardar?: (hay: boolean) => void;
};

const REQUIRED_FIELDS = [
  "nombreYApellido",
  "fechaNacimiento",
  "sexo",
  "nroDocumento",
  "domicilio",
  "telefono",
  "motivoConsulta",
] as const satisfies readonly (keyof PatientFormValues)[];

const FIELD_TAB: Record<(typeof REQUIRED_FIELDS)[number], string> = {
  nombreYApellido: "datos-personales",
  fechaNacimiento: "datos-personales",
  sexo: "datos-personales",
  nroDocumento: "datos-personales",
  domicilio: "datos-personales",
  telefono: "datos-personales",
  motivoConsulta: "consulta-inicial",
};

const FIELD_LABEL: Record<(typeof REQUIRED_FIELDS)[number], string> = {
  nombreYApellido: "Nombre y Apellido",
  fechaNacimiento: "Fecha de Nacimiento",
  sexo: "Sexo",
  nroDocumento: "Nro Documento",
  domicilio: "Domicilio",
  telefono: "Teléfono",
  motivoConsulta: "Motivo de consulta",
};

// Nombrar los campos que faltan: un radio sin elegir (Sexo) o un campo de
// otra pestaña (Motivo de consulta) no se notan con solo el borde rojo.
function missingFieldsMessage(invalid: readonly (typeof REQUIRED_FIELDS)[number][], suffix = "") {
  return `Completá los campos obligatorios: ${invalid.map((f) => FIELD_LABEL[f]).join(", ")}${suffix}.`;
}

function isFieldEmpty(values: PatientFormValues, field: (typeof REQUIRED_FIELDS)[number]) {
  const value = values[field];
  return typeof value === "string" ? value.trim().length === 0 : !value;
}

// Además de "vacío", el DNI tiene un formato propio (8 dígitos exactos,
// ver src/lib/dni.ts) -- se chequea acá para bloquear "Siguiente"/"Guardar"
// con el mismo mecanismo de `invalidFields` que ya usa el resto del form,
// en vez de dejar que el error recién aparezca al pegarle al servidor.
function isFieldInvalid(values: PatientFormValues, field: (typeof REQUIRED_FIELDS)[number]) {
  if (isFieldEmpty(values, field)) return true;
  if (field === "nroDocumento") return !DNI_REGEX.test(values.nroDocumento.trim());
  return false;
}

// odontogramaHabilitado == "el médico es odontólogo" (ver esOdontologica()):
// a esos se les muestra el odontograma y se les oculta la evolución clínica.
// El examen físico va aparte (examenFisicoHabilitado): tampoco lo ven los
// psicólogos.
function tabOrderFor(
  mode: "create" | "edit",
  odontograma: boolean,
  examenFisico: boolean
): readonly string[] {
  return [
    "datos-personales",
    "consulta-inicial",
    "antecedentes",
    ...(examenFisico ? ["examen-fisico"] : []),
    "diagnostico",
    ...(odontograma ? ["odontograma"] : []),
    ...(mode === "edit" && odontograma ? ["historial-practicas"] : []),
    ...(mode === "edit" && !odontograma ? ["evolucion"] : []),
  ];
}

export function PatientForm({
  mode,
  patientId,
  initialValues,
  initialEvoluciones,
  initialEvolucionesEliminadas,
  transcripcionHabilitada = false,
  resumenAutomatico,
  odontogramaHabilitado = false,
  examenFisicoHabilitado = true,
  grupo = "MEDICA",
  chequeoPreventivo = false,
  fotos = null,
  estudios,
  initialOdontogramas = [],
  initialTab,
  onSaved,
  onCambiosSinGuardar,
}: Props) {
  const saludMental = esSaludMental(grupo);
  const sesiones = usaSesiones(grupo);
  // Psiquiatría: examen psíquico en lugar del examen físico.
  const examenPsiquicoHabilitado = grupo === "PSIQUIATRICA";
  // Nutrición: evaluación nutricional en lugar del examen físico.
  const evaluacionNutricionalHabilitada = grupo === "NUTRICION";
  // Oftalmología, ORL y dermatología: su examen de órgano en lugar del físico.
  const examenOrgano = examenEspecialidad(grupo);
  const router = useRouter();
  const [values, setValues] = useState<PatientFormValues>(
    initialValues ?? emptyPatientFormValues(grupo)
  );
  // Odontología: los antecedentes críticos se avisan arriba del odontograma.
  const alertas = odontogramaHabilitado ? alertasOdontologicas(values.antecedentes) : [];
  // Snapshot de lo que vino del servidor, para habilitar "Guardar" en edición
  // solo cuando hay cambios. Evoluciones y odontogramas se guardan por su
  // cuenta (no viajan en este PATCH), así que alcanza con comparar `values`.
  const [initialSnapshot, setInitialSnapshot] = useState(() => JSON.stringify(values));
  const hayCambios = JSON.stringify(values) !== initialSnapshot;
  const isDirty = mode === "create" || hayCambios;
  useEffect(() => {
    onCambiosSinGuardar?.(hayCambios);
  }, [hayCambios, onCambiosSinGuardar]);
  const [evoluciones, setEvoluciones] = useState<EvolucionValue[]>(initialEvoluciones ?? []);
  const [evolucionesEliminadas, setEvolucionesEliminadas] = useState<EvolucionValue[]>(
    initialEvolucionesEliminadas ?? []
  );
  const [odontogramaInicial, setOdontogramaInicial] = useState<OdontogramaValue>(() =>
    odontogramaVacio("INICIAL")
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dniConflict, setDniConflict] = useState<{ id: string; nombreYApellido: string } | null>(
    null
  );
  const [activeTab, setActiveTab] = useState(() =>
    initialTab && tabOrderFor(mode, odontogramaHabilitado, examenFisicoHabilitado).includes(initialTab)
      ? initialTab
      : "datos-personales"
  );
  const [invalidFields, setInvalidFields] = useState<Set<string>>(new Set());

  function handleChange<K extends keyof PatientFormValues>(field: K, value: PatientFormValues[K]) {
    setValues((prev) => ({ ...prev, [field]: value }));
    setInvalidFields((prev) => {
      if (!prev.has(field as string)) return prev;
      const next = new Set(prev);
      next.delete(field as string);
      return next;
    });
    if (field === "nroDocumento") {
      setDniConflict(null);
      setError(null);
    }
  }

  function handleAntecedenteChange(tipo: AntecedenteValue["tipo"], patch: Partial<AntecedenteValue>) {
    setValues((prev) => ({
      ...prev,
      antecedentes: prev.antecedentes.map((a) => (a.tipo === tipo ? { ...a, ...patch } : a)),
    }));
  }

  const tabOrder = tabOrderFor(mode, odontogramaHabilitado, examenFisicoHabilitado);
  const evolucionHabilitada = mode === "edit" && !odontogramaHabilitado;
  const historialPracticasHabilitado = mode === "edit" && odontogramaHabilitado;
  const currentTabIndex = tabOrder.indexOf(activeTab);

  function handlePrevious() {
    setError(null);
    if (currentTabIndex > 0) {
      setActiveTab(tabOrder[currentTabIndex - 1]);
    }
  }

  function handleNext() {
    const invalid = REQUIRED_FIELDS.filter(
      (field) => FIELD_TAB[field] === activeTab && isFieldInvalid(values, field)
    );

    if (invalid.length > 0) {
      setInvalidFields((prev) => new Set([...prev, ...invalid]));
      setError(
        invalid.length === 1 && invalid[0] === "nroDocumento" && !isFieldEmpty(values, "nroDocumento")
          ? DNI_ERROR_MESSAGE
          : missingFieldsMessage(invalid, " antes de continuar")
      );
      return;
    }

    setError(null);
    if (currentTabIndex < tabOrder.length - 1) {
      setActiveTab(tabOrder[currentTabIndex + 1]);
    }
  }

  async function handleSubmit(options?: { resolveDniConflict?: boolean }) {
    const invalid = REQUIRED_FIELDS.filter((field) => isFieldInvalid(values, field));

    if (invalid.length > 0) {
      setInvalidFields(new Set(invalid));
      setError(
        invalid.length === 1 && invalid[0] === "nroDocumento" && !isFieldEmpty(values, "nroDocumento")
          ? DNI_ERROR_MESSAGE
          : missingFieldsMessage(invalid)
      );
      setActiveTab(FIELD_TAB[invalid[0]]);
      return;
    }

    setInvalidFields(new Set());
    setSaving(true);
    setError(null);
    setDniConflict(null);

    const payload = {
      ...values,
      estadoCivil: values.estadoCivil || null,
      evoluciones: [],
      ...(mode === "create" && odontogramaHabilitado && tieneMarcas(odontogramaInicial.datos)
        ? {
            odontogramaInicial: {
              fecha: odontogramaInicial.fecha,
              nota: odontogramaInicial.nota,
              datos: odontogramaInicial.datos,
            },
          }
        : {}),
      ...(options?.resolveDniConflict ? { resolveDniConflict: true } : {}),
    };

    try {
      const url = mode === "create" ? "/api/patients" : `/api/patients/${patientId}`;
      const method = mode === "create" ? "POST" : "PATCH";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();

      if (!response.ok) {
        if (response.status === 409 && data.dniConflict) {
          setDniConflict(data.dniConflict);
          setInvalidFields(new Set(["nroDocumento"]));
          setActiveTab("datos-personales");
          return;
        }
        setError(data.error ?? "No se pudo guardar el paciente.");
        return;
      }

      if (onSaved) {
        setInitialSnapshot(JSON.stringify(values));
        await onSaved({ id: data.patient.id, nombreYApellido: data.patient.nombreYApellido });
        return;
      }
      router.push(`/patients/${data.patient.id}`);
      router.refresh();
    } catch {
      setError("No se pudo conectar con el servidor.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as string)}>
        {/* Desktop: la fila de pills de siempre. En mobile, wrappeaba en
            varias filas desprolijas, así que ahí se reemplaza por la
            grilla de abajo -- mismos TabsTrigger (mismo value), nomás
            ocultos/mostrados según el breakpoint. */}
        <TabsList className="hidden w-full flex-wrap justify-start sm:flex">
          <TabsTrigger value="datos-personales">
            <User className="size-4" />
            Datos Personales
          </TabsTrigger>
          <TabsTrigger value="consulta-inicial">
            <ClipboardList className="size-4" />
            Consulta Inicial
          </TabsTrigger>
          <TabsTrigger value="antecedentes">
            <History className="size-4" />
            Antecedentes Personales
          </TabsTrigger>
          {examenFisicoHabilitado && (
            <TabsTrigger value="examen-fisico">
              <Stethoscope className="size-4" />
              Exámen Físico
            </TabsTrigger>
          )}
          {examenPsiquicoHabilitado && (
            <TabsTrigger value="examen-psiquico">
              <Brain className="size-4" />
              Examen Psíquico
            </TabsTrigger>
          )}
          {evaluacionNutricionalHabilitada && (
            <TabsTrigger value="evaluacion-nutricional">
              <Apple className="size-4" />
              Evaluación Nutricional
            </TabsTrigger>
          )}
          {examenOrgano && (
            <TabsTrigger value="examen-organo">
              <ScanSearch className="size-4" />
              {examenOrgano.titulo}
            </TabsTrigger>
          )}
          <TabsTrigger value="diagnostico">
            <ClipboardCheck className="size-4" />
            Diagnóstico
          </TabsTrigger>
          {odontogramaHabilitado && (
            <TabsTrigger value="odontograma">
              <Smile className="size-4" />
              Odontograma
            </TabsTrigger>
          )}
          {historialPracticasHabilitado && (
            <TabsTrigger value="historial-practicas">
              <ListChecks className="size-4" />
              Historial de Prácticas
            </TabsTrigger>
          )}
          {evolucionHabilitada && (
            <TabsTrigger value="evolucion">
              <TrendingUp className="size-4" />
              {vocabularioEvolucion(sesiones).titulo}
            </TabsTrigger>
          )}
        </TabsList>

        <TabsList className="grid w-full grid-cols-3 gap-2 auto-rows-fr items-stretch sm:hidden">
          <TabsTrigger
            value="datos-personales"
            className="h-full flex-col justify-center gap-1.5 rounded-xl px-1.5 py-2.5 text-center text-[10.5px] leading-tight whitespace-normal"
          >
            <User className="size-[18px]" />
            Datos Personales
          </TabsTrigger>
          <TabsTrigger
            value="consulta-inicial"
            className="h-full flex-col justify-center gap-1.5 rounded-xl px-1.5 py-2.5 text-center text-[10.5px] leading-tight whitespace-normal"
          >
            <ClipboardList className="size-[18px]" />
            Consulta Inicial
          </TabsTrigger>
          <TabsTrigger
            value="antecedentes"
            className="h-full flex-col justify-center gap-1.5 rounded-xl px-1.5 py-2.5 text-center text-[10.5px] leading-tight whitespace-normal"
          >
            <History className="size-[18px]" />
            Antecedentes
          </TabsTrigger>
          {examenFisicoHabilitado && (
            <TabsTrigger
              value="examen-fisico"
              className="h-full flex-col justify-center gap-1.5 rounded-xl px-1.5 py-2.5 text-center text-[10.5px] leading-tight whitespace-normal"
            >
              <Stethoscope className="size-[18px]" />
              Exámen Físico
            </TabsTrigger>
          )}
          {examenPsiquicoHabilitado && (
            <TabsTrigger
              value="examen-psiquico"
              className="h-full flex-col justify-center gap-1.5 rounded-xl px-1.5 py-2.5 text-center text-[10.5px] leading-tight whitespace-normal"
            >
              <Brain className="size-[18px]" />
              Examen Psíquico
            </TabsTrigger>
          )}
          {evaluacionNutricionalHabilitada && (
            <TabsTrigger
              value="evaluacion-nutricional"
              className="h-full flex-col justify-center gap-1.5 rounded-xl px-1.5 py-2.5 text-center text-[10.5px] leading-tight whitespace-normal"
            >
              <Apple className="size-[18px]" />
              Evaluación Nutricional
            </TabsTrigger>
          )}
          {examenOrgano && (
            <TabsTrigger
              value="examen-organo"
              className="h-full flex-col justify-center gap-1.5 rounded-xl px-1.5 py-2.5 text-center text-[10.5px] leading-tight whitespace-normal"
            >
              <ScanSearch className="size-[18px]" />
              {examenOrgano.titulo}
            </TabsTrigger>
          )}
          <TabsTrigger
            value="diagnostico"
            className="h-full flex-col justify-center gap-1.5 rounded-xl px-1.5 py-2.5 text-center text-[10.5px] leading-tight whitespace-normal"
          >
            <ClipboardCheck className="size-[18px]" />
            Diagnóstico
          </TabsTrigger>
          {odontogramaHabilitado && (
            <TabsTrigger
              value="odontograma"
              className="h-full flex-col justify-center gap-1.5 rounded-xl px-1.5 py-2.5 text-center text-[10.5px] leading-tight whitespace-normal"
            >
              <Smile className="size-[18px]" />
              Odontograma
            </TabsTrigger>
          )}
          {historialPracticasHabilitado && (
            <TabsTrigger
              value="historial-practicas"
              className="h-full flex-col justify-center gap-1.5 rounded-xl px-1.5 py-2.5 text-center text-[10.5px] leading-tight whitespace-normal"
            >
              <ListChecks className="size-[18px]" />
              Historial de Prácticas
            </TabsTrigger>
          )}
          {evolucionHabilitada && (
            <TabsTrigger
              value="evolucion"
              className="h-full flex-col justify-center gap-1.5 rounded-xl px-1.5 py-2.5 text-center text-[10.5px] leading-tight whitespace-normal"
            >
              <TrendingUp className="size-[18px]" />
              {vocabularioEvolucion(sesiones).titulo}
            </TabsTrigger>
          )}
        </TabsList>

        <Card className="mt-2">
          <CardContent>
            <TabsContent value="datos-personales">
              <DatosPersonalesTab
                values={values}
                onChange={handleChange}
                invalidFields={invalidFields}
              />
            </TabsContent>
            <TabsContent value="consulta-inicial">
              <ConsultaInicialTab
                values={values}
                onChange={handleChange}
                invalidFields={invalidFields}
                transcripcionHabilitada={transcripcionHabilitada}
                resumirAntecedentesAlTerminar={resumenAutomatico?.antecedentes}
                grupo={grupo}
              />
            </TabsContent>
            <TabsContent value="antecedentes">
              <AntecedentesTab
                values={values}
                onAntecedenteChange={handleAntecedenteChange}
                onChange={handleChange}
                grupo={grupo}
                chequeoPreventivo={chequeoPreventivo}
              />
            </TabsContent>
            {examenFisicoHabilitado && (
              <TabsContent value="examen-fisico">
                <ExamenFisicoTab
                  values={values}
                  onChange={handleChange}
                  sinSistemaNervioso={grupo === "NEUROLOGICA"}
                />
              </TabsContent>
            )}
            {examenPsiquicoHabilitado && (
              <TabsContent value="examen-psiquico">
                <ExamenPsiquicoTab values={values} onChange={handleChange} />
              </TabsContent>
            )}
            {examenOrgano && (
              <TabsContent value="examen-organo">
                <ExamenEspecialidadTab
                  examen={examenOrgano}
                  values={values}
                  onChange={handleChange}
                  fotos={fotos ? { patientId: mode === "edit" ? patientId : undefined, todas: fotos } : null}
                />
              </TabsContent>
            )}
            {evaluacionNutricionalHabilitada && (
              <TabsContent value="evaluacion-nutricional">
                <EvaluacionNutricionalTab values={values} onChange={handleChange} />
              </TabsContent>
            )}
            <TabsContent value="diagnostico">
              <DiagnosticoTab values={values} onChange={handleChange} grupo={grupo} />
            </TabsContent>
            {odontogramaHabilitado && (
              <TabsContent value="odontograma" className="flex flex-col gap-4">
                <AlertasClinicas alertas={alertas} />
                {mode === "edit" && patientId ? (
                  <OdontogramaHistorialTab
                    patientId={patientId}
                    initialOdontogramas={initialOdontogramas}
                  />
                ) : (
                  <OdontogramaInicialTab value={odontogramaInicial} onChange={setOdontogramaInicial} />
                )}
              </TabsContent>
            )}
            {historialPracticasHabilitado && patientId && (
              <TabsContent value="historial-practicas">
                <HistorialPracticasTab patientId={patientId} />
              </TabsContent>
            )}
            {evolucionHabilitada && (
              <TabsContent value="evolucion">
                <EvolucionTab
                  patientId={patientId}
                  evoluciones={evoluciones}
                  onChangeEvoluciones={setEvoluciones}
                  evolucionesEliminadas={evolucionesEliminadas}
                  onChangeEvolucionesEliminadas={setEvolucionesEliminadas}
                  transcripcionHabilitada={transcripcionHabilitada}
                  resumirAlTerminar={resumenAutomatico?.evoluciones}
                  sesiones={sesiones}
                  saludMental={saludMental}
                  fotosHabilitadas={fotos !== null}
                  fotosIniciales={fotos ?? undefined}
                  estudiosIniciales={estudios}
                  procedimientosHabilitados={usaProcedimientos(grupo)}
                />
              </TabsContent>
            )}
          </CardContent>
        </Card>
      </Tabs>

      {error && <p className="text-sm text-destructive sm:text-right">{error}</p>}
      <div className="flex items-center justify-between gap-3">
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={handlePrevious}
            disabled={currentTabIndex <= 0}
            aria-label="Anterior"
          >
            <ChevronLeft className="size-4" />
            <span className="max-sm:sr-only">Anterior</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={handleNext}
            disabled={currentTabIndex >= tabOrder.length - 1}
            aria-label="Siguiente"
          >
            <span className="max-sm:sr-only">Siguiente</span>
            <ChevronRight className="size-4" />
          </Button>
        </div>
        <Button onClick={() => handleSubmit()} disabled={saving || !isDirty}>
          <Save className="size-4" />
          {saving ? "Guardando..." : "Guardar"}
        </Button>
      </div>

      <Dialog open={dniConflict !== null} onOpenChange={(open) => !open && setDniConflict(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>DNI ya utilizado</DialogTitle>
          </DialogHeader>
          {dniConflict && (
            <p className="text-sm text-muted-foreground">
              El DNI <strong className="text-foreground">{values.nroDocumento}</strong> ya está
              asignado a{" "}
              <a
                href={`/patients/${dniConflict.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-foreground underline underline-offset-2 hover:no-underline"
              >
                {dniConflict.nombreYApellido}
              </a>. 
              <br /><br />
              Podés cancelar y usar otro DNI, o asignárselo a este paciente y dejar sin DNI a{" "}
              {dniConflict.nombreYApellido}.
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDniConflict(null)}>
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={() => handleSubmit({ resolveDniConflict: true })}
              disabled={saving}
            >
              {saving ? "Asignando..." : "Asignar este DNI"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
