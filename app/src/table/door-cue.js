import { t } from '../french.js'
import { doorLine } from '../../engine/artmap.js'
// The sign for « one cannot go there »: a ring with a bar, read by its shape before its colour.
export function nogo(g, x, y, k) {
  const r = Math.max(11, Math.min(30, k * 0.3))
  g.save()
  g.translate(x, y)
  g.lineCap = 'round'
  for (const [w, c] of [
    [r * 0.52, '#0a0506d0'],
    [r * 0.27, '#ff8a72'],
  ]) {
    g.lineWidth = w
    g.strokeStyle = c
    g.beginPath()
    g.arc(0, 0, r, 0, Math.PI * 2)
    g.moveTo(-r * 0.68, -r * 0.68)
    g.lineTo(r * 0.68, r * 0.68)
    g.stroke()
  }
  g.restore()
}
export const stable = (d) => d.angle === (d.unlatched ? d.open : d.close)
// Use the same hit on the leaf that handles a click. The cue lives on the
// local interaction canvas and can never enter a public frame.
export function doorCue(g, pointer, d, project, lift = 0) {
  const c = g.canvas
  const action = t(!d ? '' : !stable(d) ? 'Swinging…' : d.unlatched ? 'Close door' : 'Open door')
  if (c.dataset.door !== action) {
    c.dataset.door = action
    c.style.cursor = d ? (stable(d) ? 'pointer' : 'progress') : ''
  }
  if (!d) return
  const [x, z, a, b] = doorLine(d)
  const from = project(x, z - lift),
    to = project(a, b - lift)
  const w = c.clientWidth,
    h = c.clientHeight
  const tone = d.unlatched ? '#9affe1' : '#ffdc86'
  g.save()
  g.lineCap = 'round'
  g.lineWidth = 3
  g.shadowColor = tone
  g.shadowBlur = 9
  g.strokeStyle = tone
  g.beginPath()
  g.moveTo(...from)
  g.lineTo(...to)
  g.stroke()
  const [mx, my] = pointer
  g.font = '550 13px -apple-system,system-ui,sans-serif'
  const size = g.measureText(action).width + 29
  const left = Math.max(5, Math.min(w - size - 5, mx - size * 0.5)),
    top = Math.min(h - 39, my > 54 ? my - 48 : my + 21)
  g.shadowColor = '#000b'
  g.shadowBlur = 10
  g.fillStyle = '#08111af7'
  g.strokeStyle = tone
  g.lineWidth = 1
  g.beginPath()
  g.roundRect(left, top, size, 30, 7)
  g.fill()
  g.shadowBlur = 0
  g.stroke()
  g.fillStyle = tone
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(action, left + size * 0.5, top + 15)
  g.restore()
}
