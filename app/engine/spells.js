import * as THREE from 'three'

const { sin, cos, PI, sqrt, exp, min, max, abs, hypot, floor } = Math
const TAU = 2 * PI
const clamp = (a) => max(0, min(1, a))
const smooth = (a) => ((a = clamp(a)), a * a * (3 - 2 * a))
const pulse = (t, rise, end) => smooth(t / rise) * smooth((end - t) / (end - rise))
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k)
const polar = ([x, h, z], a, r, y = 0) => [x + r * cos(a), h + y, z + r * sin(a)]
const cold = [0.055, 0.52, 1],
  white = [1, 1, 1],
  ice = [0.28, 1, 1]
const blue = [0.047, 0.2, 1],
  arc = [0.34, 0.82, 1]
const flame = [1, 0.095, 0.008],
  gold = [1, 0.53, 0.07],
  hot = [1, 0.91, 0.47]
const violet = [0.43, 0.045, 1],
  pink = [0.99, 0.38, 1]

// Transparent ink and additive light share a premultiplied batch. Stroke width
// is measured in view space, so vertical bolts still read from steep angles.
function batch(scene) {
  const geometry = new THREE.BufferGeometry()
  const stride = 14
  const data = new Float32Array(90000 * stride)
  const buffer = new THREE.InterleavedBuffer(data, stride).setUsage(THREE.DynamicDrawUsage)
  for (const [name, n, i] of [
    ['position', 3, 0],
    ['axis', 3, 3],
    ['ink', 4, 6],
    ['brush', 4, 10],
  ]) {
    geometry.setAttribute(name, new THREE.InterleavedBufferAttribute(buffer, n, i))
  }
  const material = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    premultipliedAlpha: true,
    depthWrite: false,
    vertexShader: `
      attribute vec3 axis;
      attribute vec4 ink, brush;
      varying vec4 vColor, vBrush;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        vBrush=brush;
        vColor=ink;
        if(brush.w<0.){
          vec2 d=(modelViewMatrix*vec4(axis,0.)).xy;
          p.xy+=vec2(-d.y,d.x)*brush.y*brush.z/max(length(d),.0001);
        }else{
          p.xy+=axis.xy;
        }
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec4 vColor,vBrush;
      float hash(vec2 p){
        vec3 a=fract(p.xyx*.1031);
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
      }
      void main(){
        vec2 uv=vBrush.xy;
        float shape=vBrush.w, k=1.;
        if(shape<0.){
          float d=abs(uv.y);
          k=shape< -1.5 ? (1.-d)*(1.-d) : 1.-smoothstep(.45,1.,d);
        }else if(shape>0.){
          float d=dot(uv,uv);
          if(d>1.)discard;
          if(shape<1.5){
            k=1.-sqrt(d);
            k=k*k*k;
          }else if(shape<2.5){
            k=1.-smoothstep(.3,1.,d);
          }else{
            vec2 q=uv*2.8+vec2(vBrush.z*.73,-vBrush.z);
            float f=noise(q)+noise(q*2.1)*.54+noise(q*5.)*.25;
            k=smoothstep(.05,.9,1.-d+f*.64-.71)*(1.-smoothstep(.45,1.,d));
          }
        }
        gl_FragColor=vColor*k;
      }`,
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.visible = false
  mesh.renderOrder = 112
  mesh.name = 'Spell light'
  scene.add(mesh)
  let n = 0
  function vertex(p, axis, col, k, a, u, v, w, kind) {
    data[n++] = p[0]
    data[n++] = p[1]
    data[n++] = p[2]
    data[n++] = axis[0]
    data[n++] = axis[1]
    data[n++] = axis[2]
    data[n++] = col[0] * k
    data[n++] = col[1] * k
    data[n++] = col[2] * k
    data[n++] = a
    data[n++] = u
    data[n++] = v
    data[n++] = w
    data[n++] = kind
  }
  const zero = [0, 0, 0]
  function facet(A, B, C, col, k, a) {
    if (n + stride * 3 > data.length) return
    for (const p of [A, B, C]) vertex(p, zero, col, k, a, 0, 0, 0, 0)
  }
  function spot(p, r, col, k, kind = 1, time = 0, alpha = 0) {
    if (r < 0.002 || k < 0.001 || n + stride * 6 > data.length) return
    for (const i of [0, 1, 2, 2, 1, 3]) {
      const u = (i & 1) * 2 - 1,
        v = (i & 2) - 1
      vertex(p, [u * r, v * r, 0], col, k, alpha, u, v, time, kind)
    }
  }
  function line(A, B, width, col, k, soft = false, taper = 1) {
    if (k < 0.002 || width < 0.0001 || n + stride * 6 > data.length) return
    const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]]
    for (const i of [0, 1, 2, 2, 1, 3]) {
      const end = i & 1
      vertex(end ? B : A, d, col, k, 0, 0, (i & 2) - 1, width * (end ? taper : 1), soft ? -2 : -1)
    }
  }
  function flush() {
    mesh.visible = n > 0
    geometry.setDrawRange(0, n / stride)
    if (n) {
      buffer.clearUpdateRanges()
      buffer.addUpdateRange(0, n)
      buffer.needsUpdate = true
    }
    n = 0
  }
  return { line, spot, facet, flush }
}

export function createSpells(scene) {
  const { spot, line, facet, flush } = batch(scene)
  const active = []
  let lights = []
  function light(p, r, col, k) {
    if (k < 0.025) return
    lights.push({ x: p[0], z: p[2], r, color: col.map((v) => min(3, v * k)) })
  }
  function ring(p, r, w, col, k, a = 0, len = TAU, soft = false) {
    if (r < 0.02 || k < 0.005) return
    const segments = max(8, Math.ceil(len * max(6, r * 6)))
    let prev = polar(p, a, r)
    for (let i = 1; i <= segments; i++) {
      const next = polar(p, a + (len * i) / segments, r)
      line(prev, next, w, col, k, soft)
      prev = next
    }
  }
  function star(p, r, col, k, a = 0) {
    spot(p, r * 1.9, col, k)
    spot(p, 0.18 * r, white, k * 1.8, 2)
    for (let i = 0; i < 4; i++) line(p, polar(p, a + (i * PI) / 2, r), r * 0.077, col, 1.7 * k, false, 0.01)
  }
  function comet(p, q, r, col, core, k) {
    line(p, q, 0.44 * r, col, k, true, 0)
    line(p, mix(p, q, 0.63), 0.13 * r, core, k * 2, false, 0)
    spot(p, r * 2.9, col, k * 1.4)
    spot(p, r * 0.29, core, k * 2, 2)
  }
  function fireball({ p, s, flight }, t, rnd) {
    const u = t - flight
    function path(v) {
      const q = mix(s, p, v)
      q[1] += 1.4 * sin(v * PI)
      return q
    }
    if (u < 0.36) {
      const head = path(clamp(t / flight))
      for (let i = 0; i < 62; i++) {
        const age = rnd() * 0.36
        const a = rnd() * TAU,
          d = age * rnd() * 1.4
        if (t - age > flight || t < age) continue
        const q = polar(path((t - age) / flight), a, d, age)
        spot(q, (0.34 + age) * (1 - age / 0.37), flame, 0.34, 3, i + t * 4)
        spot(q, 0.038, gold, 1)
      }
      if (u < 0) {
        comet(head, path(clamp((t - 0.16) / flight)), 0.86, flame, hot, 1)
        light(head, 2, flame, 2.3)
      }
    }
    if (u < 0) return
    for (let i = 0; i < 35; i++) {
      const a = rnd() * TAU,
        v = u - rnd() * 0.64,
        life = 1.7 + rnd() * 1.35
      const q = polar(p, a, (1 - exp(-2 * v)) * (0.28 + 2 * rnd()), v * (0.22 + rnd() * 0.85))
      const k = pulse(v, 0.72, life)
      spot(q, 0.39 + v * 0.48, [0.055, 0.037, 0.041], k * 0.52, 3, i + v * 0.7, k * 0.53)
    }
    const shock = 1 - exp(-4.3 * u)
    ring(p, 3.45 * shock, 0.19, flame, 1.4 * smooth(1 - u), 0, TAU, true)
    ring(p, 3.45 * shock, 0.025, gold, 1.8 * smooth(1 - u * 1.4))
    spot(p, 3.8, flame, exp(-2.9 * u) * 2)
    spot(p, 1.9, hot, exp(-9 * u) * 4)
    light(p, 4.6, [1, 0.19, 0.015], 3 * exp(-1.7 * u))
    for (let i = 0; i < 62; i++) {
      const a = i * 2.4,
        v = u - rnd() * 0.38,
        life = 0.46 + rnd() * 0.95
      const q = polar(p, a, (1 - exp(-4 * v)) * (0.13 + 2 * rnd()), rnd() * v * 1.81)
      const k = pulse(v, 0.16, life)
      const size = (0.43 + rnd() * 0.76) * sqrt(k)
      spot(q, size, flame, k * 0.7, 3, i + v * 2)
      spot(q, 0.52 * size, gold, k * 0.68, 3, i + v * 2)
    }
    for (let i = 0; i < 150; i++) {
      const v = u - rnd() * 0.33,
        a = i * 2.4,
        vel = rnd() * 5 + 0.4,
        h = 1 + rnd() * 4.7,
        life = 0.45 + 1.86 * rnd()
      const pos = (f) => polar(p, a, vel * (1 - exp(-1.85 * f)), max(0.02, h * f - 4 * f * f) + 0.22 * f)
      const q = pos(v),
        k = pulse(v, 0.024, life)
      line(q, pos(max(0, v - 0.063)), 0.023, gold, k * 1.84, false, 0.04)
      spot(q, 0.16, flame, k * 1.3)
    }
  }
  function lightning({ p, s }, t, rnd) {
    const bolt = (a, b, k, w, depth, branch = true) => {
      if (k < 0.04) return
      if (depth === 0) {
        line(a, b, w * 7, blue, 0.8 * k, true)
        line(a, b, w, arc, 2.8 * k)
        return
      }
      const d = hypot(...a.map((v, i) => v - b[i]))
      const mid = polar(
        mix(a, b, 0.39 + 0.22 * rnd()),
        rnd() * TAU,
        d * (0.095 + 0.23 * rnd()),
        (rnd() - 0.5) * d * 0.17,
      )
      bolt(a, mid, k, w, depth - 1, branch)
      bolt(mid, b, k, w * 0.92, depth - 1, branch)
      if (branch && depth > 1 && rnd() < 0.36) {
        bolt(mid, polar(mid, rnd() * TAU, d * 0.56, 0.08), k * 0.64, w * 0.55, depth - 1, false)
      }
    }
    const fade = smooth(2.3 - t)
    const beat = t % 0.32
    const k = fade * (0.23 + exp(-beat * 13))
    const base = polar(p, 0, 0, 0.16)
    for (let i = 0; i < 7; i++) {
      const a = (TAU * i) / 7 + t * 0.69
      const q = polar(base, a, 1.62 + 0.82 * sin(a * 4 + t), 0.13)
      const f = k * (0.68 + 0.33 * cos(i + t * 13))
      bolt(base, q, f, 0.032, 4)
      star(q, 0.25, arc, f, 0.74)
      spot(q, 0.79, blue, f)
    }
    if (t < 1.55) bolt(s, base, k * smooth((1.55 - t) * 2), 0.043, 6)
    const flash = exp(-beat * 11) * fade
    const cloud = polar(p, 3.35, 3.9, 6)
    bolt(cloud, base, flash, 0.087, 6)
    spot(base, 2.76, blue, k)
    star(base, 0.55 + flash * 0.79, arc, k, 1.45)
    ring(p, 0.2 + beat * 8, 0.043, arc, flash)
    light(base, 4, blue, 2.5 * k)
    for (let i = 0; i < 46; i++) {
      const a = i * 2.4,
        v = (t * 1.57 + i * 0.37) % 1
      const q = polar(p, a, v * 2.77, sin(v * PI) * 1.4)
      line(q, polar(q, a, 0.13), 0.018, arc, (1 - v) * fade * 2, false, 0)
    }
  }

  function frost({ p }, t, rnd) {
    const r = 3.3 * (1 - exp(-2.55 * t))
    const fade = smooth((3.97 - t) * 0.74)
    const k = fade * (0.51 + 0.49 * exp(-t))
    light(p, 4.2, cold, 2 * k)
    spot(p, 4, cold, k * 0.61)
    ring(p, r, 0.27, cold, k, 0, TAU, true)
    ring(p, r, 0.026, ice, k)
    ring(p, 0.93 * r, 0.014, cold, k)
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3 + 0.14
      line(p, polar(p, a, 0.9 * r), 0.038, ice, 0.68 * k)
      for (const d of [-1, 1])
        for (const f of [0.34, 0.58]) {
          const q = polar(p, a, f * r)
          line(q, polar(q, a + (d * PI) / 3, 0.21 * r), 0.024, ice, k)
        }
    }
    for (let i = 0; i < 61; i++) {
      const a = i * 2.4,
        v = t - rnd() * 0.33,
        dist = 1.4 + 1.63 * rnd()
      const q = polar(p, a, dist * (1 - exp(-3 * v)), 0.21 + v * rnd() * 0.29)
      spot(q, 1.12, cold, pulse(v, 0.46, 3.41) * 0.14, 3, i + v * 0.55)
    }
    // Crystal crowns refract cool light along the faces that turn towards the rim.
    for (let i = 0; i < 42; i++) {
      const a = (TAU * i) / 42 + 0.14 + rnd() * 0.08,
        d = 1.49 + 0.94 * rnd()
      const q = polar(p, a, d)
      const v = t - 0.12 * d - 0.17 * rnd(),
        size = 0.43 + rnd() * 0.91
      const h = smooth(v * 4.7) * smooth((3.22 - v) * 1.28) * size
      if (h < 0.01) continue
      const tip = polar(q, a, h * 0.69, h * 1.23)
      const shoulder = polar(q, a, h * 0.27, h * 0.54)
      const glint = max(0, cos(t * 5 + a * 7)) ** 9
      const f = smooth(h * 5)
      for (let j = 0; j < 5; j++) {
        const B = polar(shoulder, a + (TAU * j) / 5, h * 0.245)
        const C = polar(shoulder, a + (TAU * (j + 1)) / 5, h * 0.245)
        const col = [
          [0.04, 0.28, 0.61],
          [0.28, 0.84, 1],
          [0.083, 0.44, 0.8],
          [0.71, 1, 1],
          [0.21, 0.67, 0.91],
        ][j]
        facet(q, B, C, col, 0.5 * f, 0.84 * f)
        facet(tip, B, C, col, (0.85 + 0.49 * glint) * f, 0.88 * f)
        line(tip, B, 0.012, ice, f * 0.39)
      }
      star(tip, 0.31, white, glint * f, 0.01)
      spot(tip, 0.49, ice, 0.63 * f)
    }
    for (let i = 0; i < 118; i++) {
      const v = (t * 0.51 + rnd()) % 1,
        a = i * 2.4 + 0.36 * t
      const q = polar(p, a, r * sqrt(rnd()), (1 - v) * 2.5)
      const f = sin(v * PI) * fade * smooth(5 * t)
      if (i % 5) spot(q, 0.014 + 0.032 * rnd(), white, f * 1.48, 2)
      else star(q, 0.11, ice, f, t)
    }
  }

  function starfall({ p }, t, rnd) {
    const f = pulse(t, 0.63, 4.82)
    const k = smooth(t * 1.5) * smooth((4.72 - t) * 1.4)
    const r = 3.06 * (0.65 + 0.35 * smooth(t * 1.9))
    const a = t * 0.24
    spot(p, r * 1.6, violet, f * 0.46)
    light(p, 4.4, violet, k * 1.48)
    for (const scale of [1, 0.96, 0.81, 0.37]) {
      ring(p, r * scale, 0.019, scale === 0.96 ? gold : pink, k)
      ring(p, r * scale, 0.112, violet, k * 0.78, 0, TAU, true)
    }
    for (let i = 0; i < 12; i++) {
      const b = (TAU * i) / 12 + a
      const q = polar(p, b, r * 0.81)
      line(q, polar(p, b + (PI * 5) / 6, r * 0.81), 0.014, pink, 0.65 * k)
      star(q, i % 3 ? 0.143 : 0.34, hot, k, b)
      const c = (TAU * i) / 12 - a
      for (let j = 1; j <= 5; j++) {
        const theta = c + (TAU * j) / 72
        line(polar(p, theta, r * (j === 3 ? 0.874 : 0.914)), polar(p, theta, r * 0.955), 0.015, hot, k * 0.9)
      }
      const mark = polar(p, c, r * 0.886)
      for (let j = 0; j < 4; j++)
        line(polar(mark, c + (j * PI) / 2, 0.121), polar(mark, c + ((j + 1) * PI) / 2, 0.121), 0.018, hot, k)
      star(polar(p, c, 1.05 * r), 0.105, pink, k, 0)
    }
    for (let i = 0; i < 88; i++) {
      const a = 2.4 * i + 0.28 * t,
        d = r * sqrt(rnd())
      const v = (t * 0.52 + rnd()) % 1
      const q = polar(p, a, d, v * 2.6)
      star(q, 0.023 + 0.083 * rnd(), i % 3 ? pink : gold, k * sin(v * PI), 0.17)
    }
    for (let i = 0; i < 17; i++) {
      const v = t - 0.79 - i * 0.16
      const q = polar(p, i * 2.4, i === 16 ? 0 : 2.28 * sqrt(rnd()))
      const from = polar(q, 4.15 + 0.3 * rnd(), 6 + rnd() * 2, 6.9)
      const w = i === 16 ? 1.5 : 0.69
      if (v < 0) {
        const g = smooth((v + 0.68) * 4.4)
        const head = mix(q, from, -v * 1.48)
        comet(head, mix(head, from, 0.77), w, violet, hot, g)
        star(head, w * 0.39, pink, g, v * 1.91)
        continue
      }
      if (v > 1.25) continue
      const impact = exp(-5 * v) * w
      comet(q, mix(q, from, 0.77 * exp(-13 * v)), w, violet, hot, impact)
      ring(q, (1 - exp(-4 * v)) * 1.67 * w, 0.022, pink, impact * 2)
      star(q, w * (1.1 - v), hot, impact, 1.66)
      spot(q, w * 2.6, pink, impact * 0.65)
      light(q, 2.42 * w, pink, impact * 1.68)
      for (let j = 0; j < 13; j++) {
        const d = (TAU * j) / 13
        const spark = polar(q, d, w * (0.41 + 0.31 * cos(j * 11)) * (1 - exp(-3 * v)) * 1.68, v * (1.24 - v))
        star(spark, 0.11, hot, smooth(1 - v), v)
      }
    }
  }

  const effects = { fireball, lightning, frost, starfall }
  function cast(id, sx, sz, x, z, t) {
    if (!Object.hasOwn(effects, id)) return
    const flight = min(0.95, 0.31 + hypot(x - sx, z - sz) * 0.037)
    const life = { fireball: flight + 4, lightning: 2.3, frost: 4, starfall: 4.83 }[id]
    active.unshift({ id, t, life, flight, s: [sx, 0.68, sz], p: [x, 0.1, z], seed: floor(Math.random() * 4294967296) })
    if (active.length > 12) active.pop()
  }
  function update(t) {
    lights = []
    for (let i = 0; i < active.length;) {
      const spell = active[i],
        u = t - spell.t
      if (u > spell.life) {
        active.splice(i, 1)
        continue
      }
      i++
      if (u < 0) continue
      let seed = spell.seed + (spell.id === 'lightning' ? floor(15 * u) : 0)
      const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
      effects[spell.id](spell, u, rnd)
    }
    flush()
    const strength = (l) => max(...l.color)
    return lights.sort((a, b) => strength(b) - strength(a)).slice(0, 6)
  }
  return { cast, update }
}
