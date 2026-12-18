"""Genera todo el arte de Chibiverso en SVG (personajes por capas, objetos, ítems, íconos).

Todos salen de la misma base (cabeza, cuerpo, manos de bola, pies),
así que comparten proporciones y grosor de línea.
"""
import os
import math

OL = "#2b1d2e"      # color del outline
SW = 6              # grosor principal
SW2 = 4             # grosor de detalles
VB = "0 -24 200 254"
OUT = os.path.join(os.path.dirname(__file__), "..", "cliente", "public", "arte")
VO = "0 0 120 110"   # objetos: base en (60, 92)
VI = "0 0 64 64"    # ítems
VC = "0 0 32 32"    # íconos


def write(rel, content):
    path = os.path.join(OUT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as f:
        f.write(content)


def wrap(vb, inner, defs=""):
    d = f"<defs>{defs}</defs>" if defs else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}">{d}'
            f'<g stroke-linejoin="round" stroke-linecap="round">{inner}</g></svg>')


def el(cx, cy, rx, ry, fill, sw=SW, extra=""):
    return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{fill}" stroke="{OL}" stroke-width="{sw}" {extra}/>'


def ci(cx, cy, r, fill, sw=SW, extra=""):
    return f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}" stroke="{OL}" stroke-width="{sw}" {extra}/>'


def pa(d, fill, sw=SW, extra=""):
    return f'<path d="{d}" fill="{fill}" stroke="{OL}" stroke-width="{sw}" {extra}/>'


def line_ol(d, color, w):
    """Trazo con outline: primero el borde oscuro y encima el color."""
    return (f'<path d="{d}" fill="none" stroke="{OL}" stroke-width="{w + 6}"/>'
            f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{w}"/>')


def heart(cx, cy, s, fill, sw=SW2):
    d = (f"M{cx},{cy + s * .9} C{cx - s * 1.5},{cy + s * .05} {cx - s * .95},{cy - s * 1.05} {cx},{cy - s * .35} "
         f"C{cx + s * .95},{cy - s * 1.05} {cx + s * 1.5},{cy + s * .05} {cx},{cy + s * .9} Z")
    return pa(d, fill, sw)


def star(cx, cy, r, fill, sw=3, points=5, inner=.45):
    import math
    pts = []
    for i in range(points * 2):
        rr = r if i % 2 == 0 else r * inner
        a = -math.pi / 2 + i * math.pi / points
        pts.append(f"{cx + rr * math.cos(a):.1f},{cy + rr * math.sin(a):.1f}")
    return f'<polygon points="{" ".join(pts)}" fill="{fill}" stroke="{OL}" stroke-width="{sw}"/>'


def sparkle(cx, cy, r, fill):
    return star(cx, cy, r, fill, sw=2.5, points=4, inner=.32)


# ---------- base común ----------
BODY = "M74,138 C70,160 70,182 72,194 Q100,204 128,194 C130,182 130,160 126,138 Z"
HEAD = (100, 92, 62, 56)
BANGS = ("M38,106 C30,50 66,24 100,24 C134,24 170,50 162,106 "
         "Q158,86 150,76 Q146,92 134,94 Q132,78 122,70 Q116,88 102,90 "
         "Q100,76 90,70 Q82,88 68,90 Q64,80 52,78 Q46,90 38,106 Z")


def shadow():
    return '<ellipse class="sombra" cx="100" cy="209" rx="46" ry="9" fill="#000" opacity=".16"/>'


def feet(color):
    return color


def head(skin):
    cx, cy, rx, ry = HEAD
    return el(cx, cy, rx, ry, skin)


def face(blush="#ff8fa3", blush_op=".55"):
    eyes = ""
    for x in (78, 122):
        eyes += f'<ellipse cx="{x}" cy="103" rx="7" ry="10" fill="{OL}"/>'
        eyes += f'<circle cx="{x + 2.5}" cy="98.5" r="3.2" fill="#fff"/>'
        eyes += f'<circle cx="{x - 2.5}" cy="107" r="1.6" fill="#fff"/>'
    cheeks = (f'<ellipse cx="64" cy="119" rx="8" ry="4.5" fill="{blush}" opacity="{blush_op}"/>'
              f'<ellipse cx="136" cy="119" rx="8" ry="4.5" fill="{blush}" opacity="{blush_op}"/>')
    mouth = f'<path d="M94,119 Q100,126 106,119" fill="none" stroke="{OL}" stroke-width="3.5"/>'
    return f'<g class="cara">{eyes}{cheeks}{mouth}</g>'


def hand(x, y, skin):
    return ci(x, y, 12, skin)


def glow(id_, color):
    return (f'<radialGradient id="{id_}"><stop offset="0" stop-color="{color}" stop-opacity=".75"/>'
            f'<stop offset="1" stop-color="{color}" stop-opacity="0"/></radialGradient>')


def svg(name, defs, sombra, pies, tronco, mano_i, mano_d, libre=""):
    """Escribe el personaje completo (para menús) y cada capa por separado (para el juego).
    Todas las capas comparten viewBox, así que se alinean solas."""
    pie_i, pie_d = el(84, 199, 13, 8, pies), el(116, 199, 13, 8, pies)
    body = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{VB}" class="chibi chibi-{name}">'
            f'<defs>{defs}</defs>'
            f'<g stroke-linejoin="round" stroke-linecap="round">'
            f'{sombra}<g class="pies">{pie_i}{pie_d}</g>'
            f'<g class="tronco">{tronco}</g>'
            f'<g class="mano mano-i">{mano_i}</g>'
            f'<g class="mano mano-d">{mano_d}</g>'
            f'</g></svg>')
    write(f"personajes/{name}/completo.svg", body)
    for parte, contenido in (("pie-i", pie_i), ("pie-d", pie_d), ("tronco", tronco), ("mano-i", mano_i), ("mano-d", mano_d)):
        write(f"personajes/{name}/{parte}.svg", wrap(VB, contenido, defs))
    # la mano derecha sin el arma de la clase, para cuando sostiene una herramienta
    write(f"personajes/{name}/mano-d-libre.svg", wrap(VB, libre))
    return body


# ---------- Guerrero ----------
def guerrero():
    skin, hair, tunic, steel, steel_d, gold, wood = "#f5c39b", "#6b3f24", "#cf4a3f", "#c9d2dc", "#8e9bab", "#f2c14e", "#b0743f"
    tronco = (
        pa(BODY, tunic) +
        pa("M80,146 Q100,156 120,146 L123,170 Q100,178 77,170 Z", steel, SW2) +
        f'<rect x="72" y="177" width="56" height="9" rx="3" fill="#6b3f24" stroke="{OL}" stroke-width="{SW2}"/>' +
        f'<rect x="94" y="175.5" width="12" height="12" rx="2" fill="{gold}" stroke="{OL}" stroke-width="3"/>' +
        head(skin) + pa(BANGS, hair) + face() +
        pa("M96,28 C90,6 108,-14 136,-10 C128,-2 126,4 128,14 C118,10 110,16 108,28 Z", "#e2483d") +
        pa("M38,88 C34,42 66,22 100,22 C134,22 166,42 162,88 Z", steel) +
        f'<path d="M100,25 L100,72" stroke="{steel_d}" stroke-width="5" fill="none"/>' +
        f'<path d="M58,38 Q48,52 46,70" stroke="#fff" stroke-width="5" fill="none" opacity=".6"/>' +
        pa("M35,78 Q100,64 165,78 L165,93 Q100,80 35,93 Z", steel_d, 5) +
        "".join(ci(x, y, 2.6, steel, 2.5) for x, y in ((50, 82), (75, 76.5), (125, 76.5), (150, 82)))
    )
    mano_d = (
        f'<g transform="translate(138,166) rotate(22)">'
        f'{pa("M-6,-14 L-6,-78 L0,-92 L6,-78 L6,-14 Z", "#e6ecf2", 5)}'
        f'<path d="M0,-20 L0,-76" stroke="#aab6c4" stroke-width="2.5"/>'
        f'<rect x="-17" y="-19" width="34" height="8" rx="3" fill="{gold}" stroke="{OL}" stroke-width="{SW2}"/>'
        f'<rect x="-4" y="-11" width="8" height="22" rx="3" fill="#6b3f24" stroke="{OL}" stroke-width="{SW2}"/>'
        f'{ci(0, 15, 5, gold, SW2)}</g>' + hand(138, 166, skin)
    )
    # la mano queda detrás del escudo: así se ve sujeto, no al lado
    mano_i = (hand(62, 170, skin) + ci(60, 172, 27, steel) + ci(60, 172, 19, wood, SW2) +
              f'<path d="M60,154 L60,190 M42,172 L78,172" stroke="#8a5530" stroke-width="3"/>' +
              ci(60, 172, 7, steel, SW2))
    return svg("guerrero", "", shadow(), feet("#5a3a28"), tronco, mano_i, mano_d, hand(138, 166, skin))


# ---------- Sanadora ----------
def sanadora():
    skin, hair, robe, green, gold, wood = "#fcd9bf", "#f5a9c8", "#f7f3ec", "#4fb874", "#ecc04f", "#a8743f"
    tronco = (
        pa("M40,96 C30,146 40,180 56,186 Q68,178 68,150 L132,150 Q132,178 144,186 C160,180 170,146 160,96 Z", hair) +
        pa(BODY, robe) +
        pa("M84,146 L92,146 L92,197 L84,195 Z", green, SW2) + pa("M108,146 L116,146 L116,195 L108,197 Z", green, SW2) +
        heart(100, 166, 6, green, 3) +
        head(skin) + pa(BANGS, hair) +
        pa("M40,100 C36,124 40,146 48,156 Q56,150 54,128 Q52,112 50,100 Z", hair, SW2) +
        pa("M160,100 C164,124 160,146 152,156 Q144,150 146,128 Q148,112 150,100 Z", hair, SW2) +
        face() +
        line_ol("M48,70 Q100,44 152,70", gold, 6) +
        heart(100, 56, 9, "#62d58a")
    )
    mano_d = (
        f'<circle cx="147" cy="52" r="30" fill="url(#san-brillo)"/>' +
        f'<rect x="142" y="66" width="10" height="138" rx="5" fill="{wood}" stroke="{OL}" stroke-width="5"/>' +
        f'<circle cx="147" cy="52" r="17" fill="none" stroke="{OL}" stroke-width="12"/>' +
        f'<circle cx="147" cy="52" r="17" fill="none" stroke="{gold}" stroke-width="6"/>' +
        heart(147, 53, 8, "#62d58a") +
        hand(147, 168, skin)
    )
    mano_i = hand(58, 168, skin) + sparkle(44, 146, 7, "#9af0b4")
    defs = glow("san-brillo", "#7dffa8")
    return svg("sanadora", defs, shadow(), feet("#c9a46a"), tronco, mano_i, mano_d, hand(147, 168, skin))


# ---------- Mago ----------
def mago():
    skin, hair, robe, hat, gold = "#f0c4a2", "#ece9f7", "#4b58cf", "#7151dc", "#ffd54f"
    tronco = (
        pa(BODY, robe) +
        pa("M72,186 Q100,196 128,186 L128,194 Q100,204 72,194 Z", gold, SW2) +
        star(100, 162, 8, gold) +
        head(skin) + f'<g clip-path="url(#mag-corte)">{pa(BANGS, hair)}</g>' + face() +
        el(100, 72, 80, 15, hat) +
        pa("M40,72 C52,40 78,10 98,-4 C110,-15 128,-18 142,-8 C128,-5 118,3 114,15 C130,38 150,58 160,72 Q100,86 40,72 Z", hat) +
        pa("M46,62 Q100,76 154,62 L160,72 Q100,86 40,72 Z", "#4a2fa3", SW2) +
        star(88, 34, 6, gold) + star(116, 46, 4.5, gold) + star(104, 12, 4, gold)
    )
    mano_i = (
        f'<circle cx="56" cy="136" r="30" fill="url(#mag-brillo)"/>' +
        ci(56, 136, 13, "#86e6ff", 5) +
        f'<circle cx="51" cy="131" r="4" fill="#fff" opacity=".9"/>' +
        sparkle(34, 120, 6, "#c7f4ff") + sparkle(38, 160, 5, "#c7f4ff") +
        hand(60, 170, skin)
    )
    mano_d = (line_ol("M138,170 L160,132", "#8a5a2b", 5) + star(161, 128, 9, gold) + hand(138, 168, skin))
    defs = glow("mag-brillo", "#7ae3ff") + '<clipPath id="mag-corte"><rect x="0" y="58" width="200" height="200"/></clipPath>'
    return svg("mago", defs, shadow(), feet("#3b2a5c"), tronco, mano_i, mano_d, hand(138, 168, skin))


# ---------- Arquero ----------
def arquero():
    skin, hair, tunic, hood, hood_d, leather = "#d99a6c", "#8a4b2a", "#55a861", "#3f8f4f", "#2f6e3c", "#8a5a2b"
    quiver = (
        f'<g transform="translate(156,84) rotate(30)">'
        + "".join(
            f'<path d="M{x},-48 L{x},-82" stroke="{OL}" stroke-width="7"/><path d="M{x},-48 L{x},-82" stroke="#e8dcc4" stroke-width="3"/>'
            + pa(f"M{x},-80 L{x - 6},-92 L{x},-88 L{x + 6},-92 Z", c, 3)
            for x, c in ((-7, "#e2483d"), (0, "#fff"), (7, "#e2483d")))
        + f'<rect x="-12" y="-52" width="24" height="78" rx="7" fill="{leather}" stroke="{OL}" stroke-width="{SW}"/>'
        + f'<path d="M-12,-40 L12,-40" stroke="{OL}" stroke-width="3"/></g>'
    )
    tronco = (
        pa("M34,104 C26,46 66,16 108,18 C134,19 156,10 178,2 C168,22 172,42 168,62 C174,80 172,96 166,106 Z", hood) +
        quiver +
        pa(BODY, tunic) +
        line_ol("M80,142 L124,188", leather, 6) +
        f'<rect x="72" y="177" width="56" height="9" rx="3" fill="{leather}" stroke="{OL}" stroke-width="{SW2}"/>' +
        head(skin) + pa(BANGS, hair) +
        pa("M37,96 C33,44 66,24 100,24 C134,24 167,44 163,96 Q156,76 138,70 Q100,60 62,70 Q44,76 37,96 Z", hood) +
        f'<path d="M62,70 Q100,60 138,70" stroke="{hood_d}" stroke-width="4" fill="none"/>' +
        face("#e0707a", ".5")
    )
    mano_i = (
        f'<path d="M84,120 L84,216" stroke="{OL}" stroke-width="2.5"/>' +
        line_ol("M84,120 Q40,168 84,216", "#a8692f", 7) +
        ci(84, 120, 4, "#a8692f", 3) + ci(84, 216, 4, "#a8692f", 3) +
        hand(63, 168, skin)
    )
    mano_d = hand(138, 168, skin)
    return svg("arquero", "", shadow(), feet("#6b4426"), tronco, mano_i, mano_d, hand(138, 168, skin))


# ---------- Científica ----------
def cientifica():
    skin, hair, coat, shirt, brass, glass, liquid = "#8d5a3b", "#2bb3a3", "#f3f5f7", "#7b5be0", "#e0a945", "#e3f7ff", "#7be36b"
    tronco = (
        ci(100, 32, 19, hair) +
        pa("M38,98 C30,138 44,152 62,148 L138,148 C156,152 170,138 162,98 Z", hair) +
        pa(BODY, coat) +
        pa("M88,140 L100,172 L112,140 Z", shirt, SW2) +
        f'<path d="M88,142 L96,180 M112,142 L104,180" stroke="{OL}" stroke-width="3" fill="none"/>' +
        f'<rect x="108" y="174" width="13" height="11" rx="2" fill="#dfe5ea" stroke="{OL}" stroke-width="3"/>' +
        f'<path d="M112,174 L112,166" stroke="{OL}" stroke-width="6"/><path d="M112,174 L112,166" stroke="#f05a5a" stroke-width="2.5"/>' +
        head(skin) + pa(BANGS, hair) + face("#ff9aa8", ".45") +
        line_ol("M42,78 Q100,58 158,78", "#4a3b52", 6) +
        f'<rect x="92" y="64" width="16" height="8" rx="3" fill="{brass}" stroke="{OL}" stroke-width="3"/>' +
        ci(80, 70, 14, brass, 5) + ci(80, 70, 8.5, "#9fe4ff", 3) + '<circle cx="77" cy="67" r="2.6" fill="#fff"/>' +
        ci(120, 70, 14, brass, 5) + ci(120, 70, 8.5, "#9fe4ff", 3) + '<circle cx="117" cy="67" r="2.6" fill="#fff"/>'
    )
    mano_d = (
        ci(167, 104, 4, liquid, 3) + ci(173, 93, 3.2, liquid, 3) + ci(168, 83, 2.6, liquid, 3) +
        f'<rect x="150" y="120" width="12" height="24" fill="{glass}" stroke="{OL}" stroke-width="5"/>' +
        f'<rect x="147" y="115" width="18" height="7" rx="3" fill="{glass}" stroke="{OL}" stroke-width="{SW2}"/>' +
        f'<circle cx="156" cy="154" r="16" fill="{glass}"/>' +
        f'<path d="M140.5,157 A16,16 0 0 0 171.5,157 Z" fill="{liquid}"/>' +
        f'<circle cx="156" cy="154" r="16" fill="none" stroke="{OL}" stroke-width="5"/>' +
        '<circle cx="150" cy="148" r="3" fill="#fff" opacity=".9"/>' +
        hand(156, 171, skin)
    )
    mano_i = hand(60, 168, skin)
    return svg("cientifica", "", shadow(), feet("#3d3550"), tronco, mano_i, mano_d, hand(156, 171, skin))


# ---------- Árbol ----------
def arbol():
    blobs = [(100, 74, 46), (62, 102, 34), (138, 102, 34), (100, 118, 40), (70, 66, 28), (130, 66, 28)]
    outline = "".join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{OL}" stroke="{OL}" stroke-width="{SW * 2}"/>' for x, y, r in blobs)
    dark = "".join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#3f9a4a"/>' for x, y, r in blobs)
    light = "".join(f'<circle cx="{x}" cy="{y - 6}" r="{r - 5}" fill="#5cc062"/>' for x, y, r in blobs)
    shine = "".join(f'<circle cx="{x - r * .35}" cy="{y - r * .45}" r="{r * .22}" fill="#8fe08a"/>' for x, y, r in blobs[:3])
    fruit = "".join(ci(x, y, 6, "#ee5a4f", 3) + f'<circle cx="{x - 2}" cy="{y - 2}" r="1.8" fill="#fff"/>'
                    for x, y in ((74, 96), (126, 84), (108, 124), (58, 120)))
    body = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{VB}" class="arbol">'
            f'<g stroke-linejoin="round" stroke-linecap="round">'
            f'<ellipse cx="100" cy="209" rx="58" ry="10" fill="#000" opacity=".16"/>'
            + pa("M88,140 C88,170 86,190 76,206 Q100,212 124,206 C114,190 112,170 112,140 Z", "#8b5a34")
            + f'<path d="M100,170 Q96,184 92,196" stroke="#6e4426" stroke-width="3" fill="none"/>'
            + f'<g class="copa">{outline}{dark}{light}{shine}{fruit}</g>'
            + '</g></svg>')
    write("objetos/arbol.svg", body)
    return body


def canopy(blobs, dark="#3f9a4a", light="#5cc062", sw=SW * 2):
    outline = "".join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{OL}" stroke="{OL}" stroke-width="{sw}"/>' for x, y, r in blobs)
    d = "".join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{dark}"/>' for x, y, r in blobs)
    l = "".join(f'<circle cx="{x}" cy="{y - 4}" r="{r - 4}" fill="{light}"/>' for x, y, r in blobs)
    return outline + d + l


def objetos():
    sombra = lambda rx: f'<ellipse cx="60" cy="93" rx="{rx}" ry="7" fill="#000" opacity=".14"/>'
    roca = (sombra(46) +
            pa("M16,90 C6,66 20,36 50,30 C80,24 108,42 106,70 C105,84 98,92 84,92 L28,92 Z", "#aab4c0") +
            '<path d="M28,64 C28,48 42,38 58,38 C48,46 42,56 40,72 Z" fill="#cdd5de"/>' +
            f'<path d="M76,46 L82,60 L75,73" stroke="{OL}" stroke-width="3" fill="none"/>' +
            el(100, 87, 10, 6.5, "#97a2b0", SW2))
    write("objetos/roca.svg", wrap(VO, roca))
    bayas = "".join(ci(x, y, 5.5, "#d6336c", 3) + f'<circle cx="{x - 1.8}" cy="{y - 1.8}" r="1.6" fill="#fff"/>'
                    for x, y in ((42, 66), (68, 52), (82, 76), (54, 84), (62, 68), (32, 82)))
    arbusto = sombra(46) + canopy([(60, 60, 26), (34, 74, 20), (86, 74, 20), (60, 80, 22)]) + bayas
    write("objetos/arbusto.svg", wrap(VO, arbusto))
    tocon = (sombra(30) +
             pa("M40,70 L39,88 Q60,97 81,88 L80,70 Z", "#8b5a34") +
             pa("M39,88 Q32,92 30,94 L44,93 Z", "#8b5a34", SW2) + pa("M81,88 Q88,92 90,94 L76,93 Z", "#8b5a34", SW2) +
             el(60, 70, 20, 8, "#dcae72") +
             '<ellipse cx="60" cy="70" rx="11" ry="4" fill="none" stroke="#a8763f" stroke-width="2.5"/>')
    write("objetos/tocon.svg", wrap(VO, tocon))


def items():
    madera = (f'<g transform="rotate(-18 32 34)">' +
              f'<rect x="8" y="22" width="44" height="22" rx="10" fill="#a8693a" stroke="{OL}" stroke-width="4"/>' +
              f'<path d="M16,29 L36,29 M20,37 L40,37" stroke="#7d4a25" stroke-width="2.5"/>' +
              el(50, 33, 8, 11, "#e2b37a", 4) +
              '<ellipse cx="50" cy="33" rx="3.5" ry="5" fill="none" stroke="#a8763f" stroke-width="2"/></g>')
    write("items/madera.svg", wrap(VI, madera))
    piedra = (pa("M10,48 C6,32 18,16 34,16 C52,16 60,30 56,44 C54,52 46,54 38,54 L16,54 Z", "#aab4c0", 4) +
              '<path d="M18,38 C18,28 26,22 36,22 C30,28 26,34 25,44 Z" fill="#cdd5de"/>')
    write("items/piedra.svg", wrap(VI, piedra))
    baya = (pa("M32,16 C36,8 46,6 50,10 C44,12 38,14 32,16 Z", "#4fae5a", 3) +
            f'<path d="M32,16 L32,24" stroke="{OL}" stroke-width="3"/>' +
            "".join(ci(x, y, 10, "#d6336c", 4) + f'<circle cx="{x - 3}" cy="{y - 3}" r="2.6" fill="#fff"/>'
                    for x, y in ((32, 28), (22, 42), (42, 42))))
    write("items/baya.svg", wrap(VI, baya))
    mango = line_ol("M18,52 L44,14", "#a8693a", 6)
    hacha = (mango +
             pa("M33,13 L42,6 C54,2 64,12 61,25 C59,34 50,38 43,33 L37,24 Z", "#b9c3cf", 4) +
             pa("M36,10 L30,6 L26,12 L32,16 Z", "#8e9bab", 3) +
             '<path d="M54,10 C59,14 60,20 58,26" stroke="#fff" stroke-width="2.5" fill="none" opacity=".8"/>')
    write("items/hacha.svg", wrap(VI, hacha))
    pico = (mango +
            pa("M8,26 C18,4 46,0 62,14 C52,12 46,16 42,22 C34,14 20,16 8,26 Z", "#b9c3cf", 4) +
            '<path d="M24,14 C32,10 42,9 50,10" stroke="#fff" stroke-width="2.5" fill="none" opacity=".8"/>')
    write("items/pico.svg", wrap(VI, pico))
    jugo = (f'<path d="M38,4 L34,20" stroke="{OL}" stroke-width="7"/><path d="M38,4 L34,20" stroke="#ff6fa8" stroke-width="3"/>' +
            pa("M16,18 L48,18 L44,56 Q32,60 20,56 Z", "#e9f6ff", 4) +
            '<path d="M18.6,30 L45.4,30 L43.2,54 Q32,58 20.8,54 Z" fill="#c2367a"/>' +
            f'<path d="M16,18 L48,18 L44,56 Q32,60 20,56 Z" fill="none" stroke="{OL}" stroke-width="4"/>' +
            '<path d="M22,34 L23,50" stroke="#fff" stroke-width="3" opacity=".7"/>' +
            ci(30, 42, 2.4, "#ff9fc8", 0) + ci(37, 47, 1.8, "#ff9fc8", 0))
    write("items/jugo.svg", wrap(VI, jugo))


def iconos():
    write("iconos/vida.svg", wrap(VC, heart(16, 17, 9, "#ef4b5a", 2.5)))
    comida = (f'<rect x="17" y="17" width="6" height="11" rx="2" transform="rotate(-45 20 22)" fill="#fff6e8" stroke="{OL}" stroke-width="2.5"/>' +
              ci(26, 25, 3, "#fff6e8", 2.5) + ci(23, 28, 3, "#fff6e8", 2.5) +
              el(13, 13, 10, 8.5, "#d98b4a", 2.5, 'transform="rotate(-45 13 13)"') +
              '<circle cx="10" cy="10" r="2.4" fill="#f2b27a"/>')
    write("iconos/comida.svg", wrap(VC, comida))
    agua = (pa("M16,3 C11,11 6,16 6,21 A10,10 0 0 0 26,21 C26,16 21,11 16,3 Z", "#4aa8f0", 2.5) +
            '<path d="M11,21 C11,18 12.5,16 14,14" stroke="#fff" stroke-width="2.5" fill="none" opacity=".85"/>')
    write("iconos/agua.svg", wrap(VC, agua))


def criaturas():
    """Criaturas: base de los pies en (60, 92) como los objetos. La sombra la pone el juego."""
    gel = (pa("M18,92 C14,70 30,40 60,38 C90,40 106,70 102,92 Z", "#7be36b") +
           '<path d="M23,86 C40,93 80,93 97,86 L99,89 L21,89 Z" fill="#5cc062"/>' +
           f'<path d="M18,92 C14,70 30,40 60,38 C90,40 106,70 102,92 Z" fill="none" stroke="{OL}" stroke-width="{SW}"/>' +
           '<ellipse cx="40" cy="56" rx="9" ry="5.5" fill="#fff" opacity=".7" transform="rotate(-32 40 56)"/>' +
           '<circle cx="53" cy="47" r="3" fill="#fff" opacity=".8"/>' +
           el(47, 67, 5.5, 7.5, OL, 0) + el(73, 67, 5.5, 7.5, OL, 0) +
           ci(49, 64, 2.2, "#fff", 0) + ci(75, 64, 2.2, "#fff", 0) +
           el(38, 78, 5.5, 3.2, "#ff8fa3", 0, 'opacity=".55"') + el(82, 78, 5.5, 3.2, "#ff8fa3", 0, 'opacity=".55"') +
           f'<path d="M54,78 Q60,84 66,78" stroke="{OL}" stroke-width="3.5" fill="none"/>')
    write("criaturas/gelatina.svg", wrap(VO, gel))

    crema = "#fff6e8"
    conejo = (el(70, 30, 6.5, 17, crema, SW, 'transform="rotate(-12 70 30)"') +
              el(70, 31, 2.8, 11, "#ffb3c6", 0, 'transform="rotate(-12 70 31)"') +
              el(86, 32, 6.5, 16, crema, SW, 'transform="rotate(16 86 32)"') +
              el(86, 33, 2.8, 10, "#ffb3c6", 0, 'transform="rotate(16 86 33)"') +
              ci(34, 74, 8, "#ffffff") +
              el(56, 77, 25, 17, crema) +
              el(47, 90, 9, 5, crema, SW2) + el(69, 90, 9, 5, crema, SW2) +
              ci(79, 59, 18, crema) +
              ci(85, 56, 3.8, OL, 0) + ci(86.3, 54.6, 1.4, "#fff", 0) +
              ci(96, 61, 2.6, "#ff8fa3", 2) +
              el(85, 67, 4.5, 2.6, "#ff8fa3", 0, 'opacity=".6"'))
    write("criaturas/conejo.svg", wrap(VO, conejo))

    hongo = (el(50, 91, 9, 5, "#b98a5a", SW2) + el(70, 91, 9, 5, "#b98a5a", SW2) +
             pa("M43,91 C40,80 40,67 44,56 L76,56 C80,67 80,80 77,91 Z", "#f3e3c4") +
             pa("M12,60 C12,30 38,14 60,14 C82,14 108,30 108,60 C90,68 30,68 12,60 Z", "#e2483d") +
             '<path d="M22,58 C40,63 80,63 98,58" stroke="#b8323a" stroke-width="4" fill="none" opacity=".6"/>' +
             ci(38, 36, 7, "#fff", SW2) + ci(64, 26, 6, "#fff", SW2) + ci(87, 42, 6, "#fff", SW2) + ci(26, 52, 4.2, "#fff", 3) +
             f'<path d="M49,68 L57,72 M71,68 L63,72" stroke="{OL}" stroke-width="3.5"/>' +
             ci(55, 77, 3.4, OL, 0) + ci(65, 77, 3.4, OL, 0) +
             f'<path d="M55,86 Q60,82 65,86" stroke="{OL}" stroke-width="3" fill="none"/>')
    write("criaturas/hongo.svg", wrap(VO, hongo))

    def murci(alas):
        cuerpo = (pa("M47,40 L44,22 L55,33 Z", "#6b4fa0", SW2) + pa("M73,40 L76,22 L65,33 Z", "#6b4fa0", SW2) +
                  ci(60, 50, 18, "#6b4fa0") +
                  el(60, 57, 10, 7, "#8a6cc0", 0) +
                  ci(53, 47, 5.5, "#fff", 2.5) + ci(67, 47, 5.5, "#fff", 2.5) +
                  ci(54, 48, 2.6, OL, 0) + ci(66, 48, 2.6, OL, 0) +
                  pa("M56,57 L58,62 L60,57 Z", "#fff", 2) + pa("M60,57 L62,62 L64,57 Z", "#fff", 2))
        return wrap(VO, alas + cuerpo)
    ala = "#4a3577"
    arriba = (pa("M45,46 C32,28 16,24 6,30 C14,36 16,44 14,52 C22,48 30,50 36,56 C38,51 42,49 45,48 Z", ala) +
              pa("M75,46 C88,28 104,24 114,30 C106,36 104,44 106,52 C98,48 90,50 84,56 C82,51 78,49 75,48 Z", ala))
    abajo = (pa("M44,48 C34,54 22,70 10,72 C14,66 14,60 12,56 C20,58 28,54 34,46 Z", ala) +
             pa("M76,48 C86,54 98,70 110,72 C106,66 106,60 108,56 C100,58 92,54 86,46 Z", ala))
    write("criaturas/murcielago.svg", murci(arriba))
    write("criaturas/murcielago-2.svg", murci(abajo))


def items_combate():
    gel = (pa("M12,50 C8,34 18,18 32,18 C46,18 56,34 52,50 Q32,56 12,50 Z", "#7be36b", 4) +
           '<ellipse cx="24" cy="30" rx="5" ry="3.4" fill="#fff" opacity=".75" transform="rotate(-30 24 30)"/>')
    write("items/gel.svg", wrap(VI, gel))
    carne = (line_ol("M38,38 L51,51", "#fff6e8", 7) + ci(54, 48, 5, "#fff6e8", 3) + ci(48, 55, 5, "#fff6e8", 3) +
             el(27, 27, 18, 14, "#c8643c", 4, 'transform="rotate(-45 27 27)"') +
             el(21, 22, 6, 3.4, "#e8946a", 0, 'transform="rotate(-45 21 22)"'))
    write("items/carne.svg", wrap(VI, carne))
    seta = (pa("M26,34 L24,54 Q32,58 40,54 L38,34 Z", "#f3e3c4", 4) +
            pa("M8,36 C8,18 22,10 32,10 C42,10 56,18 56,36 Q32,42 8,36 Z", "#e2483d", 4) +
            ci(21, 24, 4, "#fff", 0) + ci(37, 19, 3.5, "#fff", 0) + ci(46, 29, 3.5, "#fff", 0))
    write("items/seta.svg", wrap(VI, seta))
    pocion = (f'<rect x="25" y="5" width="14" height="8" rx="2.5" fill="#a8693a" stroke="{OL}" stroke-width="3.5"/>' +
              f'<rect x="27" y="12" width="10" height="10" fill="#e9f6ff" stroke="{OL}" stroke-width="3.5"/>' +
              ci(32, 40, 18, "#e9f6ff", 0) + ci(32, 42, 14, "#ef4b5a", 0) +
              heart(32, 42, 5, "#fff", 0) +
              f'<circle cx="32" cy="40" r="18" fill="none" stroke="{OL}" stroke-width="4"/>' +
              '<path d="M20,34 C21,29 24,26 27,25" stroke="#fff" stroke-width="3" fill="none" opacity=".8"/>')
    write("items/pocion.svg", wrap(VI, pocion))

    # lo que lanza cada clase
    flecha = (line_ol("M10,32 L50,32", "#a8693a", 4) + pa("M48,23 L62,32 L48,41 Z", "#b9c3cf", 3) +
              pa("M12,32 L3,23 L16,24 Z", "#ef4b5a", 3) + pa("M12,32 L3,41 L16,40 Z", "#ef4b5a", 3))
    write("efectos/flecha.svg", wrap(VI, flecha))
    magia = ci(32, 32, 26, "#c58cff", 0).replace("/>", ' opacity=".45"/>') + star(32, 32, 19, "#f7d64a", 3) + ci(32, 32, 5, "#fff", 0)
    write("efectos/magia.svg", wrap(VI, magia))
    frasco = (f'<rect x="26" y="8" width="12" height="12" fill="#e9f6ff" stroke="{OL}" stroke-width="3.5"/>' +
              ci(32, 38, 17, "#e9f6ff", 0) + ci(32, 40, 13, "#5ad17a", 0) + ci(27, 37, 3, "#c9f7d4", 0) +
              f'<circle cx="32" cy="38" r="17" fill="none" stroke="{OL}" stroke-width="4"/>')
    write("efectos/frasco.svg", wrap(VI, frasco))


VCASA = "0 0 120 140"   # casa: 3x2 casillas, la base del dibujo queda en y=136
VCOFRE = "0 0 64 64"    # cofre: 1 casilla, base en y=60


def dibujo_casa(sombra=True):
    tablas = "".join(f'<path d="M16,{y} L104,{y}" stroke="#a8693a" stroke-width="2.5"/>' for y in (76, 88, 100, 112, 124))
    ventana = lambda x: (f'<rect x="{x}" y="80" width="20" height="18" rx="3" fill="#bfe6ff" stroke="{OL}" stroke-width="4"/>'
                         f'<path d="M{x + 10},80 L{x + 10},98 M{x},89 L{x + 20},89" stroke="{OL}" stroke-width="3"/>'
                         f'<path d="M{x + 3},84 L{x + 7},84" stroke="#fff" stroke-width="2.5"/>')
    tejas = "".join(f'<path d="M{60 - w},{y} L{60 + w},{y}" stroke="#b83c2b" stroke-width="2.5"/>' for y, w in ((36, 22), (48, 34), (60, 46)))
    return ((f'<ellipse cx="60" cy="135" rx="58" ry="6" fill="#000" opacity=".15"/>' if sombra else "") +
            f'<rect x="84" y="16" width="13" height="30" fill="#aab4c0" stroke="{OL}" stroke-width="4"/>' +
            f'<rect x="81" y="12" width="19" height="7" rx="2" fill="#8e9bab" stroke="{OL}" stroke-width="3.5"/>' +
            f'<rect x="12" y="62" width="96" height="72" rx="5" fill="#c98a4b" stroke="{OL}" stroke-width="5"/>' + tablas +
            ventana(20) + ventana(80) +
            pa("M48,134 L48,104 Q60,94 72,104 L72,134 Z", "#7a4a25", 4) +
            ci(67, 120, 2.6, "#f2c14e", 2) +
            el(60, 136, 15, 3.5, "#aab4c0", 3) +
            pa("M2,70 L60,12 L118,70 Q60,78 2,70 Z", "#e2563f", 5) + tejas +
            f'<path d="M20,64 L60,24" stroke="#fff" stroke-width="3" opacity=".35"/>')


def dibujo_cofre(sombra=True):
    return ((f'<ellipse cx="32" cy="59" rx="26" ry="4" fill="#000" opacity=".16"/>' if sombra else "") +
            f'<rect x="8" y="28" width="48" height="30" rx="4" fill="#b0743f" stroke="{OL}" stroke-width="4"/>' +
            f'<path d="M12,44 L52,44" stroke="#8a5530" stroke-width="2.5"/>' +
            pa("M8,30 L8,22 Q32,8 56,22 L56,30 Z", "#c98a4b", 4) +
            f'<rect x="14" y="16" width="5" height="42" fill="#8e9bab" stroke="{OL}" stroke-width="2.5"/>' +
            f'<rect x="45" y="16" width="5" height="42" fill="#8e9bab" stroke="{OL}" stroke-width="2.5"/>' +
            f'<rect x="27" y="26" width="10" height="11" rx="2" fill="#f2c14e" stroke="{OL}" stroke-width="3"/>')


def construcciones():
    write("objetos/casa.svg", wrap(VCASA, dibujo_casa()))
    write("objetos/cofre.svg", wrap(VCOFRE, dibujo_cofre()))
    write("items/casa.svg", f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 0 132 140"><g stroke-linejoin="round" stroke-linecap="round">{dibujo_casa(False)}</g></svg>')
    write("items/cofre.svg", wrap("2 6 60 56", dibujo_cofre(False)))


VCUEVA = "0 0 120 110"   # entrada de cueva: 3x2 casillas, base en y=104


def dibujo_horno(sombra=True):
    return ((f'<ellipse cx="32" cy="59" rx="26" ry="4" fill="#000" opacity=".16"/>' if sombra else "") +
            f'<rect x="38" y="4" width="10" height="16" fill="#8e9bab" stroke="{OL}" stroke-width="3.5"/>' +
            pa("M8,58 L8,32 Q8,10 32,10 Q56,10 56,32 L56,58 Z", "#aab4c0", 4) +
            f'<path d="M12,30 L24,30 M30,22 L44,22 M40,40 L52,40 M12,46 L18,46" stroke="#8e9bab" stroke-width="2.5"/>' +
            pa("M20,58 L20,46 Q32,32 44,46 L44,58 Z", "#2b1d2e", 3.5) +
            pa("M25,58 C22,52 27,46 30,42 C31,47 35,46 36,42 C40,47 42,53 39,58 Z", "#ff8a2a", 0) +
            pa("M29,58 C28,54 31,51 32,48 C33,51 36,53 35,58 Z", "#ffe066", 0) +
            '<path d="M14,26 C16,18 22,14 28,13" stroke="#fff" stroke-width="2.5" fill="none" opacity=".6"/>')


def dibujo_cofre_viejo(abierto):
    cuerpo = (f'<ellipse cx="32" cy="59" rx="26" ry="4" fill="#000" opacity=".16"/>' +
              f'<rect x="8" y="28" width="48" height="30" rx="4" fill="#8d7a68" stroke="{OL}" stroke-width="4"/>' +
              f'<path d="M12,44 L52,44" stroke="#6e5d4e" stroke-width="2.5"/>' +
              f'<rect x="14" y="28" width="5" height="30" fill="#7d8794" stroke="{OL}" stroke-width="2.5"/>' +
              f'<rect x="45" y="28" width="5" height="30" fill="#7d8794" stroke="{OL}" stroke-width="2.5"/>' +
              el(48, 54, 6, 3, "#6fbf5f", 0) + el(16, 33, 5, 2.5, "#6fbf5f", 0))
    if abierto:
        return (cuerpo + pa("M8,30 Q32,24 56,30 L56,34 Q32,28 8,34 Z", "#2b1d2e", 3) +
                pa("M10,28 L4,8 Q30,-2 58,8 L54,28 Z", "#a08c78", 4) +
                f'<path d="M30,6 L32,26" stroke="#7d8794" stroke-width="4"/>')
    return (cuerpo + pa("M8,30 L8,22 Q32,8 56,22 L56,30 Z", "#a08c78", 4) +
            f'<rect x="27" y="24" width="10" height="11" rx="2" fill="#c9a24a" stroke="{OL}" stroke-width="3"/>' +
            el(24, 18, 7, 3, "#6fbf5f", 0) +
            '<path d="M44,16 L56,24 M50,16 L50,26" stroke="#fff" stroke-width="1.2" opacity=".6"/>')


def minerales_y_cuevas():
    sombra = lambda rx: f'<ellipse cx="60" cy="93" rx="{rx}" ry="7" fill="#000" opacity=".14"/>'
    base = "M16,90 C6,66 20,36 50,30 C80,24 108,42 106,70 C105,84 98,92 84,92 L28,92 Z"
    def veta(mancha, brillo):
        manchas = "".join(ci(x, y, r, mancha, 3) + ci(x - r * 0.35, y - r * 0.35, r * 0.3, brillo, 0)
                          for x, y, r in ((42, 62, 7.5), (70, 50, 6.5), (80, 76, 6), (56, 80, 5)))
        return wrap(VO, sombra(46) + pa(base, "#8f99a6") +
                    '<path d="M28,64 C28,48 42,38 58,38 C48,46 42,56 40,72 Z" fill="#a9b3bf"/>' + manchas)
    write("objetos/veta-carbon.svg", veta("#2b2b33", "#6b6b78"))
    write("objetos/veta-hierro.svg", veta("#d98b4a", "#ffd2a8"))

    write("objetos/horno.svg", wrap(VCOFRE, dibujo_horno()))
    write("items/horno.svg", wrap("2 2 60 60", dibujo_horno(False)))
    write("objetos/cofre-viejo.svg", wrap(VCOFRE, dibujo_cofre_viejo(False)))
    write("objetos/cofre-viejo-abierto.svg", wrap(VCOFRE, dibujo_cofre_viejo(True)))

    cueva = ('<ellipse cx="60" cy="104" rx="58" ry="6" fill="#000" opacity=".16"/>' +
             pa("M4,104 C0,70 14,34 44,22 C64,12 92,18 106,40 C118,58 120,86 116,104 Z", "#9aa3ae", 5) +
             '<path d="M22,56 C28,38 44,28 60,26 C48,36 38,46 34,62 Z" fill="#bcc4cd"/>' +
             el(78, 24, 16, 7, "#6fbf5f", 0) + el(30, 40, 10, 5, "#6fbf5f", 0) +
             f'<path d="M92,48 L98,60 L92,70" stroke="{OL}" stroke-width="3" fill="none"/>' +
             pa("M36,104 L36,78 Q60,50 84,78 L84,104 Z", "#2b1d2e", 4) +
             '<path d="M44,104 L44,84 Q60,66 76,84 L76,104 Z" fill="#1a1220"/>' +
             f'<rect x="32" y="74" width="7" height="30" fill="#a8693a" stroke="{OL}" stroke-width="3.5"/>' +
             f'<rect x="81" y="74" width="7" height="30" fill="#a8693a" stroke="{OL}" stroke-width="3.5"/>' +
             f'<rect x="27" y="68" width="66" height="9" rx="2" fill="#8b5a34" stroke="{OL}" stroke-width="3.5"/>' +
             el(14, 100, 9, 5, "#8e9bab", SW2) + el(106, 99, 8, 5, "#8e9bab", SW2))
    write("objetos/cueva.svg", wrap(VCUEVA, cueva))

    # ítems
    write("items/arena.svg", wrap(VI, pa("M6,52 C10,34 22,22 32,22 C42,22 54,34 58,52 Z", "#f1d899", 4) +
                                  ci(24, 40, 1.8, "#d9bd7c", 0) + ci(36, 34, 1.6, "#d9bd7c", 0) + ci(42, 46, 1.8, "#d9bd7c", 0) +
                                  '<path d="M18,38 C22,30 26,27 30,26" stroke="#fff" stroke-width="2.5" fill="none" opacity=".7"/>'))
    write("items/tierra.svg", wrap(VI, pa("M10,48 C6,34 20,18 34,22 C48,18 60,34 54,48 C50,56 18,56 10,48 Z", "#a5744a", 4) +
                                   ci(24, 38, 2.2, "#7d5333", 0) + ci(40, 32, 2, "#7d5333", 0) + ci(44, 44, 2.4, "#7d5333", 0) +
                                   pa("M30,20 L28,10 L34,18 L38,8 L38,20", "#5daf4f", 2.5)))
    write("items/carbon.svg", wrap(VI, pa("M12,46 L16,26 L32,14 L50,22 L56,42 L40,54 L22,54 Z", "#3a3a44", 4) +
                                   '<path d="M32,14 L30,34 L16,26 M30,34 L50,22 M30,34 L40,54" stroke="#5b5b68" stroke-width="2.5" fill="none"/>' +
                                   ci(24, 30, 2, "#9a9aa8", 0)))
    write("items/hierro.svg", wrap(VI, pa("M10,48 C6,32 18,16 34,16 C52,16 60,30 56,44 C54,52 46,54 38,54 L16,54 Z", "#aab4c0", 4) +
                                   ci(24, 34, 5, "#d98b4a", 3) + ci(40, 28, 4, "#d98b4a", 3) + ci(42, 44, 4.5, "#d98b4a", 3)))
    write("items/lingote.svg", wrap(VI, pa("M6,46 L16,28 L48,28 L58,46 Z", "#c3ccd6", 4) +
                                    pa("M16,28 L48,28 L44,22 L20,22 Z", "#e1e7ee", 3) +
                                    '<path d="M14,40 L26,30" stroke="#fff" stroke-width="3" opacity=".8"/>'))
    write("items/vidrio.svg", wrap(VI, f'<rect x="12" y="10" width="40" height="44" rx="4" fill="#d6f1ff" stroke="{OL}" stroke-width="4"/>' +
                                   '<path d="M20,30 L32,18 M22,42 L42,22" stroke="#fff" stroke-width="3.5" opacity=".9"/>'))
    cuerpo = "M24,6 L40,6 L40,18 C50,22 52,30 52,38 L52,52 Q52,58 46,58 L18,58 Q12,58 12,52 L12,38 C12,30 14,22 24,18 Z"
    liquido = "M14,34 L50,34 L50,52 Q50,56 46,56 L18,56 Q14,56 14,52 Z"
    def botella(color, extra=""):
        return wrap(VI, pa(cuerpo, "#e9f6ff", 0) + (f'<path d="{liquido}" fill="{color}"/>' if color else "") + extra +
                    f'<path d="{cuerpo}" fill="none" stroke="{OL}" stroke-width="4"/>' +
                    f'<rect x="22" y="2" width="20" height="8" rx="2.5" fill="#a8693a" stroke="{OL}" stroke-width="3.5"/>' +
                    '<path d="M18,30 C18,26 20,23 24,22" stroke="#fff" stroke-width="3" fill="none" opacity=".85"/>')
    write("items/botella.svg", botella(None))
    write("items/botella-agua.svg", botella("#63b5ea", '<path d="M18,40 L24,40" stroke="#fff" stroke-width="2.5" opacity=".7"/>'))
    write("items/botella-salada.svg", botella("#3fb3a5", ci(22, 46, 1.8, "#fff", 0) + ci(34, 42, 1.6, "#fff", 0) + ci(42, 50, 1.8, "#fff", 0)))
    write("items/cloro.svg", wrap(VI, pa("M14,22 L44,22 Q52,22 52,30 L52,54 Q52,58 48,58 L18,58 Q14,58 14,54 Z", "#ffffff", 4) +
                                  f'<rect x="20" y="10" width="14" height="12" rx="2" fill="#3d8fd8" stroke="{OL}" stroke-width="3.5"/>' +
                                  f'<rect x="20" y="32" width="26" height="18" rx="3" fill="#63b5ea" stroke="{OL}" stroke-width="2.5"/>' +
                                  pa("M33,35 C30,40 28,42 28,44 C28,47 30,48 33,48 C36,48 38,47 38,44 C38,42 36,40 33,35 Z", "#fff", 0)))
    write("items/carne-asada.svg", wrap(VI, line_ol("M38,38 L51,51", "#fff6e8", 7) + ci(54, 48, 5, "#fff6e8", 3) + ci(48, 55, 5, "#fff6e8", 3) +
                                        el(27, 27, 18, 14, "#8b4a26", 4, 'transform="rotate(-45 27 27)"') +
                                        '<path d="M16,26 L26,16 M20,32 L32,20 M26,36 L36,26" stroke="#5e2f16" stroke-width="3"/>'))
    write("items/antorcha.svg", wrap(VI, line_ol("M28,60 L34,26", "#a8693a", 6) +
                                     f'<rect x="27" y="24" width="12" height="8" rx="2" fill="#8b5a34" stroke="{OL}" stroke-width="3" transform="rotate(10 33 28)"/>' +
                                     pa("M35,26 C22,18 28,6 35,1 C37,9 48,11 44,21 C42,25 40,27 35,26 Z", "#ffb030", 3) +
                                     pa("M35,23 C30,19 32,13 35,9 C37,14 41,16 39,20 C38,22 37,23 35,23 Z", "#ffe066", 0)))
    write("items/pala.svg", wrap(VI, line_ol("M44,8 L26,40", "#a8693a", 5) +
                                 f'<path d="M38,6 L50,12" stroke="{OL}" stroke-width="8"/><path d="M38,6 L50,12" stroke="#a8693a" stroke-width="4"/>' +
                                 pa("M18,36 L34,45 L25,60 Q8,62 9,48 Z", "#b9c3cf", 4) +
                                 '<path d="M14,48 C15,44 17,42 20,41" stroke="#fff" stroke-width="2.5" fill="none" opacity=".8"/>'))
    mango = line_ol("M18,52 L44,14", "#a8693a", 6)
    hierro_c = "#8fa3bf"
    write("items/pico-hierro.svg", wrap(VI, mango + pa("M8,26 C18,4 46,0 62,14 C52,12 46,16 42,22 C34,14 20,16 8,26 Z", hierro_c, 4) +
                                        '<path d="M24,14 C32,10 42,9 50,10" stroke="#fff" stroke-width="2.5" fill="none" opacity=".8"/>' +
                                        ci(41, 14, 3, "#5f708a", 0)))
    write("items/hacha-hierro.svg", wrap(VI, mango + pa("M33,13 L42,6 C54,2 64,12 61,25 C59,34 50,38 43,33 L37,24 Z", hierro_c, 4) +
                                         pa("M36,10 L30,6 L26,12 L32,16 Z", "#5f708a", 3) +
                                         '<path d="M54,10 C59,14 60,20 58,26" stroke="#fff" stroke-width="2.5" fill="none" opacity=".8"/>'))


VCAMA = "0 0 64 128"   # cama: 1x2 casillas, base en y=124


def dibujo_cama(sombra=True):
    return ((f'<ellipse cx="32" cy="123" rx="28" ry="4" fill="#000" opacity=".16"/>' if sombra else "") +
            f'<rect x="4" y="6" width="56" height="30" rx="8" fill="#a8693a" stroke="{OL}" stroke-width="4"/>' +
            f'<path d="M12,14 L52,14" stroke="#7d4a25" stroke-width="2.5"/>' +
            f'<rect x="7" y="28" width="50" height="88" rx="6" fill="#fff8ec" stroke="{OL}" stroke-width="4"/>' +
            f'<rect x="13" y="34" width="38" height="18" rx="8" fill="#ffffff" stroke="{OL}" stroke-width="3.5"/>' +
            pa("M7,60 L57,60 L57,110 Q57,116 51,116 L13,116 Q7,116 7,110 Z", "#4aa3ff", 4) +
            f'<path d="M7,68 L57,68" stroke="#2f7fd0" stroke-width="3"/>' +
            ci(22, 88, 3, "#bfe0ff", 0) + ci(42, 98, 3, "#bfe0ff", 0) + ci(34, 80, 2.5, "#bfe0ff", 0) +
            f'<rect x="4" y="108" width="56" height="16" rx="5" fill="#a8693a" stroke="{OL}" stroke-width="4"/>')


def granja_y_pesca():
    lana_c, cara = "#fbf7f0", "#4a3a45"
    # ovejas (mirando a la derecha): cuerpo de nubecitas, cara y patas oscuras
    patas = "".join(f'<rect x="{x}" y="78" width="7" height="14" rx="3" fill="{cara}" stroke="{OL}" stroke-width="3"/>' for x in (36, 48, 66, 78))
    nube = "".join(ci(x, y, r, lana_c, SW) for x, y, r in ((44, 66, 15), (60, 58, 17), (76, 64, 15), (58, 74, 16), (40, 76, 11), (80, 76, 11)))
    relleno = el(60, 68, 30, 14, lana_c, 0)
    cabeza = (el(92, 60, 11, 12, cara, SW) + el(84, 52, 6, 3.5, cara, SW2, 'transform="rotate(-25 84 52)"') +
              ci(95, 57, 2.6, "#fff", 0) + ci(95.6, 57.3, 1.3, OL, 0) + el(97, 66, 3, 2, "#ff8fa3", 0, 'opacity=".7"'))
    write("criaturas/oveja.svg", wrap(VO, patas + nube + relleno + ci(58, 52, 8, lana_c, 0) + cabeza +
                                     '<path d="M48,58 C52,54 56,53 60,54" stroke="#e9e1d4" stroke-width="3" fill="none"/>'))
    pelada = (patas + el(60, 68, 25, 15, "#f3d5c4") + el(60, 63, 18, 6, "#f8e4d8", 0) + ci(44, 60, 3, lana_c, 2) + ci(70, 58, 3, lana_c, 2) + cabeza)
    write("criaturas/oveja-pelada.svg", wrap(VO, pelada))

    # cama
    write("objetos/cama.svg", wrap(VCAMA, dibujo_cama()))
    write("items/cama.svg", wrap("-30 0 124 128", dibujo_cama(False)))

    # plantas por etapa (base en y=92)
    surco = el(60, 90, 22, 6, "#a8743f", 3)
    def tallo(x, alto, color="#5daf4f", hoja=True):
        t = line_ol(f"M{x},90 L{x},{90 - alto}", color, 3)
        if hoja: t += pa(f"M{x},{90 - alto * 0.55} C{x + 8},{90 - alto * 0.75} {x + 12},{90 - alto * 0.6} {x + 12},{90 - alto * 0.5} C{x + 6},{90 - alto * 0.45} {x + 2},{90 - alto * 0.5} {x},{90 - alto * 0.55} Z", color, 2.5)
        return t
    write("objetos/trigo-0.svg", wrap(VO, surco + ci(52, 86, 2.5, "#f1d899", 0) + ci(62, 88, 2.5, "#f1d899", 0) + ci(70, 85, 2.5, "#f1d899", 0)))
    write("objetos/trigo-1.svg", wrap(VO, surco + tallo(50, 14) + tallo(62, 18) + tallo(72, 12)))
    write("objetos/trigo-2.svg", wrap(VO, surco + tallo(46, 30) + tallo(58, 38) + tallo(70, 34) + tallo(78, 26)))
    def espiga(x, alto):
        y = 90 - alto
        return (line_ol(f"M{x},90 L{x},{y + 4}", "#c9a24a", 3) +
                el(x, y, 5.5, 11, "#f2c14e", 3) +
                f'<path d="M{x - 3},{y - 4} L{x + 3},{y - 1} M{x - 3},{y + 3} L{x + 3},{y + 6}" stroke="#c9a24a" stroke-width="2"/>')
    write("objetos/trigo-3.svg", wrap(VO, surco + espiga(44, 40) + espiga(56, 50) + espiga(68, 46) + espiga(80, 36)))
    copa = lambda cx, cy, r: canopy([(cx, cy, r), (cx - r * 0.7, cy + r * 0.4, r * 0.7), (cx + r * 0.7, cy + r * 0.4, r * 0.7)], sw=SW)
    write("objetos/arbolito-0.svg", wrap(VO, el(60, 90, 14, 4, "#000", 0, 'opacity=".12"') + tallo(60, 14)))
    write("objetos/arbolito-1.svg", wrap(VO, el(60, 90, 18, 5, "#000", 0, 'opacity=".12"') + line_ol("M60,90 L60,62", "#8b5a34", 5) + copa(60, 56, 13)))
    write("objetos/arbolito-2.svg", wrap(VO, el(60, 90, 24, 6, "#000", 0, 'opacity=".14"') + line_ol("M60,90 L60,52", "#8b5a34", 7) + copa(60, 42, 20)))

    # ítems
    write("items/lana.svg", wrap(VI, "".join(ci(x, y, r, lana_c, 4) for x, y, r in ((22, 36, 12), (36, 28, 13), (44, 40, 12), (30, 44, 11))) + el(32, 38, 14, 8, lana_c, 0)))
    write("items/tijeras.svg", wrap(VI, pa("M30,30 L56,8 L58,12 L36,34 Z", "#b9c3cf", 3) + pa("M30,30 L52,4 L56,8 L34,32 Z", "#d6dde5", 3) +
                                    ci(20, 44, 9, "#ef4b5a", 4) + ci(34, 50, 9, "#ef4b5a", 4) + ci(20, 44, 3.5, "#fff8ec", 0) + ci(34, 50, 3.5, "#fff8ec", 0) +
                                    line_ol("M26,38 L32,32", "#8e9bab", 4)))
    write("items/semillas.svg", wrap(VI, pa("M14,20 L50,20 L48,54 Q32,60 16,54 Z", "#e2b37a", 4) + f'<path d="M14,20 Q32,12 50,20" fill="none" stroke="{OL}" stroke-width="4"/>' +
                                     el(32, 38, 6, 8, "#f1d899", 3) + el(24, 44, 3, 4.5, "#f1d899", 2) + el(40, 44, 3, 4.5, "#f1d899", 2)))
    write("items/brote.svg", wrap(VI, pa("M18,50 L46,50 L42,60 L22,60 Z", "#c8643c", 4) + line_ol("M32,50 L32,26", "#5daf4f", 4) +
                                  pa("M32,34 C22,30 16,22 18,14 C26,16 32,24 32,34 Z", "#7ccb69", 3) + pa("M32,28 C40,24 48,18 48,10 C40,10 32,18 32,28 Z", "#7ccb69", 3)))
    write("items/trigo.svg", wrap(VI, "".join(line_ol(f"M{x},58 L{x + d},18", "#c9a24a", 3) + el(x + d, 16, 5, 10, "#f2c14e", 3) for x, d in ((24, -6), (32, 0), (40, 6)))))
    write("items/pan.svg", wrap(VI, pa("M8,42 C8,24 20,16 32,16 C44,16 56,24 56,42 C56,50 50,52 32,52 C14,52 8,50 8,42 Z", "#d99a4e", 4) +
                                '<path d="M20,26 L26,34 M30,22 L36,32 M40,24 L46,32" stroke="#b5732f" stroke-width="3"/>' +
                                '<path d="M14,36 C16,30 20,26 24,24" stroke="#f3c98a" stroke-width="3" fill="none"/>'))
    write("items/cana.svg", wrap(VI, line_ol("M10,58 L48,8", "#a8693a", 5) + '<path d="M48,8 Q58,24 54,44" stroke="#fff8ec" stroke-width="2" fill="none"/>' +
                                 ci(54, 46, 5, "#ef4b5a", 3) + f'<path d="M49,46 L59,46" stroke="{OL}" stroke-width="2"/>' + ci(18, 47, 5, "#8e9bab", 3)))
    def pez(color, aleta, panza):
        return wrap(VI, pa("M44,32 L58,20 L56,32 L58,44 Z", aleta, 4) +
                    el(30, 32, 20, 13, color, 4) + el(28, 37, 12, 5, panza, 0) +
                    ci(18, 29, 3.2, "#fff", 0) + ci(17.5, 29, 1.6, OL, 0) +
                    f'<path d="M30,22 Q34,28 30,34" stroke="{aleta}" stroke-width="3" fill="none"/>')
    write("items/pez.svg", pez("#7cc6a4", "#4e9a7d", "#c9f0dc"))
    write("items/pez-mar.svg", pez("#6aa8ef", "#3f7fd0", "#cfe5ff"))
    write("items/pez-asado.svg", wrap(VI, pa("M44,32 L58,20 L56,32 L58,44 Z", "#8b4a26", 4) + el(30, 32, 20, 13, "#c8743c", 4) +
                                      '<path d="M18,26 L26,38 M26,24 L34,38 M34,24 L40,36" stroke="#7a3e1c" stroke-width="3"/>' + ci(18, 29, 2.4, OL, 0)))



def animales_y_mar():
    pata = lambda x, y, c, h=12: f'<rect x="{x}" y="{y}" width="7" height="{h}" rx="3" fill="{c}" stroke="{OL}" stroke-width="3"/>'
    # perrito (mirando a la derecha)
    cafe, claro = "#c98a4b", "#f3d2a2"
    perro = ("".join(pata(x, 78, cafe) for x in (40, 52, 66, 76)) +
             pa("M34,64 C28,58 24,52 26,46", "none", 0) + f'<path d="M34,66 C26,60 24,52 28,46" stroke="{OL}" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M34,66 C26,60 24,52 28,46" stroke="{cafe}" stroke-width="4" fill="none" stroke-linecap="round"/>' +
             el(58, 70, 24, 13, cafe) + el(58, 75, 14, 6, claro, 0) +
             ci(84, 54, 15, cafe) + el(90, 60, 9, 7, claro, SW2) + ci(97, 57, 3.2, OL, 0) +
             el(74, 50, 6, 11, "#8b5a34", SW2, 'transform="rotate(20 74 50)"') +
             ci(86, 50, 3, OL, 0) + ci(87, 49, 1.1, "#fff", 0) + f'<path d="M92,66 Q95,70 99,66" stroke="{OL}" stroke-width="2.5" fill="none"/>' +
             el(80, 60, 3.5, 2.2, "#ff8fa3", 0, 'opacity=".6"'))
    write("criaturas/perro.svg", wrap(VO, perro))
    gris, blanco = "#9aa3b5", "#f2f2f6"
    gato = ("".join(pata(x, 80, gris, 10) for x in (42, 54, 66, 76)) +
            f'<path d="M38,72 C28,70 24,58 30,48" stroke="{OL}" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M38,72 C28,70 24,58 30,48" stroke="{gris}" stroke-width="4" fill="none" stroke-linecap="round"/>' +
            el(58, 72, 22, 12, gris) + el(60, 76, 12, 5, blanco, 0) +
            pa("M72,46 L74,30 L82,42 Z", gris, SW2) + pa("M92,42 L98,28 L100,46 Z", gris, SW2) +
            ci(86, 54, 15, gris) + el(88, 60, 8, 5.5, blanco, 0) +
            el(81, 52, 2.6, 3.6, OL, 0) + el(92, 52, 2.6, 3.6, OL, 0) + ci(86.5, 58, 1.8, "#ff8fa3", 0) +
            f'<path d="M96,58 L106,56 M96,61 L106,62" stroke="{OL}" stroke-width="1.5"/>')
    write("criaturas/gato.svg", wrap(VO, gato))
    def pajaro(arriba):
        ala = ("M56,60 C50,44 40,40 34,44 C40,50 46,58 56,64 Z" if arriba else "M56,64 C48,70 40,78 32,76 C38,70 46,66 56,62 Z")
        return wrap(VO, f'<path d="M70,84 L70,92 M62,84 L62,92" stroke="{OL}" stroke-width="3"/>' +
                    pa("M40,70 L28,64 L32,74 Z", "#3d8fd8", SW2) + el(62, 70, 20, 14, "#4aa3ff") + el(64, 76, 11, 6, "#cfe5ff", 0) +
                    ci(78, 60, 11, "#4aa3ff") + pa("M88,60 L98,63 L88,66 Z", "#ffc23a", 2.5) + ci(81, 58, 2.6, OL, 0) +
                    pa(ala, "#3d8fd8", SW2))
    write("criaturas/pajaro.svg", pajaro(True))
    write("criaturas/pajaro-2.svg", pajaro(False))
    pececito = wrap(VO, pa("M74,60 L90,48 L88,60 L90,72 Z", "#ff9a3c", SW2) + el(58, 60, 18, 12, "#ffc23a") +
                    f'<path d="M58,48 Q62,60 58,72" stroke="#ff9a3c" stroke-width="3" fill="none"/>' + ci(48, 57, 3, OL, 0) + ci(48.8, 56, 1, "#fff", 0))
    write("criaturas/pececito.svg", pececito)
    write("iconos/oxigeno.svg", wrap(VC, ci(13, 18, 8, "#bfe6ff", 2.5) + ci(23, 10, 5, "#bfe6ff", 2.5) + ci(24, 23, 3.5, "#bfe6ff", 2) +
                                     '<path d="M9,15 C10,13 12,12 14,12" stroke="#fff" stroke-width="2" fill="none"/>'))
    lobo_c, lobo_claro = "#7d8794", "#c3ccd6"
    lobo = ("".join(pata(x, 78, lobo_c, 14) for x in (36, 48, 66, 78)) +
            f'<path d="M30,66 C22,62 18,54 16,48" stroke="{OL}" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M30,66 C22,62 18,54 16,48" stroke="{lobo_c}" stroke-width="6" fill="none" stroke-linecap="round"/>' +
            el(56, 68, 28, 14, lobo_c) + el(58, 74, 16, 6, lobo_claro, 0) +
            pa("M78,42 L80,26 L88,40 Z", lobo_c, SW2) + pa("M94,42 L100,28 L102,46 Z", lobo_c, SW2) +
            ci(88, 54, 15, lobo_c) + pa("M96,54 L110,60 L104,66 L94,64 Z", lobo_claro, SW2) + ci(108, 60, 2.6, OL, 0) +
            f'<path d="M82,50 L90,52" stroke="{OL}" stroke-width="3"/>' + ci(88, 54, 2.8, "#ffd34d", 1.5) +
            pa("M100,66 L102,70 L104,66 Z", "#fff", 1.5))
    write("criaturas/lobo.svg", wrap(VO, lobo))
    hueso_c = "#efe9dc"
    esqueleto = (f'<path d="M52,72 L50,90 M68,72 L70,90" stroke="{OL}" stroke-width="8" stroke-linecap="round"/><path d="M52,72 L50,90 M68,72 L70,90" stroke="{hueso_c}" stroke-width="4" stroke-linecap="round"/>' +
                 el(50, 91, 6, 3.5, hueso_c, 2.5) + el(70, 91, 6, 3.5, hueso_c, 2.5) +
                 pa("M48,52 L72,52 L70,74 L50,74 Z", "#5b4a60", SW2) +
                 f'<path d="M52,58 L68,58 M52,64 L68,64 M60,52 L60,74" stroke="{hueso_c}" stroke-width="3"/>' +
                 f'<path d="M48,56 L38,70 M72,56 L84,66" stroke="{OL}" stroke-width="7" stroke-linecap="round"/><path d="M48,56 L38,70 M72,56 L84,66" stroke="{hueso_c}" stroke-width="3.5" stroke-linecap="round"/>' +
                 pa("M84,66 L100,48", "none", 0) + line_ol("M84,66 L98,46", "#8e9bab", 4) +
                 ci(60, 36, 17, hueso_c) + el(60, 47, 10, 5, hueso_c, SW2) +
                 el(53, 35, 4.5, 5.5, OL, 0) + el(67, 35, 4.5, 5.5, OL, 0) + ci(53, 35, 1.6, "#ff5a5a", 0) + ci(67, 35, 1.6, "#ff5a5a", 0) +
                 pa("M60,40 L57,44 L63,44 Z", OL, 0) + f'<path d="M54,48 L66,48 M57,46 L57,50 M60,46 L60,50 M63,46 L63,50" stroke="{OL}" stroke-width="1.6"/>')
    write("criaturas/esqueleto.svg", wrap(VO, esqueleto))
    tiburon = (el(60, 82, 34, 7, "#2f7fd0", 0, 'opacity=".55"') +
               '<path d="M26,84 Q40,78 54,84 T82,84 T98,84" stroke="#fff" stroke-width="3" fill="none" opacity=".85"/>' +
               pa("M44,82 C50,66 58,50 72,42 C70,56 72,70 78,82 Z", "#6d7f99", SW) +
               pa("M50,80 C56,70 62,60 70,52 C69,62 70,72 74,80 Z", "#8da0b8", 0))
    write("criaturas/tiburon.svg", wrap(VO, tiburon))
    rojo, rojo2 = "#ef6b4b", "#c94a33"
    cangrejo = ("".join(f'<path d="M{x},{74} L{x + d},{86}" stroke="{OL}" stroke-width="6" stroke-linecap="round"/><path d="M{x},{74} L{x + d},{86}" stroke="{rojo2}" stroke-width="3" stroke-linecap="round"/>'
                        for x, d in ((44, -8), (50, -6), (70, 6), (76, 8))) +
                el(60, 70, 22, 14, rojo) + el(60, 64, 14, 5, "#ff9878", 0) +
                f'<path d="M42,62 L30,50 M78,62 L90,50" stroke="{OL}" stroke-width="6" stroke-linecap="round"/><path d="M42,62 L30,50 M78,62 L90,50" stroke="{rojo2}" stroke-width="3" stroke-linecap="round"/>' +
                pa("M30,50 C20,46 20,34 28,32 L32,42 L36,34 C42,38 40,48 30,50 Z", rojo, SW2) +
                pa("M90,50 C100,46 100,34 92,32 L88,42 L84,34 C78,38 80,48 90,50 Z", rojo, SW2) +
                f'<path d="M54,58 L52,48 M66,58 L68,48" stroke="{OL}" stroke-width="3"/>' + ci(52, 46, 4.5, "#fff", 2.5) + ci(68, 46, 4.5, "#fff", 2.5) +
                ci(52.5, 46.5, 2, OL, 0) + ci(68.5, 46.5, 2, OL, 0) + f'<path d="M56,74 Q60,77 64,74" stroke="{OL}" stroke-width="2.5" fill="none"/>')
    write("criaturas/cangrejo.svg", wrap(VO, cangrejo))
    medusa = ("".join(f'<path d="M{x},62 C{x - 4},72 {x + 4},80 {x},90" stroke="#ff8fd1" stroke-width="3.5" fill="none" opacity=".9"/>' for x in (46, 54, 62, 70)) +
              pa("M36,62 C36,40 48,30 58,30 C70,30 82,40 82,62 C74,66 44,66 36,62 Z", "#ffb3e3", SW) +
              '<path d="M44,50 C46,42 52,38 58,37" stroke="#fff" stroke-width="3.5" fill="none" opacity=".8"/>' +
              ci(52, 52, 2.8, OL, 0) + ci(66, 52, 2.8, OL, 0) + f'<path d="M56,57 Q59,60 62,57" stroke="{OL}" stroke-width="2.2" fill="none"/>')
    write("criaturas/medusa.svg", wrap(VO, medusa))

    # barca bajo el personaje (vista de frente, el personaje va adentro)
    barca = ('<ellipse cx="60" cy="52" rx="54" ry="7" fill="#2f7fd0" opacity=".5"/>' +
             pa("M8,26 L112,26 C108,44 92,54 60,54 C28,54 12,44 8,26 Z", "#a8693a", SW) +
             f'<path d="M14,34 L106,34" stroke="#7d4a25" stroke-width="3"/>' +
             f'<rect x="6" y="22" width="108" height="8" rx="4" fill="#c98a4b" stroke="{OL}" stroke-width="3.5"/>' +
             '<path d="M20,48 Q40,56 60,48 T100,48" stroke="#fff" stroke-width="2.5" fill="none" opacity=".8"/>')
    write("objetos/barca.svg", wrap("0 0 120 60", barca))
    write("items/barca.svg", wrap("0 -20 120 100", barca))
    write("items/escafandra.svg", wrap(VI, ci(32, 30, 22, "#d9b64a", 4) + ci(32, 30, 13, "#bfe6ff", 4) +
                                       '<path d="M26,24 C27,21 30,19 33,19" stroke="#fff" stroke-width="3" fill="none"/>' +
                                       f'<rect x="14" y="48" width="36" height="10" rx="4" fill="#b58f2e" stroke="{OL}" stroke-width="3.5"/>' +
                                       ci(12, 30, 3.5, "#b58f2e", 2.5) + ci(52, 30, 3.5, "#b58f2e", 2.5)))
    write("items/hueso.svg", wrap(VI, line_ol("M18,46 L46,18", "#efe9dc", 7) +
                                  "".join(ci(x, y, 6, "#efe9dc", 3.5) for x, y in ((14, 44), (20, 50), (44, 14), (50, 20)))))
    # barco hundido (5x3 casillas, la puerta abajo al centro)
    naufragio = ('<ellipse cx="100" cy="122" rx="96" ry="8" fill="#000" opacity=".2"/>' +
                 pa("M10,60 L190,48 L176,120 L24,120 Z", "#7a5536", SW) +
                 "".join(f'<path d="M{18 + i * 2},{70 + i * 12} L{184 - i * 2},{60 + i * 12}" stroke="#5a3d26" stroke-width="3"/>' for i in range(4)) +
                 pa("M104,48 L100,4 L106,4 L112,47 Z", "#8b5a34", 3.5) + pa("M106,10 L150,26 L108,40 Z", "#cfd8c8", 3.5, 'opacity=".9"') +
                 pa("M84,120 L84,96 Q100,84 116,96 L116,120 Z", "#1d3442", 4) +
                 ci(48, 84, 8, "#1d3442", 3.5) + ci(152, 80, 8, "#1d3442", 3.5) +
                 el(40, 58, 14, 5, "#5daf4f", 0, 'opacity=".9"') + el(170, 52, 10, 4, "#5daf4f", 0, 'opacity=".9"') +
                 f'<path d="M30,120 C26,108 34,100 28,90 M170,120 C176,108 166,100 172,88" stroke="#3f9a4a" stroke-width="4" fill="none"/>')
    write("objetos/naufragio.svg", wrap("0 0 200 130", naufragio))



VMURO = "0 0 40 56"   # bloque 1 casilla: cara de arriba y de enfrente; base en y=52


def construccion_y_profundidades():
    def muro(arriba, frente, lineas):
        return wrap(VMURO, f'<rect x="2" y="4" width="36" height="22" rx="3" fill="{arriba}" stroke="{OL}" stroke-width="3"/>' +
                    f'<rect x="2" y="24" width="36" height="28" rx="3" fill="{frente}" stroke="{OL}" stroke-width="3"/>' + lineas)
    write("objetos/muro-madera.svg", muro("#d79a5c", "#a8693a",
          '<path d="M14,6 L14,24 M26,6 L26,24 M10,26 L10,50 M20,26 L20,50 M30,26 L30,50" stroke="#7d4a25" stroke-width="2"/>'))
    write("objetos/muro-piedra.svg", muro("#cfd6de", "#9aa3ae",
          '<path d="M4,15 L36,15 M20,6 L20,15 M12,15 L12,24 M28,15 L28,24 M4,38 L36,38 M14,26 L14,38 M28,38 L28,50" stroke="#7d8794" stroke-width="2"/>'))
    cerca = (f'<path d="M0,30 L40,30 M0,42 L40,42" stroke="{OL}" stroke-width="7"/><path d="M0,30 L40,30 M0,42 L40,42" stroke="#c98a4b" stroke-width="3.5"/>' +
             f'<rect x="14" y="16" width="12" height="36" rx="3" fill="#a8693a" stroke="{OL}" stroke-width="3"/>' +
             pa("M14,18 L20,12 L26,18 Z", "#a8693a", 3))
    write("objetos/cerca.svg", wrap(VMURO, cerca))
    camino = (f'<rect x="1" y="1" width="38" height="38" rx="6" fill="#c9c2b8"/>' +
              "".join(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="4" fill="#b3aca3" stroke="#8f877f" stroke-width="2"/>'
                      for x, y, w, h in ((3, 3, 16, 14), (21, 3, 16, 10), (3, 19, 11, 18), (16, 19, 21, 8), (16, 29, 21, 8), (21, 15, 16, 2))))
    write("objetos/camino.svg", wrap("0 0 40 40", camino))
    maceta = ('<ellipse cx="32" cy="59" rx="16" ry="3.5" fill="#000" opacity=".16"/>' +
              f'<path d="M32,40 L24,24 M32,40 L40,22 M32,40 L32,18" stroke="#3f9a4a" stroke-width="3"/>' +
              "".join(ci(x, y, 5, c, 2.5) + ci(x, y, 2, "#ffe066", 0) for x, y, c in ((24, 22, "#ff8fd1"), (40, 20, "#ef4b5a"), (32, 16, "#c58cff"))) +
              pa("M18,40 L46,40 L42,58 L22,58 Z", "#c8643c", 3.5) + f'<rect x="16" y="37" width="32" height="7" rx="2" fill="#d9774b" stroke="{OL}" stroke-width="3"/>')
    write("objetos/maceta.svg", wrap(VCOFRE, maceta))
    mesa = ('<ellipse cx="32" cy="59" rx="26" ry="4" fill="#000" opacity=".16"/>' +
            f'<rect x="10" y="34" width="6" height="24" rx="2" fill="#8b5a34" stroke="{OL}" stroke-width="3"/><rect x="48" y="34" width="6" height="24" rx="2" fill="#8b5a34" stroke="{OL}" stroke-width="3"/>' +
            f'<rect x="4" y="22" width="56" height="16" rx="4" fill="#c98a4b" stroke="{OL}" stroke-width="3.5"/>' +
            '<path d="M8,27 L56,27" stroke="#e2b37a" stroke-width="2.5"/>')
    write("objetos/mesa.svg", wrap(VCOFRE, mesa))
    banca = ('<ellipse cx="32" cy="59" rx="26" ry="4" fill="#000" opacity=".16"/>' +
             f'<rect x="10" y="40" width="6" height="18" rx="2" fill="#8b5a34" stroke="{OL}" stroke-width="3"/><rect x="48" y="40" width="6" height="18" rx="2" fill="#8b5a34" stroke="{OL}" stroke-width="3"/>' +
             f'<rect x="4" y="18" width="56" height="10" rx="3" fill="#a8693a" stroke="{OL}" stroke-width="3"/>' +
             f'<rect x="4" y="34" width="56" height="10" rx="3" fill="#c98a4b" stroke="{OL}" stroke-width="3.5"/>' +
             f'<path d="M12,28 L12,34 M52,28 L52,34" stroke="{OL}" stroke-width="4"/>')
    write("objetos/banca.svg", wrap(VCOFRE, banca))
    for nombre, svgdoc in (("muro-madera", "objetos/muro-madera.svg"), ("muro-piedra", "objetos/muro-piedra.svg"), ("cerca", "objetos/cerca.svg")):
        contenido = open(os.path.join(OUT, svgdoc)).read()
        cuerpo = contenido[contenido.index(">") + 1: contenido.rindex("</svg>")]
        write(f"items/{nombre}.svg", wrap("-8 0 56 56", cuerpo))
    write("items/camino.svg", wrap("-4 -4 48 48", camino))
    write("items/maceta.svg", wrap("4 8 56 56", maceta))
    write("items/mesa.svg", wrap("0 8 64 56", mesa))
    write("items/banca.svg", wrap("0 8 64 56", banca))

    # vetas raras
    sombra = '<ellipse cx="60" cy="93" rx="46" ry="7" fill="#000" opacity=".14"/>'
    base = "M16,90 C6,66 20,36 50,30 C80,24 108,42 106,70 C105,84 98,92 84,92 L28,92 Z"
    oro = (sombra + pa(base, "#7d7088") + '<path d="M28,64 C28,48 42,38 58,38 C48,46 42,56 40,72 Z" fill="#958aa0"/>' +
           "".join(pa(f"M{x - r},{y} L{x},{y - r} L{x + r},{y} L{x},{y + r} Z", "#ffd34d", 3) + ci(x - r * 0.3, y - r * 0.3, r * 0.25, "#fff6c2", 0)
                   for x, y, r in ((44, 62, 8), (70, 50, 7), (80, 76, 6.5), (56, 80, 5.5))))
    write("objetos/veta-oro.svg", wrap(VO, oro))
    def cristal(x, y, h, color):
        return pa(f"M{x - 6},{y} L{x - 4},{y - h} L{x},{y - h - 8} L{x + 4},{y - h} L{x + 6},{y} Z", color, 3) + f'<path d="M{x},{y - h - 6} L{x},{y - 2}" stroke="#fff" stroke-width="2" opacity=".6"/>'
    vcri = (sombra + pa(base, "#4a3f5c") + cristal(40, 80, 30, "#9ff2ff") + cristal(60, 76, 42, "#c58cff") + cristal(80, 82, 26, "#9ff2ff") + cristal(52, 88, 16, "#ff8fd1"))
    write("objetos/veta-cristal.svg", wrap(VO, vcri))

    # gólem de cristal y el Rey de Cristal
    def golem(corona=False):
        cuerpo = (f'<rect x="38" y="78" width="14" height="14" rx="4" fill="#6e7fa3" stroke="{OL}" stroke-width="{SW}"/>' +
                  f'<rect x="68" y="78" width="14" height="14" rx="4" fill="#6e7fa3" stroke="{OL}" stroke-width="{SW}"/>' +
                  pa("M30,52 L90,52 L96,80 L24,80 Z", "#8a9bc2") +
                  cristal(46, 56, 12, "#9ff2ff") + cristal(74, 56, 14, "#c58cff") +
                  f'<rect x="12" y="50" width="18" height="30" rx="8" fill="#6e7fa3" stroke="{OL}" stroke-width="{SW}"/>' +
                  f'<rect x="90" y="50" width="18" height="30" rx="8" fill="#6e7fa3" stroke="{OL}" stroke-width="{SW}"/>' +
                  f'<rect x="40" y="20" width="40" height="34" rx="10" fill="#8a9bc2" stroke="{OL}" stroke-width="{SW}"/>' +
                  el(52, 37, 4.5, 5.5, "#9ff2ff", 2.5) + el(68, 37, 4.5, 5.5, "#9ff2ff", 2.5) +
                  f'<path d="M52,47 L68,47" stroke="{OL}" stroke-width="3"/>')
        if corona:
            cuerpo += pa("M40,22 L44,6 L52,16 L60,2 L68,16 L76,6 L80,22 Z", "#ffd34d", 3.5) + ci(60, 12, 3.5, "#ff5a5a", 2)
        return wrap(VO, '<ellipse cx="60" cy="92" rx="40" ry="6" fill="#000" opacity=".16"/>' + cuerpo)
    write("criaturas/golem.svg", golem())
    write("criaturas/rey-cristal.svg", golem(True).replace("#8a9bc2", "#a98ad0").replace("#6e7fa3", "#7d5fa8"))

    # altar y escalera
    altar = ('<ellipse cx="40" cy="76" rx="36" ry="5" fill="#000" opacity=".2"/>' +
             pa("M8,74 L14,52 L66,52 L72,74 Z", "#5b4a60", 4) +
             f'<rect x="10" y="44" width="60" height="10" rx="3" fill="#7d6a85" stroke="{OL}" stroke-width="3.5"/>' +
             pa("M28,44 L32,26 L48,26 L52,44 Z", "#4a3f5c", 3.5) +
             el(40, 20, 9, 9, "#c58cff", 3.5) + ci(37, 17, 2.5, "#fff", 0) +
             '<path d="M20,64 L28,60 M52,60 L60,64" stroke="#9ff2ff" stroke-width="2.5" opacity=".8"/>')
    write("objetos/altar.svg", wrap("0 0 80 80", altar))
    escalera = ('<ellipse cx="32" cy="34" rx="28" ry="20" fill="#1d1420" stroke="#2b1d2e" stroke-width="4"/>' +
                f'<path d="M22,18 L22,52 M42,18 L42,52" stroke="{OL}" stroke-width="7"/><path d="M22,18 L22,52 M42,18 L42,52" stroke="#a8693a" stroke-width="3.5"/>' +
                "".join(f'<path d="M22,{y} L42,{y}" stroke="{OL}" stroke-width="6"/><path d="M22,{y} L42,{y}" stroke="#c98a4b" stroke-width="3"/>' for y in (24, 34, 44)))
    write("objetos/escalera.svg", wrap(VCOFRE, escalera))

    # ítems
    pepita = lambda c, b: pa("M14,40 L24,22 L42,18 L54,34 L44,50 L22,52 Z", c, 4) + pa("M24,22 L30,34 L54,34 M30,34 L22,52", "none", 0) + f'<path d="M24,24 L30,34 L52,34 M30,34 L24,50" stroke="{b}" stroke-width="2.5" fill="none"/>'
    write("items/oro.svg", wrap(VI, pepita("#ffd34d", "#e0a826")))
    write("items/lingote-oro.svg", wrap(VI, pa("M6,46 L16,28 L48,28 L58,46 Z", "#ffd34d", 4) + pa("M16,28 L48,28 L44,22 L20,22 Z", "#ffe78c", 3) +
                                        '<path d="M14,40 L26,30" stroke="#fff6c2" stroke-width="3"/>'))
    write("items/cristal.svg", wrap("0 0 120 110", cristal(44, 92, 46, "#9ff2ff") + cristal(68, 96, 60, "#c58cff") + cristal(86, 96, 34, "#9ff2ff")))
    write("items/fragmento.svg", wrap(VI, pa("M32,6 L48,26 L40,58 L22,52 L16,24 Z", "#9ff2ff", 4) + '<path d="M32,6 L30,50 M16,24 L48,26" stroke="#fff" stroke-width="2" opacity=".7"/>'))
    write("items/corazon-cristal.svg", wrap(VI, heart(32, 34, 26, "#c58cff", 4) + heart(32, 34, 13, "#9ff2ff", 0) +
                                            '<path d="M20,22 C22,18 26,16 30,17" stroke="#fff" stroke-width="3" fill="none"/>'))
    write("items/gema-rey.svg", wrap(VI, pa("M12,24 L22,10 L42,10 L52,24 L32,56 Z", "#ff5a7a", 4) + pa("M12,24 L52,24 M22,10 L28,24 L32,56 M42,10 L36,24", "none", 0) +
                                     f'<path d="M12,24 L52,24 M22,10 L28,24 L32,54 M42,10 L36,24" stroke="#c2304f" stroke-width="2.5" fill="none"/>'))
    write("items/amuleto.svg", wrap(VI, '<path d="M14,6 Q32,30 50,6" stroke="#ffd34d" stroke-width="4" fill="none"/>' +
                                    ci(32, 40, 16, "#ffd34d", 4) + pa("M24,38 L28,30 L36,30 L40,38 L32,50 Z", "#ff5a7a", 3)))
    mango = line_ol("M18,52 L44,14", "#a8693a", 6)
    write("items/pico-oro.svg", wrap(VI, mango + pa("M8,26 C18,4 46,0 62,14 C52,12 46,16 42,22 C34,14 20,16 8,26 Z", "#ffd34d", 4) +
                                     '<path d="M24,14 C32,10 42,9 50,10" stroke="#fff6c2" stroke-width="2.5" fill="none"/>'))



def sapo_y_pluma():
    """Sapo ácido (escupe ácido desde lejos) y la pluma de los pajaritos."""
    piel, panza, verde = "#6b5a8e", "#d8cfa0", "#a6ff4d"
    sapo = (el(34, 88, 15, 8, piel, SW2) +                                   # pata de atrás
            pa("M18,92 C12,70 30,50 56,48 C80,46 104,58 106,80 C107,88 104,92 98,92 Z", piel) +
            el(92, 80, 11, 7, panza, 0) +                                     # buche
            "".join(ci(x, y, r, verde, 0, 'opacity=".9"') for x, y, r in ((36, 66, 4), (48, 58, 3), (30, 78, 3), (58, 66, 2.5), (44, 74, 2))) +
            ci(68, 46, 11, piel) + ci(90, 50, 11, piel) +                     # ojos saltones
            ci(68, 46, 7, "#d4ff5a", 0) + ci(90, 50, 7, "#d4ff5a", 0) +
            el(69, 46, 1.8, 5.5, OL, 0) + el(91, 50, 1.8, 5.5, OL, 0) +       # pupila de rendija
            f'<path d="M72,71 Q88,76 105,70" stroke="{OL}" stroke-width="3.5" fill="none" stroke-linecap="round"/>' +
            pa("M97,73 C96,78 95,83 98,86 C101,83 100,78 99,73 Z", verde, 2.5) +   # gota de ácido
            el(84, 91, 8, 4.5, piel, SW2) + el(66, 91, 8, 4.5, piel, SW2))
    write("criaturas/sapo.svg", wrap(VO, sapo))
    pluma = (pa("M50,8 C30,14 18,30 16,50 L22,52 C30,40 40,26 50,8 Z", "#e9f6ff", 3.5) +
             pa("M50,8 C46,24 36,40 22,52 L26,56 C40,44 50,28 50,8 Z", "#bfe6ff", 3.5) +
             f'<path d="M50,8 C40,28 28,44 12,58" stroke="{OL}" stroke-width="3.5" fill="none" stroke-linecap="round"/>' +
             '<path d="M30,30 L24,28 M26,38 L20,37 M38,34 L42,38 M34,42 L38,46" stroke="#8fb8d8" stroke-width="2"/>')
    write("items/pluma.svg", wrap(VI, pluma))



def biomas():
    """Bichos, recursos e ítems de desierto, tundra y bioma muerto."""
    sombra = lambda rx: f'<ellipse cx="60" cy="93" rx="{rx}" ry="7" fill="#000" opacity=".14"/>'
    leer = lambda rel: open(os.path.join(OUT, rel)).read()

    # ---------- desierto ----------
    def alacran(cuerpo, oscuro, ojo):
        patas = "".join(f'<path d="M{x},78 L{x - 8},90 M{x + 2},78 L{x + 8},90" stroke="{OL}" stroke-width="5" stroke-linecap="round"/>'
                        f'<path d="M{x},78 L{x - 8},90 M{x + 2},78 L{x + 8},90" stroke="{oscuro}" stroke-width="2.5" stroke-linecap="round"/>' for x in (44, 58, 72))
        cola = (f'<path d="M36,72 C18,70 14,48 26,36 C36,28 50,32 50,42" stroke="{OL}" stroke-width="14" fill="none" stroke-linecap="round"/>'
                f'<path d="M36,72 C18,70 14,48 26,36 C36,28 50,32 50,42" stroke="{cuerpo}" stroke-width="8" fill="none" stroke-linecap="round"/>'
                + "".join(ci(x, y, 2, oscuro, 0) for x, y in ((24, 56), (22, 44), (30, 34), (42, 32))) +
                pa("M48,40 C54,40 58,46 54,52 C52,48 50,46 46,46 Z", "#2b1d2e", 2.5))
        pinza = lambda y, giro: (f'<g transform="rotate({giro} 96 {y})">' + line_ol(f"M80,{y + 6} L94,{y}", cuerpo, 5) +
                                 pa(f"M92,{y - 7} C104,{y - 10} 110,{y - 2} 106,{y + 3} L98,{y} L104,{y + 6} C100,{y + 10} 92,{y + 8} 90,{y + 3} Z", cuerpo, 3.5) + '</g>')
        return wrap(VO, patas + cola + pinza(62, -10) + pinza(76, 8) +
                    el(60, 72, 26, 12, cuerpo) + f'<path d="M46,66 L46,78 M56,64 L56,80 M66,64 L66,80" stroke="{oscuro}" stroke-width="2.5"/>' +
                    el(82, 70, 11, 9, cuerpo) + ci(86, 66, 2.6, ojo, 0) + ci(90, 68, 2.2, ojo, 0))
    write("criaturas/alacran.svg", alacran("#c98a4b", "#8b5a34", OL))
    write("criaturas/alacran-mutado.svg", alacran("#7bd04a", "#3f7a2a", "#ff3b3b").replace('fill="#2b1d2e" stroke="#2b1d2e" stroke-width="2.5"', 'fill="#d4ff5a" stroke="#2b1d2e" stroke-width="2.5"'))
    lag, lag2 = "#d9a55a", "#a8763f"
    lagartija = (f'<path d="M50,78 C34,80 20,76 10,66" stroke="{OL}" stroke-width="9" fill="none" stroke-linecap="round"/>'
                 f'<path d="M50,78 C34,80 20,76 10,66" stroke="{lag}" stroke-width="5" fill="none" stroke-linecap="round"/>' +
                 "".join(f'<path d="M{x},78 L{x + d},90" stroke="{OL}" stroke-width="6" stroke-linecap="round"/><path d="M{x},78 L{x + d},90" stroke="{lag}" stroke-width="3" stroke-linecap="round"/>' for x, d in ((50, -6), (58, 6), (70, -4), (78, 6))) +
                 el(64, 76, 18, 8, lag) + "".join(ci(x, y, 2.2, lag2, 0) for x, y in ((56, 74), (64, 72), (70, 77))) +
                 el(86, 72, 11, 8, lag) + ci(90, 69, 2.6, OL, 0) + ci(90.8, 68.2, 0.9, "#fff", 0))
    write("criaturas/lagartija.svg", wrap(VO, lagartija))

    cactus = (sombra(26) +
              pa("M50,92 L50,34 C50,22 70,22 70,34 L70,92 Z", "#5aa05a") +
              pa("M50,64 L36,64 C30,64 28,60 28,54 L28,44 C28,38 38,38 38,44 L38,54 L50,54", "#5aa05a", SW) +
              pa("M70,58 L84,58 C90,58 92,54 92,48 L92,40 C92,34 82,34 82,40 L82,48 L70,48", "#5aa05a", SW) +
              '<path d="M57,34 L57,88 M63,30 L63,88" stroke="#3f8a45" stroke-width="2.5"/>' +
              "".join(f'<path d="M{x},{y} l-4,-2 M{x},{y} l4,-2" stroke="#fff6e0" stroke-width="1.6"/>' for x, y in ((54, 44), (66, 52), (54, 70), (66, 78), (32, 50), (88, 46))) +
              ci(60, 24, 5, "#ff8fd1", 2.5))
    write("objetos/cactus.svg", wrap(VO, cactus))
    seco = (sombra(30) + "".join(f'<path d="{d}" stroke="{OL}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="{d}" stroke="#b9925a" stroke-width="3.5" fill="none" stroke-linecap="round"/>'
                                 for d in ("M60,90 C58,74 48,62 36,58", "M60,90 C62,72 74,60 86,56", "M60,90 C60,70 60,56 58,44", "M48,66 C42,62 40,54 42,48", "M74,64 C80,60 84,52 82,46")))
    write("objetos/arbusto-seco.svg", wrap(VO, seco))

    # ---------- tundra ----------
    blanco, sombra_b = "#f4f6f8", "#d5dde5"
    oso = (wrap(VO, "".join(f'<rect x="{x}" y="76" width="12" height="16" rx="5" fill="{blanco}" stroke="{OL}" stroke-width="3.5"/>' for x in (30, 46, 68, 82)) +
                el(58, 66, 36, 22, blanco) + el(58, 76, 26, 8, sombra_b, 0) +
                ci(92, 52, 17, blanco) + ci(82, 38, 6, blanco, SW2) + ci(98, 36, 6, blanco, SW2) +
                el(104, 58, 9, 7, sombra_b, SW2) + el(110, 55, 3.5, 2.8, OL, 0) +
                ci(94, 48, 2.8, OL, 0) + ci(94.8, 47.2, 1, "#fff", 0) + f'<path d="M102,64 Q106,67 110,63" stroke="{OL}" stroke-width="2.5" fill="none"/>'))
    write("criaturas/oso-polar.svg", oso)
    write("criaturas/lobo-blanco.svg", leer("criaturas/lobo.svg").replace("#7d8794", "#e8edf3").replace("#c3ccd6", "#ffffff").replace("#ffd34d", "#7fd0ff"))
    pinguino = ("".join(el(x, 91, 7, 3.5, "#ff9a3c", 2.5) for x in (52, 68)) +
                pa("M60,32 C44,32 38,48 38,66 C38,84 46,92 60,92 C74,92 82,84 82,66 C82,48 76,32 60,32 Z", "#2f3440") +
                pa("M60,44 C50,46 46,56 46,68 C46,82 52,88 60,88 C68,88 74,82 74,68 C74,56 70,46 60,44 Z", "#ffffff", 0) +
                pa("M38,58 C30,64 30,74 34,80 C38,76 40,68 40,62 Z", "#2f3440", SW2) + pa("M82,58 C90,64 90,74 86,80 C82,76 80,68 80,62 Z", "#2f3440", SW2) +
                ci(54, 48, 2.8, OL, 0) + ci(66, 48, 2.8, OL, 0) + ci(54.8, 47.2, 1, "#fff", 0) + ci(66.8, 47.2, 1, "#fff", 0) +
                pa("M56,54 L64,54 L60,60 Z", "#ffc23a", 2.5) + el(49, 56, 4, 2.4, "#ff8fa3", 0, 'opacity=".55"') + el(71, 56, 4, 2.4, "#ff8fa3", 0, 'opacity=".55"'))
    write("criaturas/pinguino.svg", wrap(VO, pinguino))

    def pino(nieve=True):
        capas = [(100, 30, 46, 70), (100, 62, 62, 96), (100, 96, 78, 132)]
        cuerpo = ""
        for cx, top, ancho, base in capas:
            cuerpo += pa(f"M{cx},{top} L{cx + ancho},{base} L{cx - ancho},{base} Z", "#2f7a4a", SW * 1.4)
            cuerpo += pa(f"M{cx},{top + 8} L{cx + ancho - 10},{base - 4} L{cx + 4},{base - 4} Z", "#3f9a5a", 0)
            if nieve:
                cuerpo += pa(f"M{cx},{top} L{cx + ancho * 0.42},{top + (base - top) * 0.42} Q{cx + 8},{top + (base - top) * 0.5} {cx},{top + (base - top) * 0.38} Q{cx - 10},{top + (base - top) * 0.52} {cx - ancho * 0.42},{top + (base - top) * 0.42} Z", "#ffffff", 0)
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{VB}"><g stroke-linejoin="round" stroke-linecap="round">'
                f'<ellipse cx="100" cy="209" rx="50" ry="10" fill="#000" opacity=".16"/>' +
                pa("M90,130 L90,206 Q100,210 110,206 L110,130 Z", "#8b5a34") + cuerpo + '</g></svg>')
    write("objetos/pino-nevado.svg", pino(True))
    roca = leer("objetos/roca.svg")
    write("objetos/roca-nevada.svg", roca.replace("</svg>", pa("M24,52 C30,36 46,30 60,30 C80,26 100,40 102,54 C92,48 84,52 76,48 C66,44 58,52 48,48 C40,46 32,52 24,52 Z", "#ffffff", 3.5) + "</svg>"))

    # ---------- bioma muerto ----------
    zverde, ropa = "#8fb87a", "#5b4a8a"
    zombi = (f'<rect x="48" y="74" width="10" height="17" rx="4" fill="{ropa}" stroke="{OL}" stroke-width="3.5"/><rect x="62" y="74" width="10" height="17" rx="4" fill="{ropa}" stroke="{OL}" stroke-width="3.5"/>' +
             pa("M44,52 L76,52 L78,78 L42,78 Z", ropa, SW2) + pa("M44,78 L50,72 L56,78 L62,72 L68,78 L74,72 L78,78 Z", ropa, 0) +
             line_ol("M74,58 L100,56", zverde, 7) + line_ol("M70,66 L98,66", zverde, 7) +
             ci(60, 34, 20, zverde) + el(68, 32, 5.5, 6, "#fff", 2.5) + ci(69, 33, 2.2, OL, 0) + ci(54, 33, 3.2, OL, 0) +
             f'<path d="M50,44 L70,44" stroke="{OL}" stroke-width="3"/><path d="M54,42 L54,46 M60,42 L60,46 M66,42 L66,46" stroke="{OL}" stroke-width="1.8"/>' +
             f'<path d="M44,22 L50,26 M47,20 L47,28" stroke="#4a3550" stroke-width="2"/>' + el(46, 38, 4, 2.5, "#6a9a5a", 0))
    write("criaturas/zombi.svg", wrap(VO, zombi))
    llama = lambda x, y, s=1: pa(f"M{x},{y} C{x - 8 * s},{y - 8 * s} {x - 4 * s},{y - 18 * s} {x + 2 * s},{y - 24 * s} C{x + 2 * s},{y - 16 * s} {x + 10 * s},{y - 12 * s} {x + 8 * s},{y - 4 * s} C{x + 6 * s},{y} {x + 2 * s},{y + 2 * s} {x},{y} Z", "#ff7a2e", 3) + \
        pa(f"M{x + 1 * s},{y - 2 * s} C{x - 3 * s},{y - 8 * s} {x},{y - 13 * s} {x + 3 * s},{y - 16 * s} C{x + 4 * s},{y - 10 * s} {x + 7 * s},{y - 8 * s} {x + 5 * s},{y - 4 * s} Z", "#ffd34d", 0)
    esq = leer("criaturas/esqueleto.svg").replace("#efe9dc", "#5a4646").replace("#ff5a5a", "#ffb020").replace("#5b4a60", "#2b1d2e")
    write("criaturas/esqueleto-fuego.svg", esq.replace("</svg>", llama(52, 24) + llama(64, 20, 1.2) + llama(74, 26, 0.9) + "</svg>"))
    write("criaturas/gelatina-lava.svg", leer("criaturas/gelatina.svg").replace("#7be36b", "#ff7a2e").replace("#5cc062", "#e2502a").replace('fill="#fff" opacity=".7"', 'fill="#ffd34d" opacity=".8"'))
    muerto = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{VB}"><g stroke-linejoin="round" stroke-linecap="round">'
              f'<ellipse cx="100" cy="209" rx="44" ry="9" fill="#000" opacity=".16"/>' +
              "".join(f'<path d="{d}" stroke="{OL}" stroke-width="{w + 7}" fill="none"/><path d="{d}" stroke="#5a4a46" stroke-width="{w}" fill="none"/>'
                      for d, w in (("M100,206 C98,170 104,140 98,104", 18), ("M100,150 C84,136 72,120 66,96", 9), ("M99,128 C116,112 128,100 134,78", 9),
                                   ("M98,104 C94,86 100,70 94,52", 7), ("M68,104 C58,96 50,94 44,84", 5), ("M128,92 C140,92 148,86 152,76", 5))) +
              '</g></svg>')
    write("objetos/arbol-muerto.svg", muerto)
    write("objetos/roca-volcanica.svg", roca.replace("#aab4c0", "#4a3f4a").replace("#cdd5de", "#6a5a6a").replace("#97a2b0", "#3a3040")
          .replace("</svg>", '<path d="M40,80 L48,70 L44,62 M70,84 L76,74 L88,72" stroke="#ff7a2e" stroke-width="3" fill="none"/></svg>'))

    # ---------- ítems y fogata ----------
    write("items/cactus.svg", wrap(VI, pa("M14,40 C14,24 26,12 40,12 C48,12 54,18 54,26 C54,42 40,54 24,54 C18,54 14,48 14,40 Z", "#7cc46a", 4) +
                                   pa("M22,40 C22,28 30,20 40,20 C44,20 46,24 46,28 C46,38 38,46 28,46 C24,46 22,44 22,40 Z", "#c8eea0", 0) +
                                   "".join(ci(x, y, 1.8, "#3f8a45", 0) for x, y in ((30, 32), (36, 38), (38, 28)))))
    write("items/aguijon.svg", wrap(VI, pa("M14,50 C14,34 26,20 44,14 C40,24 38,32 40,40 C36,46 28,52 14,50 Z", "#c98a4b", 4) +
                                    pa("M44,14 L56,8 L50,20 Z", "#2b1d2e", 3) + ci(26, 42, 3, "#8b5a34", 0)))
    write("items/abrigo.svg", wrap(VI, pa("M20,12 L44,12 L56,24 L50,30 L46,26 L46,56 L18,56 L18,26 L14,30 L8,24 Z", "#c98a4b", 4) +
                                   pa("M24,12 L32,22 L40,12 Z", "#f4f6f8", 3) + '<path d="M32,22 L32,54" stroke="#8b5a34" stroke-width="3"/>' +
                                   "".join(ci(36, y, 2, "#2b1d2e", 0) for y in (30, 40, 50))))
    def fogata(icono=False):
        lenos = (pa("M14,52 L50,40 L52,46 L16,58 Z", "#8b5a34", 3.5) + pa("M50,52 L14,40 L12,46 L48,58 Z", "#a8693a", 3.5))
        piedras = "" if icono else "".join(el(x, y, 6, 4, "#9aa3ae", 2.5) for x, y in ((8, 54), (56, 54), (20, 60), (44, 60)))
        return piedras + lenos + llama(30, 48, 1.4) + llama(36, 46, 0.9)
    write("objetos/fogata.svg", wrap(VCOFRE, '<ellipse cx="32" cy="60" rx="24" ry="4" fill="#000" opacity=".16"/>' + fogata()))
    write("items/fogata.svg", wrap(VI, fogata(True)))


def icono_app(personaje):
    """Ícono de la app instalable: el Guerrero sobre pasto. Saca PNG si hay rsvg-convert."""
    import shutil, subprocess
    pj = lambda x, y, w, h: personaje.replace("<svg ", f'<svg x="{x}" y="{y}" width="{w}" height="{h}" ', 1)
    normal = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">'
              f'<rect x="10" y="10" width="492" height="492" rx="110" fill="#8fd46f" stroke="{OL}" stroke-width="20"/>'
              f'<ellipse cx="256" cy="430" rx="150" ry="26" fill="#7cc35e"/>{pj(90, 36, 332, 422)}</svg>')
    mascara = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">'
               f'<rect width="512" height="512" fill="#8fd46f"/>{pj(131, 82, 250, 318)}</svg>')
    write("../iconos/icono.svg", normal)
    write("../iconos/icono-mascara.svg", mascara)
    if shutil.which("rsvg-convert"):
        base = os.path.join(OUT, "..", "iconos")
        for nombre, tam, fuente in (("icono-192.png", 192, "icono.svg"), ("icono-512.png", 512, "icono.svg"),
                                    ("icono-mascara-512.png", 512, "icono-mascara.svg"), ("apple-touch-icon.png", 180, "icono-mascara.svg")):
            subprocess.run(["rsvg-convert", "-w", str(tam), "-h", str(tam), os.path.join(base, fuente), "-o", os.path.join(base, nombre)], check=True)


VPOZO = "0 0 128 128"   # pozo: 2x1 casillas (64 por casilla), base en y=122
VFAROL = "0 0 40 80"    # farol: 1 casilla, alto; base en y=76


def pueblo_y_amenazas():
    """Pueblo olvidado (casas abandonadas, pozo, cerca rota, lápidas, farol y letrero)
    y bichos más amenazantes: esqueleto y gólem rediseñados."""
    # ---------- casa abandonada ----------
    tabla, tabla_d = "#8a6a55", "#6b4f3d"
    tablas = "".join(f'<path d="M16,{y} L104,{y}" stroke="{tabla_d}" stroke-width="2.5"/>' for y in (76, 88, 100, 112, 124))
    def ventana_tapiada(x):
        return (f'<rect x="{x}" y="80" width="20" height="18" rx="2" fill="#1f2430" stroke="{OL}" stroke-width="4"/>'
                f'<path d="M{x - 3},83 L{x + 23},95 M{x - 3},95 L{x + 23},84" stroke="{OL}" stroke-width="7"/>'
                f'<path d="M{x - 3},83 L{x + 23},95 M{x - 3},95 L{x + 23},84" stroke="#9c7a5b" stroke-width="3.5"/>')
    hiedra = ('<path d="M14,132 C20,118 12,106 18,94 C24,84 16,74 22,66" stroke="#3f7a3a" stroke-width="3" fill="none"/>' +
              "".join(el(x, y, 4, 2.6, "#5c9a45", 1.8, f'transform="rotate({r} {x} {y})"') for x, y, r in ((18, 120, -30), (15, 104, 25), (21, 90, -20), (19, 76, 30), (24, 68, -10))) +
              '<path d="M104,134 C98,124 106,116 100,106" stroke="#3f7a3a" stroke-width="3" fill="none"/>' +
              "".join(el(x, y, 4, 2.6, "#5c9a45", 1.8, f'transform="rotate({r} {x} {y})"') for x, y, r in ((102, 126, 20), (104, 114, -25))))
    telarana = '<path d="M14,64 L30,64 M14,64 L14,80 M14,64 L26,76 M18,64 Q19,70 14,70 M24,64 Q24,74 14,76" stroke="#e8e4dc" stroke-width="1.4" fill="none" opacity=".8"/>'
    casa_vieja = ('<ellipse cx="60" cy="135" rx="58" ry="6" fill="#000" opacity=".18"/>' +
                  # chimenea rota
                  pa("M84,46 L84,22 L88,18 L91,24 L94,16 L97,22 L97,46 Z", "#8d8f96", 4) +
                  f'<rect x="12" y="62" width="96" height="72" rx="4" fill="{tabla}" stroke="{OL}" stroke-width="5"/>' + tablas +
                  # tabla que falta: hueco oscuro
                  pa("M78,102 L104,104 L104,113 L78,111 Z", "#241a1f", 0) +
                  ventana_tapiada(20) + ventana_tapiada(80) +
                  # puerta caída a medio abrir
                  pa("M48,134 L48,104 Q60,94 72,104 L72,134 Z", "#16101a", 4) +
                  pa("M50,134 L56,102 Q64,98 70,106 L66,134 Z", "#5e4230", 3.5) +
                  f'<path d="M56,112 L66,114 M54,124 L66,125" stroke="#3f2b20" stroke-width="2"/>' +
                  el(60, 136, 15, 3.5, "#8d8f96", 3) +
                  hiedra + telarana +
                  # techo con hoyos y musgo
                  pa("M2,70 L60,12 L118,70 Q60,78 2,70 Z", "#7a4a3c", 5) +
                  "".join(f'<path d="M{60 - w},{y} L{60 + w},{y}" stroke="#5e362b" stroke-width="2.5"/>' for y, w in ((36, 22), (48, 34), (60, 46))) +
                  pa("M70,38 L84,40 L80,52 L66,50 Z", "#1a1216", 3) + f'<path d="M68,44 L82,46" stroke="#5e4230" stroke-width="2.5"/>' +
                  pa("M30,54 L40,52 L42,60 L32,62 Z", "#1a1216", 3) +
                  el(46, 30, 9, 4, "#6b8a3a", 0) + el(22, 62, 10, 4, "#6b8a3a", 0) + el(94, 60, 8, 3.5, "#6b8a3a", 0) +
                  f'<path d="M20,64 L60,24" stroke="#fff" stroke-width="2.5" opacity=".15"/>')
    write("objetos/casa-vieja.svg", wrap(VCASA, casa_vieja))

    # ---------- pozo (2 casillas) ----------
    piedra = lambda x, y, w, c="#9aa3ae": f'<rect x="{x}" y="{y}" width="{w}" height="13" rx="5" fill="{c}" stroke="{OL}" stroke-width="3"/>'
    pozo = ('<ellipse cx="64" cy="121" rx="54" ry="7" fill="#000" opacity=".18"/>' +
            f'<rect x="24" y="22" width="9" height="78" rx="3" fill="#7a5238" stroke="{OL}" stroke-width="4"/>' +
            f'<rect x="95" y="22" width="9" height="78" rx="3" fill="#7a5238" stroke="{OL}" stroke-width="4"/>' +
            pa("M12,30 L64,6 L116,30 L108,34 L64,15 L20,34 Z", "#6b4535", 4) + pa("M82,16 L92,21 L88,27 L78,22 Z", "#1a1216", 0) +
            line_ol("M28,44 L100,44", "#a8693a", 5) +
            '<path d="M64,44 L64,70" stroke="#c9b48a" stroke-width="2.5"/>' +
            pa("M57,70 L71,70 L69,82 L59,82 Z", "#8b5a34", 3) +
            el(64, 86, 42, 12, "#1d3442", 4) + el(64, 88, 34, 7, "#2f6f8f", 0) + '<path d="M44,86 Q52,83 60,86" stroke="#9fd8ef" stroke-width="2" fill="none" opacity=".7"/>' +
            piedra(20, 88, 26) + piedra(48, 92, 32) + piedra(82, 88, 26) + piedra(16, 102, 30, "#8a929d") + piedra(48, 106, 32, "#8a929d") + piedra(82, 102, 30, "#8a929d") +
            el(30, 100, 7, 3, "#6b8a3a", 0) + el(98, 112, 8, 3, "#6b8a3a", 0))
    write("objetos/pozo.svg", wrap(VPOZO, pozo))

    # ---------- cerca rota, lápida, farol y letrero ----------
    cerca_rota = (f'<path d="M0,30 L18,30" stroke="{OL}" stroke-width="7"/><path d="M0,30 L18,30" stroke="#8a6a55" stroke-width="3.5"/>' +
                  f'<path d="M24,32 L40,46" stroke="{OL}" stroke-width="7"/><path d="M24,32 L40,46" stroke="#8a6a55" stroke-width="3.5"/>' +
                  f'<path d="M0,42 L40,42" stroke="{OL}" stroke-width="7"/><path d="M0,42 L40,42" stroke="#8a6a55" stroke-width="3.5"/>' +
                  f'<g transform="rotate(9 20 52)"><rect x="14" y="18" width="12" height="34" rx="3" fill="#6b4f3d" stroke="{OL}" stroke-width="3"/>' +
                  pa("M14,20 L17,13 L21,17 L26,12 L26,20 Z", "#6b4f3d", 3) + '</g>' +
                  el(8, 50, 6, 2.5, "#6b8a3a", 0))
    write("objetos/cerca-rota.svg", wrap(VMURO, cerca_rota))
    lapida = ('<ellipse cx="32" cy="58" rx="22" ry="5" fill="#000" opacity=".2"/>' +
              el(32, 56, 22, 6, "#6e5a44", 3) +
              f'<g transform="rotate(-6 32 56)">' + pa("M16,56 L16,24 Q32,6 48,24 L48,56 Z", "#a3a8b0", 4) +
              f'<path d="M32,22 L32,42 M25,29 L39,29" stroke="#6f757e" stroke-width="3.5"/>' +
              '<path d="M42,20 L38,30 L42,36" stroke="#6f757e" stroke-width="2" fill="none"/>' +
              el(22, 50, 6, 3, "#6b8a3a", 0) + '</g>')
    write("objetos/lapida.svg", wrap(VCOFRE, lapida))
    halo = '<radialGradient id="farol-luz"><stop offset="0" stop-color="#eaff9e" stop-opacity=".9"/><stop offset="1" stop-color="#eaff9e" stop-opacity="0"/></radialGradient>'
    farol = ('<ellipse cx="20" cy="75" rx="12" ry="3" fill="#000" opacity=".2"/>' +
             f'<rect x="17" y="24" width="6" height="52" rx="2" fill="#4a3a40" stroke="{OL}" stroke-width="3"/>' +
             f'<path d="M20,24 L20,14 L30,14" stroke="{OL}" stroke-width="5" fill="none"/><path d="M20,24 L20,14 L30,14" stroke="#4a3a40" stroke-width="2" fill="none"/>' +
             '<circle cx="30" cy="26" r="12" fill="url(#farol-luz)"/>' +
             pa("M24,18 L36,18 L35,32 L25,32 Z", "#d9f27a", 3) + pa("M23,18 L30,12 L37,18 Z", "#4a3a40", 3) +
             '<path d="M28,21 L31,26 L29,30" stroke="#8a9a4a" stroke-width="1.6" fill="none"/>' +
             f'<rect x="12" y="72" width="16" height="5" rx="2" fill="#4a3a40" stroke="{OL}" stroke-width="2.5"/>')
    write("objetos/farol.svg", wrap(VFAROL, farol, halo))
    letrero = ('<ellipse cx="32" cy="59" rx="18" ry="4" fill="#000" opacity=".18"/>' +
               f'<rect x="28" y="26" width="8" height="33" rx="2" fill="#6b4f3d" stroke="{OL}" stroke-width="3"/>' +
               f'<g transform="rotate(-7 32 22)">' + pa("M6,10 L58,10 L56,34 L8,34 Z", "#9c7a5b", 3.5) +
               '<path d="M12,18 L40,18 M12,26 L50,26" stroke="#5e4230" stroke-width="3"/><path d="M44,10 L40,20 L46,24" stroke="#5e4230" stroke-width="2" fill="none"/>' + '</g>')
    write("objetos/letrero.svg", wrap(VCOFRE, letrero))

    # ---------- esqueleto: más alto, cráneo agrietado, ojos rojos que brillan y espada oxidada ----------
    hueso, hueso_d = "#efe9dc", "#c9c0ae"
    brillo = '<radialGradient id="esq-ojo"><stop offset="0" stop-color="#ff5a5a" stop-opacity=".95"/><stop offset="1" stop-color="#ff5a5a" stop-opacity="0"/></radialGradient>'
    hueso_l = lambda d, w=4: f'<path d="{d}" stroke="{OL}" stroke-width="{w + 4}" stroke-linecap="round" fill="none"/><path d="{d}" stroke="{hueso}" stroke-width="{w}" stroke-linecap="round" fill="none"/>'
    esq = (el(60, 92, 26, 4.5, "#000", 0, 'opacity=".2"') +
           hueso_l("M53,72 L50,82 L52,90") + hueso_l("M67,72 L70,82 L69,90") + ci(50, 82, 3, hueso, 2.5) + ci(70, 82, 3, hueso, 2.5) +
           el(49, 91, 7, 3.5, hueso, 2.5) + el(71, 91, 7, 3.5, hueso, 2.5) +
           pa("M50,68 L70,68 L66,76 L54,76 Z", hueso, 3) +
           # trapo viejo atado a la cintura
           pa("M46,64 L74,64 L76,72 L70,70 L66,78 L60,71 L54,79 L50,70 L44,73 Z", "#5b4a60", 3) +
           hueso_l("M60,42 L60,66", 4) +
           "".join(f'<path d="M60,{y} Q{60 - w},{y + 2} {60 - w + 2},{y + 6} M60,{y} Q{60 + w},{y + 2} {60 + w - 2},{y + 6}" stroke="{OL}" stroke-width="6.5" fill="none" stroke-linecap="round"/>'
                   f'<path d="M60,{y} Q{60 - w},{y + 2} {60 - w + 2},{y + 6} M60,{y} Q{60 + w},{y + 2} {60 + w - 2},{y + 6}" stroke="{hueso}" stroke-width="3" fill="none" stroke-linecap="round"/>'
                   for y, w in ((46, 13), (52, 14), (58, 12))) +
           # brazo izquierdo colgando con garras
           hueso_l("M47,46 L38,58 L36,70", 3.5) + f'<path d="M36,70 L32,76 M36,70 L36,78 M36,70 L40,76" stroke="{OL}" stroke-width="2.5" stroke-linecap="round"/>' +
           # brazo derecho con espada oxidada y mellada
           hueso_l("M73,46 L82,56 L86,64", 3.5) +
           pa("M84,66 L108,26 L112,30 L90,70 Z", "#8e9bab", 3) + pa("M96,48 L99,44 L101,48 Z", "#5b4a60", 0) + pa("M103,36 L106,33 L107,37 Z", "#5b4a60", 0) +
           el(100, 44, 2.5, 1.8, "#b0643c", 0) + el(93, 56, 2.2, 1.6, "#b0643c", 0) +
           f'<path d="M80,64 L92,72" stroke="{OL}" stroke-width="7" stroke-linecap="round"/><path d="M80,64 L92,72" stroke="#6b4f3d" stroke-width="3" stroke-linecap="round"/>' +
           # cráneo
           ci(60, 28, 19, hueso) + pa("M48,38 Q60,52 72,38 L70,46 Q60,52 50,46 Z", hueso, 3) +
           f'<path d="M66,10 L63,17 L67,21 L64,26" stroke="{OL}" stroke-width="2" fill="none"/>' +
           el(52, 28, 6, 6.5, OL, 0) + el(68, 28, 6, 6.5, OL, 0) +
           '<circle cx="52" cy="28" r="9" fill="url(#esq-ojo)"/><circle cx="68" cy="28" r="9" fill="url(#esq-ojo)"/>' +
           ci(52, 28, 2.6, "#ff5a5a", 0) + ci(68, 28, 2.6, "#ff5a5a", 0) +
           f'<path d="M47,22 L56,25 M73,22 L64,25" stroke="{OL}" stroke-width="3"/>' +
           pa("M60,34 L57,38 L63,38 Z", OL, 0) +
           f'<path d="M52,44 L68,44 M54,41 L54,47 M57,41 L57,47 M60,41 L60,47 M63,41 L63,47 M66,41 L66,47" stroke="{OL}" stroke-width="1.6"/>' +
           f'<path d="M45,20 Q50,12 58,11" stroke="#fff" stroke-width="2.5" fill="none" opacity=".7"/>')
    write("criaturas/esqueleto.svg", wrap(VO, esq, brillo))

    # ---------- gólem: encorvado, puños enormes, picos de cristal y un núcleo que brilla ----------
    def cristal(x, y, h, color, ang=0):
        return (f'<g transform="rotate({ang} {x} {y})">' + pa(f"M{x - 6},{y} L{x - 4},{y - h} L{x},{y - h - 8} L{x + 4},{y - h} L{x + 6},{y} Z", color, 3) +
                f'<path d="M{x},{y - h - 6} L{x},{y - 2}" stroke="#fff" stroke-width="2" opacity=".6"/></g>')
    def golem(corona=False):
        nucleo = '<radialGradient id="gol-nucleo"><stop offset="0" stop-color="#bff8ff" stop-opacity="1"/><stop offset=".45" stop-color="#9ff2ff" stop-opacity=".7"/><stop offset="1" stop-color="#9ff2ff" stop-opacity="0"/></radialGradient>'
        cuerpo = ('<ellipse cx="60" cy="93" rx="44" ry="6" fill="#000" opacity=".22"/>' +
                  f'<rect x="36" y="74" width="17" height="19" rx="5" fill="#6e7fa3" stroke="{OL}" stroke-width="{SW}"/>' +
                  f'<rect x="67" y="74" width="17" height="19" rx="5" fill="#6e7fa3" stroke="{OL}" stroke-width="{SW}"/>' +
                  cristal(30, 46, 14, "#c58cff", -28) + cristal(22, 52, 9, "#9ff2ff", -40) +
                  cristal(90, 46, 16, "#9ff2ff", 26) + cristal(98, 52, 9, "#c58cff", 40) +
                  pa("M26,40 L94,40 L100,62 L92,80 L28,80 L20,62 Z", "#8a9bc2") +
                  '<path d="M40,50 L46,58 L42,66 M78,48 L74,58 L80,64" stroke="#9ff2ff" stroke-width="2.5" fill="none" opacity=".85"/>' +
                  '<circle cx="60" cy="60" r="16" fill="url(#gol-nucleo)"/>' +
                  pa("M54,60 L60,50 L66,60 L60,70 Z", "#9ff2ff", 3) + '<path d="M60,52 L60,66" stroke="#fff" stroke-width="2" opacity=".8"/>' +
                  # brazos y puños enormes
                  pa("M22,44 L10,58 L12,76 L22,72 L28,56 Z", "#6e7fa3", SW) +
                  pa("M98,44 L110,58 L108,76 L98,72 L92,56 Z", "#6e7fa3", SW) +
                  f'<rect x="2" y="70" width="24" height="22" rx="8" fill="#7b8db5" stroke="{OL}" stroke-width="{SW}"/>' +
                  f'<rect x="94" y="70" width="24" height="22" rx="8" fill="#7b8db5" stroke="{OL}" stroke-width="{SW}"/>' +
                  f'<path d="M8,78 L20,78 M100,78 L112,78" stroke="{OL}" stroke-width="2.5"/>' +
                  cristal(14, 71, 6, "#9ff2ff") + cristal(106, 71, 6, "#c58cff") +
                  # cabeza hundida entre los hombros, ceño y ojos que brillan
                  f'<rect x="44" y="22" width="32" height="24" rx="8" fill="#8a9bc2" stroke="{OL}" stroke-width="{SW}"/>' +
                  pa("M42,30 L60,35 L78,30 L76,26 L60,30 L44,26 Z", "#6e7fa3", 3) +
                  el(52, 37, 4.2, 3, "#bff8ff", 2.5) + el(68, 37, 4.2, 3, "#bff8ff", 2.5) +
                  f'<path d="M53,43 L57,41 L63,41 L67,43" stroke="{OL}" stroke-width="3" fill="none"/>')
        if corona:
            cuerpo += pa("M44,24 L47,8 L54,17 L60,4 L66,17 L73,8 L76,24 Z", "#ffd34d", 3.5) + ci(60, 13, 3.5, "#ff5a5a", 2)
        return wrap(VO, cuerpo, nucleo)
    write("criaturas/golem.svg", golem())
    write("criaturas/rey-cristal.svg", golem(True).replace("#8a9bc2", "#a98ad0").replace("#6e7fa3", "#7d5fa8").replace("#7b8db5", "#8e6fb8"))



VCOLUMNA = "0 0 40 80"   # columnas y piedras rúnicas: 1 casilla, altas; base en y=76


def sitios():
    """Aldea, pueblo del mar, ruinas, círculo de runas, mazmorras, aldeanos, ganado y comida de trueque."""
    leer = lambda rel: open(os.path.join(OUT, rel)).read()
    # ---------- aldea: casa de yeso con techo azul y jardineras ----------
    flores = "".join(f'<rect x="{x}" y="99" width="24" height="7" rx="2" fill="#8b5a34" stroke="{OL}" stroke-width="3"/>' +
                     "".join(ci(x + dx, 97, 3.2, c, 2) for dx, c in ((5, "#ef4b5a"), (12, "#ffd34d"), (19, "#ff8fd1")))
                     for x in (18, 78))
    casa_aldea = (dibujo_casa().replace("#c98a4b", "#f3e6cf").replace('stroke="#a8693a" stroke-width="2.5"', 'stroke="#e2d2b4" stroke-width="2.5"')
                  .replace("#e2563f", "#3f8fd8").replace("#b83c2b", "#2f6fb0").replace("#7a4a25", "#5e8a3a"))
    write("objetos/casa-aldea.svg", casa_aldea.replace("</svg>", flores + "</svg>") if casa_aldea.startswith("<svg") else wrap(VCASA, casa_aldea + flores))
    # ---------- casa sobre el agua (palafito): la casa más arriba, con pilotes y escalones ----------
    arriba = (dibujo_casa(False).replace("#c98a4b", "#b98a5e").replace("#e2563f", "#2f8f8a").replace("#b83c2b", "#226e6a"))
    pilotes = ("".join(f'<rect x="{x}" y="116" width="8" height="21" rx="2" fill="#6b4f3d" stroke="{OL}" stroke-width="3.5"/>' for x in (16, 42, 70, 96)) +
               f'<path d="M20,124 L104,124" stroke="{OL}" stroke-width="6"/><path d="M20,124 L104,124" stroke="#8b5a34" stroke-width="2.5"/>' +
               pa("M50,118 L70,118 L70,122 L50,122 Z", "#a8693a", 2.5) + pa("M50,126 L70,126 L70,130 L50,130 Z", "#a8693a", 2.5) +
               "".join(el(x + 4, 136, 9, 2.4, "#9fd8ef", 0, 'opacity=".8"') for x in (16, 42, 70, 96)))
    write("objetos/casa-palafito.svg", wrap("0 -20 120 160", f'<g transform="translate(0,-18)">{arriba}</g>' + pilotes))   # más alto: base en y=136 de 140 (156/160)
    # ---------- muelle (tablas sobre el agua); "borde": con pilotes abajo ----------
    tablas = (f'<rect x="0" y="0" width="40" height="31" fill="#b8875a"/>' +
              "".join(f'<rect x="0" y="{y}" width="40" height="9" rx="1.5" fill="#c99868" stroke="#7d5636" stroke-width="2"/>' for y in (1, 11, 21)) +
              '<path d="M9,3 L9,8 M27,13 L27,18 M15,23 L15,28" stroke="#7d5636" stroke-width="1.6"/>' +
              f'<circle cx="4" cy="5.5" r="1.3" fill="#5e4230"/><circle cx="36" cy="15.5" r="1.3" fill="#5e4230"/><circle cx="4" cy="25.5" r="1.3" fill="#5e4230"/>')
    write("objetos/muelle.svg", wrap("0 0 40 40", tablas + f'<rect x="0" y="31" width="40" height="9" fill="#b8875a"/><rect x="0" y="31" width="40" height="9" rx="1.5" fill="#c99868" stroke="#7d5636" stroke-width="2"/>'))
    write("objetos/muelle-borde.svg", wrap("0 0 40 40", tablas + f'<rect x="0" y="30" width="40" height="4" fill="#7d5636" stroke="{OL}" stroke-width="2"/>' +
                                           "".join(f'<rect x="{x}" y="33" width="5" height="7" fill="#5e4230" stroke="{OL}" stroke-width="2"/>' for x in (5, 30))))
    # ---------- barril, red de pesca y heno ----------
    barril = ('<ellipse cx="32" cy="60" rx="16" ry="4" fill="#000" opacity=".18"/>' +
              pa("M18,22 Q16,40 18,58 L46,58 Q48,40 46,22 Z", "#a8693a") + el(32, 22, 14, 5, "#c98a4b", 3.5) +
              f'<path d="M17,32 Q32,36 47,32 M17,48 Q32,52 47,48" stroke="{OL}" stroke-width="4" fill="none"/><path d="M17,32 Q32,36 47,32 M17,48 Q32,52 47,48" stroke="#8e9bab" stroke-width="2" fill="none"/>' +
              '<path d="M26,26 L26,56 M38,26 L38,56" stroke="#8b5a34" stroke-width="2"/><path d="M21,36 Q20,44 21,50" stroke="#fff" stroke-width="2" opacity=".35"/>')
    write("objetos/barril.svg", wrap(VCOFRE, barril))
    red = ('<ellipse cx="32" cy="60" rx="22" ry="4" fill="#000" opacity=".16"/>' +
           f'<rect x="8" y="16" width="6" height="44" rx="2" fill="#8b5a34" stroke="{OL}" stroke-width="3"/><rect x="50" y="16" width="6" height="44" rx="2" fill="#8b5a34" stroke="{OL}" stroke-width="3"/>' +
           line_ol("M8,18 L56,18", "#a8693a", 5) +
           pa("M12,20 Q32,30 52,20 L50,46 Q32,54 14,46 Z", "#e8dcc0", 3) +
           '<path d="M18,24 L22,48 M26,27 L28,51 M34,28 L34,52 M42,27 L40,51 M48,24 L46,48 M14,30 Q32,38 50,30 M14,38 Q32,46 50,38" stroke="#a89a7c" stroke-width="1.6" fill="none"/>' +
           ci(20, 46, 3.5, "#ef4b5a", 2) + ci(44, 47, 3.5, "#ffd34d", 2))
    write("objetos/red-pesca.svg", wrap(VCOFRE, red))
    heno = ('<ellipse cx="32" cy="60" rx="22" ry="4" fill="#000" opacity=".16"/>' +
            f'<rect x="10" y="30" width="44" height="28" rx="6" fill="#e8c35a" stroke="{OL}" stroke-width="4"/>' +
            pa("M10,34 Q32,20 54,34 L54,38 L10,38 Z", "#f2d77a", 3) +
            '<path d="M16,42 L22,52 M28,40 L30,54 M38,42 L36,52 M46,40 L48,52" stroke="#c9a03f" stroke-width="2"/>' +
            f'<path d="M24,30 L24,58 M40,30 L40,58" stroke="{OL}" stroke-width="4"/><path d="M24,30 L24,58 M40,30 L40,58" stroke="#a8693a" stroke-width="2"/>')
    write("objetos/heno.svg", wrap(VCOFRE, heno))
    write("objetos/farol-calido.svg", leer("objetos/farol.svg").replace("#d9f27a", "#ffd36b").replace("#eaff9e", "#ffe7a0").replace("#8a9a4a", "#c98a2e").replace("#4a3a40", "#5e4230"))
    # ---------- ruinas ----------
    muro_ruina = (f'<path d="M2,52 L2,24 L8,20 L12,26 L18,14 L24,22 L30,16 L38,24 L38,52 Z" fill="#a3a8b0" stroke="{OL}" stroke-width="3.5"/>' +
                  '<path d="M2,34 L38,34 M2,44 L38,44 M14,34 L14,44 M28,44 L28,52 M24,24 L24,34" stroke="#7d838c" stroke-width="2"/>' +
                  el(10, 22, 5, 2.4, "#6b8a3a", 0) + el(30, 50, 6, 2.4, "#6b8a3a", 0) + ci(34, 48, 2.5, "#8e9bab", 2))
    write("objetos/muro-ruina.svg", wrap(VMURO, muro_ruina))
    columna = ('<ellipse cx="20" cy="76" rx="14" ry="3.5" fill="#000" opacity=".18"/>' +
               f'<rect x="6" y="68" width="28" height="8" rx="2" fill="#c3c7cd" stroke="{OL}" stroke-width="3"/>' +
               pa("M10,68 L10,26 L14,20 L18,28 L22,18 L27,24 L30,20 L30,68 Z", "#d5d8dd", 3) +
               '<path d="M15,30 L15,66 M20,30 L20,66 M25,30 L25,66" stroke="#a9adb4" stroke-width="2"/>' +
               el(14, 46, 5, 2.4, "#6b8a3a", 0) + pa("M2,76 L8,70 L14,76 Z", "#c3c7cd", 2.5))
    write("objetos/columna.svg", wrap(VCOLUMNA, columna))
    # ---------- runas ----------
    runa_luz = '<radialGradient id="runa-luz"><stop offset="0" stop-color="#c58cff" stop-opacity=".9"/><stop offset="1" stop-color="#c58cff" stop-opacity="0"/></radialGradient>'
    piedra_runa = ('<ellipse cx="20" cy="76" rx="15" ry="3.5" fill="#000" opacity=".2"/>' +
                   pa("M6,76 L8,24 Q12,8 22,6 Q32,8 34,26 L34,76 Z", "#7f8794") +
                   '<path d="M12,26 Q14,14 22,10" stroke="#fff" stroke-width="2.5" fill="none" opacity=".35"/>' +
                   '<ellipse cx="20" cy="44" rx="16" ry="22" fill="url(#runa-luz)"/>' +
                   '<path d="M20,26 L20,40 M14,30 L26,36 M26,30 L14,36 M15,50 L20,44 L25,50 L20,56 Z M17,62 L23,62" stroke="#e7c8ff" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
                   el(10, 72, 6, 2.5, "#6b8a3a", 0))
    write("objetos/piedra-runa.svg", wrap(VCOLUMNA, piedra_runa, runa_luz))
    altar_luz = '<radialGradient id="altar-luz"><stop offset="0" stop-color="#9ff2ff" stop-opacity=".95"/><stop offset="1" stop-color="#9ff2ff" stop-opacity="0"/></radialGradient>'
    altar_runa = ('<ellipse cx="32" cy="58" rx="26" ry="6" fill="#000" opacity=".2"/>' +
                  pa("M8,50 L10,40 Q32,32 54,40 L56,50 Q32,58 8,50 Z", "#7f8794") + el(32, 41, 22, 7, "#9aa3ae", 3.5) +
                  '<ellipse cx="32" cy="40" rx="20" ry="9" fill="url(#altar-luz)"/>' +
                  '<ellipse cx="32" cy="41" rx="12" ry="4" fill="none" stroke="#bff8ff" stroke-width="2.2"/>' +
                  '<path d="M26,41 L32,38 L38,41 L32,44 Z M32,34 L32,30" stroke="#bff8ff" stroke-width="2" fill="none"/>' +
                  sparkle(48, 26, 5, "#bff8ff") + sparkle(16, 30, 4, "#e7c8ff"))
    write("objetos/altar-runa.svg", wrap(VCOFRE, altar_runa, altar_luz))
    # ---------- entrada de mazmorra: escaleras que bajan entre pilares con cráneos ----------
    craneo = lambda x, y: ci(x, y, 7, "#efe9dc", 3) + el(x - 2.5, y, 1.8, 2.2, OL, 0) + el(x + 2.5, y, 1.8, 2.2, OL, 0) + f'<rect x="{x - 4}" y="{y + 5}" width="8" height="4" rx="1" fill="#efe9dc" stroke="{OL}" stroke-width="2"/>'
    mazmorra = ('<ellipse cx="60" cy="104" rx="58" ry="6" fill="#000" opacity=".2"/>' +
                pa("M10,104 L14,58 L106,58 L110,104 Z", "#6f6a73", 5) +
                '<path d="M14,72 L106,72 M12,88 L108,88 M38,58 L38,72 M78,58 L78,72 M26,72 L26,88 M60,72 L60,88 M94,72 L94,88 M44,88 L44,104 M80,88 L80,104" stroke="#55505a" stroke-width="2.5"/>' +
                pa("M32,104 L36,66 L84,66 L88,104 Z", "#1a1220", 4) +
                "".join(f'<path d="M{36 + k * 1.5},{74 + k * 8} L{84 - k * 1.5},{74 + k * 8}" stroke="#3a3340" stroke-width="5"/>' for k in range(4)) +
                '<path d="M40,98 Q60,90 80,98" stroke="#ff5a5a" stroke-width="3" fill="none" opacity=".35"/>' +
                f'<rect x="8" y="34" width="16" height="70" rx="3" fill="#7d7884" stroke="{OL}" stroke-width="4"/><rect x="96" y="34" width="16" height="70" rx="3" fill="#7d7884" stroke="{OL}" stroke-width="4"/>' +
                craneo(16, 26) + craneo(104, 26) +
                el(30, 60, 8, 3, "#6b8a3a", 0) + f'<path d="M100,46 L104,56 L100,64" stroke="{OL}" stroke-width="2.5" fill="none"/>')
    write("objetos/mazmorra.svg", wrap(VCUEVA, mazmorra))

    # ---------- aldeanos (mirando a la derecha) ----------
    def persona(camisa, mandil, sombrero, extra=""):
        piel = "#f5c39b"
        return (el(60, 92, 20, 4, "#000", 0, 'opacity=".18"') +
                f'<rect x="50" y="76" width="8" height="15" rx="3" fill="#5a3a28" stroke="{OL}" stroke-width="3"/><rect x="62" y="76" width="8" height="15" rx="3" fill="#5a3a28" stroke="{OL}" stroke-width="3"/>' +
                pa("M44,80 Q42,60 50,54 L70,54 Q78,60 76,80 Z", camisa, SW2) + (pa("M50,58 L70,58 L72,80 L48,80 Z", mandil, 3) if mandil else "") +
                ci(44, 70, 6, piel, 3) + ci(76, 70, 6, piel, 3) +
                ci(60, 36, 21, piel) +
                el(66, 36, 3.2, 4.4, OL, 0) + ci(67, 34.5, 1.3, "#fff", 0) + el(53, 36, 3.2, 4.4, OL, 0) + ci(54, 34.5, 1.3, "#fff", 0) +
                el(72, 44, 4, 2.4, "#ff8fa3", 0, 'opacity=".6"') + el(47, 44, 4, 2.4, "#ff8fa3", 0, 'opacity=".6"') +
                f'<path d="M57,46 Q61,49 65,46" stroke="{OL}" stroke-width="2.5" fill="none"/>' + sombrero + extra)
    aldeano = persona("#e8913f", "#6fbf5f", pa("M38,28 Q60,4 82,28 Q60,22 38,28 Z", "#e8c35a", 3.5) + pa("M30,30 Q60,20 90,30 Q60,36 30,30 Z", "#f2d77a", 3.5) + '<path d="M44,27 Q60,22 76,27" stroke="#c9a03f" stroke-width="2.5" fill="none"/>')
    write("criaturas/aldeano.svg", wrap(VO, aldeano))
    pescador = persona("#3f8fd8", "", pa("M36,30 Q38,10 60,10 Q82,10 84,30 L92,36 Q60,30 28,36 Z", "#ffd34d", 3.5) + '<path d="M40,26 Q60,20 80,26" stroke="#e0a92e" stroke-width="2.5" fill="none"/>',
                       pa("M78,66 L94,60 L98,66 L94,72 Z", "#7fb6e8", 2.5) + ci(93, 65, 1.2, OL, 0))
    write("criaturas/pescador.svg", wrap(VO, pescador))
    # aldeano con misión (modo creativo): chaleco morado, boina con pluma y un pergamino
    guia = persona("#8a5cd6", "#f3e6cf", pa("M36,28 Q40,12 62,12 Q84,14 86,28 Q60,22 36,28 Z", "#c0392b", 3.5) +
                   pa("M78,16 Q92,2 98,8 Q90,12 82,20 Z", "#ffd34d", 2.5),
                   f'<rect x="78" y="62" width="10" height="22" rx="3" fill="#fbf1d8" stroke="{OL}" stroke-width="3"/>' +
                   '<path d="M81,68 L86,68 M81,73 L86,73 M81,78 L85,78" stroke="#b9a37a" stroke-width="1.6"/>')
    write("objetos/guia.svg", wrap(VO, guia))
    # ---------- vaca y gallina ----------
    vaca = (el(60, 92, 32, 5, "#000", 0, 'opacity=".18"') +
            "".join(f'<rect x="{x}" y="74" width="8" height="17" rx="3" fill="#fbf7f0" stroke="{OL}" stroke-width="3"/>' for x in (32, 44, 68, 80)) +
            "".join(f'<rect x="{x}" y="86" width="8" height="5" rx="2" fill="#4a3a45"/>' for x in (32, 44, 68, 80)) +
            pa("M24,58 Q24,44 40,44 L80,44 Q92,46 92,58 L92,72 Q90,80 80,80 L36,80 Q24,80 24,70 Z", "#fbf7f0") +
            el(42, 56, 9, 7, "#3a3040", 0) + el(68, 66, 8, 6, "#3a3040", 0) + el(56, 50, 5, 3.5, "#3a3040", 0) +
            pa("M24,54 Q16,60 18,70", "none", 3) +
            el(96, 52, 13, 12, "#fbf7f0") + el(102, 60, 9, 6.5, "#ffb3c1", 3) + ci(99, 60, 1.3, OL, 0) + ci(105, 60, 1.3, OL, 0) +
            ci(98, 48, 2.6, OL, 0) + ci(98.6, 47.3, 1, "#fff", 0) +
            pa("M88,42 L84,34 L90,38 Z", "#e8dcc0", 2.5) + pa("M102,40 L106,32 L106,40 Z", "#e8dcc0", 2.5) +
            el(86, 48, 5, 3, "#fbf7f0", 2.5, 'transform="rotate(-30 86 48)"'))
    write("criaturas/vaca.svg", wrap(VO, vaca))
    gallina = (el(60, 92, 20, 4, "#000", 0, 'opacity=".18"') +
               f'<path d="M54,78 L54,90 M66,78 L66,90 M50,90 L58,90 M62,90 L70,90" stroke="{OL}" stroke-width="5"/><path d="M54,78 L54,90 M66,78 L66,90 M50,90 L58,90 M62,90 L70,90" stroke="#f2a33a" stroke-width="2.5"/>' +
               pa("M36,62 Q34,44 46,48 Q52,42 60,46 L80,46 Q90,52 84,70 Q78,82 60,82 Q42,82 36,62 Z", "#fbf7f0") +
               pa("M44,60 Q56,56 64,64 Q54,72 44,66 Z", "#e9e1d4", 2.5) +
               ci(82, 40, 11, "#fbf7f0") + pa("M76,30 L79,24 L82,29 L85,23 L88,30 Z", "#ef4b5a", 2.5) +
               pa("M92,40 L100,43 L92,46 Z", "#f2a33a", 2.5) + el(88, 48, 2.6, 4, "#ef4b5a", 2) +
               ci(85, 38, 2.4, OL, 0) + ci(85.6, 37.3, 0.9, "#fff", 0))
    write("criaturas/gallina.svg", wrap(VO, gallina))

    # ---------- comida de trueque ----------
    estofado = ('<ellipse cx="32" cy="54" rx="22" ry="4" fill="#000" opacity=".15"/>' +
                pa("M8,32 Q10,54 32,54 Q54,54 56,32 Z", "#c98a4b") + el(32, 32, 24, 7, "#a8693a", 4) + el(32, 32, 19, 4.5, "#b85a2e", 0) +
                ci(25, 31, 3.5, "#f2a33a", 2) + ci(36, 30, 3, "#6fbf5f", 2) + ci(42, 33, 3, "#e8913f", 2) +
                '<path d="M24,20 Q20,14 24,8 M34,20 Q30,14 34,8 M44,20 Q40,14 44,8" stroke="#fff" stroke-width="2.5" fill="none" opacity=".7"/>')
    write("items/estofado.svg", wrap(VI, estofado))
    miel = ('<ellipse cx="32" cy="58" rx="16" ry="3.5" fill="#000" opacity=".15"/>' +
            f'<rect x="16" y="22" width="32" height="34" rx="9" fill="#f2b32e" stroke="{OL}" stroke-width="4"/>' +
            pa("M18,30 Q32,36 46,30 L46,26 Q32,30 18,26 Z", "#ffd36b", 0) +
            f'<rect x="14" y="14" width="36" height="10" rx="3" fill="#c98a4b" stroke="{OL}" stroke-width="3.5"/>' +
            pa("M20,24 Q22,32 26,30 Q28,36 32,32 Q36,38 38,30 Q42,34 44,24 Z", "#e09a1c", 0) +
            '<path d="M22,38 Q22,48 28,50" stroke="#fff" stroke-width="3" fill="none" opacity=".5"/>')
    write("items/miel.svg", wrap(VI, miel))
    pastel = ('<ellipse cx="32" cy="54" rx="24" ry="4" fill="#000" opacity=".15"/>' +
              pa("M8,38 L56,38 L52,52 L12,52 Z", "#e8b46a") +
              pa("M8,38 Q32,18 56,38 Z", "#f2c98a") +
              "".join(ci(x, y, 3.6, "#7d3c98", 2) for x, y in ((22, 32), (32, 28), (42, 32), (28, 36), (38, 36))) +
              '<path d="M14,44 L50,44" stroke="#c98a4b" stroke-width="2.5"/>')
    write("items/pastel.svg", wrap(VI, pastel))


def creativo():
    """Piezas del modo creativo: generador de criaturas, cofre de premio e íconos de lo que se coloca."""
    # generador: pedestal de piedra con un remolino morado y una calaverita
    generador = ('<ellipse cx="32" cy="60" rx="24" ry="4" fill="#000" opacity=".18"/>' +
                 pa("M10,58 L14,42 L50,42 L54,58 Z", "#6f7682") + pa("M14,42 L18,36 L46,36 L50,42 Z", "#8f99a6", 3.5) +
                 '<path d="M18,50 L26,50 M38,54 L46,54" stroke="#565d68" stroke-width="2.5"/>' +
                 el(32, 22, 17, 15, "#5b2a86", 4) + el(32, 22, 12, 10, "#8a4fd0", 0) +
                 '<path d="M32,12 Q44,16 40,26 Q36,32 28,28 Q22,22 28,18 Q34,16 34,22" stroke="#d9b3ff" stroke-width="3" fill="none" stroke-linecap="round"/>' +
                 ci(32, 23, 5, "#f4efe6", 2.5) + ci(30, 22.5, 1.2, OL, 0) + ci(34, 22.5, 1.2, OL, 0) +
                 "".join(ci(x, y, 1.6, "#ffe27a", 0) for x, y in ((14, 14), (50, 10), (52, 30), (12, 32))))
    write("objetos/generador.svg", wrap(VCOFRE, generador))
    # cofre de premio: el cofre viejo en dorado, con listón morado
    oro = lambda t: (t.replace("#8d7a68", "#e0a92e").replace("#6e5d4e", "#b9811c").replace("#a08c78", "#f2c14e")
                     .replace("#7d8794", "#8a5cd6").replace("#6fbf5f", "#fff3b0").replace("#c9a24a", "#fff8ec"))
    estrella = pa("M32,10 L35,17 L42,17 L36.5,21.5 L38.5,28.5 L32,24.5 L25.5,28.5 L27.5,21.5 L22,17 L29,17 Z", "#fff3b0", 2.5)
    write("objetos/cofre-premio.svg", wrap(VCOFRE, oro(dibujo_cofre_viejo(False)) + estrella))
    write("objetos/cofre-premio-abierto.svg", wrap(VCOFRE, oro(dibujo_cofre_viejo(True)) +
                                                    "".join(ci(x, y, 2, "#ffe27a", 0) for x, y in ((20, 24), (44, 22), (32, 18)))))
    # íconos: el mismo dibujo del objeto, encogido para caber en la casilla
    def icono(objeto, item):
        t = open(os.path.join(OUT, f"objetos/{objeto}.svg")).read()
        vb = t.split('viewBox="', 1)[1].split('"', 1)[0]
        dentro = t.split(">", 1)[1].rsplit("</svg>", 1)[0]
        write(f"items/{item}.svg", f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><svg x="3" y="3" width="58" height="58" viewBox="{vb}" preserveAspectRatio="xMidYMax meet">{dentro}</svg></svg>')
    for o in ["generador", "cofre-premio", "pozo", "farol", "farol-calido", "barril", "heno", "red-pesca", "lapida", "cerca-rota", "columna", "muro-ruina", "piedra-runa", "altar-runa", "muelle", "guia"]:
        icono(o, o)
    icono("letrero", "cartel")


def fortalezas():
    """Fortalezas: castillo, pirámide, fortaleza de hielo, templo de lava, campamento, barco fantasma y torre del
    mago, con sus bichos, jefes y armas."""
    leer = lambda rel: open(os.path.join(OUT, rel)).read()
    G = '<g stroke-linejoin="round" stroke-linecap="round">'
    atras = lambda svg, c: svg.replace(G, G + c, 1)
    adelante = lambda svg, c: svg.replace("</g></svg>", c + "</g></svg>")
    sombra = lambda rx=24: el(60, 92, rx, 4.5, "#000", 0, 'opacity=".2"')
    ojos_brillo = lambda x1, x2, y, color, r=2.6: ci(x1, y, r, color, 0) + ci(x2, y, r, color, 0) + ci(x1, y, r + 3, color, 0, 'opacity=".25"') + ci(x2, y, r + 3, color, 0, 'opacity=".25"')

    # ---------- esqueletos: sin la espada vieja para los que llevan otra cosa ----------
    espada = (pa("M84,66 L108,26 L112,30 L90,70 Z", "#8e9bab", 3) + pa("M96,48 L99,44 L101,48 Z", "#5b4a60", 0) + pa("M103,36 L106,33 L107,37 Z", "#5b4a60", 0) +
              el(100, 44, 2.5, 1.8, "#b0643c", 0) + el(93, 56, 2.2, 1.6, "#b0643c", 0) +
              f'<path d="M80,64 L92,72" stroke="{OL}" stroke-width="7" stroke-linecap="round"/><path d="M80,64 L92,72" stroke="#6b4f3d" stroke-width="3" stroke-linecap="round"/>')
    esq = leer("criaturas/esqueleto.svg")
    assert espada in esq
    esq_sin = esq.replace(espada, "")
    arco = (f'<path d="M88,30 Q106,56 88,84" stroke="{OL}" stroke-width="8" fill="none"/><path d="M88,30 Q106,56 88,84" stroke="#9a6a3c" stroke-width="4" fill="none"/>'
            f'<path d="M88,30 L88,84" stroke="#f3e6cf" stroke-width="1.6"/>')
    flecha = f'<path d="M70,57 L104,57" stroke="{OL}" stroke-width="5"/><path d="M70,57 L104,57" stroke="#c9a06b" stroke-width="2.2"/>' + pa("M104,53 L112,57 L104,61 Z", "#cfd6de", 2.5)
    carcaj = pa("M38,40 L48,36 L54,62 L44,66 Z", "#7a4a25", 3) + "".join(f'<path d="M{x},38 L{x - 4},28" stroke="{OL}" stroke-width="2.5"/>' for x in (42, 46, 50))
    write("criaturas/esqueleto-arquero.svg", adelante(atras(esq_sin, carcaj), arco + flecha))
    casco = (pa("M40,28 Q40,6 60,6 Q80,6 80,28 L78,34 L42,34 Z", "#9aa3ae", 4) + f'<rect x="45" y="24" width="30" height="5" rx="2" fill="{OL}"/>' +
             pa("M58,6 L60,-2 L62,6 Z", "#e2563f", 2.5) + f'<path d="M60,8 L60,22" stroke="#cfd6de" stroke-width="2.5"/>')
    escudo = pa("M26,44 L46,40 L48,66 Q38,78 28,70 Z", "#c0392b", 4) + pa("M33,48 L41,46 L42,64 Q37,70 33,66 Z", "#ffd34d", 0) + f'<path d="M37,47 L37,68 M30,56 L45,54" stroke="#ffd34d" stroke-width="3"/>'
    write("criaturas/caballero.svg", adelante(esq, casco + escudo))
    capa = pa("M40,44 Q30,70 26,92 L94,92 Q90,70 80,44 Z", "#5b2a86", 4) + pa("M44,44 Q50,52 60,50 Q70,52 76,44 Z", "#f3e6cf", 3)
    corona = pa("M44,14 L46,0 L53,9 L60,-3 L67,9 L74,0 L76,14 Z", "#ffd34d", 3.5) + ci(60, 6, 2.6, "#e2563f", 1.5) + ci(50, 9, 2, "#3f8fd8", 1.5) + ci(70, 9, 2, "#3f8fd8", 1.5)
    rey = esq.replace("#ff5a5a", "#b77cff").replace(espada, espada.replace("#8e9bab", "#d9dee6").replace("#6b4f3d", "#ffd34d"))
    write("criaturas/rey-caido.svg", adelante(atras(rey, capa), corona))
    pirata = (pa("M41,22 Q44,8 60,8 Q76,8 79,22 Q60,16 41,22 Z", "#e2483d", 3.5) + pa("M78,18 L90,14 L86,24 Z", "#e2483d", 3) +
              f'<path d="M44,22 L76,34" stroke="{OL}" stroke-width="2.5"/>' + el(68, 28, 7, 6.5, OL, 0))
    sable = esq.replace("#8e9bab", "#cfd6de")
    write("criaturas/pirata.svg", adelante(sable, pirata))

    # ---------- personas: bandidos y mago ----------
    def persona(camisa, piel, extra_cuerpo="", cabeza="", cara=True, pantalon="#4a3a30"):
        return (sombra(20) +
                f'<rect x="50" y="76" width="8" height="15" rx="3" fill="{pantalon}" stroke="{OL}" stroke-width="3"/><rect x="62" y="76" width="8" height="15" rx="3" fill="{pantalon}" stroke="{OL}" stroke-width="3"/>' +
                pa("M44,80 Q42,60 50,54 L70,54 Q78,60 76,80 Z", camisa, SW2) + extra_cuerpo +
                ci(44, 70, 6, piel, 3) + ci(76, 70, 6, piel, 3) + ci(60, 36, 21, piel) +
                ((el(66, 36, 3.2, 4.4, OL, 0) + ci(67, 34.5, 1.3, "#fff", 0) + el(53, 36, 3.2, 4.4, OL, 0) + ci(54, 34.5, 1.3, "#fff", 0) +
                  f'<path d="M48,28 L57,31 M72,28 L63,31" stroke="{OL}" stroke-width="3"/>') if cara else "") + cabeza)
    piel = "#e8b48a"
    mascara = pa("M40,40 Q60,52 80,40 L79,50 Q60,60 41,50 Z", "#c0392b", 3) + pa("M78,44 L90,48 L84,52 Z", "#c0392b", 2.5)
    daga = pa("M78,70 L96,52 L99,55 L81,73 Z", "#cfd6de", 3) + f'<path d="M76,66 L84,74" stroke="{OL}" stroke-width="6"/><path d="M76,66 L84,74" stroke="#7a4a25" stroke-width="2.5"/>'
    write("criaturas/bandido.svg", wrap(VO, persona("#7a5a3c", piel, pa("M44,60 L76,60 L76,64 L44,64 Z", OL, 0), mascara + daga)))
    capucha = pa("M36,40 Q34,12 60,10 Q86,12 84,40 Q80,22 60,22 Q40,22 36,40 Z", "#3f7a3a", 4) + pa("M36,40 Q40,60 50,56 L46,40 Z", "#3f7a3a", 3)
    arco_b = (f'<path d="M84,36 Q102,62 84,88" stroke="{OL}" stroke-width="8" fill="none"/><path d="M84,36 Q102,62 84,88" stroke="#9a6a3c" stroke-width="4" fill="none"/>'
              f'<path d="M84,36 L84,88" stroke="#f3e6cf" stroke-width="1.6"/>')
    write("criaturas/bandido-arquero.svg", wrap(VO, persona("#5a7a3c", piel, "", capucha + mascara.replace("#c0392b", "#6b4f3d") + arco_b)))
    sombrero = el(60, 18, 30, 6, "#5a3a28", 4) + pa("M44,18 Q46,0 60,0 Q74,0 76,18 Z", "#5a3a28", 4) + f'<rect x="45" y="11" width="30" height="5" fill="#c0392b"/>'
    parche = el(66, 36, 6, 5.5, OL, 0) + f'<path d="M42,26 L80,40" stroke="{OL}" stroke-width="2.5"/>'
    bigote = pa("M48,46 Q54,42 60,45 Q66,42 72,46 Q66,50 60,47 Q54,50 48,46 Z", "#3a2418", 2.5)
    garrote = (f'<path d="M78,74 L100,34" stroke="{OL}" stroke-width="12" stroke-linecap="round"/><path d="M78,74 L100,34" stroke="#8a5a34" stroke-width="7" stroke-linecap="round"/>' +
               ci(101, 32, 8, "#8a5a34", 4) + "".join(ci(101 + dx, 32 + dy, 2, "#cfd6de", 1.5) for dx, dy in ((-6, -2), (5, -4), (2, 6))))
    write("criaturas/jefe-bandido.svg", wrap(VO, persona("#8a3a2a", piel, pa("M44,62 L76,62 L76,67 L44,67 Z", OL, 0) + ci(60, 64.5, 3.5, "#ffd34d", 2), sombrero + parche + bigote + garrote)))
    tunica = pa("M38,90 Q42,56 52,50 L68,50 Q78,56 82,90 Z", "#3a2050", SW2) + pa("M54,50 L60,90 L66,50 Z", "#5b2a86", 0) + "".join(star(x, y, 2.6, "#ffd34d", 1, 5, .45) for x, y in ((46, 78), (74, 70), (66, 84)))
    sombrero_m = pa("M34,26 Q60,16 86,26 Q60,32 34,26 Z", "#2b1d40", 4) + pa("M44,24 Q52,-14 78,-6 Q64,2 74,22 Z", "#3a2050", 4) + star(62, 8, 3.5, "#ffd34d", 1.5, 5, .45)
    cara_m = ci(60, 34, 15, "#2b1d40", 4) + ojos_brillo(54, 66, 33, "#c58cff", 2.8)
    baculo = f'<path d="M86,90 L94,20" stroke="{OL}" stroke-width="8"/><path d="M86,90 L94,20" stroke="#5a3a28" stroke-width="4"/>' + ci(95, 16, 8, "#c58cff", 4) + ci(95, 16, 14, "#c58cff", 0, 'opacity=".25"') + ci(93, 13, 2.5, "#fff", 0)
    write("criaturas/mago-oscuro.svg", wrap(VO, sombra(22) + tunica + ci(44, 68, 6, "#2b1d40", 3) + ci(78, 64, 6, "#2b1d40", 3) + cara_m + sombrero_m + baculo))

    # ---------- momias y faraón ----------
    venda = "#e8dcc0"
    def momia(cabeza_extra="", color_ojo="#7be36b", cuerpo=venda, extra=""):
        lineas = "".join(f'<path d="M{44 + (k % 2) * 2},{58 + k * 5} Q60,{55 + k * 5 + (k % 3)} {76 - (k % 2) * 3},{60 + k * 5}" stroke="#bfae8a" stroke-width="2" fill="none"/>' for k in range(5))
        cab = "".join(f'<path d="M{41 + (k % 2) * 3},{24 + k * 6} Q60,{20 + k * 6 + (k % 2) * 3} {79 - (k % 2) * 3},{26 + k * 6}" stroke="#bfae8a" stroke-width="2" fill="none"/>' for k in range(5))
        return (sombra(20) + f'<rect x="50" y="76" width="9" height="15" rx="3" fill="{cuerpo}" stroke="{OL}" stroke-width="3"/><rect x="61" y="76" width="9" height="15" rx="3" fill="{cuerpo}" stroke="{OL}" stroke-width="3"/>' +
                pa("M44,82 Q42,58 50,52 L70,52 Q78,58 76,82 Z", cuerpo, SW2) + lineas +
                pa("M70,58 L92,56 L92,64 L72,66 Z", cuerpo, 3) + pa("M50,58 L28,60 L28,68 L48,66 Z", cuerpo, 3) +   # brazos hacia adelante
                ci(60, 34, 20, cuerpo) + cab + el(52, 34, 5, 4, OL, 0) + el(68, 34, 5, 4, OL, 0) + ojos_brillo(52, 68, 34, color_ojo, 2.2) + cabeza_extra + extra)
    write("criaturas/momia.svg", wrap(VO, momia()))
    nemes = (pa("M36,40 Q34,10 60,10 Q86,10 84,40 L90,62 L74,56 L74,34 L46,34 L46,56 L30,62 Z", "#ffd34d", 4) +
             "".join(f'<path d="M{x},14 L{x - (x - 60) * 0.2 + (6 if x > 60 else -6)},58" stroke="#3f8fd8" stroke-width="3.5"/>' for x in (44, 52, 68, 76)) +
             pa("M56,10 Q60,2 64,10 L62,16 L58,16 Z", "#3f8fd8", 2.5))
    collar = pa("M46,52 Q60,62 74,52 L74,58 Q60,68 46,58 Z", "#3f8fd8", 3) + "".join(ci(x, 58 + abs(x - 60) * -0.12 + 2, 1.8, "#ffd34d", 0) for x in (50, 55, 60, 65, 70))
    cetro = f'<path d="M94,92 L94,36" stroke="{OL}" stroke-width="8"/><path d="M94,92 L94,36" stroke="#ffd34d" stroke-width="4"/>' + f'<path d="M94,36 Q94,22 104,24 Q108,30 102,34" stroke="{OL}" stroke-width="8" fill="none"/>' + f'<path d="M94,36 Q94,22 104,24 Q108,30 102,34" stroke="#3f8fd8" stroke-width="4" fill="none"/>'
    write("criaturas/faraon.svg", wrap(VO, momia(nemes, "#ffd34d", "#d9c79c", collar + cetro)))

    # ---------- muñeco de nieve y yeti ----------
    nieve, nieve_s = "#f4fbff", "#cfe6f5"
    muneco = (sombra(22) + ci(60, 76, 18, nieve) + el(56, 72, 9, 6, nieve_s, 0) + ci(60, 50, 14, nieve) + ci(60, 30, 11, nieve) +
              ci(60, 46, 2, OL, 0) + ci(60, 54, 2, OL, 0) + ci(60, 74, 2.2, OL, 0) +
              ci(56, 28, 2, OL, 0) + ci(65, 28, 2, OL, 0) + f'<path d="M52,23 L58,25 M68,23 L62,25" stroke="{OL}" stroke-width="2.5"/>' +
              pa("M61,31 L74,34 L61,35 Z", "#ff8a3d", 2) +
              f'<path d="M47,48 L32,40 L28,32 M32,40 L26,42 M73,48 L88,42" stroke="{OL}" stroke-width="5"/><path d="M47,48 L32,40 L28,32 M32,40 L26,42 M73,48 L88,42" stroke="#7a4a25" stroke-width="2.5"/>' +
              ci(92, 40, 7, nieve, 3) + pa("M50,20 L70,20 L68,6 L52,6 Z", "#3a3a4a", 3) + f'<rect x="46" y="18" width="28" height="4" rx="2" fill="#3a3a4a" stroke="{OL}" stroke-width="2.5"/>' +
              f'<path d="M51,40 Q60,44 69,40" stroke="#e2483d" stroke-width="5" fill="none"/>')
    write("criaturas/muneco-nieve.svg", wrap(VO, muneco))
    pelo, pelo_s = "#eef4f8", "#c8d6e2"
    mechon = lambda x, y, r=7: ci(x, y, r, pelo, 3)
    yeti = (sombra(30) + el(48, 88, 10, 6, pelo_s, 3) + el(72, 88, 10, 6, pelo_s, 3) +
            pa("M30,86 Q26,46 44,36 Q60,30 76,36 Q94,46 90,86 Z", pelo, SW) + "".join(mechon(x, y) for x, y in ((34, 60), (86, 60), (40, 80), (80, 80), (60, 84))) +
            pa("M30,48 Q14,58 18,82 L28,84 Q28,66 38,58 Z", pelo, 4) + pa("M90,48 Q106,58 102,82 L92,84 Q92,66 82,58 Z", pelo, 4) +
            "".join(pa(f"M{x},84 l3,6 l3,-6", "#cfd6de", 2) for x in (17, 23, 95, 101)) +
            pa("M46,40 Q46,26 60,26 Q74,26 74,40 Q74,54 60,54 Q46,54 46,40 Z", "#7fa8c8", 4) +
            ci(54, 38, 3, OL, 0) + ci(66, 38, 3, OL, 0) + ci(54, 37, 1, "#fff", 0) + ci(66, 37, 1, "#fff", 0) + f'<path d="M50,33 L57,35 M70,33 L63,35" stroke="{OL}" stroke-width="3"/>' +
            pa("M52,46 Q60,52 68,46 L66,50 Q60,54 54,50 Z", "#fff", 2.5) + mechon(50, 24, 6) + mechon(60, 22, 6) + mechon(70, 24, 6) +
            pa("M44,26 L40,14 L50,22 Z", "#cfd6de", 2.5) + pa("M76,26 L80,14 L70,22 Z", "#cfd6de", 2.5))
    write("criaturas/yeti.svg", wrap(VO, yeti))

    # ---------- demonio de fuego y dragón de ceniza ----------
    def llamita(x, y, s=1.0, c1="#ffb020", c2="#ff5a2a"):
        return pa(f"M{x},{y} q{-6 * s},{-10 * s} {0},{-20 * s} q{2 * s},{8 * s} {7 * s},{9 * s} q{3 * s},{6 * s} {-7 * s},{11 * s} Z", c1, 2.5) + pa(f"M{x},{y - 3 * s} q{-3 * s},{-5 * s} {0},{-11 * s} q{3 * s},{6 * s} {0},{11 * s} Z", c2, 0)
    demonio = (sombra(18) + f'<path d="M80,74 Q98,70 100,54" stroke="{OL}" stroke-width="7" fill="none"/>' + f'<path d="M80,74 Q98,70 100,54" stroke="#c0392b" stroke-width="3.5" fill="none"/>' + llamita(100, 54, 0.8) +
               pa("M36,52 Q22,40 26,30 Q36,40 46,46 Z", "#7a1f1f", 3) + pa("M84,52 Q98,40 94,30 Q84,40 74,46 Z", "#7a1f1f", 3) +
               f'<rect x="50" y="76" width="8" height="14" rx="3" fill="#c0392b" stroke="{OL}" stroke-width="3"/><rect x="62" y="76" width="8" height="14" rx="3" fill="#c0392b" stroke="{OL}" stroke-width="3"/>' +
               el(60, 66, 16, 14, "#e2483d", SW2) + el(60, 68, 8, 7, "#ff8a3d", 0) + ci(60, 40, 18, "#e2483d") +
               pa("M46,28 L40,12 L52,24 Z", "#ffd34d", 3) + pa("M74,28 L80,12 L68,24 Z", "#ffd34d", 3) +
               ojos_brillo(53, 67, 40, "#ffd34d", 2.6) + f'<path d="M47,33 L56,37 M73,33 L64,37" stroke="{OL}" stroke-width="3"/>' +
               pa("M52,48 Q60,54 68,48 L64,51 L60,48 L56,51 Z", "#fff", 2) + ci(42, 70, 5, "#e2483d", 3) + ci(78, 70, 5, "#e2483d", 3))
    write("criaturas/demonio-fuego.svg", wrap(VO, demonio))
    cuerpo_d, panza_d = "#5a5560", "#ff9a3d"
    dragon = (el(60, 94, 34, 4.5, "#000", 0, 'opacity=".2"') +
              pa("M26,74 Q4,76 2,60 Q10,70 22,64 Z", cuerpo_d, 4) + pa("M2,60 L-2,52 L8,58 Z", "#ff5a2a", 2) +
              pa("M40,40 Q14,10 4,24 Q18,26 16,40 Q26,36 30,48 Z", "#3d3944", 4) + pa("M76,40 Q102,8 116,22 Q102,26 104,40 Q94,36 90,48 Z", "#3d3944", 4) +
              f'<path d="M40,40 L14,20 M76,40 L104,18" stroke="{OL}" stroke-width="2"/>' +
              el(46, 88, 9, 6, cuerpo_d, 3) + el(74, 88, 9, 6, cuerpo_d, 3) +
              pa("M28,86 Q22,52 44,44 L76,44 Q98,52 92,86 Z", cuerpo_d, SW) + pa("M46,52 Q60,48 74,52 L72,84 Q60,88 48,84 Z", panza_d, 3) +
              "".join(f'<path d="M50,{y} L70,{y}" stroke="#c96a20" stroke-width="2"/>' for y in (60, 68, 76)) +
              pa("M48,46 Q44,26 54,16 L66,16 Q76,26 72,46 Z", cuerpo_d, SW) +
              pa("M50,20 Q46,6 56,2 Q54,10 58,14 Z", "#3d3944", 3) + pa("M70,20 Q74,6 64,2 Q66,10 62,14 Z", "#3d3944", 3) +
              pa("M52,10 L48,0 L56,8 Z", "#e8e0d0", 2) + pa("M68,10 L72,0 L64,8 Z", "#e8e0d0", 2) +
              ojos_brillo(54, 66, 24, "#ff5a2a", 2.8) + f'<path d="M48,19 L57,22 M72,19 L63,22" stroke="{OL}" stroke-width="3"/>' +
              el(60, 36, 9, 6, "#6a6470", 3) + ci(57, 35, 1.5, OL, 0) + ci(63, 35, 1.5, OL, 0) + pa("M54,40 L57,44 L60,40 L63,44 L66,40", "#fff", 1.5) +
              "".join(pa(f"M{x},{y} l4,-7 l4,7 Z", "#ff5a2a", 2) for x, y in ((52, 48), (58, 46), (64, 48))))
    write("criaturas/dragon-ceniza.svg", wrap(VO, dragon))

    # ---------- capitán fantasma ----------
    fantasma, fantasma_s = "#8ff0e0", "#5fd0c0"
    capitan = (el(60, 94, 22, 4, "#5fd0c0", 0, 'opacity=".25"') +
               pa("M36,88 Q32,50 44,40 Q60,30 76,40 Q88,50 84,88 Q78,82 72,90 Q66,82 60,90 Q54,82 48,90 Q42,82 36,88 Z", fantasma, SW2, 'opacity=".92"') +
               pa("M44,46 L76,46 L74,70 L46,70 Z", "#3a3a5a", 3, 'opacity=".85"') + "".join(ci(60, y, 2, "#ffd34d", 1) for y in (52, 58, 64)) +
               ci(60, 34, 17, fantasma, SW, 'opacity=".95"') + ojos_brillo(53, 67, 34, "#ffffff", 3) + el(53, 34, 4.5, 5, OL, 0, 'opacity=".5"') + el(67, 34, 4.5, 5, OL, 0, 'opacity=".5"') +
               pa("M48,44 Q60,56 72,44 Q66,60 60,62 Q54,60 48,44 Z", "#e8eef0", 2.5) +
               pa("M30,24 Q60,4 90,24 Q78,18 60,20 Q42,18 30,24 Z", "#2b2b40", 4) + pa("M40,22 Q60,-2 80,22 Z", "#2b2b40", 4) + ci(60, 12, 4, "#f4efe6", 1.5) +
               f'<path d="M58,11 L62,13 M62,11 L58,13" stroke="{OL}" stroke-width="1.5"/>' +
               pa("M80,64 L104,30 L108,34 L86,68 Z", "#d9dee6", 3) + '<path d="M78,60 Q86,66 90,72" stroke="#ffd34d" stroke-width="4" fill="none"/>')
    write("criaturas/capitan-pirata.svg", wrap(VO, capitan))

    # ---------- piezas: castillo ----------
    def muro(arriba, frente, lineas, almenas=""):
        return wrap(VMURO, almenas + f'<rect x="2" y="4" width="36" height="22" rx="3" fill="{arriba}" stroke="{OL}" stroke-width="3"/>' +
                    f'<rect x="2" y="24" width="36" height="28" rx="3" fill="{frente}" stroke="{OL}" stroke-width="3"/>' + lineas)
    almenas = lambda c: "".join(f'<rect x="{x}" y="0" width="8" height="10" rx="1.5" fill="{c}" stroke="{OL}" stroke-width="2.5"/>' for x in (3, 16, 29))
    write("objetos/muro-castillo.svg", muro("#b8c0cc", "#8d96a3", '<path d="M4,15 L36,15 M14,6 L14,15 M26,15 L26,24 M4,38 L36,38 M12,26 L12,38 M26,26 L26,38 M18,38 L18,50" stroke="#6f7682" stroke-width="2"/>', almenas("#c8cfd9")))
    write("objetos/muro-hielo.svg", muro("#e6f6ff", "#b5dcf2", '<path d="M8,30 L14,40 L11,48 M26,28 L22,38 L30,46" stroke="#8cc4e4" stroke-width="2" fill="none"/><path d="M6,8 L16,8" stroke="#fff" stroke-width="2.5"/>', almenas("#f4fbff")))
    def torre(c1, c2, techo, bandera):
        return wrap(VCOLUMNA, el(20, 76, 17, 3.5, "#000", 0, 'opacity=".18"') + f'<rect x="4" y="22" width="32" height="54" rx="4" fill="{c2}" stroke="{OL}" stroke-width="3"/>' +
                    "".join(f'<rect x="{x}" y="12" width="7" height="12" rx="1.5" fill="{c1}" stroke="{OL}" stroke-width="2.5"/>' for x in (3, 12, 21, 30)) +
                    f'<rect x="4" y="20" width="32" height="8" fill="{c1}" stroke="{OL}" stroke-width="2.5"/><rect x="16" y="40" width="8" height="12" rx="4" fill="#2b1d2e"/>' +
                    f'<path d="M6,36 L34,36 M6,58 L34,58 M14,58 L14,76 M26,58 L26,76" stroke="{techo}" stroke-width="1.8"/>' +
                    f'<path d="M20,12 L20,-2" stroke="{OL}" stroke-width="2.5"/>' + pa("M20,-2 L34,2 L20,7 Z", bandera, 2))
    write("objetos/torre-castillo.svg", torre("#c8cfd9", "#9aa3ae", "#6f7682", "#e2483d"))
    write("objetos/torre-hielo.svg", wrap(VCOLUMNA, el(20, 76, 17, 3.5, "#000", 0, 'opacity=".18"') + pa("M6,76 L10,24 L20,4 L30,24 L34,76 Z", "#cdeeff", 3) +
          pa("M20,4 L24,30 L20,76 L16,30 Z", "#f4fbff", 0) + pa("M2,40 L8,30 L10,52 Z", "#e6f6ff", 2.5) + pa("M38,46 L32,34 L30,58 Z", "#e6f6ff", 2.5) +
          '<path d="M14,40 L18,52 M24,58 L27,66" stroke="#8cc4e4" stroke-width="2"/>'))
    write("objetos/estandarte.svg", wrap(VCOLUMNA, el(20, 76, 10, 2.5, "#000", 0, 'opacity=".18"') + f'<path d="M20,76 L20,4" stroke="{OL}" stroke-width="6"/><path d="M20,76 L20,4" stroke="#8a5a34" stroke-width="2.5"/>' +
          ci(20, 4, 3.5, "#ffd34d", 2) + pa("M8,10 L32,10 L32,46 L20,40 L8,46 Z", "#5b2a86", 3) + star(20, 24, 6, "#ffd34d", 1.5, 5, .45)))
    trono = (el(32, 60, 22, 4, "#000", 0, 'opacity=".2"') + pa("M14,58 L14,10 Q32,0 50,10 L50,58 Z", "#5b2a86", 3.5) + pa("M18,56 L18,14 Q32,6 46,14 L46,56 Z", "#8a4fd0", 0) +
             pa("M10,58 L10,36 L54,36 L54,58 Z", "#ffd34d", 3.5) + pa("M14,40 L50,40 L50,48 L14,48 Z", "#c0392b", 2) + ci(32, 10, 4, "#ffd34d", 2))
    write("objetos/trono.svg", wrap(VCOFRE, trono))
    write("objetos/trono-hielo.svg", wrap(VCOFRE, trono.replace("#5b2a86", "#8cc4e4").replace("#8a4fd0", "#cdeeff").replace("#ffd34d", "#f4fbff").replace("#c0392b", "#5fa8d6")))
    def piso(base, lineas):
        return wrap("0 0 40 40", f'<rect x="0" y="0" width="40" height="40" fill="{base}"/>' + lineas)
    write("objetos/alfombra.svg", piso("#b0302a", '<rect x="0" y="0" width="5" height="40" fill="#ffd34d"/><rect x="35" y="0" width="5" height="40" fill="#ffd34d"/><path d="M20,8 L26,20 L20,32 L14,20 Z" fill="#8a2020"/>'))
    write("objetos/piso-arenisca.svg", piso("#e6c98a", '<path d="M0,20 L40,20 M20,0 L20,20 M10,20 L10,40 M30,20 L30,40" stroke="#c9a86a" stroke-width="2"/>'))
    write("objetos/piso-hielo.svg", piso("#d8f0fb", '<path d="M4,6 L14,6 M24,26 L36,26 M8,30 L12,34" stroke="#fff" stroke-width="2.5"/><path d="M0,0 L40,40" stroke="#bfe3f5" stroke-width="1.5"/>'))
    write("objetos/piso-obsidiana.svg", piso("#2f2a36", '<path d="M0,20 L40,20 M20,0 L20,40" stroke="#1d1a22" stroke-width="2.5"/><path d="M6,8 L12,14 L10,18 M28,26 L33,32" stroke="#ff7a2a" stroke-width="1.8" fill="none"/>'))
    # círculo mágico: 5 × 5 casillas planas (se camina encima), anillos con runas que brillan
    runas = "".join(f'<path d="M{100 + 72 * math.cos(a) - 5},{100 + 72 * math.sin(a) - 6} l5,12 l5,-12 M{100 + 72 * math.cos(a) - 4},{100 + 72 * math.sin(a)} l8,0" stroke="#e2c6ff" stroke-width="2.5" fill="none"/>'
                    for a in [k * math.pi / 6 for k in range(12)])
    estrella6 = "".join(f'<path d="M{100 + 52 * math.cos(a)},{100 + 52 * math.sin(a)} L{100 + 52 * math.cos(a + 2 * math.pi / 3)},{100 + 52 * math.sin(a + 2 * math.pi / 3)} L{100 + 52 * math.cos(a + 4 * math.pi / 3)},{100 + 52 * math.sin(a + 4 * math.pi / 3)} Z" fill="none" stroke="#c58cff" stroke-width="3"/>' for a in (-math.pi / 2, math.pi / 2))
    write("objetos/circulo-magico.svg", wrap("0 0 200 200", '<circle cx="100" cy="100" r="92" fill="#2b1d40" opacity=".55"/>' +
          '<circle cx="100" cy="100" r="88" fill="none" stroke="#c58cff" stroke-width="4"/><circle cx="100" cy="100" r="60" fill="none" stroke="#c58cff" stroke-width="3"/>' +
          runas + estrella6 + '<circle cx="100" cy="100" r="14" fill="#c58cff" opacity=".5"/><circle cx="100" cy="100" r="7" fill="#f4e6ff"/>'))
    brasero = (el(32, 60, 14, 3, "#000", 0, 'opacity=".2"') + f'<path d="M22,58 L28,40 M42,58 L36,40 M32,58 L32,40" stroke="{OL}" stroke-width="5"/><path d="M22,58 L28,40 M42,58 L36,40 M32,58 L32,40" stroke="#5a5560" stroke-width="2.5"/>' +
               pa("M16,30 L48,30 Q46,44 32,44 Q18,44 16,30 Z", "#5a5560", 3.5) + llamita(32, 30, 1.1) + llamita(25, 31, 0.7) + llamita(39, 31, 0.7))
    write("objetos/brasero.svg", wrap(VCOFRE, brasero))

    # ---------- pirámide (7 × 4 casillas) ----------
    VPIRAMIDE = "0 0 280 230"   # base en y=226
    piramide = (el(140, 222, 140, 8, "#000", 0, 'opacity=".18"') + pa("M4,224 L140,14 L276,224 Z", "#e6c98a", 4) + pa("M140,14 L276,224 L200,224 Z", "#c9a86a", 0) +
                "".join(f'<path d="M{140 - k * 13},{14 + k * 21} L{140 + k * 13},{14 + k * 21}" stroke="#b8965a" stroke-width="2.5"/>' for k in range(1, 10)) +
                pa("M118,224 L118,182 Q140,164 162,182 L162,224 Z", "#2b1d2e", 3) + pa("M128,40 L140,14 L152,40 Z", "#ffd34d", 3) +
                "".join(pa(f"M{x},{y} l8,0 l-4,-8 Z", "#a07a40", 0) for x, y in ((100, 160), (170, 150), (126, 120), (150, 100))))
    write("objetos/piramide.svg", wrap(VPIRAMIDE, piramide))
    write("objetos/obelisco.svg", wrap(VCOLUMNA, el(20, 76, 12, 3, "#000", 0, 'opacity=".18"') + pa("M10,76 L14,14 L20,4 L26,14 L30,76 Z", "#e6c98a", 3) + pa("M20,4 L26,14 L30,76 L22,76 Z", "#c9a86a", 0) +
          pa("M14,14 L20,4 L26,14 Z", "#ffd34d", 2.5) + "".join(f'<path d="M16,{y} L24,{y}" stroke="#a07a40" stroke-width="2"/>' for y in (26, 34, 42, 50, 58)) + ci(20, 64, 2.5, "#3f8fd8", 1.5)))
    write("objetos/jarron.svg", wrap(VCOFRE, el(32, 60, 12, 3, "#000", 0, 'opacity=".2"') + pa("M24,22 L40,22 L38,28 Q50,40 42,58 L22,58 Q14,40 26,28 Z", "#c96a3a", 3.5) +
          f'<path d="M20,40 L44,40" stroke="#3f2a1e" stroke-width="3"/>' + "".join(ci(x, 46, 1.8, "#ffd34d", 0) for x in (26, 32, 38))))
    write("objetos/sarcofago.svg", wrap(VCOFRE, el(32, 60, 22, 4, "#000", 0, 'opacity=".2"') + pa("M14,58 L12,26 Q12,8 32,6 Q52,8 52,26 L50,58 Z", "#ffd34d", 3.5) +
          pa("M20,20 Q32,10 44,20 L42,34 Q32,40 22,34 Z", "#3f8fd8", 2.5) + ci(27, 25, 2, OL, 0) + ci(37, 25, 2, OL, 0) +
          "".join(f'<path d="M18,{y} L46,{y}" stroke="#c9a12e" stroke-width="2"/>' for y in (40, 46, 52))))

    # ---------- templo de lava ----------
    col = leer("objetos/columna.svg")
    write("objetos/columna-obsidiana.svg", col.replace("#c3c7cd", "#3d3944").replace("#d5d8dd", "#4a4552").replace("#a9adb4", "#ff7a2a").replace("#6b8a3a", "#ff5a2a"))
    write("objetos/altar-fuego.svg", wrap(VCOFRE, el(32, 60, 22, 4, "#000", 0, 'opacity=".2"') + pa("M10,58 L14,36 L50,36 L54,58 Z", "#3d3944", 3.5) + pa("M10,36 L54,36 L50,30 L14,30 Z", "#5a5560", 3) +
          '<path d="M20,44 L26,50 L24,56 M40,42 L36,50" stroke="#ff7a2a" stroke-width="2" fill="none"/>' + llamita(32, 30, 1.5) + llamita(22, 31, 0.9) + llamita(42, 31, 0.9)))

    # ---------- campamento ----------
    VTIENDA = "0 0 80 90"   # 2 × 2 casillas, base en y=86
    write("objetos/tienda.svg", wrap(VTIENDA, el(40, 84, 38, 5, "#000", 0, 'opacity=".2"') + pa("M4,84 L40,14 L76,84 Z", "#d9c79c", 4) +
          "".join(pa(f"M{40 + (x0 - 40) * 1},{84} L40,14 L{40 + (x0 - 40) + 10},{84} Z", "#b0302a", 0) for x0 in (12, 32, 52)) +
          pa("M30,84 L40,52 L50,84 Z", "#3a2418", 3) + f'<path d="M40,14 L40,4 M40,14 L4,84 M40,14 L76,84" stroke="{OL}" stroke-width="3"/>' + pa("M40,4 L52,8 L40,12 Z", "#e2483d", 2)))
    write("objetos/empalizada.svg", wrap(VMURO, el(20, 52, 18, 3, "#000", 0, 'opacity=".15"') +
          "".join(pa(f"M{x},52 L{x},12 L{x + 5},4 L{x + 10},12 L{x + 10},52 Z", "#9a6a3c", 3) for x in (2, 15, 28)) + '<path d="M2,30 L38,30" stroke="#5a3a28" stroke-width="3"/>'))
    VCARRETA = "0 0 80 56"   # 2 × 1 casillas, base en y=52
    write("objetos/carreta.svg", wrap(VCARRETA, el(40, 52, 36, 4, "#000", 0, 'opacity=".2"') + pa("M8,40 L72,40 L72,24 L8,24 Z", "#8a5a34", 3.5) + pa("M10,24 Q40,-2 70,24 Z", "#e8dcc0", 3.5) +
          f'<path d="M24,24 Q40,6 56,24" stroke="#c9b88f" stroke-width="2" fill="none"/>' + ci(20, 44, 9, "#6b4f3d", 3.5) + ci(60, 44, 9, "#6b4f3d", 3.5) + ci(20, 44, 2.5, OL, 0) + ci(60, 44, 2.5, OL, 0) +
          f'<path d="M72,36 L80,40" stroke="{OL}" stroke-width="4"/>'))

    # ---------- barco fantasma ----------
    tablas = lambda base: (f'<rect x="0" y="0" width="40" height="40" fill="{base}"/>' + "".join(f'<path d="M0,{y} L40,{y}" stroke="#4a3a40" stroke-width="2"/>' for y in (10, 20, 30)) +
                           '<path d="M14,0 L14,10 M30,10 L30,20 M8,20 L8,30 M24,30 L24,40" stroke="#4a3a40" stroke-width="1.5"/>')
    write("objetos/cubierta.svg", wrap("0 0 40 40", tablas("#6e5a5a")))
    write("objetos/cubierta-borde.svg", wrap("0 0 40 40", tablas("#6e5a5a").replace('height="40"', 'height="22"', 1) + f'<rect x="0" y="22" width="40" height="18" fill="#3d3038"/><path d="M0,22 L40,22" stroke="{OL}" stroke-width="3"/><path d="M0,31 L40,31" stroke="#2b2228" stroke-width="2"/>'))
    base_tablas = ('<rect x="0" y="0" width="64" height="64" fill="#6e5a5a"/>' + "".join(f'<path d="M0,{y} L64,{y}" stroke="#4a3a40" stroke-width="2.5"/>' for y in (16, 32, 48)) +
                   '<path d="M22,0 L22,16 M48,16 L48,32 M12,32 L12,48 M38,48 L38,64" stroke="#4a3a40" stroke-width="2"/>')
    VMASTIL = "0 0 120 200"   # 1 casilla de ancho (las velas sobresalen), base en y=200
    vela = lambda y, w: pa(f"M{60 - w},{y} Q60,{y - 6} {60 + w},{y} L{60 + w - 4},{y + 34} Q60,{y + 40} {60 - w + 4},{y + 34} Z", "#d8d2c8", 3.5, 'opacity=".95"') + "".join(f'<path d="M{x},{y + 4} L{x + 2},{y + 30}" stroke="#a8a090" stroke-width="2"/>' for x in (60 - w // 2, 60 + w // 3))
    write("objetos/mastil.svg", wrap(VMASTIL, f'<rect x="40" y="160" width="40" height="40" fill="#6e5a5a"/><path d="M40,170 L80,170 M40,180 L80,180 M40,190 L80,190" stroke="#4a3a40" stroke-width="2"/>' +
          f'<path d="M60,190 L60,8" stroke="{OL}" stroke-width="9"/><path d="M60,190 L60,8" stroke="#6b4f3d" stroke-width="5"/>' + vela(40, 46) + vela(104, 54) +
          pa("M60,8 L80,14 L60,20 Z", "#2b2b40", 2.5) + ci(70, 14, 2.5, "#f4efe6", 0) + f'<path d="M22,140 L98,140" stroke="{OL}" stroke-width="5"/>'))
    write("objetos/timon.svg", wrap(VCOFRE, base_tablas + f'<path d="M32,60 L32,40" stroke="{OL}" stroke-width="6"/>' + f'<circle cx="32" cy="28" r="13" fill="none" stroke="{OL}" stroke-width="9"/><circle cx="32" cy="28" r="13" fill="none" stroke="#8a5a34" stroke-width="5"/>' +
          "".join(f'<path d="M{32 + 17 * math.cos(a)},{28 + 17 * math.sin(a)} L{32 - 17 * math.cos(a)},{28 - 17 * math.sin(a)}" stroke="#8a5a34" stroke-width="3.5"/>' for a in (0, math.pi / 4, math.pi / 2, 3 * math.pi / 4)) + ci(32, 28, 4, "#ffd34d", 2)))
    write("objetos/canon.svg", wrap(VCOFRE, base_tablas + pa("M14,44 L48,36 Q54,36 54,42 Q54,48 48,48 L14,52 Z", "#3a3a4a", 3.5) + ci(54, 42, 4, OL, 0) + ci(22, 54, 7, "#6b4f3d", 3) + ci(40, 54, 7, "#6b4f3d", 3)))
    write("objetos/cofre-pirata.svg", wrap(VCOFRE, base_tablas + dibujo_cofre_viejo(False).replace("#8d7a68", "#6b4f3d").replace("#a08c78", "#8a5a34") + star(32, 22, 4, "#ffd34d", 1.5, 5, .45)))

    # ---------- torre del mago (3 × 3 casillas) ----------
    VTORRE = "0 0 120 240"   # base en y=236
    torre_m = (el(60, 232, 54, 7, "#000", 0, 'opacity=".2"') + pa("M22,234 L28,80 L92,80 L98,234 Z", "#4a4458", 4) + pa("M60,80 L92,80 L98,234 L60,234 Z", "#3d3849", 0) +
               "".join(f'<path d="M{24 + (y - 80) * -0.04},{y} L{96 - (y - 80) * -0.04},{y}" stroke="#2f2a3a" stroke-width="2.5"/>' for y in (110, 140, 170, 200)) +
               pa("M48,234 L48,200 Q60,186 72,200 L72,234 Z", "#2b1d2e", 3) + "".join(pa(f"M{x},{y} l0,-14 q6,-8 12,0 l0,14 Z", "#c58cff", 2.5) for x, y in ((40, 128), (68, 158), (44, 184))) +
               pa("M18,82 L60,-2 L102,82 Z", "#2b1d40", 4) + pa("M60,-2 L102,82 L72,82 Z", "#3a2050", 0) + star(60, 26, 6, "#ffd34d", 2, 5, .45) +
               "".join(star(x, y, 3, "#ffd34d", 1, 4, .4) for x, y in ((42, 60), (78, 52))) + ci(60, -2, 5, "#c58cff", 2.5))
    write("objetos/torre-mago.svg", wrap(VTORRE, torre_m))
    write("objetos/cristal-flotante.svg", wrap(VCOLUMNA, el(20, 76, 10, 2.5, "#000", 0, 'opacity=".2"') + pa("M10,76 L12,66 L28,66 L30,76 Z", "#4a4458", 3) +
          pa("M20,18 L30,36 L20,58 L10,36 Z", "#c58cff", 3) + pa("M20,18 L24,36 L20,58 Z", "#e2c6ff", 0) + ci(20, 38, 18, "#c58cff", 0, 'opacity=".18"')))

    # ---------- armas de los jefes (íconos) ----------
    def hoja(c1, c2, empu):
        return (pa("M14,50 L44,12 L52,12 L52,20 L22,56 Z", c1, 3.5) + pa("M18,50 L46,16 L48,18 L20,52 Z", c2, 0) +
                pa("M10,44 L22,56 L18,60 L6,48 Z", empu, 3) + f'<path d="M12,52 L4,60" stroke="{OL}" stroke-width="7"/><path d="M12,52 L4,60" stroke="#6b4f3d" stroke-width="3.5"/>')
    write("items/espada-real.svg", wrap(VI, hoja("#d9dee6", "#fff", "#ffd34d") + ci(5, 59, 3.5, "#c0392b", 2)))
    write("items/sable-pirata.svg", wrap(VI, pa("M16,50 Q30,40 50,10 Q46,30 22,56 Z", "#d9dee6", 3.5) + pa("M10,44 Q16,54 24,58 L20,62 Q10,56 6,48 Z", "#ffd34d", 3) +
          f'<path d="M12,52 L4,60" stroke="{OL}" stroke-width="7"/><path d="M12,52 L4,60" stroke="#3a3a5a" stroke-width="3.5"/>'))
    write("items/daga-bandido.svg", wrap(VI, pa("M24,42 L46,14 L50,18 L28,46 Z", "#cfd6de", 3.5) + pa("M18,38 L30,50 L26,54 L14,42 Z", "#c0392b", 3) +
          f'<path d="M20,46 L10,56" stroke="{OL}" stroke-width="7"/><path d="M20,46 L10,56" stroke="#5a3a28" stroke-width="3.5"/>'))
    write("items/cetro-sol.svg", wrap(VI, f'<path d="M14,58 L44,20" stroke="{OL}" stroke-width="8"/><path d="M14,58 L44,20" stroke="#ffd34d" stroke-width="4"/>' +
          ci(46, 17, 10, "#ffd34d", 3.5) + ci(46, 17, 5, "#3f8fd8", 2) + "".join(f'<path d="M{46 + 13 * math.cos(a)},{17 + 13 * math.sin(a)} L{46 + 17 * math.cos(a)},{17 + 17 * math.sin(a)}" stroke="#ffd34d" stroke-width="3"/>' for a in [k * math.pi / 4 for k in range(8)])))
    write("items/hacha-hielo.svg", wrap(VI, f'<path d="M14,58 L40,14" stroke="{OL}" stroke-width="8"/><path d="M14,58 L40,14" stroke="#8a5a34" stroke-width="4"/>' +
          pa("M34,14 Q52,6 58,22 Q48,20 40,32 Z", "#cdeeff", 3.5) + pa("M38,16 Q50,12 54,20 Q46,20 41,27 Z", "#f4fbff", 0)))
    write("items/colmillo-dragon.svg", wrap(VI, pa("M12,56 Q16,30 48,8 Q38,30 22,58 Z", "#f4efe6", 3.5) + pa("M18,52 Q22,34 42,16 Q34,32 24,54 Z", "#fff", 0) +
          pa("M8,50 L24,60 L20,64 L4,54 Z", "#5a5560", 3) + "".join(ci(x, y, 1.8, "#ff5a2a", 0) for x, y in ((12, 53), (18, 57)))))
    write("items/baculo-oscuro.svg", wrap(VI, f'<path d="M12,60 L42,18" stroke="{OL}" stroke-width="8"/><path d="M12,60 L42,18" stroke="#5a3a28" stroke-width="4"/>' +
          ci(46, 14, 9, "#c58cff", 3.5) + ci(46, 14, 14, "#c58cff", 0, 'opacity=".25"') + ci(43, 11, 2.5, "#fff", 0)))


def pociones_y_antorchas():
    """Antorcha para colocar, mesa de pociones y poción de regeneración."""
    leer = lambda rel: open(os.path.join(OUT, rel)).read()
    def llama(x, y, s=1.0):
        return (pa(f"M{x},{y} q{-7 * s},{-10 * s} {0},{-22 * s} q{3 * s},{9 * s} {8 * s},{10 * s} q{3 * s},{7 * s} {-8 * s},{12 * s} Z", "#ffb020", 2.5) +
                pa(f"M{x},{y - 3 * s} q{-3 * s},{-6 * s} {0},{-12 * s} q{3 * s},{6 * s} {0},{12 * s} Z", "#ff5a2a", 0))
    antorcha = (el(32, 60, 7, 2, "#000", 0, 'opacity=".2"') + pa("M29,60 L27,30 L37,30 L35,60 Z", "#8a5a34", 3) + pa("M26,30 L38,30 L37,24 L27,24 Z", "#3a3a4a", 3) +
                ci(32, 16, 13, "#ffd34d", 0, 'opacity=".25"') + llama(32, 26, 1.0))
    write("objetos/antorcha.svg", wrap(VCOFRE, antorcha))
    # mesa de pociones: mesa de madera con un caldero burbujeante y frascos
    mesa = (el(32, 60, 26, 4, "#000", 0, 'opacity=".2"') + f'<rect x="8" y="40" width="6" height="18" rx="2" fill="#7a4a25" stroke="{OL}" stroke-width="3"/><rect x="50" y="40" width="6" height="18" rx="2" fill="#7a4a25" stroke="{OL}" stroke-width="3"/>' +
            f'<rect x="4" y="32" width="56" height="10" rx="3" fill="#a8693a" stroke="{OL}" stroke-width="3.5"/>' +
            pa("M20,32 Q18,16 32,16 Q46,16 44,32 Z", "#3a3a4a", 3.5) + el(32, 17, 12, 3.5, "#7be36b", 2.5) +
            "".join(ci(x, y, r, "#b6f59a", 1.5) for x, y, r in ((28, 12, 2.5), (35, 9, 2), (31, 5, 1.6))) +
            pa("M8,32 L8,24 L6,20 L14,20 L12,24 L12,32 Z", "#ff8fd1", 2.5) + pa("M50,32 L50,22 Q48,20 54,20 Q58,22 56,26 L56,32 Z", "#7fb8ff", 2.5))
    write("objetos/mesa-pociones.svg", wrap(VCOFRE, mesa))
    t = leer("objetos/mesa-pociones.svg")
    write("items/mesa-pociones.svg", f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><svg x="2" y="2" width="60" height="60" viewBox="{VCOFRE}">{t.split(">", 1)[1].rsplit("</svg>", 1)[0]}</svg></svg>')
    # poción de regeneración: rosa, con un corazón y destellos
    regen = leer("items/pocion.svg").replace("#ef4b5a", "#ff6fb5").replace("</g></svg>", "".join(ci(x, y, r, "#fff3b0", 1.2) for x, y, r in ((48, 26, 3), (14, 50, 2.4), (52, 52, 2))) + "</g></svg>")
    write("items/pocion-regeneracion.svg", regen)


def biomas_nuevos():
    """Selva, bosque encantado y montañas: árboles y plantas, bichos, ítems, linterna y cerca de bambú."""
    leer = lambda rel: open(os.path.join(OUT, rel)).read()
    sombra = lambda rx: f'<ellipse cx="60" cy="93" rx="{rx}" ry="7" fill="#000" opacity=".14"/>'
    pata = lambda x, y, c, h=12, w=7: f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="3" fill="{c}" stroke="{OL}" stroke-width="3"/>'
    ojo = lambda x, y, r=2.8: ci(x, y, r, OL, 0) + ci(x + 0.8, y - 0.8, r * 0.36, "#fff", 0)
    def alto(contenido, defs="", rx=58):   # árboles: mismo viewBox que el árbol de siempre
        d = f"<defs>{defs}</defs>" if defs else ""
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{VB}">{d}<g stroke-linejoin="round" stroke-linecap="round">'
                f'<ellipse cx="100" cy="209" rx="{rx}" ry="10" fill="#000" opacity=".16"/>' + contenido + '</g></svg>')

    # ---------- selva ----------
    tronco = pa("M90,118 C88,160 86,186 76,206 Q100,212 124,206 C114,186 112,160 110,118 Z", "#7a4f2e") + \
        pa("M80,204 C70,198 60,202 56,208 Q66,210 80,208 Z", "#7a4f2e", 4) + pa("M120,204 C130,198 140,202 144,208 Q134,210 120,208 Z", "#7a4f2e", 4)
    lianas = "".join(line_ol(d, "#3f9a45", 3) for d in ("M62,108 C60,128 66,144 60,162", "M140,106 C144,126 136,140 142,158", "M104,120 C102,136 108,146 104,158"))
    hojitas = "".join(el(x, y, 5, 3, "#5cbf55", 2.5, f'transform="rotate({g} {x} {y})"') for x, y, g in ((62, 132, -30), (61, 150, 30), (141, 128, 30), (140, 146, -30), (105, 142, -20)))
    platanos = "".join(pa(f"M{x},{y} C{x + 4},{y + 10} {x + 12},{y + 14} {x + 20},{y + 12} C{x + 14},{y + 8} {x + 8},{y + 4} {x + 6},{y - 4} Z", "#ffd34d", 3) for x, y in ((112, 112), (116, 118), (110, 122)))
    copa = canopy([(100, 58, 44), (56, 84, 36), (144, 84, 36), (78, 102, 32), (122, 102, 32), (100, 90, 40)], "#2f7f37", "#3f9a45")
    hojas = "".join(pa(f"M{x},{y} C{x + 10},{y - 14} {x + 26},{y - 14} {x + 34},{y - 6} C{x + 24},{y} {x + 12},{y + 2} {x},{y} Z", "#5cbf55", 3.5) for x, y in ((64, 52), (104, 40), (40, 80), (128, 76)))
    write("objetos/arbol-selva.svg", alto(tronco + lianas + hojitas + copa + hojas + platanos, rx=62))
    tallos = ""
    for x, top in ((44, 22), (60, 8), (77, 28)):
        tallos += f'<rect x="{x - 6}" y="{top}" width="12" height="{92 - top}" rx="5" fill="#9ccc4a" stroke="{OL}" stroke-width="4"/>'
        tallos += f'<path d="M{x - 2},{top + 5} L{x - 2},{88}" stroke="#c8ec7a" stroke-width="2.5"/>'
        tallos += "".join(f'<path d="M{x - 6},{y} L{x + 6},{y}" stroke="{OL}" stroke-width="3"/>' for y in range(top + 16, 90, 17))
    hojas_b = "".join(pa(d, "#5cbf55", 3) for d in ("M60,24 C70,14 84,12 92,16 C82,22 70,24 60,24 Z", "M44,36 C34,28 22,28 16,32 C26,38 36,40 44,36 Z", "M77,44 C88,38 100,40 106,46 C94,50 84,48 77,44 Z", "M60,52 C50,46 38,48 32,54 C42,58 52,58 60,52 Z"))
    write("objetos/bambu.svg", wrap(VO, sombra(28) + tallos + hojas_b))
    mata = "".join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{OL}" stroke="{OL}" stroke-width="8"/>' for x, y, r in ((60, 58, 24), (38, 70, 17), (82, 70, 17), (60, 76, 20)))
    mata += "".join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#2f7f37"/><circle cx="{x}" cy="{y - 3}" r="{r - 4}" fill="#3f9a45"/>' for x, y, r in ((60, 58, 24), (38, 70, 17), (82, 70, 17), (60, 76, 20)))
    vainas = "".join(el(x, y, 6, 9, c, 3, f'transform="rotate({g} {x} {y})"') + f'<path d="M{x},{y - 6} L{x},{y + 6}" stroke="#8a4a1e" stroke-width="1.8" transform="rotate({g} {x} {y})"/>'
                     for x, y, c, g in ((44, 66, "#e0892e", -15), (62, 54, "#c96a24", 10), (78, 70, "#e0892e", 20), (56, 78, "#ffb34d", -5)))
    write("objetos/arbusto-cacao.svg", wrap(VO, sombra(30) + mata + vainas))

    # ---------- bosque encantado ----------
    tronco_e = pa("M92,128 C98,150 84,172 82,206 Q100,212 120,206 C112,180 104,160 110,128 Z", "#6a4a8a") + \
        f'<path d="M96,150 C104,160 92,174 100,188" stroke="#4e3470" stroke-width="3" fill="none"/>'
    halo_e = '<circle cx="100" cy="88" r="92" fill="url(#luzEncantada)"/>'
    copa_e = canopy([(100, 66, 42), (60, 94, 32), (140, 94, 32), (100, 112, 38), (72, 70, 26), (128, 70, 26)], "#7d6ac6", "#b39ff0")
    brillo_e = "".join(f'<circle cx="{x}" cy="{y}" r="10" fill="#fff4b8" opacity=".35"/>' + ci(x, y, 5.5, "#fff4b8", 3) for x, y in ((74, 100), (126, 90), (108, 124), (88, 62), (60, 118)))
    chispas = sparkle(130, 50, 7, "#fff8ff") + sparkle(56, 70, 5, "#fff8ff") + sparkle(150, 120, 5, "#fff8ff")
    write("objetos/arbol-encantado.svg", alto(halo_e + tronco_e + copa_e + brillo_e + chispas, glow("luzEncantada", "#e9d8ff")))
    hongo = (sombra(26) + ci(60, 40, 44, "#d9c8ff", 0, 'opacity=".3"') +
             pa("M50,92 C52,74 52,60 49,48 L71,48 C68,60 68,74 70,92 Z", "#f6ecdc") +
             pa("M16,52 C16,22 40,8 60,8 C80,8 104,22 104,52 C92,60 28,60 16,52 Z", "#8f6fe0") +
             pa("M26,52 C40,58 80,58 94,52 C80,49 40,49 26,52 Z", "#f2e6ff", 3) +
             "".join(ci(x, y, r, "#e9fff6", 3) for x, y, r in ((38, 32, 6), (62, 20, 5), (84, 34, 7), (55, 42, 4))) +
             '<path d="M28,40 C30,28 40,18 52,15" stroke="#b9a6f2" stroke-width="3" fill="none"/>')
    write("objetos/hongo-gigante.svg", wrap(VO, hongo))
    def flor(x, y, r):
        petalos = "".join(el(x + math.cos(a) * r, y + math.sin(a) * r, r * 0.75, r * 0.5, "#eaf2ff", 2.5, f'transform="rotate({math.degrees(a):.0f} {x + math.cos(a) * r:.1f} {y + math.sin(a) * r:.1f})"')
                          for a in [i * 2 * math.pi / 5 - math.pi / 2 for i in range(5)])
        return petalos + ci(x, y, r * 0.55, "#fff2a8", 2.5)
    flores = (sombra(22) + ci(60, 52, 32, "#e8f2ff", 0, 'opacity=".4"') +
              "".join(line_ol(d, "#5daf6f", 3) for d in ("M60,92 C60,76 58,64 60,50", "M60,92 C56,80 46,72 40,64", "M60,92 C66,82 76,76 82,70")) +
              pa("M60,84 C50,80 46,74 48,70 C54,72 58,76 60,84 Z", "#5daf6f", 2.5) + flor(60, 46, 8) + flor(39, 62, 6.5) + flor(83, 66, 6.5) + sparkle(76, 40, 4, "#fff8ff"))
    write("objetos/flor-luna.svg", wrap(VO, flores))

    # ---------- montañas ----------
    capas = [(100, 30, 46, 70), (100, 62, 62, 96), (100, 96, 78, 132)]
    pino = ""
    for cx, top, ancho, base in capas:
        pino += pa(f"M{cx},{top} L{cx + ancho},{base} L{cx - ancho},{base} Z", "#2f7a4a", SW * 1.4)
        pino += pa(f"M{cx},{top + 8} L{cx + ancho - 10},{base - 4} L{cx + 4},{base - 4} Z", "#3f9a5a", 0)
    write("objetos/pino.svg", alto(pa("M90,130 L90,206 Q100,210 110,206 L110,130 Z", "#8b5a34") + pino, rx=50))

    # ---------- bichos ----------
    jag, jag2, man = "#f0a83a", "#ffe8b8", "#6b3f1a"
    manchas = "".join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="none" stroke="{man}" stroke-width="2.5"/>' for x, y, r in ((42, 64, 4), (54, 60, 3.5), (66, 64, 4), (48, 72, 3), (62, 72, 3), (74, 58, 3)))
    jaguar = ("".join(pata(x, 78, jag, 14) for x in (36, 48, 66, 78)) +
              f'<path d="M30,66 C16,64 10,54 14,44" stroke="{OL}" stroke-width="10" fill="none"/><path d="M30,66 C16,64 10,54 14,44" stroke="{jag}" stroke-width="6" fill="none"/>' +
              ci(14, 44, 2.5, man, 0) + el(56, 68, 28, 14, jag) + el(58, 75, 16, 5, jag2, 0) + manchas +
              ci(78, 42, 6.5, jag, SW2) + ci(98, 42, 6.5, jag, SW2) + ci(78, 42, 2.5, man, 0) + ci(98, 42, 2.5, man, 0) +
              ci(88, 54, 15, jag) + el(98, 60, 9, 6.5, jag2, SW2) + el(105, 57, 3, 2.2, OL, 0) +
              ci(90, 51, 3.2, "#ffd34d", 1.5) + ci(90.8, 51, 1.4, OL, 0) + ci(80, 58, 2, man, 0) + ci(84, 62, 1.6, man, 0) +
              f'<path d="M100,63 Q103,66 106,63" stroke="{OL}" stroke-width="2.2" fill="none"/><path d="M98,60 L112,58 M98,62 L112,63" stroke="{OL}" stroke-width="1.2"/>')
    write("criaturas/jaguar.svg", wrap(VO, jaguar))
    ver, ver2 = "#5cb85c", "#d9f07a"
    serpiente = (el(54, 82, 32, 10, ver) + f'<path d="M28,84 Q54,92 80,84" stroke="{ver2}" stroke-width="3" fill="none"/>' +
                 el(54, 73, 22, 8, ver) + f'<path d="M36,75 Q54,81 72,75" stroke="{ver2}" stroke-width="2.5" fill="none"/>' +
                 "".join(pa(f"M{x},{y - 3} L{x + 3},{y} L{x},{y + 3} L{x - 3},{y} Z", "#2f7f37", 0) for x, y in ((34, 80), (48, 78), (62, 79), (76, 80), (46, 70), (60, 69))) +
                 line_ol("M70,72 C84,66 86,52 82,44", ver, 9) +
                 '<path d="M96,44 L106,44 L110,40 M106,44 L110,48" stroke="#ff4d6d" stroke-width="2.2" fill="none"/>' +
                 el(86, 41, 12, 8.5, ver) + ojo(89, 38, 2.6) + ci(95, 44, 1, OL, 0))
    write("criaturas/serpiente.svg", wrap(VO, serpiente))
    caf, car = "#9a6a3a", "#f3d2a2"
    mono = (f'<path d="M46,80 C28,82 20,66 30,56 C36,50 44,56 38,62" stroke="{OL}" stroke-width="8" fill="none"/><path d="M46,80 C28,82 20,66 30,56 C36,50 44,56 38,62" stroke="{caf}" stroke-width="4" fill="none"/>' +
            el(52, 89, 8, 4.5, caf, 3) + el(70, 89, 8, 4.5, caf, 3) +
            el(61, 72, 18, 16, caf) + el(63, 76, 10, 10, car, 0) +
            line_ol("M46,66 L38,78", caf, 5) + ci(37, 80, 5, car, 3) + line_ol("M76,66 L86,76", caf, 5) + ci(87, 77, 5, car, 3) +
            ci(46, 40, 7, car, SW2) + ci(80, 40, 7, car, SW2) + ci(63, 42, 17, caf) + el(66, 46, 12, 10, car, SW2) +
            ojo(60, 42) + ojo(72, 42) + f'<path d="M62,52 Q66,55 70,52" stroke="{OL}" stroke-width="2.2" fill="none"/>' +
            el(55, 49, 3.5, 2, "#ff8fa3", 0, 'opacity=".6"') + el(77, 49, 3.5, 2, "#ff8fa3", 0, 'opacity=".6"'))
    write("criaturas/mono.svg", wrap(VO, mono))
    neg = "#33333f"
    tucan = (f'<path d="M66,84 L66,92 M58,84 L58,92" stroke="{OL}" stroke-width="3"/>' +
             pa("M40,70 L26,64 L30,76 Z", neg, SW2) + el(60, 70, 19, 14, neg) + el(68, 72, 8, 10, "#fff6d8", 0) +
             ci(76, 58, 11, neg) + el(79, 58, 6, 6.5, "#fff6d8", 0) + ci(80, 56, 4, "#7fd0ff", 0) + ojo(80, 56, 2.4) +
             pa("M85,53 C100,48 112,53 114,60 C106,65 95,64 85,62 Z", "#ff9a2a", 3) + pa("M86,54 C98,50 108,53 112,57 C103,56 94,57 86,58 Z", "#ffd34d", 0) +
             pa("M56,64 C48,70 40,78 32,76 C38,70 46,66 56,62 Z", "#22222c", SW2))
    write("criaturas/tucan.svg", wrap(VO, tucan))
    tan, tan2 = "#d9a066", "#fff0d8"
    ciervo = (ci(94, 18, 18, "#9ff2ff", 0, 'opacity=".3"') +
              "".join(pata(x, 74, tan, 18, 6) for x in (40, 50, 68, 78)) + el(32, 60, 5, 4, tan2, 3) +
              el(58, 66, 26, 13, tan) + el(58, 72, 14, 5, tan2, 0) + "".join(ci(x, y, 2, "#fff6e8", 0) for x, y in ((48, 62), (58, 60), (68, 62), (53, 66), (64, 66))) +
              pa("M74,62 L82,40 L94,44 L86,66 Z", tan, SW2) + el(84, 31, 6, 3, tan, 3, 'transform="rotate(-30 84 31)"') +
              line_ol("M88,32 C86,20 80,14 74,12", "#9ff2ff", 3) + line_ol("M85,22 L79,24", "#9ff2ff", 2.5) +
              line_ol("M94,31 C96,19 102,13 108,10", "#9ff2ff", 3) + line_ol("M99,19 L105,22", "#9ff2ff", 2.5) +
              el(93, 40, 11, 9, tan) + el(102, 44, 6, 4.5, tan2, SW2) + ci(107, 43, 2, OL, 0) + ojo(93, 38, 2.6))
    write("criaturas/ciervo.svg", wrap(VO, ciervo))
    hada = (ci(60, 54, 28, "#ffe9ff", 0, 'opacity=".45"') +
            el(45, 46, 13, 20, "#d8f6ff", 3, 'opacity=".85" transform="rotate(-25 45 46)"') + el(75, 46, 13, 20, "#d8f6ff", 3, 'opacity=".85" transform="rotate(25 75 46)"') +
            f'<path d="M56,78 L54,88 M64,78 L66,88" stroke="{OL}" stroke-width="3"/>' + pa("M52,60 L68,60 L75,80 L45,80 Z", "#ff8fd1", 3) +
            ci(60, 50, 11, "#f5c39b", 3) + pa("M49,50 C48,38 56,34 60,34 C66,34 72,38 71,50 C68,44 62,42 60,42 C56,44 52,46 49,50 Z", "#ffd34d", 3) +
            ci(56, 51, 1.8, OL, 0) + ci(64, 51, 1.8, OL, 0) + el(53, 55, 2.5, 1.5, "#ff8fa3", 0, 'opacity=".6"') + el(67, 55, 2.5, 1.5, "#ff8fa3", 0, 'opacity=".6"') +
            sparkle(86, 34, 5, "#fff3b0") + sparkle(34, 68, 4, "#fff3b0") + sparkle(82, 74, 3.5, "#fff3b0"))
    write("criaturas/hada.svg", wrap(VO, hada))
    gv = "#7cc46a"
    duende = (el(52, 90, 7, 4, "#5a3a2a", 3) + el(68, 90, 7, 4, "#5a3a2a", 3) +
              pa("M46,62 L74,62 L77,86 L43,86 Z", "#4a7a3a", SW2) + f'<rect x="44" y="72" width="32" height="5" fill="#5a3a2a" stroke="{OL}" stroke-width="2.5"/>' +
              line_ol("M46,66 L38,78", gv, 5) + ci(37, 80, 4.5, gv, 3) + line_ol("M74,66 L82,76", gv, 5) + ci(83, 77, 4.5, gv, 3) +
              pa("M47,44 L31,37 L46,53 Z", gv, 3) + pa("M73,44 L89,37 L74,53 Z", gv, 3) + ci(60, 47, 15, gv) +
              ci(55, 46, 3.4, "#ffe066", 1.5) + ci(66, 46, 3.4, "#ffe066", 1.5) + ci(55.5, 46, 1.4, OL, 0) + ci(66.5, 46, 1.4, OL, 0) +
              f'<path d="M52,54 Q60,61 68,54" stroke="{OL}" stroke-width="2.5" fill="#fff"/>' +
              pa("M44,38 L60,6 L76,38 Z", "#6a4aa8", 3.5) + f'<rect x="44" y="34" width="32" height="6" rx="2" fill="#8a6ad0" stroke="{OL}" stroke-width="2.5"/>' + ci(60, 7, 3.5, "#ffd34d", 2))
    write("criaturas/duende.svg", wrap(VO, duende))
    espectro = (ci(60, 52, 38, "#d8f6ff", 0, 'opacity=".35"') +
                pa("M34,58 C24,60 20,70 22,76 C28,70 32,66 36,66 Z", "#eaf8ff", 3) + pa("M86,58 C96,60 100,70 98,76 C92,70 88,66 84,66 Z", "#eaf8ff", 3) +
                pa("M34,88 C34,60 38,24 60,20 C82,24 86,60 86,88 L80,81 L73,89 L67,81 L60,89 L53,81 L47,89 L40,81 Z", "#eaf8ff", SW, 'opacity=".93"') +
                '<path d="M44,40 C46,32 52,27 58,26" stroke="#fff" stroke-width="3" fill="none"/>' +
                el(51, 48, 5, 8, "#2b3a5a", 0) + el(70, 48, 5, 8, "#2b3a5a", 0) + ci(52.5, 45, 1.7, "#9ff2ff", 0) + ci(71.5, 45, 1.7, "#9ff2ff", 0) + el(61, 64, 5, 7, "#2b3a5a", 0))
    write("criaturas/espectro.svg", wrap(VO, espectro))
    bl, bl2, cuerno = "#efebe3", "#d9d3c7", "#a89a86"
    cabra = ("".join(pata(x, 78, bl, 12) for x in (40, 50, 66, 76)) + "".join(f'<rect x="{x}" y="88" width="7" height="4" rx="1.5" fill="#6a5a4a"/>' for x in (40, 50, 66, 76)) +
             pa("M34,62 L28,56 L34,58 Z", bl, 3) + el(58, 68, 24, 13, bl) + el(58, 74, 14, 5, bl2, 0) +
             el(76, 52, 6, 3, bl, 3, 'transform="rotate(20 76 52)"') +
             line_ol("M82,45 C77,33 87,26 92,34", cuerno, 4) + line_ol("M88,45 C88,32 98,28 101,37", cuerno, 4) +
             el(86, 54, 12, 11, bl) + el(95, 60, 7, 6, "#f8f4ec", SW2) + ci(99, 59, 1.6, OL, 0) +
             el(88, 51, 3.4, 2.8, "#ffd34d", 1.2) + f'<rect x="86" y="50.3" width="4" height="1.4" fill="{OL}"/>' +
             pa("M90,64 L94,75 L98,64 Z", bl2, 2.5))
    write("criaturas/cabra.svg", wrap(VO, cabra))
    ac, ac2 = "#7a4f2e", "#a8723f"
    aguila = ('<path d="M58,78 L56,86 M66,78 L68,86" stroke="#ffc23a" stroke-width="3"/>' +
              pa("M42,68 L26,60 L28,78 Z", ac, SW2) + el(60, 68, 20, 12, ac) +
              ci(80, 54, 11, "#fff6e8") + pa("M88,51 C97,51 101,56 99,63 L90,60 Z", "#ffc23a", 2.5) + ojo(82, 52, 2.6) +
              f'<path d="M78,48 L86,49" stroke="{OL}" stroke-width="2.5"/>' +
              pa("M58,62 C52,40 38,26 20,22 C28,34 32,46 40,62 Z", ac2, SW2) +
              f'<path d="M50,58 L40,44 M44,60 L32,40 M54,60 L48,40" stroke="{ac}" stroke-width="2"/>')
    write("criaturas/aguila.svg", wrap(VO, aguila))
    tp, tp2 = "#8fa88a", "#6a8466"
    troll = (el(44, 90, 11, 5, tp2, 3) + el(76, 90, 11, 5, tp2, 3) +
             f'<rect x="38" y="74" width="13" height="16" rx="5" fill="{tp}" stroke="{OL}" stroke-width="3.5"/><rect x="69" y="74" width="13" height="16" rx="5" fill="{tp}" stroke="{OL}" stroke-width="3.5"/>' +
             pa("M96,82 L108,40 C111,33 120,36 117,44 L104,85 Z", "#8b5a34", 3.5) + "".join(ci(x, y, 2, "#5a3a20", 0) for x, y in ((110, 46), (106, 58), (112, 40))) +
             el(60, 60, 30, 24, tp) + el(60, 66, 18, 14, "#b5c7ae", 0) +
             pa("M36,72 L84,72 L80,84 L40,84 Z", "#7a4f2e", 3) +
             line_ol("M32,52 C22,62 20,74 24,82", tp, 11) + ci(24, 84, 8, tp) + line_ol("M88,52 C96,60 100,70 100,78", tp, 11) + ci(100, 80, 8, tp) +
             el(36, 42, 9, 4.5, "#5cbf55", 2.5) + el(84, 40, 8, 4, "#5cbf55", 2.5) +
             ci(60, 30, 16, tp) + f'<path d="M48,24 L58,27 M72,24 L62,27" stroke="{OL}" stroke-width="3"/>' +
             ci(54, 30, 2.6, "#ff7a2e", 0) + ci(66, 30, 2.6, "#ff7a2e", 0) + el(60, 35, 4, 3, tp2, 2) +
             pa("M52,40 L50,32 L56,38 Z", "#fff6e0", 2) + pa("M68,40 L70,32 L64,38 Z", "#fff6e0", 2))
    write("criaturas/troll.svg", wrap(VO, troll))

    # ---------- ítems ----------
    write("items/platano.svg", wrap(VI, pa("M12,20 C14,44 32,56 52,50 C55,46 53,43 48,43 C32,45 22,35 20,20 Z", "#ffd34d", 4) +
                                    pa("M11,20 L13,13 L19,14 L20,20 Z", "#8a5a34", 3) + '<path d="M22,30 C26,38 34,44 44,46" stroke="#e8b13f" stroke-width="2.5" fill="none"/>'))
    write("items/cacao.svg", wrap(VI, el(32, 35, 14, 22, "#e0892e", 4, 'transform="rotate(30 32 35)"') +
                                  "".join(f'<path d="M{32 + d},{17} C{40 + d},{30} {38 + d},{44} {28 + d},{54}" stroke="#a8561c" stroke-width="2" fill="none" transform="rotate(30 32 35)"/>' for d in (-5, 0, 5)) +
                                  line_ol("M42,14 L48,8", "#5daf4f", 3)))
    write("items/bambu.svg", wrap(VI, line_ol("M14,54 L44,10", "#9ccc4a", 9) + line_ol("M26,56 L52,18", "#b8d860", 7) +
                                  "".join(f'<path d="M{x - 5},{y - 3} L{x + 5},{y + 3}" stroke="{OL}" stroke-width="3"/>' for x, y in ((22, 42), (32, 28), (34, 44), (44, 30))) +
                                  pa("M44,10 C52,8 58,10 60,14 C54,16 48,14 44,10 Z", "#5cbf55", 3)))
    write("items/polvo-hada.svg", wrap(VI, pa("M10,52 C14,40 24,34 32,34 C40,34 50,40 54,52 Z", "#ffd9f6", 4) +
                                       "".join(ci(x, y, r, c, 0) for x, y, r, c in ((22, 46, 2.5, "#9ff2ff"), (34, 42, 2.2, "#fff3b0"), (44, 48, 2.5, "#c58cff"), (28, 50, 1.8, "#fff"))) +
                                       sparkle(32, 20, 8, "#fff3b0") + sparkle(50, 26, 5, "#ffd9f6") + sparkle(14, 28, 4.5, "#9ff2ff")))
    write("items/petalo-luna.svg", wrap(VI, ci(32, 32, 24, "#e8f2ff", 0, 'opacity=".5"') + pa("M32,6 C46,20 48,40 32,58 C16,40 18,20 32,6 Z", "#eaf2ff", 4) +
                                        '<path d="M32,14 L32,50" stroke="#b9c8f0" stroke-width="2.5"/>' + sparkle(46, 14, 5, "#fff3b0")))
    write("items/colmillo.svg", wrap(VI, pa("M20,10 C38,12 48,30 42,56 C36,40 28,26 16,18 Z", "#fff6e0", 4) + pa("M16,18 C12,14 14,8 20,10 Z", "#d9cbb0", 3)))
    write("items/chocolate.svg", wrap(VI, f'<g transform="rotate(-20 32 32)"><rect x="12" y="14" width="40" height="36" rx="4" fill="#7a4a2a" stroke="{OL}" stroke-width="4"/>' +
                                      "".join(f'<rect x="{x}" y="{y}" width="11" height="9" rx="2" fill="#5a3420"/>' for x in (17, 27, 37) for y in (19, 30)) +
                                      f'<path d="M12,38 L52,38 L52,46 Q52,50 48,50 L16,50 Q12,50 12,46 Z" fill="#e2483d" stroke="{OL}" stroke-width="4"/></g>'))
    import re
    base_p = leer("items/pocion.svg")
    corazon = re.search(r'<path d="M32,46\.5[^>]*/>', base_p).group(0)
    for nombre, color, simbolo, brillo in (
            ("pocion-vision", "#4a5ad8", pa("M37,33 C28,33 23,42 27,48 C31,53 38,52 41,47 C34,49 30,45 31,40 C32,37 34,35 37,33 Z", "#fff3b0", 0), "#c9d4ff"),
            ("pocion-fuerza", "#ff8a2a", pa("M35,31 L27,43 L32,43 L29,53 L39,40 L33,40 Z", "#fff6d8", 0), "#ffe08a"),
            ("pocion-piedra", "#8f8aa0", pa("M22,48 C22,40 29,35 35,36 C41,37 43,43 41,48 Z", "#e2deeb", 0) + '<path d="M28,42 L32,45 L36,41" stroke="#8f8aa0" stroke-width="2" fill="none"/>', "#d9d5e2")):
        t = base_p.replace("#ef4b5a", color).replace(corazon, simbolo)
        write(f"items/{nombre}.svg", t.replace("</g></svg>", "".join(ci(x, y, r, brillo, 1.2) for x, y, r in ((48, 26, 3), (14, 50, 2.4))) + "</g></svg>"))
    # linterna: farol de hierro con vidrio que brilla (polvo de hada adentro)
    farol = lambda dy: (ci(32, 20 + dy, 21, "#fff4b8", 0, 'opacity=".32"') +
                        pa(f"M22,{10 + dy} L42,{10 + dy} L38,{4 + dy} L26,{4 + dy} Z", "#3a3a4a", 3) + ci(32, 3 + dy, 2.5, "#3a3a4a", 2) +
                        f'<rect x="21" y="{10 + dy}" width="22" height="22" rx="4" fill="#ffe9a8" stroke="{OL}" stroke-width="3.5"/>' +
                        f'<path d="M32,{10 + dy} L32,{32 + dy} M21,{21 + dy} L43,{21 + dy}" stroke="#3a3a4a" stroke-width="2.5"/>' +
                        sparkle(27, 16 + dy, 3, "#fff") + ci(37, 27 + dy, 1.8, "#c58cff", 0) +
                        f'<rect x="19" y="{31 + dy}" width="26" height="5" rx="2" fill="#3a3a4a" stroke="{OL}" stroke-width="2.5"/>')
    write("objetos/linterna.svg", wrap(VCOFRE, el(32, 60, 8, 2, "#000", 0, 'opacity=".2"') + f'<rect x="29" y="34" width="6" height="26" rx="2" fill="#3a3a4a" stroke="{OL}" stroke-width="3"/>' + farol(0)))
    write("items/linterna.svg", wrap(VI, farol(12)))
    write("objetos/cerca-bambu.svg", leer("objetos/cerca.svg").replace("#c98a4b", "#b8d860").replace("#a8693a", "#9ccc4a")
          .replace("</g></svg>", '<path d="M14,30 L26,30 M14,40 L26,40" stroke="#2b1d2e" stroke-width="2"/></g></svg>'))
    write("items/cerca-bambu.svg", leer("items/cerca.svg").replace("#c98a4b", "#b8d860").replace("#a8693a", "#9ccc4a"))


def casas_de_bioma():
    """Casas de los pueblos de cada bioma: adobe, iglú, choza de bambú, casa hongo y casa de piedra."""
    sombra = f'<ellipse cx="60" cy="135" rx="58" ry="6" fill="#000" opacity=".15"/>'
    puerta = lambda c="#7a4a25": pa("M48,134 L48,104 Q60,94 72,104 L72,134 Z", c, 4) + ci(67, 120, 2.6, "#f2c14e", 2)
    ventana = lambda x, y=80, vid="#bfe6ff": (f'<rect x="{x}" y="{y}" width="20" height="18" rx="3" fill="{vid}" stroke="{OL}" stroke-width="4"/>'
                                         f'<path d="M{x + 10},{y} L{x + 10},{y + 18} M{x},{y + 9} L{x + 20},{y + 9}" stroke="{OL}" stroke-width="3"/>')
    # adobe: techo plano con vigas, toldo rayado y jarrones
    vigas = "".join(f'<rect x="{x}" y="56" width="7" height="6" rx="1.5" fill="#8b5a34" stroke="{OL}" stroke-width="2.5"/>' for x in (4, 30, 56, 82, 109))
    toldo = pa("M40,96 L80,96 L86,106 L34,106 Z", "#3f8fd8", 3.5) + "".join(f'<path d="M{x},96 L{x - 3},106" stroke="#fff" stroke-width="4"/>' for x in (50, 62, 74))
    adobe = (sombra + f'<rect x="12" y="52" width="96" height="82" rx="9" fill="#e8b07a" stroke="{OL}" stroke-width="5"/>' +
             f'<rect x="8" y="44" width="104" height="14" rx="4" fill="#d9985c" stroke="{OL}" stroke-width="4.5"/>' + vigas +
             f'<path d="M20,70 Q28,66 34,72 M88,118 Q96,114 100,120" stroke="#d39a62" stroke-width="2.5" fill="none"/>' +
             pa("M20,80 L20,98 L40,98 L40,80 Q30,72 20,80 Z", "#5a3a2a", 4) + pa("M80,80 L80,98 L100,98 L100,80 Q90,72 80,80 Z", "#5a3a2a", 4) +
             puerta() + toldo + el(26, 128, 7, 8, "#c96a3a", 3) + el(96, 128, 6, 7, "#c96a3a", 3))
    write("objetos/casa-adobe.svg", wrap(VCASA, adobe))
    # iglú: domo de bloques de hielo con túnel de entrada
    filas = "".join(f'<path d="{d}" stroke="#bcd6e6" stroke-width="2.5" fill="none"/>' for d in (
        "M14,112 Q60,104 106,112", "M20,90 Q60,82 100,90", "M32,68 Q60,61 88,68", "M46,50 Q60,46 74,50"))
    juntas = "".join(f'<path d="M{x},{y0} L{x},{y1}" stroke="#bcd6e6" stroke-width="2.5"/>' for x, y0, y1 in (
        (30, 112, 132), (90, 112, 132), (40, 90, 110), (80, 90, 110), (60, 68, 88), (46, 68, 88), (74, 68, 88), (60, 48, 66)))
    iglu = (sombra + pa("M8,134 C8,62 32,34 60,34 C88,34 112,62 112,134 Z", "#eef6fb") + filas + juntas +
            '<path d="M24,96 C26,66 42,46 60,42" stroke="#fff" stroke-width="5" fill="none" opacity=".8"/>' +
            pa("M38,134 L38,110 C38,94 82,94 82,110 L82,134 Z", "#e2eef6", 4.5) + pa("M48,134 L48,114 C48,104 72,104 72,114 L72,134 Z", "#3a5a7a", 3.5) +
            ci(60, 120, 3, "#ffc23a", 0, 'opacity=".9"') + ci(60, 120, 7, "#ffc23a", 0, 'opacity=".3"'))
    write("objetos/iglu.svg", wrap(VCASA, iglu))
    # choza de bambú: paredes de cañas y techo de paja con flecos
    canas = "".join(f'<path d="M{x},68 L{x},132" stroke="#9ccc4a" stroke-width="2.5"/>' for x in range(24, 100, 8))
    nudos = "".join(f'<path d="M14,{y} L106,{y}" stroke="#86b33c" stroke-width="2"/>' for y in (84, 104, 122))
    flecos = "".join(f'<path d="M{x},72 L{x + 4},82 L{x + 8},72" stroke="{OL}" stroke-width="3" fill="#e0c070"/>' for x in range(4, 112, 10))
    choza = (sombra + f'<rect x="14" y="66" width="92" height="68" rx="5" fill="#c8dc7a" stroke="{OL}" stroke-width="5"/>' + canas + nudos +
             ventana(22, 84, "#ffe9a8") + ventana(78, 84, "#ffe9a8") + pa("M48,134 L48,102 L72,102 L72,134 Z", "#8b5a34", 4) +
             f'<path d="M48,102 Q56,116 60,134 M72,102 Q64,116 60,134" stroke="#6a3f22" stroke-width="2.5" fill="none"/>' +
             pa("M0,74 L60,12 L120,74 Q60,84 0,74 Z", "#e0c070", 5) + flecos +
             "".join(f'<path d="M{60 - w},{y} L{60 + w},{y}" stroke="#c9a14a" stroke-width="2.5"/>' for y, w in ((34, 20), (48, 34), (62, 48))) +
             line_ol("M60,12 L60,4", "#8b5a34", 3))
    write("objetos/choza-bambu.svg", wrap(VCASA, choza))
    # casa hongo: tallo de crema, sombrero lila con lunares que brillan
    hongo = (sombra + pa("M20,134 C22,108 22,90 28,74 L92,74 C98,90 98,108 100,134 Z", "#f6ecdc") +
             '<path d="M30,96 Q40,92 46,98 M78,118 Q86,114 92,120" stroke="#e2d2b4" stroke-width="2.5" fill="none"/>' +
             ci(36, 100, 9, "#ffe9a8", 4) + ci(84, 100, 9, "#ffe9a8", 4) + f'<path d="M36,91 L36,109 M27,100 L45,100 M84,91 L84,109 M75,100 L93,100" stroke="{OL}" stroke-width="2.5"/>' +
             pa("M46,134 L46,112 Q60,98 74,112 L74,134 Z", "#8b5a34", 4) + ci(69, 123, 2.4, "#f2c14e", 2) +
             pa("M0,80 C0,38 28,10 60,10 C92,10 120,38 120,80 C98,92 22,92 0,80 Z", "#8f6fe0", 5) +
             "".join(ci(x, y, r, "#e9fff6", 3) for x, y, r in ((30, 46, 9), (62, 28, 8), (92, 50, 10), (50, 64, 6), (100, 72, 5), (14, 70, 5))) +
             '<path d="M14,58 C18,38 34,22 50,17" stroke="#b9a6f2" stroke-width="4" fill="none"/>' + sparkle(108, 22, 6, "#fff3b0"))
    write("objetos/casa-hongo.svg", wrap(VCASA, hongo))
    # casa de piedra: muros de bloques y techo de pizarra
    piedra = (dibujo_casa().replace("#c98a4b", "#b3ada3").replace('stroke="#a8693a" stroke-width="2.5"', 'stroke="#8e877d" stroke-width="2.5"')
              .replace("#e2563f", "#5b6478").replace("#b83c2b", "#434a5c").replace("#7a4a25", "#6a4a2a"))
    bloques = "".join(f'<path d="M{x},{y} L{x},{y + 12}" stroke="#8e877d" stroke-width="2.5"/>' for x, y in (
        (44, 76), (74, 76), (30, 88), (90, 88), (44, 100), (24, 112), (96, 112), (40, 124), (80, 124)))
    write("objetos/casa-piedra.svg", wrap(VCASA, piedra + bloques))


if __name__ == "__main__":
    pieces = [guerrero(), sanadora(), mago(), arquero(), cientifica(), arbol()]
    objetos(); items(); items_combate(); criaturas(); iconos(); construcciones(); minerales_y_cuevas(); granja_y_pesca(); animales_y_mar(); construccion_y_profundidades(); sapo_y_pluma(); pueblo_y_amenazas(); biomas(); sitios(); creativo(); fortalezas(); pociones_y_antorchas(); biomas_nuevos(); casas_de_bioma(); icono_app(pieces[0])
    # hoja de prueba con todo junto (no se publica)
    inner = ""
    for i, p in enumerate(pieces):
        inner += f'<g transform="translate({i * 210},0)">{p.replace("<svg ", "<svg width=\"200\" height=\"254\" ", 1)}</g>'
    extra = ""
    for i, rel in enumerate(["objetos/roca.svg", "objetos/arbusto.svg", "objetos/tocon.svg"]):
        c = open(os.path.join(OUT, rel)).read().replace("<svg ", '<svg width="120" height="110" ', 1)
        extra += f'<g transform="translate({i * 130},270)">{c}</g>'
    c = open(os.path.join(OUT, "objetos/casa.svg")).read().replace("<svg ", '<svg width="150" height="175" ', 1)
    extra += f'<g transform="translate(1290,215)">{c}</g>'
    c = open(os.path.join(OUT, "objetos/cofre.svg")).read().replace("<svg ", '<svg width="80" height="80" ', 1)
    extra += f'<g transform="translate(1180,300)">{c}</g>'
    for i, rel in enumerate(["items/madera.svg", "items/piedra.svg", "items/baya.svg", "items/hacha.svg", "items/pico.svg", "items/jugo.svg", "iconos/vida.svg", "iconos/comida.svg", "iconos/agua.svg"]):
        c = open(os.path.join(OUT, rel)).read().replace("<svg ", '<svg width="64" height="64" ', 1)
        extra += f'<g transform="translate({420 + i * 80},290)">{c}</g>'
    for i, rel in enumerate(["criaturas/conejo.svg", "criaturas/gelatina.svg", "criaturas/hongo.svg", "criaturas/murcielago.svg", "criaturas/murcielago-2.svg"]):
        c = open(os.path.join(OUT, rel)).read().replace("<svg ", '<svg width="120" height="110" ', 1)
        extra += f'<g transform="translate({i * 130},400)">{c}</g>'
    for i, rel in enumerate(["objetos/muro-madera.svg", "objetos/muro-piedra.svg", "objetos/cerca.svg", "objetos/camino.svg", "objetos/maceta.svg", "objetos/mesa.svg", "objetos/banca.svg", "objetos/altar.svg", "objetos/escalera.svg", "objetos/veta-oro.svg", "objetos/veta-cristal.svg", "criaturas/golem.svg", "criaturas/rey-cristal.svg", "criaturas/sapo.svg", "criaturas/alacran.svg", "criaturas/alacran-mutado.svg", "criaturas/lagartija.svg", "criaturas/oso-polar.svg", "criaturas/lobo-blanco.svg", "criaturas/pinguino.svg", "criaturas/zombi.svg", "criaturas/esqueleto-fuego.svg", "criaturas/gelatina-lava.svg", "objetos/cactus.svg", "objetos/arbusto-seco.svg", "objetos/roca-nevada.svg", "objetos/roca-volcanica.svg", "objetos/fogata.svg"]):
        c = open(os.path.join(OUT, rel)).read().replace("<svg ", '<svg width="90" height="90" ', 1)
        extra += f'<g transform="translate({i * 96},1240)">{c}</g>'
    for i, rel in enumerate(["oro", "lingote-oro", "cristal", "fragmento", "corazon-cristal", "gema-rey", "amuleto", "pico-oro", "muro-madera", "cerca", "camino", "maceta", "mesa", "banca", "pluma", "cactus", "aguijon", "abrigo", "fogata"]):
        c = open(os.path.join(OUT, f"items/{rel}.svg")).read().replace("<svg ", '<svg width="64" height="64" ', 1)
        extra += f'<g transform="translate({i * 72},1340)">{c}</g>'
    for i, rel in enumerate(["criaturas/perro.svg", "criaturas/gato.svg", "criaturas/pajaro.svg", "criaturas/pajaro-2.svg", "criaturas/pececito.svg", "criaturas/lobo.svg", "criaturas/esqueleto.svg", "criaturas/tiburon.svg", "criaturas/cangrejo.svg", "criaturas/medusa.svg"]):
        c = open(os.path.join(OUT, rel)).read().replace("<svg ", '<svg width="120" height="110" ', 1)
        extra += f'<g transform="translate({i * 125},990)">{c}</g>'
    for i, rel in enumerate(["objetos/barca.svg", "objetos/naufragio.svg", "items/escafandra.svg", "items/hueso.svg"]):
        c = open(os.path.join(OUT, rel)).read().replace("<svg ", '<svg width="200" height="110" ', 1)
        extra += f'<g transform="translate({i * 210},1110)">{c}</g>'
    for i, rel in enumerate(["criaturas/oveja.svg", "criaturas/oveja-pelada.svg", "objetos/trigo-0.svg", "objetos/trigo-1.svg", "objetos/trigo-2.svg", "objetos/trigo-3.svg", "objetos/arbolito-0.svg", "objetos/arbolito-1.svg", "objetos/arbolito-2.svg"]):
        c = open(os.path.join(OUT, rel)).read().replace("<svg ", '<svg width="120" height="110" ', 1)
        extra += f'<g transform="translate({i * 130},740)">{c}</g>'
    for i, rel in enumerate(["cama", "lana", "tijeras", "semillas", "brote", "trigo", "pan", "cana", "pez", "pez-mar", "pez-asado"]):
        c = open(os.path.join(OUT, f"items/{rel}.svg")).read().replace("<svg ", '<svg width="64" height="64" ', 1)
        extra += f'<g transform="translate({i * 72},860)">{c}</g>'
    c = open(os.path.join(OUT, "objetos/cama.svg")).read().replace("<svg ", '<svg width="64" height="128" ', 1)
    extra += f'<g transform="translate(820,840)">{c}</g>'
    for i, rel in enumerate(["objetos/cueva.svg", "objetos/horno.svg", "objetos/cofre-viejo.svg", "objetos/cofre-viejo-abierto.svg", "objetos/veta-carbon.svg", "objetos/veta-hierro.svg"]):
        c = open(os.path.join(OUT, rel)).read().replace("<svg ", '<svg width="120" height="110" ', 1)
        extra += f'<g transform="translate({i * 130},530)">{c}</g>'
    for i, rel in enumerate(["arena", "tierra", "carbon", "hierro", "lingote", "vidrio", "botella", "botella-agua", "botella-salada", "cloro", "carne-asada", "antorcha", "pala", "pico-hierro", "hacha-hierro", "horno"]):
        c = open(os.path.join(OUT, f"items/{i if False else rel}.svg")).read().replace("<svg ", '<svg width="64" height="64" ', 1)
        extra += f'<g transform="translate({i * 72},660)">{c}</g>'
    for i, rel in enumerate(["items/gel.svg", "items/carne.svg", "items/seta.svg", "items/pocion.svg", "efectos/flecha.svg", "efectos/magia.svg", "efectos/frasco.svg"]):
        c = open(os.path.join(OUT, rel)).read().replace("<svg ", '<svg width="64" height="64" ', 1)
        extra += f'<g transform="translate({680 + i * 80},430)">{c}</g>'
    with open(os.path.join(os.path.dirname(__file__), "hoja.svg"), "w") as f:
        f.write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{len(pieces) * 210}" height="1420">'
                f'<rect width="100%" height="100%" fill="#bfe6a0"/>{inner}{extra}</svg>')
    print("ok")
