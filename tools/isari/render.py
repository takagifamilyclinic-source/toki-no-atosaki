# Blender の中で動く。 blender -b --factory-startup -P render.py -- 形の入れ物 出力先 番号,番号 幅 高さ 回数
import bpy, sys, math, os, time
import numpy as np
from mathutils import Vector

a = sys.argv[sys.argv.index("--") + 1:]
SRC, OUT, NUMS, W, H, SPP = a[0], a[1], [int(v) for v in a[2].split(",")], int(a[3]), int(a[4]), int(a[5])
LOG = open(os.path.join(OUT, "log_%s.txt" % a[2].replace(",", "_")), "w", buffering=1)
def say(*x): LOG.write(" ".join(str(v) for v in x) + "\n")
t0 = time.time()

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = "CYCLES"
cy = sc.cycles
cy.device = "CPU"
cy.samples = SPP
cy.use_denoising = True
cy.use_adaptive_sampling = True
cy.max_bounces = 5
cy.diffuse_bounces = 2
cy.glossy_bounces = 3
sc.render.threads_mode = "FIXED"
sc.render.threads = 3
sc.render.resolution_x, sc.render.resolution_y = W, H
sc.render.film_transparent = True
sc.render.image_settings.file_format = "PNG"
sc.render.image_settings.color_mode = "RGBA"
sc.view_settings.view_transform = "Standard"
sc.world = bpy.data.worlds.new("w")
sc.world.use_nodes = True
bg = next(n for n in sc.world.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs[0].default_value = (0.05, 0.08, 0.14, 1)
bg.inputs[1].default_value = 0.35


def mat(name, build):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    p = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    build(nt, p)
    return m


def tex(nt, kind, scale, detail=6):
    n = nt.nodes.new("ShaderNodeTexNoise" if kind == "noise" else "ShaderNodeTexVoronoi")
    n.inputs["Scale"].default_value = scale
    if kind == "noise": n.inputs["Detail"].default_value = detail
    co = nt.nodes.new("ShaderNodeTexCoord")
    nt.links.new(co.outputs["Object"], n.inputs["Vector"])
    return n


def ramp(nt, src, stops):
    r = nt.nodes.new("ShaderNodeValToRGB")
    e = r.color_ramp.elements
    while len(e) < len(stops): e.new(0.5)
    for i, (pos, col) in enumerate(stops):
        e[i].position = pos
        e[i].color = (*col, 1)
    nt.links.new(src, r.inputs[0])
    return r


def skin(nt, p):
    n1 = tex(nt, "noise", 2.2, 8)
    r1 = ramp(nt, n1.outputs[0], [(0.3, (0.012, 0.014, 0.03)), (0.52, (0.04, 0.045, 0.085)), (0.72, (0.095, 0.09, 0.13))])
    inn = nt.nodes.new("ShaderNodeAttribute"); inn.attribute_name = "inner"
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"
    cols = [i for i in mix.inputs if i.type == "RGBA"]
    nt.links.new(inn.outputs["Fac"], mix.inputs[0])
    nt.links.new(r1.outputs[0], cols[0])
    n2 = tex(nt, "noise", 5, 6)
    r2 = ramp(nt, n2.outputs[0], [(0.3, (0.05, 0.008, 0.018)), (0.7, (0.2, 0.04, 0.05))])
    nt.links.new(r2.outputs[0], cols[1])
    out = next(o for o in mix.outputs if o.type == "RGBA")
    nt.links.new(out, p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = 0.36
    # しわ・いぼ
    v = tex(nt, "voronoi", 9)
    n3 = tex(nt, "noise", 16, 8)
    b1 = nt.nodes.new("ShaderNodeBump"); b1.inputs["Strength"].default_value = 0.55; b1.inputs["Distance"].default_value = 0.05
    b2 = nt.nodes.new("ShaderNodeBump"); b2.inputs["Strength"].default_value = 0.5; b2.inputs["Distance"].default_value = 0.03
    nt.links.new(v.outputs["Distance"], b1.inputs["Height"])
    nt.links.new(n3.outputs[0], b2.inputs["Height"])
    nt.links.new(b1.outputs[0], b2.inputs["Normal"])
    nt.links.new(b2.outputs[0], p.inputs["Normal"])


def stone(nt, p):
    n = tex(nt, "noise", 7, 8)
    r = ramp(nt, n.outputs[0], [(0.28, (0.16, 0.14, 0.12)), (0.5, (0.5, 0.47, 0.4)), (0.75, (0.72, 0.69, 0.6))])
    nt.links.new(r.outputs[0], p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = 0.6
    b = nt.nodes.new("ShaderNodeBump"); b.inputs["Strength"].default_value = 0.7; b.inputs["Distance"].default_value = 0.03
    n2 = tex(nt, "noise", 22, 6)
    nt.links.new(n2.outputs[0], b.inputs["Height"]); nt.links.new(b.outputs[0], p.inputs["Normal"])


def plain(col, rough=0.5, emit=None, power=0):
    def f(nt, p):
        p.inputs["Base Color"].default_value = (*col, 1)
        p.inputs["Roughness"].default_value = rough
        if emit:
            p.inputs["Emission Color"].default_value = (*emit, 1)
            p.inputs["Emission Strength"].default_value = power
    return f


M_SKIN, M_STONE = mat("skin", skin), mat("stone", stone)
M_LINE = mat("line", plain((0.75, 0.78, 0.82), 0.4))
def blind(nt, p):
    n = tex(nt, "noise", 6, 5)
    r = ramp(nt, n.outputs[0], [(0.3, (0.16, 0.2, 0.2)), (0.7, (0.42, 0.47, 0.45))])
    nt.links.new(r.outputs[0], p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = 0.18


M_EYE = mat("eye", blind)
M_WALL = mat("wall", plain((0.09, 0.07, 0.065), 0.9))
M_WIN = mat("win", plain((1, 0.6, 0.25), 0.5, (1, 0.44, 0.13), 4.2))
M_ROOF = mat("roof", plain((0.05, 0.022, 0.02), 0.8))


def add(name, v, f, m, attr=None):
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(v)); me.vertices.foreach_set("co", np.asarray(v, np.float32).ravel())
    me.loops.add(len(f) * 3); me.loops.foreach_set("vertex_index", np.asarray(f, np.int32).ravel())
    me.polygons.add(len(f)); me.polygons.foreach_set("loop_start", np.arange(0, len(f) * 3, 3, dtype=np.int32))
    me.update(calc_edges=True)
    me.validate()
    me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
    if attr is not None:
        at = me.attributes.new("inner", "FLOAT", "POINT"); at.data.foreach_set("value", attr)
    me.materials.append(m)
    o = bpy.data.objects.new(name, me)
    sc.collection.objects.link(o)
    return o


def light(kind, loc, col, power, size=1.0, aim=(0, 0, 0)):
    l = bpy.data.lights.new("l", kind)
    l.color, l.energy = col, power
    if kind == "AREA": l.size = size
    else: l.shadow_soft_size = size
    o = bpy.data.objects.new("l", l)
    o.location = loc
    o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(o)
    return o


cam = bpy.data.cameras.new("c"); cam.lens = 58
co = bpy.data.objects.new("c", cam); sc.collection.objects.link(co); sc.camera = co
AZ, EL, R = math.radians(34), 0.07, 9.4
AIM = Vector((0.5, 0, -0.12))
co.location = AIM + Vector((-math.sin(AZ) * R, -math.cos(AZ) * R, EL * R))
co.rotation_euler = (AIM - co.location).to_track_quat("-Z", "Y").to_euler()

cool = [
    light("AREA", (4.5, 3.2, 4.6), (0.42, 0.62, 1.0), 900, 3.0, (0.3, 0, 0.3)),     # うしろ上からのふち
    light("AREA", (-3.4, 4.6, 1.6), (0.35, 0.55, 0.95), 260, 2.2, (0, 0, 0)),       # 向こう側のふち
    light("AREA", (-2.5, -6.5, -2.6), (0.3, 0.5, 0.75), 130, 4.0, (0.3, 0, -0.2)),   # 水の照り返し
]
deep = light("POINT", (1.5, 0, -0.1), (1.0, 0.5, 0.2), 14, 0.12)
warm = light("POINT", (-2.35, -0.55, 1.05), (1.0, 0.66, 0.3), 330, 0.16)

# のどの奥の、飲まれた町。いちばん開いた形の口の内がわから場所を選び、ほかの形では近い所へ寄せる
town = []
def pick_spots():
    d = np.load(os.path.join(SRC, "f7.npz"))
    v, inner = d["v"], d["inner"]
    f = d["f"]
    fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    vn = np.zeros_like(v)
    for k in range(3): np.add.at(vn, f[:, k], fn)
    vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-9
    eye = np.array(co.location) - v
    eye /= np.linalg.norm(eye, axis=1, keepdims=True)
    face = (vn * eye).sum(1)
    skin = inner < 0.1
    if np.mean((vn[skin] * (v[skin] - v[skin].mean(0))).sum(1)) < 0: face = -face  # 面の向きが裏返っていたら直す
    ok = np.where((inner > 0.45) & (v[:, 0] > -0.15) & (v[:, 0] < 1.5) & (face > 0.12) & (v[:, 2] < 0.12) & (v[:, 2] > -1.0))[0]
    g = np.random.default_rng(5)
    out = []
    for i in g.permutation(ok):
        if all(np.linalg.norm(v[i] - q) > 0.125 for q in out): out.append(v[i])
        if len(out) >= 60: break
    say("家の場所", len(ok), len(out))
    return np.array(out)


def build_town(d):
    v = d["v"][d["inner"] > 0.35]
    g = np.random.default_rng(9)
    for p in SPOTS:
        q = v[np.argmin(((v - p) ** 2).sum(1))]
        s = g.uniform(0.07, 0.115)
        far = np.clip((p[0] + 0.15) / 1.6, 0, 1)
        s *= 1.1 - 0.45 * far
        h = s * g.uniform(1.0, 1.7)
        rz = g.uniform(-0.25, 0.25) + AZ * 0.5
        base = Vector((q[0], q[1], q[2] + h * 0.35))
        bpy.ops.mesh.primitive_cube_add(size=1, location=base, rotation=(0, 0, rz)); b = bpy.context.object
        b.scale = (s, s * 1.25, h); b.data.materials.append(M_WALL); town.append(b)
        bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=s * 0.98, radius2=0.004, depth=s * 0.8, location=base + Vector((0, 0, h * 0.5 + s * 0.38)), rotation=(0, 0, rz + math.pi / 4)); c = bpy.context.object
        c.data.materials.append(M_ROOF); town.append(c)
        if g.uniform() < 0.86:
            for side in ((-0.51, g.uniform(-0.2, 0.2), 0), (g.uniform(-0.15, 0.15), -0.64, 1)):
                off = Vector((side[0] * s, side[1] * s, h * 0.05)); off.rotate(b.rotation_euler)
                bpy.ops.mesh.primitive_cube_add(size=1, location=base + off, rotation=(0, 0, rz)); w = bpy.context.object
                w.scale = ((0.05 * s, 0.4 * s, 0.42 * h) if side[2] == 0 else (0.36 * s, 0.05 * s, 0.42 * h)); w.data.materials.append(M_WIN); town.append(w)


SPOTS = pick_spots()
bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=0.17, location=(0.07, -0.9, 0.8)); eye = bpy.context.object
eye.data.materials.append(M_EYE); bpy.ops.object.shade_smooth()

made = []
for n in NUMS:
    d = np.load(os.path.join(SRC, "f%d.npz" % n))
    for o in made: bpy.data.objects.remove(o, do_unlink=True)
    made = [add("body", d["v"], d["f"], M_SKIN, d["inner"]), add("teeth", d["tv"], d["tf"], M_STONE)]
    for o in town: bpy.data.objects.remove(o, do_unlink=True)
    town.clear()
    build_town(d)
    # 古い釣り糸：頭にからむ
    v = d["v"]; k = np.random.default_rng(3)
    out = v[(d["inner"] < 0.1) & (v[:, 1] < 0.1)]
    for i in range(9):
        p, q = np.array([k.uniform(-0.9, 0.6), -0.7, k.uniform(0.3, 1.5)]), np.array([k.uniform(0.9, 2.9), -0.95, k.uniform(-1.3, 1.4)])
        cu = bpy.data.curves.new("s", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = 0.0045
        m = 40; pts = [[]]
        for j in range(m):
            t = j / (m - 1)
            c = p * (1 - t) + q * t + np.array([0, 0, -0.22 * math.sin(math.pi * t) * k.uniform(0.9, 1.1)])
            w = out[np.argmin(((out - c) ** 2 * np.array([1, 0.15, 1])).sum(1))]
            w = w + np.array([0, -0.02, 0.012])
            if pts[-1] and np.linalg.norm(w - pts[-1][-1]) > 0.2: pts.append([])
            if not pts[-1] or np.linalg.norm(w - pts[-1][-1]) > 0.02: pts[-1].append(w)
        for ps in pts:
            if len(ps) < 5: continue
            sp = cu.splines.new("POLY"); sp.points.add(len(ps) - 1)
            for j, w in enumerate(ps): sp.points[j].co = (*w, 1)
        cu.materials.append(M_LINE)
        o = bpy.data.objects.new("s", cu); sc.collection.objects.link(o); made.append(o)
    for name, on in (("a", True), ("b", False)) if len(a) < 7 else (("a", True),):
        for o in cool: o.hide_render = not on
        deep.hide_render = not on
        for o in town: o.hide_render = not on and o.data.materials[0] == M_WIN
        warm.hide_render = on
        bg.inputs[1].default_value = 0.35 if on else 0.0
        sc.render.filepath = os.path.join(OUT, "isa_%d%s.png" % (n, name))
        bpy.ops.render.render(write_still=True)
        say(n, name, "%.0f秒" % (time.time() - t0))
say("おわり")
LOG.close()
