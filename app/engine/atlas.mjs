// Board bounds and individual camera bookmarks. This module has no browser dependency.
import installed from './regions.mjs'
export const maps = installed.slice()
export const limits = (m) => [maps[m].north, maps[m].north + maps[m].size[1]]
export const across = (m) => maps[m].size[0]
export const validCell = (m, x, z) => x >= 0 && x < across(m) && z >= maps[m].north && z < limits(m)[1]
export function frame(m, x, z) {
  const [lo, hi] = limits(m)
  return {
    map: m,
    x: Math.max(16, Math.min(Math.round(x), across(m) - 16)),
    z: Math.max(lo + 9, Math.min(Math.round(z), hi - 9)),
  }
}
export function region(m, x, z) {
  let best = Infinity,
    id = 0
  maps[m].areas.forEach(([, a, b], i) => {
    const d = Math.hypot(a - x, b - z)
    if (d < best) {
      best = d
      id = i
    }
  })
  return id
}
