import { place } from './places.js'
// Only local, data-only tabletop packs are accepted here. Never fetch a URL
// supplied by the file. Only decoded JPEG bytes become an image source.
function check(ok, message = 'Invalid .orrery file') {
  if (!ok) throw new Error(message)
}
const number = Number.isFinite
const label = (s) => typeof s === 'string' && s.trim() && /^[\p{L}\p{Nd} ’'.-]{1,42}$/u.test(s)
// Width and height of a WebP picture, read from its first bytes before anything decodes it.
function webp(b) {
  const s = (i, n) => String.fromCharCode(...b.subarray(i, i + n))
  check(b.length > 40 && s(0, 4) === 'RIFF' && s(8, 4) === 'WEBP')
  const kind = s(12, 4)
  if (kind === 'VP8X') return [1 + b[24] + (b[25] << 8) + (b[26] << 16), 1 + b[27] + (b[28] << 8) + (b[29] << 16)]
  if (kind === 'VP8L') return [1 + b[21] + ((b[22] & 63) << 8), 1 + (b[22] >> 6) + (b[23] << 2) + ((b[24] & 15) << 10)]
  check(kind === 'VP8 ')
  return [b[26] + ((b[27] & 63) << 8), b[28] + ((b[29] & 63) << 8)]
}
const hex = async (b) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b)), (v) => v.toString(16).padStart(2, '0')).join('')
// A living map: two painted views, what the 3D model knows at every point, walls, windows, doors and the squares one can stand on. Data only, checked line by line.
async function living(p, bytes) {
  check(
    Object.keys(p).sort().join(',') ===
      'areas,author,doors,facts0,facts15,fires,floor,format,hour,id,plate0,plate15,revision,rights,sha256,size,start,team,title,walls,windows',
    'Unsupported map format',
  )
  check(
    typeof p.id === 'string' &&
      /^[a-z][a-z0-9-]{1,39}$/.test(p.id) &&
      Number.isInteger(p.revision) &&
      p.revision >= 1 &&
      p.revision <= 99999 &&
      label(p.title),
  )
  check(
    [p.author, p.rights].every(
      (t) => typeof t === 'string' && t.trim() && t.length <= 360 && !/[\u0000-\u001f]/u.test(t),
    ),
  )
  check(Array.isArray(p.size) && p.size.length === 2 && p.size.every(Number.isInteger))
  const [w, h] = p.size
  check(w >= 32 && w <= 96 && h >= 18 && h <= 96)
  const on = (v) =>
      Array.isArray(v) &&
      v.length === 2 &&
      v.every(number) &&
      v[0] >= -1 &&
      v[0] <= w + 1 &&
      v[1] >= -1 &&
      v[1] <= h + 1,
    line = (l) => Array.isArray(l) && l.length > 1 && l.length <= 2000 && l.every(on)
  check(typeof p.floor === 'string' && p.floor.length === w * h && /^[.A-Z]+$/.test(p.floor))
  check(
    [p.walls, p.windows, p.doors].every(Array.isArray) &&
      p.walls.every(line) &&
      p.windows.every(line) &&
      p.doors.every((l) => line(l) && l.length === 2 && Math.hypot(l[1][0] - l[0][0], l[1][1] - l[0][1]) > 0.2) &&
      p.walls.reduce((n, l) => n + l.length, 0) <= 9000 &&
      p.windows.length <= 600 &&
      p.doors.length <= 300,
  )
  check(
    Array.isArray(p.team) &&
      p.team.length === 4 &&
      p.team.every((q) => on(q) && q.every(Number.isInteger) && p.floor[q[1] * w + q[0]] !== '.') &&
      new Set(p.team.map(String)).size === 4,
  )
  check(
    Array.isArray(p.start) &&
      p.start.length === 2 &&
      on(p.start) &&
      ['day', 'dusk', 'night', 'underground'].includes(p.hour),
  )
  check(
    Array.isArray(p.areas) &&
      p.areas.length &&
      p.areas.length <= 40 &&
      p.areas.every(
        (v) =>
          Array.isArray(v) &&
          v.length === 4 &&
          label(v[0]) &&
          on([v[1], v[2]]) &&
          number(v[3]) &&
          v[3] >= 0.5 &&
          v[3] <= 2.5,
      ),
  )
  check(
    Array.isArray(p.fires) &&
      p.fires.length <= 200 &&
      p.fires.every(
        (f) => Array.isArray(f) && f.length === 3 && on([f[0], f[1]]) && number(f[2]) && f[2] >= 0 && f[2] <= 4,
      ),
  )
  const files = {},
    parts = []
  for (const k of ['plate0', 'plate15', 'facts0', 'facts15']) {
    check(typeof p[k] === 'string' && p[k].length <= 20 << 20)
    let b
    try {
      const s = atob(p[k])
      b = new Uint8Array(s.length)
      for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i)
    } catch {
      check(false)
    }
    const [a, c] = webp(b)
    check(a >= 320 && a <= 8192 && c >= 180 && c <= 8192 && Math.abs(a / c - w / h) < 0.02)
    parts.push(b)
    files[k] = new Blob([b], { type: 'image/webp' })
  }
  check((await hex(await new Blob(parts).arrayBuffer())) === p.sha256, 'Pack image failed its checksum')
  const source = URL.createObjectURL(files.plate0),
    bitmap = new Image()
  try {
    bitmap.src = source
    await bitmap.decode()
  } catch {
    URL.revokeObjectURL(source)
    check(false, 'Unreadable map image')
  }
  const id = 'pack-' + p.id + '-r' + p.revision
  // The thumbnail frames what is built, without the open ground around it.
  const xs = p.walls.flat().map((q) => q[0]),
    zs = p.walls.flat().map((q) => q[1]),
    [a, b] = xs.length ? [Math.min(...xs), Math.max(...xs)] : [0, w],
    [c, d] = zs.length ? [Math.min(...zs), Math.max(...zs)] : [0, h]
  const k = Math.max(1, Math.min(2.4, w / (b - a + 3), h / (d - c + 3))),
    at = (m, n) => (k === 1 ? 50 : Math.round(Math.max(0, Math.min(1, (m / n - 0.5 / k) / (1 - 1 / k))) * 100))
  return {
    crop: at((a + b) / 2, w) + '% ' + at((c + d) / 2, h) + '% / ' + Math.round(k * 100) + '%',
    id,
    dungeon: id,
    title: p.title,
    name: p.title,
    size: p.size,
    signature: await hex(bytes),
    north: 0,
    spawn: p.team[0],
    areas: p.areas,
    lights: [],
    bitmap,
    source,
    hash: p.sha256,
    living: {
      mood: p.hour === 'underground' ? [0.05, 0.5, 0.7] : [0.08, 0.42, 0.5],
      start: p.start,
      fires: p.fires,
      size: p.size,
      floor: p.floor,
      files,
      living: { size: p.size, floor: p.floor, walls: p.walls, windows: p.windows, doors: p.doors, team: p.team },
    },
  }
}
function dimensions(bytes, size, v2) {
  const d = new DataView(bytes.buffer)
  check(d.getUint16(0) === 0xffd8)
  for (let i = 2; i + 9 < bytes.length;) {
    check(bytes[i] === 255)
    const marker = bytes[i + 1],
      len = d.getUint16(i + 2)
    check(len >= 2 && i + 2 + len <= bytes.length)
    if ([192, 193, 194].includes(marker)) {
      const h = d.getUint16(i + 5),
        w = d.getUint16(i + 7)
      check(
        w >= 640 &&
          w <= (v2 ? 6144 : 4096) &&
          h >= 360 &&
          h <= (v2 ? 5184 : 2304) &&
          Math.abs(w / h - size[0] / size[1]) < 0.012,
        v2 ? 'Invalid .orrery file' : 'Expected a 16:9 image',
      )
      return [w, h]
    }
    i += len + 2
  }
  check(false)
}
export async function unpack(file) {
  check(file.size < 60 * 1024 ** 2, 'Choose a smaller pack')
  let p
  const bytes = await file.arrayBuffer()
  try {
    p = JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    check(false, 'Choose an .orrery map file')
  }
  if (p?.format === 'orrery.living.1') return living(p, bytes)
  check(file.size < 17 * 1024 ** 2, 'Choose a smaller pack')
  const v2 = p?.format === 'orrery.manual.2'
  check(
    (v2 || p?.format === 'orrery.manual.1') &&
      Object.keys(p).sort().join(',') === 'areas,author,format,id,jpeg,lights,revision,rights,sha256,size,spawn,title',
    'Unsupported map format',
  )
  check(
    typeof p.id === 'string' &&
      /^[a-z][a-z0-9-]{1,39}$/.test(p.id) &&
      Number.isInteger(p.revision) &&
      p.revision >= 1 &&
      p.revision <= 99999 &&
      label(p.title),
  )
  check(
    [p.author, p.rights].every(
      (t) => typeof t === 'string' && t.trim() && t.length <= 360 && !/[\u0000-\u001f]/u.test(t),
    ),
  )
  check(Array.isArray(p.size) && p.size.length === 2 && p.size.every(Number.isInteger))
  const [width, height] = p.size
  check(v2 ? width >= 32 && width <= 96 && height >= 18 && height <= 54 : width === 32 && height === 18)
  const point = (v) =>
    Array.isArray(v) && v.length === 2 && v.every(number) && v[0] >= 0 && v[0] < width && v[1] >= 0 && v[1] < height
  check(point(p.spawn) && p.spawn.every(Number.isInteger) && p.spawn[0] <= width - 3 && p.spawn[1] <= height - 3)
  check(
    Array.isArray(p.areas) &&
      p.areas.length &&
      p.areas.length <= 12 &&
      p.areas.every(
        (v) =>
          Array.isArray(v) &&
          v.length === 4 &&
          label(v[0]) &&
          point([v[1], v[2]]) &&
          number(v[3]) &&
          v[3] >= 0.7 &&
          v[3] <= 2.5,
      ),
  )
  check(Array.isArray(p.lights) && p.lights.length <= 96 && p.lights.every(point))
  check(
    typeof p.jpeg === 'string' &&
      p.jpeg.length <= 16777216 &&
      typeof p.sha256 === 'string' &&
      /^[0-9a-f]{64}$/.test(p.sha256),
  )
  let blob
  try {
    const s = atob(p.jpeg)
    blob = new Uint8Array(s.length)
    for (let i = 0; i < s.length; i++) blob[i] = s.charCodeAt(i)
  } catch {
    check(false)
  }
  check(blob.length > 10)
  const [w, h] = dimensions(blob, p.size, v2)
  const digest = await crypto.subtle.digest('SHA-256', blob)
  check(
    Array.from(new Uint8Array(digest), (v) => v.toString(16).padStart(2, '0')).join('') === p.sha256,
    'Pack image failed its checksum',
  )
  const signature = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (v) =>
    v.toString(16).padStart(2, '0'),
  ).join('')
  const source = URL.createObjectURL(new Blob([blob], { type: 'image/jpeg' }))
  const bitmap = new Image()
  try {
    bitmap.src = source
    await bitmap.decode()
    check(bitmap.naturalWidth === w && bitmap.naturalHeight === h)
  } catch {
    URL.revokeObjectURL(source)
    check(false, 'Unreadable map image')
  }
  return {
    id: 'pack-' + p.id + '-r' + p.revision,
    title: place(p.title) + ' · r' + p.revision,
    name: place(p.title) + ' · r' + p.revision,
    size: p.size,
    signature,
    north: 0,
    spawn: p.spawn.map((n) => n + 0.5),
    areas: p.areas,
    lights: p.lights,
    bitmap,
    source,
    hash: p.sha256,
  }
}

// Read only .orrery records from the central directory. No file from an archive
// is written to disk, mounted as HTML, or evaluated. Model ZIPs and both kits
// can thus use exactly the same validator as a single hand-dropped map.
export async function* packageFiles(file) {
  if (!/\.zip$/i.test(file.name)) {
    yield file
    return
  }
  const bytes = new Uint8Array(await file.arrayBuffer()),
    v = new DataView(bytes.buffer)
  const u16 = (i) => v.getUint16(i, true),
    u32 = (i) => v.getUint32(i, true)
  let end = bytes.length - 22
  while (end >= 0 && end >= bytes.length - 65557 && u32(end) !== 0x06054b50) end--
  check(end >= 0 && u32(end) === 0x06054b50 && end + 22 + u16(end + 20) === bytes.length)
  let off = u32(end + 16)
  const files = []
  for (let i = 0; i < u16(end + 10); i++) {
    check(off + 46 <= end && u32(off) === 0x02014b50)
    const method = u16(off + 10),
      len = u32(off + 20),
      size = u32(off + 24),
      base = u32(off + 42),
      n = u16(off + 28)
    const name = new TextDecoder()
      .decode(bytes.subarray(off + 46, off + 46 + n))
      .split('/')
      .pop()
    off += 46 + n + u16(off + 30) + u16(off + 32)
    if (!/\.orrery$/i.test(name) || name.startsWith('._')) continue
    check((method === 0 || method === 8) && size < 60 * 1024 ** 2 && base + 30 <= end && u32(base) === 0x04034b50)
    const start = base + 30 + u16(base + 26) + u16(base + 28)
    check(start + len <= end)
    files.push({ name, method, size, blob: new Blob([bytes.subarray(start, start + len)]) })
  }
  check(files.length, 'Choose an .orrery map file')
  // Put the latest illustrated version first when a creator kit also includes the blockout.
  files.sort((a, b) => b.name.localeCompare(a.name, 'en', { numeric: true }))
  for (const { name, method, size, blob } of files) {
    let stream = blob.stream()
    if (method) stream = stream.pipeThrough(new DecompressionStream('deflate-raw'))
    const reader = stream.getReader(),
      parts = []
    let n = 0
    try {
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        n += value.length
        check(n <= size)
        parts.push(value)
      }
      check(n === size)
    } finally {
      await reader.cancel()
    }
    yield new File(parts, name, { type: 'application/json' })
  }
}
