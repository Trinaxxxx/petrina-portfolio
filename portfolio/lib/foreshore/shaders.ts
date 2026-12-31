// Shader source shared by the foreshore scene.

import * as THREE from "three";
import { OVERLAY } from "./analysis";
import { FOCUS } from "./focus";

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

// Wind is worked out in world space, then turned back into each plant's space.
export const sway = (amount: number, top: number) => /* glsl */ `
  mat3 im_=mat3(instanceMatrix);vec3 o_=instanceMatrix[3].xyz;
  float sc_=dot(im_[0],im_[0]),k_=clamp(position.y/${top.toFixed(2)},0.,1.);
  transformed+=(blow(o_.xz+(im_*position).xz*.35,fract(o_.x*3.7)+position.x*.05)*${amount.toFixed(3)}*k_*k_)*im_/sc_;`;

// Treats foliage as one rounded mass, so it shades softly instead of per leaf.
export const roundNormals = (centreY: number, squash: number) => /* glsl */ `
  vec3 c_=(position-vec3(0.,${centreY.toFixed(2)},0.))*vec3(1.,${squash.toFixed(2)},1.);
  vSoft=normalize(mat3(instanceMatrix)*normalize(c_)+vec3(0.,.35,0.)*length(instanceMatrix[0]));`;

export type SkyUniforms = {
  sunD: { value: THREE.Vector3 };
  lo: { value: THREE.Color };
  hi: { value: THREE.Color };
  sc: { value: THREE.Color };
  uT: { value: number };
  /** 0 is evening cloud, 1 is a bright midday sky. */
  uDay: { value: number };
};

/** Overcast evening sky: long banks of cloud, lit pink from below near the sun. */
export const skyMaterial = (uniforms: SkyUniforms) =>
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 d;
      void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: /* glsl */ `
      varying vec3 d;uniform vec3 sunD,lo,hi,sc;uniform float uT,uDay;
      ${NOISE}
      float cloud(vec2 p){return n2(p)*.5+n2(p*2.1+7.)*.27+n2(p*4.3)*.15+n2(p*9.1)*.08;}
      void main(){
        vec3 v=normalize(d);float h=max(v.y,0.);
        vec3 c=mix(lo,hi,smoothstep(0.,.42,h));
        vec2 p=v.xz/(h+.16)*vec2(.42,1.25)+vec2(uT*.006,0.);
        float a=cloud(p),b=cloud(p+vec2(.12,.3));
        float cover=smoothstep(.30,.60,a)*smoothstep(.01,.13,h);
        float lit=clamp((b-a)*3.2+.5,0.,1.);
        vec3 shade=mix(mix(vec3(.235,.225,.33),vec3(.50,.56,.66),uDay),mix(vec3(.98,.70,.66),vec3(1.05,1.03,1.),uDay),lit*lit);
        c=mix(c,shade,cover*mix(.9,.6,uDay));
        gl_FragColor=vec4(c,1.);${OUTPUT}
      }`,
  });

/**
 * Open sea and surf in one mesh. aDepth is the water depth at each vertex. The
 * bed falls away evenly, so depth also says how far a wave is from the shore.
 */
export const seaMaterial = (uniforms: SkyUniforms & Record<string, THREE.IUniform>) =>
  new THREE.ShaderMaterial({
    transparent: true,
    uniforms,
    vertexShader: /* glsl */ `
      attribute float aDepth;varying vec3 w;varying float vDepth;uniform float uT;
      void main(){
        vDepth=aDepth;w=(modelMatrix*vec4(position,1.)).xyz;
        float q=aDepth*14.3;
        w.y+=.28*smoothstep(.3,1.6,aDepth)*sin(q*.36+uT*.5+sin(w.x*.07)*1.4);
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 w;varying float vDepth;uniform vec3 sunD,lo,hi,sc;uniform float uT;
      ${NOISE}
      ${FOCUS}
      ${OVERLAY}
      void main(){
        vec3 v=normalize(w-cameraPosition);float D=length(w-cameraPosition),k=1./(1.+D*.02);
        vec2 p=w.xz;
        float a=n2(p*vec2(.28,.75)+uT*vec2(.12,.3)),b=n2(p*vec2(1.1,2.6)-uT*vec2(.2,.5)),e=n2(p*vec2(.05,.16)+uT*.05);
        vec3 n=normalize(vec3((a-.5)*.16+(b-.5)*.12*k,1.,(a-.5)*.3+(b-.5)*.22*k+(e-.5)*.14));
        vec3 r=reflect(v,n);r.y=abs(r.y);
        float f=.03+.97*pow(1.-max(dot(-v,n),0.),5.);
        vec3 body=mix(vec3(.17,.27,.26),vec3(.035,.085,.115),smoothstep(.4,3.6,vDepth));
        // From above there is less sky to reflect, so the water shows its own colour.
        body=mix(body,mix(vec3(.13,.36,.34),vec3(.02,.13,.19),smoothstep(.4,4.4,vDepth)),uFocus);
        vec3 c=mix(body,mix(lo,hi,smoothstep(0.,.4,r.y)),clamp(f,0.,.62));
        c*=.9+.2*e;

        // Surf. q is roughly the distance out from the waterline in metres.
        float q=vDepth*14.3+(n2(p*.07)-.5)*13.+(n2(p*.24+3.)-.5)*4.;
        float run=(q*.42+uT*.5)/6.2832,x=fract(run),id=floor(run);
        float lace=.45+.55*n2(p*vec2(1.5,1.5)+uT*.12)*(.6+.8*n2(p*4.3));
        float gaps=smoothstep(.22,.55,n2(vec2(p.x*.09+id*3.7,p.y*.09)));
        float breaker=smoothstep(0.,.07,x)*pow(1.-x,1.6)*gaps*smoothstep(58.,20.,q);
        float wash=smoothstep(30.,3.,q)*(.42+.5*n2(p*.35-uT*.08))*mix(1.,.3,uFocus);
        float edge=smoothstep(.09,.0,abs(vDepth-.05-.035*sin(uT*.5+p.x*.2)));
        float foam=clamp(max(breaker*1.15,wash)*lace*1.45+edge*.5,0.,.96);
        c=mix(c,vec3(.80,.84,.85),foam);
        c=mix(c,lo,smoothstep(90.,420.,D)*.8);
        float wet=smoothstep(0.,.05,vDepth+.03*sin(uT*.5+p.x*.2));
        gl_FragColor=vec4(c,wet*mix(.62,1.,max(foam,smoothstep(.05,.7,vDepth))));${OUTPUT}
        gl_FragColor.rgb=overlayOn(focusOn(gl_FragColor.rgb,w),w);
      }`,
  });
