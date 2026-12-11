import type { GrupoEspecialidad } from "@/lib/especialidad";

// Texto base para el consentimiento informado de un tratamiento
// psicológico. Es un punto de partida: el profesional lo revisa y ajusta en
// el diálogo antes de guardarlo (una vez guardado no se edita, ver
// ConsentimientoInformado en prisma/schema.prisma).
//
// Lo del dictado tiene que coincidir con lo que dicen los términos (sección
// "Dictado y transcripción de audio"): el audio va a un proveedor externo de
// transcripción y Semio360 no lo guarda, solo el texto.
export const PLANTILLA_PSICOTERAPIA = {
  procedimiento: "Psicoterapia individual",
  riesgosBeneficios: `Naturaleza del tratamiento: entrevistas periódicas en las que se trabajan las problemáticas que motivan la consulta, con la frecuencia, modalidad (presencial u online) y honorarios acordados.

Beneficios esperados: alivio del malestar, mayor comprensión de lo que le sucede y desarrollo de recursos para afrontarlo. Los resultados no pueden garantizarse y dependen en parte de la continuidad del tratamiento.

Posibles molestias: durante el proceso pueden aparecer emociones o recuerdos dolorosos, y es posible sentirse peor transitoriamente antes de mejorar.

Confidencialidad: lo conversado en las sesiones está protegido por el secreto profesional. Sus únicos límites son los que fija la ley: riesgo cierto e inminente para la vida del paciente o de terceros, orden judicial, o situaciones de abuso o violencia contra niños, niñas, adolescentes o personas en situación de vulnerabilidad.

Registro de las sesiones: el profesional lleva una historia clínica del tratamiento. Para redactar sus notas puede grabar el audio de la sesión, que se envía a un servicio externo de transcripción y no se conserva: solo queda el texto en la historia clínica. Puede pedir que no se grabe en cualquier momento.`,
  alternativas:
    "Puede interrumpir el tratamiento cuando lo desee. Otras alternativas: otro enfoque o profesional, un dispositivo grupal, o una interconsulta psiquiátrica si fuera necesario.",
};

export type PlantillaConsentimiento = {
  id: string;
  // Nombre corto del botón en el diálogo.
  label: string;
  procedimiento: string;
  riesgosBeneficios: string;
  alternativas: string;
};

export const PLANTILLAS_PSICOLOGIA: readonly PlantillaConsentimiento[] = [
  { id: "psicoterapia", label: "Psicoterapia", ...PLANTILLA_PSICOTERAPIA },
];

// Texto base para fonoaudiólogos. Muchos pacientes son menores: el texto
// habla del paciente "o su representante". Lo del dictado, igual que en
// psicoterapia, tiene que coincidir con los términos.
export const PLANTILLAS_FONOAUDIOLOGIA: readonly PlantillaConsentimiento[] = [
  {
    id: "tratamiento-fonoaudiologico",
    label: "Tratamiento fonoaudiológico",
    procedimiento: "Evaluación y tratamiento fonoaudiológico",
    riesgosBeneficios: `Naturaleza del tratamiento: una evaluación inicial (entrevista, pruebas de lenguaje, habla, voz, audición o deglución, según el motivo de consulta) y sesiones periódicas con la frecuencia, modalidad (presencial u online) y honorarios acordados. Puede incluir ejercicios para realizar en el hogar o la escuela.

Beneficios esperados: mejorar la comunicación, el lenguaje, el habla, la voz, la audición o la deglución, según los objetivos acordados. Los resultados no pueden garantizarse y dependen en parte de la continuidad del tratamiento y de la práctica fuera de las sesiones.

Posibles molestias: cansancio o fatiga vocal transitoria con algunos ejercicios. En la terapia de deglución, las pruebas con alimentos se hacen con las consistencias y precauciones que indique el profesional.

Interconsultas: si el profesional lo considera necesario, puede sugerir estudios o la consulta con otros profesionales (otorrinolaringología, neurología, pediatría, psicopedagogía, entre otros) y, con autorización del paciente o su representante, intercambiar información con ellos o con la escuela.

Registro de las sesiones: el profesional lleva una historia clínica del tratamiento. Para redactar sus notas puede grabar el audio de la sesión, que se envía a un servicio externo de transcripción y no se conserva: solo queda el texto en la historia clínica. Puede pedir que no se grabe en cualquier momento.`,
    alternativas:
      "Puede interrumpir el tratamiento cuando lo desee. Otras alternativas: otro profesional o abordaje, controles periódicos sin tratamiento, o no realizarlo, asumiendo que la dificultad puede persistir o avanzar.",
  },
];

// Texto base para psiquiatras: tratamiento con psicofármacos. Igual que los
// otros, el profesional lo ajusta al caso (droga, controles) antes de guardar,
// y lo del dictado tiene que coincidir con los términos.
export const PLANTILLAS_PSIQUIATRIA: readonly PlantillaConsentimiento[] = [
  {
    id: "tratamiento-psicofarmacologico",
    label: "Tratamiento psicofarmacológico",
    procedimiento: "Tratamiento psiquiátrico con psicofármacos",
    riesgosBeneficios: `Naturaleza del tratamiento: consultas de seguimiento con la frecuencia acordada y la indicación de uno o más psicofármacos, cuya dosis puede ajustarse según la respuesta y la tolerancia. Algunos requieren estudios de control (laboratorio, electrocardiograma).

Beneficios esperados: alivio de los síntomas que motivan la consulta y prevención de recaídas. La respuesta suele tardar algunas semanas y no puede garantizarse.

Posibles efectos adversos: según la medicación, somnolencia, mareos, cambios de peso o de apetito, molestias digestivas, alteraciones del sueño o de la función sexual, entre otros. Debe tomarse como fue indicada, no suspenderse de golpe y avisar ante cualquier efecto adverso, embarazo o lactancia, y antes de tomar otros medicamentos o alcohol.

Confidencialidad: lo conversado en las consultas está protegido por el secreto profesional, con los únicos límites que fija la ley (riesgo cierto e inminente para la vida del paciente o de terceros, orden judicial, o situaciones de abuso o violencia contra personas en situación de vulnerabilidad).

Registro de las consultas: el profesional lleva una historia clínica del tratamiento. Para redactar sus notas puede grabar el audio de la consulta, que se envía a un servicio externo de transcripción y no se conserva: solo queda el texto en la historia clínica. Puede pedir que no se grabe en cualquier momento.`,
    alternativas:
      "Puede interrumpir el tratamiento cuando lo desee, preferentemente acordándolo con el profesional. Otras alternativas: otra medicación, psicoterapia sola o combinada, otro profesional, o no realizar tratamiento, asumiendo que los síntomas pueden persistir o empeorar.",
  },
];

// Dermatología: consentimiento para el registro fotográfico de las lesiones.
// Las fotos quedan en la historia clínica (mismo acceso restringido que el
// resto) y no se usan para nada más sin otra autorización.
export const PLANTILLAS_DERMATOLOGIA: readonly PlantillaConsentimiento[] = [
  {
    id: "registro-fotografico",
    label: "Registro fotográfico",
    procedimiento: "Registro fotográfico de lesiones de la piel",
    riesgosBeneficios: `Qué se hace: el profesional toma fotografías de las lesiones de la piel, limitadas a la zona afectada y evitando que se vea el rostro u otras partes identificables salvo que sea necesario para el diagnóstico.

Para qué: comparar la evolución de las lesiones en el tiempo y documentar el diagnóstico y la respuesta al tratamiento.

Resguardo: las fotos forman parte de la historia clínica, con el mismo secreto profesional y acceso restringido que el resto de ella. No se publican ni se usan con fines docentes, de investigación o de difusión sin una autorización aparte y por escrito.`,
    alternativas:
      "Puede negarse a que se tomen fotografías o pedir que no se tome alguna en particular, sin que eso afecte su atención. También puede revocar este consentimiento en cualquier momento.",
  },
];

// Cirugía plástica: los tres procedimientos más frecuentes, más el registro
// fotográfico (que en estética se usa siempre, para el antes y el después).
// El profesional completa la zona, el producto y la técnica antes de guardar.
export const PLANTILLAS_ESTETICA: readonly PlantillaConsentimiento[] = [
  {
    id: "toxina-botulinica",
    label: "Toxina botulínica",
    procedimiento: "Aplicación de toxina botulínica",
    riesgosBeneficios: `Qué se hace: se inyecta toxina botulínica en pequeñas dosis en los músculos de la zona acordada, para atenuar las arrugas de expresión. El efecto empieza a notarse entre los 3 y los 10 días y dura en general de 3 a 6 meses, por lo que requiere aplicaciones periódicas para mantenerlo.

Beneficios esperados: suavizar las arrugas dinámicas de la zona tratada. El resultado varía de una persona a otra y no puede garantizarse.

Posibles efectos adversos: dolor, enrojecimiento o pequeños hematomas en los puntos de aplicación; dolor de cabeza; asimetría; y con menor frecuencia caída transitoria del párpado o de la ceja, que se resuelven en semanas. Muy raramente, reacciones alérgicas.

El paciente declara haber informado si está embarazada o amamantando, si tiene alguna enfermedad neuromuscular, la medicación que toma (en especial antibióticos aminoglucósidos y anticoagulantes) y sus alergias. Después de la aplicación no debe masajear la zona ni acostarse durante las primeras 4 horas.`,
    alternativas:
      "No realizar el tratamiento, u otras opciones según la zona: rellenos, tratamientos de la calidad de la piel (peelings, láser) o cirugía.",
  },
  {
    id: "rellenos",
    label: "Rellenos",
    procedimiento: "Aplicación de relleno con ácido hialurónico",
    riesgosBeneficios: `Qué se hace: se inyecta ácido hialurónico en la zona acordada para restituir volumen, mejorar contornos o atenuar surcos, con anestesia tópica o local. El ácido hialurónico se reabsorbe con el tiempo: el efecto dura en general de 6 a 18 meses, según el producto y la zona.

Beneficios esperados: mejorar el volumen, el contorno o los surcos de la zona tratada. El resultado varía de una persona a otra y no puede garantizarse.

Posibles efectos adversos: hinchazón, enrojecimiento, dolor y hematomas durante algunos días; pequeños nódulos o irregularidades; asimetría; reactivación de un herpes labial. Con muy baja frecuencia, infección o inflamación tardía y, excepcionalmente, la obstrucción de un vaso sanguíneo, que puede dañar la piel o, en la zona de los ojos, la visión: ante dolor intenso, cambio de color de la piel o alteraciones de la visión, debe consultar de inmediato. Si fuera necesario, el ácido hialurónico puede disolverse con hialuronidasa.

El paciente declara haber informado si está embarazada o amamantando, sus enfermedades (en especial autoinmunes), la medicación que toma (en especial anticoagulantes y aspirina), sus alergias, sus antecedentes de herpes y los rellenos que se haya aplicado antes.`,
    alternativas:
      "No realizar el tratamiento, u otras opciones según la zona: toxina botulínica, bioestimuladores, tratamientos de la calidad de la piel o cirugía.",
  },
  {
    id: "cirugia-plastica",
    label: "Cirugía",
    procedimiento: "Cirugía plástica",
    riesgosBeneficios: `Procedimiento: [técnica], con [anestesia general / local con sedación], en [institución], con internación de [tiempo].

Beneficios esperados: los conversados en la consulta. El resultado final se aprecia en general después de varios meses, depende también de la cicatrización y los cuidados de cada paciente, y no puede garantizarse un resultado exacto.

Riesgos generales de toda cirugía: dolor, hinchazón y hematomas; sangrado o colección de sangre o líquido (hematoma, seroma) que puede requerir drenaje o una nueva cirugía; infección; dehiscencia o mala cicatrización de la herida; cicatrices hipertróficas o queloides; alteraciones de la sensibilidad; asimetrías o irregularidades que pueden requerir un retoque; trombosis venosa o embolia pulmonar; y los riesgos propios de la anestesia, que explica el anestesiólogo.

Riesgos propios de este procedimiento: [completar].

El paciente declara haber informado sus enfermedades, la medicación que toma (incluidos anticoagulantes, aspirina, anticonceptivos y suplementos), sus alergias, si fuma y sus cirugías previas, y se compromete a seguir las indicaciones pre y posoperatorias (ayuno, suspensión de medicación, faja o corpiño, reposo y controles). Fumar aumenta el riesgo de complicaciones de la cicatrización.`,
    alternativas: "No operarse, u otras opciones conversadas en la consulta (tratamientos no quirúrgicos u otra técnica).",
  },
  {
    id: "registro-fotografico",
    label: "Registro fotográfico",
    procedimiento: "Registro fotográfico antes y después del tratamiento",
    riesgosBeneficios: `Qué se hace: el profesional toma fotografías de la zona a tratar antes del procedimiento y en los controles, con las mismas posiciones, para comparar el resultado. Si la zona es el rostro, las fotos lo muestran.

Para qué: planificar el tratamiento, documentar el estado previo y evaluar el resultado en el tiempo.

Resguardo: las fotos forman parte de la historia clínica, con el mismo secreto profesional y acceso restringido que el resto de ella. No se publican ni se usan con fines docentes, de investigación o de difusión (incluidas las redes sociales) sin una autorización aparte y por escrito.`,
    alternativas:
      "Puede negarse a que se tomen fotografías o pedir que no se tome alguna en particular. También puede revocar este consentimiento en cualquier momento.",
  },
];

// Texto base para kinesiólogos. Los agentes físicos tienen contraindicaciones
// (marcapasos, metal, embarazo, cáncer): el texto le pide al paciente que las
// avise. Lo del dictado, igual que en psicoterapia, tiene que coincidir con
// los términos.
export const PLANTILLAS_KINESIOLOGIA: readonly PlantillaConsentimiento[] = [
  {
    id: "tratamiento-kinesico",
    label: "Tratamiento kinésico",
    procedimiento: "Evaluación y tratamiento kinésico",
    riesgosBeneficios: `Naturaleza del tratamiento: una evaluación inicial (entrevista, examen de la postura, la movilidad, la fuerza y la función, y pruebas según el motivo de consulta) y sesiones periódicas con la frecuencia y la cantidad acordadas o indicadas por el médico que deriva. Puede incluir terapia manual (movilizaciones, masoterapia), ejercicio terapéutico, agentes físicos (calor, frío, electroterapia, ultrasonido, magnetoterapia, láser), vendajes y ejercicios para realizar en el hogar.

Beneficios esperados: disminuir el dolor y recuperar la movilidad, la fuerza y la función, según los objetivos acordados. Los resultados no pueden garantizarse y dependen en parte de la continuidad del tratamiento y de la realización de los ejercicios indicados.

Posibles molestias: dolor muscular o aumento transitorio del dolor después de una sesión, enrojecimiento o irritación de la piel con algunos agentes físicos o vendajes y, con muy baja frecuencia, quemaduras superficiales. El paciente debe avisar si tiene marcapasos u otros implantes, piezas metálicas, si está o puede estar embarazada, o si tiene o tuvo cáncer, porque algunos agentes físicos están contraindicados en esos casos.

Interconsultas: si el profesional lo considera necesario, puede sugerir volver a consultar al médico que deriva u otros estudios, e intercambiar información con él con autorización del paciente.

Registro de las sesiones: el profesional lleva una historia clínica del tratamiento. Para redactar sus notas puede grabar el audio de la sesión, que se envía a un servicio externo de transcripción y no se conserva: solo queda el texto en la historia clínica. Puede pedir que no se grabe en cualquier momento.`,
    alternativas:
      "Puede interrumpir el tratamiento cuando lo desee. Otras alternativas: otro profesional o abordaje, solo ejercicios indicados para el hogar, o no realizarlo, asumiendo que el dolor o la limitación pueden persistir o empeorar.",
  },
];

// Textos base para odontólogos. Igual que el de psicoterapia, son un punto de
// partida que el profesional ajusta al caso antes de guardar.
export const PLANTILLAS_ODONTOLOGIA: readonly PlantillaConsentimiento[] = [
  {
    id: "general",
    label: "Tratamiento general",
    procedimiento: "Tratamiento odontológico con anestesia local",
    riesgosBeneficios: `Tratamiento: prácticas odontológicas de rutina (operatoria, obturaciones, limpieza, tartrectomía y las que surjan del plan de tratamiento acordado), en las que puede ser necesario aplicar anestesia local.

Beneficios esperados: eliminar el dolor o la infección, recuperar la función y la estética de las piezas tratadas y evitar que el problema avance.

Riesgos de la anestesia local: adormecimiento de labios, lengua y mejilla durante algunas horas (evitar morderse y comer hasta que pase), hematoma o dolor en la zona de la punción, palpitaciones o mareo transitorios, y muy raramente reacciones alérgicas o alteraciones de la sensibilidad que pueden durar más tiempo.

Riesgos del tratamiento: sensibilidad posoperatoria al frío o al calor, molestias al masticar los primeros días, y que una caries profunda termine requiriendo un tratamiento de conducto o la extracción de la pieza.

El paciente declara haber informado sus enfermedades, la medicación que toma (en especial anticoagulantes o bifosfonatos), sus alergias y, si corresponde, un posible embarazo.`,
    alternativas:
      "No realizar el tratamiento (con riesgo de que el problema avance), postergarlo, u otras opciones de tratamiento o materiales que se conversaron en la consulta.",
  },
  {
    id: "exodoncia",
    label: "Exodoncia",
    procedimiento: "Exodoncia (extracción dentaria)",
    riesgosBeneficios: `Tratamiento: extracción de la/s pieza/s indicada/s, con anestesia local. Puede requerir separar la pieza en partes, levantar la encía o retirar hueso, y colocar puntos de sutura.

Beneficios esperados: eliminar el foco de dolor o infección y evitar complicaciones en las piezas vecinas.

Riesgos y consecuencias: dolor, inflamación y hematoma durante algunos días; sangrado posoperatorio; alveolitis (infección del alvéolo); fractura de raíces que obligue a dejar un fragmento o a una cirugía mayor; daño a piezas o restauraciones vecinas; limitación para abrir la boca; comunicación con el seno maxilar en piezas superiores; y en piezas inferiores, alteración de la sensibilidad del labio, el mentón o la lengua, por lo general transitoria y excepcionalmente permanente.

Después de la extracción queda un espacio que puede requerir una prótesis o un implante para no perder función ni que se muevan las otras piezas.

El paciente declara haber informado sus enfermedades, la medicación que toma (en especial anticoagulantes o bifosfonatos), sus alergias y, si corresponde, un posible embarazo, y se compromete a seguir las indicaciones posoperatorias.`,
    alternativas:
      "Conservar la pieza con otro tratamiento cuando sea posible (tratamiento de conducto, restauración), postergar la extracción con controles, o no realizarla, asumiendo el riesgo de dolor e infección.",
  },
  {
    id: "endodoncia",
    label: "Endodoncia",
    procedimiento: "Endodoncia (tratamiento de conducto)",
    riesgosBeneficios: `Tratamiento: con anestesia local, se retira la pulpa (nervio) de la pieza, se limpian y desinfectan los conductos y se los rellena. Puede llevar más de una sesión y requiere radiografías de control.

Beneficios esperados: eliminar el dolor y la infección conservando la pieza en boca.

Riesgos y consecuencias: dolor o inflamación los días posteriores; fractura de un instrumento dentro del conducto; perforación de la raíz; conductos calcificados o curvos que impidan completar el tratamiento; persistencia de la infección que requiera retratamiento, una cirugía o la extracción. La pieza tratada queda más frágil y en general necesita una restauración definitiva o una corona para no fracturarse.

El éxito del tratamiento es alto pero no puede garantizarse.`,
    alternativas:
      "Extracción de la pieza (con la posterior colocación de una prótesis o un implante si se quiere reponer), o no realizar el tratamiento, con riesgo de dolor, absceso y pérdida de la pieza.",
  },
  {
    id: "implante",
    label: "Implantes",
    procedimiento: "Colocación de implante/s dental/es",
    riesgosBeneficios: `Tratamiento: cirugía con anestesia local para colocar uno o más implantes de titanio en el hueso, que después de un período de integración (habitualmente de 3 a 6 meses) reciben la prótesis. Puede requerir injerto de hueso o una segunda cirugía.

Beneficios esperados: reponer las piezas perdidas con una prótesis fija, recuperando la masticación y la estética sin desgastar las piezas vecinas.

Riesgos y consecuencias: dolor, inflamación y hematoma los primeros días; sangrado; infección; que el implante no se integre al hueso y deba retirarse; daño a estructuras vecinas (nervio dentario, seno maxilar, raíces), con alteración de la sensibilidad por lo general transitoria; y a largo plazo, inflamación o pérdida de hueso alrededor del implante (periimplantitis).

Fumar, la diabetes no controlada, los bifosfonatos y una mala higiene aumentan el riesgo de fracaso. El resultado depende también de los controles periódicos y del cuidado del paciente.`,
    alternativas:
      "Prótesis fija sobre piezas vecinas (puente), prótesis removible, o no reponer las piezas perdidas.",
  },
];

// Plantillas que se ofrecen en el diálogo de nuevo consentimiento.
export function plantillasConsentimiento(grupo: GrupoEspecialidad): readonly PlantillaConsentimiento[] {
  if (grupo === "PSICOLOGIA") return PLANTILLAS_PSICOLOGIA;
  if (grupo === "ODONTOLOGICA") return PLANTILLAS_ODONTOLOGIA;
  if (grupo === "FONOAUDIOLOGIA") return PLANTILLAS_FONOAUDIOLOGIA;
  if (grupo === "KINESIOLOGIA") return PLANTILLAS_KINESIOLOGIA;
  if (grupo === "PSIQUIATRICA") return PLANTILLAS_PSIQUIATRIA;
  if (grupo === "DERMATOLOGICA") return PLANTILLAS_DERMATOLOGIA;
  if (grupo === "ESTETICA") return PLANTILLAS_ESTETICA;
  return [];
}
