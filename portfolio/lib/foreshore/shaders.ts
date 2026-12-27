// Shader source shared by the foreshore scene.

import * as THREE from "three";

export const WIND = /* glsl */ `
uniform float uT,uWind;
float gust(vec2 p){
  float a=sin(dot(p,vec2(.33,.21))-uT*1.05+1.6*sin(dot(p,vec2(-.17,.4))+uT*.33));
  float b=sin(dot(p,vec2(.9,-.55))-uT*1.9);
  return smoothstep(-.7,1.3,a+b*.35);
}
vec3 blow(vec2 p,float r){
  float g=gust(p);
  return uWind*vec3(.85,0.,.42)*(g*.62+.10*sin(uT*3.1+r*6.3+p.x)*(.4+g)+.05*sin(uT*7.3+r*31.));
}`;

export const NOISE = /* glsl */ `
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);
}`;

export const OUTPUT = `
#include <tonemapping_fragment>
#include <colorspace_fragment>`;

// Metres covered by the wide and the close-up soft shadow maps.
export const SHADE_WIDE = 64;
export const SHADE_NEAR = 22;

// Wind is worked out in world space, then turned back into each plant's space.
export const sway = (amount: number, top: number) => /* glsl */ `
  mat3 im_=mat3(instanceMatrix);vec3 o_=instanceMatrix[3].xyz;
  float sc_=dot(im_[0],im_[0]),k_=clamp(position.y/${top.toFixed(2)},0.,1.);
  transformed+=(blow(o_.xz+(im_*position).xz*.35,fract(o_.x*3.7)+position.x*.05)*${amount.toFixed(3)}*k_*k_)*im_/sc_;`;

// Treats foliage as one rounded mass, so it shades softly instead of per leaf.
export const roundNormals = (centreY: number, squash: number) => /* glsl */ `
  vec3 c_=(position-vec3(0.,${centreY.toFixed(2)},0.))*vec3(1.,${squash.toFixed(2)},1.);
  vSoft=normalize(mat3(instanceMatrix)*normalize(c_)+vec3(0.,.35,0.)*length(instanceMatrix[0]));`;

/** Reads the baked soft shadow at a ground position, blending both maps. */
export const SOFT_SHADOW = /* glsl */ `
uniform sampler2D uShade,uShadeN;uniform vec2 uSlope;
float softShadow(vec3 p){
  vec2 q=p.xz-uSlope*p.y;
  vec2 nearUv=vec2(q.x/${SHADE_NEAR}.+.5,.5-(q.y+1.)/${SHADE_NEAR}.);
  vec2 wideUv=vec2(q.x/${SHADE_WIDE}.+.5,.5-q.y/${SHADE_WIDE}.);
  float s=texture2D(uShade,wideUv).r,d=length(q-vec2(0.,-1.));
  if(d<10.5)s=mix(texture2D(uShadeN,nearUv).r,s,smoothstep(8.5,10.5,d));
  return s;
}`;

export type SkyUniforms = {
  sunD: { value: THREE.Vector3 };
  lo: { value: THREE.Color };
  hi: { value: THREE.Color };
  sc: { value: THREE.Color };
  uT: { value: number };
};

export const skyMaterial = (uniforms: SkyUniforms) =>
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 d;
      void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: /* glsl */ `
      varying vec3 d;uniform vec3 sunD,lo,hi,sc;uniform float uT;
      ${NOISE}
      void main(){
        vec3 v=normalize(d);float h=max(v.y,0.),s=max(dot(v,sunD),0.);
        vec3 c=mix(lo,hi,pow(smoothstep(0.,.7,h),.5));
        vec2 p=v.xz/(h+.12)*vec2(.9,2.1)+uT*.006;
        float cl=n2(p)*.55+n2(p*2.3)*.3+n2(p*5.1)*.15;
        c=mix(c,mix(vec3(.62),sc,.45)*(.65+.8*s*s),smoothstep(.52,.85,cl)*smoothstep(.02,.2,h)*.55);
        c+=sc*(pow(s,5.)*.26+pow(s,40.)*.45+smoothstep(.9994,.9998,s)*8.);
        gl_FragColor=vec4(c,1.);${OUTPUT}
      }`,
  });

export const seaMaterial = (uniforms: SkyUniforms) =>
  new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 w;
      void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: /* glsl */ `
      varying vec3 w;uniform vec3 sunD,lo,hi,sc;uniform float uT;
      ${NOISE}
      void main(){
        vec3 v=normalize(w-cameraPosition);float D=length(w-cameraPosition),k=1./(1.+D*.012);
        vec2 p=w.xz;
        float a=n2(p*vec2(.55,1.5)+uT*vec2(.2,.5)),b=n2(p*vec2(1.7,4.)-uT*vec2(.3,.7)),e=n2(p*vec2(.12,.5)+uT*.12);
        vec3 n=normalize(vec3((a-.5)*.22+(b-.5)*.16,1.,((a-.5)*.4+(b-.5)*.3+(e-.5)*.2)*mix(.5,1.,k)));
        vec3 r=reflect(v,n);r.y=abs(r.y);
        float f=.04+.96*pow(1.-max(dot(-v,n),0.),5.);
        vec3 deep=mix(vec3(.10,.30,.30),vec3(.015,.10,.15),smoothstep(-15.,-34.,w.z));
        vec3 c=mix(deep*(.5+.6*lo),mix(lo,hi,smoothstep(0.,.5,r.y)),clamp(f,0.,.75));
        c+=sc*pow(max(dot(r,sunD),0.),180.)*3.;
        float t=w.z+13.9+sin(w.x*.35+uT*.3)*.35+sin(w.x*.9)*.15,sw=.55*sin(uT*.55);
        float foam=smoothstep(.5,.1,abs(t+.2-sw))+.7*smoothstep(.3,.0,abs(t+2.6-sw*.6))*step(.4,n2(p*vec2(.4,1.)));
        c=mix(c,vec3(.85,.88,.86)*(.35+.6*lo),clamp(foam,0.,1.)*(.45+.55*n2(p*7.+uT*.3)));
        c=mix(c,lo,smoothstep(40.,150.,D)*.75);
        gl_FragColor=vec4(c,1.);${OUTPUT}
      }`,
  });

/** Shallow tidal water. aDepth is the water depth at each vertex. */
export const creekMaterial = (uniforms: Record<string, THREE.IUniform>) =>
  new THREE.ShaderMaterial({
    transparent: true,
    uniforms,
    vertexShader: /* glsl */ `
      attribute float aDepth;varying vec3 w;varying float vDepth;
      void main(){vDepth=aDepth;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: /* glsl */ `
      varying vec3 w;varying float vDepth;
      uniform vec3 sunD,lo,hi,sc;uniform float uT,uPlan;
      ${NOISE}
      ${SOFT_SHADOW}
      void main(){
        vec3 v=normalize(w-cameraPosition);vec2 p=w.xz;
        float a=n2(p*vec2(1.6,3.4)+uT*vec2(.35,.12)),b=n2(p*vec2(5.,8.)-uT*vec2(.5,.2));
        vec3 n=normalize(vec3((a-.5)*.10+(b-.5)*.07,1.,(a-.5)*.14+(b-.5)*.08));
        vec3 r=reflect(v,n);r.y=abs(r.y);
        float f=.04+.96*pow(1.-max(dot(-v,n),0.),5.);
        // Silty today, clearer once the banks are planted.
        vec3 bed=mix(vec3(.17,.12,.065),vec3(.045,.085,.07),uPlan);
        float shade=1.-.55*softShadow(w);
        vec3 c=bed*(.45+.6*lo)*shade;
        c=mix(c,mix(lo,hi,smoothstep(0.,.5,r.y)),clamp(f*1.2,0.,.8)*mix(1.,shade,.6));
        c+=sc*pow(max(dot(r,sunD),0.),220.)*2.*shade;
        float edge=smoothstep(0.,.10,vDepth);
        gl_FragColor=vec4(c,edge*mix(.80,.94,smoothstep(.1,.5,vDepth)));${OUTPUT}
      }`,
  });
