# Cidade em duas camadas, seguindo o tutorial "Making a Cyberpunk City in Blender" passo a passo.
#
# Em cima: a cidade alta, numa laje enorme na beira da água (a vista do tutorial, do outro lado da água).
# Embaixo: a cidade baixa, debaixo da laje, que só aparece por uma fenda aberta no meio da cidade alta.
# A câmera abre do outro lado da água, voa por cima da cidade alta, mergulha pela fenda e termina
# olhando para debaixo da laje, onde a cidade baixa continua.
#
# Passos do tutorial feitos até aqui:
#   1. Bloqueio: só caixas cinzas, para acertar o desenho da cidade e o caminho da câmera.
#
# Como rodar (na pasta do projeto):
#   blender -b -P art/blender/tutorial_city.py -- --frame 1   (imagem de um quadro do voo)
#   blender -b -P art/blender/tutorial_city.py -- --top       (planta vista de cima, com o caminho da câmera)
#   blender -b -P art/blender/tutorial_city.py -- --anim      (vídeo do voo)
#   blender -P art/blender/tutorial_city.py                   (abre no Blender para olhar)

import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = Path(__file__).resolve().parent / "renders"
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

bpy.ops.wm.read_factory_settings(use_empty=True)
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


# ---------------------------------------------------------------- cidade alta (caixas)
def upper_city():
    count = 0
    for _ in range(1400):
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
        if any(math.hypot(x - o.location.x, y - o.location.y) < r + max(o.dimensions.x, o.dimensions.y) / 2 * 0.8
               for o in collection("cidade_alta").objects):
            continue
        box(f"alto_{count}", x, y, GROUND, w, d, h, UPPER, "cidade_alta", rng.uniform(-0.15, 0.15))
        count += 1
    return count


# Prédios especiais do tutorial (só a forma, por enquanto): a pirâmide com o feixe de luz no topo,
# a torre com a esfera, e o prédio-ponte que passa por cima da fenda, preso em duas torres.
def specials():
    # pirâmide (cone de 4 lados)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=4, radius1=130, radius2=8, depth=260)
    bmesh.ops.translate(bm, vec=(0, 0, 130), verts=bm.verts)
    pyr = mesh_object("piramide", bm, SPECIAL, "especiais")
    pyr.location = (380, 820, GROUND)
    pyr.rotation_euler.z = math.radians(45)
    # torre com esfera
    cylinder("torre_esfera_haste", -420, 700, GROUND, 7, 230, SPECIAL, "especiais")
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=16, radius=26)
    ball = mesh_object("torre_esfera", bm, SPECIAL, "especiais")
    ball.location = (-420, 700, GROUND + 200)
    # prédio-ponte: duas torres, uma de cada lado da fenda, e um bloco comprido em cima
    for side, (x, y) in (("a", (-170, 700)), ("b", (200, 690))):
        box(f"ponte_torre_{side}", x, y, GROUND, 45, 45, 190, SPECIAL, "especiais")
    box("predio_ponte", 15, 695, GROUND + 190, 430, 50, 22, SPECIAL, "especiais", math.radians(-2))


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
    for _ in range(2600):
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
specials()
bridges()
lows = lower_city()


# ---------------------------------------------------------------- render de bloqueio
# O tutorial bloqueia a cena no viewport cinza. O motor Workbench renderiza igual ao viewport:
# rápido e só com as formas, sem material.
scene.render.engine = "BLENDER_WORKBENCH"
shading = scene.display.shading
shading.light = "STUDIO"
shading.color_type = "MATERIAL"
shading.show_cavity = True
shading.cavity_type = "WORLD"
shading.show_shadows = True
shading.shadow_intensity = 0.6
shading.show_object_outline = False
scene.display.light_direction = (0.35, -0.6, 0.72)
world = bpy.data.worlds.new("mundo")
scene.world = world
world.color = (0.05, 0.055, 0.07)
scene.view_settings.view_transform = "Standard"
scene.render.resolution_x, scene.render.resolution_y = 1920, 1080
scene.render.film_transparent = False
OUT.mkdir(exist_ok=True)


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


print("prédios da cidade alta:", highs, "| da cidade baixa:", lows)

if "--top" in ARGS:
    top_view()
    scene.render.filepath = str(OUT / f"{NAME}_planta.png")
    bpy.ops.render.render(write_still=True)
elif "--frame" in ARGS:
    frame = int(ARGS[ARGS.index("--frame") + 1])
    scene.frame_set(frame)
    scene.render.filepath = str(OUT / f"{NAME}_f{frame}.png")
    bpy.ops.render.render(write_still=True)
elif "--anim" in ARGS:
    scene.render.resolution_percentage = 50
    scene.render.image_settings.file_format = "FFMPEG"
    scene.render.ffmpeg.format = "MPEG4"
    scene.render.ffmpeg.codec = "H264"
    scene.render.filepath = str(OUT / f"{NAME}_voo.mp4")
    bpy.ops.render.render(animation=True)
