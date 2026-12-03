import assert from "node:assert/strict";
import test from "node:test";

import { filtrarPreguntasActivas, obtenerIdSiguienteTrasTransicion } from "../src/views/modulos/capturaGuiada/NavegacionCapturaGuiada.js";
import preguntasConocimiento from "../src/views/modulos/capturaGuiada/ConocimientoHechoPreguntas.js";
import { opcionesConocimiento } from "../src/views/modulos/capturaGuiada/ConocimientoHechoCatalogos.js";
import preguntasInspeccion from "../src/views/modulos/capturaGuiada/InspeccionLugarPreguntas.js";
import preguntasPolicias from "../src/views/modulos/capturaGuiada/PoliciasPreguntas.js";
import { crearPreguntasNarracion } from "../src/views/modulos/capturaGuiada/NarracionPreguntas.js";

const contextoVacio = { registrosAmbiguos: [] };

test("tras guardar Sección 1, la transición entra a la primera pregunta activa de Sección 2", () => {
  const preguntas = [
    { id: "transicion_seccion2", tipo: "continuar" },
    ...preguntasPolicias,
  ];
  const activas = filtrarPreguntasActivas(preguntas, {}, {}, contextoVacio);

  assert.equal(
    obtenerIdSiguienteTrasTransicion(activas, "transicion_seccion2", "seleccionar_registro_existente"),
    "misma_persona_seccion1",
  );
});

test("tras guardar Sección 2, muestra como_se_entero y sus siete opciones", () => {
  const activas = filtrarPreguntasActivas(preguntasConocimiento, {}, {}, {});
  const id = obtenerIdSiguienteTrasTransicion(activas, "transicion_seccion3", "como_se_entero");
  const pregunta = activas.find((item) => item.id === id);

  assert.equal(id, "como_se_entero");
  assert.equal(pregunta.tipo, "seleccion_botones");
  assert.equal(pregunta.opciones.length, 7);
});

test("tras guardar Sección 3, muestra ubicacion con el control de mapa", () => {
  const activas = filtrarPreguntasActivas(preguntasInspeccion, { inspeccion: {} }, {}, {});
  const id = obtenerIdSiguienteTrasTransicion(activas, "transicion_seccion4", "ubicacion");
  const pregunta = activas.find((item) => item.id === id);

  assert.equal(id, "ubicacion");
  assert.equal(pregunta.tipo, "ubicacion");
  assert.ok(!activas.some((item) => item.id === "confirmar_ubicacion"));
});

test("tras guardar Sección 4, muestra narrativa como primera pregunta de Sección 5", () => {
  const preguntas = crearPreguntasNarracion(0);
  const activas = filtrarPreguntasActivas(preguntas, { narracion: { bienes: [] } }, {}, {});
  const id = obtenerIdSiguienteTrasTransicion(activas, "transicion_seccion5", "narrativa");

  assert.equal(id, "narrativa");
  assert.equal(activas.find((item) => item.id === id).tipo, "texto_largo");
});

test("las condiciones conservan 911 y campos de arribo solo cuando corresponden", () => {
  const preguntas = preguntasConocimiento;
  const datosLlamada = { como_se_entero: "llamada_emergencia" };
  const activasLlamada = filtrarPreguntasActivas(preguntas, datosLlamada, { arribo_mismo_momento: "NO" }, {});
  assert.ok(activasLlamada.some((pregunta) => pregunta.id === "numero_911"));
  assert.ok(activasLlamada.some((pregunta) => pregunta.id === "fecha_arribo"));
  assert.ok(activasLlamada.some((pregunta) => pregunta.id === "hora_arribo"));

  const activasSinLlamada = filtrarPreguntasActivas(
    preguntas,
    { como_se_entero: "denuncia" },
    { arribo_mismo_momento: "SI" },
    {},
  );
  assert.ok(!activasSinLlamada.some((pregunta) => pregunta.id === "numero_911"));
  assert.ok(!activasSinLlamada.some((pregunta) => pregunta.id === "fecha_arribo"));
  assert.ok(!activasSinLlamada.some((pregunta) => pregunta.id === "hora_arribo"));
});

test("avanzar dentro de una sección conserva el orden de la lista activa", () => {
  const llamadaActiva = filtrarPreguntasActivas(
    preguntasConocimiento,
    { como_se_entero: "llamada_emergencia" },
    {},
    {},
  );
  const otraRespuesta = filtrarPreguntasActivas(
    preguntasConocimiento,
    { como_se_entero: "denuncia" },
    {},
    {},
  );

  assert.equal(llamadaActiva[llamadaActiva.findIndex((p) => p.id === "como_se_entero") + 1].id, "numero_911");
  assert.equal(otraRespuesta[otraRespuesta.findIndex((p) => p.id === "como_se_entero") + 1].id, "fecha_conocimiento");
});

test("la navegación por identificador no salta al control de confirmación de ubicación", () => {
  const preguntas = [
    ...preguntasInspeccion,
  ];
  const activas = filtrarPreguntasActivas(preguntas, { inspeccion: {} }, {}, {});
  const indiceTransicion = activas.findIndex((item) => item.id === "transicion_seccion4");
  const destino = obtenerIdSiguienteTrasTransicion(activas, "transicion_seccion4", "ubicacion");

  assert.equal(destino, "ubicacion");
  assert.equal(activas[indiceTransicion + 1].id, "ubicacion");
  assert.notEqual(destino, "confirmar_ubicacion");
  assert.ok(!activas.some((item) => item.id === "confirmar_ubicacion"));
  assert.equal(preguntasInspeccion.find((item) => item.id === "confirmar_ubicacion").destinoNo, "ubicacion");

  const conCoordenadas = filtrarPreguntasActivas(
    preguntas,
    { inspeccion: { latitud: "23.7", longitud: "-99.1" } },
    { ubicacion: "MAPA" },
    {},
  );
  assert.ok(conCoordenadas.some((item) => item.id === "confirmar_ubicacion"));
});

test("una pregunta oculta al reanudar cae en la siguiente pregunta activa y no vuelve a avanzar", () => {
  const preguntas = [
    { id: "transicion", tipo: "continuar" },
    { id: "condicional", mostrarSi: () => false },
    { id: "pendiente" },
  ];
  const activas = filtrarPreguntasActivas(preguntas, {}, {}, {});

  assert.equal(obtenerIdSiguienteTrasTransicion(activas, "transicion", "condicional"), "pendiente");
  assert.equal(obtenerIdSiguienteTrasTransicion(activas, "transicion", "pendiente"), "pendiente");
});

test("responder si se firma la narrativa no reemplaza los datos del narrador", () => {
  const pregunta = crearPreguntasNarracion(0).find(({ id }) => id === "narrador_firmo");
  assert.deepEqual(pregunta.alResponder("SI"), { "datos.firmo": true });
  assert.deepEqual(pregunta.alResponder("NO"), { "datos.firmo": false });
});
