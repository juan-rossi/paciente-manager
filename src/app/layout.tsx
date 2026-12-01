import type { Metadata, Viewport } from "next";
import { Geist_Mono, Inter, Sora } from "next/font/google";
import { InstalarAppAyudaIOS } from "@/components/instalar-app";
import { ServiceWorkerRegister } from "@/components/service-worker-register";
import { AuthSessionProvider } from "@/components/session-provider";
import { esProduccion, getSiteUrl } from "@/lib/site-url";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const sora = Sora({
  variable: "--font-sora",
  subsets: ["latin"],
});

// Solo para texto tabular (DNI, teléfonos) -- no es parte de la identidad de
// marca, así que se mantiene sin cambios pese al rebranding.
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  // No se usa en la landing: precargarla ahí solo compite con el LCP.
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  applicationName: "Semio360",
  // QA y previews nunca se indexan (ver también robots.ts).
  ...(esProduccion() ? {} : { robots: { index: false, follow: false } }),
  title: {
    default: "Semio360",
    template: "%s · Semio360",
  },
  description: "Tu consultorio, en órbita. Turnos, historia clínica y evolución en un solo lugar.",
  // PWA: en iOS, "Agregar a inicio" abre la app sin la barra de Safari.
  appleWebApp: {
    capable: true,
    title: "Semio360",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#1e3a8a",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="es"
      className={`${inter.variable} ${sora.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <AuthSessionProvider>{children}</AuthSessionProvider>
        <ServiceWorkerRegister />
        {/* Se abre desde "Instalar app" (menú de usuario, en la app y en /admin). */}
        <InstalarAppAyudaIOS />
      </body>
    </html>
  );
}
