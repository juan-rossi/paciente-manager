import { Suspense } from "react";
import { getGastos } from "@/lib/admin-gastos";
import { InfraestructuraCard, InfraestructuraCardSkeleton } from "@/components/admin/infraestructura-card";
import { GastosScreen } from "@/components/admin/gastos-screen";
import { PageEnter } from "@/components/page-transition";
import { verificarAdminEnPagina } from "@/lib/admin-page";

export const dynamic = "force-dynamic";

export default async function AdminGastosPage() {
  await verificarAdminEnPagina();
  const gastos = (await getGastos()).map((g) => ({
    id: g.id,
    fecha: g.fecha.toISOString(),
    descripcion: g.descripcion,
    monto: g.monto,
  }));

  return (
    <PageEnter>
      <div className="flex flex-col gap-8">
        <GastosScreen initialGastos={gastos} />
        {/* Neon puede tardar en responder: la tabla de gastos no lo espera. */}
        <Suspense fallback={<InfraestructuraCardSkeleton />}>
          <InfraestructuraCard />
        </Suspense>
      </div>
    </PageEnter>
  );
}
