import {
  bienesJuridicos,
  subtiposDelitoParaTipo,
  tiposDelitoParaBien,
} from "./NarracionCatalogos";
import { instituciones } from "./PoliciasCatalogos";

const crearDelitoVacio = () => ({
  bien_juridico: "",
  tipo_delito: "",
  subtipo_delito: "",
  especifica: "",
  id: `${Date.now()}-${Math.random()}`,
});

function adscripcionDelPolicia(policia) {
  const institucion = policia.institucion === "otra"
    ? policia.institucion_otra
    : instituciones.find((opcion) => opcion.value === policia.institucion)?.label
      || policia.institucion;
  return [institucion, policia.municipio_adscripcion, policia.entidad_federativa]
    .filter(Boolean)
    .join(", ");
}

export function crearPreguntasNarracion(cantidadDelitos = 0) {
  return [
    {
      id: "transicion_seccion5",
      pregunta: "Terminamos la Sección 4. Continuamos con la Sección 5: Narrativa de los hechos.",
      tipo: "continuar",
    },
    {
      id: "narrativa",
      pregunta: "Describe cronológicamente los hechos y la actuación del primer respondiente.",
      tipo: "texto_largo",
      campoFormulario: "narrativa",
      obligatorio: true,
      maxlength: 2507,
    },
    {
      id: "narrador_es_primer_respondiente",
      pregunta: "¿La persona que realiza la narración es la misma de la Sección 2?",
      tipo: "si_no",
      confirmarRespuestaInicial: true,
      respuestaInicial: (datos) => {
        const narrador = datos.narracion.datos;
        const policia = datos.policias;
        const campos = ["primer_apellido", "segundo_apellido", "nombres"];
        return campos.every((campo) => narrador[campo] === policia[campo])
          && narrador.adscripcion === adscripcionDelPolicia(policia)
          && narrador.cargo === policia.grado_cargo
          && campos.some((campo) => narrador[campo])
          ? "SI"
          : "";
      },
      alResponder: (respuesta, datos) => (respuesta === "SI"
        ? {
          datos: {
            ...datos.narracion.datos,
            primer_apellido: datos.policias.primer_apellido || "",
            segundo_apellido: datos.policias.segundo_apellido || "",
            nombres: datos.policias.nombres || "",
            adscripcion: adscripcionDelPolicia(datos.policias),
            cargo: datos.policias.grado_cargo || "",
          },
        }
        : {}),
    },
    {
      id: "narrador_primer_apellido",
      pregunta: "¿Cuál es el primer apellido de quien narra?",
      tipo: "texto",
      campoFormulario: "datos.primer_apellido",
      mostrarSi: (datos, respuestas) => respuestas.narrador_es_primer_respondiente === "NO",
    },
    {
      id: "narrador_segundo_apellido",
      pregunta: "¿Cuál es el segundo apellido de quien narra?",
      tipo: "texto",
      campoFormulario: "datos.segundo_apellido",
      mostrarSi: (datos, respuestas) => respuestas.narrador_es_primer_respondiente === "NO",
    },
    {
      id: "narrador_nombres",
      pregunta: "¿Cuáles son los nombres de quien narra?",
      tipo: "texto",
      campoFormulario: "datos.nombres",
      mostrarSi: (datos, respuestas) => respuestas.narrador_es_primer_respondiente === "NO",
    },
    {
      id: "narrador_adscripcion",
      pregunta: "¿Cuál es su adscripción?",
      tipo: "texto",
      campoFormulario: "datos.adscripcion",
      mostrarSi: (datos, respuestas) => respuestas.narrador_es_primer_respondiente === "NO",
    },
    {
      id: "narrador_cargo",
      pregunta: "¿Cuál es su cargo o grado?",
      tipo: "texto",
      campoFormulario: "datos.cargo",
      mostrarSi: (datos, respuestas) => respuestas.narrador_es_primer_respondiente === "NO",
    },
    {
      id: "narrador_firmo",
      pregunta: "¿Se firma la narrativa?",
      tipo: "si_no",
      campoFormulario: "datos.firmo",
      respuestaInicial: (datos) => typeof datos.narracion.datos.firmo === "boolean"
        ? datos.narracion.datos.firmo ? "SI" : "NO"
        : "",
      confirmarRespuestaInicial: true,
      alResponder: (respuesta) => ({ datos: { firmo: respuesta === "SI" } }),
    },
    {
      id: "iniciar_delito",
      pregunta: "¿Quieres agregar la clasificación de un delito?",
      tipo: "si_no",
      mostrarSi: (datos) => !datos.narracion.bienes.length,
      alResponder: (respuesta, datos) => (respuesta === "SI"
        ? { bienes: [...datos.narracion.bienes, crearDelitoVacio()] }
        : {}),
      destinoSi: "delito_0_bien_juridico",
      destinoNo: "resumen",
    },
    ...crearPreguntasDelitos(cantidadDelitos),
    {
      id: "resumen",
      pregunta: "Revisa las respuestas de las Secciones 1 a 5.",
      tipo: "resumen",
    },
  ];
}

function crearPreguntasDelitos(cantidadDelitos) {
  const preguntas = [];
  for (let indice = 0; indice < cantidadDelitos; indice += 1) {
    const base = `bienes.${indice}`;
    preguntas.push(
      {
        id: `delito_${indice}_bien_juridico`,
        pregunta: `Delito ${indice + 1}: ¿qué bien jurídico se afectó?`,
        tipo: "seleccion_busqueda",
        campoFormulario: `${base}.bien_juridico`,
        opciones: bienesJuridicos,
        limpiarCampos: [`${base}.tipo_delito`, `${base}.subtipo_delito`],
        mostrarSi: (datos) => datos.narracion.bienes.length > indice,
      },
      {
        id: `delito_${indice}_tipo`,
        pregunta: `Delito ${indice + 1}: ¿cuál es el tipo de delito?`,
        tipo: "seleccion_busqueda",
        campoFormulario: `${base}.tipo_delito`,
        opciones: (datos) => tiposDelitoParaBien(datos.narracion.bienes[indice]?.bien_juridico),
        limpiarCampos: [`${base}.subtipo_delito`],
        mostrarSi: (datos) => datos.narracion.bienes.length > indice,
      },
      {
        id: `delito_${indice}_subtipo`,
        pregunta: `Delito ${indice + 1}: ¿cuál es el subtipo?`,
        tipo: "seleccion_busqueda",
        campoFormulario: `${base}.subtipo_delito`,
        opciones: (datos) => subtiposDelitoParaTipo(datos.narracion.bienes[indice]?.tipo_delito),
        mostrarSi: (datos) => datos.narracion.bienes.length > indice
          && subtiposDelitoParaTipo(datos.narracion.bienes[indice]?.tipo_delito).length > 0,
      },
      {
        id: `delito_${indice}_especifica`,
        pregunta: `Delito ${indice + 1}: especifica el subtipo si es necesario.`,
        tipo: "texto_largo",
        campoFormulario: `${base}.especifica`,
        mostrarSi: (datos) => datos.narracion.bienes.length > indice,
      },
    );
  }

  if (cantidadDelitos > 0) {
    preguntas.push({
      id: "agregar_otro_delito",
      pregunta: "¿Quieres agregar otro delito?",
      tipo: "si_no",
      alResponder: (respuesta, datos) => (respuesta === "SI"
        ? { bienes: [...datos.narracion.bienes, crearDelitoVacio()] }
        : {}),
      destinoSi: (datos) => `delito_${datos.narracion.bienes.length}_bien_juridico`,
      destinoNo: "resumen",
    });
  }
  return preguntas;
}

export { crearDelitoVacio };
