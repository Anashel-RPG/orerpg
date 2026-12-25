// Portraits and the OpenRouter connection. A key goes to its own vendor only, and is never printed or sent to the page.
import fs from 'node:fs'
import path from 'node:path'
import { createHash, randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { root, settings, envFile } from './tools.mjs'
const ROUTER = 'https://openrouter.ai/api/v1'
export const ready = (s = settings()) =>
  !!(s.OPENAI_API_KEY || s.OPENROUTER_API_KEY || (s.AI_GATEWAY_TOKEN && s.OPENAI_BASE_URL))
export function door(s = settings()) {
  const base = (s.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '')
  if (!base.startsWith('https://')) throw Error('OPENAI_BASE_URL must start with https://')
  if (s.AI_GATEWAY_TOKEN && s.OPENAI_BASE_URL)
    return {
      base,
      head: {
        'cf-aig-authorization': 'Bearer ' + s.AI_GATEWAY_TOKEN,
        'cf-aig-collect-log-payload': 'false',
        'cf-aig-skip-cache': 'true',
      },
    }
  if (s.OPENAI_API_KEY) return { base, head: { Authorization: 'Bearer ' + s.OPENAI_API_KEY } }
  if (s.OPENROUTER_API_KEY)
    return { base: ROUTER, head: { Authorization: 'Bearer ' + s.OPENROUTER_API_KEY }, router: true }
  throw Error('No key. Connect OpenRouter in the app, or write a key in the .env file.')
}
async function send(url, { who, ...o }, seconds, get = fetch) {
  let r
  try {
    r = await get(url, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(seconds * 1000), ...o })
  } catch {
    throw Error(who + ' could not be reached.')
  }
  const text = await r.text()
  let j = null
  try {
    j = JSON.parse(text)
  } catch {}
  if (!r.ok) throw Error(`${who} answered ${r.status}: ${String(j?.error?.message || text).slice(0, 300)}`)
  if (!j) throw Error(who + ' gave no answer.')
  return j
}
const PRICE = { text: 5, image: 8, out: 30 } // OpenAI, dollars for a million tokens, 23 December 2026
export async function portrait(out, words, get = fetch) {
  const who = words.replace(/\s+/g, ' ').trim().slice(0, 600)
  if (!who) throw Error('Describe the hero first.')
  if (fs.existsSync(out)) throw Error('This picture exists already.')
  const s = settings(),
    { base, head, router } = door(s),
    t = Date.now(),
    ref = path.join(root, 'pipeline/reference')
  const prompt = fs
      .readFileSync(path.join(ref, 'portrait.txt'), 'utf8')
      .trim()
      .replace('{who}', () => who),
    faces = ['portrait-1.jpg', 'portrait-2.jpg'].map((f) => fs.readFileSync(path.join(ref, f)))
  let model = s.ORRERY_IMAGE_MODEL || 'gpt-image-2.6-sunburst'
  if (router && !model.includes('/')) model = 'openai/' + model
  const ask = { model, prompt, size: '1024x1024', quality: 'high', n: 1, output_format: 'jpeg' }
  let r
  if (router)
    r = await send(
      base + '/images',
      {
        who: 'OpenRouter',
        headers: { ...head, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...ask,
          input_references: faces.map((b) => ({
            type: 'image_url',
            image_url: { url: 'data:image/jpeg;base64,' + b.toString('base64') },
          })),
        }),
      },
      280,
      get,
    )
  else {
    const f = new FormData()
    for (const [k, v] of Object.entries(ask)) f.set(k, String(v))
    faces.forEach((b, i) => f.append('image[]', new Blob([b], { type: 'image/jpeg' }), i + '.jpg'))
    r = await send(base + '/images/edits', { who: 'OpenAI', headers: head, body: f }, 280, get)
  }
  const u = r.usage || {},
    d = u.input_tokens_details || {}
  fs.mkdirSync(path.dirname(out), { recursive: true })
  fs.writeFileSync(out, Buffer.from(r.data[0].b64_json, 'base64'))
  fs.writeFileSync(out.replace(/\.[^.]+$/, '') + '.txt', who)
  const log = process.env.ORRERY_USAGE || path.join(root, 'data/usage.jsonl')
  fs.mkdirSync(path.dirname(log), { recursive: true })
  fs.appendFileSync(
    log,
    JSON.stringify({
      what: 'portrait',
      model,
      dollars: +(
        u.cost ??
        ((d.text_tokens || 0) * PRICE.text + (d.image_tokens || 0) * PRICE.image + (u.output_tokens || 0) * PRICE.out) /
          1e6
      ).toFixed(4),
      seconds: Math.round((Date.now() - t) / 1000),
      usage: u,
    }) + '\n',
  )
}

// One click: the person signs in at OpenRouter, sets a limit there, and comes back with a code only this server can use.
const waiting = new Map(),
  MINUTES = 10
export function connect(home, label = 'Orrery') {
  for (const [k, v] of waiting) if (v.until < Date.now() || waiting.size > 9) waiting.delete(k)
  const state = randomBytes(24).toString('base64url'),
    proof = randomBytes(32).toString('base64url')
  waiting.set(state, { proof, until: Date.now() + MINUTES * 6e4 })
  return (
    'https://openrouter.ai/auth?' +
    new URLSearchParams({
      callback_url: home + '/connected',
      code_challenge: createHash('sha256').update(proof).digest('base64url'),
      code_challenge_method: 'S256',
      key_label: label,
      limit: '10',
      state,
    })
  )
}
export async function finish(state, code, get = fetch) {
  const w = waiting.get(state)
  waiting.delete(state)
  if (!w || w.until < Date.now() || typeof code !== 'string' || !code || code.length > 500) return false
  const { key } = await send(
    ROUTER + '/auth/keys',
    {
      who: 'OpenRouter',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, code_verifier: w.proof, code_challenge_method: 'S256' }),
    },
    30,
    get,
  )
  if (!/^sk-or-[\w-]{20,200}$/.test(key || '')) throw Error('OpenRouter gave no key.')
  keep(key)
  return true
}
// Writes the key in .env, readable by this user only, and leaves every other line as it is.
function keep(key) {
  const f = envFile()
  let l = []
  try {
    l = fs.readFileSync(f, 'utf8').replace(/\n$/, '').split('\n')
  } catch {}
  const at = l.findIndex((x) => /^\s*OPENROUTER_API_KEY\s*=/.test(x)),
    line = 'OPENROUTER_API_KEY=' + key
  if (at < 0) l.push(line)
  else l[at] = line
  const fresh = f + '.new'
  fs.writeFileSync(fresh, l.join('\n') + '\n', { mode: 0o600 })
  fs.renameSync(fresh, f)
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2).filter((x) => x !== '--')
  if (a.length !== 2) {
    console.error('npm run portrait -- <out.jpg> "<the hero in a few words, any language>"')
    process.exit(1)
  }
  await portrait(path.resolve(a[0]), a[1]).then(
    () => console.log(path.basename(a[0])),
    (e) => {
      console.error(e.message)
      process.exit(1)
    },
  )
}
