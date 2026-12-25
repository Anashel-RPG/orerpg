// node app/build.cjs              → dist/ : the page plus one file for each picture and map, for the local server
// node app/build.cjs --file x.html → one large file that opens by itself with a double click
const fs = require('fs'),
  path = require('path'),
  { createHash } = require('node:crypto')
const root = __dirname,
  top = path.resolve(root, '..')
const single = process.argv.includes('--file')
const candidates = [
  path.join(top, 'node_modules'),
  ...(process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean),
]
const lib = candidates.find((dir) =>
  ['three', 'esbuild'].every((dep) => fs.existsSync(path.join(dir, dep, 'package.json'))),
)
if (!lib) throw new Error('Run npm install first.')
const read = (f) => fs.readFileSync(path.resolve(root, f), 'utf8')
const KIND = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }
// In the served build a picture becomes a file named after its content, so a browser may keep it for good.
const dist = path.join(top, 'dist'),
  shop = path.join(top, 'dist.new')
if (!single) {
  fs.rmSync(shop, { recursive: true, force: true })
  fs.mkdirSync(path.join(shop, 'a'), { recursive: true })
}
const data = (p) => {
  const b = fs.readFileSync(p),
    ext = path.extname(p).slice(1)
  if (single) return 'data:' + KIND[ext] + ';base64,' + b.toString('base64')
  const name = createHash('sha256').update(b).digest('hex').slice(0, 20) + '.' + ext
  fs.writeFileSync(path.join(shop, 'a', name), b)
  return '@/a/' + name
}
// The same picture as a style sheet names it: inside the single file, or by its address on the server.
const styled = (p) => data(p).replace(/^@/, '')
const keep = (text, ext) => {
  const name = 'app-' + createHash('sha256').update(text).digest('hex').slice(0, 16) + '.' + ext
  fs.writeFileSync(path.join(shop, 'a', name), text)
  return '/a/' + name
}
const ART = {}
for (const name of ['atlas', 'medallions', 'crown', 'crown-relief', 'rime', 'vesper', 'grove', 'crucible'])
  ART[name] = data(path.join(root, 'art', name + '.jpg'))
for (const [k, f] of [
  ['plate0', 'plate-0.webp'],
  ['plate15', 'plate-15.webp'],
  ['facts0-relief', 'facts-0.png'],
  ['facts15-relief', 'facts-15.png'],
])
  ART[k] = data(path.join(root, 'maps/plates/nine-halls', f))
const assets = { tokens: data(path.join(root, 'art/bestiary.jpg')) }
assets.paths = JSON.parse(read('maps/paths.json'))
assets.craft = Object.fromEntries(
  ['current', 'tide', 'dial', 'bellMask'].map((k) => [k, data(path.join(root, 'art', k + '.png'))]),
)
assets.portraits = Object.fromEntries(
  fs
    .readdirSync(path.join(root, 'portraits'))
    .filter((f) => /^[a-z-]+\.webp$/.test(f))
    .sort()
    .map((f) => [f.slice(0, -5), data(path.join(root, 'portraits', f))]),
)
const library = path.join(root, 'maps')
const records = JSON.parse(fs.readFileSync(path.join(library, 'index.json'), 'utf8'))
const packets = [],
  later = {}
assets.sheets = JSON.parse(read('maps/sheets.json'))
for (const k of Object.keys(assets.sheets))
  for (const a of [0, 15])
    for (const f of ['plate', 'facts']) {
      const id = 'art-' + k + '-' + f + a,
        file = path.join(root, 'maps/plates', k, f + '-' + a + '.webp')
      if (single)
        packets.push(
          '<script type="text/plain" id="' + id + '">' + fs.readFileSync(file).toString('base64') + '</script>',
        )
      else later[id] = data(file)
    }
assets.gallery = records.map((r) => {
  if (!/^[a-z][a-z0-9-]+-r[1-9][0-9]*$/.test(r.key)) throw Error('Invalid index key')
  // The first three maps are part of the page itself. The others come with a file, read when one opens them.
  if (r.main === undefined) {
    const content = fs.readFileSync(path.join(library, 'packs', r.key + '.orrery'), 'utf8')
    if (createHash('sha256').update(content).digest('hex') !== r.signature || content.includes('<'))
      throw Error('Rebuild the template for ' + r.key)
    if (single) packets.push('<script type="application/json" id="pack-' + r.key + '">' + content + '</script>')
    else {
      fs.writeFileSync(path.join(shop, 'a', r.key + '.orrery'), content)
      later['pack-' + r.key] = '@/a/' + r.key + '.orrery'
    }
  }
  return {
    ...r,
    areasImage: data(path.join(library, 'areas', r.key + '.jpg')),
    thumb: data(path.join(library, 'thumbs', r.key + '.jpg')),
  }
})
assets.later = later
const web = path.join(root, 'guide/pictures')
assets.pages = {}
assets.paper = data(path.join(root, 'art/paper.jpg'))
const volumes = ['chapters', 'player', 'creator'].map((name) => JSON.parse(read('guide/' + name + '.json')))
const files = new Set([
  ...volumes.flat().flatMap((c) => [c.picture, ...(c.second ? [c.second] : [])]),
  'lantern',
  'maker',
  'zenith',
  'gm-pencil',
  'player-pencil',
  'creator-pencil',
  'dice-art',
])
// A picture of the app exists once in each language, in its own folder. Art exists once.
for (const stem of files)
  for (const name of fs.existsSync(path.join(web, stem + '.webp')) ? [stem] : ['en/' + stem, 'fr/' + stem])
    assets.pages[name] = data(path.join(web, name + '.webp'))
// The silver finish: materials laid over the styles, in the table and in the players' windows.
const skin = (n) => read('skin/' + n + '.css')
const metal =
  ':root{' +
  ['frame', 'tex', 'ring', 'primary', 'quiet', 'on']
    .map((n) => '--' + n + ':url(' + styled(path.join(root, 'art/skin', n + '.webp')) + ');')
    .join('') +
  '}'
const player = metal + skin('player') + skin('dice')
const code = require(path.join(lib, 'esbuild')).buildSync({
  entryPoints: [path.join(root, 'src/main.js')],
  bundle: true,
  loader: { '.css': 'text' },
  nodePaths: [lib],
  format: 'iife',
  minify: true,
  write: false,
  legalComments: 'none',
  target: 'es2021',
}).outputFiles[0].text
const give = (v) =>
  single
    ? JSON.stringify(v)
    : 'JSON.parse(' +
      JSON.stringify(JSON.stringify(v)) +
      ",(k,v)=>typeof v==='string'&&v.startsWith('@/')?location.origin+v.slice(1):v)"
const script =
  '/*! ' +
  read(path.join(lib, 'three/LICENSE')) +
  ' */\nconst SERVED=' +
  !single +
  ',SKIN=' +
  JSON.stringify(player) +
  ',ART=' +
  give(ART) +
  ',EXTRA=' +
  give(assets) +
  ';\n' +
  code
const css =
  read('src/table/table.css').replace('/*SPLASH*/', styled(path.join(root, 'art/splash.webp'))) +
  '\n' +
  read('src/guide/reader.css') +
  '\n' +
  read('src/maps/collection.css') +
  '\n' +
  metal +
  skin('dm') +
  skin('dice')
const html = read('src/index.html')
if (single) {
  const out = path.resolve(process.argv[process.argv.indexOf('--file') + 1])
  const page = html
    .replace('<!--STYLE-->', () => '<style>' + css + '</style>')
    .replace(
      '<!--SCRIPT-->',
      () => packets.join('\n') + '\n<script>' + script.replace(/<\/script/gi, '<\\/script') + '</script>',
    )
  fs.mkdirSync(path.dirname(out), { recursive: true })
  fs.writeFileSync(out, page)
  console.log('Built', path.basename(out), ((Buffer.byteLength(page) / 1048576) | 0) + ' MB')
} else {
  fs.writeFileSync(
    path.join(shop, 'index.html'),
    html
      .replace('<!--STYLE-->', '<link rel="stylesheet" href="' + keep(css, 'css') + '">')
      .replace('<!--SCRIPT-->', '<script src="' + keep(script, 'js') + '"></script>'),
  )
  fs.rmSync(dist, { recursive: true, force: true })
  fs.renameSync(shop, dist)
  const size = (f) => fs.statSync(f).size
  console.log(
    'Built dist/',
    (fs.readdirSync(path.join(dist, 'a')).reduce((n, f) => n + size(path.join(dist, 'a', f)), 0) / 1048576) | 0,
    'MB',
  )
}
