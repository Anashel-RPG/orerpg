// Asks for portraits, with a pretend server: the words of each hero stay, a reload takes up the painting, and nothing is asked twice.
const { chromium } = require('playwright'),
  assert = require('node:assert/strict'),
  http = require('node:http'),
  fs = require('node:fs'),
  path = require('node:path')
const top = path.join(__dirname, '../..'),
  out = path.resolve(process.argv[2] || path.join(__dirname, '../results/portrait'))
fs.mkdirSync(out, { recursive: true })
const report = { checks: [], errors: [] }
const ok = (label, x) => {
  assert(x, label)
  report.checks.push(label)
}
const art = fs.readFileSync(path.join(top, 'app/portraits/raven-seer.webp')),
  jobs = new Map() // by the name of the request
let mode = '',
  asked = 0
const send = (r, type, b, code = 200) => {
  r.writeHead(code, { 'Content-Type': type })
  r.end(b)
}
const json = (r, o, code) => send(r, 'application/json', JSON.stringify(o), code)
const server = http.createServer(async (q, r) => {
  const p = q.url.split('?')[0]
  if (p === '/') return send(r, 'text/html', fs.readFileSync(path.join(top, 'dist/index.html')))
  if (p === '/api/status')
    return json(r, {
      portraits: true,
      maps: false,
      tools: false,
      price: { portrait: 0.09, map: [0.65, 1], paint: 0.4 },
      faces: [],
      library: [],
      rooms: [],
    })
  if (p === '/api/portraits') {
    let b = ''
    for await (const d of q) b += d
    asked++
    if (mode === 'refuse') return json(r, { error: 'The server refused.' }, 409)
    const once = q.headers['x-once']
    if (!jobs.has(once))
      jobs.set(once, {
        id: (jobs.size + 1).toString(16).padStart(16, '0'),
        words: JSON.parse(b).words,
        state: 'running',
        step: '',
      })
    if (mode === 'cut') return q.socket.destroy() // the job starts, and its answer is lost
    return json(r, { id: jobs.get(once).id })
  }
  if (p.startsWith('/api/jobs/')) {
    if (mode === 'cut') return q.socket.destroy()
    const j = [...jobs.values()].find((j) => p.endsWith(j.id))
    return j ? json(r, j) : json(r, { error: 'This job is gone.' }, 404)
  }
  if (p.startsWith('/portraits/')) return send(r, 'image/webp', art)
  const f = path.join(top, 'dist', p)
  if (/^\/a\/[\w.-]+$/.test(p) && fs.existsSync(f))
    return send(r, { js: 'text/javascript', css: 'text/css' }[p.split('.').pop()] || '', fs.readFileSync(f))
  r.writeHead(404)
  r.end()
})
const finish = (j, id) => Object.assign(j, { state: 'done', result: { id, words: j.words } })
;(async () => {
  await new Promise((y) => server.listen(0, '127.0.0.1', y))
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || undefined,
    args: ['--mute-audio'],
  })
  try {
    const c = await browser.newContext({ viewport: { width: 1440, height: 900 } }),
      p = await c.newPage()
    p.setDefaultTimeout(15000)
    p.on('pageerror', (e) => report.errors.push(e.message))
    const shot = (n) => p.screenshot({ path: path.join(out, n + '.jpg'), type: 'jpeg', quality: 90 })
    const enter = async () => {
      await p.goto(`http://127.0.0.1:${server.address().port}/?qa&lang=en`)
      await p.waitForFunction(() => !!window.lab)
      await edit()
    }
    const edit = async () => {
      await p.keyboard.press('b')
      await p.locator('[data-do=editParty]').click()
      await p.waitForSelector('#partyEditor [data-wish]')
    }
    const hero = (id) => p.locator(`#partyEditor [data-hero=${id}]`)
    const act = (n) => p.locator(`#partyEditor [data-act=${n}]`).first().click()
    const wish = p.locator('#partyEditor [data-wish]')
    const ring = () =>
      p.evaluate(() => {
        const c = document.querySelector('#partyEditor .who svg circle + circle')
        return c && parseFloat(getComputedStyle(c).strokeDashoffset)
      })
    const worn = (id) =>
      p.evaluate(
        (id) => JSON.parse(localStorage.getItem('orrery.party.1') || '{}').heroes?.find((h) => h.id === id).face,
        id,
      )
    await enter()
    await wish.fill('A dwarf with a copper beard')
    await hero('h1').click()
    ok('another hero has its own words', (await wish.inputValue()) === '')
    await wish.fill('An elf who reads the stars')
    await hero('h0').click()
    ok('the words wait for their hero', (await wish.inputValue()) === 'A dwarf with a copper beard')
    await act('paint')
    await p.waitForSelector('#partyEditor [data-hero=h0] .painting')
    ok('the card says it in words', (await hero('h0').innerText()).includes('Painting'))
    await p.waitForTimeout(2500)
    const early = await ring()
    await shot('painting')
    await hero('h1').click()
    ok('the other hero is free', !(await p.locator('#partyEditor .who .painting').count()))
    await act('gallery')
    await act('shut')
    await act('done')
    await edit()
    ok('the editor opens on the same hero', (await wish.inputValue()) === 'An elf who reads the stars')
    await hero('h0').click()
    ok('the ring goes on', (await ring()) < early)
    await enter()
    ok('a reload opens the same hero', (await wish.inputValue()) === 'A dwarf with a copper beard')
    ok('a reload keeps the painting', (await ring()) < early && asked === 1)
    // Whoever writes keeps the caret while the portrait arrives.
    await hero('h1').click()
    await wish.click()
    finish([...jobs.values()][0], 'p-first')
    await p.waitForFunction(() => !document.querySelector('#partyEditor .painting'))
    ok(
      'the portrait reaches the hero who asked',
      (await worn('h0')) === 'm:p-first' && (await worn('h1')) !== 'm:p-first',
    )
    ok('and nobody loses the caret', await wish.evaluate((e) => e === document.activeElement))
    await shot('arrived')
    ok('the other words stayed', (await wish.inputValue()) === 'An elf who reads the stars')
    await hero('h0').click()
    ok('the words leave with their portrait', (await wish.inputValue()) === '')
    // The answer is lost, and the page is loaded again: one job.
    await hero('h1').click()
    mode = 'cut'
    await act('paint')
    await p.waitForFunction(() => document.querySelector('#partyEditor .painting'))
    await p.waitForTimeout(500)
    mode = ''
    await enter()
    await p.waitForFunction(() => JSON.parse(localStorage.getItem('orrery.wishes.1')).heroes.h1.job)
    ok('a lost answer paints one portrait', jobs.size === 2 && asked >= 3)
    await wish.fill('An elf who reads the tides')
    finish([...jobs.values()][1], 'p-second')
    await p.waitForFunction(() => !document.querySelector('#partyEditor .painting'))
    ok('new words survive the old portrait', (await wish.inputValue()) === 'An elf who reads the tides')
    // A refusal, a failure, a job that is gone.
    mode = 'refuse'
    await act('paint')
    await p.waitForFunction(() => !JSON.parse(localStorage.getItem('orrery.wishes.1')).heroes.h1.once)
    ok('a refusal keeps the words', (await wish.inputValue()) === 'An elf who reads the tides')
    mode = ''
    await act('paint')
    await p.waitForFunction(() => JSON.parse(localStorage.getItem('orrery.wishes.1')).heroes.h1.job)
    jobs.clear()
    await p.waitForFunction(() => !JSON.parse(localStorage.getItem('orrery.wishes.1')).heroes.h1.once)
    ok('a job that is gone frees the hero', !(await p.locator('#partyEditor .painting').count()))
    ok('and keeps the words', (await wish.inputValue()) === 'An elf who reads the tides')
    // Still pictures, for those who ask for less movement. The ring goes on.
    await act('paint')
    await p.emulateMedia({ reducedMotion: 'reduce' })
    await p.waitForTimeout(1600)
    const still = await ring()
    await p.waitForTimeout(700)
    ok('with less movement the ring still fills', (await ring()) < still)
    for (const [w, h] of [
      [1024, 768],
      [390, 844],
    ]) {
      await p.setViewportSize({ width: w, height: h })
      await p.locator('#partyEditor .who').scrollIntoViewIfNeeded()
      await shot('painting-' + w)
      ok(
        `nothing passes the side at ${w}`,
        await p.evaluate(() => document.getElementById('partyEditor').scrollWidth <= innerWidth),
      )
    }
    assert.deepEqual(report.errors, [])
    console.log(JSON.stringify(report.checks, null, 1))
  } finally {
    // Chrome sometimes never says that it has closed.
    await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 5000))])
  }
  process.exit(0)
})().catch((e) => {
  console.error(e, report)
  process.exit(1)
})
