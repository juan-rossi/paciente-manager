import type { ReactNode } from "react";

// Lista del historial de auditoría: muestra todos los registros, del más
// reciente al más antiguo. Las filas llegan ya renderizadas desde
// patient-summary.tsx.
export function AuditHistoryList({ items }: { items: ReactNode[] }) {
  if (items.length === 0) {
    return (
      <p className="col-span-full text-sm text-muted-foreground">
        Todavía no hay movimientos registrados para este paciente.
      </p>
    );
  }

  return (
    <div className="col-span-full flex flex-col divide-y divide-border/60 overflow-hidden rounded-lg border border-border/60 bg-card shadow-xs">
      {items}
    </div>
  );
}
