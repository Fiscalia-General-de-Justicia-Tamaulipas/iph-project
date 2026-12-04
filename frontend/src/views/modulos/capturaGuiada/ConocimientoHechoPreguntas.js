import { opcionesConocimiento } from "./ConocimientoHechoCatalogos";
import { formatFecha } from "./PuestaDisposicionPreguntas";

function sugerenciaFecha(datos, respuestas, contexto) {
  return datos.fecha_conocimiento || contexto.fechaPuesta || contexto.fechaHoy;
}

function preguntaFecha(datos, respuestas, contexto) {
  if (datos.fecha_conocimiento) {
    return `La fecha de conocimiento guardada es ${formatFecha(datos.fecha_conocimiento)}. ¿La confirma?`;
  }
  const fecha = contexto.fechaPuesta || contexto.fechaHoy;
  return `¿Se enteró del hecho el ${formatFecha(fecha)}?`;
}

function sugerenciaHora(datos, respuestas, contexto) {
  return contexto.camposConocimientoCapturados?.hora_conocimiento
    ? datos.hora_conocimiento
    : contexto.horaPuesta || contexto.horaActual;
}

function preguntaHora(datos, respuestas, contexto) {
  if (contexto.camposConocimientoCapturados?.hora_conocimiento) {
    return `La hora de conocimiento guardada es ${datos.hora_conocimiento}. ¿La confirma?`;
  }
  const hora = contexto.horaPuesta || contexto.horaActual;
  return `¿Se enteró del hecho a las ${hora}?`;
}

function respuestaArriboMismoMomento(datos, respuestas, contexto) {
  const capturados = contexto.camposConocimientoCapturados || {};
  const conocimientoCompleto = capturados.fecha_conocimiento
    && capturados.hora_conocimiento
    && datos.fecha_conocimiento
    && datos.hora_conocimiento;
  const arriboCompleto = capturados.fecha_arribo
    && capturados.hora_arribo
    && datos.fecha_arribo
    && datos.hora_arribo;

  if (!conocimientoCompleto || !arriboCompleto) return "";
  return datos.fecha_arribo === datos.fecha_conocimiento
    && datos.hora_arribo === datos.hora_conocimiento
    ? "SI"
    : "NO";
}

const preguntas = [
  {
    id: "transicion_seccion3",
    pregunta: "Terminamos la Sección 2. Continuamos con la Sección 3: Conocimiento del hecho.",
    tipo: "continuar",
  },
  {
    id: "como_se_entero",
    pregunta: "¿Cómo se enteró del hecho?",
    tipo: "seleccion_botones",
    campoFormulario: "como_se_entero",
    opciones: opcionesConocimiento,
    limpiarCampos: ["numero_911"],
  },
  {
    id: "numero_911",
    obligatorio: true,
    pregunta: "¿Cuál es el número del 911?",
    tipo: "texto",
    campoFormulario: "numero_911",
    maxlength: 20,
    mostrarSi: (datos) => datos.como_se_entero === "llamada_emergencia",
  },
  {
    id: "fecha_conocimiento",
    obligatorio: true,
    pregunta: preguntaFecha,
    tipo: "fecha",
    campoFormulario: "fecha_conocimiento",
    sugerencia: sugerenciaFecha,
  },
  {
    id: "hora_conocimiento",
    obligatorio: true,
    pregunta: preguntaHora,
    tipo: "hora",
    campoFormulario: "hora_conocimiento",
    sugerencia: sugerenciaHora,
  },
  {
    id: "arribo_mismo_momento",
    pregunta: "¿Llegó al lugar en la misma fecha y hora en que se enteró?",
    tipo: "si_no",
    confirmarRespuestaInicial: true,
    respuestaInicial: respuestaArriboMismoMomento,
    alResponder: (respuesta, datos) => (respuesta === "SI"
      ? {
        fecha_arribo: datos.fecha_conocimiento,
        hora_arribo: datos.hora_conocimiento,
      }
      : {}),
  },
  {
    id: "fecha_arribo",
    obligatorio: true,
    pregunta: "¿Cuál fue la fecha de arribo al lugar?",
    tipo: "fecha",
    campoFormulario: "fecha_arribo",
    sugerencia: (datos, respuestas, contexto) =>
      contexto.camposConocimientoCapturados?.fecha_arribo ? datos.fecha_arribo : "",
    mostrarSi: (datos, respuestas) => respuestas.arribo_mismo_momento === "NO",
  },
  {
    id: "hora_arribo",
    obligatorio: true,
    pregunta: "¿A qué hora llegó al lugar? (24 horas)",
    tipo: "hora",
    campoFormulario: "hora_arribo",
    sugerencia: (datos, respuestas, contexto) =>
      contexto.camposConocimientoCapturados?.hora_arribo ? datos.hora_arribo : "",
    mostrarSi: (datos, respuestas) => respuestas.arribo_mismo_momento === "NO",
  },
  {
    id: "resumen",
    pregunta: "Revisa las respuestas de Conocimiento del hecho.",
    tipo: "resumen",
  },
];

export default preguntas;
