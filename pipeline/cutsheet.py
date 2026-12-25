"""Puts the pictures of cutout.py in the app: one WebP for each piece seen from above,
one sheet of small pictures for the drawer, and the list the app reads.
node server/tools.mjs pipeline/cutsheet.py <folder of cutout.py>"""

import json, os, sys, glob
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageChops

IN = sys.argv[1]
APP = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "app", "furniture")
LIST = os.path.join(APP, "index.json")
items = json.load(open(LIST, encoding="utf-8"))
facts = {}
for f in glob.glob(os.path.join(IN, "facts-*.json")):
    facts |= json.load(open(f))
SMALL, COLUMNS = 144, 11
drawer = Image.new("RGBA", (COLUMNS * SMALL, -(-len(items) // COLUMNS) * SMALL))


def soft_edge(im):
    """A long shadow fades out before the edge of its picture instead of being cut."""
    s, rim = im.width, im.width * 0.06
    ramp = Image.new("L", (s, 1))
    ramp.putdata([round(255 * min(1, (min(x, s - 1 - x)) / rim)) for x in range(s)])
    a = ImageChops.multiply(ramp.resize((s, s)), ramp.resize((s, s)).transpose(Image.Transpose.ROTATE_90))
    solid = im.getchannel("A").point(lambda v: 255 if v > 200 else 0)
    im.putalpha(ImageChops.multiply(im.getchannel("A"), ImageChops.lighter(a, solid)))
    return im


def make(i, one):
    n, q = one["id"], facts[one["id"]]
    q.pop("px")
    one |= q
    top, front = (soft_edge(Image.open(os.path.join(IN, n, f"{lean}-0.png")).convert("RGBA")) for lean in (0, 15))
    solid = [p for p in top.resize((40, 40)).getdata() if p[3] > 230]
    one["colour"] = "#" + "".join(f"{round(sum(p[k] for p in solid) / len(solid)):02x}" for k in range(3))
    b = front.getchannel("A").point(lambda v: 255 if v > 200 else 0).getbbox()
    e = max(b[2] - b[0], b[3] - b[1]) * 0.56
    x, y = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
    t = front.crop((round(x - e), round(y - e), round(x + e), round(y + e))).resize((SMALL, SMALL), 1)
    drawer.paste(t, (i % COLUMNS * SMALL, i // COLUMNS * SMALL))
    top.save(os.path.join(APP, n + ".webp"), quality=84, method=6, alpha_quality=88)


with ThreadPoolExecutor(4) as pool:
    list(pool.map(make, range(len(items)), items))
drawer.save(os.path.join(APP, "all.webp"), quality=86, method=6)
with open(LIST, "w", encoding="utf-8") as f:
    f.write("[\n" + ",\n".join(json.dumps(v) for v in items) + "\n]\n")
print(len(items), "pieces,", sum(os.path.getsize(f) for f in glob.glob(APP + "/*.webp")) // 1024, "KB")
