import type { GrupoEspecialidad } from "@/lib/especialidad";
import type { PatientFormValues } from "./types";

// Exámenes de órgano que reemplazan al examen físico general en las
// especialidades que examinan un solo órgano (oftalmología, ORL,
// dermatología). Los exámenes estético, neurológico y urológico van además del físico
// (ver usaExamenFisico()). Una misma pestaña (ExamenEspecialidadTab) y una misma
// sección de la copia de la historia clínica los dibujan a partir de esta
// configuración.

type CampoTexto = {
  [K in keyof PatientFormValues]: PatientFormValues[K] extends string ? K : never;
}[keyof PatientFormValues];

// Un dato que se mide en los dos lados (ojo u oído derecho e izquierdo).
export type FilaBilateral = {
  label: string;
  ayuda?: string;
  derecho: CampoTexto;
  izquierdo: CampoTexto;
  // Texto largo (biomicroscopía, fondo de ojo) en vez de un valor corto.
  largo?: boolean;
};

export type CampoExamen = {
  label: string;
  ayuda?: string;
  campo: CampoTexto;
  largo?: boolean;
  // Texto largo que ocupa una sola columna (de a dos por fila) en vez del
  // ancho completo.
  mitad?: boolean;
};

export type SeccionExamen = {
  titulo: string;
  // Rótulos de las dos columnas de las filas bilaterales.
  lados?: [string, string];
  bilaterales?: FilaBilateral[];
  campos?: CampoExamen[];
};

export type ExamenEspecialidad = {
  // Nombre de la pestaña y de la sección en la copia de la historia clínica.
  titulo: string;
  secciones: SeccionExamen[];
  // Suma al final las fotos de la consulta inicial (dermatología).
  fotos?: boolean;
};

const OFTALMOLOGIA: ExamenEspecialidad = {
  titulo: "Examen oftalmológico",
  secciones: [
    {
      titulo: "Agudeza visual y refracción",
      lados: ["OD", "OI"],
      bilaterales: [
        { label: "AV sin corrección", ayuda: "Ej. 10/10 o 20/20", derecho: "ofAvScOd", izquierdo: "ofAvScOi" },
        { label: "AV con corrección", derecho: "ofAvCcOd", izquierdo: "ofAvCcOi" },
        { label: "Refracción", ayuda: "Esfera, cilindro y eje", derecho: "ofRefraccionOd", izquierdo: "ofRefraccionOi" },
        { label: "Presión intraocular", ayuda: "En mmHg", derecho: "ofPioOd", izquierdo: "ofPioOi" },
      ],
    },
    {
      titulo: "Biomicroscopía y fondo de ojo",
      lados: ["OD", "OI"],
      bilaterales: [
        {
          label: "Biomicroscopía",
          ayuda: "Párpados, conjuntiva, córnea, cámara anterior, iris y cristalino",
          derecho: "ofBiomicroscopiaOd",
          izquierdo: "ofBiomicroscopiaOi",
          largo: true,
        },
        {
          label: "Fondo de ojo",
          ayuda: "Papila (excavación), mácula, vasos y periferia",
          derecho: "ofFondoOjoOd",
          izquierdo: "ofFondoOjoOi",
          largo: true,
        },
      ],
    },
    {
      titulo: "Motilidad y pupilas",
      campos: [
        { label: "Motilidad ocular", ayuda: "Versiones, ducciones, cover test", campo: "ofMotilidad" },
        { label: "Pupilas", ayuda: "Tamaño, reflejos fotomotor y consensual, DPAR", campo: "ofPupilas" },
      ],
    },
  ],
};

const ORL: ExamenEspecialidad = {
  titulo: "Examen otorrinolaringológico",
  secciones: [
    {
      titulo: "Oídos",
      lados: ["OD", "OI"],
      bilaterales: [
        {
          label: "Otoscopía",
          ayuda: "Conducto, membrana timpánica, cerumen",
          derecho: "orlOtoscopiaOd",
          izquierdo: "orlOtoscopiaOi",
          largo: true,
        },
      ],
      campos: [
        { label: "Acumetría", ayuda: "Weber y Rinne", campo: "orlAcumetria" },
        {
          label: "Audiometría",
          ayuda: "Tipo y grado de hipoacusia, umbrales, logoaudiometría",
          campo: "orlAudiometria",
          largo: true,
          mitad: true,
        },
        {
          label: "Equilibrio",
          ayuda: "Nistagmo, Romberg, pruebas vestibulares",
          campo: "orlVestibular",
          largo: true,
          mitad: true,
        },
      ],
    },
    {
      titulo: "Nariz, boca, laringe y cuello",
      campos: [
        { label: "Rinoscopía", ayuda: "Tabique, cornetes, mucosa, secreciones", campo: "orlRinoscopia", largo: true },
        { label: "Orofaringe", ayuda: "Amígdalas (grado), paladar, úvula", campo: "orlOrofaringe", largo: true },
        { label: "Laringoscopía", ayuda: "Cuerdas vocales: movilidad, lesiones, cierre glótico", campo: "orlLaringoscopia", largo: true },
        { label: "Cuello", ayuda: "Adenopatías, tiroides, masas", campo: "orlCuello", largo: true },
      ],
    },
  ],
};

const DERMATOLOGIA: ExamenEspecialidad = {
  titulo: "Examen dermatológico",
  fotos: true,
  secciones: [
    {
      titulo: "Lesiones",
      campos: [
        { label: "Fototipo", ayuda: "I a VI (Fitzpatrick)", campo: "dermFototipo" },
        {
          label: "Lesión elemental",
          ayuda: "Mácula, pápula, placa, nódulo, vesícula, pústula, costra, úlcera...",
          campo: "dermLesiones",
        },
        { label: "Localización y distribución", ayuda: "Zonas afectadas; simétrica, localizada o generalizada", campo: "dermLocalizacion", largo: true },
        { label: "Descripción", ayuda: "Color, tamaño, forma, bordes, superficie, número", campo: "dermDescripcion", largo: true },
        { label: "Dermatoscopía", ayuda: "Patrón y estructuras (regla ABCD si es un nevo)", campo: "dermDermatoscopia", largo: true },
      ],
    },
    {
      titulo: "Anexos y mucosas",
      campos: [
        { label: "Faneras", ayuda: "Pelo y uñas", campo: "dermFaneras", largo: true },
        { label: "Mucosas", campo: "dermMucosas", largo: true },
      ],
    },
  ],
};

// Cirugía plástica: a diferencia de los exámenes de órgano, se suma al examen
// físico general (signos vitales, peso y talla para el prequirúrgico). El
// fototipo es la misma columna que en dermatología.
const ESTETICA: ExamenEspecialidad = {
  titulo: "Examen estético",
  fotos: true,
  secciones: [
    {
      titulo: "Evaluación",
      campos: [
        { label: "Zona a tratar", ayuda: "Ej. tercio superior facial, mamas, abdomen", campo: "estZona" },
        { label: "Fototipo", ayuda: "I a VI (Fitzpatrick)", campo: "dermFototipo" },
        {
          label: "Calidad de la piel",
          ayuda: "Envejecimiento (Glogau I a IV), arrugas dinámicas o estáticas, flaccidez, manchas, elasticidad",
          campo: "estPiel",
          largo: true,
        },
        {
          label: "Análisis facial",
          ayuda: "Simetría, proporciones y tercios, pérdida de volumen, surcos, perfil",
          campo: "estFacial",
          largo: true,
          mitad: true,
        },
        {
          label: "Contorno corporal y mamas",
          ayuda: "Exceso de piel o grasa, diástasis, celulitis; mamas: volumen, ptosis (Regnault), asimetría",
          campo: "estCorporal",
          largo: true,
          mitad: true,
        },
        {
          label: "Cicatrices",
          ayuda: "Previas o a tratar: ubicación, tamaño, si son hipertróficas o queloides",
          campo: "estCicatrices",
          largo: true,
        },
      ],
    },
    {
      titulo: "Expectativas y plan",
      campos: [
        {
          label: "Expectativas del paciente",
          ayuda: "Qué espera lograr, si es realista y qué se le explicó que puede y no puede lograrse",
          campo: "estExpectativas",
          largo: true,
          mitad: true,
        },
        {
          label: "Procedimiento propuesto",
          ayuda: "Técnica, implante o producto, anestesia y etapas",
          campo: "estPlan",
          largo: true,
          mitad: true,
        },
      ],
    },
  ],
};

// Neurología: como el estético, se suma al examen físico general (signos
// vitales, cardiovascular). Motor, reflejos y sensibilidad van por lado (D/I): la
// asimetría es lo que localiza la lesión.
const NEUROLOGIA: ExamenEspecialidad = {
  titulo: "Examen neurológico",
  secciones: [
    {
      titulo: "Conciencia y funciones superiores",
      campos: [
        {
          label: "Conciencia y orientación",
          ayuda: "Lúcido, orientado en tiempo, espacio y persona; Glasgow si corresponde",
          campo: "neuConciencia",
        },
        {
          label: "Funciones cognitivas",
          ayuda: "Memoria, atención, praxias, gnosias; MMSE o MoCA con el puntaje",
          campo: "neuCognitivo",
          largo: true,
          mitad: true,
        },
        {
          label: "Lenguaje y habla",
          ayuda: "Afasia (fluencia, comprensión, repetición, nominación), disartria",
          campo: "neuLenguaje",
          largo: true,
          mitad: true,
        },
      ],
    },
    {
      titulo: "Pares craneales",
      campos: [
        {
          label: "Pares craneales",
          ayuda:
            "Campos visuales, fondo de ojo, pupilas, motilidad ocular, sensibilidad y motilidad facial, audición, pares bajos",
          campo: "neuParesCraneales",
          largo: true,
        },
      ],
    },
    {
      titulo: "Motor, reflejos y sensibilidad",
      bilaterales: [
        { label: "Fuerza", ayuda: "Escala 0 a 5 por segmento (ej. MS 5/5, MI 4/5)", derecho: "neuFuerzaDer", izquierdo: "neuFuerzaIzq" },
        { label: "Tono", ayuda: "Normal, espástico, rígido, hipotónico", derecho: "neuTonoDer", izquierdo: "neuTonoIzq" },
        {
          label: "Reflejos osteotendinosos",
          ayuda: "0 a 4+ (bicipital, rotuliano, aquiliano), clonus",
          derecho: "neuReflejosDer",
          izquierdo: "neuReflejosIzq",
        },
        { label: "Respuesta plantar", ayuda: "Flexora o extensora (Babinski)", derecho: "neuPlantarDer", izquierdo: "neuPlantarIzq" },
        {
          label: "Sensibilidad",
          ayuda: "Táctil, dolorosa, vibratoria y propioceptiva; territorio o nivel sensitivo",
          derecho: "neuSensibilidadDer",
          izquierdo: "neuSensibilidadIzq",
          largo: true,
        },
      ],
      campos: [
        {
          label: "Trofismo y movimientos anormales",
          ayuda: "Atrofias, fasciculaciones, temblor (de reposo o de acción), bradicinesia, distonía, corea",
          campo: "neuMovimientos",
          largo: true,
        },
      ],
    },
    {
      titulo: "Coordinación, marcha y signos meníngeos",
      campos: [
        {
          label: "Coordinación",
          ayuda: "Dedo-nariz, talón-rodilla, diadococinesia, Romberg",
          campo: "neuCoordinacion",
          largo: true,
          mitad: true,
        },
        {
          label: "Marcha",
          ayuda: "Patrón (parética, atáxica, parkinsoniana), en tándem, ayudas técnicas",
          campo: "neuMarcha",
          largo: true,
          mitad: true,
        },
        { label: "Signos meníngeos", ayuda: "Rigidez de nuca, Kernig, Brudzinski", campo: "neuMeningeos" },
        { label: "Escalas", ayuda: "Ej. NIHSS, EDSS, UPDRS, Rankin modificado (con el puntaje)", campo: "neuEscalas" },
      ],
    },
  ],
};

const LOCOMOTOR: ExamenEspecialidad = {
  titulo: "Examen osteoarticular",
  secciones: [
    {
      titulo: "Dolor",
      campos: [
        { label: "Escala de dolor (EVA)", ayuda: "De 0 (sin dolor) a 10 (el peor imaginable)", campo: "locEva" },
        { label: "Región", ayuda: "Ej. rodilla derecha, columna lumbar", campo: "locRegion" },
        {
          label: "Características del dolor",
          ayuda: "Mecánico o inflamatorio, irradiación, horario, rigidez matinal",
          campo: "locDolor",
          largo: true,
        },
      ],
    },
    {
      titulo: "Examen de la región",
      campos: [
        { label: "Inspección", ayuda: "Tumefacción, deformidad, atrofia, eritema", campo: "locInspeccion", largo: true, mitad: true },
        { label: "Palpación", ayuda: "Puntos dolorosos, derrame, crepitación", campo: "locPalpacion", largo: true, mitad: true },
        { label: "Movilidad", ayuda: "Rango articular activo y pasivo (grados)", campo: "locMovilidad", largo: true, mitad: true },
        { label: "Fuerza muscular", ayuda: "Escala 0 a 5 por grupo muscular", campo: "locFuerza", largo: true, mitad: true },
        {
          label: "Maniobras y pruebas especiales",
          ayuda: "Ej. Lachman, McMurray, Phalen, Lasègue, Jobe",
          campo: "locManiobras",
          largo: true,
        },
        { label: "Neurovascular distal", ayuda: "Pulsos, sensibilidad, reflejos", campo: "locNeurovascular", largo: true },
      ],
    },
    {
      titulo: "Funcionalidad",
      campos: [
        { label: "Marcha", ayuda: "Normal, claudicante, con asistencia", campo: "locMarcha" },
        { label: "Escala funcional", ayuda: "Ej. Barthel, HAQ, Oswestry (con el puntaje)", campo: "locFuncional" },
        {
          label: "Recuento articular",
          ayuda: "Articulaciones dolorosas y tumefactas (reumatología)",
          campo: "locArticulaciones",
          largo: true,
        },
      ],
    },
  ],
};

// Kinesiología: el dolor, la movilidad, la fuerza, las pruebas, la marcha y
// las escalas son las mismas columnas que el examen osteoarticular (loc*),
// con los nombres y ayudas de la evaluación kinésica; postura, equilibrio y
// la evaluación respiratoria son propios (kin*).
const KINESIOLOGIA: ExamenEspecialidad = {
  titulo: "Evaluación kinésica",
  secciones: [
    {
      titulo: "Dolor",
      campos: [
        { label: "Escala de dolor (EVA)", ayuda: "De 0 (sin dolor) a 10 (el peor imaginable)", campo: "locEva" },
        { label: "Región", ayuda: "Ej. hombro derecho, columna lumbar", campo: "locRegion" },
        {
          label: "Características del dolor",
          ayuda: "Qué lo agrava y qué lo alivia, irradiación, horario, rigidez",
          campo: "locDolor",
          largo: true,
        },
      ],
    },
    {
      titulo: "Postura y examen de la región",
      campos: [
        {
          label: "Postura y alineación",
          ayuda: "Inspección global: asimetrías, escoliosis, cifosis, lordosis, apoyo plantar",
          campo: "kinPostura",
          largo: true,
        },
        { label: "Inspección", ayuda: "Edema, atrofia, cicatrices, deformidad", campo: "locInspeccion", largo: true, mitad: true },
        { label: "Palpación", ayuda: "Puntos dolorosos, contracturas, temperatura", campo: "locPalpacion", largo: true, mitad: true },
        { label: "Goniometría", ayuda: "Rango articular activo y pasivo, en grados", campo: "locMovilidad", largo: true, mitad: true },
        { label: "Fuerza muscular", ayuda: "Escala de Daniels (0 a 5) por grupo muscular", campo: "locFuerza", largo: true, mitad: true },
        {
          label: "Pruebas especiales",
          ayuda: "Ej. Lachman, Jobe, Lasègue, Thomas; acortamientos musculares",
          campo: "locManiobras",
          largo: true,
          mitad: true,
        },
        {
          label: "Neurológico",
          ayuda: "Sensibilidad, reflejos, tono (Ashworth)",
          campo: "locNeurovascular",
          largo: true,
          mitad: true,
        },
      ],
    },
    {
      titulo: "Funcionalidad",
      campos: [
        { label: "Marcha", ayuda: "Patrón, ayudas técnicas, distancia", campo: "locMarcha" },
        { label: "Equilibrio y coordinación", ayuda: "Ej. apoyo monopodal, Tinetti, Berg, Timed Up and Go", campo: "kinEquilibrio" },
        { label: "Escalas funcionales", ayuda: "Ej. Barthel, Oswestry, DASH, Lysholm (con el puntaje)", campo: "locFuncional" },
      ],
    },
    {
      titulo: "Kinesiología respiratoria",
      campos: [
        {
          label: "Evaluación respiratoria",
          ayuda: "Si corresponde: patrón y mecánica ventilatoria, auscultación, tos, SatO₂, FR y FC",
          campo: "kinRespiratorio",
          largo: true,
        },
      ],
    },
  ],
};

// Urología: como el neurológico, se suma al examen físico general. Riñones,
// testículos y cordón van por lado (D/I).
const UROLOGIA: ExamenEspecialidad = {
  titulo: "Examen urológico",
  secciones: [
    {
      titulo: "Abdomen y región lumbar",
      bilaterales: [
        {
          label: "Puño-percusión lumbar",
          ayuda: "Positiva o negativa",
          derecho: "uroPunoPercusionDer",
          izquierdo: "uroPunoPercusionIzq",
        },
      ],
      campos: [
        {
          label: "Riñones, vejiga y cicatrices",
          ayuda: "Riñones palpables, globo vesical, dolor en hipogastrio, cicatrices quirúrgicas, hernias",
          campo: "uroAbdomen",
          largo: true,
        },
      ],
    },
    {
      titulo: "Genitales",
      bilaterales: [
        {
          label: "Testículo",
          ayuda: "Volumen (ml), consistencia, nódulos, dolor",
          derecho: "uroTesticuloDer",
          izquierdo: "uroTesticuloIzq",
        },
        {
          label: "Epidídimo y cordón",
          ayuda: "Varicocele (grado, con Valsalva), hidrocele, quistes, deferente",
          derecho: "uroCordonDer",
          izquierdo: "uroCordonIzq",
        },
      ],
      campos: [
        {
          label: "Pene y meato",
          ayuda: "Fimosis, curvatura, placas (Peyronie), lesiones, posición del meato, secreción",
          campo: "uroPene",
          largo: true,
          mitad: true,
        },
        {
          label: "Periné y piso pelviano",
          ayuda: "Prolapso, pérdida con la tos o el esfuerzo, sensibilidad perineal",
          campo: "uroPerine",
          largo: true,
          mitad: true,
        },
      ],
    },
    {
      titulo: "Tacto rectal",
      campos: [
        {
          label: "Tacto rectal",
          ayuda: "Tono del esfínter, ampolla rectal",
          campo: "uroTactoRectal",
          largo: true,
          mitad: true,
        },
        {
          label: "Próstata",
          ayuda: "Tamaño estimado (g), consistencia, límites, surco, nódulos, dolor",
          campo: "uroProstata",
          largo: true,
          mitad: true,
        },
      ],
    },
    {
      titulo: "Micción",
      campos: [
        { label: "Orina y tira reactiva", ayuda: "Aspecto, hematuria, leucocitos, nitritos", campo: "uroOrina" },
        { label: "Residuo postmiccional", ayuda: "En ml, por ecografía o sondaje", campo: "uroResiduo" },
        { label: "Flujometría", ayuda: "Qmax (ml/s), volumen orinado, curva", campo: "uroFlujometria" },
      ],
    },
  ],
};

const EXAMENES: Partial<Record<GrupoEspecialidad, ExamenEspecialidad>> = {
  LOCOMOTOR,
  KINESIOLOGIA,
  OFTALMOLOGICA: OFTALMOLOGIA,
  ORL,
  DERMATOLOGICA: DERMATOLOGIA,
  ESTETICA,
  NEUROLOGICA: NEUROLOGIA,
  UROLOGICA: UROLOGIA,
};

export function examenEspecialidad(grupo: GrupoEspecialidad): ExamenEspecialidad | null {
  return EXAMENES[grupo] ?? null;
}

// Todos los exámenes, para mostrar lo cargado aunque el profesional haya
// cambiado de especialidad.
export const EXAMENES_ESPECIALIDAD: readonly ExamenEspecialidad[] = [
  OFTALMOLOGIA,
  ORL,
  DERMATOLOGIA,
  ESTETICA,
  NEUROLOGIA,
  UROLOGIA,
  LOCOMOTOR,
  KINESIOLOGIA,
];

// Lo cargado de un examen como pares rótulo/valor para la copia de la
// historia clínica. Las filas bilaterales van como "OD: … · OI: …".
export function datosExamen(
  examen: ExamenEspecialidad,
  // El paciente de Prisma o los valores del formulario: solo se leen los
  // campos del examen.
  p: object
): { label: string; value: string }[] {
  const texto = (campo: CampoTexto) => {
    const v = (p as Record<string, unknown>)[campo];
    return typeof v === "string" ? v.trim() : "";
  };
  const datos: { label: string; value: string }[] = [];
  for (const seccion of examen.secciones) {
    const [ladoD, ladoI] = seccion.lados ?? ["D", "I"];
    for (const fila of seccion.bilaterales ?? []) {
      const d = texto(fila.derecho);
      const i = texto(fila.izquierdo);
      if (!d && !i) continue;
      datos.push({ label: fila.label, value: [d && `${ladoD}: ${d}`, i && `${ladoI}: ${i}`].filter(Boolean).join(" · ") });
    }
    for (const c of seccion.campos ?? []) {
      const v = texto(c.campo);
      if (v) datos.push({ label: c.label, value: v });
    }
  }
  return datos;
}

function camposDe(examen: ExamenEspecialidad): CampoTexto[] {
  return examen.secciones.flatMap((s) => [
    ...(s.bilaterales ?? []).flatMap((f) => [f.derecho, f.izquierdo]),
    ...(s.campos ?? []).map((c) => c.campo),
  ]);
}

// Los exámenes para la copia de la historia clínica: el de la especialidad
// actual primero (con sus nombres) y después el resto. Aparato locomotor y
// kinesiología comparten columnas: un campo que ya salió en un examen no se
// repite en el siguiente. Los exámenes sin nada cargado vienen vacíos.
export function datosExamenesParaCopia(
  grupo: GrupoEspecialidad,
  p: object
): { titulo: string; datos: { label: string; value: string }[] }[] {
  const actual = examenEspecialidad(grupo);
  const orden = actual ? [actual, ...EXAMENES_ESPECIALIDAD.filter((e) => e !== actual)] : EXAMENES_ESPECIALIDAD;
  const yaMostrados = new Set<CampoTexto>();
  return orden.map((examen) => {
    const pendiente: ExamenEspecialidad = {
      ...examen,
      secciones: examen.secciones.map((s) => ({
        ...s,
        bilaterales: s.bilaterales?.filter((f) => !yaMostrados.has(f.derecho) && !yaMostrados.has(f.izquierdo)),
        campos: s.campos?.filter((c) => !yaMostrados.has(c.campo)),
      })),
    };
    for (const campo of camposDe(examen)) yaMostrados.add(campo);
    return { titulo: examen.titulo, datos: datosExamen(pendiente, p) };
  });
}
