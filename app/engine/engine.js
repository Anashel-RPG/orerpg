import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
// Three spur wheels with a common circular pitch and conjugate rotation. Each wheel has
// a toothed casting, engraved iron face, raised nave, inset boss, rims and rivets.
export function engine(scene, u, tx) {
  const mesh = []
  const pitch = 0.092
  const mat = new T.ShaderMaterial({
    uniforms: { painting: { value: tx.crucible }, seconds: u.t, rng: u.rng },
    vertexShader: `attribute vec3 detail;attribute vec3 ring;varying vec3 d,n,v,w;varying vec2 rot;
 void main(){
   w=ring;rot=normalize(vec2(modelMatrix[0].x,modelMatrix[0].z));d=detail;n=normalize(mat3(modelMatrix)*normal);v=position;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
    fragmentShader: `uniform sampler2D painting,rng;uniform float seconds;
 varying vec3 d,n,v,w;varying vec2 rot;
 void main(){
   // Six bevelled spokes, dressed with the bronze of the painted rim, and open between them: the lava shows through the wheel.
   float e=length(w.xy),bev=0.;vec2 uvs=d.xy;bool arm=false;
   if(e>.395&&e<.865&&d.z<1.5){float k=floor(atan(w.y,w.x)/1.0471976+.5)*1.0471976;vec2 u=vec2(cos(k),sin(k)),m=vec2(-u.y,u.x);float c=dot(w.xy,m),W=.074+.03*smoothstep(.60,.40,e)+.03*smoothstep(.76,.86,e);
    if(abs(c)>W)discard;arm=true;float g=k*.77+.3+(e-.4)*1.05,R=.925+c*.62;uvs=d.xy-w.xy*w.z+vec2(cos(g),sin(g))*R*w.z;float s=smoothstep(.62,.97,abs(c)/W)*sign(c);bev=s*dot(normalize(vec2(-.34,-.26)),mat2(rot.x,rot.y,-rot.y,rot.x)*m);}
   float f=texture2D(rng,v.xz*.26+v.y*.34).r;
   vec3 N=normalize(n+vec3(.04*f,.071*(f-.4),.015));
   float key=max(0.,dot(N,normalize(vec3(-.34,.94,-.26))));
   vec3 heat=vec3(1.02,.128,.022)*(.33+.17*f+.12*sin(seconds*2.45));
   vec3 a=vec3(.27,.116,.043)*(.4+1.5*f)*(.28+key*1.1);
   a+=heat*(1.-max(N.y,0.))*(.29+.71*max(.0,1.-v.y*3.));
   if(d.z<0.)a*=.22;
   if(d.z>0.)a=mix(a,texture2D(painting,uvs/vec2(32.,18.)).rgb*(1.17+bev*.95)*(arm?.88:1.),smoothstep(.69,.99,N.y));
   if(d.z>1.5)a=vec3(.52,.227,.062)*(.38+.88*f)*(.41+key);
   a+=pow(max(0.,dot(N,normalize(vec3(-.5,.69,.54)))),12.)*vec3(.96,.83,.54);
   gl_FragColor=vec4(a,1.);
 }`,
  })
  function gear(x, z, teeth, tu, tv, rTex, h, phase, velocity) {
    const r = teeth * pitch,
      parts = [],
      s = r - 0.143
    function push(g, y, mode = 0) {
      if (g.index) g = g.toNonIndexed()
      g.translate(0, y, 0)
      const q = g.getAttribute('position'),
        d = [],
        ring = []
      for (let i = 0; i < q.count; i++) {
        ring.push(q.getX(i) / s, q.getZ(i) / s, rTex)
        d.push(tu + (q.getX(i) / s) * rTex, tv + (q.getZ(i) / s) * rTex, mode)
      }
      g.setAttribute('ring', new T.Float32BufferAttribute(ring, 3))
      g.setAttribute('detail', new T.Float32BufferAttribute(d, 3))
      parts.push(g)
    }
    const shape = new T.Shape()
    for (let j = 0; j < teeth; j++) {
      for (let [fraction, radius] of [
        [-0.5, r - 0.132],
        [-0.25, r - 0.132],
        [-0.173, r + 0.092],
        [0.173, r + 0.092],
        [0.25, r - 0.132],
      ]) {
        let t = ((j + fraction) * Math.PI * 2) / teeth
        if (!j && fraction === -0.5) shape.moveTo(radius * Math.cos(t), -radius * Math.sin(t))
        else shape.lineTo(radius * Math.cos(t), -radius * Math.sin(t))
      }
    }
    shape.closePath()
    push(
      new T.ExtrudeGeometry(shape, {
        depth: 0.211,
        bevelSegments: 1,
        bevelThickness: 0.022,
        bevelSize: 0.012,
        steps: 1,
      }).rotateX(-Math.PI / 2),
      -0.221,
    )
    const cyl = (rad, len, y, mode) => push(new T.CylinderGeometry(rad, rad, len, 64), y, mode)
    cyl(s, 0.082, 0.053, 1)
    cyl(s * 0.395, 0.08, 0.129, 1)
    cyl(s * 0.296, 0.04, 0.181, 1)
    cyl(s * 0.29, 0.77, -0.475, -1)
    for (let [radius, y] of [
      [s, 0.096],
      [s * 0.395, 0.163],
      [s * 0.288, 0.204],
    ])
      push(new T.TorusGeometry(radius, 0.013, 6, 72).rotateX(Math.PI / 2), y, 2)
    for (let j = 0; j < teeth; j++) {
      let t = (j * Math.PI * 2) / teeth
      push(new T.IcosahedronGeometry(0.023, 1).translate(r * Math.cos(t), 0, r * Math.sin(t)), 0.017, 2)
    }
    const wheel = new T.Mesh(mergeGeometries(parts), mat)
    wheel.position.set(x + 32, h, z + 18)
    scene.add(wheel)
    mesh.push((time) => (wheel.rotation.y = -(phase + time * velocity)))
  }
  const a = 14.18,
    b = 9.93,
    speed = 0.145
  gear(a, b, 24, 14.14, 9.92, 1.979, 0.29, 0, speed)
  for (let [theta, n, u0, v0, h] of [
    [2.459, 11, 11.75, 11.84, 0.89],
    [0.782, 12, 16.28, 12.05, 1.03],
  ]) {
    const r = (24 + n) * pitch
    gear(
      a + Math.cos(theta) * r,
      b + Math.sin(theta) * r,
      n,
      u0,
      v0,
      h,
      0.29,
      theta + Math.PI + (24 * theta - Math.PI) / n,
      (-speed * 24) / n,
    )
  }
  return (t) => mesh.forEach((spin) => spin(t))
}
