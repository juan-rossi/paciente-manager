import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Endpoint público para un monitor de uptime externo (UptimeRobot, Better
// Stack, etc.): responde 200 si la función corre Y la base contesta, 503 si
// la base no responde. Así una caída de la base se detecta igual que una
// caída de Vercel. No expone detalles del error (se loguean en el servidor).
export const dynamic = "force-dynamic";

const DB_TIMEOUT_MS = 5000;

export async function GET() {
  const inicio = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      prisma.$queryRaw`SELECT 1`,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`timeout de ${DB_TIMEOUT_MS}ms`)), DB_TIMEOUT_MS);
      }),
    ]);
    return NextResponse.json(
      { status: "ok", db: "ok", latencyMs: Date.now() - inicio },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[health] La base no responde:", error);
    return NextResponse.json(
      { status: "error", db: "error" },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  } finally {
    clearTimeout(timer);
  }
}
