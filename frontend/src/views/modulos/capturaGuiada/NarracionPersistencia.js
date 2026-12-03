import api from "../../../store/api.js";
import { guardarCaptura, leerCaptura } from "../../../store/capturas.js";

export function crearFormularioNarracion() {
  return {
    narrativa: "",
    datos: {
      primer_apellido: "",
      segundo_apellido: "",
      nombres: "",
      adscripcion: "",
      cargo: "",
      firmo: null,
    },
    bienes: [],
  };
}

export async function cargarNarracion(iphId, storageKey) {
  const formulario = crearFormularioNarracion();
  const [narrativaResult, complementoResult] = await Promise.allSettled([
    api.get(`/iph/${iphId}/narracion_primer_respondiente`),
    leerCaptura(iphId, "seccion_5_complemento", storageKey),
  ]);
  const errores = [];

  if (narrativaResult.status === "fulfilled") {
    const data = narrativaResult.value.data;
    formulario.narrativa = data?.narrativa
      ?? data?.NARRATIVA
      ?? data?.descripcion
      ?? data?.DESCRIPCION
      ?? "";
  } else {
    errores.push({ parte: "narrativa", error: narrativaResult.reason });
  }

  let complemento = {};
  if (complementoResult.status === "fulfilled") {
    complemento = complementoResult.value || {};
    if (!complemento || typeof complemento !== "object" || Array.isArray(complemento)) {
      errores.push({
        parte: "complemento",
        error: new Error("Los datos complementarios no tienen el formato esperado."),
      });
      complemento = {};
    } else {
      if (complemento.datos != null
        && (typeof complemento.datos !== "object" || Array.isArray(complemento.datos))) {
        errores.push({
          parte: "complemento",
          error: new Error("Los datos del narrador guardados no tienen un formato válido."),
        });
      } else {
        formulario.datos = { ...formulario.datos, ...(complemento.datos || {}) };
      }
      formulario.bienes = Array.isArray(complemento.bienes) ? complemento.bienes : [];
      if (complemento.bienes != null && !Array.isArray(complemento.bienes)) {
        errores.push({
          parte: "complemento",
          error: new Error("La lista de delitos guardada no tiene un formato válido."),
        });
      }
    }
  } else {
    errores.push({ parte: "complemento", error: complementoResult.reason });
  }

  return { formulario, complementoOriginal: complemento, errores };
}

export async function guardarNarrativa(iphId, narrativa) {
  return api.put(`/iph/${iphId}/narracion_primer_respondiente`, { narrativa });
}

export async function guardarComplementoNarracion(iphId, formulario, complementoOriginal = {}) {
  const complementoActual = await leerCaptura(
    iphId,
    "seccion_5_complemento",
    `iph-pruebas:${iphId}:seccion-5`,
  );
  if (complementoActual != null
    && (typeof complementoActual !== "object" || Array.isArray(complementoActual))) {
    throw new Error("Los datos complementarios existentes no tienen un formato seguro para actualizar.");
  }
  const base = complementoActual ?? complementoOriginal;
  if (!base || typeof base !== "object" || Array.isArray(base)) {
    throw new Error("No se pudieron leer los datos existentes del Anexo G para preservarlos.");
  }
  const complemento = {
    ...base,
    datos: formulario.datos,
    bienes: formulario.bienes,
  };
  await guardarCaptura(iphId, "seccion_5_complemento", complemento);
  return complemento;
}
