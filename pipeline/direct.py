"""Step 3b: python3 direct.py <out folder>. One vision model looks at the flat map and its plan, and writes the art direction of each room: what happened there, its stone, its wear, its small dressing and its light. Saves direction.json. Knows nothing about any particular map."""

import json, sys
from pathlib import Path

H = Path(__file__).resolve().parent
sys.path.insert(0, str(H))
import ai

F = H / sys.argv[1]
A = json.load(open(F / "plan.json"))
t = dict(type="string")
obj = lambda **p: dict(type="object", properties=p, required=list(p), additionalProperties=False)
schema = obj(
    mood=t,
    walls=t,
    floor=t,
    outside=t,
    rooms=dict(type="array", items=obj(name=t, stone=t, wear=t, dressing=dict(type="array", items=t), light=t)),
)
ask = f"""You are the art director of a dark heroic fantasy game. This flat battle map ({A["place"]} Outside: {A.get("ground", "rock")}. Walls: {A.get("wall", "stone")}. Floor: {A.get("floor", "flagstone")}. Hour: {A.get("hour", "underground")}.) will be repainted as a cinematic, living place, seen from straight above. The walls, the doors and the furniture stay exactly where they are. The flat map is clean and even: give it a history.
Rooms, with their furniture: {json.dumps([dict(name=r["name"], purpose=r["purpose"], objects=[o["label"] for o in A["objects"] if r["x0"] <= o["x"] <= r["x1"] and r["y0"] <= o["y"] <= r["y1"]]) for r in A["rooms"]])}. Passages between rooms are one more room, named "Corridors".
mood: one sentence on the place, its age, its damp, its danger. walls, floor, outside: one sentence each on the material, its relief, its colour and its wear, in a deep, rich palette that keeps the kind of material of the flat map.
For each room: stone, what makes its stone different from the other rooms (a tint, a border of carved slabs, a mosaic, a metal inlay, soot, salt, moss). wear, two or three traces of what happened here. dressing, four to six small flat things to paint on the floor, against the walls or on the furniture, such as straw, spilled grain, wax, roots, moss, petals, broken pottery, chalk marks, cobwebs, blood long dry: each one with its place in the room. They must lie flat or stand against a wall, never block a square, never look like a door, a wall or a creature. light, the colour of the light and what gives it: warm flame from the lamps already there, and one second colour that fits the room when something in it can give it, such as water, a holy object, moonlight or mushrooms. Keep the materials named above: timber stays timber, grass stays grass. When the ground outside is open land, add one more room named "Outside" for it: its stone is its ground. Neighbouring rooms must differ. Plain words, each entry under 22 words."""
a = ai.ask("art direction", ask, (F / "original.jpg").read_bytes(), schema)
json.dump(a, open(F / "direction.json", "w"), indent=1, ensure_ascii=False)
print(a["mood"])
