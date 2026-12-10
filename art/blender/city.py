# Cidade do hero: uma megacidade cyberpunk original, feita só com código.
# - Terreno de verdade: uma baía de costa irregular; à esquerda a terra vem na direção da câmera; o chão sobe e desce
# - Prédios apertados disputando espaço, bairros inteiros na diagonal, formas variadas (caixa, quinas cortadas,
#   cilindro, topo inclinado, degraus) e muitas construções baixas
# - Luz em vários estilos: janelas em fita, torres de vidro com andares acesos, linhas de LED verticais,
#   fachada inteira de telão, lojas acesas no térreo, letreiros com símbolos (nunca texto)
# - Duas rodovias passando entre os prédios (sem carros), uma delas atravessa a baía numa ponte estaiada
# - Névoa leve, água refletindo tudo
# A animação é um loop de LOOP segundos que emenda sem pulo: salas acendendo e apagando, telões mudando
# de cor e neon respirando, tudo devagar.
#
# Como rodar:
# - No Blender: aba Scripting > Open > este arquivo > Alt+P (monta a cena; F12 renderiza; Espaço anima)
# - Sem abrir o Blender (salva em art/blender/renders/):
#   & "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b -P art/blender/city.py -- --render
#   ... -- --anim   (o voo inteiro em vídeo, na metade da resolução, para conferir o movimento)
#   ... -- --render --frame 200   (um quadro do voo)
#   ... -- --render --real   (Cycles: luz de verdade, quicando entre os prédios; bem mais lento)
#
# Tudo é sorteado com uma semente fixa (SEED): rodar de novo dá a mesma cidade.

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
NAME = "city_v8"
FLOOR = 3.6  # altura de um andar (m)
# O fosso: um buraco redondo no meio da cidade, por onde a câmera desce até o submundo (a favela)
PX, PY, PR = -60.0, -320.0, 70.0  # centro e raio (m)
PIT_FLOOR = -270.0  # altura do chão lá embaixo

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
    # dentro do fosso não tem rua iluminando: o brilho some nos primeiros 30 m de descida
    amount = g.math("MULTIPLY", g.math("ADD", g.math("DIVIDE", z, 30.0), 1.0, True), amount)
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


# ---------------------------------------------------------------- terreno: a baía

def coast(x, y):
    """Distância (aproximada, em m) até a água: positiva em terra, negativa na água.
    A baía fica embaixo à direita: a terra da esquerda vem até perto da câmera, ao fundo fica
    a margem da cidade, e a outra margem fica fora do quadro, à direita."""
    t = smoothstep(-650, 40, y)
    left = lerp(80, 170, t) + 28 * math.sin(y / 47) + 12 * math.sin(y / 13 + 1)
    right = lerp(640, 720, t) + 24 * math.sin(y / 53 + 2) + 10 * math.sin(y / 11)
    back = 40 + 30 * math.sin(x / 83) + 12 * math.sin(x / 19 + 3)
    inside = min(x - left, right - x, back - y)  # positivo dentro da baía
    return -inside


def ground_height(x, y):
    d = coast(x, y)
    if d < 0:
        return max(-8.0, d * 0.6)  # fundo da baía
    rise = min(d, 450) / 450 * 20  # sobe para dentro
    hills = 9 * max(0.0, math.sin(x / 150 + 1) * math.cos(y / 180 - 0.5))
    return min(1.0, d / 5) * (2.0 + rise + hills)  # a beira sobe rápido, depois o chão ondula


gg = Graph("ground")
gpos = gg.node("ShaderNodeNewGeometry").outputs["Position"]
gx, gy, gz = gg.xyz(gpos)
g_col = grime(gg, gpos, (0.04, 0.04, 0.045), 0.8)


def near_line(g, coord, spacing, width):
    """1 perto das linhas que se repetem a cada spacing metros (as ruas)."""
    return g.math("LESS_THAN", g.math("ABSOLUTE", g.math("SUBTRACT", g.math("FRACT", g.math("DIVIDE", coord, spacing)), 0.5)), width)


# postes nas ruas: uma grade de ruas a cada 45 m, um poste a cada 16 m
lamp_dots = gg.math("MINIMUM", gg.math("ADD",
                                       gg.math("MULTIPLY", near_line(gg, gx, 45.0, 0.008), near_line(gg, gy, 16.0, 0.02)),
                                       gg.math("MULTIPLY", near_line(gg, gy, 45.0, 0.008), near_line(gg, gx, 16.0, 0.02))), 1.0)
ground_mat = gg.done(gg.add(gg.bsdf(g_col, 0.85), city_glow(gg, g_col, gz, 0.35), gg.emission(AMBER, gg.math("MULTIPLY", lamp_dots, 6.0))))

RES = 8.0
X0, X1, Y0, Y1 = -900.0, 900.0, -900.0, 1300.0
cols, rows = int((X1 - X0) / RES) + 1, int((Y1 - Y0) / RES) + 1
verts = [(X0 + i * RES, Y0 + j * RES, ground_height(X0 + i * RES, Y0 + j * RES)) for j in range(rows) for i in range(cols)]
faces = [(j * cols + i, j * cols + i + 1, (j + 1) * cols + i + 1, (j + 1) * cols + i) for j in range(rows - 1) for i in range(cols - 1)
         if math.hypot(X0 + (i + 0.5) * RES - PX, Y0 + (j + 0.5) * RES - PY) > PR + 6]  # o buraco do fosso
terrain_mesh = bpy.data.meshes.new("terrain")
terrain_mesh.from_pydata(verts, [], faces)
terrain_mesh.materials.append(ground_mat)
collection("ground").objects.link(bpy.data.objects.new("terrain", terrain_mesh))

water = Graph("water")
wpos = water.node("ShaderNodeNewGeometry").outputs["Position"]
ripple = water.node("ShaderNodeMapping")
water.link(wpos, ripple.inputs["Vector"])
ripple.inputs["Scale"].default_value = (1.0, 4.0, 1.0)  # ondas compridas, deitadas
bump = water.node("ShaderNodeBump")
bump.inputs["Strength"].default_value = 0.12
water.link(water.noise(ripple.outputs[0], 0.35, 8), bump.inputs["Height"])
wb = water.node("ShaderNodeBsdfPrincipled")
wb.inputs["Base Color"].default_value = rgba((0.01, 0.015, 0.02))
wb.inputs["Roughness"].default_value = 0.05
wb.inputs["Specular IOR Level"].default_value = 0.6
water.link(bump.outputs[0], wb.inputs["Normal"])
water.done(wb.outputs[0])
# a água fica embaixo do terreno; são duas caixas para não tampar o buraco do fosso
add_box("water", (770, 300, -0.4), (1460, 3000, 0.4), water.mat, "ground")
add_box("water_north", (-730, 825, -0.4), (1540, 1950, 0.4), water.mat, "ground")


# ---------------------------------------------------------------- as rodovias (duas, entre os prédios)

road_points = []  # para os prédios não nascerem em cima das pistas
road_mat = road_material("road")
lamp_mat = bulbs_material("road_lamps", AMBER, 12.0, 12.0)
pillar_mat = plain_material("pillar", (0.06, 0.06, 0.065), 0.7, 0.1)


def road(name, points, deck, width=16.0):
    """Pista elevada que segue o terreno (deck metros acima dele), com pilares em terra e lâmpadas
    nas bordas. Devolve o caminho e os pontos que ficam sobre a água (para a ponte)."""
    flat = smooth(points, 12)
    zs = [max(ground_height(x, y), 0.0) + deck for x, y in flat]
    for _ in range(12):  # alisa a altura (a pista não acompanha cada morrinho)
        zs = [zs[0]] + [(zs[i - 1] + zs[i] + zs[i + 1]) / 3 for i in range(1, len(zs) - 1)] + [zs[-1]]
    path = [(x, y, z) for (x, y), z in zip(flat, zs)]
    sweep(name, path, width, 2.4, road_mat, "roads")
    for side in (-1, 1):  # fio de lâmpadas nas duas bordas
        edge = []
        for i, (x, y, z) in enumerate(path):
            a, b = path[max(i - 1, 0)], path[min(i + 1, len(path) - 1)]
            tx, ty = b[0] - a[0], b[1] - a[1]
            length = math.hypot(tx, ty) or 1.0
            edge.append((x - ty / length * width / 2 * side, y + tx / length * width / 2 * side, z + 1.0))
        sweep(f"{name}_lamps_{side}", edge, 0.35, 0.35, lamp_mat, "roads")
    road_points.extend((x, y) for x, y, _ in path)
    over_water = []
    walked = 0.0
    for a, b in zip(path, path[1:]):
        walked += math.dist(a, b)
        g_h = ground_height(b[0], b[1])
        if g_h <= 0.2:
            over_water.append(b)
        elif walked >= 32:
            walked = 0.0
            prism(f"{name}_pillar_{len(road_points)}_{int(b[0])}", footprint("box", 3.4, 3.4), b[2] - 2.4 - g_h + 1,
                  pillar_mat, "roads", (b[0], b[1], g_h - 1), 0.0)
    return path, over_water


# Rodovia 1: atravessa a cidade em diagonal, entre os prédios, do canto esquerdo até o fundo à direita
road("road_city", [(-600, -450), (-420, -300), (-250, -80), (-120, 120), (40, 230), (260, 280), (480, 360), (720, 430)], 26.0)
# Rodovia 2: vem da outra margem, cruza a baía numa ponte estaiada e entra na cidade (mais alta: passa por cima da 1)
bridge_path, bridge_water = road("road_bay", [(820, -330), (600, -220), (420, -110), (260, 20), (150, 130), (60, 300), (-100, 420), (-260, 600)], 44.0, 18.0)

# A ponte estaiada: uma torre no meio do trecho sobre a água, com cabos em leque dos dois lados
cable_mat = neon_material("cables", (0.85, 0.95, 1.0), 5.0)
if bridge_water:
    mid = bridge_water[len(bridge_water) // 2]
    k = bridge_path.index(mid)
    px_, py_, pz_ = mid
    top = pz_ + 95
    prism("pylon", footprint("chamfer", 7, 7), top + 8, pillar_mat, "roads", (px_, py_, -8), 0.0)
    add_box("pylon_beacon", (px_, py_, top), (2, 2, 2), beacon_material("beacon_bridge", 0.3), "roads")
    for direction in (-1, 1):
        for c in range(1, 9):
            j = k + direction * c * 3
            if 0 <= j < len(bridge_path):
                x, y, z = bridge_path[j]
                sweep(f"cable_{direction}_{c}", [(px_, py_, top - c * 6), (x, y, z + 0.5)], 0.35, 0.35, cable_mat, "roads")


def near_road(x, y, r):
    return any(abs(px - x) < r + 14 and abs(py - y) < r + 14 for px, py in road_points[::2])


# ---------------------------------------------------------------- materiais dos prédios

BODIES = [(0.07, 0.075, 0.09), (0.09, 0.085, 0.08), (0.06, 0.07, 0.08), (0.08, 0.08, 0.085)]
STYLE_MATS = {
    "grid": [facade_material(f"grid_{i}", "grid", BODIES[i], COOL_WINDOW, s, w)
             for i, (s, w) in enumerate([(0.22, 0.7), (0.15, 0.4), (0.3, 0.8), (0.12, 0.2)])],
    "ribbon": [facade_material(f"ribbon_{i}", "ribbon", BODIES[i], COOL_WINDOW, s, w)
               for i, (s, w) in enumerate([(0.3, 0.2), (0.2, 0.6), (0.4, 0.1)])],
    "curtain": [facade_material(f"curtain_{i}", "curtain", BODIES[i], c)
                for i, c in enumerate([TEAL_GLASS, (0.55, 0.5, 1.0), CYAN, (0.95, 0.75, 0.55)])],
    "fins": [facade_material(f"fins_{i}", "fins", BODIES[i], c, 0.12, 0.5)
             for i, c in enumerate([CYAN, VIOLET, MAGENTA, (0.4, 0.9, 1.0)])],
    "media": [facade_material(f"media_{i}", "media", BODIES[i], CYAN) for i in range(2)],
}
LOW_MATS = [facade_material(f"low_{i}", ("grid", "ribbon")[i % 2], BODIES[i], COOL_WINDOW, s, 0.85)
            for i, s in enumerate([0.35, 0.3, 0.45, 0.25])]
roof_mat = plain_material("roof", (0.05, 0.05, 0.055), 0.7, 0.1, 0.8)
# por trás da fachada de verdade: salas escuras (as janelas da caixa apareceriam pelos buracos da fachada)
def interior_material():
    """Salas atrás da fachada: escuras, e mais ou menos 1 em 3 acesa (luz quente ou fria, sorteada por sala)."""
    g = Graph("interior")
    geo = g.node("ShaderNodeNewGeometry")
    x, y, z = g.xyz(geo.outputs["Position"])
    wall = g.math("LESS_THAN", g.math("ABSOLUTE", g.xyz(geo.outputs["Normal"])[2]), 0.5)  # só nas paredes, não no telhado
    room = g.combine(g.math("FLOOR", g.math("DIVIDE", x, 4.0)), g.math("FLOOR", g.math("DIVIDE", y, 4.0)),
                     g.math("FLOOR", g.math("DIVIDE", z, FLOOR)))
    pick = g.white(room).outputs["Value"]
    lit = g.math("MULTIPLY", g.math("GREATER_THAN", pick, 0.7), wall)
    # dentro de cada sala, a luz é mais forte no meio e some nas bordas (sem quinas duras pelas janelas)
    fu = g.math("FRACT", g.math("DIVIDE", g.math("ADD", x, y), 4.0))
    fv = g.math("FRACT", g.math("DIVIDE", z, FLOOR))
    blob = g.math("POWER", g.math("MULTIPLY", g.math("SINE", g.math("MULTIPLY", fu, math.pi)),
                                  g.math("SINE", g.math("MULTIPLY", fv, math.pi))), 0.8)
    lit = g.math("MULTIPLY", lit, blob)
    color = g.mix(g.math("GREATER_THAN", pick, 0.93), WARM_WINDOW, COOL_WINDOW)
    return g.done(g.add(g.bsdf((0.018, 0.016, 0.015), 0.9), g.emission(color, g.math("MULTIPLY", lit, 3.0))))


interior_mat = interior_material()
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


def pick_style(cls):
    roll = rng.random()
    if cls == "tall":
        return "curtain" if roll < 0.35 else "ribbon" if roll < 0.6 else "fins" if roll < 0.82 else "grid"
    return "ribbon" if roll < 0.35 else "grid" if roll < 0.7 else "curtain" if roll < 0.88 else "fins"


# ---------------------------------------------------------------- os prédios

CAM = (40.0, -780.0, 125.0)
DOWNTOWN = (60.0, 380.0)

# ---------------------------------------------------------------- o voo da câmera (capítulo 4 do tutorial)
# Abre na cidade inteira, voa até a borda do fosso, vira para baixo e desce até o chão lá embaixo.


def eye(x, y, up):
    """Um ponto a up metros acima do chão (o chão sobe e desce)."""
    return (x, y, ground_height(x, y) + up)


# (posição, inclinação em graus (90 = olhando reto), giro para a esquerda, lente em mm, shift)
CAM_KEYS = [
    ((40, -780, 125), 90, 0, 28, -0.1),
    ((10, -640, 118), 82, 3, 27, -0.06),
    ((-35, -470, 108), 62, 2, 26, 0.0),
    ((-58, -360, 85), 26, 0, 24, 0.0),  # na borda: olhando quase reto para baixo
    ((PX, PY - 2, 0), 12, 0, 22, 0.0),  # já dentro do fosso, na altura da rua
    ((PX, PY, -150), 14, 0, 20, 0.0),
    ((PX, PY - 2, PIT_FLOOR + 35), 55, 0, 20, 0.0),  # perto do fundo: vai levantando o olhar
    ((PX, PY - 10, PIT_FLOOR + 12), 88, 0, 20, 0.0),  # no fundo, olhando para a frente
]
CAM_SAMPLES = smooth([(*p, *rest) for p, *rest in CAM_KEYS], 40)


def clearance(x, y, z):
    """Distância até o que está mais perto da câmera: o chão, ou dentro do fosso, a parede ou o fundo."""
    r = math.hypot(x - PX, y - PY)
    if r < PR:
        return max(1.0, min(z - PIT_FLOOR, PR - r + 10))
    return z - ground_height(x, y)


def blocks_camera(x, y, r, top):
    """O prédio ficaria no caminho da câmera? (perto do trajeto e mais alto que ela)"""
    return any(math.hypot(px - x, py - y) < r * 1.45 + 8 and pz < top + 10 for px, py, pz, *_ in CAM_SAMPLES[::2])
buildings = []  # cada prédio: dict com posição, giro, contorno, alturas e classe
spots = {}  # grade de 60 m: célula -> lista de (x, y, raio) já ocupados


def district_angle(x, y):
    """Bairros com a mesma direção de ruas; alguns na diagonal."""
    cell = (math.floor(x / 230), math.floor(y / 230))
    angles = [0, 0, 0, 18, -32, 45, 12, -15]
    return math.radians(angles[hash(cell) % len(angles)])


def visible(x, y, margin=1.15):
    dy = y - CAM[1]
    return dy > 60 and abs(x - CAM[0]) < dy * 0.64 * margin


def on_land(x, y, r):
    return all(coast(x + ox, y + oy) > 6 for ox, oy in ((0, 0), (r, 0), (-r, 0), (0, r), (0, -r)))


def free(x, y, r):
    # prédios podem encostar e até se sobrepor um pouco (disputando espaço)
    cx, cy = int(x // 60), int(y // 60)
    return all(math.hypot(x - sx, y - sy) > (r + sr) * 0.72
               for i in (-1, 0, 1) for j in (-1, 0, 1) for sx, sy, sr in spots.get((cx + i, cy + j), ()))


# ---------------------------------------------------------------- modelos baixados (capítulo 6 do tutorial)
# Prédios, pedaços de fachada e máquinas de telhado do pack gratuito do Max Hay (art/assets, fora do git).
# Sem a pasta, a cidade continua sendo feita só com as caixas daqui.
ASSETS = Path(__file__).resolve().parent.parent / "assets"
ASSET_SHARE = 0.55  # longe da câmera: parte dos prédios altos e médios que vira prédio do pack
KITBASH_DIST = 260.0  # perto do caminho da câmera: todos viram modelo (prédio do pack ou fachada montada)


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
    on = g.math("GREATER_THAN", g.white(g.combine(g.math("FLOOR", u), g.math("FLOOR", v))).outputs["Value"], 0.68)
    frame = g.math("MULTIPLY", g.between(g.math("FRACT", u), 0.15, 0.85), g.between(g.math("FRACT", v), 0.22, 0.8))
    g.link(g.math("MULTIPLY", g.math("MULTIPLY", on, frame), 2.5), bsdf.inputs["Emission Strength"])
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


def clad_face(name, a, b, normal, h, z0, pieces, layer):
    """Fachada de verdade numa face do prédio (de a até b, olhando para normal): os pedaços do pack
    empilhados (térreo, andares do meio se revezando, acabamento em cima), repetidos ao longo da face."""
    length = math.dist(a, b)
    rot = math.atan2(normal[0], -normal[1])  # a frente da peça (-y) passa a olhar para normal
    z, top, k = z0, z0 + h, 0
    while True:
        src = pieces[0] if k == 0 else pieces[1 + (k - 1) % (len(pieces) - 2)] if len(pieces) > 2 else pieces[-1]
        x0, x1, y0, y1, zb0, zb1 = mesh_box(src)
        if z + (zb1 - zb0) > top:
            break
        n = max(1, round(length / (x1 - x0)))
        sx = length / (n * (x1 - x0))
        for i in range(n):
            t = (i + 0.5) / n
            at = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z)
            place(src, f"{name}_p{k}_{i}", layer, ((x0 + x1) / 2, y1, zb0), at, rot, (sx, 1, 1))
        z += zb1 - zb0
        k += 1


def clad_box(b, name):
    """Fachada de verdade nas quatro faces de um prédio-caixa (um estilo só por prédio)."""
    if not PACK_PIECES:
        return
    pieces = PACK_PIECES[rng.choice(sorted(PACK_PIECES))]
    base = bpy.data.objects.get(f"{b['name']}_0")
    if base:
        base.data.materials[0] = interior_mat
    pts = [to_world(b["x"], b["y"], b["rot"], px, py) for px, py in b["pts"]]
    for i, a in enumerate(pts):
        c = pts[(i + 1) % len(pts)]
        ex, ey = c[0] - a[0], c[1] - a[1]
        length = math.hypot(ex, ey)
        clad_face(f"{name}_f{i}", a, c, (ey / length, -ex / length), b["base_h"], b["z0"] + 1.5, pieces, b["cls"])


def near_path(x, y, dist):
    """O lote fica a menos de dist metros do caminho da câmera (onde ela passa baixo)?"""
    return any(math.hypot(px - x, py - y) < dist and pz < 200 for px, py, pz, *_ in CAM_SAMPLES[::3])


def build(name, x, y, w, d, h, cls, kind=None, style=None, rot=None):
    z0 = ground_height(x, y) - 1.5
    rot = district_angle(x, y) + math.radians(rng.uniform(-4, 4)) if rot is None else rot
    close = kind is None and style is None and near_path(x, y, KITBASH_DIST)
    if close and cls == "low":  # perto da câmera, os baixos viram caixas cobertas de fachada de verdade
        kind = "box"
    if PACK_BUILDINGS and kind is None and style is None and cls in ("tall", "mid") and (close or rng.random() < ASSET_SHARE):
        w, d, h = pack_building(name, x, y, w, d, h, z0, rot, cls)
        b = dict(x=x, y=y, z0=z0, rot=rot, pts=footprint("box", w, d), w=w, d=d, h=h, base_h=h, cls=cls,
                 kind="pack", top=((x, y), footprint("box", w, d), z0 + h))
        buildings.append(b)
        spots.setdefault((int(x // 60), int(y // 60)), []).append((x, y, max(w, d) / 2))
        return b
    kind = kind or rng.choice(["box", "box", "box", "chamfer", "chamfer", "cyl"] if cls == "tall"
                              else ["box", "box", "box", "chamfer", "wedge"])
    mat = rng.choice(LOW_MATS) if cls == "low" else rng.choice(STYLE_MATS[style or pick_style(cls)])
    if FAR_MATS and style is None and cls in ("low", "mid") and rng.random() < 0.7:
        mat = rng.choice(FAR_MATS)  # foto de fachada (das cidades de fundo do pack), com janelas acesas
    pts = footprint("box" if kind == "wedge" else kind, w, d)
    tiers = 1 if cls == "low" or kind in ("cyl", "wedge") else rng.choice([1, 2, 2, 3])
    shares = [rng.uniform(0.5, 0.72) for _ in range(tiers - 1)]
    z, left, cur, ox, oy = z0, h, pts, 0.0, 0.0
    base_h = None
    for t in range(tiers):
        th = left * shares[t] if t < tiers - 1 else left
        slope = rng.uniform(0.15, 0.35) * min(w, th) * rng.choice([-1, 1]) if kind == "wedge" else 0.0
        cx, cy = to_world(x, y, rot, ox, oy)
        prism(f"{name}_{t}", cur, th, mat, cls, (cx, cy, z), rot, slope)
        base_h = base_h or th
        z += th
        left -= th
        if t < tiers - 1:  # o próximo degrau é mais estreito, às vezes puxado para um lado
            k = rng.uniform(0.6, 0.85)
            ox += rng.uniform(-1, 1) * (1 - k) * w / 2
            oy += rng.uniform(-1, 1) * (1 - k) * d / 2
            cur = [(px * k, py * k) for px, py in cur]
    b = dict(name=name, x=x, y=y, z0=z0, rot=rot, pts=pts, w=w, d=d, h=h, base_h=base_h, cls=cls, kind=kind,
             top=(to_world(x, y, rot, ox, oy), cur, z))
    buildings.append(b)
    spots.setdefault((int(x // 60), int(y // 60)), []).append((x, y, max(w, d) / 2))
    return b


def size_for(x, y):
    """Classe e tamanho do prédio pelo lugar: alto no centro, baixo perto da câmera e nas bordas."""
    dd = math.hypot(x - DOWNTOWN[0], (y - DOWNTOWN[1]) * 0.8)
    near_cam = smoothstep(-200, -620, y)
    roll = rng.random()
    tall_p = 0.5 * (1 - smoothstep(150, 520, dd)) * (1 - near_cam)
    mid_p = 0.45 * (1 - near_cam * 0.85)
    if roll < tall_p:
        w = rng.uniform(20, 40)
        return "tall", w, w * rng.uniform(0.7, 1.3), rng.uniform(100, 250) * (1 - 0.4 * smoothstep(0, 500, dd))
    if roll < tall_p + mid_p:
        w = rng.uniform(14, 34)
        return "mid", w, w * rng.uniform(0.6, 1.4), rng.uniform(32, 95) * (1 - 0.45 * near_cam)
    w = rng.uniform(10, 26)
    return "low", w, w * rng.uniform(0.6, 1.5), FLOOR * rng.randint(2, 8) + 1.5


# Megatorres primeiro (a silhueta que se reconhece de longe), depois o resto, disputando espaço
megas = [
    build("mega_fins", -10, 520, 34, 34, 330, "tall", "chamfer", "fins", math.radians(8)),
    build("mega_glass", 90, 400, 40, 36, 300, "tall", "box", "curtain", 0.0),
    build("mega_media", 210, 470, 36, 36, 240, "tall", "cyl", "media", 0.0),
]


def lamp(name, loc, color, watts, size, layer="pit"):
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


PIT_TOWERS = []


def build_pit():
    """O fosso: torres coladas na parede, do chão lá embaixo até acima da rua, com fachadas de verdade
    viradas para dentro; parede de concreto atrás (aparece nos vãos entre as torres); chão de asfalto
    molhado; névoa; letreiros e luminárias (lá embaixo a luz vem deles e das salas acesas)."""
    rim = ground_height(PX, PY)
    n, depth = max(12, round(TAU * PR / 16)), 24.0
    towers = PIT_TOWERS  # (ângulo, raio da face de dentro, largura)
    for i in range(n):
        a = TAU * (i + rng.uniform(-0.12, 0.12)) / n
        ca, sa = math.cos(a), math.sin(a)
        r = PR + rng.uniform(-3.0, 4.0)
        w = TAU * r / n * rng.uniform(1.05, 1.2)  # um pouco mais largas: encostam umas nas outras
        entry = abs(math.atan2(sa, ca) + math.pi / 2) < math.radians(55)  # o lado de onde a câmera chega (sul)
        top = ground_height(PX + ca * r, PY + sa * r) + (rng.uniform(2, 8) if entry else
                                                         rng.uniform(3, 28) if rng.random() < 0.75 else rng.uniform(45, 110))
        cx, cy = PX + ca * (r + depth / 2), PY + sa * (r + depth / 2)
        rot = math.atan2(-ca, sa)  # a frente (-y da torre) olha para o centro do fosso
        prism(f"pit_tower_{i}", footprint("box", w, depth), top - PIT_FLOOR, interior_mat, "pit", (cx, cy, PIT_FLOOR), rot)
        if PACK_PIECES:
            clad_face(f"pit_tower_{i}_f", to_world(cx, cy, rot, -w / 2, -depth / 2), to_world(cx, cy, rot, w / 2, -depth / 2),
                      (-ca, -sa), top - PIT_FLOOR, PIT_FLOOR, PACK_PIECES[rng.choice(sorted(PACK_PIECES))], "pit")
        towers.append((a, r, w))

    wall_mat = photo_material("pit_wall", "cracked_concrete_wall", 8.0, uv=True)
    if wall_mat:  # parede de concreto atrás das torres, com a foto repetindo a cada 8 m
        seg, wr, tile = 72, PR + 14, 8.0
        zs = (PIT_FLOOR - 1, rim + 2)
        verts = [(PX + wr * math.cos(TAU * k / seg), PY + wr * math.sin(TAU * k / seg), z) for k in range(seg + 1) for z in zs]
        uvs = [(k * TAU * wr / seg / tile, (z - PIT_FLOOR) / tile) for k in range(seg + 1) for z in zs]
        mesh_object("pit_wall", verts, [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2) for k in range(seg)], wall_mat, "pit", uvs)

    floor_mat = photo_material("pit_floor", "asphalt_02", 6.0, 0.5) or roof_mat
    ring = [(PX + (PR + 16) * math.cos(TAU * k / 48), PY + (PR + 16) * math.sin(TAU * k / 48), PIT_FLOOR + 0.05) for k in range(48)]
    mesh_object("pit_floor", [(PX, PY, PIT_FLOOR + 0.05), *ring], [(0, 1 + k, 1 + (k + 1) % 48) for k in range(48)], floor_mat, "pit")

    fog = bpy.data.materials.new("pit_fog")  # névoa mais grossa lá dentro (a luz dos letreiros vira feixe)
    fog.use_nodes = True
    fog.node_tree.nodes.clear()
    vol = fog.node_tree.nodes.new("ShaderNodeVolumePrincipled")
    vol.inputs["Density"].default_value = 0.004
    vol.inputs["Color"].default_value = rgba((0.75, 0.62, 0.55))
    fog.node_tree.links.new(vol.outputs[0], fog.node_tree.nodes.new("ShaderNodeOutputMaterial").inputs["Volume"])
    prism("pit_fog", footprint("cyl", 2 * PR + 4, 2 * PR + 4), rim - 20 - PIT_FLOOR, fog, "pit", (PX, PY, PIT_FLOOR), 0.0)

    for k in range(22):  # letreiros nas fachadas, mais perto do fundo
        a, r, w = rng.choice(towers)
        ca, sa = math.cos(a), math.sin(a)
        sw, sh = rng.uniform(2.5, 4.5), rng.uniform(7, 16)
        z = PIT_FLOOR + 5 + 150 * rng.random() ** 2
        off, rr = rng.uniform(-0.3, 0.3) * w, r - PIECE_DEPTH - 0.4
        brand = BAIZANG if k == 0 else rng.choice(BRANDS)
        brand_sign(f"pit_sign_{k}", brand, PX + ca * rr - sa * off, PY + sa * rr + ca * off, z, sw, sh, math.atan2(-ca, sa), "pit")
        lamp(f"pit_sign_light_{k}", (PX + ca * (rr - 2) - sa * off, PY + sa * (rr - 2) + ca * off, z + sh / 2), brand[2], 2500, 2.0)
    for k in range(10):  # luminárias quentes perto do chão, em volta
        a = TAU * k / 10
        lamp(f"pit_lamp_{k}", (PX + math.cos(a) * (PR - 8), PY + math.sin(a) * (PR - 8), PIT_FLOOR + 5), (1.0, 0.7, 0.45), 3000, 0.5)


def near_flight(b, dist, below=70):
    return any(math.hypot(px - b["x"], py - b["y"]) < dist and pz < below for px, py, pz, *_ in CAM_SAMPLES[::3])


build_pit()


# ---------------------------------------------------------------- detalhes por código (capítulos 8 a 10 do tutorial)
# Fios caídos, varais de lâmpadas, passarelas, canos e máquinas: quebram as linhas retas.
# Nada passa a menos de 16 m do eixo do fosso (por onde a câmera desce).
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


def wall_point(a, z, inset=2.0):
    r = PR - PIECE_DEPTH - inset
    return (PX + r * math.cos(a), PY + r * math.sin(a), z)


rim = ground_height(PX, PY)
for k in range(34):  # fios de um lado ao outro do fosso (e alguns com lâmpadas)
    a = rng.uniform(0, TAU)
    da = math.radians(rng.uniform(40, 150))  # até 150 graus: o fio passa longe do meio
    z = rng.uniform(PIT_FLOOR + 25, rim - 8)
    a_pt, b_pt = wall_point(a, z), wall_point(a + da, z + rng.uniform(-6, 6))
    pts = sag(a_pt, b_pt, math.dist(a_pt, b_pt) * rng.uniform(0.04, 0.12))
    tube(f"pit_cable_{k}", pts, rng.uniform(0.06, 0.18), cable_mat, "pit")
    if rng.random() < 0.35:
        bulbs(f"pit_bulbs_{k}", pts, 2.2, 0.16, bulb_mat, "pit")
for k in range(5):  # passarelas atravessando o fosso, com uma linha de luz embaixo
    a = rng.uniform(0, TAU)
    da = math.radians(rng.uniform(50, 120))
    z = rng.uniform(PIT_FLOOR + 30, rim - 40)
    a_pt, b_pt = wall_point(a, z, 0.0), wall_point(a + da, z, 0.0)
    mid = ((a_pt[0] + b_pt[0]) / 2, (a_pt[1] + b_pt[1]) / 2)
    rot = math.atan2(b_pt[1] - a_pt[1], b_pt[0] - a_pt[0])
    length = math.dist(a_pt[:2], b_pt[:2])
    add_box(f"pit_bridge_{k}", (*mid, z), (length, 2.6, 0.35), pipe_mat, "pit", rot)
    add_box(f"pit_bridge_light_{k}", (*mid, z - 0.08), (length, 0.15, 0.08), neon_for(rng.choice(["cyan", "amber"])), "pit", rot)
    for side in (-1, 1):  # corrimão
        ox, oy = -math.sin(rot) * 1.25 * side, math.cos(rot) * 1.25 * side
        tube(f"pit_rail_{k}_{side}", [(a_pt[0] + ox, a_pt[1] + oy, z + 1.1), (b_pt[0] + ox, b_pt[1] + oy, z + 1.1)], 0.05, pipe_mat, "pit")
for k in range(4):  # anéis de cano dando a volta no fosso, colados nas fachadas
    z = rng.uniform(PIT_FLOOR + 15, rim - 20)
    tube(f"pit_ring_pipe_{k}", [wall_point(TAU * i / 48, z, -0.5) for i in range(49)], rng.uniform(0.4, 0.9), pipe_mat, "pit")
for k in range(16):  # canos subindo pelas fachadas, em feixes de 2 a 4
    a = rng.uniform(0, TAU)
    z_top = rng.uniform(PIT_FLOOR + 60, rim)
    for j in range(rng.randint(2, 4)):
        aj = a + j * 1.4 / PR
        tube(f"pit_pipe_{k}_{j}", [wall_point(aj, PIT_FLOOR), wall_point(aj, z_top)], rng.uniform(0.25, 0.6), pipe_mat, "pit")
if PACK_ROOF:  # ar-condicionado pendurado nas fachadas, virado para dentro
    for k in range(60):
        a = rng.uniform(0, TAU)
        src = rng.choice([o for o in PACK_ROOF if "Airconditioner" in o.name] or PACK_ROOF)
        x0, x1, y0, y1, zb0, zb1 = mesh_box(src)
        s_ = 1.4 / max(0.1, zb1 - zb0)  # cerca de 1,4 m de altura
        place(src, f"pit_ac_{k}", "pit", ((x0 + x1) / 2, y1, zb0), wall_point(a, rng.uniform(PIT_FLOOR + 3, rim - 5), 0.0),
              math.atan2(-math.cos(a), math.sin(a)), (s_, s_, s_))


for b in buildings:
    if near_path(b["x"], b["y"], KITBASH_DIST) and b["kind"] == "box" and b["cls"] in ("low", "mid") and not b.get("clad"):
        clad_box(b, f"clad_{int(b['x'])}_{int(b['y'])}")

# Fios entre prédios vizinhos perto do caminho da câmera (de um telhado ou parede para o outro)
near = [b for b in buildings if near_path(b["x"], b["y"], KITBASH_DIST)]
for k in range(40):
    if len(near) < 2:
        break
    a = rng.choice(near)
    others = [o for o in near if o is not a and 12 < math.hypot(o["x"] - a["x"], o["y"] - a["y"]) < 55]
    if not others:
        continue
    b = rng.choice(others)
    za = a["z0"] + min(a["h"], b["h"]) * rng.uniform(0.4, 0.95)
    zb = za + rng.uniform(-4, 4)
    d_ = math.hypot(b["x"] - a["x"], b["y"] - a["y"])
    ux, uy = (b["x"] - a["x"]) / d_, (b["y"] - a["y"]) / d_
    pa = (a["x"] + ux * min(a["w"], a["d"]) / 2, a["y"] + uy * min(a["w"], a["d"]) / 2, za)
    pb = (b["x"] - ux * min(b["w"], b["d"]) / 2, b["y"] - uy * min(b["w"], b["d"]) / 2, zb)
    pts = sag(pa, pb, math.dist(pa, pb) * rng.uniform(0.05, 0.12))
    tube(f"city_cable_{k}", pts, 0.1, cable_mat, "mid")
    if rng.random() < 0.3:
        bulbs(f"city_bulbs_{k}", pts, 2.0, 0.14, bulb_mat, "mid")
target, tries = 1150, 0
while len(buildings) < target and tries < target * 40:
    tries += 1
    x = rng.uniform(-750, 750)
    y = -700 + 1950 * rng.random() ** 1.5  # sorteia mais perto da câmera: a frente fica apertada
    if not visible(x, y):
        continue
    cls, w, d, h = size_for(x, y)
    r = max(w, d) / 2
    if math.hypot(x - PX, y - PY) < PR + 26 + r:  # o fosso e as torres da borda
        continue
    if not on_land(x, y, r) or not free(x, y, r) or near_road(x, y, r) or blocks_camera(x, y, r, ground_height(x, y) + h):
        continue
    build(f"b{len(buildings)}", x, y, w, d, h, cls)


# ---------------------------------------------------------------- detalhes nos prédios

def facing_camera(b):
    """A face do prédio mais virada para a câmera: (meio da face, normal, largura)."""
    best = None
    pts = b["pts"]
    for i, (ax, ay) in enumerate(pts):
        bx, by = pts[(i + 1) % len(pts)]
        ex, ey = bx - ax, by - ay
        length = math.hypot(ex, ey)
        wnx, wny = to_world(0, 0, b["rot"], ey / length, -ex / length)
        mx, my = to_world(b["x"], b["y"], b["rot"], (ax + bx) / 2, (ay + by) / 2)
        to_cam = (CAM[0] - mx, CAM[1] - my)
        score = (wnx * to_cam[0] + wny * to_cam[1]) / (math.hypot(*to_cam) or 1)
        if best is None or score > best[0]:
            best = (score, (mx, my), (wnx, wny), length)
    return best[1:]


def ring(name, b, z, mat, t=0.6):
    """Anel de luz em volta do topo (o contorno do último degrau, um pouco para fora)."""
    (cx, cy), cur, _ = b["top"]
    grown = [(px * 1.03 + math.copysign(0.3, px), py * 1.03 + math.copysign(0.3, py)) for px, py in cur]
    prism(name, grown, t, mat, b["cls"], (cx, cy, z), b["rot"])


roof_signs = 0
for n, b in enumerate(buildings):
    if b["kind"] == "pack":  # o prédio do pack já vem com telhado, máquinas e janelas
        continue
    close = near_flight(b, 260, 200)  # perto do caminho da câmera, dá para ler: letreiro com nome
    if close and b["cls"] in ("tall", "mid") and roof_signs < 14 and rng.random() < 0.3:
        roof_sign(f"roof_sign_{n}", rng.choice(BRANDS), b, rng.uniform(0.7, 0.95))
        roof_signs += 1
        b["roof_sign"] = True
    cls, h, z0 = b["cls"], b["h"], b["z0"]
    (cx, cy), cur, top_z = b["top"]
    face_mid, normal, face_w = facing_camera(b)
    plane_rot = math.atan2(normal[0], -normal[1])
    out = (face_mid[0] + normal[0] * 0.35, face_mid[1] + normal[1] * 0.35)

    if b["kind"] != "wedge" and not b.get("roof_sign"):  # máquinas no telhado (e caixas d'água redondas nos baixos)
        for k in range(rng.randint(1, 4) if cls != "tall" else rng.randint(0, 2)):
            s = rng.uniform(2, max(2.5, min(7, b["w"] * 0.3)))
            wx, wy = to_world(cx, cy, b["rot"], rng.uniform(-0.3, 0.3) * b["w"], rng.uniform(-0.3, 0.3) * b["d"])
            if PACK_ROOF:  # ar-condicionado e casinhas de máquinas do pack
                src = rng.choice(PACK_ROOF)
                x0, x1, y0, y1, zb0, zb1 = mesh_box(src)
                k_s = min(1.0, b["w"] * 0.4 / (x1 - x0))
                place(src, f"roof_{n}_{k}", cls, ((x0 + x1) / 2, (y0 + y1) / 2, zb0), (wx, wy, top_z),
                      b["rot"] + rng.choice((0, math.pi / 2)), (k_s, k_s, k_s))
                continue
            kind = "cyl" if cls == "low" and rng.random() < 0.3 else "box"
            prism(f"roof_{n}_{k}", footprint(kind, s, s * rng.uniform(0.7, 1.3)), rng.uniform(1.5, 5), roof_mat, cls,
                  (wx, wy, top_z), b["rot"])

    if cls == "tall" and rng.random() < 0.45:  # anéis de luz perto do topo
        mat = neon_for(rng.choice(["cyan", "cyan", "magenta", "amber"]))
        for k in range(rng.choice([1, 2, 3])):
            ring(f"ring_{n}_{k}", b, top_z - 2 - k * 5, mat)
    if cls in ("tall", "mid") and b["kind"] != "cyl" and rng.random() < 0.3:  # neon nas quinas da frente
        mat = neon_for(rng.choice(["cyan", "magenta", "violet", "amber"]))
        corners = sorted(b["pts"], key=lambda p: to_world(b["x"], b["y"], b["rot"], *p)[1])[:2]
        for k, (lx, ly) in enumerate(corners):
            wx, wy = to_world(b["x"], b["y"], b["rot"], lx * 1.01, ly * 1.01)
            add_box(f"edge_{n}_{k}", (wx, wy, z0 + 4), (0.35, 0.35, b["base_h"] * rng.uniform(0.6, 0.95)), mat, cls, b["rot"])
    if cls in ("tall", "mid") and b["base_h"] > 40 and rng.random() < 0.22:  # telão na face da frente
        sw = face_w * rng.uniform(0.55, 0.85)
        sh = min(b["base_h"] * 0.45, sw * rng.uniform(1.1, 2.2))
        z = z0 + rng.uniform(b["base_h"] * 0.2, max(b["base_h"] * 0.2, b["base_h"] - sh - 4))
        add_plane(f"screen_{n}", (out[0], out[1], z), (sw, sh), plane_rot, rng.choice(screens), cls)
    elif cls in ("low", "mid") and rng.random() < 0.3:  # letreiro vertical com símbolos
        sw = rng.uniform(2.2, 4.0)
        sh = min(h * 0.7, sw * rng.uniform(3.5, 6))
        z = z0 + rng.uniform(4.5, max(4.6, h - sh - 1))
        offset = rng.uniform(-0.3, 0.3) * face_w
        sx, sy = out[0] + normal[1] * offset, out[1] - normal[0] * offset
        if close:
            brand_sign(f"sign_{n}", rng.choice(BRANDS), sx, sy, z, sw, sh, plane_rot, cls)
        else:
            add_plane(f"sign_{n}", (sx, sy, z), (sw, sh), plane_rot, rng.choice(signs), cls)

# Uma antena só, na torre mais alta, com a luz de aviso
(mx, my), _, mz = megas[0]["top"]
add_box("antenna", (mx, my, mz), (1.2, 1.2, 55), plain_material("metal", (0.08, 0.085, 0.09), 0.35, 0.8, 0.4), "tall")
add_box("antenna_beacon", (mx, my, mz + 55), (2.2, 2.2, 2.2), beacon_material("beacon", 0.0), "tall")

# Cidades de fundo, depois da nossa (as altas mais perto, as baixas lá longe, só um tapete de luz)
for src, (fx, fy, fr) in zip(PACK_FAR, [(-1400, 2700, 0.0), (1000, 2900, 0.5), (-3600, 3900, 0.2), (3300, 3800, -0.3)]):
    x0, x1, y0, y1, zb0, _ = mesh_box(src)
    place(src, f"far_{src.name}", "far", ((x0 + x1) / 2, (y0 + y1) / 2, zb0), (fx, fy, -4.0), fr, (1, 1, 1))

# O hotel Baizang no alto da torre de vidro (dá para ler desde o começo do voo)
roof_sign("roof_sign_baizang", BAIZANG, megas[1], 1.0)
# e o nome do hotel descendo pela fachada, em letras grandes
b = megas[1]
face_mid, normal, face_w = facing_camera(b)
side = face_w * 0.32
sh = min(120.0, b["base_h"] * 0.7)
brand_sign("baizang_tall", BAIZANG, face_mid[0] + normal[0] * 0.5 + normal[1] * side,
           face_mid[1] + normal[1] * 0.5 - normal[0] * side, b["z0"] + b["base_h"] * 0.2, 14.0, sh,
           math.atan2(normal[0], -normal[1]), "tall", script="latin")

# Uma passarela gigante ligando as duas megatorres lá no alto
a, b = megas[0], megas[1]
span_rot = math.atan2(b["y"] - a["y"], b["x"] - a["x"])
span_len = math.hypot(b["x"] - a["x"], b["y"] - a["y"])
span_mid = ((a["x"] + b["x"]) / 2, (a["y"] + b["y"]) / 2)
add_box("skybridge", (*span_mid, 175), (span_len, 12, 9), STYLE_MATS["ribbon"][0], "tall", span_rot)
add_box("skybridge_light", (*span_mid, 174.5), (span_len, 12.6, 0.6), neon["cyan"], "tall", span_rot)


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
w_ramp.color_ramp.elements[0].color = (0.055, 0.028, 0.095, 1)  # brilho roxo da cidade no horizonte
w_ramp.color_ramp.elements[1].position = 0.64
w_ramp.color_ramp.elements[1].color = (0.002, 0.003, 0.008, 1)
w_bg = wn_nodes.new("ShaderNodeBackground")
wn_links.new(w_ramp.outputs[0], w_bg.inputs["Color"])
wn_links.new(w_bg.outputs[0], w_out.inputs["Surface"])
w_vol = wn_nodes.new("ShaderNodeVolumePrincipled")
w_vol.inputs["Density"].default_value = 0.0007
w_vol.inputs["Color"].default_value = (0.55, 0.6, 0.75, 1)
w_vol.inputs["Emission Strength"].default_value = 0.00004  # a fumaça da cidade brilha de leve
w_vol.inputs["Emission Color"].default_value = (0.35, 0.45, 0.8, 1)
wn_links.new(w_vol.outputs[0], w_out.inputs["Volume"])

moon = bpy.data.lights.new("moon", "SUN")  # luar azulado fraco: dá forma aos telhados
moon.energy = 1.0
moon.color = srgb((0.55, 0.62, 0.9))
moon.angle = math.radians(8)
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
                    ("volumetric_end", 2200.0), ("volumetric_tile_size", "4"), ("taa_render_samples", 64),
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

print("prédios:", len(buildings))
OUT.mkdir(parents=True, exist_ok=True)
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
