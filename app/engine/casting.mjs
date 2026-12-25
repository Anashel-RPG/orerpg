import { region, validCell } from './atlas.mjs'
export const spells = ['Fireball', 'Lightning', 'Frost', 'Starfall']
export const ranges = [6, 8, 5, 7]
const cross = (x, y, u, v) => x * v - y * u
function crosses(x, z, a, b, [sx, sz, ex, ez]) {
  const dx = a - x,
    dz = b - z,
    u = ex - sx,
    v = ez - sz
  const det = cross(dx, dz, u, v)
  if (Math.abs(det) < 1e-8) return false
  const along = cross(sx - x, sz - z, u, v) / det,
    over = cross(sx - x, sz - z, dx, dz) / det
  return along >= 0 && along <= 1 && over >= -0.0001 && over <= 1.0001
}
// Spell effects stop at each room threshold, even with an open gate.
export function casting({ walls, gates, columns, inside }) {
  const edges = [...walls, ...gates.map((line) => line.slice(0, 4))]
  return function check(id, hero, x, z) {
    const { x: a, z: b } = hero,
      r = ranges[id]
    if (!r || !validCell(0, x, z) || !inside(x, z) || !Number.isFinite(x + z)) return 'Choose a target on the floor'
    if (region(0, x, z) !== region(0, a, b)) return 'Choose a target in this hall'
    if (Math.hypot(x - a, z - b) > r + 0.0001) return 'Out of range · ' + r + ' squares'
    if (edges.some((e) => crosses(a, b, x, z, e))) return 'A wall or threshold blocks the spell'
    const dx = x - a,
      dz = z - b
    if (
      columns.some(([cx, cz]) => {
        const k = Math.max(0, Math.min(1, ((cx - a) * dx + (cz - b) * dz) / (dx * dx + dz * dz || 1)))
        return Math.hypot(cx - a - k * dx, cz - b - k * dz) < 0.5
      })
    )
      return 'A pillar blocks the spell'
    return ''
  }
}
