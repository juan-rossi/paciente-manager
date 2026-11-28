import { createHmac, timingSafeEqual } from "node:crypto";

// Un token de Turnstile sirve una sola vez, pero la orientación puede tener
// varios pasos (relato + 1–2 repreguntas). El primer paso valida Turnstile y
// devuelve esta "sesión" firmada; los siguientes la mandan en vez de un token
// nuevo. Solo prueba "ya pasó el captcha hace poco": no guarda nada del
// paciente. El rate limit por IP se sigue aplicando en cada paso.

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
  const payload = String(ahora + DURACION_MS);
  return `${payload}.${firma(payload)}`;
}

export function sesionOrientacionValida(token: string | undefined, ahora = Date.now()): boolean {
  if (!token) return false;
  const [payload, recibida] = token.split(".");
  if (!payload || !recibida || !/^\d+$/.test(payload)) return false;
  if (Number(payload) < ahora) return false;
  const esperada = Buffer.from(firma(payload));
  const dada = Buffer.from(recibida);
  return esperada.length === dada.length && timingSafeEqual(esperada, dada);
}
