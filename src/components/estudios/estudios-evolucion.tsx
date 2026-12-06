"use client";

import { useRef, useState } from "react";
import { FileText, Image as ImageIcon, Paperclip, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ACCEPT_ESTUDIO,
  esPdf,
  problemaArchivoEstudio,
  tituloDesdeArchivo,
  urlEstudio,
  type EstudioPendiente,
} from "@/components/estudios/estudio-utils";
import { TITULOS_ESTUDIO_SUGERIDOS, type EstudioValue } from "@/lib/estudio-clinico";

let contador = 0;

export function IconoEstudio({ pdf, className }: { pdf: boolean; className?: string }) {
  return pdf ? <FileText className={className} /> : <ImageIcon className={className} />;
}

// Sugerencias de título compartidas por los campos de estudios de la página.
export function DatalistTitulosEstudio({ id }: { id: string }) {
  return (
    <datalist id={id}>
      {TITULOS_ESTUDIO_SUGERIDOS.map((t) => (
        <option key={t} value={t} />
      ))}
    </datalist>
  );
}

// Estudios dentro del diálogo de una evolución: los que ya tiene y los
// nuevos, cada uno con su título. Los nuevos se suben al guardar la evolución.
export function EstudiosEvolucionEditor({
  patientId,
  existentes,
  pendientes,
  onChangePendientes,
}: {
  patientId: string | undefined;
  existentes: readonly EstudioValue[];
  pendientes: readonly EstudioPendiente[];
  onChangePendientes: (next: EstudioPendiente[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [rechazo, setRechazo] = useState<string | null>(null);

  function agregar(archivos: FileList | null) {
    if (!archivos) return;
    const validos: EstudioPendiente[] = [];
    let problema: string | null = null;
    for (const archivo of archivos) {
      const p = problemaArchivoEstudio(archivo);
      if (p) problema ??= p;
      else validos.push({ clave: `e${++contador}`, archivo, titulo: tituloDesdeArchivo(archivo) });
    }
    setRechazo(problema);
    onChangePendientes([...pendientes, ...validos]);
    if (inputRef.current) inputRef.current.value = "";
  }

  function cambiar(clave: string, titulo: string) {
    onChangePendientes(pendientes.map((x) => (x.clave === clave ? { ...x, titulo } : x)));
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <Label>Estudios</Label>
        {patientId && (
          <>
            <input
              ref={inputRef}
              type="file"
              accept={ACCEPT_ESTUDIO}
              multiple
              className="hidden"
              onChange={(e) => agregar(e.target.files)}
            />
            <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
              <Paperclip className="size-4" />
              Adjuntar estudio
            </Button>
          </>
        )}
      </div>
      {!patientId && (
        <p className="text-xs text-muted-foreground">Guardá el paciente para poder adjuntar estudios.</p>
      )}

      {existentes.length > 0 && patientId && <ChipsEstudios patientId={patientId} estudios={existentes} />}

      {pendientes.length > 0 && (
        <div className="flex flex-col gap-2">
          <DatalistTitulosEstudio id="titulos-estudio-evolucion" />
          {pendientes.map((p) => (
            <div key={p.clave} className="flex items-center gap-3 rounded-md border border-border/60 p-2">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                <IconoEstudio pdf={/\.pdf$/i.test(p.archivo.name) || p.archivo.type === "application/pdf"} className="size-4" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <Input
                  list="titulos-estudio-evolucion"
                  placeholder="Qué estudio es (ej. Laboratorio)"
                  aria-label={`Título del estudio ${p.archivo.name}`}
                  value={p.titulo}
                  onChange={(e) => cambiar(p.clave, e.target.value)}
                />
                <span className="truncate text-xs text-muted-foreground">{p.archivo.name}</span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Quitar estudio"
                onClick={() => onChangePendientes(pendientes.filter((x) => x.clave !== p.clave))}
              >
                <X className="size-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
      {rechazo && <p className="text-sm text-destructive">{rechazo}</p>}
    </div>
  );
}

// Los estudios de una evolución, como chips que abren el archivo en otra
// pestaña.
export function ChipsEstudios({ patientId, estudios }: { patientId: string; estudios: readonly EstudioValue[] }) {
  if (estudios.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {estudios.map((e) => (
        <li key={e.id} className="min-w-0">
          <a
            href={urlEstudio(patientId, e)}
            target="_blank"
            rel="noopener"
            title={e.nota ?? e.nombre}
            className="inline-flex max-w-64 items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <IconoEstudio pdf={esPdf(e)} className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate">{e.titulo}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
