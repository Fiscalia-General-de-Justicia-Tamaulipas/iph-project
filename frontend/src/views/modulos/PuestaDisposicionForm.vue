<template>
  <div class="disposicion-captura-shell">
    <nav class="disposicion-modo-switch" aria-label="Modo de captura">
      <button
        type="button"
        :class="{ 'is-active': modoCaptura === 'guiada' }"
        :aria-pressed="modoCaptura === 'guiada'"
        @click="modoCaptura = 'guiada'"
      >
        Captura guiada
      </button>
      <button
        type="button"
        :class="{ 'is-active': modoCaptura === 'completa' }"
        :aria-pressed="modoCaptura === 'completa'"
        @click="modoCaptura = 'completa'"
      >
        Formulario completo
      </button>
    </nav>

    <p v-if="modoCaptura === 'guiada'" class="disposicion-guia-avance" role="status">
      Avance: {{ avanceGuiado }} de 5 secciones
    </p>

    <CapturaGuiadaPuestaDisposicion
      v-if="modoCaptura === 'guiada' && estadoPersistenciaGuiadaLista && !cargandoAnexos && !cargandoPolicias && !cargandoConocimiento && !cargandoInspeccion && !cargandoNarracion"
      :iph-id="iphId"
      :iph="iph"
      :form="form"
      :form-policias="formPolicias"
      :form-conocimiento="formConocimiento"
      :form-inspeccion="formInspeccion"
      :form-narracion="formNarracion"
      :contexto-policias="contextoPolicias"
      :contexto-conocimiento="contextoConocimiento"
      :errores-carga-secciones="erroresCargaSecciones"
      :guardar-completo="guardarCapturaGuiadaCompleta"
      :estado-secciones-guiadas="estadoSeccionesGuiadas"
      :borrador-chat="borradorChat"
      :mensaje-guardado="mensajeCapturaGuiada"
      :guardado="guardadoCompleto"
      :iniciar-en-anexos="iniciarEnAnexos"
      :respuestas-anexos="respuestasAnexos"
      :confirmar-cambio-anexo="confirmarCambioAnexo"
      :error-guardado-externo="errorCapturaTotal"
      @actualizar-anexo="actualizarAnexoGuiado"
      @actualizar-policia="actualizarCampoPolicia"
      @actualizar-conocimiento="actualizarCampoConocimiento"
      @actualizar-inspeccion="actualizarCampoInspeccion"
      @actualizar-narracion="actualizarCampoNarracion"
      @checkpoint="guardarCheckpointChat"
      @seccion-guiada-guardada="emit('seccion-guiada-guardada', $event)"
      @seccion-guiada-modificada="emit('seccion-guiada-modificada', $event)"
      @ningun-anexo="marcarSinAnexos"
      @revisar-formulario="cambiarFormularioCompleto"
      @revisar-seccion2="revisarSeccion2EnFormularioCompleto"
      @receptor="capturarReceptor"
      @abrir-modulo="emit('abrir-modulo', $event)"
    />
    <p
      v-if="modoCaptura === 'guiada' && (!estadoPersistenciaGuiadaLista || cargandoAnexos || cargandoPolicias || cargandoConocimiento || cargandoInspeccion || cargandoNarracion)"
      class="disposicion-success"
      role="status"
    >
      Cargando las respuestas guardadas...
    </p>
    <p v-if="mensajePolicias" class="disposicion-success" role="status">{{ mensajePolicias }}</p>
    <p v-if="errorPolicias && modoCaptura === 'completa'" class="disposicion-error" role="alert">
      {{ errorPolicias }}
    </p>

  <form v-if="modoCaptura === 'completa'" ref="formulario" class="disposicion-form" @submit.prevent="guardar">
    <section class="disposicion-block" aria-labelledby="anexos-titulo">
      <h2 id="anexos-titulo">Apartado 1.1 Fecha y hora de la puesta a disposición</h2>
      <div class="disposicion-metadata">
        <div>
          <label for="disposicion-fecha">Fecha *</label>
          <input id="disposicion-fecha" v-model="form.fecha" type="date" required />
        </div>
        <div>
          <label for="disposicion-hora">Hora * <span>(24 horas)</span></label>
          <input id="disposicion-hora" v-model="form.hora" type="time" required />
        </div>
        <div>
          <label for="disposicion-expediente">No. expediente</label>
          <input id="disposicion-expediente" v-model="form.no_expediente" type="text" maxlength="80" />
        </div>
      </div>
      <section class="disposicion-annex-overview" aria-label="Respuestas de anexos" :aria-busy="cargandoAnexos">
        <div class="disposicion-annex-overview-header">
          <div>
            <h3>Anexos</h3>
            <p aria-live="polite">{{ cantidadRespondidos }} de {{ anexos.length }} respondidos</p>
          </div>
          <button
            v-if="PANTALLA_LEGACY_ANEXOS_HABILITADA"
            ref="botonAbrirAnexos"
            type="button"
            class="disposicion-annex-open"
            :disabled="cargandoAnexos"
            @click="abrirPantallaAnexos"
          >
            {{ todosRespondidos ? "Editar anexos" : "Responder anexos" }}
          </button>
          <button
            v-else
            type="button"
            class="disposicion-annex-open"
            :disabled="cargandoAnexos"
            @click="abrirCapturaGuiadaEnAnexos"
          >
            Responder anexos en captura guiada
          </button>
        </div>
        <TransitionGroup
          v-if="PANTALLA_LEGACY_ANEXOS_HABILITADA"
          name="annex-overview-chip"
          tag="div"
          class="disposicion-annex-chips"
          aria-label="Respuestas actuales"
        >
          <button
            v-for="item in anexosRespondidos"
            :key="item.clave"
            type="button"
            class="disposicion-annex-chip"
            :disabled="cargandoAnexos"
            @click="abrirAnexoDesdeChip(item.clave)"
          >
            {{ item.clave }} · {{ item.respuesta ? "Sí" : "No" }}
          </button>
        </TransitionGroup>
      </section>

      <AnexosPantalla
        v-if="PANTALLA_LEGACY_ANEXOS_HABILITADA"
        :abierta="pantallaAnexosAbierta"
        :respuestas="respuestasAnexos"
        :sin-anexos="form.sin_anexos"
        :cambios-pendientes="respuestasAnexosModificadas"
        :elemento-disparador="botonAbrirAnexos"
        :indice-inicial="indiceInicialAnexo"
        :confirmar-cambio-anexo="confirmarCambioAnexo"
        @cerrar="pantallaAnexosAbierta = false"
        @actualizar-respuestas="actualizarRespuestasAnexos"
        @ningun-anexo="marcarSinAnexos"
        @editar-anexo="editarAnexoDesdePantalla"
      />

      <div v-if="form.sin_anexos || todosRespondidos" class="disposicion-docs">
        <label for="documentacion-complementaria">¿Anexa documentación complementaria? *</label>
        <select id="documentacion-complementaria" v-model="form.documentacion_complementaria">
          <option value="NO">NO</option>
          <option value="SI">SI</option>
        </select>
        <fieldset :disabled="form.documentacion_complementaria !== 'SI'">
          <legend>Seleccione el tipo de documentación</legend>
          <label v-for="documento in tiposDocumentacion" :key="documento" class="disposicion-check">
            <input v-model="form.tipos_documentacion" type="checkbox" :value="documento" />
            {{ documento }}
            <input v-if="documento === 'Otra' && form.tipos_documentacion.includes('Otra')" v-model="form.tipo_documentacion_otra" type="text" maxlength="120" aria-label="¿Cuál?" placeholder="¿Cuál?" />
          </label>
        </fieldset>
      </div>
    </section>

    <section class="disposicion-block" aria-labelledby="entrega-titulo">
      <h2 id="entrega-titulo">Datos de quien realiza la puesta a disposición</h2>
      <div class="disposicion-person-grid">
        <div>
          <label for="responsable-apellido1">Primer apellido *</label>
          <input id="responsable-apellido1" v-model="form.responsable.primer_apellido" required maxlength="100" />
        </div>
        <div>
          <label for="responsable-apellido2">Segundo apellido</label>
          <input id="responsable-apellido2" v-model="form.responsable.segundo_apellido" maxlength="100" />
        </div>
        <div>
          <label for="responsable-nombres">Nombre(s) *</label>
          <input id="responsable-nombres" v-model="form.responsable.nombres" required maxlength="150" />
        </div>
        <div class="disposicion-wide">
          <label for="responsable-adscripcion">Adscripción *</label>
          <input id="responsable-adscripcion" v-model="form.responsable.adscripcion" required maxlength="200" />
        </div>
        <div class="disposicion-wide">
          <label for="responsable-cargo">Cargo/Grado *</label>
          <select id="responsable-cargo" v-model="form.responsable.cargo" required>
            <option value="Policía investigadora">Policía investigadora</option>
          </select>
        </div>
        <fieldset class="disposicion-radio-group">
          <legend>Firma *</legend>
          <label><input v-model="form.responsable.firma" type="radio" value="SI" required /> Sí</label>
          <label><input v-model="form.responsable.firma" type="radio" value="NO" /> No</label>
        </fieldset>
      </div>
    </section>

    <section id="receptor-puesta" class="disposicion-block" aria-labelledby="receptor-titulo">
      <h2 id="receptor-titulo">Fiscal/Autoridad que recibe la puesta a disposición</h2>
      <div class="disposicion-person-grid">
        <div>
          <label for="receptor-apellido1">Primer apellido *</label>
          <input id="receptor-apellido1" v-model="form.receptor.primer_apellido" required maxlength="100" />
        </div>
        <div>
          <label for="receptor-apellido2">Segundo apellido</label>
          <input id="receptor-apellido2" v-model="form.receptor.segundo_apellido" maxlength="100" />
        </div>
        <div>
          <label for="receptor-nombres">Nombre(s) *</label>
          <input id="receptor-nombres" v-model="form.receptor.nombres" required maxlength="150" />
        </div>
        <div class="disposicion-wide">
          <label for="receptor-institucion">Fiscalía/Autoridad *</label>
          <select id="receptor-institucion" v-model="form.receptor.institucion" required>
            <option value="Fiscalía General de Justicia">Fiscalía General de Justicia</option>
          </select>
        </div>
        <div class="disposicion-wide">
          <label for="receptor-adscripcion">Adscripción *</label>
          <input id="receptor-adscripcion" v-model="form.receptor.adscripcion" required maxlength="200" />
        </div>
        <div class="disposicion-wide">
          <label for="receptor-cargo">Cargo *</label>
          <select id="receptor-cargo" v-model="form.receptor.cargo" required>
            <option value="Policía Investigadora">Policía Investigadora</option>
          </select>
        </div>
        <fieldset class="disposicion-radio-group">
          <legend>Firma *</legend>
          <label><input v-model="form.receptor.firma" type="radio" value="SI" required /> Sí</label>
          <label><input v-model="form.receptor.firma" type="radio" value="NO" /> No</label>
        </fieldset>
        <fieldset class="disposicion-radio-group">
          <legend>Sello de la institución/autoridad que recibe el formato IPH *</legend>
          <label><input v-model="form.receptor.sello" type="radio" value="SI" required /> Sí</label>
          <label><input v-model="form.receptor.sello" type="radio" value="NO" /> No</label>
        </fieldset>
      </div>
    </section>

    <section class="disposicion-block disposicion-upload" aria-labelledby="archivo-titulo">
      <h2 id="archivo-titulo">Formato IPH</h2>
      <p>
        Primero debe guardar avances. Después puede cargar el documento escaneado del IPH presentado
        ante el MP, firmado y sellado. Tamaño máximo: 50 MB.
      </p>
      <div class="disposicion-file-controls">
        <button
          type="button"
          class="disposicion-save-button"
          :disabled="!avancesGuardados"
          @click="selectorArchivo?.click()"
        >
          CARGAR ARCHIVO
        </button>
        <input
          ref="selectorArchivo"
          class="disposicion-file-input"
          type="file"
          hidden
          accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.mp3,.mp4,.mpeg,.mpg,.wav"
          aria-label="Seleccionar archivo del formato IPH"
          @change="agregarArchivo"
        />
      </div>
      <p v-if="errorArchivo" class="disposicion-error" role="alert">{{ errorArchivo }}</p>
      <table class="disposicion-file-table">
        <thead>
          <tr><th>Archivo</th><th>Tipo Archivo</th><th>Eliminar</th><th>Descargar</th></tr>
        </thead>
        <tbody>
          <tr v-for="archivo in archivos" :key="archivo.id">
            <td>{{ archivo.name }}</td>
            <td>{{ archivo.type || extension(archivo.name) }}</td>
            <td><button type="button" class="disposicion-text-button" @click="eliminarArchivo(archivo.id)">Eliminar</button></td>
            <td><button type="button" class="disposicion-text-button" @click="descargarArchivo(archivo)">Descargar</button></td>
          </tr>
          <tr v-if="!archivos.length"><td colspan="4">No se han cargado archivos para este IPH.</td></tr>
        </tbody>
      </table>
    </section>

    <p class="disposicion-test-note">
      Los avances y archivos se guardan en el servidor y quedan asociados a este IPH.
    </p>
    <p v-if="mensaje" class="disposicion-success" role="status">{{ mensaje }}</p>
    <p v-if="errorGuardado" class="disposicion-error" role="alert">{{ errorGuardado }}</p>

    <footer class="disposicion-actions">
      <button type="submit" class="disposicion-save-button">GUARDAR AVANCES</button>
      <button type="button" class="disposicion-next-button" aria-label="Guardar avances y continuar a la sección 2" @click="guardarYSiguiente">
        <span aria-hidden="true">➜</span>
      </button>
    </footer>
  </form>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, ref, watch } from "vue";
import api from "../../store/api";
import { leerCaptura, guardarCaptura } from "../../store/capturas";
import { useAuthStore } from "../../store/auth";
import { eliminarAdjunto, guardarAdjunto, listarAdjuntos, obtenerAdjunto } from "../../store/attachments";
import { anexos } from "./capturaGuiada/anexos.js";
import { primeraDiferenciaCapturaSeccion1 } from "./capturaGuiada/CompararCaptura.js";
import {
  cargarPolicias,
  combinarRegistroConCaptura,
  crearFormularioPolicias,
  datosParaCapturaPolicias,
  entidadDesdeAdscripcion,
  formularioDesdeRegistro,
  guardarPolicias,
  municipioDesdeAdscripcion,
  opcionesRegistrosPolicias,
  validarFormularioPolicias,
} from "./capturaGuiada/PoliciasPersistencia";
import {
  camposConocimientoParaPdf,
  cargarConocimientoParaChat,
  crearFormularioConocimiento,
  guardarConocimiento,
} from "./capturaGuiada/ConocimientoHechoPersistencia";
import {
  cargarInspeccionLugar,
  crearFormularioInspeccionLugar,
  guardarInspeccionLugar,
} from "./capturaGuiada/InspeccionLugarPersistencia";
import {
  cargarNarracion,
  crearFormularioNarracion,
  guardarComplementoNarracion,
  guardarNarrativa,
} from "./capturaGuiada/NarracionPersistencia";
import AnexosPantalla from "./AnexosPantalla.vue";
import CapturaGuiadaPuestaDisposicion from "./CapturaGuiadaPuestaDisposicion.vue";

const props = defineProps({
  iphId: { type: [String, Number], required: true },
  iph: { type: Object, default: null },
  estadoSeccionesGuiadas: { type: Object, default: () => ({}) },
});
const emit = defineEmits([
  "guardado",
  "siguiente",
  "anexos-actualizados",
  "revisar-seccion2",
  "seccion2-guardado",
  "abrir-modulo",
  "campos-pdf",
  "seccion-guiada-guardada",
  "modo-captura",
]);
const auth = useAuthStore();
const modoCaptura = ref("guiada");
watch(modoCaptura, (modo) => emit("modo-captura", modo), { immediate: true });
const iniciarEnAnexos = ref(false);
const PANTALLA_LEGACY_ANEXOS_HABILITADA = false;

function cambiarFormularioCompleto() {
  modoCaptura.value = "completa";
}

function capturarReceptor() {
  modoCaptura.value = "completa";
  nextTick(() => {
    const receptor = document.getElementById("receptor-puesta");
    receptor?.scrollIntoView({ behavior: "smooth", block: "start" });
    receptor?.querySelector("input")?.focus({ preventScroll: true });
  });
}

function abrirCapturaGuiadaEnAnexos() {
  iniciarEnAnexos.value = true;
  modoCaptura.value = "guiada";
  nextTick(() => {
    iniciarEnAnexos.value = false;
  });
}

const tiposDocumentacion = ["Fotografías", "Videos", "Audio", "Certificados médicos", "Otra"];
const respuestasVacias = () => Object.fromEntries(anexos.map(({ clave }) => [clave, null]));
const respuestasAnexos = ref(respuestasVacias());
const anexosRespondidos = computed(() => anexos
  .filter(({ clave }) => respuestasAnexos.value[clave] !== null)
  .map(({ clave, nombre }) => ({ clave, nombre, respuesta: respuestasAnexos.value[clave] })));
const cantidadRespondidos = computed(() => anexosRespondidos.value.length);
const todosRespondidos = computed(() => cantidadRespondidos.value === anexos.length);
const pantallaAnexosAbierta = ref(false);
const botonAbrirAnexos = ref(null);
const indiceInicialAnexo = ref(0);
const respuestasGuardadas = ref(respuestasVacias());
const sinAnexosGuardado = ref(false);
const cargandoAnexos = ref(true);
const respuestasAnexosModificadas = computed(() => form.value.sin_anexos !== sinAnexosGuardado.value ||
  anexos.some(({ clave }) => respuestasAnexos.value[clave] !== respuestasGuardadas.value[clave]));
const formulario = ref(null);
const selectorArchivo = ref(null);
const archivos = ref([]);
const avancesGuardados = ref(false);
const errorArchivo = ref("");
const errorGuardado = ref("");
const errorPolicias = ref("");
const errorConocimiento = ref("");
const errorCargaConocimiento = ref("");
const errorInspeccion = ref("");
const errorCargaInspeccion = ref("");
const errorNarracion = ref("");
const errorCargaNarracion = ref("");
const mensaje = ref("");
const mensajePolicias = ref("");
const mensajeCapturaGuiada = ref("");
const resultadoGuardadoCapturaGuiada = ref("");
const cargandoPolicias = ref(true);
const cargandoConocimiento = ref(true);
const cargandoInspeccion = ref(true);
const cargandoNarracion = ref(true);
const guardandoPolicias = ref(false);
const listaPolicias = ref([]);
const listaPoliciasCargada = ref(false);
const capturaPoliciasOriginal = ref(null);
const registrosPoliciasAmbiguos = ref([]);
const datosLegacyPoliciasIncompletos = ref(false);

function crearBorrador() {
  return {
    fecha: "",
    hora: "",
    no_expediente: props.iph?.no_expediente || "",
    sin_anexos: false,
    documentacion_complementaria: "NO",
    tipos_documentacion: [],
    tipo_documentacion_otra: "",
    responsable: {
      primer_apellido: "",
      segundo_apellido: "",
      nombres: "",
      adscripcion: "",
      cargo: "Policía investigadora",
      firma: "",
    },
    receptor: {
      primer_apellido: "",
      segundo_apellido: "",
      nombres: "",
      institucion: "Fiscalía General de Justicia",
      adscripcion: "",
      cargo: "Policía Investigadora",
      firma: "",
      sello: "",
    },
  };
}

const form = ref(crearBorrador());
const formPolicias = ref(crearFormularioPolicias());
const formConocimiento = ref(crearFormularioConocimiento(auth.usuario));
const formInspeccion = ref(crearFormularioInspeccionLugar());
const formNarracion = ref(crearFormularioNarracion());
const complementoNarracionOriginal = ref({});
const borradorChat = ref(null);
const estadoPersistenciaGuiadaLista = ref(false);
const camposConocimientoCapturados = ref({
  fecha_conocimiento: false,
  hora_conocimiento: false,
  fecha_arribo: false,
  hora_arribo: false,
});
const guardadoPorSeccion = ref({
  puesta_disposicion: false,
  policias: false,
  conocimiento: false,
  inspeccion: false,
  narracion: false,
});
const guardadoPorParteNarracion = ref({ narrativa: false, complemento: false });
const capturasConfirmadas = ref({
  puesta_disposicion: null,
  policias: null,
  conocimiento: null,
  inspeccion: null,
  narrativa: null,
  complementoNarracion: null,
});
const claveBorrador = () => `iph-pruebas:${props.iphId}:puesta_disposicion`;
const claveBorradorChat = () => `iph-guiado:${props.iphId}:borrador`;
const adscripcionSesion = computed(() =>
  String(auth.usuario?.UNDD_DSCRPCION || auth.usuario?.adscripcion || "").trim(),
);
const entidadSesion = computed(() => entidadDesdeAdscripcion(adscripcionSesion.value));
const municipioSesion = computed(() =>
  municipioDesdeAdscripcion(adscripcionSesion.value, entidadSesion.value),
);
const cargoSesion = computed(() =>
  String(auth.usuario?.PUESTO || auth.usuario?.puesto || auth.usuario?.cargo || "").trim(),
);
const contextoPolicias = computed(() => ({
  leerResponsableSeccion1: async () => form.value.responsable,
  registrosAmbiguos: opcionesRegistrosPolicias(registrosPoliciasAmbiguos.value),
  datosLegacyIncompletos: datosLegacyPoliciasIncompletos.value,
  entidadSesion: entidadSesion.value,
  municipioSesion: municipioSesion.value,
  cargoSesion: cargoSesion.value,
}));
const contextoConocimiento = computed(() => ({
  camposConocimientoCapturados: camposConocimientoCapturados.value,
  errorCarga: errorCargaConocimiento.value,
}));
const erroresCargaSecciones = computed(() => ({
  "Sección 4": errorCargaInspeccion.value,
  "Sección 5": errorCargaNarracion.value,
}));
const guardadoCompleto = computed(() =>
  Object.values(guardadoPorSeccion.value).every(Boolean),
);
const avanceGuiado = computed(() => Object.values(guardadoPorSeccion.value).filter(Boolean).length);
const errorCapturaTotal = computed(() =>
  resultadoGuardadoCapturaGuiada.value
  || [errorGuardado.value, errorPolicias.value, errorConocimiento.value, errorInspeccion.value, errorNarracion.value]
    .filter(Boolean)
    .join(" "),
);

async function cargarDatosPolicias() {
  cargandoPolicias.value = true;
  errorPolicias.value = "";
  try {
    const resultado = await cargarPolicias(props.iphId);
    formPolicias.value = resultado.formulario;
    capturaPoliciasOriginal.value = resultado.capturaOriginal;
    listaPolicias.value = resultado.registros;
    listaPoliciasCargada.value = resultado.listaCargada;
    registrosPoliciasAmbiguos.value = resultado.registrosAmbiguos;
    datosLegacyPoliciasIncompletos.value = resultado.datosLegacyIncompletos;
    if (resultado.errorCarga) errorPolicias.value = resultado.errorCarga;
  } catch (error) {
    listaPoliciasCargada.value = false;
    errorPolicias.value = error.response?.data?.msg
      || `No se pudo cargar la Sección 2: ${error.message}`;
  } finally {
    cargandoPolicias.value = false;
  }
}

async function cargarDatosConocimiento() {
  cargandoConocimiento.value = true;
  errorCargaConocimiento.value = "";
  errorConocimiento.value = "";
  camposConocimientoCapturados.value = {
    fecha_conocimiento: false,
    hora_conocimiento: false,
    fecha_arribo: false,
    hora_arribo: false,
  };
  const formularioVacio = crearFormularioConocimiento(auth.usuario);
  formularioVacio.hora_conocimiento = "";
  formularioVacio.hora_arribo = "";
  try {
    const resultado = await cargarConocimientoParaChat(props.iphId, auth.usuario);
    formConocimiento.value = resultado.formulario;
    for (const campo of ["hora_conocimiento", "hora_arribo"]) {
      if (!resultado.camposCapturados[campo]) formConocimiento.value[campo] = "";
    }
    camposConocimientoCapturados.value = resultado.camposCapturados;
  } catch (error) {
    formConocimiento.value = formularioVacio;
    errorCargaConocimiento.value = error.response?.status >= 500
      ? "El servidor no tiene disponible la tabla conocimiento_hecho; las respuestas nuevas se conservarán en esta captura."
      : "No se pudieron cargar las respuestas previas de Conocimiento del hecho. La captura continúa y conserva lo que respondas en esta sesión.";
  } finally {
    cargandoConocimiento.value = false;
    emitirCamposConocimientoPdf();
  }
}

async function cargarDatosInspeccion() {
  cargandoInspeccion.value = true;
  errorInspeccion.value = "";
  errorCargaInspeccion.value = "";
  try {
    formInspeccion.value = await cargarInspeccionLugar(props.iphId);
  } catch (error) {
    formInspeccion.value = crearFormularioInspeccionLugar();
    errorCargaInspeccion.value = error.response?.status >= 500
      ? "El servidor no tiene disponible la tabla inspecciones_lugar; las respuestas nuevas se conservarán en esta captura."
      : `No se pudieron cargar las respuestas previas: ${error.response?.data?.msg || error.message}`;
  } finally {
    cargandoInspeccion.value = false;
  }
}

async function cargarDatosNarracion() {
  cargandoNarracion.value = true;
  errorNarracion.value = "";
  errorCargaNarracion.value = "";
  try {
    const resultado = await cargarNarracion(
      props.iphId,
      `iph-pruebas:${props.iphId}:seccion-5`,
    );
    formNarracion.value = resultado.formulario;
    registrarDiagnosticoNarrativa("carga_servidor_o_complemento", "asignación de formulario", "formNarracion");
    complementoNarracionOriginal.value = resultado.complementoOriginal;
    if (resultado.errores.length) {
      errorCargaNarracion.value = resultado.errores.map(({ parte, error }) => {
        const detalle = error.response?.status >= 500 && parte === "narrativa"
          ? "el servidor no tiene disponible la tabla narracion_primer_respondiente"
          : error.response?.data?.msg || error.message;
        return `No se pudieron cargar ${parte} de la Sección 5: ${detalle}.`;
      }).join(" ");
    }
  } catch (error) {
    formNarracion.value = crearFormularioNarracion();
    registrarDiagnosticoNarrativa("reinicio_tras_error_de_carga", "asignación de formulario", "formNarracion");
    errorCargaNarracion.value = `No se pudieron cargar las respuestas previas: ${error.response?.data?.msg || error.message}`;
  } finally {
    cargandoNarracion.value = false;
  }
}

function emitirCamposConocimientoPdf() {
  emit("campos-pdf", camposConocimientoParaPdf(formConocimiento.value));
}

function actualizarCampoConocimiento({ ruta, valor }) {
  formConocimiento.value[ruta] = valor;
  if (Object.prototype.hasOwnProperty.call(camposConocimientoCapturados.value, ruta)) {
    camposConocimientoCapturados.value[ruta] = valor !== null && valor !== "";
  }
  errorConocimiento.value = "";
  emitirCamposConocimientoPdf();
}

function actualizarCampoInspeccion({ ruta, valor }) {
  formInspeccion.value[ruta] = valor;
  errorInspeccion.value = "";
}

function actualizarCampoNarracion({ ruta, valor }) {
  const partes = ruta.split(".");
  let actual = formNarracion.value;
  for (let index = 0; index < partes.length - 1; index += 1) {
    const parte = partes[index];
    if (actual[parte] == null) {
      actual[parte] = /^\d+$/.test(partes[index + 1]) ? [] : {};
    }
    actual = actual[parte];
  }
  actual[partes[partes.length - 1]] = valor;
  registrarDiagnosticoNarrativa("propiedad_actualizada", "actualizar-narracion", ruta);
  errorNarracion.value = "";
}

function registrarDiagnosticoNarrativa(momento, evento, propiedad) {
  const narrativa = formNarracion.value?.narrativa;
  const texto = typeof narrativa === "string" ? narrativa : "";
  console.info("[IPH][S5][diagnóstico]", {
    momento,
    evento,
    propiedad,
    vacia: texto.trim().length === 0,
    longitud: texto.length,
    hora: new Date().toISOString(),
  });
}

function seleccionarRegistroPolicia(registro) {
  formPolicias.value = capturaPoliciasOriginal.value
    ? combinarRegistroConCaptura(registro, capturaPoliciasOriginal.value, { priorizarRegistro: true })
    : formularioDesdeRegistro(registro);
  formPolicias.value.registro_relacional_id = String(registro.id);
  errorPolicias.value = "";
}

function actualizarCampoPolicia({ ruta, valor }) {
  if (ruta === "registro_relacional_id") {
    if (String(formPolicias.value.registro_relacional_id) === String(valor)) return;
    const registro = listaPolicias.value.find((item) => String(item.id) === String(valor));
    if (registro) seleccionarRegistroPolicia(registro);
    return;
  }
  formPolicias.value[ruta] = valor;
  if (ruta === "unidad_arribo") formPolicias.value.no_aplica = valor === "NO APLICA";
  if (ruta === "institucion" && valor !== "otra") formPolicias.value.institucion_otra = "";
  if (ruta === "entidad_federativa" && valor !== "TAMAULIPAS") {
    formPolicias.value.municipio_adscripcion = "";
  }
}

async function guardarSeccion2() {
  const validacion = validarFormularioPolicias(formPolicias.value, { capturaGuiada: true });
  if (validacion) {
    errorPolicias.value = validacion;
    return false;
  }

  guardandoPolicias.value = true;
  errorPolicias.value = "";
  mensajePolicias.value = "";
  try {
    const resultado = await guardarPolicias(props.iphId, formPolicias.value, {
      registros: listaPolicias.value,
      registroId: formPolicias.value.registro_relacional_id,
      listaCargada: listaPoliciasCargada.value,
      capturaGuiada: true,
    });
    if (resultado.registroId) formPolicias.value.registro_relacional_id = resultado.registroId;
    if (resultado.capturaGuardada) {
      capturaPoliciasOriginal.value = datosParaCapturaPolicias(formPolicias.value);
      datosLegacyPoliciasIncompletos.value = false;
    }
    if (resultado.registroGuardado) {
      const idGuardado = String(resultado.registroGuardado.id);
      const indice = listaPolicias.value.findIndex((item) => String(item.id) === idGuardado);
      if (indice < 0) listaPolicias.value.push(resultado.registroGuardado);
      else listaPolicias.value[indice] = resultado.registroGuardado;
      listaPoliciasCargada.value = true;
      const ambiguo = registrosPoliciasAmbiguos.value.findIndex((item) => String(item.id) === idGuardado);
      if (ambiguo >= 0) registrosPoliciasAmbiguos.value[ambiguo] = resultado.registroGuardado;
    }

    if (!resultado.guardadoCompleto) {
      errorPolicias.value = resultado.mensaje;
      return false;
    }

    const faltaCantidad = formPolicias.value.arribo_multiple === "SI"
      && (!Number.isInteger(Number(formPolicias.value.cantidad_elementos))
        || Number(formPolicias.value.cantidad_elementos) < 2
        || Number(formPolicias.value.cantidad_elementos) > 999);
    mensajePolicias.value = faltaCantidad
      ? `${resultado.mensaje} Falta indicar la cantidad de elementos en el formulario completo.`
      : resultado.mensaje;
    guardadoPorSeccion.value.policias = true;
    capturasConfirmadas.value.policias = JSON.stringify(datosParaCapturaPolicias(formPolicias.value));
    emit("seccion2-guardado");
    return true;
  } catch (error) {
    errorPolicias.value = error.response?.data?.msg
      || `No se pudo guardar la Sección 2: ${error.message}`;
    return false;
  } finally {
    guardandoPolicias.value = false;
  }
}

function persistenciaComparable(campo, valor) {
  const booleanosInspeccion = new Set([
    "realizo_inspeccion", "encontro_objeto", "preservo_lugar", "realizo_priorizacion",
  ]);
  if (booleanosInspeccion.has(campo)) {
    if (valor === "" || valor == null) return null; // sin responder no es "No"
    if (valor === false || valor === 0 || valor === "0") return false;
    return valor === true || valor === 1 || valor === "1" || String(valor).toLowerCase() === "true";
  }
  if (valor === "" || valor === undefined) return null;
  if (valor === null) return null;
  return String(valor);
}

function confirmarCamposPersistidos(esperados, recibidos, campos, etiqueta) {
  if (!recibidos || typeof recibidos !== "object") {
    throw new Error(`El servidor no devolvió los datos de ${etiqueta} al volver a consultarlos.`);
  }
  const faltantes = campos.filter((campo) =>
    persistenciaComparable(campo, esperados[campo]) !== persistenciaComparable(campo, recibidos[campo]),
  );
  if (faltantes.length) {
    throw new Error(`El servidor no confirmó estos datos de ${etiqueta}: ${faltantes.join(", ")}.`);
  }
}

async function guardarCapturaGuiadaCompleta({ seccion = null, validacionSeccion1 = "" } = {}) {
  errorPolicias.value = "";
  mensajePolicias.value = "";
  errorConocimiento.value = "";
  errorInspeccion.value = "";
  errorNarracion.value = "";
  resultadoGuardadoCapturaGuiada.value = "";
  mensajeCapturaGuiada.value = "";
  const errores = [];

  const debeGuardar = (numero) => seccion == null || seccion === numero;
  if (debeGuardar(1) && !guardadoPorSeccion.value.puesta_disposicion) {
    if (validacionSeccion1) {
      errorGuardado.value = validacionSeccion1;
    } else if (anexos.some(({ clave }) => ![true, false].includes(respuestasAnexos.value[clave]))) {
      errorGuardado.value = "Responde los siete anexos antes de guardar la Sección 1.";
    } else {
      const payloadSeccion1 = crearPayloadCaptura();
      if (await guardar({ emitirGuardado: false, payload: payloadSeccion1 })) {
        let guardadoLeido;
        let lecturaExitosa = false;
        try {
          guardadoLeido = await leerCaptura(props.iphId, "puesta_disposicion");
          lecturaExitosa = true;
        } catch (error) {
          guardadoPorSeccion.value.puesta_disposicion = false;
          errorGuardado.value = error.response?.data?.msg || `No se pudo confirmar la Sección 1 al volver a consultarla: ${error.message}`;
        }
        const rutaDiferencia = lecturaExitosa
          ? primeraDiferenciaCapturaSeccion1(payloadSeccion1, guardadoLeido)
          : "";
        if (rutaDiferencia) {
          guardadoPorSeccion.value.puesta_disposicion = false;
          errorGuardado.value = `El servidor guardó la Sección 1, pero el dato «${rutaDiferencia}» no coincide al verificar. Tus respuestas se conservaron; puedes reintentar.`;
        } else if (lecturaExitosa) {
          guardadoPorSeccion.value.puesta_disposicion = true;
          capturasConfirmadas.value.puesta_disposicion = JSON.stringify(payloadSeccion1);
          emit("seccion-guiada-guardada", 1);
        }
      }
    }
    if (!guardadoPorSeccion.value.puesta_disposicion) {
      errores.push(`Sección 1 y anexos: ${errorGuardado.value || "no se pudieron guardar."}`);
    }
  }

  if (debeGuardar(2) && !guardadoPorSeccion.value.policias) {
    if (await guardarSeccion2()) {
      guardadoPorSeccion.value.policias = true;
      capturasConfirmadas.value.policias = JSON.stringify(datosParaCapturaPolicias(formPolicias.value));
      emit("seccion-guiada-guardada", 2);
    } else {
      errores.push(`Sección 2: ${errorPolicias.value || "no se pudo guardar."}`);
    }
  }

  if (debeGuardar(3) && !guardadoPorSeccion.value.conocimiento) {
    try {
      await guardarConocimiento(props.iphId, formConocimiento.value, auth.usuario);
      const { data: registro } = await api.get(`/iph/${props.iphId}/conocimiento_hecho`);
      const esperado = {
        ...formConocimiento.value,
        id_usuario: auth.usuario?.id_usuario ?? auth.usuario?.id ?? null,
        id_estado: formConocimiento.value.id_estado || 28,
        id_municipio: formConocimiento.value.id_municipio || auth.usuario?.id_municipio || auth.usuario?.IdMunicipio || 41,
      };
      confirmarCamposPersistidos(esperado, registro, Object.keys(esperado), "la Sección 3");
      guardadoPorSeccion.value.conocimiento = true;
      capturasConfirmadas.value.conocimiento = JSON.stringify(formConocimiento.value);
      errorCargaConocimiento.value = "";
      emitirCamposConocimientoPdf();
      emit("seccion-guiada-guardada", 3);
    } catch (error) {
      errorConocimiento.value = error.response?.status >= 500
        ? "Sección 3: el servidor no confirmó el guardado. Tus respuestas se conservaron; pulsa Reintentar guardado."
        : !error.response
          ? "Sección 3: hubo un problema de conexión. Tus respuestas se conservaron; pulsa Reintentar guardado."
          : `Sección 3: no se guardó (HTTP ${error.response.status}). Tus respuestas se conservaron; pulsa Reintentar guardado.`;
      errores.push(errorConocimiento.value);
    }
  }

  if (debeGuardar(4) && !guardadoPorSeccion.value.inspeccion) {
    try {
      await guardarInspeccionLugar(props.iphId, formInspeccion.value);
      const { data: registro } = await api.get(`/iph/${props.iphId}/inspeccion_lugar`);
      confirmarCamposPersistidos(formInspeccion.value, registro, Object.keys(formInspeccion.value), "la Sección 4");
      guardadoPorSeccion.value.inspeccion = true;
      capturasConfirmadas.value.inspeccion = JSON.stringify(formInspeccion.value);
      errorCargaInspeccion.value = "";
      emit("seccion-guiada-guardada", 4);
    } catch (error) {
      errorInspeccion.value = error.response?.status >= 500
        ? "Sección 4: el servidor no confirmó el guardado. Tus respuestas se conservaron; pulsa Reintentar guardado."
        : !error.response
          ? "Sección 4: hubo un problema de conexión. Tus respuestas se conservaron; pulsa Reintentar guardado."
          : `Sección 4: no se guardó (HTTP ${error.response.status}). Tus respuestas se conservaron; pulsa Reintentar guardado.`;
      errores.push(errorInspeccion.value);
    }
  }

  if (debeGuardar(5) && !guardadoPorSeccion.value.narracion) {
    registrarDiagnosticoNarrativa("antes_de_validar_guardado", "guardarCapturaGuiadaCompleta", "narrativa");
    if (!String(formNarracion.value.narrativa || "").trim()) {
      errorNarracion.value = "Sección 5: captura la narrativa antes de guardar.";
      errores.push(errorNarracion.value);
    }
    if (!errorNarracion.value && !guardadoPorParteNarracion.value.narrativa) {
      try {
        await guardarNarrativa(props.iphId, formNarracion.value.narrativa);
        const { data: registro } = await api.get(`/iph/${props.iphId}/narracion_primer_respondiente`);
        if (String(registro?.narrativa ?? registro?.NARRATIVA ?? "") !== String(formNarracion.value.narrativa)) {
          throw new Error("La narrativa no coincidió al volver a consultarla.");
        }
        guardadoPorParteNarracion.value.narrativa = true;
        capturasConfirmadas.value.narrativa = JSON.stringify(formNarracion.value.narrativa);
      } catch (error) {
        const detalle = error.response?.status >= 500
          ? "el servidor no confirmó la narrativa"
          : !error.response
            ? "hubo un problema de conexión"
            : `falló con HTTP ${error.response.status}`;
        errorNarracion.value = `Sección 5 (narrativa): ${detalle}. Tus respuestas se conservaron; pulsa Reintentar guardado.`;
        errores.push(errorNarracion.value);
      }
    }

    if (!errorNarracion.value && !guardadoPorParteNarracion.value.complemento) {
      try {
        complementoNarracionOriginal.value = await guardarComplementoNarracion(
          props.iphId,
          formNarracion.value,
          complementoNarracionOriginal.value,
        );
        const complementoLeido = await leerCaptura(props.iphId, "seccion_5_complemento");
        if (JSON.stringify(complementoLeido?.datos) !== JSON.stringify(formNarracion.value.datos)
          || JSON.stringify(complementoLeido?.bienes) !== JSON.stringify(formNarracion.value.bienes)) {
          throw new Error("El narrador o la clasificación del delito no coincidió al volver a consultarlos.");
        }
        const clavesConservadas = Object.keys(complementoNarracionOriginal.value || {})
          .filter((clave) => !["datos", "bienes"].includes(clave));
        if (clavesConservadas.some((clave) =>
          JSON.stringify(complementoLeido?.[clave]) !== JSON.stringify(complementoNarracionOriginal.value[clave]),
        )) {
          throw new Error("El Anexo G u otra información previa no se confirmó intacta al guardar la Sección 5.");
        }
        guardadoPorParteNarracion.value.complemento = true;
        capturasConfirmadas.value.complementoNarracion = JSON.stringify({
          datos: formNarracion.value.datos,
          bienes: formNarracion.value.bienes,
        });
      } catch (error) {
        errorNarracion.value = [
          errorNarracion.value,
          `Sección 5 (datos del narrador y delitos): no se guardaron en seccion_5_complemento. Tus respuestas y el Anexo G se conservaron; pulsa Reintentar guardado.`,
        ].filter(Boolean).join(" ");
        errores.push(errorNarracion.value);
      }
    }

    guardadoPorSeccion.value.narracion =
      guardadoPorParteNarracion.value.narrativa && guardadoPorParteNarracion.value.complemento;
    if (guardadoPorSeccion.value.narracion) errorCargaNarracion.value = "";
    if (guardadoPorSeccion.value.narracion) emit("seccion-guiada-guardada", 5);
  }

  const guardadas = [];
  if (guardadoPorSeccion.value.puesta_disposicion) guardadas.push("Sección 1 y anexos");
  if (guardadoPorSeccion.value.policias) guardadas.push("Sección 2");
  if (guardadoPorSeccion.value.conocimiento) guardadas.push("Sección 3");
  if (guardadoPorSeccion.value.inspeccion) guardadas.push("Sección 4");
  if (guardadoPorSeccion.value.narracion) guardadas.push("Sección 5");
  const pendientes = [];
  if (!guardadoPorSeccion.value.puesta_disposicion) pendientes.push("Sección 1 y anexos");
  if (!guardadoPorSeccion.value.policias) pendientes.push("Sección 2");
  if (!guardadoPorSeccion.value.conocimiento) pendientes.push("Sección 3");
  if (!guardadoPorSeccion.value.inspeccion) pendientes.push("Sección 4");
  if (!guardadoPorSeccion.value.narracion) pendientes.push("Sección 5");

  if (seccion != null) {
    const estados = [
      guardadoPorSeccion.value.puesta_disposicion,
      guardadoPorSeccion.value.policias,
      guardadoPorSeccion.value.conocimiento,
      guardadoPorSeccion.value.inspeccion,
      guardadoPorSeccion.value.narracion,
    ];
    const ok = estados[seccion - 1] === true;
    const errorPorNumero = [errorGuardado.value, errorPolicias.value, errorConocimiento.value, errorInspeccion.value, errorNarracion.value];
    const nombres = ["Sección 1 y sus anexos", "Sección 2", "Sección 3", "Sección 4", "Sección 5"];
    const mensaje = ok
      ? `${nombres[seccion - 1]} guardada correctamente.`
      : errorPorNumero[seccion - 1] || `No se pudo confirmar el guardado de ${nombres[seccion - 1]}.`;
    if (ok) eliminarBorradorChat();
    return { ok, mensaje };
  }

  if (guardadoCompleto.value) {
    mensajeCapturaGuiada.value = "Se guardaron la Sección 1, los anexos y las Secciones 2, 3, 4 y 5.";
    eliminarBorradorChat();
    return { ok: true, mensaje: "" };
  }

  resultadoGuardadoCapturaGuiada.value = [
    `Guardado: ${guardadas.join(", ") || "ninguna sección"}.`,
    `Pendiente/no guardado: ${pendientes.join(", ")}.`,
    ...errores,
  ].join(" ");
  return { ok: false, mensaje: resultadoGuardadoCapturaGuiada.value };
}

function revisarSeccion2EnFormularioCompleto() {
  emit("revisar-seccion2");
}

function notificarAnexos() {
  const entregados = Object.fromEntries(
    anexos.map(({ clave }) => [clave, !form.value.sin_anexos && respuestasAnexos.value[clave] === true]),
  );
  emit("anexos-actualizados", entregados);
}

function hidratarRespuestas(anexosGuardados = {}) {
  respuestasAnexos.value = Object.fromEntries(anexos.map(({ clave }) => {
    if (form.value.sin_anexos) return [clave, false];
    const dato = anexosGuardados?.[clave] || {};
    const tieneRespuesta = dato.respondido !== false && ["SI", "NO"].includes(dato.entregado);
    return [clave, tieneRespuesta ? dato.entregado === "SI" : null];
  }));
}

function actualizarRespuestasAnexos(respuestas) {
  respuestasAnexos.value = Object.fromEntries(anexos.map(({ clave }) => [
    clave,
    respuestas?.[clave] === true ? true : respuestas?.[clave] === false ? false : null,
  ]));
  form.value.sin_anexos = false;
  notificarAnexos();
}

function actualizarAnexoGuiado({ clave, respuesta }) {
  actualizarRespuestasAnexos({
    ...respuestasAnexos.value,
    [clave]: respuesta === "SI",
  });
}

function marcarSinAnexos() {
  respuestasAnexos.value = Object.fromEntries(anexos.map(({ clave }) => [clave, false]));
  form.value.sin_anexos = true;
  notificarAnexos();
}

function contieneInformacion(valor) {
  if (typeof valor === "string") return Boolean(valor.trim());
  if (typeof valor === "number") return Number.isFinite(valor) && valor !== 0;
  if (typeof valor === "boolean") return valor;
  if (Array.isArray(valor)) return valor.some(contieneInformacion);
  if (valor && typeof valor === "object") return Object.values(valor).some(contieneInformacion);
  return false;
}

async function confirmarCambioAnexo(clave, respuesta) {
  if (respuesta !== "NO" || respuestasAnexos.value[clave] !== true) return true;

  const anexo = anexos.find((item) => item.clave === clave);
  if (!anexo) throw new Error("No se encontró la configuración del anexo.");

  if (anexo.captura) {
    const claveLocal = anexo.claveLocal?.replace("{id}", props.iphId);
    const captura = await leerCaptura(props.iphId, anexo.captura, claveLocal);
    if (contieneInformacion(captura)) {
      return window.confirm(`${anexo.nombre} ya tiene información guardada. ¿Deseas bloquearlo en el menú? Los datos no se eliminarán.`);
    }
  }

  if (anexo.recursoApi) {
    const { data } = await api.get(`/iph/${props.iphId}/${anexo.recursoApi}`);
    if (contieneInformacion(data)) {
      return window.confirm(`${anexo.nombre} ya tiene información guardada. ¿Deseas bloquearlo en el menú? Los datos no se eliminarán.`);
    }
  }

  const adjuntos = await listarAdjuntos(props.iphId, clave, true);
  if (adjuntos.length > 0) {
    return window.confirm(`${anexo.nombre} ya tiene archivos guardados. ¿Deseas bloquearlo en el menú? Los archivos no se eliminarán.`);
  }
  return true;
}

function marcarRespuestasGuardadas() {
  respuestasGuardadas.value = { ...respuestasAnexos.value };
  sinAnexosGuardado.value = form.value.sin_anexos;
}

function indicePrimeraRespuestaPendiente() {
  const index = anexos.findIndex(({ clave }) => respuestasAnexos.value[clave] === null);
  return index < 0 ? anexos.length : index;
}

function abrirPantallaAnexos() {
  if (!PANTALLA_LEGACY_ANEXOS_HABILITADA) return;
  indiceInicialAnexo.value = indicePrimeraRespuestaPendiente();
  pantallaAnexosAbierta.value = true;
}

function abrirAnexoDesdeChip(clave) {
  if (!PANTALLA_LEGACY_ANEXOS_HABILITADA) return;
  form.value.sin_anexos = false;
  indiceInicialAnexo.value = anexos.findIndex((anexo) => anexo.clave === clave);
  notificarAnexos();
  pantallaAnexosAbierta.value = true;
}

function editarAnexoDesdePantalla() {
  if (form.value.sin_anexos) {
    form.value.sin_anexos = false;
    notificarAnexos();
  }
}

function abrirAutomaticamenteUnaVez() {
  if (!PANTALLA_LEGACY_ANEXOS_HABILITADA) return;
  const claveVisita = `iph:${props.iphId}:anexos-pantalla-abierta`;
  try {
    if (sessionStorage.getItem(claveVisita)) return;
    sessionStorage.setItem(claveVisita, "1");
  } catch (error) {
    console.warn("No se pudo recordar la primera visita al asistente de anexos:", error);
  }
  indiceInicialAnexo.value = indicePrimeraRespuestaPendiente();
  pantallaAnexosAbierta.value = true;
}

function crearPayloadCaptura() {
  const anexosPayload = Object.fromEntries(anexos.map(({ clave }) => {
    const respuesta = form.value.sin_anexos ? false : respuestasAnexos.value[clave];
    const respondido = respuesta !== null;
    return [clave, {
      entregado: respondido ? (respuesta ? "SI" : "NO") : "",
      cantidad: respuesta === true ? 1 : 0,
      respondido,
    }];
  }));
  return { ...form.value, anexos: anexosPayload };
}

function primeraSeccionPendienteLocal() {
  return [
    guardadoPorSeccion.value.puesta_disposicion,
    guardadoPorSeccion.value.policias,
    guardadoPorSeccion.value.conocimiento,
    guardadoPorSeccion.value.inspeccion,
    guardadoPorSeccion.value.narracion,
  ].findIndex((completa) => !completa) + 1 || null;
}

function guardarCheckpointChat(checkpoint) {
  if (!checkpoint?.preguntaId) return;
  const seccion = primeraSeccionPendienteLocal();
  if (!seccion) return;
  const datos = seccion === 1
    ? { puesta_disposicion: form.value, anexos: respuestasAnexos.value }
    : seccion === 2
      ? { policias: formPolicias.value }
      : seccion === 3
        ? { conocimiento: formConocimiento.value }
        : seccion === 4
          ? { inspeccion: formInspeccion.value }
          : { narracion: formNarracion.value };
  try {
    localStorage.setItem(claveBorradorChat(), JSON.stringify({
      iphId: String(props.iphId),
      seccion,
      preguntaId: checkpoint.preguntaId,
      respuestas: checkpoint.respuestas || {},
      datos,
    }));
  } catch (error) {
    console.warn("No se pudo guardar el borrador local de la captura guiada.", error);
  }
}

function restaurarBorradorChat() {
  borradorChat.value = null;
  try {
    const guardado = localStorage.getItem(claveBorradorChat());
    if (!guardado) return;
    const borrador = JSON.parse(guardado);
    const pendiente = primeraSeccionPendienteLocal();
    if (String(borrador.iphId) !== String(props.iphId) || borrador.seccion !== pendiente) return;
    const datos = borrador.datos || {};
    if (pendiente === 1 && datos.puesta_disposicion) {
      form.value = {
        ...crearBorrador(),
        ...datos.puesta_disposicion,
        responsable: { ...crearBorrador().responsable, ...(datos.puesta_disposicion.responsable || {}) },
        receptor: { ...crearBorrador().receptor, ...(datos.puesta_disposicion.receptor || {}) },
      };
      respuestasAnexos.value = { ...respuestasVacias(), ...(datos.anexos || {}) };
    } else if (pendiente === 2 && datos.policias) {
      formPolicias.value = { ...formPolicias.value, ...datos.policias };
    } else if (pendiente === 3 && datos.conocimiento) {
      formConocimiento.value = { ...formConocimiento.value, ...datos.conocimiento };
    } else if (pendiente === 4 && datos.inspeccion) {
      formInspeccion.value = { ...formInspeccion.value, ...datos.inspeccion };
    } else if (pendiente === 5 && datos.narracion) {
      formNarracion.value = {
        ...formNarracion.value,
        ...datos.narracion,
        datos: { ...formNarracion.value.datos, ...(datos.narracion.datos || {}) },
        bienes: Array.isArray(datos.narracion.bienes) ? datos.narracion.bienes : [],
      };
      registrarDiagnosticoNarrativa("restauración_de_borrador_local", "asignación de formulario", "formNarracion");
    }
    borradorChat.value = {
      preguntaId: borrador.preguntaId,
      respuestas: borrador.respuestas || {},
    };
    notificarAnexos();
  } catch (error) {
    console.warn("No se pudo recuperar el borrador local de la captura guiada.", error);
  }
}

function eliminarBorradorChat() {
  borradorChat.value = null;
  try {
    localStorage.removeItem(claveBorradorChat());
  } catch (error) {
    console.warn("No se pudo eliminar el borrador local de la captura guiada.", error);
  }
}

function actualizarEstadoCaptura(seccion, datos) {
  const confirmada = capturasConfirmadas.value[seccion];
  if (confirmada === null) {
    resultadoGuardadoCapturaGuiada.value = "";
    mensajeCapturaGuiada.value = "";
    return;
  }
  const coincideConGuardado = JSON.stringify(datos) === confirmada;
  guardadoPorSeccion.value[seccion] = coincideConGuardado;
  if (!coincideConGuardado) {
    resultadoGuardadoCapturaGuiada.value = "";
    mensajeCapturaGuiada.value = "";
  }
}

watch([form, respuestasAnexos], () => {
  actualizarEstadoCaptura("puesta_disposicion", crearPayloadCaptura());
}, { deep: true });
watch(formPolicias, () => {
  actualizarEstadoCaptura("policias", datosParaCapturaPolicias(formPolicias.value));
}, { deep: true });
watch(formConocimiento, () => {
  actualizarEstadoCaptura("conocimiento", formConocimiento.value);
}, { deep: true });
watch(formInspeccion, () => {
  actualizarEstadoCaptura("inspeccion", formInspeccion.value);
}, { deep: true });
watch(formNarracion, () => {
  const narrativaConfirmada = capturasConfirmadas.value.narrativa;
  const complementoConfirmado = capturasConfirmadas.value.complementoNarracion;
  if (narrativaConfirmada !== null) {
    guardadoPorParteNarracion.value.narrativa =
      JSON.stringify(formNarracion.value.narrativa) === narrativaConfirmada;
  }
  if (complementoConfirmado !== null) {
    guardadoPorParteNarracion.value.complemento = JSON.stringify({
      datos: formNarracion.value.datos,
      bienes: formNarracion.value.bienes,
    }) === complementoConfirmado;
  }
  guardadoPorSeccion.value.narracion =
    guardadoPorParteNarracion.value.narrativa && guardadoPorParteNarracion.value.complemento;
  if (!guardadoPorSeccion.value.narracion) {
    resultadoGuardadoCapturaGuiada.value = "";
    mensajeCapturaGuiada.value = "";
  }
}, { deep: true });

async function cargarBorrador() {
  estadoPersistenciaGuiadaLista.value = false;
  errorGuardado.value = "";
  errorPolicias.value = "";
  errorConocimiento.value = "";
  errorCargaConocimiento.value = "";
  errorInspeccion.value = "";
  errorCargaInspeccion.value = "";
  errorNarracion.value = "";
  errorCargaNarracion.value = "";
  resultadoGuardadoCapturaGuiada.value = "";
  mensajeCapturaGuiada.value = "";
  guardadoPorSeccion.value = {
    puesta_disposicion: false,
    policias: false,
    conocimiento: false,
    inspeccion: false,
    narracion: false,
  };
  guardadoPorParteNarracion.value = { narrativa: false, complemento: false };
  capturasConfirmadas.value = {
    puesta_disposicion: null,
    policias: null,
    conocimiento: null,
    inspeccion: null,
    narrativa: null,
    complementoNarracion: null,
  };
  pantallaAnexosAbierta.value = false;
  cargandoAnexos.value = true;
  form.value = crearBorrador();
  formInspeccion.value = crearFormularioInspeccionLugar();
  formNarracion.value = crearFormularioNarracion();
  registrarDiagnosticoNarrativa("reinicio_al_cargar_captura", "asignación de formulario", "formNarracion");
  complementoNarracionOriginal.value = {};
  respuestasAnexos.value = respuestasVacias();
  archivos.value = [];
  avancesGuardados.value = false;
  errorArchivo.value = "";
  mensaje.value = "";
  marcarRespuestasGuardadas();
  try {
    const datos = await leerCaptura(props.iphId, "puesta_disposicion", claveBorrador());
    if (datos == null) {
      avancesGuardados.value = false;
      notificarAnexos();
    } else if (!datos || typeof datos !== "object" || Array.isArray(datos)) {
      throw new Error("El borrador guardado no tiene un formato válido.");
    } else {
      const { anexos: anexosGuardados = {}, ...datosFormulario } = datos;
      const base = crearBorrador();
      form.value = {
        ...base,
        ...datosFormulario,
        responsable: { ...base.responsable, ...(datos.responsable || {}) },
        receptor: { ...base.receptor, ...(datos.receptor || {}) },
      };
      hidratarRespuestas(anexosGuardados);
      marcarRespuestasGuardadas();
      avancesGuardados.value = true;
      notificarAnexos();
    }
  } catch (error) {
    avancesGuardados.value = false;
    errorGuardado.value = error.response?.data?.msg || `No se pudo cargar la captura del servidor: ${error.message}`;
  }
  await Promise.all([
    cargarDatosPolicias(),
    cargarDatosConocimiento(),
    cargarDatosInspeccion(),
    cargarDatosNarracion(),
  ]);
  const estado = props.estadoSeccionesGuiadas || {};
  guardadoPorSeccion.value = {
    puesta_disposicion: estado[1] === true,
    policias: estado[2] === true,
    conocimiento: estado[3] === true,
    inspeccion: estado[4] === true,
    narracion: estado[5] === true,
  };
  capturasConfirmadas.value = {
    puesta_disposicion: guardadoPorSeccion.value.puesta_disposicion ? JSON.stringify(crearPayloadCaptura()) : null,
    policias: guardadoPorSeccion.value.policias ? JSON.stringify(datosParaCapturaPolicias(formPolicias.value)) : null,
    conocimiento: guardadoPorSeccion.value.conocimiento ? JSON.stringify(formConocimiento.value) : null,
    inspeccion: guardadoPorSeccion.value.inspeccion ? JSON.stringify(formInspeccion.value) : null,
    narrativa: guardadoPorSeccion.value.narracion ? JSON.stringify(formNarracion.value.narrativa) : null,
    complementoNarracion: guardadoPorSeccion.value.narracion ? JSON.stringify({
      datos: formNarracion.value.datos,
      bienes: formNarracion.value.bienes,
    }) : null,
  };
  guardadoPorParteNarracion.value = {
    narrativa: guardadoPorSeccion.value.narracion,
    complemento: guardadoPorSeccion.value.narracion,
  };
  restaurarBorradorChat();
  estadoPersistenciaGuiadaLista.value = true;
  try { archivos.value = await listarAdjuntos(props.iphId, "puesta_disposicion"); }
  catch (error) { errorArchivo.value = error.response?.data?.msg || "No se pudieron cargar los archivos del servidor."; }
  cargandoAnexos.value = false;
  abrirAutomaticamenteUnaVez();
}

async function guardar({ emitirGuardado = true, payload = crearPayloadCaptura() } = {}) {
  errorGuardado.value = "";
  mensaje.value = "";
  try {
    await guardarCaptura(props.iphId, "puesta_disposicion", payload);
    marcarRespuestasGuardadas();
    avancesGuardados.value = true;
    guardadoPorSeccion.value.puesta_disposicion = true;
    capturasConfirmadas.value.puesta_disposicion = JSON.stringify(payload);
    mensaje.value = "Avances guardados en el servidor.";
    if (emitirGuardado) emit("guardado");
    return true;
  } catch (error) {
    avancesGuardados.value = false;
    errorGuardado.value = error.response?.data?.msg || `No se pudieron guardar los avances: ${error.message}`;
    return false;
  }
}

async function guardarYSiguiente() {
  if (!formulario.value?.reportValidity()) return;
  if (!form.value.sin_anexos && !todosRespondidos.value) {
    errorGuardado.value = "Responde todos los anexos antes de avanzar.";
    return;
  }
  if (form.value.documentacion_complementaria === "SI" && form.value.tipos_documentacion.includes("Otra") && !form.value.tipo_documentacion_otra.trim()) {
    errorGuardado.value = "Indica cuál es la documentación complementaria seleccionada como Otra.";
    return;
  }
  if (await guardar()) emit("siguiente");
}

async function agregarArchivo(event) {
  errorArchivo.value = "";
  const seleccionados = Array.from(event.target.files || []);
  for (const file of seleccionados) {
    if (file.size > 50 * 1024 * 1024) {
      errorArchivo.value = `${file.name} excede el tamaño máximo de 50 MB.`;
      continue;
    }
    try {
      const id = `${props.iphId}-P-${Date.now()}-${Math.random()}`;
      await guardarAdjunto({ id, iphId: props.iphId, anexo: "puesta_disposicion", file });
      archivos.value = await listarAdjuntos(props.iphId, "puesta_disposicion");
    } catch (error) {
      errorArchivo.value = error.response?.data?.msg || `No se pudo guardar ${file.name} en el servidor.`;
    }
  }
  event.target.value = "";
}

async function eliminarArchivo(id) {
  try {
    await eliminarAdjunto(id, props.iphId);
    archivos.value = await listarAdjuntos(props.iphId, "puesta_disposicion");
  } catch (error) { errorArchivo.value = error.response?.data?.msg || "No se pudo eliminar el archivo del servidor."; }
}

async function descargarArchivo(archivo) {
  try {
  const descargado = await obtenerAdjunto(archivo.id, props.iphId);
  const url = URL.createObjectURL(descargado.blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = archivo.name;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) { errorArchivo.value = error.response?.data?.msg || "No se pudo descargar el archivo del servidor."; }
}

function extension(nombre) {
  return nombre.split(".").pop()?.toUpperCase() || "Archivo";
}

watch(() => props.iphId, cargarBorrador);
watch(() => props.iph?.no_expediente, (noExpediente) => {
  if (noExpediente && !form.value.no_expediente) form.value.no_expediente = noExpediente;
});
onMounted(cargarBorrador);
</script>

<style scoped>
.disposicion-captura-shell {
  display: grid;
  gap: 0.65rem;
}

.disposicion-modo-switch {
  display: inline-grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  width: min(420px, 100%);
  padding: 3px;
  border: 1px solid #d2d2d2;
  border-radius: 9px;
  background: #ededed;
}

.disposicion-modo-switch button {
  min-height: 44px;
  padding: 0.55rem 0.8rem;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: #555;
  font-size: 0.76rem;
  font-weight: 800;
}

.disposicion-modo-switch button.is-active {
  background: #6b1d3f;
  color: #fff;
  box-shadow: 0 2px 8px rgba(107, 29, 63, 0.18);
}

.disposicion-annex-progress-wrap {
  width: min(calc(100% - 2rem), 420px);
  margin: 0.6rem auto 0.45rem;
}

.disposicion-annex-progress-track {
  position: relative;
  height: 0.42rem;
  overflow: hidden;
  border-radius: 999px;
  background: #e7ece9;
}

.disposicion-annex-progress-track span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: #24744d;
  transition: width 600ms cubic-bezier(.22, 1, .36, 1);
}

.disposicion-annex-progress-active {
  position: absolute;
  top: 50%;
  width: 0.7rem;
  height: 0.7rem;
  border: 2px solid #fff;
  border-radius: 50%;
  background: #185f3b;
  box-shadow: 0 0 0 2px rgb(36 116 77 / 22%);
  transform: translate(-50%, -50%);
  animation: annex-progress-pulse 1.8s ease-in-out infinite;
  transition: left 600ms cubic-bezier(.22, 1, .36, 1);
}

.disposicion-annex-dots {
  display: flex;
  justify-content: space-between;
  margin: 0.35rem 0.05rem 0;
}

.disposicion-annex-dots span {
  width: 0.36rem;
  height: 0.36rem;
  border-radius: 50%;
  background: #d3dad6;
  transition: background-color 250ms ease, transform 250ms ease;
}

.disposicion-annex-dots span.is-done {
  transform: scale(1.12);
  background: #24744d;
}

.disposicion-annex-dots span.is-current {
  animation: annex-progress-pulse 1.8s ease-in-out infinite;
}

.disposicion-annex-assistant {
  box-sizing: border-box;
  width: min(calc(100% - 2rem), 420px);
  margin: 0.55rem auto 0.65rem;
  padding: 1rem 1.1rem;
  border: 1px solid #e0e8e3;
  border-radius: 1rem;
  background: linear-gradient(145deg, #fff 0%, #f8fbf9 100%);
  box-shadow: 0 0.55rem 1.5rem rgb(26 54 40 / 9%);
  text-align: center;
}

.disposicion-annex-progress {
  margin: 0 0 0.4rem;
  color: #64746b;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.disposicion-annex-assistant h3 {
  margin: 0 auto 0.55rem;
  color: #21382b;
  font-size: clamp(1rem, 2.8vw, 1.18rem);
  line-height: 1.35;
}

.disposicion-annex-question {
  margin: 0 0 0.55rem;
  color: #53645a;
  font-size: 0.78rem;
}

.disposicion-annex-answer {
  display: flex;
  justify-content: center;
  gap: 0.65rem;
}

.disposicion-annex-choice {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  display: inline-flex;
  min-width: min(8.5rem, 43%);
  min-height: 44px;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  padding: 0.55rem 1rem;
  border: 1px solid transparent;
  border-radius: 0.75rem;
  color: #fff;
  font-size: 0.95rem;
  font-weight: 700;
  cursor: pointer;
  transition: transform 160ms ease, box-shadow 180ms ease;
}

.disposicion-annex-choice.is-yes {
  background: #26734d;
  box-shadow: 0 0.25rem 0.6rem rgb(38 115 77 / 18%);
}

.disposicion-annex-choice.is-no {
  background: #68756e;
  box-shadow: 0 0.25rem 0.6rem rgb(57 70 62 / 15%);
}

.disposicion-annex-choice:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 0.4rem 0.9rem rgb(36 62 47 / 22%);
}

.disposicion-annex-choice:active:not(:disabled),
.disposicion-annex-choice.is-selected {
  transform: scale(0.95);
}

.disposicion-annex-choice.is-selected {
  border-color: #fff;
  box-shadow: 0 0 0 3px rgb(36 116 77 / 20%);
}

.disposicion-annex-choice:focus-visible,
.disposicion-annex-chip:focus-visible {
  outline: 2px solid #d88a19;
  outline-offset: 2px;
}

.disposicion-annex-choice:disabled {
  cursor: wait;
}

.disposicion-annex-choice-icon {
  display: inline-grid;
  width: 1.1rem;
  height: 1.1rem;
  flex: 0 0 1.1rem;
  place-items: center;
  border: 1px solid rgb(255 255 255 / 70%);
  border-radius: 50%;
}

.disposicion-annex-choice-icon svg,
.disposicion-annex-finish-check svg {
  width: 75%;
  height: 75%;
  overflow: visible;
  fill: none;
  stroke: currentColor;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 2.5;
}

.disposicion-annex-choice-icon path {
  stroke-dasharray: 24;
  stroke-dashoffset: 24;
}

.disposicion-annex-choice.is-selected .disposicion-annex-choice-icon path {
  animation: annex-check-draw 190ms ease 35ms forwards;
}

.disposicion-annex-choice > span:not(.disposicion-annex-choice-icon):not(.disposicion-annex-ripple) {
  position: relative;
  z-index: 1;
}

.disposicion-annex-ripple {
  position: absolute;
  z-index: 0;
  top: var(--ripple-y);
  left: var(--ripple-x);
  width: 1rem;
  height: 1rem;
  border-radius: 50%;
  background: rgb(255 255 255 / 30%);
  pointer-events: none;
  transform: scale(0);
  animation: annex-ripple 460ms ease-out forwards;
}

.disposicion-annex-hint,
.disposicion-annex-finish-caption {
  margin: 0.55rem 0 0;
  color: #728078;
  font-size: 0.68rem;
}

.disposicion-annex-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  box-sizing: border-box;
  width: min(calc(100% - 2rem), 420px);
  margin: 0 auto;
  padding: 0 0 0.6rem;
}

.disposicion-annex-chip {
  padding: 0.26rem 0.48rem;
  border: 1px solid #d5dfd9;
  border-radius: 999px;
  background: #f3f7f4;
  color: #34483b;
  font-size: 0.66rem;
  cursor: pointer;
  transition: transform 180ms ease, background-color 180ms ease;
}

.disposicion-annex-chip:disabled {
  cursor: default;
}

.disposicion-annex-finish {
  padding-top: 0.85rem;
  padding-bottom: 0.9rem;
}

.disposicion-annex-finish-check {
  display: inline-grid;
  width: 2.25rem;
  height: 2.25rem;
  place-items: center;
  border-radius: 50%;
  background: #e4f3e9;
  color: #24744d;
  animation: annex-finish-check 500ms cubic-bezier(.22, 1, .36, 1) both;
}

.disposicion-annex-finish-check path {
  stroke-dasharray: 24;
  stroke-dashoffset: 24;
  animation: annex-check-draw 300ms ease 160ms forwards;
}

.disposicion-annex-finish h3 {
  margin: 0.4rem 0 0;
}

.disposicion-annex-finish-caption {
  margin-top: 0.25rem;
}

.disposicion-annex-finish-list {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.3rem;
  margin: 0.65rem 0 0;
  padding: 0;
  list-style: none;
}

.disposicion-annex-finish-list li {
  padding: 0.12rem;
  border: 1px solid #e0e8e3;
  border-radius: 999px;
  background: #fff;
}

.disposicion-annex-finish-list .disposicion-annex-chip {
  border: 0;
}

.annex-wizard-enter-active,
.annex-wizard-back-enter-active {
  transition: transform 500ms cubic-bezier(.22, 1, .36, 1), opacity 500ms ease, filter 500ms ease;
  will-change: transform, opacity, filter;
}

.annex-wizard-leave-active,
.annex-wizard-back-leave-active {
  transition: transform 220ms ease-in, opacity 220ms ease-in, filter 220ms ease-in;
  will-change: transform, opacity, filter;
}

.annex-wizard-leave-to {
  transform: translateX(-60px) scale(0.96);
  filter: blur(4px);
  opacity: 0;
}

.annex-wizard-enter-from {
  transform: translateX(60px) scale(0.96);
  filter: blur(6px);
  opacity: 0;
}

.annex-wizard-back-leave-to {
  transform: translateX(60px) scale(0.96);
  filter: blur(4px);
  opacity: 0;
}

.annex-wizard-back-enter-from {
  transform: translateX(-60px) scale(0.96);
  filter: blur(6px);
  opacity: 0;
}

.annex-wizard-enter-active .disposicion-annex-progress,
.annex-wizard-back-enter-active .disposicion-annex-progress {
  animation: annex-stagger-in 360ms cubic-bezier(.22, 1, .36, 1) 40ms both;
}

.annex-wizard-enter-active h3,
.annex-wizard-back-enter-active h3 {
  animation: annex-stagger-in 380ms cubic-bezier(.22, 1, .36, 1) 100ms both;
}

.annex-wizard-enter-active .disposicion-annex-choice:first-child,
.annex-wizard-back-enter-active .disposicion-annex-choice:first-child {
  animation: annex-stagger-in 380ms cubic-bezier(.22, 1, .36, 1) 160ms both;
}

.annex-wizard-enter-active .disposicion-annex-choice:nth-child(2),
.annex-wizard-back-enter-active .disposicion-annex-choice:nth-child(2) {
  animation: annex-stagger-in 380ms cubic-bezier(.22, 1, .36, 1) 220ms both;
}

.annex-wizard-enter-active .disposicion-annex-finish-check,
.annex-wizard-back-enter-active .disposicion-annex-finish-check {
  will-change: transform, opacity;
}

.annex-chip-enter-active,
.annex-chip-leave-active {
  transition: transform 260ms cubic-bezier(.22, 1, .36, 1), opacity 180ms ease;
  will-change: transform, opacity;
}

.annex-chip-enter-from,
.annex-chip-leave-to {
  transform: scale(0.8);
  opacity: 0;
}

.annex-chip-move {
  transition: transform 300ms cubic-bezier(.22, 1, .36, 1);
  will-change: transform;
}

.annex-summary-enter-active,
.annex-summary-leave-active {
  transition: transform 300ms cubic-bezier(.22, 1, .36, 1), opacity 220ms ease;
  will-change: transform, opacity;
}

.annex-summary-enter-from,
.annex-summary-leave-to {
  transform: scale(0.88);
  opacity: 0;
}

.annex-summary-move {
  transition: transform 300ms cubic-bezier(.22, 1, .36, 1);
  will-change: transform;
}

.annex-summary-enter-active {
  animation: annex-stagger-in 360ms cubic-bezier(.22, 1, .36, 1) var(--summary-delay, 0ms) both;
}

@keyframes annex-stagger-in {
  from { transform: translateY(7px); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}

@keyframes annex-check-draw {
  to { stroke-dashoffset: 0; }
}

@keyframes annex-ripple {
  to { transform: scale(18); opacity: 0; }
}

@keyframes annex-finish-check {
  from { transform: scale(0.65); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}

@keyframes annex-progress-pulse {
  50% { box-shadow: 0 0 0 5px rgb(36 116 77 / 12%); }
}

@media (max-width: 520px) {
  .disposicion-annex-assistant {
    padding: 0.85rem 0.7rem;
  }

  .disposicion-annex-choice {
    min-width: 0;
    min-height: 44px;
    flex: 1;
    padding: 0.5rem;
  }

  .disposicion-annex-progress-wrap,
  .disposicion-annex-chips {
    width: min(calc(100% - 1.3rem), 420px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .disposicion-annex-progress-track span,
  .disposicion-annex-dots span,
  .disposicion-annex-choice,
  .disposicion-annex-finish-check {
    transition: none;
    animation-duration: 0.01ms;
    animation-iteration-count: 1;
  }

  .disposicion-annex-finish-check path {
    animation: none;
    stroke-dashoffset: 0;
  }

  .disposicion-annex-choice.is-selected .disposicion-annex-choice-icon path {
    animation: none;
    stroke-dashoffset: 0;
  }

  .disposicion-annex-ripple {
    display: none;
  }

  .disposicion-annex-progress-active {
    transition: none;
  }

  .annex-wizard-enter-active,
  .annex-wizard-leave-active,
  .annex-wizard-back-enter-active,
  .annex-wizard-back-leave-active {
    transition: opacity 180ms ease;
    filter: none;
  }

  .annex-wizard-enter-from,
  .annex-wizard-leave-to,
  .annex-wizard-back-enter-from,
  .annex-wizard-back-leave-to {
    transform: none;
    filter: none;
  }

  .annex-wizard-enter-active .disposicion-annex-progress,
  .annex-wizard-back-enter-active .disposicion-annex-progress,
  .annex-wizard-enter-active h3,
  .annex-wizard-back-enter-active h3,
  .annex-wizard-enter-active .disposicion-annex-choice,
  .annex-wizard-back-enter-active .disposicion-annex-choice,
  .annex-summary-enter-active {
    animation: annex-reduced-fade 180ms ease both;
  }

  .annex-chip-enter-active,
  .annex-chip-leave-active,
  .annex-chip-move,
  .annex-summary-enter-active,
  .annex-summary-leave-active,
  .annex-summary-move {
    transition: opacity 160ms ease;
  }

  .annex-chip-enter-from,
  .annex-chip-leave-to,
  .annex-summary-enter-from,
  .annex-summary-leave-to {
    transform: none;
    opacity: 0;
  }

  .disposicion-annex-progress-active,
  .disposicion-annex-dots span.is-current {
    animation: none;
  }
}

@keyframes annex-reduced-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}

.disposicion-annex-overview {
  margin: 0.6rem 0.7rem;
  padding: 0.6rem 0.7rem;
  border: 1px solid #dfe5e1;
  border-radius: 0.7rem;
  background: #fafcfb;
}

.disposicion-annex-overview-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.disposicion-annex-overview-header h3 {
  margin: 0;
  color: #2f4037;
  font-size: 0.8rem;
}

.disposicion-annex-overview-header p {
  margin: 0.18rem 0 0;
  color: #758179;
  font-size: 0.68rem;
}

.disposicion-annex-open {
  min-height: 2.2rem;
  padding: 0.45rem 0.75rem;
  border: 1px solid #1e6b48;
  border-radius: 999px;
  background: #1e6b48;
  color: #fff;
  font-size: 0.7rem;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 160ms ease, transform 160ms ease;
}

.disposicion-annex-open:hover:not(:disabled) {
  transform: translateY(-1px);
  background: #15583a;
}

.disposicion-annex-open:disabled {
  opacity: 0.55;
  cursor: wait;
}

.disposicion-annex-overview .disposicion-annex-chips {
  width: 100%;
  margin-top: 0.5rem;
  padding: 0;
}

.annex-overview-chip-enter-active,
.annex-overview-chip-leave-active {
  transition: transform 230ms cubic-bezier(.22, 1, .36, 1), opacity 180ms ease;
  will-change: transform, opacity;
}

.annex-overview-chip-enter-from,
.annex-overview-chip-leave-to {
  transform: scale(0.82);
  opacity: 0;
}

.annex-overview-chip-move {
  transition: transform 250ms cubic-bezier(.22, 1, .36, 1);
  will-change: transform;
}

@media (max-width: 520px) {
  .disposicion-annex-overview {
    margin: 0.55rem 0.5rem;
    padding: 0.55rem;
  }

  .disposicion-annex-overview-header {
    gap: 0.4rem;
  }

  .disposicion-annex-open {
    min-height: 2rem;
    padding: 0.4rem 0.6rem;
    font-size: 0.65rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .disposicion-annex-open {
    transition: none;
  }

  .annex-overview-chip-enter-active,
  .annex-overview-chip-leave-active,
  .annex-overview-chip-move {
    transition: opacity 160ms ease;
  }

  .annex-overview-chip-enter-from,
  .annex-overview-chip-leave-to {
    transform: none;
  }
}
</style>
