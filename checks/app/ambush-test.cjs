const { chromium } = require('playwright'),
  { pathToFileURL } = require('url'),
  path = require('path'),
  fs = require('fs'),
  assert = require('assert/strict')
const dir = path.resolve(process.argv[2] || path.join(__dirname, '../results/ambush'))
const html = path.resolve(process.argv[3] || path.join(__dirname, '../../dist-file/Orrery.html'))
fs.mkdirSync(dir, { recursive: true })
;(async () => {
  const br = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined, args: ['--mute-audio'] })
  const checks = [],
    errors = []
  try {
    const ctx = await br.newContext({
      offline: true,
      viewport: { width: 1194, height: 834 },
      hasTouch: true,
      isMobile: true,
    })
    ctx.on('page', (p) => {
      p.on('pageerror', (e) => errors.push(e.message.slice(0, 180)))
      p.setDefaultTimeout(8200)
    })
    const p = await ctx.newPage()
    await p.goto(pathToFileURL(html).href + '?qa#bestiary')
    await p.waitForFunction(() => window.lab)
    const get = () => p.evaluate(() => ({ ...lab.ui.debug(), focus: lab.S.focus }))
    const hit = async (x, z) => {
      let { focus, scale } = await get()
      await p.touchscreen.tap(597 + (x - focus[0]) * scale, 417 + (z - focus[1]) * scale)
    }
    const tap = (id) =>
      p
        .locator('[data-do="' + id + '"]:visible')
        .first()
        .tap()
    const check = (label, state) => {
      assert(state, label)
      checks.push(label)
    }
    const snap = async (q, id) => {
      await p.waitForTimeout(400)
      await q.screenshot({ path: path.join(dir, id + '.jpg'), quality: 95 })
    }
    const pop = async (id, w, h) => {
      let [z] = await Promise.all([p.waitForEvent('popup'), tap(id)])
      await z.setViewportSize({ width: w, height: h })
      return z
    }
    await tap('stamp2')
    await hit(11.5, 12.5)
    await hit(12.5, 11.5)
    await tap('bestiary')
    await tap('category1')
    await tap('stamp6')
    await hit(10.5, 11.5)
    await tap('cancel')
    let s = await get()
    check('DM places two wolves and a chest', s.items.length === 4)
    await hit(10.5, 11.5)
    await tap('reveal')
    await tap('cancel')
    await tap('table')
    const screen = await pop('connect', 1280, 720)
    await tap('players')
    const player = await pop('seat1', 1112, 834)
    await p.waitForFunction(() => lab.ui.debug().seats[1]?.w === 1112)
    await tap('close')
    await snap(p, 'ambush-dm')
    await snap(player, 'ambush-door')
    check('Unseen chest and both wolves are absent from public view', !(await get()).publicItems.length)
    await player.locator('#operate').tap()
    await p.waitForFunction(() => lab.S.doors[0].angle === lab.S.doors[0].open)
    const a = (await get()).seats[1]
    await player.touchscreen.tap(a.w / 2 + (10.5 - a.x) * a.k, a.h / 2 + (12.5 - a.z) * a.k)
    await p.waitForFunction(() => !lab.ui.walk.trip() && lab.S.pieces[1].x === 10.5)
    await snap(player, 'ambush-chest')
    s = await get()
    check(
      'Ilyra reaches the chest. The wolves remain private',
      s.publicItems.length === 1 && s.publicItems[0].type === 6,
    )
    await hit(10.5, 11.5)
    await tap('unlock')
    await tap('cancel')
    await tap('tools')
    await tap('bestiary')
    await tap('category2')
    await tap('expose2')
    await tap('expose3')
    await snap(screen, 'ambush-spectator')
    await snap(player, 'ambush-ilyra')
    s = await get()

    check(
      'Open chest and both wolves in current sight',
      s.publicItems.length === 3 && s.publicItems.find((o) => o.type === 6).opened,
    )
    check('No browser errors', errors.length === 0)
  } finally {
    await Promise.race([br.close(), new Promise((r) => setTimeout(r, 4000))])
    fs.writeFileSync(
      path.join(dir, 'ambush.json'),
      JSON.stringify({ environment: 'Local Chrome with touch emulation · page 11', checks, errors }, null, 2),
    )
    console.log(checks.length, errors)
  }
})()
  .catch((e) => {
    console.error(e.stack.slice(0, 330))
    process.exitCode = 1
  })
  .finally(() => process.exit())
