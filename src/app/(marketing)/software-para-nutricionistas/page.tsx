import { metadataProfesion, PaginaProfesion } from "@/components/marketing/pagina-profesion";
import { landingPorSlug } from "@/lib/landings-profesion";

export const dynamic = "force-dynamic";

const def = landingPorSlug("software-para-nutricionistas");
export const metadata = metadataProfesion(def);

export default function Page() {
  return <PaginaProfesion def={def} />;
}
