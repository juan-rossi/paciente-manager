import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireDoctor } from "@/lib/api-auth";
import { getCurrentUser } from "@/lib/session";
import { decodificarFotoGuardada } from "@/lib/imagen-perfil";
import { fotoPerfilSchema } from "@/lib/perfil-schema";
import { marcarPerfilPublicado, sincronizarCampoPublico } from "@/lib/moderacion";
import { normalizarFotoPerfil } from "@/lib/imagen-perfil";

// Tope generoso para el string base64 (incluye el overhead ~33% de la
// codificación) -- sin esto un archivo grande infla la fila de "User" sin
// límite. Bajarlo si en algún momento se migra a un storage externo.
const MAX_BASE64_LENGTH = 3_000_000; // ~2MB de imagen original

// La foto propia, como imagen (ver `getFotoPerfilUrl`): cualquier rol, sin
// exigir plan vigente -- es solo el avatar del header. La URL lleva `?v=`
// que cambia con la foto, por eso se cachea como inmutable.
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });

  const row = await prisma.user.findUnique({ where: { id: user.id }, select: { fotoPerfilBase64: true } });
  // Solo PNG/JPEG verificados por sus bytes, con el MIME de esos bytes.
  const foto = decodificarFotoGuardada(row?.fotoPerfilBase64);
  if (!foto) return new Response(null, { status: 404 });

  return new Response(new Uint8Array(foto.bytes), {
    headers: {
      "Content-Type": foto.mime,
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}

export async function POST(request: NextRequest) {
  const { user, response } = await requireDoctor();
  if (response) return response;

  const body = await request.json().catch(() => null);
  const parsed = fotoPerfilSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Imagen inválida." }, { status: 400 });
  }

  if (parsed.data.fotoPerfil.length > MAX_BASE64_LENGTH) {
    return NextResponse.json({ error: "La imagen es demasiado grande (máx. 2MB)." }, { status: 400 });
  }

  // Nunca se guarda lo que mandó el cliente: se valida por sus bytes reales
  // y se re-codifica (ver `src/lib/imagen-perfil.ts`).
  const fotoPerfil = await normalizarFotoPerfil(parsed.data.fotoPerfil);
  if (!fotoPerfil) {
    return NextResponse.json(
      { error: "No pudimos leer la imagen. Probá con otra foto JPG o PNG." },
      { status: 400 }
    );
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { fotoPerfilBase64: fotoPerfil },
  });

  // Solo la foto: la biografía no cambió, no se vuelve a moderar.
  const moderacion = await sincronizarCampoPublico(user.id, "FOTO");
  await marcarPerfilPublicado(user.id);

  return NextResponse.json({ ok: true, moderacion, fotoPerfil });
}

export async function DELETE() {
  const { user, response } = await requireDoctor();
  if (response) return response;

  await prisma.user.update({ where: { id: user.id }, data: { fotoPerfilBase64: null } });
  // Quitar la foto se publica directo (sin moderación).
  await sincronizarCampoPublico(user.id, "FOTO");
  await marcarPerfilPublicado(user.id);

  return NextResponse.json({ ok: true });
}
