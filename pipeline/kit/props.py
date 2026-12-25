# The heart of each hall and the furniture of the side rooms. Run by forge.py, which gives box, disc, ring, tube, ball, cone, prism, put, lamp, heart.
def star(x, z, r0, r1, n, h0, h1, m, a=0, c=(1, 1, 1)):
    for i in range(n):
        t = a + tau * i / n
        u = (cos(t), sin(t))
        v = (-u[1], u[0])
        w = (r1 - r0) * 0.16 + 0.03
        k = r0 + (r1 - r0) * 0.30
        p = [
            (x + u[0] * r0, h0, z + u[1] * r0),
            (x + u[0] * k + v[0] * w, h0, z + u[1] * k + v[1] * w),
            (x + u[0] * r1, h0, z + u[1] * r1),
            (x + u[0] * k - v[0] * w, h0, z + u[1] * k - v[1] * w),
            (x + u[0] * k, h1, z + u[1] * k),
        ]
        mesh("ray", p, [(1, 0, 4), (2, 1, 4), (3, 2, 4), (0, 3, 4)], m, c=c)


def rug(x, z, sx, sz, m="red", trim="gold", a=0):
    box(x, z, sx, sz, 0.0, 0.035, m, a, bevel=0.01)
    for q in (0.10, 0.24):
        for u, v, p, w in (
            (0, -sz / 2 + q, sx - 2 * q, 0.025),
            (0, sz / 2 - q, sx - 2 * q, 0.025),
            (-sx / 2 + q, 0, 0.025, sz - 2 * q),
            (sx / 2 - q, 0, 0.025, sz - 2 * q),
        ):
            box(x + u * cos(a) - v * sin(a), z + u * sin(a) + v * cos(a), p, w, 0.03, 0.045, trim, a, bevel=0)


def shelf(x, z, sx, sz, a=0, books=True):
    box(x, z, sx, sz, 0, 0.95, "darkwood", a)
    n = int(sx / 0.075)
    for i in range(n if books else 0):
        u = -sx / 2 + (i + 0.5) * sx / n
        box(
            x + u * cos(a),
            z + u * sin(a),
            0.06,
            sz * R.uniform(0.6, 0.85),
            0.9,
            1.02 + R.uniform(0, 0.07),
            R.choice(("red", "blue", "wood", "green", "paper")),
            a,
            bevel=0.006,
        )


def table(x, z, sx, sz, a=0, h=0.55):
    box(x, z, sx, sz, h - 0.09, h, "wood", a, bevel=0.015)
    for u in (-1, 1):
        for v in (-1, 1):
            p, q = u * (sx / 2 - 0.1), v * (sz / 2 - 0.1)
            box(x + p * cos(a) - q * sin(a), z + p * sin(a) + q * cos(a), 0.11, 0.11, 0, h - 0.08, "darkwood", a)


def rack(x, z, n, step, long, a=0, m="silver"):
    """spears or tools leaning side by side"""
    for i in range(n):
        u = (i - (n - 1) / 2) * step
        p = (x + u * cos(a), z + u * sin(a))
        q = (-sin(a), cos(a))
        s = R.uniform(0.9, 1.05) * long
        tube(
            [
                (p[0] - q[0] * s / 2, 0.75, p[1] - q[1] * s / 2),
                (p[0], 0.5, p[1]),
                (p[0] + q[0] * s / 2, 0.1, p[1] + q[1] * s / 2),
            ],
            0.025,
            "wood",
            sides=2,
        )
        cone(
            (p[0] - q[0] * s / 2, 0.75, p[1] - q[1] * s / 2),
            (p[0] - q[0] * (s / 2 + 0.24), 0.85, p[1] - q[1] * (s / 2 + 0.24)),
            0.055,
            m,
            n=4,
        )


def fern(x, z, r=0.5, n=11, m="leaf"):
    for i in range(n):
        t = tau * i / n + R.uniform(-0.2, 0.2)
        s = r * R.uniform(0.7, 1.1)
        u = (cos(t), sin(t))
        v = (-u[1], u[0])
        w = s * 0.15
        mesh(
            "fern",
            [
                (x, 0.06, z),
                (x + u[0] * s * 0.5 + v[0] * w, 0.26, z + u[1] * s * 0.5 + v[1] * w),
                (x + u[0] * s, 0.1, z + u[1] * s),
                (x + u[0] * s * 0.5 - v[0] * w, 0.26, z + u[1] * s * 0.5 - v[1] * w),
            ],
            [(0, 1, 2, 3)],
            m,
        )


def bush(x, z, r, n, m, h=0.12):
    for _ in range(n):
        ball(
            x + R.gauss(0, r * 0.45),
            h * R.uniform(0.3, 1.2),
            z + R.gauss(0, r * 0.45),
            R.uniform(0.05, 0.13),
            m,
            (1, 0.6, 1),
            R.random() * 6,
            sub=1,
            rough=0.25,
        )


def coins(x, z, r, n):
    for _ in range(n):
        q = abs(R.gauss(0, r * 0.5))
        t = R.random() * tau
        h = max(0, 0.28 * (1 - q / r)) * (r > 0.5)
        disc(x + q * cos(t), z + q * sin(t), 0.055, h, h + 0.03, "gold", n=9, bevel=0)


def statue(x, z, a=0, c="slab"):
    box(x, z, 0.62, 0.62, 0, 0.18, c, a)
    cone((x, 0.18, z), (x, 0.95, z), 0.27, c, n=14, r1=0.13)
    ball(x, 1.06, z, 0.14, c)
    [
        tube(
            [
                (x, 0.85, z),
                (x + s * 0.2 * cos(a), 0.7, z + s * 0.2 * sin(a)),
                (x + 0.05 * cos(a), 0.55, z + 0.22 * cos(a)),
            ],
            0.05,
            c,
        )
        for s in (-1, 1)
    ]


def shroom(x, z, m="g_jade", n=5):
    for _ in range(n):
        p, q = x + R.gauss(0, 0.17), z + R.gauss(0, 0.17)
        h = R.uniform(0.1, 0.26)
        cone((p, 0, q), (p, h, q), 0.02, "white", r1=0.018)
        heart(ball(p, h, q, R.uniform(0.05, 0.10), m, (1, 0.5, 1), sub=2))
    lamp(x, 0.5, z, 2.0, GLOW["serpent"] if m == "g_jade" else (0.2, 0.5, 1), 0.1, "heart")


def root(p, r0, r1, m="bark"):
    n = len(p)
    tube(p, [r0 + (r1 - r0) * i / (n - 1) for i in range(n)], m, sides=5)


def pipe(p, r=0.09):
    tube(p, r, "bronze", sides=5)
    [disc(a[0], a[2], r * 1.45, a[1] - r * 1.1, a[1] + r * 1.15, "bronze", n=14) for a in p]


def flower(x, z, m="g_blue", n=7):
    for _ in range(n):
        p, q = x + R.gauss(0, 0.2), z + R.gauss(0, 0.2)
        [
            ball(
                p + 0.05 * cos(t),
                0.22,
                q + 0.05 * sin(t),
                0.045,
                m if R.random() < 0.15 else "blue",
                (1, 0.35, 1),
                sub=1,
            )
            for t in (0, 1.26, 2.5, 3.8, 5)
        ]
    fern(x, z, 0.3, 7)


# 1 --- the ivory brood: a white dragon asleep around three eggs, in a crown of ice
cx, cz = 16.38, -11.4
disc(cx, cz, 3.5, -0.12, 0.02, "snow", n=60)
for i in range(74):
    t = tau * i / 74 + R.uniform(-0.05, 0.05)
    r = 3.18 + R.uniform(-0.12, 0.16)
    s = R.uniform(0.35, 0.95)
    cone(
        (cx + r * cos(t), -0.05, cz + r * sin(t)),
        (
            cx + (r + 0.42 * s) * cos(t + R.uniform(-0.12, 0.12)),
            0.15 + s * 0.75,
            cz + (r + 0.42 * s) * sin(t + R.uniform(-0.12, 0.12)),
        ),
        0.10 + 0.13 * s,
        "ice",
        n=6,
        r1=0.01,
    )
B = []
RAD = []  # from the tail, round the nest, to the neck
for i in range(34):
    u = i / 33
    t = 0.15 + u * 6.35
    r = 1.55 + 1.05 * min(1, u * 1.7) - 0.25 * max(0, u - 0.85) * 6
    B.append((cx + r * cos(t), 0.22 + 0.42 * sin(pi * min(1, u * 1.1)), cz + r * sin(t)))
    RAD.append(0.06 + 0.50 * sin(pi * min(1, 0.06 + u * 0.86)) ** 1.2)
tube(B, RAD, "white", sides=9)
for i in range(3, 31):
    p, q = B[i], RAD[i]
    t = 0.15 + i / 33 * 6.35
    cone(
        (p[0], p[1] + q * 0.85, p[2]),
        (p[0] - 0.13 * sin(t) * -1, p[1] + q + 0.20, p[2] + 0.13 * cos(t) * -1),
        0.07,
        "bone",
        n=5,
    )
N = [
    (cx - 2.55, 0.55, cz + 0.1),
    (cx - 2.35, 0.75, cz + 1.15),
    (cx - 1.75, 0.7, cz + 1.95),
    (cx - 0.95, 0.42, cz + 2.55),
]
tube(N, [0.42, 0.36, 0.30, 0.24], "white", sides=9)
hx, hz, ha = cx - 0.78, cz + 2.62, 0.62
ball(hx, 0.45, hz, 0.42, "white", (1.25, 0.8, 0.85), ha)
ball(hx + 0.48 * cos(ha), 0.36, hz + 0.48 * sin(ha), 0.28, "white", (1.5, 0.75, 0.75), ha)
[
    cone(
        (hx - 0.25 * cos(ha) - s * 0.2 * sin(ha), 0.7, hz - 0.25 * sin(ha) + s * 0.2 * cos(ha)),
        (hx - 1.15 * cos(ha) - s * 0.42 * sin(ha), 1.0, hz - 1.15 * sin(ha) + s * 0.42 * cos(ha)),
        0.10,
        "bone",
        n=8,
        r1=0.015,
    )
    for s in (-1, 1)
]
W0 = (cx + 0.1, 0.98, cz - 2.2)
TIP = [
    (cx - 0.9, 0.85, cz - 2.95),
    (cx + 1.2, 1.1, cz - 2.9),
    (cx + 2.7, 1.0, cz - 1.5),
    (cx + 3.0, 0.8, cz + 0.5),
    (cx + 2.3, 0.7, cz + 1.9),
]
K = (cx + 0.55, 1.22, cz - 1.35)
for i in range(4):
    a, b = TIP[i], TIP[i + 1]
    g = 9
    pts = []
    fs = []
    for j in range(g + 1):
        for k in range(g + 1):
            e = [(a[q] + (b[q] - a[q]) * k / g) for q in range(3)]
            s = j / g
            s2 = s * (1 - 0.13 * sin(pi * k / g))
            pts.append(
                tuple(
                    K[q] + (e[q] - K[q]) * s2 + (0 if q != 1 else 0.16 * sin(pi * s) * (1 - 0.8 * sin(pi * k / g)))
                    for q in range(3)
                )
            )
    fs = [
        (j * (g + 1) + k, j * (g + 1) + k + 1, (j + 1) * (g + 1) + k + 1, (j + 1) * (g + 1) + k)
        for j in range(g)
        for k in range(g)
    ]
    mesh("wing", pts, fs, "white", smooth=True)
for e in TIP:
    tube([K, tuple((K[q] + e[q]) / 2 + (0.2 if q == 1 else 0) for q in range(3)), e], [0.10, 0.07, 0.025], "bone")
tube([W0, K], [0.22, 0.13], "white")
for x, z in ((-0.35, 0.15), (0.42, 0.32), (0, 0.98)):
    heart(ball(cx + x, 0.32, cz + z, 0.36, "g_ice", (1, 1.1, 0.86)))
lamp(cx, 1.5, cz + 0.4, 11, GLOW["ivory"], 0.4, "heart")
lamp(cx, 3.6, cz, 16, GLOW["ivory"], 0.8, "heart")
box(4.75, -13.95, 2.7, 2.3, 0, 0.05, "fur", 0.2, bevel=0.02)
box(6.3, -13.2, 1.3, 2.4, 0.02, 0.08, "fur", -0.2, bevel=0.03)
table(4.6, -13.7, 2.4, 1.45, -0.28)
box(4.55, -13.7, 1.25, 0.95, 0.55, 0.565, "paper", -0.2, bevel=0)
put("candles", 5.45, -14.0, 0.3, 0.3, 0.28, 0.55, 0, col="props")
shelf(4.6, -15.35, 1.5, 0.4)
box(7.15, -15.2, 0.7, 0.3, 0.2, 0.9, "blue")
rack(2.7, -14.0, 4, 0.16, 2.0, 0.05)
disc(2.75, -12.0, 0.42, 0, 0.1, "wood", n=20)
put("barrel", 3.55, -11.8, 0.55, 0.55, 0.6, 0, 0, col="props")
ball(4.6, 0.04, -11.9, 0.5, "fur", (1, 0.12, 0.9), rough=0.1)
box(2.6, -6.5, 2.9, 0.3, 0.3, 0.45, "wood", 0.02)
[box(2.5, -5.6, 2.4, 0.16, 0.4, 0.55, "wood", s) for s in (0.55, -0.35)]
[put("crate", x, -3.95, 0.68, 0.68, 0.66, 0, 0.05, col="props") for x in (2.8, 3.65)]
rack(4.65, -4.7, 4, 0.13, 1.7)
rack(8.0, -5.4, 6, 0.17, 1.5)
put("rubble", 7.4, -3.95, 0.7, 0.7, 0.3, 0, 1, col="props")
rack(3.75, -2.7, 3, 0.16, 1.1, 0.1)


# 2 --- the moon mirror: a dial of eight phases around a carved moon
def dial(x, z, k, rim, n=24):
    ring(x, z, 3.12, 3.62, -0.1, 0.11, "carved", "stone", tuple(v * 1.5 for v in WALLC[k]), n)
    ring(x, z, 3.60, 3.70, -0.1, 0.14, rim)
    ring(x, z, 3.04, 3.13, -0.1, 0.15, rim)
    disc(
        x,
        z,
        3.06,
        -0.2,
        0.03,
        "teal" if k == "moon" else "carved",
        "stone",
        (1, 1, 1) if k == "moon" else tuple(v * 0.8 for v in FLOORC[k]),
        72,
    )


x, z = 32, -9
dial(x, z, "moon", "silver")


def moonface(x, z, r, h):
    n = 40
    v = [(x, h + r * 0.16, z)]
    uv = [(0.5, 0.5)]
    f = []
    for j in range(1, 9):
        for i in range(n):
            t = tau * i / n
            s = j / 8
            v.append((x + r * s * cos(t), h + r * 0.16 * (1 - s * s), z + r * s * sin(t)))
            uv.append((0.5 + 0.485 * s * cos(t), 0.5 - 0.485 * s * sin(t)))
    f = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)] + [
        (1 + (j - 1) * n + i, 1 + j * n + i, 1 + j * n + (i + 1) % n, 1 + (j - 1) * n + (i + 1) % n)
        for j in range(1, 8)
        for i in range(n)
    ]
    return heart(mesh("moon", v, f, "moonlit", smooth=True, uv=uv))


moonface(x, z, 1.22, 0.05)
ring(x, z, 1.21, 1.33, 0, 0.16, "silver")
for i in range(8):
    t = -pi / 2 + tau * (i + 0.5) / 8
    p, q = x + 2.2 * cos(t), z + 2.2 * sin(t)
    moonface(p, q, 0.50, 0.045)
    ring(p, q, 0.50, 0.56, 0, 0.11, "silver")
    s = (i - 3.5) / 4
    if abs(s) > 0.15:
        g = [(p + 0.50 * cos(a), q + 0.50 * sin(a)) for a in np.linspace(-pi / 2, pi / 2, 18)]
        e = [(p + 0.50 * cos(a) * (1 - 1.7 * abs(s)), q + 0.50 * sin(a)) for a in np.linspace(pi / 2, -pi / 2, 18)][
            1:-1
        ]
        g = [(2 * p - a, b) for a, b in g + e] if s < 0 else g + e
        prism(g, 0.05, 0.145, "teal", bevel=0)
for i in range(8):
    star(
        x + 3.37 * cos(tau * i / 8), z + 3.37 * sin(tau * i / 8), 0.02, 0.30 if i % 2 else 0.42, 8, 0.10, 0.17, "silver"
    )
ring(x, z, 4.86, 4.90, -0.05, 0.022, "gold")
[star(x + 4.88 * cos(tau * i / 8), z + 4.88 * sin(tau * i / 8), 0.02, 0.27, 8, 0, 0.05, "gold") for i in range(8)]
lamp(x, 1.9, z, 26, GLOW["moon"], 0.6, "heart")
lamp(x, 4.5, z, 60, GLOW["moon"], 1, "heart")
rug(27.2, -13.7, 3.9, 3.2, "blue")
table(27.3, -14.5, 3.3, 1.5)
box(26.6, -14.4, 1.4, 1.1, 0.55, 0.57, "paper", -0.13, bevel=0)
put("candles", 27.6, -15.0, 0.4, 0.4, 0.35, 0.55, col="props")
[ball(28.0 + i * 0.35, 0.72, -14.6 - 0.2 * (i % 2), 0.15, "silver") for i in range(3)]
[
    put("rubble", p, q, 0.8, 0.7, 0.28, 0, R.random() * 6, (1.3, 1.4, 1.5), "props")
    for p, q in ((30.1, -13.7), (29.6, -14.1))
]
disc(37.0, -13.9, 1.95, 0, 0.04, "blue")
ring(37, -13.9, 1.7, 1.76, 0.02, 0.06, "gold")
ring(37.1, -14.2, 1.0, 1.08, 0.55, 0.64, "gold")
[
    tube(
        [(37.1 + 1.0 * cos(t) * c, 0.6 + 0.5 * sin(t), -14.2 + 1.0 * cos(t) * s) for t in np.linspace(0, tau, 20)],
        0.035,
        "gold",
    )
    for c, s in ((0.9, 0.4), (0.35, 0.93), (0.75, -0.65))
]
ball(37.1, 0.62, -14.2, 0.24, "gold")
disc(37.1, -14.2, 0.3, 0, 0.35, "bronze")
statue(35.0, -14.7, 0)
statue(39.1, -13.2, 1.2)
shelf(24.9, -14.0, 1.6, 0.5, pi / 2)
[statue(p, -3.5) for p in (26.3, 33.1)]

# 3 --- the scarlet court: a rose window of glass in the floor, a carpet, a throne
x, z = 48.98, -9.12
ring(x, z, 2.80, 2.98, -0.1, 0.10, "bronze")
heart(disc(x, z, 2.84, -0.2, 0.0, "glass"))
ring(x, z, 0.72, 0.82, 0, 0.10, "bronze")
heart(ball(x, 0.02, z, 0.66, "g_red", (1, 0.22, 1)))
ring(x, z, 0.36, 0.40, 0.1, 0.17, "gold")
for i in range(16):
    t = tau * i / 16
    u = (cos(t), sin(t))
    tube(
        [
            (x + u[0] * 0.8, 0.05, z + u[1] * 0.8),
            (x + u[0] * 2.05, 0.06, z + u[1] * 2.05),
            (x + 2.82 * u[0], 0.05, z + 2.82 * u[1]),
        ],
        0.045,
        "bronze",
        sides=3,
    )
    t += pi / 16
    p, q = x + 2.28 * cos(t), z + 2.28 * sin(t)
    ring(p, q, 0.36, 0.42, 0, 0.10, "bronze")
    [ring(p + 0.2 * cos(t + s), q + 0.2 * sin(t + s), 0.12, 0.15, 0, 0.08, "bronze") for s in (0, 2.1, 4.2)]
lamp(x, 1.4, z, 26, GLOW["scarlet"], 0.5, "heart")
lamp(x, 4, z, 55, GLOW["scarlet"], 1, "heart")
rug(48.98, -13.05, 3.1, 1.85)
rug(48.98, -4.3, 3.1, 3.7)
[star(48.98, q, 0.05, 0.5, 4, 0.04, 0.07, "gold") for q in (-4.6, -13.0)]
for i in range(3):
    box(
        48.98,
        -14.5 - i * 0.28,
        3.7 - i * 0.3,
        0.9 + 0.5 * (2 - i) * 0.5,
        i * 0.13,
        0.13 + i * 0.13,
        "carved",
        c=(0.8, 0.6, 0.62),
    )
box(48.98, -15.55, 1.15, 0.85, 0.35, 0.75, "darkwood")
box(48.98, -15.45, 0.8, 0.7, 0.75, 0.85, "red")
box(48.98, -16.05, 1.3, 0.22, 0.4, 1.85, "darkwood")
box(48.98, -15.93, 0.8, 0.06, 0.8, 1.6, "red")
[cone((48.98 + s, 1.0, -16.05), (48.98 + s, 2.3 - abs(s) * 0.5, -16.05), 0.11, "bronze") for s in (-0.62, 0, 0.62)]
[box(48.98 + s * 0.56, -15.5, 0.15, 0.8, 0.7, 0.98, "bronze") for s in (-1, 1)]
for s in (-1, 1):
    statue(48.98 + s * 1.15, -15.75)
    put("candles", 48.98 + s * 1.5, -14.9, 0.45, 0.45, 0.5, 0.1, col="props")
    disc(48.98 + s * 1.55, -16.35, 0.28, 0, 1.4, "carved", c=(1.1, 0.9, 0.9))
    [
        box(
            48.98 + s * (3.5 - i * 0.115),
            -14.75 - i * 0.165 + 1.0 * 0 - 0.0,
            0.17,
            0.20,
            0.1,
            1.18 + 0.05 * (i % 2),
            "red",
            s * -0.96,
            bevel=0.05,
        )
        for i in range(9)
    ]
rug(41.0, -13.7, 1.3, 2.3)
box(40.7, -14.0, 0.7, 1.1, 0.1, 0.5, "darkwood")
put("candles", 40.9, -15.5, 0.6, 0.4, 0.5, 0.0, col="props")
rack(57.2, -14.2, 9, 0.21, 2.6)
table(58.85, -13.2, 0.95, 1.0, 0.1)
put("candles", 58.85, -13.3, 0.3, 0.3, 0.3, 0.55, col="props")
box(58.6, -15.2, 0.7, 0.12, 0.2, 1.0, "red")
for p, q in ((59.3, -14.3), (60.2, -13.9)):
    cone((p, 0, q), (p, 0.75, q), 0.22, "iron", n=12, r1=0.17)
    ball(p, 0.95, q, 0.15, "silver")
    [ball(p + s * 0.23, 0.72, q, 0.12, "silver") for s in (-1, 1)]
rack(62.2, -11.9, 4, 0.2, 1.7, 0.1)
box(61.0, -12.5, 0.9, 0.5, 0, 0.4, "darkwood", 0.3)
put("barrel", 59.15, -6.4, 1.1, 1.1, 0.9, 0, 0, col="props")
put("candles", 59.15, -6.45, 0.3, 0.3, 0.3, 0.9, col="props")
[put("barrel", p, q, 0.95, 0.95, 0.9, 0, 1, col="props") for p, q in ((60.6, -4.35), (60.1, -2.8), (58.35, -6.7))]
shelf(56.55, -3.7, 2.2, 0.5, pi / 2, False)
shelf(57.1, -3.7, 2.0, 0.3, pi / 2)
put("crate", 57.9, -2.75, 0.75, 0.5, 0.3, 0, 0.3, col="props")

# 4 --- the hall of stars: a dragon's skull above a basin where the instrument turns
x, z = 16.02, 9.32
ring(x, z, 3.55, 4.15, -0.15, 0.14, "carved", "stone", (1.1, 1.08, 1.02), 28)
ring(x, z, 2.98, 3.56, -0.15, 0.20, "carved", "stone", (0.95, 0.86, 0.7), 24)
[ring(x, z, a, a + 0.05, 0, 0.22, "bronze") for a in (2.95, 3.30, 3.53)]
heart(disc(x, z, 2.97, -0.75, -0.35, "water"))
ring(x, z, 2.93, 2.99, -0.7, 0.1, "carved", "stone")
for i in range(12):
    t = tau * i / 12
    star(x + 3.25 * cos(t), z + 3.25 * sin(t), 0.02, 0.24, 8, 0.19, 0.26, "gold")
lamp(x, 0.9, z, 34, GLOW["stars"], 0.5, "heart")
lamp(x, 4.2, z, 70, GLOW["stars"], 1, "heart")


def skull(x, z):
    ball(x, 0.55, z + 2.6, 0.95, "bone", (1.0, 0.75, 1.0))
    ball(x, 0.5, z + 3.6, 0.72, "bone", (0.95, 0.7, 1.35))
    ball(x, 0.38, z + 4.9, 0.52, "bone", (0.85, 0.65, 1.5))
    ball(x, 0.3, z + 5.75, 0.42, "bone", (1, 0.65, 1.0))
    [cone((x + s * 0.19, 0.5, z + 5.95), (x + s * 0.17, 0.28, z + 6.35), 0.10, "dark", n=8, r1=0.06) for s in (-1, 1)]
    cone((x, 0.9, z + 2.6), (x, 1.5, z + 1.2), 0.28, "bone", n=8)
    for s in (-1, 1):
        ball(x + s * 0.72, 0.62, z + 3.95, 0.30, "dark", (1.1, 0.8, 0.8), s * 0.4)
        heart(ball(x + s * 0.72, 0.72, z + 3.95, 0.12, "g_blue"))
        ball(x + s * 0.85, 0.75, z + 3.45, 0.34, "bone", (1.5, 0.5, 0.55), s * 0.5)
        tube(
            [
                (x + s * 0.75, 0.85, z + 2.3),
                (x + s * 1.7, 1.2, z + 2.0),
                (x + s * 2.6, 1.35, z + 1.5),
                (x + s * 3.0, 1.45, z + 0.7),
                (x + s * 3.6, 1.5, z + 0.1),
            ],
            [0.34, 0.32, 0.26, 0.18, 0.03],
            "bone",
            sides=7,
        )
        tube(
            [
                (x + s * 0.8, 0.7, z + 2.7),
                (x + s * 1.8, 0.8, z + 2.6),
                (x + s * 2.6, 0.9, z + 2.0),
                (x + s * 2.8, 1, z + 1.3),
            ],
            [0.22, 0.2, 0.13, 0.03],
            "bone",
        )
        tube(
            [(x + s * 0.45, 0.95, z + 2.0), (x + s * 0.8, 1.3, z + 1.3), (x + s * 1.2, 1.4, z + 0.3)],
            [0.2, 0.17, 0.03],
            "bone",
        )
        for i in range(5):
            cone(
                (x + s * (0.55 - 0.05 * i), 0.22, z + 4.5 + i * 0.33),
                (x + s * (0.72 - 0.05 * i), 0.02, z + 4.6 + i * 0.33),
                0.07,
                "bone",
            )
        [
            cone(
                (x + s * (1.0 + 0.1 * i), 0.6, z + 3.1 + 0.35 * i),
                (x + s * (1.65 + 0.05 * i), 0.75, z + 2.95 + 0.5 * i),
                0.13,
                "bone",
            )
            for i in range(3)
        ]
        tube(
            [
                (x + s * 1.6, 0.35, z + 4.1),
                (x + s * 2.6, 0.4, z + 4.0),
                (x + s * 3.2, 0.35, z + 3.7),
                (x + s * 3.8, 0.3, z + 2.6),
            ],
            [0.2, 0.13, 0.2, 0.15],
            "bone",
        )
    ring(x, z + 3.75, 0.32, 0.37, 1.0, 1.08, "bronze")
    heart(ball(x, 1.05, z + 3.1, 0.17, "g_blue"))


skull(16.02, 0.05)
for s in range(4):
    tube(
        [
            (21.0 + s * 0.42, 0.1, 2.0 + s * 0.5),
            (21.5 + s * 0.4, 0.5, 2.9 + s * 0.4),
            (21.2 + s * 0.45, 0.1, 3.9 + s * 0.2),
        ],
        [0.05, 0.12, 0.06],
        "bone",
    )
[ball(10.4 + R.uniform(-0.4, 0.4), 0.16, 2.6 + R.uniform(-0.4, 0.5), 0.2, "bone") for _ in range(6)]
[put("barrel", 9.0 + i * 0.5, 3.9 - i * 0.42, 0.5, 0.5, 0.5, 0, i, col="props") for i in range(3)]
put("bones", 10.9, 3.1, 1.1, 1.0, 0.4, 0, 1, col="props")
put("rubble", 9.4, 14.8, 1.2, 1.0, 0.4, 0, 0.8, col="props")
put("rubble", 10.4, 15.6, 1.0, 0.9, 0.35, 0, 2, col="props")
put("rubble", 16.6, 16.2, 0.7, 0.6, 0.25, 0, 2, col="props")
x, z = 4.23, 5.37
ring(x, z, 1.24, 1.32, -0.05, 0.03, "silver")
ring(x, z, 1.06, 1.09, -0.05, 0.03, "g_violet")
for i in range(8):
    t = tau * i / 8
    u = t + tau * 3 / 8
    heart(
        tube(
            [
                (x + 1.06 * cos(t), 0.02, z + 1.06 * sin(t)),
                (x + 0.53 * (cos(t) + cos(u)), 0.02, z + 0.53 * (sin(t) + sin(u))),
                (x + 1.06 * cos(u), 0.02, z + 1.06 * sin(u)),
            ],
            0.017,
            "g_violet",
            sides=2,
        )
    )
lamp(x, 0.9, z, 16, (0.45, 0.14, 1), 0.4, "heart")
shelf(1.6, 4.8, 4.0, 0.55, pi / 2)
shelf(7.2, 3.2, 2.2, 0.5, pi / 2)
shelf(6.2, 2.5, 1.4, 0.4)
ball(6.4, 0.5, 3.3, 0.40, "bronze")
ring(6.4, 3.3, 0.42, 0.47, 0.45, 0.53, "gold")
ring(2.6, 6.35, 0.44, 0.50, 0.3, 0.37, "bronze")
ball(2.6, 0.33, 6.35, 0.2, "gold")
[
    box(p, q, 0.55, 0.42, 0.0, 0.08, "paper", a)
    for p, q, a in ((2.3, 4.4, 0.1), (3.4, 7.15, 0.5), (6.55, 4.6, 0.3), (6.4, 6.2, 0.2))
]
table(6.25, 6.9, 0.7, 1.0, 0.25, 0.4)
box(2.35, 5.15, 0.5, 0.4, 0, 0.2, "gold")
for i in range(10):
    box(3.75 - i * 0.262, 13.05, 0.25, 2.55, -1.2, -0.07 - i * 0.085, "slab", c=(0.95, 0.95, 1), bevel=0.015)
box(2.6, 11.72, 2.7, 0.28, -0.4, 0.30, "slab", c=(1.4, 1.4, 1.45))
box(2.6, 14.52, 2.7, 0.28, -0.4, 0.30, "slab", c=(1.4, 1.4, 1.45))
put("crate", 7.05, 10.7, 0.85, 0.8, 0.75, 0, 0, col="props")
put("barrel", 7.3, 11.6, 0.62, 0.62, 0.6, 0, 0, col="props")
put("barrel", 6.4, 10.7, 0.4, 0.4, 0.5, 0, 0, col="props")
put("crate", 2.55, 15.4, 0.85, 0.85, 0.7, 0, 0.1, col="props")
shelf(1.75, 15.5, 1.5, 0.6, pi / 2, False)
put("barrel", 2.8, 10.75, 0.6, 0.6, 0.45, 0, 0, col="props")
put("rubble", 6.3, 16.1, 0.6, 0.5, 0.3, 0, 0, col="props")

# 5 --- the temple of the sun: a golden sun set in the floor, lions, carpets
x, z = 32, 9
ring(x, z, 3.12, 3.62, -0.1, 0.11, "carved", "stone", (1.0, 0.82, 0.6), 32)
ring(x, z, 3.60, 3.70, -0.1, 0.15, "gold")
ring(x, z, 3.04, 3.13, -0.1, 0.16, "gold")
disc(x, z, 3.06, -0.2, 0.03, "carved", "stone", (0.62, 0.5, 0.42), 72)
star(x, z, 1.0, 2.95, 8, 0.03, 0.26, "gold", 0)
star(x, z, 1.0, 2.5, 8, 0.03, 0.20, "gold", pi / 8)
star(x, z, 1.0, 1.95, 16, 0.02, 0.13, "bronze", pi / 16)
ring(x, z, 0.92, 1.10, 0, 0.30, "gold")
ring(x, z, 1.12, 1.18, 0, 0.2, "bronze")
heart(ball(x, 0.1, z, 0.92, "g_sun", (1, 0.42, 1)))
[
    star(
        x + 3.37 * cos(tau * i / 8),
        z + 3.37 * sin(tau * i / 8),
        0.02,
        0.34 if i % 2 == 0 else 0.24,
        4,
        0.1,
        0.2,
        "gold",
    )
    for i in range(8)
]
[
    box(
        x + 3.37 * cos(tau * i / 96),
        z + 3.37 * sin(tau * i / 96),
        0.28,
        0.03,
        0.09,
        0.125,
        "gold",
        tau * i / 96,
        bevel=0,
    )
    for i in range(96)
    if i % 12 not in (0, 1, 11)
]
lamp(x, 1.7, z, 34, GLOW["sun"], 0.6, "heart")
lamp(x, 4.5, z, 60, GLOW["sun"], 1, "heart")
rug(26.6, 9, 3.4, 3.5)
rug(37.4, 9, 3.4, 3.5)
[star(p, 9, 0.22, 0.72, 12, 0.04, 0.08, "gold") for p in (26.3, 37.5)]
[disc(p, 9, 0.24, 0.03, 0.09, "gold", n=30) for p in (26.3, 37.5)]
for q, s in ((3.4, 1), (14.4, 1)):
    disc(32, q, 1.05, 0, 0.30, "bronze")
    [
        cone(
            (32 + 0.62 * cos(t), 0.42, q + 0.62 * sin(t)),
            (32 + (1.0 + 0.12 * (i % 2)) * cos(t + 0.12), 0.34, q + (1.0 + 0.12 * (i % 2)) * sin(t + 0.12)),
            0.17,
            "gold",
            n=5,
        )
        for i, t in enumerate(np.linspace(0, tau, 27)[:-1])
    ]
    [
        cone(
            (32 + 0.4 * cos(t), 0.58, q + 0.4 * sin(t)),
            (32 + 0.74 * cos(t), 0.56, q + 0.74 * sin(t)),
            0.15,
            "gold",
            n=5,
        )
        for t in np.linspace(0.1, tau + 0.1, 19)[:-1]
    ]
    ball(32, 0.5, q, 0.50, "gold", (0.92, 0.7, 1))
    ball(32, 0.74, q + 0.26, 0.23, "gold", (1.1, 0.7, 0.9))
    ball(32, 0.92, q + 0.22, 0.09, "bronze", (1.3, 0.7, 0.8))
    tube([(32, 0.86, q - 0.3), (32, 0.92, q + 0.15)], 0.09, "gold")
    [ball(32 + s2 * 0.2, 0.82, q - 0.06, 0.075, "dark") for s2 in (-1, 1)]
    [ball(32 + s2 * 0.36, 0.78, q - 0.36, 0.12, "gold") for s2 in (-1, 1)]
    for p in (30.75, 33.25):
        put("candles", p, q + 0.3, 0.5, 0.5, 0.7, 0, 0, col="props")
        lamp(p, 1.1, q + 0.3, 7, (1, 0.5, 0.18), 0.1)
for p, q in ((26.3, 4.2), (26, 6.7), (26.1, 11.2), (38.4, 4.1), (25.9, 14.5), (38.6, 14.4)):
    coins(p, q, 0.75, 60)
[
    box(p, q, 0.62, 1.7, 0.0, 0.04, "red", bevel=0.01)
    for p, q in ((29.15, 4.2), (34.85, 4.2), (29.15, 13.9), (34.85, 13.9))
]
put("barrel", 26.45, 3.0, 0.7, 0.7, 0.7, 0, 0, (1.5, 1.1, 0.6), col="props")
put("chest", 38.2, 12.6, 0.9, 0.65, 0.6, 0, 0.3, (1.4, 1.1, 0.7), "props")
disc(39.2, 13.1, 0.38, 0.1, 0.2, "bronze", n=24)
rack(25.0, 13.6, 2, 0.2, 1.4, 0, "gold")

# 6 --- the sunken crown: a drowned queen of stone pours green water under a bridge
x = 48.98
[
    box(x + s * 2.05, q, 0.44, n - 0.02, -0.4, 0.20, "carved", c=(1.05, 1.05, 0.8))
    for s in (-1, 1)
    for q, n in ((6.0, 3.72), (13.4, 6.6))
]
[box(x + s * 2.05, q, 0.13, n - 0.1, 0.19, 0.23, "gold") for s in (-1, 1) for q, n in ((6.0, 3.72), (13.4, 6.6))]
[box(x + s * 2.05, 9, 0.44, 2.5, -0.4, -0.13, "carved") for s in (-1, 1)]
heart(box(x, 10.4, 3.75, 12.7, -0.9, -0.32, "jade"))
box(x, 10.4, 4.2, 13, -1.2, -0.95, "dark")
box(x, 16.72, 4.3, 0.2, -0.6, 0.12, "carved")
for i in range(6):
    box(46.5 + i * 1.0, 9.0, 0.97, 2.3, -0.12, 0.13, "slab", col="stone", c=(1.25, 1.25, 1.12), bevel=0.03)
[box(x, 9 + s * 1.14, 6.1, 0.13, 0.1, 0.20, "carved", c=(1.3, 1.2, 0.9)) for s in (-1, 1)]
[box(46.5 + i, 9 + s * 0.98, 0.7, 0.05, 0.12, 0.15, "gold", bevel=0) for i in range(6) for s in (-1, 1)]


def queen(x, z):
    g = (1.3, 1.4, 1.35)
    ball(x, 0.1, z + 1.7, 1.36, "slab", (1, 0.66, 1.36), c=g)
    ball(x, 0.95, z + 2.1, 0.5, "slab", (1.5, 0.5, 0.6), c=g)
    tube([(x, 1.05, z + 1.8), (x, 1.32, z + 2.45), (x, 1.25, z + 2.85)], [0.10, 0.15, 0.20], "slab", c=g)
    ball(x, 1.02, z + 3.12, 0.34, "slab", (1.15, 0.5, 0.35), c=g)
    ball(x, 0.85, z + 3.55, 0.34, "slab", (1, 0.6, 0.55), c=g)
    ball(x, 0.98, z + 3.32, 0.22, "dark", (1.1, 0.5, 0.5))
    for s in (-1, 1):
        ball(x + s * 0.52, 1.0, z + 2.2, 0.26, "slab", (1.2, 0.45, 0.62), c=g)
        heart(ball(x + s * 0.52, 1.08, z + 2.2, 0.15, "g_jade", (1.3, 0.5, 0.6)))
        ball(x + s * 0.72, 0.85, z + 2.75, 0.33, "slab", (1, 0.6, 1), c=g)
        tube(
            [(x + s * 0.28, 1.16, z + 1.93), (x + s * 0.55, 1.2, z + 1.83), (x + s * 0.85, 1.08, z + 1.98)],
            0.06,
            "slab",
            c=g,
        )
        for i in range(8):
            a = i * 0.22
            tube(
                [
                    (x + s * 1.0, 0.85 - i * 0.04, z + 0.9 + a),
                    (x + s * (1.45 + 0.05 * i), 0.75, z + 1.5 + a),
                    (x + s * (1.35 + 0.1 * i), 0.6, z + 2.2 + a),
                    (x + s * (1.7 + 0.09 * i), 0.45, z + 2.9 + a * 0.6),
                    (x + s * (1.5 + 0.16 * i), 0.25, z + 3.4 + a * 0.5),
                ],
                [0.15, 0.17, 0.14, 0.11, 0.04],
                "slab",
                c=(1.1, 1.2, 1.15),
            )
    for i in range(16):
        t = pi + pi * i / 15
        tube(
            [(x + 1.55 * cos(t), 0.85, z + 1.45 + 0.5 * sin(t)), (x + 1.6 * cos(t), 1.12, z + 1.4 + 0.55 * sin(t))],
            0.16,
            "gold",
        )
    tube(
        [
            (x - 1.6, 0.9, z + 1.5),
            (x - 0.8, 1.25, z + 1.25),
            (x, 1.34, z + 1.18),
            (x + 0.8, 1.25, z + 1.25),
            (x + 1.6, 0.9, z + 1.5),
        ],
        0.20,
        "gold",
    )
    ring(x, z + 1.2, 0.22, 0.32, 1.4, 1.55, "bronze")
    heart(ball(x, 1.5, z + 1.2, 0.22, "g_jade", (1, 0.6, 1.2)))
    for i in range(9):
        t = pi * (1.06 + 0.11 * i)
        k = 1.0 if i % 2 == 0 else 0.75
        cone(
            (x + 1.2 * cos(t), 1.1, z + 1.25 + 0.5 * sin(t)),
            (x + (1.35 + 1.15 * k) * cos(t), 1.45, z + 1.3 + (0.55 + 1.25 * k) * sin(t)),
            0.14,
            "gold",
            n=5,
        )


queen(x, 1.0)
lamp(x, 0.8, 6.2, 24, GLOW["crown"], 0.5, "heart")
lamp(x, 1.2, 12.5, 26, GLOW["crown"], 0.7, "heart")
lamp(x, 4.5, 9, 60, GLOW["crown"], 1, "heart")
for _ in range(16):
    put(
        "rubble",
        x + R.uniform(-1.3, 1.3),
        R.uniform(11.5, 16),
        0.7,
        0.6,
        0.3,
        -0.75,
        R.random() * 6,
        (0.4, 0.8, 0.6),
        "props",
    )
for p in (
    [(42.3, 0.1, 2.4), (43.0, 0.4, 3.6), (42.2, 0.15, 5.0), (42.6, 0.05, 6.6)],
    [(43.6, 0.8, 1.6), (44.6, 0.4, 2.6), (45.3, 0.2, 3.6), (45.2, 0.1, 5.2)],
    [(41.2, 0.5, 3.6), (41.6, 0.2, 5.0), (41.2, 0.05, 6.4)],
    [(53.0, 0.9, 1.4), (53.2, 0.4, 3.0), (54.2, 0.2, 4.6), (54.6, 0.05, 6.2)],
    [(54.9, 0.8, 2.8), (55.0, 0.3, 4.6), (55.3, 0.05, 6.4)],
):
    root(p, 0.17, 0.03)
[
    fern(p, q, r)
    for p, q, r in (
        (46.2, 2.7, 0.7),
        (45.0, 6.1, 0.5),
        (51.5, 2.6, 0.7),
        (51.9, 4.3, 0.55),
        (53.1, 6.3, 0.5),
        (41.4, 4.2, 0.5),
        (42.5, 14.6, 0.5),
        (55.2, 14.4, 0.4),
        (45.3, 13.9, 0.4),
    )
]
rug(59.5, 5.0, 2.8, 4.6)
disc(59.55, 5.0, 1.12, 0, 0.22, "bronze")
ring(59.55, 5, 0.92, 1.0, 0.2, 0.27, "gold")
tube([(60.45, 0.45, 6.2), (59.95, 0.55, 5.5), (59.6, 0.6, 5.1)], [0.22, 0.17, 0.2], "gold")
[
    tube([(59.6, 0.6, 5.1), (59.4 + 0.12 * i, 0.62, 4.75), (59.35 + 0.13 * i, 0.5, 4.45)], 0.055, "gold")
    for i in range(4)
]
heart(ball(59.5, 0.62, 4.75, 0.27, "g_red"))
lamp(59.5, 1.3, 4.7, 12, (1, 0.08, 0.12), 0.2, "heart")
[box(p, 5.0, 0.75, 2.9, 0, 0.30, "carved", c=(1.1, 1, 0.85)) for p in (57.35, 61.65)]
for p in (57.35, 61.65):
    ball(p, 0.42, 3.95, 0.2, "slab")
    ball(p, 0.36, 5.0, 0.34, "slab", (0.8, 0.5, 1.6))
    ball(p, 0.34, 6.0, 0.26, "slab", (0.8, 0.45, 1.7))
for i in range(9):
    box(61.15 + i * 0.2, 12.85, 0.19, 2.0, -1.2, -0.05 - i * 0.085, "slab", bevel=0.015)
box(61.9, 11.72, 1.9, 0.24, -0.4, 0.3, "slab", c=(1.4, 1.4, 1.4))
box(61.9, 14.08, 1.9, 0.24, -0.4, 0.3, "slab", c=(1.4, 1.4, 1.4))
put("chest", 59.0, 13.75, 1.3, 0.8, 0.75, 0, 0.05, col="props")
coins(59.1, 14.8, 0.85, 260)
put("barrel", 60.5, 14.3, 0.35, 0.35, 0.55, 0, 0, (1.6, 1.2, 0.6), col="props")

# 7 --- the lantern garden: an old cherry tree in a round pool
x, z = 14.4, 28.55
ring(x, z, 3.22, 3.62, -0.15, 0.22, "carved", "stone", (1.25, 1.15, 1.0), 30)
ring(x, z, 3.16, 3.24, -0.15, 0.26, "bronze")
heart(disc(x, z, 3.22, -0.8, -0.18, "koi"))
tk = (15.4, 29.6)
for i in range(14):
    t = tau * i / 14 + 0.2
    r = 1.0 + 0.5 * R.random()
    root(
        [
            (tk[0] + 0.2 * cos(t), 0.55, tk[1] + 0.2 * sin(t)),
            (tk[0] + r * 0.6 * cos(t + 0.2), 0.1, tk[1] + r * 0.55 * sin(t + 0.2)),
            (tk[0] + r * 1.15 * cos(t), -0.22, tk[1] + r * sin(t)),
        ],
        0.22,
        0.05,
    )
ball(tk[0], -0.2, tk[1], 1.15, "moss", (1.15, 0.35, 0.95), rough=0.08)
ball(13.6, -0.2, 29.3, 0.7, "moss", (1.2, 0.4, 0.8), rough=0.1)
tube(
    [(15.6, 0.1, 30.0), (15.25, 0.8, 29.3), (14.6, 1.3, 28.6), (15.0, 1.8, 27.6), (14.9, 2.1, 26.9)],
    [0.52, 0.40, 0.33, 0.27, 0.16],
    "bark",
    sides=8,
)
BR = [
    ((14.6, 1.4, 28.6), (13.2, 1.9, 28.2), (12.0, 2.1, 28.0)),
    ((14.9, 1.8, 27.6), (13.9, 2.2, 26.7), (13.2, 2.3, 26.2)),
    ((15.0, 1.9, 27.3), (16.2, 2.2, 26.4), (16.9, 2.3, 25.9)),
    ((14.8, 1.6, 28.1), (16.4, 2.0, 27.8), (18.2, 2.2, 27.4)),
    ((14.9, 2.1, 26.9), (14.9, 2.4, 26.0), (15.0, 2.4, 25.4)),
]
for b in BR:
    tube(b, [0.17, 0.12, 0.04], "bark")
for px, pz, r in (
    (12.0, 27.7, 0.85),
    (12.9, 28.3, 0.5),
    (13.3, 26.3, 0.85),
    (14.4, 25.6, 0.8),
    (15.4, 25.6, 0.75),
    (16.7, 25.9, 0.85),
    (16.0, 26.8, 0.5),
    (17.6, 27.2, 0.8),
    (18.6, 27.0, 0.65),
    (17.8, 28.1, 0.5),
    (14.0, 26.9, 0.5),
):
    for _ in range(int(210 * r)):
        t = R.random() * tau
        q = r * R.random() ** 0.55
        ball(
            px + q * cos(t),
            2.15 + 0.5 * r * (1 - (q / r) ** 2) * R.uniform(-0.4, 1),
            pz + 0.8 * q * sin(t),
            R.uniform(0.05, 0.105),
            "pink",
            (1, 0.6, 1),
            t,
            c=(1, 1, 1),
            sub=1,
            rough=0.2,
        )
for p, q in ((13.6, 27.45), (16.0, 26.3), (16.55, 28.45), (18.75, 27.95), (11.65, 28.7)):
    heart(ball(p, 1.45, q, 0.20, "g_lamp", (1, 1.2, 1)))
    disc(p, q, 0.10, 1.62, 1.72, "darkwood", n=12)
    lamp(p, 1.1, q, 9, (1, 0.62, 0.28), 0.2, "heart")
lamp(x, 1.0, z, 12, (0.2, 0.6, 1), 0.6, "heart")
lamp(x - 1, 4.6, z, 40, (1, 0.6, 0.66), 1, "heart")
for p, q, a in ((12.0, 30.4, 0.8), (13.5, 30.6, 0.9), (12.3, 29.1, -1.0), (17.0, 29.2, 0.9)):
    ball(p, -0.14, q, 0.15, "pink", (2.2, 0.4, 0.8), a, c=(1.2, 0.5, 0.1))
    cone((p - 0.3 * cos(a), -0.14, q - 0.3 * sin(a)), (p - 0.5 * cos(a), -0.14, q - 0.5 * sin(a)), 0.02, "pink", r1=0.1)
[
    bush(p, q, 0.5, 22, m)
    for p, q, m in (
        (7.7, 31.2, "pink"),
        (11.3, 32.4, "pink"),
        (14.6, 32.5, "pink"),
        (10.4, 27.9, "pink"),
        (14.2, 22.8, "pink"),
        (14.3, 24.3, "leaf"),
        (19.2, 23.0, "pink"),
        (11.6, 24.6, "leaf"),
        (10.3, 26.4, "leaf"),
        (9.7, 33.7, "leaf"),
        (17.9, 21.8, "leaf"),
        (12.6, 21.7, "leaf"),
        (13.1, 34.6, "leaf"),
        (6.9, 22.0, "leaf"),
        (19.0, 32.0, "pink"),
        (18.8, 33.0, "leaf"),
        (15.4, 34.7, "pink"),
        (21.6, 30.4, "leaf"),
        (8.4, 22.4, "pink"),
    )
]
[
    fern(*q)
    for q in (
        (1.9, 24.3, 0.65),
        (1.8, 26.6, 0.55),
        (3.6, 29.0, 0.7),
        (6.95, 24.1, 0.6),
        (17.6, 22.2, 0.5),
        (10.2, 24.0, 0.4),
        (22.4, 30.3, 0.4),
    )
]
[flower(p, q) for p, q in ((6.3, 28.7), (8.3, 26.4), (19.4, 29.6), (19.0, 32.8), (1.45, 25.6))]
for i in range(10):
    p = 2.9 + i * 0.28 if i < 7 else 6.5 + (i - 7) * 0.5
    [
        tube(
            [(p + R.uniform(-0.05, 0.05), 0.95, 20.45), (p, 0.6, 20.9 + 0.4 * R.random())],
            [0.03, 0.09],
            R.choice(("herb", "leaf", "paper")),
        )
        for _ in range(3)
    ]
rug(4.3, 23.4, 2.6, 2.7, "green")
table(4.2, 23.0, 1.6, 0.8)
table(4.1, 24.0, 2.6, 0.9)
disc(4.9, 24.0, 0.55, 0.55, 0.68, "slab", c=(1.2, 1.1, 0.9))
box(3.65, 23.9, 0.85, 0.8, 0.55, 0.62, "paper", 0.1)
[ball(p, 0.68, 23.0, 0.16, "slab") for p in (3.8, 4.5)]
rug(4.0, 27.7, 1.3, 1.1, "red")
box(3.2, 27.6, 0.75, 0.5, 0, 0.35, "wood", 0.5)
bush(3.0, 26.2, 0.5, 20, "herb")
box(2.6, 25.7, 1.1, 0.35, 0.1, 0.5, "wood", 0.7)
[disc(p, q, 0.28, 0, 0.25, "bronze", n=20) for p, q in ((15.8, 23.0), (17.1, 23.3))]
box(16.1, 23.4, 1.1, 0.3, 0, 0.3, "wood")

# 8 --- the serpent's sanctuary: a serpent of bronze and jade biting its tail
x, z = 32, 27
ring(x, z, 3.12, 3.62, -0.1, 0.11, "carved", "stone", (0.8, 0.98, 0.68), 24)
ring(x, z, 3.60, 3.70, -0.1, 0.15, "bronze")
ring(x, z, 2.86, 2.94, -0.1, 0.13, "bronze")
disc(x, z, 3.1, -0.2, 0.03, "carved", "stone", (0.6, 0.8, 0.6), 72)
n = 40
S = [(x + 2.12 * cos(-1.75 + 5.95 * i / n), 0.26, z + 2.12 * sin(-1.75 + 5.95 * i / n)) for i in range(n + 1)]
tube(S[::-1], [0.42 * min(1, 0.22 + 1.5 * i / n) for i in range(n + 1)], "scale", sides=9)
T = S[0]
for i in range(150):
    u = i / 150
    t = -1.75 + 5.95 * (1 - u)
    k = 0.42 * min(1, 0.22 + 1.5 * u)
    [
        ball(
            x + (2.12 + s * k * 0.62) * cos(t),
            0.26 + k * 0.78,
            z + (2.12 + s * k * 0.62) * sin(t),
            0.085 * (0.5 + k),
            R.choice(("bronze", "scale", "scale", "gold")),
            (1.2, 0.4, 1),
            t,
            sub=1,
        )
        for s in (-1, -0.35, 0.35, 1)
    ]
hx, hz = x - 0.1, z - 2.15
ball(hx, 0.42, hz, 0.46, "bronze", (1.35, 0.72, 0.85), -0.05)
ball(hx - 0.62, 0.36, hz + 0.1, 0.30, "bronze", (1.35, 0.7, 0.85), -0.15)
[ball(hx - 0.15, 0.66, hz + s, 0.11, "g_jade") for s in (-0.26, 0.26)]
[cone((hx + 0.3, 0.6, hz + s * 0.3), (hx + 0.95, 0.75, hz + s * 0.5), 0.12, "bronze") for s in (-1, 1)]
tube([(hx - 0.85, 0.12, hz + 0.28), (hx - 0.4, 0.14, hz + 0.5), (hx, 0.2, hz + 0.4)], [0.08, 0.14, 0.1], "bronze")
ring(x, z, 1.28, 1.36, 0, 0.13, "bronze")
star(x, z, 0.3, 1.24, 8, 0.03, 0.15, "gold")
star(x, z, 0.3, 0.8, 8, 0.03, 0.12, "scale", pi / 8)
ring(x, z, 0.28, 0.36, 0, 0.17, "gold")
heart(ball(x, 0.1, z, 0.27, "g_jade", (1, 0.6, 1)))
for i in range(4):
    t = pi / 2 * i
    p, q = x + 3.27 * cos(t), z + 3.27 * sin(t)
    ring(p, q, 0.23, 0.31, 0.05, 0.2, "bronze")
    ball(p, 0.12, q, 0.22, "scale", (1, 0.7, 1))
    t += pi / 4
    star(x + 3.27 * cos(t), z + 3.27 * sin(t), 0.05, 0.3, 5, 0.1, 0.18, "bronze", t)
lamp(x, 1.4, z, 24, GLOW["serpent"], 0.6, "heart")
lamp(x, 4.5, z, 60, GLOW["serpent"], 1, "heart")
for p in (
    [(24.0, 0.9, 20.6), (24.5, 0.4, 22.0), (24.1, 0.3, 23.6), (24.4, 0.05, 25.0)],
    [(26.0, 0.7, 20.5), (26.6, 0.3, 21.4), (27.6, 0.05, 22.4)],
    [(38.0, 0.9, 20.5), (37.8, 0.4, 21.5), (37.2, 0.05, 23.0)],
    [(40.4, 0.8, 21.8), (39.8, 0.3, 23.0), (40.0, 0.05, 24.4)],
    [(23.6, 0.5, 30.2), (24.8, 0.4, 31.0), (25.4, 0.3, 32.2), (25.0, 0.05, 33.4)],
    [(40.6, 0.8, 29.4), (39.8, 0.5, 31.0), (39.2, 0.3, 32.4), (38.0, 0.05, 33.4)],
    [(40.2, 0.9, 30.2), (39.9, 0.4, 32.0), (40.3, 0.05, 33.4)],
):
    root(p, 0.24, 0.05)
for p, q in ((26.9, 21.2), (39.1, 21.2), (26.2, 32.6)):
    ball(p, 0.30, q, 0.55, "slab", (1.1, 0.8, 0.95), R.random(), c=(1.1, 1.3, 1.05))
    [ball(p + s * 0.2, 0.62, q + 0.1, 0.12, "dark") for s in (-1, 1)]
    ball(p, 0.5, q + 0.4, 0.22, "slab", c=(1.1, 1.3, 1.05))
[shroom(*q) for q in ((25.1, 23.0), (25.4, 23.4), (38.0, 25.0), (26.2, 31.3), (27.2, 31.8), (38.1, 30.8), (38.8, 31.0))]
[
    bush(p, q, 0.7, 40, "leaf")
    for p, q in (
        (24.6, 21.2),
        (25.8, 21.6),
        (27.9, 20.9),
        (24.0, 24.6),
        (36.2, 21.0),
        (39.0, 20.8),
        (40.2, 22.8),
        (26.0, 27.2),
        (24.4, 27.2),
        (38.9, 27.0),
        (40.0, 27.0),
        (23.7, 30.6),
        (24.6, 32.6),
        (27.7, 33.0),
        (36.4, 33.0),
        (38.4, 33.0),
        (40.2, 31.0),
        (28.0, 31.2),
        (28.4, 22.8),
        (35.6, 23.2),
        (37.6, 26.0),
    )
]
[
    fern(*q)
    for q in (
        (25.5, 24.2, 0.5),
        (26.0, 28.9, 0.4),
        (38.3, 28.8, 0.4),
        (36.6, 31.8, 0.5),
        (39.6, 25.0, 0.4),
        (27.4, 32.3, 0.5),
    )
]

# 9 --- the forge of ashes: three wheels turning over a pit of fire
x, z = 46.5, 28.5
ring(x, z, 3.50, 3.85, -0.2, 0.15, "bronze")
ring(x, z, 3.36, 3.52, -1.2, 0.06, "carved", "stone", (0.6, 0.4, 0.35))
heart(disc(x, z, 3.4, -1.25, -0.85, "lava", bevel=0))
[ball(x + 3.67 * cos(tau * i / 36), 0.15, z + 3.67 * sin(tau * i / 36), 0.06, "gold", sub=2) for i in range(36)]
[
    heart(
        ball(
            x + r * cos(t),
            -0.85,
            z + r * sin(t),
            R.uniform(0.12, 0.4),
            "rock" if False else "dark",
            (1.3, 0.25, 1),
            t,
            sub=2,
            rough=0.12,
        )
    )
    for r, t in ((3.2 * math.sqrt(R.random()), R.random() * tau) for _ in range(26))
]
for a in range(8):
    lamp(x + 3.1 * cos(tau * a / 8), 0.35, z + 3.1 * sin(tau * a / 8), 3, GLOW["forge"], 0.4, "heart")
lamp(x, 4.2, z, 95, GLOW["forge"], 1, "heart")


def gear(x, z, teeth, h, a):
    p = 0.092
    r = teeth * p
    P = []
    for j in range(teeth):
        for f, q in ((-0.5, r - 0.13), (-0.25, r - 0.13), (-0.17, r + 0.09), (0.17, r + 0.09), (0.25, r - 0.13)):
            t = a + (j + f) * tau / teeth
            P.append((x + q * cos(t), z + q * sin(t)))
    ri = r - 0.42
    N = len(P)
    A = [a + (j + f) * tau / teeth for j in range(teeth) for f in (-0.5, -0.25, -0.17, 0.17, 0.25)]
    I = [(x + ri * cos(t), z + ri * sin(t)) for t in A]
    v = [(p_[0], y, p_[1]) for y in (h, h + 0.22) for L_ in (P, I) for p_ in L_]
    f = []
    for i in range(N):
        j = (i + 1) % N
        f += [
            (2 * N + i, 2 * N + j, 3 * N + j, 3 * N + i),
            (i, j, 2 * N + j, 2 * N + i),
            (N + j, N + i, 3 * N + i, 3 * N + j),
        ]
    mesh("gear", v, f, "bronze", "gears", bevel=0.015)
    k = 8 if teeth > 20 else 6
    hub = r * 0.30
    ring(x, z, ri - 0.02, ri + 0.08, h + 0.2, h + 0.28, "gold", "gears")
    disc(x, z, hub, h - 0.1, h + 0.30, "bronze", "gears")
    ring(x, z, hub * 0.8, hub * 0.9, h + 0.3, h + 0.35, "gold", "gears")
    disc(x, z, hub * 0.45, h + 0.3, h + 0.40, "bronze", "gears", n=30)
    for i in range(8):
        t = a + tau * i / 8
        w_ = cos(t), sin(t)
        [
            mesh(
                "ray",
                [
                    (x + w_[0] * hub * 0.45, h + 0.3, z + w_[1] * hub * 0.45),
                    (x + cos(t + 0.3) * hub * 0.6, h + 0.3, z + sin(t + 0.3) * hub * 0.6),
                    (x + w_[0] * hub * 0.8, h + 0.31, z + w_[1] * hub * 0.8),
                    (x + cos(t - 0.3) * hub * 0.6, h + 0.3, z + sin(t - 0.3) * hub * 0.6),
                    (x + w_[0] * hub * 0.6, h + 0.37, z + w_[1] * hub * 0.6),
                ],
                [(1, 0, 4), (2, 1, 4), (3, 2, 4), (0, 3, 4)],
                "gold",
                "gears",
            )
        ]
    for i in range(k):
        t = a + tau * i / k
        m_ = (hub + ri) / 2
        box(
            x + m_ * cos(t),
            z + m_ * sin(t),
            ri - hub + 0.1,
            r * 0.10 + 0.04,
            h + 0.03,
            h + 0.20,
            "bronze",
            t,
            "gears",
            bevel=0.02,
        )
    for i in range(teeth):
        t = a + tau * i / teeth
        ball(x + (r - 0.27) * cos(t), h + 0.22, z + (r - 0.27) * sin(t), 0.035, "gold", col="gears", sub=1)


gx, gz = 46.18, 27.93
gear(gx, gz, 24, 0.10, 0)
for th, n_, h in ((2.459, 11, 0.42), (0.782, 12, 0.46)):
    r = (24 + n_) * 0.092
    gear(gx + cos(th) * r, gz + sin(th) * r, n_, h, th + pi + (24 * th - pi) / n_)
for p in (
    [(43.6, 0.7, 22.35), (44.4, 0.7, 22.35)],
    [(51.3, 0.8, 22.8), (53.0, 0.8, 24.4), (53.3, 0.6, 26.4)],
    [(51.5, 0.3, 29.4), (51.4, 0.3, 31.0), (51.3, 0.3, 32.2)],
    [(55.4, 0.4, 28.9), (55.4, 0.4, 30.3), (55.45, 0.4, 31.6)],
    [(55.6, 0.7, 25.5), (57.3, 0.7, 25.5)],
    [(55.7, 0.5, 26.2), (57.3, 0.5, 26.2)],
    [(61.2, 0.7, 25.6), (62.3, 0.7, 25.8), (62.3, 0.5, 28.2)],
    [(56.6, 0.4, 29.5), (56.6, 0.4, 31.5)],
    [(59.4, 0.4, 29.5), (59.3, 0.4, 31.2)],
    [(58.6, 0.7, 23.5), (60.2, 0.7, 23.5)],
):
    pipe(p)
[
    rack(*q)
    for q in (
        (49.8, 22.8, 6, 0.16, 0.6),
        (59.4, 22.0, 7, 0.2, 0.7),
        (59.3, 24.1, 7, 0.21, 0.5),
        (57.9, 30.5, 8, 0.2, 0.7),
        (57.6, 21.0, 3, 0.2, 1.1),
        (62.2, 23.8, 4, 0.18, 0.6),
        (43.0, 22.9, 3, 0.22, 0.7),
    )
]
[
    put("crate", p, q, 0.62, 0.72, 0.5, 0, 0, col="props")
    for p, q in ((57.55, 22.1), (44.25, 23.3), (41.75, 31.3), (41.75, 32.3))
]
disc(48.0, 23.1, 0.5, 0.1, 0.3, "iron", n=24)
ring(48, 23.1, 0.3, 0.42, 0.3, 0.42, "bronze")
[ring(48.95, 22.5 + i * 0.24, 0.05, 0.10, 0.4, 0.45, "iron") for i in range(8)]
disc(59.3, 31.5, 0.32, 0.1, 0.3, "bronze", n=24)
put("barrel", 58.9, 28.2, 0.9, 0.6, 0.55, 0, 0, (1.2, 0.9, 0.7), "props")
box(57.25, 32.95, 2.4, 0.95, 0, 0.5, "slab", c=(1.7, 1.55, 1.4), bevel=0.04)
box(58.0, 32.85, 0.55, 0.75, 0.5, 0.85, "bronze", bevel=0.05)
tube([(57.75, 0.62, 32.9), (56.4, 0.60, 33.0)], 0.06, "gold")
