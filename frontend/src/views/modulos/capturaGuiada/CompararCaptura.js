function diferenciaEn(valorEsperado, valorRecibido, ruta) {
  if (valorEsperado === valorRecibido) return null;

  const esperadoEsArray = Array.isArray(valorEsperado);
  const recibidoEsArray = Array.isArray(valorRecibido);
  if (esperadoEsArray || recibidoEsArray) {
    if (!esperadoEsArray || !recibidoEsArray) return ruta;
    if (valorEsperado.length !== valorRecibido.length) {
      return `${ruta}[${Math.min(valorEsperado.length, valorRecibido.length)}]`;
    }
    for (let indice = 0; indice < valorEsperado.length; indice += 1) {
      const diferencia = diferenciaEn(valorEsperado[indice], valorRecibido[indice], `${ruta}[${indice}]`);
      if (diferencia) return diferencia;
    }
    return null;
  }

  const esperadoEsObjeto = valorEsperado !== null && typeof valorEsperado === "object";
  const recibidoEsObjeto = valorRecibido !== null && typeof valorRecibido === "object";
  if (esperadoEsObjeto || recibidoEsObjeto) {
    if (!esperadoEsObjeto || !recibidoEsObjeto) return ruta;
    const clavesEsperadas = Object.keys(valorEsperado);
    const clavesRecibidas = Object.keys(valorRecibido);
    for (const clave of clavesEsperadas) {
      const rutaPropiedad = ruta ? `${ruta}.${clave}` : clave;
      if (!Object.hasOwn(valorRecibido, clave)) return rutaPropiedad;
      const diferencia = diferenciaEn(valorEsperado[clave], valorRecibido[clave], rutaPropiedad);
      if (diferencia) return diferencia;
    }
    for (const clave of clavesRecibidas) {
      if (!Object.hasOwn(valorEsperado, clave)) return ruta ? `${ruta}.${clave}` : clave;
    }
    return null;
  }

  return ruta || "puesta_disposicion";
}

// El servidor devuelve las claves en otro orden: se compara el contenido, no el texto JSON.
export function primeraDiferenciaComplementoNarracion(esperado, recibido) {
  return diferenciaEn(JSON.parse(JSON.stringify(esperado)), recibido, "seccion_5_complemento");
}

export function primeraDiferenciaCapturaSeccion1(esperado, recibido) {
  return diferenciaEn(esperado, recibido, "puesta_disposicion");
}
