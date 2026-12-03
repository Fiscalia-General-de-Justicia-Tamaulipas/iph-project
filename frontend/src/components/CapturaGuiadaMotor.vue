<template>
  <section ref="raiz" class="captura-guia" :aria-label="titulo" :aria-busy="respuestaProcesando || guardando">
    <header class="captura-guia-header">
      <div>
        <span>Captura guiada</span>
        <strong>{{ titulo }}</strong>
        <p class="captura-guia-guardado" :class="`es-${estadoGuardado.tipo}`" role="status">
          <i aria-hidden="true"></i>{{ estadoGuardado.texto }}
        </p>
      </div>
      <div
        class="captura-guia-progreso"
        role="progressbar"
        :aria-valuenow="valorProgreso"
        aria-valuemin="1"
        :aria-valuemax="maximoProgreso"
        :aria-valuetext="textoProgreso"
        aria-label="Avance de la captura"
      >
        <span>{{ textoProgreso }}</span>
        <div aria-hidden="true">
          <i :style="{ width: `${porcentajeProgreso}%` }"></i>
        </div>
      </div>
    </header>

    <div class="captura-guia-zona">
    <div v-if="conSecciones" class="captura-seccion-barra" :class="{ 'con-animacion': efectosListos, 'con-banner': bannerSeccion }">
      <ol class="captura-seccion-pasos" aria-label="Secciones del informe">
        <li
          v-for="(nombre, indice) in NOMBRES_SECCION"
          :key="nombre"
          :class="{ 'es-anterior': indice + 1 < numeroSeccion, 'es-actual': indice + 1 === numeroSeccion }"
          :aria-current="indice + 1 === numeroSeccion ? 'step' : undefined"
        >
          <span class="captura-seccion-riel" aria-hidden="true"><i /></span>
          <span class="captura-seccion-palomita" aria-hidden="true">✓</span>
          <span class="captura-seccion-oculto">Sección {{ indice + 1 }}: {{ nombre }}</span>
        </li>
      </ol>
      <p class="captura-seccion-titulo">{{ tituloSeccion }}</p>
      <p
        v-if="bannerSeccion"
        :key="bannerSeccion"
        class="captura-seccion-banner"
        aria-hidden="true"
        @animationend.self="bannerSeccion = 0"
      >{{ tituloSeccion }}</p>
      <p class="captura-seccion-oculto" aria-live="polite" aria-atomic="true">{{ anuncioSeccion }}</p>
    </div>
    <div class="captura-guia-chat" ref="chat" tabindex="-1">
      <TransitionGroup name="captura-burbuja" tag="div" class="captura-guia-mensajes">
        <article v-if="bienvenida" key="bienvenida-guiada" class="captura-guia-actual">
          <p class="captura-guia-burbuja sistema">{{ bienvenida }}</p>
        </article>
        <article
          v-for="mensaje in mensajes"
          :key="mensaje.id"
          class="captura-guia-conversacion"
        >
          <p class="captura-guia-burbuja sistema">{{ mensaje.pregunta }}</p>
          <p class="captura-guia-burbuja usuario">{{ mensaje.respuesta }}</p>
        </article>

        <article v-if="preguntaActual" :key="`actual-${preguntaActual.id}-${modoManual ? 'manual' : 'pregunta'}`" class="captura-guia-actual">
          <p id="captura-guia-pregunta" class="captura-guia-burbuja sistema es-actual" aria-live="polite">{{ textoActual }}</p>
          <p
            v-if="mensajeProceso && preguntaActual.id === preguntaMensajeProcesoId"
            class="captura-guia-estado"
            role="status"
          >{{ mensajeProceso }}</p>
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
          <button
            type="button"
            class="captura-guia-principal"
            :disabled="respuestaProcesando"
            @click="responder('Continuar')"
          >
            {{ respuestaProcesando ? `Guardando la Sección ${preguntaActual.guardarSeccionAlContinuar}…` : errorValidacion && preguntaActual.guardarSeccionAlContinuar ? 'Reintentar guardado' : 'Continuar' }}
          </button>
        </template>

        <template v-else-if="preguntaActual.tipo === 'croquis'">
          <CroquisAdjunto :iph-id="iphId" campo-id="captura-croquis" @ocupado="respuestaProcesando = $event" />
          <button type="button" class="captura-guia-principal" :disabled="respuestaProcesando" @click="responder('Continuar')">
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
              @keydown.enter="enviarConEnter"
              :aria-invalid="Boolean(errorValidacion)"
              aria-describedby="captura-guia-error captura-guia-pregunta"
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
              :aria-invalid="Boolean(errorValidacion)"
              aria-describedby="captura-guia-error captura-guia-pregunta"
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
              enterkeyhint="next"
              @keydown.enter="enviarConEnter"
              :aria-invalid="Boolean(errorValidacion)"
              aria-describedby="captura-guia-error captura-guia-pregunta"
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
        <p v-if="errorValidacion" id="captura-guia-error" class="captura-guia-error" role="alert">{{ errorValidacion }}</p>
      </div>
    </div>
    </div>

    <footer class="captura-guia-footer">
      <button
        type="button"
        class="captura-guia-atras"
        :disabled="guardando || respuestaProcesando || (indiceActual === 0 && !modoManual)"
        @click="atras"
      >
        <span aria-hidden="true">←</span> Atrás
      </button>
    </footer>
  </section>
</template>

<script setup>
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import CroquisAdjunto from "./CroquisAdjunto.vue";
import InspeccionLugarMapa from "./InspeccionLugarMapa.vue";
import { guardarYAvanzar } from "../views/modulos/capturaGuiada/EstadoSecciones";
import {
  camposDireccionMapa,
  verificarCoordenadasTamaulipas,
} from "../views/modulos/capturaGuiada/InspeccionLugarMapa";
import {
  filtrarPreguntasActivas,
  obtenerIdSiguienteTrasTransicion,
} from "../views/modulos/capturaGuiada/NavegacionCapturaGuiada.js";

const props = defineProps({
  preguntas: { type: Array, required: true },
  iphId: { type: [String, Number], default: "" },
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
  guardarSeccion: { type: Function, default: null },
  bienvenida: { type: String, default: "" },
  respuestasIniciales: { type: Object, default: () => ({}) },
});

const emit = defineEmits([
  "actualizar",
  "guardar",
  "revisar-formulario",
  "receptor",
  "accion-secundaria",
  "accion-resumen",
  "estado-ubicacion",
  "checkpoint",
]);

// El contenedor de la vista del IPH puede escuchar el avance para mostrar el PDF en vivo.
const pdfEnVivo = inject("pdfEnVivo", null);
const NOMBRES_SECCION = [
  "Puesta a disposición",
  "Primer respondiente",
  "Conocimiento del hecho",
  "Lugar de la intervención",
  "Narrativa de los hechos",
];
const DURACION_MAXIMA_BANNER_MS = 2600;
const efectosListos = ref(false);
const bannerSeccion = ref(0);
const anuncioSeccion = ref("");
let consecutivoBanner = 0;
let temporizadorBanner;
const indiceActual = ref(0);
const modoManual = ref(false);
const valorCaptura = ref("");
const errorValidacion = ref("");
const respuestas = ref({});
const respuestasPrecargadas = ref(new Set());
const mensajes = ref([]);
const chat = ref(null);
const raiz = ref(null);
const respuestaProcesando = ref(false);
const filtroCatalogo = ref("");
const mapaAbierto = ref(false);
const capturaManualUbicacion = ref(false);
const latitudManual = ref("");
const longitudManual = ref("");
const estadoVerificacionUbicacion = ref("");
const mensajeProceso = ref("");
const preguntaMensajeProcesoId = ref("");

const ubicacionRegistrada = computed(() =>
  Boolean(obtenerValor("inspeccion.latitud") && obtenerValor("inspeccion.longitud")),
);
const textoUbicacionActual = computed(() => {
  const inspeccion = props.datos.inspeccion || {};
  const direccion = [inspeccion.calle, inspeccion.colonia, inspeccion.municipio].filter(Boolean).join(", ");
  return direccion || `${inspeccion.latitud}, ${inspeccion.longitud}`;
});

const preguntasActivas = computed(() => filtrarPreguntasActivas(
  props.preguntas,
  props.datos,
  respuestas.value,
  props.contexto,
));

const preguntaActual = computed(() => preguntasActivas.value[indiceActual.value] || null);
const progresoActual = computed(() => Math.min(indiceActual.value + 1, preguntasActivas.value.length));
const progresoAnexo = computed(() => preguntaActual.value?.progreso || null);
const valorProgreso = computed(() => progresoAnexo.value?.actual ?? progresoActual.value);
const maximoProgreso = computed(() => progresoAnexo.value?.total ?? preguntasActivas.value.length);
const textoProgreso = computed(() =>
  progresoAnexo.value?.etiqueta || `Paso ${progresoActual.value} de ${preguntasActivas.value.length}`,
);
// La sección aumenta después de cada pregunta que guarda una sección; 4.2 empieza en el croquis.
const seccionPdf = computed(() => {
  const indice = props.preguntas.findIndex((pregunta) => pregunta.id === preguntaActual.value?.id);
  if (indice < 0) return "";
  const seccion = 1 + props.preguntas.slice(0, indice)
    .filter((pregunta) => pregunta.guardarSeccionAlContinuar).length;
  const indiceCroquis = props.preguntas.findIndex((pregunta) => pregunta.id === "croquis_imagen");
  return seccion === 4 && indiceCroquis >= 0 && indice >= indiceCroquis ? "4.2" : String(seccion);
});
watch(seccionPdf, (seccion) => {
  if (seccion) pdfEnVivo?.alCambiarSeccion(seccion, efectosListos.value);
}, { immediate: true });

// Efecto visual al pasar de una sección a otra (4 y 4.2 son la misma). No interviene en los datos.
const conSecciones = computed(() => props.preguntas.some((pregunta) => pregunta.guardarSeccionAlContinuar));
const numeroSeccion = computed(() => parseInt(seccionPdf.value, 10) || 1);
const tituloSeccion = computed(() =>
  `SECCIÓN ${numeroSeccion.value} · ${NOMBRES_SECCION[numeroSeccion.value - 1] || ""}`);
watch(numeroSeccion, (numero) => {
  if (!efectosListos.value || !conSecciones.value) return;
  bannerSeccion.value = ++consecutivoBanner;
  anuncioSeccion.value = `Sección ${numero}: ${NOMBRES_SECCION[numero - 1]}`;
  window.clearTimeout(temporizadorBanner);
  temporizadorBanner = window.setTimeout(() => { bannerSeccion.value = 0; }, DURACION_MAXIMA_BANNER_MS);
});
// Se activa después de colocar la pregunta inicial: al cargar no hay efecto.
onMounted(async () => {
  await nextTick();
  efectosListos.value = true;
});
onBeforeUnmount(() => window.clearTimeout(temporizadorBanner));
const porcentajeProgreso = computed(() => {
  const total = maximoProgreso.value || 1;
  return Math.round((valorProgreso.value / total) * 100);
});

// Solo informa lo que realmente ocurrió; el avance en pantalla no equivale a guardado.
const estadoGuardado = computed(() => {
  if (props.guardando || (respuestaProcesando.value && preguntaActual.value?.guardarSeccionAlContinuar)) {
    return { tipo: "guardando", texto: "Guardando…" };
  }
  if (props.errorGuardado || (errorValidacion.value && preguntaActual.value?.guardarSeccionAlContinuar)) {
    return { tipo: "error", texto: "No se guardó. Reintenta." };
  }
  if (props.guardado) return { tipo: "guardado", texto: "Guardado" };
  if (mensajeProceso.value) return { tipo: "guardado", texto: mensajeProceso.value };
  return { tipo: "pendiente", texto: "Se guarda al terminar cada sección" };
});

function enviarConEnter(evento) {
  if (evento.isComposing || evento.repeat) return;
  evento.preventDefault();
  capturarTexto();
}

async function enfocarRespuesta() {
  await nextTick();
  const control = raiz.value?.querySelector(
    ".captura-guia-respuestas input:not([type=file]), .captura-guia-respuestas textarea, .captura-guia-respuestas select",
  ) || chat.value;
  // Nunca se enfoca un botón de respuesta: un Enter de más contestaría sin querer.
  control?.focus({ preventScroll: true });
}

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
    numero: "Número",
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

function diagnosticarNarrativaChat(momento, ruta, valor) {
  if (ruta !== "narracion.narrativa") return;
  const texto = typeof valor === "string" ? valor : "";
  console.info("[IPH][S5][diagnóstico]", {
    momento,
    evento: "actualizar",
    propiedad: ruta,
    vacia: texto.trim().length === 0,
    longitud: texto.length,
    hora: new Date().toISOString(),
  });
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
  emitirCheckpoint();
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
  const preguntaAnterior = preguntaActual.value;
  modoManual.value = false;
  errorValidacion.value = "";
  valorCaptura.value = "";
  indiceActual.value = avanzarSobreRespuestasIniciales(indiceActual.value + 1);
  if (preguntasActivas.value[indiceActual.value]?.id === "resumen"
    && (preguntaAnterior?.campoFormulario?.startsWith("narracion.")
      || preguntaAnterior?.id?.startsWith("narrador_")
      || preguntaAnterior?.id?.startsWith("delito_")
      || preguntaAnterior?.id === "agregar_otro_delito")) {
    diagnosticarNarrativaChat(
      "salida_seccion_5_al_resumen",
      "narracion.narrativa",
      props.datos?.narracion?.narrativa,
    );
  }
  emitirCheckpoint();
  desplazarAlFinal();
}

function avanzarTrasTransicion(idTransicion) {
  const destinoId = obtenerIdSiguienteTrasTransicion(
    preguntasActivas.value,
    idTransicion,
    props.inicioPreguntaId,
  );
  const indiceDestino = preguntasActivas.value.findIndex((pregunta) => pregunta.id === destinoId);
  if (indiceDestino < 0) return;

  modoManual.value = false;
  errorValidacion.value = "";
  valorCaptura.value = "";
  indiceActual.value = avanzarSobreRespuestasIniciales(indiceDestino);
  emitirCheckpoint();
  desplazarAlFinal();
}

function emitirCheckpoint() {
  if (!preguntaActual.value) return;
  emit("checkpoint", {
    preguntaId: preguntaActual.value.id,
    respuestas: { ...respuestas.value },
  });
}

function registrarMensaje(respuesta, pregunta = preguntaActual.value) {
  if (!pregunta) return;
  pdfEnVivo?.alResponder(() => props.datos);
  mensajes.value.push({
    id: `${pregunta.id}-${mensajes.value.length}`,
    pregunta: textoPregunta(pregunta),
    respuesta,
  });
  desplazarAlFinal();
}

async function responder(respuesta) {
  if (respuestaProcesando.value) return;
  const pregunta = preguntaActual.value;
  if (pregunta?.guardarSeccionAlContinuar) {
    respuestaProcesando.value = true;
    errorValidacion.value = "";
    preguntaMensajeProcesoId.value = pregunta.id;
    mensajeProceso.value = `Guardando la Sección ${pregunta.guardarSeccionAlContinuar}…`;
    try {
      if (typeof props.guardarSeccion !== "function") {
        throw new Error("No está disponible el guardado de esta sección.");
      }
      const resultado = await guardarYAvanzar(
        () => props.guardarSeccion(pregunta.guardarSeccionAlContinuar),
        () => {
          mensajeProceso.value = `Sección ${pregunta.guardarSeccionAlContinuar} guardada correctamente.`;
          respuestas.value[pregunta.id] = "SI";
          registrarMensaje(respuesta, pregunta);
          avanzarTrasTransicion(pregunta.id);
        },
      );
      if (!resultado?.ok) {
        throw new Error(resultado?.mensaje || `No se pudo guardar la Sección ${pregunta.guardarSeccionAlContinuar}.`);
      }
      mensajeProceso.value = resultado.mensaje || mensajeProceso.value;
      return;
    } catch (error) {
      mensajeProceso.value = "";
      preguntaMensajeProcesoId.value = "";
      errorValidacion.value = error.message || `No se pudo guardar la Sección ${pregunta.guardarSeccionAlContinuar}.`;
      return;
    } finally {
      respuestaProcesando.value = false;
    }
  } else {
    mensajeProceso.value = "";
    preguntaMensajeProcesoId.value = "";
  }
  respuestas.value[pregunta.id] = "SI";
  registrarMensaje(respuesta);
  avanzar();
}

function aceptarSugerencia() {
  mensajeProceso.value = "";
  const pregunta = preguntaActual.value;
  const valor = pregunta.sugerencia(props.datos, respuestas.value, props.contexto);
  establecerValor(pregunta.campoFormulario, valor);
  respuestas.value[pregunta.id] = "SI";
  registrarMensaje("Sí");
  avanzar();
}

async function responderSiNo(valor) {
  mensajeProceso.value = "";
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
        if (destino === "resumen"
          && (pregunta.id === "iniciar_delito" || pregunta.id === "agregar_otro_delito")) {
          diagnosticarNarrativaChat(
            "salida_seccion_5_al_resumen",
            "narracion.narrativa",
            props.datos?.narracion?.narrativa,
          );
        }
        emitirCheckpoint();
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
  mensajeProceso.value = "";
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
      emitirCheckpoint();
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
  mensajeProceso.value = "";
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
    diagnosticarNarrativaChat("respuesta_chat_procesada", pregunta.campoFormulario, valor);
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
  emitirCheckpoint();
  desplazarAlFinal();
  // Solo si el foco ya estaba en la captura o se perdió al cambiar de pregunta; no se lo quita a otra parte.
  if (document.activeElement === document.body || raiz.value?.contains(document.activeElement)) enfocarRespuesta();
});

watch(() => props.datos, desplazarAlFinal, { deep: true });

onMounted(() => {
  respuestas.value = { ...props.respuestasIniciales };
  for (const [id, valor] of Object.entries(respuestas.value)) {
    if (["SI", "NO"].includes(valor)) respuestasPrecargadas.value.add(id);
  }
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
  emitirCheckpoint();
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
  color: #5f5f5f;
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

.captura-guia-zona {
  display: flex;
  min-height: 0;
  flex-direction: column;
}

.captura-guia-zona > .captura-guia-chat { min-height: 0; flex: 1; }

.captura-seccion-barra {
  position: relative;
  z-index: 2;
  flex: none;
  padding: 0.45rem 1rem;
  border-bottom: 1px solid #dedede;
  background: #fff;
}

.captura-seccion-pasos {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 0.35rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.captura-seccion-pasos li {
  position: relative;
  display: flex;
  height: 16px;
  align-items: center;
}

.captura-seccion-riel {
  width: 100%;
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: #dedede;
}

.captura-seccion-riel i {
  display: block;
  height: 100%;
  background: var(--guinda-chat);
  transform: scaleX(0);
  transform-origin: left;
}

.es-anterior .captura-seccion-riel i,
.es-actual .captura-seccion-riel i { transform: scaleX(1); }

.captura-seccion-palomita {
  position: absolute;
  top: 0;
  left: calc(50% - 8px);
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--guinda-chat);
  color: #fff;
  font-size: 0.65rem;
  font-weight: 800;
  line-height: 16px;
  text-align: center;
  opacity: 0;
  transform: scale(0.4);
}

.es-anterior .captura-seccion-palomita { opacity: 1; transform: none; }
.con-animacion .captura-seccion-riel i { transition: transform 700ms ease-out; }
.con-animacion .captura-seccion-palomita { transition: opacity 260ms ease, transform 260ms ease; }

.captura-seccion-titulo {
  overflow: hidden;
  margin: 0.25rem 0 0;
  color: var(--guinda-chat);
  font-size: 0.82rem;
  font-weight: 800;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.con-animacion .captura-seccion-titulo { transition: opacity 300ms ease; }
.con-banner .captura-seccion-titulo { opacity: 0; transition: none; }

/* Entra (300 ms), se mantiene (1.5 s) y se acomoda en el encabezado (400 ms). No recibe toques. */
.captura-seccion-banner {
  position: absolute;
  top: 100%;
  right: 0.75rem;
  left: 0.75rem;
  margin: 0.5rem 0 0;
  padding: 0.85rem 1rem;
  border-radius: 10px;
  background: var(--guinda-chat);
  color: #fff;
  font-size: 1.05rem;
  font-weight: 800;
  line-height: 1.3;
  box-shadow: 0 6px 18px rgb(0 0 0 / 22%);
  pointer-events: none;
  transform-origin: top left;
  animation: captura-seccion-entrada 2200ms ease both;
}

@keyframes captura-seccion-entrada {
  0% { opacity: 0; transform: translateX(-40px); }
  13.6%, 81.8% { opacity: 1; transform: none; }
  100% { opacity: 0; transform: translateY(-38px) scale(0.6); }
}

@keyframes captura-seccion-fundido {
  0%, 100% { opacity: 0; }
  13.6%, 81.8% { opacity: 1; }
}

.captura-seccion-oculto {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  margin: 0;
  clip-path: inset(50%);
  white-space: nowrap;
}

/* Pantallas bajas: indicador y título en un solo renglón. */
@media (max-height: 820px) {
  .captura-seccion-barra { display: flex; align-items: center; gap: 0.75rem; padding: 0.2rem 0.75rem; }
  .captura-seccion-pasos { flex: 1 1 40%; gap: 0.25rem; }
  .captura-seccion-titulo { flex: 0 1 auto; margin: 0; font-size: 0.75rem; }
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
  color: #5f5f5f;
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
  color: #5f5f5f;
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
  color: #5f5f5f;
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

.captura-guia-guardado {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0;
  color: #555;
  font-size: 0.75rem;
}

.captura-guia-guardado i {
  width: 8px;
  height: 8px;
  flex: none;
  border-radius: 50%;
  background: #8a8a8a;
}

.captura-guia-guardado.es-guardado i { background: #2e7d46; }
.captura-guia-guardado.es-error { color: #9c2f2f; font-weight: 700; }
.captura-guia-guardado.es-error i { background: #9c2f2f; }
.captura-guia-guardado.es-guardando i {
  background: var(--guinda-chat);
  animation: captura-pulso 900ms ease-in-out infinite alternate;
}

@keyframes captura-pulso {
  from { opacity: 0.3; }
  to { opacity: 1; }
}

/* La pregunta actual manda; las anteriores quedan como historial. */
.captura-guia-burbuja.es-actual {
  border-left: 4px solid var(--guinda-chat);
  background: #fff;
  color: #222;
  font-size: 1.05rem;
  font-weight: 700;
  box-shadow: 0 1px 4px rgb(0 0 0 / 12%);
}

.captura-guia-conversacion { opacity: 0.85; }

.captura-guia-campo input,
.captura-guia-campo textarea,
.captura-guia-catalogo input,
.captura-guia-catalogo select {
  font-size: 1rem; /* evita el acercamiento automático en iPhone/iPad */
}

.captura-guia-campo [aria-invalid="true"],
.captura-guia-catalogo [aria-invalid="true"] {
  border-color: #9c2f2f;
  box-shadow: 0 0 0 1px #9c2f2f;
}

.captura-guia-error {
  font-size: 0.85rem;
  font-weight: 700;
}

.captura-guia-chat:focus { outline: none; }

.captura-guia button:focus-visible,
.captura-guia input:focus-visible,
.captura-guia textarea:focus-visible,
.captura-guia select:focus-visible {
  outline: 3px solid #c98aa6;
  outline-offset: 2px;
}

.captura-guia button:disabled { opacity: 0.55; cursor: not-allowed; }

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

@media (max-width: 640px) {
  .captura-guia-header { flex-direction: column; }
  .captura-guia-progreso { width: 100%; }
  .captura-guia-progreso > span { text-align: left; }
  .captura-guia-chat { max-height: 60dvh; }
}

@media (prefers-reduced-motion: reduce) {
  .captura-guia-guardado i { animation: none !important; }
  /* Solo fundido: la regla general del sitio lo dejaría invisible. */
  .captura-guia .captura-seccion-banner { animation: captura-seccion-fundido 2200ms linear both !important; }
  .captura-guia .captura-seccion-titulo { transition: opacity 300ms linear !important; }
  .captura-guia .captura-seccion-palomita { transform: none; transition: opacity 260ms linear !important; }
  .captura-guia .captura-seccion-riel i { transform: none; opacity: 0; transition: opacity 300ms linear !important; }
  .captura-guia .es-anterior .captura-seccion-riel i,
  .captura-guia .es-actual .captura-seccion-riel i { opacity: 1; }
  .captura-burbuja-enter-active,
  .captura-burbuja-move,
  .captura-guia-progreso i {
    transition: none;
  }
}
</style>
