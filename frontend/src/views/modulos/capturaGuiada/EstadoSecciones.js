const CLAVES_ANEXOS = ["A", "B", "C", "D", "E", "F", "G"];
const NUMEROS_SECCION = [1, 2, 3, 4, 5];

function valorRespuestaAnexo(respuesta) {
  const valor = typeof respuesta === "string" ? respuesta : respuesta?.entregado;
  return ["SI", "NO"].includes(String(valor || "").toUpperCase());
}

function seccion1Completa(captura) {
  if (!captura || typeof captura !== "object" || Array.isArray(captura)) return false;
  const responsable = captura.responsable || {};
  const principalCompleto = Boolean(
    captura.fecha
      && captura.hora
      && responsable.primer_apellido
      && responsable.nombres
      && responsable.adscripcion
      && responsable.cargo
      && ["SI", "NO"].includes(String(responsable.firma || "").toUpperCase()),
  );
  const anexosGuardados = captura.anexos && typeof captura.anexos === "object"
    && CLAVES_ANEXOS.every((clave) => valorRespuestaAnexo(captura.anexos[clave]));
  return principalCompleto && anexosGuardados;
}

function esPrimerRespondiente(registro) {
  return registro?.es_primer_respondiente === true
    || registro?.es_primer_respondiente === 1
    || registro?.es_primer_respondiente === "1"
    || String(registro?.es_primer_respondiente).toLowerCase() === "true";
}

function seccion2Completa(registros, captura) {
  const principal = Array.isArray(registros) && registros.find(esPrimerRespondiente);
  return Boolean(
    principal
      && principal.id != null
      && principal.primer_apellido
      && (principal.nombres || principal.nombre)
      && principal.institucion
      && principal.grado_cargo
      && captura
      && typeof captura === "object"
      && !Array.isArray(captura)
      && captura.primer_apellido
      && captura.nombres
      && captura.institucion
      && captura.entidad_federativa
      && captura.grado_cargo
      && ["SI", "NO"].includes(String(captura.arribo_multiple || "").toUpperCase()),
  );
}

function esObjeto(valor) {
  return Boolean(valor && typeof valor === "object" && !Array.isArray(valor));
}

function tieneValor(valor) {
  return valor !== null && valor !== undefined && String(valor).trim() !== "";
}

// Sí/No guardado como booleano, 1/0 o texto. null = sin responder.
function siNo(valor) {
  if (valor === true || valor === 1 || valor === "1") return true;
  if (valor === false || valor === 0 || valor === "0") return false;
  const texto = String(valor ?? "").trim().toUpperCase();
  if (["SI", "SÍ", "TRUE"].includes(texto)) return true;
  if (["NO", "FALSE"].includes(texto)) return false;
  return null;
}

function esLlamadaEmergencia(medio) {
  const clave = String(medio || "").trim().toLowerCase().replace(/\s+/g, "_");
  return clave === "llamada_emergencia" || clave === "llamada_de_emergencia";
}

// Obligatorios de la Sección 3. El 911 solo cuenta si el medio fue llamada de emergencia.
export function faltantesSeccion3(conocimiento) {
  const datos = esObjeto(conocimiento) ? conocimiento : {};
  const faltan = [];
  if (!tieneValor(datos.como_se_entero)) faltan.push("¿Cómo se enteró del hecho?");
  if (esLlamadaEmergencia(datos.como_se_entero) && !tieneValor(datos.numero_911)) faltan.push("Número del 911");
  if (!tieneValor(datos.fecha_conocimiento)) faltan.push("Fecha de conocimiento");
  if (!tieneValor(datos.hora_conocimiento)) faltan.push("Hora de conocimiento");
  if (!tieneValor(datos.fecha_arribo)) faltan.push("Fecha de arribo");
  if (!tieneValor(datos.hora_arribo)) faltan.push("Hora de arribo");
  return faltan;
}

// Obligatorios de la Sección 4. Ubicación y croquis son opcionales; "¿Preservó el lugar?"
// solo se pregunta (y solo cuenta) cuando sí se realizó la inspección.
export function faltantesSeccion4(inspeccion) {
  const datos = esObjeto(inspeccion) ? inspeccion : {};
  const faltan = [];
  if (!tieneValor(datos.municipio)) faltan.push("Municipio");
  if (!tieneValor(datos.referencias)) faltan.push("Referencias");
  const realizo = siNo(datos.realizo_inspeccion);
  if (realizo === null) faltan.push("¿Realizó la inspección del lugar?");
  if (realizo === true && siNo(datos.preservo_lugar) === null) faltan.push("¿Preservó el lugar de la intervención?");
  return faltan;
}

// Completitud calculada solo con lo que el backend devolvió (fuente de verdad).
export function calcularEstadoSecciones({
  puestaDisposicion,
  policias,
  capturaPolicias,
  conocimiento,
  inspeccion,
  narracion,
  complementoNarracion,
} = {}) {
  return {
    1: seccion1Completa(puestaDisposicion),
    2: seccion2Completa(policias, capturaPolicias),
    3: esObjeto(conocimiento) && conocimiento.id != null && faltantesSeccion3(conocimiento).length === 0,
    4: esObjeto(inspeccion) && inspeccion.id != null && faltantesSeccion4(inspeccion).length === 0,
    5: esObjeto(narracion)
      && narracion.id != null
      && Boolean(String(narracion.narrativa || narracion.NARRATIVA || "").trim())
      && esObjeto(complementoNarracion)
      && esObjeto(complementoNarracion.datos)
      && Array.isArray(complementoNarracion.bienes),
  };
}

export function avanceSecciones(estado = {}) {
  const completas = NUMEROS_SECCION.filter((numero) => estado[numero] === true).length;
  return {
    completas,
    porcentaje: completas * 20,
    pendientes: 5 - completas,
    primeraPendiente: NUMEROS_SECCION.find((numero) => estado[numero] !== true) || null,
  };
}

export async function guardarYAvanzar(guardar, avanzar) {
  const resultado = await guardar();
  if (!resultado?.ok) return resultado || { ok: false };
  avanzar();
  return resultado;
}

export function inicioSeccionGuiada(estado, preguntasPorSeccion, preguntaReanudada = "") {
  if (preguntaReanudada) return preguntaReanudada;
  const pendiente = avanceSecciones(estado).primeraPendiente;
  return pendiente == null
    ? preguntasPorSeccion.completa
    : preguntasPorSeccion[pendiente] || preguntasPorSeccion[1];
}

// Sección (1 a 5) a la que pertenece una pregunta del chat completo: aumenta después de
// cada pregunta que guarda una sección. Devuelve 0 si la pregunta no existe.
export function seccionDePregunta(preguntas, preguntaId) {
  const indice = preguntas.findIndex((pregunta) => pregunta.id === preguntaId);
  if (indice < 0) return 0;
  return 1 + preguntas.slice(0, indice).filter((pregunta) => pregunta.guardarSeccionAlContinuar).length;
}

// Pregunta inicial cuando el usuario abre la captura guiada desde una sección concreta:
// si su avance guardado (borrador o primera sección pendiente) cae en esa sección, lo retoma;
// si no, empieza al inicio de esa sección. Sin sección, conserva el comportamiento de reanudar.
export function inicioEnSeccion(estado, preguntasPorSeccion, preguntas, seccion, preguntaReanudada = "") {
  // Un borrador que apunta a una sección aún bloqueada no se respeta (evita saltos indebidos).
  const seccionBorrador = preguntaReanudada ? seccionDePregunta(preguntas, preguntaReanudada) : 0;
  const borradorValido = seccionBorrador >= 1 && seccionBorrador <= 5
    ? seccionHabilitada(estado, seccionBorrador)
    : seccionBorrador > 5 && avanceSecciones(estado).primeraPendiente == null;
  const reanudar = inicioSeccionGuiada(estado, preguntasPorSeccion, borradorValido ? preguntaReanudada : "");
  if (seccion && !seccionHabilitada(estado, seccion)) return reanudar;
  if (!seccion) return reanudar;
  return seccionDePregunta(preguntas, reanudar) === seccion ? reanudar : preguntasPorSeccion[seccion];
}

// Acceso secuencial: la Sección N solo se abre si las Secciones 1 a N-1 están completas.
export function seccionHabilitada(estado = {}, numero) {
  if (!NUMEROS_SECCION.includes(numero)) return false;
  return NUMEROS_SECCION.filter((anterior) => anterior < numero).every((anterior) => estado[anterior] === true);
}

// Primera sección a la que se debe llevar al usuario cuando intenta abrir una bloqueada.
export function primeraSeccionIncompleta(estado = {}) {
  return avanceSecciones(estado).primeraPendiente || 5;
}

// Acceso a una pantalla del IPH: secciones 1-5 secuenciales; anexos y personas tras la
// Sección 1; la bitácora siempre. Devuelve { permitido, requiere } (sección que falta).
export function accesoPantalla(estado = {}, { seccion = null, requiereSeccion1 = false } = {}) {
  if (seccion) {
    return seccionHabilitada(estado, seccion)
      ? { permitido: true, requiere: null }
      : { permitido: false, requiere: primeraSeccionIncompleta(estado) };
  }
  if (requiereSeccion1 && estado[1] !== true) return { permitido: false, requiere: 1 };
  return { permitido: true, requiere: null };
}
