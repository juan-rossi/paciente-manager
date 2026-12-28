import { cache } from "react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

// Memoizado por request (React `cache`): el layout y la página lo llaman cada
// uno, y sin esto cada llamada repetía la validación de la sesión en el jwt
// callback (2 consultas) más la lectura del usuario. En route handlers
// `cache` no memoiza, pero ahí se llama una sola vez.
export const getCurrentUser = cache(async () => {
  const session = await auth();
  if (!session?.user?.id) return null;

  return prisma.user.findUnique({ where: { id: session.user.id } });
});
