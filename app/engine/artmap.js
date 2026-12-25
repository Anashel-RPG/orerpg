import * as T from 'three'
import L from './layout.json'
import E from './east.json'
import NW from './rime.json'
import NE from './vesper.json'
import SW from './grove.json'
import SE from './crucible.json'
export const width = 64,
  height = 54,
  top = -18,
  bottom = 36
const move =
  ([dx, dy]) =>
  (p) =>
    p.map((v, i) => v + (i % 2 === 0 ? dx : dy))
const east = move([32, 0])
// One continuous middle floor. The two east doors still hinge on x=40.
const merged = [...L.outline.slice(0, 7), [40, 2], ...E.outline.slice(3, 19).map(east), [40, 16], ...L.outline.slice(9)]
export const portals = [
  [3, 2],
  [27, 2],
  [36, 2],
  [58, 2],
  [4, 17],
  [15, 17],
  [31, 16],
  [45, 17],
  [60, 16],
]
export const outline = [merged[0]]
for (let [x, z] of merged.slice(1)) {
  const [prev, y] = outline[outline.length - 1]
  if (y === z) {
    const sign = Math.sign(x - prev)
    const cuts = portals
      .filter(([a, b]) => z === b && Math.min(x, prev) <= a && a + 2 <= Math.max(x, prev))
      .sort((p, q) => sign * (p[0] - q[0]))
    for (let [a] of cuts) {
      const u = sign > 0 ? a : a + 2,
        v = u + 2 * sign,
        j = z < 9 ? 0 : 18
      if (outline.at(-1)[0] !== u) outline.push([u, z])
      outline.push([u, j], [v, j], [v, z])
    }
  }
  if (outline.at(-1)[0] !== x || outline.at(-1)[1] !== z) outline.push([x, z])
}
export const wings = [NW, NE, SW, SE]
export const areas = [outline, ...wings.map((w) => w.outline.map(move(w.at)))]
export const walls = areas.flatMap((poly) =>
  poly
    .slice(1)
    .map((p, i) => [...poly[i], ...p])
    .filter(([x, y, u, v]) => !(x === u && x === 32) && !(y === v && (y === 0 || y === 18))),
)
walls.push(
  ...L.walls,
  ...E.walls.map(east),
  [40, 7, 38, 7],
  [40, 11, 38, 11],
  [34, 2, 34, 5],
  [34, 5, 33, 5],
  [34, 16, 34, 13],
  [34, 13, 33, 13],
)
for (const w of wings) walls.push(...w.walls.map(move(w.at)))
export const gates = [
  ...L.doors,
  ...E.doors.map(east),
  ...wings.flatMap((w) => w.doors.map(move(w.at))),
  [27, 2, 29, 2, 27, 4],
  [38, 2, 36, 2, 38, 4],
]
export const blocks = wings.flatMap((w) => w.blocks.map(move(w.at)))
export const wells = wings.flatMap((w) => w.pits.map(([x, z, r]) => [x + w.at[0], z + w.at[1], r]))
function contains(poly, x, y) {
  let hit = false
  for (let i = 1; i < poly.length; i++) {
    let [u, v] = poly[i - 1],
      [a, b] = poly[i]
    if (v > y != b > y && x < ((a - u) * (y - v)) / (b - v) + u) hit = !hit
  }
  return hit
}
export function inside(x, y) {
  if ((x > 5 && x < 8 && y > 8 && y < 10) || (x > 56 && x < 59 && y > 8 && y < 10)) return false
  // Resolve samples on a shared edge in the same half-open tile as the walk graph.
  if (y >= 0 && y < 18) return contains(outline, x, y)
  return contains(areas[(y < 0 ? 1 : 3) + (x < 32 ? 0 : 1)], x, y)
}
const basecolumns = [
  [10.51, 5.53],
  [21.51, 5.53],
  [10.51, 13.81],
  [21.51, 13.81],
  ...E.towers.map(east),
  [27.5, 5.5],
  [36.5, 5.5],
  [27.5, 12.5],
  [36.5, 12.5],
  [27.5, -12.5],
  [36.5, -12.5],
  [27.5, -5.5],
  [36.5, -5.5],
  [37, 24],
  [37, 30],
]
const basefires = [
  [1.98, 2.99],
  [6.97, 7.16],
  [1.98, 11.06],
  [6.99, 15.86],
  [12.02, 2.02],
  [20.05, 2.02],
  [12.03, 15.74],
  [19.94, 15.74],
  [25, 3],
  [29, 3],
  [25, 15],
  [29, 15],
  [35, 3],
  [39, 3],
  [35, 15],
  [39, 15],
  ...E.lights.slice(4).map(east),
]
export const columns = [...basecolumns, ...wings.flatMap((w) => w.towers.map(move(w.at)))]
export const fires = [...basefires, ...wings.flatMap((w) => w.lights.map(move(w.at)))]
export const pit = [16.02, 9.32, 2.89]
export const seal = [4.23, 5.37],
  sun = [32, 9]
export const eyes = [
  [15.32, 3.96],
  [16.84, 3.96],
]
export const colors = [0xffb955, 0x79dfff, 0x6affc2, 0xe9a1ff]
export const spells = ['fireball', 'lightning', 'frost', 'starfall']
export const dist = (x, y, X, Y) => Math.hypot(x - X, y - Y)
export function near(x, y, [X, Y, A, B]) {
  const dx = A - X,
    dy = B - Y,
    k = T.MathUtils.clamp(((x - X) * dx + (y - Y) * dy) / (dx * dx + dy * dy || 1), 0, 1)
  return Math.hypot(x - X - k * dx, y - Y - k * dy)
}
export const doorLine = (d) => [
  d.x,
  d.z,
  d.x + (d.len || 2) * Math.cos(d.angle),
  d.z + (d.len || 2) * Math.sin(d.angle),
]
export function state() {
  return {
    t: 0,
    hero: 0,
    spell: 0,
    walking: true,
    grid: false,
    fog: false,
    table: false,
    sound: false,
    off: false,
    awakened: false,
    awake: 0,
    angle: 15,
    lean: 15,
    focus: [16, 9],
    zoom: 1,
    doors: gates.map(([x, z, u, v, a, b]) => {
      const close = Math.atan2(v - z, u - x),
        turn = Math.atan2(b - z, a - x) - close
      const open = close + Math.atan2(Math.sin(turn), Math.cos(turn))
      return { x, z, angle: close, close, open, unlatched: false }
    }),
    pieces: [
      [4.5, 12.5],
      [6.5, 12.5],
      [4.5, 14.5],
      [6.5, 14.5],
    ].map(([x, z]) => ({ x, z })),
  }
}
export async function textures() {
  return Object.fromEntries(
    await Promise.all(
      Object.keys(ART).map(async (id) => {
        // Decoded away from the page's own thread: as plain images, these pictures would freeze it for two seconds. The portraits stay an image, since the party editor draws from it.
        let im
        if (id === 'medallions') {
          im = new Image()
          im.src = ART[id]
          await im.decode()
        } else
          im = await createImageBitmap(await (await fetch(ART[id])).blob(), {
            colorSpaceConversion: 'none',
            premultiplyAlpha: 'none',
          })
        // The two great pictures are halved on a small or touch-only machine, where their full size would not fit in memory.
        if (
          id.startsWith('plate') &&
          (matchMedia('(hover:none) and (pointer:coarse)').matches ||
            document.createElement('canvas').getContext('webgl2').getParameter(3379) < 8192)
        ) {
          const c = document.createElement('canvas')
          c.width = im.width >> 1
          c.height = im.height >> 1
          const x = c.getContext('2d')
          x.imageSmoothingQuality = 'high'
          x.drawImage(im, 0, 0, c.width, c.height)
          const tex = new T.Texture(c)
          tex.flipY = false
          tex.needsUpdate = true
          tex.colorSpace = T.SRGBColorSpace
          return [id, tex]
        }
        const tex = new T.Texture(im)
        tex.flipY = false
        tex.needsUpdate = true
        if (!id.endsWith('relief')) tex.colorSpace = T.SRGBColorSpace
        tex.anisotropy = 4
        return [id, tex]
      }),
    ),
  )
}
export function noiseTexture() {
  let seed = 9274,
    rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const data = new Uint8Array(256 * 256 * 4)
  for (let i = 0; i < data.length; i++) data[i] = rnd() * 256
  let tx = new T.DataTexture(data, 256, 256, T.RGBAFormat)
  tx.minFilter = T.LinearMipMapLinearFilter
  tx.magFilter = T.LinearFilter
  tx.wrapS = tx.wrapT = T.RepeatWrapping
  tx.generateMipmaps = true
  tx.needsUpdate = true
  return tx
}
