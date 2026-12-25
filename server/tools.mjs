// What this computer has: the settings in .env, Blender, and the Python that comes inside Blender.
// node server/tools.mjs <file> …: runs a Python file of the pipeline with it. Nobody installs Python.
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const envFile = () => process.env.ORRERY_ENV || path.join(root, '.env')
const NAMES = [
  'OPENAI_API_KEY',
  'OPENROUTER_API_KEY',
  'OPENAI_BASE_URL',
  'AI_GATEWAY_TOKEN',
  'ORRERY_IMAGE_MODEL',
  'BLENDER',
]
export function settings() {
  const v = {}
  try {
    for (const l of fs.readFileSync(envFile(), 'utf8').split(/\r?\n/)) {
      const i = l.indexOf('='),
        k = l.slice(0, i).trim()
      if (i > 0 && NAMES.includes(k))
        v[k] = l
          .slice(i + 1)
          .trim()
          .replace(/^["']+|["']+$/g, '')
    }
  } catch {}
  for (const k of NAMES) if (process.env[k]) v[k] = process.env[k]
  return v
}
const file = (f) => {
  try {
    return fs.statSync(f).isFile()
  } catch {
    return false
  }
}
const list = (d) => {
  try {
    return fs.readdirSync(d)
  } catch {
    return []
  }
}
const newest = (a, b) => b.localeCompare(a, 'en', { numeric: true })
export function blender() {
  const shop = path.join(process.env.ProgramFiles || 'C:/Program Files', 'Blender Foundation'),
    exe = process.platform === 'win32' ? 'blender.exe' : 'blender'
  return (
    [
      settings().BLENDER,
      ...(process.env.PATH || '')
        .split(path.delimiter)
        .filter(Boolean)
        .map((d) => path.join(d, exe)),
      '/Applications/Blender.app/Contents/MacOS/Blender',
      ...list(shop)
        .filter((d) => /^Blender \d/.test(d))
        .sort(newest)
        .map((d) => path.join(shop, d, 'blender.exe')),
    ].find((p) => p && file(p)) || null
  )
}
export function python() {
  if (process.env.PYTHON) return process.env.PYTHON
  let b = blender()
  if (b) {
    b = fs.realpathSync(b)
    const home = process.platform === 'darwin' ? path.join(path.dirname(b), '../Resources') : path.dirname(b)
    for (const v of list(home)
      .filter((d) => /^\d+\.\d+$/.test(d))
      .sort(newest)) {
      const bin = path.join(home, v, 'python/bin'),
        p = list(bin).find((f) => /^python(3\.\d+)?(\.exe)?$/.test(f))
      if (p) return path.join(bin, p)
    }
  }
  return process.platform === 'win32' ? 'python' : 'python3' // some Linux packages of Blender use the system's Python
}
// The one library Blender lacks lives in data/python, inside this folder.
export const extras = path.join(root, 'data/python')
export const pyEnv = () => ({
  ...process.env,
  BLENDER: blender() || '',
  PYTHONPATH: extras,
  PYTHONNOUSERSITE: '1',
  PYTHONDONTWRITEBYTECODE: '1',
  PYTHONUTF8: '1',
  PYTHONUNBUFFERED: '1',
})
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const blenderFirst = 'Install Blender 5 from https://www.blender.org/download, then run npm run setup.'
  const run = (args, more) => spawnSync(python(), args, { env: pyEnv(), ...more })
  // The doctor says what is missing. Any other file needs the setup done.
  if (!/doctor\.py$/.test(process.argv[2]) && run(['-c', 'import PIL']).status !== 0) {
    console.error(blender() ? 'The map tools are not ready on this computer. Run npm run setup first.' : blenderFirst)
    process.exit(1)
  }
  const r = run(process.argv.slice(2), { stdio: 'inherit' })
  if (r.error) console.error(blenderFirst)
  process.exit(r.status ?? 1)
}
