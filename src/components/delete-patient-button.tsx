"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Props = {
  patientId: string;
  patientName: string;
};

export function DeletePatientButton({ patientId, patientName }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleEliminar() {
    setDeleting(true);
    setError(null);
    try {
      const response = await fetch(`/api/patients/${patientId}`, { method: "DELETE" });
      if (!response.ok) {
        setError("No se pudo eliminar el paciente.");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {/* Solo ícono y sin fondo: es una acción rara, no debe competir con Editar. */}
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Eliminar paciente"
        title="Eliminar paciente"
        className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        onClick={() => setOpen(true)}
      >
        <Trash2 className="size-4" />
      </Button>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Eliminar paciente</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          <strong>{patientName}</strong> dejará de aparecer en tu listado de pacientes. Por la Ley
          26.529, la historia clínica no se destruye: el registro se conserva de forma segura.
        </p>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button type="button" variant="destructive" onClick={handleEliminar} disabled={deleting}>
            {deleting ? "Eliminando..." : "Eliminar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
