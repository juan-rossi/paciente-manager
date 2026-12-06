import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export type BreadcrumbItem = { label: string; href: string };

// Título de página que es a la vez la ruta de navegación.
// - Desde sm: "Pacientes › Juan Pérez" en una línea; los pasos anteriores van
//   en gris y son links, el último es el <h1>, así el nombre aparece una vez.
// - En mobile esa línea no entra y "Pacientes ›" quedaba huérfano arriba:
//   ahí se muestra solo un link chico "‹ <paso anterior>" sobre el <h1>.
export function BreadcrumbTitle({
  items,
  title,
  className,
}: {
  items: BreadcrumbItem[];
  title: string;
  className?: string;
}) {
  const anterior = items.at(-1);
  return (
    <nav aria-label="Ruta de navegación" className={cn("flex min-w-0 flex-col gap-1", className)}>
      {anterior && (
        <Link
          href={anterior.href}
          className="-ml-1 inline-flex min-h-8 max-w-full items-center gap-0.5 self-start rounded-sm pr-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring sm:hidden print:hidden"
        >
          <ChevronLeft aria-hidden className="size-4 shrink-0" />
          <span className="break-words">{anterior.label}</span>
        </Link>
      )}
      <ol className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-2xl tracking-tight">
        {items.map((item) => (
          <li key={item.href} className="hidden min-w-0 shrink items-center gap-2 sm:flex print:hidden">
            <Link
              href={item.href}
              className="min-w-0 break-words rounded-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              {item.label}
            </Link>
            <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground/60" />
          </li>
        ))}
        <li className="min-w-0">
          <h1 aria-current="page" className="font-semibold text-pretty">
            {title}
          </h1>
        </li>
      </ol>
    </nav>
  );
}
