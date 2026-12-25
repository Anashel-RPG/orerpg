import * as T from 'three'
// A burst travels from the teeth to the centre of the armillary when both seals open.
export function createBreath(scene, shared, S) {
  const g = new T.BufferGeometry(),
    v = []
  const n = 1600
  for (let i = 0; i < n; i++)
    v.push(((i * 139) % 317) / 317, ((i * 73) % 277) / 277, ((i * 63) % 241) / 241, ((i * 71) % 157) / 157)
  g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(3 * n), 3))
  g.setAttribute('seed', new T.Float32BufferAttribute(v, 4))
  const u = {
    heart: { value: scene.getObjectByName('The Wyrm’s Orrery').position },
    age: { value: 0 },
    scale: shared.scale,
    aw: shared.aw,
    t: shared.t,
  }
  const shaft = new T.PlaneGeometry(1.52, 1, 8, 64)
  const fx = new T.Mesh(
    shaft,
    new T.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 at; uniform float t; uniform vec3 heart;
 void main(){
    float f=uv.y;at=vec2(uv.x-.5,f);vec3 p=mix(vec3(16.04,.66,6.595),heart,f);
    p.x+=position.x*(.42+f*.51+.07*sin(16.*f-t*4.));
    p.y+=.08*sin(f*3.14159)*sin(f*15.+t*3.1);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,
      fragmentShader: `varying vec2 at;uniform float t,aw,age;
 void main(){
   float x=at.x,y=at.y;
   float strength=smoothstep(0.,.5,age)*smoothstep(-.3,-.01,age*1.1-y)*aw;
   float u=sin(t*5.1-y*16.)*.031;
   float v=exp(-abs(x)*102.)*1.62+exp(-abs(x+u)*83.)*.49+exp(-abs(x-u)*81.)*.32;
   float halo=exp(-abs(x)*9.33)*(.34+.1*sin(y*29.-t*10.));
   vec3 c=vec3(.38,.86,1.39)*v+vec3(.044,.51,1.)*halo;
   gl_FragColor=vec4(c*strength*(.58+.42*pow(.5+.5*sin(3.3*t-13.*y),2.)),1.);
 }`,
    }),
  )
  fx.frustumCulled = false
  fx.renderOrder = 3
  scene.add(fx)
  const m = new T.ShaderMaterial({
    uniforms: u,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: `
 attribute vec4 seed; uniform vec3 heart;
 uniform float aw,t,age,scale;
 varying vec3 tint;varying float mist;
 void main(){
    float r=seed.x,u=seed.y,v=seed.z;
    float start=seed.w;
    float f=fract(age*(.6+.17*r)+u);
    float a=start*6.283185+5.*f+age*2.2;
    float env=smoothstep(.0,.28,age)*(1.-smoothstep(3.4,4.85,age));
    float head=smoothstep(.0,1.18,age);
    float b=sin(3.14159*f);
    float d=(.06+pow(r,2.)*.59)*b;
    vec3 p=mix(vec3(16.018,.75,6.48),heart,f);
    p+=vec3(sin(a)*d+.13*sin(f*8.+t*4.)*b,cos(a)*d+.35*b,sin(a*.5)*d*.4);
    mist=step(.65,v);
    float w=mix(.025+.106*v,.31+.65*r,mist);
    tint=mix(vec3(.1,.69,1.19),vec3(.46,1.21,1.77),u)*env*b*mix(.58,.039,mist)*smoothstep(-.02,.10,head-f);
    if(start>.73){
      float elapsed=(age-1.03-.4*v)*.38;
      float travel=clamp(elapsed,0.,1.);
      float arc=6.283185*r+.16*travel;
      float distance=(4.+u*3.6)*(1.-exp(-3.12*travel));
      p=heart+vec3(cos(arc)*distance,travel*(9.*v-travel*11.),sin(arc)*distance);
      mist=0.;w=.039+.13*v;
      tint=mix(vec3(.35,1.31,1.94),vec3(1.4,.77,.29),step(.76,v))*smoothstep(0.,.02,elapsed)*(1.-smoothstep(.03,.91,elapsed))*1.4;
    }
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    gl_PointSize=max(1.,scale*w);
 }`,
    fragmentShader: `
 varying vec3 tint;varying float mist;
 void main(){
   vec2 d=(gl_PointCoord-.5)*2.;float r=dot(d,d);
   float y=mix(exp(-12.*r)+.15*exp(-3.*r),exp(-5.*r),mist);
   gl_FragColor=vec4(y*tint,1.);
 }`,
  })
  const o = new T.Points(g, m)
  o.renderOrder = 4
  o.frustumCulled = false
  scene.add(o)
  return function update() {
    const age = S.t - (S.event ?? -20)
    fx.visible = S.awakened
    o.visible = S.awakened && age < 5
    u.age.value = age
    shared.pulse.value = S.awakened
      ? Math.max(0, Math.min(1, (age - 1.04) * 12)) * Math.exp(-Math.max(0, age - 1.14) * 1.43)
      : 0
    shared.burst.value = age
  }
}
