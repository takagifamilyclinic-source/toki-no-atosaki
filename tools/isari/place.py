# Blender の中で動く。終章の場所を描く。
#   blender -b --factory-startup -P place.py -- 出力先 名前(shimai|shimai_umi|nodo) 幅 高さ 回数
import bpy, sys, math, os, time
import numpy as np
from mathutils import Vector, noise as mn

a = sys.argv[sys.argv.index("--") + 1:]
OUT, NAME, W, H, SPP = a[0], a[1], int(a[2]), int(a[3]), int(a[4])
LOG = open(os.path.join(OUT, "log_%s.txt" % NAME), "w", buffering=1)
def say(*x): LOG.write(" ".join(str(v) for v in x) + "\n")
t0 = time.time()
UMI = NAME == "shimai_umi"

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = "CYCLES"
cy = sc.cycles
cy.device = "CPU"; cy.samples = SPP; cy.use_denoising = True; cy.use_adaptive_sampling = True
cy.max_bounces = 4; cy.diffuse_bounces = 2; cy.glossy_bounces = 3
sc.render.threads_mode = "FIXED"; sc.render.threads = 3
sc.render.resolution_x, sc.render.resolution_y = W, H
sc.render.image_settings.file_format = "PNG"; sc.render.image_settings.color_mode = "RGBA"
sc.view_settings.view_transform = "Standard"
sc.world = bpy.data.worlds.new("w"); sc.world.use_nodes = True
bg = next(n for n in sc.world.node_tree.nodes if n.type == "BACKGROUND")
rng = np.random.default_rng(4)


def new_mat(name, build):
    m = bpy.data.materials.new(name); m.use_nodes = True
    build(m.node_tree, next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"))
    return m


def tex(nt, scale, detail=6, kind="ShaderNodeTexNoise"):
    n = nt.nodes.new(kind); n.inputs["Scale"].default_value = scale
    if "Detail" in n.inputs: n.inputs["Detail"].default_value = detail
    c = nt.nodes.new("ShaderNodeTexCoord"); nt.links.new(c.outputs["Object"], n.inputs["Vector"])
    return n


def ramp(nt, src, stops):
    r = nt.nodes.new("ShaderNodeValToRGB"); e = r.color_ramp.elements
    while len(e) < len(stops): e.new(0.5)
    for i, (p, c) in enumerate(stops): e[i].position = p; e[i].color = (*c, 1)
    nt.links.new(src, r.inputs[0]); return r


def bump(nt, p, src, strength, dist, chain=None):
    b = nt.nodes.new("ShaderNodeBump"); b.inputs["Strength"].default_value = strength; b.inputs["Distance"].default_value = dist
    nt.links.new(src, b.inputs["Height"])
    if chain: nt.links.new(chain.outputs[0], b.inputs["Normal"])
    nt.links.new(b.outputs[0], p.inputs["Normal"]); return b


def add(name, v, f, m, smooth=True, loc=(0, 0, 0), rot=(0, 0, 0), scale=1):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, q)) for q in v], [], [tuple(map(int, q)) for q in f]); me.update()
    if smooth: me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
    me.materials.append(m)
    o = bpy.data.objects.new(name, me); o.location = loc; o.rotation_euler = rot; o.scale = (scale,) * 3
    sc.collection.objects.link(o); return o


def light(kind, loc, col, power, size=1.0, aim=(0, 0, 0), angle=None):
    l = bpy.data.lights.new("l", kind); l.color, l.energy = col, power
    if kind == "AREA": l.size = size
    elif kind == "SUN": l.angle = angle or 0.2
    else: l.shadow_soft_size = size
    o = bpy.data.objects.new("l", l); o.location = loc
    o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(o); return o


cam = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", cam); sc.collection.objects.link(co); sc.camera = co


def tube(path, rad, n=8, ref=None):
    # 道すじに沿った丸い棒
    path = [np.array(p, float) for p in path]; v, f = [], []
    for i, p in enumerate(path):
        d = path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]; d /= np.linalg.norm(d) + 1e-9
        u = np.cross(d, ref or [0, 0, 1.0]); u = u / np.linalg.norm(u) if np.linalg.norm(u) > 0.1 else np.array([1.0, 0, 0])
        w = np.cross(d, u); r = rad[i] if hasattr(rad, "__len__") else rad
        for j in range(n):
            q = 2 * math.pi * j / n; v.append(p + (u * math.cos(q) + w * math.sin(q)) * r)
    for i in range(len(path) - 1):
        for j in range(n):
            k = (j + 1) % n; f.append((i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j))
    f.append(tuple(range(n))[::-1]); f.append(tuple((len(path) - 1) * n + j for j in range(n)))
    return v, f


def lathe(profile, n=40):
    v, f = [], []
    for r, z in profile:
        for j in range(n): q = 2 * math.pi * j / n; v.append((r * math.cos(q), r * math.sin(q), z))
    for i in range(len(profile) - 1):
        for j in range(n): k = (j + 1) % n; f.append((i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j))
    return v, f


def box(cx, cy_, cz, sx, sy, sz):
    v = [(cx + sx * x, cy_ + sy * y, cz + sz * z) for x in (-0.5, 0.5) for y in (-0.5, 0.5) for z in (-0.5, 0.5)]
    return v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]


def join(parts):
    V, F = [], []
    for v, f in parts:
        b = len(V); V += [tuple(q) for q in v]; F += [tuple(i + b for i in q) for q in f]
    return V, F


if NAME.startswith("shimai"):
    sc.render.film_transparent = True
    F, CH = 1555.0, 3.25
    cam.lens = 35; cam.clip_end = 900
    co.location = (0, 0, CH); co.rotation_euler = (math.pi / 2, 0, 0)
    spot = lambda px, y: ((px - 800) * (F * CH / (y - 450)) / F, F * CH / (y - 450))

    def fade(nt, p, col):
        # 遠いほど、闇に沈む
        cd = nt.nodes.new("ShaderNodeCameraData")
        mr = nt.nodes.new("ShaderNodeMapRange")
        mr.inputs["From Min"].default_value = 24; mr.inputs["From Max"].default_value = 190
        mr.inputs["To Min"].default_value = 1.0; mr.inputs["To Max"].default_value = 0.16
        nt.links.new(cd.outputs["View Distance"], mr.inputs["Value"])
        mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "MULTIPLY"; mx.inputs[0].default_value = 1
        c = [i for i in mx.inputs if i.type == "RGBA"]
        nt.links.new(col, c[0]); nt.links.new(mr.outputs[0], c[1])
        out = next(o for o in mx.outputs if o.type == "RGBA")
        nt.links.new(out, p.inputs["Base Color"])

    def sand(nt, p):
        n = tex(nt, 0.7, 10); r = ramp(nt, n.outputs[0], [(0.3, (0.5, 0.54, 0.62)), (0.7, (0.84, 0.86, 0.9))])
        fade(nt, p, r.outputs[0]); p.inputs["Roughness"].default_value = 0.85
        v = tex(nt, 7, 2, "ShaderNodeTexVoronoi"); b1 = bump(nt, p, v.outputs["Distance"], 0.5, 0.09)
        n2 = tex(nt, 2.2, 8); bump(nt, p, n2.outputs[0], 0.45, 0.16, b1)

    def plaster(nt, p):
        n = tex(nt, 3, 8); r = ramp(nt, n.outputs[0], [(0.3, (0.6, 0.63, 0.7)), (0.65, (0.92, 0.93, 0.95))])
        fade(nt, p, r.outputs[0]); p.inputs["Roughness"].default_value = 0.7
        n2 = tex(nt, 9, 6); bump(nt, p, n2.outputs[0], 0.35, 0.05)

    SAND, PL = new_mat("sand", sand), new_mat("plaster", plaster)

    def ground(x, y):
        h = 0.75 * mn.noise(Vector((x * 0.045, y * 0.028, 1.7))) + 0.22 * mn.noise(Vector((x * 0.16, y * 0.1, 4.2)))
        near = min(1, max(0, (y - 25.5) / 16)); far = min(1, max(0, (y - 60) / 120))
        z = h * near * (1 + 1.6 * far)
        if UMI: z -= 0.03 * max(0, y - 13.2 - 1.2 * mn.noise(Vector((x * 0.09, 3.3, 0))) - 0.7 * mn.noise(Vector((x * 0.32, 8.1, 0))))
        return z
    xs = np.linspace(-1, 1, 320); ys = np.concatenate([np.linspace(8, 60, 200), np.geomspace(60.5, 700, 110)])
    V = []; 
    for y in ys:
        for x in xs: X = x * (y * 0.62 + 6); V.append((X, y, ground(X, y)))
    n = len(xs); Fa = [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(len(ys) - 1) for j in range(n - 1)]
    add("sand", V, Fa, SAND)

    def put(px, y, parts, dz=0, rot=(0, 0, 0), scale=1, smooth=True):
        X, Y = spot(px, y); z = ground(X, Y) + dz
        return add("o", *join(parts), PL, smooth, (X, Y, z), rot, scale)

    # 白い岩（はじまりの渚の岩の、減った株）
    prof = []
    vv, ff = lathe([(3.1 * math.sin(min(1, 0.02 + u * 1.7) * math.pi / 2) ** 0.8 * (0.78 + 0.3 * u ** 2), 3.6 * (1 - u ** 1.6) - 1.2 * u) for u in np.linspace(0, 1, 46)], 110)
    vv = [np.array(q) * (1 + 0.16 * mn.noise(Vector(q) * 0.62) + 0.05 * mn.noise(Vector(q) * 2.1) + 0.018 * math.sin(q[2] * 11 + 2 * mn.noise(Vector(q) * 0.8))) for q in vv]
    put(1455, 603, [(vv, ff)], -0.25, (0.07, -0.1, 0.5))
    # 船の骨
    ribs = []
    for i in range(11):
        u = i / 10; x = -7 + 14 * u; w = 3.3 * math.sin(math.pi * (0.1 + 0.8 * u)) + 0.4; hh = 3.6 + 1.6 * abs(u - 0.5) * 2
        for sgn in (-1, 1):
            if (i, sgn) in ((3, -1), (6, 1), (8, -1)): hh2 = hh * 0.42
            else: hh2 = hh
            pts = [(x, sgn * w * math.sin(min(1, t * 1.15) * math.pi / 2), hh2 * t ** 1.5) for t in np.linspace(0, 1, 9)]
            ribs.append(tube(pts, [0.34 * (1 - 0.5 * t) for t in np.linspace(0, 1, 9)], 7, [1, 0, 0]))
    ribs.append(tube([(x, 0, 0.05 + 0.028 * x * x) for x in np.linspace(-9.4, 9.2, 24)], 0.42, 8))
    put(610, 552, ribs, -0.7, (0.2, 0.06, 0.66), 1.0)
    # 倒れかけた窓の枠
    b = [box(-1.35, 0, 1.6, 0.24, 0.22, 3.4), box(1.35, 0, 1.6, 0.24, 0.22, 3.4), box(0, 0, 3.25, 3.2, 0.24, 0.26), box(0, 0, 0.1, 3.2, 0.24, 0.26), box(0, 0, 1.7, 0.13, 0.12, 3.1), box(0, 0, 1.75, 2.7, 0.12, 0.13)]
    put(262, 596, b, -0.6, (-0.12, 0.13, 0.3), 1.12, False)
    # 砂にうまった家の屋根
    r1 = [(-6, -3, 0), (6, -3, 0), (6, 0, 2.7), (-6, 0, 2.7), (-6, 3, 0), (6, 3, 0)]
    put(1040, 522, [(r1, [(0, 1, 2, 3), (3, 2, 5, 4), (0, 3, 4), (1, 5, 2)]), box(3.6, -0.6, 3.0, 0.9, 0.9, 1.9)], -0.35, (0.06, 0.09, 0.3), 1.15, False)
    # かたむいた灯台（ずっと向こう）
    lh = lathe([(2.4, -2), (2.1, 6), (1.75, 13), (2.5, 13.1), (2.5, 13.6), (1.35, 13.7), (1.35, 15.8), (2.0, 15.9), (0.05, 18.2)], 28)
    put(118, 487, [lh], -1, (0.05, 0.17, 0), 1.0)
    # 帆柱
    put(858, 503, [tube([(0, 0, -1), (0.1, 0, 5), (0.3, 0, 11.5)], [0.26, 0.2, 0.09], 8), tube([(-2.9, 0, 8.3), (0.2, 0, 8.5), (3.1, 0, 8.1)], 0.1, 6), tube([(-2.2, 0, 5.2), (0.1, 0, 5.3), (2.4, 0, 4.9)], 0.09, 6)], 0, (0.05, -0.2, 0.15))
    # ゆりかご
    cr = []
    half = [(1.0 * math.cos(q), 0.62 * math.sin(q)) for q in np.linspace(math.pi, 2 * math.pi, 15)]
    v = [(x, y, z + 0.75) for x in (-1.1, 1.1) for (y, z) in half] + [(x, y * 0.92, z * 0.92 + 0.77) for x in (-1.1, 1.1) for (y, z) in half]
    m = len(half); f = [(i, i + 1, m + i + 1, m + i) for i in range(m - 1)] + [(2 * m + i, 3 * m + i, 3 * m + i + 1, 2 * m + i + 1) for i in range(m - 1)] + [tuple(range(m)), tuple(range(2 * m - 1, m - 1, -1))]
    cr.append((v, f))
    for x in (-0.8, 0.8): cr.append(tube([(x, 1.15 * math.sin(q), 0.72 - 0.85 * math.cos(q)) for q in np.linspace(-0.95, 0.95, 13)], 0.07, 6))
    hq = np.linspace(0, math.pi, 17); hx = np.linspace(-1.12, -0.18, 6)
    for rr in (0.66, 0.6):
        cr.append(([(x, rr * math.cos(q) * (1 + 0.05 * (i == 5)), 0.74 + rr * 1.12 * math.sin(q) * (1 + 0.05 * (i == 5))) for i, x in enumerate(hx) for q in hq], [(i * 17 + j, i * 17 + j + 1, (i + 1) * 17 + j + 1, (i + 1) * 17 + j) for i in range(5) for j in range(16)]))
    cr.append(([(-1.12, 0.66 * math.cos(q), 0.74 + 0.74 * math.sin(q)) for q in hq], [tuple(range(17))]))
    put(915, 612, cr, -0.1, (0.16, -0.1, 0.62), 1.05)
    # 椀・草履・冠・櫂
    put(752, 626, [lathe([(0.0, 0.02), (0.22, 0.0), (0.24, 0.1), (0.42, 0.16), (0.62, 0.4), (0.7, 0.66), (0.65, 0.66), (0.56, 0.42), (0.36, 0.22), (0.0, 0.18)], 40)], -0.12, (0.32, -0.2, 0), 0.85)
    for k, dx in enumerate((-16, 16)):
        so = [(0.24 * math.cos(q) * (1 + 0.16 * math.sin(q)), 0.56 * math.sin(q), z) for z in (0, 0.09) for q in np.linspace(0, 2 * math.pi, 25)[:-1]]
        ff = [tuple(range(23, -1, -1)), tuple(range(24, 48))] + [(i, (i + 1) % 24, 24 + (i + 1) % 24, 24 + i) for i in range(24)]
        put(545 + dx, 634, [(so, ff), tube([(-0.2, -0.05, 0.08), (-0.1, 0.16, 0.2), (0, 0.32, 0.1)], 0.035, 6), tube([(0.2, -0.05, 0.08), (0.1, 0.16, 0.2), (0, 0.32, 0.1)], 0.035, 6)], 0.0, (0, 0, 0.12), 0.9)
    cz = []
    for i in range(48):
        q = 2 * math.pi * i / 48; cz.append((0.62 * math.cos(q), 0.62 * math.sin(q), 0)); cz.append((0.7 * math.cos(q), 0.7 * math.sin(q), 0.42 + (0.4 if i % 6 == 0 else 0.06 if i % 6 == 3 else 0.2)))
    put(1165, 628, [(cz, [(2 * i, 2 * ((i + 1) % 48), 2 * ((i + 1) % 48) + 1, 2 * i + 1) for i in range(48)]), tube([(0.63 * math.cos(q), 0.63 * math.sin(q), 0.05) for q in np.linspace(0, 2 * math.pi, 40)], 0.055, 6)], -0.1, (0.3, 0.22, 0), 0.9, False)
    put(1072, 606, [tube([(0, 0, -0.8), (0, 0, 3.4)], 0.1, 8), box(0, 0, 4.1, 0.6, 0.1, 1.6)], 0, (0.1, -0.42, 0.2), 0.95)
    # 貝
    sh = lathe([(0.0, 0.16), (0.08, 0.15), (0.2, 0.06), (0.24, 0.0)], 14)
    me0 = add("shell", *sh, PL); me0.hide_render = True
    for i in range(900):
        y = 8 + 46 * rng.uniform() ** 0.8; x = rng.uniform(-1, 1) * (y * 0.55)
        o = bpy.data.objects.new("s", me0.data); s = rng.uniform(0.25, 0.8); o.scale = (s, s * rng.uniform(0.7, 1), s)
        o.location = (x, y, ground(x, y) - 0.015); o.rotation_euler = (rng.uniform(-0.5, 0.5), rng.uniform(-0.5, 0.5), rng.uniform(0, 6)); sc.collection.objects.link(o)
    light("SUN", (-26, 4, 17), (0.8, 0.88, 1.0), 3.3 if not UMI else 2.1, aim=(0, 24, 0), angle=0.16)
    back = light("SUN", (30, 80, 9), (0.55, 0.7, 1.0), 0.55, aim=(0, 20, 0), angle=0.3)
    back.visible_glossy = False  # 水に白く焼きつかないように
    bg.inputs[0].default_value = (0.045, 0.07, 0.135, 1) if not UMI else (0.035, 0.07, 0.17, 1); bg.inputs[1].default_value = 0.6 if not UMI else 0.8
    if UMI:
        def water(nt, p):
            p.inputs["Base Color"].default_value = (0.006, 0.02, 0.045, 1); p.inputs["Roughness"].default_value = 0.09
            if "IOR" in p.inputs: p.inputs["IOR"].default_value = 1.33
            n1 = tex(nt, 0.55, 5); mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (0.55, 1.7, 1)
            c = nt.nodes.new("ShaderNodeTexCoord"); nt.links.new(c.outputs["Object"], mp.inputs["Vector"]); nt.links.new(mp.outputs[0], n1.inputs["Vector"])
            bump(nt, p, n1.outputs[0], 0.55, 0.4)
        WT = new_mat("water", water)
        add("water", [(-900, 6, 0.0), (900, 6, 0.0), (900, 1500, 0.0), (-900, 1500, 0.0)], [(0, 1, 2, 3)], WT, False, (0, 0, -0.03))
else:
    # のどの奥：暗い筒の内がわに、飲まれた町。まんなかに、糸の根が食いこむ所
    cam.lens = 24; cam.clip_end = 200
    co.location = (0, 0, 0.12); co.rotation_euler = (math.pi / 2 - 0.02, 0, 0)

    def wall(q, y):
        r = 1.55 + 0.09 * math.sin(y * 3.1 + 0.6 * math.sin(q * 2)) + 0.14 * mn.noise(Vector((math.cos(q) * 1.3, math.sin(q) * 1.3, y * 0.55))) + 0.05 * mn.noise(Vector((math.cos(q) * 4, math.sin(q) * 4, y * 2)))
        r *= 1 - 0.012 * y
        cx, cz = 0.05 * y * math.sin(y * 0.13), -0.012 * y * y * 0.3
        return cx + r * 1.32 * math.cos(q), cz + r * math.sin(q)
    nq, ny = 220, 300; V = []; Y = np.linspace(-1.2, 19, ny)
    for y in Y:
        for i in range(nq): x, z = wall(2 * math.pi * i / nq, y); V.append((x, y, z))
    F_ = [(i * nq + j, (i + 1) * nq + j, (i + 1) * nq + (j + 1) % nq, i * nq + (j + 1) % nq) for i in range(ny - 1) for j in range(nq)]

    def flesh(nt, p):
        n = tex(nt, 1.6, 8); r = ramp(nt, n.outputs[0], [(0.28, (0.06, 0.008, 0.034)), (0.55, (0.24, 0.024, 0.056)), (0.78, (0.42, 0.07, 0.085))])
        nt.links.new(r.outputs[0], p.inputs["Base Color"]); p.inputs["Roughness"].default_value = 0.24
        v = tex(nt, 3.2, 2, "ShaderNodeTexVoronoi"); b1 = bump(nt, p, v.outputs["Distance"], 0.22, 0.06); n2 = tex(nt, 6, 5); bump(nt, p, n2.outputs[0], 0.22, 0.03, b1)
    add("flesh", V, F_, new_mat("flesh", flesh))
    def flat(col, em=None, k=0):
        def g(nt, p):
            p.inputs["Base Color"].default_value = (*col, 1); p.inputs["Roughness"].default_value = 0.85
            if em: p.inputs["Emission Color"].default_value = (*em, 1); p.inputs["Emission Strength"].default_value = k
        return g
    WALL, ROOF, WIN = new_mat("wall", flat((0.3, 0.26, 0.24))), new_mat("roof", flat((0.16, 0.05, 0.04))), new_mat("win", flat((1, 0.6, 0.2), (1, 0.46, 0.15), 5))
    done = []
    for i in range(520):
        y = 2.0 + 15 * rng.uniform() ** 1.25; q = rng.normal(-math.pi / 2, 1.0)
        if abs(q + math.pi / 2) < 0.3 and y < 5.5: continue
        x, z = wall(q, y); s = rng.uniform(0.07, 0.125)
        if any((x - u) ** 2 + ((y - w) * 0.7) ** 2 + (z - k) ** 2 < (0.21) ** 2 for u, w, k in done): continue
        done.append((x, y, z))
        if len(done) > 190: break
        inx, inz = -math.cos(q), -math.sin(q); x += inx * s * 0.5; z += inz * s * 0.35
        h = s * rng.uniform(1.1, 1.7); rz = rng.uniform(-0.3, 0.3) + (0.35 if x < 0 else -0.35)
        add("h", *box(0, 0, 0, s * 1.3, s * 1.1, h), WALL, False, (x, y, z), (0, 0, rz))
        rf = [(-0.76 * s, -0.68 * s, 0), (0.76 * s, -0.68 * s, 0), (0.76 * s, 0.68 * s, 0), (-0.76 * s, 0.68 * s, 0), (-0.7 * s, 0, 0.55 * s), (0.7 * s, 0, 0.55 * s)]
        add("r", rf, [(0, 1, 5, 4), (2, 3, 4, 5), (0, 4, 3), (1, 2, 5)], ROOF, False, (x, y, z + h * 0.5), (0, 0, rz))
        if rng.uniform() < 0.85:
            w = []
            for wx in ((-0.3, 0.3) if s > 0.09 else (0,)): w.append(box(wx * s, -0.56 * s, h * 0.02, s * 0.3, s * 0.04, h * 0.34))
            add("w", *join(w), WIN, False, (x, y, z), (0, 0, rz))
    # 糸の根が食いこむ所：低く広い、しわ
    vv, ff = lathe([(1.15 * u if u else 0.01, 0.1 * (1 - u) ** 2 + 0.028 * math.sin(u * 26) * (1 - u)) for u in np.linspace(0, 1, 46)], 80)
    vv = [np.array(q) + np.array([0, 0, 0.05 * mn.noise(Vector((q[0] * 5, q[1] * 5, 1)))]) for q in vv]
    add("root", vv, ff, bpy.data.materials["flesh"], True, (0, 3.1, wall(-math.pi / 2, 3.1)[1] + 0.03))
    light("POINT", (0, 0.4, 1.0), (0.42, 0.55, 1.0), 9, 0.4)
    light("POINT", (0, 2.6, 0.6), (0.72, 0.86, 1.0), 13, 0.2)
    light("POINT", (0.1, 9.5, -0.2), (1.0, 0.36, 0.2), 15, 0.5)
    light("POINT", (0.3, 15, -0.6), (1.0, 0.34, 0.16), 30, 0.6)
    bg.inputs[1].default_value = 0.0
say("組んだ %.0f秒" % (time.time() - t0))
sc.render.filepath = os.path.join(OUT, NAME + ".png")
bpy.ops.render.render(write_still=True)
say("おわり %.0f秒" % (time.time() - t0)); LOG.close()
