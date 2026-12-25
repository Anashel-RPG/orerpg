// Local, offline controls for the four personal views. No device connections.
const { chromium } = require('playwright'),
  path = require('node:path'),
  fs = require('node:fs'),
  { pathToFileURL } = require('node:url')
const dir = path.resolve(process.argv[2] || path.join(__dirname, '../results/seats'))
const html = path.resolve(process.argv[3] || path.join(__dirname, '../../dist-file/Orrery.html'))
fs.mkdirSync(dir, { recursive: true })
const report = {
  environment:
    'Offline Chromium with touch emulation. One DM, a public surface and four player windows on this computer.',
  checks: [],
  errors: [],
}
const ok = (name, value) => {
  if (!value) throw Error(name)
  report.checks.push(name)
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
;(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || undefined,
    headless: true,
    args: ['--mute-audio'],
  })
  try {
    const ctx = await browser.newContext({
      viewport: { width: 1194, height: 834 },
      isMobile: true,
      offline: true,
      hasTouch: true,
    })
    ctx.on('page', (q) => {
      q.setDefaultTimeout(9800)
      q.on('pageerror', (e) => report.errors.push(e.message.slice(0, 220)))
      q.on('console', (m) => {
        if (m.type() === 'error') report.errors.push(m.text().slice(0, 170))
      })
    })
    const p = await ctx.newPage()
    await p.goto(pathToFileURL(html).href + '?qa#players')
    await p.waitForFunction(() => !!window.lab)
    const wait = (n) => p.waitForTimeout(n)
    const shot = async (q, n) => {
      await wait(340)
      await q.screenshot({ path: path.join(dir, n + '.jpg'), quality: 95 })
    }
    const dm = (id) =>
      p
        .locator('[data-do="' + id + '"]:visible')
        .first()
        .tap()
    const get = () =>
      p.evaluate(() => {
        const { S, ui, renderer } = lab
        return {
          ...ui.debug(),
          hero: S.hero,
          guard: [S.guard.x, S.guard.z],
          focus: S.focus,
          gate: S.doors[0].unlatched,
          walking: !!ui.walk.trip(),
          gl: renderer.getContext().getError(),
        }
      })
    const before = await get()
    ok('Direct player setup opens the Players tab', before.drawer === 'players')
    await shot(p, 'party')
    const popup = async (id) => (await Promise.all([p.waitForEvent('popup'), dm(id)]))[0]
    const seats = []
    async function launch(i, width = 1112, height = 834) {
      const q = await popup('seat' + i)
      await q.setViewportSize({ width, height })
      await q.waitForSelector('#me')
      await p.waitForFunction(([i, w]) => lab.ui.debug().seats[i]?.w === w, [i, width])
      seats[i] = q
      return q
    }
    async function dest(i, x, z) {
      const s = (await get()).seats[i]
      return [s.w / 2 + (x - s.x) * s.k, s.h / 2 + (z - s.z) * s.k]
    }
    async function hit(i, x, z) {
      let [a, b] = await dest(i, x, z)
      await seats[i].touchscreen.tap(a, b)
    }
    const finish = async (i, x, z) =>
      p.waitForFunction(
        ([i, x, z]) => !lab.ui.walk.trip() && lab.S.pieces[i].x === x && lab.S.pieces[i].z === z,
        [i, x, z],
      )
    const settled = (open) =>
      p.waitForFunction((open) => {
        let d = lab.S.doors[0]
        return d.unlatched === open && d.angle === (open ? d.open : d.close)
      }, open)
    const a = await launch(1)
    const tap = (id) => a.locator('#' + id).tap()
    await shot(a, 'ilyra')
    ok(
      'Player opens in Play, bound to Ilyra',
      (await a.locator('#me strong').innerText()) === 'Ilyra' && (await get()).seats[1].play,
    )
    ok(
      'The player cannot see the host controls, private Warden label or window opener',
      await a.evaluate(
        () =>
          !opener &&
          !document.querySelector('aside,[data-do],#world') &&
          !/Warden|Hidden|Projector|Gardien des cendres|Caché|Diffusion/.test(document.body.innerText),
      ),
    )
    const centerSample = async (i, x, z) => {
      const [px, py] = await dest(i, x, z)
      return seats[i].evaluate(
        ([px, py]) => {
          const c = document.getElementById('board'),
            k = c.width / innerWidth
          const data = c.getContext('2d').getImageData((px - 17) * k, (py - 17) * k, 34 * k, 34 * k).data
          let s = 0,
            v = 0
          for (let j = 0; j < data.length; j += 4) {
            const f = (data[j] + data[j + 1] + data[j + 2]) / 3
            s += f
            v += f * f
          }
          return [s / (data.length / 4), Math.sqrt(v / (data.length / 4) - (s / (data.length / 4)) ** 2)]
        },
        [px, py],
      )
    }
    let face = await centerSample(1, 6.5, 12.5),
      hidden = await centerSample(1, 12.5, 12.5)
    ok('The hero portrait is painted and the unexplored hall remains fogged', face[1] > 22 && hidden[0] < 60)
    await tap('look')
    await hit(1, 5.5, 13.5)
    await hit(1, 8, 12.7)
    let q = await get()
    ok(
      'Look mode cannot move or operate a door',
      !q.walking && same(q.heroes, before.heroes) && !q.gate && !q.seats[1].play,
    )
    await tap('play')
    await hit(1, 4.5, 12.5)
    ok(
      'Tapping Corin cannot select, move or replace him',
      same((await get()).heroes, before.heroes) && /occupée/.test(await a.locator('#tip').innerText()),
    )
    await hit(1, 12.5, 12.5)
    ok(
      'Unexplored destinations are refused by the host',
      !(await get()).walking && /déjà explorée/.test(await a.locator('#tip').innerText()),
    )
    await dm('grant1')
    await hit(1, 5.5, 13.5)
    ok('DM can force one seat to look only', (await a.locator('#play').isDisabled()) && !(await get()).walking)
    await dm('grant1')
    await tap('play')
    await hit(1, 8, 12.75)
    await settled(true)
    await a.waitForFunction(() => document.getElementById('operate').textContent === 'Fermer la porte')
    ok('Direct tap opens the nearby gate', (await a.locator('#operate').innerText()) === 'Fermer la porte')
    await hit(1, 10.5, 12.5)
    await finish(1, 10.5, 12.5)
    await wait(250)
    q = await get()
    ok('Point and click walks Ilyra through the doorway', same(q.heroes[1], [10.5, 12.5]))
    ok(
      'Player movement preserves the private DM camera and the sent configuration',
      q.hero === before.hero && same(q.focus, before.focus) && same(q.live, before.live),
    )
    ok('The moving player’s camera follows', Math.abs(q.seats[1].x - 10.5) < 0.06)
    ok('Door action disappears out of reach', !(await a.locator('#operate').isVisible()))
    await shot(a, 'inside')
    await hit(1, 12.5, 12.5)
    await finish(1, 12.5, 12.5)
    await wait(400)
    await shot(a, 'orrery')
    await hit(1, 9, 14)
    await wait(310)
    ok('A distant player cannot close an explored door', (await get()).gate)
    await hit(1, 6.5, 12.5)
    await finish(1, 6.5, 12.5)
    await tap('operate')
    await settled(false)
    ok('Door button closes a gate next to the character', !(await get()).gate)
    await hit(1, 10.5, 12.5)
    ok('Explored floor beyond a closed doorway still needs a valid path', !(await get()).walking)
    const preDraft = (await get()).seats[1]
    await dm('table')
    await dm('fixed')
    await dm('table')
    await dm('fog')
    await wait(330)
    ok(
      'Draft camera and fog choices stay out of personal views',
      same((await get()).seats[1], preDraft) && (await get()).live.fog && !(await get()).pending.fog,
    )
    await dm('close')
    await dm('table')
    const project = await popup('connect')
    ok(
      'Projector remains a separate canvas without player controls',
      await project.evaluate(
        () => document.body.children.length === 1 && document.body.firstChild.tagName === 'CANVAS',
      ),
    )
    await dm('players')
    const corin = await launch(0, 1024, 768),
      bryn = await launch(2, 834, 1194),
      zara = await launch(3, 1024, 768)
    ok(
      'Each window is bound to its own hero',
      same(await Promise.all(seats.map((q) => q.locator('#me strong').innerText())), [
        'Corin',
        'Ilyra',
        'Bryn',
        'Zara',
      ]),
    )
    await shot(p, 'party-open')
    await shot(bryn, 'portrait')
    ok(
      'All four characters render in separate windows',
      (await get()).seats.every((s) => s.play),
    )
    await hit(0, 8, 12.6)
    await wait(190)
    ok('Corin must move closer to act on the door', !(await get()).gate)
    await hit(0, 5.5, 13.5)
    await finish(0, 5.5, 13.5)
    ok(
      'Another player can move only their own token',
      same((await get()).heroes, [
        [5.5, 13.5],
        [6.5, 12.5],
        [4.5, 14.5],
        [6.5, 14.5],
      ]),
    )
    await dm('grant0')
    ok(
      'Pausing Corin leaves the other controls active',
      same(
        (await get()).seats.map((s) => s.play),
        [false, true, true, true],
      ),
    )
    await tap('operate')
    await settled(true)
    const cdp = await ctx.newCDPSession(a)
    const gesture = async (type, points) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: points.map(([x, y], id) => ({ x, y, id, radiusX: 2, radiusY: 2 })),
      })
    const panStart = await get()
    await gesture('touchStart', [[601, 430]])
    await gesture('touchMove', [[385, 361]])
    await gesture('touchEnd', [])
    const pan = await get()
    ok(
      'Dragging pans this seat without moving a token or another camera',
      pan.seats[1].x > panStart.seats[1].x + 1 &&
        same(pan.heroes, panStart.heroes) &&
        same(pan.seats[0], panStart.seats[0]),
    )
    await gesture('touchStart', [
      [385, 420],
      [730, 420],
    ])
    await gesture('touchMove', [
      [322, 420],
      [811, 420],
    ])
    await gesture('touchEnd', [])
    ok('Pinch zoom is private', (await get()).seats[1].k > pan.seats[1].k * 1.2)
    await tap('me')
    await wait(230)
    ok('Portrait returns to hero', Math.abs((await get()).seats[1].x - panStart.seats[1].x) < 0.01)
    await dm('close')
    await dm('maps')
    await dm('map1')
    ok(
      'Private DM map changes leave players in the dungeon',
      (await get()).seats.every((s) => s.map === 0),
    )
    await dm('table')
    await dm('apply')
    await wait(380)
    ok(
      'Sending the cemetery moves all four views to the new board',
      (await get()).seats.every((s) => s.map === 1),
    )
    await hit(1, 29.5, 44.5)
    await wait(220)
    ok('Manual cemetery snapping stays bound to the seat', same((await get()).heroes[1], [29.5, 44.5]))
    await zara.close()
    await wait(230)
    ok('Closing one player leaves the other three connected', (await get()).seats.filter(Boolean).length === 3)
    ok('No browser or WebGL errors', !report.errors.length && !(await get()).gl)
  } catch (e) {
    console.error(e.stack.slice(0, 650))
    report.failure = e.message.slice(0, 380)
    process.exitCode = 1
  } finally {
    fs.writeFileSync(path.join(dir, 'seats.json'), JSON.stringify(report, null, 2) + '\n')
    console.log(report.checks.length, report.checks.at(-1), report.errors.slice(0, 3))
    await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 5000).unref())])
    setTimeout(() => process.exit(process.exitCode || 0), 1500).unref()
  }
})()
