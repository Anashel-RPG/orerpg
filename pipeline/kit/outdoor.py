"""Shared pieces of the three open-air maps: trees, statues, roofs, bridges, water, lamps. Each map script runs this first.
One unit is one square. Game (x, z) is Blender (x, -z), up is z. Nothing is rendered here."""

import os

_H = os.path.dirname(os.path.abspath(__file__))
__file__ = os.path.join(_H, "forge.py")
exec(
    open(__file__).read().split("# ---------- floor: one worn")[0]
)  # stone kit, materials, box, disc, ring, tube, ball, cone, put
exec("from math import *\n" + "def lamp" + open(__file__).read().split("def lamp")[1].split("for x, z in D[")[0])
exec(open(os.path.join(_H, "props.py")).read().split("# 1 ---")[0])  # star, rug, shelf, table, rack, fern, coins
OUT = os.path.join(os.environ["ORRERY_WORK"], "")


# ---------- materials ----------
def isle(n, rough=0.85, lo=0.55, hi=1.35, coat=0):
    """each leaf, tile or plank takes the object's colour a little lighter or darker"""
    m, t, b = nodes(n)
    g = t.nodes.new("ShaderNodeNewGeometry")
    r = t.nodes.new("ShaderNodeMapRange")
    r.inputs["To Min"].default_value = lo
    r.inputs["To Max"].default_value = hi
    t.links.new(g.outputs["Random Per Island"], r.inputs["Value"])
    o = t.nodes.new("ShaderNodeObjectInfo")
    s = t.nodes.new("ShaderNodeVectorMath")
    s.operation = "SCALE"
    t.links.new(o.outputs["Color"], s.inputs[0])
    t.links.new(r.outputs["Result"], s.inputs["Scale"])
    z = t.nodes.new("ShaderNodeTexNoise")
    z.inputs["Scale"].default_value = 9
    z.inputs["Detail"].default_value = 6
    t.links.new(g.outputs["Position"], z.inputs["Vector"])
    q = t.nodes.new("ShaderNodeMapRange")
    q.inputs["From Min"].default_value = 0.3
    q.inputs["From Max"].default_value = 0.7
    q.inputs["To Min"].default_value = 0.7
    q.inputs["To Max"].default_value = 1.25
    t.links.new(z.outputs["Fac"], q.inputs["Value"])
    k = t.nodes.new("ShaderNodeVectorMath")
    k.operation = "SCALE"
    t.links.new(s.outputs[0], k.inputs[0])
    t.links.new(q.outputs["Result"], k.inputs["Scale"])
    t.links.new(k.outputs[0], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = coat
    u = t.nodes.new("ShaderNodeBump")
    u.inputs["Strength"].default_value = 0.35
    u.inputs["Distance"].default_value = 0.04
    t.links.new(z.outputs["Fac"], u.inputs["Height"])
    t.links.new(u.outputs[0], b.inputs["Normal"])
    return m


M["isle"] = isle("isle")
M["plank"] = isle("plank", 0.7, 0.6, 1.3)
M["cloth"] = isle("cloth", 0.95, 0.9, 1.1)
M["plaster"] = rough("plaster", 0.85, 0.6)


def snowrock():
    m, t, b = nodes("snowrock")
    src = M["rock"].node_tree.nodes
    c = t.nodes.new("ShaderNodeTexImage")
    k = next(q for q in src if q.type == "TEX_IMAGE" and "col" in q.image.name)
    c.image = k.image
    c.projection = "BOX"
    c.projection_blend = 0.3
    g = t.nodes.new("ShaderNodeNewGeometry")
    v = t.nodes.new("ShaderNodeVectorMath")
    v.operation = "SCALE"
    v.inputs["Scale"].default_value = 0.2
    t.links.new(g.outputs["Position"], v.inputs[0])
    t.links.new(v.outputs[0], c.inputs["Vector"])
    s = t.nodes.new("ShaderNodeSeparateXYZ")
    t.links.new(g.outputs["Normal"], s.inputs[0])
    n = t.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 1.3
    n.inputs["Detail"].default_value = 8
    t.links.new(g.outputs["Position"], n.inputs["Vector"])
    a = t.nodes.new("ShaderNodeMath")
    a.operation = "MULTIPLY_ADD"
    a.inputs[1].default_value = 0.8
    t.links.new(n.outputs["Fac"], a.inputs[0])
    t.links.new(s.outputs["Z"], a.inputs[2])
    r = t.nodes.new("ShaderNodeMapRange")
    r.inputs["From Min"].default_value = 1.12
    r.inputs["From Max"].default_value = 1.22
    t.links.new(a.outputs[0], r.inputs["Value"])
    x = t.nodes.new("ShaderNodeMix")
    x.data_type = "RGBA"
    x.inputs[7].default_value = (0.62, 0.72, 0.88, 1)
    t.links.new(r.outputs["Result"], x.inputs[0])
    t.links.new(c.outputs["Color"], x.inputs[6])
    t.links.new(x.outputs[2], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.9
    u = t.nodes.new("ShaderNodeBump")
    u.inputs["Strength"].default_value = 0.9
    u.inputs["Distance"].default_value = 0.12
    t.links.new(c.outputs["Color"], u.inputs["Height"])
    t.links.new(u.outputs[0], b.inputs["Normal"])
    return m


M["snowrock"] = snowrock()


def liquid(n, c, e, p, scale=1.6, bump=0.5):
    M[n] = flat(n, c, 0.08, 0, bump, scale, e, p)
    M[n].pass_index = 1
    return n


for n, c, p in (("g_teal", (0.02, 0.75, 0.70), 2.0), ("g_warm", (1, 0.50, 0.13), 2.4), ("g_white", (0.8, 0.9, 1), 2)):
    M[n] = flat(n, c, 0.5, 0, 0, 5, c, p)


# ---------- meshes made in one go ----------
def raw(n, V, F, m, smooth=False):
    V = np.asarray(V, "f4").reshape(-1, 3)
    F = np.asarray(F, "i4")
    d = bpy.data.meshes.new(n)
    d.vertices.add(len(V))
    d.vertices.foreach_set("co", np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1).ravel())
    k = F.shape[1]
    d.loops.add(F.size)
    d.loops.foreach_set("vertex_index", F[:, ::-1].ravel())
    d.polygons.add(len(F))
    d.polygons.foreach_set("loop_start", np.arange(0, F.size, k))
    smooth and d.polygons.foreach_set("use_smooth", np.ones(len(F), bool))
    d.update()
    d.materials.append(M[m])
    return d


def inst(d, x, z, s=1, a=0, c=(1, 1, 1), h=0, col="props"):
    o = link(bpy.data.objects.new(d.name, d), col, c)
    o.location = (x, -z, h)
    s = s if hasattr(s, "__len__") else (s, s, s)
    o.scale = (s[0], s[2], s[1])
    o.rotation_euler = (0, 0, -a)
    return o


G = np.random.default_rng(5)


def leaves(n, P, N, size, m="isle", long=1.6):
    """little folded leaves at points P (x, height, z), facing N"""
    P = np.asarray(P, "f4")
    N = np.asarray(N, "f4") + G.normal(0, 0.45, (len(P), 3))
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-6
    A = np.cross(N, G.normal(0, 1, (len(P), 3)))
    A /= np.linalg.norm(A, axis=1, keepdims=True) + 1e-6
    B = np.cross(N, A)
    s = size * G.uniform(0.6, 1.35, (len(P), 1))
    V = np.stack([P - A * s * long, P - B * s + N * s * 0.3, P + A * s * long, P + B * s + N * s * 0.3], 1)
    return raw(n, V, np.arange(4 * len(P)).reshape(-1, 4), m)


def blobs(balls, n, flat=1.0):
    """points on a heap of balls (x, h, z, r), seen side only"""
    P, N = [], []
    w = np.array([b[3] ** 2 for b in balls])
    for b, k in zip(balls, (n * w / w.sum()).astype(int)):
        q = G.normal(0, 1, (k, 3))
        q[:, 1] = np.abs(q[:, 1]) - 0.25
        q /= np.linalg.norm(q, axis=1, keepdims=True)
        P.append(np.array(b[:3]) + q * b[3] * G.uniform(0.72, 1.05, (k, 1)) * (1, flat, 1))
        N.append(q)
    return np.concatenate(P), np.concatenate(N)


def crown(i, r=1, h=1.2, k=9):
    t = G.uniform(0, tau, k)
    q = r * 0.62 * np.sqrt(G.uniform(0.1, 1, k))
    return [(0, h + 0.15 * r, 0, r * 0.62)] + [
        (a * cos(b), h - 0.28 * a, a * sin(b), r * G.uniform(0.30, 0.46)) for a, b in zip(q, t)
    ]


TREE = [leaves("tree", *blobs(crown(i), 5200, 0.8), 0.036) for i in range(4)]
BUSH = [leaves("bush", *blobs(crown(i, 1, 0.38, 7), 1500, 0.6), 0.062) for i in range(4)]


def _cyp(i):
    n = 3000
    u = G.uniform(0, 1, n) ** 0.8
    t = G.uniform(0, tau, n)
    r = 0.34 * np.sin(np.pi * np.clip(0.16 + 0.84 * u, 0, 1)) ** 0.7 * (1 + 0.16 * np.sin(5 * t + i))
    return leaves(
        "cypress",
        np.stack([r * np.cos(t), 0.1 + 2.3 * u, r * np.sin(t)], 1),
        np.stack([np.cos(t), 0.9 + 0 * t, np.sin(t)], 1),
        0.042,
    )


CYP = [_cyp(i) for i in range(3)]


def _reed(i):
    n = 90
    t = G.uniform(0, tau, n)
    s = G.uniform(0.25, 1, n)
    w = 0.02
    b = G.normal(0, 0.16, (n, 2))
    e = b + np.stack([np.cos(t), np.sin(t)], 1) * s[:, None] * 0.5
    o = np.stack([-np.sin(t), np.cos(t)], 1) * w
    V = np.stack(
        [
            np.stack([b[:, 0] - o[:, 0], 0 * t, b[:, 1] - o[:, 1]], 1),
            np.stack([b[:, 0] + o[:, 0], 0 * t, b[:, 1] + o[:, 1]], 1),
            np.stack([(b + e)[:, 0] / 2 + o[:, 0], 0.55 * s, (b + e)[:, 1] / 2 + o[:, 1]], 1),
            np.stack([e[:, 0], 0.45 * s, e[:, 1]], 1),
        ],
        1,
    )
    return raw("reed", V, np.arange(4 * n).reshape(-1, 4), "isle")


REED = [_reed(i) for i in range(3)]


def _strands(n, k, r, top, drop):
    P = []
    for _ in range(n):
        t = R.random() * tau
        q = r * R.random() ** 0.6
        h = top - 0.5 * (q / r) ** 2
        L = drop * R.uniform(0.5, 1)
        j = np.linspace(0, 1, k)
        P.append(
            np.stack(
                [
                    (q + 0.28 * j) * cos(t) + G.normal(0, 0.015, k),
                    h - L * j**1.5,
                    (q + 0.28 * j) * sin(t) + G.normal(0, 0.015, k),
                ],
                1,
            )
        )
    P = np.concatenate(P)
    return P, np.tile((0, 1, 0.2), (len(P), 1))


WILLOW = [leaves("willow", *_strands(420, 16, 1, 1.5, 1.1), 0.024, long=2.6) for _ in range(2)]
BLOOM = [leaves("bloom", *_strands(260, 10, 1, 0.55, 0.35), 0.045, long=1.1) for _ in range(3)]
_g = G.bit_generator.state  # the draws after this point stay what they were: the maps keep their plan


def _posy(i):
    """little heads of flowers dotted over the top of a bush, never a ring around it"""
    P, N = [], []
    g = np.random.default_rng(40 + i)
    for k in range(17):
        t = 2.4 * k + g.uniform(-0.4, 0.4)
        q = 0.95 * ((k + 0.5) / 17) ** 0.5
        n = np.array((q * cos(t), 1.1 - 0.6 * q, q * sin(t)))
        c = np.array((q * cos(t), 0.30 + 0.62 * (1 - q * q) ** 0.5, q * sin(t)))
        u = g.normal(0, 1, (26, 3))
        u /= np.linalg.norm(u, axis=1, keepdims=True)
        u[:, 1] = np.abs(u[:, 1])
        P.append(c + u * g.uniform(0.07, 0.115) * (1, 0.8, 1))
        N.append(u + n)
    return leaves("posy", np.concatenate(P), np.concatenate(N), 0.040, long=1.05)


BLOOM = [_posy(i) for i in range(3)]
G.bit_generator.state = _g


def tree(x, z, r=1.3, c=(0.035, 0.07, 0.025), h=0):
    tube([(x, h, z), (x + 0.05, h + 0.8 * r, z)], 0.13 * r, "bark")
    inst(R.choice(TREE), x, z, r, R.random() * 6, vary(c, 0.2), h, "stone")


def bush(x, z, r=0.6, c=(0.035, 0.075, 0.025), h=0):
    inst(R.choice(BUSH), x, z, (r, r * R.uniform(0.8, 1.1), r), R.random() * 6, vary(c, 0.2), h, "stone")


def flowers(x, z, r, c, h=0):
    bush(x, z, r, h=h)
    inst(R.choice(BLOOM), x, z, (r * 0.95, r, r * 0.95), R.random() * 6, vary(c, 0.1), h + 0.12 * r, "stone")


def cypress(x, z, s=1, c=(0.022, 0.045, 0.025)):
    inst(
        R.choice(CYP),
        x,
        z,
        (s * R.uniform(0.9, 1.15), s * R.uniform(0.85, 1.1), s),
        R.random() * 6,
        vary(c, 0.2),
        0,
        "stone",
    )


def reeds(x, z, s=1, c=(0.10, 0.11, 0.04), h=-0.3):
    inst(R.choice(REED), x, z, s, R.random() * 6, vary(c, 0.2), h)


def willow(x, z, r=1.6, c=(0.09, 0.11, 0.035)):
    root([(x, 0, z), (x + 0.1, 0.9, z - 0.1), (x, 1.6, z)], 0.2, 0.1)
    inst(R.choice(WILLOW), x, z, (r, 1.35, r), R.random() * 6, vary(c), 0, "stone")


def root(p, r0, r1, m="bark", c=(1, 1, 1)):
    n = len(p)
    return tube(p, [r0 + (r1 - r0) * i / (n - 1) for i in range(n)], m, sides=5, c=c)


def scatter(n, f, g):
    """n tries over the map: g(x, z) where f(x, z)"""
    for _ in range(n):
        x, z = R.uniform(-2, 66), R.uniform(-2, 56)
        if f(x, z):
            g(x, z)


# ---------- regions and ground ----------
def inside(S, x, z, g=0):
    for s in S:
        if s[0] == "r" and s[1] - g <= x <= s[3] + g and s[2] - g <= z <= s[4] + g:
            return True
        if s[0] == "c" and hypot(x - s[1], z - s[2]) <= s[3] + g:
            return True
        if s[0] == "l":
            for (a, b), (c, d) in zip(s[1], s[1][1:]):
                L = (c - a) ** 2 + (d - b) ** 2
                t = min(1, max(0, ((x - a) * (c - a) + (z - b) * (d - b)) / L))
                if hypot(x - a - (c - a) * t, z - b - (d - b) * t) <= s[2] + g:
                    return True
    return False


def along_line(p, X, Z):
    """distance to a broken line, for whole grids"""
    D = np.full(X.shape, 1e9, "f4")
    for (a, b), (c, d) in zip(p, p[1:]):
        t = np.clip(((X - a) * (c - a) + (Z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2), 0, 1)
        D = np.minimum(D, np.hypot(X - a - (c - a) * t, Z - b - (d - b) * t))
    return D


def cloudy(X, Z, s, seed=0):
    q = np.random.default_rng(seed)
    o = 0
    for i in range(5):
        f = s * 2**i
        a = q.uniform(0, tau, 6)
        p = q.uniform(0, tau, 6)
        o = o + sum(np.sin(f * (X * np.cos(u) + Z * np.sin(u)) + v) for u, v in zip(a, p)) / 6 / 1.7**i
    return o


def ground(f, m, c, step=0.1, margin=3):
    X, Z = np.meshgrid(np.arange(-margin, 64 + margin + 0.01, step), np.arange(-margin, 54 + margin + 0.01, step))
    Y = f(X, Z)
    h, w = X.shape
    i = np.arange(h * w).reshape(h, w)
    d = raw(
        "ground",
        np.stack([X, Y, Z], -1).reshape(-1, 3),
        np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4),
        m,
        True,
    )
    return link(bpy.data.objects.new("ground", d), "stone", c)


FLG = ["flagstone", "flagstone-2", "flagstone-3", "flagstone-4"]


def pave(S, c, holes=(), k=0.15, h=0):
    for x in range(-2, 66):
        for z in range(-2, 56):
            if inside(S, x + 0.5, z + 0.5) and not inside(holes, x + 0.5, z + 0.5):
                put(
                    R.choice(FLG),
                    x + 0.5,
                    z + 0.5,
                    0.985,
                    0.985,
                    0.20,
                    -0.19 + h + R.uniform(-0.018, 0.012),
                    R.randrange(4) * pi / 2,
                    vary(c, k),
                )


def _cob(i):
    V, F = [], []
    n = 4
    for a in range(n):
        for b in range(n):
            x, z = (a + 0.5) / n - 0.5 + R.uniform(-0.03, 0.03), (b + 0.5) / n - 0.5 + R.uniform(-0.03, 0.03)
            r = 0.5 / n * R.uniform(0.86, 1.02)
            h = R.uniform(-0.02, 0.02)
            k = 7
            t0 = R.random()
            q = len(V)
            V += [
                (x + r * cos(tau * (j + t0) / k) * R.uniform(0.9, 1.1), h - 0.12, z + r * sin(tau * (j + t0) / k))
                for j in range(k)
            ]
            V += [(x + r * 0.8 * cos(tau * (j + t0) / k), h, z + r * 0.8 * sin(tau * (j + t0) / k)) for j in range(k)]
            V.append((x, h + 0.02, z))
            for j in range(k):
                e = (j + 1) % k
                F += [(q + j, q + e, q + k + e), (q + j, q + k + e, q + k + j), (q + k + j, q + k + e, q + 2 * k)]
    return raw("cobble", V, F, "isle", True)


COB = [_cob(i) for i in range(5)]


def cobble(S, c, holes=(), h=0):
    for x in range(-2, 66):
        for z in range(-2, 56):
            if inside(S, x + 0.5, z + 0.5) and not inside(holes, x + 0.5, z + 0.5):
                inst(
                    R.choice(COB),
                    x + 0.5,
                    z + 0.5,
                    (0.97, 1, 0.97),
                    R.randrange(4) * pi / 2,
                    vary(c),
                    h - 0.01,
                    "stone",
                )


# ---------- walls, stairs, bridges ----------
WST = ["wallstone", "wallstone-2", "wallstone-3"]


def wall(pts, h=0.9, th=0.5, c=(1.2, 1.2, 1.25), cap=True, m=None, ruin=0, base=0):
    for a, b in zip(pts, pts[1:]):
        a, b = Vector(a), Vector(b)
        L = (b - a).length
        w = (b - a) / L
        an = atan2(w.y, w.x)
        n = max(1, round((h - 0.16 * cap) / 0.34))
        q = (h - 0.16 * cap) / n
        for j in range(n):
            k = max(1, round(L / 0.95))
            e = [0] + [(i + (0.5 if j % 2 else 0)) / k for i in range(1 - (j % 2), k)] + [1] if k > 1 else [0, 1]
            for u, v in zip(e, e[1:]):
                if (v - u) * L < 0.06 or (ruin and R.random() < ruin * j / n):
                    continue
                p = a + w * (u + v) / 2 * L
                put(
                    R.choice(WST),
                    p.x,
                    p.y,
                    (v - u) * L - 0.012,
                    th * R.uniform(0.96, 1.03),
                    q + 0.01,
                    base + j * q,
                    an + R.choice((0, pi)),
                    vary(c),
                )
        if cap and not ruin:
            k = max(1, round(L / 1.1))
            for i in range(k):
                p = a + w * (i + 0.5) / k * L
                put(
                    R.choice(WST),
                    p.x,
                    p.y,
                    L / k - 0.012,
                    th + 0.12,
                    0.19,
                    base + h - 0.18,
                    an + R.choice((0, pi)),
                    vary(tuple(1.12 * v for v in c)),
                )


def pier(x, z, h=1.1, s=0.7, c=(1.25, 1.25, 1.3), top="flat", base=0):
    put("post", x, z, s, s, h, base, R.randrange(4) * pi / 2, vary(c, 0.06))
    box(x, z, s + 0.14, s + 0.14, base + h - 0.06, base + h + 0.06, "carved", 0, "stone", c, 0.03)
    if top == "ball":
        ball(x, base + h + 0.22, z, 0.2, "carved", c=c)


def rail(pts, c=(1.5, 1.45, 1.3), h=0.62, base=0, step=0.27, ends=True, hf=None):
    """a balustrade; hf gives the height of the floor under it"""
    for a, b in zip(pts, pts[1:]):
        L = dist2(a, b)
        an = atan2(b[1] - a[1], b[0] - a[0])
        n = max(2, round(L / step))
        f = hf or (lambda x, z: base)
        k = max(1, round(L / 0.9))
        for i in range(n):
            t = (i + 0.5) / n
            x, z = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
            y = f(x, z)
            inst(BAL, x, z, (1, h - 0.16, 1), 0, vary(c), y + 0.06, "stone")
        for i in range(k):
            t0, t1 = i / k, (i + 1) / k
            p = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for t in (t0, t1)]
            y = [f(*q) for q in p]
            for w_, e0, e1 in ((0.24, 0, 0.08), (0.27, h - 0.11, h)):
                slabs(p, y, w_, e0, e1, c)


def dist2(a, b):
    return hypot(a[0] - b[0], a[1] - b[1])


def slabs(p, y, w_, e0, e1, c, m="carved"):
    (x0, z0), (x1, z1) = p
    L = dist2(*p) or 1
    nx, nz = -(z1 - z0) / L * w_ / 2, (x1 - x0) / L * w_ / 2
    v = [
        (x0 - nx, y[0] + e, z0 - nz)
        if k == 0
        else (x0 + nx, y[0] + e, z0 + nz)
        if k == 1
        else (x1 + nx, y[1] + e, z1 + nz)
        if k == 2
        else (x1 - nx, y[1] + e, z1 - nz)
        for e in (e0, e1)
        for k in range(4)
    ]
    return mesh(
        "slab",
        v,
        [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)],
        m,
        "stone",
        vary(c),
        0.02,
    )


def _bal():
    p = [(0.055, 0), (0.055, 0.1), (0.035, 0.16), (0.075, 0.42), (0.035, 0.72), (0.055, 0.84), (0.055, 1)]
    return lathe(p, 10, "carved", "bal")


def lathe(p, n, m, name="lathe"):
    V = [(r * cos(tau * i / n), h, r * sin(tau * i / n)) for r, h in p for i in range(n)]
    F = [
        (j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i)
        for j in range(len(p) - 1)
        for i in range(n)
    ]
    V.append((0, p[-1][1], 0))
    t = len(V) - 1
    k = (len(p) - 1) * n
    d = raw(name, V, F, m, True)
    d2 = raw(name + "c", V, [(k + i, k + (i + 1) % n, t) for i in range(n)], m, True)
    import bmesh

    b = bmesh.new()
    b.from_mesh(d)
    b.from_mesh(d2)
    bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    b.to_mesh(d)
    b.free()
    return d


BAL = _bal()


def stairs(x0, z0, x1, z1, n, h0, h1, way="s", c=(1.3, 1.3, 1.35), m="slab"):
    """n steps from h0 to h1; way: the side where h1 is"""
    for i in range(n):
        h = h0 + (h1 - h0) * (i + 0.5) / n
        f = lambda v0, v1: (v0 + (v1 - v0) * i / n, v0 + (v1 - v0) * (i + 1) / n)
        if way in "ns":
            a, b = f(z0, z1) if way == "s" else f(z1, z0)
            x, z, sx, sz = (x0 + x1) / 2, (a + b) / 2, x1 - x0, abs(b - a)
        else:
            a, b = f(x0, x1) if way == "e" else f(x1, x0)
            x, z, sx, sz = (a + b) / 2, (z0 + z1) / 2, abs(b - a), z1 - z0
        long = max(1, round((sx if way in "ns" else sz) / 1.3))
        for j in range(long):
            if way in "ns":
                box(
                    x0 + (j + 0.5) * sx / long,
                    z,
                    sx / long - 0.012,
                    sz + 0.03,
                    min(h0, h1) - 0.5,
                    h,
                    m,
                    0,
                    "stone",
                    vary(c),
                    0.02,
                )
            else:
                box(
                    x,
                    z0 + (j + 0.5) * sz / long,
                    sx + 0.03,
                    sz / long - 0.012,
                    min(h0, h1) - 0.5,
                    h,
                    m,
                    0,
                    "stone",
                    vary(c),
                    0.02,
                )
        low = 1 if (h1 < h0) == (way in "se") else -1
        e = tuple(q * 0.30 for q in c)
        lit = tuple(
            q * 1.35 for q in c
        )  # a dark seam behind each tread and a worn, paler nose in front: the steps read from straight above
        for q, w, t in ((-low, 0.07, e), (low, 0.06, lit)):
            box(
                x if way in "ns" else x + q * (sx / 2 - w / 2),
                z + q * (sz / 2 - w / 2) if way in "ns" else z,
                sx if way in "ns" else w,
                w if way in "ns" else sz,
                h - 0.02,
                h + 0.006,
                m,
                0,
                "stone",
                t,
                0,
            )


def bridge(x0, x1, z0, z1, rise=0.35, c=(1.2, 1.18, 1.15), side="wall", deck=(1, 1, 1.02)):
    """a stone arch from x0 to x1, its floor squares kept in place"""
    f = lambda x, z=0: rise * max(0, 1 - ((2 * x - x0 - x1) / (x1 - x0)) ** 2)
    n = round(x1 - x0)
    k = max(1, round(z1 - z0 - 0.6))
    zz = np.linspace(z0 + 0.3, z1 - 0.3, k + 1)
    for i in range(n):
        a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
        for j in range(k):
            v = [
                (p, f(p) + e, q)
                for e in (-0.3, 0)
                for p, q in (
                    (a + 0.01, zz[j] + 0.01),
                    (b - 0.01, zz[j] + 0.01),
                    (b - 0.01, zz[j + 1] - 0.01),
                    (a + 0.01, zz[j + 1] - 0.01),
                )
            ]
            mesh(
                "deck",
                v,
                [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)],
                "slab",
                "stone",
                vary(deck, 0.15),
                0.025,
            )
        for z in (z0 + 0.15, z1 - 0.15):
            slabs([(a, z), (b, z)], [f(a), f(b)], 0.34, -0.55, 0.06 if side == "rail" else 0.42, c)
    if side == "rail":
        for z in (z0 + 0.15, z1 - 0.15):
            rail([(x0 + (x1 - x0) * i / 8, z) for i in range(9)], c, 0.6, hf=lambda x, z_: f(x))


# ---------- roofs and houses ----------
def tiles(planes, m="isle", c=(0.55, 0.16, 0.05), tw=0.2, tl=0.3, bump=0.055):
    """planes: (inside test, height, down-slope direction). Rows of round tiles, each its own piece."""
    V, F = [], []
    for ins, hf, (ux, uz), box_ in planes:
        x0, z0, x1, z1 = box_
        vx, vz = -uz, ux
        cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
        W = max(x1 - x0, z1 - z0) / 2 + 0.5
        for i in range(int(-W / tw), int(W / tw) + 1):
            for j in range(int(-W / tl), int(W / tl) + 1):
                p, q = (i + 0.5) * tw, (j + 0.5) * tl
                x, z = cx + vx * p + ux * q, cz + vz * p + uz * q
                if not ins(x, z):
                    continue
                k = len(V)
                for e in (-0.62, 0.62):
                    for s in range(5):
                        a = (s / 4 - 0.5) * 2
                        px, pz = x + vx * a * tw * 0.5 + ux * e * tl, z + vz * a * tw * 0.5 + uz * e * tl
                        V.append((
                            px,
                            hf(x, z)
                            + (hf(x + ux * 0.1, z + uz * 0.1) - hf(x, z)) * e * tl / 0.1
                            + bump * cos(a * pi / 2)
                            + 0.02 * (e > 0)
                            + R.uniform(-0.004, 0.004),
                            pz,
                        ))
                F += [(k + s, k + s + 1, k + s + 6, k + s + 5) for s in range(4)]
    F = np.array(F)
    d = raw("roof", V, F, m, True)
    d2 = d.copy()
    o = link(bpy.data.objects.new("roof", d), "stone", c)
    s = o.modifiers.new("s", "SOLIDIFY")
    s.thickness = 0.02
    return o


TERRA, SLATE, COPPER, SHINGLE = (0.50, 0.13, 0.04), (0.10, 0.115, 0.14), (0.06, 0.16, 0.14), (0.17, 0.13, 0.10)


def roof(x0, z0, x1, z1, eave, rise, kind="hip", c=TERRA, o=0.22, tw=0.2, tl=0.3):
    a, b, p, q = x0 - o, z0 - o, x1 + o, z1 + o
    w, d = p - a, q - b
    H = min(w, d) / 2
    along = "x" if w >= d else "z"
    k = rise / H
    e = eave - 0.02
    I = lambda x, z: a < x < p and b < z < q
    dn, ds, dw, de = (lambda x, z: z - b), (lambda x, z: q - z), (lambda x, z: x - a), (lambda x, z: p - x)
    L = [(dn, (0, -1)), (ds, (0, 1)), (dw, (-1, 0)), (de, (1, 0))]
    if kind == "gable":
        L = L[:2] if along == "x" else L[2:]
        k = rise / ((d if along == "x" else w) / 2)
    P = [
        (
            (lambda x, z, f=f: I(x, z) and f(x, z) <= min(g(x, z) for g, _ in L) + 1e-6),
            (lambda x, z, f=f: e + k * f(x, z)),
            u,
            (a, b, p, q),
        )
        for f, u in L
    ]
    tiles(P, c=vary(c, 0.08), tw=tw, tl=tl)
    lo = [
        (a + 0.04, e - 0.03, b + 0.04),
        (p - 0.04, e - 0.03, b + 0.04),
        (p - 0.04, e - 0.03, q - 0.04),
        (a + 0.04, e - 0.03, q - 0.04),
    ]
    hip = H if kind == "hip" else 0
    r = (
        [(a + hip, e + rise - 0.05, (b + q) / 2), (p - hip, e + rise - 0.05, (b + q) / 2)]
        if along == "x"
        else [((a + p) / 2, e + rise - 0.05, b + hip), ((a + p) / 2, e + rise - 0.05, q - hip)]
    )
    mesh(
        "under",
        lo + r,
        [(0, 1, 5, 4), (2, 3, 4, 5), (3, 0, 4), (1, 2, 5), (3, 2, 1, 0)]
        if along == "x"
        else [(3, 0, 4, 5), (1, 2, 5, 4), (0, 1, 4), (2, 3, 5), (3, 2, 1, 0)],
        "darkwood",
        "stone",
    )
    cap = [(r[0], r[1])] + (
        [
            (lo[0], r[0]),
            (lo[3] if along == "x" else lo[1], r[0]),
            (lo[1] if along == "x" else lo[3], r[1]),
            (lo[2], r[1]),
        ]
        if kind == "hip"
        else []
    )
    for u, v in cap:
        tube(
            [
                (u[0], u[1] + 0.08, u[2]),
                tuple((s + t) / 2 + (0.08 if i == 1 else 0) for i, (s, t) in enumerate(zip(u, v))),
                (v[0], v[1] + 0.08, v[2]),
            ],
            0.075,
            "isle",
            "stone",
            tuple(1.15 * t for t in c),
            3,
        )
    return e + rise


def window(x, z, h, s=1, a=0, lit=True, w=0.34, t=0.5):
    box(x, z, w + 0.12, 0.10, h - 0.06, h + t + 0.06, "carved", a, c=(1.5, 1.4, 1.2))
    (heart if lit else (lambda o: o))(box(x, z, w, 0.14, h, h + t, "g_warm" if lit else "dark", a))
    box(x, z, 0.03, 0.17, h, h + t, "darkwood", a)


def door(x, z, w=0.7, h=1.0, a=0):
    box(x, z, w + 0.2, 0.12, 0, h + 0.12, "carved", a, c=(1.4, 1.3, 1.15))
    box(x, z, w, 0.17, 0, h, "wood", a)


def house(
    x0,
    z0,
    x1,
    z1,
    eave=1.7,
    rise=0.85,
    kind="hip",
    c=(2.3, 1.95, 1.45),
    t=TERRA,
    windows=True,
    lit=0.5,
    chimney=None,
    front=None,
    m="plaster",
):
    box((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, -0.3, eave, m, 0, "stone", vary(c, 0.06), 0.03)
    box(
        (x0 + x1) / 2,
        (z0 + z1) / 2,
        x1 - x0 + 0.12,
        z1 - z0 + 0.12,
        -0.3,
        0.22,
        "slab",
        0,
        "stone",
        tuple(0.8 * v for v in c),
        0.03,
    )
    roof(x0, z0, x1, z1, eave, rise, kind, t)
    if windows:
        n = max(1, int((x1 - x0) / 1.3))
        f = front if front is not None else n // 2
        for i in range(n):
            x = x0 + (i + 0.5) * (x1 - x0) / n
            door(x, z1 + 0.02) if i == f else window(x, z1 + 0.02, 0.65, lit=R.random() < lit)
    if chimney:
        x, z = chimney
        box(x, z, 0.62, 0.62, eave, eave + rise + 0.45, "plaster", 0, "stone", c, 0.04)
        box(x, z, 0.76, 0.76, eave + rise + 0.32, eave + rise + 0.44, "slab", 0, "stone", c, 0.03)
        box(x, z, 0.34, 0.34, eave + rise + 0.40, eave + rise + 0.46, "dark")


def crypt_(x, z, w=1.9, d=2.2, a=0, h=1.25, t=SLATE, lit=True, c=(1.05, 1.05, 1.12)):
    """a small stone tomb house, its door to the south"""
    box(x, z, w + 0.35, d + 0.35, -0.1, 0.14, "slab", 0, "stone", c, 0.03)
    box(x, z - 0.1, w, d - 0.2, 0, h, "slab", 0, "stone", vary(c), 0.03)
    roof(x - w / 2, z - d / 2, x + w / 2, z + d / 2, h, 0.62, "gable", t, 0.14, 0.17, 0.24)
    for s in (-1, 1):
        disc(x + s * (w / 2 - 0.12), z + d / 2 + 0.02, 0.10, 0.1, h, "carved", "stone", c, 14)
    box(x, z + d / 2 - 0.1, w * 0.42, 0.14, 0.1, h * 0.82, "darkwood")
    if lit:
        heart(box(x, z + d / 2 - 0.04, w * 0.26, 0.08, 0.2, h * 0.7, "g_warm"))
        lamp(x, 0.55, z + d / 2 + 0.3, 14, (1, 0.5, 0.18), 0.1)
    cone((x, h + 0.6, z + d / 2 + 0.05), (x, h + 1.05, z + d / 2 + 0.05), 0.07, "iron", n=4)
    box(x, z + d / 2 + 0.05, 0.26, 0.05, h + 0.82, h + 0.88, "iron")


# ---------- light ----------
FIRES = []


def fire(x, z, h=0.9, s=0.62, p=80, c=(1.1, 1.1, 1.15), ped=True, col=(1, 0.50, 0.20)):
    if ped:
        pier(x, z, h, s * 1.05, c)
    else:
        h = 0
    y = h + 0.05
    put("brazier", x, z, s, s, 0.30, y, R.random() * 6, (0.8, 0.7, 0.6), "props")
    heart(ball(x, y + 0.29, z, 0.15 * s / 0.62, "g_fire", (1, 0.6, 1), sub=2, rough=0.12)).lightgroup = "fire"
    lamp(x, y + 0.75, z, p, col, 0.13)
    FIRES.append((x, z, y + 0.3))


def candle(x, z, h=0.0, p=12):
    ball(x, h + 0.16, z, 0.07, "g_fire", (1, 1.4, 1), sub=2).lightgroup = "fire"
    disc(x, z, 0.06, h, h + 0.12, "paper", n=10)
    lamp(x, h + 0.4, z, p, (1, 0.55, 0.22), 0.06)
    FIRES.append((x, z, h + 0.15))


def globe(x, z, h=1.25, p=34):
    put("post", x, z, 0.42, 0.42, 0.4, 0, 0, (1.7, 1.55, 1.25))
    tube([(x, 0.35, z), (x, h * 0.7, z), (x, h, z)], 0.05, "iron")
    ball(x, h + 0.16, z, 0.17, "g_warm").lightgroup = "fire"
    ring(x, z, 0.16, 0.20, h + 0.12, h + 0.18, "bronze")
    cone((x, h + 0.3, z), (x, h + 0.48, z), 0.07, "bronze")
    lamp(x, h + 0.2, z, p, (1, 0.56, 0.22), 0.18)
    FIRES.append((x, z, h + 0.16))


# ---------- figures ----------
def feather(p, q, w, m, c, thick=0.05):
    """one long feather from p to q"""
    p, q = np.array(p, "f8"), np.array(q, "f8")
    d = q - p
    L = np.linalg.norm(d)
    u = d / L
    s = np.cross(u, (0, 1, 0))
    s /= np.linalg.norm(s) + 1e-9
    V = [
        p - s * w * 0.3,
        p + s * w * 0.3,
        p + d * 0.55 + s * w * 0.5,
        p + d * 0.9 + s * w * 0.33,
        q,
        p + d * 0.9 - s * w * 0.33,
        p + d * 0.55 - s * w * 0.5,
        p + d * 0.1 + (0, thick, 0),
        p + d * 0.92 + (0, thick * 0.8, 0),
    ]
    return [tuple(v) for v in V], [
        (1, 2, 7),
        (2, 8, 7),
        (2, 3, 8),
        (3, 4, 8),
        (4, 5, 8),
        (5, 6, 8),
        (6, 7, 8),
        (6, 0, 7),
        (0, 1, 7),
    ]


def wing(x, h, z, side, span, m="slab", c=(1.3, 1.3, 1.35), a=0, sweep=0.35, long=1.0, lift=0.5, n=17, back=1):
    """a spread wing, feathers fanned back from the arm. a turns the whole bird (0: it faces south)"""
    V, F = [], []
    arm = lambda t: (
        side * span * (t * (1 - 0.12 * t)),
        h + lift * sin(t * pi * 0.75),
        -span * sweep * sin(t * pi * 0.62) * back + span * 0.12 * t * back,
    )
    T = lambda p: (x + p[0] * cos(a) - p[2] * sin(a), p[1], z + p[0] * sin(a) + p[2] * cos(a))
    for lay, (k, l, w, up) in enumerate((
        (n, 1, 0.30, 0),
        (n, 0.66, 0.27, 0.05),
        (n - 3, 0.42, 0.24, 0.10),
        (n - 5, 0.22, 0.2, 0.14),
    )):
        for i in range(k):
            t = (i + 0.6) / k
            p = arm(t)
            g = t**1.5 * 1.15
            L = span * long * l * (0.42 + 0.30 * t)
            q = (p[0] + side * L * sin(g), p[1] - 0.10 + up * 0.5 - 0.12 * l, p[2] - back * -L * cos(g))
            v, f = feather(T((p[0], p[1] + up, p[2])), T((q[0], q[1], q[2])), w * span * 0.30, m, c)
            F += [tuple(len(V) + j for j in e) for e in f]
            V += v
    o = link(bpy.data.objects.new("wing", raw("wing", V, F, m)), "props", c)
    s = o.modifiers.new("s", "SOLIDIFY")
    s.thickness = 0.03
    tube(
        [T((q[0], q[1] + 0.10, q[2])) for q in (arm(t) for t in np.linspace(0, 1, 7))],
        [span * 0.055 * (1.2 - t) for t in np.linspace(0, 1, 7)],
        m,
        c=c,
    )


def robed(x, z, s=1, a=0, h=0.0, m="slab", c=(1.5, 1.5, 1.55), hood=True, wings=0, ped=0.35):
    """a robed figure of stone facing a (0: south)"""
    T = lambda u, v: (x + s * (u * cos(a) - v * sin(a)), z + s * (u * sin(a) + v * cos(a)))
    if ped:
        box(x, z, 0.95 * s, 0.95 * s, h, h + ped * 0.6, "slab", a, "stone", c, 0.03)
        box(x, z, 0.8 * s, 0.8 * s, h + ped * 0.6, h + ped, "carved", a, "stone", c, 0.03)
        h += ped
    inst(ROBE, x, z, s, a, c, h, "stone")
    Q = lambda u, y, v: (T(u, v)[0], h + y * s, T(u, v)[1])
    if (
        hood
    ):  # a deep hood of cloth, bowed: from above one sees its long back, its folds and the shoulders, never a face
        global HOOD
        HOOD = HOOD or lathe(
            [(0.43, 0.92), (0.38, 1.02), (0.30, 1.20), (0.235, 1.36), (0.17, 1.49), (0.08, 1.565), (0.01, 1.58)],
            40,
            m,
            "hood",
        )
        q = Q(0, 0, 0.0)
        inst(HOOD, q[0], q[2], (s, s, s * 0.92), a, c, h, "stone")
        for i in range(17):
            t = -pi * 0.5 + (i / 16 - 0.5) * pi * 1.62
            e = 1 + 0.10 * (i % 2)
            tube(
                [
                    Q(0.02 * cos(t), 1.56, 0.10),
                    Q(0.17 * cos(t), 1.49, 0.155 * sin(t)),
                    Q(0.285 * cos(t), 1.23, 0.262 * sin(t)),
                    Q(0.42 * e * cos(t), 0.93, 0.385 * e * sin(t)),
                ],
                [0.014 * s, 0.026 * s, 0.034 * s, 0.024 * s],
                m,
                c=c,
            )
        tube(
            [Q(-0.19, 1.36, 0.16), Q(-0.13, 1.47, 0.27), Q(0, 1.51, 0.32), Q(0.13, 1.47, 0.27), Q(0.19, 1.36, 0.16)],
            0.042 * s,
            m,
            c=c,
        )
    else:
        ball(*Q(0, 1.38, 0.05), 0.17 * s, m, (1, 1.15, 1.05), a, c=c)
    for i in range(13):
        t = tau * i / 13
        tube(
            [
                Q(0.24 * cos(t), 0.75, 0.20 * sin(t)),
                Q(0.35 * cos(t + 0.08), 0.35, 0.33 * sin(t + 0.08)),
                Q(0.45 * cos(t), 0.03, 0.44 * sin(t)),
            ],
            [0.05 * s, 0.06 * s, 0.045 * s],
            m,
            c=c,
        )
    for k in (-1, 1):
        tube(
            [Q(k * 0.23, 1.14, 0.02), Q(k * 0.30, 0.92, 0.20), Q(k * 0.05, 0.86, 0.36)],
            [0.10 * s, 0.105 * s, 0.055 * s],
            m,
            c=c,
        )
    if wings:
        q = T(0, -0.12)
        [wing(q[0], h + 1.05 * s, q[1], k, wings * s, m, c, a, 0.25, 1.25, 0.28 * s, 11) for k in (-1, 1)]


def _robe():
    V, F = [], []
    n = 40
    H = [(0, 0.40), (0.05, 0.41), (0.35, 0.33), (0.7, 0.26), (0.95, 0.22), (1.12, 0.235), (1.22, 0.19), (1.3, 0.08)]
    for h, r in H:
        V += [
            (
                r * (1 + 0.10 * sin(9 * t) * (1 - h / 1.3)) * cos(t) * (1.12 if h > 0.8 else 1),
                h,
                r * (1 + 0.10 * sin(9 * t + 1) * (1 - h / 1.3)) * sin(t) * (0.8 if h > 0.8 else 1),
            )
            for t in np.linspace(0, tau, n + 1)[:-1]
        ]
    F = [
        (j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n)
        for j in range(len(H) - 1)
        for i in range(n)
    ]
    return raw("robe", V, F, "slab", True)


ROBE = _robe()
HOOD = None


def lion(x, z, a=0, s=1, h=0, m="slab", c=(1.3, 1.3, 1.35), ped=0.4):
    """lying lion, head to a (0: south)"""
    T = lambda u, v: (x + s * (u * cos(a) - v * sin(a)), z + s * (u * sin(a) + v * cos(a)))
    B = lambda u, y, v, r, k=(1, 1, 1), q=0: ball(T(u, v)[0], h + ped + y * s, T(u, v)[1], r * s, m, k, a + q, c=c)
    if ped:
        box(x, z, 1.1 * s, 1.9 * s, h, h + ped, "slab", a, "stone", c, 0.04)
    B(0, 0.30, -0.25, 0.36, (0.85, 0.85, 1.7))
    B(0, 0.36, 0.3, 0.36, (0.95, 0.95, 0.9))
    B(0, 0.58, 0.52, 0.36, (1.05, 0.95, 0.8))
    B(0, 0.60, 0.70, 0.23, (1, 0.9, 1))
    B(0, 0.52, 0.90, 0.13, (1.1, 0.8, 1))
    [B(k * 0.24, 0.12, 0.72, 0.10, (1, 0.8, 2.6)) for k in (-1, 1)]
    [B(k * 0.3, 0.22, -0.55, 0.22, (0.7, 1, 1.5)) for k in (-1, 1)]
    [B(k * 0.2, 0.86, 0.5, 0.08) for k in (-1, 1)]
    for i in range(18):
        t = tau * i / 18
        p = T(0.30 * cos(t), 0.52 + 0.08 * sin(t))
        q = T(0.44 * cos(t), 0.42 + 0.2 * sin(t))
        cone(
            (p[0], h + ped + (0.58 + 0.1 * sin(t)) * s, p[1]),
            (q[0], h + ped + (0.55 + 0.28 * sin(t)) * s, q[1]),
            0.09 * s,
            m,
            c=c,
            n=5,
        )
    e = [T(0.2, -0.85), T(0.5, -0.7), T(0.5, -0.2)]
    tube(
        [
            (e[0][0], h + ped + 0.2 * s, e[0][1]),
            (e[1][0], h + ped + 0.12 * s, e[1][1]),
            (e[2][0], h + ped + 0.12 * s, e[2][1]),
        ],
        [0.05 * s, 0.04 * s, 0.06 * s],
        m,
        c=c,
    )


def grave(x, z, a=0, c=(1, 1, 1.05)):
    k = R.randrange(3)
    w = R.uniform(0.42, 0.6)
    box(x, z + 0.55, w + 0.1, 1.2, -0.02, 0.05, "moss" if k == 2 else "slab", a, c=c)
    if k == 0:
        box(x, z, w, 0.16, 0, 0.55, "slab", a, c=c)
        ball(x, 0.52, z, w / 2, "slab", (1, 0.8, 0.32), a, c=c)
    elif k == 1:
        box(x, z, 0.16, 0.14, 0, 0.85, "slab", a, c=c)
        box(x, z, 0.5, 0.14, 0.5, 0.65, "slab", a, c=c)
        box(x, z, 0.4, 0.3, 0, 0.14, "slab", a, c=c)
    else:
        box(x, z, w, 0.2, 0, 0.5, "carved", a, c=c, bevel=0.06)


def _boat():
    n, k = 15, 9
    V = []
    for i in range(n):
        u = i / (n - 1) * 2 - 1
        w = 0.42 * (1 - abs(u) ** 2.6) + 0.015
        y = 0.16 + 0.16 * u * u
        V += [
            (1.35 * u * (1 + 0.05 * (abs(s) > 0.9)), y * abs(s) ** 1.5 + (0 if abs(s) < 0.9 else 0), w * s)
            for s in np.linspace(-1, 1, k)
        ]
    return raw(
        "boat",
        V,
        [(i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j) for i in range(n - 1) for j in range(k - 1)],
        "wood",
        True,
    )


BOAT = _boat()


def boat(x, z, a=0, s=1, h=-0.62, cover=False):
    o = inst(BOAT, x, z, (s, s * 1.1, s), a, (1, 1, 1), h)
    q = o.modifiers.new("s", "SOLIDIFY")
    q.thickness = 0.05
    e = lambda u, v: (x + s * (u * cos(a) - v * sin(a)), z + s * (u * sin(a) + v * cos(a)))
    for k in (-1, 1):
        g = [(u, e(u, k * (0.43 * (1 - abs(u / 1.35) ** 2.6) + 0.01))) for u in np.linspace(-1.35, 1.35, 11)]
        tube([(p[0], h + s * (0.20 + 0.19 * (u / 1.35) ** 2), p[1]) for u, p in g], 0.035 * s, "wood")
    for u in (-0.7, -0.05, 0.6):
        p = e(u, 0)
        box(p[0], p[1], 0.15 * s, 0.72 * s, h + 0.13 * s, h + 0.19 * s, "plank", a, c=(0.30, 0.17, 0.08))
    if cover:
        p = e(0.1, 0)
        ball(p[0], h + 0.15, p[1], 0.42 * s, "cloth", (1.7, 0.75, 0.95), a, c=(0.5, 0.42, 0.28))
    else:
        p, q = e(-0.8, 0.1), e(0.9, -0.12)
        tube(
            [
                (p[0], h + 0.25 * s, p[1]),
                ((p[0] + q[0]) / 2, h + 0.26 * s, (p[1] + q[1]) / 2),
                (q[0], h + 0.27 * s, q[1]),
            ],
            0.022,
            "plank",
            c=(0.45, 0.3, 0.15),
        )


def planks(x0, z0, x1, z1, h=0, a="x", c=(0.20, 0.125, 0.07), w=0.24, drop=0.12):
    """a floor of boards running along a"""
    V, F = [], []
    L, S = (x1 - x0, z1 - z0) if a == "x" else (z1 - z0, x1 - x0)
    n = max(1, round(S / w))
    for i in range(n):
        p = -R.random() * 2
        while p < L:
            q = min(L, p + R.uniform(1.6, 3.4))
            u0, u1, v0, v1 = max(0, p) + 0.008, q - 0.008, i * S / n + 0.008, (i + 1) * S / n - 0.008
            y = h + R.uniform(-0.012, 0.012)
            p = q
            if u1 - u0 < 0.1:
                continue
            k = len(V)
            V += [
                ((x0 + u, y - e, z0 + v) if a == "x" else (x0 + v, y - e, z0 + u))
                for e in (drop, 0)
                for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))
            ]
            F += [
                (k + 4, k + 5, k + 6, k + 7),
                (k, k + 1, k + 5, k + 4),
                (k + 1, k + 2, k + 6, k + 5),
                (k + 2, k + 3, k + 7, k + 6),
                (k + 3, k, k + 4, k + 7),
            ]
    d = raw("planks", V, F, "plank")
    import bmesh

    b = bmesh.new()
    b.from_mesh(d)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    b.to_mesh(d)
    b.free()
    return link(bpy.data.objects.new("planks", d), "stone", c)


def rocks(x, z, r, n=5, c=(0.8, 0.85, 0.95), h=-0.3):
    for _ in range(n):
        t = R.random() * tau
        q = r * R.random() ** 0.5
        s = R.uniform(0.25, 0.6) * (1.2 - 0.4 * q / max(r, 0.1))
        ball(x + q * cos(t), h, z + q * sin(t), s, "rock", (1.2, 0.8, 0.95), R.random() * 6, "stone", c, 3, 0.06)


def lily(x, z, h=-0.6, n=5, c=(0.06, 0.13, 0.06), bloom=None):
    for i in range(n):
        p, q, r = x + R.gauss(0, 0.35), z + R.gauss(0, 0.35), R.uniform(0.12, 0.26)
        t0 = R.random() * 6
        prism(
            [(p, q)] + [(p + r * cos(t0 + t), q + r * sin(t0 + t)) for t in np.linspace(0.25, tau - 0.1, 16)],
            h + 0.012 * i,
            h + 0.025 + 0.012 * i,
            "isle",
            c=vary(c, 0.3),
            bevel=0,
        )  # each pad a little higher than the last: no two tops at the same height, which rendered black
    if bloom:
        [
            cone(
                (x, h + 0.05, z),
                (x + 0.2 * cos(t), h + 0.16 - 0.06 * (i % 2), z + 0.2 * sin(t)),
                0.05,
                "isle",
                c=bloom,
                n=5,
            )
            for i, t in enumerate(np.linspace(0, tau, 11)[:-1])
        ]


def sky(c, k, sun=None, e=0, ang=(40, -24), col=(1, 1, 1), soft=0.12):
    w = bpy.data.worlds.new("w")
    SC.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (*c, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = k
    w.lightgroup = "air"
    s = bpy.data.lights.new("sun", "SUN")
    s.energy = e
    s.color = col
    s.angle = soft
    o = link(bpy.data.objects.new("sun", s), "lights")
    o.rotation_euler = (radians(ang[0]), radians(ang[1]), 0)
    o.lightgroup = "air"


def save(n):
    for g in ("fire", "heart", "air"):
        SC.view_layers[0].lightgroups.add(name=g)
    os.makedirs(OUT + n, exist_ok=True)
    json.dump([[round(v, 2) for v in f] for f in FIRES], open(OUT + n + "/fires.json", "w"))
    bpy.ops.wm.save_as_mainfile(filepath=OUT + n + "/map.blend", compress=False)
    print("BUILT", n, len(bpy.data.objects), "objects", len(FIRES), "fires")
