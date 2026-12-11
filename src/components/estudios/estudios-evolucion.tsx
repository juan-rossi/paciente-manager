"use client";

import { useRef, useState } from "react";
import { Download, ExternalLink, FileText, Image as ImageIcon, Paperclip, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatFechaCorta } from "@/components/patient-form/utils";
import { cn } from "@/lib/utils";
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
  enAdjuntos = false,
}: {
  patientId: string | undefined;
  existentes: readonly EstudioValue[];
  pendientes: readonly EstudioPendiente[];
  onChangePendientes: (next: EstudioPendiente[]) => void;
  // Dentro de <AdjuntosEvolucion>: sin título propio, el botón va en la fila
  // de botones y el resto abajo, a todo el ancho.
  enAdjuntos?: boolean;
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

  const abajo = enAdjuntos ? "order-2 basis-full" : undefined;

  return (
    <div className={enAdjuntos ? "contents" : "flex flex-col gap-2"}>
      <div className={enAdjuntos ? "order-1" : "flex items-center justify-between gap-2"}>
        {!enAdjuntos && <Label>Estudios</Label>}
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
        <p className={cn("text-xs text-muted-foreground", abajo)}>Guardá el paciente para poder adjuntar estudios.</p>
      )}

      {existentes.length > 0 && patientId && (
        <div className={abajo}>
          <ChipsEstudios patientId={patientId} estudios={existentes} />
        </div>
      )}

      {pendientes.length > 0 && (
        <div className={cn("flex flex-col gap-2", abajo)}>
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
      {rechazo && <p className={cn("text-sm text-destructive", abajo)}>{rechazo}</p>}
    </div>
  );
}

// Un estudio que es imagen, en chico: al tocarlo se ve grande en un modal.
export function MiniaturaEstudio({
  patientId,
  estudio,
  onAbrir,
  className,
}: {
  patientId: string;
  estudio: EstudioValue;
  onAbrir: (estudio: EstudioValue) => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onAbrir(estudio)}
      aria-label={`Ampliar ${estudio.titulo}`}
      title={estudio.titulo}
      className={`group relative shrink-0 overflow-hidden rounded-md border border-border/60 bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring ${className ?? ""}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- ruta autenticada */}
      <img
        src={urlEstudio(patientId, estudio)}
        alt=""
        loading="lazy"
        className="size-full object-cover transition-transform duration-200 group-hover:scale-105"
      />
    </button>
  );
}

// El modal con la imagen de un estudio en grande, con su título y fecha, y
// los atajos para abrirla aparte o descargarla.
export function VisorEstudioImagen({
  patientId,
  estudio,
  onCerrar,
}: {
  patientId: string;
  estudio: EstudioValue | null;
  onCerrar: () => void;
}) {
  return (
    <Dialog open={estudio !== null} onOpenChange={(next) => !next && onCerrar()}>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="truncate pr-8">{estudio?.titulo}</DialogTitle>
        </DialogHeader>
        {estudio && (
          <div className="flex flex-col gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- ruta autenticada */}
            <img
              src={urlEstudio(patientId, estudio)}
              alt={`${estudio.titulo}, ${formatFechaCorta(estudio.fecha)}`}
              className="max-h-[70vh] w-full rounded-md bg-muted object-contain"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-xs text-muted-foreground tabular-nums">{formatFechaCorta(estudio.fecha)}</span>
                {estudio.nota && <p className="text-sm whitespace-pre-wrap">{estudio.nota}</p>}
              </div>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  render={<a href={urlEstudio(patientId, estudio)} target="_blank" rel="noopener" />}
                  nativeButton={false}
                >
                  <ExternalLink className="size-4" />
                  Abrir aparte
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  render={<a href={urlEstudio(patientId, estudio, true)} download={estudio.nombre} />}
                  nativeButton={false}
                >
                  <Download className="size-4" />
                  Descargar
                </Button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// Los estudios de una evolución: las imágenes como miniaturas (se amplían en
// un modal) y los PDF como chips que abren el archivo en otra pestaña.
export function ChipsEstudios({ patientId, estudios }: { patientId: string; estudios: readonly EstudioValue[] }) {
  const [vista, setVista] = useState<EstudioValue | null>(null);
  if (estudios.length === 0) return null;
  const imagenes = estudios.filter((e) => !esPdf(e));
  const pdfs = estudios.filter(esPdf);
  return (
    <div className="flex flex-col gap-2">
      {imagenes.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {imagenes.map((e) => (
            <li key={e.id} className="flex w-24 flex-col gap-1">
              <MiniaturaEstudio patientId={patientId} estudio={e} onAbrir={setVista} className="h-20 w-24" />
              <span className="truncate text-xs text-muted-foreground" title={e.titulo}>
                {e.titulo}
              </span>
            </li>
          ))}
        </ul>
      )}
      {pdfs.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {pdfs.map((e) => (
            <li key={e.id} className="min-w-0">
              <a
                href={urlEstudio(patientId, e)}
                target="_blank"
                rel="noopener"
                title={e.nota ?? e.nombre}
                className="inline-flex max-w-64 items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <IconoEstudio pdf className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="truncate">{e.titulo}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      <VisorEstudioImagen patientId={patientId} estudio={vista} onCerrar={() => setVista(null)} />
    </div>
  );
}
