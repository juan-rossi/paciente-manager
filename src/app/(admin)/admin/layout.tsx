import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { getFotoPerfilUrl } from "@/lib/foto-perfil-url";
import { UserChip } from "@/components/user-chip";
import { NavLinks } from "@/components/nav-links";
import { Semio360Mark, Semio360Wordmark } from "@/components/brand/logo";
import { isPlatformAdmin } from "@/lib/admin-access";
import { prisma } from "@/lib/prisma";

const ADMIN_NAV_LINKS = [
  { href: "/admin", label: "Dashboard", icon: "LayoutDashboard" as const },
  { href: "/admin/medicos", label: "Médicos", icon: "Stethoscope" as const, matchPrefixes: ["/admin/medicos"] },
  // Dashboard financiero, Gastos y Costos IA (submenú lateral en finanzas/layout.tsx).
  { href: "/admin/finanzas", label: "Finanzas", icon: "Wallet" as const, matchPrefixes: ["/admin/finanzas"] },
  // Directo a la primera pestaña: /admin/marketing redirige en el servidor y,
  // al no tener loading.tsx, la pantalla quedaba congelada hasta el redirect.
  { href: "/admin/marketing/bienvenidas", label: "Marketing", icon: "Megaphone" as const, matchPrefixes: ["/admin/marketing"] },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  // src/proxy.ts ya protege /admin y redirige a cualquiera que no tenga
  // acceso admin -- esto es defensa en profundidad antes de tocar datos
  // cross-tenant de todos los médicos de la plataforma.
  if (!user || !isPlatformAdmin(user)) {
    redirect("/login");
  }

  // Los contadores se suman en el ítem "Tareas" para que una revisión
  // pendiente no pase desapercibida desde cualquier pantalla del panel.
  const [moderacionPendientes, soporteSinLeer, importacionesPendientes] = await Promise.all([
    prisma.moderacionPerfil.count({ where: { estado: "PENDIENTE" } }),
    prisma.ticketSoporte.count({ where: { noLeidoAdmin: true } }),
    prisma.importacionHC.count({ where: { estado: "ENVIADA" } }),
  ]);
  const navLinks = [
    ...ADMIN_NAV_LINKS,
    {
      label: "Tareas",
      icon: "ClipboardList" as const,
      children: [
        { href: "/admin/soporte", label: "Soporte", icon: "LifeBuoy" as const, badge: soporteSinLeer },
        { href: "/admin/moderacion", label: "Moderación", icon: "ShieldAlert" as const, badge: moderacionPendientes },
        { href: "/admin/importaciones", label: "Importaciones", icon: "FileUp" as const, badge: importacionesPendientes },
      ],
    },
  ];

  // Un ADMIN de plataforma pura no tiene tenant/dashboard al que volver
  // (ver getTenantId()); un médico/asistente con el flag `isAdmin` sí.
  const homeDelUsuario =
    user.role === "DOCTOR" ? "/dashboard" : user.role === "SECRETARY" ? "/turnos" : null;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-border bg-card shadow-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex flex-wrap items-center gap-5 sm:gap-7">
            <a href="/admin" className="flex items-center gap-2.5">
              <Semio360Mark className="size-8" />
              <Semio360Wordmark className="h-5" />
              <span className="ml-1 inline-flex h-5 items-center rounded-full bg-secondary px-2 text-xs font-medium text-secondary-foreground">
                Panel Admin
              </span>
            </a>
            {/* Pocas secciones -- se muestran siempre (sin el "hidden
                sm:flex" del nav de la app de consultorio) en vez de armar un
                menú mobile aparte. */}
            <NavLinks links={navLinks} className="flex flex-wrap gap-4" />
          </div>
          <UserChip
            nombreConTitulo={`${user.nombre} ${user.apellido}`.trim()}
            iniciales={`${user.nombre.charAt(0)}${user.apellido.charAt(0)}`.toUpperCase()}
            fotoPerfilUrl={await getFotoPerfilUrl(user.id)}
            homeHref={homeDelUsuario ?? undefined}
          />
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">{children}</main>
    </div>
  );
}
