// Runs npm start as a new user does, twice: it installs, builds, checks and serves, and the second time it only serves.
import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const start = () =>
  new Promise((yes, no) => {
    const s = spawn(process.execPath, ['server/start.mjs'], { cwd: root, env: { ...process.env, PORT: '0' } })
    const late = setTimeout(() => s.kill(), 300000)
    let said = ''
    for (const o of [s.stdout, s.stderr])
      o.setEncoding('utf8').on('data', (d) => {
        said += d
        process.stdout.write(d)
        const m = said.match(/OreRPG is open at (http:\/\/localhost:\d+)/)
        if (!m) return
        clearTimeout(late)
        yes({ s, said, at: m[1] })
      })
    s.on('exit', (c) => no(Error('it stopped before it opened: ' + c)))
  })
for (const first of [true, false]) {
  const { s, said, at } = await start()
  s.removeAllListeners('exit')
  try {
    const r = await fetch(at + '/?lang=en')
    assert.equal(r.status, 200)
    assert.match(await r.text(), /<title>OreRPG/)
    if (!first) assert.doesNotMatch(said, /Installing|Checking/)
  } finally {
    s.kill()
  }
}
console.log('npm start works, the first time and after')
