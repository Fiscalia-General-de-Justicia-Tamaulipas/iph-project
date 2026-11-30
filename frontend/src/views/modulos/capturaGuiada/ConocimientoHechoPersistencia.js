import api from "../../../store/api";

export function crearFormularioConocimiento(usuario = {}) {
  return {
    id_institucion_informante: "",
    fecha_conocimiento: "",
    hora_conocimiento: "00:00",
    id_cargo: "",
    id_estado: "28",
    id_municipio: usuario?.id_municipio ?? usuario?.IdMunicipio ?? "41",
    como_se_entero: "",
    numero_911: "",
    fecha_arribo: "",
    hora_arribo: "00:00",
  };
}

export async function cargarConocimiento(iphId, usuario = {}) {
  const { data } = await api.get(`/iph/${iphId}/conocimiento_hecho`);
  return mapearConocimiento(data, usuario);
}

export async function cargarConocimientoParaChat(iphId, usuario = {}) {
  const { data } = await api.get(`/iph/${iphId}/conocimiento_hecho`);
  return {
    formulario: mapearConocimiento(data, usuario),
    camposCapturados: {
      fecha_conocimiento: Boolean(data?.fecha_conocimiento ?? data?.FECHA_CONOCIMIENTO),
      hora_conocimiento: Boolean(
        data?.hora_conocimiento ?? data?.HORA_CONOCIMIENTO,
      ),
      fecha_arribo: Boolean(data?.fecha_arribo ?? data?.FECHA_ARRIBO),
      hora_arribo: Boolean(data?.hora_arribo ?? data?.HORA_ARRIBO),
    },
  };
}

function mapearConocimiento(data, usuario) {
  const formulario = crearFormularioConocimiento(usuario);
  if (!data) return formulario;

  return {
    ...formulario,
    id_institucion_informante: data.id_institucion_informante
      ?? data.ID_INSTITUCION_INFORMANTE
      ?? data.id_institucion
      ?? "",
    fecha_conocimiento: data.fecha_conocimiento ?? data.FECHA_CONOCIMIENTO ?? "",
    hora_conocimiento: data.hora_conocimiento ?? data.HORA_CONOCIMIENTO ?? "00:00",
    id_cargo: data.id_cargo ?? data.ID_CARGO ?? "",
    id_estado: data.id_estado ?? data.ID_ESTADO ?? "28",
    id_municipio: data.id_municipio
      ?? data.ID_MUNICIPIO
      ?? usuario?.id_municipio
      ?? usuario?.IdMunicipio
      ?? "41",
    como_se_entero: data.como_se_entero ?? data.COMO_SE_ENTERO ?? "",
    numero_911: data.numero_911 ?? data.NUMERO_911 ?? "",
    fecha_arribo: data.fecha_arribo ?? data.FECHA_ARRIBO ?? "",
    hora_arribo: data.hora_arribo ?? data.HORA_ARRIBO ?? "00:00",
  };
}

export async function guardarConocimiento(iphId, formulario, usuario = {}) {
  const payload = {
    ...formulario,
    id_usuario: usuario?.id_usuario ?? usuario?.id ?? null,
    id_estado: formulario.id_estado || 28,
    id_municipio: formulario.id_municipio
      || usuario?.id_municipio
      || usuario?.IdMunicipio
      || 41,
  };
  return api.put(`/iph/${iphId}/conocimiento_hecho`, payload);
}

export function camposConocimientoParaPdf(formulario) {
  const campos = [
    { label: "¿Cómo se enteró del hecho?", value: formulario.como_se_entero },
    ...(formulario.como_se_entero === "llamada_emergencia"
      ? [{ label: "911 No.", value: formulario.numero_911 }]
      : []),
    { label: "Fecha de conocimiento", value: formulario.fecha_conocimiento },
    { label: "Hora de conocimiento", value: formulario.hora_conocimiento },
    { label: "Fecha de arribo", value: formulario.fecha_arribo },
    { label: "Hora de arribo", value: formulario.hora_arribo },
  ];
  return campos
    .filter(({ value }) => value !== null && value !== undefined && value !== "")
    .map(({ label, value }) => ({ label, value: String(value) }));
}
