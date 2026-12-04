// Única fuente de verdad del número y nombre de las cinco secciones del informe.
export const NOMBRES_SECCION_INFORME = Object.freeze([
  "Puesta a disposición",
  "Primer respondiente",
  "Conocimiento del hecho",
  "Lugar de la intervención",
  "Narrativa de los hechos",
]);

export function nombreSeccionInforme(numero) {
  return NOMBRES_SECCION_INFORME[numero - 1] || "";
}

export function tituloSeccionInforme(numero) {
  const nombre = nombreSeccionInforme(numero);
  return nombre ? `SECCIÓN ${numero} · ${nombre}` : "";
}
