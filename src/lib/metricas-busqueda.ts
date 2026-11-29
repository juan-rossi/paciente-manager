import { prisma } from "@/lib/prisma";
import { formatDateParamBA } from "@/lib/timezone";
import { ORIGENES_BUSQUEDA, type OrigenBusqueda } from "@/lib/metricas-busqueda-origen";

export type CampoMetrica = "impresiones" | "visitas" | "reservas";

// Cuántos días cubre la columna "últimos días" del panel de admin.
export const DIAS_RECIENTES = 30;

// Una columna `@db.Date` se guarda como la medianoche UTC del día: se arma
// con el día calendario de Argentina, no con el del server (corre en UTC).
function fechaDB(date: Date): Date {
  return new Date(`${formatDateParamBA(date)}T00:00:00.000Z`);
}

/**
 * Suma 1 al contador `campo` del día de hoy para cada médico. Solo cuenta
 * médicos que existen (los ids vienen del navegador). Si falla no rompe el
 * pedido que lo dispara: una métrica perdida no le importa al paciente.
 */
export async function registrarMetricaBusqueda(
  doctorIds: string[],
  origen: OrigenBusqueda,
  campo: CampoMetrica
): Promise<void> {
  const unicos = [...new Set(doctorIds)];
  if (unicos.length === 0) return;
  try {
    const existentes = await prisma.user.findMany({
      where: { id: { in: unicos }, role: "DOCTOR" },
      select: { id: true },
    });
    const fecha = fechaDB(new Date());
    // Upserts sobre la clave primaria: Prisma los resuelve con un
    // `INSERT ... ON CONFLICT`, así que dos pedidos simultáneos no chocan.
    await prisma.$transaction(
      existentes.map(({ id }) =>
        prisma.metricaBusqueda.upsert({
          where: { doctorId_fecha_origen: { doctorId: id, fecha, origen } },
          create: { doctorId: id, fecha, origen, [campo]: 1 },
          update: { [campo]: { increment: 1 } },
        })
      )
    );
  } catch (error) {
    console.error("[metricas-busqueda] no se pudo registrar", error);
  }
}

type Totales = Record<CampoMetrica, number>;

export type MetricasBusquedaMedico = {
  porOrigen: Record<OrigenBusqueda, { recientes: Totales; historico: Totales }>;
  total: { recientes: Totales; historico: Totales };
  // Primer día con algún registro: desde cuándo hay datos.
  desde: Date | null;
};

function vacio(): Totales {
  return { impresiones: 0, visitas: 0, reservas: 0 };
}

function sumar(a: Totales, b: Totales) {
  a.impresiones += b.impresiones;
  a.visitas += b.visitas;
  a.reservas += b.reservas;
}

export async function getMetricasBusquedaMedico(doctorId: string): Promise<MetricasBusquedaMedico> {
  const corte = fechaDB(new Date(Date.now() - (DIAS_RECIENTES - 1) * 24 * 60 * 60 * 1000));
  const [historico, recientes, primero] = await Promise.all([
    prisma.metricaBusqueda.groupBy({
      by: ["origen"],
      where: { doctorId },
      _sum: { impresiones: true, visitas: true, reservas: true },
    }),
    prisma.metricaBusqueda.groupBy({
      by: ["origen"],
      where: { doctorId, fecha: { gte: corte } },
      _sum: { impresiones: true, visitas: true, reservas: true },
    }),
    prisma.metricaBusqueda.findFirst({ where: { doctorId }, orderBy: { fecha: "asc" }, select: { fecha: true } }),
  ]);

  const porOrigen = Object.fromEntries(
    ORIGENES_BUSQUEDA.map((o) => [o, { recientes: vacio(), historico: vacio() }])
  ) as MetricasBusquedaMedico["porOrigen"];
  const total = { recientes: vacio(), historico: vacio() };

  for (const [filas, clave] of [
    [historico, "historico"],
    [recientes, "recientes"],
  ] as const) {
    for (const fila of filas) {
      if (!(ORIGENES_BUSQUEDA as readonly string[]).includes(fila.origen)) continue;
      const t: Totales = {
        impresiones: fila._sum.impresiones ?? 0,
        visitas: fila._sum.visitas ?? 0,
        reservas: fila._sum.reservas ?? 0,
      };
      sumar(porOrigen[fila.origen as OrigenBusqueda][clave], t);
      sumar(total[clave], t);
    }
  }

  // `fecha` es medianoche UTC: se corre al mediodía para que formatearla en
  // horario de Argentina no la muestre como el día anterior.
  const desde = primero ? new Date(primero.fecha.getTime() + 12 * 60 * 60 * 1000) : null;
  return { porOrigen, total, desde };
}
