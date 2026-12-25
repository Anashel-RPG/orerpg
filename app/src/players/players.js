// Per-seat windows. The host keeps all game state and binds input to the
// character picked on the DM screen. No guest chooses a piece by index.
import { fr, localise, t } from '../french.js'
import { limits, across, validCell, maps } from '../../engine/atlas.mjs'
import { cell, centre } from '../../engine/walk.js'
import { doorLine, dist, near } from '../../engine/artmap.js'
import { ico } from '../icons.js'
import css from './players.css'
import bookStyle from '../guide/reader.css'
import { dice } from '../table/dice.js'
import { guide } from '../guide/guide.js'

import { colors, portraits } from '../party/portraits.js'
import { stable, doorCue, nogo } from '../table/door-cue.js'
const cap = (x, lo, hi) => Math.max(lo, Math.min(x, hi))
const pos = (p) => [p.x, p.z]
const snap = (p) => p.map((n) => Math.floor(n) + 0.5)
const liveWindow = (s) => s && !s.win.closed
const gap = (d) => [d.x, d.z, d.x + (d.len || 2) * Math.cos(d.close), d.z + (d.len || 2) * Math.sin(d.close)]
const within = (hero, d) => Math.min(near(hero.x, hero.z, gap(d)), near(hero.x, hero.z, doorLine(d))) <= 1.61
function actionDistance(p, d) {
  const [x, z] = p
  return Math.min(near(x, z, doorLine(d)), dist(x, z, d.x, d.z))
}

export function playerWindows({
  S,
  post,
  walk,
  toggle,
  blocks,
  tx,
  heroes,
  boards,
  published,
  scrollMode,
  lead,
  pump,
  flash,
  refresh,
}) {
  const seats = Array(4).fill(null),
    allowed = Array(4).fill(true)
  const floor = document.createElement('canvas')
  floor.width = 1600
  floor.height = 900
  const ctx = floor.getContext('2d', { alpha: false })
  const map = () => published().map
  const actors = () => boards[map()].team
  const current = (s) => actors()[s.index]
  const enabled = (s) => liveWindow(s) && seats[s.index] === s && allowed[s.index] && s.play && s.map === map()
  const online = (i) => !!liveWindow(seats[i])
  const present = () => seats.some(liveWindow)
  const changed = () => {
    if (typeof refresh === 'function') refresh()
  }
  const active = () => boards[map()].d
  const gates = () => (map() ? active()?.doors || [] : S.doors)
  const available = (s) => enabled(s) && (map() ? !!active() && !active().trip() : !walk.trip())
  let last = -1
  function message(s, text, ms = 1800) {
    s.el.tip.textContent = t(text)
    s.el.tip.hidden = false
    s.until = performance.now() + ms
  }
  function setMode(s, on, hint = true) {
    s.play = !!(on && allowed[s.index])
    s.hover = null
    s.path = null
    s.pointer = null
    s.points.clear()
    const el = s.el
    el.play.disabled = !allowed[s.index]
    el.play.setAttribute('aria-pressed', s.play)
    el.look.setAttribute('aria-pressed', !s.play)
    s.doc.body.classList.toggle('playing', s.play)
    if (hint)
      message(
        s,
        !allowed[s.index]
          ? 'The DM has paused your controls.'
          : s.play
            ? map() && !active()
              ? 'Tap a square to place your hero.'
              : 'Tap a square to walk or a nearby door to use it.'
            : 'Look around freely. Your hero stays put.',
        2500,
      )
    last = -1
  }
  function grant(i) {
    if (i < 0 || i >= 4) return
    allowed[i] = !allowed[i]
    if (online(i)) {
      const s = seats[i]
      setMode(s, false, false)
      message(s, allowed[i] ? 'Choose Play to control ' + heroes[i] + '.' : 'The DM has paused your controls.')
    }
    changed()
  }
  function resetCamera(s) {
    s.follow = true
    s.pan = null
    s.zoom = 1.69
    s.hover = null
    s.path = null
    s.x = current(s).x
    s.z = current(s).z
  }
  function onMapChange(s) {
    s.map = map()
    s.pointer = null
    s.points.clear()
    s.pinch = null
    resetCamera(s)
    message(s, map() ? maps[map()].name + (active() ? '' : ' · Manual placement') : 'Nine Halls · Party visibility')
  }
  function placeCamera(s) {
    const { board } = s.el
    const w = Math.max(1, s.win.innerWidth),
      h = Math.max(1, s.win.innerHeight)
    const ratio = Math.min(2, s.win.devicePixelRatio || 1, 1800 / Math.max(w, h))
    if (board.width !== Math.round(w * ratio) || board.height !== Math.round(h * ratio)) {
      board.width = Math.round(w * ratio)
      board.height = Math.round(h * ratio)
      s.g.setTransform(board.width / w, 0, 0, board.height / h, 0, 0)
    }
    if (s.follow) {
      s.x = current(s).x
      s.z = current(s).z
    }
    s.w = w
    s.h = h
    s.k = Math.max(w / 32, h / 18) * s.zoom
    const dx = w / (2 * s.k),
      dz = h / (2 * s.k)
    s.x = cap(s.x, dx, across(s.map) - dx)
    s.z = cap(s.z, limits(s.map)[0] + dz, limits(s.map)[1] - dz)
  }
  function location(s, x, y) {
    return [s.x + (x - s.w * 0.5) / s.k, s.z + (y - s.h * 0.5) / s.k]
  }
  function screen(s, x, z) {
    return [s.w * 0.5 + (x - s.x) * s.k, s.h * 0.5 + (z - s.z) * s.k]
  }
  function zoom(s, x, y, value, anchor = location(s, x, y)) {
    s.follow = false
    s.zoom = cap(value, 1, 3.4)
    const k = Math.max(s.w / 32, s.h / 18) * s.zoom
    s.x = anchor[0] - (x - s.w * 0.5) / k
    s.z = anchor[1] - (y - s.h * 0.5) / k
    placeCamera(s)
    last = -1
  }
  function reachable(s, i) {
    if (!available(s) || !gates()[i]) return false
    const hero = current(s),
      d = gates()[i]
    if (!within(hero, d)) return false
    if (map()) return active().known(hero.x, hero.z)
    // At least one side of this gate must be in explored space. This also
    // rules out controls for hidden architectural features behind walls.
    const [x, z, u, v] = gap(d),
      known = post.memory()
    const mx = (x + u) / 2,
      mz = (z + v) / 2
    for (let a of [-0.5, 0.5])
      for (let b of [-0.5, 0.5]) {
        const tile = cell(mx + a, mz + b)
        if (known[tile] && dist(hero.x, hero.z, ...centre(tile)) < 1.52) return true
      }
    return false
  }
  function nearest(s) {
    if (!available(s)) return -1
    let index = -1,
      r = Infinity
    gates().forEach((d, i) => {
      if (!reachable(s, i)) return
      const v = actionDistance(pos(current(s)), d)
      if (v < r) {
        index = i
        r = v
      }
    })
    return index
  }
  function useDoor(s, i) {
    if (!enabled(s)) return
    if (!reachable(s, i)) {
      message(s, 'Move closer to the doorway.')
      return
    }
    const d = gates()[i]
    if (!stable(d)) return
    if (!(map() ? active().toggle(i) : toggle(i))) message(s, 'Clear the doorway first.')
    else {
      lead(s.map, s.index)
      message(s, d.unlatched ? 'Opening door' : 'Closing door', 800)
      s.hover = null
      last = -1
    }
  }
  // The same answer a tap would give, asked while the pointer is over the square.
  function canGo(s, x, z) {
    const hero = current(s),
      id = cell(x, z),
      d = map() && active()
    if (
      !validCell(s.map, x, z) ||
      blocks(s.map, x, z) ||
      actors().some((o, i) => i !== s.index && dist(x, z, o.x, o.z) < 0.65)
    )
      return false
    if (map() && !d) return true
    const key = [
      s.map,
      x,
      z,
      Math.floor(hero.x),
      Math.floor(hero.z),
      gates().map((d) => [+d.unlatched, +stable(d)]),
      d ? d.revision() : post.version(),
    ].join()
    if (s.asked !== key) {
      s.asked = key
      if (d) s.answer = d.known(x, z) && !!d.path(d.id(hero.x, hero.z), d.id(x, z), true)
      else {
        const was = S.fog
        S.fog = true
        try {
          const route = id >= 0 && post.memory()[id] ? walk.plan(s.index, id) : null
          s.answer = !!route && !route.some((n) => blocks(0, ...centre(n)))
        } finally {
          S.fog = was
        }
      }
    }
    return s.answer
  }
  function walkTo(s, p) {
    if (!enabled(s)) return
    const [x, z] = snap(p),
      id = cell(x, z),
      hero = current(s)
    if (dist(x, z, hero.x, hero.z) < 0.2) {
      resetCamera(s)
      return
    }
    if (actors().some((o, i) => i !== s.index && dist(x, z, o.x, o.z) < 0.65)) {
      message(s, 'That square is occupied.')
      return
    }
    if (map()) {
      if (!validCell(s.map, x, z)) return
      if (blocks(s.map, x, z)) {
        message(s, 'Choose another square.')
        return
      }
      if (active()) {
        if (!active().known(x, z)) {
          message(s, 'Choose an explored square.')
          return
        }
        if (!active().go(s.index, x, z, false, true)) {
          message(s, 'No clear path · check the doors')
          return
        }
      } else {
        hero.x = x
        hero.z = z
      }
      lead(s.map, s.index)
      s.follow = true
      last = -1
      return
    }
    if (walk.trip()) {
      message(s, 'Wait for this move to finish.')
      return
    }
    if (gates().some((d) => !stable(d))) {
      message(s, 'Wait for the door to finish swinging.')
      return
    }
    post.track()
    if (id < 0 || !post.memory()[id]) {
      message(s, 'Choose an explored square.')
      return
    }
    // The DM can plan anywhere. Scope the party mask to this synchronous
    // path request and restore the original state even when planning fails.
    const was = S.fog
    S.fog = true
    try {
      const route = walk.plan(s.index, id)
      if (!route || route.some((n) => blocks(0, ...centre(n))) || !walk.go(s.index, id)) {
        message(s, 'No clear route to that square.')
        return
      }
      lead(s.map, s.index)
      s.path = route
      s.hover = null
      s.follow = true
      s.el.tip.hidden = true
      last = -1
    } finally {
      S.fog = was
    }
  }
  function atDoor(s, p) {
    if (!available(s)) return -1
    const r = cap(21 / s.k, 0.32, 0.68)
    return gates().findIndex((d, j) => actionDistance(p, d) < r && reachable(s, j))
  }
  function tap(s, p) {
    if (!enabled(s)) return
    if (!map() || active()) {
      const r = cap(21 / s.k, 0.32, 0.68)
      const i = atDoor(s, p)
      if (i >= 0) {
        useDoor(s, i)
        return
      }
      const distant = gates().find((d) => actionDistance(p, d) < r)
      if (distant) {
        if (map()) {
          if (active().known(...p)) message(s, 'Move closer to the doorway.')
          return
        }
        const [x, z, u, v] = gap(distant),
          known = post.memory()
        for (const a of [-0.5, 0.5])
          for (const b of [-0.5, 0.5]) {
            if (known[cell((x + u) / 2 + a, (z + v) / 2 + b)]) {
              message(s, 'Move closer to the doorway.')
              return
            }
          }
      }
    }
    walkTo(s, p)
  }
  function gesture(s) {
    const [a, b] = [...s.points.values()]
    return [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, Math.max(1, dist(...a, ...b))]
  }
  function bind(s) {
    const { board, me, look, play, operate } = s.el
    me.onclick = () => {
      resetCamera(s)
      placeCamera(s)
      last = -1
    }
    look.onclick = () => setMode(s, false)
    play.onclick = () => setMode(s, true)
    operate.onclick = () => useDoor(s, s.door)
    board.oncontextmenu = (e) => e.preventDefault()
    board.onpointerdown = (e) => {
      if (e.button !== 0) return
      board.setPointerCapture(e.pointerId)
      s.hover = null
      s.points.set(e.pointerId, [e.clientX, e.clientY])
      if (s.points.size === 1) s.pointer = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x: s.x, z: s.z, pan: false }
      else {
        s.pointer = null
        const [x, y, d] = gesture(s)
        s.pinch = { d, zoom: s.zoom, anchor: location(s, x, y) }
      }
    }
    board.onpointermove = (e) => {
      if (!s.points.has(e.pointerId)) {
        if (e.pointerType === 'mouse' && enabled(s)) s.hover = [e.clientX, e.clientY]
        return
      }
      s.points.set(e.pointerId, [e.clientX, e.clientY])
      if (s.points.size > 1 && s.pinch) {
        const [x, y, d] = gesture(s)
        zoom(s, x, y, (s.pinch.zoom * d) / s.pinch.d, s.pinch.anchor)
        return
      }
      const p = s.pointer
      if (!p || p.id !== e.pointerId) return
      const dx = e.clientX - p.sx,
        dy = e.clientY - p.sy
      if (p.pan || Math.hypot(dx, dy) > 7) {
        p.pan = true
        s.follow = false
        s.x = p.x - dx / s.k
        s.z = p.z - dy / s.k
        placeCamera(s)
        last = -1
      }
    }
    board.onpointerup =
      board.onpointercancel =
      board.onlostpointercapture =
        (e) => {
          if (!s.points.delete(e.pointerId)) return
          if (e.pointerType === 'mouse' && e.type === 'pointerup' && enabled(s)) s.hover = [e.clientX, e.clientY]
          const p = s.pointer
          s.pointer = null
          if (s.points.size < 2) s.pinch = null
          if (
            p &&
            !p.pan &&
            p.id === e.pointerId &&
            e.type === 'pointerup' &&
            Math.hypot(p.sx - e.clientX, p.sy - e.clientY) < 8
          )
            tap(s, location(s, e.clientX, e.clientY))
        }
    board.onpointerleave = () => (s.hover = null)
    board.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault()
        s.hover = null
        if (!e.ctrlKey && !e.metaKey && !scrollMode()) {
          const f = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? s.h : 1
          s.follow = false
          s.x += (e.deltaX * f) / s.k
          s.z += (e.deltaY * f) / s.k
          placeCamera(s)
          last = -1
          return
        }
        zoom(s, e.clientX, e.clientY, s.zoom * Math.exp(-cap(e.deltaY, -160, 160) * (e.ctrlKey ? 0.009 : 0.0024)))
      },
      { passive: false },
    )
    s.win.addEventListener('resize', () => {
      placeCamera(s)
      last = -1
    })
    s.win.addEventListener('keydown', (e) => {
      if (s.doc.querySelector('dialog[open]')) return
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
      if (e.key === 'Escape') setMode(s, false)
      if (e.key === 'Home') me.click()
      if (e.key.toLowerCase() === 'e' && s.door >= 0) useDoor(s, s.door)
    })
  }

  function drawControls(s) {
    const g = s.g,
      k = s.k,
      el = s.el,
      act = enabled(s)
    if (performance.now() > s.until) el.tip.hidden = true
    const state = t(allowed[s.index] ? (s.follow ? 'Following' : 'Find hero') : 'DM paused')
    if (el.state.textContent !== state) el.state.textContent = state
    let door = nearest(s),
      d = gates()[door]
    const key = [door, d?.unlatched, d && stable(d)].join()
    if (s.key !== key) {
      s.key = key
      s.door = door
      el.operate.hidden = door < 0
      s.doc.body.classList.toggle('near', door >= 0)
      if (d) {
        el.operate.disabled = !stable(d)
        el.operate.innerHTML = ico('gate') + t(stable(d) ? (d.unlatched ? 'Close door' : 'Open door') : 'Swinging…')
      }
    }
    g.save()
    if (act && d) {
      const [x, z, u, v] = doorLine(d),
        a = screen(s, x, z),
        b = screen(s, u, v)
      g.lineCap = 'round'
      g.lineWidth = Math.max(2, k * 0.046)
      g.shadowColor = '#ffb25c'
      g.shadowBlur = 9
      g.strokeStyle = '#ffe096ab'
      g.beginPath()
      g.moveTo(...a)
      g.lineTo(...b)
      g.stroke()
      g.shadowBlur = 0
    }
    const point = act && s.hover && !s.pointer && !s.pinch && !walk.trip() ? location(s, ...s.hover) : null
    const over = point ? atDoor(s, point) : -1
    let refused = false
    if (point && over < 0) {
      const [x, z] = snap(point),
        [a, b] = screen(s, x - 0.5, z - 0.5)
      if (!canGo(s, x, z)) {
        refused = true
        nogo(g, a + k / 2, b + k / 2, k)
      } else {
        g.fillStyle = '#a4fff01b'
        g.fillRect(a, b, k, k)
        g.strokeStyle = '#edda9ca9'
        g.lineWidth = 1.6
        g.strokeRect(a, b, k, k)
      }
    }
    el.board.classList.toggle('nogo', refused)
    const trip = map() ? null : walk.trip()
    if (act && trip && s.path === trip.path && trip.m === current(s)) {
      g.strokeStyle = '#ffdda2'
      g.lineWidth = Math.max(2, k * 0.05)
      g.setLineDash([k * 0.083, k * 0.124])
      g.lineCap = 'round'
      g.beginPath()
      g.moveTo(...screen(s, ...pos(trip.m)))
      for (const id of trip.path.slice(trip.k)) g.lineTo(...screen(s, ...centre(id)))
      g.stroke()
      g.setLineDash([])
      const [x, y] = screen(s, ...centre(trip.path.at(-1)))
      g.fillStyle = '#ffdd921f'
      g.fillRect(x - k / 2, y - k / 2, k, k)
      g.lineWidth = 1.5
      g.strokeRect(x - k / 2, y - k / 2, k, k)
    }
    g.restore()
    portraits(g, tx.medallions.image, actors(), s.index, s, S.t)
    doorCue(g, s.hover, gates()[over], (x, z) => screen(s, x, z))
  }
  function draw(now, dt, broadcast, drawFrame) {
    const windows = seats.filter(liveWindow)
    if (!windows.length || (last >= 0 && now - last < 31)) return
    last = now
    const frames = []
    for (const s of windows) {
      if (s.map !== map()) onMapChange(s)
      if (s.doc.hidden) continue
      placeCamera(s)
      const dx = s.w / (2 * s.k),
        dz = s.h / (2 * s.k)
      const l = s.x - dx,
        r = s.x + dx,
        t = s.z - dz,
        b = s.z + dz
      let frame = frames.find(
        (f) => Math.max(f.r, r) - Math.min(f.l, l) <= 32.0001 && Math.max(f.b, b) - Math.min(f.t, t) <= 18.0001,
      )
      if (!frame) {
        frame = { l, r, t, b, map: s.map, fog: true, grid: false, bare: true, views: [] }
        frames.push(frame)
      }
      frame.l = Math.min(frame.l, l)
      frame.r = Math.max(frame.r, r)
      frame.t = Math.min(frame.t, t)
      frame.b = Math.max(frame.b, b)
      frame.views.push(s)
    }
    for (const f of frames) {
      // Render a fogged floor. Never sample the private canvas or a draft
      // projector frame. Party members in the same area share this pass.
      f.x = (f.l + f.r) / 2
      f.z = (f.t + f.b) / 2
      f.zoom = Math.min(32 / (f.r - f.l), 18 / (f.b - f.t))
      broadcast(ctx, f, dt, drawFrame)
      for (const s of f.views) {
        const { g, k, w, h } = s
        g.drawImage(
          floor,
          w / 2 + (f.x - 16 / f.zoom - s.x) * k,
          h / 2 + (f.z - 9 / f.zoom - s.z) * k,
          (32 * k) / f.zoom,
          (18 * k) / f.zoom,
        )
        drawControls(s)
      }
    }
  }
  function open(i) {
    if (online(i)) {
      seats[i].win.focus()
      return
    }
    const first = !present()
    const win = window.open('', '_blank', 'popup=yes,width=1080,height=760')
    if (!win) {
      flash('Allow a new window for the player.')
      return
    }
    const doc = win.document
    doc.title = 'OreRPG · ' + heroes[i]
    const meta = doc.createElement('meta')
    meta.name = 'viewport'
    meta.content = 'width=device-width,initial-scale=1,viewport-fit=cover'
    doc.head.append(meta)
    const style = doc.createElement('style')
    style.textContent = css + '\n' + bookStyle + '\n' + SKIN
    doc.head.append(style)
    doc.body.style.setProperty('--atlas', 'url(' + ART.medallions + ')')
    doc.body.style.setProperty('--slot', (100 * i) / 3 + '%')
    doc.body.style.setProperty('--tint', colors[i])
    doc.body.innerHTML = `<canvas id="board" aria-label="${heroes[i]}’s map. Drag to look around and pinch to zoom."></canvas>
   <button id="me" class="frame" aria-label="Find ${heroes[i]}"><i></i><span><strong>${heroes[i]}</strong><small id="state">Following</small></span>${ico('focus')}</button>
   <div id="mode" class="frame" role="group" aria-label="Control mode"><button id="look">${ico('eye')}Look</button><button id="play">${ico('party')}Play</button></div>
   <button id="expand" class="frame" aria-label="Full screen" title="Full screen" aria-pressed="false">${ico('full')}</button>
   <button id="rollPlayer" class="frame" aria-label="Dice tray" title="Dice tray">${ico('dice')}</button>
   <button id="readPlayer" class="frame" aria-label="Player book" title="Player book">${ico('book')}</button><dialog id="reader" aria-label="Player book"></dialog>
   <button id="operate" class="frame" hidden></button><div id="tip" class="frame" role="status" hidden></div>`
    doc.documentElement.lang = fr ? 'fr' : 'en'
    localise(doc.body)
    doc.getElementById('rollPlayer').onclick = dice(doc)
    const manual = guide(doc.getElementById('reader'), true)
    doc.getElementById('readPlayer').onclick = () => manual.open()
    const expand = doc.getElementById('expand')
    let localView = false
    function updateView() {
      const wide = !!(doc.fullscreenElement || doc.webkitFullscreenElement || localView)
      expand.setAttribute('aria-pressed', String(wide))
      const text = t(wide ? 'Exit full screen' : 'Full screen')
      expand.title = text
      expand.setAttribute('aria-label', text)
      expand.innerHTML = wide
        ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6"/></svg>'
        : ico('full')
      doc.body.classList.toggle('mapOnly', localView)
    }
    doc.addEventListener('fullscreenchange', updateView)
    doc.addEventListener('webkitfullscreenchange', updateView)
    doc.addEventListener('keydown', (e) => {
      if (localView && e.key === 'Escape') {
        localView = false
        updateView()
        e.stopPropagation()
      }
    })
    expand.onclick = async () => {
      const root = doc.documentElement,
        open = root.requestFullscreen || root.webkitRequestFullscreen
      if (localView) {
        localView = false
        updateView()
        return
      }
      if (doc.fullscreenElement || doc.webkitFullscreenElement) {
        try {
          await (doc.exitFullscreen || doc.webkitExitFullscreen).call(doc)
        } catch {}
      } else if (open && (doc.fullscreenEnabled || doc.webkitFullscreenEnabled)) {
        try {
          await open.call(root)
        } catch {
          localView = true
        }
      } else localView = true
      updateView()
    }
    win.opener = null
    const el = Object.fromEntries(
      ['board', 'me', 'state', 'look', 'play', 'operate', 'tip'].map((k) => [k, doc.getElementById(k)]),
    )
    const s = (seats[i] = {
      win,
      doc,
      el,
      g: el.board.getContext('2d', { alpha: false }),
      index: i,
      map: map(),
      points: new Map(),
      door: -1,
      until: 0,
    })
    resetCamera(s)
    placeCamera(s)
    bind(s)
    setMode(s, allowed[i])
    if (first && allowed[i]) lead(s.map, i)
    changed()
    function tick() {
      if (!liveWindow(s) || seats[i] !== s) return
      if (document.hidden && !doc.hidden && windowsFirst() === s) pump()
      win.requestAnimationFrame(tick)
    }
    win.requestAnimationFrame(tick)
  }
  // The party changed: a window already open takes the name and the face of its place.
  function rename() {
    seats.forEach((s, i) => {
      if (!liveWindow(s)) return
      s.doc.title = 'OreRPG · ' + heroes[i]
      s.doc.body.style.setProperty('--atlas', 'url(' + ART.medallions + ')')
      s.el.me.querySelector('strong').textContent = heroes[i]
      s.el.me.setAttribute('aria-label', t('Find ' + heroes[i]))
    })
    last = -1
  }
  function windowsFirst() {
    return seats.find((q) => liveWindow(q) && !q.doc.hidden)
  }
  function tidy() {
    let closed = false
    for (let i = 0; i < 4; i++)
      if (seats[i] && !online(i)) {
        seats[i] = null
        closed = true
      }
    if (closed) changed()
  }
  function page() {
    return `<section class="seatList">${heroes
      .map(
        (h, i) => `<div class="oneSeat">
     <button class="launch" data-do="seat${i}" aria-label="${online(i) ? 'Find' : 'Open'} ${h}"><i class="portrait" style="--n:${i}"></i><span>${h}<small>${online(i) ? 'Window open' : 'Open window'} ${ico('pop')}</small></span></button>
     <button data-do="grant${i}" class="permission" aria-label="Allow ${h} to play" aria-pressed="${allowed[i]}">${allowed[i] ? 'Can play' : 'Look only'}<i class="switch"></i></button>
    </div>`,
      )
      .join('')}</section>`
  }
  function debug() {
    return seats.map((s) =>
      liveWindow(s)
        ? { i: s.index, play: enabled(s), map: s.map, door: s.door, x: s.x, z: s.z, k: s.k, w: s.w, h: s.h }
        : null,
    )
  }
  window.addEventListener('pagehide', () =>
    seats.forEach((s) => {
      if (liveWindow(s)) s.win.close()
    }),
  )
  return { rename, open, grant, draw, tidy, present, page, debug, windowsFirst }
}
