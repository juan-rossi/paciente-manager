"use client";

import { Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buildWhatsAppShareHref } from "@/lib/recordatorio-mensaje";

type Props = {
  url: string;
  nombreMedico: string;
  lugarNombre?: string | null;
  variant?: React.ComponentProps<typeof Button>["variant"];
  size?: React.ComponentProps<typeof Button>["size"];
  className?: string;
  // Por defecto el mensaje invita a sacar turno; el link del perfil (que no
  // siempre tiene agenda) usa otro texto.
  texto?: string;
  titulo?: string;
  // Solo el ícono (para filas con varias acciones). Requiere `ariaLabel`.
  iconOnly?: boolean;
  ariaLabel?: string;
};

// Comparte el link público de reserva. En móvil abre el selector nativo
// (todas las redes instaladas); donde no hay Web Share API (escritorio) cae
// a WhatsApp, que es el canal más usado para pasar el link a pacientes.
export function CompartirAgendaButton({
  url,
  nombreMedico,
  lugarNombre,
  variant = "outline",
  size = "sm",
  className,
  texto,
  titulo = "Turnos online",
  iconOnly = false,
  ariaLabel,
}: Props) {
  const text = texto ?? `Sacá turno online con ${nombreMedico}${lugarNombre ? ` en ${lugarNombre}` : ""}:`;

  async function handleClick() {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: titulo, text, url });
      } catch {
        // El usuario cerró el selector (AbortError) -- no es un error.
      }
      return;
    }
    window.open(buildWhatsAppShareHref(`${text} ${url}`), "_blank", "noopener,noreferrer");
  }

  return (
    <Button
      type="button"
      size={iconOnly ? "icon-sm" : size}
      variant={variant}
      className={className}
      onClick={handleClick}
      aria-label={ariaLabel}
      title={iconOnly ? ariaLabel : undefined}
    >
      <Share2 className="size-4" />
      {!iconOnly && "Compartir"}
    </Button>
  );
}
