// Contrato entre `/api/orientacion` y la landing (`OrientacionFlujo`). Sin
// imports de servidor: lo usa el cliente.
import type { DoctorPublico } from "@/lib/directorio";
import type { Especialidad } from "@/lib/especialidad";
import type { BanderaRoja } from "@/lib/orientacion/banderas-rojas";

export type RespuestaOrientacion = { sesion: string } & (
  | { tipo: "urgencia"; motivo: BanderaRoja }
  | { tipo: "pregunta"; pregunta: string }
  | {
      tipo: "resultado";
      urgencia: "emergencia" | "pronto" | "programada";
      // La que sugirió la orientación.
      especialidad: Especialidad;
      // La de los médicos que se muestran: distinta si no había de la sugerida.
      especialidadMedicos: Especialidad;
      motivo: string;
      doctores: DoctorPublico[];
    }
);
