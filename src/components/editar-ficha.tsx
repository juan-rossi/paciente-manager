"use client";

import Link from "next/link";
import { createContext, useContext, type ComponentProps } from "react";
import { Button } from "@/components/ui/button";

// En la sala de la teleconsulta, "editar la ficha" no puede navegar a
// /patients/[id]/edit: se cortaría la videollamada. La sala provee esta
// función, que cambia el panel de la izquierda al formulario.
export const EditarFichaContext = createContext<(() => void) | null>(null);

// Botón "Editar" / "Completar la ficha" de la ficha del paciente: va a la
// página de edición, o dentro de la sala, abre el formulario al lado.
export function BotonEditarFicha({
  patientId,
  ...props
}: { patientId: string } & Omit<
  ComponentProps<typeof Button>,
  "render" | "nativeButton" | "onClick"
>) {
  const editarEnSala = useContext(EditarFichaContext);
  if (editarEnSala)
    return <Button {...props} type="button" onClick={editarEnSala} />;
  return (
    <Button
      {...props}
      nativeButton={false}
      render={<Link href={`/patients/${patientId}/edit`} />}
    />
  );
}
