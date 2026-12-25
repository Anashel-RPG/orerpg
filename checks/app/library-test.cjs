const { chromium } = require('playwright'),
  { pathToFileURL } = require('url'),
  path = require('path'),
  fs = require('fs'),
  assert = require('assert/strict')
const base = __dirname
const url =
  pathToFileURL(path.resolve(process.argv[3] || path.join(base, '../../dist-file/OreRPG.html'))).href +
  '?qa#creator-book'
const dir = path.resolve(process.argv[2] || path.join(base, '../results/library'))
const pack = path.join(base, '../../examples/hall-of-stars-r1.orrery'),
  paint = path.resolve(process.argv[4] || path.join(base, '../../examples/hall-of-stars-r2.orrery'))
fs.mkdirSync(dir, { recursive: true })
const contents = ['chapters', 'player', 'creator'].map((file) => require('../../app/guide/' + file + '.json'))
const report = { environment: 'Local Chrome offline. Emulated tablet and phone.', checks: [], errors: [] }
const ok = (label, pass) => {
  assert(pass, label)
  report.checks.push(label)
}
;(async () => {
  const br = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined })
  try {
    const ctx = await br.newContext({
      offline: true,
      viewport: { width: 1194, height: 834 },
      hasTouch: true,
      isMobile: true,
    })
    ctx.on('page', (p) => {
      p.setDefaultTimeout(7000)
      p.on('pageerror', (e) => report.errors.push(e.message.slice(0, 110)))
      p.on('console', (m) => {
        if (m.type() === 'error') report.errors.push(m.text().slice(0, 95))
      })
    })
    const p = await ctx.newPage()
    const get = () => p.evaluate(() => lab.ui.debug())
    const tap = (id) =>
      p
        .locator('[data-do="' + id + '"]:visible')
        .first()
        .tap()
    const book = (id, q = p) => q.locator('#reader [data-page="' + id + '"]').tap()
    const shot = async (id, q = p) => {
      await p.waitForTimeout(370)
      await q.screenshot({ path: path.join(dir, id + '.jpg'), quality: 95 })
    }
    const pop = async (id, width = 1112, height = 834) => {
      const [q] = await Promise.all([p.waitForEvent('popup'), tap(id)])
      await q.setViewportSize({ width, height })
      return q
    }
    const load = async (f) => {
      const [picker] = await Promise.all([p.waitForEvent('filechooser'), tap('importPack')])
      await picker.setFiles(f)
    }
    await p.goto(url)
    await p.waitForFunction(() => window.lab)
    ok('Creator book opens directly', (await p.locator('#volume').inputValue()) === '2')
    await p.locator('.plate img').evaluate((img) => img.decode())
    await shot('creator')
    await book(contents[2].findIndex((c) => c.key === 'views'))
    await p.locator('#reader .plate').last().tap()
    ok(
      'Reverse view opens independently',
      (await p.locator('#reader .plate.big img').getAttribute('alt')) === 'Contrechamp',
    )
    await p.keyboard.press('Escape')
    await book(contents[2].findIndex((c) => c.picture === 'halls'))
    ok('Creative brief uses the supplied instructions', (await p.locator('.sample').innerText()).includes('AGENTS.md'))
    await p.evaluate(() =>
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (text) => {
            window.copyTest = text
          },
        },
      }),
    )
    await book('copy')
    ok(
      'Copy passes the complete prompt to the clipboard',
      await p.evaluate(() => window.copyTest === document.querySelector('.sample').textContent),
    )
    await book('language')
    ok('English prompt is available', (await p.locator('.sample').innerText()).includes('four starts'))
    await book('language')
    for (const [i, n] of [2, 1, 0].map((k) => [k, contents[k].length])) {
      await p.locator('#volume').selectOption(String(i))
      for (let j = 0; j < n; j++) {
        await book(j)
        const fits = () =>
          p.evaluate(() => {
            let a = document.querySelector('#reader article')
            return a.scrollWidth <= a.clientWidth + 1 && a.querySelectorAll('h3').length === 3
          })
        await p.locator('.plate img').evaluateAll((items) => Promise.all(items.map((el) => el.decode())))
        assert(
          await p
            .locator('#reader nav button i')
            .evaluateAll((nodes) => nodes.every((el) => el.getBoundingClientRect().height < 22)),
          'Page numbers must stay on one line',
        )
        assert(await fits(), 'Reader ' + i + ' ' + j)
        if (contents[i][j].key === 'imported' && i === 2)
          ok(
            'Creator can identify the package to import',
            (await p.locator('.leaf').innerText()).includes('hall-of-stars-r2.orrery'),
          )
        if (contents[i][j].picture === 'effects' && i === 0) await shot('gm-magic')
      }
      await book('language')
      ok(
        'All chapters fit and the last chapter opens in English for volume ' + i,
        (await p.locator('#reader[lang=en] nav [aria-pressed=true]').getAttribute('data-page')) === String(n - 1),
      )
      await book('language')
    }
    await book('exit')
    await tap('table')
    const screen = await pop('connect', 1280, 720)
    await tap('players')
    const who = await pop('seat1')
    await tap('close')
    await shot('ilyra', who)
    await who.locator('#readPlayer').tap()
    ok(
      'Only the player book is present in a player seat',
      (await who.locator('#reader[open] nav button').count()) === contents[1].length &&
        !(await who.locator('#volume').count()),
    )
    await shot('in-seat', who)
    await book('enlarge', who)
    await shot('expanded', who)
    ok('Player can enlarge an interface image', (await who.locator('#reader button.plate.big').count()) === 1)
    await who.keyboard.press('Escape')
    ok('First Escape returns to text', (await who.locator('#reader[open]').count()) === 1)
    await book(2, who)
    await book('font', who)
    await who.setViewportSize({ width: 390, height: 844 })
    await shot('player-mobile', who)
    await who.keyboard.press('Escape')
    ok('Closing the reader preserves Play', (await who.locator('#play').getAttribute('aria-pressed')) === 'true')
    await who.locator('#rollPlayer').tap()
    const count = who.locator('#diceVal0'),
      mod = who.locator('#diceVal1'),
      roll = who.locator('.rollNow')
    await count.fill('101')
    ok('Dice tray flags invalid quantity', await roll.isDisabled())
    await count.fill('100')
    await mod.fill('-4')
    for (const sides of [4, 6, 8, 10, 12, 20, 100]) {
      await who.locator('[data-die="' + sides + '"]').tap()
      await roll.tap()
      const values = (await who.locator('.rollResponse span').textContent()).split('·').map(Number)
      ok(
        '100d' + sides + ' with signed modifier',
        values.length === 100 &&
          values.every((v) => Number.isInteger(v) && v >= 1 && v <= sides) &&
          Number(await who.locator('.rollResponse strong').innerText()) === values.reduce((a, b) => a + b, -4),
      )
    }
    await roll.tap()
    await roll.tap()
    ok(
      'Three recent results fit on a phone',
      (await who.locator('.diceLog li').count()) === 3 &&
        (await who.locator('#diceTray').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)),
    )
    await tap('tools')
    await tap('dice')
    ok(
      'Separate dice trays for GM and player',
      (await p.locator('.diceLog li:not(:empty)').count()) === 0 && (await screen.locator('#diceTray').count()) === 0,
    )
    await p.locator('.rollNow').tap()
    await who.locator('#diceTray [data-cmd=clear]').tap()
    ok(
      'Player Clear leaves GM history alone',
      (await who.locator('.diceLog li:not(:empty)').count()) === 0 &&
        (await p.locator('.diceLog li:not(:empty)').count()) === 1,
    )
    await who.keyboard.press('Escape')
    await p.keyboard.press('Escape')
    await who.setViewportSize({ width: 1112, height: 834 })
    await who.locator('#expand').tap()
    await who.waitForSelector('#expand[aria-pressed=true]')
    await who.locator('#expand').tap()
    await who.waitForSelector('#expand[aria-pressed=false]')
    ok('Full screen button restores player controls', await who.locator('#me').isVisible())
    await tap('maps')
    await shot('maps')
    const wrong = JSON.parse(fs.readFileSync(pack))
    wrong.sha256 = '0'.repeat(64)
    await load({ name: 'test.orrery', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(wrong)) })
    await p.waitForFunction(() => document.querySelector('#notice').textContent.includes('empreinte'))
    ok('Invalid image digest leaves the board alone', (await get()).map === 0)
    await load(pack)
    await p.waitForFunction(() => lab.ui.debug().map === 4)
    await shot('rough')
    ok(
      'Private board has four bookmarks and retains live board',
      (await get()).live.map === 0 && (await p.locator('.atlasTile').count()) === 4,
    )
    await tap('maps')
    await load(paint)
    await p.waitForFunction(() => lab.ui.debug().map === 5)
    await shot('paint')
    await tap('closeRail')
    await tap('full')
    await shot('paint-full')
    await tap('tools')
    await tap('place')
    await tap('grid')
    await tap('close')
    await shot('grid')
    await tap('table')
    ok('A new map is staged before send', (await get()).pending.map === 5 && (await get()).seats[1].map === 0)
    await tap('apply')
    await p.waitForFunction(() => lab.ui.debug().seats[1].map === 5 && lab.ui.debug().audience.map === 5)
    ok('Player and spectator follow new map after Send', true)
    await shot('broadcast', screen)
    await shot('traveler', who)
    let s = (await get()).seats[1]
    await who.touchscreen.tap(s.w / 2 + (5.5 - s.x) * s.k, s.h / 2 + (12.5 - s.z) * s.k)
    await p.waitForFunction(() => lab.ui.debug().heroes[1][0] === 5.5)
    ok('Player places own hero on an imported dungeon', true)
    await tap('areas')
    await tap('area3')
    await tap('tools')
    await tap('bestiary')
    await tap('stamp1')
    await p.touchscreen.tap(560, 415)
    await tap('cancel')
    ok('Imported board accepts encounters', (await get()).items.length === 1)
    await tap('maps')
    await load(paint)
    await p.waitForFunction(() => lab.ui.debug().ribbon === 'areas')
    ok('A repeated import preserves the session', (await get()).map === 5 && (await get()).items.length === 1)
    await tap('maps')
    await tap('map0')
    await tap('closeRail')
    ok('Private return to original does not touch public map', (await get()).map === 0 && (await get()).live.map === 5)
    await p.setViewportSize({ width: 390, height: 844 })
    await tap('maps')
    await shot('mobile-packs')
    ok('Import pack is available on phone', await p.locator('[data-do=importPack]').isVisible())
    ok('No runtime errors', !report.errors.length)
  } finally {
    await Promise.race([br.close(), new Promise((r) => setTimeout(r, 4000))])
  }
})()
  .catch((e) => {
    console.error(e.message.slice(0, 390), e.stack.split('\n').slice(-2))
    process.exitCode = 1
  })
  .finally(() => {
    console.log(report.checks.length, report.checks.at(-1), report.errors)
    fs.writeFileSync(path.join(dir, 'library.json'), JSON.stringify(report, null, 2))
    process.exit()
  })
