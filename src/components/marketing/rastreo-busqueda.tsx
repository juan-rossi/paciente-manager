"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { guardarOrigenBusqueda, type OrigenBusqueda } from "@/lib/metricas-busqueda-origen";

type Props = {
  origen: OrigenBusqueda;
  // Cambia con cada búsqueda nueva (los ids de los resultados): reinicia lo
  // ya contado, así una búsqueda nueva vuelve a contar sus impresiones.
  clave: string;
  children: ReactNode;
};

// Cuánto se esperan más tarjetas visibles antes de mandar el lote.
const ESPERA_LOTE_MS = 1500;

function enviar(body: { origen: OrigenBusqueda; tipo: "impresiones" | "visitas"; doctorIds: string[] }) {
  const datos = JSON.stringify(body);
  try {
    // sendBeacon sobrevive a la navegación al perfil (el click que la dispara).
    if (navigator.sendBeacon?.("/api/metricas-busqueda", datos)) return;
  } catch {
    // cae al fetch
  }
  fetch("/api/metricas-busqueda", { method: "POST", body: datos, keepalive: true }).catch(() => {});
}

/**
 * Envuelve una lista de `DoctorCard` (cada una marcada con `data-doctor-id`)
 * y registra las métricas de búsqueda de cada médico:
 * - impresión: la tarjeta estuvo al menos a la mitad en pantalla (una vez por
 *   búsqueda), no solo que estuviera en el HTML;
 * - visita: un click en cualquier link de la tarjeta, que lleva a su perfil.
 *   De paso deja anotado el origen para atribuirle la reserva (ver
 *   `leerOrigenBusqueda` en el calendario).
 */
export function RastreoBusqueda({ origen, clave, children }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const raiz = ref.current;
    if (!raiz || typeof IntersectionObserver === "undefined") return;
    const vistos = new Set<string>();
    let pendientes: string[] = [];
    let timer: ReturnType<typeof setTimeout> | null = null;

    const vaciar = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      if (pendientes.length === 0) return;
      enviar({ origen, tipo: "impresiones", doctorIds: pendientes });
      pendientes = [];
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const id = (entry.target as HTMLElement).dataset.doctorId;
          observer.unobserve(entry.target);
          if (!id || vistos.has(id)) continue;
          vistos.add(id);
          pendientes.push(id);
        }
        if (pendientes.length > 0 && !timer) timer = setTimeout(vaciar, ESPERA_LOTE_MS);
      },
      { threshold: 0.5 }
    );
    raiz.querySelectorAll<HTMLElement>("[data-doctor-id]").forEach((el) => observer.observe(el));

    const alOcultar = () => {
      if (document.visibilityState === "hidden") vaciar();
    };
    document.addEventListener("visibilitychange", alOcultar);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", alOcultar);
      vaciar();
    };
  }, [origen, clave]);

  function alClickear(event: React.MouseEvent<HTMLDivElement>) {
    // Solo el botón principal o el del medio (abrir en otra pestaña).
    if (event.button !== 0 && event.button !== 1) return;
    const destino = event.target as HTMLElement;
    if (!destino.closest("a")) return;
    const tarjeta = destino.closest<HTMLElement>("[data-doctor-id]");
    const id = tarjeta?.dataset.doctorId;
    if (!tarjeta || !id) return;
    if (tarjeta.dataset.doctorSlug) guardarOrigenBusqueda(tarjeta.dataset.doctorSlug, origen);
    enviar({ origen, tipo: "visitas", doctorIds: [id] });
  }

  return (
    <div ref={ref} onClickCapture={alClickear} onAuxClickCapture={alClickear}>
      {children}
    </div>
  );
}
