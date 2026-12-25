import { makeSolver } from '../../engine/solver.js'
import { walls, columns, doorLine, colors, gates } from '../../engine/artmap.js'
import * as T from 'three'
const glvec = (list) => list.map((v) => 'vec' + v.length + '(' + v.map((x) => x.toFixed(4)).join(',') + ')').join(',')
const wallcoords = walls.map(([x, y, X, Y]) => [x, 36 - y, X, 36 - Y])
const cols = columns.map(([x, y]) => [x, 36 - y])
// The world can contain hundreds of walls. Cast one angular fan per miniature
// when its position changes, then sample the fans for every visible floor point.
const sweep = `
uniform sampler2D lines;
uniform vec4 mini[4],door[${gates.length}];
const vec2 col[${cols.length}]=vec2[](${glvec(cols)});
float cross2(vec2 a,vec2 b){return a.x*b.y-a.y*b.x;}
void main(){
 float a=uv.x*6.283185307;
 vec2 origin=mini[int(gl_FragCoord.y)].xy;
 vec2 r=vec2(cos(a),sin(a));
 float limit=92.;
 for(int i=0;i<${walls.length + gates.length};i++){
   vec4 line=i<${walls.length}?texelFetch(lines,ivec2(i,0),0):door[i-${walls.length}];
   vec2 w=line.zw-line.xy,u=line.xy-origin;
   float det=cross2(r,w);
   if(abs(det)<.000001)continue;
   float t=cross2(u,w)/det,k=cross2(u,r)/det;
   float extra=(i<${walls.length}?.137:.042)/max(length(w),.01);
   if(t>=0.&&k>=-extra&&k<=1.+extra)limit=min(limit,t);
 }
 for(int i=0;i<${cols.length};i++){
   vec2 q=col[i]-origin;
   float s=dot(q,r),d=abs(cross2(q,r));
   if(s>0.&&d<.52&&length(q)>.65)limit=min(limit,s+sqrt(.2704-d*d));
 }
 o=vec4(limit,0.,0.,1.);
}`
const ray = `
uniform sampler2D fan,structure;
uniform vec4 mini[4],door[${gates.length}];
void main(){
 vec2 p=uv*MAP;float visible=0.;
 for(int i=0;i<4;i++){
   vec2 d=p-mini[i].xy;
   int j=int(fract(atan(d.y,d.x)/6.283185307)*4096.)%4096;
   float dist=texelFetch(fan,ivec2(j,i),0).r;
   if(length(d)<dist+.016)visible=1.;
 }
 vec2 mask=texture(structure,uv).rg;
 float solid=mask.r;
 for(int i=0;i<${gates.length};i++){
   vec4 w=door[i];vec2 d=w.zw-w.xy;
   if(length(p-w.xy-d*clamp(dot(p-w.xy,d)*.25,0.,1.))<.177)solid=1.;
 }
 o=vec4(visible,solid,mask.g,1.);
}`
function structures(gl) {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 864
  const ctx = c.getContext('2d')
  ctx.scale(16, 16)
  ctx.lineCap = 'square'
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, 64, 54)
  ctx.strokeStyle = '#f00'
  ctx.lineWidth = 0.555
  ctx.beginPath()
  for (let [x, z, u, v] of wallcoords) {
    ctx.moveTo(x, z)
    ctx.lineTo(u, v)
  }
  ctx.stroke()
  ctx.fillStyle = '#0f0'
  for (let [x, z] of cols) {
    ctx.beginPath()
    ctx.arc(x, z, 0.62, 0, 6.284)
    ctx.fill()
  }
  const upload = (image, flt) => {
    const tex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, tex)
    for (let k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, k, flt ? gl.NEAREST : gl.LINEAR)
    for (let k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    if (flt) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, walls.length, 1, 0, gl.RGBA, gl.FLOAT, image)
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
    return { tex }
  }
  return { structure: upload(c, false), lines: upload(new Float32Array(wallcoords.flat()), true) }
}

const trace = `
uniform sampler2D raw,prev; uniform float fresh;
void main(){
 vec4 mask=texture(raw,uv);
 float wall=mask.g;float lit=mask.r;
 if(wall>.0){
   float v=0.;
   // A wall fades into the fog over a square and a half, instead of being cut where sight ends.
   for(int k=0;k<5;k++)for(int i=0;i<16;i++){
    float a=.3926991*(float(i)+.5*float(k));
    vec4 q=texture(raw,uv+(.682+.23*float(k))*vec2(cos(a),sin(a))/MAP);
    v=max(v,q.r*(1.-q.g)*(1.-.17*float(k)));
   }
   lit=max(lit,v);
 }
 vec4 old=texture(prev,uv)*(1.-fresh);
 o=vec4(lit,max(lit,old.g),lit*wall,max(lit*wall,old.a));
}`
const pos = `
uniform vec4 frame;
uniform vec2 cs;
uniform sampler2D depth;
vec2 ground(vec2 a){return frame.xy+(a-.5)*frame.zw;}
vec2 surface(vec2 q){
 vec2 pt=ground(q);
 float z=texture(depth,q).r*80.-40.;
 float h=cs.x*(-z+(pt.y-frame.y)*cs.y);
 return vec2(pt.x,pt.y-h*cs.y/cs.x);
}
`
const hidden = `
${pos}
uniform sampler2D src,sight,fog,edge;
uniform vec4 mini[4];
void main(){
 vec2 xy=surface(uv);
 vec2 board=ground(uv);
 // A close spectator camera can straddle the edge. Extend only the fog
 // field there. Keep the board and visibility textures strictly in bounds.
 if(any(lessThan(board,vec2(0.)))||any(greaterThan(board,MAP))){
   vec2 q=clamp(board,vec2(0.),MAP);
   vec2 d=board-q;
   vec2 a=abs(d);
   vec2 at=q-d+vec2(a.y,-a.x)*.51;
   vec3 haze=texture(fog,clamp(at/MAP,vec2(.0),vec2(1.))).rgb;
   o=vec4(haze*vec3(.69,.82,.89)*(1.-.44*smoothstep(0.,6.,length(d))),1.);
   return;
 }
 vec2 st=xy/MAP;vec4 s=texture(sight,st);
 vec3 c=texture(src,uv).rgb;
 vec2 gr=ground(uv)/MAP;
 vec4 bank=texture(fog,gr);
 vec2 brim=texture(edge,st).rg;
 float light=max(s.r,s.b);
 float seen=max(s.g,s.a);
 float mem=dot(c,vec3(.22,.59,.19));
 vec3 mono=(vec3(mem)*.72+c*.28)*vec3(.24,.29,.37);
 float cloud=texture(fog,st).a;
 float zone=smoothstep(.27,.80,seen);
 float strength=mix(smoothstep(.05,.86,brim.x+.16),1.,s.b);
 float clear=0.;
 for(int i=0;i<4;i++)clear=max(clear,1.-smoothstep(.62,1.30,length(xy-mini[i].xy)));
 float alpha=zone*max(clear,max(s.a,1.-cloud*.83));
 vec3 lit=mix(mono,c,light*strength);
 o=vec4(mix(bank.rgb*vec3(.69,.82,.89),lit,alpha),1.);
}`
const out = `
uniform sampler2D src,glow,halo,portraits;
uniform vec4 frame,mini[4];
uniform float picked,table,hide,time;
uniform vec2 pixel;
const vec3 colors[4]=vec3[](${glvec(colors.map((v) => new T.Color(v).toArray()))});
float aa(float r,float lim,float w){return 1.-smoothstep(lim-w,lim+w,r);}
vec3 token(vec3 c,vec2 q,int i,float w){
 float chosen=1.-step(.5,abs(float(i)-picked));
 q*=1.46;w*=1.46;
 float r=length(q);
 vec3 gem=colors[i];
 float a=atan(q.y,q.x);
 if(table>.5){
    float ring=min(abs(r-.616),abs(r-.689));
    c=mix(c,gem,.14*aa(r,.68,w));c+=gem*aa(ring,.014,w)*(1.+chosen*.5);
    return c;
 }
 float R=.625,A=R+.11;
 float spot=aa(abs(r-A),.019,w);
 c*=1.-.68*aa(length(q+vec2(-.046,.073)),R+.055,.095);
 c+=gem*chosen*(spot*.84+exp(-abs(r-A)*8.)*.14);
 if(r>R+.015){
    if(chosen>.0){
      float d=abs(fract((a/6.2831853)*4.+.5)-.5);
      float arrow=abs(r-.763)+d*2.86;
      c=mix(c,gem*1.86,aa(arrow,.089,w));
    }return c;
 }
 float lamp=.59+.39*sin(a-.7)+.25*cos(a*2.+.4);
 vec3 brass=vec3(.82,.48,.14);
 vec3 v=vec3(.006);
 v=mix(v,brass*(.33+.8*lamp),aa(r,R-.017,w));
 v=mix(v,vec3(.025,.012,.007),aa(r,R-.048,w));
 v+=gem*(.40+.58*lamp)*aa(abs(r-(R-.072)),.012,w);
 vec2 at=vec2((float(i)+.5)*.25,.25)+q*vec2(.202,-.404);
 vec3 pic=texture(portraits,at).rgb;
 v=mix(v,pic*(1.16+.22*chosen),aa(r,R-.098,w));
 return mix(c,v,aa(r,R,w));
}
void main(){
 vec3 c=texture(src,uv).rgb;
 c+=(texture(glow,uv).rgb*.37+texture(halo,uv).rgb*.35);
 c*=1.055;
 if(hide<.5){
   vec2 p=frame.xy+(uv-.5)*frame.zw;
   for(int j=0;j<4;j++){
    int i=(int(picked)+j+1)%4;vec2 d=p-mini[i].xy;
    if(dot(d,d)<1.2)c=token(c,d,i,.67*pixel.x);
   }
 }
 vec3 excess=max(vec3(0.),c-.72);
 c=min(vec3(.72),c)+.28*excess/(excess+.28);
 vec3 y=max(c,vec3(.0));
 vec3 gamma=mix(12.92*y,1.055*pow(y,vec3(1./2.4))-.055,step(vec3(.0031308),y));
 o=vec4(gamma+(hash(gl_FragCoord.xy)-.5)*.0035,1.);
}`
export function createPost(renderer, S, tx) {
  const gl = renderer.getContext(),
    wm = { fog: false, minis: [], doors: [], t: 0 }
  let jobs = []
  const params = { columns: cols, doors: gates.length }
  const { HEAD, VERT, BLUR, DOWN, target, pair, pass, program, MIST } = makeSolver(gl, wm, params, wallcoords, (d, f) =>
    jobs.push([S.t + d, f]),
  )
  const prog = (s) => program(VERT, HEAD + s)
  const blur = program(VERT, BLUR),
    down = program(VERT, DOWN),
    final = prog(out)
  MIST.use({ blur })
  let revision = 0,
    cached = -1,
    cellView,
    probe,
    chart = new Uint8Array(64 * 54)
  let fan,
    radial,
    structure,
    lines,
    vis,
    mask,
    a,
    b,
    k,
    l,
    sight,
    raw,
    seen,
    foggy,
    stamp = '',
    forget = true,
    small,
    lightScene
  const ptr = (tex) => renderer.properties.get(tex).__webglTexture
  const port = (w, h) => ({ fb: null, w, h })
  const pp = (tex) => ({ tex: ptr(tex) })
  function resize(w, h) {
    for (let d of [a, b, k, l, foggy]) d?.free()
    a = target(w >> 2, h >> 2)
    b = target(w >> 2, h >> 2)
    k = target(w >> 4, h >> 4)
    l = target(w >> 4, h >> 4)
    foggy = target(w, h)
  }
  function ensure() {
    if (vis) return
    ;({ structure, lines } = structures(gl))
    params.structure = structure
    fan = target(4096, 4)
    radial = prog(sweep)
    vis = prog(ray)
    seen = prog(trace)
    mask = prog(hidden)
    cellView = target(64, 54, gl.RGBA8)
    probe = prog('uniform sampler2D src; void main(){vec4 s=texture(src,vec2(uv.x,1.-uv.y));o=vec4(s.g,0,0,1);}')
    raw = target(1024, 864)
    sight = pair(1024, 864)
    small = target(640, 540)
    lightScene = prog(`uniform vec4 frame;uniform sampler2D src;
   void main(){vec2 q=(uv*MAP-frame.xy)/frame.zw+.5;float m=min(min(q.x,q.y),min(1.-q.x,1.-q.y));o=vec4(texture(src,q).rgb*step(.0,m),1.);}`)
  }

  // This console draws several cameras. Discovery and fluid history belong to the
  // party for the entire encounter, independently of which surface draws last.
  let maps = null,
    fluidTime = -1,
    fluidVersion = -1,
    advances = 0
  let partyDoor = [],
    partyMini = []
  function beginPass() {
    renderer.setRenderTarget(null)
    renderer.resetState()
    gl.disable(gl.DEPTH_TEST)
    gl.disable(gl.CULL_FACE)
    gl.disable(gl.BLEND)
    gl.disable(gl.SCISSOR_TEST)
  }
  function track() {
    const next = S.pieces.map((m) => m.x + ',' + m.z).join(';') + '|' + S.doors.map((d) => d.angle).join()
    if (next === stamp && !forget) return
    beginPass()
    ensure()
    wm.minis = S.pieces.map((m) => ({ x: m.x, y: 36 - m.z }))
    wm.doors = S.doors.map((d) => ({
      a: (-d.angle * 180) / Math.PI,
      to: d.unlatched ? -d.open : -d.close,
      open: -d.open,
      closed: (-d.close * 180) / Math.PI,
      hinge: [d.x, 36 - d.z],
    }))
    partyMini = wm.minis.flatMap((m) => [m.x, m.y, 1, 0])
    partyDoor = S.doors.flatMap((d) => {
      let [x, y, a, b] = doorLine(d)
      return [x, 36 - y, a, 36 - b]
    })
    pass(radial, fan, { mini: partyMini, door: partyDoor, lines })
    pass(vis, raw, { mini: partyMini, door: partyDoor, fan, structure })
    pass(seen, sight.next, { raw, prev: sight.now, fresh: +forget })
    sight.flip()
    stamp = next
    forget = false
    revision++
    renderer.resetState()
  }
  function draw(rt, dt) {
    if (S.fog) track()
    const w = rt.width,
      h = rt.height
    beginPass()
    if (foggy?.w !== w || foggy.h !== h) resize(w, h)
    let src = pp(rt.texture)
    const mini = S.pieces.flatMap((m) => [m.x, 36 - m.z, 1, 0]),
      frame = [S.focus[0], 36 - S.focus[1], 32 / S.zoom, 18 / S.zoom]
    const angle = (S.lean * Math.PI) / 180
    const cs = [Math.cos(angle), Math.sin(angle)]
    if (S.fog) {
      // Advance once per simulated instant, including the elapsed time between
      // public renders. A draft and a live view may sample this very same step.
      if (fluidTime !== S.t || fluidVersion !== revision || !maps) {
        wm.fog = true
        wm.t = S.t
        const delta = fluidTime < 0 ? dt : Math.min(0.1, Math.max(0, S.t - fluidTime))
        jobs = jobs.filter(([when, f]) => {
          if (when > S.t) return true
          if (S.t - when < 0.2) f()
          return false
        })
        pass(lightScene, small, { src, frame })
        maps = MIST.frame(delta, { door: partyDoor, sight: sight.now, scene: small, forget: !maps })
        fluidTime = S.t
        fluidVersion = revision
        advances++
      }
      pass(mask, foggy, {
        src,
        depth: pp(rt.depthTexture),
        frame,
        cs,
        mini,
        sight: sight.now,
        fog: maps.fog,
        edge: maps.fogEdge,
      })
      src = foggy
    }
    pass(down, a, { src, px: [0.84 / w, 0.84 / h], cut: 0.61 })
    const smooth = (r, s, d) => {
      pass(blur, s, { src: r, px: [d / r.w, 0] })
      pass(blur, r, { src: s, px: [0, d / r.h] })
    }
    smooth(a, b, 0.88)
    pass(down, k, { src: a, px: [0.73 / a.w, 0.73 / a.h], cut: 0 })
    smooth(k, l, 1.24)
    pass(final, port(w, h), {
      src,
      glow: a,
      halo: k,
      portraits: pp(tx.medallions),
      mini,
      picked: S.hero,
      table: +S.table,
      hide: +S.off,
      frame,
      pixel: [32 / (S.zoom * w), 18 / (S.zoom * h)],
      time: S.t,
    })
    renderer.resetState()
  }
  function known(x, z) {
    if (!S.fog) return true
    if (!sight || forget) return false
    const v = new Float32Array(4)
    gl.bindFramebuffer(gl.FRAMEBUFFER, sight.now.fb)
    gl.readPixels(
      Math.max(0, Math.min(1023, Math.floor(x * 16))),
      Math.max(0, Math.min(863, Math.floor((36 - z) * 16))),
      1,
      1,
      gl.RGBA,
      gl.FLOAT,
      v,
    )
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    return Math.max(v[0], v[1], v[2], v[3]) > 0.1
  }
  function memory() {
    if (!sight || forget) return new Uint8Array(64 * 54)
    if (cached !== revision) {
      const pixels = new Uint8Array(64 * 54 * 4)
      pass(probe, cellView, { src: sight.now })
      gl.readPixels(0, 0, 64, 54, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      for (let i = 0; i < chart.length; i++) chart[i] = pixels[4 * i] > 127 ? 1 : 0
      renderer.resetState()
      cached = revision
    }
    return chart
  }
  return {
    draw,
    track,
    known,
    memory,
    version: () => revision,
    forget() {
      forget = true
      revision++
      maps = null
      fluidTime = -1
      jobs.length = 0
    },
    stir(id, a, b) {
      // A dormant player view must not replay a backlog of old spell impulses.
      if (fluidTime < 0 || S.t - fluidTime > 0.25) return
      wm.t = S.t
      wm.fog = true
      MIST.stir(id, { x: a.x, y: 36 - a.z }, { x: b.x, y: 36 - b.z })
    },
    debug: () => ({ sight: sight?.now, raw, advances, fluidTime, scheduled: jobs.length }),
  }
}
