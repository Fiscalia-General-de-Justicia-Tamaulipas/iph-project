<template>
  <div class="iph-workspace">
    <header class="iph-topbar">
      <div class="iph-brand">
        <img src="/logos/logo_fgjtam.png" alt="Logo FGJTAM" />
        <div class="iph-brand-links">
          <span class="iph-brand-title">Capturar Hecho Delictivo</span>
          <button type="button" @click="irAlPanel">Buscar</button>
          <button type="button" @click="irAlPanel">Inicio</button>
          <button type="button" @click="cerrarSesion">Salir</button>
        </div>
      </div>
      <div class="iph-user-summary">
        <span>USUARIO: {{ nombreUsuario }}</span>
        <span>NOMBRE: {{ nombreCompleto }}</span>
        <span>ENTIDAD: {{ adscripcion || "—" }}</span>
        <span>PUESTO: {{ puesto || "—" }}</span>
      </div>
    </header>

    <div class="iph-layout">
      <TransitionGroup name="sidebar-cascade" tag="nav" class="iph-sidebar" aria-label="Secciones del IPH">
        <button
          v-for="(seccion, index) in seccionesVisibles"
          :key="seccion.id"
          type="button"
          class="iph-nav-item"
          :class="{
            'is-active': seccionActiva.id === seccion.id,
            'is-section-two': seccion.id === 'seccion-2',
            'is-section-three': seccion.id === 'seccion-3',
            'is-bloqueada': Boolean(bloqueoSeccion(seccion)),
          }"
          :aria-current="seccionActiva.id === seccion.id ? 'page' : undefined"
          :aria-disabled="bloqueoSeccion(seccion) ? 'true' : undefined"
          :title="bloqueoSeccion(seccion) ? mensajeBloqueo(bloqueoSeccion(seccion)) : undefined"
          :style="{ '--sidebar-order': index }"
          @click="navegarSeccion(seccion)"
        >
          <span class="iph-nav-icon" aria-hidden="true">{{ seccion.pendiente ? "◉" : "♟" }}</span>
          <span class="iph-nav-copy">
            <span class="iph-nav-label">{{ seccion.etiqueta }}</span>
            <small>{{ seccion.subtitulo }}</small>
          </span>
          <span
            v-if="bloqueoSeccion(seccion)"
            class="iph-nav-candado"
            aria-hidden="true"
          >🔒</span>
          <span
            v-else-if="seccionCompletada(seccion)"
            class="iph-nav-complete"
            :aria-label="`${seccion.etiqueta} completada`"
            title="Sección guardada"
          >✓</span>
        </button>
      </TransitionGroup>

      <main class="iph-main" :class="{ 'es-guiada': flujoGuiadoActivo }">
        <section class="iph-reference-card" aria-label="Datos de referencia del IPH">
          <div>
            <span class="iph-reference-label">Folio</span>
            <strong>{{ folio }}</strong>
          </div>
          <div>
            <span class="iph-reference-label">Número de referencia</span>
            <strong>{{ numeroReferencia }}</strong>
          </div>
          <div class="iph-reference-actions">
            <button
              type="button"
              class="iph-boton-accion"
              :disabled="previsualizandoPantalla"
              @click="previsualizarPantalla"
            >
              {{ previsualizandoPantalla ? "Generando vista previa..." : "Vista previa PDF" }}
            </button>
            <button
              v-if="iph?.estado === 'ACTIVA'"
              type="button"
              class="iph-boton-accion"
              :disabled="finalizando"
              @click="finalizarIPH"
            >
              {{ finalizando ? "Finalizando..." : "Finalizar IPH" }}
            </button>
            <button
              v-if="seccionActiva.id === 'seccion-1'"
              type="button"
              class="iph-primary-button iph-boton-accion"
              disabled
              title="El flujo de supervisión aún no está integrado."
            >
              Para supervisar
            </button>
            <button
              v-else
              type="button"
              class="iph-primary-button iph-boton-accion"
              :disabled="exportando || vistaPreviaCargando"
              @click="exportarPDF"
            >
              {{
                exportando
                  ? "Generando..."
                  : iph?.estado === "TERMINADA"
                    ? "Exportar PDF final"
                    : "Exportar vista previa"
              }}
            </button>
            <p v-if="errorVistaPrevia" class="iph-preview-error" role="alert">
              {{ errorVistaPrevia }}
            </p>
          </div>
        </section>

        <div
          ref="areaCaptura"
          class="iph-captura"
          :class="{
            'es-dividida': flujoGuiadoActivo,
            'sin-pdf': flujoGuiadoActivo && pdfOculto && dosColumnas,
            'ver-pdf': flujoGuiadoActivo && !dosColumnas && pestanaActiva === 'pdf',
            'esta-arrastrando': arrastrando,
          }"
          :style="estiloCaptura"
        >
        <section
          id="iph-panel-chat"
          class="iph-section-card"
          :role="flujoGuiadoActivo && !dosColumnas ? 'tabpanel' : undefined"
          :aria-labelledby="flujoGuiadoActivo && !dosColumnas ? 'iph-tab-chat' : undefined"
        >
          <p v-if="errorEstado" class="test-module-error" role="alert">{{ errorEstado }}</p>
          <p v-if="avisoBloqueo" class="iph-aviso-bloqueo" role="alert">{{ avisoBloqueo }}</p>
          <header class="iph-section-heading" :class="{ 'con-encabezado-guiado': encabezadoGuiado }">
            <div>
              <p>Campo obligatorio*</p>
              <EncabezadoSeccionGuiada
                v-if="encabezadoGuiado"
                :numero="seccionChat.numero"
                :animar="seccionChat.animar"
                :completas="estadoSeccionesGuiadas"
                :avance="avancePersistido.completas"
              />
              <h1 v-else>{{ seccionActiva.titulo }}</h1>
            </div>
            <span v-if="seccionActiva.pendiente" class="iph-pending-badge">Pendiente de integrar</span>
            <button
              v-if="flujoGuiadoActivo && dosColumnas && pdfOculto"
              ref="botonMostrarPdf"
              type="button"
              class="iph-mostrar-pdf"
              @click="alternarPdf(false)"
            >
              Mostrar PDF
            </button>
          </header>

          <div
            v-if="seccionActiva.modulos.length"
            class="iph-section-content"
            @focusin="activarDictadoEnCampo"
            @focusout="limpiarDictadoEnCampo"
            @input="actualizarCamposVistaPrevia"
            @change="actualizarCamposVistaPrevia"
            @click="capturarDespuesDeAccion"
          >
            <SelectorModoCaptura
              v-if="numeroSeccionRuta"
              class="iph-selector-modo"
              :model-value="modoCaptura"
              @update:model-value="cambiarModoCaptura"
            />

            <nav
              v-if="modulosVisibles.length > 1 && !flujoGuiadoActivo"
              class="iph-module-tabs"
              :aria-label="`Formularios de ${seccionActiva.etiqueta}`"
            >
              <button
                v-for="moduloItem in modulosVisibles"
                :key="moduloItem.clave"
                type="button"
                :class="{ 'is-active': moduloActivo === moduloItem.clave }"
                @click="navegarModulo(moduloItem.clave)"
              >
                {{ moduloItem.titulo }}
              </button>
            </nav>

            <component
              :is="componenteActivo"
              v-if="componenteActivo && !esperandoAcceso"
              :key="flujoGuiadoActivo ? `${iphId}-guiada-${claveChat}` : `${iphId}-${moduloActivo}`"
              :iph-id="iphId"
              v-bind="propsFormulario"
              :tipo="moduloActivo"
              @guardado="marcarModuloCompletado"
              @cancelar="irAlPanel"
              @siguiente="marcarYAvanzar"
              @campos-pdf="actualizarCamposConocimiento"
              @revisar-formulario="abrirFormularioCompleto('conocimiento_hecho')"
              @abrir-modulo="abrirFormularioCompleto($event)"
              @anexos-actualizados="actualizarAnexosVisibles"
              @revisar-seccion2="abrirFormularioCompleto('policias')"
              @seccion2-guardado="marcarPoliciasCompletado"
              @seccion-guiada-guardada="marcarSeccionGuiada"
              @seccion-guiada-modificada="marcarSeccionGuiadaPendiente"
              @modo-captura="actualizarModoCaptura"
            />
            <p v-if="esperandoAcceso" class="iph-empty-state" role="status">
              Consultando el avance guardado del IPH...
            </p>
            <p v-else-if="!componenteActivo" class="iph-empty-state">Selecciona un formulario para continuar.</p>
          </div>

          <div v-else class="iph-pending-content">
            <h2>{{ seccionActiva.titulo }}</h2>
            <p>
              Esta sección ya está contemplada en la navegación del IPH y queda preparada para integrar
              sus campos cuando se defina su contenido. No se han agregado campos ficticios ni se
              modificarán los datos existentes.
            </p>
          </div>
          <DictadoVoz :target="campoDictado" />
        </section>

        <div
          v-if="flujoGuiadoActivo && dosColumnas && !pdfOculto"
          class="iph-divisor"
          role="separator"
          tabindex="0"
          aria-orientation="vertical"
          aria-label="Ancho del chat"
          aria-controls="iph-panel-chat"
          :aria-valuenow="anchoChat"
          :aria-valuemin="ANCHO_MINIMO"
          :aria-valuemax="ANCHO_MAXIMO"
          :aria-valuetext="`${anchoChat} por ciento`"
          @pointerdown="iniciarArrastre"
          @pointermove="arrastrar"
          @pointerup="terminarArrastre"
          @pointercancel="terminarArrastre"
          @dblclick="restablecerAncho"
          @keydown="moverDivisorConTeclado"
        />

        <section
          v-if="flujoGuiadoActivo"
          v-show="!dosColumnas || !pdfOculto"
          id="iph-panel-pdf"
          class="iph-visor-panel"
          :role="dosColumnas ? 'region' : 'tabpanel'"
          :aria-label="dosColumnas ? 'PDF en vivo' : undefined"
          :aria-labelledby="dosColumnas ? undefined : 'iph-tab-pdf'"
        >
          <VisorPdfCaptura
            :url="pdfPreviewUrl"
            :total="pdfTotalPaginas"
            :destino="destinoPdf"
            :cargando="vistaPreviaCargando"
            :error="errorVistaPrevia"
            :permitir-ocultar="dosColumnas"
            @ocultar="alternarPdf(true)"
            @reintentar="programarVistaPrevia(0)"
          />
        </section>

        <section v-else class="iph-preview-card" aria-labelledby="iph-preview-title">
          <header>
            <div>
              <p>Actualizada durante la captura</p>
              <h2 id="iph-preview-title">Vista previa del PDF</h2>
            </div>
            <span v-if="vistaPreviaCargando" role="status">Actualizando...</span>
          </header>
          <p v-if="errorVistaPrevia" class="test-module-error" role="alert">{{ errorVistaPrevia }}</p>
          <iframe
            v-if="pdfPreviewUrl"
            :key="pdfPreviewRevision"
            :src="pdfPreviewUrl"
            title="Vista previa del Informe Policial Homologado"
          />
          <p v-else class="iph-preview-empty">La vista previa aparecerá aquí al cargar el IPH.</p>
        </section>
        </div>

        <div v-if="flujoGuiadoActivo && !dosColumnas" class="iph-pestanas" role="tablist" aria-label="Chat o PDF">
          <button
            v-for="pestana in PESTANAS"
            :id="`iph-tab-${pestana.id}`"
            :key="pestana.id"
            type="button"
            role="tab"
            :aria-selected="pestanaActiva === pestana.id"
            :aria-controls="`iph-panel-${pestana.id}`"
            :tabindex="pestanaActiva === pestana.id ? 0 : -1"
            @click="abrirPestana(pestana.id)"
            @keydown.left.prevent="abrirPestana(pestana.id === 'chat' ? 'pdf' : 'chat', true)"
            @keydown.right.prevent="abrirPestana(pestana.id === 'chat' ? 'pdf' : 'chat', true)"
          >
            {{ pestana.titulo }}
          </button>
        </div>
      </main>
    </div>

    <div v-if="mostrarConfirmacionSalida" class="iph-leave-backdrop" role="presentation">
      <section class="iph-leave-dialog" role="dialog" aria-modal="true" aria-labelledby="iph-leave-title">
        <h2 id="iph-leave-title">IPH incompleto</h2>
        <p>{{ mensajeConfirmacionSalida }}</p>
        <div class="iph-leave-actions">
          <button type="button" class="iph-leave-continue" @click="resolverConfirmacionSalida(false)">
            Seguir capturando
          </button>
          <button type="button" class="iph-leave-exit" @click="resolverConfirmacionSalida(true)">
            Salir de todos modos
          </button>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, provide, ref, watch } from "vue";
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRouter } from "vue-router";
import api from "../store/api";
import { useAuthStore } from "../store/auth";

import ConocimientoHechoForm from "./modulos/ConocimientoHechoForm.vue";
import ActaNoticiaForm from "./modulos/ActaNoticiaForm.vue";
import AccionesRealizadasForm from "./modulos/AccionesRealizadasForm.vue";
import DenuncianteForm from "./modulos/DenuncianteForm.vue";
import PoliciasForm from "./modulos/PoliciasForm.vue";
import InspeccionLugarForm from "./modulos/InspeccionLugarForm.vue";
import InspeccionPersonaForm from "./modulos/InspeccionPersonaForm.vue";
import InspeccionVehiculoForm from "./modulos/InspeccionVehiculoForm.vue";
import AnexoAForm from "./modulos/AnexoAForm.vue";
import AnexoBForm from "./modulos/AnexoBForm.vue";
import AnexoCForm from "./modulos/AnexoCForm.vue";
import AnexoDForm from "./modulos/AnexoDForm.vue";
import AnexoEForm from "./modulos/AnexoEForm.vue";
import AnexoFForm from "./modulos/AnexoFForm.vue";
import BitacoraForm from "./modulos/BitacoraForm.vue";
import NarracionPrimerRespondienteForm from "./modulos/NarracionPrimerRespondienteForm.vue";
import ActuacionesForm from "./modulos/ActuacionesForm.vue";
import PuestaDisposicionForm from "./modulos/PuestaDisposicionForm.vue";
import DictadoVoz from "../components/DictadoVoz.vue";
import VisorPdfCaptura from "../components/VisorPdfCaptura.vue";
import EncabezadoSeccionGuiada from "../components/EncabezadoSeccionGuiada.vue";
import SelectorModoCaptura from "../components/SelectorModoCaptura.vue";
import { guardarModoCaptura, leerModoCaptura } from "./modulos/capturaGuiada/ModoCaptura";
import { nombreSeccionInforme } from "./modulos/capturaGuiada/SeccionesInforme";
import {
  camposConocimientoParaPdf,
  cargarConocimiento,
} from "./modulos/capturaGuiada/ConocimientoHechoPersistencia";
import { avanceSecciones, cargarEstadoSecciones } from "./modulos/capturaGuiada/EstadoPersistencia";
import { accesoPantalla, seccionHabilitada } from "./modulos/capturaGuiada/EstadoSecciones";

const props = defineProps({
  id: { type: [String, Number], required: true },
  modulo: { type: String, default: null },
});

const router = useRouter();
const auth = useAuthStore();
const campoDictado = ref(null);

function activarDictadoEnCampo(event) {
  const elemento = event.target;
  if (!(elemento instanceof HTMLInputElement || elemento instanceof HTMLTextAreaElement)) {
    campoDictado.value = null;
    return;
  }

  const esCampoTexto = elemento instanceof HTMLTextAreaElement
    || elemento.type === "text"
    || elemento.type === "";
  campoDictado.value = esCampoTexto && !elemento.disabled && !elemento.readOnly
    ? elemento
    : null;
}

function limpiarDictadoEnCampo(event) {
  if (event.relatedTarget?.closest?.(".iph-dictation-control")) return;
  campoDictado.value = null;
}
const iphId = computed(() => props.id);
const iph = ref(null);
const exportando = ref(false);
const finalizando = ref(false);
const errorEstado = ref("");
const errorVistaPrevia = ref("");
const previsualizandoPantalla = ref(false);
const vistaPreviaCargando = ref(false);
const pdfPreviewUrl = ref("");
const pdfPreviewRevision = ref(0);
const camposPorModulo = ref({});
const anexosEntregados = ref({});
const modulosCompletados = ref(new Set());
const estadoSeccionesGuiadas = ref({ 1: false, 2: false, 3: false, 4: false, 5: false });
const cargandoEstadoGuiado = ref(true);
// Modo elegido en el selector compartido; se conserva al cambiar de sección.
const modoCaptura = ref(leerModoCaptura());
const mostrarConfirmacionSalida = ref(false);
let resolverSalidaPendiente = null;
let permitirNavegacionConfirmada = false;
let temporizadorVistaPrevia;
let solicitudVistaPrevia = 0;
let cancelarVistaPrevia = null;

const componentesPorModulo = {
  puesta_disposicion: PuestaDisposicionForm,
  conocimiento_hecho: ConocimientoHechoForm,
  acta_noticia: ActaNoticiaForm,
  acciones_realizadas: AccionesRealizadasForm,
  denunciante: DenuncianteForm,
  ofendido: DenuncianteForm,
  victima: DenuncianteForm,
  imputado: DenuncianteForm,
  testigo: DenuncianteForm,
  inspeccion_lugar: InspeccionLugarForm,
  inspeccion_persona: InspeccionPersonaForm,
  inspeccion_vehiculo: InspeccionVehiculoForm,
  inspeccion_vehiculos: InspeccionVehiculoForm,
  anexo_a: AnexoAForm,
  anexo_b: AnexoBForm,
  anexo_c: AnexoCForm,
  anexo_d: AnexoDForm,
  anexo_e: AnexoEForm,
  anexo_f: AnexoFForm,
  bitacora: BitacoraForm,
  narracion_primer_respondiente: NarracionPrimerRespondienteForm,
  actuaciones: ActuacionesForm,
  policias: PoliciasForm,
};

const secciones = [
  {
    id: "seccion-1",
    etiqueta: "SECCIÓN 1",
    subtitulo: nombreSeccionInforme(1),
    titulo: "SECCIÓN 1. PUESTA A DISPOSICIÓN",
    pendiente: false,
    modulos: [{ clave: "puesta_disposicion", titulo: "Puesta a disposición" }],
  },
  {
    id: "seccion-2",
    etiqueta: "SECCIÓN 2",
    subtitulo: nombreSeccionInforme(2),
    titulo: "SECCIÓN 2. PRIMER RESPONDIENTE",
    pendiente: false,
    modulos: [{ clave: "policias", titulo: "Datos del primer respondiente" }],
  },
  {
    id: "seccion-3",
    etiqueta: "SECCIÓN 3",
    subtitulo: nombreSeccionInforme(3),
    titulo: "SECCIÓN 3. CONOCIMIENTO DEL HECHO Y SEGUIMIENTO DE LA ACTUACIÓN DE LA AUTORIDAD",
    pendiente: false,
    modulos: [
      { clave: "conocimiento_hecho", titulo: "Conocimiento de hecho" },
      // Ocultas en la interfaz: no alimentan el PDF. Sus rutas y datos siguen disponibles.
      { clave: "acta_noticia", titulo: "Acta de noticia", oculto: true },
      { clave: "acciones_realizadas", titulo: "Acciones realizadas", oculto: true },
      { clave: "actuaciones", titulo: "Actuaciones", oculto: true },
    ],
  },
  {
    id: "seccion-4",
    etiqueta: "SECCIÓN 4",
    subtitulo: nombreSeccionInforme(4),
    titulo: "SECCIÓN 4. LUGAR DE LA INTERVENCIÓN",
    pendiente: false,
    modulos: [
      { clave: "inspeccion_lugar", titulo: "Inspección del lugar" },
    ],
  },
  {
    id: "seccion-5",
    etiqueta: "SECCIÓN 5",
    subtitulo: nombreSeccionInforme(5),
    titulo: "SECCIÓN 5. NARRATIVA DE LOS HECHOS",
    pendiente: false,
    modulos: [{ clave: "narracion_primer_respondiente", titulo: "Narrativa y delitos" }],
  },
  {
    id: "anexo-a",
    etiqueta: "ANEXO A",
    subtitulo: "Detención(es)",
    titulo: "ANEXO A. DETENCIÓN(ES)",
    pendiente: false,
    modulos: [{ clave: "anexo_a", titulo: "Detención(es)" }],
  },
  {
    id: "anexo-b",
    etiqueta: "ANEXO B",
    subtitulo: "Uso de la fuerza",
    titulo: "ANEXO B. INFORME DEL USO DE LA FUERZA",
    pendiente: false,
    modulos: [{ clave: "anexo_b", titulo: "Uso de la fuerza" }],
  },
  {
    id: "anexo-c",
    etiqueta: "ANEXO C",
    subtitulo: "Inspección de vehículo",
    titulo: "ANEXO C. INSPECCIÓN DE VEHÍCULO",
    pendiente: false,
    modulos: [{ clave: "anexo_c", titulo: "Inspección de vehículo" }],
  },
  {
    id: "anexo-d",
    etiqueta: "ANEXO D",
    subtitulo: "Inventario de armas y objetos",
    titulo: "ANEXO D. INVENTARIO DE ARMAS Y OBJETOS",
    pendiente: false,
    modulos: [{ clave: "anexo_d", titulo: "Armas y objetos" }],
  },
  {
    id: "anexo-e",
    etiqueta: "ANEXO E",
    subtitulo: "Entrevistas",
    titulo: "ANEXO E. ENTREVISTAS",
    pendiente: false,
    modulos: [{ clave: "anexo_e", titulo: "Entrevistas" }],
  },
  {
    id: "anexo-f",
    etiqueta: "ANEXO F",
    subtitulo: "Entrega y recepción del lugar",
    titulo: "ANEXO F. ENTREGA - RECEPCIÓN DEL LUGAR DE LA INTERVENCIÓN",
    pendiente: false,
    modulos: [{ clave: "anexo_f", titulo: "Entrega - recepción" }],
  },
  {
    id: "bitacora",
    etiqueta: "BITÁCORA",
    subtitulo: "Comentarios de registros devueltos",
    titulo: "BITÁCORA DE COMENTARIOS DE REGISTROS DEVUELTOS",
    pendiente: false,
    modulos: [{ clave: "bitacora", titulo: "Registro de actividad" }],
  },
];

const seccionesVisibles = computed(() => secciones.filter((seccion) => {
  const anexo = seccion.id.match(/^anexo-([a-f])$/i)?.[1]?.toUpperCase();
  return !anexo || anexosEntregados.value[anexo] === true;
}));

const modulosPersonasIndependientes = {
  denunciante: "Denunciante",
  ofendido: "Ofendido",
  victima: "Víctima",
  testigo: "Testigo",
};

const seccionActiva = computed(() => {
  const actual = secciones.find((seccion) => seccion.modulos.some((item) => item.clave === props.modulo));
  if (actual) return actual;
  if (modulosPersonasIndependientes[props.modulo]) {
    return {
      id: "personas-relacionadas",
      etiqueta: "PERSONAS",
      titulo: "PERSONAS RELACIONADAS",
      pendiente: false,
      modulos: [{ clave: props.modulo, titulo: modulosPersonasIndependientes[props.modulo] }],
    };
  }
  return secciones.find((seccion) => seccion.id === props.modulo) || secciones[0];
});

const moduloActivo = computed(() => {
  if (seccionActiva.value.modulos.some((item) => item.clave === props.modulo)) return props.modulo;
  return seccionActiva.value.modulos[0]?.clave || null;
});

const modulosVisibles = computed(() => seccionActiva.value.modulos.filter((item) => !item.oculto));
// Sección 1 a 5 en la que está el usuario según el menú; null en anexos, bitácora y personas.
const numeroSeccionRuta = computed(() => Number(seccionActiva.value.id.match(/^seccion-([1-5])$/)?.[1]) || null);
// En modo guiado, cualquiera de las cinco secciones abre el chat completo en esa sección.
const flujoGuiadoActivo = computed(() => Boolean(numeroSeccionRuta.value) && modoCaptura.value === "guiada");

// ---------------------------------------------------------------------------
// Acceso secuencial: la Sección N solo se abre con las Secciones 1 a N-1 completas
// (calculadas con lo guardado en el backend). Anexos y personas, tras la Sección 1.
// La bitácora queda fuera de la regla.
// ---------------------------------------------------------------------------
function reglaDeAcceso(seccion) {
  const numero = Number(seccion.id.match(/^seccion-([1-5])$/)?.[1]) || null;
  if (numero) return { seccion: numero };
  if (/^anexo-/.test(seccion.id) || seccion.id === "personas-relacionadas") return { requiereSeccion1: true };
  return {};
}
const reglaActual = computed(() => reglaDeAcceso(seccionActiva.value));
const accesoActual = computed(() => accesoPantalla(estadoSeccionesGuiadas.value, reglaActual.value));
const dependeDelAvance = computed(() => Boolean(reglaActual.value.seccion || reglaActual.value.requiereSeccion1));
// No se dibuja una pantalla protegida hasta conocer el avance, ni si está bloqueada.
// Al abrir el IPH desde el panel (sin sección en la URL) se va a la primera sección incompleta.
const seccionAlAbrir = computed(() => {
  if (props.modulo || cargandoEstadoGuiado.value) return null;
  const pendiente = avanceSecciones(estadoSeccionesGuiadas.value).primeraPendiente;
  return pendiente && pendiente > 1 ? pendiente : null;
});
const esperandoAcceso = computed(() => dependeDelAvance.value
  && (cargandoEstadoGuiado.value || !accesoActual.value.permitido || Boolean(seccionAlAbrir.value)));
const avisoBloqueo = ref("");

function mensajeBloqueo(requiere) {
  return `Completa la Sección ${requiere} para continuar.`;
}

function bloqueoSeccion(seccion) {
  return accesoPantalla(estadoSeccionesGuiadas.value, reglaDeAcceso(seccion)).requiere;
}

function moduloDeSeccion(numero) {
  return secciones.find((seccion) => seccion.id === `seccion-${numero}`)?.modulos[0]?.clave || "puesta_disposicion";
}

// Entrada por URL a una pantalla bloqueada: se lleva a la primera sección incompleta.
watch([accesoActual, cargandoEstadoGuiado, seccionAlAbrir], () => {
  if (cargandoEstadoGuiado.value) return;
  if (seccionAlAbrir.value) {
    router.replace({ name: "formulario-iph", params: { id: iphId.value, modulo: moduloDeSeccion(seccionAlAbrir.value) }, query: router.currentRoute.value.query });
    return;
  }
  if (accesoActual.value.permitido) return;
  const requiere = accesoActual.value.requiere;
  avisoBloqueo.value = mensajeBloqueo(requiere);
  router.replace({ name: "formulario-iph", params: { id: iphId.value, modulo: moduloDeSeccion(requiere) } });
}, { immediate: true });

const componenteActivo = computed(() => {
  if (flujoGuiadoActivo.value) return PuestaDisposicionForm;
  return componentesPorModulo[moduloActivo.value] || null;
});
const propsFormulario = computed(() => {
  if (componenteActivo.value === PuestaDisposicionForm) {
    return {
      iph: iph.value,
      estadoSeccionesGuiadas: estadoSeccionesGuiadas.value,
      modo: flujoGuiadoActivo.value ? "guiada" : "completa",
      // Al abrir el IPH sin sección (desde el panel) se conserva el reanudar habitual.
      seccionInicio: props.modulo ? numeroSeccionRuta.value : null,
    };
  }
  if (componenteActivo.value === PoliciasForm) return { ocultarSelectorModo: true };
  return {};
});

function cambiarModoCaptura(modo) {
  modoCaptura.value = modo === "completa" ? "completa" : "guiada";
}
watch(modoCaptura, (modo) => guardarModoCaptura(modo));
// Compatibilidad con enlaces anteriores a la Sección 3 guiada (?modo=guiado).
watch(() => router.currentRoute.value.query.modo, (modo) => {
  if (modo === "guiado") cambiarModoCaptura("guiada");
}, { immediate: true });

// ---------------------------------------------------------------------------
// Captura guiada: chat y PDF en vivo. Solo presentación; no guarda datos del IPH.
// ---------------------------------------------------------------------------
const PESTANAS = [{ id: "chat", titulo: "Chat" }, { id: "pdf", titulo: "PDF" }];
const ANCHO_MINIMO = 28;
const ANCHO_MAXIMO = 65;
const ESPERA_RESPUESTA_MS = 1500;
const PAGINA_POR_SECCION = { 1: 1, 2: 2, 3: 2, 4: 2, "4.2": 3, 5: 4 };
const REVOCAR_PDF_ANTERIOR_MS = 30000;

const consultaDosColumnas = window.matchMedia("(min-width: 1200px), (min-width: 960px) and (orientation: landscape)");
// iPad horizontal: pantalla táctil, o ancho menor al de escritorio.
const consultaMitades = window.matchMedia("(max-width: 1199.98px), (pointer: coarse)");
const areaCaptura = ref(null);
const botonMostrarPdf = ref(null);
const dosColumnas = ref(consultaDosColumnas.matches);
const mitades = ref(consultaMitades.matches);
const pestanaActiva = ref("chat");
const pdfOculto = ref(false);
const arrastrando = ref(false);
const cabecera = ref(0);
const pdfTotalPaginas = ref(0);
const destinoPdf = ref({ pagina: 1 });
let datosDelChat = null;
let vistaPreviaPendiente = false;
let observadorCabecera = null;

const anchoPredeterminado = computed(() => (mitades.value ? 50 : 40));
const claveAncho = computed(() => `iph-captura-ancho-${mitades.value ? "tableta" : "escritorio"}`);
const anchoChat = ref(leerAncho());
const estiloCaptura = computed(() => flujoGuiadoActivo.value
  ? { "--ancho-chat": `${anchoChat.value}%`, "--cabecera": `${cabecera.value}px` }
  : undefined);
const visorVisible = computed(() => !flujoGuiadoActivo.value
  || (dosColumnas.value ? !pdfOculto.value : pestanaActiva.value === "pdf"));

function limitarAncho(valor) {
  return Math.round(Math.min(ANCHO_MAXIMO, Math.max(ANCHO_MINIMO, valor)));
}

function leerAncho() {
  try {
    const guardado = Number(window.localStorage.getItem(claveAncho.value));
    if (Number.isFinite(guardado) && guardado > 0) return limitarAncho(guardado);
  } catch {
    // Sin almacenamiento disponible se usa el ancho predeterminado.
  }
  return anchoPredeterminado.value;
}

function guardarAncho() {
  try {
    window.localStorage.setItem(claveAncho.value, String(anchoChat.value));
  } catch {
    // El ancho elegido sigue vigente en esta visita aunque no se pueda guardar.
  }
}

function iniciarArrastre(evento) {
  evento.preventDefault();
  evento.currentTarget.setPointerCapture(evento.pointerId);
  evento.currentTarget.focus();
  arrastrando.value = true;
}

function arrastrar(evento) {
  if (!arrastrando.value || !areaCaptura.value) return;
  const marco = areaCaptura.value.getBoundingClientRect();
  anchoChat.value = limitarAncho(((evento.clientX - marco.left) / marco.width) * 100);
}

function terminarArrastre() {
  if (!arrastrando.value) return;
  arrastrando.value = false;
  guardarAncho();
}

function restablecerAncho() {
  anchoChat.value = anchoPredeterminado.value;
  guardarAncho();
}

function moverDivisorConTeclado(evento) {
  const destinos = {
    ArrowLeft: anchoChat.value - 2,
    ArrowRight: anchoChat.value + 2,
    Home: ANCHO_MINIMO,
    End: ANCHO_MAXIMO,
  };
  if (!(evento.key in destinos)) return;
  evento.preventDefault();
  anchoChat.value = limitarAncho(destinos[evento.key]);
  guardarAncho();
}

async function alternarPdf(ocultar) {
  pdfOculto.value = ocultar;
  await nextTick();
  if (ocultar) botonMostrarPdf.value?.focus();
}

async function abrirPestana(id, enfocar = false) {
  pestanaActiva.value = id;
  await nextTick();
  if (enfocar) document.getElementById(`iph-tab-${id}`)?.focus();
  areaCaptura.value?.scrollIntoView({ block: "start" });
}

function medirCabecera() {
  if (!areaCaptura.value) return;
  cabecera.value = Math.round(areaCaptura.value.getBoundingClientRect().top + window.scrollY);
}

function actualizarDistribucion() {
  dosColumnas.value = consultaDosColumnas.matches;
  mitades.value = consultaMitades.matches;
  anchoChat.value = leerAncho();
  nextTick(medirCabecera);
}

// Lo que ya se contestó y aún no se guarda, con las etiquetas que la vista previa ya acepta.
function camposDelChat() {
  const datos = flujoGuiadoActivo.value ? datosDelChat?.() : null;
  if (!datos) return {};
  const texto = (valor) => (valor === true ? "SI" : valor === false ? "NO" : String(valor ?? "").trim());
  const campos = (pares) => pares
    .map(([label, valor]) => ({ label, value: texto(valor) }))
    .filter(({ value }) => value !== "");
  const lugar = datos.inspeccion || {};
  return {
    puesta_disposicion: campos([
      ["Fecha", datos.fecha],
      ["Hora (24 horas)", datos.hora],
      ["No. expediente", datos.no_expediente],
    ]),
    conocimiento_hecho: camposConocimientoParaPdf(datos.conocimiento || {}),
    inspeccion_lugar: campos([
      ["Latitud", lugar.latitud],
      ["Longitud", lugar.longitud],
      ["Calle / tramo carretero", lugar.calle],
      ["No. exterior", lugar.no_exterior],
      ["Municipio / demarcación territorial", lugar.municipio],
      ["Localidad", lugar.localidad],
      ["Colonia / localidad", lugar.colonia],
      ["Entre calle", lugar.entre_calle],
      ["Y calle", lugar.y_calle],
      ["Brecha", lugar.brecha],
      ["Kilómetro", lugar.kilometro],
      ["Manzana", lugar.manzana],
      ["Lote", lugar.lote],
      ["Referencias", lugar.referencias],
      ["Especifique el riesgo", lugar.especifique_riesgo],
      ["¿Realizó la inspección del lugar?", lugar.realizo_inspeccion],
      ["¿Preservó el lugar de la intervención?", lugar.preservo_lugar],
      ["Al realizar la inspección, ¿encontró algún objeto relacionado con los hechos?", lugar.encontro_objeto],
      ["¿Llevó a cabo la priorización en el lugar de la intervención?", lugar.realizo_priorizacion],
    ]),
    narracion_primer_respondiente: campos([["Narrativa de los hechos", datos.narracion?.narrativa]]),
  };
}

// Sección actual del chat guiado (0 = el chat no la informa).
const seccionChat = ref({ numero: 0, animar: false });
// El chat se vuelve a montar (y se posiciona) cuando el usuario cambia de sección;
// no cuando la URL solo sigue al chat que avanzó por sí mismo.
const claveChat = ref(0);
let moduloSeguidoPorChat = null;
watch(() => props.modulo, (modulo) => {
  if (modulo && modulo === moduloSeguidoPorChat) {
    moduloSeguidoPorChat = null;
    return;
  }
  claveChat.value += 1;
});
// En modo guiado, la URL y el menú siguen al chat cuando entra a una sección ya habilitada.
// Solo con avance real del usuario (animar): no mientras el chat se coloca al abrir.
watch(() => [seccionChat.value.numero, estadoSeccionesGuiadas.value, flujoGuiadoActivo.value], () => {
  const numero = seccionChat.value.numero;
  if (!flujoGuiadoActivo.value || !seccionChat.value.animar) return;
  if (!numero || numero === numeroSeccionRuta.value) return;
  if (!seccionHabilitada(estadoSeccionesGuiadas.value, numero)) return;
  moduloSeguidoPorChat = moduloDeSeccion(numero);
  router.replace({ name: "formulario-iph", params: { id: iphId.value, modulo: moduloSeguidoPorChat } });
});
const encabezadoGuiado = computed(() => flujoGuiadoActivo.value && seccionChat.value.numero > 0);
provide("seccionCaptura", {
  reportar(numero, animar = false) {
    seccionChat.value = { numero, animar };
  },
});

provide("pdfEnVivo", {
  alCambiarSeccion(seccion, animar = false) {
    if (!flujoGuiadoActivo.value) return;
    destinoPdf.value = { pagina: PAGINA_POR_SECCION[seccion] || 1, animar };
  },
  alResponder(leerDatos) {
    if (!flujoGuiadoActivo.value) return;
    datosDelChat = leerDatos;
    programarVistaPrevia();
  },
});

watch(visorVisible, (visible) => {
  if (visible && vistaPreviaPendiente) programarVistaPrevia(0);
});
watch(moduloActivo, () => { datosDelChat = null; });
watch(flujoGuiadoActivo, () => nextTick(medirCabecera));

const nombreUsuario = computed(() => auth.usuario?.usuario || "—");
const nombreCompleto = computed(() => auth.usuario?.nombre_completo || auth.usuario?.usuario || "—");
const adscripcion = computed(() => auth.usuario?.UNDD_DSCRPCION || auth.usuario?.adscripcion || "");
const puesto = computed(() => auth.usuario?.PUESTO || auth.usuario?.puesto || auth.usuario?.cargo || "");
const folio = computed(() => iph.value?.folio_interno || iph.value?.IPH || router.currentRoute.value.query.folio_interno || "Sin folio");
const numeroReferencia = computed(() => iph.value?.no_referencia || iph.value?.numero_referencia || iph.value?.NO_REFERENCIA || iph.value?.NUMERO_REFERENCIA || "—");
const avancePersistido = computed(() => avanceSecciones(estadoSeccionesGuiadas.value));
const mensajeConfirmacionSalida = computed(() => {
  const { porcentaje, completas } = avancePersistido.value;
  const progreso = completas === 1
    ? "La Sección 1 y sus anexos están guardados correctamente"
    : completas > 1
      ? `Las primeras ${completas} secciones están guardadas correctamente`
      : "Aún no hay secciones completas guardadas";
  return `Tu IPH tiene un avance del ${porcentaje}%. ${progreso}, pero todavía tienes secciones pendientes. ¿Deseas salir?`;
});

function navegarSeccion(seccion) {
  const requiere = bloqueoSeccion(seccion);
  if (requiere) {
    avisoBloqueo.value = mensajeBloqueo(requiere);
    return;
  }
  avisoBloqueo.value = "";
  const destino = seccion.modulos[0]?.clave || seccion.id;
  router.push({ name: "formulario-iph", params: { id: iphId.value, modulo: destino } });
}

function avanzarSeccion() {
  const indiceActual = seccionesVisibles.value.findIndex((seccion) => seccion.id === seccionActiva.value.id);
  if (indiceActual < 0) return;
  const siguiente = seccionesVisibles.value[indiceActual + 1];
  if (siguiente) navegarSeccion(siguiente);
}

function seccionCompletada(seccion) {
  const numero = Number(seccion.id.match(/^seccion-([1-5])$/)?.[1]);
  if (numero) return estadoSeccionesGuiadas.value[numero] === true;
  return seccion.modulos.length > 0 &&
    seccion.modulos.every((item) => modulosCompletados.value.has(item.clave));
}

// Tras guardar (o modificar) una sección en el chat, el avance se vuelve a leer del backend:
// la palomita solo aparece si lo guardado cumple los obligatorios.
async function marcarSeccionGuiada() {
  await cargarEstadoGuiado(iphId.value, { silencioso: true });
  if (flujoGuiadoActivo.value) programarVistaPrevia(0);
}

function marcarSeccionGuiadaPendiente() {
  cargarEstadoGuiado(iphId.value, { silencioso: true });
}

// El formulario de la Sección 1 también cambia de modo (p. ej. "Revisar formulario").
function actualizarModoCaptura(modo) {
  if (numeroSeccionRuta.value) cambiarModoCaptura(modo);
}

// Los accesos del chat a un formulario abren su versión clásica.
function abrirFormularioCompleto(clave) {
  cambiarModoCaptura("completa");
  navegarModulo(clave);
}

// silencioso: relee sin ocultar la pantalla (no interrumpe el chat en curso).
async function cargarEstadoGuiado(id = iphId.value, { silencioso = false } = {}) {
  if (!silencioso) cargandoEstadoGuiado.value = true;
  try {
    const resultado = await cargarEstadoSecciones(id);
    if (String(id) !== String(iphId.value)) return;
    estadoSeccionesGuiadas.value = resultado.secciones;
    const claves = [
      [1, "puesta_disposicion"],
      [2, "policias"],
      [3, "conocimiento_hecho"],
      [4, "inspeccion_lugar"],
      [5, "narracion_primer_respondiente"],
    ];
    const completados = new Set(modulosCompletados.value);
    claves.forEach(([numero, clave]) => {
      if (resultado.secciones[numero]) completados.add(clave);
      else completados.delete(clave);
    });
    modulosCompletados.value = completados;
  } catch (error) {
    console.error("No se pudo reconstruir el avance persistido del IPH:", error);
    // Sin confirmar el avance, solo se habilita la Sección 1.
    if (String(id) === String(iphId.value) && !silencioso) {
      estadoSeccionesGuiadas.value = { 1: false, 2: false, 3: false, 4: false, 5: false };
    }
  } finally {
    if (String(id) === String(iphId.value) && !silencioso) cargandoEstadoGuiado.value = false;
  }
}

function marcarModuloCompletado() {
  if (moduloActivo.value) {
    modulosCompletados.value = new Set(modulosCompletados.value).add(moduloActivo.value);
  }
  recargarEstado();
  cargarEstadoGuiado(iphId.value, { silencioso: true });
  programarVistaPrevia();
}

function marcarPoliciasCompletado() {
  modulosCompletados.value = new Set(modulosCompletados.value).add("policias");
  recargarEstado();
  cargarEstadoGuiado(iphId.value, { silencioso: true });
  programarVistaPrevia();
}

async function marcarYAvanzar() {
  if (moduloActivo.value) {
    modulosCompletados.value = new Set(modulosCompletados.value).add(moduloActivo.value);
  }
  // Se relee el avance antes de avanzar: si lo guardado no completa la sección,
  // la siguiente sigue bloqueada y se muestra qué completar.
  await cargarEstadoGuiado(iphId.value, { silencioso: true });
  const siguiente = seccionesVisibles.value[seccionesVisibles.value.findIndex((seccion) => seccion.id === seccionActiva.value.id) + 1];
  if (siguiente && bloqueoSeccion(siguiente)) {
    avisoBloqueo.value = mensajeBloqueo(bloqueoSeccion(siguiente));
    return;
  }
  // El modo elegido se conserva; la siguiente sección se abre en ese mismo modo.
  avanzarSeccion();
}

function navegarModulo(clave) {
  avisoBloqueo.value = "";
  router.push({ name: "formulario-iph", params: { id: iphId.value, modulo: clave } });
}

function actualizarAnexosVisibles(entregados) {
  anexosEntregados.value = entregados;
  const anexoActual = seccionActiva.value.id.match(/^anexo-([a-f])$/i)?.[1]?.toUpperCase();
  if (anexoActual && entregados[anexoActual] !== true) {
    navegarSeccion(secciones[0]);
  }
}

function irAlPanel() {
  router.push({ name: "panel" });
}

function confirmarSalida() {
  if (!flujoGuiadoActivo.value) return Promise.resolve(true);
  if (avancePersistido.value.pendientes === 0) return Promise.resolve(true);
  mostrarConfirmacionSalida.value = true;
  return new Promise((resolve) => {
    resolverSalidaPendiente = resolve;
  });
}

function resolverConfirmacionSalida(salir) {
  mostrarConfirmacionSalida.value = false;
  const resolver = resolverSalidaPendiente;
  resolverSalidaPendiente = null;
  resolver?.(salir);
}

async function cerrarSesion() {
  const confirmado = await confirmarSalida();
  if (!confirmado) return;
  permitirNavegacionConfirmada = true;
  auth.cerrarSesion();
  await router.push({ name: "login" });
}

onBeforeRouteLeave(async () => {
  if (permitirNavegacionConfirmada) {
    permitirNavegacionConfirmada = false;
    return true;
  }
  if (!flujoGuiadoActivo.value) return true;
  return confirmarSalida();
});

onBeforeRouteUpdate(async (to, from) => {
  // Moverse entre secciones del mismo IPH no es salir: el avance del chat se conserva.
  if (String(to.params.id) === String(from.params.id)) return true;
  if (!flujoGuiadoActivo.value) return true;
  return confirmarSalida();
});

function avisarAntesDeCerrar(evento) {
  if (!flujoGuiadoActivo.value) return;
  if (avancePersistido.value.pendientes === 0) return;
  evento.preventDefault();
  evento.returnValue = "";
}

function leerCamposActuales() {
  const contenedor = document.querySelector(".iph-section-content");
  if (!contenedor || !moduloActivo.value) return;
  if (contenedor.querySelector(".captura-guia")) {
    const camposGuardados = { ...camposPorModulo.value };
    delete camposGuardados[moduloActivo.value];
    camposPorModulo.value = camposGuardados;
    return;
  }
  const controles = Array.from(contenedor.querySelectorAll("input, select, textarea"))
    .filter((control) => !["button", "submit", "reset", "hidden", "file"].includes(control.type));
  camposPorModulo.value = {
    ...camposPorModulo.value,
    [moduloActivo.value]: controles.map((control, index) => {
      const etiquetasConocimiento = {
        "conocimiento-medio": "¿Cómo se enteró del hecho?",
        "conocimiento-911": "911 No.",
        "conocimiento-fecha": "Fecha de conocimiento",
        "conocimiento-hora": "Hora de conocimiento",
        "arribo-fecha": "Fecha de arribo",
        "arribo-hora": "Hora de arribo",
      };
      const etiqueta = etiquetasConocimiento[control.id]
        || control.closest("label")?.textContent
        || (control.id
          ? Array.from(contenedor.querySelectorAll("label[for]")).find((label) => label.htmlFor === control.id)?.textContent
          : "")
        || control.getAttribute("aria-label")
        || control.name
        || `Campo ${index + 1}`;
      let value = control.value || "";
      if (control.type === "checkbox") value = control.checked ? (control.value === "on" ? "X" : control.value) : "";
      if (control.type === "radio") value = control.checked ? control.value : "";
      if (control.type === "date" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
        const [year, month, day] = value.split("-");
        value = `${day}/${month}/${year}`;
      }
      return {
        label: etiqueta.replace(/\s+/g, " ").trim(),
        value: String(value).trim(),
      };
    }),
  };
}

function actualizarCamposConocimiento(campos) {
  camposPorModulo.value = {
    ...camposPorModulo.value,
    conocimiento_hecho: campos,
  };
  programarVistaPrevia();
}

function actualizarCamposVistaPrevia(event) {
  const control = event.target;
  if (!(control instanceof HTMLInputElement || control instanceof HTMLSelectElement || control instanceof HTMLTextAreaElement)) {
    return;
  }
  leerCamposActuales();
  // En la captura guiada el PDF se actualiza al contestar, no con cada tecla.
  if (!flujoGuiadoActivo.value) programarVistaPrevia();
}

function programarVistaPrevia(espera = flujoGuiadoActivo.value ? ESPERA_RESPUESTA_MS : 500) {
  window.clearTimeout(temporizadorVistaPrevia);
  temporizadorVistaPrevia = window.setTimeout(actualizarVistaPrevia, espera);
}

async function previsualizarPantalla() {
  if (!moduloActivo.value) {
    errorVistaPrevia.value = "No se pudo identificar la pantalla actual para generar la vista previa.";
    return;
  }
  const ventana = window.open("", "_blank");
  if (!ventana) {
    errorVistaPrevia.value = "El navegador bloqueó la ventana de vista previa. Permite ventanas emergentes e inténtalo de nuevo.";
    return;
  }
  ventana.document.title = "Vista previa del IPH";
  ventana.document.body.textContent = "Generando la vista previa del PDF…";
  previsualizandoPantalla.value = true;
  errorVistaPrevia.value = "";
  try {
    leerCamposActuales();
    const { data } = await api.post(
      `/iph/${iphId.value}/capturas/${encodeURIComponent(moduloActivo.value)}/previsualizar-pdf`,
      { camposPorModulo: camposPorModulo.value },
      { responseType: "blob" },
    );
    const url = window.URL.createObjectURL(new Blob([data], { type: "application/pdf" }));
    ventana.location.replace(url);
    window.setTimeout(() => window.URL.revokeObjectURL(url), 60000);
  } catch (error) {
    ventana.close();
    let mensaje = error.response?.data?.msg;
    if (error.response?.data instanceof Blob) {
      try {
        const payload = JSON.parse(await error.response.data.text());
        mensaje = payload.msg;
      } catch {
        mensaje = "";
      }
    }
    errorVistaPrevia.value = mensaje || "No se pudo generar la vista previa del PDF. Verifica que la captura esté guardada y vuelve a intentarlo.";
  } finally {
    previsualizandoPantalla.value = false;
  }
}

async function capturarDespuesDeAccion() {
  await nextTick();
  leerCamposActuales();
  if (!flujoGuiadoActivo.value) programarVistaPrevia();
}

function cancelarVistaPreviaEnCurso() {
  solicitudVistaPrevia += 1;
  cancelarVistaPrevia?.abort();
  cancelarVistaPrevia = null;
  vistaPreviaCargando.value = false;
}

async function actualizarVistaPrevia() {
  cancelarVistaPreviaEnCurso();
  // Sin visor a la vista no se genera nada; se pone al día al volver a mostrarlo.
  if (!visorVisible.value) {
    vistaPreviaPendiente = true;
    return;
  }
  vistaPreviaPendiente = false;
  const control = new AbortController();
  cancelarVistaPrevia = control;
  const idSolicitud = solicitudVistaPrevia;
  vistaPreviaCargando.value = true;
  errorVistaPrevia.value = "";
  try {
    const { data } = await api.post(
      `/iph/${iphId.value}/previsualizar-pdf`,
      { camposPorModulo: { ...camposPorModulo.value, ...camposDelChat() } },
      { responseType: "blob", signal: control.signal },
    );
    if (idSolicitud !== solicitudVistaPrevia) return;
    const contenido = new TextDecoder("latin1").decode(await data.arrayBuffer());
    if (idSolicitud !== solicitudVistaPrevia) return;
    pdfTotalPaginas.value = (contenido.match(/\/Type\s*\/Page(?![A-Za-z])/g) || []).length;
    const urlAnterior = pdfPreviewUrl.value;
    pdfPreviewUrl.value = window.URL.createObjectURL(new Blob([data], { type: "application/pdf" }));
    pdfPreviewRevision.value += 1;
    // El visor sigue mostrando el PDF anterior mientras carga el nuevo.
    if (urlAnterior) window.setTimeout(() => window.URL.revokeObjectURL(urlAnterior), REVOCAR_PDF_ANTERIOR_MS);
  } catch (error) {
    if (idSolicitud === solicitudVistaPrevia) {
      errorVistaPrevia.value = error.response?.data?.msg
        || "No se pudo actualizar la vista previa del PDF.";
    }
  } finally {
    if (idSolicitud === solicitudVistaPrevia) vistaPreviaCargando.value = false;
  }
}

async function cargarIPH() {
  const { data } = await api.get(`/iph/${iphId.value}`);
  iph.value = data;
  try {
    const formularioConocimiento = await cargarConocimiento(iphId.value, auth.usuario);
    camposPorModulo.value = {
      ...camposPorModulo.value,
      conocimiento_hecho: camposConocimientoParaPdf(formularioConocimiento),
    };
  } catch (error) {
    errorVistaPrevia.value = error.response?.data?.msg
      || `No se pudieron cargar los datos de Conocimiento del hecho para el PDF: ${error.message}`;
  }
  programarVistaPrevia();
}

function recargarEstado() {
  cargarIPH();
}

async function exportarPDF() {
  exportando.value = true;
  try {
    leerCamposActuales();
    const response = await api.post(
      `/iph/${iphId.value}/${iph.value?.estado === "TERMINADA" ? "exportar-pdf" : "previsualizar-pdf"}`,
      { camposPorModulo: camposPorModulo.value },
      { responseType: "blob" },
    );
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `IPH_${folio.value}.pdf`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
  } catch (error) {
    errorEstado.value = error.response?.data?.msg || "No se pudo exportar el PDF.";
  } finally {
    exportando.value = false;
  }
}

async function finalizarIPH() {
  if (!window.confirm("¿Confirma que desea marcar este IPH como terminado?")) return;
  finalizando.value = true;
  errorEstado.value = "";
  try {
    const { data } = await api.patch(`/iph/${iphId.value}/estado`, { estado: "TERMINADA" });
    iph.value = { ...iph.value, estado: data.estado };
  } catch (error) {
    errorEstado.value = error.response?.data?.msg || "No se pudo actualizar el estado del IPH.";
  } finally {
    finalizando.value = false;
  }
}

watch(iphId, (nuevoId, idAnterior) => {
  if (nuevoId !== idAnterior) {
    cancelarVistaPreviaEnCurso();
    datosDelChat = null;
    destinoPdf.value = { pagina: 1 };
    pdfTotalPaginas.value = 0;
    window.clearTimeout(temporizadorVistaPrevia);
    modulosCompletados.value = new Set();
    estadoSeccionesGuiadas.value = { 1: false, 2: false, 3: false, 4: false, 5: false };
    cargandoEstadoGuiado.value = true;
    camposPorModulo.value = {};
    if (pdfPreviewUrl.value) window.URL.revokeObjectURL(pdfPreviewUrl.value);
    pdfPreviewUrl.value = "";
  }
  cargarIPH();
  cargarEstadoGuiado(nuevoId);
});
onMounted(() => {
  cargarIPH();
  cargarEstadoGuiado();
  window.addEventListener("beforeunload", avisarAntesDeCerrar);
  consultaDosColumnas.addEventListener("change", actualizarDistribucion);
  consultaMitades.addEventListener("change", actualizarDistribucion);
  window.addEventListener("resize", medirCabecera);
  observadorCabecera = new ResizeObserver(medirCabecera);
  document.querySelectorAll(".iph-topbar, .iph-reference-card").forEach((el) => observadorCabecera.observe(el));
  medirCabecera();
});
onBeforeUnmount(() => {
  window.removeEventListener("beforeunload", avisarAntesDeCerrar);
  consultaDosColumnas.removeEventListener("change", actualizarDistribucion);
  consultaMitades.removeEventListener("change", actualizarDistribucion);
  window.removeEventListener("resize", medirCabecera);
  observadorCabecera?.disconnect();
  cancelarVistaPreviaEnCurso();
  window.clearTimeout(temporizadorVistaPrevia);
  if (pdfPreviewUrl.value) window.URL.revokeObjectURL(pdfPreviewUrl.value);
});
</script>

<style scoped>
/* Fuera de la captura guiada el contenedor no altera el diseño existente. */
.iph-captura { display: contents; }

.iph-main.es-guiada { padding-bottom: 0.75rem; }
.es-guiada .iph-section-card { margin-top: 0; }

.iph-captura.es-dividida {
  display: grid;
  height: calc(100dvh - var(--cabecera) - 0.75rem - 1px);
  min-height: 420px;
  grid-template-columns: var(--ancho-chat) 14px minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
  margin-top: 0.75rem;
}

.iph-captura.es-dividida.sin-pdf { grid-template-columns: minmax(0, 1fr); }

.es-dividida > .iph-section-card {
  display: flex;
  min-width: 0;
  min-height: 0;
  flex-direction: column;
  overflow: hidden;
}

.es-dividida .iph-section-heading { min-height: 0; flex: none; padding: 0.45rem 0.85rem; }

/* Encabezado con la sección del chat: ocupa el ancho y su aviso queda sobre el chat. */
.iph-section-heading.con-encabezado-guiado { position: relative; z-index: 3; }
/* align-self: en celular el encabezado va en columna; así ocupa todo el ancho y el avance cabe junto a la línea. */
.con-encabezado-guiado > div { flex: 1 1 auto; align-self: stretch; min-width: 0; }

.es-dividida .iph-section-content {
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  overflow-y: auto;
  padding: 0.6rem;
}

.es-dividida :deep(.disposicion-captura-shell),
.es-dividida :deep(.conocimiento-chat) {
  display: flex;
  min-height: 300px;
  flex: 1;
  flex-direction: column;
}

.es-dividida :deep(.disposicion-captura-shell) > :not(.captura-guia) { flex: none; margin: 0; }

/* Secciones aún no habilitadas: atenuadas, con candado; el clic solo muestra el aviso. */
.iph-nav-item.is-bloqueada { cursor: not-allowed; opacity: 0.55; }
.iph-nav-candado { margin-left: auto; font-size: 0.75rem; filter: grayscale(1); }
.iph-aviso-bloqueo {
  flex: none;
  margin: 0;
  padding: 0.6rem 0.85rem;
  border-bottom: 1px solid #e3c7d3;
  background: #fbf1f5;
  color: #6b1d3f;
  font-size: 0.85rem;
  font-weight: 700;
}

/* Selector compartido de modo: mismo espacio que tenía dentro del formulario de la Sección 1. */
.iph-selector-modo { flex: none; margin-bottom: 0.65rem; }

.es-dividida :deep(.captura-guia) {
  min-height: 0;
  flex: 1;
  grid-template-rows: auto minmax(0, 1fr) auto;
}

.es-dividida :deep(.captura-guia-chat) { max-height: none; }
.iph-visor-panel { min-width: 0; min-height: 0; }

.iph-divisor {
  position: relative;
  cursor: col-resize;
  touch-action: none;
}

.iph-divisor::after {
  position: absolute;
  top: 50%;
  left: 4px;
  width: 6px;
  height: 56px;
  border-radius: 3px;
  background: #b5b5b5;
  content: "";
  transform: translateY(-50%);
  transition: background 160ms ease;
}

.iph-divisor:hover::after,
.esta-arrastrando .iph-divisor::after { background: #6b1d3f; }
.iph-divisor:focus-visible,
.iph-pestanas button:focus-visible,
.iph-mostrar-pdf:focus-visible { outline: 3px solid #c98aa6; outline-offset: -2px; }
.esta-arrastrando { user-select: none; }
.esta-arrastrando :deep(iframe) { pointer-events: none; }

.iph-mostrar-pdf {
  min-height: 44px;
  padding: 0.4rem 0.8rem;
  border: 1px solid #6b1d3f;
  border-radius: 7px;
  background: #fff;
  color: #6b1d3f;
  font-size: 0.78rem;
  font-weight: 700;
}

.iph-pestanas {
  position: fixed;
  z-index: 60;
  right: 0;
  bottom: 0;
  left: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  padding-bottom: env(safe-area-inset-bottom);
  border-top: 1px solid #cfcfcf;
  background: #fff;
}

.iph-pestanas button {
  min-height: 56px;
  border: 0;
  border-top: 3px solid transparent;
  background: #fff;
  color: #555;
  font-size: 0.95rem;
  font-weight: 700;
}

.iph-pestanas button[aria-selected="true"] { border-top-color: #6b1d3f; color: #6b1d3f; }

/* Una sola columna: celular y iPad vertical. Los dos paneles ocupan el mismo lugar. */
@media not all and (min-width: 1200px) {
  @media (max-width: 959.98px), (orientation: portrait) {
    .iph-main.es-guiada { padding-bottom: calc(4.5rem + env(safe-area-inset-bottom)); }
    .es-guiada .iph-reference-card { position: static; }

    .iph-captura.es-dividida {
      height: calc(100dvh - 5rem - env(safe-area-inset-bottom));
      grid-template-columns: minmax(0, 1fr);
      scroll-margin-top: 0.4rem;
    }

    .es-dividida > .iph-section-card,
    .es-dividida > .iph-visor-panel { grid-area: 1 / 1; }
    .es-dividida:not(.ver-pdf) > .iph-visor-panel,
    .es-dividida.ver-pdf > .iph-section-card { visibility: hidden; }
  }
}

/* Pantallas bajas: se compactan los encabezados para dejar lugar al chat. */
@media (max-height: 820px) {
  .es-dividida .iph-section-heading p,
  .es-dividida :deep(.captura-guia-header > div:first-child > span) { display: none; }
  .es-dividida .iph-section-heading { padding-block: 0.25rem; }
  .es-dividida .iph-section-heading h1 { font-size: 0.85rem; }
  .es-dividida .iph-section-content { padding: 0.35rem; }
  .es-dividida :deep(.disposicion-captura-shell) { gap: 0.35rem; }
  .es-dividida :deep(.captura-guia-header) { min-height: 0; flex-direction: row; align-items: center; padding: 0.35rem 0.75rem; }
  .es-dividida :deep(.captura-guia-header strong) { display: none; }
  .es-dividida :deep(.captura-guia-footer) { min-height: 0; padding: 0.25rem 0.75rem; }
  .es-dividida :deep(.captura-guia-chat) { padding: 0.6rem; }
}

@media (prefers-reduced-motion: reduce) {
  .iph-divisor::after { transition: none; }
}

.iph-leave-backdrop {
  position: fixed;
  z-index: 1200;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 1rem;
  background: rgb(0 0 0 / 42%);
}

.iph-leave-dialog {
  width: min(440px, 100%);
  padding: 1.4rem;
  border: 1px solid #d3d3d3;
  border-radius: 12px;
  background: #fff;
  color: #292929;
  box-shadow: 0 18px 55px rgb(0 0 0 / 24%);
}

.iph-leave-dialog h2 {
  margin: 0 0 0.65rem;
  font-size: 1.1rem;
}

.iph-leave-dialog p {
  margin: 0;
  color: #4e4e4e;
  line-height: 1.5;
}

.iph-leave-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.6rem;
  margin-top: 1.2rem;
}

.iph-leave-actions button {
  min-height: 42px;
  padding: 0.55rem 0.85rem;
  border: 1px solid #777;
  border-radius: 7px;
  background: #fff;
  color: #292929;
  font-weight: 700;
}

.iph-leave-actions .iph-leave-exit {
  border-color: #6b1d3f;
  background: #6b1d3f;
  color: #fff;
}
</style>
