import type { TituloCortesia } from "@/lib/titulo-cortesia";

export type Especialidad =
  | "CLINICA_MEDICA"
  | "MEDICINA_FAMILIAR_GENERAL"
  | "PEDIATRIA"
  | "GINECOLOGIA"
  | "OBSTETRICIA"
  | "CARDIOLOGIA"
  | "DERMATOLOGIA"
  | "ENDOCRINOLOGIA"
  | "GASTROENTEROLOGIA"
  | "TRAUMATOLOGIA_Y_ORTOPEDIA"
  | "OFTALMOLOGIA"
  | "OTORRINOLARINGOLOGIA"
  | "NEUROLOGIA"
  | "PSIQUIATRIA"
  | "UROLOGIA"
  | "REUMATOLOGIA"
  | "NEUMONOLOGIA"
  | "ALERGIA_E_INMUNOLOGIA"
  | "INFECTOLOGIA"
  | "NEFROLOGIA"
  | "HEMATOLOGIA"
  | "ONCOLOGIA"
  | "GERIATRIA"
  | "NUTRICION"
  | "FLEBOLOGIA"
  | "DIABETOLOGIA"
  | "MEDICINA_DEL_DEPORTE"
  | "MEDICINA_FISICA_Y_REHABILITACION_FISIATRIA"
  | "MEDICINA_REPRODUCTIVA_FERTILIDAD"
  | "MEDICINA_DEL_DOLOR"
  | "MEDICINA_PALIATIVA"
  | "HEPATOLOGIA"
  | "COLOPROCTOLOGIA"
  | "MASTOLOGIA"
  | "ANDROLOGIA"
  | "CIRUGIA_PLASTICA_ESTETICA_Y_REPARADORA"
  | "CARDIOLOGIA_INFANTIL"
  | "NEUROLOGIA_INFANTIL"
  | "ENDOCRINOLOGIA_INFANTIL"
  | "GASTROENTEROLOGIA_INFANTIL"
  | "NEUMONOLOGIA_INFANTIL"
  | "NEFROLOGIA_INFANTIL"
  | "REUMATOLOGIA_INFANTIL"
  | "ALERGIA_E_INMUNOLOGIA_INFANTIL"
  | "INFECTOLOGIA_INFANTIL"
  | "PSIQUIATRIA_INFANTIL_Y_ADOLESCENTE"
  | "PSICOLOGIA"
  | "FONOAUDIOLOGIA"
  | "KINESIOLOGIA"
  | "ODONTOLOGIA_GENERAL"
  | "ORTODONCIA"
  | "ENDODONCIA"
  | "PERIODONCIA"
  | "IMPLANTOLOGIA"
  | "PROTESIS_REHABILITACION_ORAL"
  | "ODONTOPEDIATRIA"
  | "CIRUGIA_BUCOMAXILOFACIAL"
  | "ESTETICA_DENTAL";

// El orden acá define el orden del <select> -- generales primero, después
// las más específicas, después las subespecialidades pediátricas (mismo
// orden en el que las pidió el usuario), psicología, fonoaudiología,
// kinesiología y por último el bloque de odontología.
export const ESPECIALIDAD_LABELS: Record<Especialidad, string> = {
  CLINICA_MEDICA: "Clínica Médica",
  MEDICINA_FAMILIAR_GENERAL: "Medicina Familiar / Medicina General",
  PEDIATRIA: "Pediatría",
  GINECOLOGIA: "Ginecología",
  OBSTETRICIA: "Obstetricia",
  CARDIOLOGIA: "Cardiología",
  DERMATOLOGIA: "Dermatología",
  ENDOCRINOLOGIA: "Endocrinología",
  GASTROENTEROLOGIA: "Gastroenterología",
  TRAUMATOLOGIA_Y_ORTOPEDIA: "Traumatología y Ortopedia",
  OFTALMOLOGIA: "Oftalmología",
  OTORRINOLARINGOLOGIA: "Otorrinolaringología",
  NEUROLOGIA: "Neurología",
  PSIQUIATRIA: "Psiquiatría",
  UROLOGIA: "Urología",
  REUMATOLOGIA: "Reumatología",
  NEUMONOLOGIA: "Neumonología",
  ALERGIA_E_INMUNOLOGIA: "Alergia e Inmunología",
  INFECTOLOGIA: "Infectología",
  NEFROLOGIA: "Nefrología",
  HEMATOLOGIA: "Hematología",
  ONCOLOGIA: "Oncología",
  GERIATRIA: "Geriatría",
  NUTRICION: "Nutrición",
  FLEBOLOGIA: "Flebología",
  DIABETOLOGIA: "Diabetología",
  MEDICINA_DEL_DEPORTE: "Medicina del Deporte",
  MEDICINA_FISICA_Y_REHABILITACION_FISIATRIA: "Medicina Física y Rehabilitación / Fisiatría",
  MEDICINA_REPRODUCTIVA_FERTILIDAD: "Medicina Reproductiva / Fertilidad",
  MEDICINA_DEL_DOLOR: "Medicina del Dolor",
  MEDICINA_PALIATIVA: "Medicina Paliativa",
  HEPATOLOGIA: "Hepatología",
  COLOPROCTOLOGIA: "Coloproctología",
  MASTOLOGIA: "Mastología",
  ANDROLOGIA: "Andrología",
  CIRUGIA_PLASTICA_ESTETICA_Y_REPARADORA: "Cirugía Plástica, Estética y Reparadora",
  CARDIOLOGIA_INFANTIL: "Cardiología Infantil",
  NEUROLOGIA_INFANTIL: "Neurología Infantil",
  ENDOCRINOLOGIA_INFANTIL: "Endocrinología Infantil",
  GASTROENTEROLOGIA_INFANTIL: "Gastroenterología Infantil",
  NEUMONOLOGIA_INFANTIL: "Neumonología Infantil",
  NEFROLOGIA_INFANTIL: "Nefrología Infantil",
  REUMATOLOGIA_INFANTIL: "Reumatología Infantil",
  ALERGIA_E_INMUNOLOGIA_INFANTIL: "Alergia e Inmunología Infantil",
  INFECTOLOGIA_INFANTIL: "Infectología Infantil",
  PSIQUIATRIA_INFANTIL_Y_ADOLESCENTE: "Psiquiatría Infantil y Adolescente",
  // Psicología no es una especialidad médica (es Lic. en Psicología): no
  // confundir con Psiquiatría. Ver esPsicologia().
  PSICOLOGIA: "Psicología",
  // Fonoaudiología tampoco es médica (Lic. en Fonoaudiología): tiene su grupo
  // propio, sin examen físico. Ver esFonoaudiologia().
  FONOAUDIOLOGIA: "Fonoaudiología",
  // Kinesiología tampoco es médica (Lic. en Kinesiología y Fisiatría): grupo
  // propio, con evaluación kinésica en vez del examen físico y sesiones. Ver
  // esKinesiologia(). No confundir con MEDICINA_FISICA_Y_REHABILITACION_FISIATRIA
  // (el médico fisiatra, grupo LOCOMOTOR).
  KINESIOLOGIA: "Kinesiología",
  // Odontología: bloque aparte al final, general primero.
  ODONTOLOGIA_GENERAL: "Odontología General",
  ORTODONCIA: "Ortodoncia y Ortopedia Dentomaxilar",
  ENDODONCIA: "Endodoncia",
  PERIODONCIA: "Periodoncia",
  IMPLANTOLOGIA: "Implantología",
  PROTESIS_REHABILITACION_ORAL: "Prótesis Dental / Rehabilitación Oral",
  ODONTOPEDIATRIA: "Odontopediatría",
  CIRUGIA_BUCOMAXILOFACIAL: "Cirugía y Traumatología Bucomaxilofacial",
  ESTETICA_DENTAL: "Estética Dental / Odontología Restauradora",
};

export const ESPECIALIDAD_VALUES = Object.keys(ESPECIALIDAD_LABELS) as Especialidad[];

// Segmento de URL legible de cada especialidad para las páginas indexables del
// directorio (`/directorio/especialidad/cardiologia`). Se deriva del enum, así
// que una especialidad nueva tiene su página sin tocar nada más -- pero
// renombrar un valor del enum cambia su URL (y rompe los links ya indexados).
export function especialidadSlug(especialidad: Especialidad): string {
  return especialidad.toLowerCase().replace(/_/g, "-");
}

export function especialidadDesdeSlug(slug: string): Especialidad | null {
  return ESPECIALIDAD_VALUES.find((e) => especialidadSlug(e) === slug) ?? null;
}

export function especialidadPath(especialidad: Especialidad): string {
  return `/directorio/especialidad/${especialidadSlug(especialidad)}`;
}

export function esEspecialidad(value: string): value is Especialidad {
  return value in ESPECIALIDAD_LABELS;
}

// Especialidades odontológicas. La historia clínica de estos profesionales
// se va a comportar distinto (odontograma, etc.), así que cualquier lógica
// que dependa de "es odontólogo" tiene que pasar por esOdontologica() y no
// comparar valores sueltos. Si se agrega una especialidad odontológica nueva,
// sumarla acá.
export const ESPECIALIDADES_ODONTOLOGICAS: ReadonlySet<Especialidad> = new Set<Especialidad>([
  "ODONTOLOGIA_GENERAL",
  "ORTODONCIA",
  "ENDODONCIA",
  "PERIODONCIA",
  "IMPLANTOLOGIA",
  "PROTESIS_REHABILITACION_ORAL",
  "ODONTOPEDIATRIA",
  "CIRUGIA_BUCOMAXILOFACIAL",
  "ESTETICA_DENTAL",
]);

export function esOdontologica(especialidad: Especialidad | null | undefined): boolean {
  return especialidad != null && ESPECIALIDADES_ODONTOLOGICAS.has(especialidad);
}

// Psicología: no es médica, así que no usa el examen físico ni los signos
// vitales. Igual que con odontología, cualquier lógica que dependa de "es
// psicólogo" tiene que pasar por esPsicologia().
export function esPsicologia(especialidad: Especialidad | null | undefined): boolean {
  return especialidad === "PSICOLOGIA";
}

// Fonoaudiología: grupo propio (antecedentes y dictado), sin examen físico.
// Los campos de la historia clínica son los médicos. Cualquier lógica que dependa de "es
// fonoaudiólogo" tiene que pasar por esFonoaudiologia().
export function esFonoaudiologia(especialidad: Especialidad | null | undefined): boolean {
  return especialidad === "FONOAUDIOLOGIA";
}

// Kinesiología: grupo propio. Trabaja en sesiones (como fonoaudiología), con
// derivación médica, y en vez del examen físico usa la evaluación kinésica
// (que comparte con el examen osteoarticular el dolor, la movilidad y la
// fuerza). Cualquier lógica que dependa de "es kinesiólogo" tiene que pasar
// por esKinesiologia().
export function esKinesiologia(especialidad: Especialidad | null | undefined): boolean {
  return especialidad === "KINESIOLOGIA";
}

// Pediatría y sus subespecialidades médicas: historia clínica pediátrica
// (antecedentes perinatales, vacunas, desarrollo; el relato suele ser de los
// padres). Sigue usando el examen físico. Psiquiatría infantil no está acá
// (es salud mental), ni odontopediatría (es odontológica). Cualquier lógica
// que dependa de "es pediatra" tiene que pasar por esPediatrica().
export const ESPECIALIDADES_PEDIATRICAS: ReadonlySet<Especialidad> = new Set<Especialidad>([
  "PEDIATRIA",
  "CARDIOLOGIA_INFANTIL",
  "NEUROLOGIA_INFANTIL",
  "ENDOCRINOLOGIA_INFANTIL",
  "GASTROENTEROLOGIA_INFANTIL",
  "NEUMONOLOGIA_INFANTIL",
  "NEFROLOGIA_INFANTIL",
  "REUMATOLOGIA_INFANTIL",
  "ALERGIA_E_INMUNOLOGIA_INFANTIL",
  "INFECTOLOGIA_INFANTIL",
]);

export function esPediatrica(especialidad: Especialidad | null | undefined): boolean {
  return especialidad != null && ESPECIALIDADES_PEDIATRICAS.has(especialidad);
}

// Salud de la mujer: historia clínica gineco-obstétrica (menarca, FUM,
// fórmula obstétrica, PAP, mamografía). Sigue usando el examen físico.
// Cualquier lógica que dependa de "es ginecólogo" tiene que pasar por
// esGinecologica().
export const ESPECIALIDADES_GINECOLOGICAS: ReadonlySet<Especialidad> = new Set<Especialidad>([
  "GINECOLOGIA",
  "OBSTETRICIA",
  "MASTOLOGIA",
  "MEDICINA_REPRODUCTIVA_FERTILIDAD",
]);

export function esGinecologica(especialidad: Especialidad | null | undefined): boolean {
  return especialidad != null && ESPECIALIDADES_GINECOLOGICAS.has(especialidad);
}

// Psiquiatría (adultos e infantojuvenil): médicos de salud mental. En vez del
// examen físico usan el examen psíquico; comparten con psicología los
// antecedentes de salud mental, el riesgo y las notas privadas, pero no
// trabajan en sesiones. Cualquier lógica que dependa de "es psiquiatra" tiene
// que pasar por esPsiquiatrica().
export function esPsiquiatrica(especialidad: Especialidad | null | undefined): boolean {
  return especialidad === "PSIQUIATRIA" || especialidad === "PSIQUIATRIA_INFANTIL_Y_ADOLESCENTE";
}

// Nutrición: la ejercen sobre todo licenciados (también médicos
// nutricionistas). En vez del examen físico usa la evaluación nutricional
// (antropometría y anamnesis alimentaria). Cualquier lógica que dependa de
// "es nutricionista" tiene que pasar por esNutricion().
export function esNutricion(especialidad: Especialidad | null | undefined): boolean {
  return especialidad === "NUTRICION";
}

// Especialidades con un examen de órgano propio (en lugar del examen físico
// general): oftalmología, otorrinolaringología y dermatología. Cada una es
// su propio grupo; ver EXAMENES_ESPECIALIDAD en
// patient-form/examenes-especialidad.ts.
export function esOftalmologica(especialidad: Especialidad | null | undefined): boolean {
  return especialidad === "OFTALMOLOGIA";
}

export function esOtorrinolaringologica(especialidad: Especialidad | null | undefined): boolean {
  return especialidad === "OTORRINOLARINGOLOGIA";
}

export function esDermatologica(especialidad: Especialidad | null | undefined): boolean {
  return especialidad === "DERMATOLOGIA";
}

// Aparato locomotor y dolor: traumatología, deporte, fisiatría, reumatología
// y dolor. En vez del examen físico general usan el examen osteoarticular.
// Reumatología infantil queda en pediatría.
export const ESPECIALIDADES_LOCOMOTOR: ReadonlySet<Especialidad> = new Set<Especialidad>([
  "TRAUMATOLOGIA_Y_ORTOPEDIA",
  "MEDICINA_DEL_DEPORTE",
  "MEDICINA_FISICA_Y_REHABILITACION_FISIATRIA",
  "REUMATOLOGIA",
  "MEDICINA_DEL_DOLOR",
]);

export function esLocomotor(especialidad: Especialidad | null | undefined): boolean {
  return especialidad != null && ESPECIALIDADES_LOCOMOTOR.has(especialidad);
}

// Oncología, hematología y cuidados paliativos: siguen con el examen físico;
// cambian los antecedentes, los controles (ECOG, hemograma) y el dictado.
export const ESPECIALIDADES_ONCOLOGICAS: ReadonlySet<Especialidad> = new Set<Especialidad>([
  "ONCOLOGIA",
  "HEMATOLOGIA",
  "MEDICINA_PALIATIVA",
]);

export function esOncologica(especialidad: Especialidad | null | undefined): boolean {
  return especialidad != null && ESPECIALIDADES_ONCOLOGICAS.has(especialidad);
}

// Geriatría: grupo propio por sus antecedentes (caídas, deterioro cognitivo,
// polifarmacia). Sigue con el examen físico.
export function esGeriatrica(especialidad: Especialidad | null | undefined): boolean {
  return especialidad === "GERIATRIA";
}

// Neumonología (adultos): grupo propio por sus antecedentes (tuberculosis,
// exposición laboral, oxígeno domiciliario), el detalle del tabaquismo
// (paquetes-año) y sus controles (espirometría, mMRC, CAT, ACT). Sigue con el
// examen físico. Neumonología infantil queda en pediatría.
export function esNeumonologica(especialidad: Especialidad | null | undefined): boolean {
  return especialidad === "NEUMONOLOGIA";
}

// Neurología (adultos): grupo propio por sus antecedentes (ACV, epilepsia,
// cefaleas, desmielinizantes, Parkinson), el examen neurológico (que se suma
// al examen físico, como el estético) y sus controles (MoCA, crisis, días de
// cefalea, EDSS). Neurología infantil queda en pediatría.
export function esNeurologica(especialidad: Especialidad | null | undefined): boolean {
  return especialidad === "NEUROLOGIA";
}

// Urología: grupo propio por sus antecedentes (litiasis, infecciones
// urinarias, cirugías urológicas, sonda), el examen urológico (que se suma al
// examen físico) y sus controles (PSA, IPSS).
export function esUrologica(especialidad: Especialidad | null | undefined): boolean {
  return especialidad === "UROLOGIA";
}

// Cirugía plástica, estética y reparadora: grupo propio por sus antecedentes
// (cirugías y rellenos previos, implantes, cicatrización), el examen estético
// (que se suma al examen físico, que sigue haciendo falta para el
// prequirúrgico), las fotos antes y después y el registro de los productos
// aplicados con su lote (ver src/lib/procedimientos.ts).
export function esEsteticaPlastica(especialidad: Especialidad | null | undefined): boolean {
  return especialidad === "CIRUGIA_PLASTICA_ESTETICA_Y_REPARADORA";
}

// El examen físico (y sus signos vitales) es cosa de médicos: los odontólogos
// tienen el odontograma en su lugar, los psiquiatras el examen psíquico, los
// nutricionistas la evaluación nutricional, oftalmólogos, otorrinos y
// dermatólogos su examen de órgano, los kinesiólogos la evaluación kinésica,
// y los psicólogos y fonoaudiólogos no lo usan. Los exámenes neurológico,
// urológico y estético se suman al físico, no lo reemplazan.
export function usaExamenFisico(especialidad: Especialidad | null | undefined): boolean {
  return (
    !esOdontologica(especialidad) &&
    !esPsicologia(especialidad) &&
    !esFonoaudiologia(especialidad) &&
    !esKinesiologia(especialidad) &&
    !esPsiquiatrica(especialidad) &&
    !esNutricion(especialidad) &&
    !esOftalmologica(especialidad) &&
    !esOtorrinolaringologica(especialidad) &&
    !esDermatologica(especialidad) &&
    !esLocomotor(especialidad)
  );
}

// Grupo de profesión de cada especialidad. En el registro, el título de
// cortesía decide qué grupos se ofrecen (ver gruposParaTitulo()).
// También decide la historia clínica (antecedentes, etiquetas, dictado y
// plantillas de consentimiento): ver grupoEspecialidad(). Lo que un grupo no
// personaliza (ej. consentimientos de fonoaudiología) usa lo médico.
// PEDIATRICA, GINECOLOGICA y PSIQUIATRICA son profesiones médicas: en el
// registro van siempre junto a MEDICA (ver GRUPOS_MEDICOS). NUTRICION también
// va con ellas: la ejercen licenciados ("Lic.", que ve las médicas) y médicos
// nutricionistas.
export type GrupoEspecialidad =
  | "MEDICA"
  | "PEDIATRICA"
  | "GINECOLOGICA"
  | "PSIQUIATRICA"
  | "NUTRICION"
  | "OFTALMOLOGICA"
  | "ORL"
  | "DERMATOLOGICA"
  | "LOCOMOTOR"
  | "ONCOLOGICA"
  | "GERIATRICA"
  | "RESPIRATORIA"
  | "NEUROLOGICA"
  | "UROLOGICA"
  | "ESTETICA"
  | "ODONTOLOGICA"
  | "PSICOLOGIA"
  | "FONOAUDIOLOGIA"
  | "KINESIOLOGIA";

const GRUPOS_MEDICOS: readonly GrupoEspecialidad[] = [
  "MEDICA",
  "PEDIATRICA",
  "GINECOLOGICA",
  "PSIQUIATRICA",
  "NUTRICION",
  "OFTALMOLOGICA",
  "ORL",
  "DERMATOLOGICA",
  "LOCOMOTOR",
  "ONCOLOGICA",
  "GERIATRICA",
  "RESPIRATORIA",
  "NEUROLOGICA",
  "UROLOGICA",
  "ESTETICA",
];

function grupoDe(especialidad: Especialidad): GrupoEspecialidad {
  if (esOdontologica(especialidad)) return "ODONTOLOGICA";
  if (esPsicologia(especialidad)) return "PSICOLOGIA";
  if (esFonoaudiologia(especialidad)) return "FONOAUDIOLOGIA";
  if (esKinesiologia(especialidad)) return "KINESIOLOGIA";
  if (esPediatrica(especialidad)) return "PEDIATRICA";
  if (esGinecologica(especialidad)) return "GINECOLOGICA";
  if (esPsiquiatrica(especialidad)) return "PSIQUIATRICA";
  if (esNutricion(especialidad)) return "NUTRICION";
  if (esOftalmologica(especialidad)) return "OFTALMOLOGICA";
  if (esOtorrinolaringologica(especialidad)) return "ORL";
  if (esDermatologica(especialidad)) return "DERMATOLOGICA";
  if (esLocomotor(especialidad)) return "LOCOMOTOR";
  if (esOncologica(especialidad)) return "ONCOLOGICA";
  if (esGeriatrica(especialidad)) return "GERIATRICA";
  if (esNeumonologica(especialidad)) return "RESPIRATORIA";
  if (esNeurologica(especialidad)) return "NEUROLOGICA";
  if (esUrologica(especialidad)) return "UROLOGICA";
  if (esEsteticaPlastica(especialidad)) return "ESTETICA";
  return "MEDICA";
}

// Igual que grupoDe(), pero acepta un profesional sin especialidad cargada
// (cuentas viejas), que se trata como médico.
export function grupoEspecialidad(especialidad: Especialidad | null | undefined): GrupoEspecialidad {
  return especialidad ? grupoDe(especialidad) : "MEDICA";
}

// Grupos que llevan fotos clínicas (consulta inicial y evoluciones):
// dermatología para seguir las lesiones, cirugía plástica para el antes y
// después.
export function usaFotosClinicas(grupo: GrupoEspecialidad): boolean {
  return grupo === "DERMATOLOGICA" || grupo === "ESTETICA";
}

// Cirugía plástica: cada evolución registra los productos o implantes que se
// aplicaron, con su lote (ver src/lib/procedimientos.ts).
export function usaProcedimientos(grupo: GrupoEspecialidad): boolean {
  return grupo === "ESTETICA";
}

export const ESPECIALIDAD_OPTIONS = ESPECIALIDAD_VALUES.map((value) => ({
  value,
  label: ESPECIALIDAD_LABELS[value],
  grupo: grupoDe(value),
}));

// Títulos que identifican la profesión. En el registro, el título decide qué
// especialidades se ofrecen:
//  - Od./Odont. -> solo las odontológicas.
//  - Psic./Psi. -> solo Psicología.
//  - Flgo./Flga. -> solo Fonoaudiología.
//  - Klgo./Klga. -> solo Kinesiología.
//  - Dr./Dra./Méd./Med. -> solo las médicas.
//  - El resto (Lic., Bioq., Enf.) o sin título -> médicas y Psicología
//    ("Lic." lo usan psicólogos, pero también nutricionistas, kinesiólogos...).
// Fonoaudiología y kinesiología también se ofrecen con los títulos médicos y
// con el resto (un fonoaudiólogo o un kinesiólogo suele firmar "Lic.").
const TITULOS_ODONTOLOGICOS: ReadonlySet<TituloCortesia> = new Set<TituloCortesia>(["OD", "ODONT"]);
const TITULOS_PSICOLOGIA: ReadonlySet<TituloCortesia> = new Set<TituloCortesia>(["PSIC", "PSI"]);
const TITULOS_FONOAUDIOLOGIA: ReadonlySet<TituloCortesia> = new Set<TituloCortesia>(["FLGO", "FLGA"]);
const TITULOS_KINESIOLOGIA: ReadonlySet<TituloCortesia> = new Set<TituloCortesia>(["KLGO", "KLGA"]);
const TITULOS_MEDICOS: ReadonlySet<TituloCortesia> = new Set<TituloCortesia>([
  "DR",
  "DRA",
  "MED",
  "MED_SIN_TILDE",
]);

function gruposParaTitulo(
  titulo: TituloCortesia | null | undefined | ""
): ReadonlySet<GrupoEspecialidad> {
  if (titulo && TITULOS_ODONTOLOGICOS.has(titulo)) return new Set(["ODONTOLOGICA"]);
  if (titulo && TITULOS_PSICOLOGIA.has(titulo)) return new Set(["PSICOLOGIA"]);
  if (titulo && TITULOS_FONOAUDIOLOGIA.has(titulo)) return new Set(["FONOAUDIOLOGIA"]);
  if (titulo && TITULOS_KINESIOLOGIA.has(titulo)) return new Set(["KINESIOLOGIA"]);
  if (titulo && TITULOS_MEDICOS.has(titulo)) return new Set([...GRUPOS_MEDICOS, "FONOAUDIOLOGIA", "KINESIOLOGIA"]);
  return new Set([...GRUPOS_MEDICOS, "PSICOLOGIA", "FONOAUDIOLOGIA", "KINESIOLOGIA"]);
}

export function especialidadCompatibleConTitulo(
  titulo: TituloCortesia | null | undefined | "",
  especialidad: Especialidad | null | undefined | "",
): boolean {
  if (!especialidad) return true;
  return gruposParaTitulo(titulo).has(grupoDe(especialidad));
}

export function especialidadesParaTitulo(titulo: TituloCortesia | null | undefined | "") {
  return ESPECIALIDAD_OPTIONS.filter((o) => especialidadCompatibleConTitulo(titulo, o.value));
}

// Límites del dictado por voz y del resumen con IA. Los psicólogos y los
// psiquiatras dictan sesiones o entrevistas enteras (hasta una hora); el
// resto, notas de consulta (10 min). El dictado largo se graba y sube en
// segmentos de 10 min (ver use-cloud-transcription.ts), así que esto solo
// fija el total.
export function limitesDictado(especialidad: Especialidad | null | undefined) {
  return esPsicologia(especialidad) || esPsiquiatrica(especialidad)
    ? { maxGrabacionSegundos: 60 * 60, maxCaracteresResumen: 100_000, maxTokensResumen: 4096 }
    : { maxGrabacionSegundos: 10 * 60, maxCaracteresResumen: 20_000, maxTokensResumen: 1024 };
}
