"use client";

import { useState } from "react";
import { DNI_ERROR_MESSAGE, DNI_REGEX } from "@/lib/dni";
import type { LinksTeleconsulta } from "@/lib/recordatorio-mensaje";
import type { Slot } from "./types";

// Estado y acciones del diálogo de reservar/editar turno y del de
// cancelarlo. Vive en `TurnosCalendar` (se llama desde ahí), así que su
// estado se conserva igual que cuando estaba escrito adentro del componente.
export function useTurnoForm({ selectedDate, loadSlots }: {
  selectedDate: Date;
  loadSlots: (date: Date) => Promise<void>;
}) {
  const [formSlot, setFormSlot] = useState<Slot | null>(null);
  const [editingTurnoId, setEditingTurnoId] = useState<string | null>(null);
  const [nombreYApellido, setNombreYApellido] = useState("");
  const [dni, setDni] = useState("");
  const [telefono, setTelefono] = useState("");
  const [obraSocial, setObraSocial] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [triedSubmit, setTriedSubmit] = useState(false);

  const [cancelTarget, setCancelTarget] = useState<Slot | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [togglingConfirmado, setTogglingConfirmado] = useState(false);
  const [verificandoSena, setVerificandoSena] = useState(false);

  // Diálogo de confirmación de "Pasar a teleconsulta" / "Volver a
  // presencial" (ver `Turno.teleconsulta`).
  const [modalidadTarget, setModalidadTarget] = useState<Slot | null>(null);
  const [consentimientoRemoto, setConsentimientoRemoto] = useState(false);
  const [cambiandoModalidad, setCambiandoModalidad] = useState(false);
  const [modalidadError, setModalidadError] = useState<string | null>(null);
  // Confirmación después de pasar un turno a teleconsulta (`motivo: "paso"`)
  // o de reservar uno en un lugar de Teleconsulta (`"reserva"`): permite
  // mandarle el WhatsApp con el link de la sala en el momento. El link se
  // pide antes de mostrarla para que el botón sea un <a> directo (abrir
  // wa.me después de un await lo bloquea el navegador).
  const [teleconsultaExito, setTeleconsultaExito] = useState<{
    motivo: "paso" | "reserva";
    turnoId: string;
    nombreYApellido: string;
    telefono: string;
    inicio: string;
    links: LinksTeleconsulta | null;
  } | null>(null);

  function openBooking(slot: Slot) {
    setFormSlot(slot);
    setEditingTurnoId(null);
    setNombreYApellido("");
    setDni("");
    setTelefono("");
    setObraSocial("");
    setError(null);
    setTriedSubmit(false);
  }

  function openEdit(slot: Slot) {
    if (!slot.turno) return;
    setFormSlot(slot);
    setEditingTurnoId(slot.turno.id);
    setNombreYApellido(slot.turno.nombreYApellido);
    setDni(slot.turno.dni ?? "");
    setTelefono(slot.turno.telefono);
    setObraSocial(slot.turno.obraSocial ?? "");
    setError(null);
    setTriedSubmit(false);
  }

  async function handleSubmitForm() {
    if (!formSlot) return;
    if (!nombreYApellido.trim() || !dni.trim() || !telefono.trim()) {
      setTriedSubmit(true);
      setError("Completá nombre, DNI y teléfono.");
      return;
    }
    if (!DNI_REGEX.test(dni)) {
      setTriedSubmit(true);
      setError(DNI_ERROR_MESSAGE);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const response = await fetch(
        editingTurnoId ? `/api/turnos/${editingTurnoId}` : "/api/turnos",
        {
          method: editingTurnoId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            inicio: formSlot.inicio,
            nombreYApellido,
            dni,
            telefono,
            obraSocial,
            ...(editingTurnoId ? {} : { lugarId: formSlot.lugarId }),
          }),
        }
      );
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? "No se pudo guardar el turno.");
        return;
      }
      // Turno nuevo en un lugar de Teleconsulta: el siguiente paso (opcional)
      // es mandarle al paciente el WhatsApp con el link de la videollamada.
      if (!editingTurnoId && data.turno?.teleconsulta) {
        const links = await fetchLinksTeleconsulta(data.turno.id);
        setTeleconsultaExito({
          motivo: "reserva",
          turnoId: data.turno.id,
          nombreYApellido: nombreYApellido.trim(),
          telefono,
          inicio: formSlot.inicio,
          links,
        });
      }
      setFormSlot(null);
      await loadSlots(selectedDate);
    } finally {
      setSaving(false);
    }
  }

  // Marca/desmarca a mano que el paciente confirmó. Actualiza el turno del
  // diálogo en el lugar (sigue abierto) y recarga la grilla por detrás.
  async function handleToggleConfirmado() {
    const turno = formSlot?.turno;
    if (!turno) return;
    setTogglingConfirmado(true);
    try {
      const response = await fetch(`/api/turnos/${turno.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmado: !turno.confirmadoAt }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? "No se pudo actualizar el turno.");
        return;
      }
      setFormSlot((slot) =>
        slot?.turno ? { ...slot, turno: { ...slot.turno, confirmadoAt: data.turno.confirmadoAt } } : slot
      );
      await loadSlots(selectedDate);
    } finally {
      setTogglingConfirmado(false);
    }
  }

  // Seña de la reserva online: el médico/asistente revisó el comprobante (o
  // deshace la verificación). Ver `src/lib/sena-reserva.ts`.
  async function handleToggleSenaVerificada() {
    const turno = formSlot?.turno;
    if (!turno) return;
    setVerificandoSena(true);
    try {
      const response = await fetch(`/api/turnos/${turno.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senaVerificada: !turno.senaVerificadaAt }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? "No se pudo actualizar el turno.");
        return;
      }
      setFormSlot((slot) =>
        slot?.turno ? {
              ...slot,
              turno: {
                ...slot.turno,
                senaVerificadaAt: data.turno.senaVerificadaAt,
                confirmadoAt: data.turno.confirmadoAt,
              },
            } : slot
      );
      await loadSlots(selectedDate);
    } finally {
      setVerificandoSena(false);
    }
  }

  // Cierra el diálogo de edición y abre la confirmación del cambio de
  // modalidad (mismo patrón que "Cancelar turno").
  function openCambioModalidad() {
    if (!formSlot?.turno) return;
    setModalidadTarget(formSlot);
    setConsentimientoRemoto(false);
    setModalidadError(null);
    setFormSlot(null);
  }

  async function handleCambiarModalidad() {
    const turno = modalidadTarget?.turno;
    if (!turno) return;
    const teleconsulta = !turno.teleconsulta;
    setCambiandoModalidad(true);
    setModalidadError(null);
    try {
      const response = await fetch(`/api/turnos/${turno.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teleconsulta, ...(teleconsulta ? { consentimientoRemoto } : {}) }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setModalidadError(data.error ?? "No se pudo cambiar la modalidad del turno.");
        return;
      }
      if (teleconsulta) {
        const links = await fetchLinksTeleconsulta(turno.id);
        setTeleconsultaExito({
          motivo: "paso",
          turnoId: turno.id,
          nombreYApellido: turno.nombreYApellido,
          telefono: turno.telefono,
          inicio: modalidadTarget.inicio,
          links,
        });
      }
      setModalidadTarget(null);
      await loadSlots(selectedDate);
    } finally {
      setCambiandoModalidad(false);
    }
  }

  // Al abrir el WhatsApp del aviso de "pasó a teleconsulta" se da por
  // notificado: sale de "Pendientes de notificar". Si no se envía, queda ahí
  // para después. El de una reserva nueva no deja nada pendiente.
  function handleAvisoTeleconsultaEnviado() {
    const exito = teleconsultaExito;
    if (!exito) return;
    setTeleconsultaExito(null);
    if (exito.motivo !== "paso") return;
    fetch(`/api/turnos/${exito.turnoId}/aviso`, { method: "PATCH" }).catch(() => {});
  }

  async function handleCancelar() {
    if (!cancelTarget?.turno) return;
    setCancelling(true);
    try {
      await fetch(`/api/turnos/${cancelTarget.turno.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado: "CANCELADO" }),
      });
      setCancelTarget(null);
      await loadSlots(selectedDate);
    } finally {
      setCancelling(false);
    }
  }

  return {
    formSlot,
    setFormSlot,
    editingTurnoId,
    setEditingTurnoId,
    nombreYApellido,
    setNombreYApellido,
    dni,
    setDni,
    telefono,
    setTelefono,
    obraSocial,
    setObraSocial,
    saving,
    setSaving,
    error,
    setError,
    triedSubmit,
    setTriedSubmit,
    cancelTarget,
    setCancelTarget,
    cancelling,
    setCancelling,
    togglingConfirmado,
    handleToggleConfirmado,
    verificandoSena,
    handleToggleSenaVerificada,
    modalidadTarget,
    setModalidadTarget,
    consentimientoRemoto,
    setConsentimientoRemoto,
    cambiandoModalidad,
    modalidadError,
    openCambioModalidad,
    handleCambiarModalidad,
    teleconsultaExito,
    setTeleconsultaExito,
    handleAvisoTeleconsultaEnviado,
    openBooking,
    openEdit,
    handleSubmitForm,
    handleCancelar,
  };
}

export type TurnoFormState = ReturnType<typeof useTurnoForm>;

// Links del paciente (sala, confirmar, cancelar) de un turno de
// teleconsulta. null si no se pudieron generar.
async function fetchLinksTeleconsulta(turnoId: string): Promise<LinksTeleconsulta | null> {
  return fetch(`/api/turnos/${turnoId}/sala`)
    .then((r) => (r.ok ? r.json() : null))
    .then((d: { link?: string; confirmar?: string; cancelar?: string } | null) =>
      d?.link && d.confirmar && d.cancelar ? { sala: d.link, confirmar: d.confirmar, cancelar: d.cancelar } : null
    )
    .catch(() => null);
}
