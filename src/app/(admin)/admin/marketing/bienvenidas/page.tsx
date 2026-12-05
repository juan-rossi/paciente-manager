import { BienvenidasScreen, type BienvenidaFila } from "@/components/admin/bienvenidas-screen";
import { formatFechaCorta } from "@/lib/admin-metrics";
import {
  contarBienvenidas,
  getBienvenidas,
  getExcluidos,
  type BienvenidaMedico,
} from "@/lib/marketing-bienvenidas";
import { PageEnter } from "@/components/page-transition";
import { verificarAdminEnPagina } from "@/lib/admin-page";

export const dynamic = "force-dynamic";

function aFila(m: BienvenidaMedico): BienvenidaFila {
  return {
    id: m.id,
    nombreCompleto: m.nombreCompleto,
    especialidad: m.especialidad,
    ciudades: m.ciudades,
    agendaVirtual: m.agendaVirtual,
    url: m.url,
    generoSugerido: m.generoSugerido,
    genero: m.genero,
    altaTexto: formatFechaCorta(m.altaAt),
    publicadaTexto: m.publicadaAt ? formatFechaCorta(m.publicadaAt) : null,
  };
}

type SearchParams = Promise<{ estado?: string }>;

export default async function AdminBienvenidasPage({ searchParams }: { searchParams: SearchParams }) {
  await verificarAdminEnPagina();
  const sp = await searchParams;
  const estado = sp.estado === "publicadas" ? "publicadas" : "pendientes";

  const [medicos, conteo, excluidos] = await Promise.all([
    getBienvenidas(estado),
    contarBienvenidas(),
    getExcluidos(),
  ]);

  return (
    <PageEnter>
      <div className="flex flex-col gap-4">
        <BienvenidasScreen
          estado={estado}
          conteo={conteo}
          medicos={medicos.map(aFila)}
          excluidos={{
            total: excluidos.total,
            medicos: excluidos.medicos.map((m) => ({ ...aFila(m), faltantes: m.faltantes })),
          }}
        />
      </div>
    </PageEnter>
  );
}
