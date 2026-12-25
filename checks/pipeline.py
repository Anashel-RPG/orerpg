"""Checks the plan rules, the VTT writer and the refusals. Calls no model and renders nothing."""

import copy, io, json, os, subprocess, sys, tempfile, contextlib
from pathlib import Path

R = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(R / "pipeline"))
sys.dont_write_bytecode = True
try:
    import PIL
except ImportError:
    sys.exit("Pillow is missing. Run npm run setup first.")
import ai, limits, plan, run

n = 0


def ok(what, good):
    global n
    assert good, what
    n += 1


P = json.load(open(R / "examples/roadside-inn.plan.json", encoding="utf-8"))
ok("the sample plan is good", plan.check(P) == [])


# --- the named pieces: every line has its file, and no word calls two pieces
import json as J

KIT = os.path.join(os.path.dirname(os.path.abspath(plan.__file__)), "kit")
NAMED = J.load(open(os.path.join(KIT, "pieces.json")))
WORDS = [w for p in NAMED for w in p["words"]]
ok("no word calls two pieces", len(WORDS) == len(set(WORDS)))
if os.path.isdir(os.path.join(KIT, "pieces")):
    ok(
        "every named piece is in the kit",
        all(os.path.exists(os.path.join(KIT, "pieces", p["piece"] + ".blend")) for p in NAMED),
    )


def fault(what, words, change):
    q = copy.deepcopy(P)
    change(q)
    f = plan.check(q)
    ok(f"{what}: {f}", any(words in x for x in f))


sizes = [(w, d) for w in range(8, 65) for d in range(8, 55) if not limits.size_fault(w, d)]
paint = {s: limits.paint_size(*s) for s in sizes}
ok(
    "every size on offer can be painted",
    all(
        a % 16 == b % 16 == 0 and max(a, b) <= 3840 and 655_360 <= a * b <= 8_294_400 and max(a, b) <= 3 * min(a, b)
        for a, b in paint.values()
    ),
)
ok("no painting is stretched", all(abs(a / b / (w / d) - 1) < 0.02 for (w, d), (a, b) in paint.items()))

fault("a missing field", "missing", lambda q: q.pop("hour"))
fault("an unknown ground", "ground must be", lambda q: q.update(ground="lava"))
fault("a map too large", "8 to 64", lambda q: q.update(w=90))
fault("a wall across a door", "a wall runs across", lambda q: q["walls"].append([[6, 11], [7, 11]]))
fault("a door that leaks", "touches no wall", lambda q: q["doors"].__setitem__(0, [[6, 11], [6.6, 11]]))
fault("one word for each opening", "one word for each door", lambda q: q["openings"].pop())
fault("an unknown object", "kind must be", lambda q: q["objects"][0].update(kind="dragon"))
fault("an object off the map", "leaves the map", lambda q: q["objects"][0].update(x=0))
fault("an object in a doorway", "stands in front", lambda q: q["objects"][3].update(x=6.5, y=10.8))
fault("two objects in one place", "overlaps", lambda q: q["objects"][3].update(x=5, y=4.8))
fault("a wall through an object", "a wall passes", lambda q: q["objects"][3].update(x=11, y=4))
fault("two rooms with one name", "all different", lambda q: q["rooms"][1].update(name="Common room"))

with tempfile.TemporaryDirectory() as t:
    plan.write(copy.deepcopy(P), t)
    run.read_vtt(Path(t) / "map.uvtt")
    ok(
        "every object has its number",
        [o["id"] for o in json.load(open(Path(t) / "plan.json"))["objects"]] == list(range(1, len(P["objects"]) + 1)),
    )
    v = json.load(open(Path(t) / "map.uvtt"))
    ok(
        "the drawn map is a VTT file with its doors",
        len(v["portals"]) == len(P["doors"]) and v["resolution"]["map_size"] == dict(x=20, y=14),
    )

    def refused(what, words, value):
        (Path(t) / "x.uvtt").write_text(value if isinstance(value, str) else json.dumps(value))
        try:
            run.read_vtt(Path(t) / "x.uvtt")
        except SystemExit as e:
            ok(what, words in str(e))
        else:
            ok(what, False)

    refused("text is no map", "not a Universal VTT", "hello")
    refused("half a square", "whole maps", {**v, "resolution": {**v["resolution"], "map_size": dict(x=16.5, y=11)}})
    refused("no walls", "holds no walls", {**v, "line_of_sight": []})

    refused("a map too long", "three times", {**v, "resolution": {**v["resolution"], "map_size": dict(x=40, y=9)}})
    refused(
        "a wall far away",
        "outside its map",
        {**v, "line_of_sight": v["line_of_sight"] + [[dict(x=1, y=1), dict(x=9e6, y=1)]]},
    )
    refused("too many doors", "too many", {**v, "portals": v["portals"][:1] * 301})
    refused(
        "a picture of another size", "Export it again", {**v, "resolution": {**v["resolution"], "pixels_per_grid": 100}}
    )
    refused("a picture of another kind", "not a PNG", {**v, "image": "R0lGODlhAQABAAAAACw="})

    env = {k: x for k, x in os.environ.items() if k not in ai.NAMES}
    env["ORRERY_ENV"] = str(Path(t) / "none")
    d = json.loads(
        subprocess.run(
            [sys.executable, R / "pipeline/doctor.py", "--json"], env=env, capture_output=True, text=True
        ).stdout
    )
    ok("the doctor sees that the key is missing", not d["key"] and not d["portraits"] and not d["maps"])
    ok(
        "the doctor never shows a key",
        "not-a-key"
        not in subprocess.run(
            [sys.executable, R / "pipeline/doctor.py", "--json"],
            env={**env, "OPENAI_API_KEY": "not-a-key"},
            capture_output=True,
            text=True,
        ).stdout,
    )

# OpenRouter: the right address, names and pictures, against a stand-in for the network.
for k in ai.NAMES:
    os.environ.pop(k, None)
os.environ.update(
    ORRERY_ENV="/no-such-file", OPENROUTER_API_KEY="not-a-key", ORRERY_USAGE=os.path.join(tempfile.mkdtemp(), "u")
)
sent = []


class Stand(io.BytesIO):
    __enter__ = lambda s: s
    __exit__ = lambda s, *a: None


def fake(q, timeout=0, context=None):
    b = json.loads(q.data)
    sent.append((q.full_url, b, q.headers))
    return Stand(
        json.dumps(
            dict(data=[dict(b64_json="aGk=")], usage=dict(cost=0.08))
            if "images" in q.full_url
            else dict(
                model=b["model"],
                usage=dict(prompt_tokens=1, completion_tokens=1, cost=0.01),
                choices=[dict(message=dict(content="{}"))],
            )
        ).encode()
    )


ai.urllib.request.urlopen = fake
out = Path(os.environ["ORRERY_USAGE"]).with_name("a.jpg")
ai.ask("t", "words", b"x", {})
ai.paint(
    "t", "words", [R / "pipeline/reference/portrait-1.jpg", R / "pipeline/reference/portrait-2.jpg"], "1024x1024", out
)
ok(
    "OpenRouter reads",
    sent[0][0] == "https://openrouter.ai/api/v1/chat/completions" and sent[0][1]["model"] == "openai/gpt-6-astra",
)
ok(
    "OpenRouter paints with both references",
    sent[1][0] == "https://openrouter.ai/api/v1/images"
    and sent[1][1]["model"] == "openai/gpt-image-2.6-sunburst"
    and len(sent[1][1]["input_references"]) == 2
    and out.read_bytes() == b"hi",
)
ok("the true cost is kept", [json.loads(l)["dollars"] for l in open(os.environ["ORRERY_USAGE"])] == [0.01, 0.08])
ok(
    "a stored question is counted",
    abs(
        ai.words_cost(
            dict(
                prompt_tokens=3000,
                completion_tokens=100,
                prompt_tokens_details=dict(cache_write_tokens=1000, cached_tokens=1000),
            )
        )
        - 0.0285
    )
    < 1e-9
    and abs(ai.words_cost(dict(prompt_tokens=1000, completion_tokens=0)) - 0.01) < 1e-9,
)
os.environ["OPENAI_API_KEY"] = "not-a-key"
ok("an OpenAI key goes to OpenAI only", ai.door()[0] == "https://api.openai.com/v1")

forge, props = ((R / "pipeline/kit" / f).read_text(encoding="utf-8") for f in ("forge.py", "props.py"))
ok(
    "outdoor.py finds where to cut the kit",
    all(m in forge for m in ("# ---------- floor: one worn", "def lamp", "for x, z in D[")) and "# 1 ---" in props,
)

import furnish

room = dict(
    w=20,
    d=12,
    doors=[[[10, 5], [10, 6]]],
    openings=["door"],
    walls=[[[10, 1], [10, 5]], [[10, 6], [10, 11]]],
    objects=[
        dict(id=i, kind=k, label=k, x=x, y=4, w=2, d=1, faces="south", colour="#8a5a30", turn=0)
        for i, k, x in ((1, "table", 5), (2, "bench", 15))
    ],
)
new = furnish.arrange(room, [dict(id=1, x=5, y=7, turn=90), dict(piece="throne", x=15, y=8, turn=180)])
ok("an object moves and turns", (new[0]["y"], new[0]["w"], new[0]["d"], new[0]["faces"]) == (7, 1, 2, "west"))
ok("a new piece joins the room", new[1]["piece"] == "throne" and new[1]["faces"] == "north" and len(new) == 2)
ok("what stays put is untouched", furnish.arrange(room, [dict(id=2, x=15, y=4, turn=0)])[0] is room["objects"][1])
for name, bad in dict(
    wall=[dict(piece="throne", x=10, y=3, turn=0)],
    door=[dict(piece="throne", x=10, y=5.5, turn=0)],
    outside=[dict(piece="throne", x=99, y=3, turn=0)],
    unknown=[dict(piece="../../x", x=5, y=3, turn=0)],
    twice=[dict(id=1, x=5, y=4, turn=0)] * 2,
    crooked=[dict(piece="throne", x=5, y=3, turn=45)],
    words=[dict(piece="throne", x="5", y=3, turn=0)],
    long=[dict(piece="crown", x=5, y=3, turn=0)] * 401,
    shape=dict(),
).items():
    try:
        furnish.arrange(room, bad)
        ok("refused: " + name, False)
    except SystemExit as e:
        ok("refused: " + name, isinstance(e.code, str))

from PIL import Image, ImageDraw

import straighten


def scene(slip):
    """A room with a table. The slip moves its right half."""
    im = Image.new("RGB", (480, 320), "#222")
    g = ImageDraw.Draw(im)
    g.rectangle((60, 60, 420 + slip, 260), outline="#ccc", width=12)
    g.rectangle((300 + slip, 120, 360 + slip, 180), fill="#a63")
    g.rectangle((120, 120, 180, 200), fill="#a63")
    return im


hall = dict(
    w=12,
    d=8,
    doors=[],
    walls=[[[1.65, 1.65], [10.35, 1.65], [10.35, 6.35], [1.65, 6.35], [1.65, 1.65]]],
    objects=[dict(x=8.25, y=3.75, w=1.5, d=1.5, faces="none"), dict(x=3.75, y=4, w=1.5, d=2, faces="none")],
)
new, was, left = straighten.straighten(scene(0), scene(16), hall, False)
ok("a wall the painter moved goes back in place", was > 0.25 and left < 0.1)
new, was, left = straighten.straighten(scene(0), scene(0), hall, False)
ok("a painting in its place is left as it is", was < 0.05 and new.size == (480, 320))

slide = straighten.together([[2, 2, 3, 3], [3.1, 2, 4, 3], [12, 9, 13, 10]], [0.0, 0.3, -0.3], [1.0, 1.0, 1.0])
ok("pieces side by side move together", abs(slide[0] - slide[1]) < 0.15 and abs(slide[2] + 0.3) < 1e-6)

print(n, "pipeline checks passed")
