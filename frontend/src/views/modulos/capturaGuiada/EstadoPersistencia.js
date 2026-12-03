import api from "../../../store/api.js";
import { avanceSecciones, calcularEstadoSecciones } from "./EstadoSecciones.js";

export { avanceSecciones, calcularEstadoSecciones };

export async function cargarEstadoSecciones(iphId, cliente = api) {
  const rutas = {
    puestaDisposicion: `/iph/${iphId}/capturas/puesta_disposicion`,
    policias: `/iph/${iphId}/policias/lista`,
    capturaPolicias: `/iph/${iphId}/capturas/policias`,
    conocimiento: `/iph/${iphId}/conocimiento_hecho`,
    inspeccion: `/iph/${iphId}/inspeccion_lugar`,
    narracion: `/iph/${iphId}/narracion_primer_respondiente`,
    complementoNarracion: `/iph/${iphId}/capturas/seccion_5_complemento`,
  };
  const resultados = await Promise.allSettled(
    Object.entries(rutas).map(async ([clave, ruta]) => [clave, (await cliente.get(ruta)).data]),
  );
  const datos = {};
  resultados.forEach((resultado) => {
    if (resultado.status === "fulfilled") {
      const [clave, valor] = resultado.value;
      datos[clave] = valor;
    }
  });
  const secciones = calcularEstadoSecciones(datos);
  return {
    secciones,
    ...avanceSecciones(secciones),
    errores: resultados
      .filter((resultado) => resultado.status === "rejected")
      .map((resultado) => resultado.reason),
  };
}
