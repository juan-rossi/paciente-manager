import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/api-auth";
import { cancelarPreapproval } from "@/lib/mercadopago";
import { eliminarCuenta } from "@/lib/datos-server";
import { refrescarSitemap } from "@/lib/indexacion";

type RouteParams = { params: Promise<{ id: string }> };

// Borrar la cuenta de un médico grande puede tardar (mismo tope que el cron).
export const maxDuration = 300;

// El admin escribe el email del médico para confirmar.
const eliminarInput = z.object({ confirmacion: z.string().trim() });

// Eliminación lógica de un médico desde /admin/medicos/[id]: lo mismo que hace
// el cron de limpieza al vencer una baja (ver `eliminarCuenta`). La fila de
// `User` queda anonimizada con `eliminadaAt` (por los `PagoSuscripcion`, que
// se conservan) y se borran sus pacientes, turnos, lugares y demás datos.
export async function POST(request: NextRequest, { params }: RouteParams) {
  const { user: admin, response } = await requireAdmin();
  if (response) return response;

  const { id } = await params;

  const doctor = await prisma.user.findFirst({
    where: { id, role: "DOCTOR" },
    select: { email: true, isAdmin: true, eliminadaAt: true, mpPreapprovalId: true, mpPreapprovalStatus: true },
  });
  if (!doctor) {
    return NextResponse.json({ error: "Médico no encontrado." }, { status: 404 });
  }
  if (doctor.eliminadaAt) {
    return NextResponse.json({ error: "Esta cuenta ya está eliminada." }, { status: 409 });
  }
  if (doctor.isAdmin || id === admin.id) {
    return NextResponse.json(
      { error: "No se puede eliminar una cuenta con acceso al panel admin." },
      { status: 409 }
    );
  }

  const parsed = eliminarInput.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success || parsed.data.confirmacion.toLowerCase() !== doctor.email.toLowerCase()) {
    return NextResponse.json({ error: "Escribí el email del médico para confirmar." }, { status: 400 });
  }

  // Misma condición que la baja del médico: si tiene una suscripción viva hay
  // que cortarla antes, o MercadoPago le seguiría cobrando a una cuenta
  // borrada. Si MercadoPago falla no se elimina.
  if (doctor.mpPreapprovalId && doctor.mpPreapprovalStatus && doctor.mpPreapprovalStatus !== "CANCELLED") {
    try {
      await cancelarPreapproval(doctor.mpPreapprovalId);
      await prisma.user.update({
        where: { id },
        data: { mpPreapprovalStatus: "CANCELLED", canceladaEl: new Date() },
      });
    } catch (error) {
      console.error("[admin/medicos/eliminar] no se pudo cancelar la suscripción", error);
      return NextResponse.json(
        { error: "No se pudo cancelar su suscripción en MercadoPago. Probá de nuevo en unos minutos." },
        { status: 502 }
      );
    }
  }

  await eliminarCuenta(id);

  // `eliminarCuenta` borra el AuditLog del médico; esta traza va después para
  // que quede quién la eliminó. Sin el email: los datos personales se van.
  await prisma.auditLog.create({
    data: { doctorId: id, actorId: admin.id, accion: "ELIMINAR", entidad: "CUENTA", entidadId: id },
  });

  // Sale del directorio y de la agenda pública.
  refrescarSitemap();

  return NextResponse.json({ ok: true });
}
