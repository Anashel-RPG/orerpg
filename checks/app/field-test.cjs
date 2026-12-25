const { chromium } = require('playwright'),
  fs = require('fs'),
  path = require('path'),
  { pathToFileURL } = require('url'),
  assert = require('assert/strict')
const url =
  pathToFileURL(path.resolve(process.argv[3] || path.join(__dirname, '../../dist-file/Orrery.html'))).href + '?qa'
const dir = path.resolve(process.argv[2] || path.join(__dirname, '../results/field'))
fs.mkdirSync(dir, { recursive: true })
const report = {
  tested: 'Offline Chromium · emulated touch and mouse wheel. Local windows only.',
  checks: [],
  errors: [],
}
const ok = (label, pass) => {
  assert(pass, label)
  report.checks.push(label)
}
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b)
;(async () => {
  const { casting, ranges } = await import('../../app/engine/casting.mjs'),
    { maps } = await import('../../app/engine/atlas.mjs')
  const cast = casting({ walls: [], gates: [], columns: [], inside: () => true })
  for (const [i, r] of ranges.entries()) {
    const actor = { x: 1.5, z: 2.5 }
    ok(
      'Spell ' + i + ' accepts ' + r + ' squares and stops just beyond its radius',
      cast(i, actor, actor.x + r, actor.z) === '' &&
        cast(i, actor, actor.x + r, actor.z + 1).startsWith('Out of range'),
    )
  }
  ok(
    'A different hall is off limits even at one square',
    [24, 40].every((x) => cast(1, { x: x - 0.5, z: 6.5 }, x + 0.5, 6.5).includes('hall')),
  )
  ok('The new sun chamber spans the former centre line', cast(1, { x: 31.5, z: 6.5 }, 32.5, 6.5) === '')
  const obstacles = casting({
      walls: [[3, 1, 3, 3]],
      gates: [[1, 4, 2, 4]],
      columns: [[4.5, 4.5]],
      inside: () => true,
    }),
    a = { x: 1.5, z: 1.5 }
  ok(
    'Wall, gate and pillar each interrupt a shot',
    !!obstacles(1, a, 5.5, 1.5) &&
      !!obstacles(1, a, 1.5, 6.5) &&
      obstacles(1, { x: 4.5, z: 3.5 }, 4.5, 5.5).includes('pillar'),
  )
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined, args: ['--mute-audio'] })
  try {
    const ctx = await browser.newContext({
      viewport: { width: 1194, height: 834 },
      hasTouch: true,
      offline: true,
      isMobile: true,
    })
    ctx.on('page', (p) => {
      p.on('pageerror', (e) => report.errors.push(e.message.slice(0, 150)))
      p.on('console', (m) => {
        if (m.type() === 'error') report.errors.push(m.text().slice(0, 150))
      })
    })
    const p = await ctx.newPage()
    p.setDefaultTimeout(9000)
    await p.goto(url)
    await p.waitForFunction(() => window.lab)
    const get = () => p.evaluate(() => ({ ...lab.ui.debug(), view: [...lab.S.focus, lab.S.zoom] }))
    const hit = async (x, z) =>
      p.touchscreen.tap(
        ...(await p.evaluate(
          ([x, z]) => {
            let k = lab.ui.debug().scale
            return [innerWidth / 2 + (x - lab.S.focus[0]) * k, innerHeight / 2 + (z - lab.S.focus[1]) * k]
          },
          [x, z],
        )),
      )
    const btn = (id) => p.locator('[data-do="' + id + '"]:visible').first(),
      tap = (id) => btn(id).tap()
    const book = (id) => p.locator('#reader [data-page="' + id + '"]').tap()
    const esc = () => p.keyboard.press('Escape')
    const shot = async (name) => {
      await p.waitForTimeout(260)
      await p.screenshot({ path: path.join(dir, name + '.jpg'), quality: 90 })
    }
    const wait = () => p.waitForFunction(() => !lab.ui.walk.trip())
    await hit(4.5, 12.5)
    await hit(5.5, 12.5)
    await wait()
    ok(
      'Corin stays selected after his first move',
      (await get()).mode === 'hero' && eq((await get()).heroes[0], [5.5, 12.5]),
    )
    await hit(5.5, 13.5)
    await wait()
    ok(
      'Second destination uses the same hero',
      eq((await get()).heroes[0], [5.5, 13.5]) && (await p.locator('#commands .portrait:visible').count()) === 1,
    )
    await tap('cancel')
    await hit(8, 12.85)
    await p.waitForFunction(() => lab.S.doors[0].unlatched && lab.S.doors[0].angle === lab.S.doors[0].open)
    await hit(6.5, 12.5)
    await tap('tools')
    await tap('spell0')
    const cells = (await get()).aimCells
    await hit(9.5, 12.5)
    ok(
      'An open door blocks a real cast and keeps targeting active',
      !cells.some((c) => eq(c, [9.5, 12.5])) && (await get()).mode === 'spell',
    )
    await hit(5.5, 11.5)
    ok('Legal cast finishes the action', cells.some((c) => eq(c, [5.5, 11.5])) && !(await get()).mode)
    await tap('tools')
    await tap('place')
    await tap('gates')
    await esc()
    ok('Escape exits door mode', !(await get()).mode)
    const init = await get()
    await p.mouse.move(612, 449)
    await p.mouse.wheel(68, 52)
    await p.waitForFunction((x) => lab.S.focus[0] !== x, init.view[0])
    const after = await get()
    ok(
      'Trackpad scroll pans both axes by default',
      after.view[1] !== init.view[1] && after.view[2] === init.view[2] && !after.scrollZoom,
    )
    await tap('wheel')
    await p.mouse.wheel(0, -58)
    await p.waitForFunction((z) => lab.S.zoom !== z, after.view[2])
    ok('Zoom toggle changes wheel behavior', (await get()).scrollZoom)
    await tap('wheel')
    await tap('find')
    const view = (await get()).view
    await tap('table')
    ok('No Send action for an unchanged view', !(await btn('apply').count()))
    await tap('publicGrid')
    ok('Change offers Send to table', await btn('apply').isVisible())
    await tap('discard')
    ok('Reset hides Send', !(await btn('apply').count()))
    for (const exit of ['cancel', 'Escape']) {
      await tap('fixed')
      await tap('pick')
      await hit(48, -9)
      if (exit === 'cancel') await tap(exit)
      else await esc()
      const s = await get()
      ok(
        exit + ' restores private camera and leaves the live view alone',
        !s.mode && eq(s.view, view) && eq(s.live, init.live),
      )
      await tap('table')
    }
    let [mirror] = await Promise.all([p.waitForEvent('popup'), tap('connect')])
    await mirror.waitForFunction(() => !!document.querySelector('canvas')?.getContext('2d'))
    await tap('close')
    await tap('tools')
    await tap('bestiary')
    await tap('stamp2')
    await hit(5.5, 11.5)
    await hit(6.5, 11.5)
    await hit(5.5, 11.5)
    await tap('cancel')
    let s = await get()
    ok(
      'Two wolves, no stacking and no hidden pieces in public records',
      s.items.length === 3 && s.items[2].number === 2 && !s.publicItems.length,
    )
    await hit(5.5, 11.5)
    await tap('hurt')
    await tap('reveal')
    s = await get()
    ok(
      'Only the visible wolf reaches the public record and HP stays private',
      s.items[1].hp === 10 &&
        s.publicItems.length === 1 &&
        eq(Object.keys(s.publicItems[0]), ['type', 'x', 'z', 'opened']),
    )
    await tap('mend')
    await tap('remove')
    ok('Removal updates the roster', (await get()).items.length === 2)
    await tap('undo')
    ok('Undo restores the last removed piece', (await get()).items.length === 3)
    await tap('category1')
    await tap('stamp6')
    await hit(4.5, 12.5)
    await tap('cancel')
    await hit(4.5, 12.5)
    await tap('unlock')
    ok('New chest opens while hidden', (await get()).items.at(-1).opened && (await get()).publicItems.length === 1)
    await tap('reveal')
    ok(
      'Open chest has a visible public state',
      (await get()).publicItems.some((o) => o.type === 6 && o.opened),
    )
    await tap('cancel')
    for (const i of [1, 2, 3, 0]) {
      await tap('maps')
      await tap('map' + i)
      s = await get()
      ok(
        maps[i].name + ' displays all bookmarks and its own pieces',
        s.map === i &&
          (await p.locator('#ribbon .atlasTile').count()) === maps[i].areas.length &&
          s.items.length === (i ? 0 : 4),
      )
      await tap('area' + (maps[i].areas.length - 1))
      if (i === 1) {
        ok('Previewing a different board leaves the public map alone', (await get()).live.map === 0)
        await tap('table')
        await tap('apply')
        ok('Send changes the broadcast board', (await get()).live.map === 1)
        await tap('tools')
        await tap('bestiary')
        await tap('category0')
        await tap('stamp1')
        await hit(54.5, 42.5)
        await tap('cancel')
        ok('Outside board takes a manual piece', (await get()).items.length === 1)
      }
    }
    await tap('table')
    await tap('apply')
    await tap('guide')
    await book(3)
    await book('font')
    await book('language')
    ok(
      'Bilingual reader preserves page and magnification',
      (await p.locator('#reader.large[lang=en] h2').isVisible()) &&
        (await p.locator('#reader nav [aria-pressed=true]').getAttribute('data-page')) === '3',
    )
    await book('language')
    await esc()
    ok('Escape dismisses the guide', !(await p.locator('#reader').isVisible()))
    for (const [width, height] of [
      [1024, 768],
      [834, 1194],
      [390, 844],
      [320, 640],
    ]) {
      await p.setViewportSize({ width, height })
      await tap('guide')
      await book(3)
      await shot('reader-' + width)
      ok(
        'Reader fits ' + width,
        await p.evaluate(() => {
          let d = document.querySelector('#reader'),
            a = d.querySelector('article')
          return (
            d.scrollWidth <= d.clientWidth + 2 &&
            a.scrollWidth <= a.clientWidth + 2 &&
            [...d.querySelectorAll('nav button')].every((b) => b.scrollWidth <= b.clientWidth + 1)
          )
        }),
      )
      await book('exit')
      await tap('tools')
      await tap('bestiary')
      await shot('roster-' + width)
      await tap('close')
      await tap('areas')
      await shot('areas-' + width)
      await tap('closeRail')
      ok(
        'Map controls fit ' + width,
        await p.evaluate(() =>
          [...document.querySelectorAll('#dock button')].every((el) => {
            const r = el.getBoundingClientRect()
            return r.x >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1
          }),
        ),
      )
    }
    ok('No runtime errors', !report.errors.length)
  } finally {
    await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 4000))])
  }
})()
  .catch((e) => {
    console.error(e.message.slice(0, 600), e.stack.split('\n').slice(-3))
    process.exitCode = 1
  })
  .finally(() => {
    console.log(report.checks.length, report.checks.at(-1), report.errors)
    fs.writeFileSync(path.join(dir, 'field.json'), JSON.stringify(report, null, 2))
    process.exit()
  })
