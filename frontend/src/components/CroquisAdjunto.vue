<template>
  <div class="croquis-adjunto">
    <label :for="campoId">Imagen del croquis (JPG, PNG o BMP)</label>
    <input
      :id="campoId"
      type="file"
      accept="image/jpeg,image/png,image/bmp"
      :disabled="ocupado"
      @change="subir"
    />
    <p v-if="ocupado" role="status">Guardando el croquis…</p>
    <p v-else-if="actual" role="status">
      Croquis guardado: {{ actual.name }}
      <button type="button" @click="quitar">Quitar</button>
    </p>
    <p v-if="error" role="alert">{{ error }}</p>
  </div>
</template>

<script setup>
import { onMounted, ref, watch } from "vue";
import { eliminarAdjunto, guardarAdjunto, listarAdjuntos } from "../store/attachments";

const props = defineProps({
  iphId: { type: [String, Number], required: true },
  campoId: { type: String, default: "lugar-croquis" },
});
const emit = defineEmits(["cambio", "ocupado"]);
const ANEXO = "CROQUIS";
const actual = ref(null);
const ocupado = ref(false);
const error = ref("");

async function cargar() {
  try {
    const archivos = await listarAdjuntos(props.iphId, ANEXO);
    actual.value = archivos.at(-1) || null;
  } catch (excepcion) {
    error.value = excepcion.response?.data?.msg || "No se pudo consultar el croquis guardado.";
  }
}

async function subir(evento) {
  const file = evento.target.files?.[0];
  if (!file) return;
  ocupado.value = true;
  error.value = "";
  try {
    // Un solo croquis por IPH: el mismo id reemplaza la imagen anterior.
    actual.value = await guardarAdjunto({ id: `${props.iphId}-croquis`, iphId: props.iphId, anexo: ANEXO, file });
    emit("cambio");
  } catch (excepcion) {
    error.value = excepcion.response?.data?.msg || "No se pudo guardar el croquis.";
  } finally {
    ocupado.value = false;
    evento.target.value = "";
  }
}

async function quitar() {
  if (!window.confirm("¿Quitar el croquis guardado?")) return;
  error.value = "";
  try {
    await eliminarAdjunto(actual.value.id, props.iphId);
    actual.value = null;
    emit("cambio");
  } catch (excepcion) {
    error.value = excepcion.response?.data?.msg || "No se pudo quitar el croquis.";
  }
}

watch(ocupado, (valor) => emit("ocupado", valor));
onMounted(cargar);
</script>

<style scoped>
.croquis-adjunto { display: grid; gap: 0.5rem; width: 100%; }
.croquis-adjunto p { margin: 0; }
.croquis-adjunto p[role="alert"] { color: #9c2f2f; font-weight: 700; }
</style>
