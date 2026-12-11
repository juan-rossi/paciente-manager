"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { EvolucionTab } from "@/components/patient-form/evolucion-tab";
import type { EvolucionValue } from "@/components/patient-form/types";
import type { FotoValue } from "@/lib/foto-clinica";
import type { EstudioValue } from "@/lib/estudio-clinico";

type Props = {
  patientId: string;
  initialEvoluciones: EvolucionValue[];
  transcripcionHabilitada?: boolean;
  resumirAlTerminar?: boolean;
  sesiones?: boolean;
  saludMental?: boolean;
  fotosHabilitadas?: boolean;
  fotosIniciales?: FotoValue[];
  estudiosIniciales?: EstudioValue[];
  procedimientosHabilitados?: boolean;
};

export function EvolucionManager({
  patientId,
  initialEvoluciones,
  transcripcionHabilitada,
  resumirAlTerminar,
  sesiones,
  saludMental,
  fotosHabilitadas,
  fotosIniciales,
  estudiosIniciales,
  procedimientosHabilitados,
}: Props) {
  const router = useRouter();
  const [evoluciones, setEvoluciones] = useState<EvolucionValue[]>(initialEvoluciones);

  return (
    <EvolucionTab
      patientId={patientId}
      evoluciones={evoluciones}
      // Se llama solo al crear, editar, eliminar o restaurar (no hay
      // autoguardado): se refresca la ficha para que el contador de la
      // pestaña y la última evolución del resumen queden al día.
      onChangeEvoluciones={(next) => {
        setEvoluciones(next);
        router.refresh();
      }}
      transcripcionHabilitada={transcripcionHabilitada}
      resumirAlTerminar={resumirAlTerminar}
      sesiones={sesiones}
      saludMental={saludMental}
      fotosHabilitadas={fotosHabilitadas}
      fotosIniciales={fotosIniciales}
      estudiosIniciales={estudiosIniciales}
      procedimientosHabilitados={procedimientosHabilitados}
      // La ficha lista los estudios aparte: se refresca para que aparezcan.
      onEstudiosCambiados={() => router.refresh()}
    />
  );
}
