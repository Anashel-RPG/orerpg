// npm start: installs what is missing, builds the app, checks it, then opens the server. With --open it opens the browser too.
// The checks run the first time and after each change. They call no model and cost nothing.
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { root } from './tools.mjs'

const at = (...p) => path.join(root, ...p)
const { engines, dependencies } = JSON.parse(fs.readFileSync(at('package.json'), 'utf8'))
const stop = (m) => {
  console.error('\n' + m)
  process.exit(1)
}
const wanted = parseInt(engines.node.replace(/\D+/, ''))
if (parseInt(process.versions.node) < wanted)
  stop(
    `OreRPG needs Node.js ${wanted} or later. This computer has ${process.versions.node}. Get it from https://nodejs.org`,
  )

// ---------- install ----------
const shelves = [at('node_modules'), ...(process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean)]
const version = (dir, name) => {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir, name, 'package.json'), 'utf8')).version
  } catch {
    return null
  }
}
const installed = Object.entries(dependencies).every(([name, v]) => shelves.some((dir) => version(dir, name) === v))
if (!installed) {
  console.log('Installing what OreRPG needs…')
  const r = spawnSync('npm ci --no-audit --no-fund', { cwd: root, shell: true, stdio: 'inherit' })
  if (r.status !== 0) stop('The install stopped. Check the internet connection, then run npm start again.')
}

// ---------- build ----------
const node = (file, more) => spawnSync(process.execPath, [at(file)], { cwd: root, encoding: 'utf8', ...more })
if (node('app/build.cjs', { stdio: 'inherit' }).status !== 0)
  stop('The app could not be built. The lines above say why.')

// ---------- check ----------
const CHECKS = ['checks/server.mjs', 'checks/ai.mjs'],
  note = at('data/.checked')
const mark = createHash('sha256').update(process.version)
for (const f of [
  'dist/index.html',
  ...CHECKS,
  ...fs
    .readdirSync(at('server'))
    .sort()
    .map((f) => 'server/' + f),
])
  mark.update(fs.readFileSync(at(f)))
const now = mark.digest('hex')
if (!fs.existsSync(note) || fs.readFileSync(note, 'utf8') !== now) {
  console.log('Checking that everything works…')
  for (const f of CHECKS) {
    const r = node(f)
    if (r.status !== 0) {
      console.error(r.stdout + r.stderr)
      stop('A check failed, so OreRPG did not open. To open it all the same: node server/server.mjs')
    }
    process.stdout.write(r.stdout)
  }
  fs.mkdirSync(path.dirname(note), { recursive: true })
  fs.writeFileSync(note, now)
}

// ---------- serve ----------
await import('./server.mjs')
