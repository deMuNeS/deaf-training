# Megacidade do hero: poucos megaprédios enormes, feitos de modelos (Buildify e o pack do Max Hay),
# com névoa, feixes de luz e letreiros de marcas inventadas. A favela fica embaixo, à direita, ao lado da cidade.
# A câmera abre na cidade inteira (como a imagem de referência) e desce até a rua da favela; esse voo vira o
# vídeo que segue o scroll do site.
# (A versão anterior, a baía com mil prédios e o fosso, continua em city.py.)
#
# Como rodar:
# - No Blender: aba Scripting > Open > este arquivo > Alt+P (monta a cena; F12 renderiza; Espaço anima)
# - Sem abrir o Blender (salva em art/blender/renders/):
#   & "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b -P art/blender/megacity.py -- --render
#   ... -- --anim   (o voo inteiro em vídeo, na metade da resolução, para conferir o movimento)
#   ... -- --render --frame 200   (um quadro do voo)
#   ... -- --render --real   (Cycles: luz de verdade, quicando entre os prédios; bem mais lento)
#
# Precisa da pasta art/assets (fora do git): buildify, maxhay e textures. Tudo é sorteado com uma
# semente fixa (SEED): rodar de novo dá a mesma cidade.

import math
import random
import sys
from pathlib import Path

import bpy

SEED = 11
LOOP = 12  # segundos do ciclo das luzes (acender, apagar, mudar de cor)
SHOT = 14  # segundos do voo da câmera (o vídeo que vai seguir o scroll do site)
FPS = 24
OUT = Path(__file__).resolve().parent / "renders"
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
NAME = "megacity_v1"
FLOOR = 3.0  # altura de um andar (m): a mesma dos módulos do Buildify

# Cores do site (theme.css) e as de apoio dos letreiros
CYAN = (0.31, 0.70, 0.75)
AMBER = (0.94, 0.64, 0.37)
MAGENTA = (0.85, 0.22, 0.75)
VIOLET = (0.45, 0.30, 0.95)
TEAL_GLASS = (0.35, 0.85, 0.9)
RED = (1.0, 0.12, 0.08)
WARM_WINDOW = (1.0, 0.72, 0.45)
COOL_WINDOW = (0.75, 0.9, 1.0)

TAU = math.tau


def srgb(c):
    # cor do CSS (sRGB) para a cor linear do Blender
    return tuple(((v + 0.055) / 1.055) ** 2.4 if v > 0.04045 else v / 12.92 for v in c)


def rgba(c):
    return (*srgb(c), 1.0)


def smoothstep(a, b, x):
    t = min(max((x - a) / (b - a), 0.0), 1.0)
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = FPS
scene.frame_start = 1
scene.frame_end = SHOT * FPS
rng = random.Random(SEED)


# ---------------------------------------------------------------- ajudantes de nós

class Graph:
    """Monta um material por código, com atalhos para os nós de conta."""

    def __init__(self, name):
        self.mat = bpy.data.materials.new(name)
        self.mat.use_nodes = True
        self.nodes = self.mat.node_tree.nodes
        self.links = self.mat.node_tree.links
        self.nodes.clear()
        self.out = self.nodes.new("ShaderNodeOutputMaterial")
        self._time = None

    def node(self, kind, **props):
        n = self.nodes.new(kind)
        for key, value in props.items():
            setattr(n, key, value)
        return n

    def link(self, a, b):
        self.links.new(a, b)

    def set(self, sock, v):
        if isinstance(v, (int, float, tuple)):
            sock.default_value = v
        else:
            self.link(v, sock)

    def math(self, op, a, b=0.0, clamp=False):
        n = self.node("ShaderNodeMath", operation=op, use_clamp=clamp)
        self.set(n.inputs[0], a)
        self.set(n.inputs[1], b)
        return n.outputs[0]

    def between(self, x, lo, hi):
        return self.math("MULTIPLY", self.math("GREATER_THAN", x, lo), self.math("LESS_THAN", x, hi))

    def mix(self, fac, a, b):
        n = self.node("ShaderNodeMix", data_type="RGBA")
        self.set(n.inputs["Factor"], fac)
        self.set(n.inputs["A"], rgba(a) if isinstance(a, tuple) else a)
        self.set(n.inputs["B"], rgba(b) if isinstance(b, tuple) else b)
        return n.outputs["Result"]

    def time(self):
        """Segundos desde o começo (o quadro / FPS), ligado ao quadro por um driver simples."""
        if self._time is None:
            v = self.node("ShaderNodeValue")
            fc = v.outputs[0].driver_add("default_value")
            fc.driver.type = "SCRIPTED"
            fc.driver.expression = f"(frame - 1) / {FPS}"
            self._time = v.outputs[0]
        return self._time

    def wave(self, period, phase=0.0):
        """Vai e volta de 0 a 1, devagar: um ciclo a cada period segundos (period divide o LOOP)."""
        s = self.math("SINE", self.math("ADD", self.math("MULTIPLY", self.time(), TAU / period), phase))
        return self.math("ADD", self.math("MULTIPLY", s, 0.5), 0.5)

    def xyz(self, vec):
        n = self.node("ShaderNodeSeparateXYZ")
        self.link(vec, n.inputs[0])
        return n.outputs

    def combine(self, x=0.0, y=0.0, z=0.0):
        n = self.node("ShaderNodeCombineXYZ")
        for i, v in enumerate((x, y, z)):
            self.set(n.inputs[i], v)
        return n.outputs[0]

    def white(self, vec, w=0.0):
        n = self.node("ShaderNodeTexWhiteNoise", noise_dimensions="4D")
        self.link(vec, n.inputs["Vector"])
        n.inputs["W"].default_value = w
        return n

    def noise(self, vec, scale, detail=4.0):
        n = self.node("ShaderNodeTexNoise")
        self.link(vec, n.inputs["Vector"])
        n.inputs["Scale"].default_value = scale
        n.inputs["Detail"].default_value = detail
        return n.outputs["Fac"]

    def emission(self, color, strength):
        em = self.node("ShaderNodeEmission")
        self.set(em.inputs["Color"], rgba(color) if isinstance(color, tuple) else color)
        self.set(em.inputs["Strength"], strength)
        return em.outputs[0]

    def bsdf(self, color, roughness, metallic=0.0, specular=0.5):
        b = self.node("ShaderNodeBsdfPrincipled")
        self.set(b.inputs["Base Color"], rgba(color) if isinstance(color, tuple) else color)
        self.set(b.inputs["Roughness"], roughness)
        b.inputs["Metallic"].default_value = metallic
        b.inputs["Specular IOR Level"].default_value = specular
        return b.outputs[0]

    def add(self, *shaders):
        out = shaders[0]
        for s in shaders[1:]:
            n = self.node("ShaderNodeAddShader")
            self.link(out, n.inputs[0])
            self.link(s, n.inputs[1])
            out = n.outputs[0]
        return out

    def mix_shader(self, fac, a, b):
        n = self.node("ShaderNodeMixShader")
        self.set(n.inputs[0], fac)
        self.link(a, n.inputs[1])
        self.link(b, n.inputs[2])
        return n.outputs[0]

    def done(self, shader):
        self.link(shader, self.out.inputs["Surface"])
        return self.mat


def grime(g, pos, base, spread=0.6):
    """Concreto manchado: manchas grandes + escorrido vertical de chuva. Devolve a cor."""
    p = g.xyz(pos)
    stains = g.noise(pos, 0.06, 6)
    streaks = g.noise(g.combine(p[0], p[1], g.math("MULTIPLY", p[2], 0.04)), 0.5, 3)
    k = g.math("ADD", g.math("MULTIPLY", g.math("MULTIPLY", stains, streaks), 2.0 * spread), 1.0 - spread * 0.5)
    c = g.node("ShaderNodeMix", data_type="RGBA", blend_type="MULTIPLY")
    c.inputs["Factor"].default_value = 1.0
    c.inputs["A"].default_value = rgba(base)
    g.link(g.combine(k, k, k), c.inputs["B"])
    return c.outputs["Result"]


def city_glow(g, color, z, amount=1.0):
    """A luz que a cidade joga nos próprios prédios: quente perto das ruas, sumindo com a altura,
    e um resto azulado lá em cima. Faz a textura do concreto aparecer sem precisar de lâmpadas."""
    warm = g.math("MULTIPLY", g.math("EXPONENT", g.math("DIVIDE", g.math("MAXIMUM", z, 0.0), -60.0)), 4.0)
    tint = g.mix(g.math("MINIMUM", warm, 1.0), (0.5, 0.6, 0.95), (1.0, 0.62, 0.4))
    lit = g.node("ShaderNodeMix", data_type="RGBA", blend_type="MULTIPLY")
    lit.inputs["Factor"].default_value = 1.0
    g.link(color, lit.inputs["A"])
    g.link(tint, lit.inputs["B"])
    return g.emission(lit.outputs["Result"], g.math("MULTIPLY", g.math("ADD", warm, 0.9), amount))


# ---------------------------------------------------------------- materiais

def facade_material(name, style, body, light, share=0.25, warm_share=0.5):
    """Fachada com textura (concreto manchado, lajes, vidro escuro) e um estilo de luz:
    - grid: janelas soltas, acesas em salas (algumas acendem e apagam devagar)
    - ribbon: janelas em fita contínua, acesas em trechos de escritório
    - curtain: torre toda de vidro, com alguns andares bem acesos e o resto num brilho fraco
    - fins: linhas de LED verticais coloridas na fachada, com poucas janelas
    - media: a fachada inteira é um telão com arte abstrata que muda de cor devagar
    Em todas, o térreo tem lojas acesas. As coordenadas são do próprio prédio (girar não estraga)."""
    g = Graph(name)
    tc = g.node("ShaderNodeTexCoord")
    px, py, pz = g.xyz(tc.outputs["Object"])
    nx, ny, nz = g.xyz(tc.outputs["Normal"])
    geo = g.node("ShaderNodeNewGeometry")
    world_z = g.xyz(geo.outputs["Position"])[2]
    info = g.node("ShaderNodeObjectInfo")
    seed = g.math("MULTIPLY", info.outputs["Random"], 997.0)

    wall = g.math("LESS_THAN", g.math("ABSOLUTE", nz), 0.5)
    h = g.math("ADD", g.math("MULTIPLY", px, g.math("ABSOLUTE", ny)), g.math("MULTIPLY", py, g.math("ABSOLUTE", nx)))
    row = g.math("DIVIDE", pz, FLOOR)
    fy = g.math("FRACT", row)
    flo = g.math("FLOOR", row)
    upper = g.math("GREATER_THAN", pz, 4.5)  # acima do térreo

    lights = []  # (força, cor) que somam no fim
    glass = None

    def blinking(cell_x):
        """Sorteio aceso/apagado por célula; 2% delas acendem e apagam numa hora sorteada do loop."""
        cell = g.combine(cell_x, flo, seed)
        n = g.white(cell)
        fl = g.white(g.combine(0.0, g.math("FLOOR", g.math("DIVIDE", flo, 3.0)), seed), 1.7).outputs["Value"]
        sh = g.math("MULTIPLY", share, g.math("MULTIPLY", g.math("MULTIPLY", fl, fl), 2.6))
        still = g.math("LESS_THAN", n.outputs["Value"], sh)
        c = g.xyz(n.outputs["Color"])
        blinker = g.math("LESS_THAN", g.white(cell, 5.3).outputs["Value"], 0.02)
        flip = g.math("LESS_THAN", g.math("FRACT", g.math("ADD", g.math("DIVIDE", g.time(), LOOP), c[2])), 0.55)
        lit = g.math("ADD", still, g.math("MULTIPLY", blinker, g.math("SUBTRACT", flip, still)))
        color = g.mix(g.math("LESS_THAN", c[0], warm_share), COOL_WINDOW, WARM_WINDOW)
        return lit, color, c[1]

    if style == "grid":
        col = g.math("DIVIDE", h, 2.8)
        glass = g.math("MULTIPLY", g.math("MULTIPLY", g.between(g.math("FRACT", col), 0.28, 0.72), g.between(fy, 0.22, 0.86)), wall)
        lit, color, k = blinking(g.math("FLOOR", g.math("DIVIDE", col, 2.0)))
        lights.append((g.math("MULTIPLY", g.math("MULTIPLY", glass, lit), g.math("ADD", g.math("MULTIPLY", k, 1.5), 0.8)), color))
    elif style == "ribbon":
        mull = g.math("GREATER_THAN", g.math("FRACT", g.math("DIVIDE", h, 1.5)), 0.08)
        glass = g.math("MULTIPLY", g.math("MULTIPLY", g.between(fy, 0.35, 0.85), mull), wall)
        lit, color, k = blinking(g.math("FLOOR", g.math("DIVIDE", h, 9.0)))
        lights.append((g.math("MULTIPLY", g.math("MULTIPLY", glass, lit), g.math("ADD", k, 1.0)), color))
    elif style == "curtain":
        mull = g.math("GREATER_THAN", g.math("FRACT", g.math("DIVIDE", h, 1.6)), 0.06)
        glass = g.math("MULTIPLY", g.math("MULTIPLY", g.math("GREATER_THAN", fy, 0.08), mull), wall)
        fl = g.white(g.combine(0.0, flo, seed), 2.2).outputs["Value"]
        strength = g.math("ADD", g.math("MULTIPLY", g.math("POWER", fl, 5.0), 3.5), 0.06)  # poucos andares fortes
        lights.append((g.math("MULTIPLY", glass, strength), g.mix(fl, light, COOL_WINDOW)))
    elif style == "fins":
        fin = g.math("MULTIPLY", g.math("LESS_THAN", g.math("FRACT", g.math("DIVIDE", h, 3.2)), 0.07), wall)
        pulse = g.math("ADD", g.math("MULTIPLY", g.wave(LOOP / 2, 1.3), 0.3), 0.7)
        lights.append((g.math("MULTIPLY", g.math("MULTIPLY", fin, pulse), 5.0), light))
        col = g.math("DIVIDE", h, 2.8)
        glass = g.math("MULTIPLY", g.math("MULTIPLY", g.between(g.math("FRACT", col), 0.2, 0.8), g.between(fy, 0.3, 0.8)), wall)
        lit, color, _ = blinking(g.math("FLOOR", col))
        lights.append((g.math("MULTIPLY", g.math("MULTIPLY", glass, lit), 0.8), color))
    elif style == "media":
        slow = g.wave(LOOP, 0.7)
        vor = g.node("ShaderNodeTexVoronoi", feature="F1", voronoi_dimensions="4D")
        vor.inputs["Scale"].default_value = 0.035
        g.link(g.combine(h, pz, 0.0), vor.inputs["Vector"])
        g.link(g.math("ADD", g.math("MULTIPLY", slow, 0.4), seed), vor.inputs["W"])
        bands = g.math("SINE", g.math("MULTIPLY", pz, 0.09))
        fac = g.math("MULTIPLY", g.math("ADD", vor.outputs["Distance"], g.math("MULTIPLY", bands, 0.25)), 1.6, clamp=True)
        color = g.mix(fac, g.mix(slow, MAGENTA, CYAN), g.mix(slow, VIOLET, (0.95, 0.4, 0.2)))
        led = g.math("MULTIPLY", g.math("GREATER_THAN", g.math("FRACT", g.math("DIVIDE", h, 0.8)), 0.25),
                     g.math("GREATER_THAN", g.math("FRACT", g.math("DIVIDE", pz, 0.8)), 0.25))
        lights.append((g.math("MULTIPLY", g.math("MULTIPLY", led, wall), g.math("MULTIPLY", upper, 1.3)), color))

    # Lojas no térreo: faixa acesa em trechos, cores variadas
    shop_n = g.white(g.combine(g.math("FLOOR", g.math("DIVIDE", h, 7.0)), seed, 3.0))
    shop = g.math("MULTIPLY", g.math("MULTIPLY", g.between(pz, 0.8, 3.6), wall), g.math("LESS_THAN", shop_n.outputs["Value"], 0.45))
    shop_color = g.mix(g.math("LESS_THAN", g.xyz(shop_n.outputs["Color"])[0], 0.6), MAGENTA, AMBER)
    lights.append((g.math("MULTIPLY", shop, 1.3), shop_color))

    # Corpo: concreto manchado (lajes mais claras) + brilho da cidade; vidro escuro e liso onde tem vidro
    slab = g.math("MULTIPLY", g.math("LESS_THAN", fy, 0.08), wall)
    concrete_col = grime(g, geo.outputs["Position"], body)
    concrete_col = g.mix(g.math("MULTIPLY", slab, 0.5), concrete_col, (0.16, 0.16, 0.17))
    rough = g.math("ADD", g.math("MULTIPLY", g.noise(geo.outputs["Position"], 0.2), 0.5), 0.35)
    concrete = g.add(g.bsdf(concrete_col, rough, 0.15), city_glow(g, concrete_col, world_z))
    shader = concrete
    if glass is not None:
        shader = g.mix_shader(glass, concrete, g.bsdf((0.02, 0.03, 0.05), 0.08, 0.0, 1.0))
    return g.done(g.add(shader, *(g.emission(c, s) for s, c in lights)))


def plain_material(name, base, roughness=0.6, metallic=0.2, spread=0.6):
    """Concreto/metal escuro com manchas e o brilho da cidade (telhados, máquinas, pilares)."""
    g = Graph(name)
    geo = g.node("ShaderNodeNewGeometry")
    color = grime(g, geo.outputs["Position"], base, spread)
    glow = city_glow(g, color, g.xyz(geo.outputs["Position"])[2])
    return g.done(g.add(g.bsdf(color, roughness, metallic), glow))


def neon_material(name, color, strength, pulse=False, phase=0.0):
    g = Graph(name)
    s = strength
    if pulse:  # respira devagar (75% a 100% do brilho)
        s = g.math("MULTIPLY", g.math("ADD", g.math("MULTIPLY", g.wave(LOOP / 2, phase), 0.25), 0.75), strength)
    return g.done(g.emission(color, s))


def beacon_material(name, phase):
    """Luz vermelha de aviso no topo da antena: pisca curto a cada 2 segundos."""
    g = Graph(name)
    on = g.math("LESS_THAN", g.math("FRACT", g.math("ADD", g.math("DIVIDE", g.time(), 2.0), phase)), 0.12)
    return g.done(g.emission(RED, g.math("ADD", g.math("MULTIPLY", on, 40.0), 0.3)))


def screen_material(name, a, b, c, d, seed):
    """Telão com arte abstrata (células e faixas) e grade de LED. As cores passeiam devagar de um par
    para o outro, e o desenho se mexe um pouco. Nada de texto."""
    g = Graph(name)
    coord = g.node("ShaderNodeTexCoord")
    u = g.xyz(coord.outputs["UV"])
    slow = g.wave(LOOP, seed)
    vor = g.node("ShaderNodeTexVoronoi", feature="F1", voronoi_dimensions="4D")
    vor.inputs["Scale"].default_value = 4.0 + seed % 5
    g.link(g.math("ADD", g.math("MULTIPLY", slow, 0.35), float(seed)), vor.inputs["W"])
    g.link(coord.outputs["UV"], vor.inputs["Vector"])
    wave = g.node("ShaderNodeTexWave", wave_type="BANDS", bands_direction="Y")
    wave.inputs["Scale"].default_value = 18.0
    g.link(coord.outputs["UV"], wave.inputs["Vector"])
    fac = g.math("MULTIPLY", vor.outputs["Distance"], g.math("ADD", g.math("MULTIPLY", wave.outputs["Fac"], 0.5), 0.6))
    fac = g.math("MULTIPLY", g.math("SUBTRACT", fac, 0.2), 2.5, clamp=True)
    color = g.mix(fac, g.mix(slow, a, c), g.mix(slow, b, d))
    led = g.math("MULTIPLY",
                 g.math("GREATER_THAN", g.math("FRACT", g.math("MULTIPLY", u[0], 60.0)), 0.2),
                 g.math("GREATER_THAN", g.math("FRACT", g.math("MULTIPLY", u[1], 110.0)), 0.2))
    return g.done(g.emission(color, g.math("MULTIPLY", led, 1.0)))


def sign_material(name, color, seed):
    """Letreiro vertical com símbolos empilhados (anel, quadrado, barras), sem letras: o jeito de
    letreiro de rua, sem escrever nada. A moldura é acesa e os símbolos respiram devagar."""
    g = Graph(name)
    coord = g.node("ShaderNodeTexCoord")
    u, v, _ = g.xyz(coord.outputs["UV"])
    cv = g.math("MULTIPLY", v, 5.0)  # 5 símbolos empilhados
    cell = g.math("FLOOR", cv)
    cy = g.math("SUBTRACT", g.math("FRACT", cv), 0.5)
    cx = g.math("SUBTRACT", u, 0.5)
    kind = g.white(g.combine(cell, float(seed), 0.0)).outputs["Value"]
    r = g.math("SQRT", g.math("ADD", g.math("MULTIPLY", cx, cx), g.math("MULTIPLY", cy, cy)))
    ring = g.between(r, 0.22, 0.34)
    square = g.math("MULTIPLY", g.math("LESS_THAN", g.math("ABSOLUTE", cx), 0.24), g.math("LESS_THAN", g.math("ABSOLUTE", cy), 0.24))
    bars = g.math("MULTIPLY", g.math("LESS_THAN", g.math("ABSOLUTE", cx), 0.3),
                  g.math("LESS_THAN", g.math("FRACT", g.math("MULTIPLY", cy, 4.0)), 0.45))
    shape = g.math("ADD", g.math("MULTIPLY", g.math("LESS_THAN", kind, 0.33), ring),
                   g.math("ADD", g.math("MULTIPLY", g.between(kind, 0.33, 0.66), square),
                          g.math("MULTIPLY", g.math("GREATER_THAN", kind, 0.66), bars)))
    frame = g.math("SUBTRACT", 1.0, g.math("MULTIPLY", g.between(u, 0.06, 0.94), g.between(v, 0.02, 0.98)))
    dim = g.math("ADD", g.math("MULTIPLY", g.wave(LOOP, seed), 0.4), 0.6)
    strength = g.math("ADD", g.math("MULTIPLY", g.math("MULTIPLY", shape, dim), 6.0), g.math("MULTIPLY", frame, 5.0))
    return g.done(g.add(g.bsdf((0.03, 0.03, 0.04), 0.4), g.emission(color, strength)))


def bulbs_material(name, color, spacing, strength):
    """Fio de lâmpadas (beira das pistas): pontos acesos a cada spacing metros (UV x em metros)."""
    g = Graph(name)
    coord = g.node("ShaderNodeTexCoord")
    u, _, _ = g.xyz(coord.outputs["UV"])
    dot = g.math("LESS_THAN", g.math("FRACT", g.math("DIVIDE", u, spacing)), 0.3)
    dark = g.bsdf((0.05, 0.05, 0.06), 0.4, 0.6)
    return g.done(g.add(dark, g.emission(color, g.math("ADD", g.math("MULTIPLY", dot, strength), 0.15))))


def road_material(name):
    """Pista: concreto escuro com o brilho da cidade e uma faixa de luz fina em cada face (UV y de 0 a 1)."""
    g = Graph(name)
    coord = g.node("ShaderNodeTexCoord")
    _, v, _ = g.xyz(coord.outputs["UV"])
    geo = g.node("ShaderNodeNewGeometry")
    color = grime(g, geo.outputs["Position"], (0.06, 0.06, 0.065))
    strip = g.between(v, 0.72, 0.82)
    return g.done(g.add(g.bsdf(color, 0.55, 0.1), city_glow(g, color, g.xyz(geo.outputs["Position"])[2]),
                        g.emission(AMBER, g.math("MULTIPLY", strip, 3.0))))


# ---------------------------------------------------------------- malhas e objetos

collections = {}


def collection(name):
    if name not in collections:
        c = bpy.data.collections.new(name)
        scene.collection.children.link(c)
        collections[name] = c
    return collections[name]


def footprint(kind, w, d):
    """Contorno do prédio visto de cima (sentido anti-horário, centro em 0,0)."""
    if kind == "chamfer":  # quinas cortadas
        c = min(w, d) * rng.uniform(0.15, 0.3)
        return [(-w / 2 + c, -d / 2), (w / 2 - c, -d / 2), (w / 2, -d / 2 + c), (w / 2, d / 2 - c),
                (w / 2 - c, d / 2), (-w / 2 + c, d / 2), (-w / 2, d / 2 - c), (-w / 2, -d / 2 + c)]
    if kind == "cyl":
        n = 20
        return [(w / 2 * math.cos(TAU * i / n), d / 2 * math.sin(TAU * i / n)) for i in range(n)]
    return [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]


UV_TILE = 30.0  # a foto de fachada repete a cada 30 m


def prism(name, pts, h, mat, layer, loc, rot, slope=0.0):
    """Prisma de pé com o contorno pts e altura h. slope inclina o topo (prédio de telhado em rampa)."""
    n = len(pts)
    span = max(abs(x) for x, _ in pts) or 1.0
    verts = [(x, y, 0.0) for x, y in pts] + [(x, y, h + slope * x / span) for x, y in pts]
    faces = [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
    faces += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    # UV em metros / UV_TILE: nas paredes, u anda pelo contorno e v sobe; no teto e no chão, x e y
    per = [0.0]
    for i in range(n):
        per.append(per[-1] + math.dist(pts[i], pts[(i + 1) % n]))
    uvs = []
    for p_i, poly in enumerate(mesh.polygons):
        for li in poly.loop_indices:
            vi = mesh.loops[li].vertex_index
            x, y, z = verts[vi]
            if p_i < 2:
                uvs += [x / UV_TILE, y / UV_TILE]
            else:
                uvs += [(per[p_i - 2] if vi % n == p_i - 2 else per[p_i - 1]) / UV_TILE, z / UV_TILE]
    mesh.uv_layers.new().data.foreach_set("uv", uvs)
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = (0, 0, rot)
    collection(layer).objects.link(obj)
    return obj


def to_world(x, y, rot, lx, ly):
    c, s = math.cos(rot), math.sin(rot)
    return x + lx * c - ly * s, y + lx * s + ly * c


def add_box(name, loc, size, mat, layer, rot=0.0):
    w, d, h = size
    return prism(name, footprint("box", w, d), h, mat, layer, loc, rot)


def add_plane(name, loc, size, rot, mat, layer):
    """Retângulo de pé (UV 0 a 1) virado para a direção rot (rot 0 = olhando para -y, a câmera)."""
    mesh = bpy.data.meshes.new(name)
    w, h = size
    mesh.from_pydata([(-w / 2, 0, 0), (w / 2, 0, 0), (w / 2, 0, h), (-w / 2, 0, h)], [], [(0, 1, 2, 3)])
    mesh.uv_layers.new().data.foreach_set("uv", [0, 0, 1, 0, 1, 1, 0, 1])
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = (0, 0, rot)
    collection(layer).objects.link(obj)
    return obj


def smooth(points, steps=10):
    """Curva suave (Catmull-Rom) passando pelos pontos."""
    out = []
    pts = [points[0], *points, points[-1]]
    for i in range(1, len(pts) - 2):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[i + 1], pts[i + 2]
        for s in range(steps):
            t = s / steps
            out.append(tuple(
                0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t
                       + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t ** 3)
                for k in range(len(p1))))
    out.append(points[-1])
    return out


def sweep(name, path, width, thick, mat, layer):
    """Arrasta um retângulo (width x thick) ao longo do caminho: uma pista, um cabo, um fio de lâmpadas.
    UV: x = metros ao longo do caminho, y = 0 a 1 de uma borda à outra de cada face."""
    verts, dists = [], []
    dist = 0.0
    for i, p in enumerate(path):
        a = path[max(i - 1, 0)]
        b = path[min(i + 1, len(path) - 1)]
        tx, ty = b[0] - a[0], b[1] - a[1]
        length = math.hypot(tx, ty) or 1.0
        sx, sy = -ty / length * width / 2, tx / length * width / 2
        if i:
            dist += math.dist(path[i - 1], p)
        dists.append(dist)
        x, y, z = p
        verts += [(x - sx, y - sy, z), (x + sx, y + sy, z), (x + sx, y + sy, z - thick), (x - sx, y - sy, z - thick)]
    faces, uvs = [], []
    for i in range(len(path) - 1):
        a, b = 4 * i, 4 * (i + 1)
        d0, d1 = dists[i], dists[i + 1]
        for s0, s1 in ((0, 1), (1, 2), (2, 3), (3, 0)):
            faces.append((a + s0, b + s0, b + s1, a + s1))
            uvs += [(d0, 0), (d1, 0), (d1, 1), (d0, 1)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.uv_layers.new().data.foreach_set("uv", [c for pair in uvs for c in pair])
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    collection(layer).objects.link(obj)
    return obj


neon = {c: neon_material(f"neon_{c}", col, s) for c, col, s in
        (("cyan", CYAN, 16), ("magenta", MAGENTA, 14), ("violet", VIOLET, 14), ("amber", AMBER, 12))}
neon_pulse = {c: neon_material(f"neon_{c}_pulse", col, s, True, i * 1.7) for i, (c, col, s) in
              enumerate((("cyan", CYAN, 16), ("magenta", MAGENTA, 14), ("amber", AMBER, 12)))}
SCREEN_COLORS = [
    ((0.9, 0.1, 0.55), (0.25, 0.1, 0.8)),
    ((0.1, 0.75, 0.85), (0.3, 0.1, 0.7)),
    ((0.95, 0.45, 0.1), (0.7, 0.1, 0.2)),
    ((0.9, 0.1, 0.6), (0.1, 0.7, 0.8)),
]
# Poucos materiais repetidos (cada material novo custa tempo de compilação no Eevee)
screens = [screen_material(f"screen_{i}", *SCREEN_COLORS[i % 4], *SCREEN_COLORS[(i + 1 + i // 4) % 4], i) for i in range(8)]
SIGN_COLORS = [MAGENTA, CYAN, AMBER, VIOLET, (1.0, 0.3, 0.3), (0.5, 1.0, 0.8)]
signs = [sign_material(f"sign_{i}", SIGN_COLORS[i % len(SIGN_COLORS)], i) for i in range(12)]


def neon_for(color):
    return neon_pulse[color] if color in neon_pulse and rng.random() < 0.3 else neon[color]


# ---------------------------------------------------------------- modelos baixados (capítulo 6 do tutorial)
# Prédios, pedaços de fachada e máquinas de telhado do pack gratuito do Max Hay (art/assets, fora do git).
ASSETS = Path(__file__).resolve().parent.parent / "assets"


def append_objects(file, prefix):
    """Traz do outro .blend os objetos cujo nome começa com prefix. Ficam numa coleção escondida;
    a cidade usa cópias que dividem a mesma malha (pesa quase nada a mais)."""
    path = ASSETS / file
    if not path.exists():
        print("faltando:", path)
        return []
    with bpy.data.libraries.load(str(path), link=False) as (src, dst):
        dst.objects = [n for n in src.objects if n.startswith(prefix)]
    hidden = collection("asset_src")
    for o in dst.objects:
        hidden.objects.link(o)
    bpy.context.view_layer.layer_collection.children["asset_src"].exclude = True
    return sorted(dst.objects, key=lambda o: o.name)


def night_lights():
    """No pack, as janelas acesas (planos atrás do vidro) vêm desligadas: liga todas, mais fortes
    (o original é para um céu de fim de tarde; aqui é noite fechada)."""
    for m in bpy.data.materials:
        if "_LIGHTS" in m.name and m.node_tree:
            for n in m.node_tree.nodes:
                if n.bl_idname == "ShaderNodeBsdfPrincipled":
                    n.inputs["Alpha"].default_value = 1.0
                if n.bl_idname == "ShaderNodeMath" and n.operation == "MULTIPLY":
                    n.inputs[1].default_value = 7.0


def mesh_box(o):
    """Caixa da malha (sem a escala do objeto): x0, x1, y0, y1, z0, z1."""
    xs, ys, zs = zip(*(tuple(c) for c in o.bound_box))
    return min(xs), max(xs), min(ys), max(ys), min(zs), max(zs)


def instance(src, name, layer, loc, rot, scale):
    obj = bpy.data.objects.new(name, src.data)
    obj.location, obj.rotation_euler, obj.scale = loc, (0, 0, rot), scale
    collection(layer).objects.link(obj)
    return obj


def place(src, name, layer, anchor, at, rot, scale):
    """Põe a cópia de modo que o ponto anchor da malha (x, y, z locais) caia na posição at do mundo."""
    ax, ay, az = anchor[0] * scale[0], anchor[1] * scale[1], anchor[2] * scale[2]
    c, s_ = math.cos(rot), math.sin(rot)
    loc = (at[0] - (ax * c - ay * s_), at[1] - (ax * s_ + ay * c), at[2] - az)
    return instance(src, name, layer, loc, rot, scale)


PACK_BUILDINGS = append_objects("maxhay/City Buildings.blend", "City_Building_")
PACK_PIECES = {}  # estilo -> os 4 pedaços de fachada, de baixo para cima
for o in append_objects("maxhay/City Buildings Modular Pieces.blend", "Building_"):
    PACK_PIECES.setdefault(o.name.split("_Modular")[0], []).append(o)
PIECE_DEPTH = max((mesh_box(o)[3] - mesh_box(o)[2] for ps in PACK_PIECES.values() for o in ps), default=0.0)
PACK_ROOF = append_objects("maxhay/Rooftop Assets.blend", "Rooftop_Airconditioner") + \
    append_objects("maxhay/Rooftop Assets.blend", "Rooftop_Extension")
night_lights()
PACK_FAR = append_objects("maxhay/LowPoly Background Cities.blend", "City_LowPoly_")


def far_city_lights():
    """Capítulo 7 do tutorial: as cidades de fundo do pack são fotos de fachada de dia. Escurece a foto
    e acende as janelas: a parte escura da foto (o vidro) vira luz, só em manchas sorteadas por ruído
    (bairros acesos e apagados), em cores que variam devagar de quente para fria."""
    for m in bpy.data.materials:
        if not (m.name.startswith("Wall_") and m.name.endswith("_LowPoly")) or not m.node_tree:
            continue
        nodes, links = m.node_tree.nodes, m.node_tree.links
        img = next(n for n in nodes if n.bl_idname == "ShaderNodeTexImage")
        bsdf = next(n for n in nodes if n.bl_idname == "ShaderNodeBsdfPrincipled")

        def ramp(src, a, b, flip=False):
            r = nodes.new("ShaderNodeValToRGB")
            r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = a, b
            r.color_ramp.elements[0].color = (1, 1, 1, 1) if flip else (0, 0, 0, 1)
            r.color_ramp.elements[1].color = (0, 0, 0, 1) if flip else (1, 1, 1, 1)
            links.new(src, r.inputs[0])
            return r.outputs["Color"]

        def noise(scale):
            n = nodes.new("ShaderNodeTexNoise")
            n.inputs["Scale"].default_value = scale
            links.new(nodes.new("ShaderNodeNewGeometry").outputs["Position"], n.inputs["Vector"])  # cada prédio diferente
            return n.outputs["Fac"]

        def math(op, a, b):
            n = nodes.new("ShaderNodeMath", )
            n.operation = op
            for i, v in enumerate((a, b)):
                if isinstance(v, float):
                    n.inputs[i].default_value = v
                else:
                    links.new(v, n.inputs[i])
            return n.outputs[0]

        glass = ramp(img.outputs["Color"], 0.07, 0.15, flip=True)  # só o mais escuro da foto -> janela
        lit = math("MULTIPLY", math("MULTIPLY", glass, ramp(noise(0.02), 0.46, 0.54)), 3.5)
        tint = nodes.new("ShaderNodeMix")
        tint.data_type = "RGBA"
        links.new(ramp(noise(0.004), 0.4, 0.6), tint.inputs["Factor"])
        tint.inputs["A"].default_value = (*srgb(WARM_WINDOW), 1)
        tint.inputs["B"].default_value = (*srgb(COOL_WINDOW), 1)
        links.new(tint.outputs["Result"], bsdf.inputs["Emission Color"])
        links.new(lit, bsdf.inputs["Emission Strength"])
        dim = nodes.new("ShaderNodeMix")  # a fachada de dia vira noite
        dim.data_type = "RGBA"
        dim.inputs["Factor"].default_value = 0.85
        links.new(img.outputs["Color"], dim.inputs["A"])
        dim.inputs["B"].default_value = (0, 0, 0, 1)
        links.new(dim.outputs["Result"], bsdf.inputs["Base Color"])


far_city_lights()
def window_cells(src):
    """Cópia da foto de fachada para os nossos prédios: a foto continua dando a textura da parede,
    mas a luz acende só em janelas (células de 3 m por um andar, com moldura escura), sorteadas.
    Sem isso, uma área escura grande da foto virava uma mancha de luz."""
    m = src.copy()
    m.name = src.name.replace("Wall_", "Bldg_")
    g = Graph.__new__(Graph)  # usa os atalhos do Graph num material que já existe
    g.mat, g.nodes, g.links, g._time = m, m.node_tree.nodes, m.node_tree.links, None
    bsdf = next(n for n in g.nodes if n.bl_idname == "ShaderNodeBsdfPrincipled")
    x, y, z = g.xyz(g.node("ShaderNodeNewGeometry").outputs["Position"])
    u, v = g.math("DIVIDE", g.math("ADD", x, y), 3.0), g.math("DIVIDE", z, FLOOR)
    on = g.math("GREATER_THAN", g.white(g.combine(g.math("FLOOR", u), g.math("FLOOR", v))).outputs["Value"], 0.86)
    frame = g.math("MULTIPLY", g.between(g.math("FRACT", u), 0.15, 0.85), g.between(g.math("FRACT", v), 0.22, 0.8))
    g.link(g.math("MULTIPLY", g.math("MULTIPLY", on, frame), 0.8), bsdf.inputs["Emission Strength"])
    return m


FAR_MATS = [window_cells(m) for m in (bpy.data.materials.get(f"Wall_0{i}_LowPoly") for i in range(1, 5)) if m]
print("pack:", len(PACK_BUILDINGS), "prédios,", len(PACK_PIECES), "fachadas,", len(PACK_ROOF), "máquinas")


def pack_building(name, x, y, w, d, h, z0, rot, layer):
    """Um prédio do pack no lugar de uma caixa: o de proporção mais parecida, na escala do lote.
    A altura estica no máximo 25% (mais que isso, os andares ficariam deformados).
    Devolve o tamanho final (largura, fundo, altura)."""
    def ratio(o):
        x0, x1, y0, y1, zb0, zb1 = mesh_box(o)
        return (zb1 - zb0) / max(x1 - x0, y1 - y0)
    src = min(PACK_BUILDINGS, key=lambda o: abs(ratio(o) - h / max(w, d)) + rng.random() * 0.6)
    x0, x1, y0, y1, zb0, zb1 = mesh_box(src)
    sxy = math.sqrt(w * d / ((x1 - x0) * (y1 - y0)))
    sz = min(max(h / (zb1 - zb0), sxy * 0.8), sxy * 1.25)
    place(src, name, layer, ((x0 + x1) / 2, (y0 + y1) / 2, zb0), (x, y, z0), rot, (sxy, sxy, sz))
    return (x1 - x0) * sxy, (y1 - y0) * sxy, (zb1 - zb0) * sz


def lamp(name, loc, color, watts, size, layer="lights"):
    """Luz de verdade (as luzes do material só acendem a si mesmas no Eevee)."""
    light = bpy.data.lights.new(name, "POINT")
    light.energy, light.color, light.shadow_soft_size = watts, srgb(color), size
    obj = bpy.data.objects.new(name, light)
    obj.location = loc
    collection(layer).objects.link(obj)
    return obj

# ---------------------------------------------------------------- marcas inventadas (letreiros com nome)
# Nomes e logos fictícios, criados para esta cidade. Para trocar um nome, edite esta lista:
# (nome em letras latinas, nome em chinês ou japonês para os letreiros verticais, cor, logo)
BRANDS = [
    ("HOTEL BAIZANG", "白藏酒店", AMBER, "diamond"),
    ("YUNQI NOODLES", "云起面馆", (1.0, 0.3, 0.3), "bowl"),
    ("OKKADO", "オッカド", MAGENTA, "circle"),
    ("MIRREL CLINIC", "ミレル", (0.5, 1.0, 0.8), "cross"),
    ("QUENZA", "クエンザ", CYAN, "bolt"),
    ("OSHIRO BANK", "大城銀行", VIOLET, "hex"),
    ("TAVRIK MOTORS", "タヴリク", AMBER, "triangle"),
    ("KARAOKE 88", "卡拉OK", MAGENTA, "star"),
    ("RAMEN", "ラーメン", (1.0, 0.3, 0.3), "bowl"),
    ("OPEN 24H", "営業中", CYAN, None),
]
BAIZANG = BRANDS[0]


def load_font(path):
    return bpy.data.fonts.load(path) if Path(path).exists() else None


FONT_LATIN = load_font("C:/Windows/Fonts/bahnschrift.ttf")  # fontes que já vêm no Windows
FONT_CJK = load_font("C:/Windows/Fonts/msyhbd.ttc")


def unit_shape(kind):
    """Contorno do logo, de -1 a 1 (x para o lado, y para cima)."""
    ring = lambda n, r=1.0, a0=90: [(r * math.cos(math.radians(a0 + 360 * i / n)), r * math.sin(math.radians(a0 + 360 * i / n))) for i in range(n)]
    if kind == "circle":
        return ring(28)
    if kind == "diamond":
        return ring(4)
    if kind == "hex":
        return ring(6, 1.0, 0)
    if kind == "triangle":
        return ring(3)
    if kind == "star":
        return [p for i in range(5) for p in (ring(5)[i], ring(5, 0.45, 126)[i])]
    if kind == "cross":
        a = 0.33
        return [(-a, 1), (a, 1), (a, a), (1, a), (1, -a), (a, -a), (a, -1), (-a, -1), (-a, -a), (-1, -a), (-1, a), (-a, a)]
    if kind == "bolt":
        return [(0.2, 1), (-0.6, -0.1), (-0.05, -0.1), (-0.3, -1), (0.6, 0.15), (0.05, 0.15), (0.4, 1)]
    if kind == "bowl":  # tigela: meia-lua embaixo e a borda reta em cima
        return [(math.cos(math.radians(a)), 0.3 + 0.9 * math.sin(math.radians(a))) for a in range(180, 361, 15)]
    return []


brand_mats = {}


def brand_mat(color):
    if color not in brand_mats:  # um material por cor (cada material novo custa tempo no Eevee)
        brand_mats[color] = neon_material(f"brand_{len(brand_mats)}", color, 9)
    return brand_mats[color]


sign_board_mat = plain_material("sign_board", (0.025, 0.025, 0.03), 0.45, 0.4, 0.3)


def text_obj(name, body, font, size, mat, layer, loc, rot):
    """Letras de verdade (3D, um pouco de espessura), de pé e viradas como os planos (rot 0 = para -y)."""
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = body
    if font:
        cu.font = font
    cu.size, cu.extrude, cu.space_line = size, size * 0.04, 0.92
    cu.align_x, cu.align_y = "CENTER", "CENTER"
    cu.materials.append(mat)
    obj = bpy.data.objects.new(name, cu)
    obj.location = loc
    obj.rotation_euler = (math.radians(90), 0, rot)
    collection(layer).objects.link(obj)
    return obj


def logo_obj(name, kind, loc, size, rot, mat, layer):
    """Logo em tubo de neon (uma curva com espessura)."""
    pts = unit_shape(kind)
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution = "3D", size * 0.035, 2
    sp = cu.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for p, (px, pz) in zip(sp.points, pts):
        p.co = (px * size / 2, 0, pz * size / 2, 1)
    sp.use_cyclic_u = True
    cu.materials.append(mat)
    obj = bpy.data.objects.new(name, cu)
    obj.location, obj.rotation_euler = loc, (0, 0, rot)
    collection(layer).objects.link(obj)
    return obj


def brand_sign(name, brand, cx, cy, z, w, h, rot, layer, vertical=True, script=None):
    """Letreiro de marca: placa escura, moldura de neon, logo e nome. Vertical: letras empilhadas
    (chinês/japonês quando há fonte). Horizontal: logo à esquerda e o nome em letras latinas."""
    latin, cjk, color, logo = brand
    mat, d = brand_mat(color), 0.3
    add_box(f"{name}_board", (cx, cy, z), (w, d, h), sign_board_mat, layer, rot)
    front = lambda lx, extra=0.0: to_world(cx, cy, rot, lx, -(d / 2 + 0.03 + extra))
    t = min(w, h) * 0.035 + 0.04  # espessura do neon da moldura
    for k, (lx, lz, bw, bh) in enumerate([(0, h - t, w, t), (0, 0, w, t), (-(w - t) / 2, 0, t, h), ((w - t) / 2, 0, t, h)]):
        add_box(f"{name}_frame{k}", (*front(lx), z + lz), (bw, 0.05, bh), mat, layer, rot)
    if vertical:
        use_cjk = FONT_CJK is not None and (script == "cjk" or script is None and rng.random() < 0.6)
        body = cjk if use_cjk else latin.split()[-1] if len(latin.split()[-1]) > 2 else latin.replace(" ", "")
        chars = body.replace(" ", "")
        logo_h = w * 0.62 if logo else 0.0
        room = h - logo_h - 4 * t
        size = min(w * 0.66, room / (len(chars) * 0.98))
        text_obj(f"{name}_text", "\n".join(chars), FONT_CJK if use_cjk else FONT_LATIN, size, mat, layer,
                 (*front(0), z + 2 * t + room / 2), rot)
        if logo:
            logo_obj(f"{name}_logo", logo, (*front(0, 0.05), z + h - 2 * t - logo_h / 2), logo_h * 0.8, rot, mat, layer)
    else:
        logo_w = h * 0.75 if logo else 0.0
        room = w - logo_w - 4 * t
        size = min(h * 0.55, room / (len(latin) * 0.56))
        text_obj(f"{name}_text", latin, FONT_LATIN, size, mat, layer, (*front(logo_w / 2), z + h / 2), rot)
        if logo:
            logo_obj(f"{name}_logo", logo, (*front(-w / 2 + 2 * t + logo_w / 2, 0.05), z + h / 2), logo_w * 0.7, rot, mat, layer)


def roof_sign(name, brand, b, scale=0.9):
    """Letreiro grande em pé no telhado, virado para a câmera, em cima de uma base escura."""
    (cx, cy), _, top_z = b["top"]
    w = min(b["w"], b["d"]) * scale
    h = max(2.5, w * 0.2)
    rot = math.atan2(CAM[0] - cx, -(CAM[1] - cy))
    add_box(f"{name}_base", (cx, cy, top_z), (w * 0.9, 1.2, h * 0.35), sign_board_mat, b["cls"], rot)
    brand_sign(name, brand, cx, cy, top_z + h * 0.35, w, h, rot, b["cls"], vertical=False)


def photo_material(name, stem, tile, wet=0.0, uv=False):
    """Material de foto do Poly Haven (cor, aspereza e relevo), repetido a cada tile metros no chão.
    wet: quanto do chão vira poça (espelho que reflete o neon). Sem os arquivos, devolve None."""
    folder = ASSETS / "textures" / "textures"
    if not (folder / f"{stem}_diff_2k.jpg").exists():
        return None
    g = Graph(name)
    pos = g.node("ShaderNodeNewGeometry").outputs["Position"]
    x, y, _ = g.xyz(pos)
    # no chão: x e y do mundo; nas paredes (uv=True): o UV da malha, já em metros / tile
    uv = g.node("ShaderNodeTexCoord").outputs["UV"] if uv else g.combine(g.math("DIVIDE", x, tile), g.math("DIVIDE", y, tile))

    def image(file, data):
        n = g.node("ShaderNodeTexImage")
        path = folder / file
        if not path.exists():  # alguns mapas vêm em .exr em vez de .jpg
            path = path.with_suffix(".exr")
        n.image = bpy.data.images.load(str(path), check_existing=True)
        if data:  # aspereza e relevo são números, não cor
            n.image.colorspace_settings.name = "Non-Color"
        g.link(uv, n.inputs["Vector"])
        return n.outputs["Color"]

    puddle = g.math("GREATER_THAN", g.noise(pos, 0.3, 3.0), 1.0 - wet * 0.75)
    rough = g.math("ADD", g.math("MULTIPLY", image(f"{stem}_rough_2k.jpg", True), g.math("SUBTRACT", 1.0, puddle)),
                   g.math("MULTIPLY", puddle, 0.04))
    nmap = g.node("ShaderNodeNormalMap")
    nmap.inputs["Strength"].default_value = 0.7
    g.link(image(f"{stem}_nor_gl_2k.exr", True), nmap.inputs["Color"])
    b = g.node("ShaderNodeBsdfPrincipled")
    g.link(g.mix(g.math("MULTIPLY", puddle, 0.55), image(f"{stem}_diff_2k.jpg", False), (0.0, 0.0, 0.0)), b.inputs["Base Color"])
    g.link(rough, b.inputs["Roughness"])
    g.link(nmap.outputs["Normal"], b.inputs["Normal"])
    return g.done(b.outputs[0])


def mesh_object(name, verts, faces, mat, layer, uvs=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    if uvs:  # uvs: um (u, v) por vértice
        mesh.uv_layers.new().data.foreach_set("uv", [c for lp in mesh.loops for c in uvs[lp.vertex_index]])
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    collection(layer).objects.link(obj)
    return obj



cable_mat = plain_material("cable", (0.015, 0.015, 0.017), 0.5, 0.1, 0.2)
pipe_mat = plain_material("pipe", (0.09, 0.07, 0.055), 0.45, 0.7, 0.7)
bulb_mat = brand_mat(WARM_WINDOW)


def tube(name, pts, radius, mat, layer):
    """Cano ou fio: uma curva passando pelos pontos, com espessura."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution = "3D", radius, 1
    sp = cu.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for p, (x, y, z) in zip(sp.points, pts):
        p.co = (x, y, z, 1)
    cu.materials.append(mat)
    obj = bpy.data.objects.new(name, cu)
    collection(layer).objects.link(obj)
    return obj


def sag(a, b, droop, n=16):
    """Pontos de um fio pendurado de a até b, caindo droop metros no meio."""
    return [(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t) - droop * 4 * t * (1 - t))
            for t in (i / n for i in range(n + 1))]


def bulbs(name, pts, step, size, mat, layer):
    """Lâmpadas penduradas ao longo do fio (uma malha só com vários cubinhos)."""
    verts, faces, left = [], [], 0.0
    for a, b in zip(pts, pts[1:]):
        seg = math.dist(a, b)
        while left < seg:
            t = left / seg
            cx, cy, cz = (lerp(a[i], b[i], t) for i in range(3))
            k = len(verts)
            verts += [(cx + dx * size, cy + dy * size, cz - 0.3 + dz * size) for dz in (-1, 1) for dy in (-1, 1) for dx in (-1, 1)]
            faces += [(k, k + 1, k + 3, k + 2), (k + 4, k + 6, k + 7, k + 5), (k, k + 4, k + 5, k + 1),
                      (k + 2, k + 3, k + 7, k + 6), (k, k + 2, k + 6, k + 4), (k + 1, k + 5, k + 7, k + 3)]
            left += step
        left -= seg
    if verts:
        mesh_object(name, verts, faces, mat, layer)



# ---------------------------------------------------------------- o voo da câmera
# (x, y, z), inclinação (90 = olhando reto para a frente), giro, lente (mm), deslocamento do quadro para cima
# Abre na cidade inteira (como a referência) e desce, para a direita, até a rua da favela.
CAM_KEYS = [
    ((-30, -850, 170), 82, 0, 24, 0.0),
    ((100, -740, 130), 83, -3, 28, 0.05),
    ((300, -640, 62), 85, -3, 27, 0.04),
    ((440, -560, 22), 88, 0, 25, 0.03),
    ((440, -455, 3.5), 94, 0, 22, 0.0),
]
CAM = CAM_KEYS[0][0]
CAM_SAMPLES = smooth([(*p, *rest) for p, *rest in CAM_KEYS], 40)
FAVELA = (-450.0, 900.0, -820.0, -255.0)  # x0, x1, y0, y1: o bairro baixo, do canal até a direita


def clearance(x, y, z):
    """Altura da câmera acima do chão (usada para a velocidade do voo)."""
    return z


spots = []  # (x, y, raio) de tudo que já ocupa o chão


def free(x, y, r):
    return all(math.hypot(x - a, y - b) > r + c for a, b, c in spots)


# ---------------------------------------------------------------- o chão e o canal
# A terra é um polígono só, com um recorte embaixo à esquerda: o canal, com a margem em diagonal.
TEX = ASSETS / "textures" / "textures"
SHORE = [(-1600, -240), (-120, -240), (-462, -1000)]  # a borda do canal (cais)
land = [SHORE[0], SHORE[1], SHORE[2], (1600, -1000), (1600, 1100), (-1600, 1100)]
ground_mat = photo_material("ground", "asphalt_02", 9.0, wet=0.35) or plain_material("ground", (0.04, 0.04, 0.045))
mesh_object("ground", [(x, y, 0.0) for x, y in land], [tuple(range(len(land)))], ground_mat, "ground")
quay_mat = plain_material("quay", (0.07, 0.07, 0.075), 0.8, 0.0, 0.7)
for k, (a, b) in enumerate(zip(SHORE, SHORE[1:])):  # o muro do cais, de 0 a 6 m abaixo do chão
    mesh_object(f"quay{k}", [(*a, 0.0), (*b, 0.0), (*b, -6.0), (*a, -6.0)], [(0, 1, 2, 3)], quay_mat, "ground")
far_ground = plain_material("far_ground", (0.02, 0.02, 0.025), 0.9, 0.0, 0.3)
add_box("far_ground", (0, 2500, -0.6), (12000, 2800, 0.1), far_ground, "ground")

wg = Graph("water")
wpos = wg.node("ShaderNodeNewGeometry").outputs["Position"]
wx, wy, _ = wg.xyz(wpos)
wbump = wg.node("ShaderNodeBump")
wbump.inputs["Strength"].default_value = 0.2
wg.link(wg.noise(wg.combine(wg.math("MULTIPLY", wx, 0.06), wg.math("MULTIPLY", wy, 0.4)), 3.0, 2.0), wbump.inputs["Height"])
w_shader = wg.bsdf((0.004, 0.005, 0.007), 0.03, 0.0, 0.9)
wg.link(wbump.outputs["Normal"], w_shader.node.inputs["Normal"])
water_mat = wg.done(w_shader)
add_box("water", (-900, -665, -3.0), (1600, 870, 0.2), water_mat, "ground")


# ---------------------------------------------------------------- a via expressa elevada
# Passa entre a favela e os megaprédios, por cima do canal, como na referência.
road_mat = road_material("road")
lamp_mat = bulbs_material("road_lamps", AMBER, 12.0, 12.0)
pillar_mat = plain_material("pillar", (0.06, 0.06, 0.065), 0.7, 0.1)


def offset(path, d):
    """O mesmo caminho, deslocado d metros para o lado (para as linhas de luz nas bordas)."""
    out = []
    for i, (x, y, z) in enumerate(path):
        a, b = path[max(i - 1, 0)], path[min(i + 1, len(path) - 1)]
        tx, ty = b[0] - a[0], b[1] - a[1]
        n = math.hypot(tx, ty) or 1.0
        out.append((x - ty / n * d, y + tx / n * d, z))
    return out


hw = smooth([(-1700, -140, 24), (-800, -165, 24), (-150, -205, 22), (300, -195, 22), (900, -130, 26), (1700, -70, 28)], 14)
sweep("highway", hw, 24, 2.2, road_mat, "road")
for side in (-11.5, 11.5):
    sweep(f"highway_lamps{side}", [(x, y, z + 1.2) for x, y, z in offset(hw, side)], 0.5, 0.5, lamp_mat, "road")
walked = 0.0
for k, (a, b) in enumerate(zip(hw, hw[1:])):
    walked += math.dist(a, b)
    if walked > 48:
        walked = 0.0
        add_box(f"hw_pillar{k}", (b[0], b[1], -6), (5, 5, b[2] - 2.2 + 6), pillar_mat, "road")
for p in hw[::3]:
    spots.append((p[0], p[1], 16))


# ---------------------------------------------------------------- prédios de verdade: o Buildify
# Gerador grátis de prédios (Geometry Nodes, art/assets/buildify): monta paredes, janelas, pilares, varandas,
# placas e máquinas no telhado, peça por peça (módulos de 3 x 3 m), em cima de um contorno.
BUILDIFY = ASSETS / "buildify" / "buildify_1.0.blend"
BFY_TREE, BFY_IDS = None, {}
if BUILDIFY.exists():
    with bpy.data.libraries.load(str(BUILDIFY), link=False) as (src, dst):
        dst.objects = ["building_base"]
    BFY_TREE = dst.objects[0].modifiers[0].node_group
    BFY_IDS = {it.name.strip(" -"): it.identifier for it in BFY_TREE.interface.items_tree
               if getattr(it, "in_out", "") == "INPUT"}
else:
    print("faltando:", BUILDIFY)


def regraph(mat):
    """Usa os atalhos do Graph num material que já existe (apaga os nós dele)."""
    g = Graph.__new__(Graph)
    g.mat, g.nodes, g.links, g._time = mat, mat.node_tree.nodes, mat.node_tree.links, None
    g.nodes.clear()
    g.out = g.nodes.new("ShaderNodeOutputMaterial")
    return g


def concrete(mat, tint, roof=False):
    """Concreto de foto (Poly Haven), escuro, com cor que muda um pouco de um prédio para outro
    e o brilho da cidade vindo de baixo."""
    g = regraph(mat)
    pos = g.node("ShaderNodeNewGeometry").outputs["Position"]
    x, y, z = g.xyz(pos)
    # nas paredes: (x + y, z) cobre as quatro faces; no telhado: (x, y)
    uv = g.node("ShaderNodeVectorMath", operation="DIVIDE")
    g.link(g.combine(x, y) if roof else g.combine(g.math("ADD", x, y), z), uv.inputs[0])
    uv.inputs[1].default_value = (7.0, 7.0, 7.0)
    img = g.node("ShaderNodeTexImage")
    img.image = bpy.data.images.load(str(TEX / "concrete_wall_003_diff_2k.jpg"), check_existing=True)
    g.link(uv.outputs[0], img.inputs["Vector"])
    region = g.noise(pos, 0.006, 1.0)  # uns 150 m: cada prédio puxa para um tom
    tone = g.mix(g.math("MULTIPLY", g.math("SUBTRACT", region, 0.3), 2.5, clamp=True), tint,
                 (tint[0] * 0.8, tint[1] * 0.9, tint[2] * 1.15))
    color = g.node("ShaderNodeMix", data_type="RGBA", blend_type="MULTIPLY")
    color.inputs["Factor"].default_value = 1.0
    g.link(img.outputs["Color"], color.inputs["A"])
    g.link(tone, color.inputs["B"])
    col = color.outputs["Result"]
    # luz das ruas subindo: acende as faces viradas para baixo e para a câmera (o lado de baixo das varandas,
    # as molduras), como um sol fraco vindo de baixo, mas só nestes prédios (a favela não recebe)
    to_light = g.node("ShaderNodeVectorMath", operation="DOT_PRODUCT")
    g.link(g.node("ShaderNodeNewGeometry").outputs["Normal"], to_light.inputs[0])
    to_light.inputs[1].default_value = (-0.21, -0.45, -0.87)
    up = g.math("MAXIMUM", to_light.outputs["Value"], 0.0)
    warm = g.node("ShaderNodeMix", data_type="RGBA", blend_type="MULTIPLY")
    warm.inputs["Factor"].default_value = 1.0
    g.link(col, warm.inputs["A"])
    warm.inputs["B"].default_value = rgba((1.0, 0.72, 0.5))
    uplight = g.emission(warm.outputs["Result"], g.math("MULTIPLY", up, 0.7))
    return g.done(g.add(g.bsdf(col, 0.85, 0.0, 0.4), city_glow(g, col, z, 0.7), uplight))


def windows(mat):
    """As janelas do Buildify à noite. Cada módulo é uma cópia, e a cópia tem um número sorteado só dela
    (Object Info > Random): ele decide se a sala está acesa, a cor e a força da luz. Andares inteiros
    ficam mais ou menos acesos, o que desenha faixas na fachada (como nos prédios de escritório)."""
    g = regraph(mat)
    rnd = g.node("ShaderNodeObjectInfo").outputs["Random"]
    pos = g.node("ShaderNodeNewGeometry").outputs["Position"]
    x, y, z = g.xyz(pos)

    def prop(key):  # número guardado no prédio (o objeto que gera as peças): ver building_style()
        return g.node("ShaderNodeAttribute", attribute_type="INSTANCER", attribute_name=key).outputs["Fac"]

    lit, band, seed = prop("lit"), prop("band"), prop("seed")
    floor_r = g.white(g.combine(g.math("FLOOR", g.math("DIVIDE", z, 3.0)), seed)).outputs["Value"]
    # apartamentos: janelas soltas, umas acesas aqui e ali (mais num andar, menos no outro)
    home = g.math("LESS_THAN", rnd, g.math("MULTIPLY", lit, g.math("ADD", g.math("MULTIPLY", floor_r, 1.0), 0.5)))
    # escritórios: andares inteiros acesos ou apagados (faixas na fachada)
    office = g.math("MULTIPLY", g.math("LESS_THAN", floor_r, g.math("MULTIPLY", lit, 1.4)), g.math("GREATER_THAN", rnd, 0.08))
    on = g.mix(band, g.combine(home, home, home), g.combine(office, office, office))
    on = g.xyz(on)[0]
    r2 = g.math("FRACT", g.math("MULTIPLY", rnd, 7.31))
    r3 = g.math("FRACT", g.math("MULTIPLY", rnd, 13.7))
    # cores de sala: amarelada (lâmpada comum), branca, fria e o azul fraco de uma TV ligada
    color = g.mix(g.math("GREATER_THAN", r2, 0.8), g.mix(r2, WARM_WINDOW, (1.0, 0.9, 0.78)), COOL_WINDOW)
    color = g.mix(g.math("GREATER_THAN", r2, 0.93), color, (0.35, 0.5, 1.0))
    color = g.mix(band, color, (0.78, 0.93, 1.0))
    # força bem variada: a maioria fraca (cortina, luz do corredor) e poucas fortes
    strength = g.math("MULTIPLY", on, g.math("ADD", g.math("MULTIPLY", g.math("MULTIPLY", r3, r3), 2.6), 0.35))
    glass = g.bsdf((0.012, 0.016, 0.024), 0.04, 0.0, 0.9)
    return g.done(g.add(glass, g.emission(color, strength)))


def neon_proxy(mat, color, strength):
    g = regraph(mat)
    return g.done(g.add(g.bsdf((0.02, 0.02, 0.02), 0.4), g.emission(color, strength)))


if BFY_TREE:
    M = bpy.data.materials
    for key, tint in (("proxy_mat_stone", (0.55, 0.52, 0.5)), ("proxy_mat_yellow", (0.45, 0.45, 0.48)),
                      ("proxy_mat_white", (0.6, 0.6, 0.62)), ("proxy_mat_grey", (0.3, 0.3, 0.32))):
        if key in M:
            concrete(M[key], tint)
    if "proxy_mat_roof" in M:
        concrete(M["proxy_mat_roof"], (0.2, 0.2, 0.21), roof=True)
    if "proxy_mat_general_reflective" in M:
        windows(M["proxy_mat_general_reflective"])
    for key, color, s in (("proxy_mat_orange", AMBER, 6.0), ("proxy_mat_blue", CYAN, 6.0)):
        if key in M:
            neon_proxy(M[key], color, s)


def buildify(name, pts, floors, loc, rot, layer):
    """Um prédio do Buildify no contorno pts (anti-horário, em metros), com floors andares de 3 m."""
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([(x, y, 0.0) for x, y in pts], [], [tuple(range(len(pts)))])
    obj = bpy.data.objects.new(name, mesh)
    obj.location, obj.rotation_euler = loc, (0, 0, rot)
    collection(layer).objects.link(obj)
    if not BFY_TREE:  # sem o Buildify: só a caixa, com o concreto
        obj.modifiers.new("solid", "SOLIDIFY").thickness = -floors * 3.0
        return obj
    mod = obj.modifiers.new("buildify", "NODES")
    mod.node_group = BFY_TREE
    inp = mod.properties.inputs
    # com o mínimo igual ao máximo, o sorteio do Buildify sempre dá o número de andares que pedimos
    for key, value in (("BLOSM or ADE", True), ("Randomize floor numbers", True), ("Min number of floors", floors),
                       ("Max number of floors", floors), ("Module width", 3.0), ("Module height", 3.0)):
        getattr(inp, BFY_IDS[key]).value = value
    return obj


def building_style(obj, lit, band):
    """Guarda no prédio quanto dele está aceso (lit), se é de escritório (band: andares inteiros) e uma semente."""
    obj["lit"], obj["band"], obj["seed"] = lit, band, rng.random() * 100


def snap3(v):
    return max(9.0, round(v / 3.0) * 3.0)  # medidas em módulos inteiros de 3 m (as peças encaixam certinho)


MEGAS = []  # cada degrau de cada megaprédio: x, y, giro, largura, fundo, base e topo


def megablock(name, x, y, w, d, floors, steps, rot=0.0, layer="mega"):
    """Megaprédio em degraus: cada parte de cima é menor e um pouco deslocada, com telhados no meio do caminho."""
    z, parts = 0.0, []
    style = (rng.uniform(0.2, 0.45), 1.0) if rng.random() < 0.35 else (rng.uniform(0.2, 0.45), 0.0)
    shares = {1: [1.0], 2: [0.62, 0.38], 3: [0.5, 0.32, 0.18]}[steps]
    cx, cy = x, y
    for k, share in enumerate(shares):
        f = max(3, int(floors * share))
        ww, dd = snap3(w), snap3(d)
        kind = "chamfer" if (k and rng.random() < 0.35) else "box"
        part = buildify(f"{name}_{k}", footprint(kind, ww, dd), f, (cx, cy, z), rot, layer)
        building_style(part, *style)
        parts.append({"x": cx, "y": cy, "rot": rot, "w": ww, "d": dd, "z0": z, "z1": z + f * 3.0, "name": f"{name}_{k}"})
        z += f * 3.0
        nw, nd = w * rng.uniform(0.62, 0.8), d * rng.uniform(0.7, 0.85)
        cx, cy = to_world(cx, cy, rot, rng.uniform(-(w - nw) / 2, (w - nw) / 2) * 0.8, rng.uniform(0, (d - nd) / 2))
        w, d = nw, nd
    spots.append((x, y, max(parts[0]["w"], parts[0]["d"]) * 0.55))
    MEGAS.append(parts)
    return parts


# (x, y, largura, fundo, andares, degraus, giro): três fileiras, a de trás mais alta e mais apagada pela névoa
MEGA_LAYOUT = [
    (-560, 40, 120, 72, 95, 2, 0.0), (-330, 70, 105, 78, 70, 2, 0.05), (-90, 20, 156, 90, 52, 2, 0.0),
    (170, 60, 114, 84, 78, 3, -0.04), (420, 10, 150, 96, 88, 3, 0.0), (660, 90, 108, 78, 66, 2, 0.06),
    (-700, 380, 126, 90, 110, 2, 0.0), (-430, 340, 114, 84, 120, 3, 0.03), (-180, 400, 96, 84, 135, 2, 0.0),
    (60, 330, 132, 96, 105, 3, 0.0), (300, 420, 108, 84, 140, 2, -0.03), (540, 360, 126, 90, 118, 3, 0.0),
    (790, 430, 114, 84, 100, 2, 0.0),
    (-520, 820, 140, 100, 150, 2, 0.0), (-120, 880, 120, 100, 165, 3, 0.0), (300, 800, 140, 100, 150, 2, 0.0),
    (700, 900, 130, 100, 140, 2, 0.0),
]
for n, (x, y, w, d, f, st, rot) in enumerate(MEGA_LAYOUT):
    megablock(f"mega{n}", x, y, w, d, f, st, rot)


# ---------------------------------------------------------------- prédios médios entre os megaprédios
# Prédios do pack do Max Hay e Buildify mais baixos, para dar profundidade e esconder o chão.
mids = 0


def mid_building(x, y, h, layer="mid"):
    global mids
    w, d = rng.uniform(30, 60), rng.uniform(26, 48)
    r = max(w, d) * 0.55
    if not free(x, y, r):
        return
    rot = rng.uniform(-0.06, 0.06)
    if PACK_BUILDINGS and rng.random() < 0.4:
        pack_building(f"mid{mids}", x, y, w, d, h, 0.0, rot, layer)
    else:
        building_style(buildify(f"mid{mids}", footprint("box", snap3(w), snap3(d)), max(4, int(h / 3)), (x, y, 0.0), rot, layer),
                       rng.uniform(0.1, 0.3), 0.0)
    spots.append((x, y, r))
    mids += 1


for _ in range(900):  # a faixa logo atrás da via expressa e os vãos entre as fileiras
    x, y = rng.uniform(-1300, 1300), rng.uniform(-150, 700)
    mid_building(x, y, rng.uniform(25, 95) * (1.4 if y > 250 else 1.0))
for _ in range(200):  # a margem de lá do canal, à esquerda
    mid_building(rng.uniform(-1500, -500), rng.uniform(-235, -150), rng.uniform(18, 60))


# ---------------------------------------------------------------- longe: fotos de cidade coladas em caixas
# O truque do vídeo: de longe, uma foto de fachada numa caixa já parece prédio (com as janelas acesas por cima).
if FAR_MATS:
    for k in range(70):
        x, y = rng.uniform(-2200, 2200), rng.uniform(1150, 1700)
        w, h = rng.uniform(50, 120), rng.uniform(90, 420)
        prism(f"far_box{k}", footprint("box", w, w * rng.uniform(0.6, 1.0)), h, rng.choice(FAR_MATS), "far",
              (x, y, 0.0), rng.uniform(-0.1, 0.1))
for src, (fx, fy, fr) in zip(PACK_FAR, [(-1500, 2300, 0.0), (900, 2500, 0.5), (-3500, 3300, 0.2), (3200, 3200, -0.3)]):
    x0, x1, y0, y1, z0, z1 = mesh_box(src)
    place(src, f"far_{src.name}", "far", ((x0 + x1) / 2, (y0 + y1) / 2, z0), (fx, fy, 0.0), fr, (1.0, 1.0, 1.0))


# ---------------------------------------------------------------- letreiros, telões, mastros e feixes de luz
def front(part, lx, out=1.2):
    """Ponto na fachada da frente (virada para a câmera) do degrau part, lx metros para o lado."""
    return to_world(part["x"], part["y"], part["rot"], lx, -(part["d"] / 2 + out))


sign_count = 0
for n, parts in enumerate(MEGAS):
    base = parts[0]
    far_row = base["y"] > 700
    # telão grande na fachada da frente (arte abstrata, cores passeando devagar)
    if rng.random() < (0.35 if far_row else 0.7):
        p = rng.choice(parts)
        sw = p["w"] * rng.uniform(0.35, 0.6)
        sh = sw * rng.uniform(0.45, 0.8)
        z = rng.uniform(p["z0"] + (p["z1"] - p["z0"]) * 0.45, p["z1"] - sh - 3)
        lx = rng.uniform(-(p["w"] - sw) / 2, (p["w"] - sw) / 2)
        add_plane(f"screen{n}", (*front(p, lx), z), (sw, sh), p["rot"], screens[n % len(screens)], "signs")
    # letreiro vertical de marca na quina da frente
    if not far_row and rng.random() < 0.8:
        brand = BRANDS[sign_count % len(BRANDS)]
        sign_count += 1
        h = min(70.0, (base["z1"] - base["z0"]) * 0.45)
        side = rng.choice((-1, 1))
        brand_sign(f"vsign{n}", brand, *front(base, side * (base["w"] / 2 - 6), 1.0),
                   rng.uniform(25, max(26, base["z1"] - h - 10)), 9.0, h, base["rot"], "signs", script="cjk")
    # letreiro com o nome no telhado de um dos degraus
    if rng.random() < 0.6:
        p = rng.choice(parts[1:] or parts)
        brand = BRANDS[sign_count % len(BRANDS)]
        sign_count += 1
        w = min(p["w"] * 0.7, 60.0)
        cx, cy = to_world(p["x"], p["y"], p["rot"], 0, -p["d"] * 0.3)
        brand_sign(f"rsign{n}", brand, cx, cy, p["z1"] + 2, w, w * 0.2, p["rot"], "signs", vertical=False)

# faixas de LED atravessando a fachada da frente e contorno de luz no topo de alguns degraus
strip_mats = [neon["cyan"], neon["amber"], neon_material("led_white", (0.85, 0.95, 1.0), 10)]
for n, parts in enumerate(MEGAS):
    for p in parts:
        mat = rng.choice(strip_mats)
        if rng.random() < 0.55:
            for j in range(rng.randint(1, 4)):
                z = p["z0"] + 3.0 * rng.randint(4, max(5, int((p["z1"] - p["z0"]) / 3) - 2))
                add_box(f"strip_{p['name']}_{j}", (*front(p, 0, 0.5), z), (p["w"] + 0.6, 0.3, 0.5), mat, "signs", p["rot"])
        if rng.random() < 0.4:
            for j, (lx, ly, bw, bd) in enumerate([(0, -p["d"] / 2, p["w"], 0.4), (0, p["d"] / 2, p["w"], 0.4),
                                                    (-p["w"] / 2, 0, 0.4, p["d"]), (p["w"] / 2, 0, 0.4, p["d"])]):
                add_box(f"crown_{p['name']}_{j}", (*to_world(p["x"], p["y"], p["rot"], lx, ly), p["z1"] + 0.5),
                        (bw, bd, 0.6), mat, "signs", p["rot"])

# névoa acesa em cima do centro (o laranja do céu na referência) e um brilho verde-água embaixo, à direita
for k, (loc, color, watts) in enumerate([((0, 700, 420), (1.0, 0.55, 0.25), 6e6), ((-450, 500, 300), (1.0, 0.6, 0.3), 2.5e6),
                                         ((520, 120, 120), (0.3, 0.85, 0.85), 1.5e6)]):
    haze = lamp(f"haze{k}", loc, color, watts, 30.0, "signs").data
    haze.use_shadow = False  # sombra da cidade inteira trava a placa de vídeo
    haze.specular_factor = 0.0  # não aparece refletida na água nem nos vidros

# três mastros altos no topo dos maiores, com letreiro vertical, luz piscando e um feixe para o céu
beacon = beacon_material("beacon", 0.0)
mast_mat = plain_material("mast", (0.05, 0.05, 0.055), 0.5, 0.6)
for k, n in enumerate((8, 10, 14)):
    top = MEGAS[n][-1]
    x, y, z = top["x"], top["y"], top["z1"]
    mh = rng.uniform(110, 160)
    add_box(f"mast{k}", (x, y, z), (3.5, 3.5, mh), mast_mat, "signs")
    add_box(f"mast{k}_tip", (x, y, z + mh), (1.2, 1.2, 4), beacon, "signs")
    brand = (BAIZANG, BRANDS[4], BRANDS[5])[k]
    brand_sign(f"mast{k}_sign", brand, x, y - 3, z + mh * 0.25, 12.0, mh * 0.6, 0.0, "signs", script="cjk")
    beam = bpy.data.lights.new(f"beam{k}", "SPOT")
    beam.energy, beam.color = 4e6, srgb((CYAN, AMBER, (0.9, 0.95, 1.0))[k])
    beam.spot_size, beam.spot_blend, beam.shadow_soft_size = math.radians(5), 0.4, 0.5
    beam.use_shadow = False
    beam_obj = bpy.data.objects.new(f"beam{k}", beam)
    beam_obj.location = (x, y, z + mh + 2)
    beam_obj.rotation_euler = (math.pi + rng.uniform(-0.08, 0.08), rng.uniform(-0.08, 0.08), 0)
    collection("signs").objects.link(beam_obj)

# passarelas entre megaprédios vizinhos da mesma fileira, com uma linha de luz embaixo
bridge_mat = plain_material("bridge", (0.05, 0.05, 0.055), 0.6, 0.4)
rows = [MEGAS[0:6], MEGAS[6:13]]
for row in rows:
    for a, b in zip(row, row[1:]):
        pa, pb = a[0], b[0]
        x0, x1 = pa["x"] + pa["w"] / 2, pb["x"] - pb["w"] / 2
        if x1 - x0 < 8:
            continue
        for j in range(rng.randint(1, 2)):
            z = rng.uniform(40, min(pa["z1"], pb["z1"]) - 20)
            y = rng.uniform(max(pa["y"] - pa["d"] / 2, pb["y"] - pb["d"] / 2) + 8, min(pa["y"], pb["y"]))
            add_box(f"skybridge_{pa['name']}_{j}", ((x0 + x1) / 2, y, z), (x1 - x0 + 4, 9, 5), bridge_mat, "mega")
            add_box(f"skybridge_{pa['name']}_{j}_led", ((x0 + x1) / 2, y - 4.6, z + 0.4), (x1 - x0, 0.2, 0.5),
                    neon[rng.choice(("cyan", "amber"))], "mega")


# ---------------------------------------------------------------- a favela (embaixo, à direita)
# Barracos de 1 a 5 andares, empilhados meio tortos e apertados ao longo de vielas. Uma rua principal desce
# até a via expressa: é por ela que a câmera entra no fim do voo. São milhares de caixas, então cada material
# vira uma malha só (monta em segundos e pesa pouco). Janelas, portas e lojas são peças de verdade na parede.

class Builder:
    """Junta muitas caixas numa malha só. Cada face guarda uma cor (tint) e UV em metros."""

    def __init__(self):
        self.verts, self.faces, self.uvs, self.cols = [], [], [], []

    def quad(self, pts, uv, col):
        k = len(self.verts)
        self.verts += pts
        self.faces.append(tuple(range(k, k + len(pts))))
        self.uvs.append(uv)
        self.cols.append(col)

    def box(self, cx, cy, z0, w, d, h, rot, col, top=True, bottom=False):
        c, s = math.cos(rot), math.sin(rot)
        ring = [(cx + lx * c - ly * s, cy + lx * s + ly * c) for lx, ly in
                ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2))]
        lens = (w, d, w, d)
        for i in range(4):
            (ax, ay), (bx, by) = ring[i], ring[(i + 1) % 4]
            self.quad([(ax, ay, z0), (bx, by, z0), (bx, by, z0 + h), (ax, ay, z0 + h)],
                      [(0, z0), (lens[i], z0), (lens[i], z0 + h), (0, z0 + h)], col)
        if top:
            self.quad([(x, y, z0 + h) for x, y in ring], [(x / 2.0, y / 2.0) for x, y in ring], col)
        if bottom:
            self.quad([(x, y, z0) for x, y in reversed(ring)], [(x / 2.0, y / 2.0) for x, y in reversed(ring)], col)

    def panel(self, cx, cy, z0, w, h, rot, out, col):
        """Retângulo de pé, out metros à frente da parede (rot: para onde a parede olha, como em add_plane)."""
        c, s = math.cos(rot), math.sin(rot)
        px, py = cx + out * s, cy - out * c
        a = (px - w / 2 * c, py - w / 2 * s)
        b = (px + w / 2 * c, py + w / 2 * s)
        self.quad([(*a, z0), (*b, z0), (*b, z0 + h), (*a, z0 + h)], [(0, 0), (1, 0), (1, 1), (0, 1)], col)

    def cylinder(self, cx, cy, z0, r, h, col, n=10):
        ring = [(cx + r * math.cos(TAU * i / n), cy + r * math.sin(TAU * i / n)) for i in range(n)]
        for i in range(n):
            (ax, ay), (bx, by) = ring[i], ring[(i + 1) % n]
            self.quad([(ax, ay, z0), (bx, by, z0), (bx, by, z0 + h), (ax, ay, z0 + h)],
                      [(0, 0), (1, 0), (1, 1), (0, 1)], col)
        self.quad([(x, y, z0 + h) for x, y in ring], [(0, 0)] * n, col)

    def build(self, name, mat, layer):
        if not self.faces:
            return None
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts, [], self.faces)
        mesh.uv_layers.new().data.foreach_set("uv", [c for uv in self.uvs for p in uv for c in p])
        mesh.attributes.new("tint", "FLOAT_COLOR", "FACE").data.foreach_set(
            "color", [c for col in self.cols for c in (*col[:3], 1.0)])
        mesh.materials.append(mat)
        obj = bpy.data.objects.new(name, mesh)
        collection(layer).objects.link(obj)
        return obj


def tinted(name, stem, scale, rough=0.85, glow=0.5):
    """Foto do Poly Haven (cor, relevo) multiplicada pela cor de cada face (tint), com o brilho da cidade."""
    g = Graph(name)
    uv = g.node("ShaderNodeVectorMath", operation="DIVIDE")
    g.link(g.node("ShaderNodeTexCoord").outputs["UV"], uv.inputs[0])
    uv.inputs[1].default_value = (scale, scale, scale)

    def image(file, data):
        n = g.node("ShaderNodeTexImage")
        path = TEX / file
        if not path.exists():
            path = path.with_suffix(".exr")
        n.image = bpy.data.images.load(str(path), check_existing=True)
        if data:
            n.image.colorspace_settings.name = "Non-Color"
        g.link(uv.outputs[0], n.inputs["Vector"])
        return n.outputs["Color"]

    tint = g.node("ShaderNodeAttribute", attribute_name="tint").outputs["Color"]
    bw = g.node("ShaderNodeRGBToBW")
    g.link(image(f"{stem}_diff_2k.jpg", False), bw.inputs[0])
    dirt = g.math("ADD", g.math("MULTIPLY", bw.outputs[0], 0.9), 0.35)  # 0.35 a 1.25: manchas, sem mudar a cor
    col = g.node("ShaderNodeMix", data_type="RGBA", blend_type="MULTIPLY")
    col.inputs["Factor"].default_value = 1.0
    g.link(g.combine(dirt, dirt, dirt), col.inputs["A"])
    g.link(tint, col.inputs["B"])
    nmap = g.node("ShaderNodeNormalMap")
    g.link(image(f"{stem}_nor_gl_2k.exr", True), nmap.inputs["Color"])
    shader = g.bsdf(col.outputs["Result"], rough, 0.0, 0.4)
    g.link(nmap.outputs["Normal"], shader.node.inputs["Normal"])
    z = g.xyz(g.node("ShaderNodeNewGeometry").outputs["Position"])[2]
    return g.done(g.add(shader, city_glow(g, col.outputs["Result"], z, glow)))


def glow_material(name):
    """Vidro, porta ou loja: escuro e brilhante, e a cor da face (tint) vira luz (preto = apagado)."""
    g = Graph(name)
    tint = g.node("ShaderNodeAttribute", attribute_name="tint").outputs["Color"]
    u, v, _ = g.xyz(g.node("ShaderNodeTexCoord").outputs["UV"])
    pane = g.math("MULTIPLY", g.math("MULTIPLY", g.between(u, 0.06, 0.94), g.between(v, 0.07, 0.93)),
                  g.math("GREATER_THAN", g.math("ABSOLUTE", g.math("SUBTRACT", u, 0.5)), 0.035))
    light = g.math("MULTIPLY", pane, g.math("ADD", g.math("MULTIPLY", v, 0.6), 0.4))
    return g.done(g.add(g.bsdf((0.01, 0.012, 0.016), 0.08, 0.0, 0.8), g.emission(tint, light)))


wall_mat = tinted("favela_wall", "cracked_concrete_wall", 3.0, 0.85, 0.03)
roof_mat = tinted("favela_roof", "corrugated_iron", 2.5, 0.5, 0.02)
trim_mat = tinted("favela_trim", "rusty_metal_02", 1.5, 0.6, 0.02)
glass_mat = glow_material("favela_glass")
walls, roofs, trims, glows = Builder(), Builder(), Builder(), Builder()

PAINT = [(0.62, 0.3, 0.22), (0.68, 0.55, 0.38), (0.3, 0.46, 0.46), (0.55, 0.55, 0.52), (0.5, 0.36, 0.3),
         (0.36, 0.4, 0.55), (0.7, 0.66, 0.58), (0.58, 0.42, 0.45), (0.45, 0.5, 0.35)]
ROOF_TINTS = [(0.4, 0.3, 0.22), (0.3, 0.3, 0.32), (0.38, 0.2, 0.15), (0.2, 0.25, 0.33), (0.28, 0.25, 0.22)]
ROOM_LIGHTS = [(1.0, 0.62, 0.32), (1.0, 0.72, 0.42), (1.0, 0.8, 0.55), (1.0, 0.55, 0.28), (0.8, 0.88, 1.0), (0.35, 0.5, 1.0)]
STREET_X, STREET_W = 440.0, 9.0  # a rua principal, descendo de y = -760 até a via expressa
fx0, fx1, fy0, fy1 = FAVELA


def near_street(x, y):
    return abs(x - STREET_X) < 70 and y > -700


def windows_on(face_a, face_b, rot, z0, stories, ground, detail):
    """Janelas (e portas no térreo) numa parede de face_a até face_b, que olha para rot."""
    length = math.dist(face_a, face_b)
    n = int(length // 2.6)
    if n < 1:
        return
    margin = (length - n * 2.6) / 2
    for st in range(stories):
        zs = z0 + st * 3.0
        for i in range(n):
            if rng.random() < 0.25:
                continue
            t = (margin + 1.3 + i * 2.6) / length
            cx, cy = lerp(face_a[0], face_b[0], t), lerp(face_a[1], face_b[1], t)
            door = ground and st == 0 and rng.random() < 0.3
            w, h, zb = (1.0, 2.1, zs) if door else (rng.choice((0.9, 1.1, 1.4)), rng.choice((1.0, 1.2)), zs + 1.0)
            lit = rng.random() < (0.55 if detail else 0.42)
            col = tuple(c * rng.uniform(0.3, 1.6) for c in rng.choice(ROOM_LIGHTS)) if lit else (0, 0, 0)
            glows.panel(cx, cy, zb, w, h, rot, 0.03, col)
            if detail:  # perto da rua: moldura, peitoril e às vezes grade, saindo da parede (dá relevo)
                frame = (0.25, 0.25, 0.27)
                for fx, fz, fw, fh in ((0, h, w + 0.16, 0.08), (-(w + 0.08) / 2, 0, 0.08, h), ((w + 0.08) / 2, 0, 0.08, h)):
                    px, py = cx + fx * math.cos(rot), cy + fx * math.sin(rot)
                    trims.box(px + 0.06 * math.sin(rot), py - 0.06 * math.cos(rot), zb + fz, fw, 0.12, fh, rot, frame)
                if not door:
                    trims.box(cx + 0.12 * math.sin(rot), cy - 0.12 * math.cos(rot), zb - 0.08, w + 0.3, 0.25, 0.08, rot, frame)
                    if rng.random() < 0.35:  # grade
                        for b in range(4):
                            bx = -w / 2 + (b + 0.5) * w / 4
                            trims.box(cx + bx * math.cos(rot) + 0.1 * math.sin(rot), cy + bx * math.sin(rot) - 0.1 * math.cos(rot),
                                      zb, 0.04, 0.04, h, rot, frame)
                if rng.random() < 0.12 and st > 0:  # ar-condicionado pendurado
                    trims.box(cx + 1.0 * math.cos(rot) + 0.35 * math.sin(rot), cy + 1.0 * math.sin(rot) - 0.35 * math.cos(rot),
                              zb + 0.1, 0.8, 0.5, 0.55, rot, (0.6, 0.6, 0.58))


SHOP_LIGHTS = [(1.0, 0.6, 0.3), (1.0, 0.85, 0.6), (0.3, 0.9, 1.0), (1.0, 0.3, 0.6), (0.6, 1.0, 0.5)]
shop_signs = 0


def shop_front(a, b, rot):
    """Loja no térreo virado para a rua: porta de enrolar meio aberta com luz colorida dentro, toldo e,
    às vezes, um letreiro vertical saindo da parede (de frente para quem desce a rua)."""
    global shop_signs
    cx, cy = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
    w = min(math.dist(a, b) - 0.8, 4.0)
    c, s_ = math.cos(rot), math.sin(rot)
    glows.panel(cx, cy, 0.0, w, 2.6, rot, 0.03, tuple(v * 0.7 for v in rng.choice(SHOP_LIGHTS)))
    trims.box(cx + 0.06 * s_, cy - 0.06 * c, 1.7, w, 0.1, 1.0, rot, (0.35, 0.35, 0.37))  # porta de enrolar
    trims.box(cx + 0.8 * s_, cy - 0.8 * c, 2.75, w + 0.4, 1.6, 0.1, rot,
              rng.choice(((0.55, 0.2, 0.15), (0.2, 0.3, 0.45), (0.3, 0.42, 0.25))))  # toldo
    if rng.random() < 0.45:
        brand = BRANDS[1 + shop_signs % (len(BRANDS) - 1)]
        shop_signs += 1
        sx, sy = cx + 0.9 * s_ + (w / 2) * c, cy - 0.9 * c + (w / 2) * s_
        brand_sign(f"shop_sign{shop_signs}", brand, sx, sy, 3.3, 1.2, 4.0, 0.0, "favela", script="cjk")


shacks = 0
y = fy0
while y < fy1:
    row_d = rng.uniform(6.0, 10.0)
    if rng.random() < 0.12:  # viela de leste a oeste
        y += rng.uniform(2.5, 4.0)
    x = fx0
    while x < fx1:
        w = rng.uniform(5.0, 9.5)
        cx, cy = x + w / 2, y + row_d / 2
        x += w + rng.uniform(0.2, 1.2) + (rng.uniform(2.5, 3.5) if rng.random() < 0.08 else 0.0)
        if abs(cx - STREET_X) < STREET_W / 2 + w / 2 + 0.5:  # deixa a rua livre
            continue
        if cy > -330 and abs(cx - STREET_X) < 30:  # pracinha antes da via expressa
            continue
        if cx < SHORE[1][0] + (cy - SHORE[1][1]) * 0.45 + 10:  # não entra no canal
            continue
        detail = near_street(cx, cy) and abs(cx - STREET_X) < STREET_W / 2 + w + 2
        stories = rng.choice((1, 2, 2, 3, 3, 4)) + (rng.choice((0, 1, 2)) if detail else 0)
        paint = tuple(c * rng.uniform(0.75, 1.05) for c in rng.choice(PAINT))
        z, bw, bd, rot = 0.0, w - rng.uniform(0.2, 0.8), row_d - rng.uniform(0.3, 1.2), rng.uniform(-0.03, 0.03)
        bx, by = cx, cy
        for st in range(stories):
            h = 3.0
            walls.box(bx, by, z, bw, bd, h, rot, paint)
            c, s = math.cos(rot), math.sin(rot)
            corners = [(bx + lx * c - ly * s, by + lx * s + ly * c) for lx, ly in
                       ((-bw / 2, -bd / 2), (bw / 2, -bd / 2), (bw / 2, bd / 2), (-bw / 2, bd / 2))]
            # janelas nas quatro faces (as que ficam coladas no vizinho somem atrás dele)
            for i, face_rot in enumerate((rot, rot + math.pi / 2, rot + math.pi, rot - math.pi / 2)):
                a, b = corners[i], corners[(i + 1) % 4]
                facing_street = abs(((a[0] + b[0]) / 2) - STREET_X) < abs(bx - STREET_X) - 1.0
                if st == 0 and detail and facing_street:
                    shop_front(a, b, face_rot)
                else:
                    windows_on(a, b, face_rot, z, 1, st == 0, detail and facing_street)
            z += h
            if rng.random() < 0.25:  # laje que sobra: varandinha com mureta
                trims.box(bx, by, z - 0.15, bw + 1.2, bd + 1.2, 0.15, rot, (0.4, 0.4, 0.4))
            bx += rng.uniform(-0.7, 0.7)
            by += rng.uniform(-0.7, 0.7)
            bw = max(3.5, bw * rng.uniform(0.85, 1.1))
            bd = max(3.5, bd * rng.uniform(0.85, 1.1))
            rot += rng.uniform(-0.04, 0.04)
        # telhado de zinco (um pouco maior que a casa) e caixa d'água em parte deles
        roofs.box(bx, by, z, bw + 0.5, bd + 0.5, 0.12, rot, rng.choice(ROOF_TINTS))
        if rng.random() < 0.4:
            trims.cylinder(bx + rng.uniform(-1, 1), by + rng.uniform(-1, 1), z + 0.12, 0.65, 1.1,
                           rng.choice(((0.15, 0.3, 0.6), (0.08, 0.08, 0.09), (0.7, 0.7, 0.72))))
        if rng.random() < 0.15:  # antena de TV
            trims.box(bx, by, z, 0.06, 0.06, rng.uniform(2, 4), 0.0, (0.3, 0.3, 0.3))
        shacks += 1
    y += row_d + rng.uniform(0.3, 1.0)

walls.build("favela_walls", wall_mat, "favela")
roofs.build("favela_roofs", roof_mat, "favela")
trims.build("favela_trims", trim_mat, "favela")
glows.build("favela_windows", glass_mat, "favela")

# postes de luz na rua (luz de verdade), fios entre os postes e varais de lâmpadas atravessando a rua
pole_mat = plain_material("pole", (0.06, 0.05, 0.045), 0.7, 0.0)
poles = {-1: [], 1: []}
y = fy0 + 15
k = 0
while y < -300:
    for side in (-1, 1):
        px = STREET_X + side * (STREET_W / 2 - 0.4)
        add_box(f"pole{k}{side}", (px, y + side * 4, 0), (0.3, 0.3, 9.0), pole_mat, "favela")
        poles[side].append((px, y + side * 4, 8.6))
    # luminária de poste: luz apontada para o chão (faz a poça de luz na rua), a maioria de sódio (laranja)
    # e algumas de LED (branca-azulada)
    spot = bpy.data.lights.new(f"street_lamp{k}", "SPOT")
    spot.energy = rng.uniform(350, 650)
    spot.color = srgb((1.0, 0.6, 0.3) if rng.random() < 0.7 else (0.8, 0.9, 1.0))
    spot.spot_size, spot.spot_blend, spot.shadow_soft_size = math.radians(110), 0.6, 0.3
    spot.use_shadow = y > -520  # só as perto do fim do voo fazem sombra (sombra custa caro)
    lamp_obj = bpy.data.objects.new(f"street_lamp{k}", spot)
    lamp_obj.location = (STREET_X + rng.choice((-1, 1)) * 2.5, y, 6.8)
    collection("favela").objects.link(lamp_obj)
    add_box(f"lamp_head{k}", (lamp_obj.location.x, y, 6.85), (0.5, 0.25, 0.12), bulb_mat, "favela")
    y += 16
    k += 1
for side, pts in poles.items():
    for j, (a, b) in enumerate(zip(pts, pts[1:])):
        for c in range(3):
            tube(f"wire{side}_{j}_{c}", sag((a[0], a[1], a[2] - c * 0.35), (b[0], b[1], b[2] - c * 0.35), rng.uniform(0.5, 1.2), 10),
                 0.025, cable_mat, "favela")
for j in range(28):
    y = fy0 + 30 + j * 15 + rng.uniform(-4, 4)
    if y > -320:
        break
    a = (STREET_X - STREET_W / 2 + 0.3, y, rng.uniform(5.5, 8))
    b = (STREET_X + STREET_W / 2 - 0.3, y + rng.uniform(-6, 6), rng.uniform(5.5, 8))
    pts = sag(a, b, rng.uniform(0.6, 1.6), 12)
    tube(f"cross_wire{j}", pts, 0.02, cable_mat, "favela")
    if rng.random() < 0.6:
        bulbs(f"cross_bulbs{j}", pts, 0.9, 0.07, bulb_mat, "favela")
# luzes soltas pelas vielas (sem sombra, baratas): poças de luz laranja e algumas brancas no meio dos telhados
for k in range(60):
    x, y = rng.uniform(fx0 + 150, fx1), rng.uniform(fy0, fy1 - 20)
    if abs(x - STREET_X) < 20:
        continue
    lit = lamp(f"alley_lamp{k}", (x, y, rng.uniform(4, 9)), (1.0, 0.6, 0.3) if rng.random() < 0.75 else (0.8, 0.9, 1.0),
               rng.uniform(600, 1500), 0.5, "favela")
    lit.data.use_shadow = False
print("barracos:", shacks)


# ---------------------------------------------------------------- céu, névoa e luar

world = bpy.data.worlds.new("night")
scene.world = world
world.use_nodes = True
wn_nodes = world.node_tree.nodes
wn_links = world.node_tree.links
wn_nodes.clear()
w_out = wn_nodes.new("ShaderNodeOutputWorld")
w_coord = wn_nodes.new("ShaderNodeTexCoord")
w_sep = wn_nodes.new("ShaderNodeSeparateXYZ")
wn_links.new(w_coord.outputs["Generated"], w_sep.inputs[0])
w_ramp = wn_nodes.new("ShaderNodeValToRGB")
wn_links.new(w_sep.outputs[2], w_ramp.inputs[0])
w_ramp.color_ramp.elements[0].position = 0.5
w_ramp.color_ramp.elements[0].color = (0.075, 0.04, 0.03, 1)  # o céu laranja-escuro da cidade no horizonte
w_ramp.color_ramp.elements[1].position = 0.66
w_ramp.color_ramp.elements[1].color = (0.002, 0.003, 0.008, 1)
w_bg = wn_nodes.new("ShaderNodeBackground")
wn_links.new(w_ramp.outputs[0], w_bg.inputs["Color"])
wn_links.new(w_bg.outputs[0], w_out.inputs["Surface"])
w_vol = wn_nodes.new("ShaderNodeVolumePrincipled")
w_vol.inputs["Density"].default_value = 0.0012
w_vol.inputs["Color"].default_value = (0.6, 0.65, 0.75, 1)
w_vol.inputs["Emission Strength"].default_value = 0.00003  # a fumaça da cidade brilha de leve
w_vol.inputs["Emission Color"].default_value = (0.45, 0.45, 0.6, 1)
wn_links.new(w_vol.outputs[0], w_out.inputs["Volume"])

moon = bpy.data.lights.new("moon", "SUN")  # luar azulado fraco: dá forma aos telhados
moon.energy = 1.0
moon.color = srgb((0.55, 0.62, 0.9))
moon.angle = math.radians(8)
# Luz fria do céu, sem sombra (a luz quente "de baixo" fica no material do concreto: ver concrete())
for k, (color, energy, rot) in enumerate([((0.5, 0.62, 1.0), 1.5, (25, 0, -140))]):
    fill = bpy.data.lights.new(f"fill{k}", "SUN")
    fill.energy, fill.color, fill.use_shadow = energy, srgb(color), False
    fill_obj = bpy.data.objects.new(f"fill{k}", fill)
    fill_obj.rotation_euler = tuple(math.radians(a) for a in rot)
    scene.collection.objects.link(fill_obj)
moon_obj = bpy.data.objects.new("moon", moon)
moon_obj.rotation_euler = (math.radians(55), 0, math.radians(-30))
scene.collection.objects.link(moon_obj)


# ---------------------------------------------------------------- câmera e render

cam_data = bpy.data.cameras.new("cam")
cam_data.lens = float(ARGS[ARGS.index("--lens") + 1]) if "--lens" in ARGS else 28  # --lens 80: ver detalhes
cam_data.clip_end = 5000
cam_data.shift_y = float(ARGS[ARGS.index("--shift") + 1]) if "--shift" in ARGS else -0.1  # olha um pouco para baixo, prédios retos
cam_data.clip_start = 0.1
cam = bpy.data.objects.new("cam", cam_data)
cam.location = CAM
cam.rotation_euler = (math.radians(90), 0, 0)
scene.collection.objects.link(cam)
scene.camera = cam


def animate_camera():
    """Uma chave por quadro, seguindo a curva suave entre as posições de CAM_KEYS.
    A velocidade depende da distância até o que está perto: rápida lá no alto, devagar perto do chão. Assim o movimento
    na tela parece constante (como um drone), sem arrancar nem frear."""
    t = [0.0]
    for a, b in zip(CAM_SAMPLES, CAM_SAMPLES[1:]):
        t.append(t[-1] + math.dist(a[:3], b[:3]) / (clearance(*b[:3]) + 50))
    frames = SHOT * FPS
    j = 0
    for f in range(frames):
        goal = t[-1] * f / (frames - 1)
        while j < len(t) - 2 and t[j + 1] < goal:
            j += 1
        k = (goal - t[j]) / ((t[j + 1] - t[j]) or 1)
        x, y, z, pitch, yaw, lens, shift = (lerp(a, b, k) for a, b in zip(CAM_SAMPLES[j], CAM_SAMPLES[j + 1]))
        cam.location = (x, y, z)
        cam.rotation_euler = (math.radians(pitch), 0, math.radians(yaw))
        cam_data.lens, cam_data.shift_y = lens, shift
        cam.keyframe_insert("location", frame=f + 1)
        cam.keyframe_insert("rotation_euler", frame=f + 1)
        cam_data.keyframe_insert("lens", frame=f + 1)
        cam_data.keyframe_insert("shift_y", frame=f + 1)


if "--lens" not in ARGS:  # com --lens, a câmera fica parada no começo (para ver detalhes)
    animate_camera()

r = scene.render
for engine in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
    try:
        r.engine = engine
        break
    except TypeError:
        continue
r.resolution_x = 1920
r.resolution_y = 1080
r.resolution_percentage = 100
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Punchy"  # cores mais vivas (os telões não desbotam)
scene.view_settings.exposure = 0.3


def use_cycles(samples=128):
    """Cycles calcula a luz quicando de verdade (a janela acesa ilumina o prédio vizinho, o neon
    aparece no concreto). Usa a placa de vídeo (OptiX na RTX) e limpa o chuvisco com o denoiser."""
    r.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            if any(d.type == kind for d in prefs.devices):
                break
        except TypeError:
            continue
    for d in prefs.devices:
        d.use = d.type != "CPU"
    cy = scene.cycles
    cy.device = "GPU"
    cy.samples = samples
    cy.use_adaptive_sampling = True
    cy.use_denoising = True
    cy.max_bounces = 6
    cy.volume_bounces = 1
    cy.volume_step_rate = 4.0  # névoa: passos maiores, bem mais rápido e quase igual
    print("Cycles em", prefs.compute_device_type, [d.name for d in prefs.devices if d.use])


if "--real" in ARGS:
    use_cycles()

ee = scene.eevee
for attr, value in (("use_raytracing", True), ("use_volume_custom_range", True), ("volumetric_start", 2.0),
                    ("volumetric_end", 4500.0), ("volumetric_samples", 96), ("volumetric_tile_size", "4"), ("taa_render_samples", 64),
                    ("shadow_pool_size", "1024")):  # muitas luzes no beco: mais memória para as sombras
    if hasattr(ee, attr):
        try:
            setattr(ee, attr, value)
        except (TypeError, ValueError):
            pass


def setup_bloom():
    """Brilho em volta das luzes fortes (neon, janelas), no compositor."""
    tree = bpy.data.node_groups.new("comp", "CompositorNodeTree")
    scene.compositing_node_group = tree
    tree.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    out = tree.nodes.new("NodeGroupOutput")
    rl = tree.nodes.new("CompositorNodeRLayers")
    glare = tree.nodes.new("CompositorNodeGlare")
    for name, value in (("Type", "Bloom"), ("Threshold", 0.9), ("Strength", 0.75), ("Size", 0.75)):
        sock = glare.inputs.get(name)
        if sock is not None:
            try:
                sock.default_value = value
            except (TypeError, ValueError):
                pass
    tree.links.new(rl.outputs["Image"], glare.inputs["Image"])
    tree.links.new(glare.outputs["Image"], out.inputs[0])


try:
    setup_bloom()
except Exception as err:  # o brilho é um extra: sem ele a cena ainda funciona
    print("bloom desligado:", err)

import time
print("megaprédios:", len(MEGAS), "médios:", mids, "barracos:", shacks, "cena montada em", round(time.process_time()), "s de CPU")
OUT.mkdir(parents=True, exist_ok=True)
if "--quick" in ARGS:
    r.resolution_percentage = 50
    if hasattr(scene.eevee, "taa_render_samples"):
        scene.eevee.taa_render_samples = 16
if "--render" in ARGS:
    frame = int(ARGS[ARGS.index("--frame") + 1]) if "--frame" in ARGS else 1
    scene.frame_set(frame)
    r.image_settings.file_format = "PNG"
    tag = ("_detail" if "--lens" in ARGS else "") + ("_real" if "--real" in ARGS else "")
    r.filepath = str(OUT / f"{NAME}_f{frame}{tag}.png")
    bpy.ops.render.render(write_still=True)
    print("render salvo em", r.filepath)
elif "--anim" in ARGS:
    # conferência do movimento: metade da resolução, em vídeo
    r.resolution_percentage = 50
    if hasattr(scene.eevee, "taa_render_samples"):
        scene.eevee.taa_render_samples = 16
    try:
        r.image_settings.media_type = "VIDEO"
    except (AttributeError, TypeError):
        pass
    r.image_settings.file_format = "FFMPEG"
    r.ffmpeg.format = "MPEG4"
    r.ffmpeg.codec = "H264"
    r.ffmpeg.constant_rate_factor = "HIGH"
    r.filepath = str(OUT / f"{NAME}_voo.mp4")
    bpy.ops.render.render(animation=True)
    print("vídeo salvo em", r.filepath)
