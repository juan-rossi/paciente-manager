import { Search } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { formatNumero } from "@/lib/admin-costos-ia";
import { formatFechaCorta } from "@/lib/admin-metrics";
import { DIAS_RECIENTES, type CampoMetrica, type MetricasBusquedaMedico } from "@/lib/metricas-busqueda";

const COLUMNAS: { campo: CampoMetrica; label: string }[] = [
  { campo: "impresiones", label: "Apariciones" },
  { campo: "visitas", label: "Visitas al perfil" },
  { campo: "reservas", label: "Turnos reservados" },
];

function porcentaje(parte: number, total: number): string {
  return total > 0 ? `${formatNumero((parte / total) * 100, 1)} %` : "—";
}

// Métricas del médico en las búsquedas públicas (directorio y orientación).
// Server component: los datos vienen de `getMetricasBusquedaMedico`.
export function MetricasBusquedaCard({ metricas }: { metricas: MetricasBusquedaMedico }) {
  const filas = [
    { label: "Orientación", datos: metricas.porOrigen.orientacion },
    { label: "Directorio", datos: metricas.porOrigen.directorio },
  ];
  const { recientes } = metricas.total;

  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="flex items-center gap-1.5 font-heading text-sm font-semibold">
            <Search className="size-3.5 text-primary" />
            Búsquedas públicas
          </h2>
          <p className="text-xs text-muted-foreground">
            Últimos {DIAS_RECIENTES} días; debajo, el total
            {metricas.desde ? ` desde el ${formatFechaCorta(metricas.desde)}` : ""}.
          </p>
        </div>

        {metricas.desde === null ? (
          <p className="rounded-lg bg-muted/50 px-3.5 py-3 text-sm text-muted-foreground">
            Todavía no apareció en ninguna búsqueda del directorio ni de la orientación.
          </p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="pb-2 text-left font-medium">Origen</th>
                    {COLUMNAS.map((c) => (
                      <th key={c.campo} className="pb-2 text-right font-medium">
                        {c.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...filas, { label: "Total", datos: metricas.total }].map((fila) => {
                    const esTotal = fila.label === "Total";
                    return (
                      <tr key={fila.label} className={esTotal ? "font-semibold" : "border-b border-border/60"}>
                        <td className="py-2.5 pr-3 align-top">{fila.label}</td>
                        {COLUMNAS.map((c) => (
                          <td key={c.campo} className="py-2.5 pl-3 text-right align-top tabular-nums">
                            <div className="font-heading">{formatNumero(fila.datos.recientes[c.campo])}</div>
                            <div className="text-xs font-normal text-muted-foreground">
                              {formatNumero(fila.datos.historico[c.campo])} en total
                            </div>
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="grid grid-cols-2 gap-4 border-t border-border pt-4">
              <Tasa
                label="Entran al perfil"
                valor={porcentaje(recientes.visitas, recientes.impresiones)}
                detalle="de las veces que aparece"
              />
              <Tasa
                label="Reservan turno"
                valor={porcentaje(recientes.reservas, recientes.visitas)}
                detalle="de las visitas al perfil"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Una aparición cuenta cuando su tarjeta se ve en pantalla en los resultados; una visita, cuando el
              visitante hace click para entrar a su perfil; un turno, cuando reserva online después de llegar desde
              esa búsqueda (en la misma pestaña).
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function Tasa({ label, valor, detalle }: { label: string; valor: string; detalle: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="font-heading text-lg font-semibold tabular-nums">{valor}</span>
      <span className="text-xs text-muted-foreground">
        {detalle} · {DIAS_RECIENTES} días
      </span>
    </div>
  );
}
