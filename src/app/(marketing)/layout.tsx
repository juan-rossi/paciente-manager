import Link from "next/link";
import { Semio360Mark } from "@/components/brand/logo";
import { SiteHeader } from "@/components/marketing/site-header";
import { MarketingMotion } from "@/components/marketing/marketing-motion";
import { SITE_SOCIAL_PROFILES } from "@/lib/seo";
import { orientacionIaHabilitada } from "@/lib/feature-flags";
import { LANDINGS_PROFESION } from "@/lib/landings-profesion";
import { Mail } from "lucide-react";
import { FacebookIcon, InstagramIcon, LinkedinIcon } from "@/components/redes-sociales-icons";

const SOCIAL_ICONS = {
  instagram: InstagramIcon,
  facebook: FacebookIcon,
  linkedin: LinkedinIcon,
} satisfies Record<(typeof SITE_SOCIAL_PROFILES)[number]["id"], unknown>;

// Las secciones del header (solo existen en el home, de ahí el `/#id`) más las páginas legales.
const FOOTER_PRODUCT_LINKS = [
  { href: "/#producto", label: "Producto" },
  { href: "/#planes", label: "Planes" },
  { href: "/#faq", label: "Preguntas frecuentes" },
  { href: "/terminos", label: "Términos y condiciones" },
  { href: "/acuerdo-datos", label: "Acuerdo de datos" },
];

// Columna aparte para el paciente: el resto del footer le habla al médico.
// Los links se nombran por la necesidad del paciente, no por la función.
const ORIENTACION_LINK = { href: "/orientacion", label: "¿A qué especialista ir?" };
const DIRECTORIO_LINK = { href: "/directorio", label: "Buscar un profesional" };

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  const pacientesLinks = orientacionIaHabilitada() ? [ORIENTACION_LINK, DIRECTORIO_LINK] : [DIRECTORIO_LINK];

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main className="flex-1">
        <MarketingMotion>{children}</MarketingMotion>
      </main>

      <footer className="border-t border-[#d9dee9] bg-[#eef1f7] text-sm text-[#566078]">
        <div className="mx-auto grid max-w-6xl gap-x-8 gap-y-10 px-5 py-14 sm:grid-cols-2 sm:px-4 lg:grid-cols-[1.4fr_1fr_1fr_1fr_auto] sm:py-12">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2.5 font-semibold text-[#1b2233]">
              <Semio360Mark className="size-5" />
              Semio360
            </div>
            <p className="max-w-xs leading-relaxed">Gestión para profesionales de la salud, simplificada.</p>
          </div>

          <nav aria-label="Explorar" className="flex flex-col gap-4">
            {/* <p> y no <h4>: un h4 suelto en el footer rompe la jerarquía de títulos. */}
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1b2233]">Explorar</p>
            <ul className="flex flex-col gap-3">
              {FOOTER_PRODUCT_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="font-medium text-[#4f46e5] hover:text-[#3730a3]">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Software para profesionales" className="flex flex-col gap-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1b2233]">Software para</p>
            <ul className="flex flex-col gap-3">
              {LANDINGS_PROFESION.map((l) => (
                <li key={l.slug}>
                  <Link href={`/${l.slug}`} className="font-medium text-[#4f46e5] hover:text-[#3730a3]">
                    {l.plural.charAt(0).toUpperCase() + l.plural.slice(1)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Para pacientes" className="flex flex-col gap-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1b2233]">Para pacientes</p>
            <ul className="flex flex-col gap-3">
              {pacientesLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="font-medium text-[#4f46e5] hover:text-[#3730a3]">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Contacto" className="flex flex-col gap-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1b2233]">Contacto</p>
            <a
              href="mailto:contacto@semio360.com"
              className="group inline-flex min-w-0 items-center gap-2 font-medium text-[#4f46e5] hover:text-[#3730a3]"
            >
              <Mail className="size-4 shrink-0 text-[#566078] group-hover:text-[#3730a3]" aria-hidden="true" />
              <span className="whitespace-nowrap">contacto@semio360.com</span>
            </a>
            <ul className="flex flex-wrap gap-2">
              {SITE_SOCIAL_PROFILES.map((perfil) => {
                const Icon = SOCIAL_ICONS[perfil.id];
                return (
                  <li key={perfil.url}>
                    <a
                      href={perfil.url}
                      target="_blank"
                      rel="me noopener noreferrer"
                      aria-label={perfil.label}
                      title={perfil.label}
                      className="grid size-9 place-items-center rounded-full border border-[#d9dee9] bg-white text-[#566078] transition-colors hover:border-[#4f46e5] hover:text-[#4f46e5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4f46e5]"
                    >
                      <Icon className="size-[17px]" />
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>

        <div className="border-t border-[#d9dee9]">
          <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-6 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-4">
            <div className="flex flex-col gap-1.5 sm:flex-row sm:gap-4">
              <span>© {new Date().getFullYear()} Semio360</span>
              <span className="hidden sm:inline">·</span>
              <span>semio360.com</span>
            </div>
            {/* Data Fiscal de AFIP: el código lo provee AFIP, el target es el que indica.
                El link va por http: qr.afip.gob.ar no atiende https y redirige solo a
                serviciosweb.afip.gob.ar por https. */}
            <a
              href="http://qr.afip.gob.ar/?qr=SpD51GI6iLAucqNtVlORGA,,"
              target="_F960AFIPInfo"
              rel="noopener noreferrer"
              className="self-start sm:self-auto"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- imagen externa servida por AFIP */}
              <img
                src="https://www.afip.gob.ar/images/f960/DATAWEB.jpg"
                alt="Data Fiscal AFIP"
                className="h-14 w-auto"
                loading="lazy"
              />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
