// The party editor: four places at the table, a reserve, and the profile of the hero one touches.
// Everything is kept in this browser. No rule is imposed: every field is free text or a plain number.
import { t, fr } from '../french.js'
import { heroes, b } from '../table/panels.js'
import { safe } from '../table/effects.js'
import { ico } from '../icons.js'
import { saved } from './saved.js'
import { served, host, again, call, follow, insist, connect } from '../host.js'
// The painted portraits, by name. Those made here on demand are kept by the server.
const CAST = {
  'dwarf-cleric': ['Dwarf cleric', 'Naine prêtresse'],
  'human-paladin': ['Paladin', 'Paladin'],
  'halfling-rogue': ['Halfling rogue', 'Halfeline roublarde'],
  'half-orc-barbarian': ['Half-orc barbarian', 'Demi-orque barbare'],
  'gnome-artificer': ['Gnome inventor', 'Gnome inventeur'],
  'dragon-knight': ['Dragon knight', 'Chevalier dragon'],
  'wood-elf-druid': ['Wood elf druid', 'Elfe druide'],
  'human-bard': ['Bard', 'Barde'],
  'dark-elf-warlock': ['Dark elf warlock', 'Elfe noir occultiste'],
  'human-monk': ['Monk', 'Moine'],
  'orc-warrior': ['Orc warrior', 'Guerrier orque'],
  'celestial-oracle': ['Celestial oracle', 'Oracle céleste'],
  'goblin-scout': ['Goblin scout', 'Éclaireur gobelin'],
  'forest-giant-shaman': ['Forest giant shaman', 'Chaman géant des bois'],
  'human-knight': ['Knight', 'Chevalière'],
  'horned-rogue': ['Horned rogue', 'Roublard cornu'],
  'leopard-ranger': ['Leopard ranger', 'Rôdeuse léopard'],
  'lizard-hunter': ['Lizard hunter', 'Chasseur lézard'],
  'raven-seer': ['Raven seer', 'Devin corbeau'],
  'war-machine': ['War machine', 'Machine de guerre'],
  'undead-knight': ['Undead knight', 'Chevalier mort-vivant'],
  'human-witch': ['Witch', 'Sorcière'],
  'human-gunner': ['Gunner', 'Arquebusier'],
  'human-priest-warrior': ['Warrior priest', 'Prêtresse guerrière'],
}
const names = Object.keys(CAST).filter((k) => EXTRA.portraits?.[k])
const source = (f) =>
  typeof f !== 'string'
    ? null
    : f.startsWith('p:')
      ? EXTRA.portraits[f.slice(2)]
      : f.startsWith('m:')
        ? served
          ? location.origin + '/portraits/' + f.slice(2) + '.jpg'
          : null
        : f
const KEY = 'orrery.party.1',
  SEATS = 4
const heroes4 = fr
  ? ['Nain guerrier', 'Elfe magicienne', 'Rôdeur', 'Sorcière cornue']
  : ['Dwarf fighter', 'Elf wizard', 'Ranger', 'Horned sorcerer']
const clean = (v, n) =>
  String(v ?? '')
    .replace(/[<>&"]/g, '')
    .slice(0, n)
const number = (v) => {
  const n = Math.round(Number(v))
  return Number.isFinite(n) ? Math.max(0, Math.min(999, n)) : 0
}
const first = () => ({
  seats: ['h0', 'h1', 'h2', 'h3'],
  heroes: heroes.map((name, i) => ({
    id: 'h' + i,
    name,
    kind: fr
      ? ['Nain, guerrier', 'Elfe, magicienne', 'Humain, rôdeur', 'Cornue, sorcière'][i]
      : ['Dwarf, fighter', 'Elf, wizard', 'Human, ranger', 'Horned, sorcerer'][i],
    player: '',
    health: 20,
    most: 20,
    armour: 10,
    notes: '',
    face: i,
  })),
})
function tidy(o) {
  const face = (f) =>
    Number.isInteger(f) && f >= 0 && f < 4
      ? f
      : typeof f === 'string' && ((f.startsWith('p:') && names.includes(f.slice(2))) || /^m:[a-z0-9-]{4,40}$/.test(f))
        ? f
        : typeof f === 'string' && /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(f)
          ? f
          : 0
  return {
    id: clean(o.id, 40),
    name: clean(o.name, 18) || t('Hero'),
    kind: clean(o.kind, 40),
    player: clean(o.player, 24),
    health: number(o.health),
    most: number(o.most),
    armour: number(o.armour),
    notes: clean(o.notes, 2000),
    face: face(o.face),
  }
}
// A party that comes from this browser or from the account goes through the same check.
function checked(p) {
  try {
    const list = p.heroes.map(tidy),
      ids = new Set(list.map((h) => h.id))
    if (
      ids.size === list.length &&
      p.seats.length === SEATS &&
      new Set(p.seats).size === SEATS &&
      p.seats.every((i) => ids.has(i))
    )
      return { seats: p.seats, heroes: list }
  } catch {}
  return null
}
function load() {
  try {
    return checked(JSON.parse(localStorage.getItem(KEY))) || first()
  } catch {
    return first()
  }
}
// What each hero waits for: the words of its portrait and, while it is painted, the request and its job.
// `once` names the request, so that asking twice after a reload or a fault paints and counts one portrait.
const WISHES = 'orrery.wishes.1',
  SOON = 6e5
let kept = '{}' // when the browser refuses to store
function wishes() {
  let o = null
  try {
    o = JSON.parse(localStorage.getItem(WISHES) || kept)
  } catch {}
  const heroes = new Map()
  for (const [id, w] of Object.entries(o?.heroes || {})) {
    const e = { words: String(w?.words ?? '').slice(0, 600) }
    if (/^[0-9a-f]{32}$/.test(w?.once) && Number.isFinite(w.since) && typeof w.asked === 'string')
      Object.assign(e, { once: w.once, since: w.since, asked: w.asked.slice(0, 600) })
    if (e.once && /^[0-9a-f]{16}$/.test(w.job)) e.job = w.job
    heroes.set(id, e)
  }
  return { open: o?.open, heroes }
}
function store({ open, heroes }) {
  kept = JSON.stringify({ open, heroes: Object.fromEntries(heroes) })
  try {
    localStorage.setItem(WISHES, kept)
  } catch {}
}
const wish = (id) => wishes().heroes.get(id) || { words: '' }
function note(id, change) {
  const all = wishes(),
    e = { ...(all.heroes.get(id) || { words: '' }), ...change }
  if (e.words || e.once) all.heroes.set(id, e)
  else all.heroes.delete(id)
  store(all)
}
const OVER = { once: undefined, asked: undefined, since: undefined, job: undefined }
export function party({ tx, repaint, moved, changed, flash }) {
  const page = document.getElementById('partyEditor'),
    state = load(),
    sheet = tx.medallions.image
  const find = (id) => state.heroes.find((h) => h.id === id),
    seat = (id) => state.seats.indexOf(id)
  const size = sheet.width / 4,
    atlas = document.createElement('canvas')
  atlas.width = sheet.width
  atlas.height = sheet.height
  const g = atlas.getContext('2d'),
    faces = new Map()
  g.drawImage(sheet, 0, 0)
  let picked = find(wishes().open) ? wishes().open : state.seats[0],
    drag = null,
    sure = false,
    turn = 0,
    can = null,
    gallery = false
  const painting = new Set(),
    fresh = new Set(),
    mine = []
  const image = (f) =>
    new Promise((done) => {
      if (faces.has(f)) return done(faces.get(f))
      const i = new Image()
      i.onload = () => {
        faces.set(f, i)
        done(i)
      }
      i.onerror = () => done(null)
      i.src = source(f) || ''
    })
  // One picture feeds the map, the panels and the players' windows: the four heroes on top, the effects below.
  async function wear() {
    const mine = ++turn,
      own = await Promise.all(
        state.seats.map((id) => {
          const f = find(id).face
          return typeof f === 'string' ? image(f) : f
        }),
      )
    if (mine !== turn) return
    state.seats.forEach((id, i) => {
      heroes[i] = find(id).name
      if (own[i] && typeof own[i] === 'object') g.drawImage(own[i], i * size, 0, size, size)
      else g.drawImage(sheet, (own[i] || 0) * size, 0, size, size, i * size, 0, size, size)
    })
    tx.medallions.image = atlas
    repaint()
    changed(atlas.toDataURL('image/jpeg', 0.92))
  }
  // The account's own party takes the place of the one on the screen, seat by seat.
  const account = served
    ? saved({
        key: KEY,
        state,
        first,
        flash,
        take(p) {
          Object.assign(state, checked(p) || first())
          if (!find(picked)) picked = state.seats[0]
          if (page.open && !typing()) render()
          wear()
        },
        draw() {
          const el = page.open && page.querySelector('.kept')
          if (el) el.outerHTML = account.html()
        },
      })
    : null
  function save() {
    if (account?.keep()) return
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      flash('This browser has no room left to keep the party.')
    }
  }
  const face = (f) =>
    source(f)
      ? `<i class="face" style="background:url(${source(f)}) center/cover"></i>`
      : `<i class="face" style="--n:${typeof f === 'string' ? 0 : f}"></i>`
  // The ring tells the time passed, never a share of the work: the model answers in one piece.
  const portrait = (h) => {
    const now = painting.has(h.id)
    if (!now && !fresh.has(h.id)) return face(h.face)
    const gone = Math.max(0, Date.now() - (wish(h.id).since || Date.now())) / 1000
    return `<i class="face ${now ? 'painting' : 'fresh'}" style="--gone:-${gone.toFixed(1)}s">${face(h.face)}<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48"/><circle cx="50" cy="50" r="48" pathLength="100"/></svg></i>`
  }
  const about = (h) => {
    const line = painting.has(h.id) ? t('Painting') : safe(h.kind)
    return `<strong>${safe(h.name)}</strong>${line ? '<em>' + line + '</em>' : ''}`
  }
  const price = (v) => (fr ? v.toFixed(2).replace('.', ',') + ' $ US' : 'US$' + v.toFixed(2))
  const card = (h, i) =>
    `<button class="heroCard ${i < 0 ? 'spare' : ''}" data-hero="${h.id}" aria-pressed="${h.id === picked}">${portrait(h)}<span>${about(h)}</span></button>`
  const field = (k, label, h, n) =>
    `<label>${label}<input data-field="${k}" maxlength="${n}" autocomplete="off" value="${safe(h[k])}"></label>`
  const count = (k, label, h) =>
    `<label>${label}<input data-field="${k}" type="number" inputmode="numeric" min="0" max="999" value="${h[k]}"></label>`
  const action = (h) => (painting.has(h.id) ? t('Painting') : t('Paint it') + ' · ' + price(can.price.portrait))
  function profile() {
    const h = find(picked),
      at = seat(picked)
    return `<div class="who"><button class="big" data-act="gallery" aria-label="${t('Choose a portrait')}">${portrait(h)}</button><div class="picks"><button class="outline" data-act="gallery">${ico('party')}${t('Choose a portrait')}</button><button class="outline" data-act="picture">${ico('plus')}${t('Your picture')}</button></div></div>
  ${can?.hosted && can.online?.paid !== true ? `<p class="notPaid">${t('Painting with AI is for paid accounts. They are not open yet.')}</p>` : can ? `<div class="wish"><label>${t('Describe the portrait')}<textarea data-wish maxlength="600" rows="2" ${can.portraits ? '' : 'disabled'}>${safe(wish(h.id).words)}</textarea></label>${can.portraits ? `<button class="outline full" data-act="paint" ${painting.has(h.id) ? 'disabled' : ''}>${action(h)}</button>` : `<button class="outline full" data-act="connect" ${joining ? 'disabled' : ''}>${t(joining ? 'Waiting for OpenRouter' : 'Connect OpenRouter')}</button>`}</div>` : ''}
  <div class="fields">${field('name', t('Name'), h, 18) + field('kind', t('Kind and class'), h, 40) + field('player', t('Player'), h, 24)}
  <div class="trio">${count('health', t('Health'), h) + count('most', t('Maximum'), h) + count('armour', t('Armour'), h)}</div>
  <label>${t('Notes')}<textarea data-field="notes" maxlength="2000" rows="2">${safe(h.notes)}</textarea></label></div>
  <div class="spot"><span>${t('Place at the table')}</span><div class="framing" role="group" aria-label="${t('Place at the table')}">${state.seats.map((_, i) => `<button data-place="${i}" aria-pressed="${at === i}">${i + 1}</button>`).join('')}</div></div>
  ${at < 0 ? `<button class="outline full" data-act="delete">${ico('remove')}${t(sure ? 'Delete for good' : 'Delete this hero')}</button>` : ''}`
  }
  function choices() {
    const h = find(picked),
      one = (f, label) =>
        `<button data-face="${f}" aria-pressed="${String(h.face) === String(f)}">${face(f)}<span>${safe(label)}</span></button>`
    return `<header><h1>${t('Portraits')}</h1><button class="outline" data-act="shut">${ico('back')}${t('Back')}</button></header><div class="cast">${mine.map((m) => one('m:' + m.id, m.words)).join('')}${heroes4.map((n, i) => one(i, n)).join('')}${names.map((k) => one('p:' + k, CAST[k][fr ? 1 : 0])).join('')}</div>`
  }
  function render() {
    if (gallery) {
      page.innerHTML = choices()
      return
    }
    const spare = state.heroes.filter((h) => seat(h.id) < 0)
    page.innerHTML = `<header><h1>${t('Your party')}</h1>${account ? account.html() : ''}<button class="send" data-act="done">${t('Done')}</button></header>
  <main><div class="table"><h2>${t('At the table')}</h2><div class="places">${state.seats.map((id, i) => `<div class="place4" data-slot="${id}"><b>${i + 1}</b>${card(find(id), i)}</div>`).join('')}</div>
  <h2>${t('In reserve')}</h2><div class="reserve">${spare.map((h) => `<div data-slot="${h.id}">${card(h, -1)}</div>`).join('')}<div><button class="heroCard spare new" data-act="create"><i class="face">${ico('plus')}</i><span><strong>${t('Create a hero')}</strong></span></button></div></div></div>
  <aside aria-label="${t('Profile')}">${profile()}</aside></main><input type="file" accept="image/png,image/jpeg,image/webp" hidden>`
  }
  // Only the cards move while one types, so the caret stays where it is.
  function relabel() {
    const h = find(picked)
    for (const el of page.querySelectorAll('[data-hero="' + h.id + '"] span')) el.innerHTML = about(h)
  }
  // A portrait starts or ends: only its hero changes on the screen, and whoever writes keeps writing.
  function refresh(id) {
    const h = find(id)
    if (!h || !page.open || drag?.on) return
    if (gallery) {
      const y = page.scrollTop
      render()
      page.scrollTop = y
      return
    }
    for (const el of page.querySelectorAll(`[data-hero="${id}"]`))
      el.innerHTML = portrait(h) + `<span>${about(h)}</span>`
    if (id !== picked) return
    page.querySelector('.who .big').innerHTML = portrait(h)
    const area = page.querySelector('[data-wish]'),
      go = page.querySelector('[data-act=paint]')
    if (area && area.value !== wish(id).words) area.value = wish(id).words
    if (go) {
      go.disabled = painting.has(id)
      go.innerHTML = action(h)
    }
  }
  // Two heroes trade places. At the table each keeps its square on the map. From the reserve, the newcomer takes the other's square.
  function trade(a, c) {
    const i = seat(a),
      j = seat(c)
    if (a === c || (i < 0 && j < 0)) return
    if (i >= 0 && j >= 0 && !moved(i, j)) {
      flash('Wait for the move to finish')
      return
    }
    if (i >= 0) state.seats[i] = c
    if (j >= 0) state.seats[j] = a
    sure = false
    save()
    render()
    wear()
  }
  function pick(id) {
    picked = id
    sure = false
    store({ ...wishes(), open: id })
    render()
    if (innerWidth < 900) page.querySelector('aside').scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  async function upload(file) {
    if (!file) return
    const url = URL.createObjectURL(file),
      i = new Image()
    i.onerror = () => {
      URL.revokeObjectURL(url)
      flash('This picture cannot be read.')
    }
    i.onload = () => {
      const c = document.createElement('canvas'),
        s = Math.min(i.naturalWidth, i.naturalHeight)
      c.width = c.height = 384
      // A tall picture is usually a person: keep the head.
      c.getContext('2d').drawImage(
        i,
        (i.naturalWidth - s) / 2,
        (i.naturalHeight - s) * (i.naturalHeight > i.naturalWidth ? 0.12 : 0.5),
        s,
        s,
        0,
        0,
        384,
        384,
      )
      URL.revokeObjectURL(url)
      find(picked).face = c.toDataURL('image/jpeg', 0.88)
      save()
      render()
      if (seat(picked) >= 0) wear()
    }
    i.src = url
  }
  // The server paints the words. One may keep editing the party while it does, close it, or load the page again.
  function paint() {
    const w = wish(picked),
      who = w.words.trim()
    if (!who) {
      page.querySelector('[data-wish]').focus()
      return
    }
    if (painting.has(picked)) return
    // After a fault of the network, the same words are the same request.
    if (!w.once || w.asked !== who) {
      const once = [...crypto.getRandomValues(new Uint8Array(16))].map((n) => n.toString(16).padStart(2, '0')).join('')
      note(picked, { ...OVER, once, asked: who, since: Date.now() })
    }
    attend(picked)
  }
  async function attend(id) {
    const { once, asked, job } = wish(id)
    painting.add(id)
    refresh(id)
    let said = null
    try {
      let at = job
      if (!at) {
        const ask = () => call('/api/portraits', JSON.stringify({ words: asked }), undefined, { 'X-Once': once })
        at = (await insist(ask)).id
        if (find(id)) note(id, { job: at })
      }
      const r = await follow(at, undefined, 120),
        h = find(id)
      if (!mine.some((m) => m.id === r.id)) mine.unshift(r)
      await image('m:' + r.id)
      if (h) {
        h.face = 'm:' + r.id
        save()
        note(id, { ...OVER, ...(wish(id).words.trim() === asked ? { words: '' } : {}) })
        fresh.add(id)
        setTimeout(() => fresh.delete(id), 1200)
      }
    } catch (e) {
      // The job is over, or the request was refused. After a mere fault it stays, and the editor follows it again.
      if (find(id) && (e.failed || e.code === 404 || (!wish(id).job && !e.lost))) note(id, OVER)
      said = e.message
    }
    painting.delete(id)
    refresh(id)
    if (said) flash(said)
    if (seat(id) >= 0) wear()
  }
  // Takes up what a reload interrupted. A request that never had an answer goes again only while it is recent.
  function resume() {
    for (const [id, w] of wishes().heroes) {
      if (!find(id)) note(id, { words: '', ...OVER })
      else if (w.once && !painting.has(id)) {
        if (w.job || Date.now() - w.since < SOON) attend(id)
        else note(id, OVER)
      }
    }
  }
  let joining = false
  async function join() {
    joining = true
    render()
    try {
      await connect()
      can = (await again()) || can
    } catch (e) {
      flash(e.message)
    }
    joining = false
    if (page.open && !typing()) render()
    else late = true
  }
  let late = false
  const typing = () => page.contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName)
  page.addEventListener('focusout', () =>
    setTimeout(() => {
      if (late && !typing()) {
        late = false
        render()
      }
    }),
  )
  page.addEventListener('cancel', (e) => {
    if (gallery) {
      e.preventDefault()
      gallery = false
      render()
    }
  })
  page.addEventListener('click', (e) => {
    if (drag?.on || page.dataset.dropped) {
      delete page.dataset.dropped
      return
    }
    const el = e.target.closest('button')
    if (!el) return
    const { hero, face, place, act } = el.dataset
    if (hero) return pick(hero)
    if (face) {
      find(picked).face = /^\d$/.test(face) ? +face : face
      gallery = false
      save()
      render()
      page.scrollTop = 0
      if (seat(picked) >= 0) wear()
      return
    }
    if (place) return trade(picked, state.seats[+place])
    if (act === 'done') page.close()
    if (act === 'gallery') {
      gallery = true
      render()
      page.scrollTop = 0
    }
    if (act === 'shut') {
      gallery = false
      render()
    }
    if (act === 'paint') paint()
    if (act === 'connect') join()
    if (act === 'picture') page.querySelector('[type=file]').click()
    if (act === 'create') {
      const h = tidy({
        id: 'h' + Date.now().toString(36),
        name: t('New hero'),
        health: 20,
        most: 20,
        armour: 10,
        face: state.heroes.length % 4,
      })
      state.heroes.push(h)
      save()
      pick(h.id)
      const n = page.querySelector('[data-field=name]')
      n.focus()
      n.select()
    }
    if (act === 'delete') {
      if (!sure) {
        sure = true
        render()
        return
      }
      state.heroes = state.heroes.filter((h) => h.id !== picked)
      note(picked, { words: '', ...OVER })
      save()
      pick(state.seats[0])
    }
  })
  page.addEventListener('input', (e) => {
    if ('wish' in e.target.dataset) {
      note(picked, { words: e.target.value })
      return
    }
    const k = e.target.dataset.field
    if (!k) return
    const h = find(picked)
    h[k] = e.target.type === 'number' ? number(e.target.value) : clean(e.target.value, e.target.maxLength)
    if (k === 'name' || k === 'kind') relabel()
    account?.keep() // the account has the words while they are typed
  })
  page.addEventListener('change', (e) => {
    if (e.target.type === 'file') {
      upload(e.target.files[0])
      return
    }
    if (!e.target.dataset.field) return
    const h = find(picked)
    if (!h.name.trim()) h.name = t('Hero')
    e.target.value = h[e.target.dataset.field]
    relabel()
    save()
    if (e.target.dataset.field === 'name' && seat(h.id) >= 0) wear()
  })
  // Drag a card onto another one. A tap still opens the profile.
  page.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('[data-hero]')
    if (el && e.button === 0) drag = { id: el.dataset.hero, el, x: e.clientX, y: e.clientY, pointer: e.pointerId }
  })
  const under = (e) =>
    page.contains(document.elementFromPoint(e.clientX, e.clientY)) &&
    document.elementFromPoint(e.clientX, e.clientY).closest('[data-slot]')
  window.addEventListener('pointermove', (e) => {
    if (!drag || drag.pointer !== e.pointerId) return
    if (!drag.on) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 9) return
      drag.on = true
      const r = drag.el.getBoundingClientRect(),
        c = drag.el.cloneNode(true)
      c.className += ' flying'
      c.style.width = r.width + 'px'
      c.style.height = r.height + 'px'
      drag.dx = drag.x - r.x
      drag.dy = drag.y - r.y
      drag.el.closest('.places,.reserve').append(c)
      drag.copy = c
      drag.el.classList.add('lifted')
    }
    drag.copy.style.transform = `translate(${e.clientX - drag.dx}px,${e.clientY - drag.dy}px)`
    const to = under(e),
      ok = to && to.dataset.slot !== drag.id && (seat(drag.id) >= 0 || seat(to.dataset.slot) >= 0)
    page.querySelectorAll('.landing').forEach((n) => n.classList.remove('landing'))
    if (ok) to.classList.add('landing')
  })
  const drop = (e, cancelled) => {
    if (!drag || drag.pointer !== e.pointerId) return
    const d = drag
    drag = null
    if (!d.on) return
    d.copy.remove()
    d.el.classList.remove('lifted')
    page.querySelectorAll('.landing').forEach((n) => n.classList.remove('landing'))
    // The browser sends a click after a mouse drag: it must not open a profile.
    page.dataset.dropped = '1'
    setTimeout(() => delete page.dataset.dropped, 60)
    const to = !cancelled && under(e)
    if (to) trade(d.id, to.dataset.slot)
    else render()
  }
  window.addEventListener('pointerup', (e) => drop(e))
  window.addEventListener('pointercancel', (e) => drop(e, true))
  page.addEventListener('close', () => {
    sure = false
    save()
  })
  wear()
  const learn = async () => {
    can = await again()
    if (can) {
      const had = new Set(mine.map((m) => m.id))
      mine.push(...can.faces.filter((m) => !had.has(m.id)))
      if (page.open && !typing()) render()
    }
  }
  if (served) {
    account.start()
    resume()
    host().then((h) => {
      if (h) {
        can = h
        mine.push(...h.faces.filter((f) => !mine.some((m) => m.id === f.id)))
      }
    })
  }
  page.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act^=keep]')?.dataset.act
    if (act) account?.answer(act === 'keepYes')
  })
  return {
    open() {
      const last = wishes().open
      picked = find(last) ? last : state.seats[0]
      gallery = false
      if (served) {
        resume()
        learn()
      }
      render()
      page.showModal()
      page.scrollTop = 0
    },
    debug: () => ({
      seats: [...state.seats],
      heroes: state.heroes.map((h) => ({ ...h, face: typeof h.face === 'string' ? 'own' : h.face })),
    }),
  }
}
