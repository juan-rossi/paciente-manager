import { cache } from "react";
import { prisma } from "@/lib/prisma";

// URL de la foto de perfil propia para el chip del header, en vez de mandar la
// data URL (cientos de KB) dentro del payload de cada página. `v` cambia cuando
// cambia la foto, así la respuesta de GET /api/perfil/foto se cachea como
// inmutable. `pg_column_size` lee solo el puntero TOAST, no la foto. Si una
// foto nueva ocupara exactamente lo mismo que la anterior, el chip mostraría
// la vieja hasta que venza el caché del navegador -- aceptable para un avatar.
export const getFotoPerfilUrl = cache(async (userId: string): Promise<string | null> => {
  const rows = await prisma.$queryRaw<{ v: number | null }[]>`
    SELECT pg_column_size("fotoPerfilBase64") AS v FROM "User" WHERE id = ${userId}
  `;
  const v = rows[0]?.v;
  return v ? `/api/perfil/foto?v=${v}` : null;
});
