import { Lock, Paperclip } from "lucide-react";
import { cn } from "@/lib/utils";

// Mini pantallas del producto para el hero de cada landing "Software para
// <profesión>": una por profesión, con lo que la diferencia (odontograma,
// percentiles, sesiones...). Son ilustraciones estáticas con datos de
// ejemplo, no capturas: cada elemento tiene que existir en la pantalla real
// de esa especialidad. Decorativas para lectores de pantalla (`aria-hidden`):
// lo que muestran ya está dicho en el texto de la página.

function Ventana({ titulo, subtitulo, alerta, children }: {
  titulo: string;
  subtitulo: string;
  alerta?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      aria-hidden
      className="flex flex-col gap-5 rounded-2xl border border-border/70 bg-card p-5 shadow-[0_24px_60px_-24px_rgba(35,42,59,0.28)] sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">{titulo}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{subtitulo}</p>
        </div>
        {alerta && <Chip tono="rojo">{alerta}</Chip>}
      </div>
      {children}
    </div>
  );
}

const TONOS = {
  rojo: "bg-red-500/10 text-red-700 dark:text-red-300",
  verde: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  ambar: "bg-amber-500/10 text-amber-800 dark:text-amber-300",
  azul: "bg-primary/10 text-primary",
  gris: "bg-muted text-muted-foreground",
} as const;

function Chip({ tono, children }: { tono: keyof typeof TONOS; children: React.ReactNode }) {
  return (
    <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap", TONOS[tono])}>
      {children}
    </span>
  );
}

function Fila({ izq, der }: { izq: React.ReactNode; der: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 text-[13px]">
      <span className="min-w-0 truncate">{izq}</span>
      {der}
    </div>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5 border-t border-border/70 pt-4">
      <p className="text-xs font-semibold text-muted-foreground">{titulo}</p>
      {children}
    </div>
  );
}

// Serie de valores como línea simple (sin ejes): solo transmite la tendencia.
function Linea({ valores, alto = 64, className }: { valores: number[]; alto?: number; className?: string }) {
  const max = Math.max(...valores);
  const min = Math.min(...valores);
  const ancho = 240;
  const pts = valores
    .map((v, i) => `${(i / (valores.length - 1)) * ancho},${alto - 6 - ((v - min) / (max - min || 1)) * (alto - 12)}`)
    .join(" ");
  return (
    <svg viewBox={`0 0 ${ancho} ${alto}`} className={cn("h-16 w-full", className)} preserveAspectRatio="none">
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

// ---------------------------------------------------------------------------

const PIEZAS = ["18", "17", "16", "15", "14", "13", "12", "11", "21", "22", "23", "24", "25", "26", "27", "28"];
type Cara = "v" | "m" | "o" | "d" | "l";
const MARCAS: Record<string, Partial<Record<Cara, "existente" | "requerida">>> = {
  "16": { o: "requerida" },
  "14": { m: "existente", o: "existente" },
  "24": { o: "requerida", v: "requerida" },
  "26": { o: "existente" },
  "11": { m: "existente" },
};
const CARAS: { cara: Cara; pos: string }[] = [
  { cara: "v", pos: "col-start-2 row-start-1" },
  { cara: "m", pos: "col-start-1 row-start-2" },
  { cara: "o", pos: "col-start-2 row-start-2" },
  { cara: "d", pos: "col-start-3 row-start-2" },
  { cara: "l", pos: "col-start-2 row-start-3" },
];

function Odontograma() {
  return (
    <Ventana titulo="Odontograma · Control 3" subtitulo="Paciente de ejemplo · 12/11/2026" alerta="Anticoagulada">
      <div className="flex flex-col items-center gap-3">
        <div className="flex flex-wrap justify-center gap-[3px]">
          {PIEZAS.map((p) => (
            <div key={p} className={cn("flex flex-col items-center gap-1", p === "21" && "ml-2")}>
              <span className="text-[10px] text-muted-foreground">{p}</span>
              <div className="grid grid-cols-[repeat(3,8px)] grid-rows-[repeat(3,8px)] gap-px">
                {CARAS.map(({ cara, pos }) => {
                  const m = MARCAS[p]?.[cara];
                  return (
                    <span
                      key={cara}
                      className={cn(
                        pos,
                        "border border-border",
                        m === "requerida" ? "bg-red-600" : m === "existente" ? "bg-blue-600" : "bg-card"
                      )}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <div className="flex gap-4 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5"><span className="size-2.5 bg-blue-600" />Existente</span>
          <span className="inline-flex items-center gap-1.5"><span className="size-2.5 bg-red-600" />Requerida</span>
        </div>
      </div>
      <Seccion titulo="Plan de tratamiento">
        <Fila izq="Pieza 16 · Composite oclusal" der={<Chip tono="rojo">Requerida</Chip>} />
        <Fila izq="Pieza 24 · Endodoncia" der={<Chip tono="rojo">Requerida</Chip>} />
        <Fila izq="Pieza 36 · Composite" der={<Chip tono="verde">Realizada</Chip>} />
      </Seccion>
    </Ventana>
  );
}

function SesionesPsicologia() {
  return (
    <Ventana titulo="Evolución" subtitulo="Consultante de ejemplo · Encuadre semanal">
      <div className="flex flex-col gap-2.5">
        <Fila izq={<><b className="font-semibold">Sesión 12</b> · 18/12</>} der={<span className="flex gap-1.5"><Chip tono="verde">Asistió</Chip><Chip tono="gris">Online</Chip><Chip tono="verde">Sin riesgo</Chip></span>} />
        <Fila izq={<><b className="font-semibold">Sesión 11</b> · 11/12</>} der={<span className="flex gap-1.5"><Chip tono="verde">Asistió</Chip><Chip tono="gris">Presencial</Chip><Chip tono="ambar">Riesgo bajo</Chip></span>} />
        <Fila izq={<span className="text-muted-foreground">— · 04/12</span>} der={<Chip tono="gris">Ausente</Chip>} />
        <Fila izq={<><b className="font-semibold">Sesión 10</b> · 27/11</>} der={<span className="flex gap-1.5"><Chip tono="verde">Asistió</Chip><Chip tono="gris">Presencial</Chip></span>} />
      </div>
      <Seccion titulo="Sesión 12">
        <p className="text-[13px] leading-relaxed">Temas trabajados: vínculo con la familia de origen. Acuerdos: registrar situaciones de ansiedad durante la semana.</p>
        <div className="flex items-start gap-2 rounded-lg bg-muted px-3 py-2.5 text-[13px]">
          <Lock className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
          <span><span className="font-medium">Notas privadas</span> <span className="text-muted-foreground">· no salen en la copia al consultante</span></span>
        </div>
      </Seccion>
    </Ventana>
  );
}

function Psiquiatria() {
  return (
    <Ventana titulo="Evolución · 18/12/2026" subtitulo="Paciente de ejemplo" alerta="Riesgo moderado">
      <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-[13px]">
        {[
          ["Conciencia", "Lúcido, orientado"],
          ["Humor y afecto", "Hipotímico"],
          ["Pensamiento", "Curso conservado"],
          ["Sueño y apetito", "Insomnio de conciliación"],
        ].map(([k, v]) => (
          <div key={k}>
            <p className="text-[11px] text-muted-foreground">{k}</p>
            <p className="font-medium">{v}</p>
          </div>
        ))}
      </div>
      <Seccion titulo="Litemia (mEq/L)">
        <div className="text-primary"><Linea valores={[0.5, 0.62, 0.7, 0.78, 0.74, 0.8]} /></div>
        <p className="text-[13px]">Último control · 0,80</p>
      </Seccion>
      <div className="flex items-start gap-2 rounded-lg bg-muted px-3 py-2.5 text-[13px]">
        <Lock className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
        <span><span className="font-medium">Notas privadas</span> <span className="text-muted-foreground">· fuera de la copia al paciente</span></span>
      </div>
    </Ventana>
  );
}

function Percentiles() {
  // Curvas P3/P50/P97 aproximadas (no son las tablas OMS reales) y mediciones
  // de ejemplo de peso; cada punto del eje x son 3 meses (0-24).
  const curva = (base: number, pend: number) =>
    Array.from({ length: 9 }, (_, i) => `${i * 30},${150 - (base + pend * Math.sqrt(i * 3)) * 6}`).join(" ");
  const puntos = [[0, 3.3], [30, 6.1], [60, 7.6], [90, 8.6], [120, 9.5]];
  return (
    <Ventana titulo="Peso para la edad · OMS" subtitulo="Paciente de ejemplo · niña · 12 meses">
      <svg viewBox="0 0 240 150" className="h-44 w-full">
        <polyline points={curva(2.4, 1.33)} fill="none" className="stroke-border" strokeWidth="1.5" />
        <polyline points={curva(3.2, 1.79)} fill="none" className="stroke-primary/40" strokeWidth="1.5" />
        <polyline points={curva(4.2, 2.25)} fill="none" className="stroke-border" strokeWidth="1.5" />
        <text x="236" y={150 - (2.4 + 1.33 * Math.sqrt(24)) * 6 + 12} textAnchor="end" className="fill-muted-foreground text-[9px]">P3</text>
        <text x="236" y={150 - (3.2 + 1.79 * Math.sqrt(24)) * 6 - 4} textAnchor="end" className="fill-muted-foreground text-[9px]">P50</text>
        <text x="236" y={150 - (4.2 + 2.25 * Math.sqrt(24)) * 6 - 4} textAnchor="end" className="fill-muted-foreground text-[9px]">P97</text>
        {puntos.map(([x, kg]) => (
          <circle key={x} cx={x} cy={150 - kg * 6} r="3.5" className="fill-primary" />
        ))}
      </svg>
      <Seccion titulo="Último control · 12 meses">
        <Fila izq="Peso · 9,5 kg" der={<Chip tono="azul">P51</Chip>} />
        <Fila izq="Talla · 74 cm" der={<Chip tono="azul">P50</Chip>} />
        <Fila izq="Perímetro cefálico · 45 cm" der={<Chip tono="azul">P53</Chip>} />
      </Seccion>
    </Ventana>
  );
}

function Nutricion() {
  return (
    <Ventana titulo="Evaluación nutricional" subtitulo="Paciente de ejemplo · Control 5" alerta="Celiaquía">
      <div className="grid grid-cols-3 gap-3">
        {[
          ["Peso", "78,4 kg"],
          ["Cintura", "92 cm"],
          ["% grasa", "31 %"],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-muted px-3 py-2.5">
            <p className="text-[11px] text-muted-foreground">{k}</p>
            <p className="font-heading text-lg font-bold">{v}</p>
          </div>
        ))}
      </div>
      <Fila izq="IMC 27,1 · OMS" der={<Chip tono="ambar">Sobrepeso</Chip>} />
      <Seccion titulo="Peso en los últimos controles (kg)">
        <div className="text-primary"><Linea valores={[84.2, 82.9, 81.1, 79.6, 78.4]} /></div>
      </Seccion>
    </Ventana>
  );
}

function Kinesiologia() {
  return (
    <Ventana titulo="Sesiones · Lumbalgia" subtitulo="Derivado por Dr. de ejemplo · 10 sesiones indicadas">
      <div className="flex flex-col gap-2.5">
        <Fila izq={<><b className="font-semibold">Sesión 6</b> · 18/12</>} der={<Chip tono="verde">Asistió</Chip>} />
        <Fila izq={<><b className="font-semibold">Sesión 5</b> · 16/12</>} der={<Chip tono="verde">Asistió</Chip>} />
        <Fila izq={<span className="text-muted-foreground">— · 13/12</span>} der={<Chip tono="gris">Canceló</Chip>} />
      </div>
      <Seccion titulo="Dolor (EVA 0-10)">
        <div className="text-primary"><Linea valores={[8, 7, 7, 5, 4, 3]} /></div>
        <p className="text-[13px]">Oswestry · 28 %</p>
      </Seccion>
    </Ventana>
  );
}

function Fonoaudiologia() {
  return (
    <Ventana titulo="Sesiones" subtitulo="Paciente de ejemplo · 6 años">
      <div className="flex flex-col gap-2.5">
        <Fila izq={<><b className="font-semibold">Sesión 14</b> · 18/12</>} der={<span className="flex gap-1.5"><Chip tono="verde">Asistió</Chip><Chip tono="gris">Presencial</Chip></span>} />
        <Fila izq={<><b className="font-semibold">Sesión 13</b> · 11/12</>} der={<span className="flex gap-1.5"><Chip tono="verde">Asistió</Chip><Chip tono="gris">Online</Chip></span>} />
        <Fila izq={<span className="text-muted-foreground">— · 04/12</span>} der={<Chip tono="gris">Ausente</Chip>} />
      </div>
      <Seccion titulo="Estudios adjuntos">
        {["Audiometría tonal · nov 2026.pdf", "Evaluación de lenguaje.pdf"].map((f) => (
          <div key={f} className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-[13px]">
            <Paperclip className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate">{f}</span>
          </div>
        ))}
      </Seccion>
    </Ventana>
  );
}

function Medicos() {
  return (
    <Ventana titulo="Consulta · 18/12/2026" subtitulo="Paciente de ejemplo · Clínica médica">
      <div className="grid grid-cols-3 gap-3">
        {[
          ["TA", "130/85"],
          ["FC", "72 lpm"],
          ["Peso", "81 kg"],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-muted px-3 py-2.5">
            <p className="text-[11px] text-muted-foreground">{k}</p>
            <p className="font-heading text-lg font-bold">{v}</p>
          </div>
        ))}
      </div>
      <Seccion titulo="HbA1c (%)">
        <div className="text-primary"><Linea valores={[8.1, 7.8, 7.4, 7.1, 6.9]} /></div>
        <p className="text-[13px]">Último control · 6,9 %</p>
      </Seccion>
      <div className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-[13px]">
        <Paperclip className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="truncate">Laboratorio · dic 2026.pdf</span>
      </div>
    </Ventana>
  );
}

export const PANTALLAS_PROFESION: Record<string, () => React.ReactNode> = {
  "software-para-odontologos": Odontograma,
  "software-para-psicologos": SesionesPsicologia,
  "software-para-psiquiatras": Psiquiatria,
  "software-para-pediatras": Percentiles,
  "software-para-nutricionistas": Nutricion,
  "software-para-kinesiologos": Kinesiologia,
  "software-para-fonoaudiologos": Fonoaudiologia,
  "software-para-medicos": Medicos,
};
