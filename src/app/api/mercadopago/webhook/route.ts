import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { nuevaFechaFinGracia } from "@/lib/plan";
import { resolverPagoUnico } from "@/lib/mp-compra";
import {
  obtenerPago,
  obtenerPagoUnico,
  obtenerPreapproval,
  verificarFirmaWebhook,
  type MpPagoUnico,
} from "@/lib/mercadopago";

const PREAPPROVAL_STATUS_MAP: Record<string, "PENDING" | "AUTHORIZED" | "PAUSED" | "CANCELLED"> = {
  pending: "PENDING",
  authorized: "AUTHORIZED",
  paused: "PAUSED",
  cancelled: "CANCELLED",
};

const ESTADOS_PAGO_FALLIDO = ["rejected", "cancelled"];
const VENTANA_PAGO_RECIENTE_MS = 24 * 60 * 60 * 1000;

function nuevoVencimiento(actual: Date | null, meses: number = 1): Date {
  const base = actual && actual.getTime() > Date.now() ? actual : new Date();
  const fin = new Date(base);
  fin.setMonth(fin.getMonth() + meses);
  return fin;
}

function esperar(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// El recurso `authorized_payment` puede no estar listo todavía en el
// instante exacto en que llega la notificación (404), o existir pero sin
// el sub-objeto `payment` todavía poblado -- MercadoPago lo completa unos
// segundos después de notificar. Reintenta un par de veces antes de darse
// por vencido, en vez de asumir directamente que el pago se rechazó.
async function obtenerPagoConReintentos(dataId: string) {
  const intentos = [0, 1500, 3000];
  for (let i = 0; i < intentos.length; i++) {
    if (intentos[i] > 0) await esperar(intentos[i]);
    try {
      const pago = await obtenerPago(dataId);
      if (pago.payment) return pago;
      if (i === intentos.length - 1) return pago;
    } catch (error) {
      if (i === intentos.length - 1) throw error;
    }
  }
  throw new Error("No se pudo obtener el pago tras reintentar.");
}

type UsuarioPlan = {
  id: string;
  plan: "BASICA" | "PREMIUM";
  planEndsAt: Date | null;
  mpPreapprovalPlan: "BASICA" | "PREMIUM" | null;
};

// Acredita un cobro aprobado de la suscripción mensual: un mes más sobre el
// vencimiento vigente. Idempotente por `mpPaymentId`. Lo usan las dos
// notificaciones por las que MercadoPago puede avisar el mismo cobro
// (`subscription_authorized_payment` y `payment`).
// Un cobro ya registrado SIN preapproval es uno que la rama de pagos únicos
// guardó sin otorgar nada (lo confundió con un pago único mensual, que se
// manda a revisar): se repara en vez de saltearlo.
async function acreditarCobroSuscripcion(
  user: UsuarioPlan,
  mpPreapprovalId: string,
  mpPaymentId: string,
  monto: number,
  estado: string
) {
  const yaRegistrado = await prisma.pagoSuscripcion.findUnique({ where: { mpPaymentId } });
  if (yaRegistrado?.mpPreapprovalId) return;

  const registro = yaRegistrado
    ? prisma.pagoSuscripcion.update({
        where: { mpPaymentId },
        data: { mpPreapprovalId },
      })
    : prisma.pagoSuscripcion.create({
        data: { userId: user.id, mpPaymentId, mpPreapprovalId, monto: Math.round(monto), estado },
      });

  await prisma.$transaction([
    registro,
    prisma.user.update({
      where: { id: user.id },
      data: {
        // El plan de ESTA preapproval (se guarda junto con su id),
        // nunca `planPendiente`: otro checkout posterior lo pisa
        // aunque no se pague.
        plan: user.mpPreapprovalPlan ?? user.plan,
        planDuracion: "MENSUAL",
        planPendiente: null,
        planDuracionPendiente: null,
        planEndsAt: nuevoVencimiento(user.planEndsAt),
        mpPreapprovalStatus: "AUTHORIZED",
        pagoEnGracia: false,
        graciaVenceEl: null,
      },
    }),
  ]);
}

// Id de la preapproval si el pago es un cobro de suscripción, aunque
// `operation_type` no lo diga (el primer cobro puede venir como
// "regular_payment").
function preapprovalDelPago(pago: MpPagoUnico): string | null {
  const poi = pago.point_of_interaction;
  const id =
    poi?.transaction_data?.subscription_id ??
    (typeof pago.metadata?.preapproval_id === "string" ? pago.metadata.preapproval_id : null);
  if (id) return id;
  if (pago.operation_type === "recurring_payment" || poi?.type === "SUBSCRIPTIONS") return "";
  return null;
}

// Recibe las notificaciones de MercadoPago para preapprovals (altas/cambios
// de estado de la suscripción) y pagos autorizados (cada cobro recurrente).
// Nunca confía en el payload -- ante cualquier notificación vuelve a pedir
// el recurso por API antes de tocar la base, tal como recomienda
// MercadoPago. Siempre responde rápido (200) aunque el procesamiento
// interno falle, para no generar reintentos infinitos de su lado; la única
// excepción es una firma inválida, que si se rechaza con 401.
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  // La documentación de MercadoPago arma el manifest de la firma con el
  // `data.id` tal cual viene en el QUERY STRING de la URL de notificación
  // -- por eso se prioriza acá sobre el del body (que puede no venir, o
  // representar el valor distinto, según el tipo de evento).
  const type: string | null = request.nextUrl.searchParams.get("type") ?? body?.type ?? null;
  const dataId: string | null =
    request.nextUrl.searchParams.get("data.id") ?? body?.data?.id ?? null;

  if (!dataId) {
    return NextResponse.json({ ok: true });
  }

  const xSignature = request.headers.get("x-signature");
  const xRequestId = request.headers.get("x-request-id");
  const firmaValida = verificarFirmaWebhook(xSignature, xRequestId, dataId);
  if (!firmaValida) {
    console.error("Webhook de MercadoPago rechazado por firma inválida", { type, dataId });
    return NextResponse.json({ error: "Firma inválida." }, { status: 401 });
  }

  try {
    if (type === "subscription_preapproval") {
      const preapproval = await obtenerPreapproval(dataId);
      const status = PREAPPROVAL_STATUS_MAP[preapproval.status];
      if (status) {
        // MercadoPago no garantiza el orden de las notificaciones: un
        // "pending" que llega tarde no debe pisar un AUTHORIZED que ya
        // confirmó un cobro aprobado (dejaría el aviso "Confirmando tu
        // suscripción" colgado con el plan ya activo).
        await prisma.user.updateMany({
          where: {
            mpPreapprovalId: preapproval.id,
            ...(status === "PENDING" ? { mpPreapprovalStatus: { not: "AUTHORIZED" } } : {}),
          },
          data: { mpPreapprovalStatus: status },
        });
      }
    } else if (type === "subscription_authorized_payment") {
      const pago = await obtenerPagoConReintentos(dataId);
      if (pago.preapproval_id) {
        const user = await prisma.user.findUnique({ where: { mpPreapprovalId: pago.preapproval_id } });
        if (user) {
          // `pago.status` es el estado del INTENTO de cobro ("processed",
          // no confundir con éxito) -- el resultado real del cobro está en
          // `pago.payment.status`. Si `pago.payment` no está (ni tras
          // reintentar), todavía no sabemos el resultado -- no se toca nada,
          // en vez de asumir un rechazo que puede no ser real.
          if (pago.payment?.status === "approved") {
            await acreditarCobroSuscripcion(
              user,
              pago.preapproval_id,
              String(pago.payment.id),
              pago.transaction_amount,
              pago.payment.status
            );
          } else if (
            pago.payment &&
            ESTADOS_PAGO_FALLIDO.includes(pago.payment.status) &&
            !user.pagoEnGracia
          ) {
            // Solo un rechazo real inicia la gracia. "pending" / "in_process"
            // son cobros todavía en curso que MercadoPago suele notificar
            // antes de aprobar. Tampoco se abre si hace poco se registró un
            // pago aprobado: es una notificación vieja o fuera de orden.
            const aprobadoReciente = await prisma.pagoSuscripcion.findFirst({
              where: {
                userId: user.id,
                estado: "approved",
                createdAt: { gt: new Date(Date.now() - VENTANA_PAGO_RECIENTE_MS) },
              },
              select: { id: true },
            });
            if (!aprobadoReciente) {
              const graciaVenceEl = nuevaFechaFinGracia();
              await prisma.user.update({
                where: { id: user.id },
                data: {
                  pagoEnGracia: true,
                  graciaVenceEl,
                  planEndsAt:
                    user.planEndsAt && user.planEndsAt > graciaVenceEl
                      ? user.planEndsAt
                      : graciaVenceEl,
                },
              });
            }
          }
        }
      }
    } else if (type === "payment") {
      const pago = await obtenerPagoUnico(dataId);
      // Los cobros de una suscripción también son "payments" en MercadoPago
      // y llegan acá. Nunca deben caer en la lógica de pago único: sin
      // metadata de compra y con el monto mensual, esa lógica los registraba
      // como "a revisar" sin otorgar nada, y después la rama
      // `subscription_authorized_payment` los veía ya registrados y también
      // los salteaba (le pasó a un médico en prod el 2026-12-26).
      const preapprovalId = preapprovalDelPago(pago);
      if (preapprovalId !== null) {
        // Cobro de una suscripción. Si es de la preapproval vigente y está
        // aprobado, se acredita acá también: no hay garantía de que llegue
        // (ni de que llegue primero) el `subscription_authorized_payment`.
        // Lo demás (rechazos, gracia) queda para esa rama.
        if (pago.status === "approved" && preapprovalId) {
          const user = await prisma.user.findUnique({ where: { mpPreapprovalId: preapprovalId } });
          if (user) {
            await acreditarCobroSuscripcion(
              user,
              preapprovalId,
              String(pago.id),
              pago.transaction_amount,
              pago.status
            );
          }
        }
      } else if (pago.status === "approved" && pago.external_reference) {
        const user = await prisma.user.findUnique({ where: { id: pago.external_reference } });
        if (user) {
          const mpPaymentId = String(pago.id);
          const yaRegistrado = await prisma.pagoSuscripcion.findUnique({ where: { mpPaymentId } });
          if (!yaRegistrado) {
            // Qué otorga este pago sale de lo que se compró EN ESTE pago (su
            // metadata) y de cuánto se pagó -- nunca de `planPendiente`
            // (ver `src/lib/mp-compra.ts`).
            const decision = resolverPagoUnico(pago, user);
            const registro = prisma.pagoSuscripcion.create({
              data: {
                userId: user.id,
                mpPaymentId,
                mpPreapprovalId: null,
                monto: Math.round(pago.transaction_amount),
                estado: pago.status,
              },
            });

            if (decision.accion === "revisar") {
              // Se registra (así no se reprocesa) pero no se otorga nada:
              // un pago real que no cierra se resuelve a mano.
              await registro;
              console.error("Pago de MercadoPago a revisar manualmente: no se otorgó plan.", {
                userId: user.id,
                mpPaymentId,
                monto: pago.transaction_amount,
                motivo: decision.motivo,
              });
            } else {
              await prisma.$transaction([
                registro,
                prisma.user.update({
                  where: { id: user.id },
                  data:
                    decision.accion === "upgrade"
                      ? {
                          // Upgrade: sube a Premium ya y conserva el vencimiento
                          // y la duración que ya tenía -- lo pagado es solo la
                          // diferencia, no tiempo nuevo.
                          plan: "PREMIUM",
                          planPendiente: null,
                          planDuracionPendiente: null,
                        }
                      : {
                          plan: decision.plan,
                          planDuracion: decision.duracion,
                          planPendiente: null,
                          planDuracionPendiente: null,
                          planEndsAt: nuevoVencimiento(user.planEndsAt, decision.meses),
                          // Un pago aprobado regulariza el cobro fallido: sin esto
                          // el aviso "Reintentar pago" quedaría pegado.
                          pagoEnGracia: false,
                          graciaVenceEl: null,
                        },
                }),
              ]);
            }
          }
        }
      }
    }
  } catch (error) {
    console.error("Error procesando webhook de MercadoPago:", error);
  }

  return NextResponse.json({ ok: true });
}
