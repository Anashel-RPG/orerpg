// Material pass for the two orthographic dungeon bakes. The current field is
// registered to the Moon Well, in units of cells per second. Only water moves.
const vertex = `#version 300 es
out vec2 tex;
void main(){
 vec2 q=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
 tex=vec2(q.x,1.-q.y);gl_Position=vec4(q*2.-1.,0.,1.);
}`
const fragment = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 tex;
out vec4 outColor;
uniform vec2 world;
uniform bool lunar;
uniform vec4 frame;
uniform vec3 time;
uniform sampler2D ground;
uniform sampler2D flows;
uniform sampler2D bronze;
float random2(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float f(vec2 p){
 vec2 i=floor(p),a=fract(p);a=a*a*(3.-2.*a);
 return mix(mix(random2(i),random2(i+vec2(1.,0.)),a.x),mix(random2(i+vec2(0.,1.)),random2(i+1.),a.x),a.y);
}
float soft(float d,float radius){return 1.-smoothstep(0.,radius,d);}
float border(float d,float radius,float width){return 1.-smoothstep(width*.12,width,abs(d-radius));}
float oct(vec2 q){q=abs(q);return max(max(q.x,q.y),dot(q,vec2(.7071068)));}
vec3 base(vec2 p){return texture(ground,p/world).rgb;}
float metal(vec2 p){return texture(bronze,(p-vec2(31.95,27.3))/3.60+.5).g;}
vec3 advect(vec2 p,vec2 v,float period,float phase,vec3 src){
 float u=fract(time.x/period+phase),k=1.-abs(2.*u-1.);
 vec2 a=p-v*(u-.5)*period,b=p-v*(fract(u+.5)-.5)*period;
 vec2 mask=vec2(texture(flows,a/world).b,texture(flows,b/world).b);
 vec2 w=vec2(k,1.-k)*smoothstep(vec2(.76),vec2(.98),mask);
 return (.028*src+base(a)*w.x+base(b)*w.y)/(.028+w.x+w.y);
}
vec3 water(vec2 p,vec3 c){
 float t=time.x;vec3 field=texture(flows,p/world).rgb;
 float wet=smoothstep(.31,.87,field.b);
 if(wet<.002)return c;
 vec2 q=p-vec2(32,27);float r=length(q);
 vec2 speed=(field.rg*255.-128.)/127.;speed*=abs(speed)*6.;
 float fast=smoothstep(.4,2.7,length(speed));
 vec2 v=vec2(f(p*.97+t*vec2(.17,.23)),f(p*1.37-t*vec2(.31,-.15)))-.5;
 vec2 u=p+v*.092*(1.-fast);
 vec3 flow=advect(u,speed,mix(1.95,.47,fast),.37*f(p*.22),c);
 vec3 avg=textureLod(ground,p/world,3.).rgb;
 flow+=.29*(flow-avg);
 float net=1.-abs(sin(8.*v.x+2.7*v.y+sin(p.y*1.28+t*.7)+.5*cos(p.x*4.-t*.98)));
 float spark=net*net*net*net*net*net;
 vec3 a=vec3(.24,.88,1.);
 flow=flow*vec3(.69,1.08,1.17)+a*(.026+.12*spark+.058*fast);
 if(r<6.6){
  float mist=f(q*.72+vec2(.17,-.14)*t)+.47*f(q*1.65-v*.7+vec2(.07,.26)*t);
  float rim=border(r,5.15,.93);
  flow+=a*(.057*mist+.07*rim+.04*sin(t*1.14+q.x*.93));
  flow+=vec3(.43,.69,1.)*time.z*(.2+mist*.25);
 }
 return mix(c,flow,wet);
}
vec3 basin(vec2 p,vec3 c){
 float t=time.x;vec2 q=p-vec2(32,27);float d=oct(q),r=length(q);float pulseGain=time.z;
 if(d<3.28||(abs(q.x)<.35&&q.y>0.&&q.y<6.85)){
  float bell=0.;
  if(d<2.22)bell=smoothstep(.01,.65,metal(p));
  float h=f(p*1.8+vec2(.21,.38)*t),u=f(p*2.6+vec2(-.52,.17)*t);
  vec2 warp=vec2(h-.5,u-.5);
  float wave=sin(r*14.-2.45*t+.6*u+.8*h);
  vec2 offset=(warp*.111+normalize(q+.0001)*.022*wave)*(1.-bell);
  vec3 cold=base(p+offset)*vec3(.54,1.37,1.29);
  float web=pow(1.-min(1.,abs(h-u+.05*wave)*3.7),5.);
  cold+=vec3(.03,.62,.87)*(.084+.15*web+.064*wave+.28*border(d,3.08,.34));
  cold+=vec3(.055,.57,.91)*(.11+.11*sin(.79*t)+pulseGain*.46)*soft(r,3.22);
  float surf=border(r,fract((t*.48)+.4)*3.05,.15);
  cold+=vec3(.31,.88,1.)*surf*.12*soft(r,3.19);
  float edge=border(d,3.14,.086);
  vec3 lit=c*vec3(1.39,1.16,.95)+vec3(1.,.64,.25)*(.17+.21*pulseGain)*max(.0,sin((q.x+q.y)*2.-t*.94));
  c=mix(cold,lit,bell)+vec3(.34,.9,1.)*edge*.29;
 }
 if(d<5.)c+=vec3(.024,.19,.36)*soft(d,5.)*(.65+pulseGain);
 // Reflections move across the submerged stone without translating the boats.
 if((p.x>48.&&p.x<63.&&p.y>19.&&p.y<34.)||(p.y>37.&&p.x>20.&&p.x<44.)){
   float pool=smoothstep(.028,.13,min(c.b-c.r,c.g-c.r))*smoothstep(.024,.091,c.g);
   vec2 b=vec2(f(p*1.7+vec2(.3,.47)*t),f(p*2.1+vec2(.37,-.27)*t))-.5;
   float web=pow(max(0.,1.-abs(2.8*(b.y-b.x))),6.);
   c=mix(c,base(p+b*.14)*vec3(.79,1.2,1.34)+vec3(.06,.56,.64)*(.08+web*.28),pool);
 }
 float heat=length(p-vec2(32.,8.));
 if(heat<6.)c+=vec3(.38,.1,.016)*soft(heat,6.)*(.63+.15*sin(t*3.)+.18*f(p*2.+.67*t));
 float seal=length(p-vec2(43,23));
 if(seal<2.78)c+=vec3(.52,.26,1.)*(border(seal,1.72,.085)*.38+.16*soft(seal,2.85))*(.74+.26*sin(2.*t));
 return c;
}
void main(){
 vec2 p=frame.xy+(tex-.5)*frame.zw;
 if(any(lessThan(p,vec2(0.)))||any(greaterThanEqual(p,world))){outColor=vec4(.014,.026,.041,1.);return;}
 vec3 c=base(p);float l=dot(c,vec3(.24,.68,.08));
 vec3 low=textureLod(ground,p/world,1.5).rgb;
 c=clamp(c+.2*(c-low),0.,1.);
 vec3 shadow=vec3(.73,.91,1.085),light=vec3(1.135,1.018,.907);
 c=mix(vec3(l),c,1.16)*mix(shadow,light,smoothstep(.19,.72,l));
 c+=vec3(.003,.012,.02)*(1.-l);
 float r;
 if(lunar){
  c=water(p,c);vec2 q=p-vec2(32,27);r=length(q);
  c+=vec3(.02,.51,.88)*soft(r,3.)*(.14+.36*time.z);
  c+=vec3(.05,.62,1.)*soft(length(p-vec2(44.22,27)),2.45)*(.31+.08*sin(time.x*1.4)+time.z*.6);
 }else{c=basin(p,c);r=length(p-vec2(32,27));}
 float v=time.y;if(v>.0&&v<4.){
  float splash=border(r,v*3.75,.205)+border(r,v*3.75-.43,.085)*.61;
  c+=vec3(.35,.85,1.)*splash*(1.-smoothstep(.3,3.8,v))*.48;
 }
 outColor=vec4(c,1.);
}`
let pipeline
function init() {
  const c = document.createElement('canvas')
  c.width = 3840
  c.height = 2160
  const gl = c.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: 'high-performance',
  })
  if (!gl) return null
  const program = gl.createProgram()
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const obj = gl.createShader(type)
    gl.shaderSource(obj, src)
    gl.compileShader(obj)
    if (!gl.getShaderParameter(obj, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(obj))
    gl.attachShader(program, obj)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const loc = (n) => gl.getUniformLocation(program, n),
    world = loc('world'),
    lunar = loc('lunar'),
    frame = loc('frame'),
    time = loc('time')
  for (const [i, n] of ['ground', 'flows', 'bronze'].entries()) gl.uniform1i(loc(n), i)
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
  const cache = new WeakMap()
  function bind(i, im) {
    gl.activeTexture(gl.TEXTURE0 + i)
    if (cache.has(im)) {
      gl.bindTexture(gl.TEXTURE_2D, cache.get(im))
      return
    }
    const tex = gl.createTexture()
    cache.set(im, tex)
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, i === 0 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im)
    if (i === 0) gl.generateMipmap(gl.TEXTURE_2D)
  }
  c.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    pipeline = undefined
  })
  return (ctx, im, visuals, cam, w, h, k, board, t, since, light) => {
    if (gl.isContextLost() || im.naturalWidth > gl.getParameter(gl.MAX_TEXTURE_SIZE)) return false
    const d = Math.min(c.width / w, c.height / h, Math.abs(ctx.getTransform().a))
    const rw = Math.round(w * d),
      rh = Math.round(h * d)
    gl.viewport(0, 0, rw, rh)
    gl.uniform2f(world, board.w, board.h)
    gl.uniform1i(lunar, board.moon ? 1 : 0)
    gl.uniform4f(frame, cam[0], cam[1], w / k, h / k)
    gl.uniform3f(time, t, since, light)
    bind(0, im)
    bind(1, visuals.current)
    bind(2, visuals.bellMask)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    ctx.drawImage(c, 0, c.height - rh, rw, rh, 0, 0, w, h)
    return true
  }
}
export function ground(ctx, im, art, ...rest) {
  if (!art.current.naturalWidth || !art.bellMask.naturalWidth) return false
  if (pipeline === undefined) pipeline = init()
  return !!pipeline && pipeline(ctx, im, art, ...rest)
}
