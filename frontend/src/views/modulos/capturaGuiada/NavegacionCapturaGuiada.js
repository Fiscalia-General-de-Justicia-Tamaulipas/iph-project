export function filtrarPreguntasActivas(preguntas, datos, respuestas, contexto) {
  return preguntas.filter((pregunta) =>
    pregunta.id === "resumen"
      || !pregunta.mostrarSi
      || pregunta.mostrarSi(datos, respuestas, contexto),
  );
}

export function obtenerIdSiguienteTrasTransicion(preguntasActivas, idTransicion, idInicioSeccion) {
  const indiceTransicion = preguntasActivas.findIndex((pregunta) => pregunta.id === idTransicion);
  if (indiceTransicion < 0) return null;

  const indiceInicio = preguntasActivas.findIndex((pregunta) => pregunta.id === idInicioSeccion);
  if (indiceInicio > indiceTransicion) return idInicioSeccion;

  return preguntasActivas[indiceTransicion + 1]?.id || null;
}

// Índice (en las activas) de la pregunta indicada; si está oculta, el de la siguiente activa.
export function indiceActivaDesde(preguntas, preguntasActivas, preguntaId) {
  const directo = preguntasActivas.findIndex((pregunta) => pregunta.id === preguntaId);
  if (directo >= 0) return directo;
  const posicion = preguntas.findIndex((pregunta) => pregunta.id === preguntaId);
  if (posicion < 0) return -1;
  const siguientes = new Set(preguntas.slice(posicion + 1).map((pregunta) => pregunta.id));
  return preguntasActivas.findIndex((pregunta) => siguientes.has(pregunta.id));
}
