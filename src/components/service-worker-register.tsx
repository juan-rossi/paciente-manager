"use client";

import { useEffect } from "react";
// Solo por su efecto: registra el listener de `beforeinstallprompt` apenas
// carga la app (ver el comentario en ese archivo).
import "@/lib/pwa-install";

// Registra public/sw.js, que solo sirve la página "Sin conexión" cuando una
// navegación falla por falta de red (no cachea nada de la app).
//
// Solo en producción: en `next dev` un service worker suma una capa más
// entre el navegador y el servidor y confunde al depurar. Para probarlo en
// local: `npm run build && npm start`.
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      // Sin service worker la app funciona igual; solo no hay página offline.
    });
  }, []);

  return null;
}
