<template>
  <div class="test-module">
    <p class="test-module-intro">
      Describa cronológicamente las acciones realizadas desde el conocimiento del hecho hasta la puesta a disposición.
      <span>La narrativa y sus datos complementarios se guardan en el servidor.</span>
    </p>

    <p v-if="errorCarga" class="test-module-error" role="alert">{{ errorCarga }}</p>
    <p v-if="errorGuardado" class="test-module-error" role="alert">{{ errorGuardado }}</p>
    <p v-if="guardado" class="test-module-success" role="status">{{ guardado }}</p>

    <form ref="formulario" class="test-module-form" @submit.prevent="guardar">
      <section class="test-module-section">
        <header class="test-module-section-heading">
          <h2>Apartado 5.1 Descripción de los hechos y actuación de la autoridad</h2>
          <span>{{ form.narrativa.length }}/2507</span>
        </header>
        <div class="test-module-form-body">
          <label for="narrativa-iph">Narrativa de los hechos *</label>
          <textarea
            id="narrativa-iph"
            v-model="form.narrativa"
            rows="12"
            maxlength="2507"
            required
            placeholder="Escriba aquí la narración de los hechos y la actuación del primer respondiente..."
          />
        </div>
      </section>

      <section class="test-module-section">
        <header class="test-module-section-heading">
          <h2>Datos del primer respondiente que realizó la narración</h2>
        </header>
        <div class="test-module-grid test-module-form-body">
          <label class="test-module-field">
            <span>Primer apellido</span>
            <input v-model="datos.primer_apellido" />
          </label>
          <label class="test-module-field">
            <span>Segundo apellido</span>
            <input v-model="datos.segundo_apellido" />
          </label>
          <label class="test-module-field">
            <span>Nombre(s)</span>
            <input v-model="datos.nombres" />
          </label>
          <label class="test-module-field">
            <span>Adscripción</span>
            <input v-model="datos.adscripcion" />
          </label>
          <label class="test-module-field">
            <span>Cargo / grado</span>
            <input v-model="datos.cargo" />
          </label>
          <label class="test-module-check test-module-signature">
            <input v-model="datos.firmo" type="checkbox" />
            Firma
          </label>
        </div>
      </section>

      <section class="test-module-section">
        <header class="test-module-section-heading">
          <h2>Bien jurídico · Tipo de delito · Subtipo de delito</h2>
        </header>
        <div class="test-module-form-body">
          <div class="test-module-grid">
            <label class="test-module-field">
              <span>Bien jurídico</span>
              <select v-model="bienActual.bien_juridico" @change="cambiarBienJuridico">
                <option value="">- - - -</option>
                <option v-for="bien in bienesJuridicos" :key="bien">{{ bien }}</option>
              </select>
            </label>
            <label class="test-module-field">
              <span>Tipo de delito</span>
              <select v-model="bienActual.tipo_delito" @change="cambiarTipoDelito">
                <option value="">- - - -</option>
                <option v-for="delito in tiposDelito" :key="delito">{{ delito }}</option>
              </select>
            </label>
            <label class="test-module-field">
              <span>Subtipo de delito</span>
              <select v-model="bienActual.subtipo_delito">
                <option value="">- - - -</option>
                <option v-for="subtipo in subtiposDelito" :key="subtipo">{{ subtipo }}</option>
              </select>
            </label>
            <label class="test-module-field test-module-field-wide">
              <span>Especifique subtipo de delito</span>
              <textarea v-model="bienActual.especifica" rows="2" />
            </label>
          </div>
          <div class="test-module-actions">
            <button type="button" class="test-module-secondary" @click="agregarBien">Agregar delito</button>
          </div>

          <div v-if="bienes.length" class="test-module-table-wrap">
            <table class="test-module-table">
              <thead>
                <tr><th>Bien jurídico</th><th>Tipo de delito</th><th>Subtipo</th><th>Especificación</th><th></th></tr>
              </thead>
              <tbody>
                <tr v-for="(bien, index) in bienes" :key="bien.id">
                  <td>{{ bien.bien_juridico }}</td>
                  <td>{{ bien.tipo_delito }}</td>
                  <td>{{ bien.subtipo_delito }}</td>
                  <td>{{ bien.especifica }}</td>
                  <td><button type="button" class="test-module-remove" @click="eliminarBien(index)">Eliminar</button></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <div class="test-module-actions test-module-footer">
        <button type="submit" class="test-module-primary" :disabled="guardando">
          {{ guardando ? "Guardando..." : "Guardar sección" }}
        </button>
        <button type="button" class="test-module-next" aria-label="Guardar e ir a la siguiente sección" @click="guardarYSiguiente">➜</button>
      </div>
    </form>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from "vue";
import {
  bienesJuridicos,
  subtiposDelitoParaTipo,
  tiposDelitoParaBien,
} from "./capturaGuiada/NarracionCatalogos";
import {
  cargarNarracion,
  crearFormularioNarracion,
  guardarComplementoNarracion,
  guardarNarrativa,
} from "./capturaGuiada/NarracionPersistencia";

const props = defineProps({ iphId: { type: [String, Number], required: true } });
const emit = defineEmits(["guardado", "siguiente"]);
const formulario = ref(null);
const guardando = ref(false);
const errorCarga = ref("");
const errorGuardado = ref("");
const guardado = ref("");
const form = ref({ narrativa: "" });
const datos = ref(crearFormularioNarracion().datos);
const bienes = ref([]);
const complementoOriginal = ref({});
const bienActual = ref({
  bien_juridico: "",
  tipo_delito: "",
  subtipo_delito: "",
  especifica: "",
});
const storageKey = `iph-pruebas:${props.iphId}:seccion-5`;
const tiposDelito = computed(() => tiposDelitoParaBien(bienActual.value.bien_juridico));
const subtiposDelito = computed(() => subtiposDelitoParaTipo(bienActual.value.tipo_delito));

function cambiarBienJuridico() {
  bienActual.value.tipo_delito = "";
  bienActual.value.subtipo_delito = "";
}

function cambiarTipoDelito() {
  bienActual.value.subtipo_delito = "";
}

async function cargar() {
  errorCarga.value = "";
  try {
    const resultado = await cargarNarracion(props.iphId, storageKey);
    form.value.narrativa = resultado.formulario.narrativa;
    datos.value = resultado.formulario.datos;
    bienes.value = resultado.formulario.bienes;
    complementoOriginal.value = resultado.complementoOriginal;
    if (resultado.errores.length) {
      errorCarga.value = resultado.errores
        .map(({ parte, error }) => `No se pudo cargar ${parte} de la Sección 5: ${error.response?.data?.msg || error.message}`)
        .join(" ");
    }
  } catch (error) {
    console.error("No se pudo cargar la sección 5:", error);
    errorCarga.value = error.response?.data?.msg || "No se pudo cargar la Sección 5 guardada.";
  }
}

function agregarBien() {
  if (!Object.values(bienActual.value).some((valor) => String(valor).trim())) return;
  bienes.value.push({ ...bienActual.value, id: `${Date.now()}-${Math.random()}` });
  bienActual.value = { bien_juridico: "", tipo_delito: "", subtipo_delito: "", especifica: "" };
}

function eliminarBien(indice) {
  bienes.value.splice(indice, 1);
}

async function guardar() {
  guardando.value = true;
  errorGuardado.value = "";
  guardado.value = "";
  try {
    await guardarNarrativa(props.iphId, form.value.narrativa);
    complementoOriginal.value = await guardarComplementoNarracion(
      props.iphId,
      { datos: datos.value, bienes: bienes.value },
      complementoOriginal.value,
    );
    guardado.value = "Narrativa y datos complementarios guardados en el servidor.";
    emit("guardado");
  } catch (error) {
    console.error("No se pudo guardar la narrativa de la sección 5:", error);
    errorGuardado.value = error.response?.data?.msg || "No se pudo guardar la narrativa.";
  } finally {
    guardando.value = false;
  }
}

async function guardarYSiguiente() {
  if (!formulario.value?.reportValidity()) return;
  await guardar();
  if (!errorGuardado.value) emit("siguiente");
}

onMounted(cargar);
</script>
