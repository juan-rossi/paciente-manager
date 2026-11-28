import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BadgeCheck, CalendarCheck, Lock } from "lucide-react";
import { OrientacionFlujo } from "@/components/marketing/orientacion-flujo";
import { SectionHeading } from "@/components/marketing/section-heading";
import { orientacionIaHabilitada } from "@/lib/feature-flags";

// El flag se lee en cada request (no en el build).
export const dynamic = "force-dynamic";

const title = "¿A qué especialista tengo que ir? Contanos qué te pasa";
const description =
  "Contanos tus síntomas con tus palabras y te decimos qué especialista te conviene consultar, con profesionales verificados para reservar turno online.";

export const metadata: Metadata = {
  title,
  description,
  // Landing de campañas pagas: no se indexa hasta que pase la revisión legal y
  // se decida si conviene en buscadores.
  robots: { index: false, follow: false },
  openGraph: { title, description, url: "/orientacion", siteName: "Semio360", locale: "es_AR", type: "website", images: ["/opengraph-image"] },
};

const CONFIANZA = [
  { icon: BadgeCheck, texto: "Profesionales con perfil verificado" },
  { icon: CalendarCheck, texto: "Gratis y sin registrarte" },
  { icon: Lock, texto: "No guardamos lo que escribís" },
];

const PASOS = [
  { titulo: "Contanos qué te pasa", texto: "Con tus palabras, como se lo contarías a un amigo." },
  { titulo: "Te orientamos", texto: "Te decimos qué tipo de profesional te conviene consultar y con qué urgencia." },
  { titulo: "Reservá tu turno", texto: "Elegí un profesional del directorio y sacá turno online." },
];

export default function OrientacionPage() {
  if (!orientacionIaHabilitada()) notFound();

  return (
    <>
      <section className="relative overflow-hidden pt-6 pb-12 sm:pt-16 sm:pb-20">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10"
          style={{
            background:
              "radial-gradient(55% 60% at 50% 0%, color-mix(in oklch, var(--primary) 16%, transparent), transparent)",
          }}
        />
        <div className="mx-auto max-w-6xl px-4">
          <div className="mx-auto max-w-2xl pb-8 sm:pb-10">
            <SectionHeading
              as="h1"
              kicker="Orientación gratuita"
              title="¿No sabés a qué especialista ir?"
              description="Contanos qué te pasa y te decimos qué profesional te conviene consultar. Después elegís uno y reservás tu turno."
            />
            <ul className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
              {CONFIANZA.map(({ icon: Icon, texto }) => (
                <li key={texto} className="flex items-center gap-1.5">
                  <Icon className="size-4 text-primary" /> {texto}
                </li>
              ))}
            </ul>
          </div>

          <OrientacionFlujo />
        </div>
      </section>

      <section aria-labelledby="orientacion-como-funciona" className="border-t border-border/60 bg-muted/20 py-12 sm:py-16">
        <div className="mx-auto max-w-4xl px-4">
          <h2 id="orientacion-como-funciona" className="text-center text-lg font-semibold tracking-tight">
            Cómo funciona
          </h2>
          <ol className="mt-8 grid gap-6 sm:grid-cols-3">
            {PASOS.map((paso, i) => (
              <li key={paso.titulo} className="flex flex-col gap-2 rounded-2xl border border-border/60 bg-card p-5">
                <span className="flex size-8 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary tabular-nums">
                  {i + 1}
                </span>
                <h3 className="font-semibold">{paso.titulo}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{paso.texto}</p>
              </li>
            ))}
          </ol>
          <p className="mx-auto mt-10 max-w-2xl text-center text-xs leading-relaxed text-muted-foreground">
            La orientación la genera un sistema de inteligencia artificial a partir de lo que escribís. No es un diagnóstico ni
            reemplaza la consulta con un profesional. Ante una emergencia llamá al 107 o al 911.
          </p>
        </div>
      </section>
    </>
  );
}
