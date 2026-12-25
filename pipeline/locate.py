"""Step 3: python3 locate.py <out folder>. A close look at each room gives the exact box of each object; code then removes what stands on a door or in a wall. Writes plan.json again (boxes) and read.jpg."""

import io, json, re, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

H = Path(__file__).resolve().parent
sys.path.insert(0, str(H))
import ai

O = Path(sys.argv[1])
A = json.load(open(O / ("first.json" if (O / "first.json").exists() else "plan.json")))
json.dump(A, open(O / "first.json", "w"), indent=1)
im = Image.open(O / "original.jpg").convert("RGB")
k = im.width / A["w"]
for i, o in enumerate(A["objects"], 1):
    o["id"] = i
rooms = [
    (r["name"], max(0, r["x0"] - 0.6), max(0, r["y0"] - 0.6), min(A["w"], r["x1"] + 0.6), min(A["d"], r["y1"] + 0.6))
    for r in A["rooms"]
]
groups = [
    (r, [o for o in A["objects"] if r[1] + 0.3 <= o["x"] <= r[3] - 0.3 and r[2] + 0.3 <= o["y"] <= r[4] - 0.3])
    for r in rooms
]
left = [o for o in A["objects"] if not any(o in g for _, g in groups)]
near = []
for o in left:  # things outside the rooms are looked at together with their neighbours
    N = [g for g in near if any(abs(o["x"] - p["x"]) < 2.6 and abs(o["y"] - p["y"]) < 2.6 for p in g)]
    near = [g for g in near if g not in N] + [sum(N, []) + [o]]
groups += [
    (
        (
            "outside",
            max(0, min(o["x"] - o["w"] / 2 for o in g) - 1),
            max(0, min(o["y"] - o["d"] / 2 for o in g) - 1),
            min(A["w"], max(o["x"] + o["w"] / 2 for o in g) + 1),
            min(A["d"], max(o["y"] + o["d"] / 2 for o in g) + 1),
        ),
        g,
    )
    for g in near
]
n = dict(type="integer")
KIND = re.search(r'KIND = "(.*?)"', (H / "understand.py").read_text())[1].split()
I = dict(
    type="object",
    properties={
        **{q: n for q in ("id", "left", "top", "right", "bottom")},
        "kind": dict(type="string", enum=KIND),
        "label": dict(type="string"),
    },
    required=["id", "left", "top", "right", "bottom", "kind", "label"],
    additionalProperties=False,
)
schema = dict(
    type="object", properties=dict(boxes=dict(type="array", items=I)), required=["boxes"], additionalProperties=False
)


def look(g):
    (name, x0, y0, x1, y1), L = g
    if not L:
        return []
    c = im.crop([round(v * k) for v in (x0, y0, x1, y1)])
    z = 1400 / max(c.size)
    c = c.resize((round(c.width * z), round(c.height * z)), Image.LANCZOS)
    b = io.BytesIO()
    c.save(b, "JPEG", quality=93)
    t = (
        f"This top-down picture is {c.width} pixels wide and {c.height} pixels high. Give the tight bounding box, in pixels of this picture, of each of these objects (x to the right, y down): "
        + "; ".join(f"{o['id']}: {o['label']}" for o in L)
        + ". For a wall torch, the box is its flame and handle. For a pool, the water only. For a tent, the cloth only. The names were given from far away and some are wrong: look closely at the shape, the handles and what stands around, and give for each its true kind and label, in a few words. Keep the name when it is right. A brazier burns; a basket of coal or wood is other. A cooking pot, round with two small handles, is pot. A small light in a metal frame is lantern. A square box with a lid, bands or metal corners is chest. An anvil, a pan or a tool is other. Every id once."
    )
    r = ai.ask("close look", t, b.getvalue(), schema)
    f = k * z
    return [
        (
            q["id"],
            x0 + q["left"] / f,
            y0 + q["top"] / f,
            x0 + q["right"] / f,
            y0 + q["bottom"] / f,
            q["kind"],
            q["label"],
        )
        for q in r["boxes"]
    ]


with ThreadPoolExecutor(8) as e:
    res = [r for r in e.map(look, groups) if r]
B = {b[0]: b[1:] for r in res for b in r}
gone = []


def seg(p, a, b):
    L = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2
    t = max(0, min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / L))
    return ((p[0] - a[0] - (b[0] - a[0]) * t) ** 2 + (p[1] - a[1] - (b[1] - a[1]) * t) ** 2) ** 0.5


keep = []
for o in A["objects"]:
    if o["id"] not in B:
        gone.append((o["id"], o["label"], "not found up close"))
        continue
    x0, y0, x1, y1, kd, lb = B[o["id"]]
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    if (kd, lb) != (o["kind"], o["label"]):
        o.update(before=f"{o['kind']}: {o['label']}", kind=kd, label=lb)
    if kd != "torch":  # a thing ends where its wall begins
        for l in A["walls"] + A["doors"]:
            for (ax, ay), (bx, by) in zip(l, l[1:]):
                if abs(ax - bx) < 0.01 and min(ay, by) < cy < max(ay, by) and x0 < ax < x1:
                    x0, x1 = (x0, ax - 0.15) if cx < ax else (ax + 0.15, x1)
                if abs(ay - by) < 0.01 and min(ax, bx) < cx < max(ax, bx) and y0 < ay < y1:
                    y0, y1 = (y0, ay - 0.15) if cy < ay else (ay + 0.15, y1)
    o.update(x=round((x0 + x1) / 2, 2), y=round((y0 + y1) / 2, 2), w=round(x1 - x0, 2), d=round(y1 - y0, 2))
    if o["kind"] not in ("torch", "candles") and any(
        seg((o["x"], o["y"]), a, b) < 0.25
        for (a, b), q in zip(A["doors"], A.get("openings") or ["door"] * 999)
        if q != "window"
    ):
        gone.append((o["id"], o["label"], "stands on a door"))
        continue
    over = lambda p: max(
        0, min(o["x"] + o["w"] / 2, p["x"] + p["w"] / 2) - max(o["x"] - o["w"] / 2, p["x"] - p["w"] / 2)
    ) * max(0, min(o["y"] + o["d"] / 2, p["y"] + p["d"] / 2) - max(o["y"] - o["d"] / 2, p["y"] - p["d"] / 2))
    twin = next((p for p in keep if over(p) > 0.7 * max(o["w"] * o["d"], p["w"] * p["d"])), None)
    if twin:
        gone.append((o["id"], o["label"], f"same place as {twin['id']}"))
        continue
    keep.append(o)
A.update(objects=keep, removed=gone)
json.dump(A, open(O / "plan.json", "w"), indent=1)
z = im.copy()
g = ImageDraw.Draw(z)
F = ImageFont.load_default(20)
for o in keep:
    X = [(o["x"] - o["w"] / 2) * k, (o["y"] - o["d"] / 2) * k, (o["x"] + o["w"] / 2) * k, (o["y"] + o["d"] / 2) * k]
    g.rectangle(X, outline="white", width=4)
    g.rectangle(X, outline="black", width=1)
    g.text((X[0] + 4, X[1] + 2), f"{o['id']} {o['kind']}", "white", F, stroke_width=3, stroke_fill="black")
z.save(O / "read.jpg", quality=88)
print(len(res), "looks", len(keep), "kept; removed", gone)
