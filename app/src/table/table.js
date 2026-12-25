import { localise, t, fr } from '../french.js'
import { party as partyEditor } from '../party/party.js'
import { maker } from '../maps/maker.js'
import { atlas, b, dock, controlsPage, placePage, heroes, icon, actionBar, projector } from './panels.js'
import { maps, across, limits as bounds, frame as reference, validCell } from '../../engine/atlas.mjs'
import { encounter, types, monster, label } from '../../engine/encounter.mjs'
import { effectsPage, setEffects } from './effects.js'
import { ranges } from '../../engine/casting.mjs'
import { palette, drawPiece } from './figures.js'
import { navigation } from './navigation.js'
import { collection, records, indexOfMap } from '../maps/collection.js'
import { dice } from './dice.js'
import { guide } from '../guide/guide.js'
import { cell, centre } from '../../engine/walk.js'
import { doorLine, near, dist, seal, sun, pit } from '../../engine/artmap.js'
import { ico } from '../icons.js'
import { playerWindows } from '../players/players.js'
import { chamber } from '../scenes/chambers.js'
import { yardScene } from '../scenes/yard.js'
import { portraits } from '../party/portraits.js'
import { spectator } from './spectator.js'
import { doorCue, stable, nogo } from './door-cue.js'
const $ = (id) => document.getElementById(id),
  tau = Math.PI * 2
const clamp = (n, a, b) => Math.max(a, Math.min(n, b))
const pt = (o) => [o.x, o.z]
const same = (a, b) =>
  a.map === b.map &&
  a.kind === b.kind &&
  a.fog === b.fog &&
  a.grid === b.grid &&
  (a.kind === 'follow' || (a.x === b.x && a.z === b.z))
function bitmap(w, h) {
  const e = document.createElement('canvas')
  e.width = w
  e.height = h
  return e
}
export function controls({ repaint, canvas, tx, S, A, cast, check, awaken, toggle, rune, post, pump }) {
  document.documentElement.lang = fr ? 'fr' : 'en'
  if (fr) {
    document.title = 'OreRPG · Maître de jeu'
    $('glass').setAttribute(
      'aria-label',
      'Carte du maître de jeu. Glissez pour explorer. Touchez un pion ou une porte pour agir.',
    )
    localise($('drawer'), $('reader'))
  }
  const doc = document,
    stage = $('glass'),
    ctx = stage.getContext('2d'),
    sheet = $('drawer'),
    body = $('inside')
  const data = encounter(),
    walk = navigation(S, post, data.items),
    boards = maps.map((_, m) => (m ? yardScene(m) : { team: S.pieces }))
  const tiles = new Image()
  tiles.src = EXTRA.tokens
  const props = doc.body.style
  // Keep large textures out of CSS variables. On some engines a long data
  // URL invalidates the entire property, leaving the ribbon tile blank.
  function url(source) {
    if (!source.startsWith('data:')) return 'url("' + source + '")'
    const data = atob(source.split(',')[1]),
      a = new Uint8Array(data.length)
    for (let i = 0; i < data.length; i++) a[i] = data.charCodeAt(i)
    return 'url(' + URL.createObjectURL(new Blob([a], { type: 'image/jpeg' })) + ')'
  }
  props.setProperty('--portraits', 'url(' + ART.medallions + ')')
  props.setProperty('--faces', 'url(' + ART.medallions + ')')
  props.setProperty('--bestiary', 'url(' + EXTRA.tokens + ')')
  for (const key of ['rime', 'vesper', 'atlas', 'crown', 'grove', 'crucible'])
    props.setProperty('--art-' + key, url(EXTRA[key] || ART[key]))
  const reader = guide($('reader')),
    openDice = dice(doc)
  S.guard = data.warden
  S.occupants = () => data.items(0)
  let piece,
    stamp = -1,
    category = 0,
    ribbon = '',
    scrollZoom = false,
    aimCells = []
  const free = (x, z, o) =>
    validCell(map, x, z) &&
    (!boards[map].d || (boards[map].d.free(x, z) && !boards[map].d.trip())) &&
    !data.at(map, x, z, o) &&
    !party().some((p) => dist(x, z, p.x, p.z) < 0.74) &&
    (map || (!walk.trip() && walk.free(x, z) && S.doors.every(stable)))
  const blocks = (m, x, z) => !!data.at(m, x, z)
  const controller = $('controls'),
    left = $('left'),
    right = $('right'),
    commands = $('commands')
  const trail = doc.createElement('button')
  trail.hidden = true
  trail.id = 'trail'
  trail.dataset.do = 'regroup'
  trail.title = t('Find party')
  trail.setAttribute('aria-label', trail.title)
  trail.innerHTML = ico('next') + [0, 1, 2, 3].map((i) => '<i class="portrait" style="--n:' + i + '"></i>').join('')
  controller.append(trail)
  const saved = { map: 0, x: 16, z: 9, fog: true, grid: false, kind: 'follow' }
  const director = spectator(S, boards)
  let pointer = null
  let live = { ...saved },
    pending = { ...live },
    map = 0,
    drawer = '',
    mode = '',
    held = false,
    win = null,
    screen = null
  let revision = 0,
    lastProjection = -1,
    previewTime = -1,
    dirty = true,
    noticeTimer,
    dragging,
    hover,
    pinch,
    slideOut
  let prevCam = null,
    spell = -1,
    cameraOpen = true,
    lastReach = []
  const contacts = new Map()
  const output = bitmap(1920, 1080),
    publicCtx = output.getContext('2d', { alpha: false })
  const side = () => (map ? boards[map] : S)
  const slope = () => (!map || boards[map].leans ? Math.tan((S.lean * Math.PI) / 180) : 0)
  const party = () => boards[map].team
  const players = playerWindows({
    S,
    post,
    walk,
    toggle,
    blocks,
    tx,
    heroes,
    boards,
    scrollMode: () => scrollZoom,
    pump,
    flash,
    lead: director.lead,
    published: () => live,
    refresh: () => {
      if (drawer === 'players') refresh()
    },
  })
  const editor = partyEditor({
    tx,
    repaint,
    flash,
    changed(source) {
      ART.medallions = source
      props.setProperty('--portraits', 'url(' + source + ')')
      players.rename()
      dirty = true
      refresh()
    },
    moved(i, j) {
      // Both keep their square: the picture changes places, the pieces on the map do not jump.
      if (walk.trip() || boards.some((o) => o.d?.trip())) return false
      for (const o of boards) {
        const a = o.team[i],
          c = o.team[j]
        ;[a.x, a.z, c.x, c.z] = [c.x, c.z, a.x, a.z]
      }
      return true
    },
  })
  const connected = () => !!(win && !win.closed && screen)
  const width = () => innerWidth,
    height = () => innerHeight
  const base = () => Math.max(width() / 32, height() / 18)
  const scale = () => base() * S.zoom
  const pixel = (x, z) => [width() / 2 + (x - S.focus[0]) * scale(), height() / 2 + (z - S.focus[1]) * scale()]
  const world = (x, y) => [S.focus[0] + (x - width() / 2) / scale(), S.focus[1] + (y - height() / 2) / scale()]
  const home = () => [...S.focus, S.zoom]
  const range = () => [0.2, 2.65]
  function camera(x, z, zoom = S.zoom) {
    const [lo, hi] = bounds(map)
    S.zoom = clamp(zoom, ...range(map))
    const halfX = Math.min(across(map) / 2, width() / scale() / 2),
      halfZ = Math.min((hi - lo) / 2, height() / scale() / 2)
    S.focus = [clamp(x, halfX, across(map) - halfX), clamp(z, lo + halfZ, hi - halfZ)]
  }
  function changeZoom(x, y, target, anchor = world(x, y)) {
    const k = clamp(target, ...range(map))
    camera(anchor[0] - (x - width() / 2) / (base() * k), anchor[1] - (y - height() / 2) / (base() * k), k)
  }
  function whole() {
    const [lo, hi] = bounds(map)
    camera(across(map) / 2, (lo + hi) / 2, (Math.min(width() / across(map), height() / (hi - lo)) / base()) * 0.976)
  }
  // Four ways to see the table: the party, what is around it, a wide view, the whole map.
  const wholeZoom = () => {
    const [lo, hi] = bounds(map)
    return (Math.min(width() / across(map), height() / (hi - lo)) / base()) * 0.976
  }
  function gathered() {
    const xs = party().map((p) => p.x),
      zs = party().map((p) => p.z)
    const a = Math.min(...xs),
      b = Math.min(...zs),
      c = Math.max(...xs),
      d = Math.max(...zs)
    return [
      (a + c) / 2,
      (b + d) / 2,
      Math.min(1.8, width() / (base() * (c - a + 5)), height() / (base() * (d - b + 5))),
    ]
  }
  const levels = () => {
    const near = gathered()[2],
      far = Math.min(near, wholeZoom())
    return { find: near, near: near * (far / near) ** (1 / 3), wide: near * (far / near) ** (2 / 3), full: far }
  }
  function visit(i) {
    const [, x, z, zoom] = maps[map].areas[i]
    ribbon = ''
    dismiss()
    cancel()
    camera(x, z, zoom)
  }
  function shelf(page) {
    if (mode) cancel()
    const old = ribbon
    dismiss()
    ribbon = old === page ? '' : page
    strips()
  }
  const making = maker({ flash, ready: (r) => library.keep(r) })
  const library = collection({
    current: () => map,
    choose: switchMap,
    flash,
    draw: making.receive,
    refresh: () => {
      if (ribbon) strips()
    },
    add(p) {
      const m = maps.length
      if (p.living) EXTRA.sheets[p.id] = p.living
      p.image = 'community' + m
      maps.push(p)
      props.setProperty('--art-' + p.image, 'url(' + p.source + ')')
      data.addBoard()
      const board = yardScene(m)
      boards.push(p.dungeon ? chamber(p, p.bitmap, board, (x, z) => !!data.at(m, x, z), A.cue) : board)
      director.lead(m, 0)
      return m
    },
  })
  function switchMap(m, fromAtlas = false) {
    ribbon = ''
    dismiss()
    cancel()
    boards[map].last = home()
    map = m
    const bookmark = boards[m].last
    const crew = boards[m].team,
      initial =
        EXTRA.sheets[maps[m].dungeon]?.start ||
        maps[m].start ||
        (maps[m].dungeon ? [crew[0].x + 1, crew[0].z + 1] : null)
    // Zoom belongs to this display. Keep its world-space square size while changing sheets.
    if (bookmark) camera(bookmark[0], bookmark[1], S.zoom)
    else if (initial) camera(...initial, S.zoom)
    else if (fromAtlas && across(m) > 32) {
      const active = boards[m].team[boards[m].hero]
      camera(active.x + 4, active.z + 1, 0.94)
    } else whole()
    if (fromAtlas) strips()
    else shelf('areas')
  }
  function locate(hero) {
    camera(...pt(party()[hero]), Math.max(0.98, S.zoom))
  }
  function flash(msg) {
    clearTimeout(noticeTimer)
    let note = $('notice')
    note.textContent = t(msg)
    note.hidden = false
    noticeTimer = setTimeout(() => (note.hidden = true), 2450)
  }
  function strips() {
    left.hidden = !!drawer || mode === 'frame'
    right.hidden = !!drawer || mode === 'frame'
    $('dock').hidden = !!drawer || !!mode
    $('dock').innerHTML = dock(scrollZoom, ribbon)
    $('ribbon').hidden = !ribbon || !!mode || !!drawer
    $('ribbon').innerHTML = ribbon ? atlas(ribbon, map, ...S.focus) : ''
    $('tiptext').hidden = true
    left.innerHTML =
      b('tools', ico('tools') + 'Tools', '', 'aria-label="Tools" aria-expanded="false"') +
      '<i></i>' +
      icon('sound', S.sound ? 'sound' : 'mute', S.sound ? 'Mute sound' : 'Enable sound')
    right.innerHTML = b(
      'table',
      ico('table') +
        (held ? 'Frozen' : 'Table') +
        '<span class="dot ' +
        (held ? 'held' : connected() ? 'live' : '') +
        '"></span>',
      '',
      'aria-label="Table controls"',
    )

    localise(left, right, $('dock'), $('ribbon'))
    making.mount($('dock'))
    const rail = $('ribbon').querySelector('.rail')
    if (rail) {
      rail.querySelector('[aria-pressed=true]')?.scrollIntoView({ inline: 'center', block: 'nearest' })
      rail.onscroll = () => rail.classList.toggle('more', rail.scrollWidth - rail.clientWidth - rail.scrollLeft > 4)
      rail.onscroll()
    }
  }
  function bar() {
    strips()
    doc.body.classList.toggle('aim', !!mode)
    commands.hidden = !mode
    if (!mode) {
      commands.innerHTML = ''
      return
    }
    commands.innerHTML = actionBar(mode, {
      i: side().hero,
      spell,
      stamp,
      piece,
      held,
      picking: !same(live, pending),
    })
    localise(commands)
  }
  function cancel(restore = true) {
    if (prevCam && restore) camera(...prevCam)
    prevCam = null
    dragging = null
    hover = null
    mode = ''
    bar()
  }
  function dismiss() {
    drawer = ''
    ribbon = ''
    sheet.hidden = true
    sheet.className = ''
    strips()
  }
  function tablePage() {
    return projector({
      pending,
      live,
      held,
      picking: !same(live, pending),
      online: connected(),
      camera: cameraOpen,
      lead: director.leader(pending.map),
    })
  }
  function show(page, retain = false) {
    if (page === 'camera') {
      cameraOpen = true
      page = 'table'
    }
    ribbon = ''
    const changing = page !== drawer
    if (!retain) {
      $('notice').hidden = true
      if (mode) cancel()
      if (page === 'table' && drawer !== 'camera' && drawer !== 'table') {
        pending = { ...live }
        if (live.map !== map) Object.assign(pending, reference(map, ...S.focus))
      }
    }
    const scroll = retain && !changing ? body.scrollTop : 0
    drawer = page
    sheet.hidden = false
    const rightPanel = ['table', 'players', 'camera'].includes(page)
    sheet.className = rightPanel ? 'east' : 'west'
    const tabs = rightPanel && page !== 'camera',
      tools = page === 'tools' || page === 'place'
    $('heading').className = tabs ? 'tabs' : tools ? 'words' : ''
    if (tabs)
      $('heading').innerHTML =
        b('table', ico('table') + 'Projector', '', 'aria-pressed="' + (page === 'table') + '"') +
        b('players', ico('party') + 'Players', '', 'aria-pressed="' + (page === 'players') + '"')
    else if (tools)
      $('heading').innerHTML =
        b('tools', fr ? 'Partie' : 'Party', '', 'aria-pressed="' + (page === 'tools') + '"') +
        b('place', 'Map', '', 'aria-pressed="' + (page === 'place') + '"')
    else
      $('heading').textContent =
        page === 'camera'
          ? 'Camera'
          : page === 'bestiary'
            ? 'Encounters'
            : page === 'effects'
              ? 'Animations'
              : 'Toolbox'
    $('back').hidden = !['camera', 'bestiary', 'effects'].includes(page)
    $('back').dataset.do = page === 'camera' ? 'table' : 'tools'
    body.innerHTML =
      page === 'effects'
        ? effectsPage()
        : page === 'tools'
          ? controlsPage(map, side(), data.items(map))
          : page === 'place'
            ? placePage(map, side(), S)
            : page === 'bestiary'
              ? palette(data.items(map), category, data.canUndo(map))
              : page === 'players'
                ? players.page()
                : tablePage()
    if (page === 'table' || page === 'camera') {
      dirty = true
      previewTime = -1
    }
    $('foot').hidden = page !== 'tools'
    if (page === 'tools') $('foot').innerHTML = b('editParty', ico('party') + 'Edit the party', 'outline full')
    localise(sheet)
    body.scrollTop = scroll
    strips()
  }
  function refresh() {
    if (drawer) show(drawer, true)
    else bar()
  }
  function action(next) {
    $('notice').hidden = true
    if (mode) cancel()
    dismiss()
    mode = next
    bar()
  }
  function previewAt(x, z) {
    const before = same(live, pending)
    pending.kind = 'fixed'
    Object.assign(pending, reference(map, x, z))
    dirty = true
    if (mode === 'frame' && before !== same(live, pending)) bar()
  }
  function aim() {
    action('frame')
    prevCam = home()
    if (pending.map !== map) previewAt(...S.focus)
    else if (pending.kind === 'follow') previewAt(...pt(party()[director.leader(map)]))
    fitFrame()
    bar()
  }
  function fitFrame() {
    const [lo, hi] = bounds(map),
      k = Math.max(0.1, Math.min((width() - 36) / across(map), (height() - 134) / (hi - lo)))
    S.zoom = k / base()
    S.focus = [across(map) / 2, (lo + hi) / 2 + 38 / k]
  }
  function apply() {
    if (same(live, pending)) return
    live = { ...pending }
    revision++
    dirty = true
    dismiss()
    cancel()
    flash(
      held
        ? 'Frame queued · Resume when ready'
        : connected()
          ? 'Sent to table'
          : 'Frame set · Open the public window in Table',
    )
  }
  function popup() {
    if (connected()) {
      win.focus()
      return
    }
    win = window.open('', '_blank', 'popup=yes,width=1280,height=720')
    if (!win) {
      flash('Allow a new window to project the table')
      return
    }
    const d = win.document
    d.documentElement.lang = fr ? 'fr' : 'en'
    d.title = fr ? 'OreRPG · Écran public' : 'OreRPG · Spectator'
    d.body.style.cssText = 'margin:0;background:#000;display:grid;place-items:center;height:100dvh;overflow:hidden'
    const c = d.createElement('canvas')
    c.width = output.width
    c.height = output.height
    c.style.cssText = 'display:block;width:100vw;height:100dvh;object-fit:contain;touch-action:none'
    c.setAttribute(
      'aria-label',
      fr
        ? 'Écran public. Ouvrez Joueurs sur la console du MJ pour jouer.'
        : 'Public view, watch only. Open Players on the DM screen to play.',
    )
    c.ondblclick = () => {
      if (d.fullscreenElement) d.exitFullscreen?.()
      else c.requestFullscreen?.().catch(() => {})
    }
    d.body.append(c)
    win.opener = null
    screen = c.getContext('2d', { alpha: false })
    // Only a frozen display can reuse the old bitmap. Otherwise wait for the
    // newly rendered public view so a previous reveal never flashes on open.
    if (held) present()
    // Keep the public view running if its source tab becomes hidden.
    const child = win
    function playerFrame() {
      if (win !== child || child.closed) return
      if (document.hidden && !d.hidden && !held && !players.windowsFirst()) pump()
      child.requestAnimationFrame(playerFrame)
    }
    child.requestAnimationFrame(playerFrame)
    lastProjection = -1
    dirty = true
    refresh()
  }
  function reveal(o) {
    o.visible = !o.visible
    dirty = true
    refresh()
    flash(label(o) + (o.visible ? ' revealed' : ' hidden'))
  }
  function select(o, focus = false) {
    piece = o
    if (focus) camera(...pt(o), Math.max(S.zoom, 1.3))
    action('unit')
  }
  const testSpell = (i, h, x, z) => (map ? side().aim(i, h, x, z) : check(i, h, x, z))
  function targetSpell(i) {
    if (map && !side().d) return
    if (map ? side().d.trip() : walk.trip()) {
      flash('Wait for the move to finish')
      return
    }
    spell = i
    const h = party()[side().hero],
      r = ranges[i]
    aimCells = []
    for (let j = -r; j <= r; j++)
      for (let k = -r; k <= r; k++) {
        const x = h.x + j,
          z = h.z + k
        if (!testSpell(i, h, x, z)) aimCells.push([x, z])
      }
    action('spell')
    if (!onScreen(h)) locate(side().hero)
  }
  function onScreen(h) {
    const [x, y] = pixel(h.x, h.z)
    return x > 36 && x < width() - 36 && y > 40 && y < height() - 85
  }
  function doIt(id) {
    if (/^kit\d+$/.test(id)) {
      library.select(+id.slice(3))
      return
    }
    if (id.startsWith('map') && /^map\d+$/.test(id)) {
      switchMap(+id.slice(3))
      return
    }
    if (/^area\d+$/.test(id)) {
      visit(+id.slice(4))
      return
    }
    if (/^category\d$/.test(id)) {
      category = +id.slice(8)
      show('bestiary')
      return
    }
    if (/^stamp\d$/.test(id)) {
      stamp = +id.slice(5)
      action('stamp')
      return
    }
    if (/^(unit|expose)\d+$/.test(id)) {
      const o = data.items(map).find((q) => q.id === Number(id.match(/\d+/)[0]))
      if (o) id.startsWith('unit') ? select(o, true) : reveal(o)
      return
    }
    if (/^seat[0-3]$/.test(id)) {
      players.open(Number(id.slice(-1)))
      return
    }
    if (/^grant[0-3]$/.test(id)) {
      players.grant(Number(id.slice(-1)))
      return
    }
    if (/^hero\d$/.test(id)) {
      side().hero = Number(id.slice(-1))
      director.lead(map, side().hero)
      locate(side().hero)
      action('hero')
      return
    }
    if (/^spell\d$/.test(id)) {
      targetSpell(+id.slice(5))
      return
    }
    switch (id) {
      case 'saveFX':
      case 'baseFX':
        if (!setEffects(id === 'baseFX')) {
          flash('Enter a name and 1–16 squares for each animation.')
          break
        }
        show('tools')
        flash(id === 'baseFX' ? 'Default animations restored' : 'Animations saved for this session')
        break
      case 'editParty':
        dismiss()
        cancel()
        editor.open()
        break
      case 'effects':
      case 'tools':
      case 'place':
      case 'table':
      case 'players':
      case 'bestiary':
        show(id)
        break
      case 'camera':
        cameraOpen = !cameraOpen
        refresh()
        break
      case 'near':
      case 'wide': {
        const [x, z] = gathered()
        dismiss()
        camera(x, z, levels()[id])
        break
      }
      case 'dice':
        dismiss()
        cancel()
        openDice()
        break
      case 'guide':
        dismiss()
        cancel()
        reader.open()
        break
      case 'importPack':
        library.browse()
        break
      case 'catalog':
        dismiss()
        cancel()
        library.show()
        break
      case 'maps':
      case 'areas':
        shelf(id)
        break
      case 'closeRail':
        ribbon = ''
        strips()
        break
      case 'wheel':
        scrollZoom = !scrollZoom
        refresh()
        flash(scrollZoom ? 'Trackpad · Zoom' : 'Trackpad · Pan')
        break
      case 'plusZoom':
      case 'minusZoom':
        changeZoom(width() / 2, height() / 2, S.zoom * (id === 'plusZoom' ? 1.28 : 1 / 1.28))
        break
      case 'undo':
        if (!data.undo(map, free)) flash('Clear the square first')
        refresh()
        break
      case 'remove':
        data.remove(map, piece)
        piece = null
        cancel()
        category = 2
        show('bestiary')
        dirty = true
        break
      case 'hurt':
      case 'mend':
        piece.hp = clamp(piece.hp + (id === 'hurt' ? -1 : 1), 0, types[piece.type][1])
        bar()
        break
      case 'unlock':
        piece.opened = !piece.opened
        bar()
        dirty = true
        break
      case 'close':
        dismiss()
        break
      case 'cancel':
        cancel()
        break
      case 'full':
        dismiss()
        whole()
        break
      case 'regroup':
      case 'find': {
        dismiss()
        camera(...gathered())
        break
      }
      case 'reveal':
        reveal(piece)
        break
      case 'gates':
        action('gates')
        break
      case 'sound':
        S.sound = A.toggle(!S.sound)
        refresh()
        flash(S.sound ? 'Sound on' : 'Sound off')
        break
      case 'lean':
        S.angle = S.angle === 15 ? 0 : 15
        refresh()
        break
      case 'rain':
        side().rain = !side().rain
        refresh()
        break
      case 'grid':
        side().grid = !side().grid
        refresh()
        break
      case 'fixed':
      case 'follow':
        if (id !== 'follow' && pending.kind === 'follow') {
          const actor = boards[pending.map].team[director.leader(pending.map)]
          Object.assign(pending, reference(pending.map, actor.x, actor.z))
        }
        pending.kind = id
        refresh()
        break
      case 'publicGrid':
        pending.grid = !pending.grid
        refresh()
        break
      case 'fog':
        pending.fog = !pending.fog
        refresh()
        break
      case 'me':
        previewAt(...S.focus)
        refresh()
        break
      case 'party':
      case 'centreParty':
        previewAt(...pt(party()[side().hero]))
        if (mode !== 'frame') refresh()
        break
      case 'pick':
        aim()
        break
      case 'review':
        cancel()
        show('camera', true)
        break
      case 'discard':
        pending = { ...live }
        refresh()
        break
      case 'apply':
        apply()
        break
      case 'connect':
        popup()
        break
      case 'freeze':
        if (!held && lastProjection < 0) renderNow = true
        held = !held
        refresh()
        flash(held ? 'Projector frozen' : 'Projector live')
        break
    }
  }
  $('close').innerHTML = ico('close')
  $('close').dataset.do = 'close'
  $('back').innerHTML = ico('back')
  $('back').dataset.do = 'tools'
  controller.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return
    const btn = e.target.closest('[data-tip],[title]'),
      tip = $('tiptext')
    if (!btn) {
      tip.hidden = true
      return
    }
    const rect = btn.getBoundingClientRect()
    tip.textContent = btn.dataset.tip || btn.title
    tip.hidden = false
    tip.style.left =
      clamp(rect.x + rect.width / 2, tip.offsetWidth * 0.5 + 6, width() - tip.offsetWidth * 0.5 - 6) + 'px'
    tip.style.top = (rect.y > 55 ? rect.y - 39 : rect.bottom + 8) + 'px'
  })
  // A plain mouse wheel moves the ribbon sideways.
  controller.addEventListener(
    'wheel',
    (e) => {
      const rail = e.target.closest('.rail')
      if (rail && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault()
        rail.scrollLeft += e.deltaY
      }
    },
    { passive: false },
  )
  controller.addEventListener('pointerout', (e) => {
    $('tiptext').hidden = true
  })
  controller.addEventListener('click', (e) => {
    const el = e.target.closest('[data-do]')
    if (el) doIt(el.dataset.do)
  })

  function doorAt(p) {
    if (!side().doors?.length) return -1
    const r = clamp(20 / scale(), 0.35, 0.96),
      scaleZ = slope()
    let nearest = r,
      index = -1
    side().doors.forEach((d, i) => {
      const line = doorLine(d)
      const values = [0, 0.42, 0.86, 1.12].map((y) => near(p[0], p[1] + y * scaleZ, line))
      const low = Math.min(...values)
      if (low < nearest) {
        nearest = low
        index = i
      }
    })
    return index
  }
  function hit(p) {
    if (['frame', 'spell', 'stamp'].includes(mode)) return {}
    if (mode === 'gates') return { gate: doorAt(p) }
    const r = clamp(22 / scale(), 0.5, 1.06)
    const unit = data.items(map).find((o) => dist(...p, o.x, o.z) < r)
    if (unit) return { unit }
    const n = party().findIndex((o) => dist(...p, o.x, o.z) < r)
    if (n >= 0) return { hero: n }
    return {}
  }
  function snap(p) {
    return p.map((x) => Math.floor(x) + 0.5)
  }
  function valid(p) {
    return validCell(map, ...p)
  }
  function move(p, person, instant = false) {
    const dest = snap(p)
    if (!valid(dest)) {
      flash('Choose a square on the board')
      return
    }
    if (typeof person === 'object') {
      if (!free(...dest, person)) {
        flash('Choose a clear square')
        return
      }
      ;[person.x, person.z] = dest
      dirty = true
      select(person)
      return
    }
    if (blocks(map, ...dest)) {
      flash('Square occupied')
      return
    }
    if (map) {
      const team = party()
      if (team.some((v, i) => i !== person && dist(...dest, ...pt(v)) < 0.72)) {
        flash('Square occupied')
        return
      }
      if (side().d) {
        if (!side().d.go(person, ...dest, instant)) {
          flash('No clear path · check the doors')
          return
        }
      } else {
        team[person].x = dest[0]
        team[person].z = dest[1]
      }
    } else {
      if (S.doors.some((d) => !stable(d))) {
        flash('Wait for the door')
        return
      }
      walk.stop()
      const to = cell(...dest)
      if (!walk.go(person, to, instant)) {
        flash('No clear path · check the doors')
        return
      }
    }
    side().hero = person
    director.lead(map, person)
    dirty = true
    if (mode !== 'hero') action('hero')
  }
  function tap(p, hit) {
    if (mode === 'frame') {
      if (valid(p)) previewAt(...p)
      return
    }
    if (mode === 'spell') {
      if (map ? side().d.trip() : walk.trip()) {
        flash('Wait for the move to finish')
        return
      }
      const msg = map ? side().cast(spell, ...snap(p)) : cast(spell, ...snap(p))
      if (msg) {
        flash(msg)
        return
      }
      director.lead(map, side().hero)
      cancel()
      return
    }
    if (mode === 'stamp') {
      const dest = snap(p)
      if (!data.place(map, stamp, ...dest, free)) flash('Choose a clear square')
      else dirty = true
      return
    }
    if (hit.unit) {
      select(hit.unit)
      return
    }
    if (hit.hero != null) {
      side().hero = hit.hero
      director.lead(map, hit.hero)
      action('hero')
      return
    }
    const gate = doorAt(p)
    if (gate >= 0) {
      if (!stable(side().doors[gate])) return
      if (!(map ? side().d.toggle(gate) : toggle(gate))) flash('Move the miniature clear of the swing')
      else if (mode === 'gates') flash('Gate ' + (gate + 1) + (side().doors[gate].unlatched ? ' opened' : ' closed'))
      dirty = true
      return
    }
    if (mode === 'gates') {
      flash('Tap a gold hinge or a gate leaf')
      return
    }
    if (mode === 'hero') {
      move(p, side().hero)
      return
    }
    if (mode === 'unit') {
      move(p, piece)
      return
    }
    if (map && side().d && side().focus(...p)) {
      side().respond()
      return
    }
    if (!map) {
      if (dist(...p, pit[0], pit[1]) < 1.8) awaken()
      else if (dist(...p, ...seal) < 0.62) rune('archive')
      else if (dist(...p, ...sun) < 0.62) rune('furnace')
    }
  }
  function fingers() {
    const [[x, y], [u, v]] = [...contacts.values()]
    const centre = [(x + u) / 2, (y + v) / 2]
    return { p: centre, d: Math.max(1, Math.hypot(x - u, y - v)) }
  }
  function down(e) {
    if (e.button !== 0) return
    pointer = null
    if (drawer || ribbon) {
      dismiss()
      return
    }
    stage.setPointerCapture(e.pointerId)
    const q = [e.clientX, e.clientY]
    contacts.set(e.pointerId, q)
    hover = null
    if (contacts.size > 1) {
      if (mode === 'frame') {
        dragging = null
        return
      }
      const f = fingers()
      pinch = { ...f, k: S.zoom, anchor: world(...f.p) }
      dragging = null
      return
    }
    let p = world(...q),
      pick = hit(p)
    const inside = Math.abs(p[0] - pending.x) < 16 && Math.abs(p[1] - pending.z) < 9
    dragging = { id: e.pointerId, q, p, pick, origin: home(), drift: false, centre: [pending.x, pending.z], inside }
  }
  function motion(e) {
    if (!contacts.has(e.pointerId)) {
      if (e.pointerType === 'mouse') pointer = [e.clientX, e.clientY]
      return
    }
    let q = [e.clientX, e.clientY]
    contacts.set(e.pointerId, q)
    if (contacts.size > 1 && pinch) {
      const f = fingers()
      changeZoom(...f.p, (pinch.k * f.d) / pinch.d, pinch.anchor)
      return
    }
    let d = dragging
    if (!d || d.id !== e.pointerId) return
    const dx = q[0] - d.q[0],
      dy = q[1] - d.q[1]
    if (!d.drift && Math.hypot(dx, dy) < 7) return
    d.drift = true
    if (
      !mode &&
      ((d.q[0] < 24 && dx > 42) || (d.q[0] > width() - 24 && dx < -42)) &&
      Math.abs(dx) > Math.abs(dy) * 1.35
    ) {
      camera(...d.origin)
      show(d.q[0] < 24 ? 'tools' : 'table')
      dragging = null
      return
    }
    if (mode === 'frame') {
      if (d.inside) previewAt(d.centre[0] + dx / scale(), d.centre[1] + dy / scale())
      else previewAt(...world(...q))
    } else if ((d.pick.unit || d.pick.hero != null) && mode !== 'spell') {
      hover = snap(world(...q))
    } else camera(d.origin[0] - dx / scale(), d.origin[1] - dy / scale())
  }
  function up(e) {
    if (!contacts.has(e.pointerId)) return
    contacts.delete(e.pointerId)
    const d = dragging
    dragging = null
    hover = null
    if (contacts.size < 2) pinch = null
    if (!d || d.id !== e.pointerId || e.type !== 'pointerup') return
    const p = world(e.clientX, e.clientY)
    if (e.pointerType === 'mouse' && !d.drift) pointer = [e.clientX, e.clientY]
    if (!d.drift) tap(p, d.pick)
    else if (mode !== 'frame' && mode !== 'spell' && (d.pick.unit || d.pick.hero != null))
      move(p, d.pick.unit || d.pick.hero, true)
  }
  for (const [k, f] of Object.entries({
    pointerdown: down,
    pointermove: motion,
    pointerup: up,
    pointercancel: up,
    lostpointercapture: up,
  }))
    stage.addEventListener(k, f)
  stage.addEventListener('pointerleave', () => {
    pointer = null
  })
  stage.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      if (mode === 'frame') return
      if (!scrollZoom && !e.ctrlKey && !e.metaKey) {
        const f = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? height() : 1
        camera(S.focus[0] + (e.deltaX * f) / scale(), S.focus[1] + (e.deltaY * f) / scale())
        return
      }
      changeZoom(e.clientX, e.clientY, S.zoom * Math.exp(-clamp(e.deltaY, -180, 180) * (e.ctrlKey ? 0.009 : 0.0023)))
    },
    { passive: false },
  )
  stage.addEventListener('contextmenu', (e) => e.preventDefault())
  sheet.addEventListener('pointerdown', (e) => {
    if (e.target.tagName === 'INPUT') {
      slideOut = null
      return
    }
    slideOut = [e.clientX, e.clientY]
  })
  sheet.addEventListener('pointerup', (e) => {
    if (!slideOut) return
    const [x, y] = slideOut,
      dir = sheet.classList.contains('east') ? 1 : -1
    slideOut = null
    if ((e.clientX - x) * dir > 58 && Math.abs(e.clientY - y) < 35) dismiss()
  })
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
    const k = e.key.toLowerCase()
    if (
      $('collection').open ||
      $('diceTray').open ||
      $('reader').open ||
      $('partyEditor').open ||
      $('makeMap').open ||
      (k !== 'escape' && e.target.tagName === 'INPUT')
    )
      return
    if (k === 'escape' && making.close()) return
    if (k === 'escape') return drawer || ribbon ? dismiss() : cancel()
    if (mode === 'frame' && !k.startsWith('arrow') && k !== 'enter') return
    if (k === 'm') return doIt('sound')
    if (k === 't' || k === 'b') return drawer ? dismiss() : show(k === 't' ? 'table' : 'tools')
    if (drawer) return
    if (k === 'o') {
      shelf('maps')
      return
    }
    if (k === 'l') {
      doIt('catalog')
      return
    }
    if (k === '+' || k === '=' || k === '-') {
      changeZoom(width() / 2, height() / 2, S.zoom * (k === '-' ? 0.82 : 1.22))
      return
    }
    if (k === 'g') return doIt('grid')
    if (k === ' ' && e.target.tagName !== 'BUTTON') {
      e.preventDefault()
      doIt('find')
      return
    }
    if (k === 'enter' && mode === 'frame') {
      e.preventDefault()
      apply()
      return
    }
    if (k === 'e') {
      if (!map) awaken()
      else side().respond?.()
    }
    if (side().doors?.length && k === 'd') action('gates')
    if ((!map || side().d) && /^[1-4]$/.test(k)) doIt('spell' + (Number(k) - 1))
    if (k.startsWith('arrow')) {
      e.preventDefault()
      const dx = +(k === 'arrowright') - +(k === 'arrowleft'),
        dz = +(k === 'arrowdown') - +(k === 'arrowup')
      if (mode === 'frame') previewAt(pending.x + dx, pending.z + dz)
      else camera(S.focus[0] + (dx * 3) / S.zoom, S.focus[1] + (dz * 3) / S.zoom)
    }
  })
  window.addEventListener('pagehide', () => {
    if (connected()) win.close()
  })
  function fit() {
    const d = Math.min(2, devicePixelRatio || 1)
    stage.width = Math.round(width() * d)
    stage.height = Math.round(height() * d)
    ctx.setTransform(d, 0, 0, d, 0, 0)
    if (mode === 'frame') fitFrame()
    else camera(...S.focus)
  }
  window.addEventListener('resize', fit)

  // Can this hero really get there: a free square, and a way to it with the doors as they are.
  function reach(i, p) {
    if (!valid(p) || blocks(map, ...p) || party().some((o, j) => j !== i && dist(...p, ...pt(o)) < 0.72)) return false
    const d = map && side().d
    if (map && !d) return true
    const o = party()[i],
      key = [
        map,
        i,
        ...p,
        Math.floor(o.x),
        Math.floor(o.z),
        !!hover,
        side().doors.map((d) => [+d.unlatched, +stable(d)]),
        data.items(map).map((o) => pt(o)),
      ].join()
    if (lastReach[0] !== key)
      lastReach = [key, d ? (hover ? d.free(...p) : !!d.path(d.id(o.x, o.z), d.id(...p))) : !!walk.plan(i, cell(...p))]
    return lastReach[1]
  }
  function paintCursor() {
    const k = scale()
    let over = -1,
      unit = false
    const active = pointer && !drawer && !ribbon && !contacts.size
    if (active && (!mode || mode === 'hero' || mode === 'unit' || mode === 'gates')) {
      const p = world(...pointer),
        pick = hit(p)
      unit = !!pick.unit || pick.hero != null
      if (!unit) over = doorAt(p)
    }
    stage.classList.toggle(
      'selectable',
      unit || !!(active && !mode && map && side().d && side().focus(...world(...pointer))),
    )
    if (mode === 'spell') {
      const actor = party()[side().hero]
      ctx.save()
      ctx.beginPath()
      for (const [x, z] of aimCells) ctx.rect(...pixel(x - 0.5, z - 0.5), k, k)
      ctx.clip()
      ctx.fillStyle = '#7ed6ef25'
      ctx.fillRect(0, 0, width(), height())
      ctx.lineWidth = 2
      ctx.setLineDash([7, 6])
      ctx.strokeStyle = '#ffe2a5'
      ctx.beginPath()
      ctx.arc(...pixel(actor.x, actor.z), ranges[spell] * k, 0, tau)
      ctx.stroke()
      ctx.restore()
    }
    const dest =
      hover ||
      (active && over < 0 && !unit && ['hero', 'stamp', 'unit', 'spell'].includes(mode)
        ? snap(world(...pointer))
        : null)
    let refused = false
    if (dest) {
      const held = hover && dragging?.pick,
        own = held?.unit || (mode === 'unit' && !(held?.hero >= 0) ? piece : null)
      const good =
        mode === 'spell'
          ? !testSpell(spell, party()[side().hero], ...dest)
          : mode === 'stamp' || own
            ? free(...dest, own)
            : reach(held?.hero ?? side().hero, dest)
      refused = !good
      const [x, y] = pixel(dest[0] - 0.5, dest[1] - 0.5)
      ctx.strokeStyle = good ? '#ffe9ab' : '#ff8369'
      ctx.lineWidth = 1.6
      ctx.fillStyle = good ? '#ffd68137' : '#d53c3742'
      ctx.fillRect(x, y, k, k)
      ctx.strokeRect(x, y, k, k)
      if (!good) nogo(ctx, x + k / 2, y + k / 2, k)
      if (mode === 'stamp' && good) {
        ctx.save()
        ctx.globalAlpha = 0.7
        drawPiece(ctx, tiles, { type: stamp }, x + k / 2, y + k / 2, k)
        ctx.restore()
      }
    }
    stage.classList.toggle('nogo', refused)
    doorCue(ctx, pointer, side().doors?.[over], pixel, slope())
  }
  function outline() {
    const [x, y] = pixel(pending.x - 16, pending.z - 9),
      k = scale(),
      w = k * 32,
      h = k * 18
    ctx.save()
    ctx.fillStyle = '#01091294'
    ctx.beginPath()
    ctx.rect(0, 0, width(), height())
    ctx.rect(x, y, w, h)
    ctx.fill('evenodd')
    ctx.translate(x, y)
    ctx.strokeStyle = '#f8d592'
    ctx.lineWidth = 1.6
    ctx.strokeRect(0, 0, w, h)
    ctx.lineWidth = 3
    ctx.shadowColor = '#190a04'
    ctx.shadowBlur = 5
    for (let [a, b, dx, dy] of [
      [0, 0, 1, 1],
      [w, 0, -1, 1],
      [w, h, -1, -1],
      [0, h, 1, -1],
    ]) {
      ctx.beginPath()
      ctx.moveTo(a + dx * 21, b)
      ctx.lineTo(a, b)
      ctx.lineTo(a, b + dy * 21)
      ctx.stroke()
    }
    ctx.translate(w * 0.5, h * 0.5)
    ctx.fillStyle = '#0a1320bd'
    ctx.beginPath()
    ctx.arc(0, 0, 21, 0, tau)
    ctx.fill()
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.arc(0, 0, 12, 0, tau)
    ctx.stroke()
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI * 0.5)
      ctx.beginPath()
      ctx.moveTo(7, 0)
      ctx.lineTo(17, 0)
      ctx.stroke()
    }
    ctx.restore()
  }
  function offscreenParty() {
    const away = !!(map && !mode && !drawer && !ribbon && !party().some(onScreen))
    if (trail.hidden === away) trail.hidden = !away
    if (!away) return
    const crew = party(),
      dx = crew.reduce((v, o) => v + o.x - S.focus[0], 0),
      dz = crew.reduce((v, o) => v + o.z - S.focus[1], 0)
    const angle = Math.atan2(dz, dx),
      u = Math.cos(angle),
      v = Math.sin(angle)
    const k = Math.min(
      Math.max(1, width() / 2 - 65) / Math.abs(u || 0.0001),
      Math.max(1, height() / 2 - 100) / Math.abs(v || 0.0001),
    )
    const key = [Math.round(k * u), Math.round(k * v), Math.round((angle * 180) / Math.PI)].join(',')
    if (trail.dataset.pos === key) return
    trail.dataset.pos = key
    trail.style.transform = 'translate(-50%,-50%) translate(' + Math.round(u * k) + 'px,' + Math.round(v * k) + 'px)'
    trail.firstElementChild.style.transform = 'rotate(' + angle + 'rad) translateX(44px)'
  }
  // The dock says which of the four views is on.
  function markLevel() {
    if ($('dock').hidden) return
    const at = levels(),
      on = Object.keys(at).find((id) => Math.abs(Math.log(S.zoom / at[id])) < 0.015)
    for (const id in at) {
      const el = $('dock').querySelector('[data-do=' + id + ']'),
        v = String(id === on)
      if (el && el.getAttribute('aria-pressed') !== v) el.setAttribute('aria-pressed', v)
    }
  }
  function overlays() {
    offscreenParty()
    markLevel()
    const k = scale()
    if (side().doors) {
      if (mode === 'gates') {
        for (const d of side().doors) {
          const [x, z, a, b] = doorLine(d),
            [u, v] = pixel((x + a) * 0.5, (z + b) * 0.5 - 0.5 * slope())
          const r = clamp(k * 0.42, 12, 21)
          ctx.fillStyle = '#091420dd'
          ctx.strokeStyle = d.unlatched ? '#77ecce' : '#ffdb91'
          ctx.lineWidth = 2
          ctx.beginPath()
          ctx.arc(u, v, r, 0, tau)
          ctx.fill()
          ctx.stroke()
          ctx.save()
          ctx.translate(u, v)
          ctx.scale(r / 19, r / 19)
          ctx.strokeRect(-6, -1, 12, 10)
          ctx.beginPath()
          ctx.arc(d.unlatched ? 5 : 0, -1, 4.5, Math.PI, 0)
          ctx.stroke()
          ctx.restore()
        }
      }
    }
    for (const o of data.items(map)) {
      const [x, y] = pixel(o.x, o.z)
      if (x > -k && y > -k && x < width() + k && y < height() + k)
        drawPiece(ctx, tiles, o, x, y, k, true, mode === 'unit' && o === piece)
    }
    paintCursor()
    if (mode === 'frame') outline()
  }
  const thumb = bitmap(800, 450),
    smallCtx = thumb.getContext('2d', { alpha: false })
  let renderNow = false
  const sightMemo = new Map()
  let sightVersion = -1
  function inSight(o) {
    const sight = post.debug().sight
    if (!sight) return false
    if (sightVersion !== post.version()) {
      sightMemo.clear()
      sightVersion = post.version()
    }
    const key = cell(o.x, o.z)
    if (!sightMemo.has(key)) {
      const gl = canvas.getContext('webgl2'),
        pixel = new Float32Array(4)
      gl.bindFramebuffer(gl.FRAMEBUFFER, sight.fb)
      gl.readPixels(Math.floor(o.x * 16), Math.floor((36 - o.z) * 16), 1, 1, gl.RGBA, gl.FLOAT, pixel)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      sightMemo.set(key, pixel[0] > 0.45)
    }
    return sightMemo.get(key)
  }
  function visiblePieces(target, view, k) {
    const { width: w, height: h } = target.canvas
    const list = data.publicPieces(view.map, (o) => publicVisible(view, o))
    for (const o of list) drawPiece(target, tiles, o, w / 2 + (o.x - view.x) * k, h / 2 + (o.z - view.z) * k, k)
  }
  function present() {
    const follow = director.shown()?.kind === 'follow'
    screen.canvas.style.objectFit = follow ? 'cover' : 'contain'
    screen.drawImage(output, 0, 0)
  }
  function paintAudience(target, settings, dt, draw, live = false) {
    const ratio = connected() && win.innerWidth && win.innerHeight ? win.innerWidth / win.innerHeight : 16 / 9
    const view = director.resolve(settings, live, ratio),
      { map, x, z, zoom, kind, hero } = view
    const { width: w, height: h } = target.canvas
    broadcast(target, view, dt, draw)
    portraits(target, tx.medallions.image, boards[map].team, hero, { x, z, w, h, k: (w * zoom) / 32 }, S.t)
  }
  const publicVisible = (v, o) => !v.fog || (v.map ? !boards[v.map].d || boards[v.map].d.lit(o.x, o.z) : inSight(o))
  function broadcast(target, view, dt, draw) {
    const { width: w, height: h } = target.canvas,
      zoom = view.zoom || 1
    if (view.map) {
      const yard = boards[view.map],
        grid = yard.grid
      yard.grid = view.grid
      yard.draw(target, [view.x, view.z], w, h, (w / 32) * zoom, view.fog, view.kind === 'follow' ? 15 : 0)
      yard.grid = grid
      visiblePieces(target, view, (w / 32) * zoom)
      return
    }
    // Only render the public camera into this buffer. Never copy the DM overlay.
    const local = { focus: S.focus, zoom: S.zoom, lean: S.lean, table: S.table, grid: S.grid, fog: S.fog, off: S.off }
    Object.assign(S, {
      focus: [view.x, view.z],
      zoom,
      lean: view.kind === 'follow' ? 15 : 0,
      table: true,
      grid: view.grid,
      fog: view.fog,
      off: true,
    })
    try {
      draw(dt)
      target.drawImage(canvas, 0, 0, w, h)
      visiblePieces(target, view, (w / 32) * zoom)
    } finally {
      Object.assign(S, local)
    }
  }
  function paint(dt, draw) {
    players.tidy()
    if (win && win.closed) {
      win = null
      screen = null
      refresh()
    }
    const now = performance.now(),
      panel = (drawer === 'table' || drawer === 'camera') && !document.hidden,
      external = connected()
    // Record the path of the party even while the preview drawer is closed.
    // Staging and freezing never publish intermediate positions.
    if (!live.map && ((!held && live.fog) || players.present())) post.track()
    const frame = panel && $('preview')
    const different = panel && !same(live, pending)
    if (panel && pending.kind === 'follow') {
      const index = held && !different && director.shown() ? director.shown().hero : director.leader(pending.map)
      const label = t('Following ' + heroes[index])
      if ($('watching').textContent !== label) $('watching').textContent = label
    }
    const due = (stamp) => dirty || stamp < 0 || now - stamp >= 31
    let fresh = false
    if (renderNow || (!held && (external || (panel && !different)) && due(lastProjection))) {
      paintAudience(publicCtx, live, dt, draw, true)
      lastProjection = now
      renderNow = false
      fresh = true
      if (external) present()
    }
    if (frame && (different ? due(previewTime) : fresh || dirty || previewTime < 0)) {
      if (different) paintAudience(smallCtx, pending, dt, draw)
      frame.getContext('2d').drawImage(different ? thumb : output, 0, 0, frame.width, frame.height)
      previewTime = now
    }
    players.draw(now, dt, broadcast, draw)
    dirty = false
    if (document.hidden || $('collection').open) return
    ctx.clearRect(0, 0, width(), height())
    if (map) side().draw(ctx, S.focus, width(), height(), scale(), false, S.lean)
    else {
      const old = S.off
      S.off = true
      try {
        draw(dt)
      } finally {
        S.off = old
      }
    }
    portraits(
      ctx,
      tx.medallions.image,
      party(),
      side().hero,
      { x: S.focus[0], z: S.focus[1], w: width(), h: height(), k: scale() },
      S.t,
    )
    overlays()
  }
  function advance(dt) {
    walk.advance(dt)
    for (let i = 1; i < boards.length; i++) {
      boards[i].t += dt
      boards[i].tick?.(dt)
    }
  }
  function debug() {
    return {
      party: editor.debug(),
      live: { ...live },
      pending: { ...pending },
      mode,
      map,
      held,
      drawer,
      ribbon,
      walking: !!side().d?.trip(),
      doors: side().doors?.map((d) => d.unlatched),
      camera: home(),
      scrollZoom,
      selected: piece?.id,
      items: data.items(map).map((o) => ({ ...o })),
      publicItems: data.publicPieces(live.map, (o) => publicVisible(live, o)),
      aimCells,
      audience: director.shown(),
      seats: players.debug(),
      projector: connected(),
      heroes: party().map(pt),
      scale: scale(),
      revision,
    }
  }
  fit()
  if (location.hash === '#cemetery' || location.hash === '#bellwater' || location.hash === '#court') {
    map = location.hash === '#cemetery' ? 1 : location.hash === '#bellwater' ? 2 : 3
  }
  camera(...maps[map].start, 1)
  strips()
  if (location.hash === '#players') show('players')
  else if (location.hash === '#projector') show('table')
  else if (location.hash === '#guide') reader.open()
  else if (location.hash === '#player-book') reader.open(1)
  else if (location.hash === '#creator-book') reader.open(2)
  else if (location.hash === '#collection') library.show()
  else if (location.hash.startsWith('#map=')) {
    const [target, place] = location.hash.slice(5).split('/')
    const i = records.findIndex((r) => r.key === target)
    if (i >= 0)
      library.select(i).then(() => {
        if (/^[1-9]$/.test(place) && indexOfMap(map) === i) visit(+place - 1)
      })
    else library.show()
  } else if (location.hash === '#maps') shelf('maps')
  else if (location.hash === '#bestiary') show('bestiary')
  else if (location.hash === '#tools') show('tools')
  else if (location.hash === '#camera') show('camera')
  else if (location.hash === '#areas') shelf('areas')
  return { advance, atlas: library, debug, paint, party: editor, walk }
}
