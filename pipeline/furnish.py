"""The furniture of a map, placed before the painting. Free: it renders nothing and calls no model.
node server/tools.mjs pipeline/furnish.py <map folder> <objects.json> [<new folder>]

Each object is one of the map ({"id": 7, "x": …, "y": …, "turn": 90}) or a new piece ({"piece": "throne", "x": …, "y": …, "turn": 0}).
What is not in the list leaves the room. A finished map is never touched: it is copied to a new folder, and its painting guides the new one."""

import json, re, shutil, sys
from pathlib import Path

from PIL import Image

import plan

KIT = Path(__file__).resolve().parents[1] / "app/furniture"
MOST = 400
SIDES = ["south", "west", "north", "east"]
PIECES = {v["id"]: v for v in json.load(open(KIT / "index.json", encoding="utf-8"))}
NAMED = {p["piece"]: p for p in json.load(open(Path(__file__).with_name("kit") / "pieces.json", encoding="utf-8"))}


def turned(o, turn):
    """The same object after quarter turns, clockwise from above."""
    o = dict(o)
    n = turn // 90 % 4
    if n % 2:
        o["w"], o["d"] = o["d"], o["w"]
    if o["faces"] in SIDES:
        o["faces"] = SIDES[(SIDES.index(o["faces"]) + n) % 4]
    else:
        o["turn"] = (o.get("turn", 0) + 90 * n) % 360
    return o


def new(v, x, y, turn):
    kinds = NAMED[v["id"]]["kinds"] if v["id"] in NAMED else [v["kind"]]
    kind = v.get("kind") or next((k for k in ("table", "rug") if k in kinds), "other")
    o = dict(kind=kind, label=v["name"].lower(), piece=v["id"], x=x, y=y, w=v["w"], d=v["d"], faces="south")
    return turned(o | dict(colour=v["colour"], turn=0, on_top="", sure=1), turn)


def arrange(P, wanted):
    """The new list of objects. Refuses, in plain words, what cannot stand in the room."""
    if not isinstance(wanted, list) or len(wanted) > MOST:
        sys.exit("This map is full.")
    old, out = {o["id"]: o for o in P["objects"]}, []
    for q in wanted:
        ok = isinstance(q, dict) and plan.number(q.get("x")) and plan.number(q.get("y"))
        if not ok or q.get("turn", 0) not in (0, 90, 180, 270) or isinstance(q.get("turn"), bool):
            sys.exit("The furniture of this map cannot be read.")
        x, y, turn = round(q["x"], 3), round(q["y"], 3), q.get("turn", 0)
        if isinstance(q.get("piece"), str) and q["piece"] in PIECES:
            o = new(PIECES[q["piece"]], x, y, turn)
        elif isinstance(q.get("id"), int) and q["id"] in old:
            was = old.pop(q["id"])
            o = turned(was, turn) | dict(x=x, y=y)
            if (x, y, turn) == (round(was["x"], 3), round(was["y"], 3), 0):
                out.append(was)
                continue
        else:
            sys.exit("The furniture of this map cannot be read.")
        if plan.stands(o, P):
            sys.exit(o["label"] + ": " + plan.stands(o, P))
        out.append(o)
    return out


def flat(P, objects, before):
    """The flat map with its new furniture: the painter reads colours from it."""
    im, k = before.copy(), before.width / P["w"]
    box = lambda o, g=0.0: [
        round(v * k)
        for v in (o["x"] - o["w"] / 2 - g, o["y"] - o["d"] / 2 - g, o["x"] + o["w"] / 2 + g, o["y"] + o["d"] / 2 + g)
    ]
    gone = [o for o in P["objects"] if not any(o is v for v in objects)]
    for o in gone:
        a, b, c, d = box(o, 0.05)
        rim = im.crop(box(o, 0.3)).resize((9, 9)).convert("RGB")
        ring = sorted(rim.getpixel((x, y)) for x in range(9) for y in range(9) if x in (0, 8) or y in (0, 8))
        im.paste(ring[len(ring) * 2 // 3], (a, b, c, d))
    cut = {o["id"]: o for o in gone}
    for o in objects:
        if any(o is v for v in P["objects"]):
            continue
        if "piece" in o:
            v = PIECES[o["piece"]]
            t = Image.open(KIT / (v["id"] + ".webp")).convert("RGBA").resize((round(v["side"] * k),) * 2)
            t = t.rotate(-90 * SIDES.index(o["faces"]))
        else:
            was = cut[o["id"]]
            t = before.crop(box(was)).convert("RGBA")
            if was["faces"] in SIDES:
                t = t.rotate(90 * (SIDES.index(was["faces"]) - SIDES.index(o["faces"])), expand=True)
            else:
                t = t.rotate(was.get("turn", 0) - o.get("turn", 0), expand=True)
        im.paste(t, (round(o["x"] * k - t.width / 2), round(o["y"] * k - t.height / 2)), t)
    return im


if __name__ == "__main__":
    F, wanted = Path(sys.argv[1]).resolve(), json.load(open(sys.argv[2], encoding="utf-8"))
    P = json.load(open(F / "plan.json", encoding="utf-8"))
    objects = arrange(P, wanted)
    if len(sys.argv) > 3:
        G = Path(sys.argv[3]).resolve()
        if not re.fullmatch(r"[a-z][a-z0-9-]{1,39}", G.name) or G.exists():
            sys.exit("This map exists already.")
        G.mkdir()
        for f in ("map.uvtt", "original.jpg", "direction.json"):
            shutil.copy2(F / f, G / f)
        shutil.copytree(F / "bare", G / "bare")
        shutil.copy2(F / "painted-0.jpg", G / "before.jpg")
        title = json.load(open(F / "report.json", encoding="utf-8"))["title"]
        json.dump(dict(title=title), open(G / "room.json", "w"))
        F = G
    elif len(objects) == len(P["objects"]) and all(a is b for a, b in zip(objects, P["objects"])):
        sys.exit(0)  # nothing moved: every step already done stays done
    flat(P, objects, Image.open(F / "original.jpg").convert("RGB")).save(F / "original.jpg", quality=93)
    P["objects"] = [o | dict(id=i) for i, o in enumerate(objects, 1)]
    json.dump(P, open(F / "plan.json", "w"), indent=1)
    (F / "boxed").touch()
    (F / "map.blend").unlink(missing_ok=True)
    shutil.rmtree(F / "win", ignore_errors=True)
    for f in ("painted-0.jpg", "painted-15.jpg", "drawn-0.jpg", "drawn-15.jpg"):
        (F / f).unlink(missing_ok=True)
    print(len(objects), "objects")
