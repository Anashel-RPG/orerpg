// Draw at the destination resolution, after fog and bloom. The portrait atlas
// is the same source the DM uses. Only a physical board substitutes rings.
export const colors = ['#ffc767', '#64d5ff', '#5ae4ad', '#c387ff']
const circle = Math.PI * 2
function face(g, atlas, i, x, y, r, active, t, dpr) {
  g.save()
  g.translate(x, y)
  const disk = (radius, style) => {
    g.beginPath()
    g.arc(0, 0, radius, 0, circle)
    g.fillStyle = style
    g.fill()
  }
  // Contact shadow and a warm reflected edge on the bevel.
  g.shadowColor = '#020307f5'
  g.shadowOffsetY = r * 0.13 * dpr
  g.shadowBlur = r * 0.31 * dpr
  disk(r * 1.035, '#140f0a')
  g.shadowBlur = 0
  g.shadowOffsetY = 0
  const metal = g.createLinearGradient(-0.42 * r, -r, 0.3 * r, r)
  for (const [stop, c] of [
    [0, '#fff2bc'],
    [0.18, '#e4a24c'],
    [0.35, '#986130'],
    [0.61, '#ffde87'],
    [0.82, '#ad702f'],
    [1, '#ffdf91'],
  ])
    metal.addColorStop(stop, c)
  disk(r, metal)
  disk(r * 0.939, '#20160e')
  disk(r * 0.907, colors[i])
  disk(r * 0.853, '#15100e')
  g.save()
  g.beginPath()
  g.arc(0, 0, r * 0.827, 0, circle)
  g.clip()
  const size = atlas.width / 4
  g.imageSmoothingEnabled = true
  g.imageSmoothingQuality = 'high'
  g.drawImage(atlas, size * i, 0, size, size, -r, -r, r * 2, r * 2)
  const inset = g.createRadialGradient(0, 0, r * 0.63, 0, 0, r * 0.83)
  inset.addColorStop(0, '#0000')
  inset.addColorStop(1, '#100a00ab')
  disk(r * 0.84, inset)
  g.restore()
  if (active) {
    const halo = r * (1.182 + 0.014 * Math.sin(2.8 * t))
    g.lineWidth = Math.max(1.4, r * 0.045)
    g.strokeStyle = '#ffe1a0'
    g.fillStyle = '#fff2b4'
    g.shadowColor = '#ffac3e'
    g.shadowBlur = r * 0.26 * dpr
    g.beginPath()
    g.arc(0, 0, halo, 0, circle)
    g.stroke()
    for (let j = 0; j < 4; j++) {
      g.rotate(Math.PI / 2)
      g.beginPath()
      g.moveTo(0, -halo - r * 0.143)
      g.lineTo(r * 0.072, -halo)
      g.lineTo(0, -halo + r * 0.11)
      g.lineTo(-r * 0.072, -halo)
      g.closePath()
      g.fill()
    }
  }
  g.restore()
}
export function portraits(g, atlas, party, lead, view, t) {
  const { w, h, k, x, z } = view,
    ratio = g.getTransform().a
  for (let j = 1; j <= party.length; j++) {
    const i = (lead + j) % party.length,
      hero = party[i]
    const u = w * 0.5 + (hero.x - x) * k,
      v = h * 0.5 + (hero.z - z) * k
    if (u < -k || u > w + k || v < -k || v > h + k) continue
    face(g, atlas, i, u, v, k * (i === lead ? 0.452 : 0.426), i === lead, t, ratio)
  }
}
