import * as T from 'three'
// Hammered copper, engraved trim and a cut stone embedded in each moving leaf.
export function gateMaterial(u) {
  return new T.ShaderMaterial({
    uniforms: { gateOpen: { value: 0 }, rng: u.rng, seconds: u.t },
    vertexColors: true,
    vertexShader: `uniform float gateOpen;
    varying vec3 tint,P,N;varying float opened;
    void main(){
      P=position; tint=color.rgb;N=normalize(mat3(modelMatrix)*normal);
      opened=gateOpen;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }
   `,
    fragmentShader: `
   uniform sampler2D rng;uniform float seconds;
   varying vec3 tint,P,N;varying float opened;
   float grit(vec2 p){return texture2D(rng,p/256.).r;}
   void main(){
     vec2 q=P.xz+vec2(.035,.49)*P.y;
     float grain=grit(q*107.),fine=grit(q*41.1);
     float stain=.62*grit(q*11.9)+.38*grit(q*6.77);
     vec3 mat=tint;
     float warm=step(mat.g*1.38,mat.r);
     float cap=smoothstep(.915,1.035,P.y);
     float gold=step(.16,tint.g)*warm;
     vec3 n=normalize(N+.29*vec3(stain-.43,.12,grain-.5));
     float shine=.5+.5*cos(P.x*15.+P.z*4.+sin(P.x*6.7)+.6);
     float key=max(0.,dot(n,normalize(vec3(-.54,.84,-.32))));
     vec3 c=mat*(.48+key*.65)*(.30+grain*.6+fine*.36+stain*.38);
     c*=mix(.6,1.34,shine);
     c+=vec3(1.,.88,.68)*(.035+.25*gold)*pow(key,13.)*pow(fine,2.);
     c=mix(c,c*vec3(.42,.94,.96)+vec3(.018,.032,.021),smoothstep(.59,.87,stain)*warm);
     if(cap>.4){
       float line=abs(P.z);
       float inc=abs(fract(.5+P.x*9.)-.5);
       float border=(1.-smoothstep(.005,.018,abs(line-.083)));
       if(P.y<1.012)c+=vec3(.245,.126,.052)*border*smoothstep(.15,.28,inc);
       float fromEnd=min(abs(P.x),abs(P.x-1.65));
       float ring=length(vec2(fromEnd,P.z));
       float mask=smoothstep(.064,.071,ring)*(1.-smoothstep(.075,.09,ring));
       c+=vec3(.49,.29,.129)*mask;
       float rim=length(vec2(P.x-.835,P.z));
       if(P.y>1.077&&rim<.15){
         vec3 hue=mix(vec3(1.,.43,.058),vec3(.068,.94,.63),smoothstep(.2,.92,opened));
         float glow=.7+.18*sin(seconds*1.7)+.74*key;
         c=hue*(.31+glow*exp(-rim*11.))*(.5+key*1.35);
         c+=vec3(.88,.88,.67)*exp(-rim*32.);
       }
     }
     gl_FragColor=vec4(c*(.75+.4*cap),1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
   }`,
  })
}
