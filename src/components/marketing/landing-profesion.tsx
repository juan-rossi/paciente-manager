import Link from "next/link";
import { Check, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "./section-heading";

// Landing "Software para <profesión>": una por profesión, con contenido
// propio (no la home con otro título). La estructura está pensada para que
// buscadores y motores de IA puedan citarla: el h1 responde la búsqueda y el
// primer párrafo es una respuesta directa de 2-3 frases; después funciones
// reales, precio y preguntas frecuentes (que también van en el JSON-LD).

export type FuncionProfesion = { icon: LucideIcon; titulo: string; texto: string };
export type PreguntaProfesion = { q: string; a: string };
export type PlanProfesion = { nombre: string; precio: string; detalle: string; incluye: string[] };

type Props = {
  kicker: string;
  titulo: string;
  respuesta: string;
  funcionesTitulo: string;
  funciones: FuncionProfesion[];
  planes: PlanProfesion[];
  preguntas: PreguntaProfesion[];
  // Texto visible "Actualizado: ..." -- los motores de IA priorizan lo reciente.
  actualizado: string;
  directorio?: { href: string; texto: string };
};

export function LandingProfesion({
  kicker,
  titulo,
  respuesta,
  funcionesTitulo,
  funciones,
  planes,
  preguntas,
  actualizado,
  directorio,
}: Props) {
  return (
    <div className="pb-20 sm:pb-28">
      {/* Hero: h1 + respuesta directa + CTA */}
      <section className="mx-auto max-w-3xl px-4 pt-16 pb-14 text-center sm:pt-24 sm:pb-20">
        <p className="text-sm font-bold tracking-wide text-primary uppercase">{kicker}</p>
        <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-tight text-balance sm:text-5xl">{titulo}</h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-pretty text-muted-foreground">{respuesta}</p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button size="lg" nativeButton={false} render={<Link href="/signup?plan=PREMIUM" rel="nofollow" />}>
            Probar gratis
          </Button>
          <Button size="lg" variant="outline" nativeButton={false} render={<Link href="#precios" />}>
            Ver precios
          </Button>
        </div>
        <p className="mt-4 text-sm text-muted-foreground">Sin tarjeta de crédito · Sin instalar nada</p>
      </section>

      {/* Funciones */}
      <section className="border-t border-border/60 py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4">
          <SectionHeading kicker="Qué incluye" title={funcionesTitulo} />
          <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {funciones.map((f) => (
              <li key={f.titulo} className="flex flex-col gap-3 rounded-2xl border border-border/60 bg-card p-6">
                <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <f.icon className="size-5" aria-hidden />
                </span>
                <h3 className="font-heading text-lg font-bold">{f.titulo}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{f.texto}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Precios */}
      <section id="precios" className="scroll-mt-20 border-t border-border/60 py-16 sm:py-24">
        <div className="mx-auto max-w-4xl px-4">
          <SectionHeading
            kicker="Precios"
            title="Cuánto cuesta"
            description="Precios en pesos argentinos, por profesional. Pagando 6 a 24 meses por adelantado hay descuento."
          />
          <div className="mt-12 grid gap-4 sm:grid-cols-2">
            {planes.map((p) => (
              <div key={p.nombre} className="flex flex-col gap-4 rounded-2xl border border-border/60 bg-card p-6 sm:p-8">
                <div>
                  <h3 className="font-heading text-xl font-bold">{p.nombre}</h3>
                  <p className="mt-2">
                    <span className="font-heading text-3xl font-extrabold">{p.precio}</span>
                    <span className="text-muted-foreground"> /mes</span>
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">{p.detalle}</p>
                </div>
                <ul className="flex flex-col gap-2 border-t border-border/60 pt-4 text-sm">
                  {p.incluye.map((i) => (
                    <li key={i} className="flex gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                      <span>{i}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Preguntas frecuentes */}
      <section className="border-t border-border/60 py-16 sm:py-24">
        <div className="mx-auto max-w-3xl px-4">
          <SectionHeading kicker="Preguntas frecuentes" title="Lo que más nos preguntan" />
          <div className="mt-12 flex flex-col divide-y divide-border/60 rounded-2xl border border-border/60 bg-card">
            {preguntas.map((p) => (
              // <details> nativo: el texto de la respuesta queda en el HTML
              // aunque esté cerrado, así lo leen los rastreadores.
              <details key={p.q} className="group px-6 py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
                  <h3>{p.q}</h3>
                  <span aria-hidden className="text-xl leading-none text-muted-foreground transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{p.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Cierre */}
      <section className="border-t border-border/60 pt-16 sm:pt-24">
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-6 px-4 text-center">
          <h2 className="font-heading text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">
            Probalo con tus pacientes, sin compromiso
          </h2>
          <Button size="lg" nativeButton={false} render={<Link href="/signup?plan=PREMIUM" rel="nofollow" />}>
            Empezar gratis
          </Button>
          {directorio && (
            <p className="text-sm text-muted-foreground">
              ¿Buscás un profesional?{" "}
              <Link href={directorio.href} className="font-medium text-primary underline-offset-4 hover:underline">
                {directorio.texto}
              </Link>
            </p>
          )}
          <p className="text-xs text-muted-foreground">Actualizado: {actualizado}</p>
        </div>
      </section>
    </div>
  );
}
