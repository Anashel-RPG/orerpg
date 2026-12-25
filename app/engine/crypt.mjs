// Derived from the same plan as the stonework. Each character identifies a room.
// Distinct rooms share an impassable edge except at registered openings.
const layout = [
  '0000000000000000000000000000000000000000000000000000000000000000',
  '0000000006666000000000000000077777700000000000008888888888000000',
  '0000000066666600000000000000777777770000000000088888888888800000',
  '0000000666666660000000000777777777777770000000888888888888880000',
  '0000006666666666000000007777777777777777000008888888888888888000',
  '0000066666666666600000077777777777777777700008888888888888888000',
  '0000666666666666660000077777777777777777700008888888888888888000',
  '0006666666666666666000777777777777777777770088888888888888888800',
  '0066666666666666666600777777777777777777770088888888888888888800',
  '0066666666666666666666777777777777777777778888888888888888888800',
  '0066666666666666666666777777777777777777778888888888888888888800',
  '0066666666666666666600077777777777777777700088888888888888888800',
  '0006666666666666666000077777777777777777700008888888888888888000',
  '0000666666666666660000007777777777777777000008888888888888888000',
  '0000066666666666600000000777777777777770000000888888888888880000',
  '0000006666666666000000000000777777770000000000088888888888800000',
  '0000000990000000000000000000077777700000000000008888888888000000',
  '0000000990000000000000000000000770000000000000000000000aa0000000',
  '00009999999900000000000000000007700000000000000000000aaaaaa00000',
  '0099999999999900000000000000000770000000000000000000aaaaaaaa0000',
  '099999999999999000000000022222222222222333333330000aaaaaaaaaa000',
  '09999999999999900000000002222222222222233333333000aaaaaaaaaaaa00',
  '0999999999999990000000000222222222222223333333300aaaaaaaaaaaaaa0',
  '0999999999999990011111111222222222222223333333300aaaaaaaaaaaaaa0',
  '0999999999999990011111111222222222222223333333300aaaaaaaaaaaaaa0',
  '0999999999999990011111111222222222222223333333300aaaaaaaaaaaaaa0',
  '0999999999999999911111111222222222222220055000000aaaaaaaaaaaaaa0',
  '0999999999999999911111111222222222222220055000000aaaaaaaaaaaaaa0',
  '09999999999999900111111112222222222222244444444aaaaaaaaaaaaaaaa0',
  '09999999999999900111111112222222222222244444444aaaaaaaaaaaaaaaa0',
  '0999999999999990011111111222222222222224444444400aaaaaaaaaaaaaa0',
  '0999999999999990000000000222222222222224444444400aaaaaaaaaaaaaa0',
  '09999999999999900000000002222222222222244444444000aaaaaaaaaaaa00',
  '099999999999999000000000022222222222222444444440000aaaaaaaaaa000',
  '0099999999999900000000000000000cc0000000000000000000aaaaaaaa0000',
  '0000999999990000000000000000000cc00000000000000000000aaaaaa00000',
  '0000000990000000000000000000000cc0000000000000000000000aa0000000',
  '0000000990000000000000000000000cc0000000000000000000000aa0000000',
  '00000bbbbbbbbbbbb000000000cccccccccccc0000000eeee00ffffaagggg000',
  '0000bbbbbbbbbbbbbb00000cccccccccccccccccc0000eeee00ffffaagggg000',
  '000bbbbbbbbbbbbbbbb000cccccccccccccccccccc000eeee00ffffaagggg000',
  '00bbbbbbbbbbbbbbbbbb00cccccccccccccccccccc000eeee00ffffaagggg000',
  '0bbbbbbbbbbbbbbbbbbb00cccccccccccccccccccc00dddddddddddddddddd00',
  '0bbbbbbbbbbbbbbbbbbb00cccccccccccccccccccc00dddddddddddddddddd00',
  '0bbbbbbbbbbbbbbbbbbbbbccccccccccccccccccccdddddddddddddddddddd00',
  '0bbbbbbbbbbbbbbbbbbbbbccccccccccccccccccccdddddddddddddddddddd00',
  '0bbbbbbbbbbbbbbbbbbb00cccccccccccccccccccc00dddddddddddddddddd00',
  '0bbbbbbbbbbbbbbbbbbb00cccccccccccccccccccc00dddddddddddddddddd00',
  '00bbbbbbbbbbbbbbbbbb00cccccccccccccccccccc000hhhh00iiii00jjjj000',
  '000bbbbbbbbbbbbbbbb000cccccccccccccccccccc000hhhh00iiii00jjjj000',
  '0000bbbbbbbbbbbbbb0000cccccccccccccccccccc000hhhh00iiii00jjjj000',
  '00000bbbbbbbbbbbb000000cccccccccccccccccc0000hhhh00iiii00jjjj000',
  '0000000bbbbbbbb00000000000cccccccccccc00000000000000000000000000',
  '0000000000000000000000000000000000000000000000000000000000000000',
].join('')
const fixtures = [
  [27.15, 22.15, 28.85, 23.85, 1],
  [35.15, 22.15, 36.85, 23.85, 1],
  [27.15, 30.15, 28.85, 31.85, 1],
  [35.15, 30.15, 36.85, 31.85, 1],
  [43, 30, 47, 33, 0],
  [45, 22, 47, 24, 0],
  [17, 23, 20, 25, 0],
  [23, 28, 25, 31, 0],
  [30, 23, 31, 24, 0],
  [31, 23, 32, 24, 0],
  [32, 23, 33, 24, 0],
  [33, 23, 34, 24, 0],
  [29, 24, 30, 25, 0],
  [30, 24, 31, 25, 0],
  [31, 24, 32, 25, 0],
  [32, 24, 33, 25, 0],
  [33, 24, 34, 25, 0],
  [34, 24, 35, 25, 0],
  [28, 25, 29, 26, 0],
  [29, 25, 30, 26, 0],
  [30, 25, 31, 26, 0],
  [31, 25, 32, 26, 0],
  [32, 25, 33, 26, 0],
  [33, 25, 34, 26, 0],
  [34, 25, 35, 26, 0],
  [35, 25, 36, 26, 0],
  [28, 26, 29, 27, 0],
  [29, 26, 30, 27, 0],
  [30, 26, 31, 27, 0],
  [31, 26, 32, 27, 0],
  [32, 26, 33, 27, 0],
  [33, 26, 34, 27, 0],
  [34, 26, 35, 27, 0],
  [35, 26, 36, 27, 0],
  [28, 27, 29, 28, 0],
  [29, 27, 30, 28, 0],
  [30, 27, 31, 28, 0],
  [31, 27, 32, 28, 0],
  [32, 27, 33, 28, 0],
  [33, 27, 34, 28, 0],
  [34, 27, 35, 28, 0],
  [35, 27, 36, 28, 0],
  [28, 28, 29, 29, 0],
  [29, 28, 30, 29, 0],
  [30, 28, 31, 29, 0],
  [31, 28, 32, 29, 0],
  [32, 28, 33, 29, 0],
  [33, 28, 34, 29, 0],
  [34, 28, 35, 29, 0],
  [35, 28, 36, 29, 0],
  [29, 29, 30, 30, 0],
  [30, 29, 31, 30, 0],
  [31, 29, 32, 30, 0],
  [32, 29, 33, 30, 0],
  [33, 29, 34, 30, 0],
  [34, 29, 35, 30, 0],
  [30, 30, 31, 31, 0],
  [31, 30, 32, 31, 0],
  [32, 30, 33, 31, 0],
  [33, 30, 34, 31, 0],
  [7.7, 1.1550000000000002, 14.3, 5.505, 1],
  [5.37, 5.37, 6.63, 6.63, 1],
  [5.37, 9.37, 6.63, 10.63, 1],
  [5.37, 13.37, 6.63, 14.63, 1],
  [15.37, 5.37, 16.63, 6.63, 1],
  [15.37, 9.37, 16.63, 10.63, 1],
  [15.37, 13.37, 16.63, 14.63, 1],
  [6.5600000000000005, 8.095, 9.44, 8.905, 0],
  [6.5600000000000005, 10.095, 9.44, 10.905, 0],
  [6.5600000000000005, 12.095, 9.44, 12.905, 0],
  [12.56, 8.095, 15.44, 8.905, 0],
  [12.56, 10.095, 15.44, 10.905, 0],
  [12.56, 12.095, 15.44, 12.905, 0],
  [28.8, 4.8, 35.2, 11.2, 1],
  [24.16, 4.9, 25.84, 7.1, 1],
  [24.16, 10.9, 25.84, 13.1, 1],
  [38.16, 4.9, 39.84, 7.1, 1],
  [38.16, 10.9, 39.84, 13.1, 1],
  [28.0, 1.15, 30.0, 2.85, 0],
  [34.0, 1.15, 36.0, 2.85, 0],
  [46.1, 4.0, 47.9, 7.0, 0],
  [46.1, 11.0, 47.9, 14.0, 0],
  [49.1, 4.0, 50.9, 7.0, 0],
  [49.1, 11.0, 50.9, 14.0, 0],
  [55.1, 4.0, 56.9, 7.0, 0],
  [55.1, 11.0, 56.9, 14.0, 0],
  [58.1, 4.0, 59.9, 7.0, 0],
  [58.1, 11.0, 59.9, 14.0, 0],
  [50.84, 7.0600000000000005, 55.16, 10.540000000000001, 0],
  [48.115, 1.62, 50.885, 3.38, 0],
  [48.115, 14.62, 50.885, 16.38, 0],
  [55.115, 1.62, 57.885, 3.38, 0],
  [55.115, 14.62, 57.885, 16.38, 0],
  [1.765, 20.3, 5.235, 21.7, 1],
  [1.765, 24.3, 5.235, 25.7, 1],
  [1.765, 28.3, 5.235, 29.7, 1],
  [1.765, 32.3, 5.235, 33.7, 1],
  [10.765, 20.3, 14.235, 21.7, 1],
  [10.765, 24.3, 14.235, 25.7, 1],
  [10.765, 28.3, 14.235, 29.7, 1],
  [10.765, 32.3, 14.235, 33.7, 1],
  [5.779999999999999, 22.77, 10.22, 24.23, 1],
  [5.779999999999999, 29.77, 10.22, 31.23, 1],
  [51, 21, 61, 28, 0],
  [53, 30, 59, 33, 0],
  [52.8, 21.400000000000002, 59.2, 27.8, 1],
  [54.78, 30.2, 57.22, 32.4, 0],
  [50.53, 30.195, 52.47, 32.805, 0],
  [59.53, 30.195, 61.47, 32.805, 0],
  [9.105, 43.78, 12.895, 46.22, 0],
  [5.26, 40.26, 6.74, 41.74, 1],
  [5.26, 44.26, 6.74, 45.74, 1],
  [5.26, 48.26, 6.74, 49.74, 1],
  [15.26, 40.26, 16.74, 41.74, 1],
  [15.26, 44.26, 16.74, 45.74, 1],
  [15.26, 48.26, 16.74, 49.74, 1],
  [8.305, 49.19, 9.695, 51.81, 0],
  [12.305, 49.19, 13.695, 51.81, 0],
  [24, 40, 30, 44, 0],
  [34, 40, 40, 44, 0],
  [24, 46, 40, 51, 0],
  [28.715, 46.82, 35.285, 50.059999999999995, 0],
  [25.715, 40.385, 28.285, 43.615, 0],
  [23.650000000000002, 47.95, 25.95, 50.05, 0],
  [36.45, 40.95, 38.75, 43.05, 0],
  [36.95, 46.550000000000004, 39.25, 48.65, 0],
  [45.83, 38.57, 48.17, 40.830000000000005, 1],
  [51.83, 49.07, 54.17, 51.330000000000005, 1],
  [57.83, 38.57, 60.17, 40.830000000000005, 1],
  [45.215, 50.06, 46.785, 51.34, 0],
  [51.215, 38.56, 52.785, 39.84, 0],
  [59.215, 50.06, 60.785, 51.34, 0],
  [48.31, 44.31, 49.69, 45.69, 1],
  [56.31, 44.31, 57.69, 45.69, 1],
]
const hinges = [
  [25, 27, 0, 1],
  [39, 31, 0, 1],
  [39, 23, 0, -1],
  [42, 26, 1, 1],
  [17, 27, 0, -1],
  [32, 20, 1, -1],
  [47, 29, 0, 1],
  [32, 34, 1, 1],
  [22, 10, 0, -1],
  [42, 10, 0, 1],
  [22, 45, 0, -1],
  [42, 45, 0, 1],
  [8, 16, 1, 1],
  [56, 17, 1, 1],
  [8, 38, 1, -1],
  [56, 42, 1, -1],
  [46, 42, 1, -1],
  [52, 42, 1, -1],
  [58, 42, 1, -1],
  [46, 48, 1, 1],
  [52, 48, 1, 1],
  [58, 48, 1, 1],
]
// Clear floor beside the barrels and the crates.
const bare = new Set(
  [
    [18, 24],
    [19, 24],
    [23, 28],
    [23, 29],
  ].map(([x, z]) => z * 64 + x),
)
const H = Math.PI / 2,
  clamp = (n, a, b) => Math.max(a, Math.min(n, b))
// A living import brings its own plan: walls, windows and doors as lines, and the squares one can stand on.
function rules(plan) {
  const cut = (a, b) => [a[0], a[1], b[0], b[1]],
    lines = (list) => list.flatMap((l) => l.slice(1).map((p, i) => cut(l[i], p)))
  const walls = lines(plan.walls),
    panes = lines(plan.windows)
  const doors = plan.doors.map(([a, b]) => {
    const close = Math.atan2(b[1] - a[1], b[0] - a[0])
    return {
      x: a[0],
      z: a[1],
      len: Math.hypot(b[0] - a[0], b[1] - a[1]),
      close,
      open: close + Math.PI / 2,
      angle: close,
      unlatched: false,
      line: cut(a, b),
    }
  })
  const shut = () => doors.filter((d) => !d.unlatched).map((d) => d.line)
  const side = (a, b, c, d, x, z) => (c - a) * (z - b) - (d - b) * (x - a)
  const crosses = (s, a, b, c, d) =>
    side(a, b, c, d, s[0], s[1]) * side(a, b, c, d, s[2], s[3]) < 0 && side(...s, a, b) * side(...s, c, d) < 0
  let solid = []
  const bake = () => {
    solid = walls.concat(shut())
  }
  bake()
  // A hair off centre, so that a step never runs exactly through the end of a wall.
  const clear = (x, z, u, v) =>
    !solid.some((s) => crosses(s, x + 0.0003, z - 0.0002, u + 0.0003, v - 0.0002)) &&
    !panes.some((s) => crosses(s, x + 0.0003, z - 0.0002, u + 0.0003, v - 0.0002))
  // How far one sees from a point: glass lets the eye through, a wall and a closed door do not.
  function reach(x, z, dx, dz, far) {
    for (const [a, b, c, d] of solid) {
      const ex = c - a,
        ez = d - b,
        den = dx * ez - dz * ex
      if (Math.abs(den) < 1e-9) continue
      const r = ((a - x) * ez - (b - z) * ex) / den,
        u = ((a - x) * dz - (b - z) * dx) / den
      if (r > 0 && r < far && u >= -0.004 && u <= 1.004) far = r
    }
    return far
  }
  const stone = (x, z) =>
    solid.some(([a, b, c, d]) => {
      const ex = c - a,
        ez = d - b,
        u = Math.max(0, Math.min(1, ((x - a) * ex + (z - b) * ez) / (ex * ex + ez * ez || 1)))
      return Math.hypot(x - a - u * ex, z - b - u * ez) < 0.1
    })
  return { doors, bake, clear, reach, stone }
}
export function crypt(kind, plan, team, occupied, ring = () => {}) {
  const own = plan.living ? rules(plan.living) : null
  const moon = kind === 'moon-well',
    [w, h] = own ? plan.living.size : [64, 54]
  const id = (x, y) => (x < 0 || x >= w || y < 0 || y >= h ? -1 : Math.floor(y) * w + Math.floor(x))
  const centre = (i) => [(i % w) + 0.5, Math.floor(i / w) + 0.5]
  const sector = (x, z) => (moon || own ? 0 : parseInt(layout[id(x, z)] || '0', 20) - 1)
  const holes = moon || own ? [] : hinges
  const doors = own
    ? own.doors
    : holes.map(([a, b, horiz, sign]) => {
        const x = horiz ? a - 1 : a,
          z = horiz ? b : b + 1
        const close = horiz ? 0 : -H,
          open = horiz ? sign * H : sign === 1 ? 0 : -Math.PI
        return { x, z, close, open, angle: close, unlatched: false }
      })
  const can = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i++) {
    const [x, z] = centre(i)
    can[i] = own
      ? plan.living.floor[i] !== '.'
      : moon
        ? plan.walk[i] === '#'
        : sector(x, z) >= 0 &&
          (!plan.floor || plan.floor[i] !== '.') &&
          (bare.has(i) || !fixtures.some(([a, b, u, v]) => x > a && x < u && z > b && z < v))
  }
  const free = (x, z) => !!can[id(x, z)]
  // At each grid edge record the masonry or the current gate leaf.
  const barriers = new Uint8Array(w * h * 2),
    unit = 2 * w
  const wall = moon ? atob(plan.walls) : null
  const opaque = new Uint8Array(w * h)
  function bake() {
    for (let i = 0; i < w * h; i++) {
      barriers[2 * i] = layout[i] !== layout[i - 1]
      barriers[2 * i + 1] = layout[i] !== layout[i - w]
    }
    function segment(x, z, horiz, closed) {
      const i = id(x, z) * 2 + horiz
      barriers[i] = barriers[i - (horiz ? 2 : unit)] = closed
    }
    segment(42, 28, 1, 0)
    for (const [i, [a, b, horiz, sign]] of holes.entries()) {
      if (!doors[i].unlatched) continue
      segment(a, b, horiz, 0)
      segment(...(horiz ? [a - 1, b + sign, 0, 1] : [a + sign, b + 1, 1, 1]))
    }
  }
  if (!moon && !own) {
    bake()
    for (let i = 0; i < w * h; i++) {
      const [x, z] = centre(i)
      opaque[i] = sector(x, z) < 0 || fixtures.some(([a, b, u, v, t]) => t && x > a && x < u && z > b && z < v)
    }
  }
  function stone(x, z) {
    const cell = id(x, z)
    if (cell < 0) return true
    if (own) return own.stone(x, z)
    if (moon) return wall.charCodeAt(Math.floor(z * 4) * w * 4 + Math.floor(x * 4)) > 119
    if (opaque[cell]) return true
    const a = x - Math.floor(x),
      b = z - Math.floor(z),
      p = 2 * cell
    if (
      (a < 0.18 && barriers[p]) ||
      (a > 0.82 && barriers[p + 2]) ||
      (b < 0.18 && barriers[p + 1]) ||
      (b > 0.82 && barriers[p + unit + 1])
    )
      return true
    if ((a < 0.18 || a > 0.82) && (b < 0.18 || b > 0.82)) {
      const c = p + (a > 0.82 ? 2 : 0) + (b > 0.82 ? unit : 0)
      return !!(barriers[c] || barriers[c + 1] || barriers[c - unit] || barriers[c - 1])
    }
    return false
  }
  function edge(x, z, dx, dz) {
    if (own) {
      const [a, b, c, d] = [x + 0.5, z + 0.5, x + dx + 0.5, z + dz + 0.5]
      return (
        own.clear(a, b, c, d) &&
        (!dx ||
          !dz ||
          (can[id(x + dx, z)] &&
            can[id(x, z + dz)] &&
            own.clear(a, b, c, b) &&
            own.clear(a, b, a, d) &&
            own.clear(c, b, c, d) &&
            own.clear(a, d, c, d)))
      )
    }
    if (!moon) return !barriers[id(x + Math.max(dx, 0), z + Math.max(dz, 0)) * 2 + (dz ? 1 : 0)]
    const rev = dyBack(dx, dz),
      bit = dx === 0 ? 2 : dz === 0 ? 1 : dx * dz > 0 ? 4 : 8
    return !!(parseInt(plan.open[id(x + (rev ? dx : 0), z + (rev ? dz : 0))], 16) & bit)
  }
  function dyBack(dx, dz) {
    return dz < 0 || (dz === 0 && dx < 0)
  }
  const adjacency = Array.from({ length: w * h }, () => [])
  function link() {
    for (let i = 0; i < can.length; i++) {
      if (!can[i]) continue
      const x = i % w,
        z = Math.floor(i / w)
      const a = adjacency[i]
      a.length = 0
      for (const [dx, dz] of [
        [0, -1],
        [0, 1],
        [1, 0],
        [-1, 0],
        ...(moon || own
          ? [
              [1, 1],
              [-1, -1],
              [1, -1],
              [-1, 1],
            ]
          : []),
      ]) {
        const n = id(x + dx, z + dz)
        if (can[n] && edge(x, z, dx, dz)) a.push(n)
      }
    }
  }
  link()
  const seen = new Uint8Array(w * h),
    visible = new Uint8Array(w * h)
  let sig = '',
    trip = null,
    fogRevision = 0
  const cones = []
  function sight() {
    const key =
      team.map((o) => [Math.round(o.x * 5), Math.round(o.z * 5)]).join() + doors.map((d) => d.unlatched).join()
    if (sig === key) return
    sig = key
    fogRevision++
    visible.fill(0)
    const far = own ? 40 : moon ? 24 : 22
    for (let j = 0; j < team.length; j++) {
      const { x, z } = team[j],
        points = cones[j] || new Float32Array(1024)
      cones[j] = points
      for (let k = 0; k < 512; k++) {
        const a = (k * Math.PI) / 256,
          dx = Math.cos(a),
          dz = Math.sin(a)
        let px = x,
          pz = z
        if (own) {
          const end = own.reach(x, z, dx, dz, far)
          for (let r = 0; r < end; r += 0.2) {
            const n = id(x + dx * r, z + dz * r)
            if (n < 0) break
            seen[n] = visible[n] = 1
          }
          points[k * 2] = x + dx * (end + 0.12)
          points[k * 2 + 1] = z + dz * (end + 0.12)
          continue
        }
        for (let r = 0; r < far; r += 0.115) {
          if (stone(px, pz)) break
          const n = id(px, pz)
          if (n >= 0) seen[n] = visible[n] = 1
          px += dx * 0.115
          pz += dz * 0.115
        }
        points[k * 2] = px + dx * 0.24
        points[k * 2 + 1] = pz + dz * 0.24
      }
    }
  }
  const known = (x, z) => !!seen[id(x, z)]
  const lit = (x, z) => !!visible[id(x, z)]
  function toggle(i) {
    const d = doors[i]
    if (!d || trip || d.angle !== (d.unlatched ? d.open : d.close)) return false
    if (own) {
      // The leaf opens on the side that is clear.
      const tips = [d.close + H, d.close - H],
        busy = (angle) =>
          [0.45, 0.95].some((k) =>
            [angle, (angle + d.close) / 2].some((a) => {
              const u = Math.floor(d.x + Math.cos(a) * d.len * k) + 0.5,
                v = Math.floor(d.z + Math.sin(a) * d.len * k) + 0.5
              return team.some((o) => o.x === u && o.z === v) || occupied(u, v)
            }),
          )
      if (d.unlatched) {
        if (busy(d.open)) return false
      } else {
        const angle = tips.find((a) => !busy(a))
        if (angle === undefined) return false
        d.open = angle
      }
      d.unlatched = !d.unlatched
      own.bake()
      link()
      sig = ''
      sight()
      ring('gate', d.x, 1)
      return true
    }
    const [x, z] = holes[i]
    for (let a = -1.5; a <= 1.5; a++)
      for (let b = -1.5; b <= 1.5; b++) {
        const u = x + a,
          v = z + b,
          dx = u - d.x,
          dy = v - d.z
        if (dx * dx + dy * dy > 4.3 || (!team.some((o) => o.x === u && o.z === v) && !occupied(u, v))) continue
        if (Math.cos(d.close) * dx + Math.sin(d.close) * dy > 0 && Math.cos(d.open) * dx + Math.sin(d.open) * dy > 0)
          return false
      }
    d.unlatched = !d.unlatched
    bake()
    link()
    sight()
    ring('gate', d.x, 1)
    return true
  }
  function path(start, goal, publicOnly = false) {
    if (!can[goal] || !can[start]) return null
    const prev = new Int32Array(can.length).fill(-1),
      q = [start]
    prev[start] = start
    for (let i = 0; i < q.length; i++) {
      const v = q[i]
      if (v === goal) {
        const list = []
        for (let t = goal; t !== start; t = prev[t]) list.push(t)
        return list.reverse()
      }
      for (const n of adjacency[v]) {
        if (prev[n] >= 0 || (publicOnly && !seen[n])) continue
        if (occupied(...centre(n))) continue
        prev[n] = v
        q.push(n)
      }
    }
    return null
  }
  function go(index, x, z, instant = false, privateSeat = false) {
    const m = team[index],
      n = id(x, z)
    if (!m || !can[n] || occupied(x, z) || team.some((o) => o !== m && id(o.x, o.z) === n)) return false
    if (doors.some((d) => d.angle !== (d.unlatched ? d.open : d.close))) return false
    if (trip && (trip.m !== m || privateSeat)) return false
    if (instant && !privateSeat) {
      trip = null
      m.x = x
      m.z = z
      sight()
      return true
    }
    const route = path(id(m.x, m.z), n, privateSeat)
    if (!route) return false
    if (trip || route.length === 0) route.unshift(id(m.x, m.z))
    trip = { m, path: route, k: 0, speed: Math.max(5.25, route.length / 6.5) }
    return route
  }
  function advance(dt) {
    for (const d of doors) {
      const target = d.unlatched ? d.open : d.close
      d.angle += clamp(target - d.angle, -3.5 * dt, 3.5 * dt)
      if (Math.abs(target - d.angle) < 0.001) d.angle = target
    }
    if (!trip) return
    let left = trip.speed * dt
    while (trip && left > 0) {
      const { m, path, k } = trip,
        [x, z] = centre(path[k])
      const dx = x - m.x,
        dz = z - m.z,
        dist = Math.hypot(dx, dz)
      if (dist <= left) {
        m.x = x
        m.z = z
        left -= dist
        if (++trip.k === path.length) trip = null
      } else {
        m.x += (dx * left) / dist
        m.z += (dz * left) / dist
        left = 0
      }
    }
    sight()
  }
  sight()
  return {
    id,
    centre,
    free,
    stone,
    sector,
    doors,
    moon,
    w,
    h,
    cones,
    lit,
    known,
    go,
    advance,
    toggle,
    path,
    trip: () => trip,
    revision: () => fogRevision,
  }
}
