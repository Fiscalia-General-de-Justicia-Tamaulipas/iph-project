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

function tieneDato(valores) {
  return Object.values(valores || {}).some((valor) =>
    valor !== null && valor !== undefined && String(valor).trim() !== "",
  );
}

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
    3: esObjeto(conocimiento) && conocimiento.id != null && tieneDato(conocimiento),
    4: esObjeto(inspeccion) && inspeccion.id != null && tieneDato(inspeccion),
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
