#!/usr/bin/env python3
"""Gera o ebook Dose Certa Piscinas (guia.pdf) com ilustrações vetoriais.
Uso: PYTHONPATH=~/workspace/.pylibs python3 gerar_ebook.py
"""
import math
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.platypus import (SimpleDocTemplate, Paragraph, Spacer, Table,
                                TableStyle, PageBreak, Flowable, KeepTogether)
from reportlab.pdfbase.pdfmetrics import stringWidth

W, H = A4
NAVY = colors.HexColor("#075985")
CYAN = colors.HexColor("#0284c7")
LIGHT = colors.HexColor("#e0f2fe")
WATER = colors.HexColor("#38bdf8")
DEEP = colors.HexColor("#0369a1")
GREEN = colors.HexColor("#16a34a")
AMBER = colors.HexColor("#d97706")
RED = colors.HexColor("#dc2626")
INK = colors.HexColor("#0f172a")
MUTED = colors.HexColor("#475569")

def st(name, **kw):
    base = dict(fontName="Helvetica", fontSize=11, leading=15, textColor=INK)
    base.update(kw)
    return ParagraphStyle(name, **base)

TITLE = st("t", fontName="Helvetica-Bold", fontSize=30, leading=34, textColor=colors.white, alignment=TA_CENTER)
SUB = st("s", fontSize=13, leading=17, textColor=colors.HexColor("#e0f2fe"), alignment=TA_CENTER)
H1 = st("h1", fontName="Helvetica-Bold", fontSize=19, leading=23, textColor=NAVY, spaceBefore=4, spaceAfter=8)
H2 = st("h2", fontName="Helvetica-Bold", fontSize=13.5, leading=17, textColor=DEEP, spaceBefore=10, spaceAfter=5)
BODY = st("b", spaceAfter=6)
SMALL = st("sm", fontSize=9.5, leading=13, textColor=MUTED)
CELL = st("c", fontSize=10.5, leading=14)
CELLB = st("cb", fontName="Helvetica-Bold", fontSize=10.5, leading=14)
FORMULA = st("f", fontName="Helvetica-Bold", fontSize=13, leading=18, textColor=NAVY, alignment=TA_CENTER)

class Drawing(Flowable):
    """Ilustracao vetorial desenhada por funcao(canvas, largura)."""
    def __init__(self, height, fn):
        super().__init__()
        self.height = height
        self.fn = fn
    def wrap(self, avail_w, avail_h):
        self.width = avail_w
        return avail_w, self.height
    def draw(self):
        self.fn(self.canv, self.width, self.height)

def waves(c, x, y, w, n=3, col=colors.white):
    c.saveState(); c.setStrokeColor(col); c.setLineWidth(2)
    for row in range(n):
        yy = y - row * 9
        p = c.beginPath()
        for i in range(41):
            xx = x + w * i / 40
            yv = yy + 3 * math.sin(i / 40 * math.pi * 4)
            p.moveTo(xx, yv) if i == 0 else p.lineTo(xx, yv)
        c.drawPath(p)
    c.restoreState()

def cover_pool(c, w, h):
    # piscina oval vista de cima com borda e escada
    cx, cy = w / 2, h / 2
    c.saveState()
    c.setFillColor(colors.HexColor("#bae6fd")); c.setStrokeColor(colors.white); c.setLineWidth(3)
    c.ellipse(cx - 150, cy - 62, cx + 150, cy + 62, stroke=1, fill=1)
    c.setFillColor(WATER); c.setStrokeColor(DEEP); c.setLineWidth(2)
    c.ellipse(cx - 132, cy - 48, cx + 132, cy + 48, stroke=1, fill=1)
    waves(c, cx - 95, cy + 18, 190, 3)
    # escada
    c.setStrokeColor(colors.white); c.setLineWidth(3)
    for dx in (-10, 10):
        c.line(cx + 105 + dx, cy - 34, cx + 105 + dx, cy + 6)
    for i in range(3):
        c.line(cx + 95, cy - 26 + i * 13, cx + 115, cy - 26 + i * 13)
    # boia
    c.setFillColor(colors.HexColor("#f97316")); c.setStrokeColor(colors.white)
    c.circle(cx - 78, cy - 16, 17, stroke=1, fill=1)
    c.setFillColor(WATER); c.circle(cx - 78, cy - 16, 8, stroke=0, fill=1)
    c.restoreState()

def shapes(c, w, h):
    c.saveState()
    y = h - 78
    # retangular
    c.setFillColor(WATER); c.setStrokeColor(DEEP); c.setLineWidth(2)
    c.roundRect(10, y, 140, 66, 8, stroke=1, fill=1)
    waves(c, 28, y + 40, 104, 2)
    # redonda
    c.circle(w / 2, y + 33, 38, stroke=1, fill=1)
    waves(c, w / 2 - 24, y + 42, 48, 2)
    # oval
    c.ellipse(w - 160, y, w - 10, y + 66, stroke=1, fill=1)
    waves(c, w - 132, y + 40, 96, 2)
    c.setFillColor(NAVY); c.setFont("Helvetica-Bold", 11)
    c.drawCentredString(80, y - 18, "RETANGULAR  x 1.000")
    c.drawCentredString(w / 2, y - 18, "REDONDA  x 785")
    c.drawCentredString(w - 85, y - 18, "OVAL  x 785")
    c.setFont("Helvetica", 9.5); c.setFillColor(MUTED)
    c.drawCentredString(80, y - 32, "comprimento x largura")
    c.drawCentredString(w / 2, y - 32, "diâmetro x diâmetro")
    c.drawCentredString(w - 85, y - 32, "maior x menor")
    c.restoreState()

def ph_scale(c, w, h):
    c.saveState()
    x0, x1, y = 14, w - 14, h - 46
    seg = (x1 - x0) / 14
    palette = ["#dc2626","#ea580c","#f97316","#f59e0b","#eab308","#a3e635","#22c55e",
               "#10b981","#14b8a6","#06b6d4","#0284c7","#2563eb","#7c3aed","#9333ea"]
    for i, col in enumerate(palette):
        c.setFillColor(colors.HexColor(col))
        c.roundRect(x0 + i * seg + 1, y, seg - 2, 26, 4, stroke=0, fill=1)
    c.setFillColor(INK); c.setFont("Helvetica-Bold", 10)
    for v in range(15):
        c.drawCentredString(x0 + v * seg, y - 15, str(v))
    # faixa ideal 7,2-7,6
    ix0 = x0 + 7.2 * seg; ix1 = x0 + 7.6 * seg
    c.setStrokeColor(NAVY); c.setLineWidth(2.5)
    c.roundRect(ix0, y - 3, ix1 - ix0, 32, 5, stroke=1, fill=0)
    c.setFillColor(NAVY); c.setFont("Helvetica-Bold", 11)
    c.drawCentredString((ix0 + ix1) / 2, y + 38, "IDEAL DA PISCINA: 7,2 a 7,6")
    c.setFont("Helvetica", 9.5); c.setFillColor(MUTED)
    c.drawString(x0, y - 30, "ácido")
    c.drawRightString(x1, y - 30, "alcalino")
    c.restoreState()

def water_colors(c, w, h):
    items = [("#7dd3fc", "CRISTALINA", "rotina semanal"),
             ("#d9e8e3", "LEITOSA", "clarificante + filtro"),
             ("#86efac", "VERDE CLARA", "choque de cloro"),
             ("#15803d", "VERDE ESCURA", "resgate completo")]
    c.saveState()
    step = w / 4
    for i, (col, name, desc) in enumerate(items):
        cx = step * i + step / 2
        c.setFillColor(colors.HexColor(col)); c.setStrokeColor(DEEP); c.setLineWidth(2)
        c.circle(cx, h - 42, 34, stroke=1, fill=1)
        waves(c, cx - 20, h - 32, 40, 2, col=colors.white)
        c.setFillColor(NAVY); c.setFont("Helvetica-Bold", 10.5)
        c.drawCentredString(cx, h - 94, name)
        c.setFont("Helvetica", 9); c.setFillColor(MUTED)
        c.drawCentredString(cx, h - 107, desc)
    c.restoreState()

def umbrella(c, w, h):
    c.saveState()
    cx, cy = w / 2, h - 30
    # guarda-sol
    c.setFillColor(colors.HexColor("#f97316")); c.setStrokeColor(colors.HexColor("#c2410c")); c.setLineWidth(2)
    p = c.beginPath(); p.moveTo(cx - 110, cy)
    p.curveTo(cx - 60, cy + 62, cx + 60, cy + 62, cx + 110, cy)
    p.curveTo(cx + 70, cy + 14, cx + 35, cy - 4, cx, cy + 8)
    p.curveTo(cx - 35, cy - 4, cx - 70, cy + 14, cx - 110, cy)
    c.drawPath(p, stroke=1, fill=1)
    c.setStrokeColor(MUTED); c.setLineWidth(3)
    c.line(cx, cy + 4, cx, cy - 58)
    # sol
    c.setFillColor(colors.HexColor("#facc15")); c.setStrokeColor(AMBER)
    c.circle(cx + 150, cy + 34, 20, stroke=1, fill=1)
    c.setLineWidth(2.5)
    for a in range(0, 360, 45):
        r = math.radians(a)
        c.line(cx + 150 + 25 * math.cos(r), cy + 34 + 25 * math.sin(r),
               cx + 150 + 33 * math.cos(r), cy + 34 + 33 * math.sin(r))
    c.setFillColor(NAVY); c.setFont("Helvetica-Bold", 11)
    c.drawCentredString(cx, 8, "O cianúrico é o guarda-sol do cloro")
    c.restoreState()

def table(rows, widths, header=True):
    data = [[Paragraph(f"<b>{c}</b>" if (header and r == 0) else c, CELLB if (header and r == 0) else CELL)
             for c in row] for r, row in enumerate(rows)]
    t = Table(data, colWidths=widths, repeatRows=1 if header else 0)
    style = [("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
             ("LEFTPADDING", (0, 0), (-1, -1), 8), ("RIGHTPADDING", (0, 0), (-1, -1), 8),
             ("TOPPADDING", (0, 0), (-1, -1), 6), ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
             ("GRID", (0, 0), (-1, -1), 0.6, colors.HexColor("#bae6fd")),
             ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f0f9ff")])]
    if header:
        style += [("BACKGROUND", (0, 0), (-1, 0), NAVY),
                  ("TEXTCOLOR", (0, 0), (-1, 0), colors.white)]
    t.setStyle(TableStyle(style))
    return t

def callout(text, bg="#fffbeb", border="#f59e0b"):
    t = Table([[Paragraph(text, CELL)]], colWidths=[170 * mm])
    t.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), colors.HexColor(bg)),
                           ("BOX", (0, 0), (-1, -1), 1.2, colors.HexColor(border)),
                           ("LEFTPADDING", (0, 0), (-1, -1), 10), ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                           ("TOPPADDING", (0, 0), (-1, -1), 8), ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
                           ("ROUNDEDCORNERS", [6, 6, 6, 6])]))
    return t

def formula_box(text):
    t = Table([[Paragraph(text, FORMULA)]], colWidths=[170 * mm])
    t.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), LIGHT),
                           ("BOX", (0, 0), (-1, -1), 1.2, CYAN),
                           ("TOPPADDING", (0, 0), (-1, -1), 10), ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
                           ("ROUNDEDCORNERS", [6, 6, 6, 6])]))
    return t

def footer(c, doc):
    c.saveState()
    if doc.page > 1:
        c.setFillColor(CYAN); c.rect(0, H - 14 * mm, W, 14 * mm, stroke=0, fill=1)
        c.setFillColor(colors.white); c.setFont("Helvetica-Bold", 10)
        c.drawString(15 * mm, H - 9 * mm, "DOSE CERTA PISCINAS")
        c.setFont("Helvetica", 9)
        c.drawRightString(W - 15 * mm, H - 9 * mm, "vicealdo.github.io/dose-certa-piscinas")
        c.setFillColor(MUTED); c.setFont("Helvetica", 9)
        c.drawCentredString(W / 2, 12 * mm, f"Guia de tratamento de piscinas  -  página {doc.page}")
    c.restoreState()

story = []

# CAPA
cover = Table([[Paragraph("DOSE CERTA<br/>PISCINAS", TITLE)],
               [Drawing(150, cover_pool)],
               [Paragraph("Guia completo de tratamento de piscinas<br/>para iniciantes, sem complicação", SUB)],
               [Paragraph("Fórmulas conferidas  -  doses por volume  -  ordem certa de aplicação", SUB)]],
              colWidths=[180 * mm])
cover.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), NAVY),
                           ("TOPPADDING", (0, 0), (-1, 0), 26), ("BOTTOMPADDING", (0, -1), (-1, -1), 26),
                           ("LEFTPADDING", (0, 0), (-1, -1), 14), ("RIGHTPADDING", (0, 0), (-1, -1), 14),
                           ("ROUNDEDCORNERS", [10, 10, 10, 10])]))
story += [Spacer(1, 18 * mm), cover, Spacer(1, 10 * mm),
          Paragraph("Use junto com a calculadora gratuita do site: você digita o resultado do teste "
                    "e ela monta a receita com as quantidades exatas para a sua piscina.", BODY),
          formula_box("vicealdo.github.io/dose-certa-piscinas"),
          Spacer(1, 6 * mm),
          callout("<b>Regra número 1:</b> o rótulo do produto que você comprou sempre vale mais "
                  "que qualquer guia, inclusive este. Concentração muda de marca para marca."),
          PageBreak()]

# 1 NUMEROS IDEAIS
story += [Paragraph("1. Os números que importam", H1),
          Paragraph("Tratamento de piscina é controlar 4 números. Se os quatro estiverem na faixa "
                    "ideal, a água fica cristalina e o cloro rende muito mais.", BODY),
          table([["O que medir", "Faixa ideal", "Alvo", "Para que serve"],
                 ["pH", "7,2 a 7,6", "7,4", "Conforto dos olhos e força do cloro"],
                 ["Alcalinidade total", "80 a 120 ppm", "100 ppm", "Segura o pH para ele não oscilar"],
                 ["Cloro livre", "1 a 3 ppm", "2,5 ppm", "Mata bactérias e algas"],
                 ["Ácido cianúrico", "30 a 50 ppm", "40 ppm", "Protege o cloro do sol"]],
                [42 * mm, 32 * mm, 24 * mm, 72 * mm]),
          Spacer(1, 4 * mm),
          Paragraph("<b>ppm</b> quer dizer partes por milhão: 1 ppm é como 1 gota em 1.000 litros. "
                    "E a unidade que o kit de teste mostra.", BODY),
          Drawing(105, ph_scale),
          Paragraph("pH baixo (ácido) arde os olhos e corrói equipamentos. pH alto deixa a água "
                    "turva, forma calcário e enfraquece o cloro: com pH 8,0, mais da metade da "
                    "força do cloro vai embora.", BODY),
          callout("<b>Ordem de correção:</b> primeiro a alcalinidade, depois o pH, por último o cloro. "
                  "Ajustar fora de ordem é gastar produto a toa.", "#f0f9ff", "#0284c7"),
          PageBreak()]

# 2 VOLUME
story += [Paragraph("2. Descubra o volume da piscina", H1),
          Paragraph("Toda dose depende do volume. Meça com trena, em metros, e multiplique. "
                    "Se um lado e raso e o outro fundo, a profundidade média e a soma dos dois "
                    "dividida por 2 (ex.: raso 1,0 m + fundo 1,8 m = média de 1,4 m).", BODY),
          Drawing(120, shapes),
          formula_box("RETANGULAR: comprimento x largura x profundidade x 1.000"),
          Spacer(1, 3 * mm),
          formula_box("REDONDA: diâmetro x diâmetro x profundidade x 785"),
          Spacer(1, 3 * mm),
          formula_box("OVAL: diâmetro maior x diâmetro menor x profundidade x 785"),
          Spacer(1, 4 * mm),
          Paragraph("<b>Exemplo oval:</b> 8 m x 4 m, profundidade média 1,4 m.<br/>"
                    "8 x 4 = 32 &nbsp;-&nbsp; 32 x 1,4 = 44,8 &nbsp;-&nbsp; 44,8 x 785 = <b>35.168 litros</b>.", BODY),
          Paragraph("O <b>785</b> é o número mágico das piscinas redondas e ovais: ele desconta os "
                    "cantos que esses formatos não tem. Guarde na cabeça: retangular usa 1.000, "
                    "redonda e oval usam 785. O resultado já sai em litros.", BODY),
          callout("<b>Dica:</b> anote o volume na tampa da casa de máquinas. Voce vai usar esse "
                  "número em toda aplicação.", "#f0fdf4", "#16a34a"),
          PageBreak()]

# 3 ALCALINIDADE
story += [Paragraph("3. Alcalinidade: o amortecedor do pH", H1),
          Paragraph("A alcalinidade segura o pH no lugar. Baixa demais, o pH pula para cima e para "
                    "baixo a cada produto. Para subir, usa-se <b>bicarbonato de sódio</b> "
                    "(o mesmo da cozinha, vendido em saco para piscina).", BODY),
          formula_box("1,7 g de bicarbonato por 1.000 litros sobe 1 ppm"),
          Spacer(1, 3 * mm),
          formula_box("17 g por 1.000 litros sobem 10 ppm"),
          Spacer(1, 4 * mm),
          Paragraph("<b>Exemplo:</b> piscina de 10.000 litros, alcalinidade em 60 ppm, alvo 100 ppm. "
                    "Faltam 40 ppm: 40 x 1,7 g x 10 = <b>680 g de bicarbonato</b>.", BODY),
          Paragraph("Dissolva em balde plástico com água da piscina e espalhe pela superfície com a "
                    "bomba ligada. Espere algumas horas e teste de novo antes de repetir.", BODY),
          Paragraph("Alcalinidade alta demais (acima de 120 ppm)", H2),
          Paragraph("Baixa-se com <b>ácido muriático</b>, em doses pequenas: a referência e cerca de "
                    "20 mL por 1.000 litros para cada 10 ppm, mas os rótulos variam. Comece com "
                    "metade, circule, teste e repita se precisar. Use luvas e óculos: ácido queima.", BODY),
          callout("<b>Atenção:</b> bicarbonato sobe a alcalinidade quase sem mexer no pH. "
                  "Barrilha (carbonato de sódio) sobe os dois. Não confunda os sacos!"),
          PageBreak()]

# 4 PH
story += [Paragraph("4. Ajustando o pH", H1),
          Paragraph("Não existe dose fixa de pH: depende do pH atual, da alcalinidade e da força do "
                    "produto. A regra segura é <b>aplicar em partes</b>: metade da dose estimada, "
                    "circular 2 a 4 horas, testar e só então completar.", BODY),
          table([["Situação", "Produto", "Referência por 1.000 litros"],
                 ["pH baixo (subir)", "Barrilha / elevador de pH", "Faixas de rótulo variam muito: comece baixo e reteste"],
                 ["pH 7,8 a 8,0 (baixar)", "Redutor de pH / ácido", "Cerca de 10 mL (rótulo comum)"],
                 ["pH acima de 8,0 (baixar)", "Redutor de pH / ácido", "Cerca de 20 mL (rótulo comum)"]],
                [48 * mm, 52 * mm, 70 * mm]),
          Spacer(1, 4 * mm),
          Paragraph("A calculadora do site estima a faixa para o seu caso e já manda aplicar em "
                    "partes. Nunca despeje ácido e cloro no mesmo balde, nem um logo após o outro "
                    "no mesmo ponto da piscina: a mistura libera gás tóxico.", BODY),
          callout("<b>Teste estranho?</b> pH abaixo de 6 ou acima de 8,6 quase sempre é erro de "
                  "leitura ou reagente vencido. Repita o teste antes de gastar produto."),
          PageBreak()]

# 5 CLORO E CIANURICO
story += [Paragraph("5. Cloro: dose pela concentração", H1),
          Paragraph("Cloro granulado não é tudo igual: hipoclorito de cálcio costuma ter 65% de "
                    "cloro ativo, dicloro cerca de 56%. Olhe a porcentagem escrita no balde e "
                    "calcule pela meta em ppm:", BODY),
          formula_box("gramas = ppm que quer subir x litros em milhares / concentração"),
          Spacer(1, 4 * mm),
          table([["Meta", "Hipoclorito 65%", "Dicloro 56%"],
                 ["Subir 1 ppm (manutenção)", "1,5 g por 1.000 L", "1,8 g por 1.000 L"],
                 ["Choque leve: mirar 10 ppm", "15 g por 1.000 L", "18 g por 1.000 L"],
                 ["Choque pesado: mirar 20 ppm", "31 g por 1.000 L", "36 g por 1.000 L"]],
                [62 * mm, 54 * mm, 54 * mm]),
          Spacer(1, 4 * mm),
          Paragraph("A manutenção clássica de 3 a 4 g por 1.000 litros sobe cerca de 2 ppm, o que "
                    "serve para a rotina. Já o choque antigo de 10 a 15 g pode ser fraco para água "
                    "bem verde: por isso a meta em ppm e mais confiável que a receita fixa.", BODY),
          Paragraph("Ácido cianúrico: o guarda-sol", H2),
          Drawing(120, umbrella),
          Paragraph("Sem cianúrico, o sol destrói o cloro em poucas horas. Com cianúrico demais "
                    "(acima de 70 ppm), o cloro fica preso e perde a força: a água verde não "
                    "responde. Dicloro e tricloro adicionam cianúrico a cada aplicação; "
                    "hipoclorito de cálcio não adiciona.", BODY),
          table([["Cianúrico", "Cloro livre mínimo"],
                 ["30 ppm", "2,3 ppm"], ["50 ppm", "3,8 ppm"],
                 ["80 ppm", "6 ppm"], ["100 ppm", "7,5 ppm"]],
                [85 * mm, 85 * mm]),
          Spacer(1, 3 * mm),
          Paragraph("Para <b>subir</b> o cianúrico: 1 g por 1.000 litros sobe 1 ppm. Para "
                    "<b>baixar</b>, só diluindo: se está em 100 e o alvo e 50, troque metade da "
                    "água. Não existe produto que remova cianúrico.", BODY),
          callout("<b>Depois do choque:</b> só entre na água quando o cloro livre estiver abaixo "
                  "de 5 ppm e a água estiver clara."),
          PageBreak()]

# 6 APARENCIA E ROTINA
story += [Paragraph("6. Olhe a água e siga a ordem", H1),
          Drawing(118, water_colors),
          Paragraph("Rotina semanal (água cristalina)", H2),
          table([["Passo", "O que fazer"],
                 ["1", "Limpeza fisica: peneira, escova e aspiracio"],
                 ["2", "Testar e corrigir a alcalinidade (bicarbonato)"],
                 ["3", "Ajustar o pH para 7,2 a 7,6"],
                 ["4", "Cloro de manutenção, de preferência no fim da tarde"],
                 ["5", "Clarificante leve e algicida semanal, respeitando o intervalo do rótulo"]],
                [20 * mm, 150 * mm]),
          Spacer(1, 4 * mm),
          Paragraph("Água leitosa", H2),
          Paragraph("Clarificante de manutenção: 1,5 mL por 1.000 litros. Água turva: 3 a 6 mL por "
                    "1.000 litros, com o filtro circulando. Se não limpar em 24 horas, revise pH e "
                    "alcalinidade: turvação quase sempre e química fora da faixa, não falta de produto.", BODY),
          callout("<b>Algicida e cloro</b> costumam pedir intervalo de 8 a 12 horas entre um e "
                  "outro, salvo rótulo que garanta compatibilidade. Prefira algicida <b>sem cobre</b>: "
                  "e o cobre, não o cloro, que deixa cabelo loiro esverdeado.", "#f0f9ff", "#0284c7"),
          PageBreak()]

# 7 RESGATE
story += [Paragraph("7. Resgate da água verde", H1),
          Paragraph("Água verde é alga viva: primeiro mata, depois tira. Pular etapas só gasta produto.", BODY),
          table([["Passo", "O que fazer", "Espera"],
                 ["1", "Escovar paredes e fundo, tirar folhas e sujeira grossa", "-"],
                 ["2", "Ajustar o pH para perto de 7,2 (cloro rende mais)", "2 a 4 h"],
                 ["3", "Choque de cloro: mirar 10 ppm (verde clara) ou 20 ppm (verde escura)", "12 h, bomba ligada"],
                 ["4", "Algicida de choque conforme o rótulo", "Conforme rótulo"],
                 ["5", "Decantar: clarificante de decantação ou sulfato de alumínio", "8 a 12 h, bomba desligada"],
                 ["6", "Aspirar o fundo drenando para fora, sem passar pelo filtro", "-"],
                 ["7", "Completar a água, retrolavar o filtro e voltar a rotina", "-"]],
                [16 * mm, 112 * mm, 42 * mm]),
          Spacer(1, 4 * mm),
          Paragraph("Sulfato de alumínio (decantação pesada)", H2),
          Paragraph("Dose de fabricante: <b>40 g de sulfato + 16 g de barrilha por 1.000 litros</b>. "
                    "Antes, confirme pH entre 7,2 e 7,8 (ideal 7,4 a 7,6) e alcalinidade entre "
                    "80 e 120 ppm. Fora dessa faixa o sulfato não decanta direito e pode deixar a "
                    "água pior. A dose de decantação do clarificante líquido varia muito por marca "
                    "(6 a 15 mL por 1.000 litros): siga o rótulo.", BODY),
          callout("<b>Nunca</b> mude a alavanca da válvula do filtro com a bomba ligada. "
                  "Desligue, mude a posição, ligue de novo."),
          PageBreak()]

# 8 PRODUTOS + FILTRO + SEGURANCA
story += [Paragraph("8. Tabela rápida de produtos", H1),
          table([["Produto", "Dose de referência (por 1.000 L)", "Uso"],
                 ["Bicarbonato de sódio", "1,7 g sobe 1 ppm", "Subir alcalinidade"],
                 ["Barrilha (carbonato)", "Em partes, retestando", "Subir pH"],
                 ["Redutor de pH / ácido", "10 a 20 mL conforme pH", "Baixar pH"],
                 ["Cloro granulado", "Pela concentração (cap. 5)", "Desinfetar"],
                 ["Algicida manutenção", "3 a 5 mL por semana", "Prevenir alga"],
                 ["Clarificante manutenção", "1,5 mL", "Brilho da água"],
                 ["Clarificante água turva", "3 a 6 mL", "Turvação"],
                 ["Sulfato de alumínio", "40 g + 16 g de barrilha", "Decantacao pesada"],
                 ["Ácido cianúrico", "1 g sobe 1 ppm", "Proteger o cloro"]],
                [52 * mm, 62 * mm, 56 * mm]),
          Spacer(1, 4 * mm),
          Paragraph("Posições da válvula do filtro", H2),
          table([["Posicao", "Quando usar"],
                 ["Filtrar", "Uso normal do dia a dia"],
                 ["Retrolavar", "Limpar a areia quando a pressão sobe ou após aspirar sujeira"],
                 ["Enxaguar", "30 segundos depois de retrolavar, antes de voltar a filtrar"],
                 ["Drenar", "Aspirar decantação jogando a água fora, sem passar pelo filtro"],
                 ["Recircular", "Circular sem filtrar (misturar produto sem prender no filtro)"]],
                [40 * mm, 130 * mm]),
          Spacer(1, 4 * mm),
          Paragraph("Segurança, sem negociação", H2),
          Paragraph("- Nunca misture cloro com ácido, algicida ou outro produto no mesmo balde.<br/>"
                    "- Dissolva cada produto separado, em balde plástico com água da piscina.<br/>"
                    "- Luvas e óculos para ácido e cloro granulado.<br/>"
                    "- Guarde produtos longe de crianças, em local seco e ventilado.<br/>"
                    "- O rótulo do fabricante sempre prevalece sobre este guia.", BODY),
          PageBreak()]

# 9 GLOSSARIO
story += [Paragraph("9. Dicionário do iniciante", H1),
          table([["Palavra", "Significado simples"],
                 ["ppm", "Partes por milhão: a unidade do kit de teste"],
                 ["Alcalinidade", "O amortecedor que segura o pH no lugar"],
                 ["Barrilha", "Carbonato de sódio: sobe o pH (e um pouco a alcalinidade)"],
                 ["Cloro livre", "O cloro que ainda está trabalhando na água"],
                 ["Cianúrico", "O guarda-sol que protege o cloro do sol"],
                 ["Decantar", "Fazer a sujeira afundar para aspirar no fundo"],
                 ["Retrolavar", "Lavar a areia do filtro com água ao contrário"],
                 ["Choque", "Dose forte de cloro para matar alga e bactérias"]],
                [45 * mm, 125 * mm]),
          Spacer(1, 6 * mm),
          Paragraph("E para não fazer conta na mão...", H2),
          Paragraph("Na calculadora gratuita <b>Dose Certa Piscinas</b> você escolhe o formato da "
                    "piscina, digita o resultado do teste e a cor da água, e recebe a receita "
                    "pronta, na ordem certa, com as quantidades para o seu volume. "
                    "Dá até para copiar e mandar no WhatsApp.", BODY),
          formula_box("vicealdo.github.io/dose-certa-piscinas"),
          Spacer(1, 6 * mm),
          Drawing(150, cover_pool),
          Paragraph("Boa piscina!", st("end", fontName="Helvetica-Bold", fontSize=16,
                                       leading=20, textColor=NAVY, alignment=TA_CENTER))]

doc = SimpleDocTemplate("guia.pdf", pagesize=A4,
                        leftMargin=15 * mm, rightMargin=15 * mm,
                        topMargin=20 * mm, bottomMargin=16 * mm,
                        title="Dose Certa Piscinas - Guia Completo de Tratamento",
                        author="Dose Certa Piscinas")
doc.build(story, onFirstPage=footer, onLaterPages=footer)
print("guia.pdf gerado")
