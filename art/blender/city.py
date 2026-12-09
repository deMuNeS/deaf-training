# Cidade do hero: uma megacidade cyberpunk original, feita só com código.
# - Prédios em degraus, alguns partidos ao meio (recortes), com antenas e máquinas no telhado
# - Fachada com textura: concreto manchado, escorrido de chuva, lajes e vidro escuro que reflete o neon
# - Janelas acesas em salas e andares; algumas acendem e apagam devagar
# - Faixas de neon, anéis de luz nos topos, telões com arte abstrata (sem texto) que mudam de cor devagar
# - Passarelas entre prédios, rodovias emaranhadas com carros, a cidade numa ilha (canal + ponte pênsil)
# - Água escura na frente refletindo tudo, névoa leve
# A animação é um loop de LOOP segundos: o fim emenda no começo sem pulo (bom para fundo de site).
#
# Como rodar:
# - No Blender: aba Scripting > Open > este arquivo > Alt+P (monta a cena; F12 renderiza; Espaço anima)
# - Sem abrir o Blender (salva em art/blender/renders/):
#   & "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b -P art/blender/city.py -- --render
#   ... -- --anim   (o loop inteiro em vídeo, na metade da resolução, para conferir o movimento)
#
# Tudo é sorteado com uma semente fixa (SEED): rodar de novo dá a mesma cidade.

import math
import random
import sys
from pathlib import Path

import bmesh
import bpy

SEED = 7
LOOP = 12  # segundos do loop
FPS = 24
OUT = Path(__file__).resolve().parent / "renders"
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
NAME = "city_v5"

# Cores do site (theme.css) e um magenta de apoio para os letreiros
CYAN = (0.31, 0.70, 0.75)
AMBER = (0.94, 0.64, 0.37)
MAGENTA = (0.85, 0.22, 0.75)
VIOLET = (0.45, 0.30, 0.95)
RED = (1.0, 0.12, 0.08)
WARM_WINDOW = (1.0, 0.72, 0.45)
COOL_WINDOW = (0.70, 0.90, 1.0)
HEADLIGHT = (1.0, 0.95, 0.85)
TAILLIGHT = (1.0, 0.1, 0.06)

TAU = math.tau


def srgb(c):
    # cor do CSS (sRGB) para a cor linear do Blender
    return tuple(((v + 0.055) / 1.055) ** 2.4 if v > 0.04045 else v / 12.92 for v in c)


def rgba(c):
    return (*srgb(c), 1.0)


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = FPS
scene.frame_start = 1
scene.frame_end = LOOP * FPS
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
        if isinstance(v, (int, float)):
            sock.default_value = v
        elif isinstance(v, tuple):
            sock.default_value = v
        else:
            self.link(v, sock)

    def math(self, op, a, b=0.0, clamp=False):
        n = self.node("ShaderNodeMath", operation=op, use_clamp=clamp)
        self.set(n.inputs[0], a)
        self.set(n.inputs[1], b)
        return n.outputs[0]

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

    def add(self, a, b):
        n = self.node("ShaderNodeAddShader")
        self.link(a, n.inputs[0])
        self.link(b, n.inputs[1])
        return n.outputs[0]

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
    streak_vec = g.combine(g.math("MULTIPLY", p[0], 1.0), g.math("MULTIPLY", p[1], 1.0), g.math("MULTIPLY", p[2], 0.04))
    streaks = g.noise(streak_vec, 0.5, 3)
    k = g.math("ADD", g.math("MULTIPLY", g.math("MULTIPLY", stains, streaks), 2.0 * spread), 1.0 - spread * 0.5)
    c = g.node("ShaderNodeMix", data_type="RGBA", blend_type="MULTIPLY")
    c.inputs["Factor"].default_value = 1.0
    c.inputs["A"].default_value = rgba(base)
    g.link(g.combine(k, k, k), c.inputs["B"])
    return c.outputs["Result"]


# ---------------------------------------------------------------- materiais

def tower_material(name, lit_share, warm_share, tint):
    """Fachada: concreto manchado com lajes, vidro escuro nas janelas apagadas e janelas acesas
    sorteadas por sala e por andar. Uma ou outra sala acende e apaga devagar.
    As janelas seguem a posição no mundo: ficam do mesmo tamanho em prédios de qualquer escala."""
    g = Graph(name)
    geo = g.node("ShaderNodeNewGeometry")
    px, py, pz = g.xyz(geo.outputs["Position"])
    nx, ny, nz = g.xyz(geo.outputs["Normal"])

    # coordenada horizontal da fachada: x nas faces que olham para y, e y nas que olham para x
    h = g.math("ADD", g.math("MULTIPLY", px, g.math("ABSOLUTE", ny)), g.math("MULTIPLY", py, g.math("ABSOLUTE", nx)))
    col = g.math("DIVIDE", h, 1.1)  # largura de uma janela + parede (m)
    row = g.math("DIVIDE", pz, 0.9)  # altura de um andar (m)
    fx = g.math("FRACT", col)
    fy = g.math("FRACT", row)
    in_x = g.math("MULTIPLY", g.math("GREATER_THAN", fx, 0.16), g.math("LESS_THAN", fx, 0.84))
    in_y = g.math("MULTIPLY", g.math("GREATER_THAN", fy, 0.24), g.math("LESS_THAN", fy, 0.8))
    wall = g.math("LESS_THAN", g.math("ABSOLUTE", nz), 0.5)  # telhado não tem janela
    glass = g.math("MULTIPLY", g.math("MULTIPLY", in_x, in_y), wall)
    slab = g.math("MULTIPLY", g.math("LESS_THAN", fy, 0.1), wall)  # a borda da laje de cada andar

    # sorteio por sala (3 janelas) e por andar
    info = g.node("ShaderNodeObjectInfo")
    seed = g.math("MULTIPLY", info.outputs["Random"], 997.0)
    room = g.white(g.combine(g.math("FLOOR", g.math("DIVIDE", col, 3.0)), g.math("FLOOR", row), seed))
    floor_n = g.white(g.combine(0.0, g.math("FLOOR", g.math("DIVIDE", row, 3.0)), seed), 1.7).outputs["Value"]
    share = g.math("MULTIPLY", lit_share, g.math("MULTIPLY", g.math("MULTIPLY", floor_n, floor_n), 2.6))
    share = g.math("MULTIPLY", share, g.math("ADD", g.math("MULTIPLY", info.outputs["Random"], 1.2), 0.3))
    lit_still = g.math("LESS_THAN", room.outputs["Value"], share)

    # 2% das salas acendem e apagam: cada uma muda duas vezes por loop, numa hora sorteada
    room_c = g.xyz(room.outputs["Color"])
    other = g.white(g.combine(g.math("FLOOR", g.math("DIVIDE", col, 3.0)), g.math("FLOOR", row), seed), 5.3).outputs["Value"]
    blinker = g.math("LESS_THAN", other, 0.02)
    lit_blink = g.math("LESS_THAN", g.math("FRACT", g.math("ADD", g.math("DIVIDE", g.time(), LOOP), room_c[2])), 0.55)
    lit = g.math("ADD", lit_still, g.math("MULTIPLY", blinker, g.math("SUBTRACT", lit_blink, lit_still)))
    window = g.math("MULTIPLY", glass, lit)

    warm = g.math("LESS_THAN", room_c[0], warm_share)
    color = g.mix(warm, COOL_WINDOW, WARM_WINDOW)
    glow = g.math("ADD", g.math("MULTIPLY", room_c[1], 1.6), 0.5)
    light = g.emission(color, g.math("MULTIPLY", window, glow))

    # concreto com manchas, um pouco mais claro na borda das lajes; vidro escuro e liso nas janelas
    concrete_col = grime(g, geo.outputs["Position"], tint)
    concrete_col = g.mix(g.math("MULTIPLY", slab, 0.5), concrete_col, (0.16, 0.16, 0.17))
    rough = g.math("ADD", g.math("MULTIPLY", g.noise(geo.outputs["Position"], 0.2), 0.5), 0.35)
    concrete = g.bsdf(concrete_col, rough, 0.15)
    concrete = g.add(concrete, city_glow(g, concrete_col, pz))
    glass_bsdf = g.bsdf((0.02, 0.03, 0.05), 0.08, 0.0, 1.0)
    body = g.mix_shader(glass, concrete, glass_bsdf)
    return g.done(g.add(body, light))


def city_glow(g, color, pz):
    """A luz que a cidade joga nos próprios prédios: quente perto das ruas, sumindo com a altura,
    e um resto azulado lá em cima. Faz a textura do concreto aparecer sem precisar de lâmpadas."""
    warm = g.math("MULTIPLY", g.math("EXPONENT", g.math("DIVIDE", pz, -70.0)), 5.0)
    tint = g.mix(g.math("MINIMUM", warm, 1.0), (0.5, 0.55, 0.9), (1.0, 0.62, 0.4))
    lit = g.node("ShaderNodeMix", data_type="RGBA", blend_type="MULTIPLY")
    lit.inputs["Factor"].default_value = 1.0
    g.link(color, lit.inputs["A"])
    g.link(tint, lit.inputs["B"])
    return g.emission(lit.outputs["Result"], g.math("ADD", warm, 0.8))


def plain_material(name, base, roughness=0.6, metallic=0.2, spread=0.6):
    """Concreto/metal escuro com manchas (telhados, máquinas, passarelas, pilares)."""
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
    """Luz vermelha de aviso no topo das antenas: pisca curto a cada 2 segundos."""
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
    fac = g.math("MULTIPLY", g.math("SUBTRACT", fac, 0.2), 2.5, clamp=True)  # mais contraste: as duas cores separadas
    col_a = g.mix(slow, a, c)
    col_b = g.mix(slow, b, d)
    color = g.mix(fac, col_a, col_b)
    led = g.math("MULTIPLY",
                 g.math("GREATER_THAN", g.math("FRACT", g.math("MULTIPLY", u[0], 60.0)), 0.2),
                 g.math("GREATER_THAN", g.math("FRACT", g.math("MULTIPLY", u[1], 110.0)), 0.2))
    return g.done(g.emission(color, g.math("MULTIPLY", led, 1.0)))  # brilho baixo: a cor não desbota


def road_material(name, road_id):
    """Rodovia: concreto escuro em cima com os carros andando (faróis brancos num sentido, lanternas
    vermelhas no outro); dos lados, uma faixa de luz contínua. UV: x = metros ao longo da via, y = 0 a 1 de lado a lado.
    Os carros se repetem a cada SPEED * LOOP metros, para o loop emendar."""
    speed = 15.0
    slot = 20.0  # um carro (ou um buraco) a cada 20 m
    period = int(speed * LOOP / slot)  # slots até o desenho se repetir
    g = Graph(name)
    coord = g.node("ShaderNodeTexCoord")
    u, v, _ = g.xyz(coord.outputs["UV"])
    lane = g.math("FLOOR", g.math("MULTIPLY", v, 4.0))  # 4 faixas
    forward = g.math("LESS_THAN", lane, 2.0)  # faixas 0 e 1 vão para +x
    direction = g.math("SUBTRACT", g.math("MULTIPLY", forward, 2.0), 1.0)
    moved = g.math("SUBTRACT", u, g.math("MULTIPLY", g.math("MULTIPLY", g.time(), speed), direction))
    moved = g.math("ADD", moved, g.math("MULTIPLY", lane, 7.3))  # cada faixa começa num ponto
    index = g.math("FLOOR", g.math("DIVIDE", moved, slot))
    index = g.math("FLOORED_MODULO", index, float(period))
    there = g.math("LESS_THAN", g.white(g.combine(index, lane, float(road_id))).outputs["Value"], 0.45)
    in_slot = g.math("LESS_THAN", g.math("FRACT", g.math("DIVIDE", moved, slot)), 4.0 / slot)
    in_lane = g.math("LESS_THAN", g.math("ABSOLUTE", g.math("SUBTRACT", g.math("FRACT", g.math("MULTIPLY", v, 4.0)), 0.5)), 0.22)
    car = g.math("MULTIPLY", g.math("MULTIPLY", there, in_slot), in_lane)
    color = g.mix(forward, TAILLIGHT, HEADLIGHT)
    lights = g.emission(color, g.math("MULTIPLY", car, 12.0))
    geo = g.node("ShaderNodeNewGeometry")
    deck = g.bsdf(grime(g, geo.outputs["Position"], (0.05, 0.05, 0.055)), 0.5, 0.1)
    return g.done(g.add(deck, lights))


def road_side_material(name, color):
    """Lateral da rodovia: concreto manchado com uma faixa de luz perto do topo."""
    g = Graph(name)
    coord = g.node("ShaderNodeTexCoord")
    _, v, _ = g.xyz(coord.outputs["UV"])
    strip = g.math("MULTIPLY", g.math("GREATER_THAN", v, 0.7), g.math("LESS_THAN", v, 0.85))
    geo = g.node("ShaderNodeNewGeometry")
    body = g.bsdf(grime(g, geo.outputs["Position"], (0.06, 0.06, 0.065)), 0.6, 0.1)
    return g.done(g.add(body, g.emission(color, g.math("MULTIPLY", strip, 6.0))))


def bulbs_material(name, color, spacing, strength):
    """Fio de lâmpadas (cabos da ponte, beira-mar): pontos acesos a cada spacing metros (UV x em metros)."""
    g = Graph(name)
    coord = g.node("ShaderNodeTexCoord")
    u, _, _ = g.xyz(coord.outputs["UV"])
    dot = g.math("LESS_THAN", g.math("FRACT", g.math("DIVIDE", u, spacing)), 0.25)
    dark = g.bsdf((0.05, 0.05, 0.06), 0.4, 0.6)
    return g.done(g.add(dark, g.emission(color, g.math("ADD", g.math("MULTIPLY", dot, strength), 0.2))))


# ---------------------------------------------------------------- malhas e objetos

def box_mesh():
    """Cubo de 1 m com a base no chão (z de 0 a 1): a escala em z vira a altura."""
    mesh = bpy.data.meshes.new("box")
    v = [(x, y, z) for z in (0, 1) for y in (-0.5, 0.5) for x in (-0.5, 0.5)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    mesh.from_pydata(v, [], f)
    mesh.materials.append(None)
    return mesh


BOX = box_mesh()
collections = {}


def collection(name):
    if name not in collections:
        c = bpy.data.collections.new(name)
        scene.collection.children.link(c)
        collections[name] = c
    return collections[name]


def add_box(name, loc, scale, mat, layer, rot=0.0):
    obj = bpy.data.objects.new(name, BOX)
    obj.location = loc
    obj.scale = scale
    obj.rotation_euler = (0, 0, rot)
    collection(layer).objects.link(obj)
    # a malha é a mesma em todas as caixas: o material fica no objeto, não na malha
    obj.material_slots[0].link = "OBJECT"
    obj.material_slots[0].material = mat
    return obj


def add_plane(name, loc, size, mat, layer):
    """Retângulo de pé, virado para a câmera (-y), com UV de 0 a 1."""
    mesh = bpy.data.meshes.new(name)
    w, h = size
    mesh.from_pydata([(-w / 2, 0, 0), (w / 2, 0, 0), (w / 2, 0, h), (-w / 2, 0, h)], [], [(0, 1, 2, 3)])
    mesh.uv_layers.new().data.foreach_set("uv", [0, 0, 1, 0, 1, 1, 0, 1])
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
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
                for k in range(3)))
    out.append(points[-1])
    return out


def sweep(name, path, width, thick, top_mat, side_mat, layer):
    """Arrasta um retângulo (width x thick) ao longo do caminho: vira uma via, um cabo, uma passarela.
    UV em cima: x = metros ao longo, y = 0 a 1 de lado a lado. Dos lados: y = 0 embaixo a 1 em cima."""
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
    faces, uvs, mats = [], [], []
    for i in range(len(path) - 1):
        a, b = 4 * i, 4 * (i + 1)
        d0, d1 = dists[i], dists[i + 1]
        faces.append((a, b, b + 1, a + 1))  # em cima
        uvs += [(d0, 0), (d1, 0), (d1, 1), (d0, 1)]
        mats.append(0)
        for s0, s1 in ((1, 2), (2, 3), (3, 0)):  # lado, embaixo, lado
            faces.append((a + s0, b + s0, b + s1, a + s1))
            uvs += [(d0, 1), (d1, 1), (d1, 0), (d0, 0)]
            mats.append(1)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    uv = mesh.uv_layers.new()
    uv.data.foreach_set("uv", [c for pair in uvs for c in pair])
    mesh.polygons.foreach_set("material_index", mats)
    mesh.materials.append(top_mat)
    mesh.materials.append(side_mat)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    collection(layer).objects.link(obj)
    return obj


# ---------------------------------------------------------------- materiais da cidade

TINTS = [(0.07, 0.075, 0.09), (0.09, 0.085, 0.08), (0.06, 0.07, 0.08)]
tower_mats = [tower_material(f"tower_{i}", lit, warm, TINTS[i % 3]) for i, (lit, warm) in enumerate(
    [(0.22, 0.55), (0.14, 0.2), (0.3, 0.4), (0.1, 0.7), (0.25, 0.1)]
)]
roof_mat = plain_material("roof", (0.05, 0.05, 0.055), 0.7, 0.1, 0.8)
metal_mat = plain_material("metal", (0.08, 0.085, 0.09), 0.35, 0.8, 0.4)
neon = {c: neon_material(f"neon_{c}", col, s) for c, col, s in
        (("cyan", CYAN, 18), ("magenta", MAGENTA, 16), ("violet", VIOLET, 16), ("amber", AMBER, 14))}
neon_pulse = {c: neon_material(f"neon_{c}_pulse", col, s, True, i * 1.7) for i, (c, col, s) in
              enumerate((("cyan", CYAN, 18), ("magenta", MAGENTA, 16), ("amber", AMBER, 14)))}
beacons = [beacon_material(f"beacon_{i}", i / 3) for i in range(3)]
SCREEN_COLORS = [
    ((0.9, 0.1, 0.55), (0.25, 0.1, 0.8)),
    ((0.1, 0.75, 0.85), (0.3, 0.1, 0.7)),
    ((0.95, 0.45, 0.1), (0.7, 0.1, 0.2)),
    ((0.9, 0.1, 0.6), (0.1, 0.7, 0.8)),
]


def neon_for(color):
    return neon_pulse[color] if color in neon_pulse and rng.random() < 0.25 else neon[color]


# ---------------------------------------------------------------- o terreno: ilha, canal e a outra margem

CHANNEL = (195.0, 305.0)  # o canal que separa a ilha (esquerda) da outra margem (direita)
SHORE_Y = 40.0  # a beira da água, na frente


def on_channel(x, half):
    return x + half > CHANNEL[0] - 6 and x - half < CHANNEL[1] + 6


ground_mat = plain_material("ground", (0.035, 0.035, 0.04), 0.85, 0.0, 0.8)
add_box("island", ((-600 + CHANNEL[0]) / 2, 500, -1), (CHANNEL[0] + 600, 920, 1), ground_mat, "near")
add_box("mainland", ((CHANNEL[1] + 700) / 2, 500, -1), (700 - CHANNEL[1], 920, 1), ground_mat, "near")

water = Graph("water")
wpos = water.node("ShaderNodeNewGeometry").outputs["Position"]
ripple_vec = water.node("ShaderNodeMapping")
water.link(wpos, ripple_vec.inputs["Vector"])
ripple_vec.inputs["Scale"].default_value = (1.0, 4.0, 1.0)  # ondas compridas, deitadas
wave_n = water.noise(ripple_vec.outputs[0], 0.35, 8)
bump = water.node("ShaderNodeBump")
bump.inputs["Strength"].default_value = 0.12
water.link(wave_n, bump.inputs["Height"])
wb = water.node("ShaderNodeBsdfPrincipled")
wb.inputs["Base Color"].default_value = rgba((0.01, 0.015, 0.02))
wb.inputs["Roughness"].default_value = 0.05
wb.inputs["Specular IOR Level"].default_value = 0.6
water.link(bump.outputs[0], wb.inputs["Normal"])
water.done(wb.outputs[0])
add_box("water", (0, 0, -1.6), (3000, 2400, 1), water.mat, "water")

# Calçadão com postes na beira da água (ilha e outra margem) e nas margens do canal
lamps = bulbs_material("shore_lamps", AMBER, 9.0, 14.0)
dark_mat = plain_material("dark", (0.04, 0.04, 0.045), 0.5, 0.3)
for name, path in (
    ("shore_island", [(-620, SHORE_Y, 1.2), (CHANNEL[0], SHORE_Y, 1.2)]),
    ("shore_main", [(CHANNEL[1], SHORE_Y, 1.2), (720, SHORE_Y, 1.2)]),
    ("shore_ch_l", [(CHANNEL[0], SHORE_Y, 1.2), (CHANNEL[0], 700, 1.2)]),
    ("shore_ch_r", [(CHANNEL[1], SHORE_Y, 1.2), (CHANNEL[1], 700, 1.2)]),
):
    sweep(name, path, 0.8, 0.8, lamps, lamps, "near")


# ---------------------------------------------------------------- rodovias emaranhadas

road_paths = []  # pontos de todas as vias (para os prédios não nascerem em cima delas)
DECK_Z = 30.0
BRIDGE_Y = 62.0


def road(name, points, road_id, side_color, width=16.0, pillars=True, layer="near"):
    path = smooth(points)
    sweep(name, path, width, 2.2, road_material(f"{name}_top", road_id), road_side_material(f"{name}_side", side_color), layer)
    road_paths.extend(path)
    if not pillars:
        return
    walked = 0.0
    for a, b in zip(path, path[1:]):
        walked += math.dist(a, b)
        if walked >= 34 and b[2] > 6 and not on_channel(b[0], 3):
            walked = 0.0
            add_box(f"{name}_pillar_{len(road_paths)}_{b[0]:.0f}", (b[0], b[1], 0), (3.2, 3.2, b[2] - 2.2), roof_mat, layer)


# Expressa da beira-mar: segue a margem, sobe e vira a ponte, continua na outra margem
road("road_shore", [(-640, 52, 14), (-420, 55, 14), (-200, 50, 16), (0, 54, 16), (120, 58, 22),
                    (CHANNEL[0] - 25, BRIDGE_Y, DECK_Z), (CHANNEL[0] + 5, BRIDGE_Y, DECK_Z)], 1, CYAN)
road("road_bridge", [(CHANNEL[0] - 6, BRIDGE_Y, DECK_Z), (CHANNEL[1] + 6, BRIDGE_Y, DECK_Z)], 2, CYAN, 18, pillars=False)
road("road_main", [(CHANNEL[1] - 5, BRIDGE_Y, DECK_Z), (CHANNEL[1] + 40, 60, 26), (480, 54, 16), (720, 52, 14)], 3, CYAN)
# Via alta ondulada, cruzando por cima e por baixo da expressa
road("road_upper", [(-620, 80, 34), (-470, 64, 42), (-330, 88, 28), (-190, 70, 46), (-40, 92, 30),
                    (90, 72, 44), (CHANNEL[0] - 12, 96, 36)], 4, AMBER)
# Via que mergulha: começa embaixo, passa por cima de tudo e desce para dentro da cidade
road("road_dive", [(-560, 100, 8), (-430, 76, 24), (-300, 48, 50), (-150, 84, 20), (-60, 60, 40),
                   (40, 98, 12), (130, 118, 30), (150, 170, 46)], 5, MAGENTA)
# Trevo: uma volta em espiral ligando a expressa à via alta
helix = [(-260 + 30 * math.cos(a), 78 + 22 * math.sin(a), 14 + 26 * (a / TAU))
         for a in (i * TAU / 16 for i in range(17))]
road("road_loop", [(-320, 54, 14), *helix, (-180, 70, 40)], 6, AMBER, 12)
# Rampa que entra na cidade, entre os prédios
road("road_ramp", [(-100, 52, 16), (-80, 90, 24), (-110, 150, 34), (-70, 220, 42)], 7, CYAN, 12)


def near_road(x, y, half):
    return any(abs(px - x) < half + 12 and abs(py - y) < half + 12 for px, py, _ in road_paths[::3])


# ---------------------------------------------------------------- os prédios

# Faixas de profundidade (viram as camadas do parallax mais tarde). A câmera olha para +y.
BANDS = [
    ("near", 95, 160, (10, 26), (25, 110), 40),
    ("mid", 160, 290, (12, 30), (60, 220), 64),
    ("far", 290, 540, (14, 34), (40, 170), 90),
    ("horizon", 540, 900, (20, 50), (20, 90), 80),
]

towers = []  # (layer, x, y, w, d, base_height, top_x, top_y, top_w, top_d, total_height)


def roof_stuff(name, x, y, w, d, z, layer, tall):
    """Máquinas no telhado e, nos prédios altos, uma antena com luz de aviso."""
    for k in range(rng.randint(1, 4)):
        s = rng.uniform(2, min(7, w * 0.3))
        add_box(f"{name}_hvac_{k}", (x + rng.uniform(-w, w) * 0.3, y + rng.uniform(-d, d) * 0.3, z),
                (s, s * rng.uniform(0.6, 1.4), rng.uniform(1.5, 5)), roof_mat, layer)
    if tall and rng.random() < 0.55:
        ax, ay = x + rng.uniform(-w, w) * 0.25, y + rng.uniform(-d, d) * 0.25
        ah = rng.uniform(15, 45)
        add_box(f"{name}_antenna", (ax, ay, z), (0.7, 0.7, ah), metal_mat, layer)
        add_box(f"{name}_beacon", (ax, ay, z + ah), (1.4, 1.4, 1.4), rng.choice(beacons), layer)


def build_tower(name, layer, x, y, w, d, h, mat):
    """Prédio em degraus: a base, depois 0 a 2 andares mais estreitos (deslocados de leve).
    Alguns têm a base partida ao meio por um vão estreito (recorte de cima a baixo)."""
    tiers = rng.choice([1, 2, 2, 3]) if h > 50 else 1
    shares = [rng.uniform(0.45, 0.7) for _ in range(tiers - 1)]
    z, cx, cy, cw, cd = 0.0, x, y, w, d
    base_h = None
    left = h
    for t in range(tiers):
        th = left * shares[t] if t < tiers - 1 else left
        if t == 0 and h > 70 and w > 16 and rng.random() < 0.3:
            gap = rng.uniform(2.5, 4.5)  # o vão que parte o prédio
            half = (cw - gap) / 2
            add_box(f"{name}_a", (cx - (gap + half) / 2, cy, z), (half, cd, th), mat, layer)
            add_box(f"{name}_b", (cx + (gap + half) / 2, cy, z), (half, cd, th), mat, layer)
            add_box(f"{name}_slit", (cx, cy + cd * 0.25, z + 2), (gap, 0.5, th - 4), neon_for(rng.choice(["cyan", "magenta", "amber"])), layer)
        else:
            add_box(f"{name}_{t}", (cx, cy, z), (cw, cd, th), mat, layer)
        if t == 0:
            base_h = th
        z += th
        left -= th
        if t < tiers - 1:  # o próximo degrau é mais estreito, às vezes puxado para um lado
            nw, nd = cw * rng.uniform(0.55, 0.85), cd * rng.uniform(0.55, 0.85)
            cx += rng.uniform(-1, 1) * (cw - nw) / 2
            cy += rng.uniform(-1, 1) * (cd - nd) / 2
            cw, cd = nw, nd
    if layer != "horizon":
        roof_stuff(name, cx, cy, cw, cd, z, layer, h > 90)
    towers.append((layer, x, y, w, d, base_h, cx, cy, cw, cd, h))


for layer, y0, y1, width, height, count in BANDS:
    placed = 0
    tries = 0
    while placed < count and tries < count * 20:
        tries += 1
        x = rng.uniform(-420, 560)
        y = rng.uniform(y0, y1)
        w, d = rng.uniform(*width), rng.uniform(*width)
        if on_channel(x, w / 2) or (layer in ("near", "mid") and near_road(x, y, max(w, d) / 2)):
            continue
        center = math.exp(-(x / 170) ** 2)  # mais alto no meio da ilha (o centro financeiro)
        if x > CHANNEL[1]:
            center *= 0.4  # a outra margem é mais baixa
        hgt = rng.uniform(*height) * (0.6 + 0.8 * center)
        build_tower(f"{layer}_{placed}", layer, x, y, w, d, hgt, rng.choice(tower_mats))
        placed += 1

# Megatorres: poucas, muito altas, a silhueta que se reconhece de longe
for i, (x, y, w, h) in enumerate([(-38, 200, 22, 320), (12, 240, 30, 380), (64, 180, 18, 260)]):
    mat = rng.choice(tower_mats)
    add_box(f"mega_{i}", (x, y, 0), (w, w, h * 0.62), mat, "mid")
    add_box(f"mega_{i}_mid", (x, y, h * 0.62), (w * 0.78, w * 0.78, h * 0.38), mat, "mid")
    add_box(f"mega_{i}_crown", (x, y, h), (w * 0.55, w * 0.55, 24), mat, "mid")
    add_box(f"mega_{i}_spire", (x, y, h + 24), (1.2, 1.2, 40), neon["cyan"], "mid")
    add_box(f"mega_{i}_beacon", (x, y, h + 64), (1.8, 1.8, 1.8), beacons[i % 3], "mid")
    towers.append(("mid", x, y, w, w, h * 0.62, x, y, w * 0.78, w * 0.78, h))


def ring(name, x, y, w, d, z, mat, layer, t=0.6):
    """Anel de luz em volta do prédio (4 faixas finas, um pouco para fora da fachada)."""
    add_box(f"{name}_s", (x, y - d / 2 - 0.2, z), (w + 0.4, 0.3, t), mat, layer)
    add_box(f"{name}_n", (x, y + d / 2 + 0.2, z), (w + 0.4, 0.3, t), mat, layer)
    add_box(f"{name}_w", (x - w / 2 - 0.2, y, z), (0.3, d + 0.4, t), mat, layer)
    add_box(f"{name}_e", (x + w / 2 + 0.2, y, z), (0.3, d + 0.4, t), mat, layer)


for n, (layer, x, y, w, d, bh, tx, ty, tw, td, h) in enumerate(towers):
    if layer == "horizon":
        continue
    # anéis de luz perto do topo (como coroas acesas)
    if h > 90 and rng.random() < 0.5:
        color = rng.choice(["cyan", "cyan", "magenta", "amber"])
        mat = neon_for(color)
        for k in range(rng.choice([1, 2, 3])):
            ring(f"ring_{n}_{k}", tx, ty, tw, td, h * (0.97 - k * 0.04), mat, layer)
    # faixas de neon verticais na fachada da frente da base
    if rng.random() < 0.45:
        color = rng.choice(["cyan", "cyan", "magenta", "violet", "amber"])
        mat = neon_for(color)
        strips = rng.choice([1, 2, 4])
        for s in range(strips):
            sx = x - w / 2 + w * (s + 0.5) / strips if strips > 1 else x + rng.choice([-1, 1]) * w / 2
            add_box(f"neon_{n}_{s}", (sx, y - d / 2 - 0.15, bh * 0.05), (0.25, 0.25, bh * rng.uniform(0.6, 0.95)), mat, layer)
    # telão na fachada da frente
    if layer in ("near", "mid") and bh > 45 and rng.random() < 0.38:
        a, b = rng.choice(SCREEN_COLORS)
        c, dd = rng.choice(SCREEN_COLORS)
        sw = w * rng.uniform(0.6, 0.9)
        sh = min(bh * 0.45, sw * rng.uniform(1.2, 2.4))
        z = rng.uniform(bh * 0.15, max(bh * 0.15, bh - sh - 4))
        add_plane(f"screen_{n}", (x, y - d / 2 - 0.3, z), (sw, sh), screen_material(f"screen_{n}", a, b, c, dd, n), layer)

# Passarelas entre prédios vizinhos da mesma faixa, com uma linha de luz embaixo
walk_mat = plain_material("walkway", (0.07, 0.075, 0.085), 0.3, 0.5, 0.4)
walks = 0
near_mid = [t for t in towers if t[0] in ("near", "mid")]
for i, a in enumerate(near_mid):
    for b in near_mid[i + 1:]:
        if walks >= 28:
            break
        (_, ax, ay, aw, ad, ah, *_), (_, bx, by, bw, bd, bh, *_) = a, b
        left, right = (a, b) if ax < bx else (b, a)
        gap = (right[1] - right[3] / 2) - (left[1] + left[3] / 2)
        if 6 < gap < 45 and abs(ay - by) < min(ad, bd) * 0.35 and rng.random() < 0.6:
            z = min(ah, bh) * rng.uniform(0.25, 0.75)
            mid_x = (left[1] + left[3] / 2 + right[1] - right[3] / 2) / 2
            y = (ay + by) / 2
            add_box(f"walk_{walks}", (mid_x, y, z), (gap + 1, 4.5, 3.5), walk_mat, a[0])
            add_box(f"walk_{walks}_light", (mid_x, y - 2.4, z + 0.4), (gap + 1, 0.2, 0.3), neon["cyan" if walks % 3 else "amber"], a[0])
            walks += 1


# ---------------------------------------------------------------- a ponte pênsil sobre o canal

P1, P2 = CHANNEL[0] + 22, CHANNEL[1] - 22  # as duas torres da ponte
TOP = 105.0
for px in (P1, P2):
    for side in (-1, 1):
        add_box(f"pylon_{px:.0f}_{side}", (px, BRIDGE_Y + side * 10, 0), (4.5, 4.5, TOP), roof_mat, "near")
    for z in (DECK_Z + 18, TOP - 8):
        add_box(f"pylon_{px:.0f}_beam_{z:.0f}", (px, BRIDGE_Y, z), (4.5, 24.5, 4), roof_mat, "near")
    add_box(f"pylon_{px:.0f}_beacon", (px, BRIDGE_Y - 10, TOP), (2, 2, 2), beacons[0], "near")
cable_mat = bulbs_material("cable_lights", (0.95, 0.85, 0.7), 6.0, 10.0)
for side in (-1, 1):
    cy = BRIDGE_Y + side * 10
    span = [(P1 + (P2 - P1) * k / 24, cy, DECK_Z + 6 + (TOP - DECK_Z - 6) * (2 * k / 24 - 1) ** 2) for k in range(25)]
    left_back = [(CHANNEL[0] - 30, cy, DECK_Z + 1), (P1, cy, TOP)]
    right_back = [(P2, cy, TOP), (CHANNEL[1] + 30, cy, DECK_Z + 1)]
    for k, path in enumerate((span, left_back, right_back)):
        sweep(f"cable_{side}_{k}", path, 0.9, 0.9, cable_mat, cable_mat, "near")
    for x, _, z in span[1:-1]:  # tirantes verticais até o tabuleiro
        add_box(f"hanger_{side}_{x:.0f}", (x, cy, DECK_Z), (0.25, 0.25, z - DECK_Z), metal_mat, "near")


# ---------------------------------------------------------------- céu e névoa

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
w_ramp.color_ramp.elements[0].color = (0.05, 0.02, 0.07, 1)  # brilho roxo da cidade no horizonte
w_ramp.color_ramp.elements[1].position = 0.68
w_ramp.color_ramp.elements[1].color = (0.002, 0.003, 0.008, 1)
w_bg = wn_nodes.new("ShaderNodeBackground")
wn_links.new(w_ramp.outputs[0], w_bg.inputs["Color"])
wn_links.new(w_bg.outputs[0], w_out.inputs["Surface"])
w_vol = wn_nodes.new("ShaderNodeVolumePrincipled")
w_vol.inputs["Density"].default_value = 0.0006
w_vol.inputs["Color"].default_value = (0.55, 0.6, 0.75, 1)
w_vol.inputs["Emission Strength"].default_value = 0.00003  # a fumaça da cidade brilha de leve
w_vol.inputs["Emission Color"].default_value = (0.55, 0.3, 0.75, 1)
wn_links.new(w_vol.outputs[0], w_out.inputs["Volume"])


# ---------------------------------------------------------------- luz nas fachadas

# Sem isto, só o que brilha aparece e o concreto fica preto chapado. Luar azulado fraco vindo da
# frente e de cima (o brilho quente das ruas fica no material das fachadas: city_glow).
moon = bpy.data.lights.new("moon", "SUN")
moon.energy = 1.2
moon.color = srgb((0.55, 0.62, 0.9))
moon.angle = math.radians(8)
moon_obj = bpy.data.objects.new("moon", moon)
moon_obj.rotation_euler = (math.radians(62), 0, math.radians(-25))
scene.collection.objects.link(moon_obj)



# ---------------------------------------------------------------- câmera e render

cam_data = bpy.data.cameras.new("cam")
cam_data.lens = float(ARGS[ARGS.index("--lens") + 1]) if "--lens" in ARGS else 35  # --lens 120: ver detalhes
cam_data.clip_end = 4000
cam_data.shift_y = float(ARGS[ARGS.index("--shift") + 1]) if "--shift" in ARGS else 0.1  # sobe o quadro sem inclinar
cam = bpy.data.objects.new("cam", cam_data)
cam.location = (0, -620, 55)
cam.rotation_euler = (math.radians(89), 0, 0)
scene.collection.objects.link(cam)
scene.camera = cam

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

ee = scene.eevee
for attr, value in (("use_raytracing", True), ("use_volume_custom_range", True), ("volumetric_start", 50.0),
                    ("volumetric_end", 1800.0), ("volumetric_tile_size", "4"), ("taa_render_samples", 64)):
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
    for name, value in (("Type", "Bloom"), ("Threshold", 1.0), ("Strength", 0.6), ("Size", 0.7)):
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

OUT.mkdir(parents=True, exist_ok=True)
if "--render" in ARGS:
    frame = int(ARGS[ARGS.index("--frame") + 1]) if "--frame" in ARGS else 1
    scene.frame_set(frame)
    r.image_settings.file_format = "PNG"
    r.filepath = str(OUT / f"{NAME}_f{frame}{'_detail' if '--lens' in ARGS else ''}.png")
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
    r.filepath = str(OUT / f"{NAME}_loop.mp4")
    bpy.ops.render.render(animation=True)
    print("vídeo salvo em", r.filepath)
