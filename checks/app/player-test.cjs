// Visual regressions for the two surfaces in the local DM console, offline.
// BROWSER_CHANNEL=chrome node checks/player-test.cjs [report.json] [path to built game]
const fs = require('node:fs'),
  path = require('node:path'),
  { pathToFileURL } = require('node:url')
const { chromium } = require('playwright')
const file = path.resolve(process.argv[3] || path.join(__dirname, '../../dist-file/Orrery.html'))
const out = path.resolve(process.argv[2] || path.join(__dirname, '../results/player-test.json'))
const report = {
  environment: 'Local Chromium with a touch viewport and a second browser window',
  results: [],
  errors: [],
}
function ok(label, value, observed) {
  report.results.push({ label, passed: !!value, observed })
  if (!value) throw Error(label + ' ' + JSON.stringify(observed)?.slice(0, 190))
}
;(async () => {
  const b = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || undefined,
    headless: true,
    args: ['--mute-audio'],
  })
  try {
    const ctx = await b.newContext({
      offline: true,
      hasTouch: true,
      isMobile: true,
      viewport: { width: 1194, height: 834 },
    })
    ctx.on('page', (q) => {
      q.setDefaultTimeout(9000)
      q.on('pageerror', (e) => report.errors.push(e.message.slice(0, 220)))
      q.on('console', (m) => {
        if (m.type() === 'error') report.errors.push(m.text().slice(0, 180))
      })
    })
    const p = await ctx.newPage()
    await p.goto(pathToFileURL(file).href + '?qa')
    await p.waitForFunction(() => window.lab)
    const tap = (id) =>
      p
        .locator('[data-do="' + id + '"]:visible')
        .first()
        .tap()
    const hit = async (x, z) =>
      p.touchscreen.tap(
        ...(await p.evaluate(
          ([x, z]) => {
            const { S, ui } = lab,
              k = ui.debug().scale
            return [innerWidth / 2 + k * (x - S.focus[0]), innerHeight / 2 + k * (z - S.focus[1])]
          },
          [x, z],
        )),
      )
    const state = () =>
      p.evaluate(() => {
        const { S, post, ui } = lab
        return { ...ui.debug(), t: S.t, v: post.version(), fogSteps: post.debug().advances }
      })
    const sight = () =>
      p.evaluate(() => {
        const { post, renderer } = lab,
          gl = renderer.getContext(),
          f = post.debug().sight,
          rows = []
        gl.bindFramebuffer(gl.FRAMEBUFFER, f.fb)
        for (const [x, z] of [
          [4.5, 12.5],
          [12.5, 12.5],
          [21.5, 11.5],
          [52.5, -6.5],
        ]) {
          const v = new Float32Array(4)
          gl.readPixels(Math.floor(x * 16), Math.floor((36 - z) * 16), 1, 1, gl.RGBA, gl.FLOAT, v)
          rows.push(v[0] > 0.5 ? 'lit' : v[1] > 0.5 ? 'remembered' : 'unknown')
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null)
        return rows
      })
    // Compare successive rendered frames in a region hidden by fog and in
    // the torch-lit room. No wall-time performance threshold for slower GPUs.
    const sample = (page) =>
      page.evaluate(async () => {
        const c = document.querySelector('#preview') || document.querySelector('canvas'),
          g = c.getContext('2d')
        const deltas = [],
          lit = [],
          start = performance.now()
        let prev,
          frames = 0
        do {
          await new Promise(requestAnimationFrame)
          frames++
          const buf = g.getImageData(0, 0, c.width, c.height).data
          if (prev) {
            let sum = 0,
              fire = 0,
              count = 0
            for (let y = 0; y < 17; y++)
              for (let x = 0; x < 27; x++) {
                const i =
                  4 * (Math.floor(c.height * (0.1 + y * 0.044)) * c.width + Math.floor(c.width * (0.4 + x * 0.02)))
                const j =
                  4 * (Math.floor(c.height * (0.77 + y * 0.006)) * c.width + Math.floor(c.width * (0.17 + x * 0.002)))
                sum += Math.abs(prev[i + 2] - buf[i + 2])
                fire += Math.abs(prev[j] - buf[j])
                count++
              }
            if (sum || fire) {
              deltas.push(sum / count)
              lit.push(fire / count)
            }
          }
          prev = buf
        } while ((performance.now() - start < 1050 || deltas.length < 6) && performance.now() - start < 3600)
        const avg = (a) => +(a.reduce((v, x) => v + x, 0) / (a.length || 1)).toFixed(3)
        return {
          frames,
          samples: deltas.length,
          ms: Math.round(performance.now() - start),
          blueDelta: avg(deltas),
          fireDelta: avg(lit),
        }
      })
    const brightness = (page) =>
      page.evaluate(() => {
        const c = document.querySelector('#preview') || document.querySelector('canvas'),
          g = c.getContext('2d')
        const buf = g.getImageData(
          Math.floor(c.width * 0.47),
          Math.floor(c.height * 0.48),
          Math.floor(c.width * 0.06),
          Math.floor(c.height * 0.08),
        ).data
        let energy = 0
        for (let i = 0; i < buf.length; i += 4) energy += buf[i] + buf[i + 1] + buf[i + 2]
        return Math.round((energy * 4) / (3 * buf.length))
      })
    // The fixed 32 × 18 frame keeps the samples registered to the same tiles.
    await tap('table')
    await tap('fixed')
    await tap('me')
    await tap('apply')
    await tap('table')
    await p.waitForFunction(() => lab.post.debug().advances >= 4)
    const a = await state(),
      test = await sample(p),
      q = await state()
    ok('Static party retains its sight mask across preview redraws', a.v === q.v, [a.v, q.v])
    ok(
      'Fog drifts continuously in the local preview without re-seeding',
      test.samples >= 5 && test.blueDelta > 0 && test.blueDelta < 5 && test.fireDelta > 0,
      test,
    )
    ok(
      'The public camera begins with only the entrance of the sampled locations lit',
      (await sight()).join() === 'lit,unknown,unknown,unknown',
    )
    const [m] = await Promise.all([p.waitForEvent('popup'), tap('connect')])
    await m.waitForSelector('canvas')
    await p.waitForTimeout(270)
    const live = await sample(m)
    ok(
      'Fixed projector shows both fluid motion and animated fire',
      live.samples >= 5 && live.fireDelta > 0 && live.blueDelta > 0 && live.blueDelta < 5,
      live,
    )
    const dark = await brightness(m)
    ok(
      'The unseen star is hidden by fog on both surfaces',
      dark < 65 && Math.abs(dark - (await brightness(p))) < 20,
      dark,
    )
    await tap('fog')
    await p.waitForTimeout(390)
    const pair = [await brightness(p), await brightness(m)]
    ok('Unsent clear-map preview cannot remove live fog', pair[0] > pair[1] + 35 && pair[1] < 65, pair)
    await tap('fog')
    await p.waitForTimeout(250)
    ok('Switching the draft back restores the same live fog', (await brightness(p)) < 65 && (await state()).v === q.v)
    await tap('close')
    await hit(8, 12.8)
    await p.waitForFunction(() => lab.S.doors[0].angle === lab.S.doors[0].open)
    await p.waitForTimeout(490)
    const open = await sight()
    ok(
      'Opening the gate reveals the hall but leaves the far district unknown',
      open[1] === 'lit' && open[3] === 'unknown' && (await brightness(m)) > dark + 29,
      open,
    )
    await hit(6.5, 12.5)
    await hit(12.5, 12.5)
    await p.waitForFunction(() => lab.S.pieces[1].x === 12.5 && !lab.ui.walk.trip())
    ok('A hero walks through the gate with the panel closed', (await state()).heroes[1][0] === 12.5)
    await p.evaluate(() => lab.cast(3, 14.5, 13.5))
    await p.waitForTimeout(175)
    const impulse = await p.evaluate(() => lab.post.debug().scheduled)
    ok('Spell impulses survive subsequent unfogged DM frames', impulse > 0, impulse)
    await p.waitForTimeout(405)
    const next = await p.evaluate(() => lab.post.debug().scheduled)
    ok('The player fog processes the delayed spell impulses', next < impulse, next)
    await hit(12.5, 12.5)
    await hit(6.5, 12.5)
    await p.waitForFunction(() => lab.S.pieces[1].x === 6.5 && !lab.ui.walk.trip())
    await hit(9.1, 13.9)
    await p.waitForFunction(() => lab.S.doors[0].angle === lab.S.doors[0].close)
    await p.waitForTimeout(310)
    const back = await sight()
    ok(
      'Closing the gate leaves explored floor remembered, unseen floor unknown',
      back.join() === 'lit,remembered,remembered,unknown',
      back,
    )
    await tap('table')
    await tap('pick')
    await p.keyboard.press('ArrowRight')
    await tap('review')
    await p.waitForTimeout(500)
    await tap('close')
    ok('Draft framing does not reset what the party remembers', (await sight()).join() === back.join())
    const n = await state()
    // Exercise the fallback clock explicitly. Headless Chrome can leave both
    // pages marked visible, so this case simulates hiding only the DM tab.
    await p.evaluate(() => Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }))
    await p.waitForTimeout(700)
    let u = await state()
    await p.evaluate(() => {
      delete document.hidden
    })
    ok(
      'Visible player window continues when DM visibility is simulated as hidden',
      u.t > n.t + 0.13 && u.fogSteps > n.fogSteps + 2,
      { seconds: u.t - n.t, updates: u.fogSteps - n.fogSteps },
    )
    await tap('table')
    await tap('freeze')
    const stamp = await state()
    await p.waitForTimeout(420)
    ok('Freeze holds the public rendering clock', (await state()).fogSteps === stamp.fogSteps)
    await tap('freeze')
    await p.waitForTimeout(400)
    ok(
      'Resume advances fog without losing exploration',
      (await state()).fogSteps > stamp.fogSteps && (await sight()).join() === back.join(),
    )
    await m.close()
    await p.waitForTimeout(270)
    await tap('close')
    await hit(8, 12.8)
    await p.waitForFunction(() => lab.S.doors[0].angle === lab.S.doors[0].open)
    await hit(9, 13.88)
    await p.waitForFunction(() => lab.S.doors[0].angle === lab.S.doors[0].close)
    await tap('table')
    await p.waitForTimeout(270)
    ok('Sight persists across closing and reopening the projector drawer', (await sight()).join() === back.join())
    ok(
      'No reported browser or WebGL errors',
      !report.errors.length && (await p.evaluate(() => !lab.renderer.getContext().getError())),
    )
  } catch (e) {
    process.exitCode = 1
    report.error = e.message.slice(0, 310)
    console.log(e.stack.slice(0, 400))
  } finally {
    fs.mkdirSync(path.dirname(out), { recursive: true })
    fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n')
    console.log(report.results.length, report.results.at(-1), report.errors.slice(0, 2))
    await Promise.race([b.close(), new Promise((r) => setTimeout(r, 4000))])
  }
})().finally(() => process.exit())
