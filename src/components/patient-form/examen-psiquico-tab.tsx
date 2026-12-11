import { Brain, Ruler } from "lucide-react";
import { EXAMEN_PSIQUICO } from "./constants";
import { FormSection, TextAreaField, TextField } from "./fields";
import type { PatientFormValues } from "./types";

type Props = {
  values: PatientFormValues;
  onChange: <K extends keyof PatientFormValues>(field: K, value: PatientFormValues[K]) => void;
};

// Psiquiatría (ver esPsiquiatrica()): examen psíquico en lugar del examen
// físico. Peso, presión y frecuencia cardíaca se siguen en los controles con
// fecha (ver indicadoresPara()); acá queda solo la estatura, que es fija y
// sirve para el IMC de cada control.
export function ExamenPsiquicoTab({ values, onChange }: Props) {
  return (
    <div className="flex flex-col gap-8">
      <FormSection title="Examen psíquico" icon={Brain} contentClassName="sm:grid-cols-2 lg:grid-cols-2">
        {EXAMEN_PSIQUICO.map(({ campo, label, ayuda }) => (
          <TextAreaField
            key={campo}
            label={label}
            helpText={ayuda}
            rows={2}
            value={values[campo]}
            onChange={(v) => onChange(campo, v)}
          />
        ))}
      </FormSection>

      <FormSection title="Medidas" icon={Ruler}>
        <TextField
          label="Estatura"
          helpText="En metros o centímetros. Se usa para el IMC de los controles"
          value={values.estatura}
          onChange={(v) => onChange("estatura", v)}
        />
      </FormSection>
    </div>
  );
}
