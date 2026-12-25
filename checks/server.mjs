// Starts the server on a free port without a key, and tries every door. Calls no model.
import { spawn } from 'node:child_process'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const env = { ...process.env, PORT: '0', ORRERY_LIBRARY: '', ORRERY_ENV: path.join(root, 'no-such-file') }
for (const k of ['OPENAI_API_KEY', 'OPENROUTER_API_KEY', 'OPENAI_BASE_URL', 'AI_GATEWAY_TOKEN']) delete env[k]
const open = (more) =>
  new Promise((yes, no) => {
    const s = spawn(process.execPath, ['server/server.mjs'], { cwd: root, env: { ...env, ...more } })
    s.stdout.on('data', (d) => {
      const m = String(d).match(/localhost:(\d+)/)
      if (!m) return
      clearTimeout(late)
      yes({ s, port: +m[1] })
    })
    s.on('exit', (c) => no(Error('server stopped ' + c)))
    const late = setTimeout(() => no(Error('no server')), 20000)
  })
const ask = (port, method, url, headers = {}, body) =>
  new Promise((yes, no) => {
    const q = http.request(
      { host: '127.0.0.1', port, method, path: url, headers: { Host: 'localhost:' + port, ...headers } },
      (r) => {
        const b = []
        r.on('data', (d) => b.push(d))
        r.on('end', () => yes({ code: r.statusCode, text: Buffer.concat(b).toString(), headers: r.headers }))
      },
    )
    q.on('error', no)
    q.end(body)
  })
let n = 0
const is = (label, a, b) => {
  assert.equal(a, b, label)
  n++
}
const ours = { 'X-Orrery': '1' }
const { s, port } = await open()
try {
  is('the page opens', (await ask(port, 'GET', '/')).code, 200)
  is(
    'the page runs its own files only',
    /script-src 'self';/.test((await ask(port, 'GET', '/')).headers['content-security-policy']),
    true,
  )
  is('the library: another site is refused', (await ask(port, 'GET', '/api/library', { ...ours, Origin: 'https://evil.example' })).code, 403)
  is('the library: refused without the header', (await ask(port, 'GET', '/api/library')).code, 403)
  is('a library file that no list named is refused', (await ask(port, 'GET', '/library/m-000000000000-0000000000000000.orrery')).code, 404)
  is('no way out of the library', (await ask(port, 'GET', '/library/..%2f.env')).code, 404)
  const page = (lang, url = '/') => ask(port, 'GET', url, { 'Accept-Language': lang })
  is('a French browser reads French', (await page('fr-CA,fr;q=0.9')).code, 200)
  is('another browser is sent to English', (await page('en-US,en;q=0.9', '/?qa')).headers.location, '/?qa=&lang=en')
  is('a chosen language stays', (await page('en-US', '/?lang=fr')).code, 200)
  is('another address is refused', (await ask(port, 'GET', '/', { Host: 'evil.example' })).code, 403)
  is(
    'a name that points here is refused',
    (await ask(port, 'GET', '/api/status', { Host: 'evil.example:' + port, ...ours })).code,
    403,
  )
  is(
    'another site is refused',
    (await ask(port, 'POST', '/api/portraits', { Origin: 'https://evil.example', ...ours }, '{}')).code,
    403,
  )
  is(
    'a sandboxed page is refused',
    (await ask(port, 'POST', '/api/portraits', { Origin: 'null', ...ours }, '{}')).code,
    403,
  )
  is('a request without our header is refused', (await ask(port, 'GET', '/api/status')).code, 403)
  const st = JSON.parse((await ask(port, 'GET', '/api/status', ours)).text)
  is('without a key, no portrait', st.portraits, false)
  is('without a key, no map', st.maps, false)
  is(
    'a portrait without a key is refused',
    (await ask(port, 'POST', '/api/portraits', ours, '{"words":"a dwarf"}')).code,
    403,
  )
  is('a map without a key is refused', (await ask(port, 'POST', '/api/maps?title=x', ours, '{}')).code, 403)
  is(
    'a connection from another site is refused',
    (await ask(port, 'POST', '/api/connect', { Origin: 'https://evil.example', ...ours }, '{}')).code,
    403,
  )
  is('a connection without our header is refused', (await ask(port, 'POST', '/api/connect', {}, '{}')).code, 403)
  const go = new URL(JSON.parse((await ask(port, 'POST', '/api/connect', ours, '{}')).text).url)
  is('the person signs in at OpenRouter', go.origin + go.pathname, 'https://openrouter.ai/auth')
  is('and comes back here', go.searchParams.get('callback_url'), `http://localhost:${port}/connected`)
  is('a return nobody asked for is refused', (await ask(port, 'GET', '/connected?state=x&code=y')).code, 400)
  is(
    'a return without a code is refused',
    (await ask(port, 'GET', '/connected?state=' + go.searchParams.get('state'))).code,
    400,
  )
  is(
    'a state serves once',
    (await ask(port, 'GET', '/connected?code=y&state=' + go.searchParams.get('state'))).code,
    400,
  )
  is('empty words are refused', (await ask(port, 'POST', '/api/portraits', ours, '{"words":" "}')).code, 400)
  is(
    'a very long text is refused',
    (await ask(port, 'POST', '/api/portraits', ours, JSON.stringify({ words: 'x'.repeat(700) }))).code,
    400,
  )
  for (const p of [
    '/.env',
    '/a/../../.env',
    '/a/..%2f..%2f.env',
    '/maps/../../.env',
    '/data/usage.jsonl',
    '/portraits/..%2f..%2f.env.jpg',
    '/server/server.mjs',
  ])
    is('no file outside: ' + p, (await ask(port, 'GET', p)).code, 404)
  is('an unknown job', (await ask(port, 'GET', '/api/jobs/0123456789abcdef', ours)).code, 404)
  for (const m of ['..%2f..', 'no-such-map', '', 'A'])
    for (const [how, what] of [
      ['GET', 'room'],
      ['POST', 'room'],
      ['POST', 'paint'],
    ])
      is(
        `${how} ${what} without a map: ${m}`,
        (await ask(port, how, `/api/${what}?map=${m}`, ours, how === 'POST' ? '[]' : undefined)).code,
        404,
      )
  is('painting without our header is refused', (await ask(port, 'POST', '/api/paint?map=x', {}, '[]')).code, 403)
  is('no picture outside a room', (await ask(port, 'GET', '/rooms/..%2f..-model.jpg')).code, 404)
  is('nothing else writes', (await ask(port, 'DELETE', '/maps/x.orrery', ours)).code, 405)
} finally {
  s.removeAllListeners('exit')
  s.kill()
}
// With a key that is never used: a file that is no map stops before any call.
const b = await open({ OPENAI_API_KEY: 'not-a-key', OPENAI_BASE_URL: 'https://127.0.0.1:9' })
try {
  if (JSON.parse((await ask(b.port, 'GET', '/api/status', ours)).text).tools) {
    const { id } = JSON.parse((await ask(b.port, 'POST', '/api/maps?title=Broken', ours, '{"hello":1}')).text)
    let j
    for (let i = 0; i < 40; i++) {
      j = JSON.parse((await ask(b.port, 'GET', '/api/jobs/' + id, ours)).text)
      if (j.state !== 'running') break
      await new Promise((r) => setTimeout(r, 250))
    }
    is('a file that is no map fails', j.state, 'failed')
    assert.match(j.error, /Universal VTT/)
    n++
  } else console.log('skipped: this computer cannot make maps, so the import refusal was not tried')
} finally {
  b.s.removeAllListeners('exit')
  b.s.kill()
}
// One request asked twice is one portrait. The model here is a machine that never answers.
const c = await open({ OPENAI_API_KEY: 'not-a-key', OPENAI_BASE_URL: 'https://127.0.0.1:9' })
try {
  const paint = async (once) =>
    JSON.parse((await ask(c.port, 'POST', '/api/portraits', { ...ours, 'X-Once': once }, '{"words":"a dwarf"}')).text)
  const one = await paint('0123456789abcdef'.repeat(2))
  is('the same request twice is one job', (await paint('0123456789abcdef'.repeat(2))).id, one.id)
  await new Promise((r) => setTimeout(r, 400))
  is('its job ends', JSON.parse((await ask(c.port, 'GET', '/api/jobs/' + one.id, ours)).text).state, 'failed')
  assert.notEqual((await paint('fedcba9876543210'.repeat(2))).id, one.id)
  await new Promise((r) => setTimeout(r, 400))
  assert.match((await paint('../../etc')).id, /^[0-9a-f]{16}$/)
  n += 2
} finally {
  c.s.removeAllListeners('exit')
  c.s.kill()
}
console.log(n, 'server checks passed')
