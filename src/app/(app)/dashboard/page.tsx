import { DashboardTabs } from "@/components/dashboard-tabs";
import { PlanPorVencerAviso } from "@/components/plan-por-vencer-aviso";
import { TrialPorTerminarAviso } from "@/components/trial-por-terminar-aviso";
import { getTurnosDelDia } from "@/lib/turnos-del-dia";
import { getCurrentUser } from "@/lib/session";
import { getTenantId } from "@/lib/tenant";
import { formatDateParamBA } from "@/lib/timezone";
import {
  DIAS_AVISO_PLAN_POR_VENCER,
  DIAS_AVISO_TRIAL_POR_TERMINAR,
  diasRestantesDePagoUnico,
  diasRestantesDeTrial,
} from "@/lib/plan";
import { prisma } from "@/lib/prisma";
import { ESTADOS_IMPORTACION_SIN_SUGERENCIA } from "@/lib/importacion";
import { PAGOS_HABILITADOS } from "@/lib/pagos";
import { PageEnter } from "@/components/page-transition";

// Sin esto, Next.js puede prerenderizar la página en build time y congelar la
// lista de "últimos pacientes" en vez de consultarla en cada request.
export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const user = await getCurrentUser();
  if (!user) return null;
  const { tab } = await searchParams;

  const hoy = new Date();
  const tenantId = getTenantId(user);
  // Marcó en el registro que quiere importar sus HC: el acceso rápido queda
  // hasta que tenga una importación en progreso o terminada (ver
  // ESTADOS_IMPORTACION_SIN_SUGERENCIA) o lo cierre con "No, gracias".
  const pidioImportarHC =
    user.role === "DOCTOR" && user.importacionSolicitadaAt !== null && user.importacionDescartadaAt === null;
  const [{ turnos, diasConHorario }, totalPacientes, totalPracticas, totalPrepagas, importacionesActivas] = await Promise.all([
    getTurnosDelDia(hoy, tenantId),
    prisma.patient.count({ where: { doctorId: tenantId, deletedAt: null } }),
    prisma.lugarDeTrabajo.count({ where: { userId: tenantId, deletedAt: null } }),
    user.role === "DOCTOR" ? prisma.doctorPrepaga.count({ where: { doctorId: user.id } }) : Promise.resolve(0),
    pidioImportarHC
      ? prisma.importacionHC.count({
          where: { doctorId: user.id, estado: { in: [...ESTADOS_IMPORTACION_SIN_SUGERENCIA] } },
        })
      : Promise.resolve(0),
  ]);

  // Solo se le avisa al médico dueño de la cuenta (no a sus asistentes --
  // ellas no pueden pagar) y solo en la última semana del trial (de Básico o
  // de Premium). Si ya tiene una suscripción paga vigente (`planEndsAt`), el
  // trial en papel ya no importa.
  // Un bonificado no vence nunca (ver `esActivo`): ningún aviso de los dos.
  const diasTrial = user.role === "DOCTOR" && !user.bonificado ? diasRestantesDeTrial(user) : null;
  const tienePlanPagoVigente = Boolean(user.planEndsAt && user.planEndsAt.getTime() > hoy.getTime());
  // Ambos avisos empujan a contratar/renovar: sin pagos habilitados se ocultan.
  const mostrarAvisoTrial =
    PAGOS_HABILITADOS &&
    user.role === "DOCTOR" &&
    !tienePlanPagoVigente &&
    diasTrial !== null &&
    diasTrial > 0 &&
    diasTrial <= DIAS_AVISO_TRIAL_POR_TERMINAR;

  // Pago único de 6 meses o más (no la suscripción mensual, que se renueva
  // sola): en las últimas dos semanas se avisa que el acceso está por
  // terminar. Solo al médico dueño, por el mismo motivo que el trial.
  const diasPlan = user.role === "DOCTOR" && !user.bonificado ? diasRestantesDePagoUnico(user) : null;
  const mostrarAvisoPlan =
    PAGOS_HABILITADOS && diasPlan !== null && diasPlan > 0 && diasPlan <= DIAS_AVISO_PLAN_POR_VENCER;

  return (
    <PageEnter>
      <div className="flex flex-col gap-6">
        {mostrarAvisoPlan && user.planEndsAt && (
          <PlanPorVencerAviso diasRestantes={diasPlan} planEndsAt={user.planEndsAt.toISOString()} />
        )}
        {mostrarAvisoTrial && user.trialEndsAt && (
          <TrialPorTerminarAviso diasRestantesDeTrial={diasTrial} trialEndsAt={user.trialEndsAt.toISOString()} />
        )}
        <DashboardTabs
          initialTab={tab === "buscar" ? "buscar" : "turnos"}
          initialDate={formatDateParamBA(hoy)}
          initialTurnos={turnos}
          diasConHorario={diasConHorario}
          totalPacientes={totalPacientes}
          sinPracticas={totalPracticas === 0}
          puedeConfigurarPracticas={user.role === "DOCTOR"}
          sugerirPerfilPublico={user.role === "DOCTOR" && totalPracticas > 0 && !user.perfilPublico}
          sugerirCompletarBiografia={user.role === "DOCTOR" && user.perfilPublico && !user.biografia?.trim()}
          sugerirCargarPrepagas={user.role === "DOCTOR" && totalPrepagas === 0}
          sugerirImportarHC={pidioImportarHC && importacionesActivas === 0}
        />
      </div>
    </PageEnter>
  );
}
