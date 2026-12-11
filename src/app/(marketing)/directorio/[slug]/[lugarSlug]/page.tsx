import { nombreLugar as nombreDeLugar } from "@/lib/lugar-tipo";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDoctorPublicoPorSlug, montoConsultaPublico } from "@/lib/directorio";
import { getTurnoVigenteParaPerfil } from "@/lib/turno-cancelacion-publica";
import { nombreDoctor } from "@/lib/seo";
import { redesDeUsuario } from "@/lib/redes-sociales";
import { PublicBookingCalendar } from "@/components/marketing/public-booking-calendar";
import { senaPublicaDe } from "@/lib/sena-reserva";
import { LugarCard, PerfilShell } from "@/components/marketing/perfil-publico-partes";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string; lugarSlug: string }> };

// Es una vista de reserva del mismo médico: no se indexa y su canonical es el
// perfil, para no competir con él ni duplicar contenido.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, lugarSlug } = await params;
  const doctor = await getDoctorPublicoPorSlug(slug);
  const lugar = doctor?.lugaresDeTrabajo.find((l) => l.publicSlug === lugarSlug);
  const nombre = doctor ? nombreDoctor(doctor) : null;
  const nombreLugar = nombreDeLugar(lugar);
  // Título y texto para el preview del link al compartirlo (WhatsApp, etc.).
  const title = nombre ? `Sacá turno online con ${nombre} – ${nombreLugar}` : undefined;
  const description = lugar?.direccion
    ? `Reservá tu turno en ${nombreLugar}, ${lugar.direccion}.`
    : "Reservá tu turno online.";
  return {
    ...(title ? { title } : {}),
    description,
    alternates: { canonical: `/directorio/${encodeURIComponent(slug)}` },
    robots: { index: false, follow: true },
    openGraph: { title, description, siteName: "Semio360", locale: "es_AR", type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

// Agenda de un lugar de atención puntual: el link que el médico le pasa a un
// paciente para que reserve ahí y no en otro lugar. Solo ofrece horarios de
// este lugar (el server filtra igual, ver public-booking.ts).
export default async function AgendaLugarPage({ params }: Props) {
  const { slug, lugarSlug } = await params;
  const doctor = await getDoctorPublicoPorSlug(slug);
  if (!doctor) notFound();

  const lugar = doctor.lugaresDeTrabajo.find((l) => l.publicSlug === lugarSlug);
  if (!lugar) notFound();

  const disponible = doctor.reservaPublicaHabilitada && lugar.reservaPublicaHabilitada && !!doctor.publicSlug;
  // Si el médico apagó este lugar después de compartir el link, el paciente
  // no ve un error: le explicamos y le mostramos dónde sí puede reservar.
  const alternativos = doctor.reservaPublicaHabilitada
    ? doctor.lugaresDeTrabajo.filter((l) => l.reservaPublicaHabilitada && !!l.publicSlug && l.id !== lugar.id)
    : [];

  const turnoActivo = disponible ? await getTurnoVigenteParaPerfil(doctor.id, doctor.publicSlug!) : null;

  return (
    <PerfilShell
      doctor={doctor}
      ciudad={lugar.ciudad ?? ""}
      biografia={doctor.perfilPublico ? doctor.biografia : null}
      redes={doctor.perfilPublico ? redesDeUsuario(doctor) : null}
      montoConsulta={montoConsultaPublico(doctor)}
      prepagas={
        doctor.perfilPublico
          ? doctor.prepagas.map(({ prepaga }) =>
              prepaga.nombreCompleto && prepaga.nombreCompleto !== prepaga.nombre
                ? `${prepaga.nombre} (${prepaga.nombreCompleto})`
                : prepaga.nombre
            )
          : []
      }
    >
        {disponible ? (
          <PublicBookingCalendar slug={doctor.publicSlug!} turnoActivo={turnoActivo} lugares={[lugar]} abrirWizardEnMobile
            sena={senaPublicaDe(doctor)}
            prepagas={doctor.prepagas.map(({ prepaga }) => prepaga.nombre)}
            prepagasSinTeleconsulta={doctor.prepagas.filter((p) => !p.aceptaTeleconsulta).map(({ prepaga }) => prepaga.nombre)}
          />
        ) : (
          <>
          <LugarCard lugar={lugar} />
          <div className="rounded-2xl border border-border/60 bg-card p-6">
            <h2 className="font-heading text-sm font-bold">
              Este lugar no tiene turnos online por ahora
            </h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
              Para reservar en {lugar.nombre ?? "este lugar"}, contactá directamente al consultorio.
            </p>
            {alternativos.length > 0 && (
              <div className="mt-4 flex flex-col gap-2">
                <span className="text-[13px] font-semibold">Podés reservar en:</span>
                {alternativos.map((alt) => (
                  <Link
                    key={alt.id}
                    href={`/directorio/${doctor.publicSlug}/${alt.publicSlug}`}
                    className="flex flex-col rounded-xl border border-border/60 p-3 transition-colors hover:border-primary/40 hover:bg-primary/5"
                  >
                    <span className="text-[13.5px] font-bold">{nombreDeLugar(alt)}</span>
                    <span className="text-xs text-muted-foreground">{alt.direccion}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
          </>
        )}
    </PerfilShell>
  );
}
