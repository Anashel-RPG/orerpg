import { crypt } from '../../engine/crypt.mjs'
import { ground } from './tides.js'
import { sheet, painted, flames as bowls, fogbank, tilt } from './sheet.js'
import { ranges } from '../../engine/casting.mjs'
const pi = Math.PI,
  tau = pi * 2,
  clamp = (v, min, max) => Math.min(max, Math.max(min, v))
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })
const colors = ['#ff8438', '#77d8ff', '#97edff', '#cf8bff']
const seed = (n) => {
  const v = Math.sin(n * 17.71 + 3.3729) * 21314.692
  return v - Math.floor(v)
}
let art
function materials() {
  if (!art)
    art = Object.fromEntries(
      Object.entries(EXTRA.craft).map(([key, src]) => [key, Object.assign(new Image(), { src })]),
    )
  return art
}
// What the party sees now is red, what it has seen before is green. The rolling fog reads this small picture.
function fog(d) {
  const res = 9,
    seen = canvas(d.w * res, d.h * res),
    memory = canvas(seen.width, seen.height),
    light = canvas(seen.width, seen.height),
    bank = fogbank()
  const p = seen.getContext('2d'),
    m = memory.getContext('2d'),
    q = light.getContext('2d')
  m.fillStyle = '#0f0'
  q.fillStyle = '#f00'
  let last = -1
  function update() {
    if (last === d.revision()) return
    last = d.revision()
    q.clearRect(0, 0, seen.width, seen.height)
    for (const points of d.cones)
      for (const c of [q, m]) {
        c.beginPath()
        for (let i = 0; i < points.length; i += 2) c.lineTo(points[i] * res, points[i + 1] * res)
        c.closePath()
        c.fill()
      }
    p.globalCompositeOperation = 'source-over'
    p.fillStyle = '#000'
    p.fillRect(0, 0, seen.width, seen.height)
    p.globalCompositeOperation = 'lighter'
    p.drawImage(memory, 0, 0)
    p.drawImage(light, 0, 0)
  }
  return {
    update,
    draw(g, key, cam, w, h, k, t, lean) {
      update()
      if (!bank(g, seen, last, key, cam, w, h, k, t, lean)) {
        g.fillStyle = '#0a0f1a'
        g.fillRect(0, 0, w, h)
      }
    },
  }
}
function glow(g, x, z, r, hex, alpha = 1) {
  if (alpha <= 0.001) return
  const grad = g.createRadialGradient(x, z, 0, x, z, r)
  grad.addColorStop(0, hex)
  grad.addColorStop(0.28, hex + '7a')
  grad.addColorStop(0.64, hex + '23')
  grad.addColorStop(1, hex + '00')
  g.fillStyle = grad
  g.globalAlpha = clamp(alpha, 0, 1)
  g.fillRect(x - r, z - r, r * 2, r * 2)
  g.globalAlpha = 1
}
function dot(g, x, z, r, col) {
  g.beginPath()
  g.arc(x, z, r, 0, tau)
  g.fillStyle = col
  g.fill()
}
function flames(g, p, t, area) {
  g.save()
  g.globalCompositeOperation = 'lighter'
  for (const [x, z] of p) {
    if (!area(x, z, 2.6)) continue
    const k = x * 51.73 + z * 19,
      tick = t + k,
      power = 0.85 + 0.11 * Math.cos(7 * tick) + 0.09 * Math.sin(19.2 * tick) + 0.07 * Math.sin(tick * 4.6)
    glow(g, x, z, 2.35, '#ff781e', 0.46 * power)
    glow(g, x, z, 0.67, '#ff9427', power)
    g.save()
    g.translate(x, z)
    for (let i = 0; i < 5; i++) {
      const a = 0.09 * Math.sin(tick * 7 + i * 13),
        b = 0.24 + 0.21 * Math.sin(i + tick * 5) * Math.sin(i * 8 + tick * 3)
      g.beginPath()
      g.moveTo(-0.087, 0.091)
      g.bezierCurveTo(-0.15, -0.088, a + 0.068, -b * 0.3, a, -b - 0.074)
      g.bezierCurveTo(0.14, -b * 0.44, 0.13, -0.05, 0.08, 0.075)
      g.fillStyle = i % 2 ? '#ff73112e' : '#ff9f253f'
      g.fill()
      g.rotate(1.212)
    }
    g.restore()
    for (let n = 0; n < 17; n++) {
      const v = (seed(k + n) + t * (0.39 + seed(n + k * 0.5) * 0.49)) % 1
      const u = (seed(k * n + 107) - 0.51) * (0.23 + v * 0.95) + v * 0.14 * Math.sin(k + v * 4 + t * 2 + n)
      g.globalAlpha = (1 - v) * 0.97
      dot(g, x + u, z - v * (0.37 + 0.65 * seed(n * 3)) + 0.04, 0.011 + 0.021 * seed(k + n * 3), '#ff9d36')
    }
    g.globalAlpha = 1
  }
  g.restore()
}
function door(g, d, lean = 0) {
  if (d.len) return leaf(g, d, lean)
  // Seen from an angle a leaf stands up: its dark side first, then its bright top, a little further up the page.
  const rise = 0.98 * Math.tan((lean * pi) / 180)
  g.save()
  g.translate(d.x, d.z)
  g.rotate(d.angle)
  g.fillStyle = 'rgba(1,4,9,.76)'
  g.fillRect(-0.16, -0.08, 2.32, 0.37)
  g.restore()
  if (rise > 0.01)
    for (let i = 0; i < 9; i++) {
      g.save()
      g.translate(d.x, d.z - (rise * i) / 9)
      g.rotate(d.angle)
      g.fillStyle = i < 8 ? (i % 4 === 1 ? '#6b4826' : '#33231a') : '#171210'
      g.fillRect(0.01, -0.155, 1.98, 0.31)
      g.restore()
    }
  g.save()
  g.translate(d.x, d.z - rise)
  g.rotate(d.angle)
  const metal = g.createLinearGradient(0, -0.155, 0, 0.155)
  ;[
    [0, '#4d3522'],
    [0.09, '#edce88'],
    [0.22, '#794b24'],
    [0.42, '#68421f'],
    [0.64, '#281d18'],
    [0.85, '#a87b3b'],
    [1, '#402813'],
  ].forEach(([f, c]) => metal.addColorStop(f, c))
  g.fillStyle = metal
  g.fillRect(0.01, -0.155, 1.98, 0.31)
  for (const u of [0.35, 0.64, 1.36, 1.65]) {
    g.fillStyle = '#c68947'
    g.fillRect(u - 0.036, -0.158, 0.072, 0.315)
    g.fillStyle = '#f4d799'
    g.fillRect(u - 0.034, -0.13, 0.014, 0.24)
  }
  for (const x of [0.07, 1, 1.93]) {
    const r = x === 1 ? 0.235 : 0.17
    dot(g, x, 0, r + 0.033, '#241608')
    dot(g, x, 0, r, '#dca455')
    dot(g, x, 0, r * 0.8, '#1c2831')
    g.save()
    g.translate(x, 0)
    g.rotate(pi / 4)
    g.fillStyle = d.unlatched ? '#80eccb' : '#ffd079'
    g.fillRect(-r * 0.43, -r * 0.43, r * 0.86, r * 0.86)
    g.restore()
  }
  g.restore()
}
// The door of an imported map: planks and iron, as long as its own opening.
function leaf(g, d, lean) {
  const L = d.len,
    half = 0.115,
    rise = 0.9 * Math.tan((lean * pi) / 180),
    at = (z) => {
      g.save()
      g.translate(d.x, z)
      g.rotate(d.angle)
    }
  at(d.z)
  g.fillStyle = 'rgba(1,4,9,.6)'
  g.fillRect(-0.03, -half + 0.07, L + 0.1, half * 2 + 0.09)
  g.restore()
  if (rise > 0.01)
    for (let i = 0; i < 9; i++) {
      at(d.z - (rise * i) / 9)
      g.fillStyle = i % 4 === 1 ? '#2b2c30' : i < 2 ? '#20150e' : '#3c2818'
      g.fillRect(0.02, -half, L - 0.04, half * 2)
      g.restore()
    }
  at(d.z - rise)
  const wood = g.createLinearGradient(0, -half, 0, half)
  for (const [f, c] of [
    [0, '#a77546'],
    [0.2, '#7a4f2b'],
    [0.75, '#5a381e'],
    [1, '#2e1c10'],
  ])
    wood.addColorStop(f, c)
  g.fillStyle = wood
  g.fillRect(0.02, -half, L - 0.04, half * 2)
  g.strokeStyle = '#22140b'
  g.lineWidth = 0.016
  g.beginPath()
  for (const z of [-0.035, 0.04]) {
    g.moveTo(0.03, z)
    g.lineTo(L - 0.03, z)
  }
  g.stroke()
  for (const u of [0.17, 0.83]) {
    g.fillStyle = '#17191d'
    g.fillRect(L * u - 0.05, -half - 0.02, 0.1, half * 2 + 0.04)
    g.fillStyle = '#8f9aa6'
    g.fillRect(L * u - 0.045, -half - 0.012, 0.018, half * 2 + 0.024)
    dot(g, L * u, -0.05, 0.02, '#c4ced8')
    dot(g, L * u, 0.05, 0.02, '#c4ced8')
  }
  dot(g, 0.03, 0, 0.085, '#14161a')
  dot(g, 0.03, 0, 0.055, '#7f8a96')
  dot(g, L - 0.13, 0, 0.052, '#14161a')
  dot(g, L - 0.13, -0.005, 0.034, d.unlatched ? '#80eccb' : '#ffd079')
  g.restore()
}
function pulse(g, fx, t) {
  const u = (t - fx.t) / 1.4
  if (u < 0 || u >= 1) return
  const c = colors[fx.i],
    a = Math.min(1, u * 3),
    x = fx.x * (1 - a) + fx.x2 * a,
    z = fx.z * (1 - a) + fx.z2 * a
  g.save()
  g.globalCompositeOperation = 'lighter'
  if (fx.i === 1) {
    for (let j = 0; j < 3; j++) {
      g.beginPath()
      g.moveTo(fx.x, fx.z)
      for (let k = 1; k <= 20; k++) {
        const r = (k * a) / 20,
          shift = 0.28 * Math.sin(k * 13 + j * 7 + Math.floor(u * 40)) * (k === 20 ? 0 : 1)
        g.lineTo(fx.x + (fx.x2 - fx.x) * r + shift, fx.z + (fx.z2 - fx.z) * r + shift * 0.53)
      }
      g.lineWidth = 0.037
      g.strokeStyle = c
      g.globalAlpha = 1 - u
      g.stroke()
    }
  }
  glow(g, x, z, 0.52 + a * 0.8, c, 1 - u)
  for (let j = 0; j < 84; j++) {
    const q = j * 2.4 + u * 0.51,
      b = (u - 0.29) * (1.38 + 2 * seed(j)),
      v = clamp(b, 0, 2.7)
    g.globalAlpha = (1 - u) * 0.92
    const k = fx.i === 2 ? (Math.round((q * 3) / pi) * pi) / 3 : q
    dot(g, x + v * Math.cos(k), z + v * Math.sin(k) - 0.47 * u, 0.017 + 0.057 * seed(j + 43), j % 4 ? c : '#fff0d8')
  }
  g.restore()
}
export function chamber(meta, im, state, occupied, cue) {
  const key = meta.dungeon,
    full = painted(key)
  state.leans = full
  const own = full && EXTRA.sheets[key].living
  if (own)
    state.team.forEach((o, i) => {
      ;[o.x, o.z] = own.team[i].map((n) => n + 0.5)
    })
  else if (full && EXTRA.sheets[key].spawn) {
    const [a, b] = EXTRA.sheets[key].spawn
    state.team.forEach((o, i) => {
      o.x = a + 0.5 + (i % 2) * 2
      o.z = b + 0.5 + (i > 1 ? 2 : 0)
    })
  }
  const d = crypt(
    meta.dungeon,
    { ...EXTRA.paths, floor: EXTRA.sheets?.['drowned-bell']?.floor, living: own },
    state.team,
    occupied,
    (id, x, value) => cue(id, value, x),
  )
  const art = materials(),
    mist = fog(d),
    moon = d.moon
  const [cx, cz] = [32, 27]
  const focus = (x, z) => !own && Math.hypot(x - cx, z - cz) < (moon ? 1.21 : 1.82)
  let lastPulse = -100,
    fxes = []
  const respond = () => {
    if (own) return
    lastPulse = state.t
    cue(moon ? 'archive' : 'heart', 1, 16)
  }
  function aim(i, m, x, z) {
    if (Math.hypot(m.x - x, m.z - z) > ranges[i]) return 'Out of range'
    if (!d.free(x, z)) return 'Choose a clear square'
    if (own) {
    } else if (moon) {
      const col = (x) => (x < 20 ? 0 : x < 45 ? 1 : 2)
      if (col(m.x) !== col(x) || Math.floor(m.z / 18) !== Math.floor(z / 18)) return 'Another room'
    } else {
      const zone = d.sector
      if (zone(m.x, m.z) !== zone(x, z)) return 'Another room'
    }
    const n = Math.ceil(Math.hypot(m.x - x, m.z - z) * 6)
    for (let k = 1; k < n; k++)
      if (d.stone(m.x + ((x - m.x) * k) / n, m.z + ((z - m.z) * k) / n)) return 'No clear path · check the doors'
  }
  function cast(i, x, z) {
    const m = state.team[state.hero],
      msg = aim(i, m, x, z)
    if (msg) return msg
    fxes.push({ i, x: m.x, z: m.z, x2: x, z2: z, t: state.t })
    cue(['fireball', 'lightning', 'frost', 'starfall'][i], 0.25, 16)
  }
  function draw(g, cam, w, h, k, conceal = false, lean = 0) {
    const t = state.t,
      since = t - lastPulse,
      power = Math.min(1, since * 5) * Math.exp(-0.75 * since)
    const area = (x, z, r) => Math.abs(x - cam[0]) < w / k / 2 + r && Math.abs(z - cam[1]) < h / k / 2 + r
    g.fillStyle = '#04070e'
    g.fillRect(0, 0, w, h)
    if (full) {
      if (!sheet(g, key, cam, w, h, k, { t, lean, grid: state.grid, wave: own ? [0, 0, -1, 0] : [cx, cz, since, 1] }))
        return
      lean = tilt(key, lean)
    } else if (!im.naturalWidth) return
    const shaded = full || ground(g, im, art, cam, w, h, k, d, t, since, power)
    g.save()
    g.translate(w * 0.5 - cam[0] * k, h * 0.5 - cam[1] * k)
    g.scale(k, k)
    g.beginPath()
    g.rect(0, 0, d.w, d.h)
    g.clip()
    if (!shaded) g.drawImage(im, 0, 0, d.w, d.h)
    if (!full && area(cx, cz, 6)) {
      const plate = moon ? art.dial : art.tide,
        sz = moon ? 2.19 : 8.55
      if (plate.naturalWidth) {
        g.save()
        g.translate(cx, cz)
        if (moon) g.rotate(0.017 * t + power * 1.4)
        g.shadowColor = '#000b'
        g.shadowOffsetY = k * 0.069
        g.shadowBlur = k * 0.13
        g.drawImage(plate, -sz / 2, -sz / 2, sz, sz)
        g.restore()
      }
      g.save()
      g.globalCompositeOperation = 'lighter'
      if (moon) {
        glow(g, cx, cz, 1.23, '#50c5ff', 0.34 + 0.16 * Math.sin(t * 1.76) + power)
        glow(g, 44.25, 27, 2.3, '#47b1ff', 0.23 + power * 0.65)
        dot(g, 32, 27, 0.108, '#baf9ff')
      }
      for (let i = 0; i < 8; i++) {
        const a = (i * pi) / 4,
          r = moon ? 0.88 : 3.49
        if (!moon)
          glow(
            g,
            cx + Math.cos(a) * r,
            cz + Math.sin(a) * r,
            0.37,
            '#31e7ff',
            0.64 + power + 0.28 * Math.sin(t * 1.7 + i),
          )
        const angle = moon ? 0.017 * t + power * 1.4 + a : a + pi / 8
        const u = moon ? 0.885 : 3.49 / Math.cos(pi / 8)
        glow(
          g,
          cx + Math.cos(angle) * u,
          cz + Math.sin(angle) * u,
          moon ? 0.18 : 0.32,
          '#4fe5ff',
          0.65 + power * 0.59 + 0.18 * Math.cos(i + t),
        )
      }
      for (let i = 0; i < 114; i++) {
        const a = i * 17.83 + t * (0.032 + seed(i) * 0.15),
          f = (seed(i * 31) + t * 0.125) % 1
        const r = moon ? 1.6 + seed(i + 47) * 4.1 : 1.72 + seed(i + 5) * 1.24
        const [x, z] = [cx + Math.cos(a) * r, cz + Math.sin(a) * r]
        if (moon && Math.abs(z - cz) < 1.1) continue
        g.globalAlpha = Math.sin(pi * f) * (0.51 + 0.44 * Math.cos(t + i))
        dot(g, x, z - f * 0.36, 0.008 + 0.03 * seed(i + 17), '#b0eaff')
      }
      g.restore()
    }
    if (full) {
      bowls(g, EXTRA.sheets[key].fires, t, lean, area)
      if (moon) {
        g.save()
        g.globalCompositeOperation = 'lighter'
        for (const [x, z, r, v] of [
          [32, 27, 1.3, 0.1],
          [43.5, 27, 1.7, 0.12],
          [32, 9, 2.2, 0.12],
        ])
          if (area(x, z, 3)) glow(g, x, z, r, '#7fc4ff', v + 0.05 * Math.sin(t * 1.1 + x) + power * 0.5)
        g.restore()
      }
    } else flames(g, meta.lights, t, area)
    for (const d1 of d.doors) if (area(d1.x, d1.z, 3)) door(g, d1, full ? lean : 0)
    for (const fx of fxes) pulse(g, fx, t)
    if (state.grid && !full) {
      // Only the squares one can stand on.
      g.lineWidth = 1.4 / k
      g.strokeStyle = '#d8f0f280'
      g.beginPath()
      for (let z = 0; z < d.h; z++)
        for (let x = 0; x < d.w; x++) {
          const here = d.free(x + 0.5, z + 0.5)
          if (here || (x && d.free(x - 0.5, z + 0.5))) {
            g.moveTo(x, z)
            g.lineTo(x, z + 1)
          }
          if (here || (z && d.free(x + 0.5, z - 0.5))) {
            g.moveTo(x, z)
            g.lineTo(x + 1, z)
          }
        }
      g.stroke()
    }
    g.restore()
    if (conceal) mist.draw(g, full ? key : '', cam, w, h, k, t, lean)
  }
  function tick(dt) {
    d.advance(dt)
    mist.update()
    if (fxes.length) fxes = fxes.filter((fx) => state.t - fx.t < 1.4)
  }
  return Object.assign(state, { d, doors: d.doors, draw, tick, focus, respond, aim, cast })
}
