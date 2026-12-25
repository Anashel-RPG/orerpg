"""Step 9: python3 orrery.py <name> "<Title>". Puts the finished map in one file for the app's « Import pack » button: format orrery.living.1, with both painted views, fog of war, walls, windows, doors and flames."""

import base64, hashlib, io, json, re, sys
from pathlib import Path
from PIL import Image

H = Path(__file__).resolve().parent
F, TITLE = Path(sys.argv[1]).resolve(), sys.argv[2]
N = F.name
L = F / "live"
M = json.load(open(L / "map.json"))
w, d = M["w"], M["d"]
clean = lambda s: re.sub(r"\s+", " ", re.sub(r"[^\w ’'.-]", " ", s).replace("_", " ")).strip()[:42]


def facts(a):
    b = io.BytesIO()
    Image.open(L / f"facts-{a}.png").convert("RGB").save(b, "WEBP", lossless=True, method=4)
    return b.getvalue()


P = dict(
    plate0=(L / "plate-0.webp").read_bytes(),
    plate15=(L / "plate-15.webp").read_bytes(),
    facts0=facts("0"),
    facts15=facts("15"),
)
zoom = lambda x0, y0, x1, y1: round(max(0.6, min(2.2, 27 / max(x1 - x0 + 3, (y1 - y0 + 3) * 16 / 9))), 2)
xs, ys = zip(*M["team"])
AREAS = [["Whole map", w / 2, d / 2, zoom(0, 0, w - 4, d - 4)]] + [
    [clean(n), round((a + c) / 2, 1), round((b + e) / 2, 1), zoom(a, b, c, e)]
    for n, a, b, c, e in M["rooms"][:39]
    if clean(n)
]
out = dict(
    format="orrery.living.1",
    id=N,
    title=clean(TITLE),
    revision=int(sys.argv[3]) if len(sys.argv) > 3 else 1,
    author="Orrery",
    rights="Private copy. Check the rights of the source map before sharing.",
    size=[w, d],
    start=[sum(xs) / 4 + 2, sum(ys) / 4 + 0.5],
    team=M["team"],
    areas=AREAS,
    floor="".join(M["floor"]),
    walls=M["walls"],
    windows=M["windows"],
    doors=M["doors"],
    fires=M["fires"],
    hour=M["hour"],
    sha256=hashlib.sha256(P["plate0"] + P["plate15"] + P["facts0"] + P["facts15"]).hexdigest(),
    **{k: base64.b64encode(b).decode() for k, b in P.items()},
)
o = F / f"{N}.orrery"
o.write_text(json.dumps(out))
print(o.name, o.stat().st_size >> 10, "KB", {k: len(b) >> 10 for k, b in P.items()}, M["team"], AREAS)
