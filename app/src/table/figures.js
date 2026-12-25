import { t, fr } from '../french.js'
import { label, monster, types } from '../../engine/encounter.mjs'
import { ico } from '../icons.js'
const tau = Math.PI * 2
export const cameo = (i) => `<i class="cameo" style="--x:${(i % 3) * 50}%;--y:${Math.floor(i / 3) * 50}%"></i>`
export function palette(items, category, undo) {
  const list = items.filter((o) => category === 2 || monster(o) === (category === 0))
  const tab = (i, text) => `<button data-do="category${i}" aria-pressed="${category === i}">${text}</button>`
  return `<div class="framing rosterTabs">${tab(0, 'Monsters')}${tab(1, 'Objects')}${tab(2, 'On map · ' + items.length)}</div>
 ${category < 2 ? '<div class="stamps">' + types.map(([name, hp], i) => (!!hp === (category === 0) ? '<button data-do="stamp' + i + '">' + cameo(i) + '<span>' + name + '</span></button>' : '')).join('') + '</div>' : ''}
 <h2>On this map <span>${list.length}</span></h2>
 <div class="roster">${list
   .map(
     (o) => `<div class="entry">
 <button data-do="unit${o.id}">${cameo(o.type)}<span>${label(o)}<small>${monster(o) ? o.hp + ' HP · ' : o.type === 6 ? (o.opened ? 'Open · ' : 'Closed · ') : ''}${o.visible ? 'Revealed' : 'Hidden'}</small></span></button>
 <button aria-label="${o.visible ? 'Hide' : 'Reveal'} ${label(o)}" aria-pressed="${o.visible}" data-do="expose${o.id}">${ico(o.visible ? 'eye' : 'eyeoff')}</button></div>`,
   )
   .join('')}</div>
 ${undo ? '<button class="outline full" data-do="undo">Undo removal</button>' : ''}`
}
export function drawPiece(g, atlas, o, x, y, k, dm = false, selected = false) {
  const size = atlas.naturalWidth / 3,
    r = k * (monster(o) ? 0.437 : 0.398)
  if (!size || r < 0.75) return
  g.save()
  g.translate(x, y)
  const hidden = dm && !o.visible,
    round = monster(o)
  const shape = (n) => {
    g.beginPath()
    if (round) g.arc(0, 0, r * n, 0, tau)
    else g.roundRect(-r * n, -r * n, 2 * r * n, 2 * r * n, r * 0.24)
  }
  const tint = round ? '#ff8150' : '#f5ce76'
  g.shadowColor = hidden ? '#000' : '#7d1909'
  g.shadowBlur = r * 0.65
  g.shadowOffsetY = r * 0.09
  shape(1.07)
  g.fillStyle = '#110a0a'
  g.fill()
  g.shadowBlur = 0
  g.shadowOffsetY = 0
  g.save()
  shape(0.91)
  g.clip()
  g.drawImage(atlas, (o.type % 3) * size, Math.floor(o.type / 3) * size, size, size, -r, -r, 2 * r, 2 * r)
  if (o.opened) {
    g.fillStyle = '#fbe55a4c'
    g.fill()
  }
  g.restore()
  g.lineWidth = Math.max(1.25, r * 0.082)
  g.strokeStyle = hidden ? '#e6c49a' : tint
  if (hidden) g.setLineDash([r * 0.25, r * 0.15])
  shape(1)
  g.stroke()
  g.setLineDash([])
  if (selected) {
    g.shadowColor = '#ffb05a'
    g.shadowBlur = 8
    shape(1.2)
    g.strokeStyle = '#fff3ae'
    g.stroke()
  }
  if ((hidden || o.opened || (dm && monster(o))) && k > 20) {
    g.font = '600 ' + Math.max(10, Math.min(13, r * 0.49)) + 'px system-ui'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    const words = [
      o.opened ? (fr ? 'Ouvert' : 'Open') : '',
      dm && monster(o) ? t(o.hp + ' HP') : '',
      hidden ? t('Hidden') : '',
    ]
      .filter(Boolean)
      .join(' · ')
    const w = g.measureText(words).width + 12
    g.beginPath()
    g.roundRect(-w / 2, -r - 24, w, 19, 5)
    g.fillStyle = '#1a1010ec'
    g.fill()
    g.fillStyle = '#ffdfac'
    g.fillText(words, 0, -r - 14.4)
  }
  g.restore()
}
