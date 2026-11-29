import { ArrowRight, Search, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";

// Franja propia en el color secundario de la marca (celeste, no el indigo de
// los CTAs para médicos) -- separa a propósito las dos audiencias del sitio:
// el resto del home le habla al médico que se registra, esta franja le
// habla al paciente que busca un médico.
//
// Con la orientación habilitada, la franja se abre en dos caminos según lo
// que el paciente ya sabe: si no sabe a qué especialista ir, /orientacion; si
// ya sabe, el directorio. Las dos preguntas se explican entre sí.
export function DirectorioBanner({ orientacionDisponible = false }: { orientacionDisponible?: boolean }) {
  if (!orientacionDisponible) return <BannerSoloDirectorio />;

  return (
    <section aria-labelledby="pacientes-titulo" className="border-y border-border/60 bg-brand-secondary/5">
      <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-8 sm:py-10">
        <div className="flex items-center gap-3.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-secondary text-white">
            <Search className="size-4.5" />
          </span>
          <div>
            <h2 id="pacientes-titulo" className="font-heading text-[15px] font-bold">
              ¿Sos paciente?
            </h2>
            <p className="text-[13.5px] text-muted-foreground">Te ayudamos a encontrar al profesional indicado.</p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <CaminoPaciente
            icon={Stethoscope}
            pregunta="¿No sabés a qué especialista ir?"
            texto="Contanos qué te pasa y te decimos qué profesional te conviene consultar. Gratis y sin registrarte."
            href="/orientacion"
            cta="Orientame"
            destacado
          />
          <CaminoPaciente
            icon={Search}
            pregunta="¿Ya sabés qué especialidad buscás?"
            texto="Explorá el directorio de Semio360, filtrá por especialidad y ciudad y reservá tu turno online."
            href="/directorio"
            cta="Ver directorio"
          />
        </div>
      </div>
    </section>
  );
}

function CaminoPaciente({
  icon: Icon,
  pregunta,
  texto,
  href,
  cta,
  destacado = false,
}: {
  icon: typeof Search;
  pregunta: string;
  texto: string;
  href: string;
  cta: string;
  destacado?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-border/60 bg-card p-5">
      <div className="flex flex-col gap-1">
        <h3 className="flex items-center gap-2 font-heading text-[15px] font-semibold">
          <Icon className="size-4 shrink-0 text-brand-secondary" />
          {pregunta}
        </h3>
        <p className="text-[13.5px] leading-relaxed text-muted-foreground">{texto}</p>
      </div>
      {/* <a> nativo a propósito, no next/link -- ver el comentario en
          site-header.tsx sobre el conflicto de ScrollStory (GSAP
          ScrollTrigger con pin) con una transición del lado del cliente. */}
      <Button
        variant={destacado ? "default" : "outline"}
        className={
          destacado
            ? "mt-auto self-start bg-brand-secondary text-white hover:bg-brand-secondary/90"
            : "mt-auto self-start border-brand-secondary text-brand-secondary hover:bg-brand-secondary/10"
        }
        nativeButton={false}
        render={<a href={href} />}
      >
        {cta}
        <ArrowRight className="size-4" data-icon="inline-end" />
      </Button>
    </div>
  );
}

// Versión de una línea, mientras la orientación esté apagada.
function BannerSoloDirectorio() {
  return (
    <section className="border-y border-border/60 bg-brand-secondary/5">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-6 sm:flex-row">
        <div className="flex items-center gap-3.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-secondary text-white">
            <Search className="size-4.5" />
          </span>
          <div>
            <p className="font-heading text-[15px] font-bold">
              ¿Sos paciente y buscás un profesional de confianza?
            </p>
            <p className="text-[13.5px] text-muted-foreground">
              Explorá el directorio público de Semio360, filtrá por especialidad y ciudad.
            </p>
          </div>
        </div>
        {/* <a> nativo a propósito, no next/link -- ver el comentario en
            site-header.tsx sobre el conflicto de ScrollStory (GSAP
            ScrollTrigger con pin) con una transición del lado del cliente. */}
        <Button
          variant="outline"
          className="shrink-0 border-brand-secondary text-brand-secondary hover:bg-brand-secondary/10"
          nativeButton={false}
          // eslint-disable-next-line @next/next/no-html-link-for-pages
          render={<a href="/directorio" />}
        >
          Ver directorio
          <ArrowRight className="size-4" data-icon="inline-end" />
        </Button>
      </div>
    </section>
  );
}
