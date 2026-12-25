"""Step 5: [V=-b] [ONLY=0] python3 paint.py <out folder> <name>. Writes the painting brief from plan.json and direction.json, and paints both views over the renders. Billed: two Sunburst frames."""

import json, os, sys
from pathlib import Path
from PIL import Image

H = Path(__file__).resolve().parent
F, N = H / sys.argv[1], sys.argv[2]
sys.path.insert(0, str(H))
import ai, limits

O = F / "win"
A = json.load(open(F / "plan.json"))
V = os.environ.get("V", "")
G = json.load(open(F / "direction.json"))
LAND = A.get("ground", "rock") != "rock"
WOOD = A.get("floor") == "planks"
TIMBER = A.get("wall") == "timber"
HOUR = A.get("hour", "underground")


def part(r):
    L = {}
    [
        L.setdefault(o["label"] + (f" ({o['on_top']})" if o["on_top"] not in ("", "empty", "flame") else ""), 0)
        for o in A["objects"]
        if r["x0"] <= o["x"] <= r["x1"] and r["y0"] <= o["y"] <= r["y1"]
    ]
    return f"{r['name']} ({r['purpose'].rstrip('.').lower()}): " + ", ".join(L)


R = {g["name"]: g for g in G["rooms"]}


def rich(r):
    g = R.get(r["name"])
    return part(r) + (
        f". Its stone: {g['stone']} Its history: {g['wear']} Its small dressing: {' '.join(g['dressing'])} Its light: {g['light']}"
        if g
        else ""
    )


C = R.get("Corridors")
Y = R.get("Outside")
inside = lambda o: any(r["x0"] <= o["x"] <= r["x1"] and r["y0"] <= o["y"] <= r["y1"] for r in A["rooms"])
YARD = (
    " / Outside: "
    + ", ".join(o["label"] for o in A["objects"] if not inside(o))
    + (f". Its ground: {Y['stone']} {Y['wear']} {' '.join(Y['dressing'])} {Y['light']}" if Y else "")
    if LAND
    else ""
)
FLOORS = (
    "The floor is made of worn wooden boards, laid in one panel per square of the grid, each panel different in tone and wear, with a clean dark joint around every square so the squares are easy to count."
    if WOOD
    else "The floor is one single large worn flagstone per square of the grid, each one different in tone, height and wear, chipped, with clean dark joints so the squares are easy to count; never smaller tiles inside a square."
)
WALLS = (
    "Walls are thick old beams of squared timber seen from above, with grain, cracks and pegs, and a post at each corner; where image 1 has a thinner bar in a wall, that is a glazed window, and it stays a window."
    if TIMBER
    else "Walls are courses of thick cut blocks with worn, bevelled, uneven tops, darker than in image 1, with moss, cracks and damp in their joints."
)
side_ = (
    lambda p, q: ("north" if p[1] < A["d"] * 0.4 else "south")
    if abs(p[1] - q[1]) < abs(p[0] - q[0])
    else ("west" if p[0] < A["w"] / 2 else "east")
)
DO = [d for d, k in zip(A["doors"], A.get("openings") or []) if k == "door"]
if DO:
    WALLS += (
        " The ways in are open, with no leaf and nothing in them: "
        + "; ".join(
            f"a door {max(abs(p[0] - q[0]), abs(p[1] - q[1])):.0f} square wide in the {side_(p, q)} wall, {(p[0] + q[0]) / 2 / A['w'] * 100:.0f}% across and {(p[1] + q[1]) / 2 / A['d'] * 100:.0f}% down the picture"
            for p, q in DO[:12]
        )
        + ": each is an empty gap in the wall between two posts, with a worn wooden sill flat on the ground, where a person walks through. Paint no door, no glass and no bar across it: the game adds its own door."
    )
AROUND = (
    "Outside the walls lies open ground a person can walk on, with fine blades, low plants, soil and leaves, rich and deep, quieter than the inside. A faint dark line on the ground marks the squares, as image 3 does."
    if LAND
    else "Outside the walls the rock is almost black, quiet, with no light in it."
)
LIGHTS = (
    "low and dramatic. "
    + (
        {
            "day": "Late daylight rakes across the land from one side with long soft shadows, and comes in through the windows in slanted patches.",
            "dusk": "The last low sun rakes across the land with long shadows, and the inside glows warm.",
            "night": "Moonlight lies on the land, cool and quiet.",
        }.get(HOUR, "")
    )
    + " Most of the floor is in deep, readable shade. Each flame of image 1 is a small real flame in its own holder, and its warm light pools on what is near it and dies out within three squares, raking across the relief."
)
S = f"""Paint over image 1. Image 1 is a 3D block model of a playable tabletop battle map, taken by the game's own camera: {A["place"]} It fixes the camera, and the place, size and shape of every element. Keep every wall, wall end, door, opening, floor square, piece of furniture, lamp and water edge exactly where image 1 has it, at the same size. Remove nothing, close no passage. @CAM@
Image 1 gives only places and shapes: its plain, pale, clean surfaces and its even light are those of an unfinished model. Turn it into a finished masterpiece, the most beautiful map of the game. Image 2 is another map of the same game and sets the level to reach: the depth of its darks, its cold deep colours against pools of golden firelight, its coloured light, the relief of every block, the wear, the moss, the density of fine detail. Match that depth, contrast and richness fully. Take none of its objects. Image 3 is the flat map this one was made from: it only shows what each object is and the colour of its cloth and wood.@MATCH@
MOOD: {G["mood"]}
MATERIALS: {G["walls"]} {G["floor"]} {G["outside"]} {FLOORS} {WALLS} {AROUND}
THINGS: every object is hand made, old and used, with grain, dents, folds, stitches and shine where hands touched it. Every object is seen from the camera of image 1, from above, standing upright on the floor: never lying on its back, never drawn from the front. A statue is seen from above: the top of its hood, its shoulders, its folds. A person at the table must know every piece at the first look, from above: design it for that view, with its telling parts turned up to the camera and drawn large and clear, and lay on it what its words name. A soft contact shadow under every object, and longer shadows away from the lamps.
LIGHT: {LIGHTS} The second light of each room is quiet and coloured, and it touches the stone around its source. No burnt-out white areas. Physically based, dark heroic fantasy. Sharp everywhere, no blur, no vignette, no haze. No people, no creatures, no text, no labels, no grid lines drawn on top, no border.
SMALL DRESSING lies flat on the floor or against a wall, small and never in a doorway. It hides no joint of the grid for long and adds no furniture.
THE ROOMS: {" / ".join(map(rich, A["rooms"]))}{YARD}{(" / Corridors: " + C["stone"] + " " + C["wear"] + " " + " ".join(C["dressing"]) + " " + C["light"]) if C else ""}"""
CAM = {
    "0": "The camera looks exactly straight down with no perspective at all: no side of any wall is visible.",
    "15": "The camera is tipped by fifteen degrees with no perspective: we see the tops of things and a narrow strip of their south faces, exactly as in image 1.",
}
OLD = F / "before.jpg"
BEFORE = " Image 4 is the finished picture of this same place before its furniture was changed. Keep its stones, its walls, its wear, its colours and its light. The furniture comes from image 1 alone: paint what image 1 shows, where it shows it, and leave clean floor where image 4 has an object that image 1 does not have."
for a in os.environ.get("ONLY", "0 15").split():
    t = F / f"brief-{a}{V}.txt"
    t.write_text(
        S.replace("@CAM@", CAM[a]).replace(
            "@MATCH@",
            (BEFORE if OLD.exists() else "")
            if a == "0"
            else " Image 4 is the finished picture of this same map seen from straight above: the same stones, wear, objects and lights, now seen by the tipped camera of image 1. Match it stone for stone.",
        )
    )
    Image.open(O / f"part-{a}.jpg").convert("RGB").save(F / f"model-{a}.jpg", quality=92)
    r = [F / f"model-{a}.jpg", H / f"reference/{'land' if LAND else 'dungeon'}-{a}.jpg", F / "original.jpg"] + (
        [F / f"painted-0{V}.jpg"] if a == "15" else [OLD] if OLD.exists() else []
    )
    w, h = limits.paint_size(A["w"], A["d"])
    ai.paint(f"painting {a}", t.read_text(encoding="utf-8"), r, f"{w}x{h}", F / f"painted-{a}{V}.jpg")
