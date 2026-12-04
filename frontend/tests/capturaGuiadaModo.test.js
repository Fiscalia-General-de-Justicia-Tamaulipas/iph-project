import assert from "node:assert/strict";
import test from "node:test";

import {
  CLAVE_MODO_CAPTURA,
  guardarModoCaptura,
  leerModoCaptura,
} from "../src/views/modulos/capturaGuiada/ModoCaptura.js";
import { inicioEnSeccion, seccionDePregunta } from "../src/views/modulos/capturaGuiada/EstadoSecciones.js";

function almacenEnMemoria() {
  const datos = new Map();
  return {
    getItem: (clave) => (datos.has(clave) ? datos.get(clave) : null),
    setItem: (clave, valor) => datos.set(clave, String(valor)),
  };
}

const almacenRoto = {
  getItem() { throw new Error("bloqueado"); },
  setItem() { throw new Error("bloqueado"); },
};

test("el modo de captura se conserva y por omisión es guiada", () => {
  const almacen = almacenEnMemoria();
  assert.equal(leerModoCaptura(almacen), "guiada");
  guardarModoCaptura("completa", almacen);
  assert.equal(almacen.getItem(CLAVE_MODO_CAPTURA), "completa");
  assert.equal(leerModoCaptura(almacen), "completa");
});

test("un valor desconocido o un almacenamiento bloqueado no rompen el modo", () => {
  const almacen = almacenEnMemoria();
  almacen.setItem(CLAVE_MODO_CAPTURA, "otro");
  assert.equal(leerModoCaptura(almacen), "guiada");
  assert.equal(leerModoCaptura(almacenRoto), "guiada");
  assert.doesNotThrow(() => guardarModoCaptura("completa", almacenRoto));
});

// Chat de ejemplo: cada sección termina con una pregunta que la guarda.
const preguntas = [
  { id: "saludo" }, { id: "fin1", guardarSeccionAlContinuar: 1 },
  { id: "s2" }, { id: "fin2", guardarSeccionAlContinuar: 2 },
  { id: "s3" }, { id: "s3b" }, { id: "fin3", guardarSeccionAlContinuar: 3 },
  { id: "s4" }, { id: "fin4", guardarSeccionAlContinuar: 4 },
  { id: "s5" }, { id: "fin5", guardarSeccionAlContinuar: 5 },
  { id: "resumen" },
];
const porSeccion = { 1: "saludo", 2: "s2", 3: "s3", 4: "s4", 5: "s5", completa: "resumen" };
const sinGuardar = { 1: false, 2: false, 3: false, 4: false, 5: false };

test("la sección de una pregunta se cuenta por las preguntas que guardan", () => {
  assert.equal(seccionDePregunta(preguntas, "saludo"), 1);
  assert.equal(seccionDePregunta(preguntas, "fin1"), 1);
  assert.equal(seccionDePregunta(preguntas, "s3b"), 3);
  assert.equal(seccionDePregunta(preguntas, "s5"), 5);
  assert.equal(seccionDePregunta(preguntas, "no-existe"), 0);
});

const dosGuardadas = { ...sinGuardar, 1: true, 2: true };

test("un IPH nuevo arranca en la Sección 1 aunque se pida otra sección", () => {
  assert.equal(inicioEnSeccion(sinGuardar, porSeccion, preguntas, null), "saludo");
  assert.equal(inicioEnSeccion(sinGuardar, porSeccion, preguntas, 4), "saludo");
});

test("un borrador que apunta a una sección bloqueada se ignora", () => {
  assert.equal(inicioEnSeccion(sinGuardar, porSeccion, preguntas, null, "s3b"), "saludo");
  assert.equal(inicioEnSeccion(sinGuardar, porSeccion, preguntas, null, "resumen"), "saludo");
});

test("con avance real retoma donde se quedó", () => {
  assert.equal(inicioEnSeccion(dosGuardadas, porSeccion, preguntas, null), "s3");
  assert.equal(inicioEnSeccion(dosGuardadas, porSeccion, preguntas, null, "s3b"), "s3b");
  assert.equal(inicioEnSeccion(dosGuardadas, porSeccion, preguntas, 3, "s3b"), "s3b");
});

test("se puede regresar a una sección completa y no saltar a una bloqueada", () => {
  assert.equal(inicioEnSeccion(dosGuardadas, porSeccion, preguntas, 1), "saludo");
  assert.equal(inicioEnSeccion(dosGuardadas, porSeccion, preguntas, 2, "s3b"), "s2");
  assert.equal(inicioEnSeccion(dosGuardadas, porSeccion, preguntas, 5), "s3");
});

test("si la pregunta inicial está oculta, el chat empieza en la siguiente activa", async () => {
  const { filtrarPreguntasActivas, indiceActivaDesde } = await import(
    "../src/views/modulos/capturaGuiada/NavegacionCapturaGuiada.js");
  const lista = [
    { id: "fin1", guardarSeccionAlContinuar: 1 },
    { id: "oculta", mostrarSi: () => false },
    { id: "visible" },
  ];
  const activas = filtrarPreguntasActivas(lista, {}, {}, {});
  assert.equal(activas[indiceActivaDesde(lista, activas, "oculta")].id, "visible");
  assert.equal(activas[indiceActivaDesde(lista, activas, "fin1")].id, "fin1");
  assert.equal(indiceActivaDesde(lista, activas, "no-existe"), -1);
});
