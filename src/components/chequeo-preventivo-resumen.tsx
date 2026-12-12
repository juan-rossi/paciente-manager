import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { FormSection } from "@/components/patient-form/fields";
import { calcularEdad } from "@/components/patient-form/utils";
import { EstadoPreventivoBadge } from "@/components/chequeo-preventivo-estado";
import {
  ANCLA_CHEQUEO_PREVENTIVO,
  chequeoPreventivoDesdeDb,
  filasPreventivas,
  pacientePreventivo,
  resumenPreventivo,
  type EstadoPreventivo,
} from "@/lib/chequeo-preventivo";
import { todayPartsBA } from "@/lib/timezone";

// Lo que hay que hacer, primero.
const ORDEN_ESTADO: Record<EstadoPreventivo["tipo"], number> = {
  vencido: 0,
  pendiente: 1,
  "por-vencer": 2,
  "fecha-invalida": 3,
  "fecha-futura": 3,
  "al-dia": 4,
  realizado: 4,
  cubierto: 5,
};

// Chequeo preventivo en el resumen de la ficha (clínica médica, medicina
// familiar y geriatría): qué vacunas y rastreos le corresponden al paciente y
// cuáles están vencidos o sin registrar. Se carga desde Editar > Antecedentes.
export function ChequeoPreventivoResumen({
  patientId,
  patient,
}: {
  patientId: string;
  patient: {
    fechaNacimiento: Date | null;
    sexo: string | null;
    tabaquismo: string | null;
    habitoCigarrillos: boolean;
    chequeoPreventivo: unknown;
  };
}) {
  const hoy = todayPartsBA();
  const paciente = pacientePreventivo({
    edad: calcularEdad(patient.fechaNacimiento?.toISOString() ?? ""),
    sexo: patient.sexo,
    tabaquismo: patient.tabaquismo,
    habitoCigarrillos: patient.habitoCigarrillos,
  });
  const filas = filasPreventivas(paciente, chequeoPreventivoDesdeDb(patient.chequeoPreventivo), hoy);
  if (filas.length === 0) return null;
  const resumen = resumenPreventivo(filas);
  const ordenadas = filas
    .map((f, i) => ({ ...f, i }))
    .sort((a, b) => ORDEN_ESTADO[a.estado.tipo] - ORDEN_ESTADO[b.estado.tipo] || a.i - b.i);

  return (
    <FormSection
      title="Chequeo preventivo"
      icon={ShieldCheck}
      contentClassName="flex flex-col gap-3 bg-card"
      headerExtra={
        <Link
          href={`/patients/${patientId}/edit?tab=antecedentes#${ANCLA_CHEQUEO_PREVENTIVO}`}
          className="text-xs font-medium text-primary hover:underline"
        >
          Actualizar
        </Link>
      }
    >
      <p className="text-sm">
        {resumen ? (
          <span className="font-medium text-amber-800 dark:text-amber-300">{resumen}</span>
        ) : (
          <span className="text-muted-foreground">Todo al día.</span>
        )}
      </p>
      <ul className="flex flex-col divide-y divide-border/60">
        {ordenadas.map(({ item, registro, estado }) => {
          const detalle = [registro?.fecha.trim(), registro?.nota.trim()].filter(Boolean).join(" · ");
          return (
            <li key={item.id} className="flex items-start justify-between gap-3 py-2 first:pt-0 last:pb-0">
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-sm">{item.label}</span>
                {detalle && <span className="text-xs break-words text-muted-foreground">{detalle}</span>}
              </div>
              <EstadoPreventivoBadge estado={estado} className="mt-px" />
            </li>
          );
        })}
      </ul>
    </FormSection>
  );
}
