<template>
  <CapturaGuiadaMotor
    :preguntas="preguntas"
    :iph-id="iphId"
    :datos="datos"
    :contexto="contexto"
    :inicio-pregunta-id="inicioPreguntaId"
    :respuestas-iniciales="borradorChat?.respuestas || {}"
    :bienvenida="bienvenidaInicial"
    titulo="Puesta a disposición, primer respondiente y conocimiento del hecho"
    :resumen-items="resumenItems"
    :resumen-aviso="resumenAviso"
    :resumen-aviso-accion="resumenAvisoAccion"
    :resumen-aviso-acciones="resumenAvisoAcciones"
    :mensaje-guardado="mensajeGuardado"
    :guardado="guardado"
    :guardando="guardando"
    :error-guardado="errorGuardado || errorGuardadoExterno"
    :guardar-seccion="guardarSeccion"
    @actualizar="actualizarCampo"
    @guardar="guardar"
    @checkpoint="emit('checkpoint', $event)"
    @accion-secundaria="manejarAccionSecundaria"
    @revisar-formulario="revisarFormularioCompleto"
    @receptor="manejarAvisoResumen"
    @accion-resumen="emit('abrir-modulo', $event)"
    @estado-ubicacion="estadoValidacionUbicacion = $event"
  />
</template>

<script setup>
import { computed, ref } from "vue";
import CapturaGuiadaMotor from "../../components/CapturaGuiadaMotor.vue";
import {
  avanceSecciones,
  faltantesSeccion3,
  faltantesSeccion4,
  inicioEnSeccion,
  seccionDePregunta,
} from "./capturaGuiada/EstadoSecciones";
import { nombreSeccionInforme } from "./capturaGuiada/SeccionesInforme";
import { useAuthStore } from "../../store/auth";
import preguntasSeccion, {
  fechaHoyLocal,
  horaActualLocal,
  formatFecha,
} from "./capturaGuiada/PuestaDisposicionPreguntas";
import { anexos } from "./capturaGuiada/anexos.js";
import preguntasPolicias from "./capturaGuiada/PoliciasPreguntas";
import { instituciones } from "./capturaGuiada/PoliciasCatalogos";
import preguntasConocimiento from "./capturaGuiada/ConocimientoHechoPreguntas";
import { opcionesConocimiento } from "./capturaGuiada/ConocimientoHechoCatalogos";
import preguntasInspeccion from "./capturaGuiada/InspeccionLugarPreguntas";
import { crearPreguntasNarracion } from "./capturaGuiada/NarracionPreguntas";

const props = defineProps({
  iphId: { type: [String, Number], required: true },
  iph: { type: Object, default: null },
  form: { type: Object, required: true },
  formPolicias: { type: Object, required: true },
  formConocimiento: { type: Object, required: true },
  formInspeccion: { type: Object, required: true },
  formNarracion: { type: Object, required: true },
  contextoPolicias: { type: Object, default: () => ({}) },
  contextoConocimiento: { type: Object, default: () => ({}) },
  erroresCargaSecciones: { type: Object, default: () => ({}) },
  guardarCompleto: { type: Function, required: true },
  mensajeGuardado: { type: String, default: "" },
  guardado: { type: Boolean, default: false },
  iniciarEnAnexos: { type: Boolean, default: false },
  // Sección (1 a 5) elegida en el menú; null conserva el reanudar habitual.
  seccionInicio: { type: Number, default: null },
  respuestasAnexos: { type: Object, required: true },
  confirmarCambioAnexo: { type: Function, required: true },
  errorGuardadoExterno: { type: String, default: "" },
  estadoSeccionesGuiadas: { type: Object, default: () => ({}) },
  borradorChat: { type: Object, default: null },
});

const emit = defineEmits([
  "guardar",
  "actualizar-anexo",
  "actualizar-policia",
  "actualizar-conocimiento",
  "actualizar-inspeccion",
  "actualizar-narracion",
  "ningun-anexo",
  "revisar-formulario",
  "revisar-seccion2",
  "receptor",
  "abrir-modulo",
  "checkpoint",
  "seccion-guiada-guardada",
  "seccion-guiada-modificada",
]);

const auth = useAuthStore();
const guardando = ref(false);
const errorGuardado = ref("");
const estadoValidacionUbicacion = ref("");
const form = props.form;

function prefijarPregunta(pregunta, prefijo = "policias") {
  const prefijada = { ...pregunta };
  if (prefijada.campoFormulario) prefijada.campoFormulario = `${prefijo}.${prefijada.campoFormulario}`;
  if (prefijada.limpiarCampos) {
    prefijada.limpiarCampos = prefijada.limpiarCampos.map((ruta) => `${prefijo}.${ruta}`);
  }
  if (prefijada.alResponder) {
    const alResponder = prefijada.alResponder;
    prefijada.alResponder = async (...argumentos) => {
      const cambios = await alResponder(...argumentos);
      return Object.fromEntries(Object.entries(cambios || {}).map(([ruta, valor]) => [
        `${prefijo}.${ruta}`,
        valor,
      ]));
    };
  }
  if (prefijada.accionSecundaria?.actualizar) {
    prefijada.accionSecundaria = {
      ...prefijada.accionSecundaria,
      actualizar: Object.fromEntries(
        Object.entries(prefijada.accionSecundaria.actualizar).map(([ruta, valor]) => [
          `${prefijo}.${ruta}`,
          valor,
        ]),
      ),
    };
  }
  return prefijada;
}

const preguntas = computed(() => [
  ...preguntasSeccion.slice(0, -1),
  {
    id: "inicio_anexos",
    pregunta: "Ahora vamos con los anexos.",
    tipo: "continuar",
  },
  ...anexos.map((anexo, index) => ({
    id: `anexo_${anexo.clave.toLowerCase()}`,
    pregunta: `${anexo.nombre}: ¿se entrega este anexo?`,
    tipo: "si_no",
    campoFormulario: `anexos.${anexo.clave}.entregado`,
    respuestaInicial: (datos) => datos.anexos?.[anexo.clave]?.entregado,
    progreso: {
      actual: index + 1,
      total: anexos.length,
      etiqueta: `Anexo ${index + 1} de ${anexos.length}`,
    },
    confirmarCambio: (valor, datos, respuestas, contexto) =>
      contexto.confirmarCambioAnexo(anexo.clave, valor),
    accionSecundaria: {
      etiqueta: "Ningún anexo",
      respuesta: "Ningún anexo",
      destino: "transicion_seccion2",
      evento: "ningun-anexo",
      confirmar: async (datos, respuestas, contexto) => {
        for (const { clave } of anexos) {
          if (!(await contexto.confirmarCambioAnexo(clave, "NO"))) return false;
        }
        return true;
      },
    },
  })),
  {
    id: "transicion_seccion2",
    pregunta: "Terminamos la Sección 1. Sigue la Sección 2: Primer respondiente.",
    tipo: "continuar",
    guardarSeccionAlContinuar: 1,
  },
  ...preguntasPolicias.slice(0, -1).map((pregunta) => prefijarPregunta(pregunta)),
  ...preguntasConocimiento.slice(0, -1).map((pregunta) =>
    prefijarPregunta(pregunta, "conocimiento")).map((pregunta) =>
      pregunta.id === "transicion_seccion3"
        ? { ...pregunta, guardarSeccionAlContinuar: 2 }
        : pregunta),
  ...preguntasInspeccion.slice(0, -1).map((pregunta) =>
    prefijarPregunta(pregunta, "inspeccion")).map((pregunta) =>
      pregunta.id === "transicion_seccion4"
        ? { ...pregunta, guardarSeccionAlContinuar: 3 }
        : pregunta),
  ...crearPreguntasNarracion(props.formNarracion.bienes.length)
    .slice(0, -1)
    .map((pregunta) => prefijarPregunta(pregunta, "narracion"))
    .map((pregunta) => pregunta.id === "transicion_seccion5"
      ? { ...pregunta, guardarSeccionAlContinuar: 4 }
      : pregunta),
  {
    ...preguntasPolicias[preguntasPolicias.length - 1],
    pregunta: "Revisa las respuestas capturadas de las Secciones 1 a 5.",
  },
]);

const inicioPreguntaId = computed(() => {
  return inicioEnSeccion(props.estadoSeccionesGuiadas, {
    1: props.iniciarEnAnexos ? "anexo_a" : "saludo",
    2: preguntasPolicias[0].id,
    3: "como_se_entero",
    4: "ubicacion",
    5: "narrativa",
    completa: "resumen",
  }, preguntas.value, props.seccionInicio, props.borradorChat?.preguntaId);
});
const bienvenidaInicial = (() => {
  const avance = avanceSecciones(props.estadoSeccionesGuiadas);
  // Abierto desde otra sección del menú: se avisa dónde empieza, no dónde se quedó.
  if (
    props.seccionInicio
    && seccionDePregunta(preguntas.value, inicioPreguntaId.value) === props.seccionInicio
    && props.seccionInicio !== (avance.primeraPendiente || 0)
    && !(props.borradorChat && inicioPreguntaId.value === props.borradorChat.preguntaId)
  ) {
    return `Continuamos en la Sección ${props.seccionInicio}: ${nombreSeccionInforme(props.seccionInicio)}.`;
  }
  if (props.borradorChat) {
    return `Bienvenido de nuevo. Te quedaste en la Sección ${avance.primeraPendiente || 5}.`;
  }
  if (avance.completas === 0) return "";
  if (avance.primeraPendiente == null) return "Las cinco secciones del IPH están guardadas correctamente.";
  return `Bienvenido de nuevo. Te quedaste en la Sección ${avance.primeraPendiente}.`;
})();

const datos = computed(() => ({
  ...form,
  ...props.formPolicias,
  ...props.formConocimiento,
  policias: props.formPolicias,
  conocimiento: props.formConocimiento,
  inspeccion: props.formInspeccion,
  narracion: props.formNarracion,
  anexos: Object.fromEntries(anexos.map(({ clave }) => [
    clave,
    {
      entregado: props.respuestasAnexos[clave] === true
        ? "SI"
        : props.respuestasAnexos[clave] === false
          ? "NO"
          : "",
    },
  ])),
}));

function primerNombreCompleto(nombreCompleto) {
  return String(nombreCompleto || "").trim().split(/\s+/)[0] || "";
}

const nombresSesion = computed(() => {
  const usuario = auth.usuario || {};
  const nombres = String(usuario.NMBRE || usuario.nmbre || "").trim();
  if (nombres) return nombres;
  return primerNombreCompleto(usuario.nombre_completo);
});

const primerApellidoSesion = computed(() =>
  String(auth.usuario?.PTRNO || auth.usuario?.ptrno || "").trim(),
);

const segundoApellidoSesion = computed(() =>
  String(auth.usuario?.MTRNO || auth.usuario?.mtrno || "").trim(),
);

const adscripcionSesion = computed(() =>
  String(auth.usuario?.UNDD_DSCRPCION || auth.usuario?.adscripcion || "").trim(),
);

const cargoSesion = computed(() =>
  String(auth.usuario?.PUESTO || auth.usuario?.puesto || auth.usuario?.cargo || "").trim(),
);

const nombrePolicia = computed(() => {
  const partes = [nombresSesion.value, primerApellidoSesion.value, segundoApellidoSesion.value].filter(Boolean);
  return partes.join(" ") || String(auth.usuario?.usuario || "Usuario");
});

const contexto = computed(() => ({
  nombrePolicia: nombrePolicia.value,
  folio: props.iph?.folio_interno || props.iph?.IPH || props.iph?.folio || props.iphId,
  fechaHoy: fechaHoyLocal(),
  horaActual: horaActualLocal(),
  fechaPuesta: form.fecha,
  horaPuesta: form.hora,
  fechaConocimiento: props.formConocimiento.fecha_conocimiento,
  horaConocimiento: props.formConocimiento.hora_conocimiento,
  confirmarCambioAnexo: props.confirmarCambioAnexo,
  nombres: nombresSesion.value,
  primerApellido: primerApellidoSesion.value,
  segundoApellido: segundoApellidoSesion.value,
  adscripcion: adscripcionSesion.value,
  cargo: cargoSesion.value,
  estadoValidacionUbicacion: estadoValidacionUbicacion.value,
  ...props.contextoPolicias,
  ...props.contextoConocimiento,
}));

const resumenItems = computed(() => {
  const entregados = anexos.filter(({ clave }) => props.respuestasAnexos[clave] === true);
  return [
    { etiqueta: "Fecha", valor: formatFecha(form.fecha) || "Sin capturar" },
    { etiqueta: "Hora", valor: form.hora || "Sin capturar" },
    { etiqueta: "Número de expediente", valor: form.no_expediente || "No aplica" },
    { etiqueta: "Primer apellido", valor: form.responsable.primer_apellido || "Sin capturar" },
    { etiqueta: "Segundo apellido", valor: form.responsable.segundo_apellido || "No aplica" },
    { etiqueta: "Nombre(s)", valor: form.responsable.nombres || "Sin capturar" },
    { etiqueta: "Adscripción", valor: form.responsable.adscripcion || "Sin capturar" },
    { etiqueta: "Cargo/Grado", valor: form.responsable.cargo || "Sin capturar" },
    { etiqueta: "Firma", valor: form.responsable.firma === "SI" ? "Sí" : form.responsable.firma === "NO" ? "No" : "Sin capturar" },
    { etiqueta: "Anexos entregados", valor: `${entregados.length} de ${anexos.length}` },
    { etiqueta: "Cuáles", valor: entregados.map(({ nombre }) => nombre).join(", ") || "Ninguno" },
    { etiqueta: "Sección 2 · Primer apellido", valor: props.formPolicias.primer_apellido || "Sin capturar" },
    { etiqueta: "Sección 2 · Segundo apellido", valor: props.formPolicias.segundo_apellido || "No aplica" },
    { etiqueta: "Sección 2 · Nombre(s)", valor: props.formPolicias.nombres || "Sin capturar" },
    {
      etiqueta: "Sección 2 · Institución",
      valor: props.formPolicias.institucion
        ? instituciones.find((item) => item.value === props.formPolicias.institucion)?.label || props.formPolicias.institucion
        : "Sin capturar",
    },
    { etiqueta: "Sección 2 · Entidad federativa", valor: props.formPolicias.entidad_federativa || "Sin capturar" },
    { etiqueta: "Sección 2 · Municipio de adscripción", valor: props.formPolicias.municipio_adscripcion || "No aplica" },
    {
      etiqueta: "Sección 2 · Otra autoridad",
      valor: props.formPolicias.institucion === "otra"
        ? props.formPolicias.institucion_otra || "Sin capturar"
        : "No aplica",
    },
    { etiqueta: "Sección 2 · Cargo o grado", valor: props.formPolicias.grado_cargo || "Sin capturar" },
    {
      etiqueta: "Sección 2 · Unidad de arribo",
      valor: props.formPolicias.no_aplica
        ? "No aplica"
        : props.formPolicias.unidad_arribo || "Sin capturar",
    },
    {
      etiqueta: "Sección 2 · Más de un elemento",
      valor: props.formPolicias.arribo_multiple === "SI"
        ? "Sí"
        : props.formPolicias.arribo_multiple === "NO"
          ? "No"
          : "Sin capturar",
    },
    {
      etiqueta: "Sección 2 · Cantidad de elementos",
      valor: props.formPolicias.arribo_multiple === "SI"
        ? props.formPolicias.cantidad_elementos || "Pendiente en formulario completo"
        : "No aplica",
    },
    {
      etiqueta: "Sección 3 · Cómo se enteró",
      valor: props.formConocimiento.como_se_entero
        ? opcionesConocimiento.find((item) => item.value === props.formConocimiento.como_se_entero)?.label
        || props.formConocimiento.como_se_entero
        : "Sin capturar",
    },
    {
      etiqueta: "Sección 3 · Número 911",
      valor: props.formConocimiento.como_se_entero === "llamada_emergencia"
        ? props.formConocimiento.numero_911 || "Sin capturar"
        : "No aplica",
    },
    {
      etiqueta: "Sección 3 · Fecha de conocimiento",
      valor: formatFecha(props.formConocimiento.fecha_conocimiento) || "Sin capturar",
    },
    {
      etiqueta: "Sección 3 · Hora de conocimiento",
      valor: props.formConocimiento.hora_conocimiento || "Sin capturar",
    },
    {
      etiqueta: "Sección 3 · Fecha de arribo al lugar",
      valor: formatFecha(props.formConocimiento.fecha_arribo) || "Sin capturar",
    },
    {
      etiqueta: "Sección 3 · Hora de arribo al lugar",
      valor: props.formConocimiento.hora_arribo || "Sin capturar",
    },
    ...[
      ["Calle / tramo", "calle"],
      ["Número exterior", "no_exterior"],
      ["Colonia", "colonia"],
      ["Municipio", "municipio"],
      ["Localidad", "localidad"],
      ["Entre calle", "entre_calle"],
      ["Y calle", "y_calle"],
      ["Brecha", "brecha"],
      ["Kilómetro", "kilometro"],
      ["Manzana", "manzana"],
      ["Lote", "lote"],
      ["Latitud", "latitud"],
      ["Longitud", "longitud"],
      ["Referencias", "referencias"],
      ["Fecha de inspección", "fecha_inspeccion"],
      ["Hora de inspección", "hora_inspeccion"],
      ["Tipo de lugar", "tipo_lugar"],
      ["Tipo de suelo", "tipo_suelo"],
      ["Condiciones del suelo", "condiciones_suelo"],
      ["Clima", "clima"],
      ["Iluminación", "iluminacion"],
    ].map(([etiqueta, campo]) => ({
      etiqueta: `Sección 4 · ${etiqueta}`,
      valor: props.formInspeccion[campo] || "Sin capturar",
    })),
    {
      etiqueta: "Sección 4 · Verificación de ubicación",
      valor: ({
        validada: "Validada por Nominatim",
        pendiente: "Pendiente de verificación",
        existente: "Ubicación ya registrada; no se verificó de nuevo",
        omitida: "Omitida",
        rechazada: "Rechazada",
      })[estadoValidacionUbicacion.value] || "Sin verificación en esta captura",
    },
    ...[
      ["¿Realizó la inspección?", "realizo_inspeccion"],
      ["¿Encontró algún objeto?", "encontro_objeto"],
      ["¿Preservó el lugar?", "preservo_lugar"],
      ["¿Realizó la priorización?", "realizo_priorizacion"],
    ].map(([etiqueta, campo]) => ({
      etiqueta: `Sección 4 · ${etiqueta}`,
      valor: props.formInspeccion[campo] === true
        ? "Sí"
        : props.formInspeccion[campo] === false
          ? "No"
          : "Sin capturar",
    })),
    {
      etiqueta: "Sección 4 · Tipo de riesgo",
      valor: props.formInspeccion.tipo_riesgo || "Sin riesgo",
    },
    {
      etiqueta: "Sección 4 · Especificación del riesgo",
      valor: props.formInspeccion.tipo_riesgo
        ? props.formInspeccion.especifique_riesgo || "Sin capturar"
        : "No aplica",
    },
    {
      etiqueta: `Sección 5 · Narrativa (${props.formNarracion.narrativa.length}/2507)`,
      valor: props.formNarracion.narrativa || "Sin capturar",
    },
    { etiqueta: "Sección 5 · Primer apellido del narrador", valor: props.formNarracion.datos.primer_apellido || "Sin capturar" },
    { etiqueta: "Sección 5 · Segundo apellido del narrador", valor: props.formNarracion.datos.segundo_apellido || "No aplica" },
    { etiqueta: "Sección 5 · Nombre(s) del narrador", valor: props.formNarracion.datos.nombres || "Sin capturar" },
    { etiqueta: "Sección 5 · Adscripción del narrador", valor: props.formNarracion.datos.adscripcion || "Sin capturar" },
    { etiqueta: "Sección 5 · Cargo/grado del narrador", valor: props.formNarracion.datos.cargo || "Sin capturar" },
    {
      etiqueta: "Sección 5 · Firma",
      valor: props.formNarracion.datos.firmo === true
        ? "Sí"
        : props.formNarracion.datos.firmo === false
          ? "No"
          : "Sin capturar",
    },
    {
      etiqueta: "Sección 5 · Clasificación del delito",
      valor: props.formNarracion.bienes.length
        ? props.formNarracion.bienes.map((delito) =>
          [delito.bien_juridico, delito.tipo_delito, delito.subtipo_delito, delito.especifica]
            .filter(Boolean)
            .join(" / "),
        ).join("; ")
        : "Ninguna",
    },
  ];
});

const faltanDatosPolicias = computed(() =>
  (props.formPolicias.arribo_multiple === "SI"
    && (!Number.isInteger(Number(props.formPolicias.cantidad_elementos))
      || Number(props.formPolicias.cantidad_elementos) < 2
      || Number(props.formPolicias.cantidad_elementos) > 999)),
);
const resumenAviso = computed(() => {
  const avisos = [];
  if (!form.receptor.nombres || !form.receptor.primer_apellido) {
    avisos.push("Falta capturar los datos de quien recibe la puesta a disposición.");
  }
  if (props.contextoPolicias.datosLegacyIncompletos) {
    avisos.push("Este IPH no tenía guardados entidad, municipio ni datos de arribo; verifica y guarda esas respuestas.");
  }
  if (
    props.formPolicias.arribo_multiple === "SI"
    && (!Number.isInteger(Number(props.formPolicias.cantidad_elementos))
      || Number(props.formPolicias.cantidad_elementos) < 2
      || Number(props.formPolicias.cantidad_elementos) > 999)
  ) {
    avisos.push("Falta indicar cuántos elementos arribaron (de 2 a 999) en el formulario completo.");
  }
  if (props.contextoConocimiento.errorCarga) {
    avisos.push(props.contextoConocimiento.errorCarga);
  }
  for (const [seccion, error] of Object.entries(props.erroresCargaSecciones)) {
    if (error) avisos.push(`${seccion}: ${error}`);
  }
  if (estadoValidacionUbicacion.value === "pendiente") {
    avisos.push("La ubicación está pendiente de verificación por Nominatim. Se conservaron las coordenadas y no se completó la dirección.");
  }
  return avisos.join(" ");
});
const resumenAvisoAcciones = [
  { etiqueta: "Abrir mapa y georreferenciación", modulo: "inspeccion_lugar" },
];
const resumenAvisoAccion = computed(() => {
  if (
    props.formPolicias.arribo_multiple === "SI"
    && (!Number.isInteger(Number(props.formPolicias.cantidad_elementos))
      || Number(props.formPolicias.cantidad_elementos) < 2
      || Number(props.formPolicias.cantidad_elementos) > 999)
  ) return "Abrir formulario completo";
  if (!form.receptor.nombres || !form.receptor.primer_apellido) return "Capturar receptor";
  return "";
});

function establecerRuta(ruta, valor) {
  const partes = ruta.split(".");
  if (partes.length === 1) {
    form[partes[0]] = valor;
    return;
  }
  let actual = form;
  for (let index = 0; index < partes.length - 1; index += 1) {
    if (!actual[partes[index]]) actual[partes[index]] = {};
    actual = actual[partes[index]];
  }
  actual[partes[partes.length - 1]] = valor;
}

function notificarCambioSeccion(numero, ruta, valor) {
  const anterior = ruta.split(".").reduce((actual, parte) => actual?.[parte], datos.value);
  if (JSON.stringify(anterior) !== JSON.stringify(valor)) emit("seccion-guiada-modificada", numero);
}

function actualizarCampo({ ruta, valor }) {
  errorGuardado.value = "";
  const campoPolicia = ruta.match(/^policias\.(.+)$/);
  if (campoPolicia) {
    notificarCambioSeccion(2, ruta, valor);
    emit("actualizar-policia", { ruta: campoPolicia[1], valor });
    return;
  }
  const campoConocimiento = ruta.match(/^conocimiento\.(.+)$/);
  if (campoConocimiento) {
    notificarCambioSeccion(3, ruta, valor);
    emit("actualizar-conocimiento", { ruta: campoConocimiento[1], valor });
    return;
  }
  const campoInspeccion = ruta.match(/^inspeccion\.(.+)$/);
  if (campoInspeccion) {
    notificarCambioSeccion(4, ruta, valor);
    emit("actualizar-inspeccion", { ruta: campoInspeccion[1], valor });
    return;
  }
  const campoNarracion = ruta.match(/^narracion\.(.+)$/);
  if (campoNarracion) {
    const texto = typeof valor === "string" ? valor : "";
    console.info("[IPH][S5][diagnóstico]", {
      momento: "componente_recibe_actualizacion",
      evento: "actualizar",
      propiedad: ruta,
      vacia: texto.trim().length === 0,
      longitud: texto.length,
      hora: new Date().toISOString(),
    });
    notificarCambioSeccion(5, ruta, valor);
    emit("actualizar-narracion", { ruta: campoNarracion[1], valor });
    return;
  }
  const coincideAnexo = ruta.match(/^anexos\.([A-G])\.entregado$/);
  if (coincideAnexo) {
    notificarCambioSeccion(1, ruta, valor);
    emit("actualizar-anexo", { clave: coincideAnexo[1], respuesta: valor });
    return;
  }
  notificarCambioSeccion(1, ruta, valor);
  establecerRuta(ruta, valor);
}

function manejarAccionSecundaria(accion) {
  if (accion.evento === "ningun-anexo") emit("ningun-anexo");
}

function validarObligatorios() {
  const faltan = [
    [form.fecha, "fecha de puesta a disposición"],
    [form.hora, "hora de puesta a disposición"],
    [form.responsable.primer_apellido, "primer apellido"],
    [form.responsable.nombres, "nombre"],
    [form.responsable.adscripcion, "adscripción"],
    [form.responsable.cargo, "cargo o grado"],
    [["SI", "NO"].includes(form.responsable.firma), "si se firmará la puesta"],
  ].filter(([valor]) => !valor).map(([, etiqueta]) => etiqueta);
  return faltan.length ? `Faltan datos obligatorios de la Sección 1: ${faltan.join(", ")}.` : "";
}

async function guardarSeccion(numero) {
  const validacionSeccion1 = numero === 1 ? validarObligatorios() : "";
  if (validacionSeccion1) return { ok: false, mensaje: validacionSeccion1 };
  // Misma regla con la que se calcula la palomita: si falta algo, no se guarda ni se avanza.
  const faltan = numero === 3
    ? faltantesSeccion3(props.formConocimiento)
    : numero === 4 ? faltantesSeccion4(props.formInspeccion) : [];
  if (faltan.length) {
    return { ok: false, mensaje: `Faltan datos obligatorios de la Sección ${numero}: ${faltan.join(", ")}.` };
  }
  if (numero === 1 && anexos.some(({ clave }) => ![true, false].includes(props.respuestasAnexos[clave]))) {
    return {
      ok: false,
      mensaje: "Responde los siete anexos antes de guardar la Sección 1.",
    };
  }
  const resultado = await props.guardarCompleto({ seccion: numero, validacionSeccion1 });
  if (resultado?.ok) emit("seccion-guiada-guardada", numero);
  return resultado;
}

async function guardar() {
  const validacionSeccion1 = validarObligatorios();
  guardando.value = true;
  errorGuardado.value = "";
  try {
    const resultado = await props.guardarCompleto({ validacionSeccion1 });
    if (!resultado?.ok) {
      errorGuardado.value = resultado?.mensaje || "No se completó el guardado. Revisa las secciones pendientes.";
    }
  } catch (error) {
    errorGuardado.value = "No se pudo completar el guardado. Tus respuestas siguen en esta captura; vuelve a intentarlo.";
  } finally {
    guardando.value = false;
  }
}

function revisarFormularioCompleto() {
  emit("abrir-modulo", "conocimiento_hecho");
}

function manejarAvisoResumen() {
  if (faltanDatosPolicias.value) {
    emit("revisar-seccion2");
    return;
  }
  emit("receptor");
}
</script>
