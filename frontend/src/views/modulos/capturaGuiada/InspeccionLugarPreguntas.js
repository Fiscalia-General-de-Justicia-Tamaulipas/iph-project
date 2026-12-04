import {
  opcionesClima,
  opcionesCondicionesSuelo,
  opcionesIluminacion,
  opcionesTipoLugar,
  opcionesTipoRiesgo,
  opcionesTipoSuelo,
} from "./InspeccionLugarCatalogos";
import { formatFecha } from "./PuestaDisposicionPreguntas";

const preguntas = [
  {
    id: "transicion_seccion4",
    pregunta: "Terminamos la Sección 3. Continuamos con la Sección 4: Lugar de la intervención.",
    tipo: "continuar",
  },
  {
    id: "ubicacion",
    pregunta: "Ahora el lugar de la intervención. ¿Dónde ocurrió?",
    tipo: "ubicacion",
  },
  {
    id: "confirmar_ubicacion",
    pregunta: (datos, respuestas, contexto) => {
      const { latitud, longitud, calle, colonia, municipio } = datos.inspeccion;
      const direccion = [calle, colonia, municipio].filter(Boolean).join(", ");
      const ubicacion = direccion || `${latitud}, ${longitud}`;
      const estado = contexto.estadoValidacionUbicacion;
      return estado === "pendiente"
        ? `Tomé esta ubicación: ${ubicacion}. La ubicación está pendiente de verificación. ¿Es correcta?`
        : `Tomé esta ubicación: ${ubicacion}. ¿Es correcta?`;
    },
    tipo: "si_no",
    destinoNo: "ubicacion",
    mostrarSi: (datos, respuestas) => {
      const { latitud, longitud } = datos.inspeccion || {};
      return Boolean(latitud && longitud)
        && !["CONSERVAR", "OMITIR"].includes(respuestas.ubicacion);
    },
  },
  {
    id: "calle",
    pregunta: "¿Cuál es la calle o tramo carretero?",
    tipo: "texto",
    campoFormulario: "calle",
    maxlength: 200,
  },
  {
    id: "no_exterior",
    pregunta: "¿Cuál es el número exterior?",
    tipo: "texto",
    campoFormulario: "no_exterior",
    maxlength: 50,
  },
  {
    id: "colonia",
    pregunta: "¿Cuál es la colonia o localidad?",
    tipo: "texto",
    campoFormulario: "colonia",
    maxlength: 200,
  },
  {
    id: "municipio",
    obligatorio: true,
    pregunta: "¿En qué municipio o demarcación territorial?",
    tipo: "texto",
    campoFormulario: "municipio",
    maxlength: 120,
  },
  {
    id: "localidad",
    pregunta: "¿Cuál es la localidad?",
    tipo: "texto",
    campoFormulario: "localidad",
    maxlength: 120,
  },
  {
    id: "agregar_detalles_direccion",
    pregunta: "¿Quieres agregar más detalles de la dirección?",
    tipo: "si_no",
    respuestaInicial: (datos) => [
      datos.inspeccion.entre_calle,
      datos.inspeccion.y_calle,
      datos.inspeccion.brecha,
      datos.inspeccion.kilometro,
      datos.inspeccion.manzana,
      datos.inspeccion.lote,
    ].some(Boolean) ? "SI" : "",
    confirmarRespuestaInicial: true,
  },
  {
    id: "entre_calle",
    pregunta: "¿Entre qué calles?",
    tipo: "texto",
    campoFormulario: "entre_calle",
    maxlength: 200,
    mostrarSi: (datos, respuestas) => respuestas.agregar_detalles_direccion === "SI",
  },
  {
    id: "y_calle",
    pregunta: "¿Y qué otra calle?",
    tipo: "texto",
    campoFormulario: "y_calle",
    maxlength: 200,
    mostrarSi: (datos, respuestas) => respuestas.agregar_detalles_direccion === "SI",
  },
  {
    id: "brecha",
    pregunta: "¿Cuál es la brecha?",
    tipo: "texto",
    campoFormulario: "brecha",
    maxlength: 50,
    mostrarSi: (datos, respuestas) => respuestas.agregar_detalles_direccion === "SI",
  },
  {
    id: "kilometro",
    pregunta: "¿En qué kilómetro?",
    tipo: "texto",
    campoFormulario: "kilometro",
    maxlength: 50,
    mostrarSi: (datos, respuestas) => respuestas.agregar_detalles_direccion === "SI",
  },
  {
    id: "manzana",
    pregunta: "¿Cuál es la manzana?",
    tipo: "texto",
    campoFormulario: "manzana",
    maxlength: 50,
    mostrarSi: (datos, respuestas) => respuestas.agregar_detalles_direccion === "SI",
  },
  {
    id: "lote",
    pregunta: "¿Cuál es el lote?",
    tipo: "texto",
    campoFormulario: "lote",
    maxlength: 50,
    mostrarSi: (datos, respuestas) => respuestas.agregar_detalles_direccion === "SI",
  },
  {
    id: "referencias",
    obligatorio: true,
    pregunta: "Describe las referencias del lugar.",
    tipo: "texto_largo",
    campoFormulario: "referencias",
  },
  {
    id: "fecha_inspeccion",
    pregunta: (datos, respuestas, contexto) => {
      const fechaSugerida = datos.inspeccion.fecha_inspeccion || contexto.fechaConocimiento;
      return fechaSugerida
        ? `La fecha sugerida para la inspección es ${formatFecha(fechaSugerida)}. ¿La confirmas?`
        : "¿Cuál fue la fecha de inspección del lugar?";
    },
    tipo: "fecha",
    campoFormulario: "fecha_inspeccion",
    sugerencia: (datos, respuestas, contexto) =>
      datos.inspeccion.fecha_inspeccion || contexto.fechaConocimiento || "",
  },
  {
    id: "hora_inspeccion",
    pregunta: (datos, respuestas, contexto) => {
      const horaSugerida = datos.inspeccion.hora_inspeccion || contexto.horaConocimiento;
      return horaSugerida
        ? `La hora sugerida para la inspección es ${horaSugerida}. ¿La confirmas?`
        : "¿A qué hora se realizó la inspección?";
    },
    tipo: "hora",
    campoFormulario: "hora_inspeccion",
    sugerencia: (datos, respuestas, contexto) =>
      datos.inspeccion.hora_inspeccion || contexto.horaConocimiento || "",
  },
  {
    id: "tipo_lugar",
    pregunta: "¿Qué tipo de lugar es?",
    tipo: "seleccion_botones",
    campoFormulario: "tipo_lugar",
    opciones: opcionesTipoLugar,
  },
  {
    id: "tipo_suelo",
    pregunta: "¿Qué tipo de suelo hay en el lugar?",
    tipo: "seleccion_botones",
    campoFormulario: "tipo_suelo",
    opciones: opcionesTipoSuelo,
  },
  {
    id: "condiciones_suelo",
    pregunta: "¿Cuáles son las condiciones del suelo?",
    tipo: "seleccion_botones",
    campoFormulario: "condiciones_suelo",
    opciones: opcionesCondicionesSuelo,
  },
  {
    id: "clima",
    pregunta: "¿Cómo está el clima?",
    tipo: "seleccion_botones",
    campoFormulario: "clima",
    opciones: opcionesClima,
  },
  {
    id: "iluminacion",
    pregunta: "¿Cómo es la iluminación?",
    tipo: "seleccion_botones",
    campoFormulario: "iluminacion",
    opciones: opcionesIluminacion,
  },
  {
    id: "croquis_imagen",
    pregunta: "Adjunta la imagen del croquis del lugar. (opcional)",
    tipo: "croquis",
  },
  {
    id: "realizo_inspeccion",
    pregunta: "¿Realizó la inspección del lugar?",
    tipo: "si_no",
    campoFormulario: "realizo_inspeccion",
    respuestaInicial: (datos) => datos.inspeccion.realizo_inspeccion === true
      ? "SI"
      : datos.inspeccion.realizo_inspeccion === false
        ? "NO"
        : "",
    confirmarRespuestaInicial: true,
    alResponder: (respuesta) => ({ realizo_inspeccion: respuesta === "SI" }),
  },
  {
    id: "encontro_objeto",
    pregunta: "Al realizar la inspección, ¿encontró algún objeto relacionado con los hechos?",
    tipo: "si_no",
    campoFormulario: "encontro_objeto",
    mostrarSi: (datos, respuestas) => respuestas.realizo_inspeccion === "SI",
    respuestaInicial: (datos) => datos.inspeccion.encontro_objeto === true
      ? "SI"
      : datos.inspeccion.encontro_objeto === false
        ? "NO"
        : "",
    confirmarRespuestaInicial: true,
    alResponder: (respuesta) => ({ encontro_objeto: respuesta === "SI" }),
  },
  {
    id: "preservo_lugar",
    pregunta: "¿Preservó el lugar de la intervención?",
    tipo: "si_no",
    campoFormulario: "preservo_lugar",
    mostrarSi: (datos, respuestas) => respuestas.realizo_inspeccion === "SI",
    respuestaInicial: (datos) => datos.inspeccion.preservo_lugar === true
      ? "SI"
      : datos.inspeccion.preservo_lugar === false
        ? "NO"
        : "",
    confirmarRespuestaInicial: true,
    alResponder: (respuesta) => ({ preservo_lugar: respuesta === "SI" }),
  },
  {
    id: "realizo_priorizacion",
    pregunta: "¿Realizó la priorización en el lugar de la intervención?",
    tipo: "si_no",
    campoFormulario: "realizo_priorizacion",
    respuestaInicial: (datos) => datos.inspeccion.realizo_priorizacion === true
      ? "SI"
      : datos.inspeccion.realizo_priorizacion === false
        ? "NO"
        : "",
    confirmarRespuestaInicial: true,
    alResponder: (respuesta) => ({ realizo_priorizacion: respuesta === "SI" }),
  },
  {
    id: "tipo_riesgo",
    pregunta: "¿Qué tipo de riesgo se presentó?",
    tipo: "seleccion_botones",
    campoFormulario: "tipo_riesgo",
    opciones: opcionesTipoRiesgo,
    limpiarCampos: ["especifique_riesgo"],
    alResponder: (respuesta) => (respuesta ? {} : { especifique_riesgo: "" }),
  },
  {
    id: "especifique_riesgo",
    pregunta: "Especifique el riesgo.",
    tipo: "texto_largo",
    campoFormulario: "especifique_riesgo",
    mostrarSi: (datos) => ["sociales", "naturales"].includes(datos.inspeccion.tipo_riesgo),
  },
  {
    id: "resumen_seccion4",
    pregunta: "Revisa las respuestas del Lugar de la intervención.",
    tipo: "resumen",
  },
];

export default preguntas;
