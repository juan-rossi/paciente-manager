"use client";

import { Download, Share, SquarePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cerrarAyudaIOS, instalarApp, usePwaInstall } from "@/lib/pwa-install";
import { cn } from "@/lib/utils";

type ItemProps = {
  // "menu-item": fila del menú del chip de usuario (desktop, ver user-chip.tsx).
  // "mobile": fila del menú hamburguesa (ver mobile-nav-menu.tsx).
  variant: "menu-item" | "mobile";
  // Para cerrar el popover que lo contiene.
  onSelect?: () => void;
};

// "Instalar app": no se renderiza si la app ya está instalada o si el
// navegador no la puede instalar (ver src/lib/pwa-install.ts).
export function InstalarAppItem({ variant, onSelect }: ItemProps) {
  const { disponible } = usePwaInstall();
  if (!disponible) return null;

  return (
    <button
      type="button"
      onClick={() => {
        onSelect?.();
        void instalarApp();
      }}
      className={cn(
        "flex w-full items-center text-left text-sm transition-colors",
        variant === "menu-item"
          ? "gap-2.5 rounded-lg px-2.5 py-2 text-foreground hover:bg-muted"
          : "gap-2 rounded-lg px-3 py-2 font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
      )}
    >
      <Download className={cn("size-4", variant === "menu-item" && "text-muted-foreground")} />
      Instalar app
    </button>
  );
}

const PASOS_IOS = [
  {
    icono: Share,
    texto: (
      <>
        Tocá el botón <strong className="font-medium text-foreground">Compartir</strong> del navegador.
      </>
    ),
  },
  {
    icono: SquarePlus,
    texto: (
      <>
        Elegí <strong className="font-medium text-foreground">Agregar a inicio</strong>. Si no lo ves,
        deslizá la lista hacia abajo.
      </>
    ),
  },
  {
    icono: null,
    texto: (
      <>
        Confirmá con <strong className="font-medium text-foreground">Agregar</strong>. Semio360 queda en
        tu pantalla de inicio como una app más.
      </>
    ),
  },
];

// En iPhone/iPad no hay forma de abrir la instalación desde un botón: este
// diálogo explica los pasos. Vive en el layout raíz (y no dentro del menú)
// para que no se desmonte al cerrarse el popover desde el que se abrió.
export function InstalarAppAyudaIOS() {
  const { ayudaIOSAbierta } = usePwaInstall();

  return (
    <Dialog open={ayudaIOSAbierta} onOpenChange={(abierto) => !abierto && cerrarAyudaIOS()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Instalar Semio360</DialogTitle>
        </DialogHeader>
        <p className="text-muted-foreground">
          Instalala para abrirla desde la pantalla de inicio, a pantalla completa y sin la barra del
          navegador.
        </p>
        <ol className="flex flex-col gap-3">
          {PASOS_IOS.map((paso, i) => (
            <li key={i} className="flex items-start gap-3">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                {i + 1}
              </span>
              <span className="flex-1 pt-0.5 leading-relaxed text-muted-foreground">
                {paso.texto}
                {paso.icono && (
                  <paso.icono className="ml-1.5 inline size-4 -translate-y-px text-primary" aria-hidden />
                )}
              </span>
            </li>
          ))}
        </ol>
        <Button onClick={cerrarAyudaIOS} className="mt-1 w-full">
          Entendido
        </Button>
      </DialogContent>
    </Dialog>
  );
}
