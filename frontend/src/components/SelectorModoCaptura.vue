<template>
  <nav class="selector-modo-captura" aria-label="Modo de captura">
    <button
      v-for="opcion in OPCIONES"
      :key="opcion.modo"
      type="button"
      :class="{ 'is-active': modelValue === opcion.modo }"
      :aria-pressed="modelValue === opcion.modo"
      @click="emit('update:modelValue', opcion.modo)"
    >
      {{ opcion.etiqueta }}
    </button>
  </nav>
</template>

<script setup>
// Selector compartido por las Secciones 1 a 5 del IPH.
defineProps({
  modelValue: { type: String, required: true },
});
const emit = defineEmits(["update:modelValue"]);

const OPCIONES = [
  { modo: "guiada", etiqueta: "Captura guiada" },
  { modo: "completa", etiqueta: "Formulario completo" },
];
</script>

<style scoped>
.selector-modo-captura {
  display: inline-grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  width: min(420px, 100%);
  padding: 3px;
  border: 1px solid #d2d2d2;
  border-radius: 9px;
  background: #ededed;
}

.selector-modo-captura button {
  min-height: 44px;
  padding: 0.55rem 0.8rem;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: #555;
  font-size: 0.76rem;
  font-weight: 800;
}

.selector-modo-captura button.is-active {
  background: #6b1d3f;
  color: #fff;
  box-shadow: 0 2px 8px rgba(107, 29, 63, 0.18);
}
</style>
