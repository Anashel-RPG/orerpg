"""What a map may be, in one place: the app's own limits (app/src/maps/import.js) and those of the painting model. Checked before anything is spent."""

import base64, io, math

LINES, LINE, DOORS, EDGE, PIXELS = 9000, 2000, 300, 3840, 8_294_400


def size_fault(w, d):
    if not all(isinstance(v, (int, float)) and not isinstance(v, bool) and v == int(v) for v in (w, d)) or not (
        8 <= w <= 64 and 8 <= d <= 54
    ):
        return f"This map is {w} by {d} squares. The app takes whole maps of 8 by 8 to 64 by 54 squares."
    if max(w, d) > 3 * min(w, d):
        return f"This map is {w} by {d} squares. Its long side is at most three times its short side."


def paint_size(w, d):
    """The largest picture the painting model gives for this map, never above 216 pixels a square."""
    px = min(216, (8.1e6 / (w * d)) ** 0.5, EDGE / max(w, d))
    a, b = (max(16, round(v * px / 16) * 16) for v in (w, d))
    while a * b > PIXELS or max(a, b) > EDGE or max(a, b) > 3 * min(a, b):
        a, b = (a - 16, b) if a >= b else (a, b - 16)
    return a, b


def line_fault(walls, doors, w, d):
    """walls: lists of [x, y]. doors: pairs of [x, y]. All in squares."""
    good = (
        lambda p: len(p) == 2
        and all(isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v) for v in p)
        and -1 <= p[0] <= w + 1
        and -1 <= p[1] <= d + 1
    )
    if not all(good(p) for l in walls + doors for p in l):
        return "A wall or a door of this file lies outside its map."
    if any(len(l) < 2 for l in walls) or any(len(l) != 2 or math.dist(*l) <= 0.2 for l in doors):
        return "A wall or a door of this file has no length."
    if sum(map(len, walls)) > LINES or any(len(l) > LINE for l in walls) or len(doors) > DOORS:
        return f"This file holds too many walls or doors. The app takes {LINES} wall points and {DOORS} doors."


def picture_fault(text, w, d, k):
    from PIL import Image

    try:
        a, b = Image.open(io.BytesIO(base64.b64decode(text)), formats=("PNG", "JPEG", "WEBP")).size
    except Exception:
        return "The picture in this file is not a PNG, a JPEG or a WebP."
    if a * b > 90_000_000:
        return "The picture in this file is too large. Export it at 70 to 140 pixels a square."
    if abs(a / (w * k) - 1) > 0.02 or abs(b / (d * k) - 1) > 0.02:
        return f"The picture is {a} by {b} pixels, and the file says {w} by {d} squares of {k} pixels. Export it again."
