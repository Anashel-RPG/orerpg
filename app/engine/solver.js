// Fluid solver and GL helpers: the water and the mist.
export function makeSolver(gl, S, L, WALLS, after) {
  const MW = 64,
    MH = 54
  const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 uv; out vec4 o;
const vec2 MAP=vec2(${MW}.,${MH}.);
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.;a*=.5;}return s/.9375;}
`
  const VERT = `#version 300 es
out vec2 uv; void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0,1);}`

  const DOWN =
    HEAD +
    `uniform sampler2D src; uniform vec2 px; uniform float cut;
void main(){vec3 c=vec3(0);for(int i=0;i<4;i++)c+=texture(src,uv+px*(vec2(i&1,i>>1)*2.-1.)).rgb*.25;c=min(c,vec3(12));float l=max(c.r,max(c.g,c.b));o=vec4(c*max(0.,l-cut)/max(l,.001),1);}`
  const BLUR =
    HEAD +
    `uniform sampler2D src; uniform vec2 px;
void main(){vec3 c=texture(src,uv).rgb*.227;c+=(texture(src,uv+px*1.385).rgb+texture(src,uv-px*1.385).rgb)*.316;c+=(texture(src,uv+px*3.231).rgb+texture(src,uv-px*3.231).rgb)*.0703;o=vec4(c,1);}`
  function program(vs, fs) {
    const p = gl.createProgram()
    for (const [t, s] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ]) {
      const x = gl.createShader(t)
      gl.shaderSource(x, s)
      gl.compileShader(x)
      if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x))
      gl.attachShader(p, x)
    }
    gl.bindAttribLocation(p, 0, 'a')
    gl.bindAttribLocation(p, 1, 'b')
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p))
    const u = {}
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const f = gl.getActiveUniform(p, i)
      u[f.name.replace('[0]', '')] = { at: gl.getUniformLocation(p, f.name), type: f.type }
    }
    return { p, u }
  }
  function use(pr, values) {
    gl.useProgram(pr.p)
    let unit = 0
    for (const [k, v] of Object.entries(values)) {
      const f = pr.u[k]
      if (!f) continue
      if (f.type === gl.SAMPLER_2D) {
        gl.activeTexture(gl.TEXTURE0 + unit)
        gl.bindTexture(gl.TEXTURE_2D, v.tex || v)
        gl.uniform1i(f.at, unit++)
      } else if (f.type === gl.FLOAT) gl.uniform1f(f.at, v)
      else if (f.type === gl.FLOAT_VEC2) gl.uniform2fv(f.at, v)
      else if (f.type === gl.FLOAT_VEC3) gl.uniform3fv(f.at, v)
      else gl.uniform4fv(f.at, v)
    }
  }
  function target(w, h, fmt = gl.RGBA16F) {
    const tex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h)
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR)
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)
    const fb = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    gl.clearColor(0, 0, 0, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    return {
      tex,
      fb,
      w,
      h,
      free() {
        gl.deleteTexture(tex)
        gl.deleteFramebuffer(fb)
      },
    }
  }
  const pair = (w, h) => {
    const t = [target(w, h), target(w, h)]
    return {
      get now() {
        return t[0]
      },
      get next() {
        return t[1]
      },
      flip() {
        t.reverse()
      },
    }
  }
  const quad = gl.createVertexArray()
  function pass(pr, to, values) {
    gl.bindVertexArray(quad)
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.fb)
    gl.viewport(0, 0, to.w, to.h)
    use(pr, values)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  /* ========== THE FOG: a fluid, drawn as a lit layer ==========
   A frame: SOLID (known walls and live doors) > CURL > MOVE (advect the air, add forces) > DIV > PRESS x24 > PROJECT
   > MIST (transports density, swell, reveal lag) > transport (transports four sets of detail coordinates) at a fixed 30 Hz on a 640 x 540 grid,
   then RELIEF (height of the layer from what the flow transported) and SHADE (light, shadow, opacity) at up to 1600 x 900.
   The sight mask of the room stays the only judge of what may be read: the fluid shapes the fog, never the secret.
   mist: r density, g swell, b slow copy of sight.  veil: r seen now, g ever seen, both softened.  Units: inches, seconds. */
  const MIST = (() => {
    const GW = 640,
      GH = 540,
      DT = 1 / 30,
      LIFE = [2.8, 2.8, 1.7, 1.7],
      ITER = 24,
      NB = 12
    let P = null,
      F = null,
      left = 0,
      t = 0,
      ages,
      offs,
      seen = [],
      puffs = [],
      jets = []

    const shaders = () => {
      const N = `
const vec2 px=vec2(${1 / GW},${1 / GH}); const float DX=${(MW / GW).toFixed(5)}, DT=${DT.toFixed(6)};
vec2 grad(ivec2 i){uint h=uint(i.x)*374761393u+uint(i.y)*668265263u;h=(h^(h>>13))*1274126177u;h^=h>>16;float a=float(h&65535u)*9.58738e-5;return vec2(cos(a),sin(a));}
float gn(vec2 p){ivec2 i=ivec2(floor(p));vec2 f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(dot(grad(i),f),dot(grad(i+ivec2(1,0)),f-vec2(1,0)),u.x),mix(dot(grad(i+ivec2(0,1)),f-vec2(0,1)),dot(grad(i+ivec2(1,1)),f-1.),u.x),u.y);}
vec4 sharp(sampler2D s,vec2 u){vec2 z=vec2(textureSize(s,0)),p=u*z,c=floor(p-.5)+.5,f=p-c;      // Catmull-Rom, five taps: the flow does not smear what it transports
 vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,m=(c+w2/w)/z,a=(c-1.)/z,b=(c+2.)/z;
 vec4 r=texture(s,vec2(m.x,a.y))*w.x*w0.y+texture(s,vec2(a.x,m.y))*w0.x*w.y+texture(s,m)*w.x*w.y+texture(s,vec2(b.x,m.y))*w3.x*w.y+texture(s,vec2(m.x,b.y))*w.x*w3.y;
 r/=w.x*w0.y+w0.x*w.y+w.x*w.y+w3.x*w.y+w.x*w3.y;
 ivec2 i=ivec2(c-.5),h=textureSize(s,0)-1;vec4 A=texelFetch(s,clamp(i,ivec2(0),h),0),B=texelFetch(s,clamp(i+ivec2(1,0),ivec2(0),h),0),C=texelFetch(s,clamp(i+ivec2(0,1),ivec2(0),h),0),D=texelFetch(s,clamp(i+1,ivec2(0),h),0);
 return clamp(r,min(min(A,B),min(C,D)),max(max(A,B),max(C,D)));}                                    // held between its neighbours, so it stays stable for hours
`
      const X = HEAD + N
      return {
        // four tiling smokes, painted once: r soft billows, g wisps, b fine smoke, a another set of billows
        tile:
          HEAD +
          `
vec2 grad(ivec2 i,int n){i=((i%n)+n)%n;uint h=uint(i.x)*374761393u+uint(i.y)*668265263u+uint(n)*97u;h=(h^(h>>13))*1274126177u;h^=h>>16;float a=float(h&65535u)*9.58738e-5;return vec2(cos(a),sin(a));}
float gn(vec2 p,int n){ivec2 i=ivec2(floor(p));vec2 f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(dot(grad(i,n),f),dot(grad(i+ivec2(1,0),n),f-vec2(1,0)),u.x),mix(dot(grad(i+ivec2(0,1),n),f-vec2(0,1)),dot(grad(i+ivec2(1,1),n),f-1.),u.x),u.y);}
float f(vec2 p,int n,int k,float g){float s=0.,a=1.;for(int i=0;i<k;i++){s+=a*gn(p*float(n)+float(i)*.37,n);n*=2;a*=g;}return s;}
float r(vec2 p,int n,int k,float g){float s=0.,a=1.,w=0.;for(int i=0;i<k;i++){float v=1.-abs(gn(p*float(n)+float(i)*.37,n))*2.2;s+=a*v*v;w+=a;n*=2;a*=g;}return s/w;}
float wo(vec2 p,int n){p*=float(n);ivec2 i=ivec2(floor(p));vec2 f=fract(p);float d=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 e=vec2(x,y)+.5+.42*grad(i+ivec2(x,y),n)-f;d=min(d,dot(e,e));}return 1.-min(1.,sqrt(d)*1.08);}
float puffs(vec2 p,int n){return wo(p,n)*.56+wo(p+.13,n*2)*.27+wo(p+.29,n*4)*.17-.5;}       // round heads on round heads, like cloud
void main(){vec2 p=uv; vec2 w=vec2(f(p,3,4,.5),f(p+vec2(.31,.17),3,4,.5)),v=vec2(f(p+w*.11,5,4,.55),f(p+w*.11+vec2(.63,.29),5,4,.55));
 float a=f(p+w*.10+v*.05,4,6,.50),b=r(p+w*.13+v*.09,4,5,.52),c=f(p+v*.06,12,5,.6),d=f(p.yx+v*.10+w*.07,3,6,.52);
 o=vec4(.5+a*.34+puffs(p+w*.05+v*.02,5)*.62,b,.5+c*.34+puffs(p+v*.03,13)*.45,.5+d*.34+puffs(p.yx+v*.03+w*.03,7)*.62);}`,
        walls: HEAD + 'uniform sampler2D src; void main(){vec2 mask=texture(src,uv).rg;o=vec4(max(mask.x,mask.y));}',
        // a wall stops the fog once the figures know it; before that the bank rolls over it, so the flow never draws an unknown room
        solid:
          X +
          `uniform sampler2D walls,sight; uniform vec4 door[${L.doors}]; uniform vec4 turn[${Math.ceil(L.doors / 4)}];
void main(){vec2 p=uv*MAP;float known=smoothstep(.2,.6,texture(sight,uv).a),s=texture(walls,uv).r;vec2 v=vec2(0);
 for(int k=0;k<${L.doors};k++){vec2 f=door[k].zw-door[k].xy,w=p-door[k].xy;float d=length(w-f*clamp(dot(w,f)/dot(f,f),0.,1.));if(d<.13){s=1.;v=vec2(-w.y,w.x)*turn[k/4][k%4];}}
 o=vec4(s*step(.5,known),v,1);}`,
        veil:
          X +
          `uniform sampler2D src; uniform vec2 dir; uniform float raw;
vec2 get(vec2 u){vec4 s=texture(src,u);return raw>.5?max(s.rg,smoothstep(.15,.75,s.ba)):s.rg;}
void main(){vec2 s=vec2(0);float n=0.;for(int i=-6;i<=6;i++){float w=exp(-float(i*i)*.07);s+=get(uv+dir*float(i)/MAP)*w;n+=w;}o=vec4(s/n,0,1);}`,
        curl:
          X +
          `uniform sampler2D vel; void main(){vec2 e=vec2(px.x,0),f=vec2(0,px.y);
 o=vec4((texture(vel,uv+e).y-texture(vel,uv-e).y-texture(vel,uv+f).x+texture(vel,uv-f).x)/(2.*DX));}`,
        move:
          X +
          `uniform sampler2D vel,curl,solid,veil,mist; uniform float T; uniform vec4 body[4],puff[${NB}],kick[${NB}],jet[4],jdir[4];
float psi(vec2 p){return gn(p*.27+vec2(T*.021,-T*.013))*1.05+gn(p*.27+vec2(40.-T*.017,T*.019))*1.05+gn(p*.62+vec2(T*.034,7.+T*.027))*.32;}
void main(){vec4 s=texture(solid,uv); if(s.r>.5){o=vec4(s.yz,0,1);return;}
 vec2 p=uv*MAP,v=texture(vel,uv).xy; vec2 back=uv-v*DT/MAP; v=texture(vel,back).xy;
 v=mix(v,(texture(vel,back+vec2(px.x,0)).xy+texture(vel,back-vec2(px.x,0)).xy+texture(vel,back+vec2(0,px.y)).xy+texture(vel,back-vec2(0,px.y)).xy)*.25,.5);   // no ripple the size of a cell survives
 vec2 q=texture(veil,uv).rg;
 // slow convection: the bank turns over by itself, for ever, and calms down over the seen floor
 float e=.2; vec2 roll=vec2(psi(p+vec2(0,e))-psi(p-vec2(0,e)),psi(p-vec2(e,0))-psi(p+vec2(e,0)))/(2.*e);
 v+=(roll*mix(1.,.45,q.r)-v)*(1.-exp(-DT*.55));
 // vorticity confinement keeps the curls alive
 vec2 ex=vec2(px.x,0),ey=vec2(0,px.y); float w=texture(curl,uv).r;
 vec2 g=vec2(abs(texture(curl,uv+ex).r)-abs(texture(curl,uv-ex).r),abs(texture(curl,uv+ey).r)-abs(texture(curl,uv-ey).r)); g/=length(g)+.05;
 v+=vec2(g.y,-g.x)*clamp(w,-5.,5.)*DX*.9*DT;
 // a place that comes into sight pushes its fog out toward the dark
 vec2 k=vec2(texture(veil,uv+ex*3.).r-texture(veil,uv-ex*3.).r,texture(veil,uv+ey*3.).r-texture(veil,uv-ey*3.).r)/(6.*DX);
 float fresh=clamp(q.r-texture(mist,uv).b,0.,1.); v-=k*DT*(.55+fresh*5.);
 for(int i=0;i<4;i++){float d=length(p-body[i].xy);v=mix(v,body[i].zw,smoothstep(1.35,.5,d)*min(1.,length(body[i].zw)*2.)*.6);}
 for(int i=0;i<${NB};i++){vec2 r=p-puff[i].xy;float d=length(r)/max(puff[i].z,.01),m=exp(-pow(max(d-kick[i].w,0.)*2.2,2.))*smoothstep(0.,.35,d);vec2 n=r/(length(r)+.05);
  v+=(n*puff[i].w+vec2(-n.y,n.x)*kick[i].x)*m*DT;v*=1.-kick[i].y*exp(-d*d)*DT;}
 for(int i=0;i<4;i++){vec2 r=p-jet[i].xy,a=jdir[i].xy;float al=dot(r,a),ac=dot(r,vec2(-a.y,a.x));v+=a*jet[i].w*exp(-al*al*.7)*smoothstep(.95,.5,abs(ac))*DT;}
 float sp=length(v); v*=min(1.,9./max(sp,.001)); o=vec4(v,0,1);}`,
        div:
          X +
          `uniform sampler2D vel,solid,veil,mist; uniform float T; uniform vec4 puff[${NB}];
vec2 V(vec2 u){vec4 s=texture(solid,u);return s.r>.5?s.yz:texture(vel,u).xy;}
void main(){vec2 e=vec2(px.x,0),f=vec2(0,px.y),p=uv*MAP; float d=(V(uv+e).x-V(uv-e).x+V(uv+f).y-V(uv-f).y)/(2.*DX);
 vec2 q=texture(veil,uv).rg; float well=gn(p*.42+vec2(-T*.024,T*.017))+gn(p*.42+vec2(T*.020,90.-T*.022));
 d-=well*.55*(1.-q.r)+clamp(q.r-texture(mist,uv).b,0.,1.)*.9;   // fog wells up in places and sinks in others: seen from above, that is what rolling is
 o=vec4(d,0,0,1);}`,
        press:
          X +
          `uniform sampler2D prs,div,solid; uniform float keep;
float at(vec2 u,float c){return texture(solid,u).r>.5?c:texture(prs,u).r*keep;}
void main(){float c=texture(prs,uv).r*keep;vec2 e=vec2(px.x,0),f=vec2(0,px.y);
 o=vec4((at(uv+e,c)+at(uv-e,c)+at(uv+f,c)+at(uv-f,c)-texture(div,uv).r*DX*DX)*.25,0,0,1);}`,
        project:
          X +
          `uniform sampler2D prs,vel,solid;
void main(){vec4 me=texture(solid,uv);if(me.r>.5){o=vec4(me.yz,0,1);return;}
 vec2 e=vec2(px.x,0),f=vec2(0,px.y),v=texture(vel,uv).xy;float c=texture(prs,uv).r;vec4 a=texture(solid,uv+e),b=texture(solid,uv-e),t=texture(solid,uv+f),d=texture(solid,uv-f);
 v-=vec2((a.r>.5?c:texture(prs,uv+e).r)-(b.r>.5?c:texture(prs,uv-e).r),(t.r>.5?c:texture(prs,uv+f).r)-(d.r>.5?c:texture(prs,uv-f).r))/(2.*DX);
 if(a.r>.5)v.x=min(v.x,a.y);if(b.r>.5)v.x=max(v.x,b.y);if(t.r>.5)v.y=min(v.y,t.z);if(d.r>.5)v.y=max(v.y,d.z);
 o=vec4(clamp(v,-9.,9.),0,1);}`,
        mist:
          X +
          `uniform sampler2D mist,vel,veil,solid; uniform float T; uniform vec4 puff[${NB}],kick[${NB}];
void main(){vec2 p=uv*MAP,v=texture(vel,uv).xy,b=uv-v*DT/MAP; if(texture(solid,b).r>.5)b=uv;
 vec4 m=clamp(sharp(mist,b),0.,1.3); vec2 q=texture(veil,uv).rg;
 float never=smoothstep(.985,.80,q.g),now=smoothstep(.35,.70,q.r),lag=texture(mist,uv).b;
 // the fog seeps past the frontier by itself, round the stone and never through it
 float sum=0.,cnt=0.;for(int i=0;i<4;i++){vec2 u=uv+(i==0?vec2(3,0):i==1?vec2(-3,0):i==2?vec2(0,3):vec2(0,-3))*px;if(texture(solid,u).r<.5){sum+=texture(mist,u).r;cnt+=1.;}}
 if(cnt>0.)m.r+=(sum/cnt-m.r)*.62*(1.-never)*smoothstep(.0,.5,q.r);
 float tongue=smoothstep(-.10,.42,gn(p*.55+vec2(T*.03,-T*.02))+.5*gn(p*1.3-T*.03));
 float memory=(1.-never)*(1.-now),clear=(1.-never)*now;
 m.r+=never*(1.-m.r)*(1.-exp(-DT*1.5)); m.r+=memory*(.10+.34*tongue-m.r)*(1.-exp(-DT*.45)); m.r*=exp(-DT*clear*(.45+1.5*smoothstep(.3,.95,lag)));
 float well=gn(p*.42+vec2(-T*.024,T*.017))+gn(p*.42+vec2(T*.020,90.-T*.022));
 m.g+=(clamp(.5+well*1.15,0.,1.)-m.g)*(1.-exp(-DT*.22)); m.b=lag+(q.r-lag)*(1.-exp(-DT*1.1));
 for(int i=0;i<${NB};i++){float d=length(p-puff[i].xy)/max(puff[i].z,.01);m.rg*=1.-min(1.,kick[i].z*exp(-d*d*1.4)*DT);}
 o=vec4(clamp(m.rgb,0.,1.),1);}`,
        transport:
          `#version 300 es
precision highp float; precision highp sampler2D; in vec2 uv; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; const vec2 MAP=vec2(${MW}.,${MH}.);
` +
          N.replace(/vec2 grad[\s\S]*?(?=vec4 sharp)/, '') +
          `uniform sampler2D c0,c1,vel,solid; uniform vec4 keep;
void main(){vec2 v=texture(vel,uv).xy,b=uv-v*DT/MAP;if(texture(solid,b).r>.5)b=uv;vec4 k=v.xyxy*DT;
 o0=(sharp(c0,b)+k)*keep.xxyy;o1=(sharp(c1,b)+k)*keep.zzww;}`,
        // the height of the layer: big swells, billows and fine smoke, all read through the transported coordinates
        relief:
          X.replace('out vec4 o;', 'layout(location=0) out vec4 o; layout(location=1) out float o1;') +
          `uniform sampler2D c0,c1,vel,mist,tile; uniform float late; uniform vec4 w; uniform vec4 off[2];
vec4 round4(sampler2D s,vec2 u){vec2 z=vec2(textureSize(s,0)),p=u*z-.5,i=floor(p),f=p-i,g=1.-f;      // B-spline, four taps: no cell of the grid shows
 vec2 w0=g*g*g/6.,w1=2./3.-f*f*(1.-.5*f),w3=f*f*f/6.,w2=1.-w0-w1-w3,s0=w0+w1,s1=w2+w3,a=(i-.5+w1/s0)/z,b=(i+1.5+w3/s1)/z;
 return (texture(s,vec2(a.x,a.y))*s0.x+texture(s,vec2(b.x,a.y))*s1.x)*s0.y+(texture(s,vec2(a.x,b.y))*s0.x+texture(s,b)*s1.x)*s1.y;}
const mat2 A=mat2(.80,.60,-.60,.80),B=mat2(.28,-.96,.96,.28);
void main(){vec2 p=uv*MAP,v=texture(vel,uv).xy*late,u=uv-v/MAP;vec4 a=p.xyxy-round4(c0,u)-v.xyxy+off[0],b=p.xyxy-round4(c1,u)-v.xyxy+off[1];
 vec4 n=vec4(0);
 for(int i=0;i<2;i++){vec2 q=i==0?a.xy:a.zw,f=i==0?b.xy:b.zw;                       // large shapes ride the flow for seven seconds, fine smoke for three: eddies that small do not live longer
  vec4 t1=texture(tile,q/11.),t2=texture(tile,A*q/5.3),t3=texture(tile,f/4.3),t4=texture(tile,B*f/2.3);
  float big=texture(tile,q/11.,3.5).r*.72+texture(tile,A*q/5.3,3.).r*.28;
  float c1=max(t2.g*1.15+(t1.b-.5)*.35-.30,0.),c2=max(t3.g*1.15-.30,0.);
  n+=w[i]*vec4(big-.5,(t2.g-.42)*.22,(t1.r-.5)*.62+(t2.a-.5)*.46,c1*c1*c1*.45)+w[i+2]*vec4(0.,(t3.g-.42)*.18+(t4.g-.42)*.10,(t3.a-.5)*.40+(t4.r-.5)*.26+(t4.b-.5)*.16,c2*c2*c2*.45);}
 vec4 m=texture(mist,u);
 o=vec4(clamp(m.g*.42+n.r*1.6+.30,0.,1.6),n.gb,m.r);o1=n.a;}`,
        light:
          X +
          `uniform sampler2D src,sight; void main(){vec4 s=texture(sight,uv);o=vec4(min(texture(src,uv).rgb,vec3(2.))*smoothstep(.35,1.,s.r)*(1.-smoothstep(.02,.3,s.b)),1);}`,
        shade: `#version 300 es
precision highp float; precision highp sampler2D; in vec2 uv; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; const vec2 MAP=vec2(${MW}.,${MH}.);
uniform sampler2D relief,crest,veil,near,far; uniform vec4 mini[4];
const vec2 SUN=vec2(-.62,.785);
void main(){vec2 p=uv*MAP;vec4 r=texture(relief,uv);float h=r.x,wisp=r.y,puff=r.z;
 // self shadow: walk toward the silver light and see how much fog stands in the way
 float dark=0.,s=.07;for(int i=0;i<7;i++){vec4 k=texture(relief,uv+SUN*s/MAP);dark+=max(0.,k.x+k.z*.30-h-puff*.30-s*.30);s*=1.6;}
 float sun=exp(-dark*2.4);
 vec2 e=vec2(.16,0),g=vec2(texture(relief,uv+e/MAP).x-texture(relief,uv-e/MAP).x,texture(relief,uv+e.yx/MAP).x-texture(relief,uv-e.yx/MAP).x)/.32;
 float lamb=clamp(.55+dot(-g,SUN)*.8,.05,1.6);
 float thick=clamp(h*.8+.10+puff*1.5+wisp*.35,0.,1.5),body=smoothstep(.05,1.10,thick);
 float lace=clamp(wisp*2.2+puff*2.3+.06,0.,1.),line=texture(crest,uv).r*(.25+3.*body*(1.-body));lace=lace*lace*.9+line*1.15;
 vec3 c=vec3(.0044,.0055,.0135)+vec3(.0125,.0160,.0345)*pow(body,1.5)*(.40+sun*lamb*.95);
 c+=vec3(.017,.021,.042)*lace*(.20+body)*sun*lamb;                    // wisps catch the light on the crests
 // colour from the visible room only, on the faces turned toward it
 vec3 a=texture(near,uv).rgb,b=texture(far,uv).rgb;a=mix(vec3(dot(a,vec3(.4,.4,.2))),a,.85);b=mix(vec3(dot(b,vec3(.4,.4,.2))),b,.85);vec2 q=vec2(.55,0);const vec3 Y=vec3(.33);
 vec2 to=vec2(dot(texture(far,uv+q/MAP).rgb-texture(far,uv-q/MAP).rgb,Y),dot(texture(far,uv+q.yx/MAP).rgb-texture(far,uv-q.yx/MAP).rgb,Y));to/=length(to)+.004;
 float face=clamp(.55+dot(-g,to)*.9,.06,1.9);
 c+=(a*.60+b*.80)*vec3(1.18,1.0,.62)*(.05+.50*body*body+3.2*lace)*face*mix(.55,1.,sun);
 // opacity over the floor in sight: the transported density, torn by the transported detail
 float d=r.w,n=clamp((h-.52)*.95+puff*1.9+wisp*.7,-.6,.6),x=d+n*4.6*d*(1.-d);float op=smoothstep(.10,.80,x);
 vec2 v=texture(veil,uv).rg;op=max(op,smoothstep(.97,.60,v.g-n*.22));op*=mix(1.,.72,smoothstep(.90,1.,v.r));
 float clear=1.;for(int i=0;i<4;i++)clear=min(clear,smoothstep(1.02,1.45,length(p-mini[i].xy)));
 o0=vec4(c,op*mix(1.,clear,smoothstep(.5,.7,v.r))); float wide=0.;for(int i=0;i<8;i++){float a=float(i)*2.3999;wide+=texture(veil,uv+(.18+.11*float(i))*vec2(cos(a),sin(a))/MAP).r*.125;}
 o1=vec4(smoothstep(.40,.98,wide+n*1.9*smoothstep(0.,.35,wide)*(1.-smoothstep(.8,1.,wide))),clamp(.5+n,0.,1.),0,1);}`,
      }
    }
    // The room calls this in PICTURE: c is the lit room, back comes the room under its fog
    const PICTURE = ''
    /* ---------- plumbing ---------- */
    const two = (a, b) => {
      const fb = gl.createFramebuffer()
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
      ;[a, b].forEach((x, i) =>
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x.tex, 0),
      )
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1])
      return { fb, w: a.w, h: a.h, a, b }
    }
    const twins = (w, h, fmt) => two(target(w, h, fmt), target(w, h, fmt))
    function wipe(to, r, g, b) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.fb)
      gl.clearColor(r, g, b, 1)
      gl.clear(gl.COLOR_BUFFER_BIT)
    }
    function init() {
      P = Object.fromEntries(Object.entries(shaders()).map(([k, s]) => [k, program(VERT, s)]))
      const wide = gl.getExtension('OES_texture_float_linear') ? gl.RGBA32F : gl.RGBA16F,
        c = [twins(GW, GH, wide), twins(GW, GH, wide)]
      F = {
        vel: pair(GW, GH),
        prs: pair(GW, GH),
        mist: pair(GW, GH),
        coords: {
          get now() {
            return c[0]
          },
          get next() {
            return c[1]
          },
          flip() {
            c.reverse()
          },
        },
        curl: target(GW, GH),
        div: target(GW, GH),
        solid: target(GW, GH),
        walls: target(GW, GH),
        v0: target(GW, GH),
        veil: target(GW, GH),
        l0: target(480, 405),
        l1: target(480, 405),
        near: target(480, 405),
        far: target(240, 203),
        f1: target(240, 203),
        relief: twins(1280, 1080),
        out: twins(1280, 1080),
      }
      pass(P.walls, F.walls, { src: L.structure })
      const n = 1024,
        tex = gl.createTexture(),
        fb = gl.createFramebuffer()
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texStorage2D(gl.TEXTURE_2D, 11, gl.RGBA16F, n, n)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
      pass(P.tile, { fb, w: n, h: n }, {})
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.generateMipmap(gl.TEXTURE_2D)
      F.tile = { tex }
    }
    function reset() {
      for (const k of ['vel', 'prs']) {
        wipe(F[k].now, 0, 0, 0)
        wipe(F[k].next, 0, 0, 0)
      }
      wipe(F.mist.now, 1, 0.5, 0)
      wipe(F.coords.now, 0, 0, 0)
      wipe(F.coords.next, 0, 0, 0)
      ages = [0, 0.5, 0.25, 0.75]
      offs = ages.map(() => [Math.random() * 60, Math.random() * 60])
      seen = []
      puffs = []
      jets = []
      left = 0
      t = Math.random() * 400
    }

    /* ---------- what stirs it ---------- */
    // p: speed outward (inches a second, a second), spin, calm, burn (share of the fog lost a second), hold (radius of the full push)
    const puff = (x, y, r, life, p) => {
      puffs.push({ x, y, r, born: S.t, life, push: 0, spin: 0, calm: 0, burn: 0, hold: 0.5, grow: 0, ...p })
      if (puffs.length > 48) puffs.shift()
    }
    const STIR = {
      fireball(a, b) {
        const time = Math.max(0.25, Math.hypot(b.x - a.x, b.y - a.y) / 17)
        for (let i = 0; i < 6; i++)
          after((time * i) / 6, () =>
            puff(a.x + ((b.x - a.x) * i) / 6, a.y + ((b.y - a.y) * i) / 6, 0.7, 0.15, { push: 9, burn: 2 }),
          )
        after(time, () => {
          puff(b.x, b.y, 1.0, 0.42, { push: 62, burn: 6, grow: 5.5 })
          puff(b.x, b.y, 1.8, 2.4, { push: -1.6, burn: 0.7 })
        })
      },
      lightning(a, b) {
        for (let k = 0; k < 5; k++)
          after(k * 0.085 + (k > 2 ? 0.09 : 0), () => {
            puff(b.x, b.y, 0.8, 0.08, { push: 60, burn: 4 })
            const j = Math.random()
            puff(a.x + (b.x - a.x) * j, a.y + (b.y - a.y) * j, 0.6, 0.08, {
              push: 26,
              spin: (Math.random() - 0.5) * 60,
            })
          })
      },
      frost(a, b) {
        puff(b.x, b.y, 0.8, 0.9, { push: 5, grow: 2 })
        after(0.5, () => puff(b.x, b.y, 2.6, 4, { calm: 2.2, burn: 0.55 }))
      },
      starfall(a, b) {
        puff(b.x, b.y, 2.2, 4.2, { spin: 2.6, burn: 0.25 })
        for (let k = 0; k < 13; k++)
          after(0.55 + k * 0.2, () => {
            const q = Math.random() * 6.283,
              r = 1.9 * Math.sqrt(Math.random())
            puff(b.x + Math.cos(q) * r, b.y + Math.sin(q) * r, 0.6, 0.1, { push: 34, burn: 3 })
          })
      },
    }
    // each pair of phases fades one into the other; the contrast stays the same all the way through
    const weights = () => {
      const w = ages.map((a) => Math.sin(Math.PI * a) ** 2),
        k = (i) => Math.hypot(w[i], w[i + 1])
      return [w[0] / k(0), w[1] / k(0), w[2] / k(2), w[3] / k(2)]
    }
    function tick(common) {
      t += DT
      // figures and doors move the air by how far they went since the last tick
      const body = S.minis.flatMap((m, i) => {
        const o = seen[i] || [m.x, m.y]
        let vx = (m.x - o[0]) / DT,
          vy = (m.y - o[1]) / DT
        const s = Math.hypot(vx, vy),
          k = s > 40 ? 0 : Math.min(1, 4.5 / (s || 1))
        seen[i] = [m.x, m.y]
        return [m.x, m.y, vx * k, vy * k]
      })
      const turn = S.doors.map((d, i) => {
        const o = seen[4 + i] ?? d.a,
          w = ((d.a - o) * Math.PI) / 180 / DT
        seen[4 + i] = d.a
        if (w && !jets.some((j) => j.i === i) && d.to === d.open) {
          const a = (d.closed * Math.PI) / 180,
            x = d.hinge[0] + 0.85 * Math.cos(a),
            y = d.hinge[1] + 0.85 * Math.sin(a),
            nx = -Math.sin(a),
            ny = Math.cos(a)
          const near = S.minis.reduce((q, m) => (Math.hypot(m.x - x, m.y - y) < Math.hypot(q.x - x, q.y - y) ? m : q)),
            side = Math.sign((near.x - x) * nx + (near.y - y) * ny) || 1
          jets.push({ i, x, y, nx: nx * side, ny: ny * side, born: S.t, life: 1.7 })
        }
        return Math.max(-2, Math.min(2, w))
      })
      jets = jets.filter((j) => S.t - j.born < j.life)
      puffs = puffs.filter((p) => S.t - p.born < p.life)
      const jet = new Float32Array(16),
        jdir = new Float32Array(16),
        pu = new Float32Array(NB * 4),
        ki = new Float32Array(NB * 4)
      jets.slice(0, 4).forEach((j, i) => {
        jet.set([j.x, j.y, 1, 4.2 * (1 - (S.t - j.born) / j.life)], i * 4)
        jdir.set([j.nx, j.ny, 0, 0], i * 4)
      })
      puffs.slice(-NB).forEach((p, i) => {
        const a = S.t - p.born,
          k = 1 - a / p.life
        pu.set([p.x, p.y, p.r + p.grow * a, p.push * k], i * 4)
        ki.set([p.spin * k, p.calm * k, p.burn * k, p.hold], i * 4)
      })
      while (turn.length % 4) turn.push(0)
      const all = { ...common, T: t, puff: pu, kick: ki, turn, solid: F.solid, veil: F.veil }
      pass(P.solid, F.solid, { ...all, walls: F.walls })
      pass(P.curl, F.curl, { vel: F.vel.now })
      pass(P.move, F.vel.next, { ...all, vel: F.vel.now, curl: F.curl, mist: F.mist.now, body, jet, jdir })
      F.vel.flip()
      pass(P.div, F.div, { ...all, vel: F.vel.now, mist: F.mist.now })
      for (let i = 0; i < ITER; i++) {
        pass(P.press, F.prs.next, { prs: F.prs.now, div: F.div, solid: F.solid, keep: i ? 1 : 0.96 })
        F.prs.flip()
      }
      pass(P.project, F.vel.next, { prs: F.prs.now, vel: F.vel.now, solid: F.solid })
      F.vel.flip()
      pass(P.mist, F.mist.next, { ...all, vel: F.vel.now, mist: F.mist.now })
      F.mist.flip()
      const keep = [1, 1, 1, 1]
      ages = ages.map((a, i) => {
        a += DT / LIFE[i]
        if (a >= 1) {
          a -= 1
          keep[i] = 0
          offs[i] = [Math.random() * 60, Math.random() * 60]
        }
        return a
      })
      pass(P.transport, F.coords.next, { c0: F.coords.now.a, c1: F.coords.now.b, vel: F.vel.now, solid: F.solid, keep })
      F.coords.flip()
    }
    /* ---------- one frame, called by draw() when the fog is on ---------- */
    function frame(dt, { door, sight, scene, forget }) {
      if (!P) {
        init()
        forget = true
      }
      if (forget) reset()
      pass(P.veil, F.v0, { src: sight, dir: [0.062, 0], raw: 1 })
      pass(P.veil, F.veil, { src: F.v0, dir: [0, 0.062], raw: 0 })
      if (forget) for (let i = 0; i < 6; i++) tick({ door, sight })
      left = Math.min(left + dt, 0.17)
      while (left >= DT) {
        left -= DT
        tick({ door, sight })
      }
      // the light it catches comes only from the floor in sight: never from the top of a wall, which a hidden torch lights from behind
      pass(P.light, F.l0, { src: scene, sight })
      const blur = (a, b, to, k) => {
        pass(Q.blur, b, { src: a, px: [k / b.w, 0] })
        pass(Q.blur, to, { src: b, px: [0, k / b.h] })
      }
      blur(F.l0, F.l1, F.near, 1.6)
      blur(F.near, F.l1, F.l0, 2.6)
      pass(Q.blur, F.f1, { src: F.l0, px: [2 / 240, 0] })
      pass(Q.blur, F.far, { src: F.f1, px: [0, 2 / 203] })
      blur(F.far, F.f1, F.far, 3)
      pass(P.relief, F.relief, {
        c0: F.coords.now.a,
        c1: F.coords.now.b,
        vel: F.vel.now,
        mist: F.mist.now,
        tile: F.tile,
        late: left,
        w: weights(),
        off: offs.flat(),
      })
      pass(P.shade, F.out, {
        relief: F.relief.a,
        crest: F.relief.b,
        veil: F.veil,
        near: F.near,
        far: F.far,
        mini: S.minis.flatMap((m) => [m.x, m.y, 0, 0]),
      })
      return { fog: F.out.a, fogEdge: F.out.b, door, mini: S.minis.flatMap((m) => [m.x, m.y, 0, 0]) }
    }
    let Q = null
    return {
      PICTURE,
      frame,
      stir: (name, a, b) => {
        if (S.fog) STIR[name]?.(a, b)
      },
      use: (programs) => {
        Q = programs
      },
      get fields() {
        return F
      },
    }
  })()
  /* ========== end of the fog ========== */

  return { MIST, HEAD, VERT, DOWN, BLUR, use, program, target, pair, pass, quad }
}
