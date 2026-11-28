import { getDoctoresPublicos, type DoctorPublico } from "@/lib/directorio";
import type { Especialidad } from "@/lib/especialidad";
import type { ParaQuien } from "@/lib/orientacion/clasificar";

const MAX_MEDICOS = 6;

// Generalistas a los que se cae si no hay médicos publicados de la
// especialidad elegida (en esa zona): mejor un clínico que una pantalla vacía.
export function generalistasPara(paraQuien: ParaQuien): Especialidad[] {
  return paraQuien === "nino" ? ["PEDIATRIA", "MEDICINA_FAMILIAR_GENERAL"] : ["CLINICA_MEDICA", "MEDICINA_FAMILIAR_GENERAL"];
}

// Mismo orden que el directorio (prioridad manual, destacados, distancia: ver
// `getDoctoresPublicos`), pero con los que tienen turno online primero: para
// un paciente que viene de un anuncio, poder reservar ya es lo que convierte.
function priorizarReservaOnline(doctores: DoctorPublico[]): DoctorPublico[] {
  return [...doctores].sort((a, b) => Number(b.reservaPublicaHabilitada) - Number(a.reservaPublicaHabilitada));
}

export async function buscarMedicosParaDerivar(input: {
  especialidad: Especialidad;
  paraQuien: ParaQuien;
  lat?: number;
  lng?: number;
}): Promise<{ especialidad: Especialidad; esAlternativa: boolean; doctores: DoctorPublico[] }> {
  const candidatas = [
    input.especialidad,
    ...generalistasPara(input.paraQuien).filter((e) => e !== input.especialidad),
  ];
  for (const especialidad of candidatas) {
    const doctores = await getDoctoresPublicos({ especialidad, lat: input.lat, lng: input.lng });
    if (doctores.length > 0) {
      return {
        especialidad,
        esAlternativa: especialidad !== input.especialidad,
        doctores: priorizarReservaOnline(doctores).slice(0, MAX_MEDICOS),
      };
    }
  }
  return { especialidad: input.especialidad, esAlternativa: false, doctores: [] };
}
