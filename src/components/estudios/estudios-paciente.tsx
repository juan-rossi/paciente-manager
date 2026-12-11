"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, ExternalLink, FileText, Paperclip, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DateInput } from "@/components/patient-form/date-input";
import { formatFechaCorta } from "@/components/patient-form/utils";
import {
  DatalistTitulosEstudio,
  IconoEstudio,
  MiniaturaEstudio,
  VisorEstudioImagen,
} from "@/components/estudios/estudios-evolucion";
import {
  ACCEPT_ESTUDIO,
  esPdf,
  formatTamano,
  problemaArchivoEstudio,
  subirEstudio,
  tituloDesdeArchivo,
  urlEstudio,
} from "@/components/estudios/estudio-utils";
import { formatDateParamBA } from "@/lib/timezone";
import { cn } from "@/lib/utils";
import type { EstudioValue } from "@/lib/estudio-clinico";

type Props = {
  patientId: string;
  estudios: EstudioValue[];
  // "evolución" o "sesión", para decir de dónde vino cada estudio.
  nombreConsulta?: string;
};

// Todos los estudios adjuntos del paciente (los sueltos y los de cada
// evolución), del más reciente al más viejo. Desde acá se adjuntan sueltos,
// se abren y se eliminan.
export function EstudiosPaciente({ patientId, estudios, nombreConsulta = "evolución" }: Props) {
  const router = useRouter();
  // Las evoluciones de la ficha muestran los suyos: se refresca la página.
  const onCambio = () => router.refresh();
  const [lista, setLista] = useState(estudios);
  const [previos, setPrevios] = useState(estudios);
  if (estudios !== previos) {
    setPrevios(estudios);
    setLista(estudios);
  }
  const ordenados = [...lista].sort((a, b) => b.fecha.localeCompare(a.fecha));

  const [abierto, setAbierto] = useState(false);
  const [vista, setVista] = useState<EstudioValue | null>(null);
  const [eliminar, setEliminar] = useState<EstudioValue | null>(null);
  const [eliminando, setEliminando] = useState(false);
  const [errorEliminar, setErrorEliminar] = useState<string | null>(null);

  async function confirmarEliminar() {
    if (!eliminar) return;
    setEliminando(true);
    setErrorEliminar(null);
    try {
      const res = await fetch(`/api/patients/${patientId}/estudios/${eliminar.id}`, { method: "DELETE" });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setErrorEliminar(body?.error ?? "No se pudo eliminar el estudio.");
        return;
      }
      setLista((prev) => prev.filter((e) => e.id !== eliminar.id));
      setEliminar(null);
      onCambio();
    } catch {
      setErrorEliminar("No se pudo eliminar el estudio. Revisá la conexión.");
    } finally {
      setEliminando(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {ordenados.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="Todavía no hay estudios"
          description="Subí PDF o fotos de laboratorios, imágenes e informes. Los que adjuntes en una evolución también aparecen acá."
          action={
            <Button type="button" onClick={() => setAbierto(true)}>
              <Paperclip className="size-4" />
              Adjuntar estudio
            </Button>
          }
        />
      ) : (
        <ul className="flex flex-col divide-y divide-border/60 overflow-hidden rounded-lg border border-border/60 bg-card shadow-xs">
          {ordenados.map((e) => (
            <li key={e.id} className="flex items-start gap-3 py-3 pr-2 pl-3 sm:pl-4">
              {esPdf(e) ? (
                <span className="flex size-16 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <IconoEstudio pdf className="size-6" />
                </span>
              ) : (
                <MiniaturaEstudio patientId={patientId} estudio={e} onAbrir={setVista} className="size-16 rounded-lg" />
              )}
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                {esPdf(e) ? (
                  <a
                    href={urlEstudio(patientId, e)}
                    target="_blank"
                    rel="noopener"
                    className="w-fit max-w-full truncate text-sm font-semibold hover:underline focus-visible:underline focus-visible:outline-none"
                  >
                    {e.titulo}
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => setVista(e)}
                    className="w-fit max-w-full truncate text-left text-sm font-semibold hover:underline focus-visible:underline focus-visible:outline-none"
                  >
                    {e.titulo}
                  </button>
                )}
                <p className="text-xs text-muted-foreground">
                  <span className="tabular-nums">{formatFechaCorta(e.fecha)}</span>
                  {" · "}
                  {esPdf(e) ? "PDF" : "Imagen"}, {formatTamano(e.tamano)}
                  {e.evolucionId && ` · Adjunto en una ${nombreConsulta}`}
                </p>
                {e.nota && <p className="text-sm whitespace-pre-wrap">{e.nota}</p>}
              </div>
              <div className="flex shrink-0 items-center">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Abrir ${e.titulo}`}
                  title="Abrir"
                  render={<a href={urlEstudio(patientId, e)} target="_blank" rel="noopener" />}
                  nativeButton={false}
                >
                  <ExternalLink className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Descargar ${e.titulo}`}
                  title="Descargar"
                  render={<a href={urlEstudio(patientId, e, true)} download={e.nombre} />}
                  nativeButton={false}
                >
                  <Download className="size-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Eliminar ${e.titulo}`}
                  title="Eliminar"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => {
                    setErrorEliminar(null);
                    setEliminar(e);
                  }}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {ordenados.length > 0 && (
        <div className="flex justify-end">
          <Button type="button" onClick={() => setAbierto(true)}>
            <Paperclip className="size-4" />
            Adjuntar estudio
          </Button>
        </div>
      )}

      <VisorEstudioImagen patientId={patientId} estudio={vista} onCerrar={() => setVista(null)} />

      <DialogoAdjuntar
        patientId={patientId}
        abierto={abierto}
        onAbiertoChange={setAbierto}
        onSubido={(estudio) => {
          setLista((prev) => [...prev, estudio]);
          onCambio();
        }}
      />

      <Dialog open={eliminar !== null} onOpenChange={(next) => !next && setEliminar(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Eliminar estudio</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            «{eliminar?.titulo}» dejará de aparecer en la historia clínica. Por la Ley 26.529, el archivo no se
            destruye: se conserva de forma segura.
          </p>
          {errorEliminar && <p className="text-sm text-destructive">{errorEliminar}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setEliminar(null)}>
              Cancelar
            </Button>
            <Button type="button" variant="destructive" onClick={confirmarEliminar} disabled={eliminando}>
              {eliminando ? "Eliminando..." : "Eliminar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DialogoAdjuntar({
  patientId,
  abierto,
  onAbiertoChange,
  onSubido,
}: {
  patientId: string;
  abierto: boolean;
  onAbiertoChange: (abierto: boolean) => void;
  onSubido: (estudio: EstudioValue) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [titulo, setTitulo] = useState("");
  const [fecha, setFecha] = useState(formatDateParamBA(new Date()));
  const [nota, setNota] = useState("");
  const [arrastrando, setArrastrando] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setArchivo(null);
    setTitulo("");
    setFecha(formatDateParamBA(new Date()));
    setNota("");
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  function elegir(nuevo: File | undefined) {
    if (!nuevo) return;
    const problema = problemaArchivoEstudio(nuevo);
    if (problema) {
      setError(problema);
      return;
    }
    setError(null);
    setArchivo(nuevo);
    if (!titulo.trim()) setTitulo(tituloDesdeArchivo(nuevo));
  }

  async function subir() {
    if (!archivo) {
      setError("Elegí el archivo del estudio.");
      return;
    }
    if (!titulo.trim()) {
      setError("Indicá qué estudio es.");
      return;
    }
    setSubiendo(true);
    setError(null);
    try {
      const estudio = await subirEstudio(patientId, archivo, { titulo, fecha, nota: nota.trim() });
      onSubido(estudio);
      reset();
      onAbiertoChange(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo subir el estudio.");
    } finally {
      setSubiendo(false);
    }
  }

  return (
    <Dialog
      open={abierto}
      onOpenChange={(next) => {
        if (!next && subiendo) return;
        if (!next) reset();
        onAbiertoChange(next);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Adjuntar estudio</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT_ESTUDIO}
            className="hidden"
            onChange={(e) => elegir(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setArrastrando(true);
            }}
            onDragLeave={() => setArrastrando(false)}
            onDrop={(e) => {
              e.preventDefault();
              setArrastrando(false);
              elegir(e.dataTransfer.files[0]);
            }}
            className={cn(
              "flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 py-6 text-center transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              arrastrando ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"
            )}
          >
            {archivo ? (
              <>
                <IconoEstudio
                  pdf={/\.pdf$/i.test(archivo.name) || archivo.type === "application/pdf"}
                  className="size-6 text-primary"
                />
                <span className="max-w-full truncate text-sm font-medium">{archivo.name}</span>
                <span className="text-xs text-muted-foreground">
                  {formatTamano(archivo.size)} · Tocá para cambiarlo
                </span>
              </>
            ) : (
              <>
                <Upload className="size-6 text-muted-foreground" />
                <span className="text-sm font-medium">Elegí o arrastrá el archivo</span>
                <span className="text-xs text-muted-foreground">PDF (hasta 4 MB) o foto JPG/PNG</span>
              </>
            )}
          </button>

          <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="estudio-titulo">Estudio</Label>
              <DatalistTitulosEstudio id="titulos-estudio-paciente" />
              <Input
                id="estudio-titulo"
                list="titulos-estudio-paciente"
                placeholder="Ej. Laboratorio, ecografía abdominal"
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Fecha del estudio</Label>
              <div className="sm:w-40">
                <DateInput value={fecha} onChange={setFecha} />
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="estudio-nota">
              Nota <span className="font-normal text-muted-foreground">(opcional)</span>
            </Label>
            <Textarea
              id="estudio-nota"
              rows={2}
              placeholder="Resultado relevante, quién lo indicó..."
              value={nota}
              onChange={(e) => setNota(e.target.value)}
            />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button type="button" onClick={subir} disabled={subiendo || !archivo}>
            <Upload className="size-4" />
            {subiendo ? "Subiendo..." : "Subir estudio"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
