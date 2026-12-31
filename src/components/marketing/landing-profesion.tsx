import Link from "next/link";
import { ArrowRight, Check, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Landing "Software para <profesión>": una por profesión, con contenido
// propio (no la home con otro título). La estructura está pensada para que
// buscadores y motores de IA puedan citarla: el h1 responde la búsqueda, el
// primer párrafo es una respuesta directa, la franja "En resumen" da los datos
// sueltos (precio, prueba, normativa) y las preguntas frecuentes se leen
// abiertas (también van en el JSON-LD). La pantalla del hero es propia de
// cada profesión (ver `pantallas-profesion.tsx`).

export type FuncionProfesion = { icon: LucideIcon; titulo: string; texto: string };
export type PreguntaProfesion = { q: string; a: string };
export type PlanProfesion = { nombre: string; precio: string; detalle: string; incluye: string[] };
export type ComparacionProfesion = { aspecto: string; antes: string; semio: string };

type Props = {
  plural: string;
  titulo: string;
  respuesta: string;
  pantalla: React.ReactNode;
  cta: string;
  resumen: { termino: string; valor: string }[];
  funcionesTitulo: string;
  funciones: FuncionProfesion[];
  comparativa: ComparacionProfesion[];
  planes: PlanProfesion[];
  preguntas: PreguntaProfesion[];
  // Texto visible "Actualizado: ..." -- los motores de IA priorizan lo reciente.
  actualizado: string;
  directorio?: { href: string; texto: string };
};

const SIGNUP = "/signup?plan=PREMIUM";

function Titulo({ kicker, children, id }: { kicker: string; children: React.ReactNode; id?: string }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-bold tracking-wide text-primary uppercase">{kicker}</p>
      <h2 id={id} className="font-heading text-3xl font-extrabold tracking-tight text-balance">
        {children}
      </h2>
    </div>
  );
}

export function LandingProfesion(p: Props) {
  return (
    <div className="pb-20 sm:pb-28">
      {/* Hero: texto + pantalla de la profesión */}
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-14 pb-12 sm:pt-20 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:pb-16">
        <div className="flex flex-col gap-6">
          <nav aria-label="Ruta" className="text-sm text-muted-foreground">
            <Link href="/" className="hover:text-foreground">Inicio</Link>
            <span className="mx-1.5" aria-hidden>/</span>
            <span className="text-foreground">Software para {p.plural}</span>
          </nav>
          <h1 className="font-heading text-4xl leading-[1.08] font-extrabold tracking-tight text-balance sm:text-5xl lg:text-[2.75rem]">
            {p.titulo}
          </h1>
          <p className="text-lg leading-relaxed text-pretty text-muted-foreground">{p.respuesta}</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <Button size="lg" nativeButton={false} render={<Link href={SIGNUP} rel="nofollow" />}>
              {p.cta}
            </Button>
            <Link href="#precios" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline underline-offset-4">
              Ver precios <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
            {["Sin tarjeta", "Sin instalar nada", "Migración de pacientes sin cargo"].map((t) => (
              <li key={t} className="inline-flex items-center gap-1.5">
                <Check className="size-4 text-primary" aria-hidden />
                {t}
              </li>
            ))}
          </ul>
        </div>
        <div className="mx-auto w-full max-w-lg lg:max-w-none">{p.pantalla}</div>
      </section>

      {/* En resumen */}
      <section aria-labelledby="resumen" className="mx-auto max-w-6xl px-4">
        <div className="flex flex-col gap-5 rounded-2xl border border-primary/15 bg-primary/[0.04] p-6 sm:p-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="resumen" className="text-sm font-bold tracking-wide text-primary uppercase">En resumen</h2>
            <p className="text-xs text-muted-foreground">Actualizado: {p.actualizado}</p>
          </div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4">
            {p.resumen.map((r) => (
              <div key={r.termino} className="flex flex-col gap-1">
                <dt className="text-sm text-muted-foreground">{r.termino}</dt>
                <dd className="font-semibold">{r.valor}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Funciones: banda de fondo a todo el ancho, para cortar el ritmo de la
          página; el contenido mantiene el ancho de las demás secciones. */}
      <section className="mt-20 border-y border-border/60 bg-muted/50 py-16 sm:mt-24 sm:py-20">
        <div className="mx-auto max-w-6xl px-4">
          <Titulo kicker="Qué incluye">{p.funcionesTitulo}</Titulo>
          <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {p.funciones.map((f, i) => (
              <li key={f.titulo} className="flex flex-col gap-4 rounded-2xl border border-border/70 bg-card p-6 shadow-[0_1px_2px_rgba(35,42,59,0.04)]">
                <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <f.icon className="size-5" aria-hidden />
                </span>
                <div className="flex flex-col gap-2">
                  <h3 className="font-heading text-lg font-bold">
                    <span className="sr-only">{i + 1}. </span>
                    {f.titulo}
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{f.texto}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Comparativa */}
      <section className="mx-auto max-w-6xl px-4 pt-16 sm:pt-20">
        <Titulo kicker="Comparativa">Comparado con papel o Excel</Titulo>
        <div className="mt-8 overflow-x-auto rounded-2xl border border-border/70 bg-card">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-muted/60">
              <tr>
                <th scope="col" className="px-5 py-3.5 font-semibold"><span className="sr-only">Aspecto</span></th>
                <th scope="col" className="px-5 py-3.5 font-semibold text-muted-foreground">Papel, Word o Excel</th>
                <th scope="col" className="px-5 py-3.5 font-semibold text-primary">Semio360</th>
              </tr>
            </thead>
            <tbody>
              {p.comparativa.map((c) => (
                <tr key={c.aspecto} className="border-t border-border/70">
                  <th scope="row" className="px-5 py-4 font-medium">{c.aspecto}</th>
                  <td className="px-5 py-4 text-muted-foreground">{c.antes}</td>
                  <td className="px-5 py-4">
                    <span className="inline-flex items-start gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                      {c.semio}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Precios */}
      <section id="precios" className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-20 sm:pt-24">
        <div>
          <Titulo kicker="Precios">Cuánto cuesta</Titulo>
          <p className="mt-3 max-w-xl text-muted-foreground">
            En pesos argentinos, por profesional. Pagando de 6 a 24 meses por adelantado hay descuento.
          </p>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {p.planes.map((plan, i) => {
            const destacado = i === p.planes.length - 1;
            return (
              <div
                key={plan.nombre}
                className={cn(
                  "flex flex-col gap-4 rounded-2xl bg-card p-6 sm:p-8",
                  destacado ? "border-2 border-primary" : "border border-border/70"
                )}
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-heading text-xl font-bold">{plan.nombre}</h3>
                    {destacado && (
                      <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground">Recomendado</span>
                    )}
                  </div>
                  <p className="mt-2">
                    <span className="font-heading text-3xl font-extrabold">{plan.precio}</span>
                    <span className="text-muted-foreground"> /mes</span>
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">{plan.detalle}</p>
                </div>
                <ul className="flex flex-col gap-2 border-t border-border/70 pt-4 text-sm">
                  {plan.incluye.map((item) => (
                    <li key={item} className="flex gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      {/* Preguntas frecuentes: abiertas, así se leen y se citan enteras */}
      <section className="mx-auto max-w-6xl px-4 pt-20 sm:pt-24">
        <Titulo kicker="Preguntas frecuentes">Lo que más nos preguntan</Titulo>
        <div className="mt-8 grid gap-x-12 sm:grid-cols-2">
          {p.preguntas.map((q) => (
            <div key={q.q} className="flex flex-col gap-2 border-t border-border/70 py-6">
              <h3 className="font-semibold">{q.q}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{q.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Cierre */}
      <section className="mx-auto max-w-6xl px-4 pt-16 sm:pt-20">
        <div className="flex flex-col items-center gap-6 rounded-3xl bg-primary px-6 py-14 text-center text-primary-foreground sm:py-16">
          <h2 className="font-heading text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">
            Probalo con tus pacientes, sin compromiso
          </h2>
          <Button
            size="lg"
            variant="secondary"
            nativeButton={false}
            render={<Link href={SIGNUP} rel="nofollow" />}
          >
            {p.cta}
          </Button>
          {p.directorio && (
            <p className="text-sm text-primary-foreground/80">
              ¿Buscás un profesional?{" "}
              <Link href={p.directorio.href} className="font-medium text-primary-foreground underline underline-offset-4">
                {p.directorio.texto}
              </Link>
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
