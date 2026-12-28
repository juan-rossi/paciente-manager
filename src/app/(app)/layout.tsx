import Link from "next/link";
import { getCurrentUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { NavLinks } from "@/components/nav-links";
import { MobileNavMenu } from "@/components/mobile-nav-menu";
import { DoctorSwitcher } from "@/components/doctor-switcher";
import { LugarSwitcher } from "@/components/lugar-switcher";
import { InvitacionesSecretaria } from "@/components/invitaciones-secretaria";
import { UserChip } from "@/components/user-chip";
import { ConfiguracionTabCookieReset } from "@/components/configuracion-tab-cookie-reset";
import { Semio360Mark, Semio360Wordmark } from "@/components/brand/logo";
import { isPlatformAdmin } from "@/lib/admin-access";
import { formatNombreConTitulo } from "@/lib/titulo-cortesia";
import { resolveActiveLugarId } from "@/lib/tenant";
import { getFotoPerfilUrl } from "@/lib/foto-perfil-url";
import { SoporteHeaderButton } from "@/components/soporte/soporte-header-button";
import { formatFechaTicket } from "@/lib/soporte";
import { lugarParaTeleconsultaAhora } from "@/lib/teleconsulta-ahora";
import { TeleconsultaAhora } from "@/components/teleconsulta/teleconsulta-ahora";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  const isDoctor = user?.role === "DOCTOR";
  const isSecretary = user?.role === "SECRETARY";

  // Las queries del header son independientes entre sí: van en paralelo para
  // no sumar round-trips a la DB en cada navegación (se nota sobre todo justo
  // después del login, cuando nada de esto está cacheado).
  const [
    doctoresAsignados,
    lugaresAsignados,
    invitacionesRaw,
    activeLugarId,
    [ticketsSoporte, soporteNoLeidos],
    lugarTeleconsultaAhora,
    fotoPerfilUrl,
  ] =
    await Promise.all([
      // Un asistente puede asistir a más de un médico -- si es el caso, se
      // muestra el selector para elegir a cuál está atendiendo ahora.
      user && isSecretary
        ? prisma.user.findMany({
            where: {
              role: "DOCTOR",
              doctorAsignaciones: { some: { secretariaId: user.id, aceptadaAt: { not: null } } },
            },
            select: {
              id: true,
              nombre: true,
              apellido: true,
              tituloCortesia: true,
              mensajeriaHabilitada: true,
            },
            orderBy: { nombre: "asc" },
          })
        : [],

      // Dentro del médico activo, un asistente puede tener más de un lugar
      // asignado -- si es el caso, se muestra el selector para elegir cuál está
      // administrando ahora (ver `resolveActiveLugarId`, que también
      // autocorrige `activeLugarId` si el guardado ya no es válido).
      user && isSecretary && user.activeDoctorId
        ? prisma.lugarDeTrabajo.findMany({
            where: {
              deletedAt: null,
              secretariasConAcceso: {
                some: {
                  doctorSecretaria: {
                    doctorId: user.activeDoctorId,
                    secretariaId: user.id,
                    aceptadaAt: { not: null },
                  },
                },
              },
            },
            select: { id: true, tipo: true, nombre: true },
            orderBy: { createdAt: "asc" },
          })
        : [],

      // Médicos que lo sumaron y todavía no aceptó (ver `DoctorSecretaria.aceptadaAt`).
      user && isSecretary
        ? prisma.doctorSecretaria.findMany({
            where: { secretariaId: user.id, aceptadaAt: null },
            select: {
              id: true,
              doctor: { select: { nombre: true, apellido: true, tituloCortesia: true } },
            },
            orderBy: { createdAt: "asc" },
          })
        : [],

      user ? resolveActiveLugarId(user) : undefined,

      // Ícono de "Sugerencias y soporte": los últimos mensajes propios y cuántos
      // tienen una respuesta del equipo sin abrir.
      user
        ? Promise.all([
            prisma.ticketSoporte.findMany({
              where: { autorId: user.id },
              orderBy: [{ noLeidoAutor: "desc" }, { updatedAt: "desc" }],
              take: 3,
              select: { id: true, asunto: true, estado: true, noLeidoAutor: true, updatedAt: true },
            }),
            prisma.ticketSoporte.count({ where: { autorId: user.id, noLeidoAutor: true } }),
          ])
        : ([[], 0] as const),

      // Botón "Teleconsulta ahora": solo el médico (el asistente nunca entra
      // a la sala) y solo si hoy puede atender por videollamada.
      user && isDoctor ? lugarParaTeleconsultaAhora(user.id) : null,

      // Avatar del chip: una URL cacheable, no la foto en base64 en el payload.
      user ? getFotoPerfilUrl(user.id) : null,
    ]);

  const invitaciones = invitacionesRaw.map((inv) => ({
    id: inv.id,
    nombreMedico: formatNombreConTitulo(
      inv.doctor.tituloCortesia,
      `${inv.doctor.nombre} ${inv.doctor.apellido}`.trim()
    ),
  }));

  // La mensajería es una configuración del médico (tenant) -- una
  // asistente hereda la del médico que tiene activo en el selector.
  const mensajeriaHabilitada = isDoctor
    ? (user?.mensajeriaHabilitada ?? true)
    : (doctoresAsignados.find((d) => d.id === user?.activeDoctorId)?.mensajeriaHabilitada ?? true);

  const navLinks = [
    ...(isDoctor
      ? [
          {
            href: "/dashboard",
            label: "Pacientes",
            icon: "Users" as const,
            matchPrefixes: ["/dashboard", "/patients"],
          },
        ]
      : []),
    { href: "/turnos", label: "Turnos", icon: "CalendarDays" as const },
    ...(mensajeriaHabilitada
      ? [{ href: "/recordatorios", label: "Recordatorios", icon: "MessageCircle" as const }]
      : []),
  ];

  // El asistente no tiene Configuración (es del médico): su equivalente es
  // "Mi cuenta", con su email y su contraseña.
  const configLink = isDoctor
    ? [{ href: "/configuracion", label: "Configuración", icon: "Settings" as const }]
    : isSecretary
      ? [{ href: "/mi-cuenta", label: "Mi cuenta", icon: "Settings" as const }]
      : [];

  // Médico o asistente con acceso admin otorgado a mano (ver
  // scripts/grant-admin-access.ts) -- puede entrar a /admin sin dejar de
  // usar su cuenta normal. Vive en el menú del chip de usuario, no en la
  // barra de navegación principal.
  const adminLink =
    user && isPlatformAdmin(user)
      ? [{ href: "/admin", label: "Panel Admin", icon: "LayoutDashboard" as const }]
      : [];

  const nombreConTitulo = user
    ? isDoctor
      ? formatNombreConTitulo(user.tituloCortesia, `${user.nombre} ${user.apellido}`.trim())
      : user.nombre
    : undefined;

  const iniciales = user
    ? `${user.nombre.charAt(0)}${user.apellido.charAt(0)}`.toUpperCase()
    : "";

  return (
    <div className="flex min-h-screen flex-col">
      {isDoctor && <ConfiguracionTabCookieReset />}
      {/* relative z-30: la barra sticky del resumen del paciente (z-20, -mt-6)
          llega hasta el borde del header y, sin esto, tapa su sombra en el
          ancho del contenido. */}
      <header className="relative z-30 border-b border-border bg-card shadow-sm print:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-6">
            <Link
              href={!isDoctor ? "/turnos" : "/dashboard"}
              className="flex items-center gap-2.5"
            >
              <Semio360Mark className="size-8" />
              <Semio360Wordmark className="h-5" />
            </Link>
            <NavLinks links={navLinks} />
          </div>
          <div className="flex items-center gap-3 sm:gap-6">
            {lugarTeleconsultaAhora && <TeleconsultaAhora variante="header" />}
            {user && doctoresAsignados.length >= 2 && (
              <div className="hidden sm:block">
                <DoctorSwitcher doctores={doctoresAsignados} activeDoctorId={user.activeDoctorId ?? ""} />
              </div>
            )}
            {user && lugaresAsignados.length >= 2 && (
              <div className="hidden sm:block">
                <LugarSwitcher lugares={lugaresAsignados} activeLugarId={activeLugarId ?? ""} />
              </div>
            )}
            {user && (
              <SoporteHeaderButton
                noLeidos={soporteNoLeidos}
                tickets={ticketsSoporte.map((t) => ({
                  id: t.id,
                  asunto: t.asunto,
                  estado: t.estado,
                  noLeido: t.noLeidoAutor,
                  fechaTexto: formatFechaTicket(t.updatedAt),
                }))}
              />
            )}
            {user && nombreConTitulo && (
              <div className="hidden sm:block">
                <UserChip
                  nombreConTitulo={nombreConTitulo}
                  iniciales={iniciales}
                  fotoPerfilUrl={fotoPerfilUrl}
                  configHref={configLink[0]?.href}
                  configLabel={configLink[0]?.label}
                  adminHref={adminLink[0]?.href}
                />
              </div>
            )}
            <MobileNavMenu
              navLinks={navLinks}
              extraLinks={[...configLink, ...adminLink]}
              userName={nombreConTitulo}
            />
          </div>
        </div>
        {user && doctoresAsignados.length >= 2 && (
          <div className="border-t border-border bg-muted/30 px-4 py-2 sm:hidden">
            <DoctorSwitcher
              doctores={doctoresAsignados}
              activeDoctorId={user.activeDoctorId ?? ""}
              className="w-full"
            />
          </div>
        )}
        {user && lugaresAsignados.length >= 2 && (
          <div className="border-t border-border bg-muted/30 px-4 py-2 sm:hidden">
            <LugarSwitcher
              lugares={lugaresAsignados}
              activeLugarId={activeLugarId ?? ""}
              className="w-full"
            />
          </div>
        )}
      </header>
      <InvitacionesSecretaria invitaciones={invitaciones} />
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-6 print:max-w-none print:p-0">
        {children}
      </main>
    </div>
  );
}
