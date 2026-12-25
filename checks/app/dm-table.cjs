const { chromium } = require('playwright'),
  fs = require('fs'),
  path = require('path'),
  { pathToFileURL } = require('url'),
  assert = require('assert/strict')
const url =
  pathToFileURL(path.resolve(process.argv[3] || path.join(__dirname, '../../dist-file/Orrery.html'))).href + '?qa'
const dir = path.resolve(process.argv[2] || path.join(__dirname, '../results/qa'))
fs.mkdirSync(dir, { recursive: true })
const report = {
  tested: 'Offline Chromium, touch emulation. No physical tablet or external projector.',
  checks: [],
  errors: [],
  measurements: [],
}
const ok = (label, pass) => {
  assert(pass, label)
  report.checks.push(label)
}
;(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || undefined,
    args: ['--mute-audio'],
    headless: true,
  })
  try {
    const ctx = await browser.newContext({
      viewport: { width: 1194, height: 834 },
      hasTouch: true,
      isMobile: true,
      offline: true,
    })
    ctx.on('page', (q) => {
      q.setDefaultTimeout(11500)
      q.on('pageerror', (e) => report.errors.push(e.message.slice(0, 140)))
      q.on('console', (m) => {
        if (m.type() === 'error') report.errors.push(m.text().slice(0, 170))
      })
    })
    const p = await ctx.newPage(),
      CDP = await ctx.newCDPSession(p)
    await p.goto(url)
    await p.waitForFunction(() => window.lab)
    const snap = async (tag, q = p) => {
      await p.waitForTimeout(410)
      await q.screenshot({ path: path.join(dir, tag + '.jpg'), quality: 95 })
    }
    const get = () =>
      p.evaluate(() => {
        let { S, ui, renderer } = lab
        return {
          ...ui.debug(),
          focus: [...S.focus],
          zoom: S.zoom,
          guard: [S.guard.x, S.guard.z, S.guard.visible],
          angle: S.angle,
          awake: S.awakened,
          sound: S.sound,
          gl: renderer.getContext().getError(),
        }
      })
    const xy = async (x, z) => {
      let { scale, focus } = await get(),
        { width: w, height: h } = p.viewportSize()
      return [w * 0.5 + (x - focus[0]) * scale, h * 0.5 + (z - focus[1]) * scale]
    }
    const tap = (id) =>
      p
        .locator('[data-do="' + id + '"]:visible')
        .first()
        .tap()
    const hit = async (...pos) => p.touchscreen.tap(...(await xy(...pos)))
    const cdp = (type, list) =>
      CDP.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: list.map(([x, y], id) => ({ x, y, id, radiusX: 2, radiusY: 2 })),
      })
    const swipe = async (start, end) => {
      await cdp('touchStart', start)
      for (let i = 1; i <= 4; i++)
        await cdp(
          'touchMove',
          end.map(([x, y], j) => [start[j][0] * (1 - i / 4) + (x * i) / 4, start[j][1] * (1 - i / 4) + (y * i) / 4]),
        )
      await cdp('touchEnd', [])
    }
    const drag = async (a, b) => swipe([await xy(...a)], [await xy(...b)])
    const measure = async () => {
      const dims = await p.evaluate(() => {
        let w = innerWidth,
          h = innerHeight,
          a = document.getElementById('world').getBoundingClientRect()
        const area = [...document.querySelectorAll('.strip')]
          .map((el) => el.getBoundingClientRect())
          .reduce((v, r) => v + r.width * r.height, 0)
        return {
          width: w,
          height: h,
          areaPercent: +((area / (w * h)) * 100).toFixed(2),
          fills: a.width >= w - 0.2 && a.height >= h - 0.2,
        }
      })
      report.measurements.push(dims)
      ok(
        'Edge controls below 2 percent and canvas fills ' + dims.width + ' × ' + dims.height,
        dims.fills && dims.areaPercent < 2,
      )
    }
    const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b)
    await measure()
    await snap('dm-map')
    const init = await get()
    await tap('tools')
    await snap('dm-tools')
    ok('Drawer leaves the camera in place', eq(init.focus, (await get()).focus))
    await tap('close')
    await swipe([[9, 442]], [[154, 445]])
    ok('Left edge swipe opens tools', (await get()).drawer === 'tools')
    await p.touchscreen.tap(729, 392)
    ok('Tapping outside dismisses without casting', !(await get()).drawer)
    await swipe([[1185, 388]], [[1080, 389]])
    ok('Right edge swipe opens projector controls', (await get()).drawer === 'table')
    await snap('dm-table')
    await tap('fixed')
    await tap('pick')
    await snap('dm-frame')
    await hit(48, -9)
    ok(
      'Whole atlas allows direct framing of the far north-east hall',
      (await get()).pending.z === -9 && (await get()).pending.x === 48,
    )
    await drag([48, -9], [39, 4])
    let draft = await get()
    ok(
      'Frame drag snaps to a whole square without moving the live table',
      draft.pending.x === 39 && draft.pending.z === 4 && eq(draft.live, init.live),
    )
    await p.keyboard.press('ArrowLeft')
    await tap('review')
    ok('One-step left shift changes draft only', (await get()).pending.x === 38 && eq((await get()).live, init.live))
    await tap('close')
    await tap('sound')
    ok('Audio starts on explicit tap', (await get()).sound)
    await tap('sound')
    ok('Mute restores silent state', !(await get()).sound)
    await hit(8, 12.85)
    await p.waitForFunction(() => lab.S.doors[0].unlatched && lab.S.doors[0].angle === lab.S.doors[0].open)
    ok('Tap swings the actual first gate', true)
    await hit(6.5, 12.5)
    await hit(10.5, 12.5)
    await p.waitForFunction(() => lab.S.pieces[1].x === 10.5 && !lab.ui.walk.trip())
    ok('Touch walk crosses the open gate', eq((await get()).heroes[1], [10.5, 12.5]))
    await hit(9.1, 13.9)
    await p.waitForFunction(() => lab.S.doors[0].angle === lab.S.doors[0].close)
    ok('Tap on swung leaf shuts the gate', true)
    await drag([4.5, 12.5], [5.87, 13.24])
    ok('Hero drag snaps', eq((await get()).heroes[0], [5.5, 13.5]))
    await drag([21.5, 11.5], [19.6, 12.4])
    ok('Hidden enemy drag snaps without revealing', eq((await get()).guard, [19.5, 12.5, false]))
    await tap('tools')
    await tap('place')
    await tap('gates')
    await snap('dm-doors')
    await tap('cancel')
    // The Warden pixel probes below exercise the fixed public camera.
    await tap('table')
    await tap('fixed')
    await tap('me')
    await tap('apply')
    await tap('table')
    let [mirror] = await Promise.all([p.waitForEvent('popup'), tap('connect')])
    await mirror.setViewportSize({ width: 1280, height: 720 })
    await mirror.waitForFunction(
      () => !!document.querySelector('canvas')?.getContext('2d').getImageData(225, 625, 1, 1).data[0],
    )
    const sample = () =>
      mirror.evaluate(() => {
        const c = document.querySelector('canvas'),
          d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
        let total = 0
        for (let i = 0; i < d.length; i += 568) total = (total + (((1 + i) * d[i]) % 10000019)) % 1000000007
        return total
      })
    ok(
      'Only the display canvas is present in the public window',
      await mirror.evaluate(
        () => !opener && document.body.children.length === 1 && document.body.firstChild.tagName === 'CANVAS',
      ),
    )
    await snap('dm-public-fog', mirror)
    await tap('freeze')
    const frozen = await sample()
    await tap('fog')
    await tap('apply')
    await tap('tools')
    await tap('bestiary')
    await tap('expose1')
    await tap('close')
    await p.waitForTimeout(360)
    ok(
      'Freeze holds the exact public sample across reveal and queued frame',
      frozen === (await sample()) && (await get()).held,
    )
    await tap('table')
    await tap('freeze')
    await p.waitForTimeout(400)
    ok('Resume applies queued frame and reveal', frozen !== (await sample()) && !(await get()).held)
    await snap('dm-public', mirror)
    await snap('dm-table-open')
    await tap('close')
    const glowing = () =>
      mirror.evaluate(() => {
        const c = document.querySelector('canvas'),
          k = c.width / 32,
          d = c.getContext('2d').getImageData(19 * k, 12 * k, k, k).data
        let hits = 0
        for (let i = 0; i < d.length; i += 4) if (d[i] > 202 && d[i + 1] < 160 && d[i + 2] < 123) hits++
        return hits
      })
    let revealed = await glowing()
    await tap('tools')
    await tap('bestiary')
    await tap('expose1')
    await tap('close')
    await p.waitForTimeout(310)
    ok(
      'Hiding the Warden removes its visible marker on the actual public surface',
      revealed > 65 && (await glowing()) < revealed * 0.5,
    )
    await tap('tools')
    await tap('spell1')
    await hit(6.5, 11.5)
    ok('Targeted spell returns to map', !(await get()).mode)
    await swipe([[600, 418]], [[387, 310]])
    let after = await get()
    ok(
      'Private pan leaves table camera fixed',
      !eq(init.focus, after.focus) && after.live.x === 16 && after.live.z === 9,
    )
    await swipe(
      [
        [491, 417],
        [703, 417],
      ],
      [
        [410, 417],
        [784, 417],
      ],
    )
    ok('Pinch changes DM magnification', (await get()).zoom > after.zoom * 1.5)
    await tap('table')
    await tap('me')
    let target = await get()
    ok(
      'My view stages rounded centre',
      target.pending.x === Math.round(target.focus[0]) && target.pending.z === Math.round(target.focus[1]),
    )
    await tap('apply')
    ok('Send commits exact preview', eq((await get()).live, target.pending))
    await tap('maps')
    await snap('dm-maps')
    await tap('map1')
    ok(
      'Exploring cemetery leaves the dungeon on the projector',
      (await get()).map === 1 && (await get()).live.map === 0,
    )
    await tap('full')
    await p.waitForTimeout(2130)
    await snap('dm-yard')
    const [sx, sz] = (await get()).heroes[0]
    await drag([sx, sz], [sx - 1.2, sz - 1.9])
    ok('Cemetery permits manual snapping', eq((await get()).heroes[0], [sx - 1, sz - 2]))
    await tap('table')
    await tap('me')
    await tap('apply')
    ok('DM can choose the larger cemetery for the table', (await get()).live.map === 1)
    await snap('dm-public-yard', mirror)
    await mirror.close()
    await tap('maps')
    await tap('map0')
    await tap('area2')
    ok('Map switch preserves dungeon pieces', eq((await get()).heroes[1], [10.5, 12.5]))
    for (let [width, height] of [
      [1024, 768],
      [1366, 1024],
      [834, 1194],
    ]) {
      await p.setViewportSize({ width, height })
      await p.waitForTimeout(360)
      await measure()
      await tap('tools')
      const overflow = await p.locator('#inside').evaluate((e) => e.scrollWidth - e.clientWidth)
      ok('Toolbox fits ' + width + ' × ' + height, overflow < 2)
      await tap('close')
    }
    ok('No WebGL errors', (await get()).gl === 0)
    await p.setViewportSize({ width: 1194, height: 834 })
    await p.goto(url + '#cemetery')
    await p.reload()
    await p.waitForFunction(() => window.lab?.ui.debug().map === 1)
    ok(
      'Cemetery link starts at the expanded map with the public frame still at its saved location',
      (await get()).live.map === 0,
    )
    await snap('dm-cemetery')
    ok('No runtime errors', !report.errors.length)
  } catch (e) {
    process.exitCode = 1
    report.failure = e.message.slice(0, 270)
    console.log(e.stack.slice(0, 500))
  } finally {
    fs.writeFileSync(path.join(dir, 'dm-table.json'), JSON.stringify(report, null, 2) + '\n')
    console.log('Results', report.checks.length, report.checks.at(-1), report.errors.slice(0, 3))
    await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 4200).unref())])
    setTimeout(() => process.exit(process.exitCode || 0), 1300).unref()
  }
})()
