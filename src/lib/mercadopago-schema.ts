import { z } from "zod";

export const checkoutSchema = z.object({
  plan: z.enum(["BASICA", "PREMIUM"]),
  duracion: z.enum(["MENSUAL", "SEMESTRAL", "ANUAL", "MESES_18", "BIANUAL"]),
  // Upgrade de Básico a Premium sobre un pago único vigente: el monto lo
  // calcula el servidor (`calcularUpgradePremium`), el cliente solo lo pide.
  upgrade: z.boolean().optional(),
  // Solo para MENSUAL: mail de la cuenta de MercadoPago con la que va a
  // pagar. MP rechaza la suscripción ("Tu e-mail no coincide con el de la
  // suscripción") si no coincide con el `payer_email` de la preapproval.
  mpPayerEmail: z.string().trim().toLowerCase().max(254).pipe(z.email()).optional(),
});
