import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// Un token de Turnstile sirve una sola vez, pero la orientación puede tener
// varios pasos (relato + 1–2 repreguntas). El primer paso valida Turnstile y
// devuelve esta "sesión" firmada; los siguientes la mandan en vez de un token
// nuevo. Solo prueba "ya pasó el captcha hace poco": no guarda nada del
// paciente.
//
// La sesión NO se renueva: vence a los 20 minutos del captcha pase lo que
// pase. Y como un token firmado se puede reenviar las veces que se quiera,
// lleva un `id` con el que la ruta cuenta sus usos en el servidor (rate limit
// "orientacion", ver `rate-limit.ts`): un captcha resuelto alcanza para una
// consulta, no para llamar a la IA sin fin.

const DURACION_MS = 20 * 60_000;

function secreto(): string {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("Falta AUTH_SECRET para firmar la sesión de orientación");
  return s;
}

function firma(payload: string): string {
  return createHmac("sha256", secreto()).update(`orientacion:${payload}`).digest("base64url");
}

export function crearSesionOrientacion(ahora = Date.now()): string {
  const payload = `${ahora + DURACION_MS}.${randomBytes(12).toString("base64url")}`;
  return `${payload}.${firma(payload)}`;
}

// El `id` de la sesión si es válida y no venció; si no, `null`.
export function leerSesionOrientacion(token: string | undefined, ahora = Date.now()): string | null {
  if (!token) return null;
  const [vence, id, recibida, ...resto] = token.split(".");
  if (!vence || !id || !recibida || resto.length > 0 || !/^\d+$/.test(vence)) return null;
  if (Number(vence) < ahora) return null;
  const esperada = Buffer.from(firma(`${vence}.${id}`));
  const dada = Buffer.from(recibida);
  if (esperada.length !== dada.length || !timingSafeEqual(esperada, dada)) return null;
  return id;
}
