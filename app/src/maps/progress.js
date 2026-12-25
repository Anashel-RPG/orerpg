// The progress of a map, inside the bar at the bottom right. A click opens the picture, the time and the four stages.
import { t } from '../french.js'
import { ico } from '../icons.js'
import { safe } from '../table/effects.js'
// Each stage, its name, the picture it leaves, and its usual share of the road.
const STAGES = [
  ['read', 'Reading', 'original', 77],
  ['model', '3D model', 'model', 291],
  ['paint', 'The painting', 'painted', 191],
  ['finish', 'Finishing', '', 12],
]
const CAPTION = { read: 'Your file', model: '3D model', paint: 'The painting' }
const clock = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const put = (el, html) => {
  if (el.was !== html) el.innerHTML = el.was = html
}
const within = (v) => Math.min(1, Math.max(0, v || 0))
// The stages of a job, from the steps the server names. An older server names none.
export function stages(j) {
  return STAGES.flatMap(([id, name, , usual]) => {
    const own = (j.steps || []).filter((s) => s.stage === id)
    if (!own.length) return []
    const now = own.find((s) => s.state === 'now'),
      done = own.every((s) => s.state === 'done'),
      began = now || own.some((s) => s.state === 'done'),
      state = done ? 'done' : !began ? 'next' : j.state === 'failed' ? 'stop' : 'now'
    return [{ id, name, usual, state, step: now?.step || '', seconds: own.reduce((n, s) => n + (s.seconds || 0), 0) }]
  })
}
// Which part of its stage the running step belongs to.
function where(s) {
  if (s.step === 'Looking closer at each room') return t('room by room')
  if (s.id !== 'model' && s.id !== 'paint') return ''
  return t(/ 15 degrees$/.test(s.step) ? 'view 2 of 2' : 'view 1 of 2')
}
export function progress({ price }) {
  const bar = document.createElement('button'),
    rule = document.createElement('i'),
    panel = document.createElement('section'),
    said = document.getElementById('making')
  bar.id = 'progress'
  bar.type = 'button'
  bar.setAttribute('aria-controls', 'progressPanel')
  bar.innerHTML =
    '<img alt=""><span class="w"><b></b><em></em></span><span class="flag"></span><span class="line"></span>'
  panel.id = 'progressPanel'
  panel.innerHTML =
    '<figure><div class="marks"></div><figcaption></figcaption></figure><div class="side"><h2></h2><div class="top"></div><ol></ol><p class="found"></p></div>'
  bar.hidden = rule.hidden = panel.hidden = true
  const [small, words, flag, line] = bar.children,
    [name, note] = words.children,
    $ = (q) => panel.querySelector(q),
    figure = $('figure'),
    marks = $('.marks'),
    list = $('ol')
  let j = null,
    at = 0,
    from = 0, // when the work began, on this page's clock
    timer = 0,
    open = null,
    given = '',
    shown = '',
    look = '', // the stage whose picture was asked for
    parts = {}
  const running = () => j.state === 'running'
  const far = () => (running() ? (performance.now() - at) / 1000 : 0)
  function pictures() {
    const has = given ? { read: given } : {}
    for (const p of j.pictures || []) {
      const stage = STAGES.find((s) => s[2] === p.name)
      if (stage && /^\/jobs\//.test(p.url)) has[stage[0]] = p.url
    }
    return has
  }
  // A new picture is drawn over the old one. The caption changes with the picture, never before it.
  function picture(id, url) {
    if (!url || url === shown) return
    const next = new Image(),
      first = !shown
    next.alt = ''
    next.src = shown = url
    next.decode().then(
      () => {
        if (shown !== url) return
        const under = [...figure.querySelectorAll('img')],
          clear = () => under.forEach((i) => i.remove())
        if (id === 'read' && !j.facts) figure.style.setProperty('--r', next.naturalWidth / next.naturalHeight)
        marks.before(next)
        figure.dataset.view = id
        $('figcaption').textContent = t(CAPTION[id])
        tick()
        if (first || calm() || panel.hidden) return clear()
        next
          .animate(
            { clipPath: ['inset(0 100% 0 0)', 'inset(0 0 0 0)'] },
            { duration: 1100, easing: 'cubic-bezier(.6,0,.2,1)' },
          )
          .finished.then(clear, clear)
      },
      // It is asked again with the next answer.
      () => shown === url && (shown = ''),
    )
  }
  // What was found on the file: the rooms are outlined and a dot stands on each object.
  function found() {
    const f = j.facts,
      [w, h] = f?.grid || [],
      x = (v) => within(v / w) * 100 + '%',
      y = (v) => within(v / h) * 100 + '%'
    if (f) figure.style.setProperty('--r', w / h)
    put(
      marks,
      f
        ? (f.zones || [])
            .map(
              ([n, a, b, c, d]) =>
                `<span class="room" style="left:${x(a)};top:${y(b)};width:${x(c - a)};height:${y(d - b)}"><b>${safe(String(n))}</b></span>`,
            )
            .join('') +
            (f.spots || [])
              .map(
                ([n, a, b]) => `<span class="dot" style="left:${x(a)};top:${y(b)}" data-n="${safe(String(n))}"></span>`,
              )
              .join('')
        : '',
    )
    fit()
    const count = (n, one, many) => `<b>${Number(n)}</b> ${t(n === 1 ? one : many)} `
    put(
      $('.found'),
      (f ? count(f.rooms.length, 'room', 'rooms') + count(f.objects, 'object', 'objects') : '') +
        (j.dollars > 0 ? `<span>${price(j.dollars)}</span>` : ''),
    )
  }
  // A name that would leave the picture ends at the right edge of its room.
  function fit() {
    for (const b of marks.querySelectorAll('.room b'))
      b.classList.toggle('end', b.parentNode.offsetLeft + b.offsetWidth > marks.clientWidth)
  }
  new ResizeObserver(fit).observe(marks)
  // Runs between two answers of the server too, so that the clock moves.
  function tick() {
    const road = stages(j),
      past = far(),
      now = road.find((s) => s.state === 'now'),
      waits = running() && road.length > 0 && !now && road[0].state === 'next',
      left = j.left > 0 && !waits ? Math.max(1, Math.ceil((j.left - past) / 60)) + ' min' : '',
      place = j.place ? t('place') + ' ' + Number(j.place) : '',
      state = now ? t(now.name) : waits ? t('Waiting') : t(j.step || 'Starting'),
      end = left || (waits ? place : '')
    put(
      note,
      j.state === 'done'
        ? t('Map ready')
        : j.state === 'failed'
          ? t('Stopped')
          : end
            ? `<span>${safe(state)} · </span>${end}`
            : safe(state),
    )
    // The line: one part for each stage, or a single one when the server names no stage.
    let later = road.reduce((n, s) => n + (s.state === 'next' ? s.usual : 0), 0)
    const filled = road.length
      ? road.map((s) => {
          const spent = s.seconds + past
          if (s.state === 'now')
            parts[s.id] = Math.max(parts[s.id] || 0, within(spent / (spent + Math.max(2, j.left - past - later))))
          return s.state === 'done' ? 1 : s.state === 'next' ? 0 : parts[s.id] || 0
        })
      : [within(j.part)]
    if (line.children.length !== filled.length)
      line.innerHTML = filled.map((_, i) => `<u style="flex:${road[i]?.usual || 1}"><s></s></u>`).join('')
    filled.forEach((v, i) => (line.children[i].firstElementChild.style.width = v * 100 + '%'))
    const seconds = running() ? (performance.now() - from) / 1000 : j.seconds,
      since = j.seconds == null ? '' : `<dl><dt>${t('Elapsed')}</dt><dd>${clock(Math.max(0, seconds))}</dd></dl>`
    put(
      $('.top'),
      j.state === 'failed'
        ? `<p class="why">${safe(t(j.error))}${road.length ? `<br><b>${t('No map is counted.')}</b>` : ''}</p>`
        : j.state === 'done'
          ? open
            ? `<button type="button" class="go">${t('Open the map')}</button>`
            : ''
          : (left
              ? `<dl><dt>${t('Time left, about')}</dt><dd class="big">${left}</dd></dl>`
              : `<dl><dt>${waits && place ? t('Waiting') : ''}</dt><dd>${safe(waits && place ? place : state)}</dd></dl>`) +
            since,
    )
    const has = pictures()
    if (list.children.length !== road.length)
      list.innerHTML = road
        .map(
          (s) =>
            `<li><button type="button" data-stage="${s.id}"><span class="sign"></span><span class="n"></span><span class="d"></span></button></li>`,
        )
        .join('')
    road.forEach((s, i) => {
      const b = list.children[i].firstElementChild,
        [sign, n, d] = b.children,
        seen = figure.dataset.view === s.id,
        more = s.state === 'now' ? where(s) : ''
      b.className = s.state + (seen ? ' seen' : '')
      b.disabled = !has[s.id]
      b.setAttribute('aria-pressed', seen)
      b.style.setProperty('--p', filled[i])
      put(sign, s.state === 'done' ? ico('done') : s.state === 'stop' ? ico('close') : '')
      put(n, t(s.name) + (more ? ` <em>${more}</em>` : ''))
      put(
        d,
        s.state === 'next' ? '' : s.state === 'stop' ? t('Stopped') : clock(s.seconds + (s.state === 'now' ? past : 0)),
      )
    })
  }
  function draw() {
    const has = pictures(),
      last = has.paint ? 'paint' : has.model ? 'model' : 'read',
      view = has[look] ? look : last,
      reads = stages(j).some((s) => s.id === 'read' && s.state === 'now')
    bar.className = panel.className = j.state
    name.textContent = $('h2').textContent = j.title
    panel.setAttribute('aria-label', j.title)
    if (has[last] && small.getAttribute('src') !== has[last]) small.src = has[last]
    small.hidden = !has[last]
    figure.classList.toggle('scan', running() && reads && !j.facts)
    put(flag, j.state === 'done' ? ico('done') : j.state === 'failed' ? ico('close') : '')
    found()
    tick()
    picture(view, has[view])
    figure.hidden = !has[view]
    const word = note.textContent
    bar.setAttribute('aria-label', j.title + ' · ' + word)
    // Read aloud when the stage changes, never at each minute.
    const news = j.title + ' · ' + (running() ? word.split(' · ')[0] : word)
    if (said.textContent !== news) said.textContent = news
  }
  function toggle(on) {
    if (on === !panel.hidden) return
    panel.hidden = !on
    bar.setAttribute('aria-expanded', on)
    look = ''
    draw()
    if (on && !calm())
      panel.animate({ transform: ['translateY(16px)', 'none'], opacity: [0, 1] }, { duration: 200, easing: 'ease-out' })
  }
  function clear() {
    panel.hidden = bar.hidden = rule.hidden = true
    bar.setAttribute('aria-expanded', false)
    clearInterval(timer)
    open = null
    said.textContent = ''
  }
  bar.onclick = () => {
    // Once its reason is read, a map that stopped leaves the bar.
    if (j.state === 'failed' && !panel.hidden) clear()
    else toggle(panel.hidden)
  }
  panel.onclick = (e) => {
    const b = e.target.closest('[data-stage]')
    if (b) {
      look = b.dataset.stage
      draw()
    } else if (e.target.closest('.go')) {
      const go = open
      clear()
      go()
    }
  }
  return {
    begin(title, image = '') {
      j = { title, state: 'running', step: '', part: 0 }
      given = image
      shown = look = ''
      open = null
      parts = {}
      from = at = performance.now()
      figure.querySelectorAll('img').forEach((i) => i.remove())
      delete figure.dataset.view
      clearInterval(timer)
      timer = setInterval(tick, 250)
      bar.hidden = rule.hidden = false
      bar.setAttribute('aria-expanded', !panel.hidden)
      draw()
    },
    show(v) {
      j = v
      at = performance.now()
      // The server rounds its seconds. The clock moves only when it is really wrong.
      const began = at - (v.seconds || 0) * 1000
      if (Math.abs(began - from) > 2000) from = began
      draw()
    },
    end(more, enter = null) {
      clearInterval(timer)
      j = { ...j, ...more }
      open = enter
      draw()
    },
    clear,
    // The bar is drawn again often. The same pieces go back into it.
    mount(dock) {
      dock.lastElementChild.prepend(bar, rule)
      dock.append(panel)
    },
    // Escape closes the panel first.
    close() {
      if (panel.hidden || !panel.offsetParent) return false
      toggle(false)
      bar.focus({ preventScroll: true })
      return true
    },
  }
}
