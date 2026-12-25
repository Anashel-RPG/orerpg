// Exercise the actual console, player seat and separate public view in isolated Chrome.
const { chromium } = require('playwright'),
  fs = require('fs'),
  path = require('path'),
  assert = require('node:assert/strict')
const file = path.resolve(process.argv[3] || path.join(__dirname, '../../dist-file/Orrery.html')),
  out = path.resolve(process.argv[2] || path.join(__dirname, '../results/chambers'))
fs.mkdirSync(out, { recursive: true })
const r = {
  environment: 'Local Chromium, touch and pointer, one player, one spectator, one host',
  checks: [],
  errors: [],
}
function ok(name, value) {
  assert(value, name)
  r.checks.push(name)
}
;(async () => {
  const b = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome', args: ['--mute-audio'] })
  try {
    const c = await b.newContext({ hasTouch: true, viewport: { width: 1194, height: 834 }, deviceScaleFactor: 1 })
    c.on('page', (q) => {
      q.setDefaultTimeout(9200)
      q.on('pageerror', (e) => r.errors.push(e.stack.slice(0, 240)))
      q.on('console', (m) => {
        if (m.type() === 'error') r.errors.push(m.text().slice(0, 210))
      })
    })
    const p = await c.newPage(),
      url = await require('./local-game.cjs')(b, file)
    await p.goto(url + '?qa#collection')
    await p.waitForFunction(() => window.lab)
    const act = (id) =>
      p
        .locator('[data-do="' + id + '"]:visible')
        .first()
        .tap()
    const shot = async (q, n) => {
      await q.waitForTimeout(395)
      await q.screenshot({ path: path.join(out, n + '.jpg'), quality: 92 })
    }
    const get = () => p.evaluate(() => lab.ui.debug())
    const dm = async (x, z) => {
      const { camera, scale, map } = await get()
      if (map === 4) {
        x += 16
        z += 18
      }
      return [597 + (x - camera[0]) * scale, 417 + (z - camera[1]) * scale]
    }
    const pop = async (id) => (await Promise.all([p.waitForEvent('popup'), act(id)]))[0]
    await p.tap('.vista[data-i="2"]')
    await p.waitForFunction(() => lab.ui.debug().map === 4)
    await shot(p, 'bell')
    const hover = await dm(9, 9)
    await p.mouse.move(...hover)
    await p.waitForFunction(() => document.querySelector('#glass').dataset.door === 'Ouvrir la porte')
    ok('Hover on a closed gate', await p.locator('#glass').evaluate((el) => getComputedStyle(el).cursor === 'pointer'))
    await p.mouse.move(90, 245)
    await p.touchscreen.tap(...(await dm(16, 9)))
    await shot(p, 'ring')
    await p.touchscreen.tap(...(await dm(5.5, 7.5)))
    await p.touchscreen.tap(...(await dm(10.5, 9.5)))
    ok('Closed door blocks movement', !(await get()).walking && (await get()).heroes[0][0] === 21.5)
    await p.keyboard.press('Escape')
    await act('tools')
    await act('spell0')
    const s = await get()
    ok('The entry room bounds spell targets', s.aimCells.length > 2 && s.aimCells.every(([x]) => x < 25))
    await p.touchscreen.tap(...(await dm(6.5, 9.5)))
    ok('Cast on a valid square', (await get()).mode === '')
    await act('table')
    await act('apply')
    await act('table')
    const screen = await pop('connect')
    await screen.setViewportSize({ width: 1280, height: 720 })
    await act('players')
    const seat = await pop('seat3')
    await seat.setViewportSize({ width: 1024, height: 768 })
    await seat.waitForSelector('#operate:visible')
    await p.waitForFunction(() => lab.ui.debug().seats[3]?.w === 1024)
    const hit = async (x, z) => {
      const s = (await get()).seats[3]
      if (s.map === 4) {
        x += 16
        z += 18
      }
      await seat.touchscreen.tap(s.w / 2 + (x - s.x) * s.k, s.h / 2 + (z - s.z) * s.k)
    }
    await shot(seat, 'sealed')
    await hit(11.5, 9.5)
    ok('Player cannot walk through a closed door', !(await get()).walking && (await get()).heroes[3][0] === 23.5)
    await seat.tap('#operate')
    await p.waitForFunction(() => lab.ui.debug().doors[0])
    await p.waitForTimeout(980)
    await shot(seat, 'gate')
    await shot(screen, 'revealed')
    await hit(10.5, 9.5)
    await p.waitForFunction(() => lab.ui.debug().heroes[3][0] === 26.5)
    ok('Player opens the door and crosses', (await get()).heroes[3][1] === 27.5)
    await shot(seat, 'crossing')
    await p.keyboard.press('Escape')
    await act('maps')
    await act('kit1')
    await p.waitForFunction(() => lab.ui.debug().map === 5)
    ok('New dungeon private until shared', (await get()).seats[3].map === 4)
    ok('A map opens on the party', !(await p.locator('#trail').isVisible()))
    await p.evaluate(() => {
      lab.S.focus = [32, 27]
    })
    await p.waitForTimeout(300)
    await p.touchscreen.tap(...(await dm(32, 27)))
    await shot(p, 'dial')
    await act('regroup')
    await shot(p, 'arrival')
    ok(
      'Off-screen party shortcut lands on the party and hides itself',
      (await get()).camera[0] < 13 && !(await p.locator('#trail').isVisible()),
    )
    await act('table')
    await act('apply')
    await p.waitForFunction(() => lab.ui.debug().seats[3]?.map === 5)
    await shot(seat, 'moon-seat')
    await hit(5.5, 25.5)
    await p.waitForFunction(() => lab.ui.debug().heroes[3][0] === 5.5 && lab.ui.debug().heroes[3][1] === 25.5)
    ok('Player walks through explored squares on the second map', !(await get()).walking)
    await act('maps')
    await act('map4')
    ok(
      'Return preserves the gate, party and public feed',
      (await get()).doors[0] && (await get()).heroes[3][0] === 26.5 && (await get()).live.map === 5,
    )
    ok('All windows ran without errors', !r.errors.length)
  } finally {
    fs.writeFileSync(path.join(out, 'chambers.json'), JSON.stringify(r, null, 2))
    console.log(r.checks.length, r.errors.slice(0, 2))
    await Promise.race([b.close(), new Promise((r) => setTimeout(r, 4000))])
  }
})()
  .catch((e) => {
    console.error(e.stack.slice(0, 520))
    process.exitCode = 1
  })
  .finally(() => process.exit())
