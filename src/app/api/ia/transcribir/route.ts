import { NextRequest, NextResponse } from "next/server";
import { CODIGO_TOPE_IA, requirePremiumDoctor } from "@/lib/ia-auth";
import { costoDictadoMaximoUsd, costoDictadoUsd } from "@/lib/ia-costos";
import { confirmarUsoIA, liberarUsoIA, mensajeTopeIA, reservarUsoIA } from "@/lib/ia-tope";
import { grupoEspecialidad, type GrupoEspecialidad } from "@/lib/especialidad";
import { VOCABULARIO_DICTADO } from "@/lib/ia-especialidad";

export const maxDuration = 60;

const GROQ_TRANSCRIPTIONS_URL = "https://api.groq.com/openai/v1/audio/transcriptions";

// Vercel corta el body de una función en 4,5 MB; el cliente graba a ~24 kbps y
// sube la grabación en segmentos de hasta 10 minutos (≈1,8 MB cada uno, aunque
// un psicólogo dicte una hora entera), así que esto es solo un tope de
// seguridad.
const MAX_AUDIO_BYTES = 4 * 1024 * 1024;

// Whisper toma el `prompt` como si fuera transcripción previa, sesgando el
// vocabulario: este fragmento clínico mejoró los términos médicos en las
// pruebas del viejo transcriptor local (whisper.cpp, ya retirado).
const PROMPT_CLINICO =
  "Evolución clínica en español. Antecedentes: hipertensión arterial, diabetes tipo 2, dislipemia, hipotiroidismo. Medicación habitual: enalapril, losartán, atorvastatina, metformina, paracetamol, ibuprofeno, amoxicilina, omeprazol, levotiroxina. El paciente refiere dolor, fiebre, cefalea y mareos. Se indica tratamiento y control en una semana.";

// Para psicólogos: vocabulario de sesión en vez de fármacos.
const PROMPT_PSICOLOGIA =
  "Sesión de psicoterapia en español. El consultante refiere ansiedad, angustia, ataques de pánico, insomnio y dificultades en el vínculo con su pareja y su familia. Se trabaja el duelo, la autoestima y los pensamientos intrusivos. Se mantiene el encuadre, se acuerdan tareas y se pauta la próxima sesión.";

// Para odontólogos: piezas en notación FDI, caras y prácticas del nomenclador.
const PROMPT_ODONTOLOGIA =
  "Consulta odontológica en español. Pieza 3.6 con caries en cara oclusal y distal, se realiza obturación con composite. Pieza 1.1 con fractura de cara vestibular y mesial. Pieza 4.6 con tratamiento de conducto, se indica corona. Exodoncia de la pieza 3.8. Tartrectomía y topicación con flúor. Periodontitis, gingivitis, bolsa periodontal, movilidad dentaria. Anestesia local, implante, amalgama, radiografía periapical y panorámica. Cara palatina, lingual, vestibular, mesial, distal, oclusal.";

// Para fonoaudiólogos: trastornos de lenguaje, habla, voz, audición y
// deglución, con los nombres de las pruebas más usadas.
const PROMPT_FONOAUDIOLOGIA =
  "Sesión de fonoaudiología en español. Paciente con dislalia, sustituye el fonema /r/ por /l/ y omite /s/ en sílabas trabadas. Retraso simple del lenguaje, trastorno específico del lenguaje, TEA, tartamudez, disfemia, disfonía, nódulos vocales, disfagia, deglución atípica, respiración bucal, praxias linguales y labiales, conciencia fonológica, lectoescritura, dislexia. Audiometría tonal, logoaudiometría, impedanciometría, otoemisiones acústicas, hipoacusia neurosensorial, audífonos, implante coclear. Se indican ejercicios para el hogar.";

// Para pediatras: el relato es de los padres, la medicación va por peso y se
// habla de percentiles, vacunas y desarrollo.
const PROMPT_PEDIATRIA =
  "Consulta pediátrica en español. La mamá refiere fiebre de 38,5 grados desde hace dos días, tos, rinorrea, vómitos y diarrea. Come poco pero toma líquidos y orina bien. Peso 12,4 kilos, talla 86 centímetros, perímetro cefálico 47, percentil 50. Bronquiolitis, otitis media aguda, faringoamigdalitis, broncoespasmo, gastroenteritis, deshidratación, convulsión febril. Calendario de vacunas completo. Pautas madurativas acordes. Se indica ibuprofeno 10 miligramos por kilo cada 8 horas, amoxicilina 80 miligramos por kilo por día, salbutamol, nebulizaciones y control en 48 horas.";

// Para ginecólogos y obstetras: fórmula obstétrica, controles y estudios.
const PROMPT_GINECOLOGIA =
  "Consulta ginecológica en español. Fecha de última menstruación 3 de marzo, ciclos de 28 por 5 días. Gestas 2, partos 1, cesáreas 1, abortos 0. Embarazo de 24 semanas, altura uterina 23 centímetros, latidos cardíacos fetales positivos, movimientos fetales presentes, tensión arterial 110/70. Flujo, dismenorrea, metrorragia, amenorrea, endometriosis, mioma, quiste de ovario, síndrome de ovario poliquístico, menopausia. PAP y colposcopía normales, HPV, ecografía transvaginal, mamografía BI-RADS 2. Anticonceptivos orales, DIU, implante subdérmico, ácido fólico, sulfato ferroso.";

// Para psiquiatras: examen psíquico y psicofármacos.
const PROMPT_PSIQUIATRIA =
  "Consulta psiquiátrica en español. Paciente lúcido, orientado en tiempo y espacio, hipoprosexia, humor depresivo, afecto congruente, ideas de muerte sin ideación suicida estructurada, sin alteraciones sensoperceptivas, insomnio de conciliación, hiporexia, juicio conservado, con conciencia de enfermedad. Trastorno depresivo mayor, trastorno bipolar, trastorno de ansiedad generalizada, esquizofrenia, TOC, TDAH, ataques de pánico. Sertralina 50 miligramos, escitalopram, fluoxetina, venlafaxina, quetiapina, olanzapina, risperidona, aripiprazol, litio, litemia, ácido valproico, lamotrigina, clonazepam, alprazolam, lorazepam, metilfenidato. Se ajusta la dosis y se pauta control en 15 días.";

// Para nutricionistas: antropometría, anamnesis alimentaria y planes.
const PROMPT_NUTRICION =
  "Consulta de nutrición en español. Peso actual 82,4 kilos, talla 1,65, IMC 30,3, circunferencia de cintura 98 centímetros. Realiza cuatro comidas, saltea el desayuno, picotea a la tarde, consume gaseosas y ultraprocesados, poca fruta y verdura, dos litros de agua. Recordatorio de 24 horas: mate con galletitas, milanesa con puré, yogur, fideos. Sedentarismo, camina 30 minutos tres veces por semana. Celiaquía, dieta sin TACC, intolerancia a la lactosa, resistencia a la insulina, hígado graso, dislipemia. Plan hipocalórico de 1500 kilocalorías, plato saludable, proteínas, hidratos de carbono, grasas, fibra, porciones. Control en 15 días.";

// Oftalmología, ORL y dermatología: vocabulario de cada examen de órgano.
const PROMPT_OFTALMOLOGIA =
  "Consulta oftalmológica en español. Agudeza visual sin corrección ojo derecho 5/10, ojo izquierdo 8/10, con corrección 10/10 en ambos ojos. Refracción: esfera menos 1,50, cilindro menos 0,75 a 180 grados. Presión intraocular 16 y 18 milímetros de mercurio. Biomicroscopía: córnea transparente, cámara anterior formada, cristalino con catarata nuclear. Fondo de ojo: papila con excavación 0,4, mácula sin alteraciones, retinopatía diabética no proliferativa. Glaucoma, conjuntivitis, ojo seco, blefaritis, chalazión, pterigión, desprendimiento de retina, degeneración macular. Campo visual, OCT, topografía corneal. Timolol, latanoprost, lágrimas artificiales, tobramicina, dexametasona.";

const PROMPT_ORL =
  "Consulta otorrinolaringológica en español. Otoscopía: conducto auditivo permeable, membrana timpánica íntegra y nacarada, tapón de cerumen, otitis media aguda, otitis externa, perforación timpánica. Weber lateralizado a la derecha, Rinne positivo. Hipoacusia neurosensorial, acúfenos, vértigo posicional paroxístico benigno, maniobra de Epley, nistagmo. Rinoscopía: desviación septal, hipertrofia de cornetes, pólipos nasales, rinosinusitis. Orofaringe: amígdalas grado 3, faringoamigdalitis. Laringoscopía: nódulos en cuerdas vocales, disfonía. Audiometría, impedanciometría, fibroscopía. Amoxicilina clavulánico, mometasona nasal, betahistina.";

const PROMPT_DERMATOLOGIA =
  "Consulta dermatológica en español. Fototipo III. Placa eritematoescamosa en codos y rodillas, pápulas, pústulas, comedones, máculas hiperpigmentadas, nevo melanocítico, lesión asimétrica de bordes irregulares. Dermatoscopía con retículo pigmentado atípico. Psoriasis, dermatitis atópica, dermatitis seborreica, acné, rosácea, melasma, vitiligo, onicomicosis, carcinoma basocelular, queratosis actínica, melanoma. Biopsia, crioterapia, isotretinoína, clobetasol, tacrolimus, doxiciclina, terbinafina, protector solar FPS 50.";

// Aparato locomotor y oncología.
const PROMPT_LOCOMOTOR =
  "Consulta de traumatología en español. Dolor de rodilla derecha de tres semanas tras un esguince jugando al fútbol, EVA 7 sobre 10, derrame articular, Lachman positivo, McMurray positivo, flexión 110 grados, extensión completa, fuerza 4 sobre 5. Lumbalgia mecánica con irradiación a miembro inferior izquierdo, Lasègue positivo a 45 grados. Tendinitis del manguito rotador, maniobra de Jobe, epicondilitis, síndrome del túnel carpiano, Phalen y Tinel. Artritis reumatoidea, 6 articulaciones dolorosas y 4 tumefactas, rigidez matinal de una hora, metotrexato. Radiografía, resonancia, ecografía. Ibuprofeno, diclofenac, kinesiología, infiltración con corticoides, inmovilización.";

// Kinesiología: evaluación kinésica, técnicas y agentes físicos.
const PROMPT_KINESIOLOGIA =
  "Sesión de kinesiología en español. Paciente derivado por gonalgia derecha, postoperatorio de plástica de ligamento cruzado anterior. EVA 4 sobre 10, flexión de rodilla 95 grados, extensión menos 5, fuerza de cuádriceps 3 más sobre 5 en la escala de Daniels, edema leve, marcha con muletas. Lumbalgia, cervicalgia, tendinopatía del supraespinoso, esguince de tobillo, epicondilitis, fascitis plantar, ACV con hemiparesia, espasticidad Ashworth 2, Parkinson. Terapia manual, movilización, elongación, ejercicios isométricos y de propiocepción, fortalecimiento, reeducación de la marcha, vendaje neuromuscular. Magnetoterapia, ultrasonido, TENS, electroestimulación, láser, crioterapia, fisioterapia. Kinesiología respiratoria: drenaje bronquial, incentivador, saturación 95 por ciento. Escala de Oswestry, Barthel, test de Berg, Timed Up and Go. Ejercicios para el hogar.";

const PROMPT_ONCOLOGIA =
  "Consulta de oncología en español. Carcinoma ductal infiltrante de mama, estadio IIA, T2 N0 M0, receptores hormonales positivos, HER2 negativo. Ciclo 3 de quimioterapia esquema AC, doxorrubicina y ciclofosfamida, luego paclitaxel semanal. ECOG 1. Neutropenia febril, mucositis, náuseas, neuropatía periférica. Hemoglobina 10,2, plaquetas 145.000, leucocitos 3.200, neutrófilos 1.500. Linfoma, leucemia, mieloma, adenocarcinoma de colon, cáncer de pulmón. Radioterapia, inmunoterapia, pembrolizumab, filgrastim, ondansetrón, dexametasona, morfina. Cuidados paliativos.";

// Geriatría: valoración geriátrica integral, escalas y polifarmacia.
const PROMPT_GERIATRIA =
  "Consulta de geriatría en español. Valoración geriátrica integral, índice de Barthel 75, Lawton, minimental 22, deterioro cognitivo, demencia, delirium, caídas, fragilidad, sarcopenia, polifarmacia, desprescripción, incontinencia, úlceras por presión. Escala de depresión geriátrica de Yesavage. Donepecilo, memantina, quetiapina, vitamina D, calcio.";

// Neumonología: espirometría, escalas, tabaquismo, inhaladores y soportes.
const PROMPT_NEUMONOLOGIA =
  "Consulta de neumonología en español. Saturación 94 por ciento, espirometría con VEF1 62 por ciento del predicho, CVF 80 por ciento, relación VEF1 sobre CVF 0,65, prueba broncodilatadora positiva. Disnea mMRC 2, CAT 18, ACT 19. Tabaquismo de 30 paquetes año. EPOC GOLD, asma, bronquiectasias, fibrosis pulmonar, nódulo pulmonar, apnea del sueño, polisomnografía, CPAP. Tomografía de tórax, test de marcha de 6 minutos. Salbutamol, budesonida formoterol, tiotropio, montelukast, prednisona, oxigenoterapia domiciliaria.";

// Neurología: examen neurológico, escalas, estudios y fármacos.
const PROMPT_NEUROLOGIA =
  "Consulta de neurología en español. Paciente lúcido, orientado, MoCA 24 sobre 30. Pares craneales sin alteraciones, paresia facial central. Hemiparesia braquiocrural izquierda, fuerza 4 sobre 5, hiperreflexia, Babinski positivo, hipoestesia, dismetría, Romberg, marcha atáxica, temblor de reposo, bradicinesia, rigidez en rueda dentada. ACV isquémico, AIT, NIHSS 4, Rankin 2. Epilepsia focal, crisis tónico-clónicas, migraña con aura, cefalea tensional, esclerosis múltiple, EDSS 3,5, enfermedad de Parkinson, polineuropatía, demencia. Resonancia de encéfalo, electroencefalograma, electromiograma, Doppler de vasos de cuello, punción lumbar. Levetiracetam, lamotrigina, valproato, carbamazepina, topiramato, amitriptilina, levodopa, pramipexol, pregabalina, gabapentina, donepecilo, toxina botulínica, erenumab.";

// Urología: próstata, litiasis, examen urológico, estudios y fármacos.
const PROMPT_UROLOGIA =
  "Consulta de urología en español. Hiperplasia prostática benigna, PSA 4,2, PSA libre, volumen prostático 45 gramos, tacto rectal con próstata grado 2, adenomatosa, sin nódulos. IPSS 18, nocturia, chorro débil, urgencia, residuo postmiccional 80 mililitros, uroflujometría con Qmax 9. Puño-percusión positiva, litiasis renal, cálculo de 6 milímetros en uréter distal, cólico renal, hidronefrosis. Infección urinaria, urocultivo, hematuria. Varicocele, hidrocele, fimosis, Peyronie. Incontinencia de esfuerzo, vejiga hiperactiva. Ecografía renal y vesical, biopsia prostática, resonancia multiparamétrica PI-RADS, cistoscopía, RTU de próstata, litotricia. Tamsulosina, silodosina, dutasterida, finasteride, solifenacina, mirabegrón, tadalafil, nitrofurantoína, fosfomicina.";

// Cirugía plástica: procedimientos, productos e implantes.
const PROMPT_ESTETICA =
  "Consulta de cirugía plástica en español. Toxina botulínica 20 unidades en glabela, 12 unidades en frente, patas de gallo. Ácido hialurónico 1 mililitro en labios, surcos nasogenianos, ojeras, lote y vencimiento. Hialuronidasa. Bioestimuladores, hidroxiapatita de calcio, ácido poliláctico, hilos tensores, peeling, láser fraccionado, mesoterapia. Mamoplastia de aumento con implantes redondos de 325 centímetros cúbicos, plano submuscular, ptosis grado 2 de Regnault, mastopexia, mamoplastia de reducción. Abdominoplastia, diástasis de rectos, liposucción, lipoescultura, lipotransferencia. Blefaroplastia, rinoplastia, ritidectomía, otoplastia. Cicatriz hipertrófica, queloide, seroma, hematoma, dehiscencia, drenaje, faja. Fototipo III, Glogau 2.";

const PROMPT_POR_GRUPO: Record<GrupoEspecialidad, string> = {
  NEUROLOGICA: PROMPT_NEUROLOGIA,
  UROLOGICA: PROMPT_UROLOGIA,
  ESTETICA: PROMPT_ESTETICA,
  RESPIRATORIA: PROMPT_NEUMONOLOGIA,
  GERIATRICA: PROMPT_GERIATRIA,
  LOCOMOTOR: PROMPT_LOCOMOTOR,
  ONCOLOGICA: PROMPT_ONCOLOGIA,
  OFTALMOLOGICA: PROMPT_OFTALMOLOGIA,
  ORL: PROMPT_ORL,
  DERMATOLOGICA: PROMPT_DERMATOLOGIA,
  NUTRICION: PROMPT_NUTRICION,
  PSIQUIATRICA: PROMPT_PSIQUIATRIA,
  GINECOLOGICA: PROMPT_GINECOLOGIA,
  MEDICA: PROMPT_CLINICO,
  PEDIATRICA: PROMPT_PEDIATRIA,
  ODONTOLOGICA: PROMPT_ODONTOLOGIA,
  PSICOLOGIA: PROMPT_PSICOLOGIA,
  FONOAUDIOLOGIA: PROMPT_FONOAUDIOLOGIA,
  KINESIOLOGIA: PROMPT_KINESIOLOGIA,
};

export async function POST(request: NextRequest) {
  const { user, response } = await requirePremiumDoctor();
  if (response) return response;

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    console.error("[ia/transcribir] Falta GROQ_API_KEY");
    return NextResponse.json({ error: "El dictado no está configurado." }, { status: 503 });
  }

  const form = await request.formData().catch(() => null);
  const audio = form?.get("audio");
  if (!(audio instanceof Blob) || audio.size === 0) {
    return NextResponse.json({ error: "No se recibió audio." }, { status: 400 });
  }
  if (audio.size > MAX_AUDIO_BYTES) {
    return NextResponse.json({ error: "La grabación es demasiado larga." }, { status: 413 });
  }

  const nombre = audio.type.includes("mp4") ? "dictado.mp4" : "dictado.webm";
  const groqForm = new FormData();
  groqForm.append("file", audio, nombre);
  groqForm.append("model", "whisper-large-v3-turbo");
  groqForm.append("language", "es");
  // verbose_json suma `duration` (segundos de audio), que se registra para
  // el reporte de costos del panel admin.
  groqForm.append("response_format", "verbose_json");
  groqForm.append("temperature", "0");
  // Dentro del grupo médico, el vocabulario de la especialidad (si lo hay).
  const grupo = grupoEspecialidad(user.especialidad);
  const vocabulario = grupo === "MEDICA" && user.especialidad ? VOCABULARIO_DICTADO[user.especialidad] : undefined;
  groqForm.append("prompt", vocabulario ?? PROMPT_POR_GRUPO[grupo]);

  // Se reserva el costo máximo antes de llamar (ver src/lib/ia-tope.ts): un
  // pedido simultáneo ya lo ve y no puede pasar el tope junto con este.
  const reservaId = await reservarUsoIA(user, "DICTADO", costoDictadoMaximoUsd(audio.size));
  if (!reservaId) {
    return NextResponse.json({ error: mensajeTopeIA(), code: CODIGO_TOPE_IA }, { status: 429 });
  }

  try {
    const groqResponse = await fetch(GROQ_TRANSCRIPTIONS_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: groqForm,
    });
    if (!groqResponse.ok) {
      // Groq no factura un pedido que rechazó.
      await liberarUsoIA(reservaId);
      console.error(
        "[ia/transcribir] Groq respondió",
        groqResponse.status,
        await groqResponse.text().catch(() => "")
      );
      return NextResponse.json({ error: "No se pudo transcribir el audio." }, { status: 502 });
    }
    const data = (await groqResponse.json()) as { text?: string; duration?: number };
    const segundosAudio = Math.round(data.duration ?? 0);
    await confirmarUsoIA(reservaId, { segundosAudio, costoUsd: costoDictadoUsd(segundosAudio) });
    return NextResponse.json({ texto: (data.text ?? "").trim() });
  } catch (error) {
    await liberarUsoIA(reservaId);
    console.error("[ia/transcribir] Error llamando a Groq", error);
    return NextResponse.json({ error: "No se pudo transcribir el audio." }, { status: 502 });
  }
}
