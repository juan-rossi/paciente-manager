import type { Metadata } from "next";
import { CalendarClock, Download, ListOrdered, Lock, Mic, NotebookPen, Video } from "lucide-react";
import { LandingProfesion, type FuncionProfesion, type PreguntaProfesion } from "@/components/marketing/landing-profesion";
import { JsonLd } from "@/components/seo/json-ld";
import { especialidadPath } from "@/lib/especialidad";
import { teleconsultaHabilitada } from "@/lib/feature-flags";
import { PLAN_PRICING, TRIAL_DIAS } from "@/lib/plan";
import { landingProfesionJsonLd } from "@/lib/seo";

// El flag de teleconsulta se lee en cada request (no en el build).
export const dynamic = "force-dynamic";

const PATH = "/software-para-psicologos";
// Actualizar al cambiar el contenido: se muestra en la página.
const ACTUALIZADO = "diciembre de 2026";

// ≤ 60 y ≤ 155 caracteres (ver la home).
const title = "Software para psicólogos: historia clínica y turnos";
const description =
  "Historia clínica psicológica, registro de sesiones con notas privadas, turnos online y dictado por voz. Para psicólogos de Argentina. Probalo gratis.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: PATH },
  openGraph: { title, description, url: PATH, siteName: "Semio360", locale: "es_AR", type: "website", images: ["/opengraph-image"] },
};

const pesos = (n: number) =>
  new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(n);

// Solo funciones que existen hoy para psicología (ver esPsicologia()).
function funciones(conTeleconsulta: boolean): FuncionProfesion[] {
  return [
    {
      icon: NotebookPen,
      titulo: "Historia clínica psicológica",
      texto:
        "Pensada para la consulta psicológica, no adaptada de una médica: derivación, demanda y expectativas, encuadre acordado, grupo familiar, historia vital y enfoque terapéutico.",
    },
    {
      icon: ListOrdered,
      titulo: "Registro de cada sesión",
      texto:
        "Sesiones numeradas, con asistencia (presente, ausente o cancelada), modalidad presencial u online y nivel de riesgo. Ves el recorrido del tratamiento de un vistazo.",
    },
    {
      icon: Lock,
      titulo: "Notas privadas",
      texto:
        "Un espacio para hipótesis e impresiones personales en cada sesión, que no sale en la copia de la historia clínica que le entregás al consultante.",
    },
    {
      icon: Mic,
      titulo: "Dictado de la sesión",
      texto:
        "Dictás la evolución al terminar y se transcribe sola. Con Premium, la IA la ordena en temas trabajados, intervenciones, acuerdos y plan, sin agregar interpretaciones que no dijiste.",
    },
    conTeleconsulta
      ? {
          icon: Video,
          titulo: "Sesiones por videollamada",
          texto:
            "Con Premium, el consultante entra desde el link del recordatorio, en el celular o la computadora, sin descargar nada.",
        }
      : {
          icon: Download,
          titulo: "Tus datos son tuyos",
          texto:
            "Descargás una copia completa de todos tus consultantes cuando quieras, para cumplir con la guarda de la historia clínica sin depender de nosotros.",
        },
    {
      icon: CalendarClock,
      titulo: "Turnos y recordatorios",
      texto:
        "Configurás tus horarios una vez y la agenda se arma sola. Los recordatorios por WhatsApp salen con un clic, y tus consultantes pueden reservar online desde tu perfil.",
    },
  ];
}

function preguntas(conTeleconsulta: boolean): PreguntaProfesion[] {
  return [
    {
      q: "¿Semio360 sirve para psicólogos o es un sistema para médicos?",
      a: "Sirve para psicólogos. Al registrarte con la especialidad Psicología, la historia clínica y la evolución cambian para la consulta psicológica: piden encuadre, demanda, historia vital y enfoque terapéutico en lugar de examen físico, y cada sesión se numera con su asistencia, modalidad y nivel de riesgo. Los resúmenes de IA también se redactan como una historia clínica psicológica.",
    },
    {
      q: "¿El consultante puede ver mis notas privadas?",
      a: "No. Cuando le entregás la copia de su historia clínica (derecho que le da la Ley 26.529), las notas privadas de cada sesión no se incluyen. Tampoco las ve tu asistente: solo el profesional accede a la historia clínica.",
    },
    {
      q: "¿Cumple con la Ley 26.529 de historia clínica?",
      a: "Sí. La historia clínica es cronológica y única por paciente, ninguna entrada se borra definitivamente y cada cambio queda auditado con quién lo hizo y cuándo. Registrás consentimientos informados y podés descargar una copia completa en cualquier momento para cumplir con la guarda de 10 años.",
    },
    {
      q: "¿Puedo atender online?",
      a: conTeleconsulta
        ? "Sí. Con el plan Premium tenés videollamada integrada: el consultante entra desde el link del recordatorio, sin instalar nada. Además, cada sesión queda registrada como presencial u online."
        : "Cada sesión queda registrada como presencial u online, así que podés usar Semio360 aunque atiendas por videollamada con otra herramienta.",
    },
    {
      q: "¿Cuánto cuesta?",
      a: `El plan Básico cuesta ${pesos(PLAN_PRICING.BASICA.MENSUAL)} por mes y el Premium ${pesos(PLAN_PRICING.PREMIUM.MENSUAL)} por mes. Pagando de 6 a 24 meses por adelantado hay hasta un 20% de descuento. Empezás con una prueba gratis sin tarjeta: ${TRIAL_DIAS.BASICA} días del Básico o ${TRIAL_DIAS.PREMIUM} del Premium.`,
    },
    {
      q: "Ya tengo mis consultantes en Excel o en otro sistema. ¿Tengo que cargar todo de nuevo?",
      a: "No. Pasamos tus pacientes a Semio360 sin cargo: subís el export de tu sistema actual, planillas de Excel o CSV, o documentos de Word desde la app, y los importamos con sus evoluciones cuando el formato lo permite.",
    },
  ];
}

export default function SoftwareParaPsicologosPage() {
  const conTeleconsulta = teleconsultaHabilitada();
  const faq = preguntas(conTeleconsulta);

  return (
    <>
      <JsonLd
        data={landingProfesionJsonLd({
          path: PATH,
          nombre: title,
          descripcion: description,
          audiencia: "Psicólogos",
          migaja: "Software para psicólogos",
          preguntas: faq,
        })}
      />
      <LandingProfesion
        kicker="Para psicólogos"
        titulo="Software para psicólogos: historia clínica, sesiones y turnos online"
        respuesta="Semio360 es un software en la nube para psicólogos de Argentina. Reúne una historia clínica psicológica conforme a la Ley 26.529, el registro de cada sesión con notas privadas, la agenda de turnos con reserva online y el dictado de la evolución por voz. Funciona en el navegador, sin instalar nada."
        funcionesTitulo="Hecho para la consulta psicológica"
        funciones={funciones(conTeleconsulta)}
        planes={[
          {
            nombre: "Básico",
            precio: pesos(PLAN_PRICING.BASICA.MENSUAL),
            detalle: `${TRIAL_DIAS.BASICA} días de prueba gratis`,
            incluye: [
              "Historia clínica psicológica y registro de sesiones",
              "Notas privadas por sesión",
              "Agenda de turnos y reserva online",
              "Recordatorios por WhatsApp",
              "Acceso para tu asistente, sin acceso a la historia clínica",
            ],
          },
          {
            nombre: "Premium",
            precio: pesos(PLAN_PRICING.PREMIUM.MENSUAL),
            detalle: `${TRIAL_DIAS.PREMIUM} días de prueba gratis`,
            incluye: [
              "Todo lo del Básico",
              "Dictado con transcripción automática",
              "Resumen de la sesión con IA",
              ...(conTeleconsulta ? ["Sesiones por videollamada"] : []),
              "Perfil destacado en el directorio de profesionales",
            ],
          },
        ]}
        preguntas={faq}
        actualizado={ACTUALIZADO}
        directorio={{ href: especialidadPath("PSICOLOGIA"), texto: "Ver psicólogos con turnos online" }}
      />
    </>
  );
}
