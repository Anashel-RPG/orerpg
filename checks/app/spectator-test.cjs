// BROWSER_CHANNEL=chrome node checks/spectator-test.cjs [proof folder] [standalone html]
const fs = require('node:fs'),
  path = require('node:path'),
  { pathToFileURL } = require('node:url')
const { chromium } = require('playwright')
const dir = path.resolve(process.argv[2] || path.join(__dirname, '../results/spectator'))
const html = path.resolve(process.argv[3] || path.join(__dirname, '../../dist-file/Orrery.html'))
fs.mkdirSync(dir, { recursive: true })
const report = {
  environment: 'Offline Chromium, local DM, spectator and one player. Mouse and touch support. No external hardware.',
  checks: [],
  errors: [],
  metrics: {},
}
const ok = (name, v) => {
  if (!v) throw Error(name)
  report.checks.push(name)
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
;(async () => {
  const b = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || undefined,
    headless: true,
    args: ['--mute-audio'],
  })
  try {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 832 }, offline: true, hasTouch: true })
    ctx.on('page', (p) => {
      p.setDefaultTimeout(12000)
      p.on('pageerror', (e) => report.errors.push(e.message.substring(0, 240)))
      p.on('console', (m) => {
        if (m.type() === 'error') report.errors.push(m.text().slice(0, 240))
      })
    })
    const p = await ctx.newPage()
    await p.goto(pathToFileURL(html).href + '?qa&lang=en&capture#projector')
    await p.waitForFunction(() => !!window.lab)
    const wait = (n) => p.waitForTimeout(n)
    const shot = async (q, k) => {
      await wait(320)
      await q.screenshot({ path: path.join(dir, k + '.jpg'), quality: 96 })
    }
    const tap = (id) =>
      p
        .locator('[data-do="' + id + '"]:visible')
        .first()
        .click()
    const open = async (id) => (await Promise.all([p.waitForEvent('popup'), tap(id)]))[0]
    const get = () => p.evaluate(() => ({ ...lab.ui.debug(), focus: lab.S.focus, hero: lab.S.hero, zoom: lab.S.zoom }))
    const track = (i) =>
      p.waitForFunction((i) => {
        const { audience: f } = lab.ui.debug(),
          hero = lab.S.pieces[i]
        return (
          f?.kind === 'follow' && f.hero === i && !lab.ui.walk.trip() && Math.hypot(f.x - hero.x, f.z - hero.z) < 0.003
        )
      }, i)
    const settled = (open) =>
      p.waitForFunction((open) => {
        const d = lab.S.doors[0]
        return d.unlatched === open && d.angle === (open ? d.open : d.close)
      }, open)
    const hover = async (q, id, action) =>
      q.waitForFunction(
        ([sel, text]) => {
          const c = document.querySelector(sel)
          return (c.dataset.door || '') === text && (getComputedStyle(c).cursor === 'pointer') === !!text
        },
        [id, action],
      )
    const dmWorld = async (x, z) => {
      const f = await get()
      return [640 + (x - f.focus[0]) * f.scale, 416 + (z - f.focus[1]) * f.scale]
    }
    const digest = (q) =>
      q.evaluate(() => {
        const c = document.querySelector('canvas'),
          a = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
        let d = 0
        for (let i = 0; i < a.length; i += 556) d = (d * 31 + a[i] + a[i + 1] + a[i + 2]) | 0
        return d
      })
    const sample = async (q, id, x, z, k) =>
      q.evaluate(
        ([id, x, z, k]) => {
          const c = document.querySelector(id),
            g = c.getContext('2d'),
            d = g.getImageData(0, 0, c.width, c.height).data
          const pix = []
          for (let v = -4; v <= 4; v++)
            for (let u = -4; u <= 4; u++) {
              const i = 4 * (Math.floor(z + k * v * 0.046) * c.width + Math.floor(x + k * u * 0.046))
              pix.push(d[i], d[i + 1], d[i + 2])
            }
          return pix
        },
        [id, x, z, k],
      )
    const delta = (a, b) => a.reduce((t, v, j) => t + Math.abs(v - b[j]), 0) / a.length
    await track(0)
    ok(
      'Projector opens on Corin with party fog and the close camera',
      (await get()).audience.fog && (await get()).audience.zoom === 2,
    )
    await shot(p, 'projector-panel')
    const s = await open('connect')
    await s.setViewportSize({ width: 1280, height: 720 })
    await s.waitForSelector('canvas')
    await shot(s, 'spectator-start')
    ok(
      'Only the public display canvas is present',
      await s.evaluate(
        () => !opener && document.body.children.length === 1 && document.body.firstChild.tagName === 'CANVAS',
      ),
    )
    const first = await get()
    await s.mouse.click(919, 400)
    await wait(130)
    ok('The spectator window is read only', await p.evaluate(() => !lab.S.doors[0].unlatched && !lab.ui.walk.trip()))
    const start = await digest(s)
    await wait(390)
    ok('The spectator image animates while the party is still', start !== (await digest(s)))
    const sw = await s.evaluate(() => document.querySelector('canvas').width),
      unit = sw / 16
    const party = await Promise.all(
      first.heroes.map(([x, z]) =>
        sample(s, 'canvas', sw / 2 + (x - 4.5) * unit, (sw * 9) / 32 + (z - 12.5) * unit, unit),
      ),
    )
    ok(
      'The four initial portraits have distinct imagery',
      party.every((a, i) => party.slice(0, i).every((b) => delta(a, b) > 17)),
    )
    await tap('close')
    await p.mouse.move(...(await dmWorld(8, 12.83)))
    await hover(p, '#glass', 'Open door')
    await shot(p, 'dm-hover')
    await p.mouse.down()
    await p.mouse.up()
    await settled(true)
    await p.mouse.move(...(await dmWorld(9, 13.74)))
    await hover(p, '#glass', 'Close door')
    await p.mouse.down()
    await p.mouse.up()
    await settled(false)
    await p.mouse.move(...(await dmWorld(10, 11)))
    await hover(p, '#glass', '')
    ok('The DM pointer and action label match the tilted closed leaf and the open leaf', true)
    await p.mouse.click(...(await dmWorld(6.5, 14.5)))
    await track(3)
    ok('Selecting Zara on the DM map changes the public focus', (await get()).audience.hero === 3)
    await tap('cancel')
    await tap('table')
    await p.locator('.viewOnly [data-do=players]').click()
    const a = await open('seat1')
    await a.setViewportSize({ width: 1112, height: 834 })
    await p.waitForFunction(() => lab.ui.debug().seats[1]?.w === 1112)
    await track(1)
    const playerWorld = async (x, z) => {
      const f = (await get()).seats[1]
      return [f.w / 2 + (x - f.x) * f.k, f.h / 2 + (z - f.z) * f.k]
    }
    const playerClick = async (x, z) => a.mouse.click(...(await playerWorld(x, z)))
    const current = await get(),
      seat = current.seats[1],
      centre = async () => sample(s, 'canvas', sw / 2, (sw * 9) / 32, (sw * (await get()).audience.zoom) / 32)
    const across = await sample(a, '#board', ...(await playerWorld(6.5, 12.5)), seat.k)
    const diff = delta(across, await centre())
    report.metrics.portraitMeanDifference = +diff.toFixed(2)
    ok('The first personal window centres Ilyra and uses the same portrait on both screens', diff < 18)
    await a.locator('#look').click()
    await a.mouse.move(...(await playerWorld(8, 13)))
    await hover(a, '#board', '')
    await a.locator('#play').click()
    await a.mouse.move(...(await playerWorld(8, 13)))
    await hover(a, '#board', 'Open door')
    await shot(a, 'player-hover')
    await playerClick(8, 13)
    await settled(true)
    await a.mouse.move(...(await playerWorld(9, 14)))
    await hover(a, '#board', 'Close door')
    ok('Door hand cursor and matching labels appear in Play and stay off in Look', true)
    await shot(s, 'spectator-open')
    await playerClick(12.5, 12.5)
    await p.waitForFunction(() => lab.S.pieces[1].x === 12.5)
    await track(1)
    await shot(s, 'spectator-hall')
    const moved = await get()
    ok(
      'The spectator follows Ilyra through the gate while the DM camera and selection stay private',
      moved.audience.x === 12.5 && same(moved.focus, current.focus) && moved.hero === current.hero,
    )
    const framing = moved.audience
    ok(
      'The camera pulls back enough to keep all four portraits inside the frame at the threshold',
      moved.heroes.every(
        ([x, z]) =>
          Math.abs(x - framing.x) + 0.67 < 16 / framing.zoom && Math.abs(z - framing.z) + 0.67 < 9 / framing.zoom,
      ),
    )
    await a.mouse.move(...(await playerWorld(9, 14)))
    await hover(a, '#board', '')
    ok('A distant door has no active cursor', true)
    await tap('table')
    await tap('fixed')
    await tap('table')
    await tap('fog')
    await wait(250)
    const draft = await get()
    ok(
      'Draft camera and fog changes stay off the spectator screen',
      draft.pending.kind === 'fixed' &&
        !draft.pending.fog &&
        draft.audience.kind === 'follow' &&
        draft.audience.fog &&
        delta(across, await centre()) < 18,
    )
    await tap('close')
    await tap('table')
    await tap('freeze')
    const freeze = await digest(s)
    await playerClick(10.5, 9.5)
    await p.waitForFunction(() => lab.S.pieces[1].z === 9.5 && !lab.ui.walk.trip())
    ok('Freeze holds the spectator image while personal play continues', freeze === (await digest(s)))
    await tap('freeze')
    await track(1)
    ok('Resume recentres on the new square', freeze !== (await digest(s)))
    await tap('fixed')
    await tap('apply')
    await p.waitForFunction(() => lab.ui.debug().audience.kind === 'fixed')
    const fixed = (await get()).audience
    await playerClick(12.5, 12.5)
    await p.waitForFunction(() => lab.S.pieces[1].z === 12.5 && !lab.ui.walk.trip())
    ok('The fixed camera stays put as a player moves', same(fixed, (await get()).audience))
    await tap('table')
    await tap('follow')
    await tap('apply')
    await track(1)
    ok('Switching back to Follow hero finds the active player', delta(across, await centre()) < 18)
    await tap('maps')
    await tap('map1')
    await wait(240)
    ok('The private cemetery stays off the spectator feed', (await get()).audience.map === 0)
    await tap('table')
    await tap('apply')
    await p.waitForFunction(() => lab.ui.debug().audience.map === 1 && lab.ui.debug().seats[1].map === 1)
    await playerClick(29.5, 44.5)
    await p.waitForFunction(() => {
      const f = lab.ui.debug().audience
      return f.hero === 1 && f.x === 29.5 && f.z === 44.5
    })
    ok('Cemetery placement also directs the camera and uses the matching portrait', delta(across, await centre()) < 18)
    await shot(s, 'spectator-yard')
    ok(
      'No browser or WebGL errors',
      !report.errors.length && !(await p.evaluate(() => lab.renderer.getContext().getError())),
    )
  } finally {
    fs.writeFileSync(path.join(dir, 'spectator.json'), JSON.stringify(report, null, 2) + '\n')
    console.log('Passed', report.checks.length, report.checks.at(-1), report.metrics, report.errors)
    await Promise.race([b.close(), new Promise((r) => setTimeout(r, 4000))])
  }
})()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => process.exit())
