// Portraits and the OpenRouter connection, against a stand-in for the network. Calls no model.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const box = fs.mkdtempSync(path.join(os.tmpdir(), 'orrery-')),
  env = path.join(box, '.env'),
  K = 'sk-or-' + 'v1-' + 'x'.repeat(40)
for (const k of ['OPENAI_API_KEY', 'OPENROUTER_API_KEY', 'OPENAI_BASE_URL', 'AI_GATEWAY_TOKEN', 'ORRERY_IMAGE_MODEL'])
  delete process.env[k]
Object.assign(process.env, { ORRERY_ENV: env, ORRERY_USAGE: path.join(box, 'usage.jsonl') })
const { ready, door, portrait, connect, finish } = await import('../server/ai.mjs')
let n = 0
const ok = (label, v) => {
  assert.ok(v, label)
  n++
}
const sent = [],
  answer =
    (o, code = 200) =>
    async (url, q) => {
      sent.push({ url, ...q })
      return new Response(JSON.stringify(o), { status: code })
    }
const painted = { data: [{ b64_json: 'aGk=' }], usage: { cost: 0.07 } },
  file = (f) => path.join(box, f)
try {
  fs.writeFileSync(env, '# mine\nBLENDER=/x\nOPENROUTER_API_KEY=\n')
  ok('an empty line is no key', !ready())
  await assert.rejects(portrait(file('a.jpg'), 'a dwarf', answer(painted)), /No key/)
  ok('no key, no call', sent.length === 0 && !fs.existsSync(file('a.jpg')))
  let q = new URL(connect('http://localhost:4179')).searchParams
  ok('the wrong state gets nothing', !(await finish('other', 'code', answer({ key: K }))) && sent.length === 0)
  ok('the right one gets the key', await finish(q.get('state'), 'code', answer({ key: K })))
  const b = JSON.parse(sent[0].body)
  ok(
    'the proof matches the challenge',
    createHash('sha256').update(b.code_verifier).digest('base64url') === q.get('code_challenge') &&
      q.get('code_challenge_method') === 'S256',
  )
  ok('the code goes to OpenRouter only', sent[0].url === 'https://openrouter.ai/api/v1/auth/keys')
  ok('a state serves once', !(await finish(q.get('state'), 'code', answer({ key: K }))))
  const text = fs.readFileSync(env, 'utf8')
  ok(
    'the key is kept and the other lines stay',
    text === '# mine\nBLENDER=/x\nOPENROUTER_API_KEY=' + K + '\n' && ready(),
  )
  if (process.platform !== 'win32') ok('only this user reads it', (fs.statSync(env).mode & 0o777) === 0o600)
  q = new URL(connect('http://localhost:4179')).searchParams
  await assert.rejects(finish(q.get('state'), 'code', answer({ key: 'nonsense\nBLENDER=/evil' })))
  ok('a strange key is not written', fs.readFileSync(env, 'utf8') === text)
  sent.length = 0
  await portrait(file('a.jpg'), ' a  dwarf $& ', answer(painted))
  let r = JSON.parse(sent[0].body)
  ok(
    'OpenRouter paints with both references',
    sent[0].url === 'https://openrouter.ai/api/v1/images' &&
      r.model === 'openai/gpt-image-2.6-sunburst' &&
      r.input_references.length === 2,
  )
  ok('the words arrive as written', r.prompt.includes('game master: a dwarf $&\n'))
  ok(
    'the picture and its true cost are kept',
    fs.readFileSync(file('a.jpg'), 'utf8') === 'hi' &&
      JSON.parse(fs.readFileSync(file('usage.jsonl'))).dollars === 0.07,
  )
  await assert.rejects(portrait(file('a.jpg'), 'a dwarf', answer(painted)), /exists already/)
  ok('a paid picture is never painted over', sent.length === 1)
  await assert.rejects(
    portrait(file('b.jpg'), 'a dwarf', answer({ error: { message: 'Insufficient credits' } }, 402)),
    /402: Insufficient/,
  )
  ok('a refusal is told', !fs.existsSync(file('b.jpg')))
  process.env.OPENAI_API_KEY = 'not-a-key'
  sent.length = 0
  await portrait(file('c.jpg'), 'a dwarf', answer({ data: painted.data, usage: { output_tokens: 1000 } }))
  ok(
    'an OpenAI key goes to OpenAI only',
    sent[0].url === 'https://api.openai.com/v1/images/edits' &&
      sent[0].body.getAll('image[]').length === 2 &&
      door().head.Authorization === 'Bearer not-a-key',
  )
} finally {
  fs.rmSync(box, { recursive: true, force: true })
}
console.log(n, 'portrait and connection checks passed')
