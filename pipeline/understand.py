"""Steps 1 to 3: python3 understand.py <map.uvtt> <out folder>. Code reads the exact walls and doors; one vision model names the rest with the words of our 3D kit; code checks the answer. Knows nothing about any particular map."""

import base64, io, json, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

H = Path(__file__).resolve().parent
sys.path.insert(0, str(H))
import ai

f, out = sys.argv[1], Path(sys.argv[2])
out.mkdir(exist_ok=True)
V = json.load(open(f))
R = V["resolution"]
W, D = int(R["map_size"]["x"]), int(R["map_size"]["y"])
k = R["pixels_per_grid"]
im = Image.open(io.BytesIO(base64.b64decode(V["image"]))).convert("RGB")
im.save(out / "original.jpg", quality=93)
walls = [[[p["x"], p["y"]] for p in l] for l in V["line_of_sight"]]
doors = [[[p["x"], p["y"]] for p in d["bounds"]] for d in V["portals"]]
# the picture the model sees: a ruler in squares on all four sides
m = 60
c = Image.new("RGB", (im.width + 2 * m, im.height + 2 * m), "white")
c.paste(im, (m, m))
g = ImageDraw.Draw(c)
F = ImageFont.load_default(30)
for x in range(W + 1):
    [g.text((m + x * k, y), str(x), "black", F, anchor="mm") for y in (m / 2, im.height + 1.5 * m)]
    g.line((m + x * k, m, m + x * k, m + im.height), (255, 255, 255), 1)
for y in range(D + 1):
    [g.text((x, m + y * k), str(y), "black", F, anchor="mm") for x in (m / 2, im.width + 1.5 * m)]
    g.line((m, m + y * k, m + im.width, m + y * k), (255, 255, 255), 1)
for i, (p, q) in enumerate(
    doors
):  # each opening wears its number beside it, so that none is confused with its neighbour
    X, Y = m + (p[0] + q[0]) / 2 * k, m + (p[1] + q[1]) / 2 * k
    u = max(1e-6, ((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2) ** 0.5)
    X += (q[1] - p[1]) / u * 0.55 * k
    Y -= (q[0] - p[0]) / u * 0.55 * k
    g.ellipse([X - 26, Y - 26, X + 26, Y + 26], fill=(230, 0, 90), outline="white", width=3)
    g.text((X, Y), str(i), "white", F, anchor="mm")
b = io.BytesIO()
c.save(b, "JPEG", quality=92)
KIND = "bed table stool bench chest barrel crate sacks shelf rug pool well statue altar stairs torch brazier candles column rubble plant tree chair hearth campfire tent woodpile pot lantern other".split()
en = lambda s: dict(type="string", enum=s.split())
n = dict(type="number")
t = dict(type="string")
obj = lambda **p: dict(type="object", properties=p, required=list(p), additionalProperties=False)
schema = obj(
    place=t,
    stone=t,
    ground=en("rock grass earth sand snow paving water"),
    wall=en("stone timber plaster"),
    floor=en("flagstone planks earth"),
    hour=en("underground day dusk night"),
    openings=dict(type="array", items=obj(number=dict(type="integer"), looks=t, shows=en("door window arch"))),
    rooms=dict(type="array", items=obj(name=t, purpose=t, x0=n, y0=n, x1=n, y1=n)),
    objects=dict(
        type="array",
        items=obj(
            kind=dict(type="string", enum=KIND),
            label=t,
            x=n,
            y=n,
            w=n,
            d=n,
            faces=dict(type="string", enum=["north", "south", "east", "west", "none"]),
            colour=t,
            turn=n,
            on_top=t,
            sure=n,
        ),
    ),
)
ask = f"""This is a top-down battle map, {W} by {D} squares, with a ruler in squares on its sides (x to the right, y down). Its walls (polylines) and doors (segments), in squares, are exact: walls {json.dumps(walls)}, doors {json.dumps(doors)}. Do not list walls or doors as objects. Each of these openings has its number, from 0, in a red disc beside it. openings gives every number once, looks says in a few words what is drawn in the gap itself, and shows says what it is: a door, a window, or an open arch. Windows of one house look alike, often with small posts, panes or shutters; the opening that looks different from them, wider or plain, is its door. A house has at least one door. ground is what lies outside the walls; rock means solid and closed. wall and floor are the materials inside. hour is the light of the scene.
List every room, then every object you can see, indoors and outdoors, one entry for each object, none skipped, none invented, never the same thing twice, and never a small thing that lies on a table as an entry when on_top of the table already names it. x and y are the centre of the object, w its size from west to east, d its size from north to south, read on the ruler to a tenth of a square. A pool is its water only. kind is the closest word; use other when none fits. label says what it is in a few words. faces is where its front or foot looks: for a bed, the foot; for stairs, the side one goes down toward; for a shelf, the room. turn is how many degrees clockwise the object is rotated from the grid, 0 when it is straight. A tent is its cloth only. Near a fire, a round thing with two small handles is a pot and one with a long handle is a pan (other); neither is a stool. A square box with a lid, bands or metal corners is a chest, even when it is drawn from straight above. A small bright thing in a metal frame is a lantern: look for every one, also outside. colour is a hex code of its main colour. on_top names what lies on it, or is empty. sure is 0 to 1. place says in one sentence what this place is; stone describes its walls and floor."""
a = ai.ask("reading", ask, b.getvalue(), schema)
seen = {o["number"]: o["shows"] for o in a["openings"]}
assert sorted(seen) == list(range(len(doors))), "an opening was not read"
a["openings"] = [seen[i] for i in range(len(doors))]
import re

for o in a["objects"]:  # the 3D step reads this code, so a word such as "brown" becomes a plain wood tone
    if not re.fullmatch(r"#[0-9a-fA-F]{6}", o["colour"]):
        o["colour"] = "#8a6b48"
a.update(w=W, d=D, walls=walls, doors=doors)
json.dump(a, open(out / "plan.json", "w"), indent=1)
z = im.copy()
g = ImageDraw.Draw(z)
F = ImageFont.load_default(20)
for i, o in enumerate(a["objects"], 1):
    X = [(o["x"] - o["w"] / 2) * k, (o["y"] - o["d"] / 2) * k, (o["x"] + o["w"] / 2) * k, (o["y"] + o["d"] / 2) * k]
    g.rectangle(X, outline="white", width=4)
    g.rectangle(X, outline="black", width=1)
    g.text((X[0] + 4, X[1] + 2), f"{i} {o['kind']}", "white", F, stroke_width=3, stroke_fill="black")
z.save(out / "read.jpg", quality=88)
print(len(a["rooms"]), "rooms", len(a["objects"]), "objects")
