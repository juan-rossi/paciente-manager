import { cn } from "@/lib/utils";
import { textoEstadoPreventivo, type EstadoPreventivo } from "@/lib/chequeo-preventivo";

// Estado de un ítem del chequeo preventivo. Ámbar lo que hay que hacer
// (vencido, por vencer), verde lo que está al día, gris lo neutro. Sin rojo:
// es un recordatorio, no una urgencia (igual que las alertas clínicas).
const ESTILOS: Record<EstadoPreventivo["tipo"], string> = {
  vencido: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  "por-vencer": "border-amber-500/40 text-amber-800 dark:text-amber-300",
  pendiente: "border-border text-muted-foreground",
  "al-dia": "bg-emerald-500/12 text-emerald-800 dark:text-emerald-300",
  realizado: "bg-emerald-500/12 text-emerald-800 dark:text-emerald-300",
  cubierto: "border-border text-muted-foreground",
  "fecha-invalida": "border-destructive/40 text-destructive",
  "fecha-futura": "border-destructive/40 text-destructive",
};

export function EstadoPreventivoBadge({ estado, className }: { estado: EstadoPreventivo; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 w-fit shrink-0 items-center rounded-full border border-transparent px-2 text-xs font-medium whitespace-nowrap tabular-nums",
        ESTILOS[estado.tipo],
        className
      )}
    >
      {textoEstadoPreventivo(estado)}
    </span>
  );
}
