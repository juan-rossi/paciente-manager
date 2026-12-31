import {
  Activity,
  Baby,
  Brain,
  CalendarClock,
  ChartLine,
  ClipboardList,
  Download,
  Ear,
  FileText,
  HeartPulse,
  ListOrdered,
  Lock,
  MapPin,
  Mic,
  NotebookPen,
  Pill,
  Receipt,
  Ruler,
  Scale,
  Smile,
  Stethoscope,
  TriangleAlert,
  Users,
  Video,
  type LucideIcon,
} from "lucide-react";
import type { Especialidad } from "@/lib/especialidad";
import { PLAN_PRICING, TRIAL_DIAS } from "@/lib/plan";

// Contenido de las landings "Software para <profesión>" (ver
// `components/marketing/pagina-profesion.tsx`). Fuente única: la usan las
// páginas, el sitemap, llms.txt y el footer.
//
// Regla: cada función y cada respuesta tiene que existir hoy en el producto
// para esa especialidad (ver `src/lib/especialidad.ts` y la historia clínica).
// Estas páginas las citan buscadores y motores de IA: una promesa falsa acá
// termina repetida en sus respuestas.

export type Ctx = { conTeleconsulta: boolean };
export type Funcion = { icon: LucideIcon; titulo: string; texto: string };
export type Pregunta = { q: string; a: string };
// Fila de la tabla "Comparado con papel o Excel".
export type Comparacion = { aspecto: string; antes: string; semio: string };

export type LandingProfesionDef = {
  slug: string;
  // "psicólogos": kicker "Para psicólogos", footer, breadcrumb.
  plural: string;
  audiencia: string;
  // ≤ 60 y ≤ 155 caracteres (ver la home).
  title: string;
  description: string;
  h1: string;
  // Respuesta directa de 2-3 frases: es lo primero que se cita.
  respuesta: string;
  funcionesTitulo: string;
  funciones: (ctx: Ctx) => Funcion[];
  // Lo propio de la profesión en cada plan; lo común lo suma `armarPlanes`.
  planes: { basico: string[]; premium: string[] };
  preguntas: (ctx: Ctx) => Pregunta[];
  // Lo propio de la profesión; `armarComparativa` suma turnos y Ley 26.529.
  comparativa: Comparacion[];
  directorio?: { especialidad: Especialidad; texto: string };
  // Se muestra en la página ("Actualizado: ..."): cambiarlo al editar el contenido.
  actualizado: string;
};

export const pesos = (n: number) =>
  new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(n);

// ---------------------------------------------------------------------------
// Piezas comunes
// ---------------------------------------------------------------------------

export function armarPlanes(propio: LandingProfesionDef["planes"], ctx: Ctx) {
  return [
    {
      nombre: "Básico",
      precio: pesos(PLAN_PRICING.BASICA.MENSUAL),
      detalle: `${TRIAL_DIAS.BASICA} días de prueba gratis`,
      incluye: [
        ...propio.basico,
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
        ...propio.premium,
        ...(ctx.conTeleconsulta ? ["Consultas por videollamada"] : []),
        "Perfil destacado en el directorio de profesionales",
      ],
    },
  ];
}

export function armarComparativa(propia: Comparacion[]): Comparacion[] {
  return [
    ...propia,
    { aspecto: "Turnos", antes: "Agenda y mensajes uno por uno", semio: "Reserva online y recordatorios por WhatsApp" },
    { aspecto: "Ley 26.529", antes: "Depende de cómo guardes todo", semio: "Auditoría de cambios y copia completa descargable" },
  ];
}

const funcionTurnos = (pacientes: string): Funcion => ({
  icon: CalendarClock,
  titulo: "Turnos y recordatorios",
  texto: `Configurás tus horarios una vez y la agenda se arma sola. Los recordatorios por WhatsApp salen con un clic, y tus ${pacientes} pueden reservar online desde tu perfil.`,
});

const funcionVideoODatos = (ctx: Ctx, pacientes: string): Funcion =>
  ctx.conTeleconsulta
    ? {
        icon: Video,
        titulo: "Consultas por videollamada",
        texto: `Con Premium, tus ${pacientes} entran desde el link del recordatorio, en el celular o la computadora, sin descargar nada.`,
      }
    : {
        icon: Download,
        titulo: "Tus datos son tuyos",
        texto: `Descargás una copia completa de todos tus ${pacientes} cuando quieras, para cumplir con la guarda de la historia clínica sin depender de nosotros.`,
      };

const preguntaLey: Pregunta = {
  q: "¿Cumple con la Ley 26.529 de historia clínica?",
  a: "Sí. La historia clínica es cronológica y única por paciente, ninguna entrada se borra definitivamente y cada cambio queda auditado con quién lo hizo y cuándo. Registrás consentimientos informados y podés descargar una copia completa en cualquier momento para cumplir con la guarda de 10 años.",
};

const preguntaPrecio: Pregunta = {
  q: "¿Cuánto cuesta?",
  a: `El plan Básico cuesta ${pesos(PLAN_PRICING.BASICA.MENSUAL)} por mes y el Premium ${pesos(PLAN_PRICING.PREMIUM.MENSUAL)} por mes. Pagando de 6 a 24 meses por adelantado hay hasta un 20% de descuento. Empezás con una prueba gratis sin tarjeta: ${TRIAL_DIAS.BASICA} días del Básico o ${TRIAL_DIAS.PREMIUM} del Premium.`,
};

const preguntaMigracion = (pacientes: string): Pregunta => ({
  q: `Ya tengo mis ${pacientes} en Excel o en otro sistema. ¿Tengo que cargar todo de nuevo?`,
  a: "No. Pasamos tus pacientes a Semio360 sin cargo: subís el export de tu sistema actual, planillas de Excel o CSV, o documentos de Word desde la app, y los importamos con sus evoluciones cuando el formato lo permite.",
});

const preguntaOnline = (ctx: Ctx, pacientes: string): Pregunta[] =>
  ctx.conTeleconsulta
    ? [
        {
          q: "¿Puedo atender por videollamada?",
          a: `Sí, con el plan Premium. Tus ${pacientes} entran desde el link del recordatorio, sin instalar nada, y la consulta queda registrada en la historia clínica como cualquier otra.`,
        },
      ]
    : [];

// ---------------------------------------------------------------------------
// Profesiones
// ---------------------------------------------------------------------------

const PSICOLOGOS: LandingProfesionDef = {
  slug: "software-para-psicologos",
  plural: "psicólogos",
  audiencia: "Psicólogos",
  title: "Software para psicólogos: historia clínica y turnos",
  description:
    "Historia clínica psicológica, registro de sesiones con notas privadas, turnos online y dictado por voz. Para psicólogos de Argentina. Probalo gratis.",
  h1: "Software para psicólogos: historia clínica, sesiones y turnos online",
  respuesta:
    "Semio360 es un software en la nube para psicólogos de Argentina. Reúne una historia clínica psicológica conforme a la Ley 26.529, el registro de cada sesión con notas privadas, la agenda de turnos con reserva online y el dictado de la evolución por voz. Funciona en el navegador, sin instalar nada.",
  funcionesTitulo: "Hecho para la consulta psicológica",
  funciones: (ctx) => [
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
    funcionVideoODatos(ctx, "consultantes"),
    funcionTurnos("consultantes"),
  ],
  planes: {
    basico: ["Historia clínica psicológica y registro de sesiones", "Notas privadas por sesión"],
    premium: ["Resumen de la sesión con IA"],
  },
  preguntas: (ctx) => [
    {
      q: "¿Semio360 sirve para psicólogos o es un sistema para médicos?",
      a: "Sirve para psicólogos. Al registrarte con la especialidad Psicología, la historia clínica y la evolución cambian para la consulta psicológica: piden encuadre, demanda, historia vital y enfoque terapéutico en lugar de examen físico, y cada sesión se numera con su asistencia, modalidad y nivel de riesgo. Los resúmenes de IA también se redactan como una historia clínica psicológica.",
    },
    {
      q: "¿El consultante puede ver mis notas privadas?",
      a: "No. Cuando le entregás la copia de su historia clínica (derecho que le da la Ley 26.529), las notas privadas de cada sesión no se incluyen. Tampoco las ve tu asistente: solo el profesional accede a la historia clínica.",
    },
    preguntaLey,
    ctx.conTeleconsulta
      ? {
          q: "¿Puedo atender online?",
          a: "Sí. Con el plan Premium tenés videollamada integrada: el consultante entra desde el link del recordatorio, sin instalar nada. Además, cada sesión queda registrada como presencial u online.",
        }
      : {
          q: "¿Puedo atender online?",
          a: "Cada sesión queda registrada como presencial u online, así que podés usar Semio360 aunque atiendas por videollamada con otra herramienta.",
        },
    preguntaPrecio,
    preguntaMigracion("consultantes"),
  ],
  comparativa: [
    { aspecto: "Historia clínica", antes: "Cuaderno o Word", semio: "Ficha psicológica con encuadre, demanda e historia vital" },
    { aspecto: "Sesiones", antes: "Contarlas a mano", semio: "Numeradas, con asistencia, modalidad y riesgo" },
    { aspecto: "Notas personales", antes: "Mezcladas con la historia", semio: "Notas privadas fuera de la copia al consultante" },
  ],
  directorio: { especialidad: "PSICOLOGIA", texto: "Ver psicólogos con turnos online" },
  actualizado: "diciembre de 2026",
};

const ODONTOLOGOS: LandingProfesionDef = {
  slug: "software-para-odontologos",
  plural: "odontólogos",
  audiencia: "Odontólogos",
  title: "Software para odontólogos: odontograma y presupuestos",
  description:
    "Odontograma digital con plan de tratamiento, prácticas con código de nomenclador, presupuestos imprimibles y turnos online para odontólogos. Probalo gratis.",
  h1: "Software para odontólogos: odontograma, presupuestos y turnos online",
  respuesta:
    "Semio360 es un software en la nube para odontólogos de Argentina. Reúne un odontograma digital con notación FDI y plan de tratamiento, el registro de prácticas con códigos del nomenclador odontológico, presupuestos imprimibles con tus aranceles y la agenda de turnos con reserva online. Funciona en el navegador, sin instalar nada.",
  funcionesTitulo: "Hecho para el consultorio odontológico",
  funciones: () => [
    {
      icon: Smile,
      titulo: "Odontograma digital",
      texto:
        "Piezas permanentes y temporarias en notación FDI, con las cinco caras y la simbología del odontograma en papel: caries, obturaciones, coronas, conductos, implantes, extracciones y más.",
    },
    {
      icon: ClipboardList,
      titulo: "Plan de tratamiento",
      texto:
        "Marcás lo existente y lo requerido en cada pieza; lo requerido arma el plan de tratamiento y pasa a realizado cuando lo tratás. Cada control guarda su propio odontograma.",
    },
    {
      icon: Receipt,
      titulo: "Presupuestos con tus aranceles",
      texto:
        "Armás el presupuesto por pieza y cara con prácticas del nomenclador, precargado con tus aranceles particulares. Lo imprimís y registrás si el paciente lo aceptó o lo rechazó.",
    },
    {
      icon: FileText,
      titulo: "Prácticas y consentimientos",
      texto:
        "Registrás cada práctica con su código del nomenclador odontológico, y tenés modelos de consentimiento para anestesia local, exodoncia, endodoncia e implantes.",
    },
    {
      icon: TriangleAlert,
      titulo: "Alertas clínicas",
      texto:
        "Si el paciente toma anticoagulantes o bifosfonatos, es alérgico a la anestesia o está embarazada, lo ves arriba de la ficha y del odontograma antes de empezar.",
    },
    funcionTurnos("pacientes"),
  ],
  planes: {
    basico: ["Odontograma y plan de tratamiento", "Prácticas y presupuestos imprimibles"],
    premium: ["Resúmenes y autocompletado con IA"],
  },
  preguntas: (ctx) => [
    {
      q: "¿Semio360 tiene odontograma?",
      a: "Sí. Es un odontograma digital con notación FDI, piezas permanentes y temporarias y las cinco caras de cada pieza. Marcás lo existente y lo requerido con la simbología de siempre; lo requerido forma el plan de tratamiento, y cada control guarda una foto del odontograma para comparar en el tiempo.",
    },
    {
      q: "¿Puedo hacer presupuestos?",
      a: "Sí. Armás el presupuesto con prácticas del nomenclador odontológico, por pieza y cara, y se precarga con los aranceles particulares que configures. El total se calcula solo, lo imprimís y queda registrado si el paciente lo aceptó o rechazó.",
    },
    preguntaLey,
    ...preguntaOnline(ctx, "pacientes"),
    preguntaPrecio,
    preguntaMigracion("pacientes"),
  ],
  comparativa: [
    { aspecto: "Odontograma", antes: "Ficha en papel", semio: "Digital, con un odontograma por control" },
    { aspecto: "Presupuestos", antes: "A mano o en Word", semio: "Por pieza y cara, con tus aranceles" },
    { aspecto: "Alertas", antes: "Hay que releer la ficha", semio: "Arriba de la ficha y del odontograma" },
  ],
  directorio: { especialidad: "ODONTOLOGIA_GENERAL", texto: "Ver odontólogos con turnos online" },
  actualizado: "diciembre de 2026",
};

const NUTRICIONISTAS: LandingProfesionDef = {
  slug: "software-para-nutricionistas",
  plural: "nutricionistas",
  audiencia: "Nutricionistas",
  title: "Software para nutricionistas: historia clínica y turnos",
  description:
    "Evaluación nutricional con IMC automático, seguimiento de peso, cintura y % de grasa en cada control, y turnos online. Para nutricionistas. Probalo gratis.",
  h1: "Software para nutricionistas: evaluación nutricional, controles y turnos online",
  respuesta:
    "Semio360 es un software en la nube para nutricionistas de Argentina. Reúne una historia clínica con evaluación nutricional e IMC calculado solo, el seguimiento de peso, cintura y porcentaje de grasa en cada control, y la agenda de turnos con reserva online. Funciona en el navegador, sin instalar nada.",
  funcionesTitulo: "Hecho para la consulta nutricional",
  funciones: () => [
    {
      icon: Scale,
      titulo: "Evaluación nutricional",
      texto:
        "En lugar del examen físico: peso actual, habitual y objetivo, talla, cintura y cadera, porcentaje de grasa, actividad física, hábitos alimentarios y recordatorio de 24 horas.",
    },
    {
      icon: Ruler,
      titulo: "IMC automático",
      texto:
        "Con peso y talla, el IMC se calcula solo con la clasificación de la OMS para adultos. En menores se muestra el valor, sin clasificar.",
    },
    {
      icon: ChartLine,
      titulo: "Seguimiento en cada control",
      texto:
        "Registrás peso, cintura y porcentaje de grasa en cada control, con el IMC de ese momento, y ves cómo evolucionan a lo largo del tratamiento.",
    },
    {
      icon: TriangleAlert,
      titulo: "Antecedentes y alertas",
      texto:
        "Celiaquía, alergias e intolerancias, trastornos de la conducta alimentaria, cirugía bariátrica y dietas previas. Los críticos aparecen como alerta arriba de la ficha.",
    },
    {
      icon: NotebookPen,
      titulo: "Diagnóstico y plan alimentario",
      texto:
        "Diagnóstico nutricional, plan alimentario y objetivos quedan en la historia clínica de cada paciente, junto con la evolución de cada consulta.",
    },
    funcionTurnos("pacientes"),
  ],
  planes: {
    basico: ["Evaluación nutricional con IMC automático", "Seguimiento de peso, cintura y % de grasa"],
    premium: ["Resúmenes y autocompletado con IA"],
  },
  preguntas: (ctx) => [
    {
      q: "¿Semio360 sirve para nutricionistas?",
      a: "Sí. Al registrarte con la especialidad Nutrición, la historia clínica reemplaza el examen físico por una evaluación nutricional (antropometría, actividad física, hábitos y recordatorio de 24 horas), calcula el IMC solo y te deja seguir peso, cintura y porcentaje de grasa en cada control.",
    },
    {
      q: "¿Arma el plan alimentario automáticamente?",
      a: "No. El plan alimentario y los objetivos los escribís vos en la historia clínica de cada paciente; Semio360 se ocupa de que quede registrado junto con la evaluación y los controles.",
    },
    preguntaLey,
    ...preguntaOnline(ctx, "pacientes"),
    preguntaPrecio,
    preguntaMigracion("pacientes"),
  ],
  comparativa: [
    { aspecto: "Antropometría", antes: "Planilla aparte", semio: "En la historia clínica, con IMC calculado" },
    { aspecto: "Seguimiento", antes: "Comparar controles a mano", semio: "Peso, cintura y % de grasa en cada control" },
    { aspecto: "Antecedentes", antes: "Hay que releer la ficha", semio: "Celiaquía, TCA o bariátrica como alerta" },
  ],
  directorio: { especialidad: "NUTRICION", texto: "Ver nutricionistas con turnos online" },
  actualizado: "diciembre de 2026",
};

const KINESIOLOGOS: LandingProfesionDef = {
  slug: "software-para-kinesiologos",
  plural: "kinesiólogos",
  audiencia: "Kinesiólogos",
  title: "Software para kinesiólogos: evaluación y sesiones",
  description:
    "Evaluación kinésica con escalas, derivación médica, sesiones numeradas con asistencia y turnos online. Para kinesiólogos de Argentina. Probalo gratis.",
  h1: "Software para kinesiólogos: evaluación kinésica, sesiones y turnos online",
  respuesta:
    "Semio360 es un software en la nube para kinesiólogos de Argentina. Reúne la derivación médica, una evaluación kinésica con escalas funcionales, el registro de cada sesión con su asistencia y la agenda de turnos con reserva online. Funciona en el navegador, sin instalar nada.",
  funcionesTitulo: "Hecho para la consulta kinésica",
  funciones: () => [
    {
      icon: FileText,
      titulo: "Derivación médica",
      texto:
        "Quién deriva, el diagnóstico tal como figura en la orden y la cantidad de sesiones indicadas, a mano en la ficha del paciente.",
    },
    {
      icon: Activity,
      titulo: "Evaluación kinésica",
      texto:
        "Dolor (EVA), postura, palpación, goniometría, fuerza muscular (Daniels), pruebas especiales, marcha y equilibrio (Tinetti, Berg, TUG), escalas funcionales (Barthel, Oswestry, DASH, Lysholm) y kinesiología respiratoria.",
    },
    {
      icon: ListOrdered,
      titulo: "Sesiones numeradas",
      texto:
        "Cada sesión queda registrada con su asistencia (asistió, ausente o canceló) y su modalidad. Solo las sesiones a las que asistió suman número.",
    },
    {
      icon: ChartLine,
      titulo: "Dolor en el tiempo",
      texto: "Registrás la EVA en cada control y ves cómo evoluciona el dolor a lo largo del tratamiento.",
    },
    {
      icon: TriangleAlert,
      titulo: "Contraindicaciones a la vista",
      texto:
        "Marcapasos o implantes metálicos, cáncer, embarazo u osteoporosis aparecen como alerta arriba de la ficha, antes de aplicar agentes físicos.",
    },
    funcionTurnos("pacientes"),
  ],
  planes: {
    basico: ["Derivación médica y evaluación kinésica", "Sesiones numeradas con asistencia"],
    premium: ["Resúmenes y autocompletado con IA"],
  },
  preguntas: (ctx) => [
    {
      q: "¿Semio360 sirve para kinesiólogos?",
      a: "Sí. Al registrarte con la especialidad Kinesiología, la historia clínica suma la derivación médica, reemplaza el examen físico por una evaluación kinésica con escalas (EVA, Daniels, Tinetti, Berg, Barthel, Oswestry, entre otras) y numera cada sesión con su asistencia.",
    },
    {
      q: "¿Puedo registrar las sesiones indicadas en la orden?",
      a: "Sí. En la derivación cargás la cantidad de sesiones indicadas, y cada sesión queda numerada con su asistencia, así ves cuántas lleva el paciente.",
    },
    preguntaLey,
    ...preguntaOnline(ctx, "pacientes"),
    preguntaPrecio,
    preguntaMigracion("pacientes"),
  ],
  comparativa: [
    { aspecto: "Derivación", antes: "La orden en papel", semio: "Médico, diagnóstico y sesiones indicadas en la ficha" },
    { aspecto: "Evaluación", antes: "Escalas en hojas sueltas", semio: "EVA, goniometría, Daniels y escalas funcionales" },
    { aspecto: "Sesiones", antes: "Contarlas a mano", semio: "Numeradas, con asistencia y modalidad" },
  ],
  directorio: { especialidad: "KINESIOLOGIA", texto: "Ver kinesiólogos con turnos online" },
  actualizado: "diciembre de 2026",
};

const FONOAUDIOLOGOS: LandingProfesionDef = {
  slug: "software-para-fonoaudiologos",
  plural: "fonoaudiólogos",
  audiencia: "Fonoaudiólogos",
  title: "Software para fonoaudiólogos: historia clínica y turnos",
  description:
    "Historia clínica fonoaudiológica, sesiones numeradas con asistencia, estudios adjuntos y turnos online. Para fonoaudiólogos de Argentina. Probalo gratis.",
  h1: "Software para fonoaudiólogos: historia clínica, sesiones y turnos online",
  respuesta:
    "Semio360 es un software en la nube para fonoaudiólogos de Argentina. Reúne una historia clínica fonoaudiológica conforme a la Ley 26.529, el registro de cada sesión con su asistencia, los estudios adjuntos como audiometrías y la agenda de turnos con reserva online. Funciona en el navegador, sin instalar nada.",
  funcionesTitulo: "Hecho para la consulta fonoaudiológica",
  funciones: () => [
    {
      icon: NotebookPen,
      titulo: "Historia clínica fonoaudiológica",
      texto:
        "Antecedentes perinatales, adquisición del lenguaje, otitis e hipoacusia, audífonos o implante coclear, respiración bucal, deglución, uso profesional de la voz y dificultades escolares.",
    },
    {
      icon: ListOrdered,
      titulo: "Sesiones numeradas",
      texto:
        "Cada sesión queda registrada con su asistencia y su modalidad, presencial u online. Solo las sesiones a las que asistió suman número.",
    },
    {
      icon: Ear,
      titulo: "Evaluaciones y estudios",
      texto:
        "Registrás audiometrías y tests en la historia clínica y adjuntás los informes en PDF o imagen a la ficha del paciente o a una sesión puntual.",
    },
    {
      icon: ClipboardList,
      titulo: "Diagnóstico y plan terapéutico",
      texto:
        "Diagnóstico fonoaudiológico, objetivos y plan terapéutico, con un modelo de consentimiento para evaluación y tratamiento fonoaudiológico.",
    },
    {
      icon: Mic,
      titulo: "Dictado de la sesión",
      texto:
        "Dictás la evolución al terminar y se transcribe sola. Con Premium, la IA la resume con foco en lenguaje, habla, voz, audición y deglución.",
    },
    funcionTurnos("pacientes"),
  ],
  planes: {
    basico: ["Historia clínica fonoaudiológica", "Sesiones numeradas y estudios adjuntos"],
    premium: ["Resumen de la sesión con IA"],
  },
  preguntas: (ctx) => [
    {
      q: "¿Semio360 sirve para fonoaudiólogos?",
      a: "Sí. Al registrarte con la especialidad Fonoaudiología, la historia clínica pide los antecedentes propios de la disciplina (lenguaje, audición, voz y deglución), no tiene examen físico médico y numera cada sesión con su asistencia y modalidad.",
    },
    {
      q: "¿Puedo adjuntar audiometrías e informes?",
      a: "Sí. Adjuntás estudios en PDF o imagen a la ficha del paciente o a una sesión, y quedan en la pestaña Estudios junto con su historia clínica.",
    },
    preguntaLey,
    ...preguntaOnline(ctx, "pacientes"),
    preguntaPrecio,
    preguntaMigracion("pacientes"),
  ],
  comparativa: [
    { aspecto: "Historia clínica", antes: "Cuaderno o Word", semio: "Antecedentes de lenguaje, audición, voz y deglución" },
    { aspecto: "Sesiones", antes: "Contarlas a mano", semio: "Numeradas, con asistencia y modalidad" },
    { aspecto: "Estudios", antes: "Carpetas e informes sueltos", semio: "Audiometrías e informes adjuntos a la ficha" },
  ],
  directorio: { especialidad: "FONOAUDIOLOGIA", texto: "Ver fonoaudiólogos con turnos online" },
  actualizado: "diciembre de 2026",
};

const PSIQUIATRAS: LandingProfesionDef = {
  slug: "software-para-psiquiatras",
  plural: "psiquiatras",
  audiencia: "Psiquiatras",
  title: "Software para psiquiatras: historia clínica y turnos",
  description:
    "Examen psíquico, nivel de riesgo con alerta, notas privadas, seguimiento de litemia y turnos online. Para psiquiatras de Argentina. Probalo gratis.",
  h1: "Software para psiquiatras: examen psíquico, riesgo y turnos online",
  respuesta:
    "Semio360 es un software en la nube para psiquiatras de Argentina. Reúne una historia clínica con examen psíquico, el nivel de riesgo y las notas privadas de cada evolución, el seguimiento de controles como peso, presión y litemia, y la agenda de turnos con reserva online. Funciona en el navegador, sin instalar nada.",
  funcionesTitulo: "Hecho para la consulta psiquiátrica",
  funciones: () => [
    {
      icon: Brain,
      titulo: "Examen psíquico",
      texto:
        "En lugar del examen físico, nueve campos guiados: aspecto, conciencia y orientación, atención y memoria, pensamiento, sensopercepción, humor y afecto, psicomotricidad, sueño y apetito, juicio e insight.",
    },
    {
      icon: TriangleAlert,
      titulo: "Nivel de riesgo",
      texto:
        "Cada evolución registra el riesgo (sin riesgo, bajo, moderado o alto). Si es moderado o alto, lo ves como alerta arriba de la ficha, junto con antecedentes como intentos de suicidio previos.",
    },
    {
      icon: Lock,
      titulo: "Notas privadas",
      texto:
        "Hipótesis e impresiones personales en cada evolución, que no salen en la copia de la historia clínica que le entregás al paciente.",
    },
    {
      icon: Pill,
      titulo: "Psicofármacos y controles",
      texto:
        "Plan terapéutico con fármaco, dosis y horario, y seguimiento de peso, presión, frecuencia cardíaca, cintura y litemia en cada control.",
    },
    {
      icon: Mic,
      titulo: "Dictado de hasta una hora",
      texto:
        "Dictás la consulta y se transcribe sola. Con Premium, la IA la resume conservando exactos psicofármacos, dosis y frases textuales del paciente.",
    },
    funcionTurnos("pacientes"),
  ],
  planes: {
    basico: ["Examen psíquico y nivel de riesgo", "Notas privadas y controles con litemia"],
    premium: ["Resúmenes y autocompletado con IA"],
  },
  preguntas: (ctx) => [
    {
      q: "¿Semio360 sirve para psiquiatras?",
      a: "Sí. Al registrarte con la especialidad Psiquiatría (o Psiquiatría Infantil y del Adolescente), la historia clínica reemplaza el examen físico por un examen psíquico guiado, registra el nivel de riesgo y notas privadas en cada evolución, y suma la litemia a los controles.",
    },
    {
      q: "¿El paciente puede ver mis notas privadas?",
      a: "No. Las notas privadas y el nivel de riesgo no se incluyen en la copia de la historia clínica que le entregás al paciente. Tampoco los ve tu asistente: solo el profesional accede a la historia clínica.",
    },
    preguntaLey,
    ...preguntaOnline(ctx, "pacientes"),
    preguntaPrecio,
    preguntaMigracion("pacientes"),
  ],
  comparativa: [
    { aspecto: "Examen psíquico", antes: "Texto libre en papel", semio: "Nueve campos guiados en cada historia" },
    { aspecto: "Riesgo", antes: "Hay que releer la evolución", semio: "Nivel de riesgo con alerta arriba de la ficha" },
    { aspecto: "Controles", antes: "Litemias en papeles sueltos", semio: "Litemia, peso y presión en cada control" },
  ],
  directorio: { especialidad: "PSIQUIATRIA", texto: "Ver psiquiatras con turnos online" },
  actualizado: "diciembre de 2026",
};

const PEDIATRAS: LandingProfesionDef = {
  slug: "software-para-pediatras",
  plural: "pediatras",
  audiencia: "Pediatras",
  title: "Software para pediatras: percentiles OMS y turnos",
  description:
    "Percentiles OMS de peso, talla y perímetro cefálico con curvas, datos del adulto responsable y turnos online. Para pediatras de Argentina. Probalo gratis.",
  h1: "Software para pediatras: percentiles OMS, historia clínica y turnos online",
  respuesta:
    "Semio360 es un software en la nube para pediatras de Argentina. Reúne una historia clínica pediátrica con percentiles OMS de peso, talla y perímetro cefálico calculados solos, los datos del adulto responsable y la agenda de turnos con reserva online. Funciona en el navegador, sin instalar nada.",
  funcionesTitulo: "Hecho para la consulta pediátrica",
  funciones: () => [
    {
      icon: ChartLine,
      titulo: "Percentiles OMS",
      texto:
        "De 0 a 5 años, el percentil de peso, longitud o talla y perímetro cefálico se calcula solo según sexo y edad, y se grafica sobre las curvas P3, P50 y P97.",
    },
    {
      icon: Baby,
      titulo: "Controles con la edad",
      texto: "Cada control muestra la edad del paciente en ese momento junto a cada medición, para leer el crecimiento de un vistazo.",
    },
    {
      icon: Users,
      titulo: "Adulto responsable",
      texto: "En menores, la ficha suma automáticamente los datos del adulto responsable: nombre, vínculo, DNI y teléfono.",
    },
    {
      icon: NotebookPen,
      titulo: "Antecedentes pediátricos",
      texto:
        "Perinatales, vacunación incompleta, retraso madurativo, asma, otitis, convulsiones e internaciones. Alergias, cardiopatías y convulsiones aparecen como alerta.",
    },
    {
      icon: Stethoscope,
      titulo: "Examen físico completo",
      texto: "Examen físico por sistemas y signos vitales, con la evolución de cada consulta dictada o escrita.",
    },
    funcionTurnos("pacientes"),
  ],
  planes: {
    basico: ["Percentiles OMS con curvas de crecimiento", "Datos del adulto responsable"],
    premium: ["Resúmenes y autocompletado con IA"],
  },
  preguntas: (ctx) => [
    {
      q: "¿Semio360 calcula percentiles?",
      a: "Sí. Para chicos de 0 a 5 años calcula el percentil OMS de peso, longitud o talla y perímetro cefálico según sexo y edad, lo muestra junto a cada valor y lo grafica sobre las curvas P3, P50 y P97.",
    },
    {
      q: "¿Sirve también para subespecialidades pediátricas?",
      a: "Sí. Las subespecialidades pediátricas (por ejemplo cardiología, neumonología o endocrinología infantil) usan la misma historia clínica pediátrica, con percentiles y datos del adulto responsable.",
    },
    preguntaLey,
    ...preguntaOnline(ctx, "pacientes"),
    preguntaPrecio,
    preguntaMigracion("pacientes"),
  ],
  comparativa: [
    { aspecto: "Percentiles", antes: "Tablas y curvas en papel", semio: "Calculados solos y graficados (OMS, 0 a 5 años)" },
    { aspecto: "Adulto responsable", antes: "Anotado al margen", semio: "Nombre, vínculo, DNI y teléfono en la ficha" },
    { aspecto: "Antecedentes", antes: "Hay que releer la ficha", semio: "Alergias, cardiopatías y convulsiones como alerta" },
  ],
  directorio: { especialidad: "PEDIATRIA", texto: "Ver pediatras con turnos online" },
  actualizado: "diciembre de 2026",
};

const MEDICOS: LandingProfesionDef = {
  slug: "software-para-medicos",
  plural: "médicos",
  audiencia: "Médicos",
  title: "Software para médicos: historia clínica y turnos online",
  description:
    "Historia clínica electrónica con examen físico, controles por especialidad, estudios adjuntos y turnos online en varios consultorios. Probalo gratis.",
  h1: "Software para médicos: historia clínica electrónica y turnos online",
  respuesta:
    "Semio360 es un software en la nube para médicos de Argentina. Reúne una historia clínica electrónica conforme a la Ley 26.529, con examen físico, signos vitales y controles adaptados a cada especialidad, la agenda de turnos con reserva online en uno o varios consultorios y el dictado de la consulta por voz. Funciona en el navegador, sin instalar nada.",
  funcionesTitulo: "Hecho para el consultorio médico",
  funciones: () => [
    {
      icon: Stethoscope,
      titulo: "Historia clínica completa",
      texto:
        "Antecedentes, examen físico por sistemas, signos vitales, diagnóstico, tratamiento y evolución, adaptados a tu especialidad: ginecología, dermatología, oftalmología, neurología y más.",
    },
    {
      icon: HeartPulse,
      titulo: "Controles por especialidad",
      texto:
        "Peso, presión, glucemia y HbA1c en cada control, más lo que sigue tu especialidad: LDL en cardiología, creatinina y filtrado en nefrología, CD4 y carga viral en infectología.",
    },
    {
      icon: FileText,
      titulo: "Estudios adjuntos",
      texto: "Adjuntás laboratorios e informes en PDF o imagen a la ficha del paciente o a una consulta puntual.",
    },
    {
      icon: MapPin,
      titulo: "Varios consultorios",
      texto:
        "Cada lugar de atención con sus horarios y su propio link de reserva online, y tu asistente limitado a los consultorios que le asignes.",
    },
    {
      icon: Mic,
      titulo: "Dictado de la consulta",
      texto:
        "Dictás la evolución desde el navegador y se transcribe sola. Con Premium, la IA la resume y autocompleta la historia clínica para que la revises.",
    },
    funcionTurnos("pacientes"),
  ],
  planes: {
    basico: ["Historia clínica con examen físico y controles", "Estudios adjuntos y varios consultorios"],
    premium: ["Resúmenes y autocompletado con IA"],
  },
  preguntas: (ctx) => [
    {
      q: "¿Sirve para mi especialidad?",
      a: "Semio360 adapta la historia clínica a cada especialidad médica: clínica, pediatría (con percentiles OMS), ginecología (con edad gestacional), psiquiatría (con examen psíquico), dermatología (con fotos clínicas), oftalmología, otorrinolaringología, neurología, urología y más. Los controles también cambian según lo que sigue cada especialidad.",
    },
    {
      q: "¿Puedo atender en más de un consultorio?",
      a: "Sí. Cargás cada lugar de atención con sus horarios, y cada uno tiene su propio link de reserva online. Si trabajás con asistentes, podés limitar a cada uno a los consultorios que le correspondan.",
    },
    preguntaLey,
    ...preguntaOnline(ctx, "pacientes"),
    preguntaPrecio,
    preguntaMigracion("pacientes"),
  ],
  comparativa: [
    { aspecto: "Historia clínica", antes: "Papel o Word", semio: "Examen físico, signos vitales y evolución" },
    { aspecto: "Controles", antes: "Comparar laboratorios a mano", semio: "Los valores de tu especialidad, control a control" },
    { aspecto: "Estudios", antes: "Carpetas o mails", semio: "Adjuntos a la ficha del paciente" },
  ],
  directorio: { especialidad: "CLINICA_MEDICA", texto: "Ver médicos clínicos con turnos online" },
  actualizado: "diciembre de 2026",
};

export const LANDINGS_PROFESION: LandingProfesionDef[] = [
  MEDICOS,
  ODONTOLOGOS,
  PSICOLOGOS,
  PSIQUIATRAS,
  PEDIATRAS,
  NUTRICIONISTAS,
  KINESIOLOGOS,
  FONOAUDIOLOGOS,
];

export function landingPorSlug(slug: string): LandingProfesionDef {
  const def = LANDINGS_PROFESION.find((l) => l.slug === slug);
  if (!def) throw new Error(`Landing de profesión inexistente: ${slug}`);
  return def;
}
