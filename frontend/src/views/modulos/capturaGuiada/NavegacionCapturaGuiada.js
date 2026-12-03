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
