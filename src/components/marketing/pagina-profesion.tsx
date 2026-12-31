import type { Metadata } from "next";
import { LandingProfesion } from "@/components/marketing/landing-profesion";
import { JsonLd } from "@/components/seo/json-ld";
import { especialidadPath } from "@/lib/especialidad";
import { teleconsultaHabilitada } from "@/lib/feature-flags";
import { armarComparativa, armarPlanes, pesos, type LandingProfesionDef } from "@/lib/landings-profesion";
import { PLAN_PRICING, TRIAL_DIAS } from "@/lib/plan";
import { PANTALLAS_PROFESION } from "./pantallas-profesion";
import { landingProfesionJsonLd } from "@/lib/seo";

// Página "Software para <profesión>" a partir de su entrada en
// `src/lib/landings-profesion.ts`. Cada ruta es un archivo de 5 líneas que la
// usa (ver `src/app/(marketing)/software-para-psicologos/page.tsx`).

export function metadataProfesion(def: LandingProfesionDef): Metadata {
  const path = `/${def.slug}`;
  return {
    title: { absolute: def.title },
    description: def.description,
    alternates: { canonical: path },
    openGraph: {
      title: def.title,
      description: def.description,
      url: path,
      siteName: "Semio360",
      locale: "es_AR",
      type: "website",
      images: ["/opengraph-image"],
    },
  };
}

export function PaginaProfesion({ def }: { def: LandingProfesionDef }) {
  // El flag se lee en cada request: las rutas exportan `dynamic = "force-dynamic"`.
  const ctx = { conTeleconsulta: teleconsultaHabilitada() };
  const preguntas = def.preguntas(ctx);
  const Pantalla = PANTALLAS_PROFESION[def.slug];

  return (
    <>
      <JsonLd
        data={landingProfesionJsonLd({
          path: `/${def.slug}`,
          nombre: def.title,
          descripcion: def.description,
          audiencia: def.audiencia,
          migaja: `Software para ${def.plural}`,
          preguntas,
        })}
      />
      <LandingProfesion
        plural={def.plural}
        titulo={def.h1}
        respuesta={def.respuesta}
        pantalla={Pantalla ? <Pantalla /> : null}
        cta={`Probar Premium gratis ${TRIAL_DIAS.PREMIUM} días`}
        resumen={[
          { termino: "Precio", valor: `Desde ${pesos(PLAN_PRICING.BASICA.MENSUAL)}/mes` },
          { termino: "Prueba", valor: "Gratis, sin tarjeta" },
          { termino: "Instalación", valor: "Ninguna, es web" },
          { termino: "Normativa", valor: "Ley 26.529" },
        ]}
        funcionesTitulo={def.funcionesTitulo}
        funciones={def.funciones(ctx)}
        comparativa={armarComparativa(def.comparativa)}
        planes={armarPlanes(def.planes, ctx)}
        preguntas={preguntas}
        actualizado={def.actualizado}
        directorio={
          def.directorio
            ? { href: especialidadPath(def.directorio.especialidad), texto: def.directorio.texto }
            : undefined
        }
      />
    </>
  );
}
