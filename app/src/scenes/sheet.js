import { piece } from '../host.js'
// Finished maps painted over a 3D build: two pictures (straight down, and at fifteen degrees), what the build knows at every point, where the water runs and which squares are floor.
// One WebGL2 canvas serves every such map. A second pass is the rolling fog, shared with the older maps.
const TOP = 0.267949,
  SIZE = [64, 54]
const vertex = `#version 300 es
out vec2 tex;void main(){vec2 q=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));tex=vec2(q.x,1.-q.y);gl_Position=vec4(q*2.-1.,0.,1.);}`
const shared = `#version 300 es
precision highp float;precision highp sampler2D;
in vec2 tex;out vec4 o;uniform vec4 frame;uniform float t,lean,side,solid;uniform sampler2D rng,facts0,facts15;
uniform vec2 SIZE;const float TOP=.267949;
float n(vec2 p){vec2 a=floor(p),b=fract(p);return texture(rng,(a+b*b*(3.-2.*b)+.5)/256.).r;}
float fb(vec2 p){return .54*n(p)+.266*n(p*2.13+9.4)+.128*n(p*4.42+32.)+.066*n(p*9.25-7.);}
vec2 at(vec2 q){return q/SIZE;}
float height(float b){return b*6.4-2.;}
// A point at height h stands h x lean further up the page. Between the two angles each picture slides by that much, then they cross.
vec3 facts(vec2 q){
 if(solid<.5)return vec3(0.,0.,.3125);
 if(side<=0.)return texture(facts0,at(q)).rgb;if(side>=1.)return texture(facts15,at(q)).rgb;
 vec3 a=texture(facts0,at(q)).rgb,b=texture(facts15,at(q)).rgb;
 a=texture(facts0,at(q+vec2(0.,height(a.b)*lean))).rgb;b=texture(facts15,at(q+vec2(0.,height(b.b)*(lean-TOP)))).rgb;return mix(a,b,side);
}
`
const paint =
  shared +
  `
uniform sampler2D plate0,plate15,flow,cells;uniform float grid,weather,air;uniform vec4 wave;uniform vec3 mood;
vec3 card(vec2 q,float h){
 if(side<=0.)return texture(plate0,at(q)).rgb;if(side>=1.)return texture(plate15,at(q)).rgb;
 return mix(texture(plate0,at(q+vec2(0.,h*lean))).rgb,texture(plate15,at(q+vec2(0.,h*(lean-TOP)))).rgb,side);
}
vec3 soft(vec2 q,float h,float lod){return side<.5?textureLod(plate0,at(q+vec2(0.,h*lean)),lod).rgb:textureLod(plate15,at(q+vec2(0.,h*(lean-TOP))),lod).rgb;}
float wetAt(vec2 q){return smoothstep(.62,.96,facts(q).g);}
float web(vec2 q,float s){float a=fb(q+vec2(t*.19,-t*.14)*s),b=fb(q*1.37+vec2(-t*.16,t*.21)*s+7.);return pow(clamp(1.-abs(a-b)*7.5,0.,1.),3.);}
// Water keeps what was painted and moves it: it drifts along its own course and starts again before it stretches, two copies taking turns. Nothing from the bank is ever pulled in.
vec3 water(vec2 p,vec2 g,float h,vec3 still){
 vec3 course=texture(flow,at(g)).rgb;vec2 v=(course.rg*255.-128.)/63.;v*=step(.02,length(v));float hot=smoothstep(.4,.6,course.b),speed=length(v);
 vec2 wob=(vec2(fb(g*1.5+vec2(t*.21,-t*.16)),fb(g*1.7+vec2(-t*.18,t*.23)+9.))-.48)*(hot>.5?.05:.115);
 float per=hot>.5?7.:mix(3.4,1.5,clamp(speed,0.,1.)),a=fract(t/per),b=fract(a+.5),k=1.-abs(2.*a-1.);
 vec2 da=v*per*(a-.5),db=v*per*(b-.5),pa=p-da+wob,pb=p-db-wob;float wa=k*wetAt(pa),wb=(1.-k)*wetAt(pb);
 vec3 c=(still*.03+card(pa,h)*wa+card(pb,h)*wb)/(.03+wa+wb),low=soft(p,h,3.5);
 c+=.34*(c-soft(p,h,2.));
 if(hot>.5){float x=fb(g*.9+vec2(t*.06,-t*.05)),m=smoothstep(.12,.7,c.r);return c*(.86+m*(.5*smoothstep(.3,.7,x)+.12*sin(t*1.6+x*9.)))+vec3(1.1,.2,.02)*m*pow(fb(g*2.1-t*.08),3.);}
 float w=web((g-da)*1.15,.9)*k+web((g-db)*1.15+3.7,.9)*(1.-k),crest=0.,d=distance(g,wave.xy),e=wave.z;
 if(e>0.&&e<5.){float r=d-2.3*e;crest=exp(-r*r*3.)*exp(-e*.7);}
 c+=(low*1.25+mood*.10)*(w*(.42+.25*speed)+crest*1.4);
 c*=.94+.16*fb(g*.45+vec2(t*.07,-t*.05));
 if(air>0.){vec2 q=g*vec2(3.1,4.3);float s=n(q*2.1+vec2(t*1.1,-t*.7))*n(q*1.7+vec2(-t*.8,t*.9)+5.)*n(q*.21+t*.05);c+=vec3(1.,.80,.48)*smoothstep(.30,.55,s)*air*(.3+2.*dot(low,vec3(.33)));}
 return c;
}
float flakes(vec2 p,float s,float r,vec2 v,float seed){vec2 q=p*s-v*t+seed*17.3,i=floor(q),f=fract(q)-.5;float a=texture(rng,(i+.5)/256.).r,b=texture(rng,(i+vec2(37.5,91.5))/256.).r;vec2 m=vec2(a-.5,b-.5)*.62+.10*vec2(sin(t*1.3+a*40.),cos(t*1.1+b*40.));return step(.42,fract(a*7.7+b*3.1))*smoothstep(r,r*.25,length(f-m))*(.5+.5*b);}
void main(){
 vec2 p=frame.xy+(tex-.5)*frame.zw;
 if(any(lessThan(p,vec2(0.)))||any(greaterThanEqual(p,SIZE))){o=vec4(.012,.018,.028,1.);return;}
 vec3 f=facts(p);float h=height(f.b);vec2 g=p+vec2(0.,h*lean);float wet=smoothstep(.55,.95,f.g),glow=min(f.g,.5)*2.*(1.-wet);
 vec3 c=card(p,h);if(wet>.004)c=mix(c,water(p,g,h,c),wet);
 vec3 stone=c;
 // Each torch burns at its own rhythm. Its share of the light, shadows included, follows it.
 float fl=n(p*.34+vec2(t*3.3,-t*2.1))*.55+n(p*.21+vec2(-t*6.1,t*4.7)+31.)*.45;
 c*=1.+f.r*(fl-.5)*.62*(1.-wet)+glow*(.10*sin(t*1.1+g.x*.21+g.y*.13)+.16*(fb(g*.5+vec2(t*.3,-t*.2))-.45));
 if(wave.z>0.&&wave.z<4.){float d=distance(g,wave.xy),r=d-3.*wave.z;c+=mood*stone*exp(-r*r*1.2)*exp(-wave.z*.8)*wave.w;}
 float low=1.-smoothstep(.15,1.15,h);
 if(weather>.5&&weather<1.5){   // night rain over the graves, with ground mist
  float m=fb(p*.15+vec2(t*.045,t*.012)+.9*fb(p*.31-vec2(t*.028,-t*.02)));c=mix(c,vec3(.105,.145,.20)+c*.35,.62*smoothstep(.40,.70,m)*low);
  for(int k=0;k<2;k++){vec2 q=vec2(p.x+p.y*.10,p.y)*vec2(3.3+float(k)*1.6,.34)-vec2(0.,t*(3.1+float(k)))+float(k)*7.3,i=floor(q),u=fract(q);float r=texture(rng,(i+.5)/256.).r;c+=vec3(.50,.62,.80)*.15*step(.55,r)*smoothstep(.035,.0,abs(u.x-.2-.6*fract(r*9.)))*smoothstep(.0,.12,u.y)*smoothstep(.30,.12,u.y);}
  vec2 q=g*1.25,i=floor(q);float r=texture(rng,(i+.5)/256.).r,s=fract(t*.8+r*13.),j=floor(t*.8+r*13.);vec2 m2=vec2(fract(r*7.+j*.37),fract(r*11.+j*.61))*.5-.25;float d=length((fract(q)-.5-m2)*vec2(1.,1.1));
  c+=vec3(.5,.66,.85)*(.05+.22*wet)*low*(1.-s)*smoothstep(.035,.0,abs(d-s*.21));
 }else if(weather>1.5&&weather<2.5){   // snow, and cold air lying in the gorge
  float m=fb(p*.13+vec2(t*.06,-t*.02)+.8*fb(p*.27+vec2(-t*.03,t*.025)));c=mix(c,vec3(.24,.31,.42)+c*.3,smoothstep(.38,.72,m)*(.16*low+.50*(1.-smoothstep(-1.6,-.35,h))));
  float s=flakes(p,.62,.050,vec2(.10,.34),1.)*.95+flakes(p,1.05,.052,vec2(.16,.46),2.)*.7+flakes(p,1.8,.060,vec2(.12,.52),3.)*.45;c+=vec3(.80,.90,1.)*s*.85;
 }else if(weather>2.5){   // cloud shadows crossing a sunny harbour
  c*=1.04-.24*smoothstep(.44,.70,fb(p*.075+vec2(t*.030,t*.011)));
 }
 if(grid>0.&&solid>.5){
  vec4 q=texelFetch(cells,ivec2(g),0);
  if(q.g>.5&&abs(h-(q.r*2.-.5))<.17){vec2 w=max(fwidth(p),vec2(.0001)),v=abs(fract(g+.5)-.5)/w;float l=dot(c,vec3(.3,.6,.1));vec3 ink=l>.36?vec3(.05,.07,.10):vec3(.70,.90,.95);c=mix(c,ink,(l>.36?.42:.30)*(1.-smoothstep(.45,1.6,min(v.x,v.y)))+.26*(1.-smoothstep(1.3,3.2,max(v.x,v.y))));}
 }
 o=vec4(c,1.);
}`
const mist =
  shared +
  `
uniform sampler2D sight;
// The fog lies on the ground: a wall is read at its foot, so its face and its top stay whole.
vec2 look(vec2 q){vec2 a=vec2(0.);for(int i=0;i<8;i++){float k=float(i)*.785398;a+=texture(sight,at(q+.17*vec2(cos(k),sin(k)))).rg;}return (a+texture(sight,at(q)).rg*2.)*.1;}
void main(){
 vec2 p=frame.xy+(tex-.5)*frame.zw;
 vec2 g=p;float h=0.;if(solid>.5&&all(greaterThan(p,vec2(0.)))&&all(lessThan(p,SIZE))){h=height(facts(p).b);g.y+=h*lean;}
 vec2 s=look(g);float tall=solid>.5?smoothstep(.45,.9,h):1.;
 if(tall>0.){vec2 v=vec2(0.);for(int j=0;j<3;j++)for(int i=0;i<12;i++){float k=(float(i)+.33*float(j))*.523599;v=max(v,texture(sight,at(g+(.26+.2*float(j))*vec2(cos(k),sin(k)))).rg*(1.-.24*float(j)));}s=max(s,v*tall);}
 vec2 q=p*.20;vec2 roll=vec2(fb(q*1.3+vec2(t*.035,-t*.021)),fb(q*1.3+vec2(-t*.027,t*.031)+5.2));float d=fb(q*1.7+roll*1.9+vec2(t*.050,t*.018)),e=fb(q*4.6-roll*1.3+vec2(-t*.07,t*.045));
 float body=smoothstep(.22,.78,d*.72+e*.28);
 float clear=smoothstep(.30,.74,s.r+(d-.5)*.62*(1.-s.r)),known=smoothstep(.25,.75,s.g+(e-.5)*.4*(1.-s.g));
 vec3 c=mix(vec3(.022,.032,.060),vec3(.150,.195,.290),body)+vec3(.05,.065,.09)*pow(e,3.)*body;
 float veil=mix(1.,.60+.22*body,known);
 float a=(1.-clear)*veil;o=vec4(c*a*mix(1.,.62,known),a);
}`
let gl,
  glass,
  progs,
  noise,
  lost = false
const cache = new Map()
function program(src) {
  const p = gl.createProgram()
  for (const [type, s] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, src],
  ]) {
    const e = gl.createShader(type)
    gl.shaderSource(e, s)
    gl.compileShader(e)
    if (!gl.getShaderParameter(e, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(e))
    gl.attachShader(p, e)
  }
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error(gl.getProgramInfoLog(p))
  const at = {}
  return { p, u: (k) => (k in at ? at[k] : (at[k] = gl.getUniformLocation(p, k))) }
}
function texture(source, { mips = false, near = false, wrap = false, w, h } = {}) {
  const x = gl.createTexture()
  gl.activeTexture(gl.TEXTURE7)
  gl.bindTexture(gl.TEXTURE_2D, x)
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, k, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, near ? gl.NEAREST : gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : near ? gl.NEAREST : gl.LINEAR)
  if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, source)
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
  if (mips) {
    gl.generateMipmap(gl.TEXTURE_2D)
    const e = gl.getExtension('EXT_texture_filter_anisotropic')
    if (e) gl.texParameteri(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 4)
  }
  return x
}
function start() {
  if (gl || gl === null) return !!gl && !lost
  glass = document.createElement('canvas')
  glass.width = 1920
  glass.height = 1080
  gl = glass.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    powerPreference: 'high-performance',
  })
  if (!gl) return false
  const set = () => {
    progs = { paint: program(paint), mist: program(mist) }
    const v = new Uint8Array(262144)
    let a = 7919
    for (let i = 0; i < v.length; i++) {
      a = (a * 1103515245 + 12345) & 0x7fffffff
      v[i] = (a >> 16) & 255
    }
    noise = texture(v, { wrap: true, w: 256, h: 256 })
    gl.disable(gl.BLEND)
  }
  set()
  glass.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    lost = true
    cache.clear()
  })
  glass.addEventListener('webglcontextrestored', () => {
    lost = false
    set()
  })
  return true
}
function room(ctx, w, h) {
  const d = Math.min(4096 / w, 2304 / h, Math.abs(ctx.getTransform().a) || 1),
    rw = Math.max(1, Math.round(w * d)),
    rh = Math.max(1, Math.round(h * d))
  if (glass.width < rw || glass.height < rh) {
    glass.width = Math.max(glass.width, rw)
    glass.height = Math.max(glass.height, rh)
  }
  gl.viewport(0, 0, rw, rh)
  return [rw, rh]
}
const small = () =>
  matchMedia('(hover:none) and (pointer:coarse)').matches || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 8192
async function picture(id, shrink, file, size = SIZE) {
  file ||= await piece(id, 'image/webp')
  const k = Math.min(54, 3456 / size[0])
  return createImageBitmap(file, {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
    ...(shrink
      ? { resizeWidth: Math.round(size[0] * k), resizeHeight: Math.round(size[1] * k), resizeQuality: 'high' }
      : {}),
  })
}
function open(key) {
  let m = cache.get(key)
  if (m) {
    m.used = performance.now()
    return m
  }
  // Two maps at most stay in graphics memory: the one on this screen and the one on the table.
  if (cache.size > 1) {
    const [old, v] = [...cache].sort((a, b) => a[1].used - b[1].used)[0]
    cache.delete(old)
    v.gone = true
    for (const k in v.tex) gl.deleteTexture(v.tex[k])
  }
  m = { tex: {}, used: performance.now(), gone: false }
  cache.set(key, m)
  const info = EXTRA.sheets[key],
    put = (k, im, opt) => {
      if (m.gone || lost) return
      m.tex[k] = texture(im, opt)
      im.close?.()
    }
  const [W, D] = info.size || SIZE,
    files = info.files || {}
  m.size = [W, D]
  const c = new Uint8Array(W * D * 4)
  for (let i = 0; i < W * D; i++) {
    const h = info.floor.charCodeAt(i)
    if (info.floor[i] !== '.') {
      c[i * 4] = Math.round(((h - 65) / 20 / 2) * 255)
      c[i * 4 + 1] = 255
    }
    c[i * 4 + 3] = 255
  }
  put('cells', c, { near: true, w: W, h: D })
  ;(async () => {
    if (info.flow) {
      const f = new Image()
      f.src = info.flow
      await f.decode()
      put('flow', f)
    } else put('flow', new Uint8Array([128, 128, 0, 255]), { w: 1, h: 1 })
    for (const a of [0, 15]) {
      const [plate, facts] = await Promise.all([
        picture('art-' + key + '-plate' + a, small(), files['plate' + a], m.size),
        picture('art-' + key + '-facts' + a, false, files['facts' + a]),
      ])
      put('facts' + a, facts)
      await new Promise((r) => setTimeout(r))
      put('plate' + a, plate, { mips: true })
    }
  })().catch((e) => console.error('Map picture', key, e))
  return m
}
function common(g, cam, w, h, k, t, lean, m) {
  gl.useProgram(g.p)
  gl.uniform2fv(g.u('SIZE'), m?.size || SIZE)
  const s = Math.min(1, Math.max(0, Math.tan((lean * Math.PI) / 180) / TOP))
  gl.uniform4f(g.u('frame'), cam[0], cam[1], w / k, h / k)
  gl.uniform1f(g.u('t'), t % 7200)
  gl.uniform1f(g.u('lean'), s * TOP)
  gl.uniform1f(g.u('side'), s * s * (3 - 2 * s))
  gl.uniform1f(g.u('solid'), m ? 1 : 0)
  bind(g, 0, 'rng', noise)
  if (m) {
    bind(g, 1, 'facts0', m.tex.facts0)
    bind(g, 2, 'facts15', m.tex.facts15 || m.tex.facts0)
  } else {
    bind(g, 1, 'facts0', noise)
    bind(g, 2, 'facts15', noise)
  }
}
function bind(g, i, name, x) {
  gl.activeTexture(gl.TEXTURE0 + i)
  gl.bindTexture(gl.TEXTURE_2D, x)
  gl.uniform1i(g.u(name), i)
}
export const painted = (key) => !!(EXTRA.sheets && EXTRA.sheets[key])
// The angle really in use: straight down until the second picture is in.
export function tilt(key, lean) {
  const m = cache.get(key)
  return m?.tex.plate15 ? lean : 0
}
export function sheet(ctx, key, cam, w, h, k, { t, lean = 0, grid = false, weather = 0, wave = [0, 0, -1, 0] }) {
  if (!start()) return false
  const m = open(key),
    i = EXTRA.sheets[key]
  if (!m.tex.plate0) return false
  lean = tilt(key, lean)
  const [rw, rh] = room(ctx, w, h),
    g = progs.paint
  common(g, cam, w, h, k, t, lean, m)
  bind(g, 3, 'plate0', m.tex.plate0)
  bind(g, 4, 'plate15', m.tex.plate15 || m.tex.plate0)
  bind(g, 5, 'flow', m.tex.flow)
  bind(g, 6, 'cells', m.tex.cells)
  gl.uniform1f(g.u('grid'), grid ? 1 : 0)
  gl.uniform1f(g.u('weather'), weather)
  gl.uniform1f(g.u('air'), i.sun || 0)
  gl.uniform3fv(g.u('mood'), i.mood)
  gl.uniform4fv(g.u('wave'), wave)
  gl.drawArrays(gl.TRIANGLES, 0, 3)
  ctx.drawImage(glass, 0, glass.height - rh, rw, rh, 0, 0, w, h)
  return true
}
// Fog of war. "seen" is a small canvas over the whole board: red what is lit now, green what was seen before.
export function fogbank() {
  let tex,
    stamp = -1,
    mine
  return (ctx, seen, revision, key, cam, w, h, k, t, lean) => {
    if (!start()) return false
    if (!tex || stamp !== revision || mine !== progs) {
      if (tex && mine === progs) gl.deleteTexture(tex)
      tex = texture(seen)
      stamp = revision
      mine = progs
    }
    const m = key && cache.get(key)
    if (key && !m?.tex.facts0) return false
    const [rw, rh] = room(ctx, w, h),
      g = progs.mist
    common(g, cam, w, h, k, t, key ? tilt(key, lean) : 0, m)
    bind(g, 3, 'sight', tex)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    ctx.drawImage(glass, 0, glass.height - rh, rw, rh, 0, 0, w, h)
    return true
  }
}
// Living flames in the bowls: [x, z, height, 1 hidden from straight above + 2 hidden at 15 degrees].
const tau = Math.PI * 2,
  seed = (n) => {
    const v = Math.sin(n * 17.71 + 3.3729) * 21314.692
    return v - Math.floor(v)
  }
let halo
export function flames(g, list, t, lean, area) {
  if (!halo) {
    halo = document.createElement('canvas')
    halo.width = halo.height = 128
    const c = halo.getContext('2d'),
      r = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [a, b] of [
      [0, '#ffd98ccc'],
      [0.1, '#ffb04c8c'],
      [0.32, '#ff83263d'],
      [0.65, '#ff6a1412'],
      [1, '#ff600000'],
    ])
      r.addColorStop(a, b)
    c.fillStyle = r
    c.fillRect(0, 0, 128, 128)
  }
  const L = Math.tan((lean * Math.PI) / 180)
  g.save()
  g.globalCompositeOperation = 'lighter'
  for (const [x0, z0, h, under = 0] of list) {
    if (under & (lean > 7 ? 2 : 1) || !area(x0, z0 - h * L, 2)) continue
    const k = x0 * 51.73 + z0 * 19,
      x = 0,
      z = 0,
      u = t + k,
      power = 0.8 + 0.12 * Math.cos(7 * u) + 0.09 * Math.sin(17.3 * u) + 0.07 * Math.sin(u * 4.6),
      r = 1.15 * (0.92 + 0.1 * Math.sin(u * 9.1))
    g.save()
    g.translate(x0, z0 - h * L)
    g.globalAlpha = 0.62 * power
    g.drawImage(halo, x - r, z - r, 2 * r, 2 * r)
    g.globalAlpha = 0.8 * power
    g.drawImage(halo, x - 0.24, z - 0.26, 0.48, 0.48)
    for (let i = 0; i < 3; i++) {
      const a = 0.055 * Math.sin(u * 7 + i * 13),
        b = (0.17 + 0.1 * Math.sin(i * 2 + u * 6) * Math.sin(i * 8 + u * 3)) * (0.55 + L * 2),
        y = 0.05
      g.globalAlpha = 0.5
      g.fillStyle = i % 2 ? '#ff7a1a' : '#ffc05a'
      g.beginPath()
      g.moveTo(x - 0.06, z + y)
      g.bezierCurveTo(x - 0.1, z - 0.06, x + a, z - b * 0.4, x + a * 1.4, z - b)
      g.bezierCurveTo(x + 0.09, z - b * 0.45, x + 0.09, z - 0.03, x + 0.055, z + y)
      g.fill()
    }
    g.fillStyle = '#ffa544'
    for (let i = 0; i < 6; i++) {
      const v = (seed(k + i) + t * (0.32 + seed(i + k * 0.5) * 0.4)) % 1
      g.globalAlpha = (1 - v) * 0.9
      g.beginPath()
      g.arc(
        x + (seed(k * i + 107) - 0.5) * (0.2 + v * 0.8) + v * 0.13 * Math.sin(k + v * 4 + t * 2 + i),
        z - v * (0.3 + 0.55 * seed(i * 3)),
        0.01 + 0.017 * seed(k + i * 3),
        0,
        tau,
      )
      g.fill()
    }
    g.restore()
  }
  g.globalAlpha = 1
  g.restore()
}
