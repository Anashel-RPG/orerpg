// Follows a map being made, with a pretend server: the bar grows to the left, its panel tells the truth, and the caption names the picture that is shown.
const { chromium } = require('playwright'),
  assert = require('node:assert/strict'),
  http = require('node:http'),
  fs = require('node:fs'),
  path = require('node:path')
const top = path.join(__dirname, '../..'),
  dist = path.join(top, 'dist'),
  out = path.resolve(process.argv[2] || path.join(__dirname, '../results/progress')),
  ID = '0123456789abcdef'
fs.mkdirSync(out, { recursive: true })
const report = { checks: [], errors: [] }
const ok = (label, x) => {
  assert(x, label)
  report.checks.push(label)
}
const ROAD = [
  ['Reading the walls, rooms and objects', 'read'],
  ['Building the 3D model', 'model'],
  ['Painting the view at 0 degrees', 'paint'],
  ['Painting the view at 15 degrees', 'paint'],
  ['Writing the map file', 'finish'],
]
const began = Date.now()
let at = -1,
  state = 'running',
  owner = false,
  plain = false // a server that sends the old fields only
const job = () => ({
  id: ID,
  kind: 'map',
  title: 'The <b>mill',
  state,
  step: at < 0 ? 'Waiting for a machine' : ROAD[Math.min(at, 4)][0],
  part: Math.max(0, at) / 5,
  ...(state === 'failed' && { error: 'The server refused.' }),
  ...(state === 'done' && { result: { bare: false, title: 'The <b>mill', url: '/maps/none.orrery', key: 'none' } }),
  ...(!plain && {
    ...(at < 0 ? { place: 2 } : { seconds: Math.round((Date.now() - began) / 1000) }),
    left: 300,
    steps: ROAD.map(([step, stage], i) => ({
      step,
      stage,
      state: i < at ? 'done' : i === at ? 'now' : 'next',
      ...(i <= at && { seconds: 5 }),
    })),
    facts:
      at > 0
        ? {
            grid: [23, 17],
            place: 'A mill <img src=x>',
            rooms: ['Store', 'Loft'],
            objects: 2,
            openings: 8,
            zones: [
              ['Store <i>', 3, 6, 13, 14],
              ['Long stairwell', 21, 7, 23, 13],
            ],
            spots: [
              ['Chest', 5, 8],
              ['Bed <b>', 15, 9],
            ],
          }
        : null,
    pictures: ['original', 'model', 'painted']
      .slice(0, Math.max(1, at))
      .map((name) => ({ name, url: `/jobs/${ID}/${name}.jpg?v=1` })),
    ...(owner && { dollars: 0.91 }),
  }),
})
const send = (r, type, b, code = 200) => {
  r.writeHead(code, { 'Content-Type': type })
  r.end(b)
}
const PICTURE = { original: 'moon-well-r3', model: 'bellwater-r2', painted: 'drowned-bell-r3' }
const TYPES = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
}
const server = http.createServer((q, r) => {
  const p = decodeURIComponent(q.url.split('?')[0]),
    json = (o) => send(r, 'application/json', JSON.stringify(o))
  if (p === '/api/status')
    return json({
      portraits: true,
      maps: true,
      tools: true,
      price: { portrait: 0.09, map: [1, 2], paint: 0.4 },
      faces: [],
      library: [],
      rooms: [],
      running: state === 'none' ? null : { id: ID, title: 'The <b>mill' },
    })
  if (p === '/api/jobs/' + ID) return json(job())
  if (p.startsWith('/jobs/'))
    return send(
      r,
      'image/jpeg',
      fs.readFileSync(path.join(top, 'app/maps/thumbs', PICTURE[path.basename(p, '.jpg')] + '.jpg')),
    )
  const f = path.join(dist, p === '/' ? 'index.html' : p)
  if (!f.startsWith(dist) || !fs.existsSync(f)) return send(r, 'text/plain', '', 404)
  send(r, TYPES[path.extname(f)] || 'application/octet-stream', fs.readFileSync(f))
})
;(async () => {
  await new Promise((y) => server.listen(0, '127.0.0.1', y))
  const url = `http://127.0.0.1:${server.address().port}/`,
    browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined })
  try {
    for (const [w, h] of [
      [1440, 900],
      [1021, 768],
      [390, 844],
    ]) {
      at = -1
      state = 'running'
      plain = owner = false
      const p = await browser.newPage({ viewport: { width: w, height: h } })
      p.setDefaultTimeout(12000)
      p.on('pageerror', (e) => report.errors.push(e.message))
      await p.goto(url)
      const main = p.locator('#progress'),
        panel = p.locator('#progressPanel'),
        text = (q) => p.locator('#progressPanel ' + q).textContent(),
        running = (name) =>
          p.waitForFunction((n) => document.querySelector('#progressPanel .now .n')?.textContent.startsWith(n), name)
      await main.waitFor()
      await p.waitForTimeout(700)
      const { moved, apart } = await p.evaluate(() => {
        const bar = document.getElementById('progress'),
          pan = document.querySelector('[data-do=wheel]'),
          x = pan.getBoundingClientRect().x,
          r = [...document.querySelectorAll('#dock .cluster')].map((e) => e.getBoundingClientRect())
        const apart = r.every(
          (a, i) => a.left >= 0 && a.right <= innerWidth && r.every((b, k) => k <= i || a.right <= b.left + 0.5),
        )
        bar.hidden = bar.nextElementSibling.hidden = true
        const moved = Math.abs(pan.getBoundingClientRect().x - x)
        bar.hidden = bar.nextElementSibling.hidden = false
        return { moved, apart }
      })
      ok(w + ' the bar grows to the left and its controls stay', moved < 0.1)
      ok(w + ' the groups of the bar do not touch', apart)
      ok(w + ' the bar says that it waits, and its place', /place 2/.test(await main.getAttribute('aria-label')))
      await main.click()
      ok(w + ' the wait shows its place', /place 2/.test(await text('.top')))
      ok(w + ' four stages are to come', (await p.locator('#progressPanel li .next').count()) === 4)
      at = 0
      await running('Lecture')
      ok(w + ' a light passes over the file', await p.locator('#progressPanel figure.scan').count())
      const seen = new Set()
      for (let i = 0; i < 20; i++) {
        seen.add(await text('.top'))
        await p.waitForTimeout(200)
      }
      ok(w + ' the clock runs between two answers', seen.size >= 3)
      at = 1
      await running('Maquette 3D')
      await p.waitForTimeout(900)
      ok(
        w + ' the rooms and the objects are marked',
        (await p.locator('.marks .room').count()) + (await p.locator('.marks .dot').count()) === 4,
      )
      ok(
        w + ' the marks are seen on the file',
        await p.evaluate(() => getComputedStyle(document.querySelector('.marks')).opacity > 0.9),
      )
      ok(
        w + ' nothing from the map becomes a tag',
        !(await p.locator('.marks i, .marks b b, #progressPanel h2 b').count()),
      )
      ok(
        w + ' a name stays inside the picture',
        await p.evaluate(() => {
          const r = document.querySelector('#progressPanel figure').getBoundingClientRect()
          return [...document.querySelectorAll('.marks .room b')].every((b) => {
            const n = b.getBoundingClientRect()
            // A phone shows the outlines without their names.
            return !n.width || (n.left >= r.left && n.right <= r.right + 0.5)
          })
        }),
      )
      ok(w + ' only the owner reads a cost', !/US/.test(await text('.found')))
      await p.screenshot({ path: path.join(out, w + '-found.jpg'), quality: 85, type: 'jpeg' })
      at = 3
      owner = true
      await running('Peinture')
      ok(w + ' the view is named', /vue 2 sur 2/.test(await text('.now .n')))
      await p.waitForFunction(() => document.querySelector('#progressPanel figcaption').textContent === 'Peinture')
      ok(w + ' the owner reads the cost', /0,91/.test(await text('.found')))
      const shown = () =>
        p.evaluate(() => [
          document.querySelector('#progressPanel figcaption').textContent,
          [...document.querySelectorAll('#progressPanel figure img')].map((i) => i.src).join(),
        ])
      for (const stages of [
        ['read', 'model', 'read', 'paint', 'model'],
        ['paint', 'model', 'paint', 'read'],
      ]) {
        await p.evaluate((l) => l.forEach((s) => document.querySelector(`[data-stage=${s}]`).click()), stages)
        await p.waitForTimeout(1500)
        const [says, src] = await shown(),
          want = stages.at(-1) === 'read' ? ['Votre fichier', 'original'] : ['Maquette 3D', 'model']
        ok(
          w + ' after quick clicks the caption names the picture',
          says === want[0] && src.includes(want[1]) && !src.includes(','),
        )
      }
      const box = await panel.boundingBox()
      ok(w + ' the panel stays inside the window', box.x >= 0 && box.y >= 0 && box.x + box.width <= w)
      await p.screenshot({ path: path.join(out, w + '.jpg'), quality: 85, type: 'jpeg' })
      await p.locator('[data-do=wheel]').click()
      ok(w + ' the panel stays when the bar is drawn again', await panel.isVisible())
      await p.keyboard.press('Escape')
      ok(w + ' Escape closes it', !(await panel.isVisible()))
      plain = true
      await p.waitForTimeout(1800)
      await main.click()
      ok(w + ' an older server still shows its step', /Peinture de la vue/.test(await text('.top')))
      await main.click()
      ok(w + ' a second click closes it', !(await panel.isVisible()))
      plain = false
      await main.click()
      await p.locator('[data-stage=read]').click()
      await p.waitForTimeout(1600)
      at = 5
      state = 'done'
      await p.waitForSelector('#progress.done')
      await p.locator('[data-stage=paint]').click()
      await p.waitForTimeout(1600)
      ok(
        w + ' when the map is ready the highlight follows the picture',
        await p.evaluate(
          () =>
            document.querySelector('#progressPanel figcaption').textContent === 'Peinture' &&
            [...document.querySelectorAll('#progressPanel [aria-pressed=true]')].map((b) => b.dataset.stage).join() ===
              'paint' &&
            document.querySelector('#progressPanel .seen').dataset.stage === 'paint',
        ),
      )
      state = 'running'
      at = 3
      await p.reload()
      await main.waitFor()
      state = 'failed'
      await p.waitForSelector('#progress.failed')
      await main.click()
      ok(
        w + ' a map that stopped says why',
        /Le serveur a refusé.*Aucune carte n’est décomptée/.test(await text('.top')),
      )
      await p.screenshot({ path: path.join(out, w + '-stopped.jpg'), quality: 85, type: 'jpeg' })
      await main.click()
      ok(w + ' then leaves the bar', !(await main.isVisible()))
      await p.close()
    }
    // Map files made to run a line of code: one hides it in place of the list of doors, the other in place of the picture.
    state = 'none'
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 } }),
      trap = '<img src=x onerror="window.caught=1">',
      file = (more) =>
        JSON.stringify({
          resolution: { map_size: { x: 16, y: 11 } },
          image: 'iVBORw0KGgo=',
          line_of_sight: [],
          portals: [],
          ...more,
        }),
      drop = async (name, body) => {
        const data = await p.evaluateHandle(
          ([name, body]) => {
            const d = new DataTransfer()
            d.items.add(new File([body], name))
            return d
          },
          [name, body],
        )
        for (const e of ['dragenter', 'dragover', 'drop']) await p.dispatchEvent('body', e, { dataTransfer: data })
        await p.waitForTimeout(900)
        return p.locator('#makeMap[open]').count()
      }
    await p.goto(url)
    await p.waitForTimeout(2500)
    ok('a list of doors that is not a list is refused', !(await drop('a.uvtt', file({ portals: { length: trap } }))))
    ok('a picture that is not text is refused', !(await drop('b.uvtt', file({ image: { startsWith: trap } }))))
    ok('a good file still opens', await drop(trap + '.uvtt', file({})))
    ok('no line of a map file runs', !(await p.evaluate(() => window.caught)))
    assert.deepEqual(report.errors, [])
    console.log(JSON.stringify(report))
  } catch (e) {
    console.error(e.message, report)
    process.exitCode = 1
  }
  await Promise.race([browser.close(), new Promise((y) => setTimeout(y, 5000))])
  process.exit(process.exitCode || 0)
})()
