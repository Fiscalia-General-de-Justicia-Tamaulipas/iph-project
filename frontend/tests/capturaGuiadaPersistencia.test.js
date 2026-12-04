import assert from "node:assert/strict";
import test from "node:test";

import api from "../src/store/api.js";
import { guardarCaptura, leerCaptura } from "../src/store/capturas.js";
import { cargarConocimiento, guardarConocimiento } from "../src/views/modulos/capturaGuiada/ConocimientoHechoPersistencia.js";
import { cargarInspeccionLugar, guardarInspeccionLugar } from "../src/views/modulos/capturaGuiada/InspeccionLugarPersistencia.js";
import {
  cargarNarracion,
  guardarComplementoNarracion,
  guardarNarrativa,
} from "../src/views/modulos/capturaGuiada/NarracionPersistencia.js";
import {
  cargarPolicias,
  datosParaCapturaPolicias,
  guardarPolicias,
} from "../src/views/modulos/capturaGuiada/PoliciasPersistencia.js";
import { cargarEstadoSecciones } from "../src/views/modulos/capturaGuiada/EstadoPersistencia.js";
import { primeraDiferenciaCapturaSeccion1, primeraDiferenciaComplementoNarracion } from "../src/views/modulos/capturaGuiada/CompararCaptura.js";
import {
  avanceSecciones,
  calcularEstadoSecciones,
  guardarYAvanzar,
  inicioSeccionGuiada,
} from "../src/views/modulos/capturaGuiada/EstadoSecciones.js";

function interceptarApi(t, implementacion) {
  const originales = { get: api.get, put: api.put, post: api.post };
  api.get = implementacion.get || originales.get;
  api.put = implementacion.put || originales.put;
  api.post = implementacion.post || originales.post;
  t.after(() => Object.assign(api, originales));
}

function capturaSeccion1() {
  return {
    fecha: "2026-12-02",
    hora: "10:30",
    responsable: {
      primer_apellido: "López",
      nombres: "Ana",
      adscripcion: "Policía Investigadora",
      cargo: "Agente",
      firma: "SI",
    },
    anexos: Object.fromEntries("ABCDEFG".split("").map((clave) => [clave, {
      entregado: "NO",
      cantidad: 0,
      respondido: true,
    }])),
  };
}

function policiaExistente(id = 55) {
  return {
    id,
    primer_apellido: "García",
    segundo_apellido: "",
    nombres: "Luis",
    institucion: "policia_estatal",
    grado_cargo: "Agente",
    unidad_arribo: "NO APLICA",
    es_primer_respondiente: true,
  };
}

function formularioPolicia() {
  return {
    nombres: "Luis",
    primer_apellido: "García",
    segundo_apellido: "",
    grado_cargo: "Agente",
    institucion: "policia_estatal",
    institucion_otra: "",
    unidad_arribo: "",
    entidad_federativa: "TAMAULIPAS",
    municipio_adscripcion: "Victoria",
    no_aplica: true,
    arribo_multiple: "NO",
    cantidad_elementos: null,
    registro_relacional_id: "55",
  };
}

test("Sección 1 guarda el JSON con las siete respuestas negativas y solo completa si están las siete", async (t) => {
  const datos = capturaSeccion1();
  let guardado;
  interceptarApi(t, {
    put: async (ruta, payload) => {
      assert.equal(ruta, "/iph/901/capturas/puesta_disposicion");
      guardado = payload;
      return { data: { pantalla: "puesta_disposicion", datos: payload } };
    },
    get: async (ruta) => {
      assert.equal(ruta, "/iph/901/capturas/puesta_disposicion");
      return { data: guardado };
    },
  });

  await guardarCaptura(901, "puesta_disposicion", datos);
  assert.deepEqual(await leerCaptura(901, "puesta_disposicion"), datos);
  assert.deepEqual(guardado, datos);
  assert.equal(calcularEstadoSecciones({ puestaDisposicion: guardado })[1], true);

  const sinAnexoG = structuredClone(datos);
  delete sinAnexoG.anexos.G;
  assert.equal(calcularEstadoSecciones({ puestaDisposicion: sinAnexoG })[1], false);
  assert.equal(primeraDiferenciaCapturaSeccion1(datos, guardado), null);
});

test("verificación de Sección 1 ignora el orden de propiedades de objetos", () => {
  assert.equal(primeraDiferenciaCapturaSeccion1(
    { puesta_disposicion: { fecha: "2026-12-02", anexos: { A: { entregado: "NO" } } } },
    { puesta_disposicion: { anexos: { A: { entregado: "NO" } }, fecha: "2026-12-02" } },
  ), null);
});

test("verificación de Sección 1 detecta valores estrictamente distintos y reporta la ruta", () => {
  assert.equal(primeraDiferenciaCapturaSeccion1(
    { anexos: { A: { entregado: "NO" } } },
    { anexos: { A: { entregado: "SI" } } },
  ), "puesta_disposicion.anexos.A.entregado");
  assert.equal(primeraDiferenciaCapturaSeccion1({ valor: null }, { valor: "" }), "puesta_disposicion.valor");
  assert.equal(primeraDiferenciaCapturaSeccion1({ valor: true }, { valor: "true" }), "puesta_disposicion.valor");
  assert.equal(primeraDiferenciaCapturaSeccion1({ valor: 0 }, { valor: "0" }), "puesta_disposicion.valor");
});

test("verificación de Sección 1 respeta orden de arreglos y detecta propiedades ausentes", () => {
  assert.equal(primeraDiferenciaCapturaSeccion1({ valores: ["A", "B"] }, { valores: ["B", "A"] }), "puesta_disposicion.valores[0]");
  assert.equal(primeraDiferenciaCapturaSeccion1({ valores: ["A", "B"] }, { valores: ["A"] }), "puesta_disposicion.valores[1]");
  assert.equal(primeraDiferenciaCapturaSeccion1({ anexos: { G: { respondido: true } } }, { anexos: {} }), "puesta_disposicion.anexos.G");
});

test("verificación conserva literalmente las respuestas negativas de los anexos", () => {
  const anexoNegativo = { entregado: "NO", cantidad: 0, respondido: true };
  assert.equal(primeraDiferenciaCapturaSeccion1(
    { anexos: { A: anexoNegativo } },
    { anexos: { A: { respondido: true, cantidad: 0, entregado: "NO" } } },
  ), null);
  assert.equal(primeraDiferenciaCapturaSeccion1(
    { anexos: { A: anexoNegativo } },
    { anexos: { A: { entregado: "NO", cantidad: 0, respondido: false } } },
  ), "puesta_disposicion.anexos.A.respondido");
});

test("Sección 2 actualiza el primer respondiente existente y confirma la captura relacional y JSON", async (t) => {
  let registros = [policiaExistente()];
  let captura;
  const llamadas = [];
  interceptarApi(t, {
    put: async (ruta, payload) => {
      llamadas.push(["PUT", ruta]);
      if (ruta.endsWith("/capturas/policias")) {
        captura = payload;
        return { data: { datos: payload } };
      }
      const actualizado = { ...registros[0], ...payload };
      registros = [actualizado];
      return { data: actualizado };
    },
    get: async (ruta) => {
      llamadas.push(["GET", ruta]);
      if (ruta.endsWith("/policias/lista")) return { data: registros };
      if (ruta.endsWith("/capturas/policias")) return { data: captura };
      throw new Error(`Ruta inesperada ${ruta}`);
    },
  });

  const resultado = await guardarPolicias(901, formularioPolicia(), {
    registros,
    registroId: "55",
    listaCargada: true,
    capturaGuiada: true,
  });

  assert.equal(resultado.guardadoCompleto, true);
  assert.equal(registros.length, 1);
  assert.ok(llamadas.some(([metodo, ruta]) => metodo === "PUT" && ruta.endsWith("/policias/lista/55")));
  assert.deepEqual(captura, datosParaCapturaPolicias(formularioPolicia()));
  assert.equal(calcularEstadoSecciones({ policias: registros, capturaPolicias: captura })[2], true);
});

test("Sección 2 recupera el primer respondiente desde la lista y la captura JSON", async (t) => {
  const registro = policiaExistente();
  const captura = datosParaCapturaPolicias(formularioPolicia());
  interceptarApi(t, {
    get: async (ruta) => ruta.endsWith("/policias/lista")
      ? { data: [registro] }
      : ruta.endsWith("/capturas/policias")
        ? { data: captura }
        : { data: null },
  });

  const cargado = await cargarPolicias(901);
  assert.equal(cargado.formulario.primer_apellido, registro.primer_apellido);
  assert.equal(cargado.formulario.entidad_federativa, captura.entidad_federativa);
  assert.equal(cargado.registroId, String(registro.id));
  assert.equal(cargado.errorCarga, "");
});

test("reintentar Sección 2 después de perder la respuesta del POST relee y actualiza, sin duplicar", async (t) => {
  let registros = [];
  let captura;
  let posts = 0;
  let putsRelacionales = 0;
  interceptarApi(t, {
    post: async (_ruta, payload) => {
      posts += 1;
      registros.push({ id: 72, ...payload });
      throw new Error("respuesta perdida después del commit");
    },
    put: async (ruta, payload) => {
      if (ruta.endsWith("/capturas/policias")) {
        captura = payload;
        return { data: {} };
      }
      putsRelacionales += 1;
      registros = [{ ...registros[0], ...payload }];
      return { data: registros[0] };
    },
    get: async (ruta) => {
      if (ruta.endsWith("/policias/lista")) return { data: registros };
      if (ruta.endsWith("/capturas/policias")) return { data: captura };
      throw new Error(`Ruta inesperada ${ruta}`);
    },
  });

  const resultado = await guardarPolicias(901, {
    ...formularioPolicia(),
    registro_relacional_id: "",
  }, { listaCargada: true, capturaGuiada: true });
  assert.equal(resultado.guardadoCompleto, true);
  assert.equal(posts, 1);
  assert.equal(putsRelacionales, 1);
  assert.equal(registros.length, 1);
});

test("Sección 3 usa PUT conocimiento_hecho y su lectura GET devuelve los campos capturados", async (t) => {
  const formulario = {
    id_institucion_informante: 2,
    fecha_conocimiento: "2026-12-02",
    hora_conocimiento: "10:30",
    id_cargo: 3,
    id_estado: "28",
    id_municipio: "41",
    como_se_entero: "llamada_emergencia",
    numero_911: "911-123",
    fecha_arribo: "2026-12-02",
    hora_arribo: "10:45",
  };
  let guardado;
  interceptarApi(t, {
    put: async (ruta, payload) => {
      assert.equal(ruta, "/iph/901/conocimiento_hecho");
      guardado = { ...payload, id: 3 };
      return { data: guardado };
    },
    get: async (ruta) => {
      assert.equal(ruta, "/iph/901/conocimiento_hecho");
      return { data: guardado };
    },
  });

  await guardarConocimiento(901, formulario, { id: 10 });
  assert.equal(guardado.fecha_conocimiento, formulario.fecha_conocimiento);
  assert.equal(guardado.hora_arribo, formulario.hora_arribo);
  assert.equal(guardado.como_se_entero, formulario.como_se_entero);
  assert.ok(calcularEstadoSecciones({ conocimiento: guardado })[3]);
});

test("Sección 3 recarga todos los campos persistidos mediante GET", async (t) => {
  const fila = {
    id: 3,
    id_institucion_informante: 2,
    fecha_conocimiento: "2026-12-02",
    hora_conocimiento: "10:30",
    id_cargo: 3,
    id_estado: 28,
    id_municipio: 41,
    como_se_entero: "llamada_emergencia",
    numero_911: "911-123",
    fecha_arribo: "2026-12-02",
    hora_arribo: "10:45",
  };
  interceptarApi(t, {
    get: async (ruta) => {
      assert.equal(ruta, "/iph/901/conocimiento_hecho");
      return { data: fila };
    },
  });
  const recuperado = await cargarConocimiento(901);
  assert.equal(recuperado.numero_911, fila.numero_911);
  assert.equal(recuperado.hora_arribo, fila.hora_arribo);
});

test("Sección 4 envía ubicación, referencias, condiciones y booleanos por PUT inspeccion_lugar", async (t) => {
  const formulario = {
    fecha_inspeccion: "2026-12-02",
    hora_inspeccion: "10:45",
    tipo_lugar: "abierto",
    tipo_suelo: "tierra",
    condiciones_suelo: "seco",
    clima: "soleado",
    iluminacion: "natural",
    municipio: "Victoria",
    localidad: "Centro",
    colonia: "Centro",
    calle: "Hidalgo",
    entre_calle: "Juárez",
    y_calle: "Morelos",
    brecha: "",
    kilometro: "",
    no_exterior: "12",
    manzana: "3",
    lote: "8",
    latitud: "23.7",
    longitud: "-99.1",
    referencias: "Frente a la plaza",
    realizo_inspeccion: true,
    encontro_objeto: false,
    preservo_lugar: true,
    realizo_priorizacion: false,
    tipo_riesgo: "sociales",
    especifique_riesgo: "Afluencia de personas",
    croquis_imagen_url: "https://example.test/croquis.png",
  };
  let guardado;
  interceptarApi(t, {
    put: async (ruta, payload) => {
      assert.equal(ruta, "/iph/901/inspeccion_lugar");
      guardado = { ...payload, id: 8 };
      return { data: guardado };
    },
    get: async (ruta) => {
      assert.equal(ruta, "/iph/901/inspeccion_lugar");
      return { data: guardado };
    },
  });

  await guardarInspeccionLugar(901, formulario);
  assert.equal(guardado.latitud, formulario.latitud);
  assert.equal(guardado.referencias, formulario.referencias);
  assert.equal(guardado.realizo_priorizacion, false);
  assert.ok(calcularEstadoSecciones({ inspeccion: guardado })[4]);
});

test("Sección 4 recupera las coordenadas, referencias y booleanos por GET", async (t) => {
  const fila = {
    id: 8,
    latitud: "23.7",
    longitud: "-99.1",
    referencias: "Frente a la plaza",
    realizo_inspeccion: true,
    encontro_objeto: false,
    preservo_lugar: true,
    realizo_priorizacion: false,
  };
  interceptarApi(t, {
    get: async (ruta) => {
      assert.equal(ruta, "/iph/901/inspeccion_lugar");
      return { data: fila };
    },
  });
  const recuperado = await cargarInspeccionLugar(901);
  assert.equal(recuperado.latitud, fila.latitud);
  assert.equal(recuperado.referencias, fila.referencias);
  assert.equal(recuperado.encontro_objeto, false);
  assert.equal(recuperado.realizo_priorizacion, false);
});

test("Sección 5 preserva las claves preexistentes del Anexo G al guardar el complemento", async (t) => {
  const existente = { anexo_g: { texto: "continuación previa" }, otra_clave: { conservar: true } };
  const formulario = {
    narrativa: "Narrativa de prueba",
    datos: { primer_apellido: "García", nombres: "Luis", firmo: true },
    bienes: [{ bien_juridico: "Patrimonio", tipo_delito: "Robo" }],
  };
  let narracionGuardada;
  let complementoGuardado;
  interceptarApi(t, {
    get: async (ruta) => {
      if (ruta.endsWith("/seccion_5_complemento")) return { data: complementoGuardado || existente };
      if (ruta.endsWith("/narracion_primer_respondiente")) return { data: narracionGuardada };
      throw new Error(`Ruta inesperada ${ruta}`);
    },
    put: async (ruta, payload) => {
      if (ruta.endsWith("/narracion_primer_respondiente")) {
        narracionGuardada = { narrativa: payload.narrativa, id: 11 };
        return { data: narracionGuardada };
      }
      if (ruta.endsWith("/capturas/seccion_5_complemento")) {
        complementoGuardado = payload;
        return { data: { datos: payload } };
      }
      throw new Error(`Ruta inesperada ${ruta}`);
    },
  });

  await guardarNarrativa(901, formulario.narrativa);
  await guardarComplementoNarracion(901, formulario, {});
  assert.deepEqual(complementoGuardado.anexo_g, existente.anexo_g);
  assert.deepEqual(complementoGuardado.otra_clave, existente.otra_clave);
  assert.deepEqual(complementoGuardado.datos, formulario.datos);
  assert.deepEqual(complementoGuardado.bienes, formulario.bienes);
  assert.equal(narracionGuardada.narrativa, formulario.narrativa);
});

test("Sección 5 recupera narrativa y complemento desde sus persistencias separadas", async (t) => {
  const complemento = {
    anexo_g: { texto: "continúa aquí" },
    datos: { primer_apellido: "García", nombres: "Luis", firmo: true },
    bienes: [{ bien_juridico: "Patrimonio" }],
  };
  interceptarApi(t, {
    get: async (ruta) => ruta.endsWith("/narracion_primer_respondiente")
      ? { data: { id: 11, narrativa: "Narrativa persistida" } }
      : ruta.endsWith("/capturas/seccion_5_complemento")
        ? { data: complemento }
        : { data: null },
  });
  const recuperado = await cargarNarracion(901, "iph-guiado:901");
  assert.equal(recuperado.formulario.narrativa, "Narrativa persistida");
  assert.equal(recuperado.formulario.datos.primer_apellido, complemento.datos.primer_apellido);
  assert.equal(recuperado.formulario.datos.nombres, complemento.datos.nombres);
  assert.deepEqual(recuperado.formulario.bienes, complemento.bienes);
  assert.equal(recuperado.complementoOriginal.anexo_g.texto, "continúa aquí");
  assert.deepEqual(recuperado.errores, []);
});

test("un fallo conserva la sección actual y no avanza; el reintento avanza solo tras éxito", async () => {
  let intentos = 0;
  let avances = 0;
  const guardar = async () => {
    intentos += 1;
    return intentos === 1
      ? { ok: false, mensaje: "No se guardó la Sección 4." }
      : { ok: true };
  };

  const fallo = await guardarYAvanzar(guardar, () => { avances += 1; });
  assert.equal(fallo.ok, false);
  assert.equal(avances, 0);
  const reintento = await guardarYAvanzar(guardar, () => { avances += 1; });
  assert.equal(reintento.ok, true);
  assert.equal(avances, 1);
});

test("palomitas, reanudación y porcentaje derivan de cinco secciones confirmadas", () => {
  const estado = { 1: true, 2: false, 3: false, 4: false, 5: false };
  assert.deepEqual(avanceSecciones(estado), {
    completas: 1,
    porcentaje: 20,
    pendientes: 4,
    primeraPendiente: 2,
  });
  assert.equal(avanceSecciones({ 1: true, 2: true, 3: true, 4: true, 5: true }).porcentaje, 100);
  assert.equal(avanceSecciones({ 1: false, 2: false, 3: false, 4: false, 5: false }).primeraPendiente, 1);
  const ids = { 1: "saludo", 2: "policia", 3: "conocimiento", 4: "ubicacion", 5: "narrativa", completa: "resumen" };
  assert.equal(inicioSeccionGuiada(estado, ids), "policia");
  assert.equal(inicioSeccionGuiada(estado, ids, "pregunta_guardada_localmente"), "pregunta_guardada_localmente");
  assert.equal(inicioSeccionGuiada({ 1: true, 2: true, 3: true, 4: true, 5: true }, ids), "resumen");
});

test("estado del menú se reconstruye con GET de cada persistencia existente", async (t) => {
  const datos = {
    puestaDisposicion: capturaSeccion1(),
    policias: [policiaExistente()],
    capturaPolicias: datosParaCapturaPolicias(formularioPolicia()),
    conocimiento: {
      id: 3, como_se_entero: "llamada_emergencia", numero_911: "123456",
      fecha_conocimiento: "2026-12-01", hora_conocimiento: "10:00", fecha_arribo: "2026-12-01", hora_arribo: "10:20",
    },
    inspeccion: { id: 8, municipio: "VICTORIA", referencias: "Frente a la plaza", realizo_inspeccion: false },
    narracion: { id: 11, narrativa: "Narrativa" },
    complementoNarracion: { datos: {}, bienes: [] },
  };
  const rutasConsultadas = [];
  interceptarApi(t, {
    get: async (ruta) => {
      rutasConsultadas.push(ruta);
      if (ruta.endsWith("/capturas/puesta_disposicion")) return { data: datos.puestaDisposicion };
      if (ruta.endsWith("/policias/lista")) return { data: datos.policias };
      if (ruta.endsWith("/capturas/policias")) return { data: datos.capturaPolicias };
      if (ruta.endsWith("/conocimiento_hecho")) return { data: datos.conocimiento };
      if (ruta.endsWith("/inspeccion_lugar")) return { data: datos.inspeccion };
      if (ruta.endsWith("/narracion_primer_respondiente")) return { data: datos.narracion };
      if (ruta.endsWith("/capturas/seccion_5_complemento")) return { data: datos.complementoNarracion };
      throw new Error(`Ruta inesperada ${ruta}`);
    },
  });
  const progreso = await cargarEstadoSecciones(901);
  assert.deepEqual(progreso.secciones, { 1: true, 2: true, 3: true, 4: true, 5: true });
  assert.equal(progreso.porcentaje, 100);
  assert.equal(rutasConsultadas.length, 7);
});

test("registros parciales de las Secciones 3 y 4 ya no cuentan como completos", async (t) => {
  interceptarApi(t, {
    get: async (ruta) => {
      if (ruta.endsWith("/conocimiento_hecho")) return { data: { id: 3, como_se_entero: "llamada_emergencia" } };
      if (ruta.endsWith("/inspeccion_lugar")) return { data: { id: 8, referencias: "Frente a la plaza" } };
      return { data: null };
    },
  });
  const progreso = await cargarEstadoSecciones(902);
  assert.equal(progreso.secciones[3], false);
  assert.equal(progreso.secciones[4], false);
  assert.equal(progreso.primeraPendiente, 1);
});


test("Sección 5 acepta las claves reordenadas por el servidor y detecta cambios reales", () => {
  const enviado = {
    datos: { primer_apellido: "FICTICIO", nombres: "ANA", firmo: true },
    bienes: [{ bien_juridico: "EL PATRIMONIO", tipo_delito: "FRAUDE", id: "1" }],
    anexo_g: { texto: "previo" },
  };
  const leido = {
    anexo_g: { texto: "previo" },
    bienes: [{ bien_juridico: "EL PATRIMONIO", id: "1", tipo_delito: "FRAUDE" }],
    datos: { firmo: true, nombres: "ANA", primer_apellido: "FICTICIO" },
  };
  assert.equal(primeraDiferenciaComplementoNarracion(enviado, leido), null);
  assert.equal(
    primeraDiferenciaComplementoNarracion(enviado, { ...leido, datos: { ...leido.datos, nombres: "OTRA" } }),
    "seccion_5_complemento.datos.nombres",
  );
  assert.equal(
    primeraDiferenciaComplementoNarracion(enviado, { ...leido, anexo_g: {} }),
    "seccion_5_complemento.anexo_g.texto",
  );
  assert.equal(primeraDiferenciaComplementoNarracion(enviado, null), "seccion_5_complemento");
});
