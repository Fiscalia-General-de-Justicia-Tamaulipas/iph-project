<template>
  <div class="visor-pdf" :class="{ 'es-completa': pantallaCompleta }" @keydown.esc="pantallaCompleta = false">
    <div class="visor-pdf-barra" role="toolbar" aria-label="Controles del PDF">
      <template v-if="controlable">
        <button type="button" aria-label="Página anterior" :disabled="!url || pagina <= 1" @click="irA(pagina - 1)">‹</button>
        <span class="visor-pdf-pagina" aria-live="polite">{{ pagina }}{{ total ? ` de ${total}` : "" }}</span>
        <button type="button" aria-label="Página siguiente" :disabled="!url || (total && pagina >= total)" @click="irA(pagina + 1)">›</button>
        <button type="button" aria-label="Alejar" :disabled="!url || zoom === 0" @click="cambiarZoom(-1)">−</button>
        <span class="visor-pdf-zoom" aria-live="polite">{{ etiquetaZoom }}</span>
        <button type="button" aria-label="Acercar" :disabled="!url || zoom === ZOOMS.length - 1" @click="cambiarZoom(1)">+</button>
      </template>
      <span class="visor-pdf-estado" role="status">{{ cargando ? "Actualizando..." : "" }}</span>
      <button ref="botonCompleta" type="button" :aria-pressed="pantallaCompleta" @click="pantallaCompleta = !pantallaCompleta">
        {{ pantallaCompleta ? "Salir de pantalla completa" : "Pantalla completa" }}
      </button>
      <button v-if="permitirOcultar && !pantallaCompleta" type="button" @click="$emit('ocultar')">Ocultar PDF</button>
    </div>

    <p v-if="error" class="visor-pdf-error" role="alert">
      {{ error }} <button type="button" @click="$emit('reintentar')">Reintentar</button>
    </p>
    <p v-if="!controlable" class="visor-pdf-aviso">
      {{ sinVisor
        ? "Este navegador no puede mostrar el PDF aquí."
        : "Safari puede mostrar solo la primera página y no permite cambiarla desde aquí." }}
      <a v-if="url" :href="url" target="_blank" rel="noopener">Abrir el PDF completo</a>
    </p>

    <div class="visor-pdf-lienzo">
      <!-- El PDF nuevo carga detrás y reemplaza al anterior cuando está listo: no hay parpadeo. -->
      <template v-if="!sinVisor">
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
import { computed, onBeforeUnmount, ref, watch } from "vue";

const props = defineProps({
  url: { type: String, default: "" },
  total: { type: Number, default: 0 },
  // Objeto nuevo en cada cambio de sección: { pagina }.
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
const sinVisor = navigator.pdfViewerEnabled === false;
const controlable = !sinVisor && !esSafari;

const pagina = ref(props.destino.pagina);
const zoom = ref(0);
const pantallaCompleta = ref(false);
const botonCompleta = ref(null);
const capas = ref([]);
let consecutivo = 0;
let temporizadores = [];

const etiquetaZoom = computed(() => (zoom.value === 0 ? "Ancho" : `${ZOOMS[zoom.value]}%`));

function mostrar() {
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
  const limite = props.total || nueva;
  const valida = Math.min(Math.max(1, nueva), limite);
  if (valida === pagina.value) return;
  pagina.value = valida;
  if (controlable) mostrar();
}

function cambiarZoom(paso) {
  zoom.value += paso;
  mostrar();
}

watch(() => props.url, () => {
  if (props.total && pagina.value > props.total) pagina.value = props.total;
  mostrar();
}, { immediate: true });
watch(() => props.destino, (destino) => irA(destino.pagina));
watch(pantallaCompleta, () => botonCompleta.value?.focus());

onBeforeUnmount(() => temporizadores.forEach(window.clearTimeout));
</script>

<style scoped>
.visor-pdf {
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

.visor-pdf button {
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
.visor-pdf-estado { flex: 1 1 6rem; color: #555; font-size: 0.78rem; text-align: center; }
.visor-pdf-error,
.visor-pdf-aviso { margin: 0; padding: 0.5rem 0.75rem; font-size: 0.82rem; }
.visor-pdf-error { background: #fbeeee; color: #9c2f2f; font-weight: 700; }
.visor-pdf-aviso { background: #f5f5f5; color: #444; }
.visor-pdf-aviso a { color: #6b1d3f; font-weight: 700; text-decoration: underline; }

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
.visor-pdf-vacio { padding: 1rem; color: #555; }
</style>
