"""Traduce los datos guardados del IPH a los campos de pdf_layout.CAMPOS.

Cada dato se asigna por clave exacta. Lo que no tiene lugar en la plantilla se
reporta por nombre (nunca por valor) y jamás se imprime.
"""

from datetime import date, datetime, time
import re
import unicodedata

VACIOS = (None, "")

# Datos internos que no son contenido del informe.
IGNORADOS = {
    "id", "iph_id", "respondido", "entregado", "cantidad", "seleccionar_seccion1", "firma", "firmo", "sello",
    "respondiente_firma", "entrega_firma", "recibe_firma", "firma_entrevistado", "firma_derechos",
    "registro_relacional_id", "id_usuario", "id_institucion_informante", "id_cargo", "id_estado", "id_municipio",
    "es_primer_respondiente", "id_tipo_actor", "croquis_imagen_url", "continua_en_anexo_g", "anexoGuardado",
    "responsable_sesion", "sin_datos", "sin_fecha_nacimiento", "pol_responsable", "hechos_ciertos",
}


def normalizar(valor):
    texto = unicodedata.normalize("NFKD", str(valor if valor is not None else ""))
    texto = "".join(c for c in texto if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]+", "_", texto.lower()).strip("_")


def si_no(valor):
    """True, False o None. Sin responder es None; nunca se convierte en No."""
    if isinstance(valor, bool):
        return valor
    clave = normalizar(valor)
    if clave in {"si", "true", "1", "x"}:
        return True
    if clave in {"no", "false", "0"}:
        return False
    return None


def fecha(valor):
    """DDMMAAAA, o cadena vacía si no es una fecha reconocible."""
    if isinstance(valor, (date, datetime)):
        return valor.strftime("%d%m%Y")
    texto = str(valor or "").strip()
    for patron, orden in ((r"(\d{4})-(\d{2})-(\d{2})", (3, 2, 1)), (r"(\d{2})/(\d{2})/(\d{4})", (1, 2, 3))):
        hallado = re.match(patron, texto)
        if hallado:
            return "".join(hallado.group(i) for i in orden)
    return ""


def hora(valor):
    if isinstance(valor, (time, datetime)):
        return valor.strftime("%H%M")
    hallado = re.match(r"(\d{1,2}):(\d{2})", str(valor or "").strip())
    return hallado.group(1).zfill(2) + hallado.group(2) if hallado else ""


def tres(valor):
    return str(int(valor)).zfill(3)


def entero(valor):
    try:
        return max(0, int(valor))
    except (TypeError, ValueError):
        return 0


def edad_en(nacimiento, referencia):
    n, r = fecha(nacimiento), fecha(referencia)
    if not n or not r:
        return ""
    nac, ref = (int(n[4:]), int(n[2:4]), int(n[:2])), (int(r[4:]), int(r[2:4]), int(r[:2]))
    anios = ref[0] - nac[0] - (ref[1:] < nac[1:])
    return str(anios) if anios >= 0 else ""


class Lector:
    """Lee un diccionario y recuerda qué claves se usaron."""

    def __init__(self, datos, ruta):
        self.datos = datos if isinstance(datos, dict) else {}
        self.ruta = ruta
        self.usados = set()
        self.hijos = []

    def __call__(self, clave, defecto=""):
        self.usados.add(clave)
        valor = self.datos.get(clave)
        return defecto if valor in VACIOS else valor

    def hijo(self, clave):
        self.usados.add(clave)
        lector = Lector(self.datos.get(clave), f"{self.ruta}.{clave}")
        self.hijos.append(lector)
        return lector

    def lista(self, clave):
        self.usados.add(clave)
        valores = self.datos.get(clave)
        lectores = [Lector(v, f"{self.ruta}.{clave}[]") for v in (valores if isinstance(valores, list) else [])]
        self.hijos.extend(lectores)
        return lectores

    def sin_usar(self):
        def hojas(valor, ruta):
            if isinstance(valor, dict):
                for clave, interno in valor.items():
                    if clave not in IGNORADOS:
                        yield from hojas(interno, f"{ruta}.{clave}")
            elif isinstance(valor, list):
                for interno in valor:
                    yield from hojas(interno, f"{ruta}[]")
            elif valor not in VACIOS and valor is not False:
                yield ruta
        for clave, valor in self.datos.items():
            if clave not in self.usados and clave not in IGNORADOS:
                yield from hojas(valor, f"{self.ruta}.{clave}")
        for lector in self.hijos:
            yield from lector.sin_usar()


class Hoja:
    """Valores de un juego de páginas de la plantilla (un anexo o el informe base)."""

    def __init__(self, paginas):
        self.paginas = tuple(paginas)
        self.valores = {}

    def poner(self, campo, valor):
        if valor not in VACIOS and valor is not False:
            self.valores[campo] = valor

    def marcar(self, prefijo, valor):
        """Marca .si o .no; si no hay respuesta, ambos recuadros quedan vacíos."""
        respuesta = si_no(valor)
        if respuesta is not None:
            self.poner(f"{prefijo}.{'si' if respuesta else 'no'}", True)
        return respuesta

    def opcion(self, prefijo, valor, opciones):
        destino = opciones.get(normalizar(valor))
        if destino:
            self.poner(f"{prefijo}.{destino}", True)
        return destino


PERSONA = ("primer_apellido", "segundo_apellido", "nombres")


def _persona(hoja, prefijo, lector, campos=PERSONA + ("adscripcion", "cargo"), origen=""):
    for campo in campos:
        hoja.poner(f"{prefijo}.{campo}", lector(f"{origen}{campo}"))


def _domicilio(hoja, prefijo, lector, claves):
    for campo, clave in claves.items():
        hoja.poner(f"{prefijo}.{campo}", lector(clave))


def _documento(hoja, prefijo, lector):
    if si_no(lector("se_identifico")) is False:
        hoja.poner(f"{prefijo}.documento.no", True)
        lector("documento"), lector("documento_otro")
        return
    documento = lector("documento")
    otro = lector("documento_otro")
    destino = hoja.opcion(f"{prefijo}.documento", documento,
                          {"ine": "ine", "licencia_para_conducir": "licencia", "pasaporte": "pasaporte"})
    if not destino and documento:
        hoja.poner(f"{prefijo}.documento.otro", otro if normalizar(documento) == "otro" and otro else documento)
    hoja.poner(f"{prefijo}.no_identificacion", lector("no_identificacion"))


def _nacionalidad_sexo(hoja, prefijo, lector, clave_cual):
    destino = hoja.opcion(f"{prefijo}.nacionalidad", lector("nacionalidad"), {
        "nacional": "mexicana", "mexicana": "mexicana", "extranjero": "extranjera", "extranjera": "extranjera"})
    cual = lector(clave_cual)
    if destino == "extranjera":
        hoja.poner(f"{prefijo}.nacionalidad.cual", cual)
    hoja.opcion(f"{prefijo}.sexo", lector("sexo"), {"mujer": "mujer", "hombre": "hombre"})


def _traslado(hoja, prefijo, valor, otro):
    destino = hoja.opcion(prefijo, valor, {"ministerio_publico": "fiscalia", "hospital": "hospital",
                                          "juzgado": "otra", "domicilio": "otra", "otro": "otra"})
    if destino == "otra":
        hoja.poner(f"{prefijo}.cual", otro or (valor if normalizar(valor) != "otro" else ""))
    elif otro:
        hoja.poner(f"{prefijo}.cual", otro)


def _grupos(elementos, tamano, clave=lambda _: None):
    """Parte una lista en grupos del tamaño de la hoja sin mezclar claves distintas."""
    grupos = []
    for elemento in elementos:
        if grupos and len(grupos[-1]) < tamano and clave(grupos[-1][0]) == clave(elemento):
            grupos[-1].append(elemento)
        else:
            grupos.append([elemento])
    return grupos


def _base(h, iph, puesta, policias, conocimiento, acta, lugar, narracion):
    h.poner("folio", getattr(iph, "folio_interno", ""))
    h.poner("referencia", puesta("no_referencia") or getattr(iph, "no_referencia", ""))
    h.poner("puesta.no_expediente", puesta("no_expediente") or getattr(iph, "no_expediente", ""))
    h.poner("puesta.fecha", fecha(puesta("fecha") or getattr(iph, "fecha_puesta_disposicion", "")))
    h.poner("puesta.hora", hora(puesta("hora") or getattr(iph, "hora_puesta_disposicion", "")))
    anexa = h.marcar("puesta.documentacion", puesta("documentacion_complementaria"))
    tipos = puesta("tipos_documentacion", [])
    otra = puesta("tipo_documentacion_otra")
    if anexa and isinstance(tipos, list):
        for tipo in tipos:
            h.opcion("puesta.documentacion", tipo, {
                "fotografias": "fotografias", "audio": "audio", "videos": "videos",
                "certificados_medicos": "certificados_medicos", "otra": "otra"})
            if normalizar(tipo) == "otra":
                h.poner("puesta.documentacion.cual", otra)
    _persona(h, "puesta.responsable", puesta.hijo("responsable"))
    _persona(h, "puesta.receptor", puesta.hijo("receptor"), PERSONA + ("institucion", "adscripcion", "cargo"))

    _persona(h, "policia", policias, PERSONA)
    h.poner("policia.grado", policias("grado_cargo"))
    unidad = policias("unidad_arribo")
    if policias("no_aplica") is True or normalizar(unidad) == "no_aplica":
        h.poner("policia.no_aplica", True)
    else:
        h.poner("policia.unidad", unidad)
    institucion = normalizar(policias("institucion"))
    entidad, municipio = policias("entidad_federativa"), policias("municipio_adscripcion")
    otra_institucion = policias("institucion_otra")
    adscripcion = ", ".join(str(v) for v in (municipio, entidad) if v)
    if institucion == "otra":
        h.poner("policia.adscripcion.otra", ", ".join(v for v in (otra_institucion, adscripcion) if v))
    elif institucion in {"guardia_nacional", "policia_federal_ministerial"}:
        h.poner(f"policia.institucion.{institucion}", True)
    elif institucion in {"policia_ministerial", "policia_mando_unico", "policia_estatal", "policia_municipal"}:
        h.poner(f"policia.institucion.{institucion}", True)
        h.poner(f"policia.adscripcion.{institucion}", adscripcion)
    cuantos = policias("cantidad_elementos")
    if h.marcar("policia.arribo", policias("arribo_multiple")) and entero(cuantos):
        h.poner("policia.cuantos", tres(entero(cuantos)))

    medio = normalizar(conocimiento("como_se_entero"))
    h.opcion("conocimiento.medio", medio, {m: m for m in (
        "denuncia", "flagrancia", "localizacion", "mandamiento_judicial", "llamada_emergencia",
        "descubrimiento", "aportacion")} | {"llamada_de_emergencia": "llamada_emergencia"})
    h.poner("conocimiento.numero_911", conocimiento("numero_911"))
    for momento in ("conocimiento", "arribo"):
        h.poner(f"conocimiento.fecha_{momento}", fecha(conocimiento(f"fecha_{momento}")))
        h.poner(f"conocimiento.hora_{momento}", hora(conocimiento(f"hora_{momento}")))

    calle = [lugar("calle") or acta("calle_tramo")]
    calle += [f"{n} {v}" for n, v in (("KM", lugar("kilometro")), ("BRECHA", lugar("brecha"))) if v]
    h.poner("lugar.calle", ", ".join(str(v) for v in calle if v))
    h.poner("lugar.no_exterior", lugar("no_exterior") or acta("no_exterior"))
    h.poner("lugar.no_interior", acta("no_interior"))
    h.poner("lugar.codigo_postal", acta("codigo_postal"))
    colonias = list(dict.fromkeys(str(v) for v in (lugar("colonia"), lugar("localidad")) if v))
    h.poner("lugar.colonia", ", ".join(colonias) or acta("colonia_localidad"))
    h.poner("lugar.municipio", lugar("municipio") or acta("municipio"))
    h.poner("lugar.entidad", acta("entidad_federativa"))
    entre = " Y ".join(str(v) for v in (lugar("entre_calle"), lugar("y_calle")) if v)
    referencias = [f"ENTRE {entre}" if entre else ""]
    referencias += [f"{n} {v}" for n, v in (("MZ.", lugar("manzana")), ("LT.", lugar("lote"))) if v]
    referencias.append(lugar("referencias") or acta("referencias"))
    h.poner("lugar.referencias", ". ".join(str(v) for v in referencias if v))
    h.poner("lugar.latitud", lugar("latitud") or acta("latitud"))
    h.poner("lugar.longitud", lugar("longitud") or acta("longitud"))
    for campo in ("realizo_inspeccion", "encontro_objeto", "preservo_lugar", "realizo_priorizacion"):
        h.marcar(f"lugar.{campo}", lugar(campo, None))
    h.opcion("lugar.riesgo", lugar("tipo_riesgo"), {"sociales": "sociales", "naturales": "naturales"})
    h.poner("lugar.especifique_riesgo", lugar("especifique_riesgo"))
    h.poner("narrativa", narracion("narrativa"))


DOM_PERSONA = {"calle": "calle", "no_exterior": "no_exterior", "no_interior": "no_interior",
               "codigo_postal": "codigo_postal", "colonia": "colonia", "municipio": "municipio",
               "entidad": "entidad", "referencias": "referencias"}
DOM_LUGAR = {"calle": "lugar_calle", "no_exterior": "lugar_exterior", "no_interior": "lugar_interior",
             "codigo_postal": "lugar_cp", "colonia": "lugar_colonia", "municipio": "lugar_municipio",
             "entidad": "lugar_entidad", "referencias": "lugar_referencias"}


def _anexo_a(captura, paginas):
    detenidos = captura.lista("detenciones")
    en_captura = captura.hijo("form")
    # "form" conserva a la persona que se está capturando y aún no se agregó a la lista.
    if any(en_captura.datos.get(c) for c in PERSONA + ("rnd", "fecha", "descripcion", "alias")):
        detenidos.append(en_captura)
    hojas = []
    for indice, d in enumerate(detenidos, 1):
        h = Hoja(paginas)
        h.poner("a.numero", tres(indice))
        h.poner("a.rnd", d("rnd"))
        h.poner("a.fecha", fecha(d("fecha")))
        h.poner("a.hora", hora(d("hora")))
        _persona(h, "a", d, PERSONA)
        alias = d("alias")
        h.poner("a.alias_no_aplica" if d("alias_no_aplica") is True else "a.alias",
                True if d("alias_no_aplica") is True else alias)
        _nacionalidad_sexo(h, "a", d, "nacionalidad_especifica")
        h.poner("a.fecha_nacimiento", fecha(d("fecha_nacimiento")))
        h.poner("a.edad", edad_en(d("fecha_nacimiento"), d("fecha")))
        _documento(h, "a", d)
        _domicilio(h, "a.domicilio", d, DOM_PERSONA)
        h.poner("a.descripcion", d("descripcion"))
        h.marcar("a.lesiones", d("lesiones"))
        for campo, cual in (("padecimiento", "cual_padecimiento"), ("grupo_vulnerable", "cual_grupo"),
                            ("grupo_delictivo", "cual_grupo_delictivo")):
            texto = d(cual)
            if h.marcar(f"a.{campo}", d(campo)):
                h.poner(f"a.{campo}.cual", texto)
        h.marcar("a.mismo_lugar", d("mismo_lugar"))
        _domicilio(h, "a.lugar", d, DOM_LUGAR)
        _traslado(h, "a.traslado", d("lugar_traslado"), d("lugar_traslado_otro"))
        h.poner("a.observaciones", d("observaciones"))
        _persona(h, "a.respondiente", d, origen="respondiente_")
        hojas.append(h)
    return hojas


def _respondientes(hojas, paginas, prefijo, personas):
    """Dos respondientes por hoja; los excedentes repiten la hoja."""
    for indice, grupo in enumerate(_grupos(personas, 2)):
        while indice >= len(hojas):
            hojas.append(Hoja(paginas))
        for lugar, p in enumerate(grupo, 1):
            _persona(hojas[indice], f"{prefijo}.respondiente{lugar}", p)


def _anexo_b(captura, paginas):
    h, d = Hoja(paginas), captura.hijo("form")
    for campo in ("lesionados", "fallecidos"):
        for quien in ("autoridad", "persona"):
            cantidad = entero(d(f"{campo}_{quien}", 0))
            if cantidad:
                h.poner(f"b.{campo}.{quien}.marca", True)
                h.poner(f"b.{campo}.{quien}", tres(cantidad))
    for nivel in d("niveles", []) or []:
        h.opcion("b.nivel", nivel, {"reduccion_fisica_de_movimientos": "reduccion",
                                   "utilizacion_de_armas_incapacitantes_menos_letales": "incapacitantes",
                                   "utilizacion_de_armas_de_fuego_o_fuerza_letal": "letal"})
    h.poner("b.conductas", d("conductas"))
    h.marcar("b.asistencia", d("asistencia_medica"))
    h.poner("b.explicacion", d("explicacion"))
    hojas = [h]
    _respondientes(hojas, paginas, "b", captura.lista("respondientes"))
    return hojas


def _anexo_c(captura, vehiculos, paginas):
    hojas = []
    for indice, v in enumerate(vehiculos, 1):
        h = Hoja(paginas)
        h.poner("c.numero", tres(indice))
        h.poner("c.fecha", fecha(v("fecha_inspeccion")))
        h.poner("c.hora", hora(v("hora_inspeccion")))
        h.opcion("c.tipo", v("tipo"), {"terrestre": "terrestre", "acuatico": "acuatico", "aereo": "aereo"})
        h.opcion("c.procedencia", v("procedencia"), {"nacional": "nacional", "extranjero": "extranjero"})
        for campo, clave in (("marca", "marca"), ("submarca", "submarca"), ("modelo", "modelo"), ("color", "color"),
                             ("placa", "placa_matricula"), ("serie", "no_serie"),
                             ("observaciones", "observaciones"), ("destino", "disposicion")):
            h.poner(f"c.{campo}", v(clave))
        h.opcion("c.uso", v("uso"), {"particular": "particular", "transporte_publico": "transporte_publico",
                                    "carga": "carga"})
        h.opcion("c.situacion", v("situacion"), {"con_reporte_de_robo": "con_reporte",
                                               "sin_reporte_de_robo": "sin_reporte",
                                               "no_es_posible_saberlo": "no_posible"})
        h.marcar("c.objetos", v("encontro_objetos", None))
        hojas.append(h)
    _respondientes(hojas, paginas, "c", captura.lista("respondientes"))
    return hojas


def _identidad(elemento):
    r = elemento.datos.get("respondiente") or {}
    return tuple(r.get(c, "") for c in PERSONA + ("adscripcion", "cargo"))


def _anexo_d(captura, paginas):
    def comunes(h, prefijo, e):
        origen = normalizar(e("origen"))
        inspeccion = e("tipo_inspeccion")
        if origen == "aportacion":
            h.poner(f"{prefijo}.aportacion", True)
        elif origen == "inspeccion":
            h.opcion(f"{prefijo}.inspeccion", inspeccion,
                     {"lugar": "lugar", "persona": "persona", "vehiculo": "vehiculo"})
        h.poner(f"{prefijo}.ubicacion", e("ubicacion"))
        h.poner(f"{prefijo}.destino", e("destino"))
        _persona(h, f"{prefijo}.persona", e.hijo("persona"), PERSONA)
        for lugar, testigo in enumerate(e.lista("testigos")[:2], 1):
            _persona(h, f"{prefijo}.testigo{lugar}", testigo, PERSONA)

    def armar(elementos, llenar, respondiente, pagina):
        numeros = {id(e): i for i, e in enumerate(elementos, 1)}
        hojas = []
        for grupo in _grupos(elementos, 2, _identidad):
            h = Hoja((pagina,))
            for lugar, e in enumerate(grupo, 1):
                llenar(h, lugar, e, numeros[id(e)])
                _persona(h, respondiente, e.hijo("respondiente"))
            hojas.append(h)
        return hojas

    def arma(h, lugar, e, numero):
        prefijo = f"d.arma{lugar}"
        h.poner(f"{prefijo}.numero", tres(numero))
        comunes(h, prefijo, e)
        h.opcion(f"{prefijo}.tipo", e("tipo_arma"), {"corta": "corta", "larga": "larga"})
        for campo in ("calibre", "color", "matricula", "serie", "observaciones"):
            h.poner(f"{prefijo}.{campo}", e(campo))

    def objeto(h, lugar, e, numero):
        prefijo = f"d.objeto{lugar}"
        h.poner(f"{prefijo}.numero", tres(numero))
        comunes(h, prefijo, e)
        destino = h.opcion(f"{prefijo}.apariencia", e("apariencia"), {
            "narcotico": "narcotico", "hidrocarburo": "hidrocarburo", "numerario": "numerario"})
        otro = e("apariencia_otro")
        if not destino and e("apariencia"):
            h.poner(f"{prefijo}.apariencia.otro", otro or e("apariencia"))
        h.poner(f"{prefijo}.descripcion", e("descripcion"))

    armas = armar(captura.lista("armas"), arma, "d.respondiente_armas", paginas[0])
    objetos = armar(captura.lista("objetos"), objeto, "d.respondiente_objetos", paginas[1])
    # Cada Anexo D lleva su hoja de armas y su hoja de objetos, aunque una quede vacía.
    total = max(len(armas), len(objetos))
    hojas = []
    for i in range(total):
        hojas.append(armas[i] if i < len(armas) else Hoja((paginas[0],)))
        hojas.append(objetos[i] if i < len(objetos) else Hoja((paginas[1],)))
    return hojas, total


def _anexo_e(captura, paginas):
    hojas = []
    for indice, d in enumerate(captura.lista("entrevistas"), 1):
        h = Hoja(paginas)
        h.poner("e.numero", tres(indice))
        h.marcar("e.reservar", d("reservar_datos"))
        h.poner("e.fecha", fecha(d("fecha")))
        h.poner("e.hora", hora(d("hora")))
        _persona(h, "e", d, PERSONA)
        h.opcion("e.calidad", d("calidad"), {"victima_u_ofendido": "victima", "denunciante": "denunciante",
                                             "testigo": "testigo"})
        _nacionalidad_sexo(h, "e", d, "nacionalidad_otro")
        h.poner("e.fecha_nacimiento", fecha(d("fecha_nacimiento")))
        edad = d("edad") or edad_en(d("fecha_nacimiento"), d("fecha"))
        h.poner("e.edad", str(edad).zfill(2) if edad else "")
        _documento(h, "e", d)
        h.poner("e.telefono", d("telefono"))
        h.poner("e.correo", d("correo"))
        _domicilio(h, "e.domicilio", d, DOM_PERSONA)
        h.poner("e.relato", d("relato"))
        h.marcar("e.traslado", d("traslado"))
        _traslado(h, "e.lugar_traslado", d("lugar_traslado"), d("lugar_traslado_otro"))
        _persona(h, "e.respondiente", d, origen="respondiente_")
        hojas.append(h)
    return hojas


def _anexo_f(captura, paginas):
    h, d = Hoja(paginas), captura.hijo("form")
    h.poner("f.acciones", d("acciones_preservacion"))
    cual = d("apoyo_cual")
    if h.marcar("f.apoyo", d("solicito_apoyo")):
        h.poner("f.apoyo.cual", cual)
    h.marcar("f.ingreso", d("ingreso_persona"))
    h.poner("f.motivo", d("motivo_ingreso"))
    _persona(h, "f.entrega", d, origen="entrega_")
    _persona(h, "f.recibe", d, origen="recibe_")
    h.poner("f.observaciones", d("observaciones"))
    h.poner("f.fecha", fecha(d("fecha")))
    h.poner("f.hora", hora(d("hora")))
    hojas = [h]
    for indice, grupo in enumerate(_grupos(captura.lista("personal"), 2)):
        if indice:
            hojas.append(Hoja(paginas))
        for lugar, p in enumerate(grupo, 1):
            _persona(hojas[indice], f"f.personal{lugar}", p, PERSONA + ("cargo", "institucion"))
    return hojas


def anexos_solicitados(puesta):
    """Letras con respuesta Sí. Tener datos guardados no agrega un anexo."""
    if puesta.get("sin_anexos") is True:
        return set()
    respuestas = puesta.get("anexos") if isinstance(puesta.get("anexos"), dict) else {}
    return {letra for letra in "ABCDEFG" if si_no((respuestas.get(letra) or {}).get("entregado"))}


def preparar(iph, capturas, relacionales, paginas_base, paginas_anexo):
    """Devuelve (hoja base, hojas por anexo, cantidades, hoja G modelo, rutas sin lugar)."""
    capturas, relacionales = capturas or {}, relacionales or {}

    def leer(nombre, datos=None):
        lector = Lector(capturas.get(nombre) if datos is None else datos, nombre)
        lectores.append(lector)
        return lector

    lectores = []
    puesta = leer("puesta_disposicion")
    puesta.usados.update({"anexos", "sin_anexos"})
    policia = capturas.get("policias") or next(
        (p for p in relacionales.get("policias", []) if si_no(p.get("es_primer_respondiente"))), {})
    base = Hoja(paginas_base)
    narracion = leer("narracion", relacionales.get("narracion_primer_respondiente") or {})
    _base(base, iph, puesta, leer("policias", policia),
          leer("conocimiento_hecho", relacionales.get("conocimiento_hecho") or {}),
          Lector(relacionales.get("acta_noticia"), "acta_noticia"),
          leer("inspeccion_lugar", relacionales.get("inspeccion_lugar") or {}), narracion)

    pedidos = anexos_solicitados(puesta.datos)
    hojas, cantidades = {}, {}
    for letra in sorted(pedidos - {"G"}):
        paginas = paginas_anexo[letra]
        if letra == "A":
            hojas["A"] = _anexo_a(leer("anexo_a"), paginas)
        elif letra == "B":
            hojas["B"] = _anexo_b(leer("anexo_b"), paginas)
        elif letra == "C":
            vehiculos = [Lector(v, "inspeccion_vehiculo[]") for v in relacionales.get("inspeccion_vehiculo", [])]
            lectores.extend(vehiculos)
            hojas["C"] = _anexo_c(leer("anexo_c_complemento"), vehiculos, paginas)
        elif letra == "D":
            hojas["D"], cantidades["D"] = _anexo_d(leer("anexo_d"), paginas)
        elif letra == "E":
            hojas["E"] = _anexo_e(leer("anexo_e"), paginas)
        elif letra == "F":
            hojas["F"] = _anexo_f(leer("anexo_f"), paginas)
        if not hojas[letra]:
            hojas[letra] = [Hoja((p,)) for p in paginas] if letra == "D" else [Hoja(paginas)]
        cantidades[letra] = max(1, cantidades.get(letra, len(hojas[letra])))
    # B y F son un solo anexo aunque se repita la hoja por personas excedentes.
    for letra in ("B", "F"):
        if letra in cantidades:
            cantidades[letra] = 1

    modelo_g = Hoja(paginas_anexo["G"])
    complemento = leer("seccion_5_complemento")
    _persona(modelo_g, "g.respondiente", complemento.hijo("datos"))
    sin_lugar = sorted({ruta for lector in lectores for ruta in lector.sin_usar()})
    return base, hojas, cantidades, modelo_g, pedidos, sin_lugar
