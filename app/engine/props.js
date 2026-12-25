import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { fires, eyes } from './artmap.js'
import { noiseGL } from './stone.js'
import { gateMaterial } from './metal.js'
function gates(scene, S, u) {
  const parts = []
  function add(g, x, y, z, col, a = 0) {
    if (g.index) g = g.toNonIndexed()
    g.rotateX(a).translate(x, y, z)
    let c = new T.Color(col),
      v = new Float32Array(g.getAttribute('position').count * 3)
    for (let i = 0; i < v.length; i += 3) c.toArray(v, i)
    g.setAttribute('color', new T.BufferAttribute(v, 3))
    parts.push(g)
  }
  const box = (x, y, z, u, v, w, c) => add(new T.BoxGeometry(u, v, w), x, y, z, c)
  let gold = 0xd19642,
    bronze = 0x8f642f,
    iron = 0x343d46
  box(0, 0.48, 0, 0.25, 1.1, 0.27, iron)
  for (let i = 0; i < 8; i++)
    box(0.131 + i * 0.205, 0.48, 0, 0.201, 0.916, 0.23, [0x633517, 0x904a27, 0x643518, 0x784224][i % 4])
  for (let i of [0.14, 0.46, 0.75, 0.87]) {
    box(0.84, i, 0, 1.66, 0.065, 0.264, iron)
    for (let s of [-1, 1])
      for (let j = 0; j < 8; j++) add(new T.IcosahedronGeometry(0.023, 0), 0.131 + j * 0.205, i, 0.133 * s, gold)
  }
  box(0.84, 0.942, 0, 1.695, 0.106, 0.3, bronze)
  box(0.84, 0.995, 0, 1.71, 0.018, 0.25, 0x46322b)
  for (let i of [0.18, 0.49, 1.24, 1.55]) box(i, 0.992, 0, 0.057, 0.066, 0.32, iron)
  for (let s of [-1, 1]) box(0.84, 0.998, s * 0.134, 1.685, 0.038, 0.023, gold)
  for (let i of [0, 1.65]) {
    box(i, 0.5, 0, 0.098, 1.0, 0.31, bronze)
    add(new T.CylinderGeometry(0.119, 0.112, 0.165, 10), i, 1.007, 0, gold)
    add(new T.CylinderGeometry(0.082, 0.082, 0.057, 10), i, 1.103, 0, iron)
  }
  for (let s of [-1, 1]) add(new T.TorusGeometry(0.102, 0.018, 6, 20), 1.42, 0.545, s * 0.176, gold)
  add(new T.CylinderGeometry(0.2, 0.217, 0.058, 8), 0.835, 1.036, 0, gold)
  add(new T.CylinderGeometry(0.158, 0.164, 0.023, 8), 0.835, 1.072, 0, iron)
  add(new T.OctahedronGeometry(0.119), 0.835, 1.09, 0, 0xffb849)
  for (let i of [0.18, 0.49, 1.24, 1.55]) {
    for (let s of [-1, 1]) add(new T.IcosahedronGeometry(0.026, 1), i, 1.022, s * 0.102, gold)
  }
  for (let i of [0, 1.65]) add(new T.IcosahedronGeometry(0.059, 1), i, 1.126, 0, bronze)
  const g = mergeGeometries(parts),
    m = gateMaterial(u)
  const all = S.doors.map((d) => {
    let o = new T.Mesh(g, m)
    o.position.set(d.x + 0.18 * Math.cos(d.close), 0, d.z + 0.18 * Math.sin(d.close))
    o.onBeforeRender = () => {
      m.uniforms.gateOpen.value = Math.abs(Math.sin(d.angle - d.close))
      m.uniformsNeedUpdate = true
    }
    scene.add(o)
    return o
  })
  return () =>
    all.forEach((o, i) => {
      o.rotation.y = -S.doors[i].angle
    })
}
function sconces(scene, u) {
  const count = fires.length
  const plane = new T.PlaneGeometry(1, 1)
  let g = new T.InstancedBufferGeometry()
  g.index = plane.index
  g.attributes = plane.attributes
  g.instanceCount = count
  g.setAttribute('lamp', new T.InstancedBufferAttribute(new Float32Array(fires.flatMap(([x, z], i) => [x, z, i])), 3))
  const m = new T.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `attribute vec3 lamp;varying vec3 coord;
  void main(){
    vec4 v=modelViewMatrix*vec4(lamp.x, .21,lamp.y,1.);
    v.xy+=(position.xy+vec2(0.,.215))*vec2(.99,1.60);
    coord=vec3(position.x*2.,uv.y,lamp.z);
    gl_Position=projectionMatrix*v;
  }`,
    fragmentShader: `varying vec3 coord;${noiseGL}
  void main(){
    float id=coord.z*14.85;
    vec2 q=coord.xy;
    float rise=fb(q*vec2(3.24,4.55)+vec2(id,-t*3.4));
    float lace=fb(q*vec2(8.24,7.85)+vec2(id+37.,-t*7.5));
    float h=q.y-.29;
    float d=abs(q.x+(rise-.48)*(.42+max(h,0.)*1.2)+.075*h);
    float flame=.167+rise*.18+.127*lace-length(vec2(d,h*1.29+.099))+.19*h;
    flame+=.14*(rise+lace-1.);
    float core=smoothstep(.122,.47,flame);
    float edge=smoothstep(-.045,.138,flame)*(1.-smoothstep(.53,.70,h))*smoothstep(.072,.28,q.y);
    vec3 col=mix(vec3(1.74,.248,.012),vec3(2.45,1.32,.32),core);
    vec3 halo=vec3(.38,.083,.008)*exp(-dot(vec2(q.x,h*2.),vec2(q.x,h*2.))*5.68)*(.33+rise);
    gl_FragColor=vec4((col*edge+halo)*.62,1.);
  }`,
  })
  const o = new T.Mesh(g, m)
  o.frustumCulled = false
  o.renderOrder = 1
  scene.add(o)
}
function dust(scene, u) {
  const src = []
  function cloud(x, z, kind, count) {
    for (let i = 0; i < count; i++) src.push(x, z, kind, src.length * 0.134 + 1)
  }
  fires.forEach(([x, z]) => cloud(x, z, 0, 19))
  for (let x of [27.5, 36.5]) for (let z of [5.5, 12.5]) cloud(x, z, 1, 15)
  cloud(16.02, 9.35, 2, 286)
  cloud(4.23, 5.37, 3, 66)
  cloud(32, 9, 4, 94)
  let g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array((src.length / 4) * 3), 3))
  g.setAttribute('seed', new T.Float32BufferAttribute(src, 4))
  let m = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    uniforms: u,
    vertexShader: `attribute vec4 seed;uniform float t,aw,scale,archive,furnace,flow;varying vec3 light;
 float rand(float v){return fract(sin(v*31.763)*7625.255);}
 void main(){
  float k=seed.z,s=seed.w;
  float a=rand(s+.87)*6.2832,b=rand(s+4.),c=rand(s+56.),h=rand(s+90.);
  float age=fract(t*(.26+b*.37)+rand(s));
  float height=.58+age*(1.08+c*.86);
  vec3 p=vec3(seed.x,height,seed.y);
  float w=mix(.045,.092,c);
  vec2 u=vec2(cos(a),sin(a));vec2 q=(.1+.49*age)*u+.15*sin(t*3.3+a*4.+age*7.)*age;
  if(k<1.5){
    if(k>.5){q.y+=1.98*(h-.5);p.y-=.33;}
    light=vec3(1.98,.51,.034)*sin(age*3.142)*(.35+h);
  }else{
    float R=k<2.5?2.9:k<3.5?1.4:1.82;
    float phase=k<2.5?aw:k<3.5?archive:furnace;
    age=fract(t*(.114+.096*b)+h+.16*flow);
    p.y=.31+age*(.97+1.94*c+phase*1.96);
    float ang=a+t*(.19+c*.15)+flow*.42-age;
    q=vec2(cos(ang),sin(ang))*R*sqrt(h)*(.77+.29*sin(t*.41+b*6.28));
    light=k<2.5?vec3(.23,.91,1.22):k<3.5?vec3(1.,.4,1.67):vec3(2.,.71,.12);
    light*=sqr(sin(age*3.14159))*(.21+1.52*phase)*(.29+.84*sin(t*3.+s));
    light=max(vec3(0.),light);
    w*=(1.+phase)*1.21;
  }
  p.xz+=q;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); gl_PointSize=clamp(w*scale,1.5,39.);
 }`.replace('sqr(sin(age*3.14159))', 'pow(max(0.,sin(age*3.14159)),2.)'),
    fragmentShader: `varying vec3 light;
 void main(){
 vec2 d=(gl_PointCoord-.5)*2.;float r=length(d);
 gl_FragColor=vec4(light*(exp(-r*r*14.)*2.3+.13*exp(-r*r*3.5)),1.);
 }`,
  })
  let dust = new T.Points(g, m)
  dust.frustumCulled = false
  dust.renderOrder = 2
  scene.add(dust)
}
function air(scene, u) {
  const v = []
  for (let [kind, x, z, n] of [
    [0, 16.5, -11.22, 150],
    [1, 49, -9.2, 87],
    [2, 13.83, 28.37, 104],
    [3, 46.5, 28.5, 128],
  ]) {
    for (let j = 0; j < n; j++) v.push(kind, x, z, j * 3.178 + kind * 2.133)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array((v.length / 4) * 3), 3))
  g.setAttribute('source', new T.Float32BufferAttribute(v, 4))
  const mat = new T.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthWrite: false,
    vertexShader: `
    attribute vec4 source; uniform float t,scale;
    varying vec4 color;varying float turn;varying float petal;
    float hash(float x){return fract(sin(x*33.79+4.)*17263.42);}
    void main(){
      float k=source.x,h=source.w;
      float a=hash(h+7.),b=hash(h+16.),c=hash(h-2.),d=hash(h+3.);
      float f=fract(t*(.125+b*.12)+a);
      float angle=c*6.2831853,spin=angle+t*(.62+d);
      vec3 p=vec3(source.y,0.,source.z);
      float r=sqrt(b)*4.28;
      vec2 dir=vec2(cos(angle),sin(angle));
      float s=.041+.066*c;
      if(k<.5){
        p.xz+=dir*r+vec2(.44*sin(spin)+f*.74,.38*sin(spin*1.54)+f*.4);
        p.y=.24+2.89*(1.-f);
        color=vec4(.69,.92,1.09,.52);
      }else if(k<1.5){
        p.xz+=dir*(2.78-.89*f)+vec2(sin(spin),cos(spin))*.17;
        p.y=.24+2.12*f;
        color=vec4(1.8,.186,.111,.67);
      }else if(k<2.5){
        p.xz+=dir*(.37+2.24*b+f*2.36)+vec2(.21*sin(spin*1.54)+sin(t*.61)*.46,.21*cos(spin)+f*.39);
        p.y=.14+2.48*(1.-f);
        color=vec4(1.43,.69,.81,.84);
        s=.09+c*.07;
      }else{
        f=fract(t*(.65+b*.31)+a);
        p.xz+=dir*(2.85-.57*c+(.47+b)*f);p.x+=.14*sin(spin*4.);
        p.y=.04+f*(5.9+3.*d)*(1.-f);
        color=vec4(2.64,.45+.99*a,.12,.88);
      }
      petal=step(1.8,k)*(1.-step(2.5,k));turn=t*(1.77+a)+h;
      color.a*=sin(3.141593*f);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      gl_PointSize=clamp(s*scale,1.33,41.);
    }`,
    fragmentShader: `
    varying vec4 color;varying float turn,petal;
    void main(){
      vec2 q=2.*gl_PointCoord-1.;
      if(petal>.0){
        q=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*q;
        q.x*=1.45+abs(sin(turn*1.12))*1.49;
        q.x+=q.y*q.y*.29;
      }
      float a=dot(q,q);
      gl_FragColor=vec4(color.rgb,color.a*mix(exp(-3.9*a),1.-smoothstep(.19,.89,a),petal));
    }`,
  })
  const p = new T.Points(g, mat)
  p.frustumCulled = false
  p.renderOrder = 3
  scene.add(p)
}

export function props(scene, u, S) {
  u.scale ??= { value: 60 }
  u.flow = { value: 0 }
  const updateGate = gates(scene, S, u)
  sconces(scene, u)
  dust(scene, u)
  air(scene, u)
  return (scale) => {
    u.scale.value = scale
    u.flow.value = S.arcTime
    updateGate()
  }
}

// One static mesh per sanctuary. Fluted pedestals bear moon pearls,
// obsidian spires and the twisted coils of the jade guardians.
function guardians(scene, u) {
  const surface = new T.ShaderMaterial({
    uniforms: { t: u.t, rng: u.rng },
    vertexShader: `attribute vec3 ink;varying vec3 N,P,C;
 void main(){
  N=normal;P=position;C=ink;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
    fragmentShader: `varying vec3 N,P,C;uniform float t;uniform sampler2D rng;
 void main(){
  vec3 n=normalize(N);
  float l=max(.0,dot(n,normalize(vec3(-.41,.76,-.44))));
  float glint=pow(max(.0,dot(n,normalize(vec3(-.27,.96,.14)))),17.);
  float grain=texture2D(rng,P.xz*.18+.11*P.y).x;
  vec3 c=C*(.21+.78*l)*(.66+.52*grain);
  c+=vec3(.83,.77,.58)*glint*.68;
  if(length(C)>1.45)c+=C*(.63+.24*sin(t*2.43+P.x));
  gl_FragColor=vec4(c,1.);
 }`,
  })
  for (let k = 0; k < 3; k++) {
    const parts = []
    const gold = [0.59, 0.32, 0.084],
      dark = [0.042, 0.052, 0.064]
    const stone = [
      [0.32, 0.43, 0.49],
      [0.089, 0.062, 0.049],
      [0.058, 0.19, 0.109],
    ][k]
    const gem = [
      [0.14, 1.16, 1.71],
      [1.72, 0.37, 0.019],
      [0.08, 1.57, 0.77],
    ][k]
    for (const sign of [-1, 1])
      for (const end of [-1, 1]) {
        const x = 32 + sign * (k === 2 ? 5 : 4.5),
          z = k * 18 - 9 + end * (k === 2 ? 3 : 3.5)
        function add(g, h, c) {
          if (g.index) g = g.toNonIndexed()
          g.translate(x, h, z)
          const arr = new Float32Array(g.attributes.position.count * 3)
          for (let j = 0; j < arr.length; j += 3) arr.set(c, j)
          g.setAttribute('ink', new T.BufferAttribute(arr, 3))
          parts.push(g)
        }
        function drum(y, top, base, height, c, n = 12) {
          add(new T.CylinderGeometry(top, base, height, n, 1, false, Math.PI / n), y, c)
        }
        drum(0.071, 0.64, 0.7, 0.18, dark, 8)
        drum(0.204, 0.55, 0.64, 0.1, stone, 8)
        drum(0.27, 0.51, 0.56, 0.05, gold)
        drum(0.59, 0.41, 0.48, 0.61, stone, k === 1 ? 4 : 12)
        for (let j = 0; j < 12; j++) {
          let a = (j * Math.PI) / 6
          if (k !== 1)
            add(
              new T.CylinderGeometry(0.049, 0.063, 0.51, 6).translate(0.429 * Math.cos(a), 0, 0.429 * Math.sin(a)),
              0.56,
              j % 3 === 0 ? gold : stone,
            )
        }
        drum(0.83, 0.49, 0.41, 0.073, gold)
        drum(0.91, 0.53, 0.49, 0.103, dark)
        drum(0.99, 0.49, 0.54, 0.08, stone)
        drum(1.07, 0.37, 0.48, 0.101, gold, 8)
        drum(1.123, 0.33, 0.33, 0.042, dark)
        if (k === 1) {
          drum(1.39, 0.177, 0.37, 0.52, stone, 4)
          drum(1.66, 0.194, 0.211, 0.064, gold, 4)
          drum(1.865, 0, 0.192, 0.35, gem, 4)
        } else {
          add(new T.IcosahedronGeometry(0.239, 1), 1.27, gem)
          for (let j = 0; j < 6; j++) {
            const a = (j * Math.PI) / 3
            add(new T.ConeGeometry(0.103, 0.41, 5).translate(Math.cos(a) * 0.296, 0, Math.sin(a) * 0.296), 1.24, gold)
          }
        }
        if (k === 2) {
          const path = Array.from(
            { length: 35 },
            (_, i) => new T.Vector3(0.509 * Math.cos(0.37 * i), 0.33 + i * 0.022, 0.509 * Math.sin(0.37 * i)),
          )
          add(new T.TubeGeometry(new T.CatmullRomCurve3(path), 48, 0.047, 6), 0, gold)
        }
      }
    const obj = new T.Mesh(mergeGeometries(parts), surface)
    scene.add(obj)
  }
}
