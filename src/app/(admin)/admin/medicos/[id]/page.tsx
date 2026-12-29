import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  Download,
  Mail,
  ShieldX,
  Sparkles,
  Stethoscope,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { getMedicoDetalle, formatDiasParaVencer, formatFechaCorta } from "@/lib/admin-metrics";
import { formatNumero, formatUsd, getUsoIAMedico, MESES_PROMEDIO } from "@/lib/admin-costos-ia";
import { TopeIAForm } from "@/components/admin/costos-ia-controles";
import { BonificadoBadge } from "@/components/admin/bonificado-badge";
import { EstadoMedicoBadge } from "@/components/admin/estado-medico-badge";
import { BonificadoSwitch } from "@/components/admin/bonificado-switch";
import { PrioridadDirectorioForm } from "@/components/admin/prioridad-directorio-form";
import { LevantarSancionButton } from "@/components/admin/sancion-button";
import { EliminarMedicoButton } from "@/components/admin/eliminar-medico-button";
import { SANCION_LABELS } from "@/lib/sanciones";
import { ESPECIALIDAD_LABELS } from "@/lib/especialidad";
import { PageEnter } from "@/components/page-transition";
import { verificarAdminEnPagina } from "@/lib/admin-page";
import { getMetricasBusquedaMedico } from "@/lib/metricas-busqueda";
import { MetricasBusquedaCard } from "@/components/admin/metricas-busqueda-card";
import { getMailsEngagementMedico } from "@/lib/admin-engagement";
import { MAIL_ENGAGEMENT_LABELS } from "@/lib/engagement";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export default async function AdminMedicoDetallePage({ params }: Props) {
  await verificarAdminEnPagina();
  const { id } = await params;
  const [medico, usoIA, metricasBusqueda, mailsEngagement] = await Promise.all([
    getMedicoDetalle(id),
    getUsoIAMedico(id),
    getMetricasBusquedaMedico(id),
    getMailsEngagementMedico(id),
  ]);
  if (!medico) notFound();

  const urgente = medico.estado === "ACTIVO" && medico.diasParaVencer !== null && medico.diasParaVencer <= 7;
  const maxUso = Math.max(1, ...medico.usoMensual.map((m) => m.pacientes));

  return (
    <PageEnter>
      <div className="flex flex-col gap-5">
        <Link
          href="/admin/medicos"
          className="flex w-fit items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Médicos
        </Link>

        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex size-13 shrink-0 items-center justify-center rounded-full bg-accent font-heading text-lg font-semibold text-accent-foreground">
                {iniciales(medico.nombreCompleto)}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-heading text-lg font-semibold">{medico.nombreCompleto}</h1>
                  <EstadoMedicoBadge estado={medico.estado} />
                  <Badge variant="secondary">{medico.planLabel}</Badge>
                  {medico.bonificado && <BonificadoBadge />}
                  {/* La suspensión ya se ve en el badge de estado. */}
                  {medico.sancion === "FUERA_DEL_DIRECTORIO" && (
                    <Badge variant="destructive">{SANCION_LABELS[medico.sancion]}</Badge>
                  )}
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {medico.especialidad ? (
                    <span className="font-medium text-foreground">{ESPECIALIDAD_LABELS[medico.especialidad]}</span>
                  ) : (
                    <span className="italic">Sin especialidad</span>
                  )}
                  {" · "}
                  {medico.nroMatricula ? `MP ${medico.nroMatricula} · ` : ""}
                  {medico.email}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" nativeButton={false} render={<a href={`mailto:${medico.email}`} />}>
                <Mail className="size-3.5" />
                Enviar email
              </Button>
              {!medico.isAdmin && (
                <EliminarMedicoButton
                  doctorId={medico.id}
                  nombre={medico.nombreCompleto}
                  email={medico.email}
                  pacientes={medico.pacientesCount}
                  turnos={medico.turnosCount}
                  secretarias={medico.secretarias.length}
                />
              )}
            </div>
          </CardContent>
          {medico.vencimiento && (
            <CardFooter
              className={
                "flex-wrap justify-between gap-x-4 gap-y-1.5 py-3 " +
                (urgente
                  ? (medico.diasParaVencer ?? 99) <= 3
                    ? "border-red-200 bg-red-50 text-destructive dark:border-red-900 dark:bg-red-950"
                    : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300"
                  : "")
              }
            >
              <div className="flex items-center gap-2">
                <Clock className={urgente ? "size-4" : "size-4 text-muted-foreground"} />
                <span className={urgente ? "opacity-80" : "text-muted-foreground"}>Vencimiento:</span>
                <span className="font-heading font-semibold">
                  {formatDiasParaVencer(medico.diasParaVencer)} — {formatFechaCorta(medico.vencimiento)}
                </span>
              </div>
              {medico.esTrial && medico.estado === "ACTIVO" && (
                <span className={urgente ? "opacity-80" : "text-muted-foreground"}>
                  Sin conversión a plan pago registrada
                </span>
              )}
            </CardFooter>
          )}
        </Card>

        {medico.sancion && medico.sancionDetalle && (
          <Card className="border-destructive/30">
            <CardContent className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <ShieldX className="mt-0.5 size-5 shrink-0 text-destructive" />
                <div className="flex flex-col gap-1">
                  <span className="font-heading text-sm font-semibold">
                    {medico.sancion === "SUSPENSION"
                      ? "Cuenta suspendida: no puede iniciar sesión"
                      : "Fuera del directorio: sigue usando la app, pero no aparece al público"}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    Desde el {formatFechaCorta(medico.sancionDetalle.desde)}
                    {medico.sancionDetalle.porNombre ? ` por ${medico.sancionDetalle.porNombre}` : ""} ·
                    &ldquo;{medico.sancionDetalle.motivo}&rdquo;
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-start gap-2">
                {/* Por ley tiene que poder llevarse sus historias clínicas: las pide a
                    contacto@ y se las mandamos (ver /api/admin/medicos/[id]/exportar). */}
                {medico.sancion === "SUSPENSION" && (
                  <Button
                    type="button"
                    variant="outline"
                    nativeButton={false}
                    render={<a href={`/api/admin/medicos/${medico.id}/exportar`} />}
                  >
                    <Download className="size-3.5" />
                    Exportar historias clínicas
                  </Button>
                )}
                <LevantarSancionButton doctorId={medico.id} tipo={medico.sancion} />
              </div>
            </CardContent>
          </Card>
        )}

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard icon={Users} label="Total pacientes" value={String(medico.pacientesCount)} />
          <StatCard icon={CalendarDays} label="Total turnos" value={String(medico.turnosCount)} />
          <StatCard
            icon={Clock}
            label="Última actividad"
            value={medico.ultimaActividad ? formatFechaCorta(medico.ultimaActividad) : "Sin actividad todavía"}
          />
          <StatCard
            icon={Stethoscope}
            label="Asistentes asignados"
            value={
              medico.secretarias.length > 0 ? `${medico.secretarias.length} · ${medico.secretarias.join(", ")}` : "0"
            }
          />
        </div>

        <Card>
          <CardContent className="flex flex-col gap-4">
            <BonificadoSwitch doctorId={id} bonificado={medico.bonificado} />
            <div className="border-t border-border pt-4">
              <PrioridadDirectorioForm doctorId={id} prioridadDirectorio={medico.prioridadDirectorio} />
            </div>
          </CardContent>
        </Card>

        <MetricasBusquedaCard metricas={metricasBusqueda} />

        {usoIA && (
          <Card>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="flex items-center gap-1.5 font-heading text-sm font-semibold">
                  <Sparkles className="size-3.5 text-primary" />
                  Uso de IA
                </h2>
                <Link href="/admin/finanzas/costos-ia" className="text-xs font-medium text-primary hover:underline">
                  Ver costos IA
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <UsoIADato
                  label="Minutos de dictado / mes"
                  value={usoIA.promedio ? formatNumero(usoIA.promedio.minutos) : "—"}
                />
                <UsoIADato
                  label="Resúmenes / mes"
                  value={usoIA.promedio ? formatNumero(usoIA.promedio.resumenes) : "—"}
                />
                <UsoIADato
                  label="Costo / mes"
                  value={usoIA.promedio ? formatUsd(usoIA.promedio.costoUsd) : "—"}
                  sub={usoIA.porcentajePlan !== null ? `${formatNumero(usoIA.porcentajePlan, 1)} % de su plan` : undefined}
                />
                <UsoIADato
                  label="Este mes"
                  value={formatUsd(usoIA.mesActual.costoUsd)}
                  sub={`${formatNumero(usoIA.mesActual.minutos)} min · ${usoIA.mesActual.resumenes} resúmenes`}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                {usoIA.promedio
                  ? `Promedio de ${usoIA.promedio.mesesConsiderados === 1 ? "el último mes cerrado" : `los últimos ${usoIA.promedio.mesesConsiderados} meses cerrados`} (máximo ${MESES_PROMEDIO}), desde su primer uso.`
                  : "Todavía no tiene un mes cerrado con uso de IA para calcular el promedio."}
              </p>
              <div className="border-t border-border pt-4">
                <TopeIAForm
                  doctorId={id}
                  topeIAUsd={usoIA.topeIAUsd}
                  topeDefaultUsd={usoIA.topeDefaultUsd}
                  gastoMesUsd={usoIA.mesActual.costoUsd}
                />
              </div>
            </CardContent>
          </Card>
        )}

        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardContent className="flex flex-col gap-1">
              <h2 className="font-heading text-sm font-semibold">Historial de suscripción</h2>
              <div className="mt-4 flex flex-col">
                {medico.historial.map((evento, i) => (
                  <div key={i} className="relative flex gap-3 pb-6 last:pb-0">
                    {i < medico.historial.length - 1 && (
                      <span className="absolute top-3.5 left-[5px] h-full w-px bg-border" />
                    )}
                    <span className="relative mt-1.5 size-2.5 shrink-0 rounded-full bg-primary" />
                    <div>
                      <div className="text-xs text-muted-foreground">
                        {evento.fecha ? formatFechaCorta(evento.fecha) : "Estado actual"}
                        {evento.estimado && " (estimado)"}
                      </div>
                      <div className="text-sm font-semibold">{evento.titulo}</div>
                      <div className="mt-0.5 text-sm text-muted-foreground">{evento.descripcion}</div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex flex-col gap-1">
              <h2 className="font-heading text-sm font-semibold">Uso mensual</h2>
              <p className="text-xs text-muted-foreground">Pacientes nuevos cargados por mes</p>
              <div className="mt-4 flex h-36 items-end gap-4 border-b border-border pb-0.5">
                {medico.usoMensual.map((m) => (
                  <div key={m.mes} className="flex flex-1 flex-col items-center gap-2">
                    <span className="text-xs font-semibold">{m.pacientes}</span>
                    <div
                      className="w-7 rounded-t bg-brand-secondary"
                      style={{ height: `${Math.max(4, (m.pacientes / maxUso) * 108)}px` }}
                    />
                    <span className="text-[11px] text-muted-foreground">{m.mes}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {mailsEngagement && (
          <Card>
            <CardContent className="flex flex-col gap-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="flex items-center gap-1.5 font-heading text-sm font-semibold">
                  <Mail className="size-3.5 text-primary" />
                  Mails de activación enviados
                </h2>
                <Link href="/admin/marketing/activacion" className="text-xs font-medium text-primary hover:underline">
                  Ver secuencia
                </Link>
              </div>
              {!mailsEngagement.recibeMails && (
                <p className="text-xs text-muted-foreground">
                  Se dio de baja de estos mails: no recibe más envíos de la secuencia.
                </p>
              )}
              {mailsEngagement.mails.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">Todavía no se le mandó ningún mail de activación.</p>
              ) : (
                <div className="mt-4 flex flex-col">
                  {mailsEngagement.mails.map((mail, i) => (
                    <div key={mail.tipo} className="relative flex gap-3 pb-5 last:pb-0">
                      {i < mailsEngagement.mails.length - 1 && (
                        <span className="absolute top-3.5 left-[5px] h-full w-px bg-border" />
                      )}
                      <span className="relative mt-1.5 size-2.5 shrink-0 rounded-full bg-primary" />
                      <div className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
                        <div>
                          <div className="text-xs text-muted-foreground">{formatFechaHora(mail.enviadoAt)}</div>
                          <div className="text-sm font-semibold">{MAIL_ENGAGEMENT_LABELS[mail.tipo]}</div>
                        </div>
                        <a
                          href={`/api/admin/engagement/preview?tipo=${mail.tipo}&plan=${medico.tier}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-medium text-primary hover:underline"
                        >
                          Ver mail
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </PageEnter>
  );
}

function formatFechaHora(fecha: Date): string {
  return fecha.toLocaleString("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function iniciales(nombreCompleto: string): string {
  return nombreCompleto
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function UsoIADato({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="font-heading text-lg font-semibold tabular-nums">{value}</span>
      {sub && <span className="text-xs text-muted-foreground">{sub}</span>}
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-2">
        <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Icon className="size-3.5" />
          {label}
        </div>
        <div className="font-heading text-lg font-semibold">{value}</div>
      </CardContent>
    </Card>
  );
}
