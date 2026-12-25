"""npm run plan -- <plan.json> [folder]: checks a map plan written by hand or by an assistant. Free.

With a folder, it also draws the flat map and writes it there as a VTT file, so that the rest of the pipeline treats it like any imported map.
The plan's format is in docs/MAPS.md."""

import base64, io, json, re, sys
from pathlib import Path

from PIL import Image, ImageDraw

import limits

H = Path(__file__).resolve().parent
KIND = re.search(r'KIND = "(.*?)"', (H / "understand.py").read_text(encoding="utf-8"))[1].split()
WORDS = dict(
    ground="rock grass earth sand snow paving water",
    wall="stone timber plaster",
    floor="flagstone planks earth",
    hour="underground day dusk night",
)
TONE = dict(
    rock="#4b4a48",
    grass="#6f8a4c",
    earth="#8a6b48",
    sand="#c9b07a",
    snow="#dfe6ea",
    paving="#8f8d88",
    water="#3f7f95",
    flagstone="#a7a39b",
    planks="#9a6f45",
)


def number(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def stands(o, P):
    """What stops an object from standing at its place, or nothing."""
    x0, x1, y0, y1 = o["x"] - o["w"] / 2, o["x"] + o["w"] / 2, o["y"] - o["d"] / 2, o["y"] + o["d"] / 2
    if not (0 <= x0 and x1 <= P["w"] and 0 <= y0 and y1 <= P["d"]):
        return "leaves the map"
    for j, (a, b) in enumerate(P["doors"]):
        m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
        if (
            P.get("openings", [])[j : j + 1] != ["window"]
            and o["kind"] != "torch"
            and x0 - 0.4 < m[0] < x1 + 0.4
            and y0 - 0.4 < m[1] < y1 + 0.4
        ):
            return f"stands in front of door {j}"
    if o["kind"] not in ("torch", "candles", "shelf"):
        for l in P["walls"]:
            for a, b in zip(l, l[1:]):
                if any(
                    x0 + 0.1 < a[0] + (b[0] - a[0]) * q / 40 < x1 - 0.1
                    and y0 + 0.1 < a[1] + (b[1] - a[1]) * q / 40 < y1 - 0.1
                    for q in range(41)
                ):
                    return "a wall passes through it"


def check(P):
    """Every fault in plain words. An empty list means the plan can be built."""
    bad = []
    need = "w d place stone ground wall floor hour walls doors openings rooms objects".split()
    miss = [k for k in need if k not in P]
    if miss:
        return ["missing: " + ", ".join(miss)]
    w, d = P["w"], P["d"]
    if not (isinstance(w, int) and isinstance(d, int) and 8 <= w <= 64 and 8 <= d <= 54):
        return ["w is 8 to 64 squares and d is 8 to 54 squares, whole numbers"]
    if limits.size_fault(w, d):
        return [limits.size_fault(w, d)]
    for k, v in WORDS.items():
        if P[k] not in v.split():
            bad.append(f"{k} must be one of: {v}")
    on = lambda p: isinstance(p, list) and len(p) == 2 and all(map(number, p)) and 0 <= p[0] <= w and 0 <= p[1] <= d
    for i, l in enumerate(P["walls"]):
        if not (isinstance(l, list) and len(l) > 1 and all(map(on, l))):
            bad.append(f"wall {i} is a list of at least two points [x, y] on the map")
    for i, l in enumerate(P["doors"]):
        if not (isinstance(l, list) and len(l) == 2 and all(map(on, l)) and l[0] != l[1]):
            bad.append(f"door {i} is two different points [x, y] on the map")
    if not bad and limits.line_fault(P["walls"], P["doors"], w, d):
        bad.append(limits.line_fault(P["walls"], P["doors"], w, d))
    if len(P["openings"]) != len(P["doors"]) or any(o not in ("door", "window", "arch") for o in P["openings"]):
        bad.append('openings has one word for each door, in the same order: "door", "window" or "arch"')
    if not P["rooms"]:
        bad.append("at least one room")
    if bad:
        return bad
    for i, r in enumerate(P["rooms"]):
        if (
            not all(number(r.get(k)) for k in ("x0", "y0", "x1", "y1"))
            or not (0 <= r["x0"] < r["x1"] <= w and 0 <= r["y0"] < r["y1"] <= d)
            or not r.get("name")
            or not r.get("purpose")
        ):
            bad.append(f"room {i} needs name, purpose, x0, y0, x1, y1 inside the map")
    names = [r.get("name") for r in P["rooms"]]
    if len(set(names)) < len(names) or {"Corridors", "Outside"} & set(names):
        bad.append('room names are all different, and never "Corridors" or "Outside"')
    walls = [(a, b) for l in P["walls"] for a, b in zip(l, l[1:])]
    away = (
        lambda p, a, b: (
            (
                p[0]
                - a[0]
                - (b[0] - a[0])
                * (
                    t := max(
                        0,
                        min(
                            1,
                            ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1]))
                            / max(1e-9, (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2),
                        ),
                    )
                )
            )
            ** 2
            + (p[1] - a[1] - (b[1] - a[1]) * t) ** 2
        )
        ** 0.5
    )
    for i, (a, b) in enumerate(P["doors"]):
        m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
        if any(away(m, *s) < 0.2 for s in walls):
            bad.append(
                f"door {i}: a wall runs across it. Stop the wall at one side of the door and start it again at the other"
            )
        for e in (a, b):
            if not any(away(e, *s) < 0.15 for s in walls):
                bad.append(f"door {i}: its end {e} touches no wall, so the room leaks there")
    for i, o in enumerate(P["objects"]):
        t = f"object {i} ({o.get('label', 'no label')})"
        if o.get("kind") not in KIND:
            bad.append(f"{t}: kind must be one of: {' '.join(KIND)}")
        if not o.get("label") or not all(number(o.get(k)) for k in "xywd") or o["w"] <= 0 or o["d"] <= 0:
            bad.append(f"{t}: needs label, x, y (its centre), w, d")
            continue
        if o.get("faces") not in ("north", "south", "east", "west", "none"):
            bad.append(f"{t}: faces is north, south, east, west or none")
        if not re.fullmatch(r"#[0-9a-fA-F]{6}", str(o.get("colour"))):
            bad.append(f"{t}: colour is a code such as #8a5a30")
        if not number(o.get("turn", 0)) or not isinstance(o.get("on_top", ""), str):
            bad.append(f"{t}: turn is a number of degrees and on_top is text")
        if stands(o, P):
            bad.append(f"{t}: {stands(o, P)}")
        x0, x1, y0, y1 = o["x"] - o["w"] / 2, o["x"] + o["w"] / 2, o["y"] - o["d"] / 2, o["y"] + o["d"] / 2
        for p in P["objects"][:i]:
            if "rug" in (o.get("kind"), p.get("kind")) or not all(number(p.get(k)) for k in "xywd"):
                continue
            ox = min(x1, p["x"] + p["w"] / 2) - max(x0, p["x"] - p["w"] / 2)
            oy = min(y1, p["y"] + p["d"] / 2) - max(y0, p["y"] - p["d"] / 2)
            if ox > 0.15 and oy > 0.15:
                bad.append(f"{t}: overlaps {p.get('label')}. A small thing on a table goes in the table's on_top")
    return bad


def draw(P, k=70):
    """The flat map: the painter reads the colour and the place of each object from it."""
    im = Image.new("RGB", (P["w"] * k, P["d"] * k), TONE[P["ground"]])
    g = ImageDraw.Draw(im)
    for r in P["rooms"]:
        g.rectangle([r[q] * k for q in ("x0", "y0", "x1", "y1")], fill=TONE[P["floor"]])
    for i in range(P["w"] + 1):
        g.line((i * k, 0, i * k, im.height), fill="#77746e", width=1)
    for i in range(P["d"] + 1):
        g.line((0, i * k, im.width, i * k), fill="#77746e", width=1)
    for o in sorted(P["objects"], key=lambda o: o["kind"] != "rug"):
        t = Image.new("RGBA", (max(2, round(o["w"] * k)), max(2, round(o["d"] * k))))
        q = ImageDraw.Draw(t)
        (
            q.ellipse
            if o["kind"]
            in (
                "stool",
                "barrel",
                "well",
                "brazier",
                "column",
                "plant",
                "tree",
                "campfire",
                "pot",
                "candles",
                "torch",
                "lantern",
                "sacks",
            )
            else q.rectangle
        )([1, 1, t.width - 2, t.height - 2], fill=o["colour"], outline="black", width=2)
        t = t.rotate(-o.get("turn", 0), expand=True)
        im.paste(t, (round(o["x"] * k - t.width / 2), round(o["y"] * k - t.height / 2)), t)
    for l in P["walls"]:
        g.line(
            [(x * k, y * k) for x, y in l],
            fill=dict(stone="#2c2b2a", timber="#4a3018", plaster="#d8cfbd")[P["wall"]],
            width=round(k * 0.3),
            joint="curve",
        )
    for (a, b), o in zip(P["doors"], P["openings"]):
        g.line(
            [a[0] * k, a[1] * k, b[0] * k, b[1] * k],
            fill=dict(door="#8a5a30", window="#a8d4e6", arch=TONE[P["floor"]])[o],
            width=round(k * 0.16),
        )
    return im


def write(P, folder, k=70):
    folder = Path(folder)
    im = draw(P, k)
    im.save(folder / "original.jpg", quality=93)
    b = io.BytesIO()
    im.save(b, "JPEG", quality=93)
    pt = lambda p: dict(x=p[0], y=p[1])
    json.dump(
        dict(
            format=0.3,
            resolution=dict(map_origin=dict(x=0, y=0), map_size=dict(x=P["w"], y=P["d"]), pixels_per_grid=k),
            line_of_sight=[[pt(p) for p in l] for l in P["walls"]],
            portals=[
                dict(
                    position=pt([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]),
                    bounds=[pt(a), pt(b)],
                    rotation=0,
                    closed=True,
                    freestanding=False,
                )
                for a, b in P["doors"]
            ],
            environment=dict(baked_lighting=True, ambient_light="ffffffff"),
            lights=[],
            image=base64.b64encode(b.getvalue()).decode(),
        ),
        open(folder / "map.uvtt", "w"),
    )
    for i, o in enumerate(P["objects"], 1):
        o["id"] = i
        o.setdefault("turn", 0), o.setdefault("on_top", ""), o.setdefault("sure", 1)
    json.dump(P, open(folder / "plan.json", "w"), indent=1)


if __name__ == "__main__":
    P = json.load(open(sys.argv[1], encoding="utf-8"))
    bad = check(P)
    if bad:
        sys.exit("\n".join("- " + b for b in bad))
    if len(sys.argv) > 2:
        Path(sys.argv[2]).mkdir(parents=True, exist_ok=True)
        write(P, sys.argv[2])
    print("The plan is good:", len(P["rooms"]), "rooms,", len(P["objects"]), "objects,", len(P["doors"]), "openings")
