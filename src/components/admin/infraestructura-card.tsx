import { Database, Server } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatNumero, formatUsd, getCotizacion, labelMes, mesActual } from "@/lib/admin-costos-ia";
import { formatMoneyARS } from "@/lib/admin-metrics";
import { getCostosNeon, type CostoNeonMes } from "@/lib/neon-costos";
import { costoVercelDelMes, vercelEsPro } from "@/lib/vercel-costos";
import { cn } from "@/lib/utils";

const MESES_HISTORIA = 6;

export async function InfraestructuraCard() {
  const actual = mesActual();
  const [neon, cotizacion] = await Promise.all([getCostosNeon(), getCotizacion(actual)]);

  return (
    <Card id="infraestructura" className="scroll-mt-6 py-0">
      <CardContent className="flex flex-col gap-0 p-0">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border px-5 py-4">
          <div>
            <h2 className="font-heading text-sm font-semibold">Infraestructura</h2>
            <p className="text-xs text-muted-foreground">
              Neon según el consumo que informa · Vercel por el cargo fijo del plan · se suma solo al resultado
              mensual
            </p>
          </div>
          {neon.estado === "ok" && (
            <p className="text-xs text-muted-foreground">
              Actualizado{" "}
              {new Date(neon.actualizado).toLocaleString("es-AR", {
                timeZone: "America/Argentina/Buenos_Aires",
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          )}
        </div>

        <div className="flex flex-col divide-y divide-border">
          <Proveedor
            icon={Database}
            nombre="Neon"
            plan="Base de datos · plan Launch"
            valor={
              neon.estado === "ok" ? formatUsd(neon.meses.find((m) => m.mes === actual)?.usd ?? 0) : "—"
            }
            sub={
              neon.estado === "ok"
                ? subPesos(neon.meses.find((m) => m.mes === actual)?.usd ?? 0, cotizacion?.arsPorUsd)
                : undefined
            }
          >
            {neon.estado === "sin-configurar" && (
              <p className="text-sm text-muted-foreground">
                Falta configurar <code>NEON_API_KEY</code> y <code>NEON_ORG_ID</code> en este entorno.
              </p>
            )}
            {neon.estado === "error" && <p className="text-sm text-destructive">{neon.mensaje}</p>}
            {neon.estado === "ok" && <DetalleNeon meses={neon.meses} actual={actual} />}
          </Proveedor>

          <Proveedor
            icon={Server}
            nombre="Vercel"
            plan={vercelEsPro(actual) ? "Hosting · plan Pro" : "Hosting · plan Hobby"}
            valor={formatUsd(costoVercelDelMes(actual))}
            sub={
              vercelEsPro(actual)
                ? cotizacion
                  ? `≈ ${formatMoneyARS(costoVercelDelMes(actual) * cotizacion.arsPorUsd)} · cargo fijo mensual`
                  : "cargo fijo mensual · sin cotización del dólar"
                : "sin cargo"
            }
          />
        </div>
      </CardContent>
    </Card>
  );
}

function subPesos(usd: number, arsPorUsd: number | undefined) {
  if (usd === 0) return "en curso";
  return arsPorUsd ? `≈ ${formatMoneyARS(usd * arsPorUsd)} · en curso` : "sin cotización del dólar";
}

function Proveedor({
  icon: Icon,
  nombre,
  plan,
  valor,
  sub,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  nombre: string;
  plan: string;
  valor: string;
  sub?: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 px-5 py-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
            <Icon className="size-4" />
          </div>
          <div>
            <p className="font-medium">{nombre}</p>
            <p className="text-xs text-muted-foreground">{plan}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="font-heading text-lg font-semibold tabular-nums">{valor}</p>
          {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function DetalleNeon({ meses, actual }: { meses: CostoNeonMes[]; actual: string }) {
  const mesActualData = meses.find((m) => m.mes === actual);
  const historia = meses.slice(-MESES_HISTORIA);
  const maximo = Math.max(...historia.map((m) => m.usd), 0.01);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="flex flex-col gap-2">
        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Por proyecto · {labelMes(actual).toLowerCase()}
        </p>
        {!mesActualData || mesActualData.proyectos.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin consumo registrado este mes.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground">
                  <th className="py-2 pr-3 text-left font-medium">Proyecto</th>
                  <th className="px-3 py-2 text-right font-medium">Cómputo</th>
                  <th className="px-3 py-2 text-right font-medium">Storage</th>
                  <th className="py-2 pl-3 text-right font-medium">Costo</th>
                </tr>
              </thead>
              <tbody>
                {mesActualData.proyectos.map((p) => (
                  <tr key={p.projectId} className="border-b border-border last:border-0">
                    <td className="py-2 pr-3 font-medium">{p.nombre}</td>
                    <td className="px-3 py-2 text-right text-muted-foreground tabular-nums">
                      {formatNumero(p.cuHoras, 1)} CU-h
                    </td>
                    <td className="px-3 py-2 text-right text-muted-foreground tabular-nums">
                      {formatNumero(p.storageGb * 1000, 0)} MB
                    </td>
                    <td className="py-2 pl-3 text-right tabular-nums">{formatUsd(p.usd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Últimos meses</p>
        <ul className="flex flex-col gap-1.5">
          {historia.map((m) => (
            <li key={m.mes} className="grid grid-cols-[4.5rem_1fr_auto] items-center gap-3 text-sm">
              <span className={cn("text-muted-foreground", m.mes === actual && "font-medium text-foreground")}>
                {labelMes(m.mes).slice(0, 3)} {m.mes.slice(2, 4)}
              </span>
              <span className="h-1.5 overflow-hidden rounded-full bg-muted">
                <span
                  className="block h-full rounded-full bg-primary/70"
                  style={{ width: `${(m.usd / maximo) * 100}%` }}
                />
              </span>
              <span className="text-right tabular-nums">{formatUsd(m.usd)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function InfraestructuraCardSkeleton() {
  return (
    <Card className="py-0">
      <CardContent className="flex flex-col gap-4 p-5">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-10 w-full" />
      </CardContent>
    </Card>
  );
}
