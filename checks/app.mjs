// Plays through the single file in a hidden Chrome, two checks at a time. Calls no model.
import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  file = path.join(root, 'dist-file/Orrery.html')
const list = [
    'dm-table',
    'field-test',
    'library-test',
    'seat-test',
    'spectator-test',
    'chambers-test',
    'fr-test',
    'player-test',
    'ambush-test',
    'portrait-test',
    'progress-test',
  ],
  only = process.argv.slice(2)
const todo = only.length ? only : list
let bad = 0
const one = (n) =>
  new Promise((done) => {
    const out = path.join(root, 'checks/results', n + (n === 'player-test' ? '.json' : '')),
      t = Date.now()
    const c = spawn(process.execPath, [path.join(root, 'checks/app', n + '.cjs'), out, file], {
      env: { BROWSER_CHANNEL: 'chrome', ...process.env },
    })
    let text = ''
    c.stdout.on('data', (d) => (text += d))
    c.stderr.on('data', (d) => (text += d))
    c.on('close', (code) => {
      console.log(code !== 0 ? 'FAILED' : 'passed', n, Math.round((Date.now() - t) / 1000) + ' s')
      if (code !== 0) {
        bad++
        console.log(text.slice(-1500))
      }
      done()
    })
  })
await Promise.all(
  [0, 1].map(async () => {
    while (todo.length) await one(todo.shift())
  }),
)
process.exit(bad ? 1 : 0)
