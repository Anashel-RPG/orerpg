import * as T from 'three'
import {
  state,
  textures,
  spells,
  dist,
  walls,
  doorLine,
  near,
  inside,
  columns,
  seal,
  sun,
  pit,
} from '../engine/artmap.js'
import { gates } from '../engine/artmap.js'
import { casting } from '../engine/casting.mjs'
import { terrain } from '../engine/stone.js'
import { createOrrery } from '../engine/orrery.js'
import { createSpells } from '../engine/spells.js'
import { createPost } from './scenes/post.js'
import { createBreath } from '../engine/breath.js'
import { caustics } from '../engine/water.js'
import { engine } from '../engine/engine.js'
import { props } from '../engine/props.js'
import { controls } from './table/table.js'
import { served } from './host.js'
import { createAudio } from '../engine/sounds.js'
const canvas = document.querySelector('canvas')
const opt = new URLSearchParams(location.search),
  capture = opt.has('capture')
if (capture) {
  let seed = 135
  Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
}
const S = state(),
  A = createAudio()
async function start() {
  const tx = await textures()
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: false,
    preserveDrawingBuffer: capture,
    powerPreference: 'high-performance',
    antialias: false,
  })
  if (!renderer.extensions.has('EXT_color_buffer_float')) throw Error('float')
  renderer.debug.onShaderError = (gl, pr, v, f) => {
    throw Error([gl.getProgramInfoLog(pr), gl.getShaderInfoLog(v), gl.getShaderInfoLog(f)].join(' '))
  }
  const scene = new T.Scene()
  scene.add(new T.HemisphereLight(0xc4dfff, 0x786b5e, 1.25))
  for (let [c, p, x, y, z] of [
    [0xffe6bd, 2.5, -5, 9, -5],
    [0x97e9ff, 1.17, 2, 5, 4],
  ]) {
    const l = new T.DirectionalLight(c, p)
    l.position.set(x, y, z)
    scene.add(l)
  }
  const camera = new T.OrthographicCamera(-16, 16, 9, -9, 0, 80)
  camera.up.set(0, 0, -1)
  const floor = terrain(scene, tx)
  const updateProps = props(scene, floor.uniforms, S)
  const gears = engine(scene, floor.uniforms, tx)
  const orrery = createOrrery(scene),
    sp = createSpells(scene),
    post = createPost(renderer, S, tx)
  const breath = createBreath(scene, floor.uniforms, S)
  const water = caustics(renderer, scene, floor.uniforms)
  renderer.initTexture(tx.medallions)
  let ui
  const rt = new T.WebGLRenderTarget(32, 18, {
    type: T.HalfFloatType,
    depthTexture: new T.DepthTexture(32, 18, T.UnsignedIntType),
  })
  const limit = Math.min(3840, renderer.capabilities.maxTextureSize)
  function resize() {
    let w = Math.max((innerHeight * 16) / 9, innerWidth)

    canvas.style.width = w + 'px'
    canvas.style.height = (w * 9) / 16 + 'px'
    let rw = Math.max(96, Math.round(Math.min(w * Math.min(1.45, devicePixelRatio || 1), limit) / 16) * 16),
      rh = (rw * 9) / 16
    renderer.setSize(rw, rh, false)
    rt.samples = 0
    rt.setSize(rw, rh)
  }
  const check = casting({ walls, gates, columns, inside })
  function cast(id, x, z) {
    const m = S.pieces[S.hero]
    const error = check(id, m, x, z)
    if (error) return error
    sp.cast(spells[id], m.x, m.z, x, z, S.t)
    post.stir(spells[id], m, { x, z })
    const lag = Math.min(0.95, 0.31 + dist(x, z, m.x, m.z) * 0.037)
    floor.ripple(x, z, S.t + (id === 0 ? lag : id === 3 ? 0.79 : 0), id)
    A.cue(spells[id], lag, x)
  }
  function awaken(next = !S.awakened) {
    S.awakened = next
    S.event = S.t
    S.archive = next
    S.furnace = next
    floor.ripple(16, 9.3, S.t, 4)
    A.cue('heart', next ? 1 : 0, 16)
  }
  function rune(which) {
    S[which] = !S[which]
    A.cue(which, S[which], which === 'archive' ? 4 : 28)
    if (S.archive && S.furnace) awaken(true)
    else if (S.awakened) S.awakened = false
  }
  function blocked(d, from, to) {
    // The swing spans a quarter turn. For each base use its closest point in that arc.
    const lo = Math.min(from, to),
      hi = Math.max(from, to)
    return [...S.pieces, ...(S.occupants?.() || [])].some((m) => {
      const dir = Math.atan2(m.z - d.z, m.x - d.x)
      const a = Math.min(hi, Math.max(lo, dir))
      const line = (angle) => doorLine({ ...d, angle })
      return Math.min(near(m.x, m.z, line(a)), near(m.x, m.z, line(lo)), near(m.x, m.z, line(hi))) <= 0.31
    })
  }
  function toggle(i) {
    let d = S.doors[i]
    if (blocked(d, d.angle, d.unlatched ? d.close : d.open)) return false
    d.unlatched = !d.unlatched
    A.cue('gate', +d.unlatched, d.x)
    return true
  }
  function simulate(dt) {
    S.t += dt
    ui.advance(dt)
    const slide = (now, to, k) => (now > to ? Math.max(to, now - k * dt) : Math.min(to, now + k * dt))
    for (let d of S.doors) {
      const target = d.unlatched ? d.open : d.close
      if (d.angle === target) continue
      const next = slide(d.angle, target, 2.52)
      if (!blocked(d, d.angle, next)) d.angle = next
    }
    S.lean = slide(S.lean, S.angle, 44)
    S.awake = slide(S.awake, +S.awakened, 0.61)
    S.arcTime = (S.arcTime || 0) + dt * S.awake
    S.arc = slide(S.arc || 0, S.archive ? 1 : 0, 1.12)
    S.forge = slide(S.forge || 0, S.furnace ? 1 : 0, 1.12)
    A.level(S.awake)
  }
  function draw(dt) {
    let [x, z] = S.focus,
      a = (S.lean * Math.PI) / 180,
      cs = Math.cos(a)
    camera.position.set(x, 40 * cs, z + 40 * Math.sin(a))
    camera.lookAt(x, 0, z)
    camera.top = 9 * cs
    camera.bottom = -9 * cs
    camera.zoom = S.zoom
    camera.updateProjectionMatrix()
    gears(S.t)
    orrery(S.t, S.awake, Math.tan(a))
    floor.update(S, sp.update(S.t))
    updateProps((rt.width / 32) * S.zoom)
    breath()
    if (z - 9 / S.zoom < 13.6 && z + 9 / S.zoom > 5.1 && x - 16 / S.zoom < 20.5 && x + 16 / S.zoom > 11.5) water(a)
    renderer.setRenderTarget(rt)
    renderer.render(scene, camera)
    post.draw(rt, dt)
  }
  function step(dt) {
    simulate(dt)
    ui.paint(dt, draw)
  }
  const run = (sec, ds = 0.05) => {
    const count = Math.max(1, Math.ceil(sec / ds))
    for (let j = 0; j < count; j++) {
      simulate(sec / count)
      if (S.fog && j + 1 < count) draw(sec / count)
    }
    draw(sec / count)
  }
  ui = controls({
    repaint: () => {
      tx.medallions.needsUpdate = true
      renderer.initTexture(tx.medallions)
    },
    canvas,
    tx,
    S,
    A,
    cast,
    check,
    awaken,
    toggle,
    rune,
    post,
    pump,
  })
  window.addEventListener('resize', resize)
  resize()
  step(0)
  document.body.classList.add('ready')
  if (served) ui.atlas.arrive(opt)
  if (opt.has('qa'))
    window.lab = { S, run, step, draw, cast, awaken, toggle, rune, post, renderer, rt, scene, sp, ui, resize }
  // Window animation timestamps can have different origins. Read a single
  // clock so bringing the player surface forward never jumps the simulation.
  let last
  function pump() {
    const t = performance.now()
    if (last !== undefined && t - last < 3) return
    const elapsed = last === undefined ? 0 : Math.max(0, (t - last) * 0.001)
    last = t
    step(Math.min(0.08, elapsed))
  }
  function animate() {
    if (!document.hidden) pump()
    requestAnimationFrame(animate)
  }
  requestAnimationFrame(animate)
}
start().catch((e) => {
  document.body.classList.add('failed')
  document.getElementById('loading').textContent =
    'The table needs WebGL 2 and floating-point colour buffers. Reload in a hardware-accelerated browser.'
  console.error(String(e).slice(0, 1700))
})
