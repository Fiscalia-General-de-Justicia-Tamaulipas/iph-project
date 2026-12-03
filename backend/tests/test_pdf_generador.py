"""El PDF coloca cada dato en su lugar y nunca imprime claves internas. Datos ficticios."""
import hashlib
import io
import re
import unittest
from unittest import mock
from types import SimpleNamespace

from pypdf import PdfReader

from app.services import pdf_layout as layout
from app.services.pdf_datos import Lector, anexos_solicitados, si_no
from app.services.pdf_generator import PLANTILLA_IPH, _Pintor, generar_pdf_con_reporte

IPH = SimpleNamespace(id=1, folio_interno="28/41/005/00109/2026", no_referencia="28FT04041031220261430",
                      no_expediente="", fecha_puesta_disposicion=None, hora_puesta_disposicion=None)


def persona(t):
    return {"primer_apellido": t + "UNO", "segundo_apellido": t + "DOS", "nombres": t + "TRES",
            "adscripcion": t + "ADS", "cargo": t + "CAR", "firma": "SI"}


def capturas(**anexos):
    return {"puesta_disposicion": {
        "fecha": "2026-12-03", "hora": "14:30", "documentacion_complementaria": "NO", "tipos_documentacion": [],
        "responsable": persona("R"), "receptor": {**persona("F"), "institucion": "FINST"},
        "anexos": {l: {"entregado": anexos.get(l, "NO"), "cantidad": 1, "respondido": True} for l in "ABCDEFG"}}}


def textos(pagina):
    """(texto, x, y) de cada trozo dibujado encima de la plantilla (Helvetica de reportlab)."""
    hallados = []
    pagina.extract_text(visitor_text=lambda t, cm, tm, f, s: hallados.append(
        (t.strip(), tm[4], tm[5])) if t.strip() and f and f.get("/BaseFont") == "/Helvetica" else None)
    return hallados


def generar(caps, rel=None, **k):
    b, r = generar_pdf_con_reporte(IPH, caps, rel, **k)
    return PdfReader(io.BytesIO(b.getvalue())), r


class LienzoEspia:
    """Registra dónde se dibuja cada texto."""
    def __init__(self):
        self.dibujos = []

    def setFont(self, *_):
        self.fuente = _[1]

    def drawString(self, x, y, t):
        from reportlab.pdfbase.pdfmetrics import stringWidth
        self.dibujos.append((x, y, x + stringWidth(t, "Helvetica", self.fuente), t))

    def drawCentredString(self, x, y, t):
        from reportlab.pdfbase.pdfmetrics import stringWidth
        w = stringWidth(t, "Helvetica", self.fuente)
        self.dibujos.append((x - w / 2, y, x + w / 2, t))


class PosicionTest(unittest.TestCase):
    def test_cada_campo_cae_dentro_de_su_caja(self):
        for nombre, c in layout.CAMPOS.items():
            if c["tipo"] == "imagen":
                continue
            with self.subTest(nombre):
                espia = LienzoEspia()
                reporte = {"recortados": [], "comprimidos": [], "imagenes_invalidas": []}
                valor = {"lugar.latitud": "23.1234567", "lugar.longitud": "-99.1234567"}.get(nombre) or (
                    "8" * len(c["celdas"]) if c["tipo"] == "casillas" else "TEXTO DE PRUEBA " * 12)
                _Pintor({c["pagina"]: espia}, reporte, False).campo(nombre, valor)
                self.assertTrue(espia.dibujos)
                if c["tipo"] == "casillas":
                    for (x0, _, x1, _), (c0, c1) in zip(
                            sorted(espia.dibujos), c["celdas"][1 if nombre == "lugar.longitud" else 0:]):
                        self.assertAlmostEqual((x0 + x1) / 2, (c0 + c1) / 2, delta=0.1)
                for x0, y, x1, _ in espia.dibujos:
                    if c["tipo"] in ("casillas", "marca"):
                        caja = (min(p[0] for p in c.get("celdas", [(c.get("x0"), 0)])),
                                max(p[1] for p in c.get("celdas", [(0, c.get("x1"))])))
                        self.assertTrue(c["y0"] <= y and y + espia.fuente * layout.ESTILO["altura_mayuscula"] <= c["y1"])
                    elif c["tipo"] == "linea":
                        caja = (c["x0"], c["x1"])
                        self.assertTrue(c["y"] < y < c["y"] + 4)
                    else:
                        caja = (min(l[0] for l in c["lineas"]), max(l[1] for l in c["lineas"]))
                    self.assertTrue(caja[0] - 0.01 <= x0 and x1 <= caja[1] + 0.01)

    def test_marca_centrada(self):
        for nombre, c in layout.CAMPOS.items():
            if c["tipo"] == "marca":
                espia = LienzoEspia()
                _Pintor({c["pagina"]: espia}, {}, False).campo(nombre, True)
                x0, y, x1, _ = espia.dibujos[0]
                self.assertAlmostEqual((x0 + x1) / 2, (c["x0"] + c["x1"]) / 2, places=3)
                self.assertAlmostEqual(y + espia.fuente * .718 / 2, (c["y0"] + c["y1"]) / 2, places=3)


class ContenidoTest(unittest.TestCase):
    def test_nunca_imprime_clave_valor(self):
        caps = capturas(A="SI", B="SI", D="SI", E="SI", F="SI", G="SI")
        caps.update({
            "policias": {**persona("P"), "institucion": "policia_estatal", "entidad_federativa": "TAMAULIPAS",
                         "dato_desconocido": "NOIMPRIMIR"},
            "anexo_a": {"detenciones": [{**persona("D"), "clave_rara": "NOIMPRIMIR"}]},
            "seccion_5_complemento": {"bienes": [{"id": "17", "bien_juridico": "NOIMPRIMIR"}]},
            "bitacora": {"registros": [{"comentario": "NOIMPRIMIR"}]},
            "pantalla_nueva": {"x": "NOIMPRIMIR"}})
        pdf, reporte = generar(caps)
        todo = "\n".join(p.extract_text() for p in pdf.pages)
        self.assertNotIn("NOIMPRIMIR", todo)
        self.assertIsNone(re.search(r"[a-z]+_[a-z_]+\s*:|\b\w+ \d+ / \w+", todo))
        self.assertIn("policias.dato_desconocido", reporte["sin_lugar"])
        self.assertIn("anexo_a.detenciones[].clave_rara", reporte["sin_lugar"])
        self.assertNotIn("NOIMPRIMIR", str(reporte))

    def test_bitacora_y_datos_guardados_no_agregan_anexos(self):
        caps = capturas()
        caps.update({"bitacora": {"registros": [{"comentario": "x"}]}, "anexo_a": {"detenciones": [persona("D")]}})
        self.assertEqual(len(generar(caps)[0].pages), 4)

    def test_orden_y_repeticion_sin_encimar(self):
        caps = capturas(A="SI", E="SI", G="SI")
        caps["anexo_a"] = {"detenciones": [{"nombres": "PRIMERA"}, {"nombres": "SEGUNDA"}]}
        caps["anexo_e"] = {"entrevistas": [{"nombres": "TERCERA"}]}
        pdf, _ = generar(caps)
        self.assertEqual(len(pdf.pages), 4 + 3 * 2 + 2)  # G sin continuación no se agrega
        self.assertIn("PRIMERA", pdf.pages[4].extract_text())
        self.assertNotIn("SEGUNDA", pdf.pages[4].extract_text())
        self.assertIn("SEGUNDA", pdf.pages[7].extract_text())
        self.assertNotIn("PRIMERA", pdf.pages[7].extract_text())

    def test_narrativa_larga_continua_en_g_sin_perder_texto(self):
        palabras = [f"palabra{i}" for i in range(1200)]
        pdf, reporte = generar(capturas(), {"narracion_primer_respondiente": {"narrativa": " ".join(palabras)}})
        todo = " ".join(p.extract_text() for p in pdf.pages)
        self.assertTrue(all(re.search(rf"\b{p}\b", todo) for p in palabras))
        self.assertGreater(reporte["anexo_g"]["paginas"], 0)

    def test_firma_en_blanco(self):
        pdf, _ = generar(capturas())
        firmas = [t for t, x, y in textos(pdf.pages[0]) if 330 < y < 342 and x > 110 or 211 < y < 222 and x > 110]
        self.assertEqual(firmas, [])


class TituloTest(unittest.TestCase):
    """El título se superpone sin "(IPH2019)" y sin tocar nada más."""
    TODOS = dict(A="SI", B="SI", C="SI", D="SI", E="SI", F="SI")

    @staticmethod
    def negritas(pagina):
        hallados = []
        pagina.extract_text(visitor_text=lambda t, cm, tm, f, s: hallados.append(
            (t.strip(), tm[4], tm[5])) if t.strip() and f and f.get("/BaseFont") == "/Helvetica-Bold" else None)
        return hallados

    @staticmethod
    def contenidos(pdf):
        return [p.get_contents().get_data() for p in pdf.pages]

    def test_escribe_el_titulo_centrado_y_tapa_el_original(self):
        t = layout.TITULO
        pagina = generar(capturas())[0].pages[0]
        (texto, x, y), = self.negritas(pagina)
        self.assertEqual(texto, "INFORME POLICIAL HOMOLOGADO")
        self.assertAlmostEqual(x + t["ancho"] / 2, t["centro"], places=2)
        self.assertAlmostEqual(y, t["base"], places=2)
        tapa = t["tapa"]
        esperado = (tapa["x0"], tapa["y0"], tapa["x1"] - tapa["x0"], tapa["y1"] - tapa["y0"])
        contenido = pagina.get_contents().get_data().decode("latin-1")
        rectangulos = [tuple(map(float, r)) for r in re.findall(
            r"([\d.]+) ([\d.]+) ([\d.]+) ([\d.]+) re\s+f", contenido)]
        self.assertEqual(sum(all(abs(u - v) < 0.01 for u, v in zip(r, esperado)) for r in rectangulos), 1)

    def test_la_tapa_cubre_la_tinta_y_no_toca_la_franja_ni_los_campos(self):
        tapa = layout.TITULO["tapa"]
        self.assertTrue(tapa["x0"] < 198.1 and 411.0 < tapa["x1"])
        self.assertTrue(653.55 < tapa["y0"] < 653.65 and 662.95 < tapa["y1"])
        for nombre, c in layout.CAMPOS.items():
            if c["pagina"] != layout.TITULO["pagina"]:
                continue
            alturas = [l[2] for l in c["lineas"]] if "lineas" in c else [c.get("y", c.get("y0"))]
            arriba = [c["y1"]] if "y1" in c else [a + layout.ESTILO["linea"]["fuente"] for a in alturas]
            for bajo, alto in zip(alturas, arriba):
                self.assertTrue(alto <= tapa["y0"] or bajo >= tapa["y1"], nombre)

    def test_bandera_y_demas_paginas_iguales(self):
        con = self.contenidos(generar(capturas(**self.TODOS))[0])
        with mock.patch.dict(layout.TITULO, activo=False):
            pdf = generar(capturas(**self.TODOS))[0]
            sin = self.contenidos(pdf)
            self.assertEqual(self.negritas(pdf.pages[0]), [])
        self.assertEqual(len(con), len(sin))
        self.assertNotEqual(con[0], sin[0])
        self.assertEqual(con[1:], sin[1:])

    def test_plantilla_intacta(self):
        self.assertEqual(hashlib.sha256(PLANTILLA_IPH.read_bytes()).hexdigest(),
                         "5e9341e63a4c8681538601ebdf887603e719f4c4e976d3b18bb56ab65b6ca8b3")


class SinResponderTest(unittest.TestCase):
    def test_tres_estados(self):
        self.assertIsNone(si_no(None)); self.assertIsNone(si_no(""))
        self.assertIs(si_no(False), False); self.assertIs(si_no("SÍ"), True)

    def test_guardado_conserva_sin_responder(self):
        from app.blueprints.iph.routes import asignar_campos
        from app.models.iph import InspeccionLugar
        fila = InspeccionLugar()
        asignar_campos(fila, {"realizo_inspeccion": "", "preservo_lugar": False, "encontro_objeto": None}, InspeccionLugar)
        self.assertIsNone(fila.realizo_inspeccion); self.assertIsNone(fila.encontro_objeto)
        self.assertIs(fila.preservo_lugar, False)

    def test_anexo_sin_respuesta(self):
        self.assertEqual(anexos_solicitados({"anexos": {"A": {"entregado": ""}, "B": {"entregado": "SI"}}}), {"B"})


if __name__ == "__main__":
    unittest.main()
