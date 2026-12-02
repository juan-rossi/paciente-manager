"use client";

import { useState } from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { XIcon } from "lucide-react";
import { Dialog, DialogOverlay, DialogPortal } from "@/components/ui/dialog";

// Foto del perfil público: el thumbnail redondo abre la foto completa en un
// modal, a su tamaño real salvo que no entre en la pantalla (en ese caso se
// achica manteniendo la proporción).
export function FotoPerfil({ src, alt }: { src: string; alt: string }) {
  const [abierto, setAbierto] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        aria-label="Ver foto en tamaño completo"
        className="size-full cursor-zoom-in rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} width={80} height={80} decoding="async" className="size-full object-cover" />
      </button>

      <Dialog open={abierto} onOpenChange={setAbierto}>
        <DialogPortal>
          {/* Overlay y foto con la misma duración y fill-mode forwards: si no,
              el overlay termina antes, vuelve a opacidad plena hasta que la
              foto termina de salir y el cierre parece hacerse dos veces. */}
          <DialogOverlay className="bg-black/75 duration-150 data-closed:fill-mode-forwards" />
          <DialogPrimitive.Popup
            className="fixed top-1/2 left-1/2 z-50 -translate-x-1/2 -translate-y-1/2 outline-none duration-150 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 data-closed:fill-mode-forwards"
          >
            <DialogPrimitive.Title className="sr-only">{alt}</DialogPrimitive.Title>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={alt}
              className="block h-auto max-h-[calc(100dvh-2rem)] w-auto max-w-[calc(100vw-2rem)] rounded-xl object-contain shadow-2xl"
            />
            <DialogPrimitive.Close
              aria-label="Cerrar"
              className="absolute top-2 right-2 flex size-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-colors hover:bg-black/75 focus-visible:outline-2 focus-visible:outline-white"
            >
              <XIcon className="size-4" />
            </DialogPrimitive.Close>
          </DialogPrimitive.Popup>
        </DialogPortal>
      </Dialog>
    </>
  );
}
