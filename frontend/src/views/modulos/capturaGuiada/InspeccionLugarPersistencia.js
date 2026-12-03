import api from "../../../store/api.js";

export function crearFormularioInspeccionLugar() {
  return {
    fecha_inspeccion: "",
    hora_inspeccion: "",
    tipo_lugar: "",
    tipo_suelo: "",
    condiciones_suelo: "",
    clima: "",
    iluminacion: "",
    municipio: "",
    localidad: "",
    colonia: "",
    calle: "",
    entre_calle: "",
    y_calle: "",
    brecha: "",
    kilometro: "",
    no_exterior: "",
    manzana: "",
    lote: "",
    latitud: "",
    longitud: "",
    referencias: "",
    realizo_inspeccion: "",
    encontro_objeto: "",
    preservo_lugar: "",
    realizo_priorizacion: "",
    tipo_riesgo: "",
    especifique_riesgo: "",
    croquis_imagen_url: "",
  };
}

export function mapearInspeccionLugar(data) {
  const formulario = crearFormularioInspeccionLugar();
  if (!data) return formulario;

  return Object.fromEntries(Object.keys(formulario).map((campo) => [
    campo,
    data[campo] ?? data[campo.toUpperCase()] ?? formulario[campo],
  ]));
}

export async function cargarInspeccionLugar(iphId) {
  const { data } = await api.get(`/iph/${iphId}/inspeccion_lugar`);
  return mapearInspeccionLugar(data);
}

export async function guardarInspeccionLugar(iphId, formulario) {
  return api.put(`/iph/${iphId}/inspeccion_lugar`, formulario);
}
