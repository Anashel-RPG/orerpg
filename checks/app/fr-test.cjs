// Exercise the French controls, camera, private import and the physical faces of the dice.
const { chromium } = require('playwright'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path'),
  { pathToFileURL } = require('node:url')
const root = __dirname,
  out = path.resolve(process.argv[2] || path.join(root, '../results/fr'))
fs.mkdirSync(out, { recursive: true })
const file = path.resolve(process.argv[3] || path.join(root, '../../dist-file/OreRPG.html'))
const report = { checks: [], errors: [] }
const ok = (label, x) => {
  assert(x, label)
  report.checks.push(label)
}
;(async () => {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined })
  try {
    const size = { width: 1120, height: 800 }
    const c = await browser.newContext({ hasTouch: true, viewport: size, deviceScaleFactor: 1.6 })
    c.on('page', (p) => {
      p.setDefaultTimeout(12000)
      p.on('pageerror', (e) => report.errors.push(e.message))
    })
    const p = await c.newPage()
    const shot = async (q, n, ms = 480) => {
      await q.waitForTimeout(ms)
      await q.screenshot({ path: path.join(out, n + '.jpg'), quality: 96 })
    }
    const tap = (id) =>
      p
        .locator('[data-do="' + id + '"]:visible')
        .first()
        .tap()
    const pop = async (id) => (await Promise.all([p.waitForEvent('popup'), tap(id)]))[0]
    const url = await require('./local-game.cjs')(browser, file)
    await p.goto(url + '?qa')
    await p.waitForFunction(() => !!window.lab)
    ok(
      'Accueil en français',
      await p
        .locator('#left')
        .innerText()
        .then((s) => s.includes('Outils')),
    )
    await tap('areas')
    const title = p.locator('.rail')
    ok('Le Labyrinthe des neuf salles', (await title.getAttribute('aria-label')) === 'Le Labyrinthe des neuf salles')
    await tap('closeRail')
    await tap('table')
    await tap('players')
    const a = await pop('seat1')
    await a.setViewportSize(size)
    await a.waitForSelector('#operate:visible')
    ok('Commande à portée', (await a.locator('#operate').textContent()) === 'Ouvrir la porte')
    await a.locator('#operate').tap()
    await a.waitForFunction(() => document.getElementById('operate').textContent === 'Fermer la porte')
    await shot(a, 'open', 1400)
    await a.locator('#operate').tap()
    await a.waitForFunction(() => document.getElementById('operate').textContent === 'Ouvrir la porte')
    await shot(a, 'memory', 1900)
    await a.locator('#rollPlayer').tap()
    await a.emulateMedia({ reducedMotion: 'reduce' })
    for (const size of [4, 6, 8, 10, 12, 20, 100]) {
      await a.locator('[data-die="' + size + '"]').tap()
      await a.locator('#diceVal0').fill(size === 100 ? '3' : '6')
      await a.locator('.dieSurface').tap()
      await a.waitForFunction(() => document.querySelector('.dieSurface canvas').dataset.landed)
      const [s, draw, values, n] = await a.locator('.dieSurface').evaluate((e) => {
        const k = e.querySelector('canvas')
        return [k.dataset.sides, k.dataset.landed, e.dataset.values, k.dataset.count]
      })
      ok('Géométrie et faces d' + size, +s === size && draw === values && +n === (size === 100 ? 3 : 6))
    }
    await a.locator('#diceVal0').fill('1')
    await a.locator('[data-die="20"]').tap()
    await a.locator('.rollNow').tap()
    await a.waitForFunction(() => document.querySelector('.dieSurface canvas').dataset.landed)
    await shot(a, 'die')
    await a.keyboard.press('Escape')
    await tap('close')
    const m = await p.evaluate(() => lab.ui.debug().map)
    const drop = async (name, data) => {
      let transfer = await p.evaluateHandle(
        ([file, body]) => {
          const dt = new DataTransfer()
          dt.items.add(new File([body], file))
          return dt
        },
        [name, data],
      )
      for (let e of ['dragenter', 'dragover', 'drop']) await p.dispatchEvent('body', e, { dataTransfer: transfer })
      await transfer.dispose()
    }
    await drop('essai.orrery', '{}')
    await p.waitForFunction(() => document.querySelector('#notice').textContent.includes('incompatible'))
    ok('Un fichier erroné laisse la carte en place', m === (await p.evaluate(() => lab.ui.debug().map)))
    const pack = 'hall-of-stars-r2.orrery',
      body = fs.readFileSync(path.join(root, '../../examples', pack), 'utf8')
    await drop(pack, body)
    await p.waitForFunction(() => lab.ui.debug().map === 4)
    ok('Le dépôt est privé', await p.evaluate(() => lab.ui.debug().seats[1].map === 0))
    await tap('table')
    await tap('apply')
    await p.waitForFunction(() => lab.ui.debug().seats[1].map === 4)
    ok('La carte est diffusée après confirmation', await p.evaluate(() => lab.ui.debug().seats[1].map === 4))
    await drop(pack, body)
    await p.waitForTimeout(550)
    await tap('maps')
    ok(
      'Un deuxième dépôt de la même version ne la duplique pas',
      (await p.locator('.atlasTile:not(.appended)').count()) === 5 &&
        (await p.locator('[data-do="map4"]').count()) === 1 &&
        (await p.locator('.atlasTile').count()) === 7,
    )
    ok('Console sans erreur', !report.errors.length)
  } finally {
    fs.writeFileSync(path.join(out, 'french.json'), JSON.stringify(report, null, 2))
    await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 4000))])
    console.log(report.checks.length, report.errors.slice(0, 3))
  }
})()
  .catch((e) => {
    console.error(e.message.slice(0, 290), e.stack.split('\n').slice(-2))
    process.exitCode = 1
  })
  .finally(() => process.exit())
