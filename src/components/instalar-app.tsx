"use client";

import { Download, EllipsisVertical, Share, SquarePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cerrarAyuda, instalarApp, usePwaInstall } from "@/lib/pwa-install";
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

type Paso = { icono: typeof Share | null; texto: React.ReactNode };

function Destacado({ children }: { children: React.ReactNode }) {
  return <strong className="font-medium text-foreground">{children}</strong>;
}

const PASOS_IOS: Paso[] = [
  {
    icono: Share,
    texto: (
      <>
        Tocá el botón <Destacado>Compartir</Destacado> del navegador.
      </>
    ),
  },
  {
    icono: SquarePlus,
    texto: (
      <>
        Elegí <Destacado>Agregar a inicio</Destacado>. Si no lo ves, deslizá la lista hacia abajo.
      </>
    ),
  },
  {
    icono: null,
    texto: (
      <>
        Confirmá con <Destacado>Agregar</Destacado>. Semio360 queda en tu pantalla de inicio como una
        app más.
      </>
    ),
  },
];

const PASOS_ANDROID: Paso[] = [
  {
    icono: EllipsisVertical,
    texto: (
      <>
        Tocá el <Destacado>menú</Destacado> del navegador, arriba a la derecha.
      </>
    ),
  },
  {
    icono: null,
    texto: (
      <>
        Elegí <Destacado>Instalar app</Destacado> o <Destacado>Agregar a pantalla principal</Destacado>.
      </>
    ),
  },
  {
    icono: null,
    texto: (
      <>
        Confirmá con <Destacado>Instalar</Destacado>. Semio360 queda en tu pantalla de inicio como una
        app más.
      </>
    ),
  },
];

function pasosAppInterna(esIOS: boolean): Paso[] {
  const navegador = esIOS ? "Safari" : "Chrome";
  return [
    {
      icono: null,
      texto: (
        <>
          Tocá el menú de esta pantalla (<Destacado>⋮</Destacado> o <Destacado>···</Destacado>) y elegí{" "}
          <Destacado>Abrir en {navegador}</Destacado> o <Destacado>Abrir en el navegador</Destacado>.
        </>
      ),
    },
    {
      icono: null,
      texto: (
        <>
          Ya en {navegador}, volvé a tocar <Destacado>Instalar app</Destacado> en el menú de Semio360.
        </>
      ),
    },
  ];
}

// Pasos para instalar a mano: en iPhone/iPad siempre (no hay forma de abrir la
// instalación desde un botón) y en Android cuando el navegador no ofreció su
// diálogo (ver src/lib/pwa-install.ts). Vive en el layout raíz (y no dentro
// del menú) para que no se desmonte al cerrarse el popover desde el que se
// abrió.
export function InstalarAppAyuda() {
  const { ayudaAbierta, esIOS, enAppInterna } = usePwaInstall();

  const pasos = enAppInterna ? pasosAppInterna(esIOS) : esIOS ? PASOS_IOS : PASOS_ANDROID;
  const intro = enAppInterna
    ? "Estás viendo Semio360 desde el navegador de otra app, y ahí no se puede instalar. Abrila primero en el navegador del teléfono."
    : "Instalala para abrirla desde la pantalla de inicio, a pantalla completa y sin la barra del navegador.";

  return (
    <Dialog open={ayudaAbierta} onOpenChange={(abierto) => !abierto && cerrarAyuda()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Instalar Semio360</DialogTitle>
        </DialogHeader>
        <p className="text-muted-foreground">{intro}</p>
        <ol className="flex flex-col gap-3">
          {pasos.map((paso, i) => (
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
        {!enAppInterna && !esIOS && (
          <p className="text-sm text-muted-foreground">
            ¿Abriste el link desde WhatsApp o Gmail? Primero tocá el menú y elegí{" "}
            <Destacado>Abrir en Chrome</Destacado>. Si en el menú ves <Destacado>Abrir en la app</Destacado>,
            ya la tenés instalada.
          </p>
        )}
        <Button onClick={cerrarAyuda} className="mt-1 w-full">
          Entendido
        </Button>
      </DialogContent>
    </Dialog>
  );
}
