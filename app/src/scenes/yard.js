// The three open-air maps: finished pictures at two angles, moving water, weather, living flames. No scenery lies here, only the party and what the table can switch.
import { maps } from '../../engine/atlas.mjs'
import { sheet, painted, flames, tilt } from './sheet.js'
const KIND = { 'great-yard': 1, 'saints-rest': 2, bellwater: 3 }
export function yardScene(m) {
  const plan = maps[m],
    {
      spawn: [sx, sz],
      size: [width, height],
    } = plan,
    key = plan.id
  const team = [
    [0, 0],
    [2, 0],
    [0, 2],
    [2, 2],
  ].map(([dx, dz]) => ({ x: sx + dx, z: sz + dz }))
  const ready = painted(key),
    props = { team, t: 0, rain: ready, hero: 0, grid: false, leans: ready }
  const grid = (ctx, k) => {
    ctx.strokeStyle = '#f5fcff51'
    ctx.lineWidth = 1.4 / k
    ctx.beginPath()
    for (let i = 0; i <= width; i++) {
      ctx.moveTo(i, 0)
      ctx.lineTo(i, height)
    }
    for (let i = 0; i <= height; i++) {
      ctx.moveTo(0, i)
      ctx.lineTo(width, i)
    }
    ctx.stroke()
  }
  function draw(ctx, cam, w, h, k, conceal = false, lean = 0) {
    const t = props.t
    ctx.fillStyle = '#04070c'
    ctx.fillRect(0, 0, w, h)
    const area = (x, z, r) => Math.abs(x - cam[0]) < w / k / 2 + r && Math.abs(z - cam[1]) < h / k / 2 + r
    const place = () => {
      ctx.save()
      ctx.translate(w / 2 - cam[0] * k, h / 2 - cam[1] * k)
      ctx.scale(k, k)
      ctx.beginPath()
      ctx.rect(0, 0, width, height)
      ctx.clip()
    }
    if (ready) {
      if (!sheet(ctx, key, cam, w, h, k, { t, lean, grid: props.grid, weather: props.rain ? KIND[key] : 0 })) return
      place()
      flames(ctx, EXTRA.sheets[key].fires, t, tilt(key, lean), area)
      ctx.restore()
      return
    }
    // A map brought in from a file is one flat picture.
    const image = plan.bitmap
    if (!image?.width) return
    place()
    ctx.drawImage(image, 0, 0, width, height)
    if (props.grid) grid(ctx, k)
    ctx.restore()
  }
  return Object.assign(props, { draw })
}
