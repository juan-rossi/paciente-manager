"use client";

import { useEffect, useRef } from "react";
import { ShieldCheck } from "lucide-react";
import { Input } from "@/components/ui/input";
import { EstadoPreventivoBadge } from "@/components/chequeo-preventivo-estado";
import {
  CATEGORIA_PREVENTIVA_LABELS,
  filasPreventivas,
  formatMesAnio,
  normalizarFechaPreventiva,
  pacientePreventivo,
  resumenPreventivo,
  ANCLA_CHEQUEO_PREVENTIVO,
  type CategoriaPreventiva,
  type ItemPreventivoId,
  type RegistroPreventivo,
} from "@/lib/chequeo-preventivo";
import { todayPartsBA } from "@/lib/timezone";
import { FormSection } from "./fields";
import { calcularEdad } from "./utils";
import type { PatientFormValues } from "./types";

type Props = {
  values: PatientFormValues;
  onChange: <K extends keyof PatientFormValues>(field: K, value: PatientFormValues[K]) => void;
};

// Chequeo preventivo del adulto (ver src/lib/chequeo-preventivo.ts): las
// vacunas y los rastreos que le corresponden al paciente por edad, sexo y
// tabaquismo, con cuándo se hizo cada uno por última vez.
export function ChequeoPreventivoSection({ values, onChange }: Props) {
  const hoy = todayPartsBA();
  const ref = useRef<HTMLDivElement>(null);
  // "Actualizar" en la ficha abre Antecedentes con #chequeo-preventivo: la
  // sección está al final de la pestaña, así que se scrollea hasta ella.
  useEffect(() => {
    if (window.location.hash === `#${ANCLA_CHEQUEO_PREVENTIVO}`) {
      ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);
  const edad = calcularEdad(values.fechaNacimiento);
  const paciente = pacientePreventivo({
    edad,
    sexo: values.sexo,
    tabaquismo: values.tabaquismo,
    habitoCigarrillos: values.habitoCigarrillos,
  });
  const filas = filasPreventivas(paciente, values.chequeoPreventivo, hoy);
  const resumen = resumenPreventivo(filas);

  function actualizar(id: ItemPreventivoId, patch: Partial<RegistroPreventivo>) {
    const actual = values.chequeoPreventivo[id] ?? { fecha: "", nota: "" };
    const nuevo = { ...actual, ...patch };
    const chequeo = { ...values.chequeoPreventivo };
    if (!nuevo.fecha && !nuevo.nota) delete chequeo[id];
    else chequeo[id] = nuevo;
    onChange("chequeoPreventivo", chequeo);
  }

  const categorias: CategoriaPreventiva[] = ["VACUNAS", "RASTREOS"];

  return (
    <div ref={ref} id={ANCLA_CHEQUEO_PREVENTIVO} className="scroll-mt-24">
      <FormSection
        title="Chequeo preventivo"
        icon={ShieldCheck}
        contentClassName="flex flex-col gap-6"
        headerExtra={
          resumen && <span className="text-xs font-normal text-amber-800 dark:text-amber-300">{resumen}</span>
        }
      >
        <p className="-mb-2 text-xs text-muted-foreground">
          {paciente.edad == null
            ? "Cargá la fecha de nacimiento y el sexo para ver solo lo que le corresponde."
            : `Lo que corresponde a los ${paciente.edad} años${
                paciente.sexo ? `, ${paciente.sexo === "FEMENINO" ? "mujer" : "hombre"}` : ""
              }${paciente.fumador ? ", fumador o ex fumador" : ""}. Cargá cuándo se hizo por última vez (mm/aaaa).`}
        </p>

        {filas.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Por la edad no le corresponde ninguna vacuna ni rastreo del adulto.
          </p>
        )}

        {categorias.map((categoria) => {
          const deCategoria = filas.filter((f) => f.item.categoria === categoria);
          if (deCategoria.length === 0) return null;
          return (
            <div key={categoria} className="flex flex-col gap-3">
              <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {CATEGORIA_PREVENTIVA_LABELS[categoria]}
              </h4>
              <ul className="flex flex-col divide-y divide-border/60 rounded-lg border border-border/60">
                {deCategoria.map(({ item, registro, estado }) => (
                  <li
                    key={item.id}
                    className="grid gap-3 px-3.5 py-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-center md:gap-5"
                  >
                    <div className="flex min-w-0 flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-sm font-medium">{item.label}</span>
                        <EstadoPreventivoBadge estado={estado} />
                      </div>
                      <p className="text-xs text-muted-foreground">{item.recomendacion}</p>
                    </div>
                    <div className="flex min-w-0 items-center gap-2">
                      <Input
                        aria-label={`Fecha de ${item.label}`}
                        placeholder="mm/aaaa"
                        maxLength={20}
                        value={registro?.fecha ?? ""}
                        onChange={(e) => actualizar(item.id, { fecha: e.target.value })}
                        onBlur={(e) => actualizar(item.id, { fecha: normalizarFechaPreventiva(e.target.value, hoy) })}
                        className="w-[6.5rem] shrink-0 tabular-nums"
                      />
                      {!registro?.fecha && (
                        <button
                          type="button"
                          onClick={() => actualizar(item.id, { fecha: formatMesAnio(hoy) })}
                          className="shrink-0 rounded-md px-1.5 py-1 text-xs font-medium text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                        >
                          Este mes
                        </button>
                      )}
                      <Input
                        aria-label={`Resultado de ${item.label}`}
                        placeholder={item.placeholderNota ?? "Resultado o nota"}
                        maxLength={300}
                        value={registro?.nota ?? ""}
                        onChange={(e) => actualizar(item.id, { nota: e.target.value })}
                        className="min-w-0 flex-1"
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </FormSection>
    </div>
  );
}
