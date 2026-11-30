export const TAMAULIPAS_LIMITES = Object.freeze({
  sur: 22.2,
  oeste: -100,
  norte: 27.7,
  este: -97.1,
});
export const TAMAULIPAS_CENTER = Object.freeze([23.7369, -99.1411]);

const DIRECCION_MAPEADA = [
  "calle",
  "no_exterior",
  "municipio",
  "localidad",
  "colonia",
  "entre_calle",
  "y_calle",
  "brecha",
];

let ultimaPeticionGeo = 0;
let colaGeocodificacion = Promise.resolve();

export function puntoDentroDeTamaulipas(latitud, longitud) {
  return Number.isFinite(latitud)
    && Number.isFinite(longitud)
    && latitud >= TAMAULIPAS_LIMITES.sur
    && latitud <= TAMAULIPAS_LIMITES.norte
    && longitud >= TAMAULIPAS_LIMITES.oeste
    && longitud <= TAMAULIPAS_LIMITES.este;
}

function solicitarGeocodificacion(solicitud) {
  const resultado = colaGeocodificacion.then(async () => {
    const espera = Math.max(0, 1100 - (Date.now() - ultimaPeticionGeo));
    if (espera) await new Promise((resolve) => window.setTimeout(resolve, espera));
    ultimaPeticionGeo = Date.now();
    return solicitud();
  });
  colaGeocodificacion = resultado.then(() => undefined, () => undefined);
  return resultado;
}

async function consultarNominatim(url, mensajeError) {
  const response = await solicitarGeocodificacion(() =>
    fetch(url, { headers: { Accept: "application/json" } }),
  );
  if (!response.ok) throw new Error(mensajeError);
  return response.json();
}

function estadoDeResultado(resultado) {
  return resultado?.address?.state || resultado?.address?.region || "";
}

export function mapearDireccionNominatim(resultado) {
  const address = resultado?.address || {};
  const calle = address.road || address.pedestrian || address.residential || address.highway || address.path;
  const localidad = address.city || address.town || address.village || address.municipality || address.city_district;
  const colonia = address.suburb || address.neighbourhood || address.quarter || address.hamlet || address.locality;
  const valores = {
    calle,
    no_exterior: address.house_number,
    municipio: address.municipality || address.county || address.city_district || address.city || address.town,
    localidad,
    colonia,
    entre_calle: address.between || address.crossing,
    y_calle: address.crossing,
    brecha: address.track || address.path,
  };
  return Object.fromEntries(Object.entries(valores).filter(([, valor]) =>
    valor !== undefined && valor !== null && valor !== "",
  ).map(([campo, valor]) => [campo, String(valor)]));
}

export async function verificarCoordenadasTamaulipas(latitud, longitud) {
  if (!puntoDentroDeTamaulipas(latitud, longitud)) {
    return { estado: "fuera_limites", direccion: {} };
  }

  const url = new URL("https://nominatim.openstreetmap.org/reverse");
  url.search = new URLSearchParams({
    format: "jsonv2",
    lat: String(latitud),
    lon: String(longitud),
    addressdetails: "1",
    zoom: "18",
    "accept-language": "es",
  }).toString();

  try {
    const resultado = await consultarNominatim(url, "No fue posible consultar la dirección del punto.");
    const estado = estadoDeResultado(resultado);
    if (/tamaulipas/i.test(estado)) {
      return { estado: "validada", direccion: mapearDireccionNominatim(resultado) };
    }
    if (estado) return { estado: "fuera_estado", direccion: {} };
    return { estado: "pendiente", direccion: {} };
  } catch (error) {
    return { estado: "pendiente", direccion: {}, error };
  }
}

export async function buscarDireccionTamaulipas(consulta) {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.search = new URLSearchParams({
    q: `${consulta}, Tamaulipas, México`,
    format: "jsonv2",
    addressdetails: "1",
    limit: "5",
    countrycodes: "mx",
    viewbox: "-100,27.7,-97.1,22.2",
    bounded: "1",
    "accept-language": "es",
  }).toString();
  const resultados = await consultarNominatim(url, "No fue posible buscar esa dirección.");
  const dentroDelEstado = resultados.find((resultado) => {
    const latitud = Number(resultado.lat);
    const longitud = Number(resultado.lon);
    return puntoDentroDeTamaulipas(latitud, longitud)
      && /tamaulipas/i.test(estadoDeResultado(resultado));
  });
  if (dentroDelEstado) {
    return {
      latitud: Number(dentroDelEstado.lat),
      longitud: Number(dentroDelEstado.lon),
      direccion: mapearDireccionNominatim(dentroDelEstado),
      estado: "validada",
    };
  }

  const pendiente = resultados.find((resultado) =>
    puntoDentroDeTamaulipas(Number(resultado.lat), Number(resultado.lon))
    && !estadoDeResultado(resultado),
  );
  if (pendiente) {
    return {
      latitud: Number(pendiente.lat),
      longitud: Number(pendiente.lon),
      direccion: {},
      estado: "pendiente",
    };
  }

  throw new Error("No encontramos esa dirección dentro de Tamaulipas. Prueba con otro término.");
}

export function camposDireccionMapa() {
  return [...DIRECCION_MAPEADA];
}
