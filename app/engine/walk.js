import { columns, inside, near, walls, doorLine, width, height, dist, top, bottom, blocks, wells } from './artmap.js'
export const cell = (x, z) =>
  x < 0 || x >= width || z < top || z >= bottom ? -1 : Math.floor(x) + Math.floor(z - top) * width
export const centre = (id) => [(id % width) + 0.5, Math.floor(id / width) + top + 0.5]
const total = width * height
const positions = Array.from({ length: total }, (_, i) => centre(i))
const blockedProps = [
  ...blocks,
  [25, -16, 28, -14],
  [35, -16, 37, -14],
  [9, 14, 10, 15],
  [13.2, 1.21, 18.9, 5.16],
  [15, 4.9, 17.13, 6.53],
  [1.32, 2.14, 2.12, 6.89],
  [2.21, 2.14, 3, 2.81],
  [5, 2.14, 7.68, 2.81],
  [46, 1.05, 52.02, 5.84],
  [47, 4.91, 51, 8],
  [47, 10, 51, 16.95],
  [59.22, 13.4, 60.32, 15.2],
]
// Squares where the painted map shows bare floor: nothing old and unseen may stop a hero there.
const bare = new Set(['2,-6', '3,-6', '7,-7', '8,-7', '3,-15', '56,-14', '2,26', '2,27', '61,26', '61,27'])
const stone = (x, z) => inside(x, z) && walls.every((w) => near(x, z, w) > 0.325)
function clear(x, z) {
  return (
    stone(x, z) &&
    (bare.has(Math.floor(x) + ',' + Math.floor(z)) ||
      (wells.every(([a, b, r]) => dist(x, z, a, b) > r) &&
        dist(x, z, 16, 9.32) > 3.12 &&
        columns.every(([a, b]) => dist(x, z, a, b) > 0.76) &&
        !blockedProps.some(([a, b, c, d]) => x > a && x < c && z > b && z < d)))
  )
}
const land = positions.map(([x, z]) => clear(x, z))
const N = [1, -1, width, -width]
// Each link is checked independently. Free cell centres on the two sides of a wall do not imply a passage.
const links = positions.map(([x, z], n) =>
  N.map((step) => {
    const b = n + step
    if (!land[n] || !land[b]) return -1
    const [u, v] = positions[b]
    if (Math.abs(x - u) > 1 || !stone((x + u) / 2, (z + v) / 2)) return -1
    return b
  }),
)
export function movement(S, post) {
  let graph,
    signature = '',
    prev = null,
    route = null
  let trip = null,
    revision = 0
  const occupied = (id, hero) => S.pieces.some((o, i) => i !== hero && cell(o.x, o.z) === id)
  function refresh() {
    const key = S.doors.map((d) => d.angle).join()
    if (key === signature) return
    signature = key
    prev = null
    const gates = S.doors.map(doorLine)
    const open = (x, z) => gates.every((g) => near(x, z, g) > 0.312)
    const spots = positions.map(([x, z], i) => land[i] && open(x, z))
    const four = links.map((neighbors, n) =>
      neighbors.map((b) => {
        if (b < 0 || !spots[n] || !spots[b]) return -1
        const [x, z] = positions[n],
          [u, v] = positions[b]
        return open((x + u) / 2, (z + v) / 2) ? b : -1
      }),
    )
    graph = four.map((neighbors) => {
      const out = neighbors.filter((i) => i >= 0)
      for (let j = 0; j < 2; j++)
        for (let k = 2; k < 4; k++) {
          const a = neighbors[j],
            b = neighbors[k]
          if (a >= 0 && b >= 0 && four[a][k] >= 0 && four[a][k] === four[b][j]) out.push(four[a][k])
        }
      return out
    })
  }
  function free(x, z) {
    const id = cell(x, z)
    return land[id] && S.doors.every((d) => near(...positions[id], doorLine(d)) > 0.312)
  }
  function plan(hero, id, gm = false) {
    refresh()
    const m = S.pieces[hero],
      origin = cell(m.x, m.z)
    if (id < 0 || !land[id] || occupied(id, hero)) return null
    const [x, z] = positions[id]
    if (gm) return free(x, z) ? [origin, id] : null
    const key = [hero, origin, id, revision, S.fog, post.version()].join('-')
    if (prev === key) return route
    prev = key
    route = null
    if (origin === id) return (route = [id])
    const known = S.fog ? post.memory() : null
    if (known && !known[id]) return null
    const scores = new Float32Array(total).fill(Infinity)
    const from = new Int16Array(total).fill(-1)
    const heap = [[origin, 0]]
    scores[origin] = 0
    while (heap.length) {
      let left = 0
      for (let k = 1; k < heap.length; k++) if (heap[k][1] < heap[left][1]) left = k
      const a = heap[left][0]
      heap[left] = heap[heap.length - 1]
      heap.pop()
      if (a === id) {
        let out = []
        for (let v = id; v !== -1; v = from[v]) out.push(v)
        return (route = out.reverse())
      }
      for (const b of graph[a]) {
        if (known && !known[b]) continue
        const delta = Math.abs(a - b)
        const next = scores[a] + (delta === 1 || delta === width ? 10 : 14) + (occupied(b, hero) ? 9 : 0)
        if (next >= scores[b]) continue
        scores[b] = next
        from[b] = a
        const [u, v] = positions[b],
          dx = Math.abs(x - u),
          dz = Math.abs(z - v)
        heap.push([b, next + 10 * Math.max(dx, dz) + 4 * Math.min(dx, dz)])
      }
    }
    return null
  }
  function snap(m, id) {
    ;[m.x, m.z] = positions[id]
  }
  function halt(triplet, index) {
    const { m, path } = triplet
    while (index > 0 && occupied(path[index], S.pieces.indexOf(m))) index--
    snap(m, path[index])
    trip = null
    revision++
  }
  function stop() {
    if (!trip) return
    const { m, path, k } = trip
    const a = path[k - 1],
      b = path[k]
    const nearest = dist(m.x, m.z, ...positions[a]) <= dist(m.x, m.z, ...positions[b]) ? a : b
    halt(trip, nearest === a ? k - 1 : k)
  }
  function go(hero, to, instant = false, gm = false) {
    stop()
    const path = plan(hero, to, gm)
    if (!path) return false
    const m = S.pieces[hero]
    if (instant || path.length < 2) {
      snap(m, to)
      revision++
    } else trip = { m, path, k: 1 }
    return true
  }
  function advance(dt) {
    let step = dt * 7
    while (trip && step > 0) {
      const { m, path, k } = trip
      const a = path[k - 1],
        b = path[k]
      refresh()
      if (!graph[a].includes(b)) {
        halt(trip, k - 1)
        break
      }
      const [x, z] = positions[b],
        d = dist(x, z, m.x, m.z)
      if (step < d) {
        m.x += ((x - m.x) * step) / d
        m.z += ((z - m.z) * step) / d
        break
      }
      snap(m, b)
      step -= d
      if (++trip.k === path.length) {
        trip = null
        revision++
      }
    }
  }
  return { advance, stop, go, plan, free, trip: () => trip }
}
export const landing = () => ({ land, links })
