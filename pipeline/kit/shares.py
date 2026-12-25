"""Turns a layered window into what the game needs: Blender -b --factory-startup -P shares.py -- <window.exr> <lean>. Writes <window>-s.png: red the torches' share of the light, green the glow (0 to .5) or water (.5 to 1), blue the height (-2 to 4.4 squares)."""

import sys, math, numpy as np, OpenImageIO as oi

f, lean = sys.argv[-2], math.radians(float(sys.argv[-1]))
i = oi.ImageInput.open(f)
a = []
n = []
k = 0
while i.seek_subimage(k, 0):
    s = i.spec()
    a.append(i.read_image(k, 0, 0, s.nchannels, "float").reshape(s.height, s.width, -1))
    n += list(s.channelnames)
    k += 1
a = np.concatenate(a, -1)
H, W = a.shape[:2]
if "names" in sys.argv:
    print(n)


def lum(g):
    k = [n.index(next(c for c in n if f"Combined_{g}" in c and c.endswith("." + q))) for q in "RGB"]
    return np.clip(a[..., k], 0, 60) @ np.array([0.25, 0.6, 0.15], "f4")


F, G, A = lum("fire"), lum("heart"), lum("air")
T = F + G + A + 2e-4
z = a[..., n.index(next(c for c in n if "Depth" in c))]
v = (0.5 - (np.arange(H) + 0.5) / H)[:, None] * globals().get("DEEP", 20) * math.cos(lean)
h = 60 * math.cos(lean) + v * math.sin(lean) - z * math.cos(lean)
wet = a[..., n.index(next(c for c in n if "ndex" in c))] > 0.5
g = np.where(wet, 1.0, 0.5 * G / T)
o = np.stack([F / T, g, (np.clip(h, -2, 4.4) + 2) / 6.4], -1)
w = oi.ImageOutput.create(f[:-4] + "-s.png")
w.open(f[:-4] + "-s.png", oi.ImageSpec(W, H, 3, "uint8"))
w.write_image(o.astype("f4"))
w.close()
print(
    "SHARES",
    f,
    [round(float(q), 3) for q in (np.median(h), h.min(), h.max(), o[..., 0].mean(), o[..., 1].mean(), wet.mean())],
)
