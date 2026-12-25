import * as THREE from 'three'

const turn = Math.PI * 2
const { sin, cos } = Math

// All fittings on one wheel share a draw call. The dial's graduations
// use continuous texture coordinates on the turned surfaces only.
function forge() {
  const xyz = [],
    n = [],
    face = [],
    index = []
  function vertex(p, normal, metal, u = 0, v = 0) {
    xyz.push(...p)
    n.push(...normal)
    face.push(metal, u, v)
  }
  function turnProfile(path, steps = 112, angle = 0, span = turn, origin = [0, 0, 0]) {
    for (let j = 1; j < path.length; j++) {
      const [r, y, , v] = path[j - 1],
        [R, Y, kind, V] = path[j]
      const len = Math.hypot(R - r, Y - y),
        nr = (Y - y) / len,
        ny = (r - R) / len
      for (let i = 0; i <= steps; i++) {
        const a = angle + (i * span) / steps,
          x = cos(a),
          z = sin(a)
        const normal = [nr * x, ny, nr * z],
          base = xyz.length / 3
        vertex([origin[0] + r * x, origin[1] + y, origin[2] + r * z], normal, kind, a / turn, v)
        vertex([origin[0] + R * x, origin[1] + Y, origin[2] + R * z], normal, kind, a / turn, V)
        if (i < steps) {
          if (R > 0) index.push(base, base + 1, base + 3)
          if (r > 0) index.push(base + 3, base + 2, base)
        }
      }
    }
  }
  function tri(a, b, c, metal) {
    const ba = new THREE.Vector3(...b).sub(new THREE.Vector3(...a))
    const ca = new THREE.Vector3(...c).sub(new THREE.Vector3(...a))
    const normal = ba.cross(ca).normalize().toArray(),
      i = xyz.length / 3
    for (const v of [a, b, c]) vertex(v, normal, metal)
    index.push(i, i + 1, i + 2)
  }
  function lance(a, r, y, width, h, tip, tail, metal, skew = 0) {
    function at(d, t, s) {
      return [(r + d) * cos(a) - t * sin(a), y + s, (r + d) * sin(a) + t * cos(a)]
    }
    const A = at(tip, skew, 0),
      B = at(0, -width, 0),
      C = at(-tail, 0, 0),
      D = at(0, width, 0)
    const E = at(0, 0, h),
      F = at(0, 0, -h)
    tri(A, B, E, metal)
    tri(B, C, E, metal)
    tri(C, D, E, metal)
    tri(D, A, E, metal)
    tri(B, A, F, metal)
    tri(C, B, F, metal)
    tri(D, C, F, metal)
    tri(A, D, F, metal)
  }
  function gem(a, r, y, w, h, metal, detail = 0) {
    const geo = new THREE.IcosahedronGeometry(1, detail)
    const p = geo.getAttribute('position')
    const pt = (i) => [r * cos(a) + w * p.getX(i), y + h * p.getY(i), r * sin(a) + w * p.getZ(i)]
    for (let i = 0; i < p.count; i += 3) tri(pt(i), pt(i + 1), pt(i + 2), metal)
    geo.dispose()
  }
  function bezel(a, r, y, size, metal) {
    const path = [
      [0, -0.45],
      [1, -0.45, 1],
      [1.15, -0.19, 2],
      [1.15, 0.05, 0],
      [0.97, 0.22, 3],
      [0.86, 0.22, 2],
      [0.8, 0.07, 0],
      [0.69, 0.13, 1],
      [0.64, 0.26, 3],
      [0, 0.26, 0],
    ]
    turnProfile(
      path.map(([x, y, m]) => [x * size, y * size, m]),
      14,
      a,
      turn,
      [r * cos(a), y, r * sin(a)],
    )
    gem(a, r, y + 0.25 * size, 0.65 * size, 0.63 * size, metal)
  }
  function mesh(surface, name, parent) {
    const geo = new THREE.BufferGeometry()
    for (const [k, ar] of [
      ['position', xyz],
      ['normal', n],
      ['alloy', face],
    ])
      geo.setAttribute(k, new THREE.Float32BufferAttribute(ar, 3))
    geo.setIndex(index)
    const obj = new THREE.Mesh(geo, surface)
    obj.name = name
    parent.add(obj)
    return obj
  }
  return { turnProfile, lance, gem, bezel, mesh }
}

const metalVertex = `
attribute vec3 alloy;
varying vec3 localP,N,P,finish;
void main(){
  localP=position;
  finish=alloy;
  P=(modelMatrix*vec4(position,1.)).xyz;
  N=normalize(mat3(modelMatrix)*normal);
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`

const metalFragment = `
uniform vec3 heart;
uniform float seconds, awake;
varying vec3 localP,N,P,finish;
float hash(vec3 p) {
  p=fract(p*.1031);
  p+=dot(p,p.zyx+31.32);
  return fract((p.x+p.y)*p.z);
}
float grain(vec3 p) {
  vec3 q=floor(p);
  vec3 u=fract(p);
  u=u*u*(3.-2.*u);
  vec2 a=vec2(mix(hash(q),hash(q+vec3(1,0,0)),u.x),
              mix(hash(q+vec3(0,1,0)),hash(q+vec3(1,1,0)),u.x));
  q.z+=1.;
  vec2 b=vec2(mix(hash(q),hash(q+vec3(1,0,0)),u.x),
              mix(hash(q+vec3(0,1,0)),hash(q+vec3(1,1,0)),u.x));
  vec2 s=mix(a,b,u.z);
  return mix(s.x,s.y,u.y);
}
float graduations(float n,float w){
  float d=abs(fract(finish.y*n+.5)-.5);
  float aa=max(.003,fwidth(finish.y)*n*.55);
  return (1.-smoothstep(w-aa,w+aa,d))*min(1.,1./aa);
}
void main(){
  vec3 v=isOrthographic?vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]):normalize(cameraPosition-P);
  vec3 n=normalize(N);
  vec3 toStar=heart-P;
  float d=length(toStar);
  vec3 axis=normalize(toStar);
  vec3 l=normalize(vec3(-.67,.8,-.39));
  vec3 sky=normalize(vec3(.57,.44,.69));
  float rough=grain(localP*24.);
  float age=grain(localP*9.);
  float tag=finish.x;
  float nv=clamp(dot(n,v),0.,1.);
  float nl=dot(n,l);
  float pulse=1.+.06*sin(2.95*seconds);
  vec3 c;
  if(tag<4.5) {
    float patina=smoothstep(.63,.93,.6*age+.4*rough);
    float gold=tag<.5?.055:(tag<1.5?.35:(tag<2.5?.73:1.15));
    if(tag>3.5){
      
      float ticks=graduations(96.,.11)*smoothstep(.07,.31,finish.z);
      float hours=graduations(24.,.06);
      gold=mix(.105,1.1,max(ticks,hours));
    }
    vec3 tint=mix(vec3(.45,.17,.047),vec3(.93,.55,.2),min(gold,1.));
    vec3 albedo=mix(tint*gold,vec3(.026,.135,.118),patina);
    vec3 r=reflect(-v,n);
    float streak=.59*r.y+.31*r.z-.62*r.x+.08*(rough-.5);
    float mirror=smoothstep(.43,.54,streak)-.81*smoothstep(.62,.77,streak);
    float gleam=exp(-86.*abs(streak-.06));
    float shine=pow(max(0.,dot(r,l)),12.)+3.*pow(max(0.,dot(r,l)),70.);
    float rim=pow(max(0.,dot(r,sky)),17.);
    float fres=pow(1.-nv,3.);
    float spec=clamp(gold+.19,.1,1.);
    c=albedo*(.128+.375*max(nl,0.)+.10*n.y+mirror);
    c+=mix(tint,vec3(1.,.92,.64),.52)*spec*(1.-patina)*(.24*fres+.71*gleam+shine);
    c+=vec3(.56,.86,1.)*(.1*fres+rim)*spec;
    float fire=max(0.,dot(n,axis));
    float focus=pow(max(0.,dot(r,axis)),7.);
    c+=vec3(.033,.56,.68)*(fire*.54+focus*1.3)*(.13+spec)*pulse*(.9+awake)/(d*d+.1);
    c*=(.76+.42*rough)*(.79+.33*age);
  } else if(tag<6.5) {
    float lit=pow(max(0.,dot(reflect(-v,n),sky)),8.);
    c=tag<5.5?vec3(.015,.82,1.27):vec3(1.35,.26,.04);
    c*=.24+.6*nv*nv+.28*nl+.22*rough;
    c*=pulse*(1.+awake);
    c+=vec3(1.5,1.95,2.)*lit;
  } else {
    float f=pow(max(0.,nv),3.);
    float flux=grain(localP*6.+vec3(0.,seconds*.57,0.));
    c=mix(vec3(.015,.41,1.),vec3(.09,1.5,2.75),flux);
    c+=vec3(1.98,1.95,1.51)*f*mix(.36,1.46,flux);
    c+=pow(1.-nv,4.)*vec3(.47,1.32,2.1);
    c*=pulse*(1.+.45*awake);
  }
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

function wheel(tier, surface, group) {
  const f = forge(),
    r = [1.84, 1.45, 1.065][tier],
    w = [0.139, 0.108, 0.082][tier]
  // Cross-section of a lathe cut bronze rim, outside to inside.
  const profile = [
    [0.84, -0.65],
    [1, -0.44, 2],
    [1, -0.26, 3],
    [0.86, -0.18, 1],
    [0.86, 0.2, 1],
    [1, 0.31, 2],
    [1, 0.53, 3],
    [0.83, 0.74, 2],
    [0.63, 0.74, 3],
    [0.56, 0.59, 1, 1],
    [-0.56, 0.59, 4, -1],
    [-0.66, 0.74, 1],
    [-0.8, 0.74, 3],
    [-1, 0.51, 2],
    [-1, -0.41, 1],
    [-0.82, -0.65, 2],
    [0.84, -0.65, 1],
  ]
  f.turnProfile(profile.map(([x, y, m, v]) => [r + x * w, y * w, m, v]))
  const count = [8, 6, 4][tier]
  for (let i = 0; i < count; i++) {
    const a = (turn * i) / count
    const large = i % 2 === 0
    const size = w * (large ? 1.29 : 0.92)
    for (const sign of [-1, 1]) {
      f.lance(a + ((sign * size) / r) * 1.56, r, 0.72 * w, w * 0.105, 0.42 * w, 0.47 * w, 0.43 * w, 3)
      if (large) {
        const da = sign * 0.086
        f.lance(a + da, r + 0.33 * w, 0.24 * w, 0.46 * w, 0.52 * w, 1.62 * w, 0.65 * w, 2, sign * 0.05)
      }
    }
    if (large || tier === 0) {
      f.lance(a, r, 0, 0.97 * w, 0.71 * w, large ? 3.08 * w : 1.93 * w, 2.24 * w, 2)
      f.lance(a, r + 0.32 * w, 0.45 * w, 0.43 * w, 0.38 * w, large ? 2.5 * w : 1.4 * w, 0.8 * w, 3)
    }
    f.bezel(a, r, 0.86 * w, size, large ? 5 : 6)
  }
  if (tier === 0) {
    for (let i = 0; i < 32; i++) {
      if (i % 4 === 0) continue
      const a = (turn * i) / 32
      f.lance(a, r + 0.085, 0, 0.052, 0.05, 0.092, 0.04, 2)
      if (i % 2 === 0) f.gem(a, r, 0.067, 0.036, 0.034, 3)
    }
  }
  return f.mesh(surface, ['Ecliptic', 'Meridian', 'Horizon'][tier], group)
}

function glare(uniforms, parent) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 2.6),
    new THREE.ShaderMaterial({
      uniforms,
      depthWrite: false,
      transparent: true,
      blending: THREE.AdditiveBlending,
      vertexShader: `
      varying vec2 xy;
      void main(){
        xy=uv*2.-1.;
        vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
        p.xy+=position.xy;
        p.z+=.44;
        gl_Position=projectionMatrix*p;
      }`,
      fragmentShader: `
      varying vec2 xy;
      uniform float seconds,awake;
      void main(){
        float r=length(xy);
        float a=.18+.08*sin(.5*seconds);
        vec2 p=abs(mat2(cos(a),sin(a),-sin(a),cos(a))*xy);
        float glint=exp(-49.*min(p.x,p.y))*pow(max(0.,1.-r),3.);
        float halo=exp(-5.*r)*smoothstep(.0,.4,1.-r);
        gl_FragColor=vec4((vec3(.05,.72,1.)*halo+vec3(.3,1.1,1.3)*glint)*(.8+awake),1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
  mesh.name = 'Starburst'
  parent.add(mesh)
}

export function createOrrery(scene) {
  const root = new THREE.Group()
  root.name = 'The Wyrm’s Orrery'
  root.position.set(16.02, 1.95, 9.32)
  scene.add(root)
  const uniforms = { heart: { value: root.position }, seconds: { value: 0 }, awake: { value: 0 } }
  const surface = new THREE.ShaderMaterial({ uniforms, vertexShader: metalVertex, fragmentShader: metalFragment })
  const cradle = new THREE.Group()
  root.add(cradle)
  const mounts = [0, 1, 2].map(() => {
    const frame = new THREE.Group()
    cradle.add(frame)
    return frame
  })
  const wheels = mounts.map((mount, i) => wheel(i, surface, mount))
  const f = forge()
  f.gem(0, 0, 0, 0.393, 0.404, 7, 2)
  const sun = f.mesh(surface, 'Heart of the star', root)
  const corona = forge()
  for (let i = 0; i < 16; i++) {
    const a = (i * turn) / 16
    corona.lance(a, 0.515, 0, i % 2 ? 0.042 : 0.085, 0.078, i % 4 ? (i % 2 ? 0.1 : 0.21) : 0.305, 0.107, 3)
    if (i % 2 === 0) corona.gem(a, 0.517, 0.064, 0.047, 0.043, 5)
  }
  const crown = corona.mesh(surface, 'Corona', cradle)
  glare(uniforms, root)
  let last,
    surge = 0
  function update(t, awake = 0, lean = 0) {
    const dt = Math.max(0, Math.min(0.1, t - (last ?? t)))
    last = t
    surge += dt * awake
    uniforms.seconds.value = t
    uniforms.awake.value = awake
    root.position.y = 1.95 + 0.039 * sin(t * 1.62) + 0.018 * awake
    root.position.z = 9.32 + root.position.y * lean
    cradle.rotation.x = 0.29 + 0.041 * sin(0.4 * t) + 0.08 * awake
    mounts[0].rotation.x = -0.14 - cradle.rotation.x - 0.02 * awake
    mounts[1].rotation.y = 0.56 + 0.21 * sin(t * 0.314) + 0.25 * awake
    mounts[2].rotation.y = -0.57 + 0.17 * sin(t * 0.39) - 0.36 * awake
    wheels[0].rotation.set(0, 0.31 + t * 0.085 + surge * 1.1, -0.147 + 0.046 * sin(t * 0.34), 'ZXY')
    wheels[1].rotation.set(
      0.126 + 0.11 * sin(t * 0.37),
      -0.39 - t * 0.15 - surge * 2.27,
      0.99 - 0.53 * awake + 0.048 * sin(t * 0.62),
      'XZY',
    )
    wheels[2].rotation.set(
      0.19 * sin(t * 0.41),
      0.25 + t * 0.254 + surge * 3.05,
      -0.97 + 0.58 * awake + 0.095 * cos(t * 0.42),
      'XZY',
    )
    for (let i = 0; i < 3; i++) wheels[i].scale.setScalar(1 + awake * (0.084 - 0.011 * i))
    sun.rotation.set(0.44 * t + surge, 0.51 * t + surge, 0.183 * t)
    sun.scale.setScalar(1 + 0.021 * sin(2.95 * t) + 0.122 * awake)
    crown.rotation.set(0.09 * sin(0.67 * t), 0.59 - 0.31 * t - 2 * surge, 0.12 * cos(t * 0.42), 'XZY')
    crown.scale.setScalar(1 + 0.151 * awake)
  }
  update(0)
  return update
}
