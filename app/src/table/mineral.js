// A family of mineral dice. Its sampled face, pose, displayed number and total
// all come from one roll. The table is viewed along the positive Z axis.
// Each window has its own geometry, material cache, animation clock and tray.
export function mineralDice(canvas) {
  const doc = canvas.ownerDocument,
    win = doc.defaultView
  const bound = (n, a, b) => Math.min(b, Math.max(n, a))
  const later = (fn) => win.requestAnimationFrame(fn)
  let serial = 0,
    percent = false
  const phi = (1 + Math.sqrt(5)) / 2,
    pi = Math.PI
  const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0)
  const unit = (a) => {
    const d = Math.hypot(...a)
    return a.map((x) => x / d)
  }
  const cross = ([x, y, z], [a, b, c]) => [y * c - z * b, z * a - x * c, x * b - y * a]
  let verts = [
    [-1, phi, 0],
    [1, phi, 0],
    [-1, -phi, 0],
    [1, -phi, 0],
    [0, -1, phi],
    [0, 1, phi],
    [0, -1, -phi],
    [0, 1, -phi],
    [phi, 0, -1],
    [phi, 0, 1],
    [-phi, 0, -1],
    [-phi, 0, 1],
  ].map(unit)
  let faces = [
    [0, 11, 5],
    [0, 5, 1],
    [0, 1, 7],
    [0, 7, 10],
    [0, 10, 11],
    [1, 5, 9],
    [5, 11, 4],
    [11, 10, 2],
    [10, 7, 6],
    [7, 1, 8],
    [3, 9, 4],
    [3, 4, 2],
    [3, 2, 6],
    [3, 6, 8],
    [3, 8, 9],
    [4, 9, 5],
    [2, 4, 11],
    [6, 2, 10],
    [8, 6, 7],
    [9, 8, 1],
  ]
  let normals = faces.map((face) => unit(face.reduce((a, i) => a.map((v, j) => v + verts[i][j]), [0, 0, 0])))
  let numbers = [20, 2, 12, 7, 8, 15, 10, 16, 3, 17]
  for (let i = 10; i < 20; i++) numbers[i] = 21 - numbers[normals.findIndex((n) => dot(n, normals[i]) < -0.999)]
  const solids = { 20: { verts, faces, normals, numbers } }
  const sub = (a, b) => a.map((v, i) => v - b[i])
  const center = (face) => face.reduce((a, i) => a.map((v, j) => v + verts[i][j] / face.length), [0, 0, 0])
  // Group coplanar supporting vertices and order each outward-facing polygon.
  function solid(vertices, count) {
    const polygons = [],
      axes = [],
      seen = new Set()
    vertices.forEach((a, i) =>
      vertices.forEach((b, j) => {
        if (j <= i) return
        vertices.forEach((c, k) => {
          if (k <= j) return
          let n = cross(sub(b, a), sub(c, a))
          if (Math.hypot(...n) < 1e-7) return
          n = unit(n)
          if (dot(n, a) < 0) n = n.map((x) => -x)
          const offsets = vertices.map((v) => dot(n, sub(v, a)))
          if (offsets.some((d) => d > 1e-6)) return
          const face = offsets.flatMap((d, m) => (Math.abs(d) < 1e-6 ? [m] : []))
          const id = face.join(',')
          if (seen.has(id)) return
          seen.add(id)
          const x = unit(
              sub(
                a,
                n.map((t) => t * dot(n, a)),
              ),
            ),
            y = cross(n, x)
          const angle = (m) => Math.atan2(dot(y, vertices[m]), dot(x, vertices[m]))
          face.sort((a, b) => angle(a) - angle(b))
          if (count === 10) while (face[0] > 1) face.push(face.shift())
          polygons.push(face)
          axes.push(n)
        })
      }),
    )
    if (polygons.length !== count) throw Error('Incorrect die shape')
    const labels = []
    let next = 1
    for (let i = 0; i < count; i++) {
      if (labels[i]) continue
      labels[i] = next
      const opposite = axes.findIndex((n) => dot(n, axes[i]) < -0.999999)
      if (opposite !== -1) labels[opposite] = count + 1 - next
      next++
    }
    return { verts: vertices, faces: polygons, normals: axes, numbers: labels }
  }
  const cube = Array.from({ length: 8 }, (_, i) =>
    [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1].map((x) => x / Math.sqrt(3)),
  )
  const axis = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ]
  const kiteHeight = (1 - Math.cos(pi / 5)) / (1 + Math.cos(pi / 5))
  const belt = Array.from({ length: 10 }, (_, i) => [
    0.78 * Math.cos((i * pi) / 5),
    0.78 * Math.sin((i * pi) / 5),
    (i % 2 ? -1 : 1) * kiteHeight,
  ])
  solids[4] = solid(
    cube.filter(([x, y, z]) => x * y * z > 0),
    4,
  )
  solids[6] = solid(cube, 6)
  solids[8] = solid(axis, 8)
  solids[10] = solid([[0, 0, 1], [0, 0, -1], ...belt], 10)
  solids[12] = solid(normals, 12)
  // Rotate with unit quaternions. A pose has its first corner pointing up.
  const mul = ([r, x, y, z], [s, a, b, c]) => [
    r * s - x * a - y * b - z * c,
    r * a + s * x + y * c - z * b,
    r * b + s * y + z * a - x * c,
    r * c + s * z + x * b - y * a,
  ]
  const spin = (axis, theta) => [Math.cos(theta / 2), ...unit(axis).map((x) => x * Math.sin(theta / 2))]
  const rot = ([r, x, y, z], v) => mul(mul([r, x, y, z], [0, ...v]), [r, -x, -y, -z]).slice(1)
  const pose = (value) => {
    const f = numbers.indexOf(value),
      n = normals[f],
      z = [0, 0, 1]
    const turn = cross(n, z),
      q = spin(Math.hypot(...turn) < 1e-7 ? [1, 0, 0] : turn, Math.acos(Math.min(1, Math.max(-1, n[2]))))
    const [x, y] = rot(q, sub(verts[faces[f][0]], center(faces[f])))
    const front = mul(spin(z, pi / 2 - Math.atan2(y, x) + (faces.length === 6 ? pi / 4 : 0)), q)
    if (faces.length === 6) return mul(spin([1, 0, 0], -0.5), mul(spin(z, -0.44), front))
    return front
  }
  const blend = (a, b, t) => {
    const cos = dot(a, b)
    if (cos < 0) b = b.map((v) => -v)
    const angle = Math.acos(Math.min(1, Math.abs(cos)))
    if (angle < 0.0001) return a
    return unit(a.map((v, i) => v * Math.sin((1 - t) * angle) + b[i] * Math.sin(t * angle)))
  }
  const ctx = canvas.getContext('2d')
  const cache = new Map()
  const gold = ['#64401d', '#ffe4a1', '#eed49b', '#9d662b', '#fbe1a0', '#aa7538', '#533719']
  function gradient(c, x, y, w, h, stops) {
    const g = c.createLinearGradient(x, y, w, h)
    stops.forEach((col, i) => g.addColorStop(i / (stops.length - 1), col))
    return g
  }
  function outline(c, shrink) {
    c.beginPath()
    c.moveTo(0, shrink * 1.1547)
    c.lineTo(-1 + shrink, 1.732 - shrink * 0.57735)
    c.lineTo(1 - shrink, 1.732 - shrink * 0.57735)
    c.closePath()
  }
  // A repeatable mineral texture under the engraving. This seed never selects the roll.
  function mineral() {
    const tile = doc.createElement('canvas')
    tile.width = tile.height = 384
    const c = tile.getContext('2d'),
      img = c.createImageData(384, 384)
    let seed = 172
    function rnd() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 4294967296
    }
    const samples = Array.from({ length: 65536 }, rnd)
    function noise(x, y) {
      const i = Math.floor(x),
        j = Math.floor(y),
        k = (i + 256 * j) & 65535
      let u = x - i,
        v = y - j
      u = u * u * (3 - 2 * u)
      v = v * v * (3 - 2 * v)
      return (
        (samples[k] * (1 - u) + samples[(k + 1) & 65535] * u) * (1 - v) +
        (samples[(k + 256) & 65535] * (1 - u) + samples[(k + 257) & 65535] * u) * v
      )
    }
    for (let y = 0; y < 384; y++)
      for (let x = 0; x < 384; x++) {
        let n = 0,
          f = 0.011
        for (let j = 0; j < 6; j++) {
          n += (noise(x * f, y * f) - 0.5) / (1 << j)
          f *= 2.1
        }
        const vein = Math.pow(Math.max(0, Math.sin(x * 0.029 + y * 0.018 + n * 10)), 30)
        const light = 32 + n * 35 + vein * 10 + rnd() * 9,
          fleck = rnd() > 0.997 ? rnd() * 145 : 0
        const i = 4 * (384 * y + x)
        img.data[i] = light * 0.34 + fleck
        img.data[i + 1] = light * 1.55 + fleck * 0.75
        img.data[i + 2] = light * 1.7 + fleck * 0.55
        img.data[i + 3] = 255
      }
    c.putImageData(img, 0, 0)
    return tile
  }
  let tile
  function enamel(n) {
    if (cache.has(n)) return cache.get(n)
    if (!tile) tile = mineral()
    const face = doc.createElement('canvas')
    face.width = 480
    face.height = 416
    const c = face.getContext('2d')
    c.translate(240, 0)
    c.scale(239.8, 239.8)
    c.save()
    c.translate(0, 1)
    c.rotate(n * 2.41)
    c.drawImage(tile, -1.55, -1.55, 3.1, 3.1)
    c.restore()
    c.lineJoin = 'round'
    for (const [s, w, col] of [
      [0.017, 0.043, '#482906'],
      [0.035, 0.045, gradient(c, -1, 0.2, 1, 1.6, gold)],
      [0.067, 0.024, '#05212b'],
      [0.11, 0.006, '#ffe0a489'],
      [0.17, 0.004, '#f5cf84b8'],
    ]) {
      outline(c, s)
      c.strokeStyle = col
      c.lineWidth = w
      c.stroke()
    }
    c.save()
    c.translate(0, 1.1547)
    for (let i = 0; i < 3; i++) {
      c.fillStyle = '#fdde94'
      c.beginPath()
      c.moveTo(0, -0.972)
      c.lineTo(0.04, -0.86)
      c.lineTo(0, -0.768)
      c.lineTo(-0.04, -0.86)
      c.closePath()
      c.fill()
      c.strokeStyle = '#eac17b'
      c.lineWidth = 0.009
      c.beginPath()
      c.moveTo(-0.115, -0.765)
      c.lineTo(0, -0.68)
      c.lineTo(0.115, -0.765)
      c.stroke()
      c.rotate((2 * pi) / 3)
    }
    c.restore()
    // Use pixel-space lettering to retain the typeface at every canvas scale.
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.font = '600 ' + (n < 10 ? 174 : 146) + 'px Cinzel,serif'
    c.textAlign = 'center'
    c.textBaseline = 'alphabetic'
    const baseline = n < 10 ? 337 : 331
    c.lineWidth = 7
    c.strokeStyle = '#061719'
    c.strokeText(String(n), 240, baseline + 2, 245)
    c.fillStyle = gradient(c, 240, 214, 240, 340, ['#fcdf96', '#fff3c9', '#efc774', '#ffefb5'])
    c.fillText(String(n), 240, baseline, 245)
    if (n === 6 || n === 9) c.fillRect(208, 351, 64, 5)
    cache.set(n, face)
    return face
  }
  // Use a planar basis for the square, kite and pentagonal engravings.
  function polygon(c, face, num, pixels, q, n, r, project) {
    if (!tile) tile = mineral()
    const mid = center(face),
      top = unit(sub(verts[face[0]], mid))
    const up = rot(q, top),
      right = cross(up, n)
    const xy = face.map((i) => pixels[i])
    const [x, y] = xy.reduce((a, p) => [a[0] + p[0] / xy.length, a[1] + p[1] / xy.length], [0, 0])
    c.save()
    c.beginPath()
    xy.forEach(([px, py]) => c.lineTo(px, py))
    c.closePath()
    c.strokeStyle = '#8d6034'
    c.lineWidth = 1.8
    c.stroke()
    c.clip()
    const s = r * (faces.length === 6 ? 1.24 : faces.length === 10 ? 0.95 : 1.08)
    c.transform(right[0] * s, -right[1] * s, -up[0] * s, up[1] * s, x, y)
    c.save()
    c.rotate(num * 1.54)
    c.drawImage(tile, -1, -1, 2, 2)
    c.restore()
    if (faces.length === 6) {
      // Place the inlays in the face's local plane and project the rim with the cube.
      c.resetTransform()
      const origin = rot(q, mid)
      const axisX = unit(sub(right, up)),
        axisY = unit(right.map((v, i) => v + up[i]))
      const pip = (x, y) => {
        const point = (a, b) => project(origin.map((v, i) => v + axisX[i] * a + axisY[i] * b))
        const [px, py] = point(x, y)
        c.beginPath()
        for (let j = 0; j <= 32; j++) {
          const angle = (2 * pi * j) / 32
          c.lineTo(...point(x + 0.092 * Math.cos(angle), y + 0.092 * Math.sin(angle)))
        }
        c.closePath()
        c.lineWidth = r * 0.024
        c.strokeStyle = '#03191d'
        c.stroke()
        c.fillStyle = gradient(c, px, py - r * 0.1, px, py + r * 0.1, gold.slice(1, -1))
        c.fill()
      }
      if (num % 2) pip(0, 0)
      if (num > 1) {
        pip(-0.285, 0.285)
        pip(0.285, -0.285)
      }
      if (num > 3) {
        pip(-0.285, -0.285)
        pip(0.285, 0.285)
      }
      if (num === 6) {
        pip(-0.285, 0)
        pip(0.285, 0)
      }
    } else {
      const size = faces.length === 10 ? 0.43 : 0.48
      c.font = '600 190px Cinzel,serif'
      c.textAlign = 'center'
      c.textBaseline = 'alphabetic'
      c.save()
      c.scale(size / 190, size / 190)
      c.lineWidth = 7
      c.strokeStyle = '#061719'
      c.strokeText(String(num), 0, 72, 235)
      c.fillStyle = gradient(c, 0, -66, 0, 70, gold.slice(1, -1))
      c.fillText(String(num), 0, 70, 235)
      if (num === 6 || num === 9) c.fillRect(-37, 87, 74, 5)
      c.restore()
    }
    c.restore()
    c.save()
    c.lineJoin = 'round'
    for (const [scale, width] of [
      [0.955, 0.023],
      [0.88, 0.005],
      [0.825, 0.002],
    ]) {
      c.beginPath()
      for (const [px, py] of xy) c.lineTo(x + (px - x) * scale, y + (py - y) * scale)
      c.closePath()
      c.strokeStyle = gradient(c, x - r * 0.5, y - r * 0.5, x + r * 0.5, y + r * 0.5, gold)
      c.lineWidth = r * width
      c.stroke()
    }
    c.fillStyle = dot(n, unit([-0.42, 0.67, 0.86])) > 0.6 ? '#b5d7e814' : '#020c1269'
    c.fill()
    c.restore()
  }
  let orientation = pose(20),
    busy = false,
    current = 20
  let tray = [orientation]
  function frame(poses, dx = 0, dy = 0, lift = 0) {
    const count = poses.length,
      columns = Math.min(count, count > 4 && !percent ? 3 : 2)
    const rows = Math.ceil(count / columns),
      radius = count === 1 ? 0.34 : count === 2 ? 0.207 : count <= 4 ? 0.177 : 0.135
    const gap = radius * 2.17
    poses.forEach((q, i) => {
      const row = Math.floor(i / columns),
        wide = Math.min(columns, count - row * columns)
      const x = ((i % columns) - (wide - 1) / 2) * gap,
        y = (row - (rows - 1) / 2) * gap
      drawDie(q, x + (dx * radius) / 0.31, y + (dy * radius) / 0.31, lift, radius, i)
    })
  }
  function drawDie(q, dx, dy, lift, radius, i) {
    const canvasSize = canvas.clientWidth
    if (!canvasSize) return
    const side = Math.max(400, Math.round(canvasSize * Math.min(win.devicePixelRatio || 1, 2.5)))
    if (canvas.width !== side) canvas.width = canvas.height = side
    const c = ctx,
      r = side * radius * (1 + lift * 0.18),
      cx = side * (0.5 + dx),
      cy = side * (0.5 + dy)
    c.resetTransform()
    if (!i) c.clearRect(0, 0, side, side)
    c.save()
    c.translate(cx + r * (0.09 + lift * 0.18), cy + r * (0.36 + lift * 0.9))
    c.scale(r * 1.33, r * 0.95)
    const shadow = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    shadow.addColorStop(0, '#000c')
    shadow.addColorStop(0.5, '#000a')
    shadow.addColorStop(1, '#0000')
    c.globalAlpha = 1 - lift
    c.fillStyle = shadow
    c.fillRect(-1, -1, 2, 2)
    c.restore()
    const project = ([x, y, z]) => {
      const p = 5.8 / (5.8 - z)
      return [cx + x * r * p, cy - y * r * p]
    }
    const projected = verts.map((v) => project(rot(q, v)))
    const light = unit([-0.42, 0.67, 0.86])
    faces.forEach(([i, j, k], idx) => {
      const n = rot(q, normals[idx])
      if (n[2] < dot(normals[idx], verts[i]) / 5.8) return
      if (faces[idx].length > 3) {
        const face = numbers[idx],
          glyph = percent ? (i % 2 ? face % 10 : (face % 10) + '0') : face
        polygon(c, faces[idx], glyph, projected, q, n, r, project)
        return
      }
      const [X, Y] = projected[i],
        [bx, by] = projected[j],
        [cx, cy] = projected[k]
      c.save()
      c.beginPath()
      c.moveTo(X, Y)
      c.lineTo(bx, by)
      c.lineTo(cx, cy)
      c.closePath()
      c.strokeStyle = '#9e713a'
      c.lineWidth = 1.25
      c.stroke()
      c.clip()
      c.transform((cx - bx) / 480, (cy - by) / 480, ((bx + cx) / 2 - X) / 416, ((by + cy) / 2 - Y) / 416, X, Y)
      c.translate(-240, 0)
      c.drawImage(enamel(numbers[idx]), 0, 0)
      const lum = dot(n, light)
      if (lum < 0.53) {
        c.fillStyle = 'rgba(0,7,14,' + Math.min(0.68, (0.53 - lum) * 0.58) + ')'
        c.fillRect(-1, -1, 482, 418)
      }
      const spec = Math.pow(Math.max(0, dot(n, unit([-0.22, 0.35, 1]))), 14)
      c.fillStyle = gradient(c, 0, 0, 340, 425, [
        'rgba(184,247,255,' + (0.02 + spec * 0.3) + ')',
        '#affff300',
        '#030b1152',
      ])
      c.fillRect(-1, -1, 482, 418)
      c.restore()
    })
  }
  function refresh() {
    if (!busy) frame(tray)
  }
  // A percentile roll uses two ten-sided dice. 00 and 0 represent 100.
  function values(list) {
    if (!percent) return list.slice(0, 6)
    return list.slice(0, 3).flatMap((n) => [Math.floor((n % 100) / 10) || 10, n % 10 || 10])
  }
  function toss(list, done) {
    delete canvas.dataset.landed
    const results = values(list),
      key = ++serial
    const matchMedia = win.matchMedia.bind(win)
    busy = true
    const from = tray,
      to = results.map(pose),
      start = win.performance.now()
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    function animate(now) {
      if (key !== serial) return
      const t = reduced ? 1 : bound((now - start) / 970, 0, 1)
      if (t >= 1) {
        tray = to
        orientation = to.at(-1)
        current = results.at(-1)
        frame(tray)
        busy = false
        const raw = tray.map(visible)
        const shown = percent
          ? raw.filter((v, i) => i % 2 === 0).map((v, i) => 10 * (v % 10) + (raw[2 * i + 1] % 10) || 100)
          : raw
        canvas.dataset.landed = shown.join(',')
        done()
        return
      }
      const a = 1 - (1 - t) ** 2.22
      const q = to.map((end, i) =>
        mul(spin([0.71, -0.78 + 0.3 * i, 0.29 + 0.11 * i], 4 * pi * a), blend(from[i] || orientation, end, a)),
      )
      // Three ballistic arcs with shorter flights and smaller impacts after each bounce.
      const [s, e, height] = t < 0.56 ? [0, 0.56, 0.62] : t < 0.83 ? [0.56, 0.83, 0.19] : [0.83, 1, 0.046]
      const u = (t - s) / (e - s),
        lift = 4 * u * (1 - u) * height
      frame(q, 0.123 * Math.sin(a * 2 * pi) * Math.sin(pi * t), -0.203 * lift + 0.043 * Math.sin(t * 2 * pi), lift)
      later(animate)
    }
    later(animate)
  }
  new win.ResizeObserver(refresh).observe(canvas)
  function select(count) {
    ++serial
    busy = false
    percent = count === 100
    canvas.dataset.sides = count
    delete canvas.dataset.landed
    if (percent) count = 10
    ;({ verts, faces, normals, numbers } = solids[count])
    current = count
    orientation = pose(current)
    tray = percent ? [orientation, orientation] : [orientation]
    refresh()
  }
  function preview(count) {
    if (busy) return
    tray = Array.from({ length: percent ? 2 * Math.min(count, 3) : Math.min(count, 6) }, () => orientation)
    canvas.dataset.count = count
    refresh()
  }
  function visible(q = orientation) {
    const scores = normals.map((n) => rot(q, n)[2])
    return numbers[scores.indexOf(Math.max(...scores))]
  }
  return {
    toss,
    refresh,
    select,
    preview,
    visible,
    get sides() {
      return faces.length
    },
    get busy() {
      return busy
    },
    get face() {
      return current
    },
  }
}
