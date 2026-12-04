// Modo de captura elegido por el usuario ("guiada" o "completa"). Se conserva entre secciones.
export const CLAVE_MODO_CAPTURA = "iph-modo-captura";
export const MODOS_CAPTURA = Object.freeze(["guiada", "completa"]);

export function normalizarModoCaptura(valor, predeterminado = "guiada") {
  return MODOS_CAPTURA.includes(valor) ? valor : predeterminado;
}

export function leerModoCaptura(almacen = globalThis.localStorage) {
  try {
    return normalizarModoCaptura(almacen?.getItem(CLAVE_MODO_CAPTURA));
  } catch {
    return "guiada";
  }
}

export function guardarModoCaptura(modo, almacen = globalThis.localStorage) {
  try {
    almacen?.setItem(CLAVE_MODO_CAPTURA, normalizarModoCaptura(modo));
  } catch {
    // Sin almacenamiento, el modo elegido sigue vigente durante esta visita.
  }
}
