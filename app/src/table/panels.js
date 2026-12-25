import { ico } from '../icons.js'
import { previews, indexOfMap } from '../maps/collection.js'
import { place } from '../maps/places.js'
import { fr } from '../french.js'
import { maps, region } from '../../engine/atlas.mjs'
import { labels, safe } from './effects.js'
import { ranges } from '../../engine/casting.mjs'
import { types, monster, label } from '../../engine/encounter.mjs'
import { cameo } from './figures.js'
export const heroes = ['Corin', 'Ilyra', 'Bryn', 'Zara']
export const b = (id, body, cls = '', extra = '') => `<button data-do="${id}" class="${cls}" ${extra}>${body}</button>`
export const icon = (id, key, text) => b(id, ico(key), 'icon', `aria-label="${text}" data-tip="${text}"`)
export const flip = (id, key, text, on) =>
  b(id, ico(key) + text + '<i class="switch"></i>', 'row', 'aria-pressed="' + !!on + '"')
export const row = (id, key, text, val = ico('next')) =>
  b(id, ico(key) + text + '<span class="minor">' + val + '</span>', 'row')
const face = (i) => `<i class="portrait" style="--n:${i}"></i>`
const tiles = (list, prefix, sel) =>
  '<div class="shelf">' +
  list
    .map((v, i) =>
      b(
        prefix + i,
        face(i) + '<span>' + v + '</span>',
        'tile ' + prefix,
        `aria-pressed="${sel === i}" data-tip="${prefix === 'spell' ? v + ' · ' + ranges[i] + ' squares' : 'Move ' + v}"`,
      ),
    )
    .join('') +
  '</div>'
export function dock(zoom, ribbon) {
  const split = '<i></i>'
  const launch = (id, key, text) =>
    b(
      id,
      ico(key) + '<span>' + text + '</span>',
      '',
      'aria-pressed="' + (ribbon === id) + '" aria-label="' + text + '"',
    )
  return `<div class="cluster">${launch('maps', 'map', 'Maps') + split + launch('areas', 'rooms', 'Areas')}</div>
 <div class="cluster utility">${icon('find', 'party', 'Find party') + icon('near', 'near', 'Around the party') + icon('wide', 'wide', 'Wide view') + icon('full', 'full', 'Fit map') + split + icon('minusZoom', 'minus', 'Zoom out') + icon('plusZoom', 'plus', 'Zoom in')}</div>
 <div class="cluster">${b('wheel', ico(zoom ? 'zoom' : 'pan') + '<span>' + (zoom ? 'Zoom' : 'Pan') + '</span>', '', 'aria-label="Trackpad ' + (zoom ? 'zoom' : 'pan') + '" aria-pressed="' + zoom + '" data-tip="Switch trackpad to ' + (zoom ? 'pan' : 'zoom') + '"') + split + icon('guide', 'book', 'Field guide')}</div>`
}
export function atlas(kind, m, x, z) {
  const a = maps[m],
    boards = kind === 'maps',
    active = boards ? m : region(m, x, z)
  const list = a.areas,
    src = indexOfMap(m)
  const more = boards
    ? '<div class="railMore">' +
      b('catalog', ico('grid') + 'Atlas') +
      b('importPack', ico('plus') + 'Import pack') +
      '</div>'
    : ''
  return `<div class="rail" role="group" aria-label="${boards ? 'Maps' : a.title}">${
    boards
      ? previews(m)
      : list
          .map(([text, u, v, zoom, img], i) => {
            const crop = img ? 'center / cover' : (u / a.size[0]) * 100 + '% ' + (v / a.size[1]) * 100 + '% / 270% auto'
            const view =
              src >= 0
                ? 'var(--places-' + src + ') ' + i * 12.5 + '% center / 900% 100% no-repeat'
                : 'var(--art-' + (img || a.image) + ') ' + crop
            const cover = '<i style="background:' + view + '"></i>'
            return b(
              'area' + i,
              cover + '<span>' + place(text) + '</span>',
              'atlasTile',
              (m >= 4 ? 'data-custom ' : '') + 'aria-pressed="' + (active === i) + '"',
            )
          })
          .join('')
  }${more}</div>${icon('closeRail', 'close', 'Close ribbon')}`
}
// During play: the heroes, the creatures, the dice, the effects. The place itself has its own tab.
export function controlsPage(m, s, units) {
  return `<section>${tiles(heroes, 'hero', s.hero)}</section>
 <section class="addUnit">${row('bestiary', 'skull', 'Monsters & objects', units.length + ' ' + ico('next'))}</section>
 ${m && !s.d ? '' : '<section><h2>Animations · ' + heroes[s.hero] + '</h2>' + tiles(labels.map(safe), 'spell') + row('effects', 'tools', 'Edit animations') + '</section>'}
 ${row('dice', 'dice', 'Dice tray')}`
}
export function placePage(m, s, S) {
  return `<section>${m && !s.d ? (s.leans ? flip('rain', 'rain', 'Weather', s.rain) : '') : s.doors?.length ? row('gates', 'gate', 'Doors', s.doors.filter((d) => d.unlatched).length + ' / ' + s.doors.length + ' open') : ''}
 ${flip('grid', 'grid', 'Grid', s.grid)}
 ${m && !s.leans ? '' : row('lean', 'tilt', 'Camera angle', S.angle + '°')}</section>`
}
export function actionBar(mode, state) {
  const { i, spell, stamp, piece, held, picking } = state
  let title = '',
    buttons = ''
  switch (mode) {
    case 'hero':
      title = face(i) + '<strong>' + heroes[i] + '</strong><small>Move</small>'
      break
    case 'gates':
      title = ico('gate') + 'Tap a door'
      break
    case 'spell':
      title = face(spell) + '<strong>' + safe(labels[spell]) + '</strong><small>' + ranges[spell] + ' squares</small>'
      break
    case 'stamp':
      title = cameo(stamp) + '<strong>' + types[stamp][0] + '</strong><small>Place hidden</small>'
      buttons = icon('bestiary', 'skull', 'Change piece')
      break
    case 'unit':
      title = cameo(piece.type) + '<strong>' + label(piece) + '</strong>'
      if (monster(piece))
        buttons =
          icon('hurt', 'minus', 'Lose one hit point') +
          '<em>' +
          piece.hp +
          ' HP</em>' +
          icon('mend', 'plus', 'Restore one hit point')
      else if (piece.type === 6) buttons = b('unlock', ico('chest') + (piece.opened ? 'Close' : 'Open'))
      buttons +=
        b('reveal', ico(piece.visible ? 'eyeoff' : 'eye') + (piece.visible ? 'Hide' : 'Reveal'), 'outline') +
        icon('remove', 'remove', 'Remove piece')
      break
    case 'frame':
      title = ico('frame') + 'Set frame'
      buttons =
        icon('centreParty', 'party', 'Centre on party') +
        b('review', ico('eye') + 'Preview', 'outline') +
        (picking ? b('apply', ico('send') + (held ? 'Queue' : 'Send'), 'send') : '')
      break
  }
  return '<span class="' + mode + '">' + title + '</span>' + buttons + icon('cancel', 'close', 'Exit mode')
}
export function projector({ pending, live, held, picking, online, camera, lead }) {
  const { kind, map: m, fog, grid } = pending,
    follow = kind === 'follow'
  const top = picking ? 'Preview' : held ? 'Frozen' : online ? 'Live' : 'Preview'
  const label = follow ? 'Following ' + heroes[lead] : 'Fixed · ' + pending.x + ', ' + pending.z
  const mode = (id, text) => b(id, text, '', 'aria-pressed="' + (kind === id) + '"')
  const send = picking
    ? '<div class="sendBar">' +
      b('discard', 'Reset', 'outline') +
      b('apply', ico('send') + (held ? 'Queue frame' : 'Send to table'), 'send') +
      '</div>'
    : ''
  const screen = `<div class="easel"><span><i class="dot ${held ? 'held' : online ? 'live' : ''}"></i>${top}</span><span>${maps[m].name}${m && !maps[m].dungeon ? '' : fog ? ' · Fog on' : ' · Fog off'}</span></div>
 <canvas id="preview" width="768" height="432" aria-label="Spectator preview"></canvas>
 <div class="summary"><span id="watching">${label}</span></div>`
  const lens = `<section class="fold">${b('camera', ico('frame') + 'Camera<span class="minor">' + (follow ? 'Follow hero' : 'Fixed frame') + ico('next', camera ? 90 : 0) + '</span>', 'row', 'aria-expanded="' + !!camera + '"')}
 ${
   !camera
     ? ''
     : `<div class="framing pair">${mode('follow', 'Follow hero') + mode('fixed', 'Fixed frame')}</div>
 ${follow ? '' : '<div class="actions">' + b('pick', ico('frame') + 'Choose on map', 'outline full') + '</div><div class="actions">' + b('me', ico('focus') + 'My view', 'outline') + b('party', ico('party') + 'Party', 'outline') + '</div>'}`
 }</section>`
  return (
    screen +
    `<div class="actions castBar">${b('connect', ico('pop') + (online ? 'Show window' : 'Open spectator'), 'send tight') + b('freeze', ico(held ? 'play' : 'pause') + (held ? 'Resume' : 'Freeze'), 'outline tight')}</div>
 <div class="viewOnly">${b('players', 'Play a character' + ico('next'))}</div>
 ${lens}
 <section>${m && !maps[m].dungeon ? '' : flip('fog', 'fog', 'Party fog', fog)}
 ${flip('publicGrid', 'grid', 'Table grid', grid)}</section>
 ${send}`
  )
}
