# Blender の中で動く。終章の場所を描く。
#   blender -b --factory-startup -P place.py -- 出力先 名前(shimai_suna|shimai_suna_umi|それに _z を付けた物|nodo) 幅 高さ 回数
#   しまいの浜は、先に tools/shimai.py fuda、あとで tools/shimai.py kumu
import bpy, sys, math, os, time, json
import numpy as np
from mathutils import Vector, noise as mn

a = sys.argv[sys.argv.index("--") + 1:]
OUT, NAME, W, H, SPP = a[0], a[1], int(a[2]), int(a[3]), int(a[4])
LOG = open(os.path.join(OUT, "log_%s.txt" % NAME), "w", buffering=1)
def say(*x): LOG.write(" ".join(str(v) for v in x) + "\n")
t0 = time.time()
ZED = NAME.endswith("_z")  # 奥行きの絵
UMI = "_umi" in NAME
URA = "_ura" in NAME  # 物のうしろ：札を見えなくして、影と映りだけ残す（奥行きのずれで、物の横に見える所）

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = "CYCLES"
cy = sc.cycles
cy.device = "CPU"; cy.samples = SPP; cy.use_denoising = True; cy.use_adaptive_sampling = True
if sys.platform == "darwin":  # Mac は GPU（Metal）で描く
    pf = bpy.context.preferences.addons["cycles"].preferences; pf.compute_device_type = "METAL"; pf.get_devices()
    for q in pf.devices: q.use = q.type == "METAL"
    if any(q.use for q in pf.devices): cy.device = "GPU"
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
    # しまいの浜。砂・風紋・貝・影・水の映りをここで計算し、大きい物は tools/shimai.py の札（ゲームの絵を白くした切り抜き）を立てて砂に埋める
    sc.render.film_transparent = True
    F, CH = 1555.0, 3.25
    cam.lens = 35; cam.clip_end = 900
    co.location = (0, 0, CH); co.rotation_euler = (math.pi / 2, 0, 0)
    spot = lambda px, y: ((px - 800) * (F * CH / (y - 450)) / F, F * CH / (y - 450))
    FUDA = json.load(open(os.path.join(OUT, "shimai.json")))
    for c in FUDA: c["X"], c["Y"] = spot(c["x"], c["y"]); c["s"] = (c["y"] - 450) / CH  # s＝1単位が何点か

    def fade_node(nt):
        # 遠いほど、闇に沈む
        cd = nt.nodes.new("ShaderNodeCameraData")
        mr = nt.nodes.new("ShaderNodeMapRange")
        mr.inputs["From Min"].default_value = 26; mr.inputs["From Max"].default_value = 210
        mr.inputs["To Min"].default_value = 1.0; mr.inputs["To Max"].default_value = 0.13
        nt.links.new(cd.outputs["View Distance"], mr.inputs["Value"])
        return mr.outputs[0]

    def mul(nt, a, b):
        mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "MULTIPLY"; mx.inputs[0].default_value = 1
        c = [i for i in mx.inputs if i.type == "RGBA"]
        nt.links.new(a, c[0]); nt.links.new(b, c[1])
        return next(o for o in mx.outputs if o.type == "RGBA")

    def wave(nt, scale, dist, dscale, turn, seed):
        # 風紋。少し斜めに走らせ、むらで所どころ消す（まっすぐ横だと、水の波に見える）
        wv = nt.nodes.new("ShaderNodeTexWave"); wv.bands_direction = "Y"; wv.inputs["Scale"].default_value = scale
        wv.inputs["Distortion"].default_value = dist; wv.inputs["Detail"].default_value = 3; wv.inputs["Detail Scale"].default_value = dscale
        c = nt.nodes.new("ShaderNodeTexCoord"); mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Rotation"].default_value = (0, 0, turn)
        nt.links.new(c.outputs["Object"], mp.inputs["Vector"]); nt.links.new(mp.outputs[0], wv.inputs["Vector"])
        n = tex(nt, 0.13 + 0.03 * seed, 3)
        r = ramp(nt, n.outputs[0], [(0.42, (0.5, 0.5, 0.5)), (0.6, (1, 1, 1))])
        m = nt.nodes.new("ShaderNodeMath"); m.operation = "MULTIPLY"; nt.links.new(wv.outputs["Fac"], m.inputs[0]); nt.links.new(r.outputs[0], m.inputs[1]); return m

    def sand(nt, p):
        n = tex(nt, 0.32, 7); r = ramp(nt, n.outputs[0], [(0.32, (0.62, 0.64, 0.68)), (0.68, (0.86, 0.87, 0.89))])
        nt.links.new(mul(nt, r.outputs[0], fade_node(nt)), p.inputs["Base Color"]); p.inputs["Roughness"].default_value = 0.9
        n0 = tex(nt, 0.5, 4); b0 = bump(nt, p, n0.outputs[0], 0.5, 0.34)  # ゆるい起伏
        b1 = bump(nt, p, wave(nt, 0.21, 8, 1.3, 0.2, 1).outputs[0], 0.3, 0.17, b0)
        b2 = bump(nt, p, wave(nt, 0.56, 13, 0.9, 0.33, 2).outputs[0], 0.32, 0.075, b1)
        n2 = tex(nt, 16, 5); bump(nt, p, n2.outputs[0], 0.42, 0.035, b2)  # 砂の粒

    def plaster(nt, p):
        n = tex(nt, 3, 8); r = ramp(nt, n.outputs[0], [(0.3, (0.62, 0.65, 0.72)), (0.65, (0.92, 0.93, 0.95))])
        nt.links.new(mul(nt, r.outputs[0], fade_node(nt)), p.inputs["Base Color"]); p.inputs["Roughness"].default_value = 0.7

    SAND, PL = new_mat("sand", sand), new_mat("plaster", plaster)

    def ground(x, y):
        h = 0.75 * mn.noise(Vector((x * 0.045, y * 0.028, 1.7))) + 0.22 * mn.noise(Vector((x * 0.16, y * 0.1, 4.2)))
        near = min(1, max(0, (y - 25.5) / 16)); far = min(1, max(0, (y - 60) / 120))
        z = h * near * (1 + 1.6 * far)
        for c in FUDA:  # 根もとの吹きだまり
            wx = max(0.5, c["w"] * c["k"] / c["s"] * 0.6); wy = max(0.5, wx * 0.55)
            q = ((x - c["X"]) / wx) ** 2 + ((y - c["Y"] + 0.3 * wy) / wy) ** 2
            if q < 9: z += c["mori"] / c["s"] * math.exp(-q)
        if UMI: z -= 0.03 * max(0, y - 13.2 - 1.2 * mn.noise(Vector((x * 0.09, 3.3, 0))) - 0.7 * mn.noise(Vector((x * 0.32, 8.1, 0))))
        else:  # 右の奥は、海だった深い所へ落ちこむ
            u = max(0.0, x - 10.4 - (y - 29) * 0.27 - 1.3 * mn.noise(Vector((y * 0.11, 2.2, 7)))) * min(1, max(0, (y - 19) / 9))
            z -= min(900.0, 0.1 * u + 0.035 * u * u)
        return z
    xs = np.linspace(-1, 1, 420); ys = np.concatenate([np.linspace(8, 60, 260), np.geomspace(60.5, 700, 130)])
    V = [(x * (y * 0.62 + 6), y, ground(x * (y * 0.62 + 6), y)) for y in ys for x in xs]
    n = len(xs); Fa = [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(len(ys) - 1) for j in range(n - 1)]
    add("sand", V, Fa, SAND)

    def card(c):
        # 札を、カメラに向けて立てる。下の ume 点ぶんは砂の中
        m = bpy.data.materials.new("card"); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
        o = nt.nodes.new("ShaderNodeOutputMaterial"); im = nt.nodes.new("ShaderNodeTexImage"); im.extension = "CLIP"
        im.image = bpy.data.images.load(os.path.join(OUT, "fuda_%s.png" % c["n"]))
        em = nt.nodes.new("ShaderNodeEmission"); tr = nt.nodes.new("ShaderNodeBsdfTransparent"); mx = nt.nodes.new("ShaderNodeMixShader")
        em.inputs["Strength"].default_value = (c.get("ya", 1) ** 2.2) * (0.62 if UMI else 1)
        if ZED: em.inputs["Strength"].default_value = 1; nt.links.new(zed(nt), em.inputs["Color"])
        else: nt.links.new(mul(nt, im.outputs["Color"], fade_node(nt)), em.inputs["Color"])
        nt.links.new(im.outputs["Alpha"], mx.inputs[0]); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], o.inputs["Surface"])
        u = c["k"] / c["s"]; w, h, b = c["w"] * u / 2, c["h"] * u, c["ume"] * u
        me = bpy.data.meshes.new("card"); me.from_pydata([(-w, 0, -b), (w, 0, -b), (w, 0, h - b), (-w, 0, h - b)], [], [(0, 1, 2, 3)]); me.update()
        uv = me.uv_layers.new(name="uv")
        for l, q in zip(uv.data, ((0, 0), (1, 0), (1, 1), (0, 1))): l.uv = q
        me.materials.append(m); ob = bpy.data.objects.new("card_" + c["n"], me); sc.collection.objects.link(ob)
        ob.location = (c["X"], c["Y"], ground(c["X"], c["Y"])); ob.rotation_euler = (0, math.radians(c.get("kata", 0)), 0)
        ob.visible_diffuse = False  # 札の白さで、砂を照らさない
        if URA: ob.visible_camera = False

    def zed(nt):
        # 奥行き（地面で数えると、絵の下はしが1、水平線が0）
        cd = nt.nodes.new("ShaderNodeCameraData"); d = nt.nodes.new("ShaderNodeMath"); d.operation = "DIVIDE"; d.use_clamp = True
        d.inputs[0].default_value = F * CH / 450; nt.links.new(cd.outputs["View Z Depth"], d.inputs[1]); return d.outputs[0]
    for c in FUDA: card(c)
    # 貝。波打ちぎわだった線に多く、ほかはまばらに
    sh = lathe([(0.0, 0.16), (0.08, 0.15), (0.2, 0.06), (0.24, 0.0)], 14)
    me0 = add("shell", *sh, PL); me0.hide_render = True
    for i in range(430):
        if i < 170: x = rng.uniform(-13, 13); y = 14.9 + 1.7 * mn.noise(Vector((x * 0.17, 5.5, 0))) + rng.normal(0, 0.26)
        elif i < 270: x = rng.uniform(-22, 13); y = 24.6 + 3.2 * mn.noise(Vector((x * 0.11, 9.5, 0))) + rng.normal(0, 0.4)
        else: y = 8 + 40 * rng.uniform() ** 0.8; x = rng.uniform(-1, 1) * (y * 0.55)
        if min((abs(x - c["X"]) / (c["w"] * c["k"] / c["s"] * 0.5) + abs(y - c["Y"]) * 0.7) for c in FUDA) < 1: continue
        o = bpy.data.objects.new("s", me0.data); s = rng.uniform(0.2, 0.5) * (1 if rng.uniform() < 0.86 else 1.5); o.scale = (s, s * rng.uniform(0.7, 1), s)
        o.location = (x, y, ground(x, y) - 0.02); o.rotation_euler = (rng.uniform(-0.5, 0.5), rng.uniform(-0.5, 0.5), rng.uniform(0, 6)); sc.collection.objects.link(o)
    light("SUN", (-30, 6, 16), (0.9, 0.94, 1.0), 5.6 if not UMI else 2.4, aim=(0, 24, 0), angle=0.05)
    back = light("SUN", (30, 80, 9), (0.55, 0.7, 1.0), 0.45, aim=(0, 20, 0), angle=0.3)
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
    if ZED:  # 奥行きだけを、明るさで書き出す
        for m in bpy.data.materials:
            if m.name.startswith("card"): continue
            nt = m.node_tree; nt.nodes.clear(); o = nt.nodes.new("ShaderNodeOutputMaterial"); em = nt.nodes.new("ShaderNodeEmission")
            nt.links.new(zed(nt), em.inputs["Color"]); nt.links.new(em.outputs[0], o.inputs["Surface"])
        cy.samples = 1; cy.use_denoising = False; cy.use_adaptive_sampling = False; cy.pixel_filter_type = "BOX"
        sc.view_settings.view_transform = "Raw"; sc.render.image_settings.color_depth = "16"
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
