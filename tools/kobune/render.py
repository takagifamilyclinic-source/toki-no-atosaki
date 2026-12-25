# 海の戦いで乗る「砦の小舟」を立体に組んで描く（Blender の中で動く）。
#   Blender -b --factory-startup -P tools/kobune/render.py -- 出力先
# 1m＝画面の100点。舟の向きと見おろす角度は、戦いで3人が立つ列（(380,452)(255,488)(130,524)）に合わせてある。
import math, os, sys
import bpy, bmesh
import numpy as np
from mathutils import Vector

OUT = sys.argv[sys.argv.index("--") + 1]
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
sc = bpy.context.scene
sc.render.engine = "CYCLES"
cy = sc.cycles
cy.device, cy.samples, cy.use_denoising = "CPU", 96, True
sc.render.film_transparent = True
sc.view_settings.view_transform = "Standard"
sc.render.image_settings.file_format, sc.render.image_settings.color_mode = "PNG", "RGBA"
rng = np.random.default_rng(12)

PITCH = math.radians(29)  # 見おろす角度
YAW = math.atan(0.288 / math.sin(PITCH))  # 画面で、右へ1進むと0.288上がる向き
L0, L1 = -2.95, 2.95  # 船尾と船首
HALF = 0.92


def half(x):  # 上のふちの、幅の半分
    u = (x - L0) / (L1 - L0)
    return HALF * (0.62 + 0.38 * math.sin(min(1, u / 0.42) * math.pi / 2)) if u < 0.42 else HALF * max(0.0, 1 - ((u - 0.42) / 0.58) ** 2.5)


def sheer(x):  # 上のふちの高さ
    u = (x - L0) / (L1 - L0)
    return 0.56 + 0.34 * max(0, (u - 0.5) / 0.5) ** 2.2 + 0.1 * max(0, (0.35 - u) / 0.35) ** 2


def wood(name, base, rough=0.78, streak=16.0, dark=0.55):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree
    p = next(q for q in n.nodes if q.type == "BSDF_PRINCIPLED")
    p.inputs["Roughness"].default_value = rough
    tc, mp, ns, ra = (n.nodes.new(k) for k in ("ShaderNodeTexCoord", "ShaderNodeMapping", "ShaderNodeTexNoise", "ShaderNodeValToRGB"))
    at, mx = n.nodes.new("ShaderNodeAttribute"), n.nodes.new("ShaderNodeMixRGB")
    at.attribute_name = "ita"
    mp.inputs["Scale"].default_value = (1.6, streak, streak)
    ns.inputs["Scale"].default_value = 1.5
    ns.inputs["Detail"].default_value = 4
    ra.color_ramp.elements[0].position, ra.color_ramp.elements[1].position = 0.32, 0.7
    ra.color_ramp.elements[0].color = (*[c * dark for c in base], 1)
    ra.color_ramp.elements[1].color = (*[min(1, c * 1.28) for c in base], 1)
    n.links.new(tc.outputs["Object"], mp.inputs[0])
    n.links.new(mp.outputs[0], ns.inputs[0])
    n.links.new(ns.outputs[0], ra.inputs[0])
    mx.blend_type, mx.inputs[0].default_value = "MULTIPLY", 1.0
    n.links.new(ra.outputs[0], mx.inputs[1])
    n.links.new(at.outputs["Color"], mx.inputs[2])
    n.links.new(mx.outputs[0], p.inputs["Base Color"])
    return m


SOTO = wood("soto", (0.2, 0.135, 0.092))
UCHI = wood("uchi", (0.235, 0.165, 0.115))
YUKA = wood("yuka", (0.36, 0.262, 0.178))
FUCHI = wood("fuchi", (0.42, 0.3, 0.195), 0.62)
NAWA = wood("nawa", (0.52, 0.42, 0.28), 0.9, 40)
TETSU = wood("tetsu", (0.09, 0.095, 0.11), 0.5, 4)


def mesh(name, v, f, m, tone=1.0, thick=0.0, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(p) for p in v], [], f)
    c = me.color_attributes.new("ita", "FLOAT_COLOR", "POINT")
    for q in c.data:
        q.color = (tone, tone, tone, 1)
    me.materials.append(m)
    o = bpy.data.objects.new(name, me)
    sc.collection.objects.link(o)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    if thick:
        s = o.modifiers.new("s", "SOLIDIFY")
        s.thickness, s.offset = thick, 0
    if smooth:
        me.polygons.foreach_set("use_smooth", np.full(len(me.polygons), True))
    return o


def box(a, b, m, tone=1.0, bevel=0.012):
    (x0, y0, z0), (x1, y1, z1) = a, b
    v = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    o = mesh("b", v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, tone)
    if bevel:
        k = o.modifiers.new("k", "BEVEL")
        k.width, k.segments = bevel, 2
    return o


def tube(pts, r, m, tone=1.0, n=8):
    v, f = [], []
    pts = [Vector(p) for p in pts]
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        a = d.cross(Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((1, 0, 0))).normalized()
        b = d.cross(a)
        rr = r[i] if hasattr(r, "__len__") else r
        for j in range(n):
            q = 2 * math.pi * j / n
            v.append(p + a * math.cos(q) * rr + b * math.sin(q) * rr)
    for i in range(len(pts) - 1):
        for j in range(n):
            k = (j + 1) % n
            f.append((i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j))
    f += [tuple(range(n)), tuple(range((len(pts) - 1) * n, len(pts) * n))]
    return mesh("t", v, f, m, tone, smooth=True)


# 船べり：板を5段、少しずつ重ねて張る。断面は、底から上へ外へふくらむ
XS = np.linspace(L0, L1, 60)
KE = 5


def side(x, t):  # t＝0（底）〜1（ふち）
    b, h = half(x), sheer(x)
    y = b * (0.5 + 0.5 * math.sin(min(1, t * 1.15) * math.pi / 2)) if t > 0 else b * 0.5
    return y, 0.02 + (h - 0.02) * t


for s in (-1, 1):
    for k in range(KE):
        t0, t1 = k / KE, (k + 1) / KE
        v, f = [], []
        for x in XS:
            for t, out in ((t0 - 0.035, 0.046), (t1, 0.0)):
                y, z = side(x, max(0, t))
                v.append((x, s * (y + out * min(1, half(x) / 0.2)), z))
        for i in range(len(XS) - 1):
            f.append((i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2))
        mesh("ita", v, f, SOTO, float(rng.uniform(0.78, 1.2)), 0.022)
    # 内がわの面
    v, f = [], []
    for x in XS:
        for t in (0.0, 0.5, 1.0):
            y, z = side(x, t)
            v.append((x, s * max(0, y - 0.035), z))
    for i in range(len(XS) - 1):
        for j in (0, 1):
            f.append((i * 3 + j, i * 3 + j + 1, i * 3 + j + 4, i * 3 + j + 3))
    mesh("uchi", v, f, UCHI, 0.8)
    # ふち（船べりの上の太い木）
    v, f = [], []
    for x in XS:
        b, h = half(x), sheer(x)
        for dy, dz in ((-0.07, 0.0), (0.045, 0.0), (0.045, 0.062), (-0.07, 0.062)):
            v.append((x, s * max(0.004, b + dy), h + dz))
    for i in range(len(XS) - 1):
        for j in range(4):
            q = (j + 1) % 4
            f.append((i * 4 + j, i * 4 + q, (i + 1) * 4 + q, (i + 1) * 4 + j))
    f.append((0, 1, 2, 3))
    mesh("fuchi", v, f, FUCHI, 1.0)
    # 肋（あばら）
    for x in np.arange(-2.5, 2.3, 0.42):
        b = [side(x, t) for t in np.linspace(0.05, 0.98, 6)]
        tube([(x, s * (y - 0.06), z) for y, z in b], 0.026, UCHI, 1.1, 6)

# 船尾の板
b, h = half(L0), sheer(L0)
v = [(L0, -b * 0.5, 0.02), (L0, b * 0.5, 0.02)] + [(L0, side(L0, t)[0], side(L0, t)[1]) for t in (0.35, 0.7, 1.0)] + [(L0, -side(L0, t)[0], side(L0, t)[1]) for t in (1.0, 0.7, 0.35)]
mesh("tomo", v, [tuple(range(len(v)))], SOTO, 1.0, 0.05)
box((L0 - 0.04, -b - 0.04, h - 0.01), (L0 + 0.06, b + 0.04, h + 0.06), FUCHI, 0.95)
# 船首の柱
top = sheer(L1)
tube([(L1 - 0.32, 0, 0.0), (L1 - 0.08, 0, 0.3), (L1 + 0.03, 0, 0.62), (L1 + 0.07, 0, top + 0.16)], [0.05, 0.055, 0.055, 0.05], FUCHI, 0.86)

# 床板：前後へ長い板を並べる。高さは足もと（z=0.32）
FZ = 0.32
W = 0.165
for i in range(-5, 6):
    y0, y1 = i * W - W / 2 + 0.006, i * W + W / 2 - 0.006
    lim = [x for x in XS if half(x) - 0.1 > max(abs(y0), abs(y1))]
    if not lim:
        continue
    a, c = max(min(lim), -2.86), min(max(lim), 2.2)
    cut = float(rng.uniform(-1.2, 1.0))
    for p, q in ((a, cut - 0.006), (cut + 0.006, c)):
        if q - p > 0.1:
            box((p, y0, FZ - 0.05), (q, y1, FZ + float(rng.uniform(-0.004, 0.004))), YUKA, float(rng.uniform(0.8, 1.14)), 0.006)
box((-2.8, -0.44, 0.1), (1.0, 0.44, 0.24), UCHI, 0.3, 0)  # 床板のすきまの暗がり


def yokogi(x, z, wide, tone=1.0):  # 腰かけ板
    y = half(x) - 0.03
    box((x - wide / 2, -y, z), (x + wide / 2, y, z + 0.05), FUCHI, tone)


yokogi(-2.55, 0.5, 0.42, 0.92)  # 船尾の腰かけ
yokogi(2.12, 0.58, 0.24, 0.96)
# 船首の甲板
v = [(x, s * max(0, half(x) - 0.03), sheer(x) - 0.02) for x in np.linspace(2.22, L1 - 0.02, 8) for s in (-1, 1)]
mesh("hesaki", v, [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(7)], YUKA, 0.9, 0.03)
# 櫂（かい）：奥の船べりに寄せて寝かせる
tube([(-2.2, 0.55, 0.36), (0.75, 0.6, 0.36)], 0.03, FUCHI, 1.12)
box((0.72, 0.5, 0.345), (1.42, 0.7, 0.372), FUCHI, 1.12, 0.008)
# 縄の輪
for i in range(4):
    r = 0.2 - 0.035 * (i % 2)
    tube([(-2.5 + r * math.cos(q), 0.2 + r * math.sin(q), 0.575 + 0.036 * i) for q in np.linspace(0, 2 * math.pi, 22)], 0.024, NAWA, 0.9 + 0.06 * i, 6)
# もやい綱：船首の柱に巻く
for i in range(3):
    z = top + 0.02 + 0.035 * i
    tube([(L1 + 0.05 + 0.068 * math.cos(q), 0.068 * math.sin(q), z) for q in np.linspace(0, 2 * math.pi, 14)], 0.018, NAWA, 1.0, 6)
# 櫂を受ける金具
for s in (-1, 1):
    x = 0.62
    tube([(x, s * (half(x) - 0.01), sheer(x) + 0.05), (x, s * (half(x) - 0.01), sheer(x) + 0.17)], 0.022, TETSU, 1.0)


def light(loc, col, power, size, aim=(0, 0, 0.3)):
    l = bpy.data.lights.new("l", "AREA")
    l.color, l.energy, l.size = col, power, size
    o = bpy.data.objects.new("l", l)
    o.location = loc
    o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(o)


# 曇りの海：上からやわらかく、右の奥の明るい空から強めに
wd = bpy.data.worlds.new("w")
sc.world = wd
wd.use_nodes = True
bg = next(q for q in wd.node_tree.nodes if q.type == "BACKGROUND")
bg.inputs[0].default_value, bg.inputs[1].default_value = (0.62, 0.72, 0.76, 1), 0.62
light((5.5, 5.0, 6.5), (1.0, 0.98, 0.92), 900, 3.5)
light((-4.5, -5.0, 7.0), (0.72, 0.82, 0.92), 260, 5.0)

cam = bpy.data.cameras.new("c")
cam.type = "ORTHO"
PX, PY = 760, 420  # 画面の点。1m＝100点
cam.ortho_scale = PX / 100
co = bpy.data.objects.new("c", cam)
# 舟の前後を X に置いたまま、カメラのほうを回す
view = Vector((-math.sin(YAW), -math.cos(YAW), 0))
d = view * math.cos(PITCH) + Vector((0, 0, math.sin(PITCH)))
AIM = Vector((0, 0, FZ))
co.location = AIM + d * 14
co.rotation_euler = (AIM - co.location).to_track_quat("-Z", "Y").to_euler()
sc.collection.objects.link(co)
sc.camera = co
# 水の面。ここから下は、水の中なので写らない
SUI = 0.15
bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, SUI))
mizu = bpy.context.object
mizu.is_holdout = True
mizu.visible_shadow = mizu.visible_diffuse = mizu.visible_glossy = False
K = 3
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = PX * K // 2, PY * K // 2, 100
sc.render.filepath = os.path.join(OUT, "kobune.png")
bpy.ops.render.render(write_still=True)

from bpy_extras.object_utils import world_to_camera_view as wc
bpy.context.view_layer.update()
for p in ((-1.47, 0, FZ), (0, 0, FZ), (1.47, 0, FZ), (L0, 0, FZ), (L1, 0, FZ), (0, -HALF, 0.56), (0, HALF, 0.56), (0, -HALF, 0.1)):
    q = wc(sc, co, Vector(p))
    print("TEN", p, round(q.x * PX, 1), round((1 - q.y) * PY, 1))
migi = []  # 手前の水ぎわの線（船尾の角から船首まで）
for x in np.linspace(L0, L1, 15):
    y = side(x, (SUI - 0.02) / (sheer(x) - 0.02))[0]
    q = wc(sc, co, Vector((x, -y - 0.02 * min(1, half(x) / 0.2), SUI)))
    migi.append([round(q.x * PX), round((1 - q.y) * PY)])
q = wc(sc, co, Vector((L0, side(L0, 0.2)[0], SUI)))
print("MIGIWA", [[round(q.x * PX), round((1 - q.y) * PY)]] + migi)
nm = bpy.data.materials.new("n")
nm.use_nodes = True
n = nm.node_tree
for q in list(n.nodes):
    n.nodes.remove(q)
g, vt, em, o = n.nodes.new("ShaderNodeNewGeometry"), n.nodes.new("ShaderNodeVectorMath"), n.nodes.new("ShaderNodeEmission"), n.nodes.new("ShaderNodeOutputMaterial")
vt.operation = "MULTIPLY_ADD"
vt.inputs[1].default_value = vt.inputs[2].default_value = (0.5, 0.5, 0.5)
n.links.new(g.outputs["Normal"], vt.inputs[0])
n.links.new(vt.outputs[0], em.inputs[0])
n.links.new(em.outputs[0], o.inputs[0])
bpy.context.view_layer.material_override = nm
cy.samples, cy.use_denoising = 8, False
sc.view_settings.view_transform = "Raw"
sc.render.filepath = os.path.join(OUT, "kobune_n.png")
bpy.ops.render.render(write_still=True)
