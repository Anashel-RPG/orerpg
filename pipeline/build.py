"""Step 4: Blender -b --factory-startup -P build.py -- <out folder> <name>. Any plan.json becomes a 3D map with the pieces of our kit. Nothing here belongs to one map. Saves data/maps/<name>/map.blend; renders nothing."""

import os, re, sys

HERE_ = os.path.dirname(os.path.abspath(__file__))
FOLD, NAME = sys.argv[-2:]
__file__ = os.path.join(HERE_, "kit/outdoor.py")
exec(open(__file__).read())
A = json.load(open(os.path.join(HERE_, FOLD, "plan.json")))
W, D_, OBJ = A["w"], A["d"], [] if os.environ.get("BARE") else A["objects"]
H, T = 1.16, 0.34
N = (1.42, 1.36, 1.28)


def lin(h, k=1):
    return tuple(((int(h[i : i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 * k for i in (1, 3, 5))


rect = lambda o, g=0: (
    o["x"] - o["w"] / 2 - g,
    o["y"] - o["d"] / 2 - g,
    o["x"] + o["w"] / 2 + g,
    o["y"] + o["d"] / 2 + g,
)
# --- what is floor and what is rock: whatever the walls and doors close in
q = 20
m = 3
hh, ww = (D_ + 2 * m) * q, (W + 2 * m) * q
bar = np.zeros((hh, ww), bool)
LINES = [(a, b) for l in A["walls"] for a, b in zip(l, l[1:])]
DOORS = [tuple(d) for d in A["doors"]]
OPEN = (A.get("openings") or []) + ["door"] * 999
GROUND, WALL, FLOOR, HOUR = (
    A.get(k, v) for k, v in (("ground", "rock"), ("wall", "stone"), ("floor", "flagstone"), ("hour", "underground"))
)
for a, b in LINES + DOORS:
    k = int(dist2(a, b) * q * 2) + 2
    X = np.linspace(a[0], b[0], k)
    Z = np.linspace(a[1], b[1], k)
    for u in (-1, 0, 1):
        for v in (-1, 0, 1):
            bar[((Z + m) * q).astype(int) + v, ((X + m) * q).astype(int) + u] = True
out = np.zeros_like(bar)
out[0] = out[-1] = True
out[:, 0] = out[:, -1] = True
while True:  # the outside spreads until a wall stops it
    n = out.copy()
    n[1:] |= out[:-1]
    n[:-1] |= out[1:]
    n[:, 1:] |= out[:, :-1]
    n[:, :-1] |= out[:, 1:]
    n &= ~bar
    if (n == out).all():
        break
    out = n
floor = ~out & ~bar
F = lambda x, z: floor[int((z + m) * q), int((x + m) * q)]
HOLES = [rect(o) for o in OBJ if o["kind"] in ("pool", "stairs")]


def pieces(r, holes):
    P = [r]
    for a, b, c, d in holes:
        Q = []
        for x0, z0, x1, z1 in P:
            if a >= x1 or c <= x0 or b >= z1 or d <= z0:
                Q.append((x0, z0, x1, z1))
                continue
            Q += [
                s
                for s in (
                    (x0, z0, x1, b),
                    (x0, d, x1, z1),
                    (x0, max(b, z0), a, min(d, z1)),
                    (c, max(b, z0), x1, min(d, z1)),
                )
                if s[2] - s[0] > 0.03 and s[3] - s[1] > 0.03
            ]
        P = Q
    return P


for x in range(W):
    for z in range(D_):
        if not floor[(z + m) * q : (z + m + 1) * q, (x + m) * q : (x + m + 1) * q].any():
            continue
        P = pieces((x, z, x + 1, z + 1), HOLES)
        c = vary((1.75, 1.55, 1.30), 0.13)
        if (
            FLOOR != "flagstone"
        ):  # boards change direction from one square to the next, so the squares stay easy to count
            if FLOOR == "planks":
                [
                    box((a + e) / 2, (b + f) / 2, e - a - 0.03, f - b - 0.03, -0.2, -0.03, "darkwood", 0, "stone")
                    for a, b, e, f in P
                ]
            [
                planks(a + 0.012, b + 0.012, e - 0.012, f - 0.012, 0, "xz"[(x + z) % 2], (0.26, 0.15, 0.075), 0.2)
                if FLOOR == "planks" and min(e - a, f - b) > 0.1
                else box(
                    (a + e) / 2,
                    (b + f) / 2,
                    e - a,
                    f - b,
                    -0.2,
                    -0.004,
                    "moss" if FLOOR == "earth" else "plank",
                    0,
                    "stone",
                    (0.5, 0.4, 0.3),
                )
                for a, b, e, f in P
            ]
            continue
        if P == [(x, z, x + 1, z + 1)]:
            put(
                R.choice(FLG),
                x + 0.5,
                z + 0.5,
                0.985,
                0.985,
                0.20,
                -0.19 + R.uniform(-0.018, 0.012),
                R.randrange(4) * pi / 2,
                c,
            )
        else:
            [
                box(
                    (a + e) / 2,
                    (b + f) / 2,
                    e - a - 0.015,
                    f - b - 0.015,
                    -0.2,
                    -0.004,
                    "slab",
                    0,
                    "stone",
                    tuple(v * 0.42 for v in c),
                )
                for a, b, e, f in P
            ]
X, Z = np.meshgrid(np.arange(-m + 0.05, W + m - 0.05, 0.1), np.arange(-m + 0.05, D_ + m - 0.05, 0.1))
s = out[((Z + m) * q).astype(int), ((X + m) * q).astype(int)]
Y = np.where(
    s,
    0.42 + 0.34 * cloudy(X, Z, 0.8, 3) + 0.12 * cloudy(X, Z, 3.1, 8)
    if GROUND == "rock"
    else -0.05 + 0.07 * cloudy(X, Z, 0.7, 3) + 0.03 * cloudy(X, Z, 3.1, 8),
    -0.6,
)
h, w = X.shape
i = np.arange(h * w).reshape(h, w)
link(
    bpy.data.objects.new(
        "rock",
        raw(
            "rock",
            np.stack([X, Y, Z], -1).reshape(-1, 3),
            np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4),
            "moss" if GROUND in ("grass", "earth") else "snowrock" if GROUND == "snow" else "rock",
            True,
        ),
    ),
    "stone",
    dict(
        rock=(0.50, 0.54, 0.64),
        grass=(0.75, 0.95, 0.62),
        earth=(0.9, 0.7, 0.5),
        sand=(1.6, 1.3, 0.8),
        paving=(0.9, 0.88, 0.85),
        water=(0.1, 0.3, 0.35),
    ).get(GROUND, (1, 1, 1)),
)
disc(W / 2, D_ / 2, 40, -2.6, -2.5, "dark", "stone", n=8)
# --- walls, their corners and ends, doors
ENDS, POSTS = {}, {}
for a, b in LINES:
    a, b = Vector(a), Vector(b)
    w = (b - a).normalized()
    if WALL != "stone":  # four beams laid on each other, a square post at each end
        an = atan2(w.y, w.x)
        L = (b - a).length
        p = (a + b) / 2
        [
            box(
                p.x,
                p.y,
                L,
                T * R.uniform(0.86, 1),
                i * H / 4 + 0.006,
                (i + 1) * H / 4,
                "wood" if WALL == "timber" else "plaster",
                an,
                "walls" if "walls" in bpy.data.collections else "stone",
                vary((0.62, 0.42, 0.26) if WALL == "timber" else (1.5, 1.4, 1.2), 0.12),
                0.03,
            )
            for i in range(4)
        ]
        for q_ in (a, b):
            POSTS[(round(q_.x, 1), round(q_.y, 1))] = (q_, an)
        continue
    wall([tuple(a + w * T / 2), tuple(b - w * T / 2)], H, T, N)
    for p in (a, b):
        ENDS[(round(p.x, 1), round(p.y, 1))] = p
for p, an in POSTS.values():
    box(p.x, p.y, T + 0.05, T + 0.05, 0, H + 0.05, "darkwood", an, bevel=0.03)
for p in ENDS.values():
    put("wallstone", *p, T, T, H - 0.01, 0, 0, vary(N, 0.08))
    put("wallstone-2", *p, T + 0.06, T + 0.06, 0.19, H - 0.18, 0, vary(tuple(1.14 * v for v in N), 0.08))
for (a, b), kind in zip(DOORS, OPEN):
    an = atan2(b[1] - a[1], b[0] - a[0])
    L = dist2(a, b)
    x, z = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
    u, v = cos(an), sin(an)
    if kind == "arch":
        continue
    if (
        kind == "window"
    ):  # a sill, a pane, a cross bar and a narrow lintel: seen from above, a thinner beam than the wall
        box(x, z, L, 0.26, 0, 0.42, "wood", an, bevel=0.02)
        box(x, z, L - 0.1, 0.03, 0.42, 0.96, "teal", an, bevel=0)
        box(x, z, L, 0.15, 0.96, 1.06, "wood", an, bevel=0.015)
        [
            box(x + u * L * e, z + v * L * e, 0.06, 0.10, 0.42, 0.98, "darkwood", an, bevel=0.01)
            for e in (-0.46, 0, 0.46)
        ]
        continue
    # a door: an empty way with a worn sill and a post on each side. The game draws the leaf, so that it can open.
    box(x, z, L, T * 0.9, -0.02, 0.03, "plank", an, c=(0.36, 0.23, 0.13), bevel=0.01)
    [box(x + u * L * e, z + v * L * e, 0.12, T + 0.1, 0, H + 0.06, "darkwood", an, bevel=0.02) for e in (-0.56, 0.56)]
# --- one maker for each word of the vocabulary; every maker fills the box the picture gave
AIM = dict(south=0, none=0, west=pi / 2, north=pi, east=-pi / 2)
TOP = {}
NAMED = json.load(open(os.path.join(HERE_, "kit/pieces.json")))


def named(o):
    """the piece whose words stand in the label, when the kind allows it"""
    for p in NAMED:
        if "piece" in o:
            if o["piece"] == p["piece"]:
                return p
            continue
        if o["kind"] in ("other", *p["kinds"]) and re.search(
            r"\b(" + "|".join(map(re.escape, p["words"])) + r")(?![\w-])", o["label"].lower()
        ):
            return p


def place(n, o, h, b=0, c=(1.1, 1.06, 1), stretch=1.6, side=1.8):
    """a piece fills the box of the plan. It turns when its long side is the other one, it is never pulled out of shape,
    and it stands side by side with itself in a box made for several"""
    x, z, w, d = o["x"], o["y"], max(0.1, o["w"]), max(0.1, o["d"])
    q = SRC[n][1]
    a = AIM[o["faces"]]
    if o["faces"] == "none" and o.get("turn", 0) % 90:
        a = radians(o["turn"] % 360)
    if abs(cos(a)) < 0.5:
        w, d = d, w
    if max(q[0], q[1]) > 1.2 * min(q[0], q[1]) and max(w, d) > 1.2 * min(w, d) and (w > d) != (q[0] > q[1]):
        a, w, d = a + pi / 2, d, w
    r = (w / d) / (q[0] / q[1])
    i, j = round(r) if r > side else 1, round(1 / r) if 1 / r > side else 1
    w, d = w / i, d / j
    r = (w / d) / (q[0] / q[1])
    if r > stretch:
        w *= stretch / r
    elif 1 / r > stretch:
        d *= stretch * r
    for k in range(i * j):
        u, v = (k % i - (i - 1) / 2) * w, (k // i - (j - 1) / 2) * d
        put(n, x + u * cos(a) - v * sin(a), z + u * sin(a) + v * cos(a), w, d, h, b, a, vary(c, 0.05), "props")


def crate_(x, z, w, d, h, c):
    box(x, z, w, d, 0, h, "plank", 0, c=c, bevel=0.02)
    [box(x, z + s * (d / 2 - 0.05), w + 0.02, 0.09, h - 0.02, h + 0.03, "wood") for s in (-1, 1)]
    [box(x + s * (w / 2 - 0.05), z, 0.09, d + 0.02, h - 0.02, h + 0.03, "wood") for s in (-1, 1)]
    box(x, z, 0.07, dist2((0, 0), (w, d)) * 0.86, h - 0.01, h + 0.02, "wood", atan2(-w, d))


for o in OBJ:  # a small thing beside a wall stands clear of it
    if o["kind"] == "torch" or max(o["w"], o["d"]) > 0.8:
        continue
    for a_, b_ in LINES:
        L = dist2(a_, b_)
        t = ((o["x"] - a_[0]) * (b_[0] - a_[0]) + (o["y"] - a_[1]) * (b_[1] - a_[1])) / max(1e-6, L * L)
        p = (a_[0] + (b_[0] - a_[0]) * t, a_[1] + (b_[1] - a_[1]) * t)
        g = dist2(p, (o["x"], o["y"]))
        r = max(o["w"], o["d"]) / 2 + T / 2 + 0.03
        if 0 <= t <= 1 and 0.02 < g < r:
            o["x"] = p[0] + (o["x"] - p[0]) * r / g
            o["y"] = p[1] + (o["y"] - p[1]) * r / g
for o in sorted(OBJ, key=lambda o: (o["kind"] in ("other", "candles"), o.get("block") != "step")):
    K, x, z, w, d = o["kind"], o["x"], o["y"], max(0.1, o["w"]), max(0.1, o["d"])
    c = lin(o["colour"], 1.25)
    a = AIM[o["faces"]]
    lay = w > d
    word = (o["label"] + " " + o["on_top"]).lower()
    b = 0
    top = None
    if K in ("other", "candles", "barrel", "chest"):
        b = max([t for r, t in TOP.values() if r[0] <= x <= r[2] and r[1] <= z <= r[3]] or [0])
    if o.get("block"):  # a plain shape: the painter designs the piece from its words
        w_, d_ = (w, d) if abs(cos(a)) > 0.5 else (d, w)
        U = lambda p, q_: (x + p * cos(a) - q_ * sin(a), z + p * sin(a) + q_ * cos(a))
        if o["block"] == "seat":  # a cushion between two arms, before a high back
            box(x, z, w_, d_, b, b + 0.34, "wood", a, c=c, bevel=0.03)
            box(
                *U(0, d_ * 0.08), w_ * 0.62, d_ * 0.68, b + 0.34, b + 0.42, "cloth", a, c=(0.30, 0.02, 0.02), bevel=0.04
            )
            [box(*U(e * w_ * 0.42, d_ * 0.06), w_ * 0.16, d_ * 0.86, b, b + 0.6, "wood", a, c=c) for e in (-1, 1)]
            box(*U(0, -d_ * 0.42), w_, d_ * 0.16, b, b + 1.1, "wood", a, c=c, bevel=0.03)
        elif o["block"] == "step":  # a low stone platform with one step around its open sides
            box(*U(0, 0), w_, d_, 0, 0.10, "slab", a, "stone", (1.5, 1.45, 1.35), 0.02)
            box(*U(0, -0.12), w_ - 0.5, d_ - 0.24, 0.10, 0.2, "slab", a, "stone", (1.6, 1.55, 1.4), 0.02)
            TOP[o["id"]] = (rect(o), 0.2)
        continue
    p = named(o)
    if p:
        n, h = p["piece"], p["height"]
        if max(w, d) < 0.7 and K == "other":  # a small one is a low one
            h = min(h, max(w, d) * SRC[n][1][2] / max(SRC[n][1][:2]))
        place(n, o, h, -h + 0.02 if K == "stairs" else b, side=1.8 if p.get("row") else 1e9)
        if K in ("table", "altar") or "table" in n:
            TOP[o["id"]] = (rect(o), h)
        if "light" in p:
            y, power, tone = p["light"]
            lamp(x, b + y, z, power, tone, 0.14)
        if p.get("fire"):
            FIRES.append((x, z, b + h * 0.8))
        continue
    if K == "bed":
        w_, d_ = (w, d) if abs(cos(a)) > 0.5 else (d, w)
        cc = (
            (0.045, 0.10, 0.055)
            if "green" in word
            else (0.28, 0.035, 0.03)
            if "red" in word
            else (0.04, 0.07, 0.20)
            if "blue" in word
            else c
        )
        n = "bed" if w_ < 1.3 else "noble-bed"  # a bed for two is a great bed
        put(n, x, z, w_, d_, 0.75 if n == "bed" else 1.0, 0, a, tuple(min(2.5, v / 0.3) for v in cc), "props")
        top = 0.48
    elif K == "table":
        place("table", o, 0.55)
        top = 0.55
    elif K == "stool":
        place("stool", o, 0.38)
    elif K == "chair":
        place("chair", o, 0.74)
    elif K == "hearth":  # a stone breast against its wall, an open mouth, embers inside
        U = lambda p, q_: (x + p * cos(a) - q_ * sin(a), z + p * sin(a) + q_ * cos(a))
        w_, d_ = (w, d) if abs(cos(a)) > 0.5 else (d, w)
        put("hearth", x, z, w_, d_, 1.16, 0, a, (1.15, 1.1, 1.0), "props")
        p = U(0, d_ * 0.3)
        [box(p[0], p[1], 0.34, 0.08, 0.06, 0.14, "bark", t) for t in (0.3, 1.7)]
        heart(ball(p[0], 0.17, p[1], 0.10, "g_fire", (1.5, 0.7, 1), sub=2, rough=0.12)).lightgroup = "fire"
        lamp(p[0], 0.5, p[1], 58, (1, 0.5, 0.2), 0.14)
        FIRES.append((*p, 0.17))
    elif K == "campfire":
        place("firepit", o, 0.22)
        heart(ball(x, 0.2, z, 0.12, "g_fire", (1, 1.2, 1), sub=2, rough=0.12)).lightgroup = "fire"
        lamp(x, 0.7, z, 70, (1, 0.52, 0.22), 0.14)
        FIRES.append((x, z, 0.2))
    elif K == "tent":  # two slopes from a ridge; the box of a turned tent is larger than its cloth
        t = radians(((o.get("turn", 0) + 45) % 90) - 45)
        k_ = abs(cos(t)) + abs(sin(t))
        w_, d_ = w / k_, d / k_
        t += pi / 2 if o.get("turn", 0) % 180 > 90 else 0
        # the plan gives the cloth alone. The ropes of the piece reach further
        put("tent", x, z, d_ * 1.52, w_ * 1.83, 0.95, 0, t + pi / 2, tuple(min(2, v / 0.5) for v in c), "props")
    elif K == "woodpile":
        place("woodpile", o, 0.5)
    elif K == "tree":
        tree(x, z, (w + d) / 4)
    elif K == "bench":
        place("bench", o, 0.38, stretch=1.8)
        top = 0.38
    elif K == "chest":
        place("chest", o, 0.55, b, (1.9, 1.75, 1.55))
    elif K == "barrel":
        r = min(w, d) * (1.0 if b == 0 else 0.9)
        put("barrel", x, z, r, r, 0.72 if b == 0 else 0.3, b, R.random() * 6, (1.15, 1.05, 0.95), "props")
    elif K == "crate":
        n = max(1, round(max(w, d) / min(w, d)))
        [
            crate_(
                x + (j - (n - 1) / 2) * w / n if lay else x,
                z if lay else z + (j - (n - 1) / 2) * d / n,
                w / n - 0.02 if lay else w,
                d if lay else d / n - 0.02,
                R.uniform(0.5, 0.72),
                vary(c, 0.2),
            )
            for j in range(n)
        ]
    elif K == "sacks":
        place("sacks", o, 0.42)
    elif K == "shelf":
        place("shelf", o, 0.95, c=(1.4, 1.35, 1.25))
        top = 0.85
    elif (
        K == "rug" and any(k_ in word for k_ in ("circle", "round", "sigil", "rune")) and abs(w - d) < 0.25 * max(w, d)
    ):  # painted on the floor, round
        r = (w + d) / 4
        [ring(x, z, r * e - 0.035, r * e, 0.004, 0.016, "cloth", c=lin(o["colour"], 1)) for e in (1, 0.86, 0.42)]
        [
            ring(
                x + r * 0.43 * cos(t),
                z + r * 0.43 * sin(t),
                r * 0.41,
                r * 0.43,
                0.004,
                0.014,
                "cloth",
                c=lin(o["colour"], 1),
            )
            for t in [tau * j / 6 for j in range(6)]
        ]
    elif K == "rug":
        t = 0 if lay else pi / 2
        L, S = max(w, d), min(w, d)
        box(x, z, L, S, 0, 0.03, "cloth", t, c=lin(o["colour"], 0.8), bevel=0.01)
        [
            box(
                x + (e * (L / 2 - g) if lay else 0),
                z + (0 if lay else e * (L / 2 - g)),
                0.03,
                S - 2 * g,
                0.025,
                0.037,
                "gold",
                t,
                bevel=0,
            )
            for e in (-1, 1)
            for g in (0.08, 0.2)
        ]
        [
            box(
                x + (0 if lay else e * (S / 2 - g)),
                z + (e * (S / 2 - g) if lay else 0),
                L - 2 * g,
                0.03,
                0.025,
                0.037,
                "gold",
                t,
                bevel=0,
            )
            for e in (-1, 1)
            for g in (0.08, 0.2)
        ]
        if "sun" in word or "star" in word:
            disc(x, z, 0.16, 0.03, 0.042, "gold")
            star(x, z, 0.18, 0.40, 16, 0.03, 0.045, "gold")
    elif K == "pool":
        liquid("bath", (0.004, 0.13, 0.15), (0.01, 0.42, 0.46), 0.10, 1.5, 0.8)
        box(x, z, w + 0.1, d + 0.1, -0.75, -0.7, "slab")
        box(x, z, w, d, -0.30, -0.14, "bath", bevel=0)
        e = 0.22
        cc = (1.7, 1.55, 1.25)
        for s in (-1, 1):
            [
                box(
                    x - w / 2 - e + (j + 0.5) * (w + 2 * e) / round((w + 2 * e) / 0.5),
                    z + s * (d + e) / 2,
                    (w + 2 * e) / round((w + 2 * e) / 0.5) - 0.012,
                    e,
                    -0.4,
                    0.09,
                    "slab",
                    0,
                    "stone",
                    vary(cc),
                    0.02,
                )
                for j in range(round((w + 2 * e) / 0.5))
            ]
            [
                box(
                    x + s * (w + e) / 2,
                    z - d / 2 + (j + 0.5) * d / round(d / 0.5),
                    e,
                    d / round(d / 0.5) - 0.012,
                    -0.4,
                    0.09,
                    "slab",
                    0,
                    "stone",
                    vary(cc),
                    0.02,
                )
                for j in range(round(d / 0.5))
            ]
        lamp(x, 0.7, z, 9, (0.05, 0.75, 0.9), 0.6, "heart")
    elif K == "well":
        place("well", o, 0.6)
    elif K == "statue":
        g = max(w, d) if w < 0.7 * d or d < 0.7 * w else (w + d) / 2
        g = min(1.0, g * 0.72)
        zz = z + (d / 2 - g / 2 if o["faces"] == "south" and d > 1.3 * w else 0)
        robed(x, zz, g, a, 0, "slab", (1.5, 1.48, 1.42))
    elif K == "altar":
        box(x, z, w, d, 0, 0.62 if "bowl" in word else 0.10, "carved", 0, "stone", (1.6, 1.5, 1.35), 0.04)
        box(
            x, z, w + 0.06, d + 0.06, 0.56, 0.66, "slab", 0, "stone", (1.6, 1.5, 1.35), 0.03
        ) if "bowl" in word else None
        top = 0.66 if "bowl" in word else 0.10
    elif K == "stairs":
        way = o["faces"][0] if o["faces"] != "none" else "s"
        stairs(
            x - w / 2,
            z - d / 2,
            x + w / 2,
            z + d / 2,
            max(4, round((w if way in "ew" else d) / 0.25)),
            -0.05,
            -1.05,
            way,
        )
    elif K in ("torch", "brazier"):
        if K == "brazier":
            put("brazier", x, z + 0.0, 0.46, 0.46, 0.55, 0, R.random() * 6, (0.9, 0.8, 0.65), "props")
            y = 0.55
        else:
            p = min(
                (
                    tuple(
                        np.array(a_)
                        + (np.array(b_) - a_)
                        * np.clip(
                            np.dot(np.array((x, z)) - a_, np.array(b_) - a_) / max(1e-6, dist2(a_, b_) ** 2), 0, 1
                        )
                    )
                    for a_, b_ in LINES
                ),
                key=lambda p: dist2(p, (x, z)),
            )
            g = max(0.01, dist2(p, (x, z)))
            u = ((x - p[0]) / g, (z - p[1]) / g)
            side = 1 if F(p[0] + u[0] * 0.3, p[1] + u[1] * 0.3) else -1
            x, z = p[0] + side * u[0] * 0.33, p[1] + side * u[1] * 0.33
            tube([(p[0], 0.7, p[1]), (x, 0.72, z), (x, 0.86, z)], 0.03, "iron")
            put("brazier", x, z, 0.30, 0.30, 0.18, 0.84, R.random() * 6, (0.8, 0.7, 0.6), "props")
            y = 0.98
        heart(ball(x, y, z, 0.085, "g_fire", (1, 1.1, 1), sub=2, rough=0.12)).lightgroup = "fire"
        lamp(x, y + 0.35, z, 58, (1, 0.54, 0.24), 0.11)
        FIRES.append((x, z, y))
    elif K == "candles":
        candle(x, z, b, 7)
    elif K == "pot":
        r = max(0.17, (w + d) / 4 * 0.88)
        ring(x, z, r * 0.80, r, b, b + 0.34, "iron", c=(0.55, 0.55, 0.58))
        disc(x, z, r * 0.82, b, b + 0.22, "isle", c=(0.30, 0.16, 0.06), n=24)
        [ring(x + s * (r + 0.05), z, 0.035, 0.06, b + 0.27, b + 0.30, "iron") for s in (-1, 1)]
    elif K == "lantern":
        g = max(0.2, min(0.32, max(w, d)))
        put("lantern", x, z, g, g, 0.5, b, 0, (1.3, 1.25, 1.2), "props")
        for u, v in ((0, 1), (0, -1), (1, 0), (-1, 0)):  # its light falls on the ground on the four sides
            heart(
                ball(x + u * g * 0.52, b + 0.16, z + v * g * 0.52, 0.03, "g_fire", (1, 1.6, 1), sub=2)
            ).lightgroup = "fire"
        lamp(x, b + 0.6, z, 22, (1, 0.62, 0.28), 0.08)
    elif K == "column":
        put("column", x, z, w, d, 1.2, 0, 0, N)
    elif K == "rubble":
        put("rubble", x, z, w, d, 0.3, 0, R.random() * 6)
    elif K == "plant":
        if max(w, d) < 1.1:
            put("plant", x, z, w, d, 0.55, 0, R.random() * 6, vary((1, 1, 1)), "props")
        else:
            bush(x, z, max(w, d) / 2)
    else:  # something small and round, by its words
        r = (w + d) / 4
        t = radians(o.get("turn", 0)) + (0 if lay else pi / 2)
        e_ = lambda p, q_: (x + p * cos(t) - q_ * sin(t), z + p * sin(t) + q_ * cos(t))
        L, S = max(w, d), min(w, d)
        if "pan" in word.split() or "skillet" in word:
            g = S * 0.46
            f_ = -1 if o["faces"] in ("west", "north") else 1
            p = e_(-f_ * (L / 2 - g), 0)
            ring(*p, g * 0.86, g, b, b + 0.09, "iron")
            disc(*p, g * 0.9, b, b + 0.03, "iron", n=24)
            box(*e_(f_ * (L / 2 - (L - 2 * g) / 2), 0), max(0.12, L - 2 * g), 0.06, b + 0.05, b + 0.08, "iron", t)
            continue
        if "anvil" in word:
            disc(x, z, S * 0.48, 0, 0.34, "bark", n=16)
            box(x, z, L * 0.62, S * 0.34, 0.34, 0.56, "iron", t, bevel=0.02)
            box(*e_(L * 0.38, 0), L * 0.24, S * 0.18, 0.44, 0.55, "iron", t, bevel=0.04)
            continue
        if "bellows" in word:
            [
                box(
                    *e_(L * (-0.28 + 0.17 * i), 0),
                    L * 0.18,
                    S * (0.86 - 0.2 * i),
                    0.02,
                    0.20,
                    "bark",
                    t,
                    c=(0.45, 0.22, 0.10),
                    bevel=0.03,
                )
                for i in range(4)
            ]
            box(*e_(L * 0.42, 0), L * 0.18, 0.06, 0.08, 0.14, "iron", t)
            continue
        if "grind" in word or "whetstone" in word:
            box(x, z, L * 0.9, S * 0.6, 0.0, 0.22, "darkwood", t, bevel=0.02)
            box(x, z, L * 0.7, 0.16, 0.1, 0.60, "slab", t, c=(1.5, 1.45, 1.35), bevel=0.05)
            box(x, z, 0.06, S * 0.9, 0.34, 0.40, "iron", t)
            continue
        if "hatch" in word or "trapdoor" in word:
            [box(x + (j - 1.5) * w / 4, z, w / 4 - 0.012, d, 0.01, 0.05, "plank", c=c) for j in range(4)]
            [box(x, z + s * d * 0.3, w, 0.07, 0.05, 0.065, "iron") for s in (-1, 1)]
            ring(x, z + d * 0.12, 0.05, 0.075, 0.05, 0.07, "iron")
            continue
        if any(k in word for k in ("jug", "pitcher", "mug", "vase", "bottle", "pot")):
            lathe_ = [
                disc(x, z, r * k_, b + p_, b + q_, "isle", c=c, n=20, bevel=0.008)
                for k_, p_, q_ in ((0.7, 0, 0.06), (0.95, 0.06, 0.15), (0.6, 0.15, 0.22))
            ]
            disc(x, z, r * 0.45, b + 0.215, b + 0.225, "dark", n=16, bevel=0)
        else:
            disc(x, z, r, b, b + 0.025, "isle", c=c, n=28, bevel=0.008)
            ring(x, z, r * 0.82, r, b + 0.02, b + 0.05, "isle", c=tuple(1.2 * v for v in c))
            if any(k in word for k in ("fruit", "food", "bread")):
                [
                    ball(
                        x + r * 0.5 * cos(t) * e,
                        b + 0.07,
                        z + r * 0.5 * sin(t) * e,
                        r * 0.24,
                        "isle",
                        c=R.choice(((0.35, 0.03, 0.02), (0.45, 0.16, 0.02), (0.10, 0.16, 0.03))),
                        sub=2,
                    )
                    for t, e in [(tau * j / 7, 1) for j in range(7)] + [(0, 0)]
                ]
            if "bowl" in word and "water" in word or "offering" in word:
                disc(x, z, r * 0.8, b + 0.02, b + 0.035, "teal", n=24, bevel=0)
    if top:
        TOP[o["id"]] = (rect(o), top)
sky(
    (0.50, 0.50, 0.54),
    0.55,
    1,
    1.0 if HOUR in ("underground", "night") else 1.8,
    (30, -26) if HOUR != "dusk" else (56, -34),
    (0.92, 0.94, 1) if HOUR != "dusk" else (1, 0.84, 0.66),
    0.35 if HOUR != "dusk" else 0.06,
)
SC["exposure"] = 1.25
save(NAME)
