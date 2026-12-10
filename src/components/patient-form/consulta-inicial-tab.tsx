import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { esSaludMental, etiquetasHistoriaClinica, ETIQUETAS_PSICOLOGIA } from "./constants";
import { TextAreaField, TextField } from "./fields";
import { TranscribableTextAreaField } from "./transcribable-textarea-field";
import type { PatientFormValues } from "./types";
import type { GrupoEspecialidad } from "@/lib/especialidad";

type Props = {
  values: PatientFormValues;
  onChange: <K extends keyof PatientFormValues>(field: K, value: PatientFormValues[K]) => void;
  invalidFields: Set<string>;
  transcripcionHabilitada?: boolean;
  resumirAntecedentesAlTerminar?: boolean;
  // Etiquetas según el grupo (ver etiquetasHistoriaClinica()). Psicología
  // además va sin autovalidez, con derivación, demanda y encuadre. Pediatría
  // va sin autovalidez (es una escala de adultos mayores). Psiquiatría, como
  // psicología, va con derivación y sin autovalidez. Kinesiología suma la
  // derivación médica (quién, con qué diagnóstico y cuántas sesiones).
  grupo?: GrupoEspecialidad;
};

// Título de sección liviano: rótulo en versalitas + filete hasta el borde y,
// opcional, una nota a la derecha. Sin caja, para no competir con los campos.
function EncabezadoSeccion({
  id,
  nota,
  className,
  children,
}: {
  id?: string;
  nota?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <h3 id={id} className="text-xs font-semibold uppercase tracking-wider text-primary">
        {children}
      </h3>
      <div aria-hidden className="h-px flex-1 bg-border" />
      {nota && <span className="text-xs text-muted-foreground">{nota}</span>}
    </div>
  );
}

export function ConsultaInicialTab({
  values,
  onChange,
  invalidFields,
  transcripcionHabilitada,
  resumirAntecedentesAlTerminar,
  grupo = "MEDICA",
}: Props) {
  const psicologia = grupo === "PSICOLOGIA";
  const saludMental = esSaludMental(grupo);
  const pediatria = grupo === "PEDIATRICA";
  const kinesiologia = grupo === "KINESIOLOGIA";
  // Salud mental y pediatría hablan de consumo, no de "hábitos tóxicos".
  const consumo = saludMental || pediatria;
  const etiquetas = etiquetasHistoriaClinica(grupo);

  // Neumonología carga el tabaquismo con detalle en Antecedentes (y de ahí
  // sale el casillero "Cigarrillos"): acá no se repite.
  const tabaquismoDetallado = grupo === "RESPIRATORIA";
  const habitos: { field: "habitoAlcohol" | "habitoCigarrillos" | "habitoDrogas"; label: string }[] = [
    { field: "habitoAlcohol", label: "Alcohol" },
    ...(tabaquismoDetallado
      ? []
      : [{ field: "habitoCigarrillos" as const, label: consumo ? "Tabaco" : "Cigarrillos" }]),
    { field: "habitoDrogas", label: consumo ? "Otras sustancias" : "Drogas" },
  ];

  return (
    <div className="flex flex-col gap-6">
      {saludMental ? (
        <div className="grid gap-6 md:grid-cols-2">
          <TextField
            label={ETIQUETAS_PSICOLOGIA.derivadoPor}
            value={values.derivadoPor}
            onChange={(v) => onChange("derivadoPor", v)}
            helpText="Profesional, institución o persona que lo derivó. Vacío si consultó por su cuenta."
          />
        </div>
      ) : pediatria ? null : (
        <>
          {kinesiologia && (
            <section aria-labelledby="titulo-derivacion-medica" className="flex flex-col gap-4">
              <EncabezadoSeccion id="titulo-derivacion-medica" nota="Vacío si consultó por su cuenta">
                Derivación médica
              </EncabezadoSeccion>
              <div className="grid gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_minmax(0,1fr)]">
                <TextField
                  label={ETIQUETAS_PSICOLOGIA.derivadoPor}
                  value={values.derivadoPor}
                  onChange={(v) => onChange("derivadoPor", v)}
                  placeholder="Médico que indicó kinesiología"
                />
                {/* Etiquetas cortas acá: el título de la sección da el
                    contexto. En la ficha y la copia van las largas de
                    ETIQUETAS_KINESIOLOGIA. */}
                <TextField
                  label="Diagnóstico de la orden"
                  value={values.kinDiagnosticoMedico}
                  onChange={(v) => onChange("kinDiagnosticoMedico", v)}
                  placeholder="Tal como figura en la orden"
                />
                <TextField
                  label="Sesiones"
                  value={values.kinSesionesIndicadas}
                  onChange={(v) => onChange("kinSesionesIndicadas", v)}
                  placeholder="Ej. 10"
                />
              </div>
            </section>
          )}
          {kinesiologia && <EncabezadoSeccion className="mt-2">Consulta</EncabezadoSeccion>}
          <div className="grid gap-6 md:grid-cols-3">
            <TextField
              label="AUTOVALIDO Total"
              value={values.autoValidoTotal}
              onChange={(v) => onChange("autoValidoTotal", v)}
            />
            <TextField
              label="Parcial"
              value={values.autoValidoParcial}
              onChange={(v) => onChange("autoValidoParcial", v)}
            />
            <TextField
              label="Dependiente"
              value={values.dependiente}
              onChange={(v) => onChange("dependiente", v)}
            />
          </div>
        </>
      )}

      <TextAreaField
        label={etiquetas.motivoConsulta}
        value={values.motivoConsulta}
        onChange={(v) => onChange("motivoConsulta", v)}
        rows={3}
        required
        invalid={invalidFields.has("motivoConsulta")}
      />

      <TranscribableTextAreaField
        label={etiquetas.antecedentesEnfermedad}
        helpText={etiquetas.antecedentesEnfermedadAyuda}
        value={values.antecedentesEnfermedad}
        onChange={(v) => onChange("antecedentesEnfermedad", v)}
        rows={5}
        tipoResumen="antecedentes"
        dictado={values.antecedentesEnfermedadDictado}
        onDictadoChange={(v) => onChange("antecedentesEnfermedadDictado", v)}
        transcripcionHabilitada={transcripcionHabilitada}
        resumirAlTerminar={resumirAntecedentesAlTerminar}
      />

      {psicologia && (
        <>
          <TextAreaField
            label={ETIQUETAS_PSICOLOGIA.expectativasTratamiento}
            helpText="Quién pide la consulta, qué demanda y qué espera del tratamiento."
            value={values.expectativasTratamiento}
            onChange={(v) => onChange("expectativasTratamiento", v)}
            rows={3}
          />
          <TextAreaField
            label={ETIQUETAS_PSICOLOGIA.encuadre}
            helpText="Frecuencia, modalidad (presencial u online), duración de las sesiones y honorarios."
            value={values.encuadre}
            onChange={(v) => onChange("encuadre", v)}
            rows={2}
          />
        </>
      )}

      <div className="flex flex-col gap-2">
        <Label>{etiquetas.habitos}</Label>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {habitos.map(({ field, label }) => (
            <div key={field} className="flex items-center gap-2">
              <Checkbox
                id={`habito-${field}`}
                checked={values[field]}
                onCheckedChange={(checked) => onChange(field, checked === true)}
              />
              <Label htmlFor={`habito-${field}`} className="font-normal">
                {label}
              </Label>
            </div>
          ))}
        </div>
        {saludMental && (
          <p className="text-xs text-muted-foreground">
            El detalle (frecuencia, cantidad, desde cuándo) va en Antecedentes → Consumo de sustancias.
          </p>
        )}
        {tabaquismoDetallado && (
          <p className="text-xs text-muted-foreground">El tabaquismo va en Antecedentes → Tabaquismo.</p>
        )}
        {pediatria && (
          <p className="text-xs text-muted-foreground">
            Del propio paciente adolescente. El humo de tabaco en la casa va en Antecedentes.
          </p>
        )}
      </div>
    </div>
  );
}
