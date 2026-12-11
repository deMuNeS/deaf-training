# Cidade em duas camadas, seguindo o tutorial "Making a Cyberpunk City in Blender" passo a passo.
#
# Em cima: a cidade alta, numa laje enorme na beira da água (a vista do tutorial, do outro lado da água).
# Embaixo: a cidade baixa, debaixo da laje, que só aparece por uma fenda aberta no meio da cidade alta.
# A câmera abre do outro lado da água, voa por cima da cidade alta, mergulha pela fenda e termina
# olhando para debaixo da laje, onde a cidade baixa continua.
#
# Passos do tutorial feitos até aqui:
#   1. Bloqueio: só caixas cinzas, para acertar o desenho da cidade e o caminho da câmera.
#   2. Prédios modelados como no tutorial: cubo, cortes (colunas e andares), moldura em cada janela e a
#      janela empurrada para dentro; concreto por fora, vidro meio metálico e meio transparente, e atrás
#      do vidro uma caixa que brilha com a foto de janelas acesas (art/assets/janelas).
#      Cada prédio tem a sua cor de luz, de vidro e de concreto (propriedades do objeto: luz_cor,
#      luz_forca e vidro_cor; dá para mudar no Blender em Object Properties > Custom Properties).
#   3. Prédios prontos do pack do vídeo (art/assets/pack_video), misturados com os modelados.
#   4. Fotos de cidade à noite (art/assets/fotos_cidade) em planos gigantes: a maioria invisível para a
#      câmera, só no reflexo dos vidros e da água; algumas visíveis lá no fundo, tapando buracos.
#
# Como rodar (na pasta do projeto):
#   blender -b -P art/blender/tutorial_city.py -- --frame 1   (imagem de um quadro do voo)
#   blender -b -P art/blender/tutorial_city.py -- --frame 1 --detail   (o mesmo lugar, com zoom nos prédios)
#   blender -b -P art/blender/tutorial_city.py -- --frame 1 --clay     (só as formas, sem material)
#   blender -b -P art/blender/tutorial_city.py -- --top       (planta vista de cima, com o caminho da câmera)
#   blender -b -P art/blender/tutorial_city.py -- --frame 1 --real   (Cycles: reflexos de verdade, ~45 s)
#   blender -b -P art/blender/tutorial_city.py -- --anim      (vídeo do voo)
#   blender -P art/blender/tutorial_city.py                   (abre no Blender para olhar)

import math
import random
import sys
from contextlib import contextmanager
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = Path(__file__).resolve().parent / "renders"
ASSETS = Path(__file__).resolve().parent.parent / "assets"  # art/assets (fora do git)
NAME = "tutorial_city"
FPS = 24
SHOT = 15  # segundos do voo (o vídeo que vai seguir o scroll do site)

# Medidas da cidade, em metros
GROUND = 0.0         # chão da cidade alta, no nível da água
PLATE = 14.0         # espessura da laje que segura a cidade alta
LOW = -110.0         # chão da cidade baixa
CEILING = GROUND - PLATE  # o "teto" da cidade baixa (a parte de baixo da laje)
X0, X1 = -900.0, 900.0
Y0, Y1 = 0.0, 1400.0

if bpy.app.background:
    bpy.ops.wm.read_factory_settings(use_empty=True)
else:
    # com a janela do Blender aberta: só esvazia a cena (recarregar o padrão de fábrica trocaria
    # também as preferências de quem está usando)
    for data in (bpy.data.objects, bpy.data.meshes, bpy.data.materials, bpy.data.cameras, bpy.data.lights,
                 bpy.data.collections, bpy.data.images, bpy.data.node_groups, bpy.data.curves):
        for block in list(data):
            data.remove(block)
scene = bpy.context.scene
scene.render.fps = FPS
scene.frame_start, scene.frame_end = 1, SHOT * FPS
rng = random.Random(7)


def collection(name):
    # uma coleção por grupo, para ligar e desligar no Blender (cidade alta, cidade baixa, laje...)
    if name not in bpy.data.collections:
        bpy.context.scene.collection.children.link(bpy.data.collections.new(name))
    return bpy.data.collections[name]


def clay(name, color):
    # material de bloqueio: uma cor lisa, como o cinza do viewport no tutorial
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1.0)
    mat.use_nodes = True  # no render da noite usa a mesma cor (mais escura), não o branco padrão
    mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*(c * 0.3 for c in color), 1.0)
    return mat


def mesh_object(name, bm, mat, layer):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    obj = bpy.data.objects.new(name, me)
    collection(layer).objects.link(obj)
    return obj


def box(name, x, y, z, w, d, h, mat, layer, rot=0.0):
    # caixa com a base no ponto (x, y, z), girada em volta do eixo vertical
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(0, 0, h / 2), verts=bm.verts)
    obj = mesh_object(name, bm, mat, layer)
    obj.location = (x, y, z)
    obj.rotation_euler.z = rot
    return obj


def cylinder(name, x, y, z, r, h, mat, layer, segments=24):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segments, radius1=r, radius2=r, depth=h)
    bmesh.ops.translate(bm, vec=(0, 0, h / 2), verts=bm.verts)
    obj = mesh_object(name, bm, mat, layer)
    obj.location = (x, y, z)
    return obj


GREY = clay("bloqueio_cinza", (0.62, 0.62, 0.64))
UPPER = clay("cidade_alta", (0.78, 0.78, 0.8))
LOWER = clay("cidade_baixa", (0.42, 0.4, 0.38))
DARK = clay("chao_escuro", (0.16, 0.15, 0.15))
SPECIAL = clay("especiais", (0.85, 0.8, 0.7))
WATER = clay("agua", (0.12, 0.16, 0.2))


# ---------------------------------------------------------------- a fenda
# A fenda é o único lugar onde a cidade baixa fica a céu aberto. É um corte comprido na laje, que entra
# na cidade a partir de uns 250 m da beira da água. Ela é descrita por uma linha do meio e uma largura.
RIFT_LINE = [(-70, 250), (-40, 400), (30, 560), (50, 740), (-20, 900), (-60, 1060), (-40, 1180)]
RIFT_HALF = [55, 70, 80, 75, 70, 60, 45]  # meia largura em cada ponto da linha


def rift_outline():
    # contorno da fenda: anda pela borda esquerda e volta pela direita, com pequenas quebras
    left, right = [], []
    pts = RIFT_LINE
    for i, (x, y) in enumerate(pts):
        a = pts[max(i - 1, 0)]
        b = pts[min(i + 1, len(pts) - 1)]
        tx, ty = b[0] - a[0], b[1] - a[1]
        n = math.hypot(tx, ty)
        nx, ny = -ty / n, tx / n  # direção para o lado
        half = RIFT_HALF[i]
        left.append((x + nx * half * rng.uniform(0.9, 1.1), y + ny * half * rng.uniform(0.9, 1.1)))
        right.append((x - nx * half * rng.uniform(0.9, 1.1), y - ny * half * rng.uniform(0.9, 1.1)))
    return left + right[::-1]


RIFT = rift_outline()


def inside(poly, x, y):
    # o ponto (x, y) está dentro do polígono? (conta quantas bordas um raio cruza)
    hit = False
    for (ax, ay), (bx, by) in zip(poly, poly[1:] + poly[:1]):
        if (ay > y) != (by > y) and x < ax + (y - ay) * (bx - ax) / (by - ay):
            hit = not hit
    return hit


def rift_distance(x, y):
    # distância até a borda da fenda (negativa se estiver dentro dela)
    best = 1e9
    for (ax, ay), (bx, by) in zip(RIFT, RIFT[1:] + RIFT[:1]):
        dx, dy = bx - ax, by - ay
        t = max(0.0, min(1.0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
        best = min(best, math.hypot(x - ax - t * dx, y - ay - t * dy))
    return -best if inside(RIFT, x, y) else best


# ---------------------------------------------------------------- a laje, o chão de baixo e a água
def plate():
    # A laje é um retângulo com o buraco da fenda. O Blender preenche o contorno com triângulos
    # (como o "Fill" do modo de edição), e o modificador Solidify dá a espessura.
    bm = bmesh.new()
    outer = [(X0, Y0), (X1, Y0), (X1, Y1), (X0, Y1)]
    edges = []
    for loop in (outer, RIFT):
        verts = [bm.verts.new((x, y, GROUND)) for x, y in loop]
        edges += [bm.edges.new((a, b)) for a, b in zip(verts, verts[1:] + verts[:1])]
    bmesh.ops.triangle_fill(bm, use_beauty=True, use_dissolve=False, edges=edges, normal=(0, 0, 1))
    obj = mesh_object("laje", bm, GREY, "laje")
    solid = obj.modifiers.new("espessura", "SOLIDIFY")
    solid.thickness = PLATE
    solid.offset = -1.0  # cresce para baixo
    return obj


plate()
box("chao_cidade_baixa", 0, (Y0 + Y1) / 2, LOW - 2, X1 - X0, Y1 - Y0, 2, DARK, "laje")
box("muro_do_mar", 0, Y0 - 10, LOW, X1 - X0, 20, GROUND - LOW, GREY, "laje")  # segura a água na frente
box("agua", 0, -1500, GROUND - 1, 6000, 3000, 1, WATER, "agua")

# Pilares que seguram a laje, a cada 100 m, menos dentro da fenda
for x in range(int(X0) + 50, int(X1), 100):
    for y in range(int(Y0) + 60, int(Y1), 100):
        px, py = x + rng.uniform(-15, 15), y + rng.uniform(-15, 15)
        if rift_distance(px, py) > 12:
            cylinder(f"pilar_{x}_{y}", px, py, LOW, 6, CEILING - LOW, GREY, "laje", 16)


# ---------------------------------------------------------------- caminho da câmera
# Cada ponto: quadro, posição, inclinação (90 = olhando reto para a frente, 0 = para baixo), giro.
CAM_KEYS = [
    (1, (-20, -700, 18), 87, 0),         # do outro lado da água, baixo, como no tutorial
    (110, (-40, -380, 95), 80, 0),       # voa sobre a água em direção à cidade, subindo
    (190, (-60, 120, 150), 55, 0),       # passa por cima da beira e vê a fenda lá embaixo
    (260, (-45, 330, 40), 40, 0),        # entra na fenda
    (320, (-15, 450, -60), 70, -15),     # desce pela fenda
    (360, (0, 500, -92), 96, -75),       # embaixo, vira para a direita e olha para debaixo da laje
]


def camera():
    cam_data = bpy.data.cameras.new("camera")
    cam_data.clip_start, cam_data.clip_end = 1.0, 20000.0
    cam = bpy.data.objects.new("camera", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    # lente: começa mais fechada (os prédios enchem o quadro, como no tutorial) e abre ao entrar na cidade
    for frame, lens in ((1, 35), (190, 24)):
        cam_data.lens = lens
        cam_data.keyframe_insert("lens", frame=frame)
    for frame, loc, pitch, yaw in CAM_KEYS:
        cam.location = loc
        cam.rotation_euler = (math.radians(pitch), 0, math.radians(yaw))
        cam.keyframe_insert("location", frame=frame)
        cam.keyframe_insert("rotation_euler", frame=frame)
    return cam


CAM = camera()


def camera_path(step=2):
    # posições da câmera ao longo do voo (para os prédios não ficarem no caminho)
    pts = []
    for f in range(1, SHOT * FPS + 1, step):
        scene.frame_set(f)
        pts.append(CAM.matrix_world.translation.copy())
    scene.frame_set(1)
    return pts


PATH = camera_path()


# No fim do voo a câmera olha por uma rua comprida debaixo da laje: nada de prédio nessa rua
END = Vector(CAM_KEYS[-1][1])
LOOK = Vector((math.sin(-math.radians(CAM_KEYS[-1][3])), math.cos(math.radians(CAM_KEYS[-1][3])), 0))


def in_view_street(x, y, r, width=22.0, length=800.0):
    # o prédio (centro x, y e raio r) fica na rua que a câmera vê no fim?
    rel = Vector((x, y, 0)) - Vector((END.x, END.y, 0))
    along = rel.dot(LOOK)
    side = (rel - LOOK * along).length
    return -40 < along < length and side < width + r


def blocks_camera(x, y, r, top, margin=25.0):
    # um prédio de raio r e topo na altura top bate no caminho da câmera?
    return any(math.hypot(x - p.x, y - p.y) < r + margin and top > p.z - margin for p in PATH)


# ---------------------------------------------------------------- passo 2: materiais do tutorial
def node_tree(mat):
    # deixa o material vazio, só com a saída, para montar os nós por código
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    return nodes, links, nodes.new("ShaderNodeOutputMaterial")


def first_image(folder):
    # a primeira foto da pasta (jpg ou png), ou nada se a pasta estiver vazia
    files = sorted([*folder.glob("*.jpg"), *folder.glob("*.png")])
    return bpy.data.images.load(str(files[0]), check_existing=True) if files else None


def box_texture(nodes, links, img, width, height, noncolor=False, random_offset=False):
    # Foto projetada pelos 6 lados de uma caixa (projeção "Box" do nó de imagem), medida em metros:
    # cada repetição da foto cobre width metros na horizontal e height na vertical.
    coord = nodes.new("ShaderNodeTexCoord")
    mapping = nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (1 / width, 1 / width, 1 / height)
    links.new(coord.outputs["Object"], mapping.inputs["Vector"])
    if random_offset:
        # cada prédio começa a foto num ponto diferente, para não repetir o mesmo desenho
        info = nodes.new("ShaderNodeObjectInfo")
        spread = nodes.new("ShaderNodeVectorMath")
        spread.operation = "MULTIPLY"
        spread.inputs[1].default_value = (37.0, 53.0, 11.0)
        links.new(info.outputs["Random"], spread.inputs[0])
        links.new(spread.outputs["Vector"], mapping.inputs["Location"])
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.projection, tex.projection_blend = "BOX", 0.15
    if noncolor:
        img.colorspace_settings.name = "Non-Color"
    links.new(mapping.outputs["Vector"], tex.inputs["Vector"])
    return tex


PACK_TEX = ASSETS / "pack_video" / "textures"


def concrete_material(name, tint):
    # Concreto por fora (no tutorial ele usa um concreto do Poly Haven; aqui o Concrete036 que veio no pack)
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*tint, 1.0)
    nodes, links, out = node_tree(mat)
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    color_file = PACK_TEX / "Concrete036_4K_Color.png"
    if not color_file.exists():
        bsdf.inputs["Base Color"].default_value = (*tint, 1.0)
        return mat
    load = lambda n: bpy.data.images.load(str(PACK_TEX / n), check_existing=True)
    color = box_texture(nodes, links, load("Concrete036_4K_Color.png"), 6, 6)
    tinted = nodes.new("ShaderNodeMix")
    tinted.data_type, tinted.blend_type = "RGBA", "MULTIPLY"
    tinted.inputs["Factor"].default_value = 1.0
    tinted.inputs["B"].default_value = (*tint, 1.0)
    links.new(color.outputs["Color"], tinted.inputs["A"])
    links.new(tinted.outputs["Result"], bsdf.inputs["Base Color"])
    rough = box_texture(nodes, links, load("Concrete036_4K_Roughness.png"), 6, 6, noncolor=True)
    links.new(rough.outputs["Color"], bsdf.inputs["Roughness"])
    bump = nodes.new("ShaderNodeNormalMap")
    bump.inputs["Strength"].default_value = 0.6
    normal = box_texture(nodes, links, load("Concrete036_4K_NormalGL.png"), 6, 6, noncolor=True)
    links.new(normal.outputs["Color"], bump.inputs["Color"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def object_value(nodes, name):
    # lê uma propriedade do objeto (Custom Properties) dentro do material: cada prédio com a sua cor
    attr = nodes.new("ShaderNodeAttribute")
    attr.attribute_type, attr.attribute_name = "OBJECT", name
    return attr


def glass_material():
    # Vidro do tutorial: "metálico para cima, rugosidade para baixo, alpha um pouco para baixo".
    # Não refrata: reflete quase tudo e deixa passar um pouco da luz de dentro.
    mat = bpy.data.materials.new("vidro")
    mat.diffuse_color = (0.1, 0.12, 0.14, 1.0)
    nodes, links, out = node_tree(mat)
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    links.new(object_value(nodes, "vidro_cor").outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Metallic"].default_value = 1.0
    bsdf.inputs["Roughness"].default_value = 0.04
    bsdf.inputs["Alpha"].default_value = 0.35
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def interior_material():
    # A caixa de dentro brilha com a foto de janelas acesas (sem foto, um laranja fraco)
    mat = bpy.data.materials.new("dentro_janelas")
    mat.diffuse_color = (0.9, 0.7, 0.4, 1.0)
    nodes, links, out = node_tree(mat)
    glow = nodes.new("ShaderNodeEmission")
    links.new(glow.outputs["Emission"], out.inputs["Surface"])
    power = nodes.new("ShaderNodeMath")
    power.operation = "MULTIPLY"
    power.inputs[1].default_value = 7.0
    links.new(object_value(nodes, "luz_forca").outputs["Fac"], power.inputs[0])
    links.new(power.outputs["Value"], glow.inputs["Strength"])
    img = first_image(ASSETS / "janelas")
    if img is None:
        glow.inputs["Color"].default_value = (0.4, 0.25, 0.1, 1.0)
        return mat
    width = 45.0  # a foto inteira cobre 45 m de largura de fachada
    tex = box_texture(nodes, links, img, width, width * img.size[1] / img.size[0], random_offset=True)
    # tira boa parte da cor da foto (fica quase cinza) para a cor de cada prédio mandar
    gray = nodes.new("ShaderNodeRGBToBW")
    links.new(tex.outputs["Color"], gray.inputs["Color"])
    pale = nodes.new("ShaderNodeMix")
    pale.data_type = "RGBA"
    pale.inputs["Factor"].default_value = 0.7
    links.new(tex.outputs["Color"], pale.inputs["A"])
    links.new(gray.outputs["Val"], pale.inputs["B"])
    # ao quadrado: o cinza da parede da foto quase some e só as janelas acesas brilham
    square = nodes.new("ShaderNodeMix")
    square.data_type, square.blend_type = "RGBA", "MULTIPLY"
    square.inputs["Factor"].default_value = 1.0
    links.new(pale.outputs["Result"], square.inputs["A"])
    links.new(pale.outputs["Result"], square.inputs["B"])
    # vezes a cor da luz do prédio
    tint = nodes.new("ShaderNodeMix")
    tint.data_type, tint.blend_type = "RGBA", "MULTIPLY"
    tint.inputs["Factor"].default_value = 1.0
    links.new(square.outputs["Result"], tint.inputs["A"])
    links.new(object_value(nodes, "luz_cor").outputs["Color"], tint.inputs["B"])
    links.new(tint.outputs["Result"], glow.inputs["Color"])
    return mat


def metal_material():
    mat = bpy.data.materials.new("metal_escuro")
    mat.diffuse_color = (0.08, 0.08, 0.09, 1.0)
    nodes, links, out = node_tree(mat)
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (0.05, 0.05, 0.055, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.8
    bsdf.inputs["Roughness"].default_value = 0.35
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


CONCRETES = [concrete_material(f"concreto_{k}", tint) for k, tint in enumerate((
    (0.85, 0.85, 0.85), (0.55, 0.56, 0.58), (0.32, 0.32, 0.34),   # claro, médio, escuro
    (0.8, 0.7, 0.58), (0.48, 0.55, 0.66), (0.17, 0.17, 0.19),     # bege, azulado, quase preto
))]

# Cor da luz das janelas de cada prédio (e o quanto aparece cada uma): quente de apartamento,
# branca, fria de escritório, e umas poucas de neon (ciano, rosa, verde-água), como em Night City
LIGHTS = [
    ((1.0, 0.6, 0.3), 3.0), ((1.0, 0.88, 0.72), 3.0), ((0.7, 0.85, 1.0), 2.2),
    ((0.3, 0.9, 1.0), 0.9), ((1.0, 0.35, 0.75), 0.6), ((0.45, 1.0, 0.75), 0.4),
]
# Cor do vidro: neutro, azul, verde, bronze, escuro. Num material metálico a cor é o quanto ele reflete:
# cor clara reflete muito (as fotos de cidade aparecem), cor escura quase não reflete.
GLASS_TINTS = [(0.6, 0.62, 0.65), (0.4, 0.55, 0.75), (0.45, 0.65, 0.55), (0.7, 0.55, 0.4), (0.25, 0.25, 0.28)]


def paint(obj, colors=None):
    # sorteia (ou repete) as cores de um prédio e grava no objeto
    if colors is None:
        light = rng.choices([c for c, _ in LIGHTS], [wgt for _, wgt in LIGHTS])[0]
        colors = dict(luz_cor=light, luz_forca=rng.uniform(0.45, 1.5), vidro_cor=rng.choice(GLASS_TINTS))
    for key, value in colors.items():
        obj[key] = value
    return colors
GLASS = glass_material()
INTERIOR = interior_material()
METAL = metal_material()

# Jeitos de fachada (todos com a mesma receita do tutorial, mudando as medidas):
#   col/floor: largura da coluna e altura do andar (os cortes); frame: largura da moldura (o bevel);
#   depth: quanto a janela entra (o extrude para dentro); band: a cada quantos andares vem uma faixa
#   de concreto saltada; fin: a cada quantas colunas vem uma aleta vertical de metal escuro.
FACADES = [
    dict(col=2.4, floor=3.8, frame=0.35, depth=0.5, band=0, fin=0),   # grade fina, como no tutorial
    dict(col=3.6, floor=3.8, frame=0.25, depth=0.4, band=4, fin=0),   # faixas de concreto a cada 4 andares
    dict(col=1.8, floor=3.6, frame=0.15, depth=0.3, band=0, fin=4),   # aletas verticais escuras
    dict(col=4.5, floor=4.2, frame=0.6, depth=0.9, band=0, fin=0),    # janelas fundas e molduras grossas
    dict(col=2.8, floor=3.6, frame=0.3, depth=0.45, band=6, fin=5),   # faixas e aletas juntas
]


def tower(name, x, y, z, w, d, h, rot, layer, facade=None, concrete=None, colors=None):
    """Prédio feito como no tutorial, tudo numa malha só."""
    fa = dict(facade or rng.choice(FACADES))
    fa["col"] *= rng.uniform(0.85, 1.15)
    bm = bmesh.new()
    floors = max(2, round(h / fa["floor"]))
    corners = [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]
    windows, bands, fins = [], [], []
    # 1. os cortes: cada fachada vira uma grade de colunas x andares
    for k in range(4):
        (ax, ay), (bx, by) = corners[k], corners[(k + 1) % 4]
        cols = max(1, round(math.hypot(bx - ax, by - ay) / fa["col"]))
        grid = [[bm.verts.new((ax + (bx - ax) * i / cols, ay + (by - ay) * i / cols, h * j / floors))
                 for j in range(floors + 1)] for i in range(cols + 1)]
        for i in range(cols):
            for j in range(floors):
                face = bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]))
                if fa["fin"] and cols > fa["fin"] and i % fa["fin"] == 0 and 0 < i:
                    fins.append(face)
                elif j == 0 or (fa["band"] and j % fa["band"] == 0):
                    bands.append(face)
                else:
                    windows.append(face)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.001)  # junta as quinas das 4 fachadas
    roof = [bm.verts.new((cx, cy, h)) for cx, cy in corners]
    bm.faces.new(roof)
    # 2. moldura (o bevel das linhas) e janela empurrada para dentro (o extrude), numa conta só
    bmesh.ops.inset_individual(bm, faces=windows, thickness=fa["frame"], depth=-fa["depth"], use_even_offset=True)
    for face in windows:
        face.material_index = 1  # vidro
    # 3. faixas de concreto e aletas de metal saltadas para fora
    if bands and fa["band"]:
        bmesh.ops.inset_region(bm, faces=bands, thickness=0.0, depth=0.35, use_even_offset=True)
    if fins:
        out = bmesh.ops.inset_region(bm, faces=fins, thickness=0.0, depth=0.6, use_even_offset=True)
        for face in fins + out["faces"]:
            face.material_index = 3
    # 4. a caixa que brilha por dentro, um pouco atrás do vidro
    inner = bmesh.ops.create_cube(bm, size=1.0)["verts"]
    gap = fa["depth"] + 0.8
    bmesh.ops.scale(bm, vec=(w - 2 * gap, d - 2 * gap, h - 1.0), verts=inner)
    bmesh.ops.translate(bm, vec=(0, 0, h / 2), verts=inner)
    for face in {f for v in inner for f in v.link_faces}:
        face.material_index = 2
    obj = mesh_object(name, bm, concrete or rng.choice(CONCRETES), layer)
    for mat in (GLASS, INTERIOR, METAL):
        obj.data.materials.append(mat)
    obj.location = (x, y, z)
    obj.rotation_euler.z = rot
    paint(obj, colors)
    return obj


# ---------------------------------------------------------------- passo 3: prédios prontos do pack
PACK_FILE = ASSETS / "pack_video" / "Free Buildings Pack.blend"


def window_shell(mesh):
    # O "lado de dentro" de um prédio do pack: só as faces de vidro (material Window), empurradas
    # 1,5 m para dentro. Serve para qualquer formato de prédio (uma caixa sairia pelos prédios curvos).
    glass = {i for i, m in enumerate(mesh.materials) if m and m.name.startswith("Window")}
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index not in glass], context="FACES")
    bm.normal_update()
    for v in bm.verts:
        v.co -= v.normal * 1.5
    for f in bm.faces:
        f.material_index = 0
    shell = bpy.data.meshes.new(mesh.name + "_dentro")
    bm.to_mesh(shell)
    bm.free()
    shell.materials.append(INTERIOR)
    return shell


def load_pack():
    # Traz os 11 prédios do pack. Cada um tem um modificador de Geometry Nodes: o resultado é "assado"
    # numa malha só uma vez, e todas as cópias na cidade usam essa mesma malha (fica leve).
    if not PACK_FILE.exists():
        return []
    with bpy.data.libraries.load(str(PACK_FILE), link=False) as (src, dst):
        dst.objects = list(src.objects)
    parts = [o for o in dst.objects if o is not None and o.type == "MESH" and o.parent is None]
    for o in parts:
        scene.collection.objects.link(o)
    deps = bpy.context.evaluated_depsgraph_get()
    pack = []
    for o in parts:
        mesh = bpy.data.meshes.new_from_object(o.evaluated_get(deps), depsgraph=deps)
        mesh.name = "pack_" + o.name
        xs = [v.co.x for v in mesh.vertices]
        ys = [v.co.y for v in mesh.vertices]
        zs = [v.co.z for v in mesh.vertices]
        pack.append(dict(name=o.name, mesh=mesh, shell=window_shell(mesh), x0=min(xs), x1=max(xs),
                         y0=min(ys), y1=max(ys), h=max(zs)))
    for o in parts:
        bpy.data.objects.remove(o)
    return pack


PACK = load_pack()


def pack_building(name, b, x, y, rot, scale, layer, colors=None):
    # uma cópia de um prédio do pack (mesma malha), girada e na escala do lote
    obj = bpy.data.objects.new(name, b["mesh"])
    collection(layer).objects.link(obj)
    obj.scale = (scale, scale, scale)
    obj.rotation_euler.z = rot
    cx, cy = (b["x0"] + b["x1"]) / 2, (b["y0"] + b["y1"]) / 2
    off = Vector((cx * scale, cy * scale, 0))
    off.rotate(obj.rotation_euler)
    obj.location = (x - off.x, y - off.y, GROUND)
    # por dentro: a foto de janelas brilhando logo atrás de cada vidro (a mesma receita do passo 2)
    inner = bpy.data.objects.new(name + "_dentro", b["shell"])
    collection(layer).objects.link(inner)
    inner.location, inner.rotation_euler, inner.scale = obj.location, obj.rotation_euler, obj.scale
    colors = paint(inner, colors)
    paint(obj, colors)
    return obj


# ---------------------------------------------------------------- cidade alta
# Quantidade de prédios (para afinar depois):
#   UPPER_TRIES: quantas vezes o sorteio tenta pôr um prédio na cidade alta (menos = menos prédios)
#   UPPER_GAP: metros a mais de espaço entre um prédio e outro (maior = ruas mais largas, menos prédios)
#   LOWER_TRIES: o mesmo para a cidade de baixo
# Com 1400, 0 e 2600 a cidade fica como está hoje.
UPPER_TRIES = 1400
UPPER_GAP = 0.0
LOWER_TRIES = 2600


def upper_city():
    count = 0
    for _ in range(UPPER_TRIES):
        x, y = rng.uniform(X0 + 40, X1 - 40), rng.uniform(Y0 + 30, Y1 - 40)
        w, d = rng.uniform(25, 60), rng.uniform(25, 60)
        r = math.hypot(w, d) / 2
        if rift_distance(x, y) < r + 6:
            continue
        # alturas: perto da água médios; no meio, colados na fenda, os mais altos (o skyline)
        near_rift = max(0.0, 1.0 - rift_distance(x, y) / 350)
        deep = min(1.0, y / 900)
        h = rng.uniform(30, 120) + (near_rift * deep) * rng.uniform(80, 240)
        if rng.random() < 0.12:
            h = rng.uniform(150, 320)  # torres soltas, também na beira da água
        if blocks_camera(x, y, r, GROUND + h):
            continue
        # não deixa prédios sobrepostos: testa contra os que já existem
        if any(math.hypot(x - o.location.x, y - o.location.y)
               < r + max(o.dimensions.x, o.dimensions.y) / 2 * 0.8 + UPPER_GAP
               for o in collection("cidade_alta").objects):
            continue
        rot = rng.uniform(-0.15, 0.15)
        if PACK and h < 140 and rng.random() < 0.4:
            # um prédio pronto do pack, na escala do lote (de 0,8x a 1,6x o tamanho original)
            b = rng.choice(PACK)
            turn = rng.choice((0, 1, 2, 3))
            bw, bd = b["x1"] - b["x0"], b["y1"] - b["y0"]
            if turn % 2:
                bw, bd = bd, bw
            scale = max(0.8, min(1.6, min(w / bw, d / bd)))
            if blocks_camera(x, y, r, GROUND + b["h"] * scale):
                continue
            pack_building(f"pack_{count}", b, x, y, rot + turn * math.pi / 2, scale, "cidade_alta")
            count += 1
            continue
        if h > 120 and rng.random() < 0.35:
            # prédio em degraus: a base larga e uma torre mais fina em cima
            base = h * rng.uniform(0.35, 0.6)
            low = tower(f"alto_{count}", x, y, GROUND, w, d, base, rot, "cidade_alta")
            tower(f"alto_{count}_topo", x, y, GROUND + base, w * 0.7, d * 0.7, h - base, rot, "cidade_alta",
                  colors={k: low[k] for k in ("luz_cor", "luz_forca", "vidro_cor")})
        else:
            tower(f"alto_{count}", x, y, GROUND, w, d, h, rot, "cidade_alta")
        count += 1
    return count


# ---------------------------------------------------------------- passo 5: prédios especiais
# No tutorial, depois da cidade, ele faz uns prédios diferentes para quebrar a repetição:
#   - a "pirâmide": um prédio em X (quatro braços) que afina em degraus até a ponta, com janelas
#     (inspirada na pirâmide de Las Vegas; o feixe de luz que sai do topo é o passo 10);
#   - a torre de TV: um mastro com uma esfera grande cheia de janelas e pontos vermelhos;
#   - torres de treliça: uma caixa fina cortada em andares, com uma diagonal em cada quadrado e o
#     modificador Wireframe, mais antenas parabólicas (cones rasos) e luz vermelha;
#   - o prédio-ponte (inspirado num prédio de Singapura): um bloco comprido em cima de duas torres.
RED = bpy.data.materials.new("luz_vermelha")
RED.diffuse_color = (1.0, 0.05, 0.02, 1.0)
_nodes, _links, _out = node_tree(RED)
_red = _nodes.new("ShaderNodeEmission")
_red.inputs["Color"].default_value = (1.0, 0.04, 0.02, 1.0)
_links.new(_red.outputs["Emission"], _out.inputs["Surface"])
# pisca como as luzes de aviso para avião: meio segundo acesa, meio segundo apagada
for _f in range(1, SHOT * FPS + 1, FPS):
    for _frame, _value in ((_f, 60.0), (_f + FPS // 2 - 1, 60.0), (_f + FPS // 2, 0.3), (_f + FPS - 1, 0.3)):
        _red.inputs["Strength"].default_value = _value
        _red.inputs["Strength"].keyframe_insert("default_value", frame=_frame)


@contextmanager
def keep_dice():
    """O que for sorteado aqui dentro não muda o sorteio do resto da cidade."""
    state = rng.getstate()
    yield
    rng.setstate(state)


def quad_grid(bm, a, b, c, d, cols, rows):
    """Corta a face a-b-c-d (a e b embaixo, d e c em cima) numa grade de cols x rows.
    Funciona em qualquer quadrilátero (até inclinado). Devolve as faces linha por linha, de baixo para cima."""
    def at(i, j):
        return a.lerp(b, i / cols).lerp(d.lerp(c, i / cols), j / rows)
    grid = [[bm.verts.new(at(i, j)) for j in range(rows + 1)] for i in range(cols + 1)]
    return [[bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1])) for i in range(cols)]
            for j in range(rows)]


def windows_with_glow(bm, windows, frame=0.35, depth=0.5):
    """A receita do passo 2 em qualquer forma: moldura, janela empurrada para dentro e, 1,5 m atrás de
    cada vidro, uma cópia dela com a foto de janelas acesas (como nos prédios do pack)."""
    bmesh.ops.inset_individual(bm, faces=windows, thickness=frame, depth=-depth, use_even_offset=True)
    bm.normal_update()
    for face in windows:
        face.material_index = 1
    pairs = bmesh.ops.duplicate(bm, geom=windows)["face_map"]
    wanted = set(windows)
    for one, other in pairs.items():
        old, new = (one, other) if one in wanted else (other, one)
        for v in new.verts:
            v.co -= old.normal * 1.5
        new.material_index = 2


def special_object(name, bm, layer, concrete, colors):
    # materiais: 0 concreto, 1 vidro, 2 janelas acesas, 3 metal, 4 luz vermelha
    obj = mesh_object(name, bm, concrete, layer)
    for mat in (GLASS, INTERIOR, METAL, RED):
        obj.data.materials.append(mat)
    paint(obj, colors)
    return obj


def cross_pyramid(name, x, y, reach, arm, height, tiers, rot, colors, col=5.0, floor=4.5):
    """A "pirâmide" do tutorial: a planta é um X (reach = tamanho do braço, arm = meia largura dele),
    que encolhe a cada degrau até virar uma ponta. Cada degrau tem as paredes inclinadas, cheias de
    janelas, e termina numa laje um pouco saliente."""
    cross = [(reach, -arm), (reach, arm), (arm, arm), (arm, reach), (-arm, reach), (-arm, arm),
             (-reach, arm), (-reach, -arm), (-arm, -arm), (-arm, -reach), (arm, -reach), (arm, -arm)]
    bm = bmesh.new()
    windows = []
    step = height / tiers

    def ring(scale, z):
        return [Vector((px * scale, py * scale, z)) for px, py in cross]

    def size(t):
        return 1.0 - 0.88 * t / tiers  # o X encolhe a cada degrau

    for t in range(tiers):
        low, high = ring(size(t), t * step), ring(size(t + 1) + 0.03, (t + 1) * step)
        for k in range(12):
            a, b, c, d = low[k], low[(k + 1) % 12], high[(k + 1) % 12], high[k]
            cols = max(1, round((b - a).length / col))
            rows = max(2, round(step / floor))
            for j, row in enumerate(quad_grid(bm, a, b, c, d, cols, rows)):
                if j > 0:  # a primeira linha de cada degrau é a laje de concreto
                    windows.extend(row)
        # a laje do degrau: o anel entre o topo deste degrau e a base do próximo
        inner = ring(size(t + 1), (t + 1) * step) if t < tiers - 1 else None
        if inner:
            for k in range(12):
                bm.faces.new([bm.verts.new(p) for p in (high[k], high[(k + 1) % 12], inner[(k + 1) % 12], inner[k])])
        else:
            bm.faces.new([bm.verts.new(p) for p in high])  # o telhado da ponta
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.01)
    windows_with_glow(bm, windows)
    obj = special_object(name, bm, "especiais", CONCRETES[1], colors)
    obj.location, obj.rotation_euler.z = (x, y, GROUND), rot
    # na ponta: uma torre de treliça com a luz vermelha
    lattice_mast(name + "_mastro", x, y, GROUND + height, 3.0, height * 0.12, "especiais", dishes=2)
    return obj


def sphere_tower(name, x, y, height, radius, colors):
    """Torre de TV: um mastro que afina para cima, uma esfera grande com faixas de janelas e pontos
    vermelhos, uma esfera pequena mais acima e uma agulha na ponta."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=11, radius2=4.5, depth=height,
                          matrix=Matrix.Translation((0, 0, height / 2)))
    middle = height * 0.72
    ball = bmesh.ops.create_uvsphere(bm, u_segments=36, v_segments=18, radius=radius,
                                     matrix=Matrix.Translation((0, 0, middle)))["verts"]
    windows = []
    for face in {f for v in ball for f in v.link_faces}:
        lat = (face.calc_center_median().z - middle) / radius  # -1 embaixo, 1 em cima
        ring_number = round((math.asin(max(-1.0, min(1.0, lat))) / math.pi + 0.5) * 18)
        if abs(lat) < 0.85 and ring_number % 3:  # a cada três faixas, uma de concreto
            windows.append(face)
    windows_with_glow(bm, windows, frame=0.3, depth=0.4)
    bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=12, radius=radius * 0.38,
                              matrix=Matrix.Translation((0, 0, height * 0.93)))
    tip = bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=1.4, radius2=0.15, depth=height * 0.2,
                                matrix=Matrix.Translation((0, 0, height * 1.1)))["verts"]
    for face in {f for v in tip for f in v.link_faces}:
        face.material_index = 3
    # pontos vermelhos em volta da esfera e na agulha
    reds = [(math.cos(i / 12 * math.tau) * radius * 1.01, math.sin(i / 12 * math.tau) * radius * 1.01, middle)
            for i in range(12)] + [(0, 0, height * 1.2 + 0.5)]
    for p in reds:
        dot = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.8, matrix=Matrix.Translation(p))["verts"]
        for face in {f for v in dot for f in v.link_faces}:
            face.material_index = 4
    obj = special_object(name, bm, "especiais", CONCRETES[2], colors)
    obj.location = (x, y, GROUND)
    return obj


def lattice_mast(name, x, y, z, w, h, layer, dishes=0):
    """Torre de treliça do tutorial: uma caixa fina cortada em andares, uma diagonal em cada quadrado
    (Triangulate) e o modificador Wireframe, que troca cada aresta por uma barra. Com antenas
    parabólicas (cones bem rasos virados para fora) e uma luz vermelha no topo."""
    bm = bmesh.new()
    segs = max(2, round(h / w))
    base = [Vector((-w / 2, -w / 2, 0)), Vector((w / 2, -w / 2, 0)), Vector((w / 2, w / 2, 0)), Vector((-w / 2, w / 2, 0))]
    up = Vector((0, 0, h))
    for k in range(4):
        a, b = base[k], base[(k + 1) % 4]
        quad_grid(bm, a, b, b + up, a + up, 1, segs)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.001)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    mast = mesh_object(name, bm, METAL, layer)
    wire = mast.modifiers.new("trelica", "WIREFRAME")
    wire.thickness = max(0.2, w * 0.06)
    mast.location = (x, y, z)
    extras = bmesh.new()
    light = bmesh.ops.create_icosphere(extras, subdivisions=1, radius=max(0.5, w * 0.15),
                                       matrix=Matrix.Translation((0, 0, h + 0.6)))["verts"]
    for i in range(dishes):
        height = h * (0.35 + 0.5 * i / max(1, dishes - 1))
        turn = rng.uniform(0, math.tau)
        size = rng.uniform(1.2, 2.2) * max(1.0, w / 4)
        place = (Matrix.Translation((math.cos(turn) * (w / 2 + size * 0.3), math.sin(turn) * (w / 2 + size * 0.3), height))
                 @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Rotation(math.radians(90), 4, "Y"))
        bmesh.ops.create_cone(extras, cap_ends=False, segments=16, radius1=size * 0.12, radius2=size,
                              depth=size * 0.35, matrix=place)
    for face in {f for v in light for f in v.link_faces}:
        face.material_index = 1
    parts = mesh_object(name + "_antenas", extras, METAL, layer)
    parts.data.materials.append(RED)
    parts.location = (x, y, z)
    return mast


# Onde ficam os prédios especiais (x, y, raio): ali não pode ter prédio comum
SPECIAL_SPOTS = [(380, 820, 175), (-600, 1080, 110), (-420, 700, 32), (-170, 700, 34), (200, 690, 34), (520, 140, 10)]
BRIDGE = dict(x=15, y=695, z=GROUND + 190, length=430, width=50)


def specials():
    cool = dict(luz_cor=(0.7, 0.85, 1.0), luz_forca=1.3, vidro_cor=GLASS_TINTS[1])
    warm = dict(luz_cor=(1.0, 0.6, 0.3), luz_forca=1.1, vidro_cor=GLASS_TINTS[3])
    # duas pirâmides em X, como no tutorial
    cross_pyramid("piramide", 380, 820, 140, 26, 400, 6, math.radians(8), cool)
    cross_pyramid("piramide_2", -600, 1080, 100, 20, 270, 5, math.radians(-12), warm)
    sphere_tower("torre_esfera", -420, 700, 250, 28, dict(cool, luz_cor=(1.0, 0.4, 0.75)))
    # prédio-ponte: duas torres, uma de cada lado da fenda, e um bloco comprido em cima
    colors = dict(luz_cor=(1.0, 0.88, 0.72), luz_forca=1.2, vidro_cor=GLASS_TINTS[0])
    for side, (x, y) in (("a", (-170, 700)), ("b", (200, 690))):
        tower(f"ponte_torre_{side}", x, y, GROUND, 45, 45, BRIDGE["z"] - GROUND, 0.0, "especiais",
              facade=FACADES[3], colors=colors)
    tower("predio_ponte", BRIDGE["x"], BRIDGE["y"], BRIDGE["z"], BRIDGE["length"], BRIDGE["width"], 22,
          math.radians(-2), "especiais", facade=FACADES[1], colors=colors)
    # uma torre de treliça grande, solta perto da água, com antenas
    lattice_mast("trelica_grande", 520, 140, GROUND, 7, 150, "especiais", dishes=5)


def world_box(o):
    # as 8 quinas da caixa em volta do objeto, já no lugar dele na cena
    return [o.matrix_world @ Vector(c) for c in o.bound_box]


def clear_around_specials():
    """Tira os prédios comuns que ficaram onde estão os especiais (e os altos demais embaixo do
    prédio-ponte). O resto da cidade não muda."""
    bpy.context.view_layer.update()
    removed = 0
    for name in [o.name for o in collection("cidade_alta").objects if not o.name.endswith("_dentro")]:
        o = bpy.data.objects[name]
        pts = world_box(o)
        cx, cy = sum(p.x for p in pts) / 8, sum(p.y for p in pts) / 8
        r = max(math.hypot(p.x - cx, p.y - cy) for p in pts) * 0.8
        hit = any(math.hypot(cx - sx, cy - sy) < r + sr for sx, sy, sr in SPECIAL_SPOTS)
        under = (abs(cx - BRIDGE["x"]) < BRIDGE["length"] / 2 + r and abs(cy - BRIDGE["y"]) < BRIDGE["width"] / 2 + r + 6
                 and max(p.z for p in pts) > BRIDGE["z"] - 6)
        if hit or under:
            for part in (name, name + "_dentro"):
                if part in bpy.data.objects:
                    bpy.data.objects.remove(bpy.data.objects[part])
            removed += 1
    return removed


def rooftops():
    """Luzes vermelhas de aviso nas quinas do telhado dos prédios com mais de 150 m e torres de
    treliça em cima dos mais altos (fora do caminho da câmera)."""
    bpy.context.view_layer.update()
    tops = []
    for o in collection("cidade_alta").objects:
        if not o.name.startswith("alto_") or (o.name + "_topo") in bpy.data.objects:
            continue  # só os prédios modelados, e dos em degraus só a parte de cima
        pts = world_box(o)
        tops.append((max(p.z for p in pts), pts))
    tops.sort(key=lambda t: -t[0])
    lights, masts = bmesh.new(), []
    for top, pts in tops:
        if top < 150:
            break
        roof = [p for p in pts if p.z > top - 0.01]
        cx, cy = sum(p.x for p in roof) / len(roof), sum(p.y for p in roof) / len(roof)
        for p in roof:
            q = p.lerp(Vector((cx, cy, p.z)), 0.04)  # um pouco para dentro da quina
            bmesh.ops.create_icosphere(lights, subdivisions=1, radius=0.7, matrix=Matrix.Translation((q.x, q.y, top + 0.7)))
        if len(masts) < 8 and all(math.hypot(cx - mx, cy - my) > 80 for mx, my in masts):
            h = rng.uniform(25, 50)
            if not blocks_camera(cx, cy, 6, top + h):
                lattice_mast(f"trelica_{len(masts)}", cx, cy, top, rng.uniform(3, 4.5), h, "especiais",
                             dishes=rng.choice((0, 2, 3)))
                masts.append((cx, cy))
    mesh_object("luzes_vermelhas", lights, RED, "especiais")
    return len(masts)


# Pontes baixas sobre a fenda, no nível da rua, e uma passarela lá embaixo
def bridges():
    for i, (y, z, rot) in enumerate(((330, GROUND, 0.25), (560, GROUND, -0.1), (980, GROUND, 0.2),
                                     (640, GROUND - 55, 0.05))):
        x = sum(px for px, py in RIFT_LINE) / len(RIFT_LINE)
        # acha o meio da fenda nessa altura y
        for (ax, ay), (bx, by) in zip(RIFT_LINE, RIFT_LINE[1:]):
            if ay <= y <= by:
                x = ax + (bx - ax) * (y - ay) / (by - ay)
        span = 2 * max(RIFT_HALF) + 30
        bridge = box(f"ponte_{i}", x, y, z - 3, span, 10, 3, GREY, "pontes", rot)
        if blocks_camera(x, y, 12, z + 2, 8):
            bpy.data.objects.remove(bridge)


# ---------------------------------------------------------------- cidade baixa (caixas)
def lower_city():
    count = 0
    for _ in range(LOWER_TRIES):
        x, y = rng.uniform(X0 + 20, X1 - 20), rng.uniform(Y0 + 30, Y1 - 20)
        w, d = rng.uniform(12, 32), rng.uniform(12, 32)
        r = math.hypot(w, d) / 2
        dist = rift_distance(x, y)
        if dist < -r:
            # dentro da fenda: a céu aberto, alguns sobem até a rua de cima
            h = rng.uniform(25, 95) if rng.random() < 0.8 else rng.uniform(100, 135)
        elif dist > r:
            # debaixo da laje: param antes do teto, com folga para fios e luzes
            h = rng.uniform(15, (CEILING - LOW) - 8)
        else:
            continue  # bem na borda da fenda não tem prédio (fica a parede da laje)
        if blocks_camera(x, y, r, LOW + h, 12) or in_view_street(x, y, r):
            continue
        if any(math.hypot(x - o.location.x, y - o.location.y) < r + max(o.dimensions.x, o.dimensions.y) / 2 * 0.7
               for o in collection("cidade_baixa").objects):
            continue
        box(f"baixo_{count}", x, y, LOW, w, d, h, LOWER, "cidade_baixa", rng.uniform(-0.3, 0.3))
        count += 1
    return count


highs = upper_city()
with keep_dice():  # os especiais não mudam o sorteio da cidade de baixo
    specials()
    cleared = clear_around_specials()
    masts = rooftops()
bridges()
lows = lower_city()


# ---------------------------------------------------------------- passo 4: fotos de cidade em planos
# No tutorial: uma foto de cidade à noite, vista do outro lado da água, num plano enorme repetido pela
# cena. A maioria fica invisível para a câmera (no Blender: Object Properties > Visibility > Ray
# Visibility > Camera desligado). Não aparece no quadro, mas aparece no reflexo das janelas e da água,
# e a cidade parece refletir uma cidade de verdade. Algumas ficam visíveis lá no fundo, para tapar os
# buracos entre os prédios, mas meio escondidas (se aparecerem demais, dá para ver que são fotos).
PHOTO_CROPS = {  # faixa de cada foto que tem os prédios (0 = embaixo, 1 = em cima), sem a água
    "diane": (0.33, 0.73), "fabio": (0.42, 0.9), "mike": (0.32, 0.77),
}
# Fotos de céu escuro servem para o fundo visível. Delas, só a faixa baixa e densa, abaixo das torres
# famosas (as fotos são de Nova York e a cidade é inventada): o topo some aos poucos, como na névoa.
LOW_BANDS = {"diane": (0.33, 0.5), "mike": (0.33, 0.47)}
photo_rng = random.Random(41)  # sorteio separado: não muda o resto da cidade


def city_photos():
    folder = ASSETS / "fotos_cidade"
    photos = []
    for f in sorted([*folder.glob("*.jpg"), *folder.glob("*.png")]):
        img = bpy.data.images.load(str(f), check_existing=True)
        crop = next((c for k, c in PHOTO_CROPS.items() if f.name.startswith(k)), (0.3, 0.8))
        photos.append((f.stem, img, crop))
    return photos


PHOTOS = city_photos()
_photo_mats = {}


def photo_material(stem, img, cut_sky, band=None):
    # a foto brilha sozinha (emissão); com cut_sky, o céu escuro some e só ficam os prédios acesos,
    # e o topo da faixa (band) vai sumindo
    key = (stem, cut_sky)
    if key in _photo_mats:
        return _photo_mats[key]
    mat = bpy.data.materials.new(f"foto_{stem[:12]}_{'fundo' if cut_sky else 'reflexo'}")
    mat.diffuse_color = (0.3, 0.3, 0.35, 1.0)
    nodes, links, out = node_tree(mat)
    tex = nodes.new("ShaderNodeTexImage")
    tex.image, tex.extension = img, "CLIP"
    glow = nodes.new("ShaderNodeEmission")
    glow.inputs["Strength"].default_value = 0.65 if cut_sky else 1.4  # o fundo mais fraco: fica mais longe
    links.new(tex.outputs["Color"], glow.inputs["Color"])
    if not cut_sky:
        links.new(glow.outputs["Emission"], out.inputs["Surface"])
    else:
        gray = nodes.new("ShaderNodeRGBToBW")
        links.new(tex.outputs["Color"], gray.inputs["Color"])
        cut = nodes.new("ShaderNodeMapRange")
        cut.inputs["From Min"].default_value, cut.inputs["From Max"].default_value = 0.01, 0.06
        links.new(gray.outputs["Val"], cut.inputs["Value"])
        v0, v1 = band
        height = nodes.new("ShaderNodeSeparateXYZ")
        links.new(nodes.new("ShaderNodeTexCoord").outputs["UV"], height.inputs["Vector"])
        fade = nodes.new("ShaderNodeMapRange")  # 1 embaixo, 0 no topo da faixa
        fade.inputs["From Min"].default_value, fade.inputs["From Max"].default_value = v1, v1 - 0.4 * (v1 - v0)
        links.new(height.outputs["Y"], fade.inputs["Value"])
        both = nodes.new("ShaderNodeMath")
        both.operation = "MULTIPLY"
        links.new(cut.outputs["Result"], both.inputs[0])
        links.new(fade.outputs["Result"], both.inputs[1])
        mix = nodes.new("ShaderNodeMixShader")
        links.new(both.outputs["Value"], mix.inputs["Fac"])
        links.new(nodes.new("ShaderNodeBsdfTransparent").outputs["BSDF"], mix.inputs[1])
        links.new(glow.outputs["Emission"], mix.inputs[2])
        links.new(mix.outputs["Shader"], out.inputs["Surface"])
    _photo_mats[key] = mat
    return mat


def photo_card(name, photo, width, x, y, rot, camera, band=None, mirror=False):
    # plano em pé com a foto: a base fica no chão (x, y), virado para a direção rot.
    # band troca a faixa da foto; mirror espelha (para a mesma foto não se repetir igual)
    stem, img, crop = photo
    v0, v1 = band or crop
    height = width * (v1 - v0) * img.size[1] / img.size[0]
    bm = bmesh.new()
    verts = [bm.verts.new(p) for p in ((-width / 2, 0, 0), (width / 2, 0, 0), (width / 2, 0, height), (-width / 2, 0, height))]
    face = bm.faces.new(verts)
    uv = bm.loops.layers.uv.new("UVMap")
    u0, u1 = (1, 0) if mirror else (0, 1)
    for loop, coords in zip(face.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
        loop[uv].uv = coords
    obj = mesh_object(name, bm, photo_material(stem, img, cut_sky=camera, band=(v0, v1)), "fotos")
    obj.location = (x, y, GROUND)
    obj.rotation_euler.z = rot
    obj.visible_camera = camera   # a "Ray Visibility > Camera" do tutorial
    obj.visible_shadow = False
    if not camera:
        obj.hide_set(True)  # esconde só na janela do Blender (o olho): no render ela continua no reflexo
    return obj


def place_photos():
    if not PHOTOS:
        return 0
    cards = 0
    # 1. a outra margem: atrás de onde a câmera começa, virada para a cidade (só no reflexo)
    for i, x in enumerate(range(-3600, 3601, 1800)):
        photo_card(f"foto_margem_{i}", PHOTOS[i % len(PHOTOS)], 1900, x, -2700, math.pi, camera=False)
        cards += 1
    # 2. dos dois lados da cidade, viradas para dentro (só no reflexo)
    for side in (-1, 1):
        for i, y in enumerate(range(-300, 1700, 900)):
            photo_card(f"foto_lado_{side}_{i}", photo_rng.choice(PHOTOS), 1000, side * 1500, y,
                       -side * math.pi / 2, camera=False)
            cards += 1
    # 3. o fundo, atrás da cidade: visível para a câmera, só com os prédios acesos (céu transparente).
    # Na escala de uma cidade de verdade: a foto cobre uns 6 km de largura.
    dark = [p for p in PHOTOS if p[0].startswith(tuple(LOW_BANDS))]
    for i in range(5):
        photo = dark[i % len(dark)]
        band = next(b for k, b in LOW_BANDS.items() if photo[0].startswith(k))
        photo_card(f"foto_fundo_{i}", photo, photo_rng.uniform(5200, 6400),
                   -4000 + i * 2000 + photo_rng.uniform(-200, 200), photo_rng.uniform(2500, 3100), 0.0,
                   camera=True, band=band, mirror=i % 2 == 1)
        cards += 1
    return cards


cards = place_photos()

# Os reflexos das fotos só aparecem no Cycles (opção --real), que calcula o reflexo de verdade. O Eevee
# só reflete o que está na tela, então nele as fotos invisíveis não aparecem: ele fica para as prévias.


# ---------------------------------------------------------------- render
# Água: escura e lisa, para refletir a cidade (a água do tutorial)
water = bpy.data.objects["agua"]
water_mat = bpy.data.materials.new("agua_escura")
nodes, links, out = node_tree(water_mat)
bsdf = nodes.new("ShaderNodeBsdfPrincipled")
bsdf.inputs["Base Color"].default_value = (0.004, 0.006, 0.008, 1.0)
bsdf.inputs["Roughness"].default_value = 0.03
links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
waves = nodes.new("ShaderNodeTexNoise")
waves.inputs["Scale"].default_value = 0.08
ripple = nodes.new("ShaderNodeBump")
ripple.inputs["Strength"].default_value = 0.08
links.new(waves.outputs["Fac"], ripple.inputs["Height"])
links.new(ripple.outputs["Normal"], bsdf.inputs["Normal"])
water.data.materials[0] = water_mat

# Céu da noite: quase preto, azulado
world = bpy.data.worlds.new("mundo")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.018, 0.024, 0.04, 1.0)
world.color = (0.05, 0.055, 0.07)
# Lua fraca e fria, de lado: só para o relevo das fachadas (molduras e janelas fundas) aparecer
moon = bpy.data.lights.new("lua", "SUN")
moon.energy, moon.color, moon.angle = 0.25, (0.6, 0.7, 1.0), math.radians(2)
moon_obj = bpy.data.objects.new("lua", moon)
moon_obj.rotation_euler = (math.radians(60), 0, math.radians(-35))
scene.collection.objects.link(moon_obj)

scene.render.engine = "BLENDER_EEVEE"
scene.eevee.use_raytracing = True  # reflexos de verdade na água e nos vidros
scene.eevee.taa_render_samples = 32
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Punchy"
scene.render.resolution_x, scene.render.resolution_y = 1920, 1080
OUT.mkdir(exist_ok=True)


def use_cycles(samples=96):
    """O motor do tutorial: o Cycles calcula a luz e o reflexo de verdade (o vidro reflete até o
    que a câmera não vê, como as fotos de cidade). Usa a placa de vídeo e limpa o chuvisco com o
    denoiser. Bem mais lento que o Eevee."""
    scene.render.engine = "CYCLES"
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
    cy.device, cy.samples = "GPU", samples
    cy.use_adaptive_sampling, cy.use_denoising = True, True
    cy.max_bounces = 6
    print("Cycles em", prefs.compute_device_type, [d.name for d in prefs.devices if d.use])


if "--real" in ARGS:
    use_cycles()


def clay_render():
    # O tutorial bloqueia a cena no viewport cinza. O motor Workbench renderiza igual ao viewport:
    # rápido e só com as formas.
    scene.render.engine = "BLENDER_WORKBENCH"
    shading = scene.display.shading
    shading.light = "STUDIO"
    shading.color_type = "MATERIAL"
    shading.show_cavity = True
    shading.cavity_type = "WORLD"
    shading.show_shadows = True
    shading.shadow_intensity = 0.6
    scene.display.light_direction = (0.35, -0.6, 0.72)
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    for photo in collection("fotos").objects:  # o Workbench não respeita "invisível para a câmera"
        photo.hide_render = True


def top_view():
    # planta: câmera ortográfica olhando de cima, com o caminho da câmera desenhado em vermelho
    curve = bpy.data.curves.new("caminho", "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = 5
    spline = curve.splines.new("POLY")
    spline.points.add(len(PATH) - 1)
    for p, v in zip(spline.points, PATH):
        p.co = (v.x, v.y, 600, 1)
    line = bpy.data.objects.new("caminho", curve)
    line.data.materials.append(clay("caminho", (1.0, 0.1, 0.05)))
    scene.collection.objects.link(line)
    top = bpy.data.cameras.new("planta")
    top.type = "ORTHO"
    top.ortho_scale = 2800
    top.clip_end = 5000
    top_obj = bpy.data.objects.new("planta", top)
    top_obj.location = (0, 300, 2000)
    scene.collection.objects.link(top_obj)
    scene.camera = top_obj


faces = sum(len(o.data.polygons) for o in collection("cidade_alta").objects)
print("fotos de cidade:", cards)
print("prédios comuns tirados para os especiais:", cleared, "| torres de treliça nos telhados:", masts)
print("prédios do pack:", sum(1 for o in collection("cidade_alta").objects if o.name.startswith("pack_")
                              and not o.name.endswith("_dentro")))
print("prédios da cidade alta:", highs, "| da cidade baixa:", lows, "| faces da cidade alta:", faces)

if "--clay" in ARGS or "--top" in ARGS:
    clay_render()
if "--detail" in ARGS:
    CAM.data.animation_data_clear()
    CAM.data.lens = 120  # zoom nos prédios, do mesmo lugar
if "--closeup" in ARGS and "especiais" in ARGS:
    # câmera parada de onde se vêem os prédios especiais (pirâmides, torre de TV e prédio-ponte)
    CAM.animation_data_clear()
    CAM.data.animation_data_clear()
    CAM.data.lens = 26
    CAM.location = (40, -330, 260)
    CAM.rotation_euler = (math.radians(82), 0, math.radians(-2))
elif "--closeup" in ARGS:
    # câmera parada perto de um prédio da beira da água, para ver a receita do tutorial de perto
    want_pack = ARGS[ARGS.index("--closeup") + 1:][:1] == ["pack"]
    near = min((o for o in collection("cidade_alta").objects if o.dimensions.z > 40
                and o.name.startswith("pack_") == want_pack and not o.name.endswith("_dentro")),
               key=lambda o: math.hypot(o.location.x + 20, o.location.y))
    CAM.animation_data_clear()
    CAM.data.animation_data_clear()
    CAM.data.lens = 35
    CAM.location = near.location + Vector((-45, -70, 25))
    aim = CAM.constraints.new("TRACK_TO")
    target = bpy.data.objects.new("alvo", None)
    target.location = near.location + Vector((0, 0, 45))
    scene.collection.objects.link(target)
    aim.target, aim.track_axis, aim.up_axis = target, "TRACK_NEGATIVE_Z", "UP_Y"

if "--top" in ARGS:
    top_view()
    scene.render.filepath = str(OUT / f"{NAME}_planta.png")
    bpy.ops.render.render(write_still=True)
elif "--frame" in ARGS:
    frame = int(ARGS[ARGS.index("--frame") + 1])
    scene.frame_set(frame)
    tag = "".join(f"_{a[2:]}" for a in ARGS if a in ("--detail", "--clay", "--closeup", "--real")) + \
        ("_pack" if "pack" in ARGS else "") + ("_especiais" if "especiais" in ARGS else "")
    scene.render.filepath = str(OUT / f"{NAME}_f{frame}{tag}.png")
    bpy.ops.render.render(write_still=True)
elif "--anim" in ARGS:
    scene.render.resolution_percentage = 50
    scene.render.image_settings.file_format = "FFMPEG"
    scene.render.ffmpeg.format = "MPEG4"
    scene.render.ffmpeg.codec = "H264"
    scene.render.filepath = str(OUT / f"{NAME}_voo.mp4")
    bpy.ops.render.render(animation=True)


def show_in_window():
    """Quando o script roda com a janela do Blender aberta: olha pela câmera e enxerga longe."""
    if bpy.app.background:
        return
    for window in bpy.context.window_manager.windows:
        for area in window.screen.areas:
            if area.type == "VIEW_3D":
                space = area.spaces.active
                space.clip_start, space.clip_end = 1.0, 20000.0
                space.region_3d.view_perspective = "CAMERA"
    print("pronto: a cidade está montada na janela do Blender")


show_in_window()
