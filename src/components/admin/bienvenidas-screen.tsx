"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, Copy, Download } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  FORMATOS_PLACA,
  textoBienvenida,
  type FormatoPlaca,
  type GeneroPlaca,
} from "@/lib/marketing-bienvenidas-texto";

export type BienvenidaFila = {
  id: string;
  nombreCompleto: string;
  especialidad: string;
  ciudades: string[];
  agendaVirtual: boolean;
  url: string | null;
  generoSugerido: GeneroPlaca | null;
  genero: GeneroPlaca | null;
  altaTexto: string;
  publicadaTexto: string | null;
  // Solo en los que todavía no cumplen los requisitos.
  faltantes?: string[];
};

type Props = {
  estado: "pendientes" | "publicadas";
  medicos: BienvenidaFila[];
  conteo: { pendientes: number; publicadas: number };
  excluidos: { total: number; medicos: BienvenidaFila[] };
};

const ASPECTO_FORMATO: Record<FormatoPlaca, string> = {
  cuadrado: "aspect-square w-full",
  vertical: "aspect-[4/5] w-full",
  // La historia es muy alta: se limita por alto para que no obligue a
  // scrollear el diálogo para ver la placa entera.
  historia: "mx-auto aspect-[9/16] h-[min(70vh,620px)] max-w-full",
};

// Qué cambia en la placa o el texto por cada requisito que falta.
const AVISO_FALTANTE: Record<string, string> = {
  "Perfil no público": "la publicación sale sin link al directorio.",
  "Perfil esperando moderación": "la publicación sale sin link al directorio.",
  "Perfil incompleto": "puede faltar el título o la especialidad.",
  "Sin foto de perfil": "la placa usa sus iniciales.",
  "Sin biografía": "no afecta la placa.",
  "Sin lugar con horarios": "puede salir sin ciudad.",
};

const SELECT_CLASS =
  "h-8 rounded-lg border border-input bg-white px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function BienvenidasScreen({ estado, medicos, conteo, excluidos }: Props) {
  const router = useRouter();
  const [abiertoId, setAbiertoId] = useState<string | null>(null);
  const [genero, setGenero] = useState<GeneroPlaca | "">("");
  // No se guarda: es solo para qué red/ubicación se descarga la placa, y se
  // mantiene entre médicos para preparar varias seguidas en el mismo formato.
  const [formato, setFormato] = useState<FormatoPlaca>("vertical");
  const [guardando, setGuardando] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const abierto =
    medicos.find((m) => m.id === abiertoId) ??
    excluidos.medicos.find((m) => m.id === abiertoId) ??
    null;
  const faltantes = abierto?.faltantes ?? [];
  const publicada = abierto?.publicadaTexto !== null && abierto?.publicadaTexto !== undefined;

  function abrir(m: BienvenidaFila) {
    setAbiertoId(m.id);
    setGenero(m.genero ?? m.generoSugerido ?? "");
    setCopiado(false);
    setError(null);
  }

  const generoElegido: GeneroPlaca | null = genero === "" ? null : genero;
  const texto = abierto
    ? textoBienvenida({
        nombreCompleto: abierto.nombreCompleto,
        especialidad: abierto.especialidad,
        ciudades: abierto.ciudades,
        agendaVirtual: abierto.agendaVirtual,
        url: abierto.url,
        genero: generoElegido,
      })
    : "";
  const placaParams = new URLSearchParams({ formato });
  if (generoElegido) placaParams.set("genero", generoElegido);
  const placaUrl = abierto
    ? `/api/admin/marketing/bienvenidas/${abierto.id}/placa?${placaParams}`
    : "";
  const descargaUrl = `${placaUrl}&descargar=1`;

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setError("No se pudo copiar. Seleccioná el texto y copialo a mano.");
    }
  }

  async function cambiarEstado(publicar: boolean) {
    if (!abierto) return;
    setGuardando(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/marketing/bienvenidas/${abierto.id}`, {
        method: publicar ? "POST" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: publicar ? JSON.stringify({ genero: generoElegido }) : undefined,
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        setError(data?.error ?? "No se pudo guardar el cambio.");
        return;
      }
      setAbiertoId(null);
      router.refresh();
    } catch {
      setError("No se pudo conectar con el servidor.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-border bg-card p-0.5 text-sm font-medium">
          {(
            [
              { value: "pendientes", label: "Pendientes", count: conteo.pendientes },
              { value: "publicadas", label: "Publicadas", count: conteo.publicadas },
            ] as const
          ).map((tab) => (
            <Link
              key={tab.value}
              href={tab.value === "pendientes" ? "/admin/marketing/bienvenidas" : "/admin/marketing/bienvenidas?estado=publicadas"}
              aria-current={estado === tab.value ? "page" : undefined}
              className={cn(
                "rounded-md px-3 py-1 transition-colors",
                estado === tab.value
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {tab.label} · {tab.count}
            </Link>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Solo médicos con perfil público, perfil completo, foto, biografía y horarios.
        </p>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Profesional</TableHead>
            <TableHead>Especialidad</TableHead>
            <TableHead>Ciudades</TableHead>
            <TableHead>Agenda virtual</TableHead>
            <TableHead>{estado === "publicadas" ? "Publicada" : "Alta"}</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {medicos.length === 0 && (
            <TableRow className="bg-white">
              <TableCell colSpan={6} className="py-8 text-center text-sm text-muted-foreground">
                {estado === "pendientes"
                  ? "No hay bienvenidas pendientes. Cuando un médico complete su perfil, aparece acá."
                  : "Todavía no marcaste ninguna bienvenida como publicada."}
              </TableCell>
            </TableRow>
          )}
          {medicos.map((m) => (
            <TableRow key={m.id} className="bg-white">
              <TableCell>
                <div className="flex flex-col gap-1">
                  <span className="font-medium">{m.nombreCompleto}</span>
                  {m.generoSugerido === null && m.genero === null && (
                    <Badge
                      variant="outline"
                      className="w-fit border-amber-300 text-amber-700 dark:border-amber-800 dark:text-amber-400"
                    >
                      Falta género
                    </Badge>
                  )}
                </div>
              </TableCell>
              <TableCell>{m.especialidad}</TableCell>
              <TableCell>{m.ciudades.join(", ") || "—"}</TableCell>
              <TableCell>{m.agendaVirtual ? "Sí" : "No"}</TableCell>
              <TableCell className="text-muted-foreground">
                {estado === "publicadas" ? m.publicadaTexto : m.altaTexto}
              </TableCell>
              <TableCell className="text-right">
                <Button type="button" size="sm" onClick={() => abrir(m)}>
                  {estado === "publicadas" ? "Ver" : "Preparar"}
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {estado === "pendientes" && excluidos.total > 0 && (
        <details className="rounded-lg border border-border bg-card px-4 py-3 text-sm">
          <summary className="cursor-pointer font-medium">
            {excluidos.total} médico{excluidos.total === 1 ? "" : "s"} todavía no cumple
            {excluidos.total === 1 ? "" : "n"} los requisitos
          </summary>
          <p className="mt-2 text-xs text-muted-foreground">
            Podés preparar su placa igual: se arma con lo que tenga cargado.
          </p>
          <ul className="mt-3 flex flex-col divide-y divide-border">
            {excluidos.medicos.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="font-medium">{m.nombreCompleto}</span>
                  {m.faltantes?.map((f) => (
                    <span
                      key={f}
                      className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                    >
                      {f}
                    </span>
                  ))}
                </div>
                <Button type="button" size="sm" variant="outline" onClick={() => abrir(m)}>
                  Preparar igual
                </Button>
              </li>
            ))}
          </ul>
          {excluidos.total > excluidos.medicos.length && (
            <p className="mt-2 text-xs text-muted-foreground">
              Se muestran los {excluidos.medicos.length} más recientes de {excluidos.total}.
            </p>
          )}
        </details>
      )}

      <Dialog open={abierto !== null} onOpenChange={(open) => !open && setAbiertoId(null)}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
          {abierto && (
            <>
              <DialogHeader>
                <DialogTitle>{abierto.nombreCompleto}</DialogTitle>
              </DialogHeader>
              <p className="text-sm text-muted-foreground">
                {abierto.especialidad || "Sin especialidad"} ·{" "}
                {abierto.ciudades.join(", ") || "sin ciudad cargada"}
              </p>
              {faltantes.length > 0 && (
                <div className="flex gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  <div className="flex flex-col gap-1">
                    <p className="font-medium">Todavía no cumple todos los requisitos</p>
                    <ul className="flex flex-col gap-0.5 text-[13px]">
                      {faltantes.map((f) => (
                        <li key={f}>
                          {f}
                          {AVISO_FALTANTE[f] ? ` — ${AVISO_FALTANTE[f]}` : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
              <div className="grid gap-5 sm:grid-cols-2">
                {/* La placa se genera en el servidor (ImageResponse), así que lo
                    que se ve acá es exactamente el PNG que se descarga. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  key={placaUrl}
                  src={placaUrl}
                  alt={`Placa de bienvenida de ${abierto.nombreCompleto}`}
                  className={cn(
                    "rounded-lg border border-border bg-muted",
                    ASPECTO_FORMATO[formato]
                  )}
                />
                <div className="flex min-w-0 flex-col gap-4">
                  <div className="flex flex-col gap-1.5">
                    <span id="formato-placa" className="text-xs font-medium text-muted-foreground">
                      Formato
                    </span>
                    <div
                      role="radiogroup"
                      aria-labelledby="formato-placa"
                      className="grid grid-cols-3 gap-1 rounded-lg border border-border bg-card p-0.5"
                    >
                      {(Object.keys(FORMATOS_PLACA) as FormatoPlaca[]).map((f) => (
                        <button
                          key={f}
                          type="button"
                          role="radio"
                          aria-checked={formato === f}
                          onClick={() => setFormato(f)}
                          className={cn(
                            "flex flex-col items-center rounded-md px-2 py-1.5 transition-colors",
                            formato === f
                              ? "bg-primary text-primary-foreground"
                              : "text-muted-foreground hover:bg-muted hover:text-foreground"
                          )}
                        >
                          <span className="text-sm font-medium">{FORMATOS_PLACA[f].label}</span>
                          <span className="text-[11px] tabular-nums opacity-80">
                            {FORMATOS_PLACA[f].detalle}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="flex flex-col gap-1.5 text-xs font-medium text-muted-foreground">
                    Saludo
                    <select
                      className={SELECT_CLASS}
                      value={genero}
                      onChange={(e) => setGenero(e.target.value as GeneroPlaca | "")}
                      disabled={publicada}
                    >
                      <option value="">Elegí una opción</option>
                      <option value="MASCULINO">Bienvenido</option>
                      <option value="FEMENINO">Bienvenida</option>
                    </select>
                    {abierto.generoSugerido === null && !publicada && (
                      <span className="font-normal">
                        Su título no define el género. Elegilo para poder publicar.
                      </span>
                    )}
                  </label>
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-muted-foreground">
                      Texto para la publicación
                    </span>
                    <pre className="max-h-56 overflow-y-auto rounded-lg border border-border bg-muted/50 p-3 font-sans text-[13px] leading-relaxed whitespace-pre-wrap break-words">
                      {texto}
                    </pre>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={descargaUrl}
                      download={`bienvenida-${abierto.id}-${formato}.png`}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-sm font-medium transition-colors hover:bg-muted"
                    >
                      <Download className="size-3.5" />
                      Descargar placa
                    </a>
                    <Button type="button" variant="outline" onClick={copiar}>
                      {copiado ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                      {copiado ? "Copiado" : "Copiar texto"}
                    </Button>
                  </div>
                  {error && <p className="text-xs text-destructive">{error}</p>}
                  {publicada ? (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={guardando}
                      onClick={() => cambiarEstado(false)}
                    >
                      Volver a pendientes
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      disabled={guardando || generoElegido === null}
                      onClick={() => cambiarEstado(true)}
                    >
                      Marcar como publicada
                    </Button>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
