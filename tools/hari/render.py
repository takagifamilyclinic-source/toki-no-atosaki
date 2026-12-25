# Blender の中で動く。 blender -b --factory-startup -P tools/hari/render.py -- 形の入れ物 出力先 hami|nushi|nushi_w 幅 高さ 回数
#   <名>.png（色）と <名>_n.png（面の向き。ドット絵の中の線を引くのに使う）を書く
import math, os, sys
import bpy
import bmesh
import numpy as np
from mathutils import Vector

a = sys.argv[sys.argv.index("--") + 1:]
SRC, OUT, WHO, W, H, SPP = a[0], a[1], a[2], int(a[3]), int(a[4]), int(a[5])
ART = a[6] if len(a) > 6 else None
nushi = WHO.startswith("nushi")

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = "CYCLES"
cy = sc.cycles
cy.device = "CPU"
cy.samples = SPP
cy.use_denoising = True
cy.max_bounces = 10
cy.transmission_bounces = 8
cy.transparent_max_bounces = 10
cy.caustics_reflective = cy.caustics_refractive = False
sc.render.threads_mode = "FIXED"
sc.render.threads = 4
sc.render.resolution_x, sc.render.resolution_y = W, H
sc.render.film_transparent = True
sc.render.image_settings.file_format = "PNG"
sc.render.image_settings.color_mode = "RGBA"
sc.view_settings.view_transform = "Standard"

# まわりの空：上は青、水平線は明るく、下は暗い。硝子と、ぬれた肌に映る
sc.world = bpy.data.worlds.new("w")
sc.world.use_nodes = True
nt = sc.world.node_tree
bg = next(n for n in nt.nodes if n.type == "BACKGROUND")
co, sep, rp = nt.nodes.new("ShaderNodeTexCoord"), nt.nodes.new("ShaderNodeSeparateXYZ"), nt.nodes.new("ShaderNodeValToRGB")
nt.links.new(co.outputs["Generated"], sep.inputs[0])
mp = nt.nodes.new("ShaderNodeMapRange")
mp.inputs[1].default_value, mp.inputs[2].default_value = -1, 1
nt.links.new(sep.outputs[2], mp.inputs[0])
nt.links.new(mp.outputs[0], rp.inputs[0])
stops = [(0.0, (0.02, 0.03, 0.06)), (0.46, (0.06, 0.1, 0.16)), (0.52, (0.86, 0.92, 0.95)), (0.62, (0.34, 0.56, 0.78)), (1.0, (0.07, 0.16, 0.36))]
e = rp.color_ramp.elements
while len(e) < len(stops):
    e.new(0.5)
for i, (p, c) in enumerate(stops):
    e[i].position, e[i].color = p, (*c, 1)
nt.links.new(rp.outputs[0], bg.inputs[0])
bg.inputs[1].default_value = 0.62


def mat(name, build):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree
    build(n, next(q for q in n.nodes if q.type == "BSDF_PRINCIPLED"))
    return m


def tex(n, kind, scale, detail=6):
    q = n.nodes.new("ShaderNodeTexNoise" if kind == "noise" else "ShaderNodeTexVoronoi")
    q.inputs["Scale"].default_value = scale
    if kind == "noise":
        q.inputs["Detail"].default_value = detail
    c = n.nodes.new("ShaderNodeTexCoord")
    n.links.new(c.outputs["Object"], q.inputs["Vector"])
    return q


def ramp(n, src, stops):
    r = n.nodes.new("ShaderNodeValToRGB")
    e = r.color_ramp.elements
    while len(e) < len(stops):
        e.new(0.5)
    for i, (pos, col) in enumerate(stops):
        e[i].position, e[i].color = pos, (*col, 1)
    n.links.new(src, r.inputs[0])
    return r


def mix(n, fac, c0, c1):
    m = n.nodes.new("ShaderNodeMix")
    m.data_type = "RGBA"
    cols = [i for i in m.inputs if i.type == "RGBA"]
    n.links.new(fac, m.inputs[0])
    n.links.new(c0, cols[0])
    n.links.new(c1, cols[1])
    return next(o for o in m.outputs if o.type == "RGBA")


def skin(n, p):
    # ぬれた、青ねずみ色の肌。腹と足さきは明るい
    if nushi:
        c = [(0.3, (0.018, 0.028, 0.05)), (0.52, (0.055, 0.085, 0.13)), (0.74, (0.13, 0.18, 0.23))]
        belly = (0.27, 0.27, 0.27)
        z0, z1 = 0.1, 0.75
    else:
        c = [(0.3, (0.05, 0.1, 0.15)), (0.52, (0.11, 0.2, 0.28)), (0.74, (0.2, 0.32, 0.4))]
        belly = (0.5, 0.56, 0.54)
        z0, z1 = 0.18, 0.62
    r1 = ramp(n, tex(n, "noise", 2.0, 7).outputs[0], c)
    geo = n.nodes.new("ShaderNodeNewGeometry")
    s = n.nodes.new("ShaderNodeSeparateXYZ")
    n.links.new(geo.outputs["Position"], s.inputs[0])
    mr = n.nodes.new("ShaderNodeMapRange")
    mr.inputs[1].default_value, mr.inputs[2].default_value = z1, z0
    n.links.new(s.outputs[2], mr.inputs[0])
    low = n.nodes.new("ShaderNodeRGB")
    low.outputs[0].default_value = (*belly, 1)
    base = mix(n, mr.outputs[0], r1.outputs[0], low.outputs[0])
    inn = n.nodes.new("ShaderNodeAttribute")
    inn.attribute_name = "inner"
    r2 = ramp(n, tex(n, "noise", 5, 5).outputs[0], [(0.3, (0.12, 0.012, 0.03)), (0.7, (0.4, 0.06, 0.09))])
    n.links.new(mix(n, inn.outputs["Fac"], base, r2.outputs[0]), p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = 0.3
    b1, b2 = n.nodes.new("ShaderNodeBump"), n.nodes.new("ShaderNodeBump")
    b1.inputs["Strength"].default_value, b1.inputs["Distance"].default_value = 0.6, 0.05
    b2.inputs["Strength"].default_value, b2.inputs["Distance"].default_value = 0.45, 0.03
    n.links.new(tex(n, "voronoi", 7).outputs["Distance"], b1.inputs["Height"])
    n.links.new(tex(n, "noise", 13, 6).outputs[0], b2.inputs["Height"])
    n.links.new(b1.outputs[0], b2.inputs["Normal"])
    n.links.new(b2.outputs[0], p.inputs["Normal"])


def plain(col, rough=0.5, emit=None, power=0.0):
    def f(n, p):
        p.inputs["Base Color"].default_value = (*col, 1)
        p.inputs["Roughness"].default_value = rough
        if emit:
            p.inputs["Emission Color"].default_value = (*emit, 1)
            p.inputs["Emission Strength"].default_value = power
    return f


def glass(ior, tint, glow):
    def f(n, p):
        p.inputs["Base Color"].default_value = (*tint, 1)
        p.inputs["Roughness"].default_value = 0.03
        p.inputs["IOR"].default_value = ior
        p.inputs["Transmission Weight"].default_value = 0.94
        # ふちほど白く光る（硝子の切り口）
        lw = n.nodes.new("ShaderNodeLayerWeight")
        lw.inputs[0].default_value = 0.32
        r = ramp(n, lw.outputs["Facing"], [(0.0, (0.04, 0.1, 0.14)), (0.55, (0.1, 0.24, 0.32)), (1.0, (0.72, 0.92, 1.0))])
        n.links.new(r.outputs[0], p.inputs["Emission Color"])
        p.inputs["Emission Strength"].default_value = glow
    return f


M_SKIN = mat("skin", skin)
M_TOOTH = mat("tooth", plain((0.82, 0.78, 0.66), 0.35))
M_BARN = mat("barn", plain((0.42, 0.4, 0.36), 0.8))
M_HOLE = mat("hole", plain((0.03, 0.03, 0.04), 0.9))
M_GLASS = mat("glass", glass(1.12 if nushi else 1.28, (0.74, 0.92, 1.0), 0.5 if nushi else 0.42))
M_EYE = mat("eye", plain((0.5, 0.7, 0.6) if nushi else (0.8, 0.6, 0.2), 0.2, (0.42, 0.95, 0.82) if nushi else (1.0, 0.62, 0.12), 1.15 if nushi else 0.95))
M_PUPIL = mat("pupil", plain((0.01, 0.01, 0.02), 0.2))


def add(name, v, f, m, attr=None, smooth=True):
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(v))
    me.vertices.foreach_set("co", np.asarray(v, np.float32).ravel())
    me.loops.add(len(f) * 3)
    me.loops.foreach_set("vertex_index", np.asarray(f, np.int32).ravel())
    me.polygons.add(len(f))
    me.polygons.foreach_set("loop_start", np.arange(0, len(f) * 3, 3, dtype=np.int32))
    me.update(calc_edges=True)
    me.validate()
    me.polygons.foreach_set("use_smooth", np.full(len(me.polygons), smooth))
    if attr is not None:
        me.attributes.new("inner", "FLOAT", "POINT").data.foreach_set("value", attr)
    me.materials.append(m)
    o = bpy.data.objects.new(name, me)
    sc.collection.objects.link(o)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    return o


def hull(pts, m, bevel=0.0):
    bm = bmesh.new()
    for p in pts:
        bm.verts.new(p)
    bmesh.ops.convex_hull(bm, input=bm.verts)
    bmesh.ops.dissolve_limit(bm, angle_limit=0.02, verts=bm.verts, edges=bm.edges)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("h")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(m)
    o = bpy.data.objects.new("h", me)
    sc.collection.objects.link(o)
    if bevel:
        b = o.modifiers.new("b", "BEVEL")
        b.width, b.segments = bevel, 1
    return o


def light(loc, col, power, size, aim):
    l = bpy.data.lights.new("l", "AREA")
    l.color, l.energy, l.size = col, power, size
    o = bpy.data.objects.new("l", l)
    o.location = loc
    o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(o)


def ball(p, r, m):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=14, radius=r, location=p)
    o = bpy.context.object
    o.data.materials.append(m)
    bpy.ops.object.shade_smooth()
    return o


rng = np.random.default_rng(31)
AZ = math.radians(30 if nushi else 26)
EL = 0.1 if nushi else 0.14
view = Vector((-math.sin(AZ), -math.cos(AZ), 0))  # カメラのある向き
right = Vector((math.cos(AZ), -math.sin(AZ), 0))

d = np.load(os.path.join(SRC, "nushi.npz" if nushi else "hami.npz"))
add("body", d["v"], d["f"], M_SKIN, d["inner"])
add("teeth", d["tv"], d["tf"], M_TOOTH)
# ふじつぼ
for p, n in zip(d["bp"], d["bn"]):
    n = Vector(n).normalized()
    if n.dot(view) < -0.35:
        continue
    r = rng.uniform(0.035, 0.085) if nushi else rng.uniform(0.02, 0.042)
    q = n.to_track_quat("Z", "Y").to_euler()
    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=r, radius2=r * 0.55, depth=r * 1.1, location=Vector(p) + n * r * 0.4, rotation=q)
    bpy.context.object.data.materials.append(M_BARN)
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=r * 0.38, depth=0.008, location=Vector(p) + n * r * 0.96, rotation=q)
    bpy.context.object.data.materials.append(M_HOLE)

if nushi:
    for s in (-1, 1):
        ball((-1.4, s * 0.92, 1.55), 0.165, M_EYE)
    w = np.load(os.path.join(SRC, "nami_w.npz" if WHO.endswith("_w") else "nami.npz"))
    add("wave", w["v"], w["f"], M_GLASS)

    def inside(path, at, wide, flip=False):
        im = bpy.data.images.load(path)
        r = im.size[1] / im.size[0]
        me = bpy.data.meshes.new("i")
        k = -1 if flip else 1
        c = Vector(at)
        up = Vector((0, 0, 1))
        me.from_pydata([c - right * wide / 2 * k - up * wide * r / 2, c + right * wide / 2 * k - up * wide * r / 2, c + right * wide / 2 * k + up * wide * r / 2, c - right * wide / 2 * k + up * wide * r / 2], [], [(0, 1, 2, 3)])
        uv = me.uv_layers.new()
        for i, q in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
            uv.data[i].uv = q
        m = bpy.data.materials.new("i")
        m.use_nodes = True
        n = m.node_tree
        p = next(q for q in n.nodes if q.type == "BSDF_PRINCIPLED")
        t = n.nodes.new("ShaderNodeTexImage")
        t.image, t.interpolation = im, "Closest"
        n.links.new(t.outputs["Color"], p.inputs["Emission Color"])
        p.inputs["Emission Strength"].default_value = 0.95
        p.inputs["Base Color"].default_value = (0, 0, 0, 1)
        p.inputs["Roughness"].default_value = 1
        n.links.new(t.outputs["Alpha"], p.inputs["Alpha"])
        me.materials.append(m)
        o = bpy.data.objects.new("i", me)
        sc.collection.objects.link(o)

    inside(os.path.join(ART, "foe_arashidori.png"), (1.18, -0.5, 2.86), 0.95)
    inside(os.path.join(ART, "obj_fune.png"), (1.62, -0.55, 2.16), 0.86)
    light((-4.5, -5.5, 5.5), (1.0, 0.95, 0.88), 620, 3.0, (0, 0, 1.4))
    light((4.2, 3.6, 5.4), (0.5, 0.78, 1.0), 900, 2.6, (0.6, 0, 2.0))
    light((-1.0, -6.0, 0.4), (0.4, 0.6, 0.8), 130, 4.0, (0, 0, 1.0))
    AIM, SCALE = Vector((-0.08, 0, 2.02)), 6.9
else:
    for s in (-1, 1):
        ball((-1.12, s * 0.68, 1.11), 0.12, M_EYE)
        o = ball((-1.155, s * 0.79, 1.1), 0.05, M_PUPIL)
        o.scale = (0.42, 0.5, 1.9)
    # 背中に刺さった、割れた海のかけら
    for p, n in zip(d["sp"], d["sn"]):
        n = (Vector(n).normalized() * 0.55 + Vector((0.35, 0, 0.9))).normalized()
        n = (n + Vector(rng.uniform(-0.2, 0.2, 3))).normalized()
        k = 1 - 0.55 * abs(p[0] - 0.5) / 1.1
        h, w, t = rng.uniform(0.45, 1.05) * (0.5 + 0.75 * k), rng.uniform(0.12, 0.26), rng.uniform(0.035, 0.07)
        yaw = rng.uniform(-0.9, 0.9)
        u = (right * math.cos(yaw) + view * math.sin(yaw))
        u = (u - n * u.dot(n)).normalized()
        v = n.cross(u)
        b = Vector(p) - n * 0.12
        tip = rng.uniform(-0.7, 0.7)
        pts = []
        for z in (-t, t):
            pts += [b - u * w * 0.7 + v * z, b + u * w * 0.7 + v * z, b + n * h * rng.uniform(0.5, 0.75) + u * w + v * z, b + n * h * rng.uniform(0.45, 0.8) - u * w + v * z]
            pts += [b + n * h + u * w * tip + v * z * 0.5, b + n * h * 0.93 + u * w * (tip + 0.25) + v * z * 0.5]
        hull(pts, M_GLASS, 0.012)
    light((-3.4, -4.4, 4.2), (1.0, 0.95, 0.88), 330, 2.4, (0, 0, 0.8))
    light((3.2, 3.0, 4.0), (0.5, 0.78, 1.0), 420, 2.0, (0.4, 0, 1.2))
    light((-1.0, -5.0, 0.3), (0.4, 0.6, 0.8), 60, 3.0, (0, 0, 0.7))
    AIM, SCALE = Vector((0.28, 0, 1.12)), 4.9

cam = bpy.data.cameras.new("c")
cam.type = "ORTHO"
cam.ortho_scale = SCALE
co = bpy.data.objects.new("c", cam)
co.location = AIM + (view + Vector((0, 0, EL))) * 12
co.rotation_euler = (AIM - co.location).to_track_quat("-Z", "Y").to_euler()
sc.collection.objects.link(co)
sc.camera = co

sc.render.filepath = os.path.join(OUT, WHO + ".png")
bpy.ops.render.render(write_still=True)

# 面の向き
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
cy.samples = 8
cy.use_denoising = False
sc.view_settings.view_transform = "Raw"
sc.render.filepath = os.path.join(OUT, WHO + "_n.png")
bpy.ops.render.render(write_still=True)
