# Cidade do hero (etapa 1): uma megacidade cyberpunk original, feita só com código.
# Prédios altos com janelas acesas, faixas de neon verticais, telões com arte abstrata (sem texto),
# névoa e água escura na frente refletindo as luzes.
#
# Como rodar:
# - No Blender: aba Scripting > Open > este arquivo > Alt+P (monta a cena; F12 renderiza)
# - Sem abrir o Blender (renderiza direto em art/blender/renders/):
#   & "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b -P art/blender/city.py -- --render
#
# Tudo é sorteado com uma semente fixa (SEED): rodar de novo dá a mesma cidade.

import math
import random
import sys
from pathlib import Path

import bpy

SEED = 7
OUT = Path(__file__).resolve().parent / "renders"
RENDER = "--render" in sys.argv

# Cores do site (theme.css) e um magenta de apoio para os letreiros
CYAN = (0.31, 0.70, 0.75)
AMBER = (0.94, 0.64, 0.37)
RUST = (0.76, 0.40, 0.18)
MAGENTA = (0.85, 0.22, 0.75)
VIOLET = (0.45, 0.30, 0.95)
WARM_WINDOW = (1.0, 0.72, 0.45)
COOL_WINDOW = (0.70, 0.90, 1.0)


def srgb(c):
    # cor do CSS (sRGB) para a cor linear do Blender
    return tuple(((v + 0.055) / 1.055) ** 2.4 if v > 0.04045 else v / 12.92 for v in c)


def rgba(c):
    return (*srgb(c), 1.0)


# ---------------------------------------------------------------- cena vazia

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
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

    def node(self, kind, **props):
        n = self.nodes.new(kind)
        for key, value in props.items():
            setattr(n, key, value)
        return n

    def link(self, a, b):
        self.links.new(a, b)

    def math(self, op, a, b=0.0, clamp=False):
        n = self.node("ShaderNodeMath", operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                self.link(v, n.inputs[i])
        return n.outputs[0]


def emission_material(name, color, strength):
    g = Graph(name)
    em = g.node("ShaderNodeEmission")
    em.inputs["Color"].default_value = rgba(color)
    em.inputs["Strength"].default_value = strength
    g.link(em.outputs[0], g.out.inputs["Surface"])
    return g.mat


def tower_material(name, lit_share, warm_share):
    """Concreto escuro com janelas acesas sorteadas. As janelas seguem a posição no mundo,
    então ficam do mesmo tamanho em prédios de qualquer escala."""
    g = Graph(name)
    geo = g.node("ShaderNodeNewGeometry")
    sep_p = g.node("ShaderNodeSeparateXYZ")
    sep_n = g.node("ShaderNodeSeparateXYZ")
    g.link(geo.outputs["Position"], sep_p.inputs[0])
    g.link(geo.outputs["Normal"], sep_n.inputs[0])
    px, py, pz = sep_p.outputs
    nx, ny, nz = sep_n.outputs

    # coordenada horizontal da fachada: x nas faces que olham para y, e y nas que olham para x
    h = g.math("ADD", g.math("MULTIPLY", px, g.math("ABSOLUTE", ny)), g.math("MULTIPLY", py, g.math("ABSOLUTE", nx)))
    col = g.math("DIVIDE", h, 1.1)  # largura de uma janela + parede (m)
    row = g.math("DIVIDE", pz, 0.9)  # altura de um andar (m)

    # dentro do vidro: o meio de cada célula
    fx = g.math("FRACT", col)
    fy = g.math("FRACT", row)
    in_x = g.math("MULTIPLY", g.math("GREATER_THAN", fx, 0.18), g.math("LESS_THAN", fx, 0.82))
    in_y = g.math("MULTIPLY", g.math("GREATER_THAN", fy, 0.22), g.math("LESS_THAN", fy, 0.78))
    glass = g.math("MULTIPLY", in_x, in_y)
    wall = g.math("LESS_THAN", g.math("ABSOLUTE", nz), 0.5)  # telhado não tem janela
    glass = g.math("MULTIPLY", glass, wall)

    # sorteio por janela: célula (coluna, andar, prédio) -> ruído branco
    info = g.node("ShaderNodeObjectInfo")
    cell = g.node("ShaderNodeCombineXYZ")
    g.link(g.math("FLOOR", g.math("DIVIDE", col, 3.0)), cell.inputs[0])  # 3 janelas = uma sala
    g.link(g.math("FLOOR", row), cell.inputs[1])
    g.link(g.math("MULTIPLY", info.outputs["Random"], 997.0), cell.inputs[2])
    noise = g.node("ShaderNodeTexWhiteNoise", noise_dimensions="3D")
    g.link(cell.outputs[0], noise.inputs["Vector"])
    # cada prédio tem mais ou menos gente acordada, e os andares acendem em blocos (escritórios)
    floor = g.node("ShaderNodeCombineXYZ")
    g.link(g.math("FLOOR", g.math("DIVIDE", row, 3.0)), floor.inputs[1])
    g.link(g.math("MULTIPLY", info.outputs["Random"], 571.0), floor.inputs[2])
    floor_noise = g.node("ShaderNodeTexWhiteNoise", noise_dimensions="3D")
    g.link(floor.outputs[0], floor_noise.inputs["Vector"])
    fn = floor_noise.outputs["Value"]
    share = g.math("MULTIPLY", lit_share, g.math("MULTIPLY", g.math("MULTIPLY", fn, fn), 2.6))  # andares acesos ou apagados
    share = g.math("MULTIPLY", share, g.math("ADD", g.math("MULTIPLY", info.outputs["Random"], 1.2), 0.3))
    lit = g.math("LESS_THAN", noise.outputs["Value"], share)
    window = g.math("MULTIPLY", glass, lit)

    # cor da janela: quente ou fria, sorteada de novo (o canal de cor do ruído)
    sep_c = g.node("ShaderNodeSeparateColor")
    g.link(noise.outputs["Color"], sep_c.inputs[0])
    warm = g.math("LESS_THAN", sep_c.outputs[0], warm_share)
    mix = g.node("ShaderNodeMix", data_type="RGBA")
    g.link(warm, mix.inputs["Factor"])
    mix.inputs["A"].default_value = rgba(COOL_WINDOW)
    mix.inputs["B"].default_value = rgba(WARM_WINDOW)
    # brilho varia um pouco entre janelas
    glow = g.math("ADD", g.math("MULTIPLY", sep_c.outputs[1], 1.6), 0.5)

    em = g.node("ShaderNodeEmission")
    g.link(mix.outputs["Result"], em.inputs["Color"])
    g.link(g.math("MULTIPLY", window, glow), em.inputs["Strength"])

    body = g.node("ShaderNodeBsdfPrincipled")
    body.inputs["Base Color"].default_value = rgba((0.07, 0.075, 0.09))
    body.inputs["Roughness"].default_value = 0.45
    body.inputs["Metallic"].default_value = 0.3

    add = g.node("ShaderNodeAddShader")
    g.link(body.outputs[0], add.inputs[0])
    g.link(em.outputs[0], add.inputs[1])
    g.link(add.outputs[0], g.out.inputs["Surface"])
    return g.mat


def screen_material(name, a, b, seed):
    """Telão: padrão abstrato animável (células e faixas), em duas cores. Nada de texto."""
    g = Graph(name)
    coord = g.node("ShaderNodeTexCoord")
    vor = g.node("ShaderNodeTexVoronoi", feature="F1", voronoi_dimensions="4D")
    vor.inputs["Scale"].default_value = 4.0 + seed % 5
    vor.inputs["W"].default_value = seed  # cada telão com um desenho diferente
    g.link(coord.outputs["UV"], vor.inputs["Vector"])
    wave = g.node("ShaderNodeTexWave", wave_type="BANDS", bands_direction="Y")
    wave.inputs["Scale"].default_value = 18.0
    g.link(coord.outputs["UV"], wave.inputs["Vector"])
    ramp_mix = g.math("MULTIPLY", vor.outputs["Distance"], g.math("ADD", g.math("MULTIPLY", wave.outputs["Fac"], 0.5), 0.6))
    # grade de LED: linhas finas apagadas entre os "pixels" do telão
    uv = g.node("ShaderNodeSeparateXYZ")
    g.link(coord.outputs["UV"], uv.inputs[0])
    led_x = g.math("GREATER_THAN", g.math("FRACT", g.math("MULTIPLY", uv.outputs[0], 60.0)), 0.2)
    led_y = g.math("GREATER_THAN", g.math("FRACT", g.math("MULTIPLY", uv.outputs[1], 110.0)), 0.2)
    led = g.math("MULTIPLY", led_x, led_y)
    mix = g.node("ShaderNodeMix", data_type="RGBA")
    g.link(ramp_mix, mix.inputs["Factor"])
    mix.inputs["A"].default_value = rgba(a)
    mix.inputs["B"].default_value = rgba(b)
    em = g.node("ShaderNodeEmission")
    g.link(mix.outputs["Result"], em.inputs["Color"])
    g.link(g.math("MULTIPLY", led, 1.8), em.inputs["Strength"])
    g.link(em.outputs[0], g.out.inputs["Surface"])
    return g.mat


# ---------------------------------------------------------------- malhas e objetos

def box_mesh():
    """Cubo de 1 m com a base no chão (z de 0 a 1): a escala em z vira a altura do prédio."""
    mesh = bpy.data.meshes.new("box")
    v = [(x, y, z) for z in (0, 1) for y in (-0.5, 0.5) for x in (-0.5, 0.5)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    mesh.from_pydata(v, [], f)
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
    # a malha é a mesma em todos os prédios: o material fica no objeto, não na malha
    if not BOX.materials:
        BOX.materials.append(None)
    obj.material_slots[0].link = "OBJECT"
    obj.material_slots[0].material = mat
    return obj


def add_plane(name, loc, size, rot, mat, layer):
    mesh = bpy.data.meshes.new(name)
    w, h = size
    mesh.from_pydata([(-w / 2, 0, 0), (w / 2, 0, 0), (w / 2, 0, h), (-w / 2, 0, h)], [], [(0, 1, 2, 3)])
    mesh.uv_layers.new().data.foreach_set("uv", [0, 0, 1, 0, 1, 1, 0, 1])
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    collection(layer).objects.link(obj)
    return obj


# ---------------------------------------------------------------- materiais

tower_mats = [tower_material(f"tower_{i}", lit, warm) for i, (lit, warm) in enumerate(
    [(0.22, 0.55), (0.14, 0.2), (0.3, 0.4), (0.1, 0.7), (0.25, 0.1)]
)]
neon_mats = {
    "cyan": emission_material("neon_cyan", CYAN, 18),
    "magenta": emission_material("neon_magenta", MAGENTA, 16),
    "violet": emission_material("neon_violet", VIOLET, 16),
    "amber": emission_material("neon_amber", AMBER, 14),
}
screen_pairs = [((0.9, 0.1, 0.55), (0.25, 0.1, 0.8)), ((0.1, 0.75, 0.85), (0.3, 0.1, 0.7)), ((0.95, 0.45, 0.1), (0.7, 0.1, 0.2)), ((0.9, 0.1, 0.6), (0.1, 0.7, 0.8))]


# ---------------------------------------------------------------- a cidade

# Três faixas de profundidade (viram as camadas do parallax mais tarde):
# perto (y 60 a 120), meio (120 a 220) e longe (220 a 420). A câmera olha para +y.
BANDS = [
    ("near", 60, 120, (10, 26), (25, 110), 34),
    ("mid", 120, 260, (12, 30), (60, 220), 60),
    ("far", 260, 520, (14, 34), (40, 170), 90),
    ("horizon", 520, 900, (20, 50), (20, 90), 80),
]

towers = []
for layer, y0, y1, width, height, count in BANDS:
    for i in range(count):
        x = rng.uniform(-380, 380)
        y = rng.uniform(y0, y1)
        w = rng.uniform(*width)
        d = rng.uniform(*width)
        # mais alto no meio da cidade (o centro financeiro)
        center = math.exp(-(x / 160) ** 2)
        hgt = rng.uniform(*height) * (0.6 + 0.8 * center)
        mat = rng.choice(tower_mats)
        obj = add_box(f"{layer}_tower_{i}", (x, y, 0), (w, d, hgt), mat, layer)
        towers.append((layer, x, y, w, d, hgt))

        # degrau no topo (prédios em camadas, como os de verdade)
        if rng.random() < 0.55:
            k = rng.uniform(0.5, 0.8)
            add_box(f"{layer}_top_{i}", (x, y, hgt), (w * k, d * k, hgt * rng.uniform(0.1, 0.35)), mat, layer)

# Megatorres: poucas, muito altas, no meio e no fundo (a silhueta que se reconhece de longe)
for i, (x, y, w, h) in enumerate([(-38, 190, 22, 320), (12, 230, 30, 380), (64, 170, 18, 260)]):
    mat = rng.choice(tower_mats)
    add_box(f"mega_{i}", (x, y, 0), (w, w, h), mat, "mid")
    add_box(f"mega_{i}_crown", (x, y, h), (w * 0.6, w * 0.6, 24), mat, "mid")
    add_box(f"mega_{i}_spire", (x, y, h + 24), (1.2, 1.2, 40), neon_mats["cyan"], "mid")
    towers.append(("mid", x, y, w, w, h))

def ring(name, x, y, w, d, z, mat, layer, t=0.6):
    """Anel de luz em volta do prédio (4 faixas finas, um pouco para fora da fachada)."""
    add_box(f"{name}_s", (x, y - d / 2 - 0.2, z), (w + 0.4, 0.3, t), mat, layer)
    add_box(f"{name}_n", (x, y + d / 2 + 0.2, z), (w + 0.4, 0.3, t), mat, layer)
    add_box(f"{name}_w", (x - w / 2 - 0.2, y, z), (0.3, d + 0.4, t), mat, layer)
    add_box(f"{name}_e", (x + w / 2 + 0.2, y, z), (0.3, d + 0.4, t), mat, layer)


# Anéis de luz perto do topo dos prédios altos (como coroas acesas)
for n, (layer, x, y, w, d, hgt) in enumerate(towers):
    if layer == "horizon" or hgt < 90 or rng.random() > 0.5:
        continue
    color = rng.choice(["cyan", "cyan", "magenta", "amber"])
    for k in range(rng.choice([1, 2, 3])):
        ring(f"ring_{n}_{k}", x, y, w, d, hgt * (0.97 - k * 0.04), neon_mats[color], layer)

# Faixas de neon verticais nas quinas e no meio das fachadas que olham para a câmera
for n, (layer, x, y, w, d, hgt) in enumerate(towers):
    if layer == "horizon" or rng.random() > 0.45:
        continue
    color = rng.choice(["cyan", "cyan", "magenta", "violet", "amber"])
    strips = rng.choice([1, 2, 4])
    for s in range(strips):
        sx = x - w / 2 + w * (s + 0.5) / strips if strips > 1 else x + rng.choice([-1, 1]) * w / 2
        add_box(f"neon_{n}_{s}", (sx, y - d / 2 - 0.15, hgt * 0.05), (0.25, 0.25, hgt * rng.uniform(0.6, 0.95)), neon_mats[color], layer)

# Telões: retângulos grandes nas fachadas da frente, com arte abstrata
for n, (layer, x, y, w, d, hgt) in enumerate(towers):
    if layer in ("far", "horizon") or hgt < 50 or rng.random() > 0.35:
        continue
    a, b = rng.choice(screen_pairs)
    sw = w * rng.uniform(0.6, 0.9)
    sh = min(hgt * 0.4, sw * rng.uniform(1.2, 2.4))
    z = rng.uniform(hgt * 0.15, hgt - sh - 4)
    add_plane(f"screen_{n}", (x, y - d / 2 - 0.3, z), (sw, sh), (0, 0, 0), screen_material(f"screen_{n}", a, b, n), layer)

# Chão da cidade (escuro) e a água na frente, lisa, refletindo as luzes
ground = Graph("ground")
gb = ground.node("ShaderNodeBsdfPrincipled")
gb.inputs["Base Color"].default_value = rgba((0.02, 0.022, 0.03))
gb.inputs["Roughness"].default_value = 0.8
ground.link(gb.outputs[0], ground.out.inputs["Surface"])
add_box("ground", (0, 260, -1), (600, 420, 1), ground.mat, "near")

water = Graph("water")
wb = water.node("ShaderNodeBsdfPrincipled")
wb.inputs["Base Color"].default_value = rgba((0.01, 0.015, 0.02))
wb.inputs["Roughness"].default_value = 0.06
wb.inputs["Specular IOR Level"].default_value = 0.6
bump = water.node("ShaderNodeBump")
bump.inputs["Strength"].default_value = 0.08
wn = water.node("ShaderNodeTexNoise")
wn.inputs["Scale"].default_value = 0.6
wn.inputs["Detail"].default_value = 6
water.link(wn.outputs["Fac"], bump.inputs["Height"])
water.link(bump.outputs[0], wb.inputs["Normal"])
water.link(wb.outputs[0], water.out.inputs["Surface"])
add_box("water", (0, -340, -1.2), (2400, 800, 1), water.mat, "water")


# ---------------------------------------------------------------- céu e névoa

world = bpy.data.worlds.new("night")
scene.world = world
world.use_nodes = True
wn_nodes = world.node_tree.nodes
wn_links = world.node_tree.links
wn_nodes.clear()
w_out = wn_nodes.new("ShaderNodeOutputWorld")
# céu: azul quase preto, com o brilho da cidade perto do horizonte
w_coord = wn_nodes.new("ShaderNodeTexCoord")
w_sep = wn_nodes.new("ShaderNodeSeparateXYZ")
wn_links.new(w_coord.outputs["Generated"], w_sep.inputs[0])
w_ramp = wn_nodes.new("ShaderNodeValToRGB")
wn_links.new(w_sep.outputs[2], w_ramp.inputs[0])
w_ramp.color_ramp.elements[0].position = 0.5
w_ramp.color_ramp.elements[0].color = (0.05, 0.02, 0.07, 1)
w_ramp.color_ramp.elements[1].position = 0.68
w_ramp.color_ramp.elements[1].color = (0.002, 0.003, 0.008, 1)
w_bg = wn_nodes.new("ShaderNodeBackground")
w_bg.inputs["Strength"].default_value = 1.0
wn_links.new(w_ramp.outputs[0], w_bg.inputs["Color"])
wn_links.new(w_bg.outputs[0], w_out.inputs["Surface"])
# névoa leve no ar: as luzes ganham halo e o fundo some na distância
w_vol = wn_nodes.new("ShaderNodeVolumePrincipled")
w_vol.inputs["Density"].default_value = 0.0006
w_vol.inputs["Color"].default_value = (0.55, 0.6, 0.75, 1)
w_vol.inputs["Emission Strength"].default_value = 0.00003  # a fumaça da cidade brilha de leve
w_vol.inputs["Emission Color"].default_value = (0.55, 0.3, 0.75, 1)
wn_links.new(w_vol.outputs[0], w_out.inputs["Volume"])


# ---------------------------------------------------------------- câmera e render

cam_data = bpy.data.cameras.new("cam")
cam_data.lens = 35
cam_data.clip_end = 4000
cam_data.shift_y = 0.1  # sobe o enquadramento sem inclinar: os prédios continuam retos
cam = bpy.data.objects.new("cam", cam_data)
cam.location = (0, -620, 40)
cam.rotation_euler = (math.radians(90), 0, 0)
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
r.image_settings.file_format = "PNG"
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = 0.3

ee = scene.eevee
for attr, value in (("use_raytracing", True), ("use_volume_custom_range", True), ("volumetric_start", 50.0), ("volumetric_end", 1800.0), ("volumetric_tile_size", "4"), ("taa_render_samples", 64)):
    if hasattr(ee, attr):
        try:
            setattr(ee, attr, value)
        except (TypeError, ValueError):
            pass


def setup_bloom():
    """Brilho em volta das luzes fortes (neon, janelas), no compositor."""
    try:
        tree = bpy.data.node_groups.new("comp", "CompositorNodeTree")
        scene.compositing_node_group = tree
        tree.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
        out = tree.nodes.new("NodeGroupOutput")
    except AttributeError:  # Blender antigo
        scene.use_nodes = True
        tree = scene.node_tree
        tree.nodes.clear()
        out = tree.nodes.new("CompositorNodeComposite")
    rl = tree.nodes.new("CompositorNodeRLayers")
    glare = tree.nodes.new("CompositorNodeGlare")
    for key, value in (("glare_type", "BLOOM"), ("quality", "HIGH")):
        if hasattr(glare, key):
            setattr(glare, key, value)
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

if RENDER:
    OUT.mkdir(parents=True, exist_ok=True)
    r.filepath = str(OUT / "city_v4.png")
    bpy.ops.render.render(write_still=True)
    print("render salvo em", r.filepath)
