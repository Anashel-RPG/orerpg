// Takes the guide's pictures of the app again, in English and in French, and measures where the numbers go.
// node app/guide/shoot.cjs [names…]   It needs Chrome and a fresh build: npm run build.
const { chromium } = require('playwright'),
  { spawn } = require('node:child_process'),
  path = require('node:path'),
  fs = require('node:fs')
const root = path.resolve(__dirname, '../..'),
  out = path.join(__dirname, 'pictures'),
  only = process.argv.slice(2),
  SIZE = { width: 1220, height: 871 },
  SHARP = 1.4
const words = {
  en: { effect: 'Beacon', steps: ['The plan', 'The model', 'The board'] },
  fr: { effect: 'Balise', steps: ['Le plan', 'La maquette', 'La carte'] },
}
const serve = () =>
  new Promise((yes, no) => {
    const s = spawn(process.execPath, ['server/server.mjs'], {
      cwd: root,
      env: { ...process.env, PORT: '0', ORRERY_ENV: path.join(root, 'no-such-file') },
    })
    s.stdout.on('data', (d) => {
      const m = String(d).match(/localhost:(\d+)/)
      if (m) yes({ s, at: 'http://localhost:' + m[1] })
    })
    s.on('exit', (c) => no(Error('The server stopped: ' + c)))
  })
async function tour(browser, at, lang) {
  const pins = {},
    shots = {},
    c = await browser.newContext({ viewport: SIZE, deviceScaleFactor: SHARP, locale: lang })
  const p = await c.newPage(),
    studio = await c.newPage()
  p.setDefaultTimeout(15000)
  const faults = []
  p.on('pageerror', (e) => faults.push(e.message))
  await p.goto(`${at}/?qa&lang=${lang}`)
  await p.waitForFunction(() => window.lab)
  await p.waitForTimeout(2500)
  const wait = (n) => p.waitForTimeout(n),
    at_ = (id, q = p) => q.locator(`[data-do="${id}"]:visible`).first(),
    tap = async (id) => {
      await at_(id).click()
      await wait(150)
    }
  // Opens a page of the Tools drawer, wherever the drawer stands.
  const tools = async (id) => {
    for (let i = 0; i < 3 && !(await at_(id).isVisible()); i++)
      await tap((await at_('back').isVisible()) ? 'back' : 'tools')
    await tap(id)
  }
  const state = () => p.evaluate(() => ({ ...lab.ui.debug(), focus: lab.S.focus }))
  // A square of the map on the game master's screen, then on Ilyra's.
  const square = async (x, z) => {
    const { focus, scale } = await state()
    return [SIZE.width / 2 + (x - focus[0]) * scale, SIZE.height / 2 + (z - focus[1]) * scale]
  }
  const hers = async (x, z) => {
    const s = (await state()).seats[1]
    return [s.w / 2 + (x - s.x) * s.k, s.h / 2 + (z - s.z) * s.k]
  }
  const hit = async (x, z) => {
    await p.mouse.click(...(await square(x, z)))
    await wait(300)
  }
  // A number stands beside what it names, so that the control stays readable.
  const beside = async (what, side = 'below', q = p) => {
    if (Array.isArray(what)) return what
    const it = typeof what === 'string' ? at_(what, q) : what
    await it.waitFor({ state: 'visible' })
    const b = await it.boundingBox(),
      m = 34
    return {
      below: [b.x + b.width / 2, b.y + b.height + m],
      above: [b.x + b.width / 2, b.y - m],
      left: [b.x - m, b.y + b.height / 2],
      right: [b.x + b.width + m, b.y + b.height / 2],
      on: [b.x + b.width / 2, b.y + b.height / 2],
    }[side]
  }
  const mark = (name, list) =>
    (pins[name] = list.map(([x, y]) => [
      Math.round((x / SIZE.width) * 1000) / 10,
      Math.round((y / SIZE.height) * 1000) / 10,
    ]))
  const keep = async (name, q = p, ms = 500, rest = [SIZE.width / 2, SIZE.height / 2 - 60]) => {
    if (q === p) await p.mouse.move(...rest)
    await wait(ms)
    shots[name] = await q.screenshot()
  }
  const window_ = async (id) => {
    const [q] = await Promise.all([p.waitForEvent('popup'), at_(id).click()])
    q.on('pageerror', (e) => faults.push(e.message))
    await q.setViewportSize(SIZE)
    if (id === 'seat1') await p.waitForFunction((w) => lab.ui.debug().seats[1]?.w === w, SIZE.width)
    await wait(1200)
    return q
  }

  await keep('desktop')
  mark('desktop', [await beside('tools'), await beside('near', 'above'), await beside('table')])

  await tap('near')
  await wait(900)
  await p.mouse.click(...(await square(6.5, 12.5)))
  await keep('focus', p, 500, await square(6.5, 10.5))
  mark('focus', [await square(6.5, 11.5), await square(5.5, 10.5), await beside('cancel', 'right')])
  await tap('cancel')
  await tap('areas')
  await tap('area3')
  await wait(900)

  await tap('areas')
  const garden = at_('area6')
  await garden.scrollIntoViewIfNeeded()
  await keep('areas')
  mark('areas', [await beside('areas', 'right'), await beside(garden, 'above'), await beside('table')])
  await tap('closeRail')

  // Ilyra's own window.
  await tap('table')
  await tap('players')
  await keep('players')
  mark('players', [
    await beside('players').then(([x, y]) => [x, y - 14]),
    await beside('seat1', 'left'),
    await beside('grant1', 'on').then(([x, y]) => [x, y + 33]),
  ])
  const w = await window_('seat1')
  const me = w.locator('#me')
  await keep('seat', w, 1200)
  mark('seat', [await beside(me), await beside(w.locator('#play')), await beside(w.locator('#expand'), 'above')])
  await tap('grant1')
  await keep('paused', w)
  mark('paused', [
    await beside(me),
    await beside(w.locator('#play')),
    await hers(6.5, 12.5).then(([x, y]) => [x, y + 62]),
  ])
  await tap('grant1')
  await w.locator('#look').click()
  await w.mouse.move(560, 430)
  await w.mouse.down()
  await w.mouse.move(360, 520, { steps: 8 })
  await w.mouse.up()
  await keep('look', w, 1200)
  mark('look', [[760, 560], await hers(8, 12.5).then(([x, y]) => [x + 46, y]), await beside(me)])
  await me.click()
  await wait(900)
  await w.locator('#play').click()

  // The dice, privately on each side.
  await w.locator('#rollPlayer').click()
  await w.locator('[data-die="6"]').click()
  await w.locator('#diceVal0').fill('3')
  await w.locator('#diceVal1').fill('2')
  await w.locator('.rollNow').click()
  await w.waitForFunction(() => document.querySelector('.dieSurface canvas')?.dataset.landed)
  await keep('dice', w, 1500)
  await w.keyboard.press('Escape')
  await tap('close')
  await tools('dice')
  await p.locator('[data-die="20"]').click()
  for (let i = 1; i <= 3; i++) {
    await p.locator('.rollNow').click()
    await p.waitForFunction(() => document.querySelector('.dieSurface canvas')?.dataset.landed)
    await wait(i * 300)
  }
  await keep('gm-dice')
  await p.keyboard.press('Escape')

  // An encounter behind the closed door.
  await tools('bestiary')
  await tap('stamp2')
  await hit(12.5, 13.5)
  await hit(13.5, 15.5)
  await tap('cancel')
  if (!(await at_('category1').isVisible())) await tools('bestiary')
  await tap('category1')
  await tap('stamp6')
  await hit(10.5, 10.5)
  await tap('cancel')
  if (!(await at_('category0').isVisible())) await tools('bestiary')
  await tap('category0')
  await keep('figures')
  mark('figures', [
    await beside('stamp2', 'right').then(([x, y]) => [x + 22, y]),
    await beside('category1', 'above').then(([x, y]) => [x, y + 15]),
    await beside('category2', 'right').then(([x, y]) => [x + 22, y]),
  ])
  await tools('effects')
  await p.locator('#fx0').fill(words[lang].effect)
  await p.locator('#reach0').fill('4')
  await p.locator('#reach0').blur()
  await keep('effects')
  mark('effects', [
    await beside(p.locator('#fx0'), 'above').then(([x, y]) => [x + 40, y + 6]),
    await beside(p.locator('#reach0'), 'right').then(([x, y]) => [x + 30, y]),
    await beside('saveFX'),
  ])

  // The door, seen from both sides.
  await tools('place')
  await tap('gates')
  await wait(400)
  await hit(8, 12.6)
  await wait(1300)
  if (!(await p.evaluate(() => lab.S.doors[0].unlatched))) throw Error('The door did not open')
  const doors = await p.evaluate(() => lab.S.doors.map((d) => ({ keys: Object.keys(d), x: d.x, z: d.z })))
  const shut = doors.slice(1).find((d) => Number.isFinite(d.x) && Number.isFinite(d.z))
  await keep('gates', p, 2600)
  mark('gates', [
    shut ? await square(shut.x, shut.z).then(([x, y]) => [x + 44, y]) : [500, 60],
    await square(8.6, 13.6).then(([x, y]) => [x + 10, y + 66]),
    await square(9.6, 12.2),
  ])
  await tap('cancel')
  await keep('door', w, 1200)
  const button = w.locator('#operate')
  mark('door', [
    await hers(8.8, 13.9).then(([x, y]) => [x, y + 30]),
    await beside(button, 'right'),
    await beside(w.locator('#play')),
  ])
  const open = shots.door
  await button.click()
  await wait(2300)
  const shutView = await w.screenshot()
  await button.click()
  await wait(1500)

  // The first wolf, still hidden.
  await hit(12.5, 13.5)
  await keep('selection', p, 500, await square(12.5, 13.5))
  mark('selection', [
    await square(12.5, 13.5).then(([x, y]) => [x - 52, y]),
    await beside('reveal', 'above'),
    await beside('hurt', 'above'),
  ])
  await tap('cancel')

  // Ilyra walks. A tap on a taken square gives the message.
  await w.mouse.click(...(await hers(10.5, 12.5)))
  await p.waitForFunction(() => !lab.ui.walk.trip() && lab.S.pieces[1].x === 10.5)
  await wait(900)
  // The message stays for a moment only: on a busy computer it may need another try.
  const taken = await hers(4.5, 12.5),
    tip = w.locator('#tip')
  for (let i = 0; i < 6; i++) {
    await w.mouse.click(...taken)
    await tip.waitFor({ state: 'visible' })
    const says = await beside(tip, 'above')
    await keep('fog', w, 50)
    mark('fog', [await beside(w.locator('#play')), await hers(11.5, 11.5), says])
    if (await tip.isVisible()) break
  }

  // The public screen and its frame.
  await tap('table')
  await tap('table')
  await keep('projector')
  mark('projector', [
    await beside(p.locator('#preview'), 'left'),
    await beside('connect', 'left'),
    await beside('freeze', 'below'),
  ])
  const tv = await window_('connect')
  await wait(900)
  const live = { gm: await p.screenshot(), tv: await tv.screenshot(), player: await w.screenshot() }
  if (
    !(await at_('fixed')
      .isVisible()
      .catch(() => false))
  )
    await tap('camera')
  await tap('fixed')
  await keep('camera')
  mark('camera', [await beside('follow', 'left'), await beside('pick', 'left'), await beside('apply', 'above')])
  await tap('discard')
  await tap('close')

  // A map that arrives as a file.
  await p.evaluate(() => {
    const t = new DataTransfer()
    t.items.add(new File(['{}'], 'hall-of-stars-r2.orrery'))
    for (const e of ['dragenter', 'dragover'])
      document.body.dispatchEvent(new DragEvent(e, { dataTransfer: t, bubbles: true, cancelable: true }))
  })
  await keep('drop')
  await p.evaluate(() =>
    document.body.dispatchEvent(new DragEvent('dragleave', { bubbles: true, dataTransfer: new DataTransfer() })),
  )
  await tap('maps')
  const [picker] = await Promise.all([p.waitForEvent('filechooser'), at_('importPack').click()])
  await picker.setFiles(path.join(root, 'examples/hall-of-stars-r2.orrery'))
  await p.waitForFunction(() => lab.ui.debug().map === 4)
  await wait(900)
  await tap('closeRail')
  await tap('full')
  await tools('place')
  await tap('grid')
  await tap('close')
  await keep('registration', p, 1200)
  await tap('table')
  await keep('send', p, 1200)
  await tap('apply')
  await p.waitForFunction(() => lab.ui.debug().seats[1].map === 4)
  await keep('received', w, 2400)

  // Three pictures put together from the others.
  const src = (b) => 'data:image/png;base64,' + b.toString('base64'),
    file = (n) => 'data:image/webp;base64,' + fs.readFileSync(path.join(out, n + '.webp')).toString('base64')
  const compose = async (name, width, height, html) => {
    await studio.setViewportSize({ width, height })
    await studio.setContent('<style>*{box-sizing:border-box}body{margin:0;overflow:hidden}</style>' + html)
    await studio.evaluate(() => Promise.all([...document.images].map((i) => i.decode())))
    shots[name] = await studio.screenshot()
  }
  const compass = (x) =>
    `<svg style="position:absolute;left:${x}px;top:86px" width="240" height="240" viewBox="-120 -120 240 240" fill="none" stroke="#8b7a4e" stroke-width="1" opacity=".75"><circle r="108"/><circle r="96"/><path d="M0-68 12-28 48-48 28-12 68 0 28 12 48 48 12 28 0 68-12 28-48 48-28 12-68 0-28-12-48-48-12-28Z"/><path d="M0-118V-96M0 118V96M-118 0H-96M118 0H96"/></svg>`
  const tablet = (x, b) =>
    `<div style="position:absolute;left:${x}px;top:276px;width:544px;height:388px;border-radius:24px;border:3px solid #a99468;background:#05080c;padding:13px;box-shadow:0 14px 30px #000a"><img src="${src(b)}" style="width:100%;height:100%;object-fit:cover;border-radius:8px"></div>`
  await compose(
    'devices',
    1220,
    687,
    `<div style="position:relative;width:1220px;height:687px;background:linear-gradient(#0a1626,#163350 54%,#070d16 54%)">${compass(63)}${compass(917)}
     <div style="position:absolute;left:297px;top:18px;width:626px;height:362px;border:3px solid #6d7278;border-radius:6px;background:#05080c;padding:6px"><img src="${src(live.tv)}" style="width:100%;height:100%;object-fit:cover"></div>
     ${tablet(46, live.gm)}${tablet(630, live.player)}</div>`,
  )
  await compose(
    'visibility',
    1220,
    436,
    `<div style="display:flex;gap:10px;width:1220px;height:436px;background:#fff">${[open, shutView].map((b) => `<img src="${src(b)}" style="width:605px;height:436px;object-fit:cover">`).join('')}</div>`,
  )
  await compose(
    'steps',
    1220,
    1173,
    `<div style="width:1220px;height:1173px;padding:4px 86px 0 52px;background:linear-gradient(#0a1626,#17344f 50%,#0a1626)">${[
      file('layout'),
      file('clay'),
      src(shots.registration),
    ]
      .map(
        (b, i) =>
          `<div style="display:flex;align-items:center;gap:76px;height:388px"><img src="${b}" style="width:576px;height:324px;object-fit:cover;border-radius:10px"><p style="flex:1;margin:0;padding-bottom:30px;border-bottom:3px solid #a98f5a;font:52px Georgia,serif;color:#ecd9a0;white-space:nowrap"><span style="display:inline-block;width:84px">${['I', 'II', 'III'][i]}</span>${words[lang].steps[i]}</p></div>`,
      )
      .join('')}</div>`,
  )
  // Chrome writes the WebP files itself, so nothing else has to be installed.
  fs.mkdirSync(path.join(out, lang), { recursive: true })
  for (const [name, b] of Object.entries(shots)) {
    if (only.length && !only.includes(name)) continue
    const webp = await studio.evaluate(async (u) => {
      const i = new Image()
      i.src = u
      await i.decode()
      const c = document.createElement('canvas')
      c.width = i.naturalWidth
      c.height = i.naturalHeight
      c.getContext('2d').drawImage(i, 0, 0)
      return c.toDataURL('image/webp', 0.76).split(',')[1]
    }, src(b))
    fs.writeFileSync(path.join(out, lang, name + '.webp'), Buffer.from(webp, 'base64'))
  }
  if (faults.length) throw Error(lang + ': ' + faults[0])
  await c.close()
  return pins
}
;(async () => {
  const { s, at } = await serve(),
    browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined, args: ['--mute-audio'] })
  try {
    const [en, fr] = await Promise.all(['en', 'fr'].map((l) => tour(browser, at, l)))
    for (const f of ['chapters', 'player', 'creator']) {
      const at = path.join(__dirname, f + '.json'),
        book = JSON.parse(fs.readFileSync(at, 'utf8'))
      for (const c of book) if (en[c.picture]) c.pins = { en: en[c.picture], fr: fr[c.picture] }
      fs.writeFileSync(at, JSON.stringify(book, null, 2) + '\n')
    }
    if (process.env.PINS) fs.writeFileSync(process.env.PINS, JSON.stringify({ en, fr }))
    console.log(fs.readdirSync(path.join(out, 'en')).length + ' pictures in each language')
  } finally {
    await browser.close()
    s.kill()
  }
})().catch((e) => {
  console.error(e.stack.slice(0, 900))
  process.exit(1)
})
