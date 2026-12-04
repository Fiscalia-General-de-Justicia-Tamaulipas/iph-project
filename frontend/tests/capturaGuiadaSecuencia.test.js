import assert from "node:assert/strict";
import test from "node:test";

import {
  accesoPantalla,
  calcularEstadoSecciones,
  faltantesSeccion3,
  faltantesSeccion4,
  primeraSeccionIncompleta,
  seccionHabilitada,
} from "../src/views/modulos/capturaGuiada/EstadoSecciones.js";

const nuevo = { 1: false, 2: false, 3: false, 4: false, 5: false };

test("IPH nuevo: solo la Sección 1 está habilitada", () => {
  assert.deepEqual([1, 2, 3, 4, 5].map((n) => seccionHabilitada(nuevo, n)), [true, false, false, false, false]);
  assert.equal(primeraSeccionIncompleta(nuevo), 1);
});

test("completar la Sección 1 desbloquea la 2 y nada más", () => {
  const estado = { ...nuevo, 1: true };
  assert.deepEqual([1, 2, 3, 4, 5].map((n) => seccionHabilitada(estado, n)), [true, true, false, false, false]);
});

test("una sección completa tras un hueco sigue bloqueada hasta llenar el hueco", () => {
  const estado = { ...nuevo, 1: true, 3: true };
  assert.equal(seccionHabilitada(estado, 3), false);
  assert.deepEqual(accesoPantalla(estado, { seccion: 4 }), { permitido: false, requiere: 2 });
});

test("bitácora libre; anexos y personas requieren la Sección 1", () => {
  assert.deepEqual(accesoPantalla(nuevo), { permitido: true, requiere: null });
  assert.deepEqual(accesoPantalla(nuevo, { requiereSeccion1: true }), { permitido: false, requiere: 1 });
  assert.deepEqual(accesoPantalla({ ...nuevo, 1: true }, { requiereSeccion1: true }), { permitido: true, requiere: null });
});

const conocimientoCompleto = {
  id: 7, iph_id: 1, id_estado: 28, id_municipio: 41, como_se_entero: "denuncia",
  fecha_conocimiento: "2026-12-01", hora_conocimiento: "10:00", fecha_arribo: "2026-12-01", hora_arribo: "10:30",
};

test("Sección 3: los datos agregados automáticamente no la completan", () => {
  const parcial = { id: 7, iph_id: 1, id_estado: 28, id_municipio: 41, id_usuario: 3, como_se_entero: "denuncia" };
  assert.equal(calcularEstadoSecciones({ conocimiento: parcial })[3], false);
  assert.deepEqual(faltantesSeccion3(parcial), ["Fecha de conocimiento", "Hora de conocimiento", "Fecha de arribo", "Hora de arribo"]);
  assert.equal(calcularEstadoSecciones({ conocimiento: conocimientoCompleto })[3], true);
});

test("Sección 3: el 911 solo es obligatorio en llamada de emergencia", () => {
  assert.deepEqual(faltantesSeccion3({ ...conocimientoCompleto, como_se_entero: "llamada_emergencia" }), ["Número del 911"]);
  assert.deepEqual(faltantesSeccion3({ ...conocimientoCompleto, como_se_entero: "LLAMADA DE EMERGENCIA", numero_911: "123" }), []);
});

const lugarCompleto = { id: 9, municipio: "VICTORIA", referencias: "Frente a la plaza", realizo_inspeccion: true, preservo_lugar: false };

test("Sección 4: ubicación y croquis opcionales; obligatorios en blanco la dejan incompleta", () => {
  assert.equal(calcularEstadoSecciones({ inspeccion: lugarCompleto })[4], true);
  assert.equal(calcularEstadoSecciones({ inspeccion: { ...lugarCompleto, referencias: "  " } })[4], false);
  assert.deepEqual(faltantesSeccion4({ id: 9, latitud: 23.7, longitud: -99.1 }),
    ["Municipio", "Referencias", "¿Realizó la inspección del lugar?"]);
});

test("Sección 4: '¿Preservó el lugar?' solo cuenta si se realizó la inspección", () => {
  assert.deepEqual(faltantesSeccion4({ ...lugarCompleto, preservo_lugar: null }), ["¿Preservó el lugar de la intervención?"]);
  assert.deepEqual(faltantesSeccion4({ ...lugarCompleto, realizo_inspeccion: "NO", preservo_lugar: null }), []);
});

test("un IPH sin registros (null) no tiene ninguna sección completa", () => {
  assert.deepEqual(calcularEstadoSecciones({ conocimiento: null, inspeccion: null, policias: [] }),
    { 1: false, 2: false, 3: false, 4: false, 5: false });
});
