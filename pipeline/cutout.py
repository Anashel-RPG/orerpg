"""The pieces one places in a room before its painting: each one seen from above and at fifteen degrees, with its shadow.
Blender -b --factory-startup -P cutout.py -- <sizes.json> <folder> [part/parts]      One folder of two PNG for each piece, and facts-<part>.json."""

import bpy, json, math, os, sys
from mathutils import Matrix

SIZES, OUT, *PART = sys.argv[sys.argv.index("--") + 1 :]
PART, PARTS = map(int, PART[0].split("/")) if PART else (0, 1)
KIT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "kit/pieces/")
TALLEST = 1.5
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
r, y = S.render, S.cycles
r.engine = "CYCLES"
r.film_transparent = True
p = bpy.context.preferences.addons["cycles"].preferences
for kind in ["METAL", "OPTIX", "CUDA", "HIP", "ONEAPI"]:
    try:
        p.compute_device_type = kind
    except TypeError:
        continue
    p.get_devices()
    for q in p.devices:
        q.use = q.type != "CPU"
    if any(q.use for q in p.devices):
        y.device = "GPU"
        break
y.samples, y.use_denoising, y.max_bounces = 40, True, 3
r.use_persistent_data = True
r.image_settings.file_format, r.image_settings.color_mode = "PNG", "RGBA"
S.view_settings.view_transform = "AgX"
S.view_settings.look = "AgX - Medium High Contrast"
S.view_settings.exposure = 0.75
w = bpy.data.worlds.new("sky")
S.world = w
w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.86, 0.9, 1, 1)
w.node_tree.nodes["Background"].inputs[1].default_value = 0.75
for e, turn, size in ((2.2, (0.62, 0.42, 0), 0.5), (0.5, (-0.5, -0.5, 0), 1)):
    l = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    l.data.energy, l.data.angle, l.data.color, l.rotation_euler = e, size, (1, 0.94, 0.84), turn
    S.collection.objects.link(l)
m = bpy.data.meshes.new("ground")
m.from_pydata([(-9, -9, 0), (9, -9, 0), (9, 9, 0), (-9, 9, 0)], [], [(0, 1, 2, 3)])
ground = bpy.data.objects.new("ground", m)
ground.is_shadow_catcher = True
S.collection.objects.link(ground)
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c"))
cam.data.type, cam.data.sensor_fit, cam.data.clip_end = "ORTHO", "HORIZONTAL", 60
S.collection.objects.link(cam)
S.camera = cam
facts = {}
for one in json.load(open(SIZES))[PART::PARTS]:
    n = one["id"]
    with bpy.data.libraries.load(KIT + n + ".blend") as (a, b):
        b.objects = [n]
    o = b.objects[0]
    S.collection.objects.link(o)
    bpy.context.view_layer.update()
    q = o.dimensions
    k = one["w"] / q[0]
    d, h = q[1] * k, min(TALLEST, q[2] * k)
    # The picture is a square around the middle of the piece, wide enough for its shadow and its lean.
    side = max(one["w"], d) + 0.5 + h * 0.27
    px = round(min(400, side * 128) / 8) * 8
    r.resolution_x = r.resolution_y = px
    cam.data.ortho_scale = side
    o.data.transform(Matrix.Diagonal((k, k, h / q[2], 1)) @ o.matrix_world)
    o.matrix_world = Matrix()
    os.makedirs(f"{OUT}/{n}", exist_ok=True)
    for lean in (0, 15):
        t = math.radians(lean)
        r.pixel_aspect_x = 1 / math.cos(t)
        cam.rotation_euler = (t, 0, 0)
        cam.location = (0, -20 * math.sin(t), 20 * math.cos(t))
        r.filepath = f"{OUT}/{n}/{lean}-0.png"
        bpy.ops.render.render(write_still=True)
    facts[n] = dict(d=round(d, 2), h=round(h, 2), side=round(side, 3), px=px)
    bpy.data.objects.remove(o)
    bpy.data.orphans_purge(do_recursive=True)
json.dump(facts, open(f"{OUT}/facts-{PART}.json", "w"))
print("CUT", len(facts), flush=True)
