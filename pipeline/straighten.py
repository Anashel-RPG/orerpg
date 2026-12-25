"""Step 8: straighten.py <map folder> <0|15>. A painter can move a wall by a part of a square. This puts the painting back on its 3D model. Free.

It compares the edges of both pictures to learn how far each wall and each piece of furniture stands from its place.
Each one is then moved in one piece, so it stays straight, and only the ground between them stretches.
The painting as it came stays beside it, as drawn-<angle>.jpg."""

import json, sys
from pathlib import Path

import numpy as np
from PIL import Image

K = 24  # pixels a square while measuring
REACH = 0.8  # the furthest a wall is looked for, in squares
STEP = 0.5  # squares between two measures
FINE = 8  # points a square in the field that moves the painting


def blur(a, r):
    """Three box means, close to a soft round one. The edge repeats."""
    for _ in range(3):
        for axis in (0, 1):
            pad = [(r + 1, r) if i == axis else (0, 0) for i in range(a.ndim)]
            c = np.cumsum(np.pad(a, pad, mode="edge"), axis=axis, dtype="f8")
            n = c.shape[axis]
            a = (np.take(c, range(2 * r + 1, n), axis) - np.take(c, range(0, n - 2 * r - 1), axis)) / (2 * r + 1)
    return a


def edges(im, w, d):
    """Upright and level edges, each judged against the contrast around it, so that a dark painting speaks like a pale model."""
    a = blur(np.asarray(im.convert("L").resize((w * K, d * K), Image.LANCZOS), "f8") / 255, 1)
    g = np.stack([np.gradient(a, axis=1), np.gradient(a, axis=0)])
    return g / (np.sqrt(blur((g**2).sum(0), K))[None] + 0.004)


def shifts(model, painting, w, d):
    """For each point of a grid: how far the painting stands from the model, and how sure that is."""
    A, B = edges(model, w, d), edges(painting, w, d)
    n, e = 2 * round(REACH * K / 2), round(STEP * K)
    r = range(-n, n + 1, 2)
    fa, fb = np.sqrt(blur((A**2).sum(0), K // 2)), blur((B**2).sum(0), K // 2)
    score = np.empty((len(r), len(r), d * K // e, w * K // e))
    at = np.s_[e // 2 :: e, e // 2 :: e]
    for i, dy in enumerate(r):
        for j, dx in enumerate(r):
            m = blur(np.abs((A * np.roll(B, (-dy, -dx), (1, 2))).sum(0)), K // 2)
            f = np.roll(fb, (-dy, -dx), (0, 1))
            score[i, j] = (m / (fa * np.sqrt(f) + 1e-3))[at] - 0.04 * np.hypot(dx, dy) / n
    # Neighbours vote together: a wall seen in its length says nothing of a slide along it, and its corner does.
    score = blur(score.transpose(2, 3, 0, 1), 1).transpose(2, 3, 0, 1)
    flat = score.reshape(-1, *score.shape[2:])
    best = flat.argmax(0)
    sure = (flat.max(0) - np.median(flat, 0)) * fa[at]
    v = np.array(r)
    return np.stack([v[best % len(r)], v[best // len(r)]]) / K, np.clip(sure, 1e-6, None)


def middle(v, weight):
    o = v.argsort()
    t = weight[o].cumsum()
    return v[o][np.searchsorted(t, t[-1] / 2)]


def smooth(s, sure):
    """The middle of what the sure neighbours say, then a soft field."""
    D, W = sure.shape
    out = np.empty_like(s)
    for y in range(D):
        for x in range(W):
            q = np.s_[max(0, y - 2) : y + 3, max(0, x - 2) : x + 3]
            for c in (0, 1):
                out[c, y, x] = middle(s[c][q].ravel(), sure[q].ravel())
    k = blur(sure, 1)
    return np.stack([blur(o * sure, 1) / k for o in out])


def fine(f, w, d):
    return np.stack([
        np.asarray(Image.fromarray(v.astype("f4")).resize((w * FINE, d * FINE), Image.BICUBIC), "f8") for v in f
    ])


def pieces(P, lean):
    """The places that move in one piece: x0, y0, x1, y1 and which slides they hold. A leaning view shows them higher."""
    up = 0.5 if lean else 0
    for line in P["walls"]:
        for (ax, ay), (bx, by) in zip(line, line[1:]):
            hold = (0,) if abs(ax - bx) < 0.05 else (1,) if abs(ay - by) < 0.05 else (0, 1)
            if len(hold) == 1:
                yield min(ax, bx) - 0.3, min(ay, by) - 0.3 - up, max(ax, bx) + 0.3, max(ay, by) + 0.3, hold
    for (ax, ay), (bx, by) in P["doors"]:
        yield min(ax, bx) - 0.2, min(ay, by) - 0.2 - up, max(ax, bx) + 0.2, max(ay, by) + 0.2, (0, 1)
    for o in P["objects"]:
        t = np.radians(o.get("turn", 0) if o["faces"] == "none" else 0)
        c, s = abs(np.cos(t)), abs(np.sin(t))
        a, b = o["w"] * c + o["d"] * s, o["w"] * s + o["d"] * c
        flat = o.get("kind") in ("pool", "rug")
        rim, rise = 0.33 if o.get("kind") == "pool" else 0.1, 0 if flat else up
        yield o["x"] - a / 2 - rim, o["y"] - b / 2 - rim - rise, o["x"] + a / 2 + rim, o["y"] + b / 2 + rim, (0, 1)


def together(boxes, slide, weight):
    """One slide for each piece. The closer two pieces stand, the more they move as one, so the ground between them never folds."""
    n = len(boxes)
    if not n:
        return slide
    b = np.array(boxes)
    gap = [
        np.maximum(0, np.maximum(b[:, None, i] - b[None, :, i + 2], b[None, :, i] - b[:, None, i + 2])) for i in (0, 1)
    ]
    tie = 0.03 / (0.12 + np.hypot(*gap)) ** 2 * (np.hypot(*gap) < 2.5)
    np.fill_diagonal(tie, 0)
    trust = np.asarray(weight) / np.median(weight)
    return np.linalg.solve(np.diag(trust + tie.sum(1)) - tie, trust * np.asarray(slide))


def stiff(field, sure, P, lean):
    """The same field, with one slide for each wall and each piece, and a quiet stretch between them. The frame stays."""
    w, d = P["w"], P["d"]
    f, g = fine(field, w, d), fine(sure[None], w, d)[0].clip(1e-6)
    total, count = np.zeros_like(f), np.zeros_like(f)
    for c in (0, 1):
        boxes, places, slide, weight = [], [], [], []
        for *box, hold in pieces(P, lean):
            x0, y0, x1, y1 = (max(0, round(v * FINE)) for v in box)
            q = np.s_[y0 : max(1, y1), x0 : max(1, x1)]
            if c in hold and g[q].size:
                boxes.append(box), places.append(q)
                slide.append(middle(f[c][q].ravel(), g[q].ravel())), weight.append(g[q].mean())
        for q, v in zip(places, together(boxes, slide, weight)):
            total[c][q] += v
            count[c][q] += 1
    held = count > 0
    fixed = total / np.maximum(count, 1)
    held[:, [0, -1]] = held[:, :, [0, -1]] = True
    fixed[:, [0, -1]] = fixed[:, :, [0, -1]] = 0
    f = np.where(held, fixed, f)
    for _ in range(3000):
        p = np.pad(f, ((0, 0), (1, 1), (1, 1)), mode="edge")
        f = np.where(held, fixed, (p[:, :-2, 1:-1] + p[:, 2:, 1:-1] + p[:, 1:-1, :-2] + p[:, 1:-1, 2:]) / 4)
    return np.stack([blur(v, FINE // 4) for v in f])


def bend(im, field, w, d):
    """The painting read again through the field. Bilinear, on the full picture."""
    a = np.asarray(im.convert("RGB"), "f4")
    H, W = a.shape[:2]
    big = [np.asarray(Image.fromarray(f.astype("f4")).resize((W, H), Image.BICUBIC)) for f in field]
    y, x = np.mgrid[0:H, 0:W].astype("f4")
    x, y = np.clip(x + big[0] * W / w, 0, W - 1.001), np.clip(y + big[1] * H / d, 0, H - 1.001)
    i, j = x.astype(int), y.astype(int)
    u, v = (x - i)[..., None], (y - j)[..., None]
    o = (a[j, i] * (1 - u) + a[j, i + 1] * u) * (1 - v) + (a[j + 1, i] * (1 - u) + a[j + 1, i + 1] * u) * v
    return Image.fromarray(np.clip(o + 0.5, 0, 255).astype("u1"))


def straighten(model, painting, P, lean):
    """The straightened painting, and the largest shift that was there and that is left, in squares."""
    w, d = P["w"], P["d"]
    small = painting.resize((w * K * 2, d * K * 2), Image.LANCZOS)
    field, now, left = 0, small, []

    def look(im):
        s, sure = shifts(model, im, w, d)
        s = smooth(s, sure)
        left.append(float(np.quantile(np.hypot(*s)[sure > np.quantile(sure, 0.4)], 0.98)))
        return s, sure

    for _ in range(3):
        s, sure = look(now)
        if left[-1] < 0.05:
            break
        field = field + s
        now = bend(small, field, w, d)
    if left[0] < 0.05:
        return painting, left[0], left[0]
    f = stiff(field, sure, P, lean)
    look(bend(small, f, w, d))
    return bend(painting, f, w, d), left[0], left[-1]


if __name__ == "__main__":
    F, a = Path(sys.argv[1]).resolve(), sys.argv[2]
    P = json.load(open(F / "plan.json", encoding="utf-8"))
    drawn, out = F / f"drawn-{a}.jpg", F / f"painted-{a}.jpg"
    if not drawn.exists():
        drawn.write_bytes(out.read_bytes())
    new, was, now = straighten(Image.open(F / f"model-{a}.jpg"), Image.open(drawn), P, a != "0")
    if now < was - 0.03:
        new.save(out, quality=95)
        print(f"Shift at {a} degrees: {was:.2f} square, now {now:.2f}")
    else:
        out.write_bytes(drawn.read_bytes())
        print(f"Shift at {a} degrees: {was:.2f} square, left as it is")
