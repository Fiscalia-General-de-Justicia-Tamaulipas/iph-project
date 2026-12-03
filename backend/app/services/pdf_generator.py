"""Rellena la plantilla oficial IPH2019 sin modificar su diseño.

Las coordenadas viven en pdf_layout.py y la traducción de datos en pdf_datos.py.
Aquí solo se coloca texto, X e imagen encima de la plantilla.
"""

from io import BytesIO
import logging
from pathlib import Path
import re

from pypdf import PdfReader, PdfWriter
from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfgen import canvas

from app.services import pdf_layout as layout
from app.services.pdf_datos import Hoja, preparar, tres

PLANTILLA_IPH = Path(__file__).resolve().parents[1] / "assets" / "iph-delitos.pdf"
registro_log = logging.getLogger(__name__)
FUENTE = layout.FUENTE


def _texto(valor):
    texto = str(valor).replace("\x00", "").replace("\r\n", "\n").replace("\r", "\n")
    return texto.encode("cp1252", "replace").decode("cp1252")


def _ajustar(texto, ancho, fuente, minima, paso):
    """Reduce la fuente hasta que quepa; como último recurso recorta."""
    while fuente > minima and stringWidth(texto, FUENTE, fuente) > ancho:
        fuente -= paso
    recortado = False
    while texto and stringWidth(texto, FUENTE, fuente) > ancho:
        texto, recortado = texto[:-1], True
    return texto, fuente, recortado


def _renglones(texto, lineas, fuente):
    """Reparte el texto en renglones; devuelve (renglones, texto sobrante)."""
    margen = layout.ESTILO["parrafo"]["margen"]
    salida = []
    pendientes = [parrafo.split() for parrafo in _texto(texto).strip().split("\n")]
    pendientes = [p for p in pendientes if p]
    for x0, x1, _ in lineas:
        if not pendientes:
            break
        ancho = x1 - x0 - 2 * margen
        palabras, actual = pendientes[0], ""
        while palabras:
            prueba = f"{actual} {palabras[0]}".strip()
            if stringWidth(prueba, FUENTE, fuente) <= ancho:
                actual = prueba
                palabras.pop(0)
                continue
            if not actual:  # palabra más larga que el renglón: se parte
                corte = len(palabras[0])
                while corte > 1 and stringWidth(palabras[0][:corte], FUENTE, fuente) > ancho:
                    corte -= 1
                actual, palabras[0] = palabras[0][:corte], palabras[0][corte:]
            break
        salida.append(actual)
        if not palabras:
            pendientes.pop(0)
    return salida, "\n".join(" ".join(p) for p in pendientes)


def _coordenada(valor, celdas_enteras, celdas_decimales):
    numero = re.fullmatch(r"-?(\d+)(?:\.(\d+))?", str(valor).strip())
    if not numero or len(numero.group(1)) > celdas_enteras:
        return None
    return numero.group(1).rjust(celdas_enteras), (numero.group(2) or "")[:celdas_decimales]


class _Pintor:
    def __init__(self, lienzos, reporte, debug):
        self.lienzos, self.reporte, self.debug = lienzos, reporte, debug

    def campo(self, nombre, valor):
        c = layout.CAMPOS[nombre]
        getattr(self, f"_{c['tipo']}")(self.lienzos[c["pagina"]], nombre, c, valor)

    def _base_centrada(self, c, fuente):
        return (c["y0"] + c["y1"]) / 2 - fuente * layout.ESTILO["altura_mayuscula"] / 2

    def _marca(self, lienzo, nombre, c, valor):
        fuente = layout.ESTILO["marca"]["fuente"]
        lienzo.setFont(FUENTE, fuente)
        lienzo.drawCentredString((c["x0"] + c["x1"]) / 2, self._base_centrada(c, fuente), "X")

    def _linea(self, lienzo, nombre, c, valor):
        estilo = layout.ESTILO["linea"]
        texto = " ".join(_texto(valor).split())
        ancho = c["x1"] - c["x0"] - 2 * estilo["margen"]
        texto, fuente, recortado = _ajustar(texto, ancho, estilo["fuente"], estilo["minima"], estilo["paso"])
        if recortado:
            self.reporte["recortados"].append(nombre)
        lienzo.setFont(FUENTE, fuente)
        lienzo.drawString(c["x0"] + estilo["margen"], c["y"] + estilo["separacion"], texto)

    def _casillas(self, lienzo, nombre, c, valor):
        estilo, celdas = layout.ESTILO["casillas"], c["celdas"]
        if nombre in ("lugar.latitud", "lugar.longitud"):
            enteras = len(celdas) - 7
            partes = _coordenada(valor, enteras, 7)
            if partes is None:
                self.reporte["recortados"].append(nombre)
                return
            caracteres = partes[0] + partes[1]
        else:
            caracteres = "".join(_texto(valor).split())
            if len(caracteres) > len(celdas):  # primero se quitan separadores
                caracteres = re.sub(r"[^0-9A-Za-zÁÉÍÓÚÜÑáéíóúüñ]", "", caracteres)
        if len(caracteres) > len(celdas):
            # No se pierde ningún dígito: se escribe comprimido a lo largo de las casillas.
            self.reporte["comprimidos"].append(nombre)
            texto, fuente, recortado = _ajustar(
                caracteres, celdas[-1][1] - celdas[0][0], estilo["fuente"], estilo["minima"], 0.25)
            if recortado:
                self.reporte["recortados"].append(nombre)
            lienzo.setFont(FUENTE, fuente)
            lienzo.drawString(celdas[0][0], self._base_centrada(c, fuente), texto)
            return
        fuente = estilo["fuente"]
        lienzo.setFont(FUENTE, fuente)
        for (x0, x1), caracter in zip(celdas, caracteres):
            if caracter != " ":
                lienzo.drawCentredString((x0 + x1) / 2, self._base_centrada(c, fuente), caracter)

    def _parrafo(self, lienzo, nombre, c, valor):
        estilo = layout.ESTILO["parrafo"]
        fuente = c.get("fuente", estilo["fuente"])
        renglones, sobrante = _renglones(valor, c["lineas"], fuente)
        if nombre not in CONTINUABLES:
            while sobrante and fuente > layout.ESTILO["linea"]["minima"]:
                fuente -= layout.ESTILO["linea"]["paso"]
                renglones, sobrante = _renglones(valor, c["lineas"], fuente)
            if sobrante:
                self.reporte["recortados"].append(nombre)
        lienzo.setFont(FUENTE, fuente)
        for (x0, _, y), renglon in zip(c["lineas"], renglones):
            lienzo.drawString(x0 + estilo["margen"], y + estilo["separacion"], renglon)

    def _imagen(self, lienzo, nombre, c, valor):
        try:
            imagen = ImageReader(BytesIO(valor))
            ancho, alto = imagen.getSize()
            escala = min((c["x1"] - c["x0"]) / ancho, (c["y1"] - c["y0"]) / alto)
            w, h = ancho * escala, alto * escala
            lienzo.drawImage(imagen, (c["x0"] + c["x1"] - w) / 2, (c["y0"] + c["y1"] - h) / 2, w, h, mask="auto")
        except Exception as error:  # una imagen dañada no debe impedir el informe
            self.reporte["imagenes_invalidas"].append(nombre)
            registro_log.warning("PDF IPH: no se pudo colocar %s (%s).", nombre, type(error).__name__)

    def titulo(self):
        """Tapa el título de la plantilla y lo reescribe sin la leyenda del año."""
        t = layout.TITULO
        if not t["activo"] or t["pagina"] not in self.lienzos:
            return
        lienzo, tapa = self.lienzos[t["pagina"]], t["tapa"]
        lienzo.saveState()
        lienzo.setFillColorRGB(*t["fondo"])
        lienzo.rect(tapa["x0"], tapa["y0"], tapa["x1"] - tapa["x0"], tapa["y1"] - tapa["y0"], stroke=0, fill=1)
        lienzo.setFillColorRGB(*t["color"])
        texto = lienzo.beginText(t["centro"] - t["ancho"] / 2, t["base"])
        texto.setFont(t["fuente"], t["tamano"])
        texto.setHorizScale(100 * t["ancho"] / stringWidth(t["texto"], t["fuente"], t["tamano"]))
        texto.textOut(t["texto"])
        lienzo.drawText(texto)
        lienzo.restoreState()

    def cajas(self, pagina):
        lienzo = self.lienzos[pagina]
        lienzo.saveState()
        lienzo.setStrokeColorRGB(*layout.ESTILO["debug"]["color"])
        lienzo.setLineWidth(layout.ESTILO["debug"]["grosor"])
        for c in layout.CAMPOS.values():
            if c["pagina"] != pagina:
                continue
            if c["tipo"] == "casillas":
                for x0, x1 in c["celdas"]:
                    lienzo.rect(x0, c["y0"], x1 - x0, c["y1"] - c["y0"])
            elif c["tipo"] == "parrafo":
                for x0, x1, y in c["lineas"]:
                    lienzo.rect(x0, y, x1 - x0, layout.ESTILO["parrafo"]["fuente"])
            elif c["tipo"] == "linea":
                lienzo.rect(c["x0"], c["y"], c["x1"] - c["x0"], layout.ESTILO["linea"]["fuente"])
            else:
                lienzo.rect(c["x0"], c["y0"], c["x1"] - c["x0"], c["y1"] - c["y0"])
        lienzo.restoreState()


# Textos que continúan en el Anexo G cuando no caben.
CONTINUABLES = {"narrativa": "g.hechos", "e.relato": "g.entrevista", "g.texto": None}


def _hojas_g(sobrantes, modelo):
    campo = layout.CAMPOS["g.texto"]
    hojas = []
    for marca, texto in sobrantes:
        while texto:
            hoja = Hoja(layout.PAGINAS_ANEXO["G"])
            hoja.valores.update(modelo.valores)
            hoja.poner(marca, True)
            hoja.poner("g.texto", texto)
            _, texto = _renglones(texto, campo["lineas"], layout.ESTILO["parrafo"]["fuente"])
            hojas.append(hoja)
    for indice, hoja in enumerate(hojas, 1):
        hoja.poner("g.pagina", tres(indice))
        hoja.poner("g.total", tres(len(hojas)))
    return hojas


def _agregar_pagina(writer, pagina_plantilla, sobre):
    """Agrega una copia independiente: las hojas repetidas no deben compartir contenido."""
    pagina = writer.add_page(pagina_plantilla)
    contenido = DecodedStreamObject()
    contenido.set_data(pagina_plantilla.get_contents().get_data())
    pagina[NameObject("/Contents")] = writer._add_object(contenido.flate_encode())
    recursos = pagina["/Resources"].get_object()
    pagina[NameObject("/Resources")] = DictionaryObject(
        {k: DictionaryObject(v.get_object()) if isinstance(v.get_object(), DictionaryObject) else v
         for k, v in recursos.items()})
    pagina.merge_page(sobre)


def generar_pdf_con_reporte(iph, capturas=None, relacionales=None, croquis=None, debug=False):
    """Devuelve (PDF, reporte). El reporte contiene nombres de campos, nunca valores."""
    if not PLANTILLA_IPH.is_file():
        raise FileNotFoundError(f"No se encontró la plantilla oficial del IPH: {PLANTILLA_IPH}")
    plantilla = PdfReader(str(PLANTILLA_IPH), strict=False)
    if len(plantilla.pages) != layout.TOTAL_PAGINAS:
        raise ValueError("La plantilla oficial IPH2019 debe contener sus 15 páginas.")

    base, anexos, cantidades, modelo_g, pedidos, sin_lugar = preparar(
        iph, capturas, relacionales, layout.PAGINAS_BASE, layout.PAGINAS_ANEXO)
    reporte = {"sin_lugar": sin_lugar, "recortados": [], "comprimidos": [], "imagenes_invalidas": []}
    if croquis:
        base.poner("lugar.croquis", croquis)

    fuente = layout.ESTILO["parrafo"]["fuente"]
    sobrantes = []
    for nombre, hojas in (("narrativa", [base]), ("e.relato", anexos.get("E", []))):
        for hoja in hojas:
            if nombre in hoja.valores:
                _, sobrante = _renglones(hoja.valores[nombre], layout.CAMPOS[nombre]["lineas"], fuente)
                if sobrante:
                    sobrantes.append((CONTINUABLES[nombre], sobrante))
    # El Anexo G solo existe si hay continuación (aunque se haya respondido otra cosa).
    hojas_g = _hojas_g(sobrantes, modelo_g)
    if hojas_g:
        anexos["G"], cantidades["G"] = hojas_g, len(hojas_g)
    reporte["anexo_g"] = {"solicitado": "G" in pedidos, "paginas": len(hojas_g)}

    for letra in anexos:
        base.poner(f"puesta.anexo.{letra}.marca", True)
        base.poner(f"puesta.anexo.{letra}.cantidad", tres(cantidades[letra]))
    puesta = (capturas or {}).get("puesta_disposicion") or {}
    if puesta.get("sin_anexos") is True and not anexos:
        base.poner("puesta.sin_anexos", True)

    writer = PdfWriter()
    orden = [base] + [hoja for letra in sorted(anexos) for hoja in anexos[letra]]
    for hoja in orden:
        buffers, lienzos = {}, {}
        for pagina in hoja.paginas:
            caja = plantilla.pages[pagina - 1].mediabox
            buffers[pagina] = BytesIO()
            lienzos[pagina] = canvas.Canvas(buffers[pagina], pagesize=(float(caja.width), float(caja.height)), pageCompression=1)
        pintor = _Pintor(lienzos, reporte, debug)
        pintor.titulo()  # antes que los datos: nunca los cubre
        for nombre, valor in hoja.valores.items():
            pintor.campo(nombre, valor)
        for pagina in hoja.paginas:
            if debug:
                pintor.cajas(pagina)
            lienzos[pagina].showPage()
            lienzos[pagina].save()
            _agregar_pagina(writer, plantilla.pages[pagina - 1], PdfReader(buffers[pagina]).pages[0])

    for clave in ("sin_lugar", "recortados", "comprimidos", "imagenes_invalidas"):
        reporte[clave] = sorted(set(reporte[clave]))
        if reporte[clave]:
            registro_log.warning("PDF IPH %s: %s = %s", getattr(iph, "id", "?"), clave, ", ".join(reporte[clave]))
    salida = BytesIO()
    writer.write(salida)
    salida.seek(0)
    return salida, reporte


def generar_pdf_iph(iph, capturas=None, relacionales=None, croquis=None, debug=False):
    return generar_pdf_con_reporte(iph, capturas, relacionales, croquis, debug)[0]
