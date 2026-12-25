"""Step 6: [V=-c] [LIVE=live] python3 pack.py <out folder> <name> <map.uvtt>. Puts the painted views and their facts in the live engine's format, with walls, doors and flames from the VTT file, in live/."""

import json, os, sys, base64, numpy as np
from pathlib import Path
from PIL import Image

H = Path(__file__).resolve().parent
F, N = H / sys.argv[1], sys.argv[2]
L = H / os.environ.get("LIVE", "live")
L.mkdir(exist_ok=True)
V = os.environ.get("V", "")
VTT = sys.argv[3]
W = F / "win"
A = json.load(open(F / "plan.json"))
w, d = A["w"], A["d"]
BW, BD = max(32, w + 8), max(18, d + 4)
OX, OY = (BW - w) // 2, (BD - d) // 2  # the app's smallest board is 32 by 18 squares


def rock():  # the largest piece of plain rock in the picture: the border around the map is made from it
    q = 10
    b = np.zeros((d * q, w * q), bool)
    for l in A["walls"] + A["doors"]:
        for (x0, y0), (x1, y1) in zip(l, l[1:]):
            for t in np.linspace(0, 1, int(max(abs(x1 - x0), abs(y1 - y0)) * q * 2) + 2):
                X, Y = int((x0 + (x1 - x0) * t) * q), int((y0 + (y1 - y0) * t) * q)
                b[max(0, Y - 3) : Y + 4, max(0, X - 3) : X + 4] = True
    for p in A["objects"]:  # firelight on the ground must not repeat in the border
        if p["kind"] in ("campfire", "brazier", "torch"):
            b[
                max(0, int((p["y"] - 3) * q)) : int((p["y"] + 3) * q),
                max(0, int((p["x"] - 3) * q)) : int((p["x"] + 3) * q),
            ] = True
    for p in A["objects"]:
        b[
            max(0, int((p["y"] - p["d"] / 2 - 0.3) * q)) : int((p["y"] + p["d"] / 2 + 0.3) * q) + 1,
            max(0, int((p["x"] - p["w"] / 2 - 0.3) * q)) : int((p["x"] + p["w"] / 2 + 0.3) * q) + 1,
        ] = True
    o = np.zeros_like(b)
    o[0] = o[-1] = True
    o[:, 0] = o[:, -1] = True
    o &= ~b
    while True:
        n = o.copy()
        n[1:] |= o[:-1]
        n[:-1] |= o[1:]
        n[:, 1:] |= o[:, :-1]
        n[:, :-1] |= o[:, 1:]
        n &= ~b
        if (n == o).all():
            break
        o = n
    global CLEAN, PIECE
    near_ = o.copy()
    near_[[0, 1, 2, -3, -2, -1]] = True
    near_[:, [0, 1, 2, -3, -2, -1]] = True
    near_ &= ~b
    for PIECE in (3, 2.5, 2, 1.6):  # the largest square piece of plain ground that fits in enough places
        m = int(PIECE * q)
        CLEAN = [
            (x / q, y / q)
            for y in range(0, d * q - m + 1, 2)
            for x in range(0, w * q - m + 1, 2)
            if near_[y : y + m, x : x + m].all()
        ]
        if len(CLEAN) > 60:
            break
    o[:3] = o[-3:] = False
    o[:, :3] = o[:, -3:] = False
    h = np.zeros(w * q, int)
    best = (0,)
    for y in range(d * q):
        h = np.where(o[y], h + 1, 0)
        st = []
        for x in range(w * q + 1):
            c = h[x] if x < w * q else 0
            i = x
            while st and st[-1][1] >= c:
                i, k = st.pop()
                W_, H_ = x - i, k
                if min(W_, H_) >= 12 and W_ * H_ > best[0]:
                    best = (W_ * H_, i / q, (y - k + 1) / q, x / q, (y + 1) / q)
            st.append((i, c))
    return best[1:] if len(best) > 1 else (0, 0, 1.5, 1.5)


ROCK = rock()


def quilt(
    a, s, H_, W_
):  # new ground from many pieces of the painted ground, each laid at random over the next: no pattern repeats. The same pieces serve both angles and their heights
    R = np.random.default_rng(7)
    m_ = int(PIECE * s)
    st = PIECE * 0.62
    t = np.clip(np.minimum(np.arange(m_) + 0.5, m_ - np.arange(m_) - 0.5) / (0.3 * m_), 0, 1)
    m = np.outer(t, t) ** 2 + 1e-5
    o = np.zeros((H_ + 8 * s, W_ + 8 * s, 3), "f4")
    n = np.zeros(o.shape[:2] + (1,), "f4") + 1e-6
    for y in np.arange(0, H_ / s + 4, st):
        for x in np.arange(0, W_ / s + 4, st):
            u, v = CLEAN[R.integers(len(CLEAN))]
            jx, jy = R.uniform(0, 0.3, 2)
            p = a[int(v * s) : int(v * s) + m_, int(u * s) : int(u * s) + m_]
            Y, X = int((y + jy) * s), int((x + jx) * s)
            k = m * R.uniform(0.3, 1.7)
            o[Y : Y + p.shape[0], X : X + p.shape[1]] += p * k[: p.shape[0], : p.shape[1], None]
            n[Y : Y + p.shape[0], X : X + p.shape[1]] += k[: p.shape[0], : p.shape[1], None]
    return (o / n)[2 * s : 2 * s + H_, 2 * s : 2 * s + W_]


def board(im, s, feather):
    a = np.asarray(im.convert("RGB").resize((w * s, d * s), Image.LANCZOS)).astype("f4")
    r = a[int(ROCK[1] * s) : int(ROCK[3] * s), int(ROCK[0] * s) : int(ROCK[2] * s)]
    r = np.concatenate([r, r[:, ::-1]], 1)
    r = np.concatenate([r, r[::-1]], 0)
    o = np.tile(r, (BD * s // r.shape[0] + 2, BW * s // r.shape[1] + 2, 1))[: BD * s, : BW * s].copy()
    o = quilt(a, s, BD * s, BW * s) if len(CLEAN) > 20 else o
    x = np.minimum(np.arange(w * s), np.arange(w * s)[::-1])
    y = np.minimum(np.arange(d * s), np.arange(d * s)[::-1])
    m = np.clip(np.minimum(x[None], y[:, None]) / (feather * s), 0, 1)[..., None]
    c = (slice(OY * s, (OY + d) * s), slice(OX * s, (OX + w) * s))
    o[c] = o[c] * (1 - m) + a * m
    return Image.fromarray(o.round().astype("u1"))


S = max(100, min(160, 6144 // BW))
for a in ("0", "15"):
    board(Image.open(F / f"painted-{a}{V}.jpg"), S, 0.9).save(L / f"plate-{a}.webp", quality=86)
    board(Image.open(W / f"part-{a}-s.png"), 60, 0.3).save(L / f"facts-{a}.png")
Image.new("RGB", (BW, BD), (128, 128, 0)).save(L / "flow.png")
v = json.load(open(VTT))
hz = dict(torch=0.86, brazier=0.62, candles=0.75, campfire=0.2, hearth=0.17)
G = (A.get("openings") or []) + ["door"] * len(v["portals"])
GAP = [[[p["x"] + OX, p["y"] + OY] for p in q["bounds"]] for q in v["portals"]]
WALLS = [[[p["x"] + OX, p["y"] + OY] for p in l] for l in v["line_of_sight"]]
DOORS = [q for q, g in zip(GAP, G) if g == "door"]
WINDOWS = [q for q, g in zip(GAP, G) if g == "window"]
# Which squares one can stand on: everything one can walk to with every door open, less what a large object fills. No doorway is ever closed by an object, and no object cuts a place off.
SEG = [(a, b) for l in WALLS + WINDOWS for a, b in zip(l, l[1:])]


def cross(p, q):
    f = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    return any(f(p, q, a) * f(p, q, b) < 0 and f(a, b, p) * f(a, b, q) < 0 for a, b in SEG)


def near(x, y):
    return [
        (x + i, y + j)
        for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1))
        if 0 <= x + i < BW and 0 <= y + j < BD and not cross((x + 0.5003, y + 0.4998), (x + i + 0.5003, y + j + 0.4998))
    ]


LINKS = {(x, y): near(x, y) for x in range(BW) for y in range(BD)}


def flood(start, shut=()):
    seen = {s for s in start if s not in shut}
    q = list(seen)
    while q:
        for n in LINKS[q.pop()]:
            if n not in seen and n not in shut:
                seen.add(n)
                q.append(n)
    return seen


ROOMS = [(int((r["x0"] + r["x1"]) / 2) + OX, int((r["y0"] + r["y1"]) / 2) + OY) for r in A["rooms"]]
LAND = A.get("ground", "rock") != "rock"
OPEN = flood(ROOMS + ([(0, 0), (BW - 1, 0), (0, BD - 1), (BW - 1, BD - 1)] if LAND else []))
FLAT = {"rug", "stairs", "water", "bones", "rubble", "chair", "stool", "candles", "torch", "lantern", "pot", "plant"}
LOW = (
    "gold gems crown dragon-eggs spellbook crystal-ball chains web skeleton grate trapdoor lever pressure-plate".split()
)
DOORWAY = {
    (int(m[0] + i * n[0]), int(m[1] + i * n[1]))
    for a, b in DOORS
    for m, n in [
        (
            ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2),
            (
                (b[1] - a[1]) / max(1e-6, abs(b[1] - a[1]) + abs(b[0] - a[0])),
                (b[0] - a[0]) / max(1e-6, abs(b[1] - a[1]) + abs(b[0] - a[0])),
            ),
        )
    ]
    for i in (-0.5, 0.5)
}


def filled(o):
    x0, x1, y0, y1 = (
        o["x"] + OX - o["w"] / 2,
        o["x"] + OX + o["w"] / 2,
        o["y"] + OY - o["d"] / 2,
        o["y"] + OY + o["d"] / 2,
    )
    return {
        (x, y)
        for x in range(int(x0), int(x1) + 1)
        for y in range(int(y0), int(y1) + 1)
        if max(0, min(x + 1, x1) - max(x, x0)) * max(0, min(y + 1, y1) - max(y, y0)) > 0.5 and (x, y) not in DOORWAY
    }


SHUT = set()
kept = []
for o in A["objects"]:
    if o["kind"] in FLAT or o.get("piece") in LOW:
        continue
    f = filled(o)
    was, now = OPEN - SHUT, flood([next(iter(DOORWAY or set(ROOMS)))], SHUT | f) if f else set()
    if (
        f
        and len(was - f - now)
        and len((OPEN - SHUT) - flood([next(iter(DOORWAY or set(ROOMS)))], SHUT)) < len(was - f - now)
    ):
        kept.append(o["label"])
        continue  # it would cut squares off: one may walk past it
    SHUT |= f
FLOOR = ["".join("K" if (x, y) in OPEN and (x, y) not in SHUT else "." for x in range(BW)) for y in range(BD)]
r0 = A["rooms"][0]
GO = sorted((OPEN - SHUT) & flood(ROOMS + list(DOORWAY), SHUT), key=lambda c: 0)
door0 = next(iter(sorted(DOORWAY)), ROOMS[0])
TEAM = sorted(
    GO,
    key=lambda c: abs(c[0] - door0[0] + 1.2)
    + abs(c[1] - door0[1]) * 1.01
    + (
        6
        if any(r["x0"] + OX <= c[0] < r["x1"] + OX and r["y0"] + OY <= c[1] < r["y1"] + OY for r in A["rooms"]) and LAND
        else 0
    )
    + (4 if c in DOORWAY else 0),
)[:4]
json.dump(
    dict(
        w=BW,
        d=BD,
        walls=WALLS,
        doors=DOORS,
        windows=WINDOWS,
        floor=FLOOR,
        team=TEAM,
        rooms=[[r["name"], r["x0"] + OX, r["y0"] + OY, r["x1"] + OX, r["y1"] + OY] for r in A["rooms"]],
        fires=[[round(o["x"] + OX, 2), round(o["y"] + OY, 2), hz[o["kind"]]] for o in A["objects"] if o["kind"] in hz],
        hour=A.get("hour", "underground"),
    ),
    open(L / "map.json", "w"),
)
print(
    "rock",
    [round(v, 1) for v in ROCK],
    "team",
    TEAM,
    "walk past",
    kept,
    {p.name: p.stat().st_size // 1024 for p in L.iterdir()},
)
print("\n".join(FLOOR))
