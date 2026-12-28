import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { attachDatabasePool } from "@vercel/functions";
import { Pool } from "pg";

type AppPrismaClient = ReturnType<typeof createPrismaClient>;

const globalForPrisma = globalThis as unknown as {
  prisma: AppPrismaClient | undefined;
  prismaClass: typeof PrismaClient | undefined;
};

// En dev el cliente se guarda en globalThis para no abrir conexiones nuevas en
// cada hot reload. Pero después de `prisma generate` (p. ej. una migración que
// agrega columnas) la clase cambia y la instancia vieja no conoce los campos
// nuevos -- en ese caso se descarta y se crea otra, sin reiniciar `next dev`.
if (globalForPrisma.prisma && globalForPrisma.prismaClass !== PrismaClient) {
  void globalForPrisma.prisma.$disconnect().catch(() => {});
  globalForPrisma.prisma = undefined;
}

// `prisma dev` (local) runs on PGlite, which is single-connection under the
// hood: several heavy queries in parallel over separate connections make it
// drop them with "Server has closed the connection" (e.g. /admin/marketing/
// bienvenidas fires ~5 at once). One connection serializes them and is fine
// locally; real Postgres keeps the normal pool.
const isLocalDb = /@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: isLocalDb ? 1 : 10,
  // Local: `prisma dev`'s proxy recommends keeping the idle timeout as short
  // as possible instead of letting pg hold pooled connections open, which was
  // surfacing as "Server has closed the connection".
  // Remota (Neon, vía su pooler `-pooler`): con 100 ms casi cada request abría
  // conexiones nuevas (TCP + TLS + auth), y con las consultas en paralelo
  // podían ser varias por request. 5 s las reutiliza entre requests de la
  // misma instancia; `attachDatabasePool` las cierra antes de que Vercel
  // suspenda la función, para no dejarlas colgadas.
  idleTimeoutMillis: isLocalDb ? 100 : 5_000,
  connectionTimeoutMillis: 0,
});
if (!isLocalDb) attachDatabasePool(pool);

// `disposeExternalPool`: `$disconnect()` sigue cerrando el pool, igual que
// cuando el adapter lo creaba solo (lo usa el recambio de cliente en dev de
// arriba y los scripts).
const adapter = new PrismaPg(pool, { disposeExternalPool: true });

// Las fotos de perfil (base64, hasta cientos de KB) no viajan salvo que se
// pidan con `select` explícito: si no, cada `findUnique` de User sin select
// (p. ej. `getCurrentUser()`, en cada navegación) se las traía completas, y
// además terminaban serializadas en el payload de cada página.
const omit = {
  user: { fotoPerfilBase64: true, fotoPublicaBase64: true },
} as const;

function createPrismaClient() {
  return new PrismaClient({ adapter, omit });
}

export const prisma: AppPrismaClient = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
  globalForPrisma.prismaClass = PrismaClient;
}
