import { getRecordatorioTeleconsulta } from "@/lib/teleconsulta-medico";
import { asegurarLinkCodigos, linkPaciente } from "@/lib/turno-link-paciente";
import { buildMensajeRecordatorio } from "@/lib/recordatorio-mensaje";

// Nombre con el que queda en la agenda el turno de "Teleconsulta ahora" con
// un paciente nuevo, hasta que se crea su ficha desde la sala (ahí el turno
// pasa a tener el nombre del paciente, ver /api/turnos/[id]/paciente).
export const NOMBRE_PACIENTE_NUEVO = "Paciente nuevo";

// El link de la sala y el mensaje de WhatsApp para mandárselo al paciente
// (plantilla de teleconsulta del médico). Con un paciente nuevo todavía no
// hay nombre: `{nombre}` queda vacío y se limpia el espacio que deja
// ("Hola , ..." -> "Hola, ...").
export async function mensajeSalaTeleconsulta(
  tenantId: string,
  turno: { id: string; linkCodigo: string | null; inicio: Date; nombreYApellido: string },
  ahora: Date = new Date()
): Promise<{ sala: string; mensaje: string }> {
  const codigo = (await asegurarLinkCodigos([turno])).get(turno.id)!;
  const sala = linkPaciente(codigo, "sala");
  const { plantilla, cobro } = await getRecordatorioTeleconsulta(tenantId);
  const nombre = turno.nombreYApellido === NOMBRE_PACIENTE_NUEVO ? "" : turno.nombreYApellido;
  let mensaje = buildMensajeRecordatorio(
    plantilla,
    nombre,
    turno.inicio,
    ahora,
    { confirmar: linkPaciente(codigo, "si"), cancelar: linkPaciente(codigo, "no"), videollamada: sala },
    cobro
  );
  if (!nombre) mensaje = mensaje.replace(/[ \t]+([,.!?;:])/g, "$1");
  return { sala, mensaje };
}
