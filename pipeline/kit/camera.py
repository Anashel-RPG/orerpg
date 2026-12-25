"""Blender -b <map.blend> -P shot.py -- <folder> <lean> <window ...|all:pixels> : the nine windows with light by group, height and water, several in one go."""

import bpy, sys, math

a = sys.argv[sys.argv.index("--") + 1 :]
out, lean = a[0], float(a[1])
S = bpy.context.scene
t = math.radians(lean)
r = S.render
W = {"1": (-1, 26.7096774, 124), "2": (22, 20, 144), "3": (38.2903226, 26.7096774, 124)}
Z = dict(a=-1.5, b=17, c=35)
c = bpy.data.cameras.new("c")
c.type = "ORTHO"
c.sensor_fit = "HORIZONTAL"
c.clip_end = 200
o = bpy.data.objects.new("c", c)
S.collection.objects.link(o)
S.camera = o
o.rotation_euler = (t, 0, 0)
r.engine = "CYCLES"
r.pixel_aspect_x = 1 / math.cos(t)
r.pixel_aspect_y = 1
r.resolution_percentage = 100
p = bpy.context.preferences.addons["cycles"].preferences
GPU = False
import os

for kind in (
    [os.environ["ORRERY_DEVICE"]] if os.environ.get("ORRERY_DEVICE") else ["METAL", "OPTIX", "CUDA", "HIP", "ONEAPI"]
):  # the first graphics card Blender can use, or the processor
    try:
        p.compute_device_type = kind
    except TypeError:
        continue
    p.get_devices()
    [setattr(q, "use", q.type != "CPU") for q in p.devices]
    GPU = any(q.use for q in p.devices)
    if GPU:
        break
y = S.cycles
y.device = "GPU" if GPU else "CPU"
y.use_adaptive_sampling = True
y.adaptive_threshold = 0.04
y.max_bounces = 4
y.diffuse_bounces = 2
y.glossy_bounces = 2
y.use_denoising = True
y.denoiser = "OPENIMAGEDENOISE"
y.sample_clamp_indirect = 4
y.use_light_tree = True
r.use_persistent_data = True
S.view_settings.view_transform = "AgX"
S.view_settings.look = "AgX - Medium High Contrast"
S.view_settings.exposure = S.get("exposure", 0.9)
V = S.view_layers[0]
i = r.image_settings
for n in a[2:]:
    lay = not n.startswith("all")
    x0, z0, w, d, px = (
        (W[n[1]][0], Z[n[0]], W[n[1]][1], 20, W[n[1]][2])
        if lay and ":" not in n
        else (0, 0, 64, 54, float(n.split(":")[1]))
        if n.count(":") == 1
        else (*map(float, n.split(":")[1:]),)
    )
    c.ortho_scale = w
    X, Y = x0 + w / 2, -(z0 + d / 2)
    o.location = (X, Y - 60 * math.sin(t), 60 * math.cos(t))
    r.resolution_x, r.resolution_y = round(w * px), round(d * px)
    y.samples = 72 if lay else 24
    f = f"{out}/{n.split(':')[0] if n.count(':') < 2 else 'part'}-{a[1]}"
    if lay:
        V.use_pass_z = V.use_pass_material_index = True
        i.media_type = "MULTI_LAYER_IMAGE"
        i.file_format = "OPEN_EXR_MULTILAYER"
        i.color_depth = "16"
        i.exr_codec = "DWAA"
        r.filepath = f + ".exr"
    else:
        i.media_type = "IMAGE"
        i.file_format = "JPEG"
        i.quality = 92
        r.filepath = f + ".jpg"
    bpy.ops.render.render(write_still=True)
    if lay:
        i.media_type = "IMAGE"
        i.file_format = "JPEG"
        i.quality = 95
        bpy.data.images["Render Result"].save_render(f + ".jpg", scene=S)
    print("SHOT", f, flush=True)
