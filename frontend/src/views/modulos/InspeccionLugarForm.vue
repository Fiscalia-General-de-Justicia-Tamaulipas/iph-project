<template>
  <div class="inspeccion-lugar-form">
    <p v-if="errorGuardado" class="save-error" role="alert">{{ errorGuardado }}</p>
    <form @submit.prevent="guardar">
      <section class="inspeccion-lugar-block" aria-labelledby="ubicacion-heading">
        <h2 id="ubicacion-heading" class="inspeccion-lugar-subheading">
          Apartado 4.1 Ubicación geográfica
        </h2>

        <div class="inspeccion-lugar-section-content">
          <fieldset class="ubicacion-modos">
            <legend class="sr-only">Método para registrar la ubicación</legend>
            <label>
              <input v-model="modoUbicacion" type="radio" value="punteo" />
              <span>Datos Geográficos del Punteo</span>
            </label>
            <label>
              <input v-model="modoUbicacion" type="radio" value="georreferenciacion" />
              <span>Georreferenciación</span>
            </label>
            <button type="button" class="map-picker-trigger" @click="abrirMapa" aria-haspopup="dialog" aria-label="Abrir mapa para seleccionar la georreferenciación">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12Z"/><circle cx="12" cy="9" r="2.2"/></svg>
              <span>Elegir en mapa</span>
            </button>
          </fieldset>

          <div class="ubicacion-coordenadas">
            <p class="ubicacion-ayuda">
              {{
                modoUbicacion === "punteo"
                  ? "Registre las coordenadas del punto de intervención."
                  : "Anote las coordenadas geográficas del lugar."
              }}
            </p>
            <div class="inspeccion-lugar-grid coordenadas-grid">
              <div class="inspeccion-lugar-field">
                <label for="lugar-latitud">Latitud</label>
                <input
                  id="lugar-latitud"
                  v-model="form.latitud"
                  type="text"
                  inputmode="decimal"
                  autocomplete="off"
                />
              </div>
              <div class="inspeccion-lugar-field">
                <label for="lugar-longitud">Longitud</label>
                <input
                  id="lugar-longitud"
                  v-model="form.longitud"
                  type="text"
                  inputmode="decimal"
                  autocomplete="off"
                />
              </div>
              <div class="coordenadas-accion">
                <a
                  v-if="mapaHref"
                  :href="mapaHref"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inspeccion-lugar-map-link"
                >
                  Ver punto en mapa
                </a>
                <span v-else class="inspeccion-lugar-map-hint">Capture las coordenadas para ver el mapa.</span>
              </div>
            </div>
          </div>

          <h3 class="inspeccion-lugar-minor-heading">Datos geográficos</h3>
          <div class="inspeccion-lugar-grid datos-geograficos-grid">
            <div class="inspeccion-lugar-field field-span-2">
              <label for="lugar-calle">Calle / tramo carretero</label>
              <input id="lugar-calle" v-model="form.calle" type="text" />
            </div>
            <div class="inspeccion-lugar-field">
              <label for="lugar-no-exterior">No. exterior</label>
              <input id="lugar-no-exterior" v-model="form.no_exterior" type="text" />
            </div>
            <div class="inspeccion-lugar-field">
              <label for="lugar-municipio">Municipio / demarcación territorial</label>
              <input id="lugar-municipio" v-model="form.municipio" type="text" />
            </div>
            <div class="inspeccion-lugar-field">
              <label for="lugar-localidad">Localidad</label>
              <input id="lugar-localidad" v-model="form.localidad" type="text" />
            </div>
            <div class="inspeccion-lugar-field">
              <label for="lugar-colonia">Colonia / localidad</label>
              <input id="lugar-colonia" v-model="form.colonia" type="text" />
            </div>
            <div class="inspeccion-lugar-field">
              <label for="lugar-entre-calle">Entre calle</label>
              <input id="lugar-entre-calle" v-model="form.entre_calle" type="text" />
            </div>
            <div class="inspeccion-lugar-field">
              <label for="lugar-y-calle">Y calle</label>
              <input id="lugar-y-calle" v-model="form.y_calle" type="text" />
            </div>
            <div class="inspeccion-lugar-field">
              <label for="lugar-brecha">Brecha</label>
              <input id="lugar-brecha" v-model="form.brecha" type="text" />
            </div>
            <div class="inspeccion-lugar-field">
              <label for="lugar-kilometro">Kilómetro</label>
              <input id="lugar-kilometro" v-model="form.kilometro" type="text" />
            </div>
            <div class="inspeccion-lugar-field">
              <label for="lugar-manzana">Manzana</label>
              <input id="lugar-manzana" v-model="form.manzana" type="text" />
            </div>
            <div class="inspeccion-lugar-field">
              <label for="lugar-lote">Lote</label>
              <input id="lugar-lote" v-model="form.lote" type="text" />
            </div>
          </div>

          <div class="inspeccion-lugar-field referencias-field">
            <label for="lugar-referencias">Referencias*</label>
            <textarea id="lugar-referencias" v-model="form.referencias" rows="3"></textarea>
          </div>

          <h3 class="inspeccion-lugar-minor-heading">Datos del lugar</h3>
          <div class="inspeccion-lugar-grid datos-lugar-grid">
            <div class="inspeccion-lugar-field">
              <label for="lugar-fecha">Fecha de inspección</label>
              <input id="lugar-fecha" v-model="form.fecha_inspeccion" type="date" />
            </div>
            <div class="inspeccion-lugar-field">
              <label for="lugar-hora">Hora</label>
              <input id="lugar-hora" v-model="form.hora_inspeccion" type="time" />
            </div>
            <div class="inspeccion-lugar-field">
              <label for="lugar-tipo">Tipo de lugar</label>
              <select id="lugar-tipo" v-model="form.tipo_lugar">
                <option value="">--SELECCIONE--</option>
                <option v-for="opcion in opcionesTipoLugar" :key="opcion.value" :value="opcion.value">
                  {{ opcion.label }}
                </option>
              </select>
            </div>
            <div class="inspeccion-lugar-field">
              <label for="lugar-tipo-suelo">Tipo de suelo</label>
              <select id="lugar-tipo-suelo" v-model="form.tipo_suelo">
                <option value="">--SELECCIONE--</option>
                <option v-for="opcion in opcionesTipoSuelo" :key="opcion.value" :value="opcion.value">
                  {{ opcion.label }}
                </option>
              </select>
            </div>
            <div class="inspeccion-lugar-field">
              <label for="lugar-condiciones-suelo">Condiciones del suelo</label>
              <select id="lugar-condiciones-suelo" v-model="form.condiciones_suelo">
                <option value="">--SELECCIONE--</option>
                <option v-for="opcion in opcionesCondicionesSuelo" :key="opcion.value" :value="opcion.value">
                  {{ opcion.label }}
                </option>
              </select>
            </div>
            <div class="inspeccion-lugar-field">
              <label for="lugar-clima">Clima</label>
              <select id="lugar-clima" v-model="form.clima">
                <option value="">--SELECCIONE--</option>
                <option v-for="opcion in opcionesClima" :key="opcion.value" :value="opcion.value">
                  {{ opcion.label }}
                </option>
              </select>
            </div>
            <div class="inspeccion-lugar-field">
              <label for="lugar-iluminacion">Iluminación</label>
              <select id="lugar-iluminacion" v-model="form.iluminacion">
                <option value="">--SELECCIONE--</option>
                <option v-for="opcion in opcionesIluminacion" :key="opcion.value" :value="opcion.value">
                  {{ opcion.label }}
                </option>
              </select>
            </div>
          </div>

          <div class="croquis-panel">
            <h3 class="inspeccion-lugar-minor-heading">Croquis del lugar*</h3>
            <div class="inspeccion-lugar-field">
              <label for="lugar-croquis">URL de la imagen del croquis</label>
              <input
                id="lugar-croquis"
                v-model="form.croquis_imagen_url"
                type="url"
                maxlength="300"
                placeholder="https://"
              />
            </div>
          </div>
        </div>
      </section>

      <section class="inspeccion-lugar-block" aria-labelledby="inspeccion-heading">
        <h2 id="inspeccion-heading" class="inspeccion-lugar-subheading">
          Apartado 4.2 Inspección del lugar
        </h2>

        <div class="inspeccion-lugar-section-content inspeccion-detalles">
          <div class="preguntas-inspeccion">
            <div class="inspeccion-lugar-field">
              <label for="lugar-realizo-inspeccion">¿Realizó la inspección del lugar?*</label>
              <select id="lugar-realizo-inspeccion" v-model="form.realizo_inspeccion">
                <option value="">--SELECCIONE--</option>
                <option :value="true">SÍ</option>
                <option :value="false">NO</option>
              </select>
            </div>
            <div class="inspeccion-lugar-field">
              <label for="lugar-encontro-objeto">
                Al realizar la inspección, ¿encontró algún objeto relacionado con los hechos?*
              </label>
              <select id="lugar-encontro-objeto" v-model="form.encontro_objeto">
                <option value="">--SELECCIONE--</option>
                <option :value="true">SÍ</option>
                <option :value="false">NO</option>
              </select>
            </div>
            <div class="inspeccion-lugar-field">
              <label for="lugar-preservo">¿Preservó el lugar de la intervención?*</label>
              <select id="lugar-preservo" v-model="form.preservo_lugar">
                <option value="">--SELECCIONE--</option>
                <option :value="true">SÍ</option>
                <option :value="false">NO</option>
              </select>
            </div>
            <div class="inspeccion-lugar-field">
              <label for="lugar-priorizacion">
                ¿Llevó a cabo la priorización en el lugar de la intervención?*
              </label>
              <select id="lugar-priorizacion" v-model="form.realizo_priorizacion">
                <option value="">--SELECCIONE--</option>
                <option :value="true">SÍ</option>
                <option :value="false">NO</option>
              </select>
            </div>
          </div>

          <fieldset class="riesgo-fieldset">
            <legend>Tipo de riesgo presentado</legend>
            <div class="riesgo-options">
              <label v-for="opcion in opcionesTipoRiesgo" :key="opcion.label">
                <input v-model="form.tipo_riesgo" type="radio" :value="opcion.value" />
                <span>{{ opcion.label }}</span>
              </label>
            </div>
            <div class="inspeccion-lugar-field">
              <label for="lugar-especifique-riesgo">Especifique el riesgo</label>
              <textarea
                id="lugar-especifique-riesgo"
                v-model="form.especifique_riesgo"
                rows="3"
              ></textarea>
            </div>
          </fieldset>
        </div>
      </section>

      <div class="inspeccion-lugar-actions">
        <button
          type="button"
          class="inspeccion-lugar-cancel"
          :disabled="guardando"
          @click="emit('cancelar')"
        >
          Cancelar
        </button>
        <button type="submit" class="inspeccion-lugar-save" :disabled="guardando">
          {{ guardando ? "GUARDANDO..." : "GUARDAR SECCIÓN" }}
        </button>
        <button
          type="button"
          class="inspeccion-lugar-next"
          aria-label="Guardar y continuar a la siguiente sección"
          :disabled="guardando"
          @click="guardarYContinuar"
        >
          <span aria-hidden="true">➜</span>
        </button>
      </div>
    </form>

    <InspeccionLugarMapa
      :abierto="mapaAbierto"
      :ubicacion-inicial="{ latitud: form.latitud, longitud: form.longitud }"
      @cerrar="mapaAbierto = false"
      @seleccionar="aplicarUbicacionMapa"
    />
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from "vue";
import InspeccionLugarMapa from "../../components/InspeccionLugarMapa.vue";
import {
  opcionesClima,
  opcionesCondicionesSuelo,
  opcionesIluminacion,
  opcionesTipoLugar,
  opcionesTipoRiesgo,
  opcionesTipoSuelo,
} from "./capturaGuiada/InspeccionLugarCatalogos";
import {
  cargarInspeccionLugar,
  crearFormularioInspeccionLugar,
  guardarInspeccionLugar,
} from "./capturaGuiada/InspeccionLugarPersistencia";

const props = defineProps({ iphId: { type: [String, Number], required: true } });
const emit = defineEmits(["guardado", "cancelar", "siguiente"]);
const errorGuardado = ref("");

const form = ref(crearFormularioInspeccionLugar());

const modoUbicacion = ref("punteo");
const guardando = ref(false);
const mapaAbierto = ref(false);

const mapaHref = computed(() => {
  const latitud = Number(form.value.latitud);
  const longitud = Number(form.value.longitud);
  if (
    !form.value.latitud ||
    !form.value.longitud ||
    !Number.isFinite(latitud) ||
    !Number.isFinite(longitud) ||
    (latitud === 0 && longitud === 0)
  ) {
    return "";
  }
  return `https://www.openstreetmap.org/?mlat=${encodeURIComponent(latitud)}&mlon=${encodeURIComponent(longitud)}#map=17/${encodeURIComponent(latitud)}/${encodeURIComponent(longitud)}`;
});

function abrirMapa() {
  mapaAbierto.value = true;
}

function aplicarUbicacionMapa(ubicacion) {
  for (const [campo, valor] of Object.entries(ubicacion)) {
    if (campo === "estadoValidacion" || valor === undefined || valor === null || valor === "") continue;
    form.value[campo] = String(valor);
  }
}

async function cargar() {
  form.value = await cargarInspeccionLugar(props.iphId);
}

async function guardar() {
  errorGuardado.value = "";
  guardando.value = true;
  try {
    await guardarInspeccionLugar(props.iphId, form.value);
    emit("guardado");
    return true;
  } catch (error) {
    errorGuardado.value = error.response?.data?.msg || "No se pudo guardar la inspección del lugar. Revisa la conexión e inténtalo de nuevo.";
    return false;
  } finally {
    guardando.value = false;
  }
}

async function guardarYContinuar() {
  if (await guardar()) emit("siguiente");
}

onMounted(cargar);
</script>

<style scoped>
.save-error { margin: 0 0 .75rem; padding: .65rem .8rem; border: 1px solid #b42318; color: #8f1d16; background: #fff4f2; }
.inspeccion-lugar-form {
  width: 100%;
  color: #303030;
  font-family: Arial, sans-serif;
}

.inspeccion-lugar-form form {
  display: grid;
  gap: 0.85rem;
}

.inspeccion-lugar-block {
  border: 1px solid #d9d9d9;
  background: #fff;
}

.inspeccion-lugar-subheading {
  margin: 0;
  padding: 0.55rem 0.7rem;
  border-bottom: 1px solid #dedede;
  background: #f2f2f2;
  color: #454545;
  font-size: 0.82rem;
  font-weight: 700;
}

.inspeccion-lugar-section-content {
  display: grid;
  gap: 0.75rem;
  padding: 0.75rem;
}

.ubicacion-modos,
.riesgo-options {
  display: flex;
  flex-wrap: wrap;
  gap: 1.25rem;
  margin: 0;
  padding: 0.1rem 0;
  border: 0;
}

.ubicacion-modos label,
.riesgo-options label {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  color: #333;
  font-size: 0.72rem;
  font-weight: 700;
}

.ubicacion-modos input,
.riesgo-options input {
  accent-color: #555;
}

.map-picker-trigger { display: inline-flex !important; visibility: visible; flex: 0 0 auto; min-height: 2rem; align-items: center; gap: .4rem; padding: .3rem .7rem; border: 1px solid #555; border-radius: 4px; background: #555; color: #fff; font-size: .68rem; font-weight: 700; white-space: nowrap; }
.map-picker-trigger svg { display: block; width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.8; }
.map-picker-trigger:hover { background: #3f3f3f; }
.ubicacion-coordenadas {
  padding: 0.65rem;
  border: 1px solid #e0e0e0;
  background: #fafafa;
}

.ubicacion-ayuda {
  margin: 0 0 0.6rem;
  color: #555;
  font-size: 0.67rem;
}

.inspeccion-lugar-grid {
  display: grid;
  min-width: 0;
  gap: 0.65rem 1rem;
}

.coordenadas-grid {
  grid-template-columns: repeat(2, minmax(0, 1fr)) minmax(170px, 0.65fr);
  align-items: end;
}

.datos-geograficos-grid {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.datos-lugar-grid {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.inspeccion-lugar-field {
  display: grid;
  min-width: 0;
  gap: 0.25rem;
}

.inspeccion-lugar-field label {
  color: #333;
  font-size: 0.68rem;
}

.inspeccion-lugar-field input,
.inspeccion-lugar-field select,
.inspeccion-lugar-field textarea {
  width: 100%;
  min-height: 1.9rem;
  padding: 0.3rem 0.5rem;
  border: 1px solid #cfcfcf;
  border-radius: 3px;
  background: #fff;
  color: #343434;
  font-size: 0.75rem;
}

.inspeccion-lugar-field textarea {
  min-height: 4rem;
  resize: vertical;
}

.field-span-2 {
  grid-column: span 2;
}

.coordenadas-accion {
  display: flex;
  align-items: end;
  min-height: 1.9rem;
}

.inspeccion-lugar-map-link {
  display: inline-flex;
  min-height: 1.9rem;
  align-items: center;
  justify-content: center;
  padding: 0.35rem 0.7rem;
  border: 1px solid #555;
  border-radius: 3px;
  background: #555;
  color: #fff;
  font-size: 0.68rem;
  font-weight: 700;
  text-decoration: none;
}

.inspeccion-lugar-map-hint {
  padding-bottom: 0.35rem;
  color: #666;
  font-size: 0.62rem;
}

.inspeccion-lugar-minor-heading {
  margin: 0;
  padding: 0.42rem 0.6rem;
  border: 1px solid #dedede;
  background: #f6f6f6;
  color: #303030;
  font-size: 0.73rem;
  font-weight: 700;
}

.referencias-field {
  margin-top: 0.1rem;
}

.croquis-panel {
  display: grid;
  gap: 0.6rem;
  padding-top: 0.15rem;
}

.inspeccion-detalles {
  grid-template-columns: minmax(0, 1fr) minmax(250px, 0.8fr);
  align-items: start;
  gap: 1rem;
}

.preguntas-inspeccion {
  display: grid;
  gap: 0.65rem;
}

.preguntas-inspeccion .inspeccion-lugar-field {
  grid-template-columns: minmax(0, 1fr) minmax(120px, 0.45fr);
  align-items: center;
  gap: 0.6rem;
}

.riesgo-fieldset {
  display: grid;
  gap: 0.7rem;
  margin: 0;
  padding: 0.65rem;
  border: 1px solid #dedede;
}

.riesgo-fieldset legend {
  padding: 0 0.25rem;
  color: #333;
  font-size: 0.68rem;
  font-weight: 700;
}

.inspeccion-lugar-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: clamp(1rem, 5vw, 4rem);
  padding: 0.4rem 0 0.2rem;
}

.inspeccion-lugar-actions button {
  min-height: 2rem;
  padding: 0.4rem 0.8rem;
  border-radius: 3px;
  font-size: 0.68rem;
  font-weight: 700;
}

.inspeccion-lugar-cancel {
  border: 1px solid #d0d0d0;
  background: #fff;
  color: #575756;
}

.inspeccion-lugar-save {
  border: 1px solid #575756;
  background: #575756;
  color: #fff;
}

.inspeccion-lugar-save:hover:not(:disabled) {
  background: #434342;
}

.inspeccion-lugar-next {
  display: grid;
  width: 2rem;
  height: 2rem;
  place-items: center;
  border: 0;
  border-radius: 50% !important;
  background: #666;
  color: #fff;
  font-size: 1.2rem !important;
}

.inspeccion-lugar-actions button:disabled {
  cursor: wait;
  opacity: 0.65;
}

@media (max-width: 760px) {
  .coordenadas-grid,
  .datos-geograficos-grid,
  .datos-lugar-grid,
  .inspeccion-detalles {
    grid-template-columns: minmax(0, 1fr);
  }

  .field-span-2 {
    grid-column: auto;
  }

  .preguntas-inspeccion .inspeccion-lugar-field {
    grid-template-columns: minmax(0, 1fr);
  }

  .coordenadas-accion {
    min-height: auto;
  }

  .inspeccion-lugar-actions {
    justify-content: space-around;
    gap: 0.5rem;
  }

}
</style>
