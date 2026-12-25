// npm run setup: gets this computer ready to make maps. Safe to run again. Calls no model and costs nothing.
//   1. finds Blender   2. adds Pillow inside this folder   3. fetches the 3D kit once
// npm run kit: packs the 3D kit for a release and writes its size and hash in pipeline/kit.json.
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import https from 'node:https'
import { pipeline } from 'node:stream/promises'
import { root, blender, python, pyEnv, extras } from './tools.mjs'
const kit = path.join(root, 'pipeline/kit'),
  card = path.join(root, 'pipeline/kit.json'),
  PARTS = ['pieces', 'stone']
const stop = (m) => {
  console.error(m)
  process.exit(1)
}
const tar = (args, cwd) => {
  const r = spawnSync('tar', args, { cwd, stdio: 'inherit', env: { ...process.env, COPYFILE_DISABLE: '1' } })
  if (r.error || r.status) stop('The kit could not be ' + (args[0][1] === 'c' ? 'packed.' : 'opened.'))
}
async function hash(f) {
  const h = createHash('sha256')
  await pipeline(fs.createReadStream(f), h)
  return h.digest('hex')
}
// Node's own https, since fetch can stop the whole program when a server closes a long download.
function get(url, file, turns = 5) {
  return new Promise((yes, no) => {
    const q = https.get(url, { headers: { 'User-Agent': 'orrery' } }, (r) => {
      if ([301, 302, 303, 307, 308].includes(r.statusCode) && r.headers.location && turns) {
        r.resume()
        const to = new URL(r.headers.location, url)
        return to.protocol === 'https:' ? get(to, file, turns - 1).then(yes, no) : no(Error('the address left https'))
      }
      if (r.statusCode !== 200) {
        r.resume()
        return no(Error('the address answered ' + r.statusCode))
      }
      pipeline(r, fs.createWriteStream(file)).then(yes, no)
    })
    q.setTimeout(60000, () => q.destroy(Error('no answer for a minute')))
    q.on('error', no)
  })
}
const have = () => JSON.parse(fs.readFileSync(card)).files.every((f) => fs.existsSync(path.join(kit, f)))
if (process.argv[2] === '--pack') {
  const to = path.join(root, 'dist-kit')
  fs.mkdirSync(to, { recursive: true })
  const files = PARTS.flatMap((p) =>
      fs
        .readdirSync(path.join(kit, p))
        .filter((f) => /\.(blend|png|json)$/.test(f))
        .sort()
        .map((f) => p + '/' + f),
    ),
    f = path.join(to, 'orrery-kit.tar')
  const bsd = /bsdtar/.test(spawnSync('tar', ['--version'], { encoding: 'utf8' }).stdout || '') // no user name of this computer in the archive
  tar(
    [
      '-cf',
      f,
      ...(bsd ? ['--uid', '0', '--gid', '0', '--uname', '', '--gname', ''] : ['--owner=:0', '--group=:0']),
      ...files,
    ],
    kit,
  )
  const old = fs.existsSync(card) ? JSON.parse(fs.readFileSync(card)) : {}
  fs.writeFileSync(
    card,
    JSON.stringify({ url: old.url || '', bytes: fs.statSync(f).size, sha256: await hash(f), files }, null, 1) + '\n',
  )
  console.log(
    'dist-kit/orrery-kit.tar',
    Math.round(fs.statSync(f).size / 1048576),
    'MB. Attach it to the release named in pipeline/kit.json.',
  )
  process.exit()
}
const b = blender()
if (!b)
  stop(
    'Install Blender 5 from https://www.blender.org/download, open it once, then run this again.\nIf it is installed in an unusual place, write its path in .env: BLENDER=…',
  )
console.log('ready    Blender')
const py = (a) => spawnSync(python(), a, { cwd: root, env: pyEnv(), encoding: 'utf8' })
if (py(['-c', 'import PIL,numpy']).status) {
  fs.mkdirSync(extras, { recursive: true })
  const r = py([
    '-m',
    'pip',
    'install',
    '--disable-pip-version-check',
    '--no-deps',
    '--upgrade',
    '--only-binary',
    ':all:',
    '--require-hashes',
    '--target',
    extras,
    '-r',
    'pipeline/requirements.txt',
  ])
  if (r.status || py(['-c', 'import PIL,numpy']).status)
    stop('Pillow could not be added:\n' + (r.stderr || r.error?.message || '').trim().split('\n').slice(-3).join('\n'))
}
console.log('ready    Pillow')
if (!have()) {
  const k = JSON.parse(fs.readFileSync(card))
  if (!k.url.startsWith('https://'))
    stop('The 3D kit has no published address yet. Copy the folders pieces and stone into pipeline/kit.')
  console.log('Fetching the 3D kit,', Math.round(k.bytes / 1048576), 'MB…')
  const box = path.join(root, 'data/kit.new'),
    f = path.join(box, 'kit.tar')
  fs.rmSync(box, { recursive: true, force: true })
  fs.mkdirSync(box, { recursive: true })
  try {
    await get(k.url, f)
  } catch (e) {
    fs.rmSync(box, { recursive: true, force: true })
    stop('The kit could not be fetched: ' + e.message)
  }
  if ((await hash(f)) !== k.sha256) {
    fs.rmSync(box, { recursive: true, force: true })
    stop('The kit received is not the one expected. Nothing was kept.')
  }
  tar(['-xf', 'kit.tar'], box)
  for (const p of PARTS) {
    fs.rmSync(path.join(kit, p), { recursive: true, force: true })
    fs.renameSync(path.join(box, p), path.join(kit, p))
  }
  fs.rmSync(box, { recursive: true, force: true })
  if (!have()) stop('The kit is incomplete.')
}
console.log('ready    3D kit\n')
spawnSync(python(), ['pipeline/doctor.py'], { cwd: root, env: pyEnv(), stdio: 'inherit' })
