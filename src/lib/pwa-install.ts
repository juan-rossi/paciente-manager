"use client";

import { useSyncExternalStore } from "react";

// Estado de "Instalar app" (PWA), compartido por el menú de usuario, el menú
// mobile y el diálogo con los pasos para instalarla a mano.
//
// - Chrome/Edge/Android disparan `beforeinstallprompt` cuando la app se puede
//   instalar: se guarda el evento y el botón llama a `prompt()` (el navegador
//   no permite abrir su diálogo de instalación de otra forma).
// - Safari en iPhone/iPad no tiene ese evento ni API: solo se instala a mano
//   (Compartir → Agregar a inicio), así que ahí se muestran los pasos.
// - En Android el evento no siempre llega: Firefox no lo tiene, Chrome lo deja
//   de disparar un tiempo después de que el usuario rechazó la instalación, y
//   el navegador interno de otras apps (Instagram, Facebook...) no instala
//   nada. Sin evento, el botón muestra igual los pasos a mano del menú del
//   navegador, o pide abrir el link en el navegador si está en uno interno.
// - Si la app ya corre instalada (`display-mode: standalone`), no se ofrece.
//
// El listener se registra al evaluar el módulo (lo importa
// ServiceWorkerRegister, montado en el layout raíz) y no al montar el menú:
// el evento puede llegar antes de que se abra cualquier popover, y si nadie
// lo escucha en ese momento se pierde.

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type Estado = {
  // Hay un `beforeinstallprompt` guardado: el botón abre el diálogo nativo.
  puedePromptear: boolean;
  // iPhone/iPad: se instala a mano, el botón muestra los pasos.
  esIOS: boolean;
  // Android sin `beforeinstallprompt`: el botón muestra los pasos del menú.
  esAndroid: boolean;
  // Navegador interno de otra app (WebView): ahí no se puede instalar, hay
  // que abrir el link en Chrome/Safari.
  enAppInterna: boolean;
  instalada: boolean;
  ayudaAbierta: boolean;
};

const SERVIDOR: Estado = {
  puedePromptear: false,
  esIOS: false,
  esAndroid: false,
  enAppInterna: false,
  instalada: false,
  ayudaAbierta: false,
};

let eventoDiferido: BeforeInstallPromptEvent | null = null;
let estado: Estado = SERVIDOR;
const suscriptores = new Set<() => void>();

function actualizar(cambios: Partial<Estado>) {
  estado = { ...estado, ...cambios };
  suscriptores.forEach((fn) => fn());
}

function detectarIOS() {
  const ua = navigator.userAgent;
  // iPadOS se presenta como Mac: se distingue por la pantalla táctil.
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

function detectarAndroid() {
  return /Android/i.test(navigator.userAgent);
}

function detectarAppInterna() {
  const ua = navigator.userAgent;
  // `; wv)` marca un WebView de Android; el resto son las apps que abren los
  // links en su propio navegador (también en iOS, donde no hay otra marca).
  // WhatsApp y Gmail en Android usan Custom Tabs, que son Chrome: no entran
  // acá, y en ese caso los pasos explican cómo pasar a Chrome.
  return /; wv\)|FBAN|FBAV|FB_IAB|Instagram|Line\/|LinkedInApp|TikTok|musical_ly|Twitter|GSA\//.test(ua);
}

function detectarInstalada() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    // Safari en iOS no soporta el media query de arriba en versiones viejas.
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

if (typeof window !== "undefined") {
  estado = {
    ...SERVIDOR,
    esIOS: detectarIOS(),
    esAndroid: detectarAndroid(),
    enAppInterna: detectarAppInterna(),
    instalada: detectarInstalada(),
  };

  window.addEventListener("beforeinstallprompt", (event) => {
    // Sin esto, Chrome en Android muestra su propio cartel además del botón.
    event.preventDefault();
    eventoDiferido = event as BeforeInstallPromptEvent;
    actualizar({ puedePromptear: true });
  });

  window.addEventListener("appinstalled", () => {
    eventoDiferido = null;
    actualizar({ puedePromptear: false, instalada: true });
  });
}

function suscribir(fn: () => void) {
  suscriptores.add(fn);
  return () => suscriptores.delete(fn);
}

export function usePwaInstall() {
  const actual = useSyncExternalStore(
    suscribir,
    () => estado,
    () => SERVIDOR,
  );
  return {
    ...actual,
    // Si se muestra o no la opción "Instalar app".
    disponible: !actual.instalada && (actual.puedePromptear || actual.esIOS || actual.esAndroid),
  };
}

export async function instalarApp() {
  if (eventoDiferido) {
    const evento = eventoDiferido;
    // El evento sirve una sola vez: si lo rechaza, Chrome vuelve a
    // dispararlo más adelante y el botón reaparece solo.
    eventoDiferido = null;
    actualizar({ puedePromptear: false });
    await evento.prompt();
    return;
  }
  if (estado.esIOS || estado.esAndroid) actualizar({ ayudaAbierta: true });
}

export function cerrarAyuda() {
  actualizar({ ayudaAbierta: false });
}
