// The ground of the nine halls: two finished pictures, straight down and at fifteen degrees, painted over one 3D build.
// "facts" holds what the build knows at every point: red the torches' share of the light, green the hall's own glow, blue the height.
import * as T from 'three'
import { fires, doorLine, noiseTexture, areas, walls } from './artmap.js'
export const noiseGL = `
uniform sampler2D rng;uniform float t,aw;
float n(vec2 p){vec2 a=floor(p),b=fract(p);return texture2D(rng,(a+b*b*(3.-2.*b)+.5)/256.).x;}
float fb(vec2 p){return .54*n(p)+.266*n(p*2.13+9.4)+.128*n(p*4.42+32.)+.066*n(p*9.25-7.);}
mat2 rot(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
float sqr(float x){return x*x;}
`
function wallMask() {
  const e = document.createElement('canvas')
  e.width = 2048
  e.height = 1728
  const c = e.getContext('2d')
  c.scale(32, 32)
  c.translate(0, 18)
  c.fillStyle = '#00ff00'
  for (const a of areas) {
    c.beginPath()
    for (const p of a) c.lineTo(...p)
    c.fill()
  }
  c.clearRect(5, 8, 3, 2)
  c.clearRect(56, 8, 3, 2)
  c.lineWidth = 0.506
  c.strokeStyle = 'white'
  c.lineCap = 'square'
  for (const [x, z, a, b] of walls) {
    c.beginPath()
    c.moveTo(x, z)
    c.lineTo(a, b)
    c.stroke()
  }
  const tx = new T.CanvasTexture(e)
  tx.flipY = false
  return tx
}
const vs = `varying vec2 p;varying float base;flat out float rise;uniform float lean;
void main(){
 vec4 g=modelViewMatrix*vec4(position,1.);p=position.xz;gl_Position=projectionMatrix*g;base=gl_Position.z;
 rise=(projectionMatrix*modelViewMatrix*vec4(0.,1.,lean,0.)).z;
}`
const fs = `
varying vec2 p;varying float base;flat in float rise;
uniform sampler2D plate0,plate15,facts0,facts15,mirror,castShade,mask;uniform mat4 mirrorMat,castShadeMat;
uniform vec3 flashes[6],flashCol[6];uniform vec4 doors[28],ripples[8];
uniform float lean,grid,archive,furnace,burst,pulse,astime,side;
${noiseGL}
const vec2 pool=vec2(16.02,9.32);const float TOP=.267949;
vec2 at(vec2 q){return (q+vec2(0.,18.))/vec2(64.,54.);}
float height(float b){return b*3.9-1.2;}
// A point at height h stands h x lean further up the page. Between the two angles each picture slides by that much, then they cross.
vec3 facts(vec2 q){
 if(side<=0.)return texture2D(facts0,at(q)).rgb;if(side>=1.)return texture2D(facts15,at(q)).rgb;
 vec3 a=texture2D(facts0,at(q)).rgb,b=texture2D(facts15,at(q)).rgb;
 a=texture2D(facts0,at(q+vec2(0.,height(a.b)*lean))).rgb;b=texture2D(facts15,at(q+vec2(0.,height(b.b)*(lean-TOP)))).rgb;return mix(a,b,side);
}
vec3 card(vec2 q,float h){
 if(side<=0.)return texture2D(plate0,at(q)).rgb;if(side>=1.)return texture2D(plate15,at(q)).rgb;
 return mix(texture2D(plate0,at(q+vec2(0.,h*lean))).rgb,texture2D(plate15,at(q+vec2(0.,h*(lean-TOP)))).rgb,side);
}
// Running liquid: the painted surface drifts along its own flow and starts again before it stretches, two copies taking turns.
vec3 run(vec2 q,vec2 v,float h,float k,vec2 wob){
 float a=fract(t*k),b=fract(t*k+.5),w=abs(2.*a-1.);
 return mix(card(q-v*(a-.5)+wob,h),card(q-v*(b-.5)-wob,h),w);
}
float web(vec2 q){float a=fb(q+vec2(t*.21,-t*.15)),b=fb(q*1.37+vec2(-t*.17,t*.23)+7.);return pow(clamp(1.-abs(a-b)*7.,0.,1.),3.);}
vec3 heavens(vec2 d,float r){
 float mag=smoothstep(.07,.94,aw);if(mag<.001||r>7.89||r<3.83)return vec3(0.);
 float cloud=fb(d*1.42+vec2(t*.08,-t*.069));vec3 s=vec3(0.);
 for(int i=0;i<3;i++){
  float j=float(i),orbit=astime*(i==0?.04:i==1?-.064:.102)+j*2.2;vec2 q=(rot(orbit)*d)*vec2(.91+.08*j,1.+.097*j)-vec2(.13,.26)*j;
  float R=5.79+.49*j,e=length(q)-R,w=clamp(fwidth(e),.005,.068),ink=1.-smoothstep(.002,w*.87,abs(e)),N=14.+j*7.,a=atan(q.y,q.x),k=floor(N*a/6.283185+.5),x=(a-k*6.283185/N)*R,len=length(vec2(x,e)),tw=.54+.44*sin(t*(1.42+j*.31)+k*3.38);
  float glint=exp(-abs(x)*96.-abs(e)*7.)+exp(-abs(e)*96.-abs(x)*7.);
  s+=(i==1?vec3(.27,.69,1.39):vec3(1.21,.69,.23))*(ink*.32+tw*(exp(-14.*len)*2.+glint*1.39)+(1.-smoothstep(.006,.035+w,len))*tw*4.)*(i==0?1.:.66)*(.3+.92*cloud);
 }
 return mag*s*smoothstep(3.83,4.4,r)*(1.-smoothstep(7.12,7.89,r));
}
void main(){
 vec3 f=facts(p);float h=height(f.b);vec2 g=p+vec2(0.,h*lean);   // g: the square this point really stands on
 vec3 c=card(p,h),dry=c;float wet=0.;vec2 e=p+vec2(0.,-.35*lean)-pool;float r=length(e);
 vec2 river=p+vec2(0.,-.32*lean),pond=p+vec2(0.,-.18*lean)-vec2(14.4,28.55),pit=p+vec2(0.,-.85*lean)-vec2(46.5,28.5);
 if(r<3.05&&h<-.02){
  // The basin: the painted foam turns as a slow whirl, the turning rings are mirrored in it.
  float a=atan(e.y,e.x),l=fb(e*2.6+vec2(t*.21,-t*.17)),v=fb(e*4.3-vec2(t*.13,t*.33)),radial=(l+v-1.)*.10,crest=0.,ice=0.;vec2 dir=e/max(r,.001);
  for(int i=0;i<8;i++){vec4 q=ripples[i];float u=t-q.z;if(u<0.||u>6.)continue;float d=distance(p,q.xy),dr=d-2.42*u,w=sin(dr*16.)*exp(-dr*dr*.85-u*.94);radial+=w*.19;crest+=abs(w)*.4;if(q.w>1.5&&q.w<2.5)ice+=smoothstep(0.,.5,u)*(1.-smoothstep(2.,6.,u))*(1.-smoothstep(1.28,3.3,d+v*.53));}
  float turn=t*.10+astime*.28,hold=1.-smoothstep(2.35,2.9,r);vec2 q=e+dir*radial*hold,back=pool-vec2(0.,-.35*lean);
  vec3 x=card(back+rot(-turn)*q,-.35),y=card(back+rot(-turn*1.7+.9)*q*.97,-.35),still=card(p,-.35);
  c=mix(still,mix(x,y,.12+.14*sin(l*6.+t*.3)),hold*.95);
  c+=vec3(.06,.55,.78)*pow(clamp(1.-abs(l+v-1.+.09*sin(r*9.-t*1.1))*5.,0.,1.),3.)*(.10+.5*crest+.35*aw)*hold;
  vec4 w=vec4(p.x,0.,p.y,1.);vec2 chop=vec2(l-.5,v-.5)*.07,sh=(castShadeMat*w).xy*.5+.5+chop*.3;float shade=(texture2D(castShade,sh).r+texture2D(castShade,sh-.007).r+texture2D(castShade,sh+.007).r)/3.;
  c=c*(1.-.55*shade)+texture2D(mirror,(mirrorMat*w).xy*.5+.5+chop).rgb*vec3(.30,.44,.48)*(.35+.6*v)*hold;
  c+=vec3(.03,.34,.52)*exp(-r*1.5)*(.35+aw)+vec3(.03,.51,.86)*aw*(.4+.6*sin(11.*r-t*7.-v*4.))*.4*hold;c=mix(c,c*.69+vec3(.18,.52,.75)*(.35+.4*v),min(1.,ice));wet=smoothstep(-.06,-.24,h);
 }else if(abs(river.x-48.98)<1.95&&river.y>4.4&&river.y<16.8&&h<-.02){
  // The channel under the bridge, fed by the drowned queen.
  float k=exp(-max(0.,river.y-5.2)*.9);vec2 wob=(vec2(fb(river*1.7+vec2(0.,-t*.5)),fb(river*1.9+vec2(5.,-t*.55)))-.48)*.07;
  c=run(p,vec2(0.,.30+.5*k),-.32,.42,wob);float w=web(river*vec2(1.5,1.1)-vec2(0.,t*.35));c+=vec3(.05,.62,.42)*w*(.09+.30*k)*(.3+2.*c.g);wet=smoothstep(-.06,-.22,h);
 }else if(length(pond)<3.2&&h<-.02&&h>-.4){
  vec2 wob=(vec2(fb(pond*2.1+t*.24),fb(pond*2.3-t*.21+9.))-.48)*.055;c=card(p+wob,-.18);c+=vec3(.10,.42,.58)*web(pond*1.5)*.10*(.3+c.b*2.);wet=smoothstep(-.04,-.13,h);
 }else if(length(pit)<3.5&&h<-.15){
  // Lava: the crust creeps, the cracks breathe.
  float a=fb(pit*.8+vec2(t*.05,-t*.04)),b=fb(pit*1.9-vec2(t*.07,t*.05));c=card(p+(vec2(fb(pit*1.3+t*.10),fb(pit*1.2-t*.09+4.))-.48)*.11,-.85);
  float hot=smoothstep(.10,.75,c.r);c*=.86+hot*(.62*smoothstep(.3,.7,fb(pit*.75+vec2(-t*.16,t*.11)))-.12+.14*sin(t*1.7+a*9.)+.3*furnace);c+=vec3(1.1,.18,.01)*hot*pow(b,3.)*.9;wet=smoothstep(-.25,-.72,h);
 }
 c=mix(dry,c,wet);vec3 stone=c;
 // Each torch burns at its own rhythm. Its share of the light, shadows included, follows it.
 float fl=n(p*.34+vec2(t*3.3,-t*2.1))*.55+n(p*.21+vec2(-t*6.1,t*4.7)+31.)*.45;
 float hallBeat=sin(t*.9+floor(p.x/16.)*2.1+floor(p.y/18.)*1.3);
 bool study=length(p-vec2(4.23,5.37))<3.4,sunny=abs(p.x-32.)<8.4&&p.y>1.&&p.y<17.,starry=length(p-pool)<9.&&p.x>8.;
 float glow=.07*hallBeat+(study?.10+.75*archive:0.)+(sunny?.55*furnace:0.)+(starry?.95*aw:0.);
 c*=1.+(f.r*(fl-.5)*.62+f.g*glow)*(1.-wet);
 if(study){vec2 d=p-vec2(4.23,5.37);float ra=length(d);c+=vec3(.46,.11,1.38)*archive*(.10*exp(-ra*ra*.5)+.5*exp(-abs(ra-1.27)*40.)*(.6+.4*sin(atan(d.y,d.x)*8.-t*3.)));}
 if(r>2.9&&r<6.9&&h<.5&&p.x>8.3&&p.x<23.7){float q=web(e*1.15);c+=vec3(.02,.42,.60)*q*(1.-smoothstep(3.1,6.6,r))*(.035+.9*stone.b)*(1.+aw*2.6);
  float a=atan(e.y,e.x);c+=vec3(.09,.71,1.)*exp(-abs(r-3.42)*24.)*aw*(.5+.4*sin(t*3.+a*6.));}
 if(p.y<5.2&&abs(p.x-16.)<2.2&&p.y>1.5){float s=smoothstep(.12,.5,stone.b-stone.r*.55);c+=vec3(.025,.68,1.3)*s*(.12*(1.+sin(t*1.33))+aw*1.9);}
 for(int i=0;i<28;i++){vec2 a=doors[i].xy,d=doors[i].zw-a,q=g-a;if(dot(q,q)>7.)continue;float m=length(q-d*clamp(dot(q,d)*.25,0.,1.));c*=.50+.50*smoothstep(.06,.44,m);}
 vec2 px=vec2(1.)/vec2(textureSize(facts0,0));float hx=texture2D(facts0,at(p)+vec2(px.x,0.)).b-texture2D(facts0,at(p)-vec2(px.x,0.)).b,hz=texture2D(facts0,at(p)+vec2(0.,px.y)).b-texture2D(facts0,at(p)-vec2(0.,px.y)).b;vec3 N=normalize(vec3(-hx*3.9*18.,1.,-hz*3.9*18.));
 for(int j=0;j<6;j++){vec3 l=flashes[j];if(l.z<=0.)break;vec2 d=l.xy-g;float k=clamp(1.-length(d)/l.z,0.,1.);if(k<=0.)continue;c+=flashCol[j]*k*k*(.05+2.3*stone)*(.36+max(.1,dot(N,normalize(vec3(d.x,1.1-h,d.y)))));}
 c+=heavens(p-pool,length(p-pool))*step(h,.6);
 if(pulse>.001&&p.y>-1.&&p.y<18.){float R=distance(p,vec2(16.,9.84));c+=vec3(.18,.87,1.34)*pulse*((.012+stone*.6)*exp(-R*R*.017)+.32*exp(-sqr(6.*(R-4.82*(burst-1.05)))));}
 vec2 m=texture2D(mask,at(g)).rg;
 if(grid>0.&&h<.34&&m.g>.65&&m.r<.1){vec2 v=abs(fract(g+.5)-.5)/max(fwidth(p),vec2(.0001));c=mix(c,vec3(.64,.86,.9),.26*(1.-smoothstep(.3,1.5,min(v.x,v.y)))+.27*(1.-smoothstep(1.25,3.,max(v.x,v.y))));}
 if(any(lessThan(at(p),vec2(0.)))||any(greaterThan(at(p),vec2(1.))))c=vec3(.004,.005,.008);
 gl_FragDepth=clamp((base+h*rise)*.5+.5,0.,1.);
 gl_FragColor=vec4(c,1.);
}`
export function terrain(scene, tx) {
  const uni = {
    plate0: { value: tx.plate0 },
    plate15: { value: tx.plate15 },
    facts0: { value: tx['facts0-relief'] },
    facts15: { value: tx['facts15-relief'] },
    side: { value: 1 },
    scale: { value: 60 },
    astime: { value: 0 },
    burst: { value: -10 },
    pulse: { value: 0 },
    lean: { value: 0 },
    mask: { value: wallMask() },
    rng: { value: noiseTexture() },
    t: { value: 0 },
    aw: { value: 0 },
    grid: { value: 0 },
    archive: { value: 0 },
    furnace: { value: 0 },
    doors: { value: Array.from({ length: 28 }, () => new T.Vector4()) },
    ripples: { value: Array.from({ length: 8 }, () => new T.Vector4(0, 0, -10, 0)) },
    flashes: { value: Array.from({ length: 6 }, () => new T.Vector3()) },
    flashCol: { value: Array.from({ length: 6 }, () => new T.Vector3()) },
  }
  for (const k of ['plate0', 'plate15']) {
    tx[k].anisotropy = 8
    tx[k].wrapS = tx[k].wrapT = T.ClampToEdgeWrapping
  }
  for (const k of ['facts0-relief', 'facts15-relief']) {
    tx[k].colorSpace = T.NoColorSpace
    tx[k].generateMipmaps = false
    tx[k].minFilter = T.LinearFilter
  }
  const g = new T.PlaneGeometry(96, 86)
  g.rotateX(-Math.PI / 2)
  g.translate(32, 0, 9)
  const m = new T.Mesh(
    g,
    new T.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: uni, side: T.DoubleSide }),
  )
  m.name = 'Nine halls'
  m.frustumCulled = false
  m.renderOrder = -1
  scene.add(m)
  function update(S, lights) {
    const k = Math.min(1, Math.max(0, S.lean / 15))
    uni.side.value = k * k * (3 - 2 * k)
    uni.lean.value = Math.tan((S.lean * Math.PI) / 180)
    uni.t.value = S.t
    uni.astime.value = S.arcTime || 0
    uni.aw.value = S.awake
    uni.grid.value = +S.grid
    uni.archive.value = S.arc || 0
    uni.furnace.value = S.forge || 0
    S.doors.forEach((d, i) => uni.doors.value[i]?.fromArray(doorLine(d)))
    for (let j = 0; j < 6; j++) {
      const l = lights[j]
      uni.flashes.value[j].set(l?.x || 0, l?.z || 0, l?.r || 0)
      if (l) uni.flashCol.value[j].fromArray(l.color)
    }
  }
  let i = 0
  return {
    update,
    uniforms: uni,
    ripple(x, z, t, id) {
      uni.ripples.value[i++ % 8].set(x, z, t, id)
    },
  }
}
