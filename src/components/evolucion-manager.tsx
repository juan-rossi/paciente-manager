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
}: Props) {
  const router = useRouter();
  const [evoluciones, setEvoluciones] = useState<EvolucionValue[]>(initialEvoluciones);

  return (
    <EvolucionTab
      patientId={patientId}
      evoluciones={evoluciones}
      onChangeEvoluciones={setEvoluciones}
      transcripcionHabilitada={transcripcionHabilitada}
      resumirAlTerminar={resumirAlTerminar}
      sesiones={sesiones}
      saludMental={saludMental}
      fotosHabilitadas={fotosHabilitadas}
      fotosIniciales={fotosIniciales}
      estudiosIniciales={estudiosIniciales}
      // La ficha lista los estudios aparte: se refresca para que aparezcan.
      onEstudiosCambiados={() => router.refresh()}
    />
  );
}
