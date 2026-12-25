// The local server: node server/server.mjs. No dependency.
// It listens to this computer only. It serves dist/, keeps maps and portraits in data/, and runs the Python pipeline.
// The key stays in .env. The page never receives it: it only learns whether there is one.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { root, python, pyEnv } from './tools.mjs'
import { ready, portrait, connect, finish } from './ai.mjs'

const dist = path.join(root, 'dist'),
  store = path.join(root, 'data')
const maps = path.join(store, 'maps'),
  faces = path.join(store, 'portraits'),
  inbox = path.join(store, 'inbox')
for (const d of [maps, faces, inbox]) fs.mkdirSync(d, { recursive: true })
const port = Number(process.env.PORT || 4179)
// Dollars and measured on 23 December 2026: the average of 24 portraits, a small house of 25 objects and a dungeon of 61.
// The maps were read by gpt-5.6: their range is worked out again at the prices of gpt-6-astra, for the same number of words.
const PRICE = { portrait: 0.09, map: [1, 2], paint: 0.4 }
const TYPE = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  webp: 'image/webp',
  png: 'image/png',
  jpg: 'image/jpeg',
  orrery: 'application/json',
}
// The app page runs its own files only: a line hidden in a map file or in a name can never become code.
const APP =
  "default-src 'self' data: blob:; script-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
const SAFE = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-Frame-Options': 'DENY',
}
class Refusal extends Error {
  constructor(code, m) {
    super(m)
    this.code = code
  }
}

// ---------- the pipeline ----------
const jobs = new Map()
let children = new Set()
function run(args, line = () => {}) {
  return new Promise((yes, no) => {
    const c = spawn(python(), args, { cwd: root, env: pyEnv(), windowsHide: true })
    children.add(c)
    let out = '',
      err = '',
      rest = ''
    c.stdout.setEncoding('utf8').on('data', (d) => {
      out += d
      rest += d
      const l = rest.split('\n')
      rest = l.pop()
      l.forEach(line)
    })
    c.stderr.setEncoding('utf8').on('data', (d) => {
      err = (err + d).slice(-4000)
    })
    c.on('error', () => no(Error('Blender is missing on this computer.')))
    c.on('close', (code) => {
      children.delete(c)
      code === 0 ? yes(out) : no(Error(err.trim().split('\n').pop()?.slice(0, 300) || 'The job stopped.'))
    })
  })
}
let known,
  at = 0
async function able() {
  if (!known || Date.now() - at > 20000) {
    at = Date.now()
    known = run(['pipeline/doctor.py', '--json'])
      .then(JSON.parse)
      .catch(() => ({ tools: false }))
  }
  return known
}
// The page names its request with `once`. The same name again receives the same job.
function start(kind, title, work, once) {
  const id = /^[0-9a-f]{32}$/.test(once || '')
    ? createHash('sha256').update(`${kind}:${once}`).digest('hex').slice(0, 16)
    : randomBytes(8).toString('hex')
  if (jobs.has(id)) return { id }
  if ([...jobs.values()].some((j) => j.kind === kind && j.state === 'running'))
    throw new Refusal(409, kind === 'map' ? 'A map is already being made.' : 'A portrait is already being painted.')
  const j = { id, kind, title, state: 'running', step: '', part: 0, begun: Date.now() }
  jobs.set(j.id, j)
  work(j).then(
    (r) => {
      j.result = r
      j.state = 'done'
      j.part = 1
    },
    (e) => {
      j.error = e.message
      j.state = 'failed'
    },
  )
  for (const [k, v] of jobs) if (jobs.size > 50 && v.state !== 'running') jobs.delete(k)
  return { id: j.id }
}

// ---------- what is kept ----------
const NAME = /^[a-z][a-z0-9-]{1,39}$/
const read = (f) => {
  try {
    return JSON.parse(fs.readFileSync(f, 'utf8'))
  } catch {
    return null
  }
}
const signed = new Map()
function mapCard(name) {
  const f = path.join(maps, name, name + '.orrery'),
    report = read(path.join(maps, name, 'report.json'))
  if (!report || !fs.existsSync(f)) return null
  const stamp = fs.statSync(f).mtimeMs
  if (signed.get(name)?.stamp !== stamp) {
    const b = fs.readFileSync(f),
      p = JSON.parse(b)
    signed.set(name, {
      stamp,
      signature: createHash('sha256').update(b).digest('hex'),
      grid: p.size,
      zones: p.areas.length,
    })
  }
  const s = signed.get(name)
  return {
    key: name,
    room: fs.existsSync(path.join(maps, name, 'plan.json')),
    title: report.title,
    url: '/maps/' + name + '.orrery',
    thumb: '/maps/' + name + '.jpg',
    signature: s.signature,
    grid: s.grid,
    zones: s.zones,
  }
}
const library = () =>
  fs
    .readdirSync(maps)
    .filter((n) => NAME.test(n))
    .map(mapCard)
    .filter(Boolean)
// A room that stands in 3D and waits for its furniture and its painting.
const waiting = (name) => read(path.join(maps, name, 'room.json'))
const rooms = () =>
  fs
    .readdirSync(maps)
    .filter((n) => NAME.test(n) && waiting(n) && fs.existsSync(path.join(maps, n, 'bare/part-0.jpg')))
    .map((key) => ({ key, title: waiting(key).title, thumb: '/rooms/' + key + '-model.jpg' }))
const cast = () =>
  fs
    .readdirSync(faces)
    .filter((f) => /^[a-z0-9-]{4,40}\.jpg$/.test(f))
    .map((f) => ({ id: f.slice(0, -4), at: fs.statSync(path.join(faces, f)).mtimeMs }))
    .sort((a, b) => b.at - a.at)
    .map(({ id }) => {
      let words = ''
      try {
        words = fs.readFileSync(path.join(faces, id + '.txt'), 'utf8')
      } catch {}
      return { id, words }
    })

// ---------- requests ----------
function body(q, limit) {
  return new Promise((yes, no) => {
    const parts = []
    let n = 0
    q.on('data', (d) => {
      n += d.length
      if (n > limit) {
        no(new Refusal(413, 'This file is too large.'))
        q.destroy()
      } else parts.push(d)
    })
    q.on('end', () => yes(Buffer.concat(parts)))
    q.on('error', no)
  })
}
const slug = (t) =>
  (t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^[^a-z]+|-+$/g, '')
    .slice(0, 28) || 'map') +
  '-' +
  randomBytes(3).toString('hex')
const source = (name) => path.join(maps, name, 'map.uvtt')
// The same file, stopped on its way: it goes on from there, and nothing already paid for is paid again.
const unfinished = (b) =>
  fs.readdirSync(maps).find((n) => {
    if (!NAME.test(n) || waiting(n) || read(path.join(maps, n, 'report.json'))) return false
    try {
      return (
        fs.existsSync(path.join(maps, n, 'plan.json')) &&
        fs.statSync(source(n)).size === b.length &&
        fs.readFileSync(source(n)).equals(b)
      )
    } catch {
      return false
    }
  })
const steps = (j, all) => {
  let n = 0
  return (l) => {
    if (!l.startsWith('STEP ')) return
    j.step = l.slice(5).trim()
    j.part = Math.min(0.98, n++ / all)
  }
}
function place(u) {
  const name = u.searchParams.get('map') || '',
    done = NAME.test(name) && read(path.join(maps, name, 'report.json')),
    title = NAME.test(name) && (done || waiting(name))?.title
  if (!title || !fs.existsSync(path.join(maps, name, 'plan.json'))) throw new Refusal(404, 'This map is not here.')
  return { name, title, done: !!done }
}
// ---------- the library of orerpg.com ----------
// Asked only when the person presses « See the library ». The address is a setting, and an empty one turns it off.
const LIBRARY = (process.env.ORRERY_LIBRARY ?? 'https://orerpg.com').replace(/\/+$/, ''),
  offered = new Map() // the files of the lists asked since this server started: name → print of a map, or null for a picture
async function far(name, most) {
  let r
  try {
    r = await fetch(LIBRARY + '/' + name, { redirect: 'error', signal: AbortSignal.timeout(60_000) })
  } catch {
    throw new Refusal(502, 'orerpg.com did not answer.')
  }
  if (r.status === 404) throw new Refusal(404, 'NOT_FOUND')
  if (!r.ok) throw new Refusal(502, 'orerpg.com did not answer.')
  const parts = []
  let size = 0
  for await (const b of r.body) {
    size += b.length
    if (size > most) throw new Refusal(502, 'The library cannot be read.')
    parts.push(b)
  }
  return Buffer.concat(parts)
}
const words = (v, n) => typeof v === 'string' && v.length > 0 && v.length <= n
const shaped = (m) =>
  /^m-[0-9a-f]{12}$/.test(m?.id) &&
  words(m.title, 60) &&
  words(m.by, 60) &&
  words(m.rights, 400) &&
  words(m.licence, 20) &&
  /^[0-9a-f]{64}$/.test(m.signature) &&
  m.file === `library/${m.id}-${m.signature.slice(0, 16)}.orrery` &&
  m.picture === `library/${m.id}-${m.signature.slice(0, 16)}.jpg` &&
  Array.isArray(m.grid) &&
  m.grid.length === 2 &&
  m.grid.every((n) => Number.isInteger(n) && n > 0 && n <= 200)
async function shelf() {
  if (!LIBRARY) throw new Refusal(403, 'The library is turned off on this computer.')
  let list
  try {
    list = JSON.parse((await far('library.json', 4e6)).toString('utf8')).maps.filter(shaped)
  } catch (e) {
    throw e instanceof Refusal ? e : new Refusal(502, 'The library cannot be read.')
  }
  for (const m of list) {
    offered.set(m.file, m.signature)
    offered.set(m.picture, null)
  }
  return {
    maps: list.map(({ id, title, by, rights, licence, signature, file, picture, grid, zones }) => ({ id, title, by, rights, licence, signature, file, picture, grid, zones: Number(zones) || 0 })),
  }
}
async function shared(r, name) {
  if (!offered.has(name)) throw new Refusal(404, 'NOT_FOUND')
  const print = offered.get(name),
    b = await far(name, print ? 60 * 1024 ** 2 : 4e6)
  if (print ? createHash('sha256').update(b).digest('hex') !== print : b.readUInt16BE(0) !== 0xffd8)
    throw new Refusal(502, 'This file is not the one that was shared.')
  r.writeHead(200, { ...SAFE, 'Content-Type': print ? TYPE.orrery : TYPE.jpg, 'Content-Length': b.length, 'Cache-Control': 'no-cache' })
  r.end(b)
}
const api = {
  'GET /api/library': () => shelf(),
  async 'GET /api/status'() {
    const a = await able(),
      running = [...jobs.values()].find((j) => j.kind === 'map' && j.state === 'running')
    return {
      portraits: ready(),
      maps: ready() && !!a.tools,
      tools: !!a.tools,
      price: PRICE,
      faces: cast(),
      library: library(),
      rooms: rooms(),
      running: running ? { id: running.id, title: running.title } : null,
    }
  },
  async 'POST /api/portraits'(q) {
    let words
    try {
      words = JSON.parse(await body(q, 8192)).words
    } catch (e) {
      if (e instanceof Refusal) throw e
      throw new Refusal(400, 'Describe the portrait first.')
    }
    if (typeof words !== 'string' || !words.trim() || words.length > 600)
      throw new Refusal(400, 'Describe the portrait first.')
    if (!ready()) throw new Refusal(403, 'Key missing')
    const id = 'p-' + randomBytes(6).toString('hex')
    return start(
      'portrait',
      words,
      async () => {
        await portrait(path.join(faces, id + '.jpg'), words)
        return { id, words: words.trim() }
      },
      q.headers['x-once'],
    )
  },
  // The person signs in at OpenRouter in a new tab. OpenRouter accepts localhost, on any port.
  async 'POST /api/connect'() {
    return { url: connect(`http://localhost:${server.address().port}`) }
  },
  async 'POST /api/maps'(q, u) {
    const title =
      (u.searchParams.get('title') || '')
        .replace(/[^\p{L}\p{Nd} ’'.-]+/gu, ' ')
        .trim()
        .slice(0, 42) || 'Map'
    if (!(await able()).tools) throw new Refusal(403, 'This computer cannot make maps yet. Run: npm run setup')
    if (!ready()) throw new Refusal(403, 'Key missing')
    // With stop=room the map waits as a 3D room, for an assistant that places its furniture.
    const b = await body(q, 96 << 20),
      room = u.searchParams.get('stop') === 'room',
      begun = room ? null : unfinished(b),
      name = begun || slug(title),
      f = path.join(inbox, name + '.uvtt')
    return start('map', title, async (j) => {
      fs.writeFileSync(f, b)
      try {
        await run(
          ['pipeline/run.py', f, name, '--title=' + title, ...(room ? ['--room'] : []), ...(begun ? ['--resume'] : [])],
          steps(j, room ? 7 : 14),
        )
      } finally {
        fs.rmSync(f, { force: true })
      }
      return room ? { key: name, title, thumb: '/rooms/' + name + '-model.jpg', bare: true } : mapCard(name)
    })
  },
  // The furniture of a map: where everything stands, seen in the 3D model before it is painted.
  async 'GET /api/room'(q, u) {
    const { name, title } = place(u),
      p = read(path.join(maps, name, 'plan.json'))
    return {
      key: name,
      title,
      size: [p.w, p.d],
      walls: p.walls,
      doors: p.doors.filter((_, i) => p.openings?.[i] !== 'window'),
      objects: p.objects.map(({ id, kind, x, y, w, d }) => ({ id, kind, x, y, w, d })),
      bare: ['bare', 'win'].every((d) => fs.existsSync(path.join(maps, name, d, 'part-0.jpg'))),
    }
  },
  async 'POST /api/room'(q, u) {
    const { name, title } = place(u)
    if (!(await able()).tools) throw new Refusal(403, 'This computer cannot make maps yet. Run: npm run setup')
    return start('map', title, async (j) => {
      await run(['pipeline/run.py', source(name), name, '--resume', '--room'], steps(j, 2))
      return { key: name, title, bare: true }
    })
  },
  async 'POST /api/paint'(q, u) {
    const { name, title, done } = place(u)
    if (!(await able()).tools) throw new Refusal(403, 'This computer cannot make maps yet. Run: npm run setup')
    if (!ready()) throw new Refusal(403, 'Key missing')
    const b = await body(q, 1 << 20)
    return start('map', title, async (j) => {
      const next = done ? slug(name.replace(/-[0-9a-f]{6}$/, '')) : name,
        list = path.join(inbox, next + '.json')
      fs.writeFileSync(list, b)
      try {
        await run(['pipeline/furnish.py', path.join(maps, name), list, ...(done ? [path.join(maps, next)] : [])])
      } finally {
        fs.rmSync(list, { force: true })
      }
      await run(['pipeline/run.py', source(next), next, '--resume', '--title=' + title], steps(j, 10))
      return { ...mapCard(next), from: done ? null : name }
    })
  },
}
function send(q, r, file, keep) {
  let s
  try {
    s = fs.statSync(file)
  } catch {}
  if (!s?.isFile()) {
    r.writeHead(404, SAFE)
    r.end()
    return
  }
  const tag = `"${s.size.toString(36)}-${Math.round(s.mtimeMs).toString(36)}"`,
    head = { ...SAFE, ETag: tag, 'Cache-Control': keep ? 'private, max-age=31536000, immutable' : 'no-cache' }
  if (q.headers['if-none-match'] === tag) {
    r.writeHead(304, head)
    r.end()
    return
  } // the browser already holds this file
  r.writeHead(200, {
    ...head,
    'Content-Type': TYPE[path.extname(file).slice(1)] || 'application/octet-stream',
    'Content-Length': s.size,
  })
  fs.createReadStream(file).pipe(r)
}
const reply = (r, code, o) => {
  r.writeHead(code, { ...SAFE, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
  r.end(JSON.stringify(o))
}
const told = (ok) =>
  `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>OreRPG</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;text-align:center;background:#0b0f16;color:#eef1f5;font:22px/1.5 Georgia,serif"><h1 style="font-size:36px;font-weight:400;margin:0 0 12px">${ok ? 'OpenRouter est connecté' : 'La connexion n’a pas abouti'}</h1><p style="margin:0">${ok ? 'Fermez cet onglet et revenez à la table.' : 'Fermez cet onglet et recommencez.'}</p><p lang="en" style="font-style:italic">${ok ? 'OpenRouter is connected. Close this tab and go back to the table.' : 'The connection failed. Close this tab and try again.'}</p>`
const names = () => [`127.0.0.1:${server.address().port}`, `localhost:${server.address().port}`]
export const server = http.createServer(async (q, r) => {
  try {
    // Only this computer, only our own page: another site open in the same browser can never spend the key.
    if (!names().includes(q.headers.host)) throw new Refusal(403, 'Unknown address.')
    if (
      q.headers.origin &&
      !names()
        .map((n) => 'http://' + n)
        .includes(q.headers.origin)
    )
      throw new Refusal(403, 'Unknown page.')
    const u = new URL(q.url, 'http://' + q.headers.host),
      p = u.pathname
    if (p.startsWith('/api/')) {
      if (q.headers['x-orrery'] !== '1') throw new Refusal(403, 'Unknown page.')
      const id = p.match(/^\/api\/jobs\/([0-9a-f]{16})$/)?.[1]
      if (q.method === 'GET' && id) {
        const j = jobs.get(id)
        if (!j) throw new Refusal(404, 'This job is gone.')
        return reply(r, 200, { ...j, seconds: Math.round((Date.now() - j.begun) / 1000) })
      }
      const f = api[q.method + ' ' + p]
      if (!f) throw new Refusal(404, 'Unknown request.')
      return reply(r, 200, await f(q, u))
    }
    if (q.method !== 'GET') throw new Refusal(405, 'Unknown request.')
    let m
    if (p === '/') {
      // The page is French unless the address says otherwise. A browser set to another language is sent to the English one.
      const first = String(q.headers['accept-language'] || 'fr').trim()
      if (!u.searchParams.has('lang') && !/^fr\b/i.test(first)) {
        u.searchParams.set('lang', 'en')
        r.writeHead(302, { ...SAFE, Location: '/' + u.search, 'Cache-Control': 'no-store', Vary: 'Accept-Language' })
        return r.end()
      }
      if (!fs.existsSync(path.join(dist, 'index.html'))) throw new Refusal(503, 'Run npm run build first.')
      r.setHeader('Content-Security-Policy', APP)
      return send(q, r, path.join(dist, 'index.html'))
    }
    if (p === '/connected') {
      let ok = false
      try {
        ok = await finish(u.searchParams.get('state') || '', u.searchParams.get('code'))
      } catch (e) {
        console.error(e.message)
      }
      r.writeHead(ok ? 200 : 400, {
        ...SAFE,
        'Content-Type': TYPE.html,
        'Cache-Control': 'no-store',
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
      })
      r.end(told(ok))
      return
    }
    if ((m = p.match(/^\/a\/([A-Za-z0-9-]+\.[a-z]+)$/)))
      return send(q, r, path.join(dist, 'a', m[1]), !p.endsWith('.orrery'))
    if ((m = p.match(/^\/portraits\/([a-z0-9-]{4,40})\.jpg$/))) return send(q, r, path.join(faces, m[1] + '.jpg'), true)
    if ((m = p.match(/^\/maps\/([a-z][a-z0-9-]{1,39})\.(orrery|jpg)$/)))
      return send(q, r, path.join(maps, m[1], m[2] === 'jpg' ? 'thumb.jpg' : m[1] + '.orrery'))
    if ((m = p.match(/^\/(library\/m-[0-9a-f]{12}-[0-9a-f]{16}\.(?:orrery|jpg))$/))) return await shared(r, m[1])
    if ((m = p.match(/^\/rooms\/([a-z][a-z0-9-]{1,39})-(model|bare)\.jpg$/)))
      return send(q, r, path.join(maps, m[1], m[2] === 'model' ? 'win/part-0.jpg' : 'bare/part-0.jpg'))
    r.writeHead(p === '/favicon.ico' ? 204 : 404, SAFE)
    r.end()
  } catch (e) {
    if (!(e instanceof Refusal)) console.error(e)
    if (!r.headersSent)
      reply(r, e.code >= 400 ? e.code : 500, { error: e instanceof Refusal ? e.message : 'The server met a problem.' })
  }
})
server.on('error', (e) => {
  console.error(
    e.code === 'EADDRINUSE'
      ? `Port ${port} is taken. OreRPG may be open already. Or choose another: PORT=4180 npm start`
      : e.message,
  )
  process.exit(1)
})
server.listen(port, '127.0.0.1', () => {
  const at = `http://localhost:${server.address().port}`
  console.log('OreRPG is open at ' + at)
  if (process.argv.includes('--open'))
    spawn(
      ...({ darwin: ['open', [at]], win32: ['cmd', ['/c', 'start', '', at]] }[process.platform] || ['xdg-open', [at]]),
      { stdio: 'ignore', detached: true },
    ).unref()
})
for (const s of ['SIGINT', 'SIGTERM'])
  process.on(s, () => {
    children.forEach((c) => c.kill())
    process.exit(0)
  })
