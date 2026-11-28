// Detección de urgencias por reglas fijas, ANTES de llamar a la IA y sin
// depender de ella (ver `/api/orientacion`). Es deliberadamente sensible: un
// falso positivo cuesta un click ("no es una urgencia, quiero seguir"); un
// falso negativo puede costar una vida. Por eso no intenta entender
// negaciones ("no tengo dolor de pecho" también dispara): la pantalla de
// urgencia deja seguir igual, y la IA vuelve a evaluar la urgencia después.
//
// Si se agrega una regla, sumar el caso en `banderas-rojas.test.ts`.

export type BanderaRoja = "emergencia" | "salud_mental";

// Minúsculas, sin tildes ni signos: los pacientes escriben como pueden.
export function normalizarTexto(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9ñ\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Riesgo para sí mismo: va primero, la respuesta es distinta (línea 135 /
// salud mental), no "andá a la guardia".
const SALUD_MENTAL: RegExp[] = [
  /\bsuicid/,
  /\bquitarme la vida\b/,
  /\bmatarme\b/,
  /\bno quiero (seguir )?(vivir|viviendo)\b/,
  /\bterminar con todo\b/,
  /\bhacerme (dano|mal)\b/,
  /\blastimarme\b/,
  /\bautolesi/,
  /\bcortarme (las venas|los brazos|las munecas)\b/,
];

const EMERGENCIA: RegExp[] = [
  // Cardíaco
  /\b(dolor|opresion|presion|puntada) (fuerte )?(en el|de|del) pecho\b/,
  /\bdolor precordial\b/,
  // Respiratorio
  /\bno puedo respirar\b/,
  /\bme (estoy )?ahog(o|ando)\b/,
  /\blabios (azules|morados)\b/,
  // ACV
  /\b(cara|boca) (torcida|caida|paralizada)\b/,
  /\bno puedo mover (el|la|un|una|medio) (brazo|pierna|lado|cuerpo|mano)\b/,
  /\bse me paraliz/,
  /\bno puedo hablar\b/,
  /\bhablo (raro|trabado|mal de golpe)\b/,
  /\bperdi (la fuerza|la vision|el conocimiento)\b/,
  /\bpeor dolor de cabeza de mi vida\b/,
  // Conciencia / neurológico
  /\bdesmay/,
  /\bconvulsi/,
  // Sangrado
  /\b(vomito|vomitando|vomite|escupo|tosiendo) sangre\b/,
  /\bhemorragia\b/,
  /\bno (me )?para (de sangrar|la sangre)\b/,
  /\bsangrado (abundante|que no para|muy fuerte)\b/,
  // Intoxicación
  /\bintoxi(c|q)/,
  /\benvenen/,
  /\bsobredosis\b/,
  /\btome (muchas|un monton de|demasiadas) pastillas\b/,
  // Anafilaxia
  /\bse me (esta )?(cierra|cerrando) la garganta\b/,
  /\bse me hincha(n|ron|ndo)? (la cara|la lengua|la garganta|los labios)\b/,
];

// Combinaciones: cada palabra sola es común, juntas son urgencia.
const COMBINACIONES: [RegExp, RegExp][] = [
  [/\bembarazada\b|\bembarazo\b/, /\bsangr|\bperdida|\bdolor (muy )?fuerte\b|\bcontracciones\b/],
  [/\b(bebe|recien nacido)\b/, /\bfiebre\b/],
];

export function detectarBanderaRoja(texto: string): BanderaRoja | null {
  const t = normalizarTexto(texto);
  if (SALUD_MENTAL.some((re) => re.test(t))) return "salud_mental";
  if (EMERGENCIA.some((re) => re.test(t))) return "emergencia";
  if (COMBINACIONES.some(([a, b]) => a.test(t) && b.test(t))) return "emergencia";
  return null;
}
