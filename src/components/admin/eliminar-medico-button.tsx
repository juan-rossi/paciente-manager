"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = {
  doctorId: string;
  nombre: string;
  email: string;
  pacientes: number;
  turnos: number;
  secretarias: number;
};

// "Eliminar cuenta" en la ficha del médico (ver /api/admin/medicos/[id]/eliminar).
export function EliminarMedicoButton({ doctorId, nombre, email, pacientes, turnos, secretarias }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirmacion, setConfirmacion] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const coincide = confirmacion.trim().toLowerCase() === email.toLowerCase();

  function handleOpenChange(next: boolean) {
    if (enviando) return;
    setOpen(next);
    if (!next) {
      setConfirmacion("");
      setError(null);
    }
  }

  async function eliminar() {
    setError(null);
    setEnviando(true);
    try {
      const response = await fetch(`/api/admin/medicos/${doctorId}/eliminar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmacion }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? "No se pudo eliminar la cuenta.");
        return;
      }
      router.replace("/admin/medicos");
      router.refresh();
    } catch {
      setError("No se pudo conectar con el servidor.");
    } finally {
      setEnviando(false);
    }
  }

  const datos = [
    pacientes > 0 && (pacientes === 1 ? "1 paciente" : `${pacientes} pacientes`),
    turnos > 0 && (turnos === 1 ? "1 turno" : `${turnos} turnos`),
    secretarias > 0 && (secretarias === 1 ? "1 asistente asignado" : `${secretarias} asistentes asignados`),
  ].filter(Boolean);

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => setOpen(true)}
        className="border-destructive/40 text-destructive hover:bg-destructive/5 hover:text-destructive"
      >
        <Trash2 className="size-3.5" />
        Eliminar cuenta
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Eliminar la cuenta de {nombre}</DialogTitle>
          </DialogHeader>

          <div className="flex flex-col gap-3 text-sm text-muted-foreground">
            <p>
              No va a poder volver a entrar y deja de aparecer en el panel y en el directorio. Se borran sus
              pacientes, historias clínicas, turnos y lugares de trabajo; solo se conservan sus pagos, con la
              cuenta anonimizada. Si tiene una suscripción activa en MercadoPago, se cancela.
            </p>
            {datos.length > 0 && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
                <span className="font-semibold">Tiene {datos.join(", ")}.</span> Se pierden para siempre.
              </div>
            )}
            <p className="font-medium text-foreground">Esto no se puede deshacer.</p>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`eliminar-confirmacion-${doctorId}`}>
              Escribí <span className="font-semibold">{email}</span> para confirmar
            </Label>
            <Input
              id={`eliminar-confirmacion-${doctorId}`}
              value={confirmacion}
              onChange={(e) => setConfirmacion(e.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)} disabled={enviando}>
              Cancelar
            </Button>
            <Button type="button" variant="destructive" onClick={eliminar} disabled={enviando || !coincide}>
              {enviando ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
              Eliminar cuenta
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
