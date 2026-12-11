"use client";

import { useState } from "react";
import { Plus, Syringe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  MAX_PROCEDIMIENTOS,
  procedimientoVacio,
  type Procedimiento,
} from "@/lib/procedimientos";

// Cuántos productos ya usados se ofrecen como botón rápido.
const MAX_RAPIDOS = 4;

// Filas sin nada cargado no se guardan.
export function procedimientosCargados(lista: readonly Procedimiento[]): Procedimiento[] {
  return lista
    .map((p) => ({
      producto: p.producto.trim(),
      lote: p.lote.trim(),
      vencimiento: p.vencimiento.trim(),
      cantidad: p.cantidad.trim(),
      zona: p.zona.trim(),
    }))
    .filter((p) => Object.values(p).some(Boolean));
}

function estaVacio(p: Procedimiento): boolean {
  return procedimientosCargados([p]).length === 0;
}

// Carga de lo que se aplicó o colocó en la consulta (cirugía plástica). Los
// cargados se ven resumidos en dos líneas; solo uno a la vez se abre para
// editar. `productosConocidos` son los que ya se usaron con este paciente: se
// ofrecen como botones que crean la fila con el producto puesto.
export function ProcedimientosEditor({
  value,
  onChange,
  productosConocidos,
}: {
  value: Procedimiento[];
  onChange: (next: Procedimiento[]) => void;
  productosConocidos: readonly string[];
}) {
  const [abierto, setAbierto] = useState<number | null>(null);
  const [faltaProducto, setFaltaProducto] = useState(false);

  // Cierra la fila abierta: si quedó vacía, la quita. Devuelve la lista que
  // queda, o null si no se puede cerrar porque le falta el producto.
  function cerrarAbierto(): Procedimiento[] | null {
    if (abierto === null) return value;
    const p = value[abierto];
    if (!p) return value;
    if (estaVacio(p)) return value.filter((_, i) => i !== abierto);
    if (!p.producto.trim()) {
      setFaltaProducto(true);
      return null;
    }
    return value;
  }

  function cambiar(index: number, patch: Partial<Procedimiento>) {
    if (patch.producto?.trim()) setFaltaProducto(false);
    onChange(value.map((p, i) => (i === index ? { ...p, ...patch } : p)));
  }

  function listo() {
    const lista = cerrarAbierto();
    if (!lista) return;
    onChange(lista);
    setAbierto(null);
  }

  function editar(index: number) {
    const lista = cerrarAbierto();
    if (!lista) return;
    // Si se quitó la fila abierta (vacía) y estaba antes, el índice corre.
    const corrido = lista.length < value.length && abierto !== null && abierto < index ? index - 1 : index;
    onChange(lista);
    setAbierto(corrido);
  }

  function agregar(producto = "") {
    const lista = cerrarAbierto();
    if (!lista || lista.length >= MAX_PROCEDIMIENTOS) return;
    onChange([...lista, { ...procedimientoVacio(), producto }]);
    setAbierto(lista.length);
  }

  function quitar(index: number) {
    onChange(value.filter((_, i) => i !== index));
    setAbierto(null);
    setFaltaProducto(false);
  }

  const rapidos = productosConocidos.slice(0, MAX_RAPIDOS);
  const lleno = value.length >= MAX_PROCEDIMIENTOS;

  return (
    <div className="flex flex-col gap-2.5">
      <Label>Procedimientos realizados</Label>

      {value.map((p, index) =>
        index === abierto ? (
          <div key={index} className="flex flex-col gap-2.5 rounded-lg border border-primary/50 bg-primary/5 p-3">
            <div className="grid gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
              <Input
                aria-label="Producto"
                value={p.producto}
                onChange={(e) => cambiar(index, { producto: e.target.value })}
                placeholder="Producto (ej. Ácido hialurónico Juvéderm Volbella)"
                maxLength={200}
                aria-invalid={faltaProducto || undefined}
                autoFocus={!p.producto}
                className="bg-background"
              />
              <Input
                aria-label="Cantidad"
                value={p.cantidad}
                onChange={(e) => cambiar(index, { cantidad: e.target.value })}
                placeholder="Cantidad (1 ml, 20 U)"
                maxLength={60}
                autoFocus={Boolean(p.producto) && !p.cantidad}
                className="bg-background"
              />
            </div>
            <div className="grid gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
              <Input
                aria-label="Zona"
                value={p.zona}
                onChange={(e) => cambiar(index, { zona: e.target.value })}
                placeholder="Zona (labios, glabela)"
                maxLength={200}
                className="bg-background"
              />
              <Input
                aria-label="Lote o número de serie"
                value={p.lote}
                onChange={(e) => cambiar(index, { lote: e.target.value })}
                placeholder="Lote / serie"
                maxLength={100}
                className="bg-background"
              />
              <Input
                aria-label="Vencimiento"
                value={p.vencimiento}
                onChange={(e) => cambiar(index, { vencimiento: e.target.value })}
                placeholder="Vence (MM/AAAA)"
                maxLength={40}
                className="bg-background"
              />
            </div>
            {faltaProducto && <p className="text-xs text-destructive">Indicá el producto.</p>}
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => quitar(index)}
                className="text-sm text-muted-foreground hover:text-destructive"
              >
                Quitar
              </button>
              <Button type="button" size="sm" onClick={listo}>
                Listo
              </Button>
            </div>
          </div>
        ) : (
          <div key={index} className="flex items-center gap-3 rounded-lg border px-3 py-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
              <Syringe className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">
                {[p.producto, p.cantidad, p.zona].filter(Boolean).join(" · ")}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {p.lote ? `Lote ${p.lote}` : <span className="text-amber-700 dark:text-amber-500">Falta el lote</span>}
                {p.vencimiento && ` · Vence ${p.vencimiento}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => editar(index)}
              className="text-sm font-medium text-primary hover:underline"
            >
              Editar
            </button>
          </div>
        )
      )}

      {!lleno && (
        <div className="flex flex-wrap items-center gap-1.5">
          {rapidos.map((producto) => (
            <button
              key={producto}
              type="button"
              onClick={() => agregar(producto)}
              className="h-8 max-w-full truncate rounded-full border border-primary/25 bg-primary/5 px-3 text-xs font-medium text-primary hover:bg-primary/10"
              title={`Agregar ${producto}`}
            >
              + {producto}
            </button>
          ))}
          <button
            type="button"
            onClick={() => agregar()}
            className={cn(
              "inline-flex h-8 items-center gap-1 rounded-full border border-dashed px-3 text-xs font-medium hover:bg-accent",
              rapidos.length === 0 && "border-primary/40 text-primary"
            )}
          >
            <Plus className="size-3.5" />
            {rapidos.length > 0 ? "Otro producto" : "Agregar procedimiento"}
          </button>
        </div>
      )}
    </div>
  );
}

// Lo registrado en una evolución, para la tarjeta de la evolución.
export function ListaProcedimientos({ procedimientos }: { procedimientos: readonly Procedimiento[] }) {
  if (procedimientos.length === 0) return null;
  return (
    <div className="flex flex-col gap-1.5 rounded-md border bg-muted/30 p-3">
      <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
        <Syringe className="size-3" />
        Procedimientos realizados
      </span>
      <ul className="flex flex-col gap-1.5">
        {procedimientos.map((p, i) => (
          <li key={i} className="text-sm">
            <span className="font-medium">{p.producto}</span>
            {(p.cantidad || p.zona) && (
              <span className="text-muted-foreground"> · {[p.cantidad, p.zona].filter(Boolean).join(" · ")}</span>
            )}
            <span className="block text-xs text-muted-foreground">
              {p.lote ? `Lote ${p.lote}` : <span className="text-amber-700 dark:text-amber-500">Sin lote registrado</span>}
              {p.vencimiento && ` · Vence ${p.vencimiento}`}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
