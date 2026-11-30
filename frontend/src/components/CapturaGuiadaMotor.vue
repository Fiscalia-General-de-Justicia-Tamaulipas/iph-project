<template>
  <section class="captura-guia" :aria-label="titulo">
    <header class="captura-guia-header">
      <div>
        <span>Captura guiada</span>
        <strong>{{ titulo }}</strong>
      </div>
      <div
        class="captura-guia-progreso"
        role="progressbar"
        :aria-valuenow="valorProgreso"
        aria-valuemin="1"
        :aria-valuemax="maximoProgreso"
      >
        <span>{{ textoProgreso }}</span>
        <div aria-hidden="true">
          <i :style="{ width: `${porcentajeProgreso}%` }"></i>
        </div>
      </div>
    </header>

    <div class="captura-guia-chat" ref="chat" aria-live="polite">
      <TransitionGroup name="captura-burbuja" tag="div" class="captura-guia-mensajes">
        <article
          v-for="mensaje in mensajes"
          :key="mensaje.id"
          class="captura-guia-conversacion"
        >
          <p class="captura-guia-burbuja sistema">{{ mensaje.pregunta }}</p>
          <p class="captura-guia-burbuja usuario">{{ mensaje.respuesta }}</p>
        </article>

        <article v-if="preguntaActual" :key="`actual-${preguntaActual.id}-${modoManual ? 'manual' : 'pregunta'}`" class="captura-guia-actual">
          <p class="captura-guia-burbuja sistema">{{ textoActual }}</p>
          <p v-if="respuestaPrecargadaActual" class="captura-guia-burbuja usuario">
            Respuesta actual: {{ respuestaPrecargadaActual }}
          </p>
        </article>
      </TransitionGroup>

      <div v-if="preguntaActual?.tipo === 'resumen'" class="captura-guia-resumen">
        <dl>
          <template v-for="item in resumenItems" :key="item.etiqueta">
            <dt>{{ item.etiqueta }}</dt>
            <dd>{{ item.valor }}</dd>
          </template>
        </dl>
        <div v-if="resumenAviso" class="captura-guia-aviso" role="alert">
          <span>{{ resumenAviso }}</span>
          <button v-if="resumenAvisoAccion" type="button" :disabled="guardando" @click="$emit('receptor')">
            {{ resumenAvisoAccion }}
          </button>
          <div v-if="resumenAvisoAcciones.length" class="captura-guia-aviso-acciones">
            <button
              v-for="accion in resumenAvisoAcciones"
              :key="accion.modulo"
              type="button"
              :disabled="guardando"
              @click="$emit('accion-resumen', accion.modulo)"
            >
              {{ accion.etiqueta }}
            </button>
          </div>
        </div>
        <p v-if="mensajeGuardado" class="captura-guia-exito" role="status">{{ mensajeGuardado }}</p>
        <p v-if="errorGuardado" class="captura-guia-error" role="alert">{{ errorGuardado }}</p>
        <div class="captura-guia-resumen-actions">
          <button type="button" class="captura-guia-secundario" :disabled="guardando" @click="$emit('revisar-formulario')">
            Revisar en formulario completo
          </button>
          <button type="button" class="captura-guia-principal" :disabled="guardando || guardado" @click="$emit('guardar')">
            {{ guardando ? "Guardando..." : guardado ? "Secciones guardadas" : errorGuardado ? "Reintentar guardado" : "Guardar captura" }}
          </button>
        </div>
      </div>

      <div v-else-if="preguntaActual" class="captura-guia-respuestas">
        <template v-if="preguntaActual.tipo === 'saludo'">
          <button type="button" class="captura-guia-principal" @click="responder('Comenzar')">
            Comenzar
          </button>
        </template>

        <template v-else-if="preguntaActual.tipo === 'continuar'">
          <button type="button" class="captura-guia-principal" @click="responder('Continuar')">
            Continuar
          </button>
        </template>

        <template v-else-if="preguntaActual.tipo === 'ubicacion'">
          <div v-if="ubicacionRegistrada" class="captura-guia-ubicacion-actual">
            <p><strong>Ubicación ya registrada:</strong> {{ textoUbicacionActual }}</p>
            <p v-if="estadoVerificacionUbicacion === 'pendiente'" role="status">
              Ubicación pendiente de verificación.
            </p>
            <button type="button" class="captura-guia-principal" @click="conservarUbicacion">
              Conservarla
            </button>
            <button type="button" class="captura-guia-secundario" @click="mapaAbierto = true">
              Cambiar en mapa
            </button>
          </div>
          <template v-else>
            <button type="button" class="captura-guia-principal" @click="mapaAbierto = true">
              Elegir en mapa
            </button>
            <button type="button" class="captura-guia-secundario" @click="abrirCapturaManual">
              Escribir coordenadas
            </button>
            <button type="button" class="captura-guia-secundario" @click="omitirUbicacion">
              Omitir
            </button>
          </template>

          <div v-if="capturaManualUbicacion" class="captura-guia-coordenadas">
            <label class="captura-guia-campo">
              <span>Latitud</span>
              <input v-model="latitudManual" type="text" inputmode="decimal" autocomplete="off" />
            </label>
            <label class="captura-guia-campo">
              <span>Longitud</span>
              <input v-model="longitudManual" type="text" inputmode="decimal" autocomplete="off" />
            </label>
            <button
              type="button"
              class="captura-guia-principal"
              :disabled="respuestaProcesando"
              @click="validarCoordenadasManuales"
            >
              {{ respuestaProcesando ? "Verificando..." : "Validar ubicación" }}
            </button>
          </div>

          <InspeccionLugarMapa
            :abierto="mapaAbierto"
            :ubicacion-inicial="{ latitud: obtenerValor('inspeccion.latitud'), longitud: obtenerValor('inspeccion.longitud') }"
            permitir-pendiente
            mostrar-alternativa-manual
            @cerrar="mapaAbierto = false"
            @seleccionar="procesarUbicacionMapa"
            @usar-coordenadas="abrirCapturaManualDesdeMapa"
            @rechazar="rechazarUbicacionMapa"
          />
        </template>

        <template v-else-if="preguntaActual.tipo === 'seleccion_botones'">
          <div class="captura-guia-opciones-botones" role="group" :aria-label="textoActual">
            <button
              v-for="opcion in opcionesCatalogo"
              :key="opcion.value"
              type="button"
              class="captura-guia-opcion"
              :class="{ 'is-current': String(valorActualFormulario) === String(opcion.value) }"
              :aria-pressed="String(valorActualFormulario) === String(opcion.value)"
              @click="seleccionarOpcion(opcion.value)"
            >
              {{ opcion.label }}
            </button>
          </div>
        </template>

        <template v-else-if="esSugerencia && !modoManual">
          <button type="button" class="captura-guia-principal" @click="aceptarSugerencia">
            Sí
          </button>
          <button type="button" class="captura-guia-secundario" @click="modoManual = true">
            No
          </button>
        </template>

        <template v-else-if="preguntaActual.tipo === 'si_no' && !modoManual">
          <button type="button" class="captura-guia-principal" :disabled="respuestaProcesando" @click="responderSiNo('SI')">
            Sí
          </button>
          <button type="button" class="captura-guia-secundario" :disabled="respuestaProcesando" @click="responderSiNo('NO')">
            No
          </button>
        </template>

        <template v-else-if="esSeleccionCatalogo">
          <div class="captura-guia-catalogo">
            <label :for="`buscar-${preguntaActual.id}`">Buscar en el catálogo</label>
            <input
              :id="`buscar-${preguntaActual.id}`"
              v-model="filtroCatalogo"
              type="search"
              autocomplete="off"
              placeholder="Escribe para filtrar"
            />
            <label :for="`captura-${preguntaActual.id}`">Selecciona una opción</label>
            <select
              :id="`captura-${preguntaActual.id}`"
              v-model="valorCaptura"
              :required="Boolean(preguntaActual.obligatorio)"
            >
              <option value="">-- SELECCIONE --</option>
              <option
                v-for="opcion in opcionesCatalogoFiltradas"
                :key="opcion.value"
                :value="opcion.value"
              >
                {{ opcion.label }}
              </option>
            </select>
            <span v-if="!opcionesCatalogo.length && preguntaActual.dependeDe" class="captura-guia-catalogo-ayuda">
              No hay opciones disponibles para la selección anterior.
            </span>
          </div>
          <button type="button" class="captura-guia-principal" @click="capturarTexto">
            Continuar
          </button>
        </template>

        <template v-else-if="preguntaActual.tipo === 'texto_largo'">
          <label :for="`captura-${preguntaActual.id}`" class="captura-guia-campo">
            <span>{{ etiquetaCampo }}</span>
            <textarea
              :id="`captura-${preguntaActual.id}`"
              v-model="valorCaptura"
              rows="6"
              :required="Boolean(preguntaActual.obligatorio)"
              :maxlength="longitudMaxima"
            />
            <small v-if="preguntaActual.maxlength" class="captura-guia-contador">
              {{ valorCaptura.length }}/{{ preguntaActual.maxlength }}
            </small>
          </label>
          <button type="button" class="captura-guia-principal" @click="capturarTexto">
            Continuar
          </button>
        </template>

        <template v-else>
          <label :for="`captura-${preguntaActual.id}`" class="captura-guia-campo">
            <span>{{ etiquetaCampo }}</span>
            <input
              :id="`captura-${preguntaActual.id}`"
              v-model="valorCaptura"
              :type="tipoEntrada"
              :required="Boolean(preguntaActual.obligatorio)"
              :maxlength="longitudMaxima"
              :min="preguntaActual.min"
              :max="preguntaActual.max"
              :step="preguntaActual.step"
              autocomplete="off"
            />
          </label>
          <button type="button" class="captura-guia-principal" @click="capturarTexto">
            Continuar
          </button>
        </template>

        <button
          v-if="preguntaActual.accionSecundaria"
          type="button"
          class="captura-guia-secundario"
          :disabled="respuestaProcesando"
          @click="ejecutarAccionSecundaria"
        >
          {{ preguntaActual.accionSecundaria.etiqueta }}
        </button>
        <button
          v-if="preguntaActual.id === 'confirmar_ubicacion' && estadoVerificacionUbicacion === 'pendiente'"
          type="button"
          class="captura-guia-secundario"
          :disabled="respuestaProcesando"
          @click="reintentarVerificacionUbicacion"
        >
          Reintentar verificación
        </button>
        <p v-if="errorValidacion" class="captura-guia-error" role="alert">{{ errorValidacion }}</p>
      </div>
    </div>

    <footer class="captura-guia-footer">
      <button
        type="button"
        class="captura-guia-atras"
        :disabled="guardando || (indiceActual === 0 && !modoManual)"
        @click="atras"
      >
        Atrás
      </button>
    </footer>
  </section>
</template>

<script setup>
import { computed, nextTick, onMounted, ref, watch } from "vue";
import InspeccionLugarMapa from "./InspeccionLugarMapa.vue";
import {
  camposDireccionMapa,
  verificarCoordenadasTamaulipas,
} from "../views/modulos/capturaGuiada/InspeccionLugarMapa";

const props = defineProps({
  preguntas: { type: Array, required: true },
  datos: { type: Object, required: true },
  contexto: { type: Object, default: () => ({}) },
  inicioPreguntaId: { type: String, default: "" },
  titulo: { type: String, default: "Puesta a disposición" },
  resumenItems: { type: Array, default: () => [] },
  guardando: { type: Boolean, default: false },
  errorGuardado: { type: String, default: "" },
  resumenAviso: {
    type: String,
    default: "Falta capturar los datos de quien recibe la puesta a disposición",
  },
  resumenAvisoAccion: { type: String, default: "Capturar receptor" },
  resumenAvisoAcciones: { type: Array, default: () => [] },
  mensajeGuardado: { type: String, default: "" },
  guardado: { type: Boolean, default: false },
});

const emit = defineEmits([
  "actualizar",
  "guardar",
  "revisar-formulario",
  "receptor",
  "accion-secundaria",
  "accion-resumen",
  "estado-ubicacion",
]);

const indiceActual = ref(0);
const modoManual = ref(false);
const valorCaptura = ref("");
const errorValidacion = ref("");
const respuestas = ref({});
const respuestasPrecargadas = ref(new Set());
const mensajes = ref([]);
const chat = ref(null);
const respuestaProcesando = ref(false);
const filtroCatalogo = ref("");
const mapaAbierto = ref(false);
const capturaManualUbicacion = ref(false);
const latitudManual = ref("");
const longitudManual = ref("");
const estadoVerificacionUbicacion = ref("");

const ubicacionRegistrada = computed(() =>
  Boolean(obtenerValor("inspeccion.latitud") && obtenerValor("inspeccion.longitud")),
);
const textoUbicacionActual = computed(() => {
  const inspeccion = props.datos.inspeccion || {};
  const direccion = [inspeccion.calle, inspeccion.colonia, inspeccion.municipio].filter(Boolean).join(", ");
  return direccion || `${inspeccion.latitud}, ${inspeccion.longitud}`;
});

const preguntasActivas = computed(() => props.preguntas.filter((pregunta) =>
  pregunta.id === "resumen" ||
  !pregunta.mostrarSi ||
  pregunta.mostrarSi(props.datos, respuestas.value, props.contexto),
));

const preguntaActual = computed(() => preguntasActivas.value[indiceActual.value] || null);
const progresoActual = computed(() => Math.min(indiceActual.value + 1, preguntasActivas.value.length));
const progresoAnexo = computed(() => preguntaActual.value?.progreso || null);
const valorProgreso = computed(() => progresoAnexo.value?.actual ?? progresoActual.value);
const maximoProgreso = computed(() => progresoAnexo.value?.total ?? preguntasActivas.value.length);
const textoProgreso = computed(() =>
  progresoAnexo.value?.etiqueta || `Pregunta ${progresoActual.value} de ${preguntasActivas.value.length}`,
);
const porcentajeProgreso = computed(() => {
  const total = maximoProgreso.value || 1;
  return Math.round((valorProgreso.value / total) * 100);
});

function textoPregunta(pregunta) {
  if (!pregunta) return "";
  if (typeof pregunta.pregunta === "function") {
    return pregunta.pregunta(props.datos, respuestas.value, props.contexto);
  }
  return pregunta.pregunta;
}

const textoActual = computed(() => textoPregunta(preguntaActual.value));
const respuestaPrecargadaActual = computed(() => {
  const pregunta = preguntaActual.value;
  if (!pregunta) return "";
  if (["saludo", "continuar", "resumen"].includes(pregunta.tipo)) return "";
  const respuestaInicial = obtenerRespuestaInicial(pregunta);
  const valor = Object.prototype.hasOwnProperty.call(respuestas.value, pregunta.id)
    ? respuestas.value[pregunta.id]
    : respuestasPrecargadas.value.has(pregunta.id)
      ? respuestas.value[pregunta.id]
      : respuestaInicial || (pregunta.campoFormulario ? obtenerValor(pregunta.campoFormulario) : "");
  if (valor === "SI") return "Sí";
  if (valor === "NO") return "No";
  if (valor == null || valor === "") return "";
  if (esSeleccionCatalogo.value) {
    const opciones = typeof pregunta.opciones === "function"
      ? pregunta.opciones(props.datos, respuestas.value, props.contexto)
      : pregunta.opciones;
    const opcion = (opciones || []).find((item) =>
      String(typeof item === "string" ? item : item.value) === String(valor),
    );
    if (opcion) return typeof opcion === "string" ? opcion : opcion.label;
  }
  return String(valor) === "NO APLICA" ? "No aplica" : String(valor);
});

const esSugerencia = computed(() => {
  if (!preguntaActual.value) return false;
  if (typeof preguntaActual.value.sugerencia !== "function") return false;
  return Boolean(preguntaActual.value.sugerencia(props.datos, respuestas.value, props.contexto));
});

const esSeleccionCatalogo = computed(() =>
  ["seleccion_botones", "seleccion_busqueda", "seleccion_dependiente"].includes(preguntaActual.value?.tipo),
);
const valorActualFormulario = computed(() => preguntaActual.value?.campoFormulario
  ? obtenerValor(preguntaActual.value.campoFormulario)
  : "");
const opcionesCatalogo = computed(() => {
  const pregunta = preguntaActual.value;
  if (!pregunta || !esSeleccionCatalogo.value) return [];
  const opciones = typeof pregunta.opciones === "function"
    ? pregunta.opciones(props.datos, respuestas.value, props.contexto)
    : pregunta.opciones;
  return (opciones || []).map((opcion) => typeof opcion === "string"
    ? { value: opcion, label: opcion }
    : opcion);
});
const opcionesCatalogoFiltradas = computed(() => {
  const filtro = normalizarTexto(filtroCatalogo.value);
  if (!filtro) return opcionesCatalogo.value;
  return opcionesCatalogo.value.filter((opcion) =>
    normalizarTexto(opcion.label).includes(filtro),
  );
});
const tipoEntrada = computed(() => {
  if (preguntaActual.value?.tipo === "fecha") return "date";
  if (preguntaActual.value?.tipo === "hora") return "time";
  if (preguntaActual.value?.tipo === "numero") return "number";
  if (preguntaActual.value?.tipo === "url") return "url";
  return "text";
});
const longitudMaxima = computed(() =>
  preguntaActual.value?.maxlength || (preguntaActual.value?.tipo === "texto" ? 150 : undefined),
);
const etiquetaCampo = computed(() => {
  const etiquetas = {
    fecha: "Fecha",
    hora: "Hora",
    numero: "Coordenada",
    texto_largo: "Respuesta",
    texto: "Respuesta",
  };
  return etiquetas[preguntaActual.value?.tipo] || "Respuesta";
});

function obtenerValor(ruta) {
  return ruta.split(".").reduce((actual, parte) => actual?.[parte], props.datos);
}

function establecerValor(ruta, valor) {
  emit("actualizar", { ruta, valor });
}

function normalizarTexto(valor) {
  return String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase();
}

function etiquetaOpcion(valor) {
  return opcionesCatalogo.value.find((opcion) => opcion.value === valor)?.label || valor;
}

function desplazarAlFinal() {
  nextTick(() => {
    if (chat.value) chat.value.scrollTop = chat.value.scrollHeight;
  });
}

function actualizarEstadoUbicacion(estado) {
  estadoVerificacionUbicacion.value = estado;
  emit("estado-ubicacion", estado);
}

function limpiarDireccionDerivada() {
  for (const campo of camposDireccionMapa()) {
    establecerValor(`inspeccion.${campo}`, "");
    delete respuestas.value[campo];
    respuestasPrecargadas.value.delete(campo);
    mensajes.value = mensajes.value.filter((mensaje) => !mensaje.id.startsWith(`${campo}-`));
  }
}

function aplicarUbicacionVerificada(ubicacion) {
  limpiarDireccionDerivada();
  establecerValor("inspeccion.latitud", String(ubicacion.latitud));
  establecerValor("inspeccion.longitud", String(ubicacion.longitud));
  for (const campo of camposDireccionMapa()) {
    const valor = ubicacion[campo];
    if (!valor) continue;
    establecerValor(`inspeccion.${campo}`, String(valor));
    respuestas.value[campo] = String(valor);
    respuestasPrecargadas.value.add(campo);
  }
  actualizarEstadoUbicacion(ubicacion.estadoValidacion);
}

async function registrarUbicacion(ubicacion, origen) {
  aplicarUbicacionVerificada(ubicacion);
  capturaManualUbicacion.value = false;
  mapaAbierto.value = false;
  respuestas.value.ubicacion = origen;
  errorValidacion.value = "";
  const respuesta = ubicacion.estadoValidacion === "pendiente"
    ? `Coordenadas ${ubicacion.latitud}, ${ubicacion.longitud}. Ubicación pendiente de verificación.`
    : `Ubicación validada: ${ubicacion.latitud}, ${ubicacion.longitud}.`;
  await nextTick();
  registrarMensaje(respuesta, preguntaActual.value);
  avanzar();
}

async function procesarUbicacionMapa(ubicacion) {
  await registrarUbicacion(ubicacion, "MAPA");
}

function rechazarUbicacionMapa({ latitud, longitud }) {
  const latitudActual = Number(obtenerValor("inspeccion.latitud"));
  const longitudActual = Number(obtenerValor("inspeccion.longitud"));
  if (latitudActual !== latitud || longitudActual !== longitud) return;
  limpiarDireccionDerivada();
  establecerValor("inspeccion.latitud", "");
  establecerValor("inspeccion.longitud", "");
  respuestas.value.ubicacion = "RECHAZADA";
  actualizarEstadoUbicacion("rechazada");
  errorValidacion.value = "La ubicación fue rechazada porque Nominatim confirmó que está fuera de Tamaulipas.";
}

function abrirCapturaManual() {
  latitudManual.value = obtenerValor("inspeccion.latitud") || "";
  longitudManual.value = obtenerValor("inspeccion.longitud") || "";
  capturaManualUbicacion.value = true;
}

function abrirCapturaManualDesdeMapa() {
  mapaAbierto.value = false;
  abrirCapturaManual();
}

async function validarCoordenadasManuales() {
  errorValidacion.value = "";
  const latitudTexto = latitudManual.value.trim().replace(",", ".");
  const longitudTexto = longitudManual.value.trim().replace(",", ".");
  const latitud = Number(latitudTexto);
  const longitud = Number(longitudTexto);
  if (!latitudTexto || !longitudTexto || !Number.isFinite(latitud) || !Number.isFinite(longitud)) {
    errorValidacion.value = "Ingresa una latitud y longitud numéricas.";
    return;
  }

  respuestaProcesando.value = true;
  try {
    const resultado = await verificarCoordenadasTamaulipas(latitud, longitud);
    if (resultado.estado === "fuera_limites") {
      errorValidacion.value = "Las coordenadas están fuera de los límites geográficos de Tamaulipas.";
      return;
    }
    if (resultado.estado === "fuera_estado") {
      errorValidacion.value = "La ubicación confirmada por Nominatim está fuera de Tamaulipas.";
      return;
    }
    await registrarUbicacion({
      latitud: latitud.toFixed(7),
      longitud: longitud.toFixed(7),
      ...resultado.direccion,
      estadoValidacion: resultado.estado,
    }, "MANUAL");
  } finally {
    respuestaProcesando.value = false;
  }
}

async function reintentarVerificacionUbicacion() {
  errorValidacion.value = "";
  respuestaProcesando.value = true;
  try {
    const resultado = await verificarCoordenadasTamaulipas(
      Number(obtenerValor("inspeccion.latitud")),
      Number(obtenerValor("inspeccion.longitud")),
    );
    if (resultado.estado === "fuera_limites" || resultado.estado === "fuera_estado") {
      limpiarDireccionDerivada();
      establecerValor("inspeccion.latitud", "");
      establecerValor("inspeccion.longitud", "");
      actualizarEstadoUbicacion("rechazada");
      errorValidacion.value = "La ubicación fue rechazada porque está fuera de Tamaulipas. Selecciona otra ubicación.";
      irAPregunta("ubicacion");
      return;
    }
    aplicarUbicacionVerificada({
      latitud: obtenerValor("inspeccion.latitud"),
      longitud: obtenerValor("inspeccion.longitud"),
      ...resultado.direccion,
      estadoValidacion: resultado.estado,
    });
    if (resultado.estado === "pendiente") {
      errorValidacion.value = "La ubicación sigue pendiente de verificación. Conservé las coordenadas; puedes reintentar más tarde.";
    }
  } finally {
    respuestaProcesando.value = false;
  }
}

function marcarDireccionActualComoPrecargada() {
  for (const campo of camposDireccionMapa()) {
    const valor = obtenerValor(`inspeccion.${campo}`);
    if (!valor) continue;
    respuestas.value[campo] = String(valor);
    respuestasPrecargadas.value.add(campo);
  }
}

function conservarUbicacion() {
  marcarDireccionActualComoPrecargada();
  respuestas.value.ubicacion = "CONSERVAR";
  if (!["validada", "pendiente"].includes(estadoVerificacionUbicacion.value)) {
    actualizarEstadoUbicacion("existente");
  }
  registrarMensaje("Conservar ubicación ya registrada", preguntaActual.value);
  irAPregunta("calle");
}

function omitirUbicacion() {
  respuestas.value.ubicacion = "OMITIR";
  actualizarEstadoUbicacion("omitida");
  registrarMensaje("Omitir ubicación", preguntaActual.value);
  irAPregunta("calle");
}

function irAPregunta(id) {
  const indice = preguntasActivas.value.findIndex((pregunta) => pregunta.id === id);
  if (indice < 0) return;
  modoManual.value = false;
  valorCaptura.value = "";
  indiceActual.value = avanzarSobreRespuestasIniciales(indice);
  desplazarAlFinal();
}

function obtenerRespuestaInicial(pregunta) {
  return typeof pregunta.respuestaInicial === "function"
    ? pregunta.respuestaInicial(props.datos, respuestas.value, props.contexto)
    : pregunta.respuestaInicial;
}

function avanzarSobreRespuestasIniciales(indice) {
  let siguienteIndice = Math.min(indice, preguntasActivas.value.length - 1);
  while (siguienteIndice < preguntasActivas.value.length) {
    const pregunta = preguntasActivas.value[siguienteIndice];
    if (respuestasPrecargadas.value.has(pregunta.id)) {
      siguienteIndice += 1;
      continue;
    }
    if (Object.prototype.hasOwnProperty.call(respuestas.value, pregunta.id)) break;

    const respuesta = obtenerRespuestaInicial(pregunta);
    if (!["SI", "NO"].includes(respuesta) || pregunta.confirmarRespuestaInicial) break;

    respuestas.value[pregunta.id] = respuesta;
    respuestasPrecargadas.value.add(pregunta.id);
    registrarMensaje(
      respuesta === "SI" ? "Sí (respuesta actual)" : "No (respuesta actual)",
      pregunta,
    );
    siguienteIndice += 1;
  }
  return Math.min(siguienteIndice, preguntasActivas.value.length - 1);
}

function avanzar() {
  modoManual.value = false;
  errorValidacion.value = "";
  valorCaptura.value = "";
  indiceActual.value = avanzarSobreRespuestasIniciales(indiceActual.value + 1);
  desplazarAlFinal();
}

function registrarMensaje(respuesta, pregunta = preguntaActual.value) {
  if (!pregunta) return;
  mensajes.value.push({
    id: `${pregunta.id}-${mensajes.value.length}`,
    pregunta: textoPregunta(pregunta),
    respuesta,
  });
  desplazarAlFinal();
}

function responder(respuesta) {
  respuestas.value[preguntaActual.value.id] = "SI";
  registrarMensaje(respuesta);
  avanzar();
}

function aceptarSugerencia() {
  const pregunta = preguntaActual.value;
  const valor = pregunta.sugerencia(props.datos, respuestas.value, props.contexto);
  establecerValor(pregunta.campoFormulario, valor);
  respuestas.value[pregunta.id] = "SI";
  registrarMensaje("Sí");
  avanzar();
}

async function responderSiNo(valor) {
  const pregunta = preguntaActual.value;
  const destinoConfigurado = valor === "SI" ? pregunta.destinoSi : pregunta.destinoNo;
  respuestaProcesando.value = true;
  errorValidacion.value = "";
  try {
    if (
      typeof pregunta.confirmarCambio === "function" &&
      !(await pregunta.confirmarCambio(valor, props.datos, respuestas.value, props.contexto))
    ) return;

    respuestasPrecargadas.value.delete(pregunta.id);
    respuestas.value[pregunta.id] = valor;

    if (typeof pregunta.alResponder === "function") {
      const cambios = await pregunta.alResponder(valor, props.datos, respuestas.value, props.contexto);
      for (const [ruta, nuevoValor] of Object.entries(cambios || {})) {
        establecerValor(ruta, nuevoValor);
      }
    } else if (pregunta.id === "numero_expediente") {
      if (valor === "NO") establecerValor("no_expediente", "");
    } else if (pregunta.id === "responsable_sesion") {
      if (valor === "SI") {
        establecerValor("responsable.primer_apellido", props.contexto.primerApellido || "");
        establecerValor("responsable.segundo_apellido", props.contexto.segundoApellido || "");
        establecerValor("responsable.nombres", props.contexto.nombres || "");
        establecerValor("responsable.adscripcion", props.contexto.adscripcion || "");
        establecerValor("responsable.cargo", props.contexto.cargo || "");
      }
    } else if (pregunta.campoFormulario) {
      establecerValor(pregunta.campoFormulario, valor);
    }

    registrarMensaje(valor === "SI" ? "Sí" : "No");
    if (destinoConfigurado) {
      await nextTick();
      const destino = typeof destinoConfigurado === "function"
        ? destinoConfigurado(props.datos, respuestas.value, props.contexto)
        : destinoConfigurado;
      const indiceDestino = preguntasActivas.value.findIndex((item) => item.id === destino);
      if (indiceDestino >= 0) {
        modoManual.value = false;
        valorCaptura.value = "";
        indiceActual.value = indiceDestino;
        desplazarAlFinal();
      } else {
        avanzar();
      }
    } else {
      avanzar();
    }
  } catch (error) {
    console.error("No se pudo verificar el cambio de respuesta:", error);
    errorValidacion.value = error.response?.data?.msg || error.message || "No se pudo verificar la información guardada. Inténtalo de nuevo.";
  } finally {
    respuestaProcesando.value = false;
  }
}

async function ejecutarAccionSecundaria() {
  const accion = preguntaActual.value?.accionSecundaria;
  if (!accion || respuestaProcesando.value) return;

  respuestaProcesando.value = true;
  errorValidacion.value = "";
  try {
    if (
      typeof accion.confirmar === "function" &&
      !(await accion.confirmar(props.datos, respuestas.value, props.contexto))
    ) return;

    for (const [ruta, valor] of Object.entries(accion.actualizar || {})) {
      establecerValor(ruta, valor);
    }
    emit("accion-secundaria", accion);
    registrarMensaje(accion.respuesta || accion.etiqueta);
    const indiceDestino = preguntasActivas.value.findIndex((pregunta) => pregunta.id === accion.destino);
    if (indiceDestino >= 0) {
      modoManual.value = false;
      indiceActual.value = indiceDestino;
      desplazarAlFinal();
      return;
    }
    avanzar();
  } catch (error) {
    console.error("No se pudo confirmar la acción de anexos:", error);
    errorValidacion.value = error.response?.data?.msg || error.message || "No se pudo verificar la información guardada. Inténtalo de nuevo.";
  } finally {
    respuestaProcesando.value = false;
  }
}

function capturarTexto() {
  const pregunta = preguntaActual.value;
  const valor = valorCaptura.value.trim();
  if (pregunta.obligatorio && !valor) {
    errorValidacion.value = "Este dato es obligatorio.";
    return;
  }
  if (pregunta.tipo === "numero" && valor !== "") {
    const numero = Number(valor);
    if (!Number.isFinite(numero) || (pregunta.min != null && numero < pregunta.min)
      || (pregunta.max != null && numero > pregunta.max)) {
      errorValidacion.value = `Ingresa un número válido${pregunta.min != null && pregunta.max != null
        ? ` entre ${pregunta.min} y ${pregunta.max}`
        : ""}.`;
      return;
    }
  }
  if (pregunta.tipo === "url" && valor) {
    try {
      const url = new URL(valor);
      if (!["http:", "https:"].includes(url.protocol)) throw new Error("Protocolo no válido");
    } catch {
      errorValidacion.value = "Ingresa una URL válida.";
      return;
    }
  }
  if (pregunta.campoFormulario) {
    const valorAnterior = obtenerValor(pregunta.campoFormulario);
    establecerValor(pregunta.campoFormulario, valor);
    if (valorAnterior !== valor) {
      for (const ruta of pregunta.limpiarCampos || []) {
        establecerValor(ruta, "");
        for (const preguntaDependiente of props.preguntas) {
          if (preguntaDependiente.campoFormulario !== ruta) continue;
          delete respuestas.value[preguntaDependiente.id];
          respuestasPrecargadas.value.delete(preguntaDependiente.id);
          mensajes.value = mensajes.value.filter((mensaje) =>
            !mensaje.id.startsWith(`${preguntaDependiente.id}-`),
          );
        }
      }
      for (const id of pregunta.limpiarPreguntasDependientes || []) {
        delete respuestas.value[id];
        respuestasPrecargadas.value.delete(id);
      }
    }
  }
  respuestas.value[pregunta.id] = valor;
  registrarMensaje((esSeleccionCatalogo.value ? etiquetaOpcion(valor) : valor) || "Sin dato");
  avanzar();
}

function seleccionarOpcion(valor) {
  valorCaptura.value = valor;
  capturarTexto();
}

function atras() {
  errorValidacion.value = "";
  if (mapaAbierto.value) {
    mapaAbierto.value = false;
    return;
  }
  if (capturaManualUbicacion.value) {
    capturaManualUbicacion.value = false;
    return;
  }
  if (modoManual.value) {
    modoManual.value = false;
    valorCaptura.value = "";
    return;
  }
  if (indiceActual.value <= 0) return;

  const anteriorId = preguntasActivas.value[indiceActual.value - 1]?.id;
  modoManual.value = false;
  nextTick(() => {
    const nuevoIndice = preguntasActivas.value.findIndex((pregunta) => pregunta.id === anteriorId);
    indiceActual.value = nuevoIndice >= 0 ? nuevoIndice : Math.max(0, indiceActual.value - 1);
  });
  const anterior = anteriorId
    ? preguntasActivas.value.find((pregunta) => pregunta.id === anteriorId)
    : null;
  valorCaptura.value = anterior?.campoFormulario ? obtenerValor(anterior.campoFormulario) || "" : "";
  desplazarAlFinal();
}

watch(preguntaActual, (actual) => {
  modoManual.value = false;
  valorCaptura.value = actual?.campoFormulario ? obtenerValor(actual.campoFormulario) || "" : "";
  filtroCatalogo.value = "";
  errorValidacion.value = "";
  desplazarAlFinal();
});

watch(() => props.datos, desplazarAlFinal, { deep: true });

onMounted(() => {
  if (!props.inicioPreguntaId) return;
  const indiceInicial = preguntasActivas.value.findIndex((pregunta) => pregunta.id === props.inicioPreguntaId);
  if (indiceInicial < 0) return;
  const preguntaInicial = preguntasActivas.value[indiceInicial];
  const respuestaInicial = obtenerRespuestaInicial(preguntaInicial);
  indiceActual.value = indiceInicial;
  if (["SI", "NO"].includes(respuestaInicial)) {
    respuestas.value[preguntaInicial.id] = respuestaInicial;
    respuestasPrecargadas.value.add(preguntaInicial.id);
  }
  desplazarAlFinal();
});
</script>

<style scoped>
.captura-guia {
  --guinda-chat: #6b1d3f;
  display: grid;
  min-height: 520px;
  grid-template-rows: auto minmax(330px, 1fr) auto;
  overflow: hidden;
  border: 1px solid #d8d8d8;
  border-radius: 12px;
  background: #f7f7f7;
  color: #292929;
}

.captura-guia-header {
  display: flex;
  min-height: 72px;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.8rem 1rem;
  border-bottom: 1px solid #dedede;
  background: #fff;
}

.captura-guia-header > div:first-child {
  display: grid;
  gap: 0.15rem;
}

.captura-guia-header span {
  color: #777;
  font-size: 0.68rem;
  font-weight: 700;
  text-transform: uppercase;
}

.captura-guia-header strong {
  font-size: 0.9rem;
}

.captura-guia-progreso {
  width: min(250px, 42%);
}

.captura-guia-progreso > span {
  display: block;
  margin-bottom: 0.35rem;
  text-align: right;
}

.captura-guia-progreso > div {
  height: 5px;
  overflow: hidden;
  border-radius: 999px;
  background: #dedede;
}

.captura-guia-progreso i {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--guinda-chat);
  transition: width 280ms ease;
}

.captura-guia-chat {
  max-height: 470px;
  overflow-y: auto;
  padding: 1rem;
}

.captura-guia-mensajes {
  display: grid;
  gap: 0.65rem;
}

.captura-guia-conversacion,
.captura-guia-actual {
  display: grid;
  gap: 0.35rem;
}

.captura-guia-burbuja {
  width: fit-content;
  max-width: min(78%, 660px);
  margin: 0;
  padding: 0.72rem 0.85rem;
  border-radius: 16px;
  font-size: 0.82rem;
  line-height: 1.42;
}

.captura-guia-burbuja.sistema {
  justify-self: start;
  border-bottom-left-radius: 4px;
  background: #e8e8e8;
  color: #3d3d3d;
}

.captura-guia-burbuja.usuario {
  justify-self: end;
  border-bottom-right-radius: 4px;
  background: #343434;
  color: #fff;
}

.captura-guia-respuestas {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.55rem;
  margin-top: 0.8rem;
}

.captura-guia-respuestas button,
.captura-guia-resumen-actions button,
.captura-guia-atras {
  min-height: 44px;
  padding: 0.65rem 1rem;
  border-radius: 8px;
  font-size: 0.78rem;
  font-weight: 800;
}

.captura-guia-principal {
  border: 1px solid var(--guinda-chat);
  background: var(--guinda-chat);
  color: #fff;
}

.captura-guia-opciones-botones {
  display: grid;
  width: 100%;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 170px), 1fr));
  gap: 0.55rem;
}

.captura-guia-opcion {
  min-height: 44px;
  padding: 0.65rem 0.75rem;
  border: 1px solid var(--guinda-chat);
  border-radius: 8px;
  background: #fff;
  color: var(--guinda-chat);
  font-size: 0.75rem;
  font-weight: 800;
}

.captura-guia-opcion.is-current,
.captura-guia-opcion:hover {
  background: var(--guinda-chat);
  color: #fff;
}

.captura-guia-secundario,
.captura-guia-atras {
  border: 1px solid #cfcfcf;
  background: #fff;
  color: #555;
}

.captura-guia-campo {
  display: grid;
  width: 100%;
  gap: 0.35rem;
  color: #555;
  font-size: 0.72rem;
  font-weight: 700;
}

.captura-guia-ubicacion-actual,
.captura-guia-coordenadas {
  display: grid;
  width: 100%;
  gap: 0.55rem;
}

.captura-guia-ubicacion-actual p {
  margin: 0;
  color: #555;
  font-size: 0.78rem;
  line-height: 1.45;
}

.captura-guia-coordenadas {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  padding: 0.75rem;
  border: 1px solid #dedede;
  border-radius: 8px;
  background: #fff;
}

.captura-guia-coordenadas button {
  grid-column: 1 / -1;
}

.captura-guia-campo input,
.captura-guia-campo textarea {
  width: 100%;
  min-height: 44px;
  padding: 0.6rem 0.75rem;
  border: 1px solid #bbb;
  border-radius: 8px;
  background: #fff;
  color: #292929;
  font-size: 0.85rem;
}

.captura-guia-contador {
  justify-self: end;
  color: #777;
  font-size: 0.7rem;
  font-weight: 400;
}

.captura-guia-catalogo {
  display: grid;
  width: 100%;
  gap: 0.35rem;
  color: #555;
  font-size: 0.72rem;
  font-weight: 700;
}

.captura-guia-catalogo input,
.captura-guia-catalogo select {
  width: 100%;
  min-height: 44px;
  padding: 0.6rem 0.75rem;
  border: 1px solid #bbb;
  border-radius: 8px;
  background: #fff;
  color: #292929;
  font-size: 0.85rem;
}

.captura-guia-catalogo-ayuda {
  color: #777;
  font-size: 0.72rem;
  font-weight: 400;
}

.captura-guia-error {
  width: 100%;
  margin: 0;
  color: #9c2f2f;
  font-size: 0.72rem;
}

.captura-guia-resumen {
  margin-top: 0.8rem;
  border: 1px solid #dedede;
  border-radius: 10px;
  background: #fff;
  padding: 0.8rem;
}

.captura-guia-resumen dl {
  display: grid;
  grid-template-columns: minmax(150px, 0.35fr) 1fr;
  gap: 0.45rem 0.8rem;
  margin: 0;
}

.captura-guia-resumen dt {
  color: #777;
  font-size: 0.72rem;
  font-weight: 700;
}

.captura-guia-resumen dd {
  margin: 0;
  font-size: 0.78rem;
}

.captura-guia-aviso {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 0.75rem;
  margin: 0.8rem 0 0;
  padding: 0.65rem 0.75rem;
  border-left: 4px solid var(--guinda-chat);
  background: #f5edf1;
  color: #5c293f;
  font-size: 0.75rem;
  font-weight: 700;
}

.captura-guia-aviso > span {
  flex: 1 1 100%;
}

.captura-guia-aviso button {
  min-height: 44px;
  flex: 0 0 auto;
  padding: 0.55rem 0.75rem;
  border: 1px solid var(--guinda-chat);
  border-radius: 8px;
  background: #fff;
  color: var(--guinda-chat);
  font-size: 0.72rem;
  font-weight: 800;
}

.captura-guia-aviso-acciones {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.captura-guia-exito {
  margin: 0.8rem 0 0;
  padding: 0.7rem 0.8rem;
  border: 1px solid #b9d8c5;
  border-radius: 8px;
  background: #edf8f0;
  color: #245b35;
  font-size: 0.78rem;
}

.captura-guia-resumen-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.55rem;
  margin-top: 0.8rem;
}

.captura-guia-footer {
  display: flex;
  min-height: 58px;
  align-items: center;
  padding: 0.65rem 1rem;
  border-top: 1px solid #dedede;
  background: #fff;
}

.captura-guia-atras:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.captura-burbuja-enter-active,
.captura-burbuja-move {
  transition: opacity 220ms ease, transform 260ms ease;
}

.captura-burbuja-enter-from {
  opacity: 0;
  transform: translateY(8px);
}

@media (max-width: 640px) {
  .captura-guia {
    min-height: 480px;
  }

  .captura-guia-header {
    align-items: flex-start;
  }

  .captura-guia-progreso {
    width: 48%;
  }

  .captura-guia-burbuja {
    max-width: 88%;
  }

  .captura-guia-respuestas button,
  .captura-guia-resumen-actions button {
    flex: 1 1 150px;
  }

  .captura-guia-coordenadas {
    grid-template-columns: minmax(0, 1fr);
  }

  .captura-guia-resumen dl {
    grid-template-columns: 1fr;
  }

  .captura-guia-resumen dd {
    margin-bottom: 0.25rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .captura-burbuja-enter-active,
  .captura-burbuja-move,
  .captura-guia-progreso i {
    transition: none;
  }
}
</style>
