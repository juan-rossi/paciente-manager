import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import QRCode from "qrcode";
import type { Prisma } from "@/generated/prisma/client";
import { ESPECIALIDAD_LABELS } from "@/lib/especialidad";
import { FORMATOS_PLACA, nombreConTitulo, type FormatoPlaca } from "@/lib/marketing-bienvenidas-texto";

// Placa para redes (cuadrada, vertical o historia) de un médico: fondo azul
// noche, foto circular, nombre, especialidad, ciudades y un pie con el logo y
// la llamada a la acción (o un QR al perfil). La usan la bienvenida que
// publica Semio360 (admin) y la que el médico comparte desde Mi perfil; solo
// cambian el encabezado y el pie.

// Campos que necesita la placa; se usan tal cual en el `select` de Prisma.
export const PLACA_MEDICO_SELECT = {
  nombre: true,
  apellido: true,
  tituloCortesia: true,
  especialidad: true,
  ciudad: true,
  fotoPublicaBase64: true,
  reservaPublicaHabilitada: true,
  perfilPublico: true,
  perfilPublicadoAt: true,
  publicSlug: true,
  suspendidoAt: true,
  fueraDelDirectorioAt: true,
  lugaresDeTrabajo: {
    where: { deletedAt: null, perfilVisible: true },
    select: { ciudad: true, reservaPublicaHabilitada: true, publicSlug: true },
  },
} as const satisfies Prisma.UserSelect;

export type MedicoPlaca = Prisma.UserGetPayload<{ select: typeof PLACA_MEDICO_SELECT }>;

// Si el perfil está hoy en el directorio (si no, no hay a dónde mandar).
export function medicoEnDirectorio(m: MedicoPlaca): boolean {
  return (
    m.perfilPublico &&
    m.perfilPublicadoAt !== null &&
    !!m.publicSlug &&
    m.suspendidoAt === null &&
    m.fueraDelDirectorioAt === null
  );
}

// Si se puede sacar turno online en al menos un lugar visible.
export function medicoConAgendaVirtual(m: MedicoPlaca): boolean {
  return m.reservaPublicaHabilitada && m.lugaresDeTrabajo.some((l) => l.reservaPublicaHabilitada && !!l.publicSlug);
}

// El diseño base es el vertical 1080x1350. Los otros formatos lo escalan:
// el cuadrado lo achica para que entre en menos alto, y la historia lo agranda
// y deja libres arriba y abajo las franjas que tapa la interfaz de Instagram
// (barra de progreso y perfil arriba, caja de respuesta abajo).
const LAYOUT: Record<FormatoPlaca, { escala: number; margenArriba: number; margenAbajo: number }> = {
  cuadrado: { escala: 0.8, margenArriba: 40, margenAbajo: 50 },
  vertical: { escala: 1, margenArriba: 60, margenAbajo: 65 },
  historia: { escala: 1.15, margenArriba: 250, margenAbajo: 250 },
};

const fontDir = join(process.cwd(), "src/assets/fonts");
const [sora700, sora800, inter500, inter600, logo] = await Promise.all([
  readFile(join(fontDir, "sora-latin-700-normal.woff")),
  readFile(join(fontDir, "sora-latin-800-normal.woff")),
  readFile(join(fontDir, "inter-latin-500-normal.woff")),
  readFile(join(fontDir, "inter-latin-600-normal.woff")),
  readFile(join(process.cwd(), "src/assets/logo_placa_oscuro.png")),
]);
const LOGO_SRC = `data:image/png;base64,${logo.toString("base64")}`;

// QR en PNG (Satori decodifica PNG/JPEG): módulos azul noche sobre blanco,
// con el margen mínimo para que los lectores lo encuentren.
export function qrDataUrl(url: string): Promise<string> {
  return QRCode.toDataURL(url, {
    errorCorrectionLevel: "M",
    margin: 2,
    width: 480,
    color: { dark: "#0a1128ff", light: "#ffffffff" },
  });
}

type Opciones = {
  medico: MedicoPlaca;
  formato: FormatoPlaca;
  // Línea chica sobre el nombre ("Bienvenida a Semio360", "Reservá tu turno online con").
  encabezado: string;
  // Texto del pie, a la derecha del logo. Con QR va a su lado, más corto.
  llamada: string;
  qr?: string | null;
  headers?: Record<string, string>;
};

export function renderPlaca({ medico, formato, encabezado, llamada, qr, headers }: Opciones) {
  const { width, height } = FORMATOS_PLACA[formato];
  const { escala, margenArriba, margenAbajo } = LAYOUT[formato];
  const px = (n: number) => Math.round(n * escala);

  const ciudades = [
    ...new Set(medico.lugaresDeTrabajo.map((l) => l.ciudad).filter((c): c is string => !!c)),
  ];
  if (ciudades.length === 0 && medico.ciudad) ciudades.push(medico.ciudad);
  const ciudadesTexto =
    ciudades.slice(0, 3).join(" · ") + (ciudades.length > 3 ? ` +${ciudades.length - 3}` : "");

  const nombre = nombreConTitulo(medico);
  const especialidad = medico.especialidad ? ESPECIALIDAD_LABELS[medico.especialidad] : "";
  const iniciales = `${medico.nombre.charAt(0)}${medico.apellido.charAt(0)}`.toUpperCase();
  // Satori solo decodifica PNG/JPEG; Mi perfil solo deja subir esos dos, pero
  // si llegara otro formato se cae a las iniciales en vez de romper la imagen.
  const foto = medico.fotoPublicaBase64;
  const fotoValida = foto && /^data:image\/(png|jpe?g);base64,/i.test(foto) ? foto : null;

  const tamanoNombre = px(nombre.length > 26 ? 66 : nombre.length > 20 ? 76 : 86);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          position: "relative",
          color: "white",
          background: "linear-gradient(150deg, #0a1128 0%, #0f2554 62%, #0d3a78 100%)",
        }}
      >
        <div
          style={{
            position: "absolute",
            right: px(-172),
            top: px(-172),
            width: px(605),
            height: px(605),
            borderRadius: 9999,
            border: `${px(11)}px solid rgba(76,180,245,0.14)`,
          }}
        />
        <div
          style={{
            position: "absolute",
            left: px(-150),
            bottom: margenAbajo + px(125),
            width: px(440),
            height: px(440),
            borderRadius: 9999,
            border: `${px(11)}px solid rgba(76,180,245,0.14)`,
          }}
        />
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            padding: `${margenArriba}px ${px(86)}px ${px(40)}px`,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: px(360),
              height: px(360),
              borderRadius: 9999,
              border: `${px(12)}px solid white`,
              boxShadow: `0 0 0 ${px(13)}px rgba(10,155,255,0.45)`,
              background: "#1b3f7a",
              overflow: "hidden",
              fontFamily: "Sora",
              fontWeight: 800,
              fontSize: px(124),
            }}
          >
            {fotoValida ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={fotoValida} alt="" width={px(336)} height={px(336)} style={{ objectFit: "cover", borderRadius: 9999 }} />
            ) : (
              iniciales
            )}
          </div>
          <div
            style={{
              display: "flex",
              marginTop: px(48),
              fontFamily: "Inter",
              fontWeight: 500,
              fontSize: px(40),
              opacity: 0.85,
            }}
          >
            {encabezado}
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              marginTop: px(26),
              fontFamily: "Sora",
              fontWeight: 800,
              fontSize: tamanoNombre,
              lineHeight: 1.05,
              letterSpacing: -1.5 * escala,
            }}
          >
            {nombre}
          </div>
          {especialidad && (
            <div
              style={{
                display: "flex",
                marginTop: px(34),
                padding: `${px(14)}px ${px(37)}px`,
                borderRadius: 9999,
                background: "linear-gradient(90deg, #0a9bff, #00b3c4)",
                fontFamily: "Sora",
                fontWeight: 700,
                fontSize: px(39),
              }}
            >
              {especialidad}
            </div>
          )}
          {ciudadesTexto && (
            <div
              style={{
                display: "flex",
                marginTop: px(28),
                fontFamily: "Inter",
                fontWeight: 500,
                fontSize: px(37),
                opacity: 0.88,
              }}
            >
              {ciudadesTexto}
            </div>
          )}
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            margin: `0 ${px(76)}px ${margenAbajo}px`,
            paddingTop: px(39),
            borderTop: `${Math.max(2, px(3))}px solid rgba(255,255,255,0.22)`,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={LOGO_SRC} alt="" width={px(389)} height={px(104)} />
          {qr ? (
            <div style={{ display: "flex", alignItems: "center", gap: px(22) }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  textAlign: "right",
                  maxWidth: px(190),
                  fontFamily: "Inter",
                  fontWeight: 600,
                  fontSize: px(28),
                  lineHeight: 1.3,
                  color: "#7fd6ff",
                }}
              >
                {llamada}
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt="" width={px(150)} height={px(150)} style={{ borderRadius: px(12) }} />
            </div>
          ) : (
            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                textAlign: "right",
                maxWidth: px(324),
                fontFamily: "Inter",
                fontWeight: 600,
                fontSize: px(33),
                lineHeight: 1.3,
                color: "#7fd6ff",
              }}
            >
              {llamada}
            </div>
          )}
        </div>
      </div>
    ),
    {
      width,
      height,
      fonts: [
        { name: "Sora", data: sora700, weight: 700, style: "normal" },
        { name: "Sora", data: sora800, weight: 800, style: "normal" },
        { name: "Inter", data: inter500, weight: 500, style: "normal" },
        { name: "Inter", data: inter600, weight: 600, style: "normal" },
      ],
      headers,
    }
  );
}
