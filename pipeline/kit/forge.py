"""Builds the nine halls in 3D from prep.json and the stone kit, saves halls.blend. Renders nothing.
Blender -b --factory-startup -P forge.py      One unit is one square. Game (x, z) is Blender (x, -z). Up is z."""

import bpy, json, math, random, os, numpy as np
from mathutils import Vector, Matrix
from math import sin, cos, pi, tau

HERE = os.path.dirname(os.path.abspath(__file__))
O = HERE + "/"
KIT = os.path.join(HERE, "pieces/")
PG = os.path.join(HERE, "stone/")
D = json.load(open(O + "prep.json"))
CELL = json.load(open(PG + "cells.json"))
R = random.Random(11)
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
SC = bpy.context.scene
COL = {}
for n in ("stone", "props", "gears", "lights"):
    COL[n] = bpy.data.collections.new(n)
    SC.collection.children.link(COL[n])

# ---------- the nine halls: stone colour of walls, floor, trim, light of the heart ----------
HALLS = ["ivory", "moon", "scarlet", "stars", "sun", "crown", "garden", "serpent", "forge"]
WALLC = dict(
    ivory=(2.1, 2.2, 2.3),
    moon=(1.35, 1.45, 1.6),
    scarlet=(1.15, 0.82, 0.80),
    stars=(1.35, 1.32, 1.28),
    sun=(2.5, 1.65, 0.75),
    crown=(1.15, 1.35, 1.10),
    garden=(1.7, 1.5, 1.2),
    serpent=(1.1, 1.3, 0.68),
    forge=(0.95, 0.72, 0.62),
)
FLOORC = dict(
    ivory=(1.6, 1.75, 1.9),
    moon=(1.0, 1.15, 1.35),
    scarlet=(1.15, 0.85, 0.85),
    stars=(1.12, 1.12, 1.15),
    sun=(1.95, 1.35, 0.75),
    crown=(1.0, 1.2, 1.0),
    garden=(1.4, 1.3, 1.15),
    serpent=(0.95, 1.2, 0.72),
    forge=(1.0, 0.78, 0.70),
)
GLOW = dict(
    ivory=(0.30, 0.75, 1),
    moon=(0.45, 0.70, 1),
    scarlet=(1, 0.04, 0.10),
    stars=(0.08, 0.62, 1),
    sun=(1, 0.55, 0.10),
    crown=(0.06, 1, 0.62),
    garden=(1, 0.52, 0.58),
    serpent=(0.10, 1, 0.48),
    forge=(1, 0.22, 0.02),
)


def hall(x, z):
    row = 0 if z < 0 else 1 if z < 18 else 2
    a, b = ((23.7, 40.3), (23.7, 40.3), (22.7, 41.3))[row]
    return HALLS[row * 3 + (0 if x < a else 1 if x <= b else 2)]


# ---------- materials ----------
def nodes(n):
    m = bpy.data.materials.new(n)
    m.use_nodes = True
    t = m.node_tree
    return m, t, t.nodes["Principled BSDF"]


def tint(t, src, dst, grain=0.25):
    """colour of the object times the picture, with a slow stain over it"""
    i = t.nodes.new("ShaderNodeObjectInfo")
    g = t.nodes.new("ShaderNodeNewGeometry")
    n = t.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 0.55
    n.inputs["Detail"].default_value = 5
    t.links.new(g.outputs["Position"], n.inputs["Vector"])
    r = t.nodes.new("ShaderNodeMapRange")
    r.inputs["From Min"].default_value = 0.3
    r.inputs["From Max"].default_value = 0.7
    r.inputs["To Min"].default_value = 1 - grain
    r.inputs["To Max"].default_value = 1 + grain
    t.links.new(n.outputs["Fac"], r.inputs["Value"])
    a = t.nodes.new("ShaderNodeMix")
    a.data_type = "RGBA"
    a.blend_type = "MULTIPLY"
    a.inputs[0].default_value = 1
    a.clamp_result = False
    t.links.new(src, a.inputs[6])
    t.links.new(i.outputs["Color"], a.inputs[7])
    b = t.nodes.new("ShaderNodeVectorMath")
    b.operation = "SCALE"
    t.links.new(a.outputs[2], b.inputs[0])
    t.links.new(r.outputs["Result"], b.inputs["Scale"])
    t.links.new(b.outputs[0], dst)


def flat(n, c, rough=0.7, metal=0, bump=0.25, scale=9, e=None, power=0):
    m, t, b = nodes(n)
    b.inputs["Base Color"].default_value = (*c, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if e:
        b.inputs["Emission Color"].default_value = (*e, 1)
        b.inputs["Emission Strength"].default_value = power
    g = t.nodes.new("ShaderNodeNewGeometry")
    z = t.nodes.new("ShaderNodeTexNoise")
    z.inputs["Scale"].default_value = scale
    z.inputs["Detail"].default_value = 7
    t.links.new(g.outputs["Position"], z.inputs["Vector"])
    u = t.nodes.new("ShaderNodeBump")
    u.inputs["Strength"].default_value = bump
    u.inputs["Distance"].default_value = 0.06
    t.links.new(z.outputs["Fac"], u.inputs["Height"])
    t.links.new(u.outputs[0], b.inputs["Normal"])
    r = t.nodes.new("ShaderNodeValToRGB")
    r.color_ramp.elements[0].position = 0.3
    r.color_ramp.elements[1].position = 0.72
    r.color_ramp.elements[0].color = (*[v * 0.45 for v in c], 1)
    r.color_ramp.elements[1].color = (*[min(1, v * 1.35) for v in c], 1)
    t.links.new(z.outputs["Fac"], r.inputs[0])
    t.links.new(r.outputs[0], b.inputs["Base Color"])
    return m


def page(n, i, mapping="UV", scale=1, rough=0.75, bump=1.0):
    """one of the painted stone sheets, colour and relief; mapping UV or laid flat over the world"""
    m, t, b = nodes(n)
    b.inputs["Roughness"].default_value = rough
    c = t.nodes.new("ShaderNodeTexImage")
    c.image = bpy.data.images.load(f"{PG}{i:02d}-col.png", check_existing=True)
    c.image.alpha_mode = "CHANNEL_PACKED"
    k = t.nodes.new("ShaderNodeTexImage")
    k.image = bpy.data.images.load(f"{PG}{i:02d}-nrm.png", check_existing=True)
    k.image.colorspace_settings.name = "Non-Color"
    if mapping == "UV":
        src = t.nodes.new("ShaderNodeTexCoord").outputs["UV"]
    else:
        g = t.nodes.new("ShaderNodeNewGeometry")
        v = t.nodes.new("ShaderNodeVectorMath")
        v.operation = "SCALE"
        v.inputs["Scale"].default_value = scale
        t.links.new(g.outputs["Position"], v.inputs[0])
        src = v.outputs[0]
        for q in (c, k):
            q.projection = "BOX"
            q.projection_blend = 0.3
    t.links.new(src, c.inputs["Vector"])
    t.links.new(src, k.inputs["Vector"])
    u = t.nodes.new("ShaderNodeBump")
    u.inputs["Strength"].default_value = bump
    u.inputs["Distance"].default_value = 0.05
    t.links.new(c.outputs["Alpha"], u.inputs["Height"])
    t.links.new(u.outputs[0], b.inputs["Normal"])
    tint(t, c.outputs["Color"], b.inputs["Base Color"])
    return m


def rough(n, ro, k=1):
    """plain cut stone: grain, pits and hairline cracks, coloured by the object"""
    m, t, b = nodes(n)
    b.inputs["Roughness"].default_value = ro
    g = t.nodes.new("ShaderNodeNewGeometry").outputs["Position"]
    a = t.nodes.new("ShaderNodeTexNoise")
    a.inputs["Scale"].default_value = 5 * k
    a.inputs["Detail"].default_value = 10
    a.inputs["Roughness"].default_value = 0.68
    v = t.nodes.new("ShaderNodeTexVoronoi")
    v.feature = "DISTANCE_TO_EDGE"
    v.inputs["Scale"].default_value = 1.7 * k
    w = t.nodes.new("ShaderNodeVectorMath")
    w.operation = "MULTIPLY_ADD"
    w.inputs[1].default_value = (0.35, 0.35, 0.35)
    t.links.new(a.outputs["Color"], w.inputs[0])
    t.links.new(g, w.inputs[2])
    t.links.new(g, a.inputs["Vector"])
    t.links.new(w.outputs[0], v.inputs["Vector"])
    c = t.nodes.new("ShaderNodeMapRange")
    c.inputs["From Max"].default_value = 0.035
    t.links.new(v.outputs["Distance"], c.inputs["Value"])
    h = t.nodes.new("ShaderNodeMath")
    h.operation = "MULTIPLY"
    t.links.new(a.outputs["Fac"], h.inputs[0])
    t.links.new(c.outputs["Result"], h.inputs[1])
    u = t.nodes.new("ShaderNodeBump")
    u.inputs["Strength"].default_value = 0.6
    u.inputs["Distance"].default_value = 0.06
    t.links.new(h.outputs[0], u.inputs["Height"])
    t.links.new(u.outputs[0], b.inputs["Normal"])
    q = t.nodes.new("ShaderNodeValToRGB")
    q.color_ramp.elements[0].position = 0.12
    q.color_ramp.elements[1].position = 0.68
    q.color_ramp.elements[0].color = (0.035, 0.035, 0.036, 1)
    q.color_ramp.elements[1].color = (0.30, 0.29, 0.28, 1)
    t.links.new(h.outputs[0], q.inputs[0])
    tint(t, q.outputs[0], b.inputs["Base Color"])
    return m


M = dict(
    rock=page("rock", 6, "BOX", 0.22, 0.9),
    bark=page("bark", 7, "BOX", 0.45, 0.85),
    moss=page("moss", 8, "BOX", 0.3, 0.95),
    slab=rough("slab", 0.7),
    carved=rough("carved", 0.58, 1.4),
    wood=flat("wood", (0.13, 0.065, 0.03), 0.65, 0, 0.5, 14),
    darkwood=flat("darkwood", (0.05, 0.028, 0.018), 0.6, 0, 0.5, 14),
    iron=flat("iron", (0.06, 0.06, 0.065), 0.42, 0.8, 0.3, 16),
    gold=flat("gold", (0.72, 0.42, 0.12), 0.32, 1, 0.3, 12),
    bronze=flat("bronze", (0.36, 0.20, 0.09), 0.40, 1, 0.4, 12),
    silver=flat("silver", (0.62, 0.66, 0.72), 0.3, 1, 0.2, 12),
    bone=flat("bone", (0.50, 0.43, 0.32), 0.55, 0, 0.5, 10),
    white=flat("white", (0.36, 0.42, 0.50), 0.45, 0, 0.8, 7),
    ice=flat("ice", (0.25, 0.60, 0.85), 0.12, 0, 0.3, 5, (0.15, 0.55, 1), 0.35),
    snow=flat("snow", (0.75, 0.84, 0.95), 0.8, 0, 0.5, 7),
    red=flat("red", (0.22, 0.012, 0.022), 0.9, 0, 0.35, 22),
    blue=flat("blue", (0.02, 0.05, 0.17), 0.9, 0, 0.35, 22),
    green=flat("green", (0.02, 0.09, 0.06), 0.9, 0, 0.35, 22),
    fur=flat("fur", (0.34, 0.28, 0.22), 1, 0, 1, 20),
    paper=flat("paper", (0.58, 0.46, 0.27), 0.9, 0, 0.2, 9),
    leaf=flat("leaf", (0.05, 0.13, 0.025), 0.7, 0, 0.6, 9),
    pink=flat("pink", (0.82, 0.30, 0.40), 0.8, 0, 1, 11),
    herb=flat("herb", (0.24, 0.16, 0.30), 0.9, 0, 0.8, 14),
    scale=flat("scale", (0.06, 0.26, 0.17), 0.35, 0.3, 1, 13),
    teal=flat("teal", (0.012, 0.05, 0.065), 0.4, 0, 0.2, 5),
    dark=flat("dark", (0.006, 0.006, 0.008), 1),
    glass=flat("glass", (0.45, 0.006, 0.02), 0.12, 0, 0.2, 6, (1, 0.015, 0.035), 0.28),
    moonlit=None,
    water=flat("water", (0.01, 0.10, 0.15), 0.08, 0, 0.35, 2.2, (0.02, 0.45, 0.65), 0.30),
    jade=flat("jade", (0.005, 0.11, 0.075), 0.08, 0, 0.35, 2.4, (0.01, 0.55, 0.33), 0.30),
    koi=flat("koi", (0.008, 0.07, 0.11), 0.08, 0, 0.3, 2.4, (0.02, 0.35, 0.5), 0.22),
    lava=flat("lava", (0.02, 0.004, 0.002), 0.8, 0, 0.7, 2.6, (1, 0.13, 0.008), 0.95),
)
for n, c, p in (
    ("g_ice", (0.25, 0.7, 1), 1.5),
    ("g_moon", (0.2, 0.7, 1), 2.6),
    ("g_sun", (1, 0.42, 0.03), 1.8),
    ("g_jade", (0.05, 0.9, 0.45), 2),
    ("g_red", (1, 0.02, 0.05), 2.4),
    ("g_violet", (0.42, 0.10, 1), 1.6),
    ("g_lamp", (1, 0.52, 0.15), 3),
    ("g_fire", (1, 0.25, 0.03), 5),
    ("g_blue", (0.05, 0.5, 1), 2.6),
):
    M[n] = flat(n, c, 0.5, 0, 0, 5, c, p)


def moonmat():
    m, t, b = nodes("moonlit")
    c = t.nodes.new("ShaderNodeTexImage")
    c.image = bpy.data.images.load(PG + "10-col.png")
    t.links.new(t.nodes.new("ShaderNodeTexCoord").outputs["UV"], c.inputs["Vector"])
    t.links.new(c.outputs["Color"], b.inputs["Base Color"])
    t.links.new(c.outputs["Color"], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = 0.35
    return m


M["moonlit"] = moonmat()


# ---------- pieces ----------
def link(o, col, c=(1, 1, 1)):
    COL[col].objects.link(o)
    o.color = (*c, 1)
    return o


def mesh(n, v, f, m, col="props", c=(1, 1, 1), bevel=0, smooth=False, uv=None):
    d = bpy.data.meshes.new(n)
    d.from_pydata([(a, -b, h) for a, h, b in v], [], [tuple(reversed(q)) for q in f])
    d.update()
    d.materials.append(M[m])
    o = link(bpy.data.objects.new(n, d), col, c)
    if smooth:
        d.polygons.foreach_set("use_smooth", [True] * len(d.polygons))
    if uv:
        l = d.uv_layers.new()
        [setattr(l.data[i], "uv", uv[d.loops[i].vertex_index]) for i in range(len(d.loops))]
    if bevel:
        b = o.modifiers.new("b", "BEVEL")
        b.width = bevel
        b.segments = 2
        b.limit_method = "ANGLE"
    return o


def prism(p, h0, h1, m, col="props", c=(1, 1, 1), bevel=0.02, n="prism"):
    """outline in the game's x and z, clockwise or not, lifted from h0 to h1"""
    a = sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p)))
    p = p if a > 0 else p[::-1]
    k = len(p)
    return mesh(
        n,
        [(x, h, z) for h in (h0, h1) for x, z in p],
        [tuple(range(k - 1, -1, -1)), tuple(range(k, 2 * k))][::-1]
        + [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)],
        m,
        col,
        c,
        bevel,
    )


def box(x, z, sx, sz, h0, h1, m, a=0, col="props", c=(1, 1, 1), bevel=0.02):
    return prism(
        [
            (x + u * cos(a) - v * sin(a), z + u * sin(a) + v * cos(a))
            for u, v in ((-sx / 2, -sz / 2), (sx / 2, -sz / 2), (sx / 2, sz / 2), (-sx / 2, sz / 2))
        ],
        h0,
        h1,
        m,
        col,
        c,
        bevel,
    )


def disc(x, z, r, h0, h1, m, col="props", c=(1, 1, 1), n=72, bevel=0.02):
    return prism([(x + r * cos(tau * i / n), z + r * sin(tau * i / n)) for i in range(n)], h0, h1, m, col, c, bevel)


def ring(x, z, r0, r1, h0, h1, m, col="props", c=(1, 1, 1), parts=1, gap=0.012, a0=0, span=tau, bevel=0.02):
    """a ring in as many stones as asked"""
    for j in range(parts):
        b0, b1 = a0 + span * j / parts, a0 + span * (j + 1) / parts
        g = gap if parts > 1 else 0
        k = max(3, round((b1 - b0) / tau * 96))
        A = [b0 + (b1 - b0) * i / k for i in range(k + 1)]
        if parts == 1 and span == tau:
            N = 96
            v = [
                (x + r * cos(tau * i / N), h, z + r * sin(tau * i / N))
                for r, h in ((r0, h0), (r1, h0), (r1, h1), (r0, h1))
                for i in range(N)
            ]
            f = [
                (q * N + i, q * N + (i + 1) % N, ((q + 1) % 4) * N + (i + 1) % N, ((q + 1) % 4) * N + i)
                for q in range(4)
                for i in range(N)
            ]
            mesh("ring", v, [tuple(reversed(t)) for t in f], m, col, c, bevel)
        else:
            prism(
                [
                    (
                        x + r1 * cos(a + (g / r1 if i == 0 else -g / r1 if i == k else 0)),
                        z + r1 * sin(a + (g / r1 if i == 0 else -g / r1 if i == k else 0)),
                    )
                    for i, a in enumerate(A)
                ]
                + [
                    (
                        x + r0 * cos(a + (g / r0 if i == k else -g / r0 if i == 0 else 0) * -1),
                        z + r0 * sin(a + (g / r0 if i == k else -g / r0 if i == 0 else 0) * -1),
                    )
                    for i, a in reversed(list(enumerate(A)))
                ],
                h0,
                h1,
                m,
                col,
                c,
                bevel,
                "arc",
            )


def tube(p, r, m, col="props", c=(1, 1, 1), sides=5):
    """a smooth pipe through points (x, height, z), radius at each point"""
    q = bpy.data.curves.new("tube", "CURVE")
    q.dimensions = "3D"
    q.bevel_depth = 1
    q.bevel_resolution = sides
    q.resolution_u = 8
    q.use_fill_caps = True
    s = q.splines.new("NURBS")
    s.points.add(len(p) - 1)
    s.use_endpoint_u = True
    s.order_u = min(4, len(p))
    r = r if hasattr(r, "__len__") else [r] * len(p)
    for a, b, k in zip(s.points, p, r):
        a.co = (b[0], -b[2], b[1], 1)
        a.radius = k
    q.materials.append(M[m])
    return link(bpy.data.objects.new("tube", q), col, c)


def ball(x, h, z, r, m, s=(1, 1, 1), a=0, col="props", c=(1, 1, 1), sub=3, rough=0):
    import bmesh

    b = bmesh.new()
    bmesh.ops.create_icosphere(b, subdivisions=sub, radius=r)
    if rough:
        for v in b.verts:
            v.co *= 1 + R.uniform(-rough, rough)
    d = bpy.data.meshes.new("ball")
    b.to_mesh(d)
    b.free()
    d.materials.append(M[m])
    if not rough:
        d.polygons.foreach_set("use_smooth", [True] * len(d.polygons))
    o = link(bpy.data.objects.new("ball", d), col, c)
    o.location = (x, -z, h)
    o.scale = (s[0], s[2], s[1])
    o.rotation_euler = (0, 0, -a)
    return o


def cone(p, q, r, m, col="props", c=(1, 1, 1), n=6, r1=0.004):
    a, b = Vector((p[0], -p[2], p[1])), Vector((q[0], -q[2], q[1]))
    w = (b - a).normalized()
    u = w.orthogonal().normalized()
    v = w.cross(u)
    P = [a + (u * cos(tau * i / n) + v * sin(tau * i / n)) * r for i in range(n)] + [
        b + (u * cos(tau * i / n) + v * sin(tau * i / n)) * r1 for i in range(n)
    ]
    d = bpy.data.meshes.new("cone")
    d.from_pydata(
        P,
        [],
        [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
        + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)],
    )
    d.materials.append(M[m])
    return link(bpy.data.objects.new("cone", d), col, c)


# ---------- the kit: sculpted stones and objects, placed by copies ----------
class Pieces(dict):
    """a piece is read from its file the first time a map asks for it"""

    def __missing__(self, n):
        with bpy.data.libraries.load(KIT + n + ".blend") as (a, b):
            b.objects = [n]
        d = b.objects[0].data
        self[n] = (d, tuple(b.objects[0].dimensions))
        t = d.materials[0].node_tree
        p = next(q for q in t.nodes if q.type == "BSDF_PRINCIPLED")
        s = p.inputs["Base Color"].links[0].from_socket if p.inputs["Base Color"].links else None
        if s:
            tint(t, s, p.inputs["Base Color"])
            if "cloth" in d.attributes:  # only the cloth takes the colour asked for: the wood keeps its own
                m = next(q for q in t.nodes if q.type == "MIX" and q.blend_type == "MULTIPLY")
                k = t.nodes.new("ShaderNodeAttribute")
                k.attribute_name = "cloth"
                t.links.new(k.outputs["Fac"], m.inputs[0])
        return self[n]


SRC = Pieces()


def put(n, x, z, sx, sz, sh, h=0, a=0, c=(1, 1, 1), col="stone", tip=0):
    """sx, sz, sh: the size wanted, in squares, before turning"""
    d, q = SRC[n]
    o = link(bpy.data.objects.new(n, d), col, c)
    o.location = (x, -z, h)
    o.scale = (sx / q[0], sz / q[1], sh / q[2])
    o.rotation_euler = (tip, 0, -a)
    return o


def vary(c, k=0.12):
    b = 1 + R.uniform(-k, k)
    return tuple(v * b * (1 + R.uniform(-0.03, 0.03)) for v in c)


# ---------- floor: one worn stone for each square ----------
FL = ["flagstone", "flagstone-2", "flagstone-3", "flagstone-4"]
for c in D["cells"]:
    k = hall(c["x"] + 0.5, c["z"] + 0.5)
    t = vary(FLOORC[k], 0.17)
    dip = R.uniform(-0.018, 0.012)
    if c["whole"]:
        put(R.choice(FL), c["x"] + 0.5, c["z"] + 0.5, 0.985, 0.985, 0.20, -0.19 + dip, R.randrange(4) * pi / 2, t)
    else:
        prism(c["p"], -0.2, dip, "slab", "stone", tuple(v * 0.42 for v in t), 0.025)
disc(32, 9, 60, -1.6, -1.5, "dark", "stone", n=8)

# ---------- walls: three courses and a cap ----------
WH = 1.24
TH = 0.5
WS = ["wallstone", "wallstone-2", "wallstone-3"]


def run(a, b):
    a, b = Vector(a), Vector(b)
    L = (b - a).length
    w = (b - a) / L
    an = math.atan2(w.y, w.x)
    n = Vector((-w.y, w.x))
    mid = (a + b) / 2
    k = hall(*(mid + n * 0))
    col = WALLC[k]
    L0 = L - 0.5
    if L0 < 0.12:
        return
    for q in range(4):
        cap = q == 3
        h0 = q * 0.345
        th = TH + (0.05 if cap else R.uniform(-0.02, 0.01))
        m = max(1, round(L0 / 0.98))
        edge = [0] + [(i + (0.5 if q % 2 else 0)) / m for i in range(1 - (q % 2), m)] + [1] if m > 1 else [0, 1]
        for u, v in zip(edge, edge[1:]):
            if (v - u) * L0 < 0.05:
                continue
            p = a + w * (0.25 + (u + v) / 2 * L0)
            put(
                R.choice(WS),
                p.x,
                p.y,
                (v - u) * L0 - 0.012,
                th,
                0.355 if not cap else 0.22,
                h0,
                an + R.choice((0, pi)),
                vary(col),
            )


for a, b in D["runs"]:
    run(a, b)
for x, z, an, deg in D["posts"]:
    k = hall(x, z)
    s = 0.58
    put("post", x, z, s, s, WH + 0.06, 0, an + pi / 4 * 0 + R.randrange(4) * pi / 2, vary(WALLC[k], 0.06))


def along(k, step, f):
    """walks every wall top of a hall and calls f(x, z, angle)"""
    for a, b in D["runs"]:
        L = math.dist(a, b)
        an = math.atan2(b[1] - a[1], b[0] - a[0])
        if hall((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) != k:
            continue
        for i in range(int(L / step)):
            t = (i + 0.5) / max(1, int(L / step))
            f(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, an)


# each hall dresses its walls in its own way
along(
    "ivory",
    0.33,
    lambda x, z, a: R.random() < 0.7
    and ball(
        x + R.uniform(-0.12, 0.12),
        WH - 0.02,
        z + R.uniform(-0.12, 0.12),
        R.uniform(0.09, 0.2),
        "snow",
        (1.3, 0.35, 1),
        a,
        "stone",
        sub=2,
        rough=0.07,
    ),
)
along("sun", 1.0, lambda x, z, a: box(x, z, 0.93, 0.10, WH + 0.0, WH + 0.035, "gold", a, "stone", bevel=0.012))
along("moon", 1.0, lambda x, z, a: box(x, z, 0.90, 0.05, WH + 0.0, WH + 0.025, "silver", a, "stone", bevel=0.01))
along("forge", 1.9, lambda x, z, a: box(x, z, 0.55, 0.60, WH - 0.02, WH + 0.05, "bronze", a, "stone", bevel=0.02))
along(
    "scarlet",
    2.0,
    lambda x, z, a: box(
        x, z, 0.26, 0.26, WH - 0.02, WH + 0.13, "carved", a + pi / 4, "stone", (0.55, 0.3, 0.33), bevel=0.04
    ),
)


def vine(x, z, a, m="leaf"):
    if R.random() < 0.62:
        for _ in range(9):
            ball(
                x + R.gauss(0, 0.27),
                WH - 0.03 + R.uniform(0, 0.07),
                z + R.gauss(0, 0.2),
                R.uniform(0.04, 0.10),
                m,
                (1, 0.5, 1),
                R.random() * 6,
                "stone",
                sub=1,
                rough=0.2,
            )


along("serpent", 0.9, vine)
along("garden", 1.3, vine)
along("crown", 2.4, vine)
along("garden", 2.7, lambda x, z, a: vine(x, z, a, "pink"))

# ---------- rock outside ----------
m_, s_, w_, h_ = D["rock"]
Hh = np.load(O + "rock.npy")
X, Z = np.meshgrid(np.linspace(-m_, 64 + m_, w_), np.linspace(-18 - m_, 36 + m_, h_))
v = np.stack([X, -Z, Hh], -1).reshape(-1, 3)
i = np.arange(w_ * h_).reshape(h_, w_)
f = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
d = bpy.data.meshes.new("rock")
d.vertices.add(len(v))
d.vertices.foreach_set("co", v.ravel())
d.loops.add(f.size)
d.loops.foreach_set("vertex_index", f.ravel())
d.polygons.add(len(f))
d.polygons.foreach_set("loop_start", np.arange(0, f.size, 4))
d.polygons.foreach_set("use_smooth", np.ones(len(f), bool))
d.update()
d.materials.append(M["rock"])
link(bpy.data.objects.new("rock", d), "stone", (0.62, 0.68, 0.80))


# ---------- lights: one group for the torches, one for the hearts of the halls, one for the cold air ----------
def lamp(x, h, z, p, c, r=0.12, g="fire"):
    p = p * (2.2 if g == "heart" else 1)
    d = bpy.data.lights.new("lamp", "POINT")
    d.energy = p
    d.color = c
    d.shadow_soft_size = r
    o = link(bpy.data.objects.new("lamp", d), "lights")
    o.location = (x, -z, h)
    o.lightgroup = g
    return o


def heart(o):
    o.lightgroup = "heart"
    return o


for x, z in D["fires"]:
    k = hall(x, z)
    put("brazier", x, z, 0.62, 0.62, 0.34, 0, R.random() * 6, (0.8, 0.7, 0.6), "props")
    heart(ball(x, 0.31, z, 0.15, "g_fire", (1, 0.5, 1), sub=2, rough=0.12)).lightgroup = "fire"
    lamp(x, 0.85, z, 95, (1, 0.50, 0.20), 0.13)

# ---------- columns ----------
OBE = {
    (27.5, 5.5),
    (36.5, 5.5),
    (27.5, 12.5),
    (36.5, 12.5),
    (27.5, -12.5),
    (36.5, -12.5),
    (27.5, -5.5),
    (36.5, -5.5),
    (37, 24),
    (37, 30),
    (27, 24),
    (27, 30),
}
for x, z in D["columns"]:
    k = hall(x, z)
    c = tuple(v * 1.1 for v in WALLC[k])
    if (x, z) in OBE:
        disc(x, z, 0.60, 0, 0.16, "carved", "stone", c, 8, 0.03)
        disc(x, z, 0.50, 0.16, 0.30, "carved", "stone", c, 8, 0.03)
        put("column", x, z, 0.74, 0.74, 0.62, 0.28, 0, c)
        trim = dict(sun="gold", moon="silver", serpent="bronze")[k]
        ring(x, z, 0.26, 0.40, 0.88, 0.97, trim, "stone")
        g = dict(sun="g_sun", moon="g_moon", serpent="g_jade")[k]
        heart(ball(x, 1.06, z, 0.22, g, sub=3))
        lamp(x, 1.5, z, 16, GLOW[k], 0.15, "heart")
    else:
        put("column", x, z, 1.16, 1.16, 1.30, 0, R.random() * 6, c)

exec(open(os.path.join(HERE, "props.py")).read())

# ---------- cold air from above, faint and slanted ----------
w = bpy.data.worlds.new("w")
SC.world = w
w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.42, 0.50, 0.62, 1)
w.node_tree.nodes["Background"].inputs[1].default_value = 0.30
w.lightgroup = "air"
s = bpy.data.lights.new("moon", "SUN")
s.energy = 0.75
s.color = (0.74, 0.84, 1)
s.angle = 0.12
o = link(bpy.data.objects.new("moon", s), "lights")
o.rotation_euler = (math.radians(38), math.radians(-24), 0)
o.lightgroup = "air"
V = SC.view_layers[0]
for g in ("fire", "heart", "air"):
    V.lightgroups.add(name=g)
bpy.ops.wm.save_as_mainfile(filepath=O + "halls.blend", compress=False)
print("FORGED", len(bpy.data.objects), "objects")
