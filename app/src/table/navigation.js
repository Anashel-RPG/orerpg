import { movement, cell } from '../../engine/walk.js'
// Feed encounters to the existing pathfinder via its permitted-square mask.
// The DM can route through unexplored squares. Players keep party discovery.
export function navigation(S, post, items) {
  let limited = false
  const graph = movement(S, {
    version: () => [limited ? post.version() : 'dm', ...items(0).map((o) => cell(o.x, o.z))].join(','),
    memory() {
      const tiles = limited ? post.memory().slice() : new Uint8Array(64 * 54).fill(1)
      for (const o of items(0)) tiles[cell(o.x, o.z)] = 0
      return tiles
    },
  })
  function apply(fn, args) {
    limited = S.fog
    S.fog = true
    try {
      return fn(...args)
    } finally {
      S.fog = limited
    }
  }
  return { ...graph, plan: (...a) => apply(graph.plan, a), go: (...a) => apply(graph.go, a) }
}
