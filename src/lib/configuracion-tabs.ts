export const CONFIGURACION_TABS = [
  "practica",
  "coberturas",
  "aranceles",
  "usuarios",
  "mensajeria",
  "teleconsulta",
  "dictado",
  "perfil",
  // "visibilidad" es el id histórico de Perfil público (hay links con ?tab=visibilidad).
  "visibilidad",
  "agenda",
  "seguridad",
  "plan",
  "datos",
] as const;

export type ConfiguracionTab = (typeof CONFIGURACION_TABS)[number];

export const DEFAULT_CONFIGURACION_TAB: ConfiguracionTab = "practica";

export const CONFIGURACION_TAB_COOKIE = "configuracion-tab";

// Evento de window para que un componente dentro de una tab pueda mandar al
// usuario a otra (p.ej. "Editar prácticas" desde Mi perfil) -- el estado de la
// tab vive en ConfiguracionTabs, no en una ruta.
export const CONFIGURACION_TAB_EVENT = "configuracion:ir-a-tab";

export type IrATabDetalle = { tab: ConfiguracionTab; enfocarId?: string };

// `enfocarId`: id de un campo de la tab destino al que llevar al usuario
// (scroll + foco), p.ej. "Cargar monto" desde Información pública.
export function irAConfiguracionTab(tab: ConfiguracionTab, enfocarId?: string) {
  window.dispatchEvent(
    new CustomEvent<IrATabDetalle>(CONFIGURACION_TAB_EVENT, { detail: { tab, enfocarId } })
  );
}

// El panel de la tab destino se monta recién después del cambio de estado:
// se espera a que el campo exista (unos pocos frames) antes de enfocarlo.
export function enfocarCampoCuandoAparezca(id: string, intentos = 30) {
  const el = document.getElementById(id);
  if (!el) {
    if (intentos > 0) requestAnimationFrame(() => enfocarCampoCuandoAparezca(id, intentos - 1));
    return;
  }
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" });
  el.focus({ preventScroll: true });
}

export function esConfiguracionTab(value: string | undefined): value is ConfiguracionTab {
  return !!value && (CONFIGURACION_TABS as readonly string[]).includes(value);
}

// Mi práctica: qué lugar dejar seleccionado al llegar desde otra tab (p.ej.
// "Ir a Mi práctica" desde Teleconsulta abre el lugar VIRTUAL). Las tabs se
// desmontan al salir, así que el pedido queda pendiente y Mi práctica lo toma
// al montarse.
export type LugarPendienteMiPractica = { tipo: "VIRTUAL" };
let lugarPendienteMiPractica: LugarPendienteMiPractica | null = null;

export function irAMiPracticaConLugar(lugar: LugarPendienteMiPractica) {
  lugarPendienteMiPractica = lugar;
  irAConfiguracionTab("practica", "mi-practica-lugar-seleccionado");
}

// Leer y borrar van separados: StrictMode corre dos veces el inicializador
// de useState y la segunda lectura no puede encontrarlo ya borrado.
export function leerLugarPendienteMiPractica() {
  return lugarPendienteMiPractica;
}

export function borrarLugarPendienteMiPractica() {
  lugarPendienteMiPractica = null;
}
