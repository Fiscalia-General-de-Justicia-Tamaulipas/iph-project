<template>
  <div class="conocimiento-chat">
    <p v-if="mensaje" class="primer-respondiente-message" role="status">{{ mensaje }}</p>
    <p v-if="avisoReferencia" class="conocimiento-chat-aviso" role="status">{{ avisoReferencia }}</p>
    <div v-if="!cargaCompleta" class="conocimiento-chat-carga" role="status">
      <p v-if="error" class="primer-respondiente-error" role="alert">{{ error }}</p>
      <p v-else>Cargando respuestas guardadas…</p>
      <button v-if="error" type="button" @click="cargar">Reintentar</button>
    </div>
    <CapturaGuiadaMotor
      v-else
      :preguntas="preguntas"
      :datos="formulario"
      :contexto="contexto"
      titulo="Sección 3: Conocimiento del hecho"
      :resumen-items="resumenItems"
      resumen-aviso="Estas pestañas no se capturan en la captura guiada: Acta de noticia, Acciones realizadas y Actuaciones. Si hay que llenarlas, complétalas en el formulario completo."
      resumen-aviso-accion="Abrir Acta de noticia"
      :guardando="guardando"
      :error-guardado="error"
      @actualizar="actualizarCampo"
      @guardar="guardar"
      @revisar-formulario="emit('revisar-formulario')"
      @receptor="emit('abrir-modulo', 'acta_noticia')"
    />
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { useAuthStore } from "../../store/auth";
import CapturaGuiadaMotor from "../../components/CapturaGuiadaMotor.vue";
import preguntas from "./capturaGuiada/ConocimientoHechoPreguntas";
import { opcionesConocimiento } from "./capturaGuiada/ConocimientoHechoCatalogos";
import { leerCaptura } from "../../store/capturas";
import {
  fechaHoyLocal,
  horaActualLocal,
} from "./capturaGuiada/PuestaDisposicionPreguntas";
import {
  camposConocimientoParaPdf,
  cargarConocimientoParaChat,
  crearFormularioConocimiento,
  guardarConocimiento,
} from "./capturaGuiada/ConocimientoHechoPersistencia";

const props = defineProps({
  iphId: { type: [String, Number], required: true },
  tipo: { type: String, default: "conocimiento_hecho" },
});
const emit = defineEmits(["guardado", "campos-pdf", "revisar-formulario", "abrir-modulo"]);
const auth = useAuthStore();
const formulario = ref(crearFormularioConocimiento(auth.usuario));
const cargaCompleta = ref(false);
const guardando = ref(false);
const error = ref("");
const mensaje = ref("");
const avisoReferencia = ref("");
const contexto = ref({});

const resumenItems = computed(() => [
  {
    etiqueta: "¿Cómo se enteró del hecho?",
    valor: formulario.value.como_se_entero
      ? opcionesConocimiento.find((opcion) => opcion.value === formulario.value.como_se_entero)?.label
        || formulario.value.como_se_entero
      : "Sin capturar",
  },
  {
    etiqueta: "911 No.",
    valor: formulario.value.como_se_entero === "llamada_emergencia"
      ? formulario.value.numero_911 || "Sin capturar"
      : "No aplica",
  },
  { etiqueta: "Fecha de conocimiento", valor: formulario.value.fecha_conocimiento || "Sin capturar" },
  { etiqueta: "Hora de conocimiento", valor: formulario.value.hora_conocimiento || "Sin capturar" },
  { etiqueta: "Arribo al Lugar — Fecha", valor: formulario.value.fecha_arribo || "Sin capturar" },
  { etiqueta: "Arribo al Lugar — Hora", valor: formulario.value.hora_arribo || "Sin capturar" },
]);

function emitirCamposPdf() {
  emit("campos-pdf", camposConocimientoParaPdf(formulario.value));
}

function normalizarFecha(valor) {
  const fecha = String(valor || "");
  return /^\d{4}-\d{2}-\d{2}/.test(fecha) ? fecha.slice(0, 10) : "";
}

function normalizarHora(valor) {
  const hora = String(valor || "");
  return /^\d{2}:\d{2}/.test(hora) ? hora.slice(0, 5) : "";
}

function nuevoContexto(camposConocimientoCapturados = {}, puestaDisposicion = {}) {
  return {
    fechaHoy: fechaHoyLocal(),
    horaActual: horaActualLocal(),
    fechaPuesta: normalizarFecha(puestaDisposicion.fecha),
    horaPuesta: normalizarHora(puestaDisposicion.hora),
    camposConocimientoCapturados,
  };
}

function mensajeError(exception, accion) {
  const estado = exception.response?.status;
  if (estado >= 500) {
    return `No se pudo ${accion} Conocimiento del hecho. Intenta de nuevo o avisa a soporte.`;
  }
  if (!exception.response) {
    return `No se pudo ${accion} Conocimiento del hecho. Verifica la conexión e intenta de nuevo.`;
  }
  return exception.response?.data?.msg
    || `No se pudo ${accion} Conocimiento del hecho. Intenta de nuevo.`;
}

async function cargar() {
  cargaCompleta.value = false;
  error.value = "";
  mensaje.value = "";
  avisoReferencia.value = "";
  try {
    const resultado = await cargarConocimientoParaChat(props.iphId, auth.usuario);
    formulario.value = resultado.formulario;
    let puestaDisposicion = {};
    try {
      const datos = await leerCaptura(
        props.iphId,
        "puesta_disposicion",
        `iph-pruebas:${props.iphId}:puesta_disposicion`,
      );
      if (datos != null && (typeof datos !== "object" || Array.isArray(datos))) {
        throw new Error("La captura guardada de la Sección 1 no tiene un formato válido.");
      }
      puestaDisposicion = datos || {};
    } catch {
      avisoReferencia.value = "No se pudo consultar la fecha y hora de la Sección 1; se ofrecerán las actuales como sugerencia.";
    }
    contexto.value = nuevoContexto(resultado.camposCapturados, puestaDisposicion);
    cargaCompleta.value = true;
    emitirCamposPdf();
  } catch (exception) {
    error.value = mensajeError(exception, "cargar las respuestas de");
  }
}

function actualizarCampo({ ruta, valor }) {
  formulario.value[ruta] = valor;
  if (Object.prototype.hasOwnProperty.call(contexto.value.camposConocimientoCapturados || {}, ruta)) {
    contexto.value = {
      ...contexto.value,
      camposConocimientoCapturados: {
        ...contexto.value.camposConocimientoCapturados,
        [ruta]: valor !== null && valor !== "",
      },
    };
  }
  mensaje.value = "";
  emitirCamposPdf();
}

async function guardar() {
  guardando.value = true;
  error.value = "";
  mensaje.value = "";
  try {
    await guardarConocimiento(props.iphId, formulario.value, auth.usuario);
    mensaje.value = "Conocimiento del hecho guardado.";
    emitirCamposPdf();
    emit("guardado");
  } catch (exception) {
    error.value = mensajeError(exception, "guardar");
  } finally {
    guardando.value = false;
  }
}

onMounted(cargar);
watch(() => props.iphId, cargar);
</script>

<style scoped>
.conocimiento-chat-carga {
  display: grid;
  justify-items: start;
  gap: 0.75rem;
  padding: 1rem 0;
}

.conocimiento-chat-carga button {
  min-height: 40px;
  padding: 0.5rem 0.85rem;
}
</style>
