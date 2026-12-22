import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCurrentUser } from "@/lib/session";
import { getTenantId } from "@/lib/tenant";
import { prisma } from "@/lib/prisma";
import { formatHoraBA, TIME_ZONE } from "@/lib/timezone";
import { dailyConfigurado } from "@/lib/daily";
import {
  DURACION_LLAMADA_MINUTOS,
  estadoSala,
  SALA_ABRE_MINUTOS_ANTES,
  ventanaSala,
} from "@/lib/teleconsulta";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SalaConsulta } from "@/components/teleconsulta/sala-consulta";
import { CopiarLinkSala } from "@/components/teleconsulta/copiar-link-sala";
import { PageEnter } from "@/components/page-transition";
import { teleconsultaHabilitada } from "@/lib/feature-flags";
import {
  mensajeSalaTeleconsulta,
  NOMBRE_PACIENTE_NUEVO,
} from "@/lib/teleconsulta-mensaje";
import {
  propsHistoriaClinica,
  propsHistoriaClinicaNueva,
} from "@/lib/historia-clinica-form";
import { propsFichaPaciente } from "@/lib/ficha-paciente";
import { PatientSummary } from "@/components/patient-summary";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ entrar?: string }>;
};

// Sala de la teleconsulta del lado del médico. Solo el médico: en la
// consulta se habla de la salud del paciente, y al lado está su ficha, así
// que el asistente nunca entra. Con la sala abierta es una pantalla completa
// con la HC a la izquierda y la videollamada a la derecha (ver
// SalaConsulta); antes de que abra, después de que cierra o con el turno
// cancelado, una tarjeta con el estado y el link para el paciente.
export default async function SalaMedicoPage({ params, searchParams }: Props) {
  const user = await getCurrentUser();
  if (!teleconsultaHabilitada() || !user || user.role !== "DOCTOR") notFound();
  const tenantId = getTenantId(user);
  const { id } = await params;

  const turno = await prisma.turno.findFirst({
    where: { id, doctorId: tenantId },
    select: {
      id: true,
      inicio: true,
      fin: true,
      salaVideoCierraAt: true,
      estado: true,
      nombreYApellido: true,
      patientId: true,
      telefono: true,
      dni: true,
      obraSocial: true,
      linkCodigo: true,
      consentimientoRemotoAt: true,
      origen: true,
      teleconsulta: true,
    },
  });
  if (!turno || !turno.teleconsulta) notFound();

  const estado = estadoSala(turno);
  const fecha = turno.inicio.toLocaleDateString("es-AR", {
    timeZone: TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  let cuerpo: React.ReactNode;
  if (turno.estado === "CANCELADO") {
    cuerpo = <Aviso texto="Este turno está cancelado." />;
  } else if (!dailyConfigurado()) {
    cuerpo = (
      <Aviso texto="La videollamada todavía no está configurada en este entorno (falta DAILY_API_KEY)." />
    );
  } else if (estado === "antes") {
    cuerpo = (
      <Aviso
        texto={`La sala se abre ${SALA_ABRE_MINUTOS_ANTES} minutos antes del turno, a las ${formatHoraBA(ventanaSala(turno).desde)} hs.`}
      />
    );
  } else if (estado === "cerrada") {
    cuerpo = <Aviso texto="La sala de este turno ya cerró." />;
  } else {
    const ahora = new Date();
    const { sala, mensaje } = await mensajeSalaTeleconsulta(
      tenantId,
      turno,
      ahora,
    );
    const [ficha, existente] = turno.patientId
      ? await Promise.all([
          propsFichaPaciente(user, turno.patientId),
          propsHistoriaClinica(user, turno.patientId),
        ])
      : [null, null];
    const hc =
      ficha && existente
        ? {
            tipo: "existente" as const,
            patientId: existente.patient.id,
            ficha: <PatientSummary {...ficha} enSala />,
            form: existente.form,
          }
        : {
            tipo: "nueva" as const,
            // Un turno pedido por la web sin ficha trae nombre, DNI, etc.: se
            // precargan. El de "Teleconsulta ahora" con paciente nuevo, nada.
            form: await propsHistoriaClinicaNueva(
              user,
              turno.nombreYApellido === NOMBRE_PACIENTE_NUEVO
                ? {}
                : {
                    nombreYApellido: turno.nombreYApellido,
                    nroDocumento: turno.dni ?? undefined,
                    telefono: turno.telefono,
                    obraSocial: turno.obraSocial ?? undefined,
                  },
            ),
          };
    const { entrar } = await searchParams;

    return (
      <SalaConsulta
        turnoId={turno.id}
        titulo={turno.nombreYApellido}
        subtitulo={`Teleconsulta · ${formatHoraBA(turno.inicio)} hs${
          turno.consentimientoRemotoAt
            ? ""
            : " · sin consentimiento de atención remota registrado"
        }`}
        linkSala={sala}
        mensaje={mensaje}
        telefono={turno.telefono}
        autoEntrar={entrar === "1"}
        notaVideo={
          turno.salaVideoCierraAt
            ? `La videollamada se corta a las ${formatHoraBA(turno.salaVideoCierraAt)} hs.`
            : `La videollamada dura hasta ${DURACION_LLAMADA_MINUTOS} minutos desde que entrás.`
        }
        hc={hc}
      />
    );
  }

  return (
    <PageEnter>
      <div className="mx-auto flex w-full max-w-lg flex-col gap-4 py-6">
        <Link
          href="/turnos"
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Volver a turnos
        </Link>
        <Card>
          <CardHeader className="gap-1">
            <p className="text-sm text-muted-foreground">Teleconsulta</p>
            <CardTitle className="text-xl">{turno.nombreYApellido}</CardTitle>
            <p className="text-sm text-muted-foreground first-letter:uppercase">
              {fecha} · {formatHoraBA(turno.inicio)} a {formatHoraBA(turno.fin)}{" "}
              hs
            </p>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            {cuerpo}
            {turno.estado !== "CANCELADO" && estado !== "cerrada" && (
              <div className="flex flex-col gap-2 border-t pt-4">
                <span className="text-sm font-medium">
                  Link para el paciente
                </span>
                <CopiarLinkSala turnoId={turno.id} />
              </div>
            )}
            {turno.estado !== "CANCELADO" && estado === "abierta" && (
              <p className="text-xs text-muted-foreground">
                {turno.salaVideoCierraAt
                  ? `La videollamada se corta a las ${formatHoraBA(turno.salaVideoCierraAt)} hs.`
                  : `La videollamada dura hasta ${DURACION_LLAMADA_MINUTOS} minutos desde que entrás (nunca cuenta antes de la hora del turno).`}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              {!turno.consentimientoRemotoAt
                ? "Turno sin consentimiento de atención remota registrado."
                : turno.origen === "ONLINE"
                  ? "El paciente aceptó la atención por videollamada al reservar."
                  : "El paciente aceptó la atención por videollamada (registrado desde la agenda)."}
            </p>
          </CardContent>
        </Card>
      </div>
    </PageEnter>
  );
}

function Aviso({ texto }: { texto: string }) {
  return (
    <p className="rounded-md bg-muted px-3 py-2.5 text-center text-sm text-muted-foreground">
      {texto}
    </p>
  );
}
