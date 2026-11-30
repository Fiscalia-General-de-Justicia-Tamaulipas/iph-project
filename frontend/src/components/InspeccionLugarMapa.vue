<template>
  <Teleport to="body">
    <div v-if="abierto" class="map-modal-backdrop" @click.self="cerrar">
      <section class="map-modal" role="dialog" aria-modal="true" aria-labelledby="map-modal-title">
        <header class="map-modal-header">
          <div>
            <p class="map-modal-eyebrow">UBICACIÓN GEOGRÁFICA · TAMAULIPAS</p>
            <h2 id="map-modal-title">Selecciona el punto del informe</h2>
          </div>
          <button type="button" class="map-modal-close" aria-label="Cerrar mapa" @click="cerrar">×</button>
        </header>
        <form class="map-search" @submit.prevent="buscarDireccion">
          <label class="sr-only" for="map-address-search">Buscar dirección dentro de Tamaulipas</label>
          <input
            id="map-address-search"
            v-model="consultaMapa"
            type="search"
            placeholder="Buscar dirección, colonia o municipio…"
          />
          <button type="submit" :disabled="buscando || !consultaMapa.trim()">
            {{ buscando ? "Buscando…" : "Buscar" }}
          </button>
        </form>
        <p class="map-message" :class="{ 'map-message-error': errorMapa }" role="status">
          {{ errorMapa || "Haz clic en el mapa para seleccionar una ubicación. El punto debe estar dentro de Tamaulipas." }}
        </p>
        <div ref="mapElement" class="map-canvas" aria-label="Mapa interactivo de Tamaulipas"></div>
        <footer class="map-modal-footer">
          <span>© OpenStreetMap contributors</span>
          <div>
            <button type="button" class="map-cancel" @click="cerrar">Cancelar</button>
            <button
              v-if="mostrarAlternativaManual && (errorMapa || mosaicosFallidos || puntoSeleccionado?.estado === 'pendiente')"
              type="button"
              class="map-cancel map-manual-fallback"
              @click="emit('usar-coordenadas')"
            >
              Escribir coordenadas
            </button>
            <button
              v-if="puntoSeleccionado?.estado === 'pendiente' && permitirPendiente"
              type="button"
              class="map-cancel"
              :disabled="buscando"
              @click="reintentarVerificacion"
            >
              Reintentar verificación
            </button>
            <button
              type="button"
              class="map-apply"
              :disabled="!puntoSeleccionado || buscando || (puntoSeleccionado.estado === 'pendiente' && !permitirPendiente)"
              @click="aplicarPunto"
            >
              Usar esta ubicación
            </button>
          </div>
        </footer>
      </section>
    </div>
  </Teleport>
</template>

<script setup>
import { nextTick, onBeforeUnmount, ref, watch } from "vue";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  buscarDireccionTamaulipas,
  puntoDentroDeTamaulipas,
  TAMAULIPAS_CENTER,
  TAMAULIPAS_LIMITES,
  verificarCoordenadasTamaulipas,
} from "../views/modulos/capturaGuiada/InspeccionLugarMapa";

const props = defineProps({
  abierto: { type: Boolean, default: false },
  ubicacionInicial: { type: Object, default: () => ({}) },
  permitirPendiente: { type: Boolean, default: false },
  mostrarAlternativaManual: { type: Boolean, default: false },
});
const emit = defineEmits(["cerrar", "seleccionar", "usar-coordenadas", "rechazar"]);

const TAMAULIPAS_BOUNDS = L.latLngBounds(
  L.latLng(TAMAULIPAS_LIMITES.sur, TAMAULIPAS_LIMITES.oeste),
  L.latLng(TAMAULIPAS_LIMITES.norte, TAMAULIPAS_LIMITES.este),
);

const buscando = ref(false);
const consultaMapa = ref("");
const errorMapa = ref("");
const mosaicosFallidos = ref(false);
const mapElement = ref(null);
const puntoSeleccionado = ref(null);
let mapa = null;
let marcador = null;

function mostrarErrorVerificacion(resultado) {
  if (resultado.estado === "fuera_limites") {
    errorMapa.value = "La ubicación seleccionada está fuera de Tamaulipas.";
    return;
  }
  if (resultado.estado === "fuera_estado") {
    errorMapa.value = "El punto no pertenece a Tamaulipas. Selecciona una ubicación dentro del estado.";
    return;
  }
  errorMapa.value = "Ubicación pendiente de verificación. Se conservarán solo las coordenadas; puedes reintentar o escribirlas manualmente.";
}

async function abrirMapa() {
  errorMapa.value = "";
  mosaicosFallidos.value = false;
  puntoSeleccionado.value = null;
  await nextTick();
  if (!props.abierto || !mapElement.value || mapa) return;

  try {
    mapa = L.map(mapElement.value, {
      center: TAMAULIPAS_CENTER,
      zoom: 14,
      minZoom: 6,
      maxZoom: 19,
      maxBounds: TAMAULIPAS_BOUNDS,
      maxBoundsViscosity: 1,
      zoomControl: true,
    });
    const mosaicos = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
      maxZoom: 19,
    });
    mosaicos.on("tileerror", () => {
      mosaicosFallidos.value = true;
      if (!errorMapa.value) errorMapa.value = "No se pudieron cargar algunos mosaicos del mapa.";
    });
    mosaicos.addTo(mapa);
    mapa.on("click", (event) => seleccionarCoordenadas(event.latlng.lat, event.latlng.lng));

    const latitud = Number(props.ubicacionInicial.latitud);
    const longitud = Number(props.ubicacionInicial.longitud);
    if (puntoDentroDeTamaulipas(latitud, longitud)) {
      puntoSeleccionado.value = {
        latitud,
        longitud,
        direccion: {},
        estado: props.permitirPendiente ? "pendiente" : "existente",
      };
      marcador = L.marker([latitud, longitud]).addTo(mapa);
      mapa.setView([latitud, longitud], 15);
    }
    window.setTimeout(() => mapa?.invalidateSize(), 100);
  } catch (error) {
    eliminarMapa();
    mosaicosFallidos.value = true;
    errorMapa.value = error.message || "No fue posible abrir el mapa.";
  }
}

function cerrar() {
  eliminarMapa();
  emit("cerrar");
}

function eliminarMapa() {
  mapa?.remove();
  mapa = null;
  marcador = null;
}

function colocarMarcador(latitud, longitud) {
  if (!mapa) return;
  if (marcador) marcador.setLatLng([latitud, longitud]);
  else marcador = L.marker([latitud, longitud]).addTo(mapa);
  mapa.panTo([latitud, longitud]);
}

async function seleccionarCoordenadas(latitud, longitud) {
  if (!puntoDentroDeTamaulipas(latitud, longitud)) {
    puntoSeleccionado.value = null;
    errorMapa.value = "La ubicación seleccionada está fuera de Tamaulipas.";
    return;
  }
  errorMapa.value = "";
  puntoSeleccionado.value = { latitud, longitud, direccion: {}, estado: "pendiente" };
  colocarMarcador(latitud, longitud);
  buscando.value = true;
  try {
    const resultado = await verificarCoordenadasTamaulipas(latitud, longitud);
    if (resultado.estado === "fuera_limites" || resultado.estado === "fuera_estado") {
      puntoSeleccionado.value = null;
      mostrarErrorVerificacion(resultado);
      return;
    }
    if (resultado.estado === "pendiente" && !props.permitirPendiente) {
      puntoSeleccionado.value = null;
      errorMapa.value = resultado.error
        ? "No fue posible consultar la dirección del punto."
        : "El punto no pertenece a Tamaulipas. Selecciona una ubicación dentro del estado.";
      return;
    }
    puntoSeleccionado.value = {
      latitud,
      longitud,
      direccion: resultado.direccion,
      estado: resultado.estado,
    };
    if (resultado.estado === "pendiente") mostrarErrorVerificacion(resultado);
  } finally {
    buscando.value = false;
  }
}

async function buscarDireccion() {
  if (!consultaMapa.value.trim()) return;
  errorMapa.value = "";
  buscando.value = true;
  try {
    const resultado = await buscarDireccionTamaulipas(consultaMapa.value.trim());
    if (resultado.estado === "pendiente" && !props.permitirPendiente) {
      puntoSeleccionado.value = null;
      errorMapa.value = "No encontramos esa dirección dentro de Tamaulipas. Prueba con otro término.";
      return;
    }
    puntoSeleccionado.value = resultado;
    colocarMarcador(resultado.latitud, resultado.longitud);
    mapa?.setView([resultado.latitud, resultado.longitud], Math.max(mapa.getZoom(), 16));
    if (resultado.estado === "pendiente") mostrarErrorVerificacion(resultado);
  } catch (error) {
    puntoSeleccionado.value = null;
    errorMapa.value = error.message || "No fue posible completar la búsqueda.";
  } finally {
    buscando.value = false;
  }
}

async function reintentarVerificacion() {
  if (!puntoSeleccionado.value || buscando.value) return;
  buscando.value = true;
  errorMapa.value = "";
  try {
    const resultado = await verificarCoordenadasTamaulipas(
      puntoSeleccionado.value.latitud,
      puntoSeleccionado.value.longitud,
    );
    if (resultado.estado === "fuera_limites" || resultado.estado === "fuera_estado") {
      emit("rechazar", {
        latitud: puntoSeleccionado.value.latitud,
        longitud: puntoSeleccionado.value.longitud,
      });
      puntoSeleccionado.value = null;
      mostrarErrorVerificacion(resultado);
      return;
    }
    puntoSeleccionado.value = { ...puntoSeleccionado.value, ...resultado };
    if (resultado.estado === "pendiente") mostrarErrorVerificacion(resultado);
  } finally {
    buscando.value = false;
  }
}

function aplicarPunto() {
  const punto = puntoSeleccionado.value;
  if (!punto || !puntoDentroDeTamaulipas(punto.latitud, punto.longitud)) return;
  if (punto.estado === "pendiente" && !props.permitirPendiente) return;
  emit("seleccionar", {
    latitud: punto.latitud.toFixed(7),
    longitud: punto.longitud.toFixed(7),
    ...punto.direccion,
    estadoValidacion: punto.estado,
  });
  cerrar();
}

watch(() => props.abierto, (abierto) => {
  if (abierto) abrirMapa();
  else eliminarMapa();
});

onBeforeUnmount(eliminarMapa);
</script>

<style scoped>
.map-modal-backdrop { position: fixed; z-index: 10000; inset: 0; display: grid; place-items: center; padding: 1rem; background: #101a1dcc; }
.map-modal { display: grid; width: min(900px, 100%); max-height: min(760px, 94vh); grid-template-rows: auto auto auto minmax(260px, 1fr) auto; overflow: hidden; border-radius: 12px; background: #fff; box-shadow: 0 24px 70px #0005; color: #24342e; font-family: Arial, sans-serif; }
.map-modal-header { display: flex; align-items: flex-start; justify-content: space-between; padding: 1rem 1.2rem .65rem; }
.map-modal-eyebrow { margin: 0 0 .35rem; color: #666; font-size: .6rem; font-weight: 700; letter-spacing: .12em; }
.map-modal-header h2 { margin: 0; font-size: 1rem; }
.map-modal-close { width: 2rem; height: 2rem; border: 1px solid #dedede; border-radius: 7px; background: white; color: #454545; font-size: 1.35rem; }
.map-search { display: flex; gap: .5rem; padding: .35rem 1.2rem; }
.map-search input { flex: 1; min-width: 0; padding: .65rem .75rem; border: 1px solid #d1d1d1; border-radius: 6px; font-size: .8rem; }
.map-search button,.map-apply { padding: .6rem 1rem; border: 1px solid #555; border-radius: 6px; background: #555; color: #fff; font-size: .72rem; font-weight: 700; }
.map-search button:disabled,.map-apply:disabled { cursor: not-allowed; opacity: .5; }
.map-message { min-height: 1.5rem; margin: .15rem 1.2rem .5rem; color: #666; font-size: .68rem; }.map-message-error { color: #a03737; }
.map-canvas { min-height: 280px; width: 100%; background: #e7e7e7; }
.map-modal-footer { display: flex; align-items: center; justify-content: space-between; gap: .75rem; padding: .8rem 1.2rem; color: #666; font-size: .62rem; }.map-modal-footer > div { display: flex; flex-wrap: wrap; gap: .5rem; }.map-cancel { padding: .55rem .85rem; border: 1px solid #d8d8d8; border-radius: 6px; background: #fff; color: #454545; font-size: .7rem; }
.map-manual-fallback { border-color: #6b1d3f; color: #6b1d3f; }

@media (max-width: 760px) {
  .map-modal-backdrop { padding: .5rem; }
  .map-modal { max-height: 96vh; grid-template-rows: auto auto auto minmax(240px, 1fr) auto; }
  .map-modal-header,.map-search { padding-right: .8rem; padding-left: .8rem; }
  .map-message { margin-right: .8rem; margin-left: .8rem; }
  .map-modal-footer { align-items: flex-start; flex-direction: column; padding: .65rem .8rem; }
  .map-modal-footer > div { width: 100%; }
  .map-modal-footer button { flex: 1; }
}

@media (hover: none) and (pointer: coarse) {
  .map-modal button,
  .map-search input { min-height: 44px; }
  .map-modal :deep(.leaflet-control-zoom a) {
    width: 40px;
    height: 40px;
    line-height: 40px;
  }
}
</style>
