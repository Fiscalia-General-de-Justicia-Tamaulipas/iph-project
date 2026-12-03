<template>
  <div class="visor-pdf" :class="{ 'es-completa': pantallaCompleta }" @keydown.esc="pantallaCompleta = false">
    <div class="visor-pdf-barra" role="toolbar" aria-label="Controles del PDF">
      <button type="button" aria-label="Página anterior" :disabled="!url || pagina <= 1" @click="irA(pagina - 1)">‹</button>
      <span class="visor-pdf-pagina" aria-live="polite">{{ pagina }}{{ totalPaginas ? ` de ${totalPaginas}` : "" }}</span>
      <button type="button" aria-label="Página siguiente" :disabled="!url || (totalPaginas && pagina >= totalPaginas)" @click="irA(pagina + 1)">›</button>
      <button type="button" aria-label="Alejar" :disabled="!url || zoom === 0" @click="cambiarZoom(-1)">−</button>
      <span class="visor-pdf-zoom" aria-live="polite">{{ etiquetaZoom }}</span>
      <button type="button" aria-label="Acercar" :disabled="!url || zoom === ZOOMS.length - 1" @click="cambiarZoom(1)">+</button>
      <span class="visor-pdf-estado" role="status">{{ cargando ? "Actualizando..." : "" }}</span>
      <div class="visor-pdf-acciones">
        <button ref="botonCompleta" type="button" class="iph-boton-accion" :aria-pressed="pantallaCompleta" @click="pantallaCompleta = !pantallaCompleta">
          {{ pantallaCompleta ? "Salir de pantalla completa" : "Pantalla completa" }}
        </button>
        <button v-if="permitirOcultar && !pantallaCompleta" type="button" class="iph-boton-accion" @click="$emit('ocultar')">Ocultar PDF</button>
      </div>
    </div>

    <p v-if="error" class="visor-pdf-error" role="alert">
      {{ error }} <button type="button" @click="$emit('reintentar')">Reintentar</button>
    </p>
    <p v-if="errorPdfjs" class="visor-pdf-error" role="alert">
      {{ errorPdfjs }}
      <button type="button" @click="mostrar">Reintentar</button>
      <a v-if="url" :href="url" target="_blank" rel="noopener">Abrir el PDF completo</a>
    </p>

    <span v-if="destello" :key="destello" class="visor-pdf-destello" aria-hidden="true" @animationend="destello = 0" />
    <div ref="lienzo" class="visor-pdf-lienzo" :class="{ 'usa-pdfjs': usaPdfjs }" :tabindex="usaPdfjs ? 0 : undefined" :aria-label="usaPdfjs ? 'Página del PDF' : undefined" :role="usaPdfjs ? 'region' : undefined">
      <!-- El PDF nuevo carga detrás y reemplaza al anterior cuando está listo: no hay parpadeo. -->
      <div v-if="usaPdfjs" ref="hoja" class="visor-pdf-hoja" />
      <template v-else>
        <iframe
          v-for="capa in capas"
          :key="capa.id"
          :src="capa.src"
          :class="{ 'esta-lista': capa.lista }"
          :aria-hidden="!capa.lista"
          :tabindex="capa.lista ? 0 : -1"
          title="Vista previa del Informe Policial Homologado"
          @load="alCargar(capa.id)"
        />
      </template>
      <p v-if="!url" class="visor-pdf-vacio">{{ cargando ? "Preparando el PDF..." : "El PDF aparecerá aquí." }}</p>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";

const props = defineProps({
  url: { type: String, default: "" },
  total: { type: Number, default: 0 },
  // Objeto nuevo en cada cambio de sección: { pagina, animar }.
  destino: { type: Object, default: () => ({ pagina: 1 }) },
  cargando: { type: Boolean, default: false },
  error: { type: String, default: "" },
  permitirOcultar: { type: Boolean, default: true },
});
defineEmits(["ocultar", "reintentar"]);

const ZOOMS = ["ancho", 75, 100, 125, 150, 200];
const ESPERA_PINTADO_MS = 300;
const ESPERA_MAXIMA_MS = 5000;

const agente = navigator.userAgent;
const esIOS = /iPad|iPhone|iPod/.test(agente) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const esSafari = esIOS || (/Safari/.test(agente) && !/Chrome|Chromium|Android|Edg/.test(agente));
// iPad, iPhone y Safari usan pdf.js; también los navegadores sin visor propio (Chrome de Android).
const usaPdfjs = esSafari || navigator.pdfViewerEnabled === false;

const pagina = ref(props.destino.pagina);
const zoom = ref(0);
const destello = ref(0);
let consecutivoDestello = 0;
const pantallaCompleta = ref(false);
const botonCompleta = ref(null);
const capas = ref([]);
let consecutivo = 0;
let temporizadores = [];

// --- pdf.js: se descarga solo si este navegador lo necesita y siempre desde nuestro sitio. ---
const PUNTOS_A_PIXELES = 96 / 72;
const MAXIMO_PIXELES = 8_000_000; // los iPad limitan la memoria de cada lienzo
const ESPERA_AJUSTE_MS = 150;
const FUENTES = import.meta.glob("/node_modules/pdfjs-dist/standard_fonts/LiberationSans-*.ttf", {
  query: "?url",
  import: "default",
});
const lienzo = ref(null);
const hoja = ref(null);
const errorPdfjs = ref("");
const paginasPdfjs = ref(0);
let bibliotecaPdfjs = null;
let trabajadorPdfjs = null;
let motorPdfjs = null;
let documentoPdfjs = null;
let urlCargada = "";
let turno = 0;
let dibujoEnCurso = null;
let observadorAncho = null;
let temporizadorAncho;
let desmontado = false;
const totalPaginas = computed(() => (usaPdfjs && paginasPdfjs.value) || props.total);

class FuentesLocales {
  async fetch({ filename }) {
    const cargar = FUENTES[`/node_modules/pdfjs-dist/standard_fonts/${filename}`];
    if (!cargar) throw new Error(`Fuente no disponible: ${filename}`);
    const respuesta = await window.fetch(await cargar());
    if (!respuesta.ok) throw new Error(`No se pudo cargar la fuente: ${filename}`);
    return new Uint8Array(await respuesta.arrayBuffer());
  }
}

async function cargarPdfjs() {
  bibliotecaPdfjs ??= Promise.all([
    import("pdfjs-dist/legacy/build/pdf.min.mjs"),
    import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker"),
  ]).then(([pdfjs, { default: Trabajador }]) => {
    if (desmontado) throw new Error("El visor se cerró.");
    trabajadorPdfjs = new Trabajador();
    // Un solo motor compartido: cerrar el PDF anterior no interrumpe al nuevo.
    motorPdfjs = new pdfjs.PDFWorker({ port: trabajadorPdfjs });
    return pdfjs;
  }).catch((error) => {
    bibliotecaPdfjs = null; // permite reintentar
    throw error;
  });
  return bibliotecaPdfjs;
}

async function abrirDocumento(url) {
  if (documentoPdfjs && urlCargada === url) return documentoPdfjs;
  const datos = await (await window.fetch(url)).arrayBuffer();
  const pdfjs = await cargarPdfjs();
  return pdfjs.getDocument({
    data: datos,
    worker: motorPdfjs,
    isEvalSupported: false,
    useSystemFonts: false,
    useWorkerFetch: false,
    standardFontDataUrl: "/",
    StandardFontDataFactory: FuentesLocales,
  }).promise;
}

async function dibujar() {
  const miTurno = ++turno;
  dibujoEnCurso?.cancel();
  dibujoEnCurso = null;
  errorPdfjs.value = "";
  if (!props.url) {
    hoja.value?.replaceChildren();
    return;
  }
  // Con el visor oculto no hay ancho; el observador dibuja al mostrarlo.
  if (!lienzo.value?.clientWidth) return;
  const url = props.url;
  try {
    const documento = await abrirDocumento(url);
    if (miTurno !== turno) {
      if (documento !== documentoPdfjs) documento.destroy();
      return;
    }
    if (documento !== documentoPdfjs) {
      documentoPdfjs?.destroy();
      documentoPdfjs = documento;
      urlCargada = url;
      paginasPdfjs.value = documento.numPages;
    }
    const numero = Math.min(pagina.value, documento.numPages);
    pagina.value = numero;
    const paginaPdf = await documento.getPage(numero);
    if (miTurno !== turno) return;
    const natural = paginaPdf.getViewport({ scale: 1 });
    const escala = zoom.value === 0
      ? lienzo.value.clientWidth / natural.width
      : (ZOOMS[zoom.value] / 100) * PUNTOS_A_PIXELES;
    const ancho = natural.width * escala;
    const alto = natural.height * escala;
    const densidad = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAXIMO_PIXELES / (ancho * alto)));
    const nuevo = document.createElement("canvas");
    nuevo.width = Math.floor(ancho * densidad);
    nuevo.height = Math.floor(alto * densidad);
    nuevo.style.width = `${Math.floor(ancho)}px`;
    nuevo.style.height = `${Math.floor(alto)}px`;
    nuevo.setAttribute("role", "img");
    nuevo.setAttribute("aria-label", `Página ${numero} de ${documento.numPages} del IPH`);
    const tarea = paginaPdf.render({
      canvasContext: nuevo.getContext("2d", { alpha: false }),
      viewport: paginaPdf.getViewport({ scale: escala * densidad }),
    });
    dibujoEnCurso = tarea;
    await tarea.promise;
    if (miTurno !== turno) return;
    // Se cambia la hoja completa de una vez: la anterior se ve hasta este momento.
    const anterior = hoja.value.firstElementChild;
    const cambioPagina = hoja.value.dataset.pagina !== String(numero);
    hoja.value.replaceChildren(nuevo);
    hoja.value.dataset.pagina = String(numero);
    if (anterior) anterior.width = 0; // libera memoria
    if (cambioPagina) lienzo.value.scrollTop = 0;
  } catch (error) {
    if (miTurno !== turno || error?.name === "RenderingCancelledException") return;
    console.error("No se pudo dibujar el PDF:", error);
    errorPdfjs.value = "No se pudo mostrar el PDF aquí.";
  }
}

const etiquetaZoom = computed(() => (zoom.value === 0 ? "Ancho" : `${ZOOMS[zoom.value]}%`));

function mostrar() {
  if (usaPdfjs) {
    dibujar();
    return;
  }
  temporizadores.forEach(window.clearTimeout);
  temporizadores = [];
  if (!props.url) {
    capas.value = [];
    return;
  }
  const escala = zoom.value === 0 ? "view=FitH" : `zoom=${ZOOMS[zoom.value]}`;
  const id = ++consecutivo;
  // Se conserva la capa visible y se descarta cualquier otra que no terminó de cargar.
  capas.value = [
    ...capas.value.filter((capa) => capa.lista),
    { id, src: `${props.url}#page=${pagina.value}&${escala}&toolbar=0&navpanes=0`, lista: false },
  ];
  temporizadores.push(window.setTimeout(() => activar(id), ESPERA_MAXIMA_MS));
}

function alCargar(id) {
  temporizadores.push(window.setTimeout(() => activar(id), ESPERA_PINTADO_MS));
}

function activar(id) {
  const capa = capas.value.find((item) => item.id === id);
  if (!capa || capa.lista) return;
  capa.lista = true;
  capas.value = capas.value.filter((item) => item.id === id);
}

function irA(nueva) {
  const limite = totalPaginas.value || nueva;
  const valida = Math.min(Math.max(1, nueva), limite);
  if (valida === pagina.value) return;
  pagina.value = valida;
  mostrar();
}

function cambiarZoom(paso) {
  zoom.value += paso;
  mostrar();
}

watch(() => props.url, () => {
  if (!usaPdfjs && props.total && pagina.value > props.total) pagina.value = props.total;
  mostrar();
}, { immediate: true });
watch(() => props.destino, (destino) => {
  const anterior = pagina.value;
  irA(destino.pagina);
  if (destino.animar && pagina.value !== anterior) destello.value = ++consecutivoDestello;
});
watch(pantallaCompleta, () => botonCompleta.value?.focus());

onMounted(() => {
  if (!usaPdfjs) return;
  let anchoPrevio = 0;
  observadorAncho = new ResizeObserver(() => {
    const ancho = lienzo.value?.clientWidth || 0;
    if (!ancho || ancho === anchoPrevio) return;
    anchoPrevio = ancho;
    window.clearTimeout(temporizadorAncho);
    temporizadorAncho = window.setTimeout(dibujar, ESPERA_AJUSTE_MS);
  });
  observadorAncho.observe(lienzo.value);
});

onBeforeUnmount(() => {
  temporizadores.forEach(window.clearTimeout);
  window.clearTimeout(temporizadorAncho);
  observadorAncho?.disconnect();
  desmontado = true;
  turno += 1;
  dibujoEnCurso?.cancel();
  documentoPdfjs?.destroy();
  motorPdfjs?.destroy();
  trabajadorPdfjs?.terminate();
});
</script>

<style scoped>
.visor-pdf {
  position: relative;
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid #d8d8d8;
  border-radius: 10px;
  background: #fff;
}

.visor-pdf.es-completa {
  position: fixed;
  z-index: 1100;
  inset: 0;
  height: 100dvh;
  border: 0;
  border-radius: 0;
}

.visor-pdf-barra {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
  padding: 0.4rem 0.5rem;
  border-bottom: 1px solid #dedede;
}

.visor-pdf button:not(.iph-boton-accion) {
  min-width: 44px;
  min-height: 44px;
  padding: 0.35rem 0.6rem;
  border: 1px solid #cfcfcf;
  border-radius: 7px;
  background: #fff;
  color: #444;
  font-size: 0.78rem;
  font-weight: 700;
}

.visor-pdf button:disabled { opacity: 0.45; cursor: not-allowed; }
.visor-pdf button:focus-visible,
.visor-pdf a:focus-visible { outline: 3px solid #c98aa6; outline-offset: 2px; }
.visor-pdf-pagina,
.visor-pdf-zoom { min-width: 3.4rem; color: #444; font-size: 0.78rem; text-align: center; }
.visor-pdf-acciones { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 0.35rem; margin-left: auto; }
.visor-pdf-estado { flex: 1 1 5.2rem; color: #555; font-size: 0.78rem; text-align: center; }
.visor-pdf-error { margin: 0; padding: 0.5rem 0.75rem; font-size: 0.82rem; }
.visor-pdf-error { background: #fbeeee; color: #9c2f2f; font-weight: 700; }
.visor-pdf-error a { color: #6b1d3f; font-weight: 700; text-decoration: underline; }

.visor-pdf-lienzo {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: auto;
  background: #eee;
  -webkit-overflow-scrolling: touch;
}

.visor-pdf-lienzo iframe {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: 0;
  opacity: 0;
}

.visor-pdf-lienzo iframe.esta-lista { opacity: 1; }
.visor-pdf-lienzo.usa-pdfjs { scrollbar-gutter: stable; }
.visor-pdf-hoja { width: max-content; min-width: 100%; }
.visor-pdf-hoja :deep(canvas) { display: block; margin: 0 auto; }
.visor-pdf-lienzo:focus-visible { outline: 3px solid #c98aa6; outline-offset: -3px; }

.visor-pdf-destello {
  position: absolute;
  z-index: 1;
  inset: 0;
  border-radius: inherit;
  background: rgb(107 29 63 / 14%);
  box-shadow: inset 0 0 0 4px #6b1d3f;
  opacity: 0;
  pointer-events: none;
  animation: visor-destello 1000ms ease-out;
}

@keyframes visor-destello {
  0%, 100% { opacity: 0; }
  25% { opacity: 1; }
}

@media (prefers-reduced-motion: reduce) {
  .visor-pdf .visor-pdf-destello { animation-duration: 1000ms !important; } /* ya es solo fundido */
}

.visor-pdf-vacio { padding: 1rem; color: #555; }
</style>
