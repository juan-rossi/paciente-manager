"use client";

import { useEffect, useState } from "react";
import { Check, Download, ImageIcon, Loader2, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { FORMATOS_PLACA, type FormatoPlaca } from "@/lib/marketing-bienvenidas-texto";

type Props = {
  // Link al perfil en el directorio, para el texto que acompaña la placa.
  publicLink: string;
  publicSlug: string;
  // Con agenda online el texto invita a sacar turno; sin ella, a ver el perfil.
  agendaVirtual: boolean;
};

const ASPECTO_FORMATO: Record<FormatoPlaca, string> = {
  cuadrado: "aspect-square",
  vertical: "aspect-[4/5]",
  historia: "aspect-[9/16]",
};

type Resultado =
  | { tipo: "lista"; archivo: File; previewUrl: string }
  | { tipo: "error"; mensaje: string };
type Estado = { tipo: "cargando" } | Resultado;

// Placa para redes del propio médico. La imagen se genera en el servidor
// (/api/perfil/placa) y se baja apenas cambia el formato o el QR: así
// "Compartir" llama a navigator.share en el mismo click, sin un fetch en el
// medio (Safari descarta el share si se pierde el gesto del usuario).
export function PlacaPerfilDialog({ publicLink, publicSlug, agendaVirtual }: Props) {
  const [abierto, setAbierto] = useState(false);
  // Cada apertura vuelve a pedir la placa (pudo cambiar el perfil) y no
  // reusa la vista previa anterior, que se libera al cerrar.
  const [apertura, setApertura] = useState(0);
  const [formato, setFormato] = useState<FormatoPlaca>("vertical");
  const [qr, setQr] = useState(false);
  // Lo último que respondió el servidor, con la URL que se pidió: si no
  // coincide con la actual (cambió el formato o el QR), está cargando.
  const [resultado, setResultado] = useState<(Resultado & { url: string }) | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const placaUrl = `/api/perfil/placa?formato=${formato}${qr ? "&qr=1" : ""}`;
  const clave = `${placaUrl}#${apertura}`;
  const estado: Estado = resultado?.url === clave ? resultado : { tipo: "cargando" };

  const texto = agendaVirtual
    ? `Ya podés sacar turno online conmigo en Semio360: ${publicLink}`
    : `Conocé mi perfil profesional en Semio360: ${publicLink}`;
  const nombreArchivo = `placa-${publicSlug}-${formato}.png`;

  useEffect(() => {
    if (!abierto) return;
    const controller = new AbortController();
    let previewUrl: string | null = null;
    fetch(placaUrl, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json().catch(() => null);
          throw new Error(data?.error ?? "No se pudo generar la placa.");
        }
        const blob = await res.blob();
        previewUrl = URL.createObjectURL(blob);
        setResultado({
          url: clave,
          tipo: "lista",
          archivo: new File([blob], nombreArchivo, { type: "image/png" }),
          previewUrl,
        });
      })
      .catch((e: unknown) => {
        if (controller.signal.aborted) return;
        setResultado({
          url: clave,
          tipo: "error",
          mensaje: e instanceof Error ? e.message : "No se pudo generar la placa.",
        });
      });
    return () => {
      controller.abort();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [abierto, placaUrl, clave, nombreArchivo]);

  function descargar(archivo: File) {
    const url = URL.createObjectURL(archivo);
    const a = document.createElement("a");
    a.href = url;
    a.download = archivo.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function compartir() {
    if (estado.tipo !== "lista") return;
    const { archivo } = estado;
    setAviso(null);
    // En el celular abre la hoja de compartir con la imagen ya adjunta
    // (Instagram, WhatsApp, Facebook...). El link va en el texto: Instagram lo
    // ignora en el posteo, por eso existe la opción del QR.
    if (typeof navigator.canShare === "function" && navigator.canShare({ files: [archivo] })) {
      try {
        await navigator.share({ files: [archivo], text: texto });
      } catch {
        // El médico cerró la hoja de compartir (AbortError) -- no es un error.
      }
      return;
    }
    // Escritorio o navegador que no comparte archivos: se descarga y se deja
    // el texto copiado para pegarlo en la publicación.
    descargar(archivo);
    try {
      await navigator.clipboard.writeText(texto);
      setAviso("Descargamos la placa y copiamos el texto con tu link. Pegalo al publicarla.");
    } catch {
      setAviso("Descargamos la placa. Copiá el texto de abajo para acompañarla.");
    }
  }

  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => {
          setApertura((n) => n + 1);
          setAviso(null);
          setAbierto(true);
        }}>
        <ImageIcon className="size-4" />
        Crear placa
      </Button>
      <Dialog open={abierto} onOpenChange={setAbierto}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Placa para redes</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Se arma con tu foto, especialidad y lugares de atención del perfil público. Si cambiás algo
            en tu perfil, la placa se actualiza sola.
          </p>
          <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div className="flex items-center justify-center rounded-lg bg-muted p-3">
              <div
                className={cn(
                  "relative w-full overflow-hidden rounded-md shadow-md",
                  ASPECTO_FORMATO[formato],
                  formato === "historia" && "max-w-[240px]"
                )}
              >
                {estado.tipo === "lista" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={estado.previewUrl}
                    alt="Vista previa de tu placa"
                    className="size-full object-cover"
                  />
                ) : estado.tipo === "cargando" ? (
                  <div className="flex size-full items-center justify-center bg-card">
                    <Loader2 className="size-6 animate-spin text-muted-foreground" />
                  </div>
                ) : (
                  <div className="flex size-full items-center justify-center bg-card p-4 text-center text-sm text-destructive">
                    {estado.mensaje}
                  </div>
                )}
              </div>
            </div>

            <div className="flex min-w-0 flex-col gap-5">
              <div className="flex flex-col gap-1.5">
                <span id="formato-placa-perfil" className="text-sm font-medium">
                  Formato
                </span>
                <div
                  role="radiogroup"
                  aria-labelledby="formato-placa-perfil"
                  className="grid grid-cols-3 gap-1 rounded-lg border border-border bg-card p-0.5"
                >
                  {(Object.keys(FORMATOS_PLACA) as FormatoPlaca[]).map((f) => (
                    <button
                      key={f}
                      type="button"
                      role="radio"
                      aria-checked={formato === f}
                      onClick={() => {
                        setFormato(f);
                        setAviso(null);
                      }}
                      className={cn(
                        "flex flex-col items-center rounded-md px-2 py-1.5 transition-colors",
                        formato === f
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground"
                      )}
                    >
                      <span className="text-sm font-medium">{FORMATOS_PLACA[f].label}</span>
                      <span className="text-[11px] opacity-80">{DETALLE_FORMATO[f]}</span>
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex cursor-pointer items-start gap-3">
                <Switch
                  checked={qr}
                  onCheckedChange={(checked) => {
                    setQr(checked);
                    setAviso(null);
                  }}
                  className="mt-0.5"
                />
                <span className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium">Incluir código QR a tu perfil</span>
                  <span className="text-xs text-muted-foreground">
                    Útil en Instagram, donde los posteos no tienen links. También sirve impresa en el
                    consultorio.
                  </span>
                </span>
              </label>

              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">Texto para acompañarla</span>
                <p className="rounded-lg border border-border bg-muted/50 p-3 text-[13px] leading-relaxed break-words">
                  {texto}
                </p>
              </div>

              <div className="mt-auto flex flex-col gap-2">
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={estado.tipo !== "lista"}
                    onClick={() => estado.tipo === "lista" && descargar(estado.archivo)}
                  >
                    <Download className="size-4" />
                    Descargar
                  </Button>
                  <Button type="button" disabled={estado.tipo !== "lista"} onClick={compartir}>
                    <Share2 className="size-4" />
                    Compartir
                  </Button>
                </div>
                {aviso && (
                  <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                    <Check className="mt-0.5 size-3.5 shrink-0 text-primary" />
                    {aviso}
                  </p>
                )}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

// Para qué sirve cada formato, más útil para el médico que los píxeles.
const DETALLE_FORMATO: Record<FormatoPlaca, string> = {
  cuadrado: "Feed 1:1",
  vertical: "Feed 4:5",
  historia: "Historias",
};
