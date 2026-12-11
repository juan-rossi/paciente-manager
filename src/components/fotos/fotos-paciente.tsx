"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Camera } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { formatFechaCorta } from "@/components/patient-form/utils";
import { VisorFoto } from "@/components/fotos/fotos-evolucion";
import { urlFoto } from "@/components/fotos/foto-utils";
import { cn } from "@/lib/utils";
import type { FotoValue } from "@/lib/foto-clinica";

type Props = {
  patientId: string;
  fotos: FotoValue[];
  // "evolución" o "sesión", para el texto del estado vacío.
  nombreConsulta?: string;
};

type Orden = "zona" | "fecha";

// Todas las fotos del paciente (las de la consulta inicial y las de cada
// evolución). Por zona, de la más vieja a la más nueva, para ver el antes y
// el después de un vistazo; o por fecha, una consulta tras otra. Al tocar una
// se abre el visor, donde se compara y se elimina.
export function FotosPaciente({ patientId, fotos, nombreConsulta = "evolución" }: Props) {
  const router = useRouter();
  const [lista, setLista] = useState(fotos);
  const [previas, setPrevias] = useState(fotos);
  if (fotos !== previas) {
    setPrevias(fotos);
    setLista(fotos);
  }
  const [orden, setOrden] = useState<Orden>("zona");
  const [vista, setVista] = useState<FotoValue | null>(null);

  if (lista.length === 0) {
    return (
      <EmptyState
        icon={Camera}
        title="Todavía no hay fotos"
        description={`Se suben en la consulta inicial (Editar → examen) o al cargar cada ${nombreConsulta}.`}
      />
    );
  }

  const grupos = orden === "zona" ? porZona(lista) : porFecha(lista);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {lista.length === 1 ? "1 foto" : `${lista.length} fotos`}
          {orden === "zona" && ` en ${grupos.length === 1 ? "1 zona" : `${grupos.length} zonas`}`}
        </p>
        <div role="radiogroup" aria-label="Agrupar" className="flex rounded-lg border p-0.5">
          {(
            [
              ["zona", "Por zona"],
              ["fecha", "Por fecha"],
            ] as const
          ).map(([valor, label]) => (
            <button
              key={valor}
              type="button"
              role="radio"
              aria-checked={orden === valor}
              onClick={() => setOrden(valor)}
              className={cn(
                "rounded-md px-3 py-1 text-xs font-medium transition-colors",
                orden === valor ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {grupos.map((g) => (
        <section key={g.clave} className="flex flex-col gap-2.5">
          <h3 className="text-sm font-semibold">
            {g.titulo}
            <span className="font-normal text-muted-foreground"> · {g.fotos.length}</span>
          </h3>
          <div className="flex gap-3 overflow-x-auto pb-1">
            {g.fotos.map((f) => (
              <figure key={f.id} className="flex w-32 shrink-0 flex-col gap-1">
                <button
                  type="button"
                  onClick={() => setVista(f)}
                  className="overflow-hidden rounded-md border border-border/60 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={`Ampliar la foto de ${f.zona} del ${formatFechaCorta(f.fecha)}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- ruta autenticada */}
                  <img
                    src={urlFoto(patientId, f, true)}
                    alt=""
                    loading="lazy"
                    className="aspect-square w-full bg-muted object-cover transition-transform duration-200 hover:scale-105"
                  />
                </button>
                <figcaption className="text-xs leading-snug">
                  <span className="block truncate font-medium">
                    {orden === "zona" ? formatFechaCorta(f.fecha) : f.zona}
                  </span>
                  {f.evolucionId === null && <span className="block text-muted-foreground">Consulta inicial</span>}
                  {f.nota && (
                    <span className="block truncate text-muted-foreground" title={f.nota}>
                      {f.nota}
                    </span>
                  )}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      ))}

      <VisorFoto
        patientId={patientId}
        foto={vista}
        todas={lista}
        onCerrar={() => setVista(null)}
        onEliminada={(id) => {
          setLista((prev) => prev.filter((f) => f.id !== id));
          setVista(null);
          // El resumen y las evoluciones también las muestran.
          router.refresh();
        }}
      />
    </div>
  );
}

type Grupo = { clave: string; titulo: string; fotos: FotoValue[] };

const porFechaAsc = (a: FotoValue, b: FotoValue) => a.fecha.localeCompare(b.fecha);

// Una fila por zona, de la más vieja a la más nueva. Las zonas con fotos más
// recientes van primero.
export function porZona(fotos: readonly FotoValue[]): Grupo[] {
  const zonas = new Map<string, FotoValue[]>();
  for (const f of fotos) {
    const clave = f.zona.trim().toLocaleLowerCase("es");
    zonas.set(clave, [...(zonas.get(clave) ?? []), f]);
  }
  return [...zonas.entries()]
    .map(([clave, lista]) => {
      const ordenadas = [...lista].sort(porFechaAsc);
      return { clave, titulo: ordenadas.at(-1)!.zona.trim(), fotos: ordenadas };
    })
    .sort((a, b) => b.fotos.at(-1)!.fecha.localeCompare(a.fotos.at(-1)!.fecha));
}

// Una fila por fecha, la más reciente primero.
export function porFecha(fotos: readonly FotoValue[]): Grupo[] {
  const fechas = new Map<string, FotoValue[]>();
  for (const f of fotos) fechas.set(f.fecha, [...(fechas.get(f.fecha) ?? []), f]);
  return [...fechas.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([fecha, lista]) => ({
      clave: fecha,
      titulo: lista.some((f) => f.evolucionId === null)
        ? `${formatFechaCorta(fecha)} · Consulta inicial`
        : formatFechaCorta(fecha),
      fotos: lista,
    }));
}
