import { nombreLugar } from "@/lib/lugar-tipo";
import { ESPECIALIDAD_LABELS, especialidadPath, type Especialidad } from "@/lib/especialidad";
import { getFaqs } from "@/lib/faq";
import { PLAN_PRICING, TRIAL_DIAS } from "@/lib/plan";
import type { RedesSociales } from "@/lib/redes-sociales";
import { absoluteUrl, getSiteUrl } from "@/lib/site-url";
import { formatNombreConTitulo, type TituloCortesia } from "@/lib/titulo-cortesia";

export const SITE_NAME = "Semio360";
// Grafías con las que la gente busca la marca: Google trata "Semio360" y
// "Semio360" como consultas distintas, así que se declaran ambas.
export const SITE_ALTERNATE_NAMES = ["Semio360", "semio360.com"];
// Perfiles oficiales de la marca: van en `sameAs` del JSON-LD y en el footer.
export const SITE_SOCIAL_PROFILES = [
  { id: "instagram", label: "Instagram", url: "https://www.instagram.com/semio360" },
  { id: "facebook", label: "Facebook", url: "https://www.facebook.com/profile.php?id=61596651265351" },
  { id: "linkedin", label: "LinkedIn", url: "https://www.linkedin.com/company/semio360" },
] as const;
export const SITE_DESCRIPTION =
  "Software para profesionales de la salud: turnos, historia clínica electrónica y dictado de la consulta, conforme a la Ley 26.529.";

export function nombreDoctor(d: { tituloCortesia: TituloCortesia | null; nombre: string; apellido: string }): string {
  return formatNombreConTitulo(d.tituloCortesia, `${d.nombre} ${d.apellido}`.trim());
}

// Recorta en límite de palabra para descriptions de ~155 caracteres.
export function recortar(texto: string, max = 155): string {
  const limpio = texto.replace(/\s+/g, " ").trim();
  if (limpio.length <= max) return limpio;
  const corte = limpio.slice(0, max - 1);
  return `${corte.slice(0, corte.lastIndexOf(" ") > 60 ? corte.lastIndexOf(" ") : corte.length)}…`;
}

export function descripcionPerfil(d: {
  tituloCortesia: TituloCortesia | null;
  nombre: string;
  apellido: string;
  especialidad: Especialidad | null;
  ciudad: string;
  biografia: string | null;
  prepagas: string[];
  reservaOnline: boolean;
}): string {
  const nombre = nombreDoctor(d);
  const esp = d.especialidad ? ESPECIALIDAD_LABELS[d.especialidad] : null;
  const partes = [
    `${nombre}${esp ? `, ${esp}` : ""}${d.ciudad ? ` en ${d.ciudad}` : ""}.`,
    d.reservaOnline ? "Reservá tu turno online." : "Consultá su perfil y lugares de atención.",
  ];
  if (d.prepagas.length > 0) partes.push(`Coberturas: ${d.prepagas.slice(0, 4).map((p) => p.replace(/\s*\(.*\)$/, "")).join(", ")}.`);
  if (d.biografia) partes.push(d.biografia);
  return recortar(partes.join(" "));
}

// Precio mensual de lista (suscripción mes a mes), en ARS. Los pagos por
// adelantado tienen descuento pero se declara el de lista, que es el que se
// muestra primero en la landing.
export function planOffer(plan: "BASICA" | "PREMIUM", name: string, description: string) {
  return {
    "@type": "Offer",
    name,
    description,
    price: PLAN_PRICING[plan].MENSUAL,
    priceCurrency: "ARS",
    priceSpecification: {
      "@type": "UnitPriceSpecification",
      price: PLAN_PRICING[plan].MENSUAL,
      priceCurrency: "ARS",
      unitCode: "MON",
      referenceQuantity: { "@type": "QuantitativeValue", value: 1, unitCode: "MON" },
    },
    availability: "https://schema.org/InStock",
    url: absoluteUrl("/#planes"),
  };
}

export function organizationJsonLd() {
  const url = getSiteUrl();
  return {
    "@type": "Organization",
    "@id": `${url}/#organization`,
    name: SITE_NAME,
    alternateName: SITE_ALTERNATE_NAMES,
    url,
    logo: absoluteUrl("/icon.png"),
    email: "contacto@semio360.com",
    description: SITE_DESCRIPTION,
    sameAs: SITE_SOCIAL_PROFILES.map((p) => p.url),
  };
}

export function homeJsonLd() {
  const url = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@graph": [
      organizationJsonLd(),
      {
        "@type": "WebSite",
        "@id": `${url}/#website`,
        url,
        name: SITE_NAME,
        alternateName: SITE_ALTERNATE_NAMES,
        inLanguage: "es-AR",
        publisher: { "@id": `${url}/#organization` },
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${url}/#software`,
        name: SITE_NAME,
        alternateName: SITE_ALTERNATE_NAMES,
        applicationCategory: "HealthApplication",
        operatingSystem: "Web",
        inLanguage: "es-AR",
        description: SITE_DESCRIPTION,
        url,
        publisher: { "@id": `${url}/#organization` },
        featureList: [
          "Historia clínica electrónica",
          "Agenda de turnos y reserva online",
          "Dictado y transcripción de la consulta",
          "Consentimiento informado",
          "Recordatorios de turno por WhatsApp",
          "Auditoría de cambios y roles de usuario",
        ],
        // Con precio: "¿cuánto cuesta?" es de lo más preguntado a los buscadores
        // de IA y sin `price` lo sacan de otro lado o no lo dicen.
        offers: [
          planOffer("BASICA", "Plan Básico", `${TRIAL_DIAS.BASICA} días de prueba gratis, sin tarjeta.`),
          planOffer(
            "PREMIUM",
            "Plan Premium",
            `Suma resúmenes y autocompletado con IA. ${TRIAL_DIAS.PREMIUM} días de prueba gratis, sin tarjeta.`
          ),
        ],
      },
      {
        "@type": "FAQPage",
        "@id": `${url}/#faq`,
        mainEntity: getFaqs().map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };
}

// Landings "Software para <profesión>" (ver LandingProfesion): la página
// describe el mismo SoftwareApplication de la home, apuntado a una audiencia.
export function landingProfesionJsonLd(p: {
  path: string;
  nombre: string;
  descripcion: string;
  audiencia: string;
  migaja: string;
  preguntas: { q: string; a: string }[];
}) {
  const url = getSiteUrl();
  const pagina = absoluteUrl(p.path);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${pagina}#webpage`,
        url: pagina,
        name: p.nombre,
        description: p.descripcion,
        inLanguage: "es-AR",
        isPartOf: { "@id": `${url}/#website` },
        about: { "@id": `${url}/#software` },
        audience: { "@type": "Audience", audienceType: p.audiencia, geographicArea: { "@type": "Country", name: "Argentina" } },
      },
      breadcrumbJsonLd([
        { name: "Inicio", path: "/" },
        { name: p.migaja, path: p.path },
      ]),
      {
        "@type": "FAQPage",
        "@id": `${pagina}#faq`,
        mainEntity: p.preguntas.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: absoluteUrl(it.path),
    })),
  };
}

export function directorioJsonLd(doctores: { nombre: string; path: string }[], especialidad?: Especialidad) {
  const pagina = especialidad
    ? { name: `${ESPECIALIDAD_LABELS[especialidad]}: médicos y turnos online`, path: especialidadPath(especialidad) }
    : { name: "Directorio de médicos", path: "/directorio" };
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: pagina.name,
        url: absoluteUrl(pagina.path),
        inLanguage: "es-AR",
        isPartOf: { "@id": `${getSiteUrl()}/#website` },
        ...(especialidad ? { about: { "@type": "MedicalSpecialty", name: ESPECIALIDAD_LABELS[especialidad] } } : {}),
      },
      breadcrumbJsonLd([
        { name: "Inicio", path: "/" },
        { name: "Directorio", path: "/directorio" },
        ...(especialidad ? [{ name: ESPECIALIDAD_LABELS[especialidad], path: especialidadPath(especialidad) }] : []),
      ]),
      {
        "@type": "ItemList",
        numberOfItems: doctores.length,
        itemListElement: doctores.map((d, i) => ({
          "@type": "ListItem",
          position: i + 1,
          url: absoluteUrl(d.path),
          name: d.nombre,
        })),
      },
    ],
  };
}

export function perfilJsonLd(d: {
  slug: string;
  nombre: string;
  especialidad: Especialidad | null;
  descripcion: string;
  fotoUrl: string | null;
  prepagas: string[];
  lugares: { nombre: string | null; direccion: string; ciudad: string | null; telefono: string }[];
  redes: RedesSociales;
}) {
  // La comunidad de WhatsApp es un link de invitación, no un perfil: no va
  // en `sameAs`.
  const sameAs = [d.redes.instagram, d.redes.facebook, d.redes.tiktok, d.redes.youtube].filter(
    (url): url is string => !!url
  );
  const url = absoluteUrl(`/directorio/${encodeURIComponent(d.slug)}`);
  const esp = d.especialidad ? ESPECIALIDAD_LABELS[d.especialidad] : null;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["Physician", "MedicalBusiness"],
        "@id": `${url}#physician`,
        name: d.nombre,
        url,
        description: d.descripcion,
        ...(esp ? { medicalSpecialty: esp } : {}),
        ...(d.fotoUrl ? { image: absoluteUrl(d.fotoUrl) } : {}),
        ...(d.prepagas.length > 0 ? { knowsAbout: d.prepagas.map((p) => `Cobertura ${p}`) } : {}),
        ...(sameAs.length > 0 ? { sameAs } : {}),
        // El primer lugar con teléfono (una teleconsulta no tiene).
        ...(d.lugares.find((l) => l.telefono) ? { telephone: d.lugares.find((l) => l.telefono)!.telefono } : {}),
        ...(d.lugares.length > 0
          ? {
              location: d.lugares.map((l) => ({
                "@type": "Place",
                name: nombreLugar(l),
                ...(l.telefono ? { telephone: l.telefono } : {}),
                // Una teleconsulta no tiene dirección física.
                ...(l.direccion
                  ? {
                      address: {
                        "@type": "PostalAddress",
                        streetAddress: l.direccion,
                        ...(l.ciudad ? { addressLocality: l.ciudad } : {}),
                        addressCountry: "AR",
                      },
                    }
                  : {}),
              })),
            }
          : {}),
      },
      breadcrumbJsonLd([
        { name: "Inicio", path: "/" },
        { name: "Directorio", path: "/directorio" },
        ...(d.especialidad
          ? [{ name: ESPECIALIDAD_LABELS[d.especialidad], path: especialidadPath(d.especialidad) }]
          : []),
        { name: d.nombre, path: `/directorio/${encodeURIComponent(d.slug)}` },
      ]),
    ],
  };
}
