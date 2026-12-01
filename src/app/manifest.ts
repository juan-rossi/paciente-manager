import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Semio360",
    short_name: "Semio360",
    description: "Turnos, historia clínica y evolución de tus pacientes en un solo lugar.",
    // La app instalada abre en /login y no en la landing: con sesión, el
    // proxy redirige directo al home del rol (ver src/proxy.ts).
    start_url: "/login",
    scope: "/",
    display: "standalone",
    orientation: "any",
    lang: "es-AR",
    background_color: "#ffffff",
    theme_color: "#1e3a8a",
    categories: ["medical", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
