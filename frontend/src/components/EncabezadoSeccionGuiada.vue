<template>
  <div class="encabezado-seccion" :class="{ 'con-animacion': listo, 'con-banner': banner }">
    <h1 class="encabezado-seccion-titulo">{{ titulo }}</h1>
    <div class="encabezado-seccion-fila">
    <ol class="encabezado-seccion-pasos" aria-label="Secciones del informe">
      <li
        v-for="(nombre, indice) in NOMBRES_SECCION_INFORME"
        :key="nombre"
        :class="claseSegmento(indice + 1)"
        :aria-current="indice + 1 === numero ? 'step' : undefined"
      >
        <span class="encabezado-seccion-riel" aria-hidden="true"><i /></span>
        <span class="encabezado-seccion-palomita" aria-hidden="true">✓</span>
        <span class="encabezado-seccion-candado" aria-hidden="true">🔒</span>
        <span class="encabezado-seccion-oculto">Sección {{ indice + 1 }}: {{ nombre }} ({{ textoEstado(indice + 1) }})</span>
      </li>
    </ol>
    <p class="encabezado-seccion-avance" role="status">Avance: {{ avance }} de 5 secciones</p>
    </div>
    <p
      v-if="banner"
      :key="banner"
      class="encabezado-seccion-banner"
      aria-hidden="true"
      @animationend.self="banner = 0"
    >{{ titulo }}</p>
    <p class="encabezado-seccion-oculto" aria-live="polite" aria-atomic="true">{{ anuncio }}</p>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import {
  NOMBRES_SECCION_INFORME,
  nombreSeccionInforme,
  tituloSeccionInforme,
} from "../views/modulos/capturaGuiada/SeccionesInforme";

// numero: sección actual del chat. animar: si el chat ya terminó de colocarse
// (al cargar o reanudar no hay efecto). completas: estado leído del backend (1 a 5).
const props = defineProps({
  numero: { type: Number, required: true },
  animar: { type: Boolean, default: false },
  completas: { type: Object, default: () => ({}) },
  // Secciones completas (mismo cálculo que antes mostraba el chat).
  avance: { type: Number, default: 0 },
});

// Palomita = completa y guardada; actual = en curso; las demás, bloqueadas.
function claseSegmento(seccion) {
  const completa = props.completas[seccion] === true;
  const actual = seccion === props.numero;
  return { "es-completa": completa, "es-actual": actual, "es-bloqueada": !completa && !actual };
}

function textoEstado(seccion) {
  if (props.completas[seccion] === true) return seccion === props.numero ? "completa, en curso" : "completa";
  return seccion === props.numero ? "en curso" : "bloqueada";
}

const DURACION_MAXIMA_BANNER_MS = 2600;
const listo = ref(false);
const banner = ref(0);
const anuncio = ref("");
let consecutivo = 0;
let temporizador;

const titulo = computed(() => tituloSeccionInforme(props.numero));

watch(() => props.numero, (numero, anterior) => {
  if (!listo.value || !props.animar || !anterior || numero === anterior) return;
  banner.value = ++consecutivo;
  anuncio.value = `Sección ${numero}: ${nombreSeccionInforme(numero)}`;
  window.clearTimeout(temporizador);
  temporizador = window.setTimeout(() => { banner.value = 0; }, DURACION_MAXIMA_BANNER_MS);
});

onMounted(async () => {
  await nextTick();
  listo.value = true;
});
onBeforeUnmount(() => window.clearTimeout(temporizador));
</script>

<style scoped>
.encabezado-seccion {
  --guinda-encabezado: #6b1d3f;
  position: relative;
  display: grid;
  gap: 0.35rem;
  min-width: 0;
}

.encabezado-seccion-titulo {
  overflow: hidden;
  margin: 0;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.con-animacion .encabezado-seccion-titulo { transition: opacity 300ms ease; }
.con-banner .encabezado-seccion-titulo { opacity: 0; transition: none; }

/* Línea de 5 segmentos y avance en un renglón; en pantallas muy angostas el avance
   baja a la siguiente línea en vez de encimarse. */
.encabezado-seccion-fila {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem 1rem;
  min-width: 0;
}

.encabezado-seccion-avance {
  flex: none;
  margin: 0;
  color: #4b4b4b;
  font-size: 0.875rem;
  font-weight: 500;
  line-height: 1.2;
  white-space: nowrap;
}

.encabezado-seccion-pasos {
  flex: 1 1 8rem;
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 0.35rem;
  max-width: 26rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.encabezado-seccion-pasos li {
  position: relative;
  display: flex;
  height: 16px;
  align-items: center;
}

.encabezado-seccion-riel {
  width: 100%;
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: #dedede;
}

.encabezado-seccion-riel i {
  display: block;
  height: 100%;
  background: var(--guinda-encabezado);
  transform: scaleX(0);
  transform-origin: left;
}

.es-completa .encabezado-seccion-riel i,
.es-actual .encabezado-seccion-riel i { transform: scaleX(1); }

.encabezado-seccion-palomita {
  position: absolute;
  top: 0;
  left: calc(50% - 8px);
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--guinda-encabezado);
  color: #fff;
  font-size: 0.65rem;
  font-weight: 800;
  line-height: 16px;
  text-align: center;
  opacity: 0;
  transform: scale(0.4);
}

.es-completa .encabezado-seccion-palomita { opacity: 1; transform: none; }

/* Bloqueada: riel atenuado con candado pequeño. */
.es-bloqueada .encabezado-seccion-riel { opacity: 0.45; }
.encabezado-seccion-candado {
  position: absolute;
  top: 0;
  left: calc(50% - 7px);
  width: 14px;
  font-size: 0.6rem;
  line-height: 16px;
  text-align: center;
  opacity: 0;
  filter: grayscale(1);
}
.es-bloqueada .encabezado-seccion-candado { opacity: 0.7; }
.con-animacion .encabezado-seccion-riel i { transition: transform 700ms ease-out; }
.con-animacion .encabezado-seccion-palomita { transition: opacity 260ms ease, transform 260ms ease; }

/* Entra (300 ms), se mantiene (1.5 s) y se acomoda en el título (400 ms). No recibe toques. */
.encabezado-seccion-banner {
  position: absolute;
  z-index: 5;
  top: calc(100% + 0.75rem);
  right: 0;
  left: 0;
  margin: 0;
  padding: 0.85rem 1rem;
  border-radius: 10px;
  background: var(--guinda-encabezado);
  color: #fff;
  font-size: 1.05rem;
  font-weight: 800;
  line-height: 1.3;
  box-shadow: 0 6px 18px rgb(0 0 0 / 22%);
  pointer-events: none;
  transform-origin: top left;
  animation: encabezado-seccion-entrada 2200ms ease both;
}

@keyframes encabezado-seccion-entrada {
  0% { opacity: 0; transform: translateX(-40px); }
  13.6%, 81.8% { opacity: 1; transform: none; }
  100% { opacity: 0; transform: translateY(-64px) scale(0.6); }
}

@keyframes encabezado-seccion-fundido {
  0%, 100% { opacity: 0; }
  13.6%, 81.8% { opacity: 1; }
}

.encabezado-seccion-oculto {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  margin: 0;
  clip-path: inset(50%);
  white-space: nowrap;
}

/* Pantallas bajas: menos espacio entre el título y el renglón de la línea con el avance. */
@media (max-height: 820px) and (min-width: 641px) {
  .encabezado-seccion { gap: 0.2rem; }
}

@media (prefers-reduced-motion: reduce) {
  /* Solo fundido: la regla general del sitio lo dejaría invisible. */
  .encabezado-seccion .encabezado-seccion-banner { animation: encabezado-seccion-fundido 2200ms linear both !important; }
  .encabezado-seccion .encabezado-seccion-titulo { transition: opacity 300ms linear !important; }
  .encabezado-seccion .encabezado-seccion-palomita { transform: none; transition: opacity 260ms linear !important; }
  .encabezado-seccion .encabezado-seccion-riel i { transform: none; opacity: 0; transition: opacity 300ms linear !important; }
  .encabezado-seccion .es-completa .encabezado-seccion-riel i,
  .encabezado-seccion .es-actual .encabezado-seccion-riel i { opacity: 1; }
}
</style>
