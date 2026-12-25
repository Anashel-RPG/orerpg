// The sent settings remember an integer frame. The tracking camera resolves
// that view independently, so a moving miniature never changes a DM draft.
import { across, limits, maps } from '../../engine/atlas.mjs'
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const slow = window.matchMedia('(prefers-reduced-motion: reduce)')
export function spectator(S, boards) {
  const leaders = maps.map(() => 0)
  let shown = null,
    clock = null
  function lead(map, index) {
    leaders[map] = index
  }
  function resolve(settings, live = false, aspect = 16 / 9) {
    const { map, kind, fog } = settings,
      hero = leaders[map]
    const party = boards[map].team
    const focus = { ...settings, hero, zoom: 1 }
    if (kind === 'follow') {
      const actor = party[hero]
      // Keep nearby companions whole at the edge of the picture, even
      // when a spectator window crops the 16:9 stage. Limit the pullback
      // so a scout three rooms away cannot shrink the whole party.
      const halfX = Math.min(16, 9 * aspect),
        halfZ = Math.min(9, 16 / aspect)
      let span = 0.5
      for (const h of party) {
        span = Math.max(span, (Math.abs(h.x - actor.x) + 1) / halfX, (Math.abs(h.z - actor.z) + 1) / halfZ)
      }
      focus.zoom = clamp(1 / span, 1.25, 2)
      const bounded = map || !fog
      const dx = 16 / focus.zoom,
        dz = 9 / focus.zoom
      focus.x = bounded ? clamp(actor.x, dx, across(map) - dx) : actor.x
      focus.z = bounded ? clamp(actor.z, limits(map)[0] + dz, limits(map)[1] - dz) : actor.z
      if (live && shown?.kind === kind && shown.map === map && shown.fog === fog && !slow.matches) {
        const distance = Math.hypot(shown.x - focus.x, shown.z - focus.z)
        // Glide between nearby heroes. Cut on long jumps to avoid flying
        // across the intervening rooms or catching up after a frozen scene.
        const k = 1 - Math.exp(-16 * Math.max(0, S.t - clock))
        if (distance < 7 && S.t - clock < 0.4 && Math.abs(focus.zoom - shown.zoom) > 0.002) {
          focus.zoom = shown.zoom + (focus.zoom - shown.zoom) * k
        }
        if (distance > 0.012 && distance < 7 && S.t - clock < 0.4) {
          focus.x = shown.x + (focus.x - shown.x) * k
          focus.z = shown.z + (focus.z - shown.z) * k
        }
      }
    }
    if (live) {
      shown = focus
      clock = S.t
    }
    return focus
  }
  return { lead, resolve, leader: (m) => leaders[m], shown: () => shown }
}
