import * as THREE from 'three';
import { HAZE_COLOR, HEX_GLSL } from '../render/glsl.js';
import { arenaUniforms, createMaterial } from '../render/materials.js';
import { reflectionTarget, setWater } from '../render/postprocessing.js';
import { scene } from '../render/renderer.js';

/** Black water with rippling reflections. The arena floor is the lit part in the middle. */
export function createWater() {
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(900, 64).rotateX(-Math.PI / 2),
    createMaterial(
      /* glsl */ `
  varying vec3 p;
  void main() {
    p = (modelMatrix*vec4(position, 1.)).xyz;
    gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.);
  }
`,
      HEX_GLSL +
        /* glsl */ `
  uniform sampler2D R;
  uniform vec4 gp[6];
  uniform vec3 gc[6];
  uniform float lim;
  varying vec3 p;
  void main() {
    vec2 uv = gl_FragCoord.xy/res;
    float d = length(p-cam), r = length(p.xz);
    vec2 w = vec2(ns(p.xz*.55+vec2(t*.7, 0.)), ns(p.xz*.55+vec2(9., -t*.6)))-.5;
    w += .5*(vec2(ns(p.xz*1.7-t), ns(p.xz*1.7+t+7.))-.5);
    float inside = smoothstep(min(lim, FLOOR_RADIUS)+1., min(lim, FLOOR_RADIUS)-1., r);
    w *= mix(.05, .016, inside)*(1.-exp(-d*.05))+.003;
    vec3 c = vec3(0.);
    for(int i = 0;i<5;i++) {
      float f = float(i)-2.;
      c += texture2D(R, clamp(uv+w+vec2(0., f*.011), 0.002, .998)).rgb;
    }
    c/=5.;
    vec3 V = normalize(cam-p);
    float fr = .3+.7*pow(1.-abs(V.y), 3.);
    c *= fr*mix(.95, .8, inside);
    c += vec3(.012, .006, .03);
    vec2 s = vec2(1., 1.7320508), q = p.xz/7.;
    vec2 A = mod(q, s)-s*.5, B = mod(q-s*.5, s)-s*.5;
    vec2 G = dot(A, A)<dot(B, B)?A:B;
    float e = .5-hex(G);
    float aa = fwidth(q.x)+fwidth(q.y);
    float ln = smoothstep(.012+aa, .0, e)*exp(-d*.018);
    vec2 id = q-G;
    float lit = step(.93, h1(id+floor(t*.5)))*(1.-exp(-6.*e));
    c += inside*(ln*vec3(.42, .2, .7)*(.35+.4*beat)+lit*vec3(.3, .12, .5)*.35*exp(-d*.02));
    float pulse = exp(-abs(r-mod(t*36., 150.))*.35);
    c += inside*pulse*vec3(.35, .12, .5)*.3;
    for(int i = 0;i<6;i++) {
      vec3 o = p-gp[i].xyz;
      float k = dot(o, o);
      c += gc[i]*gp[i].w*(exp(-k*.07)*.26+ln*exp(-k*.006)*.6);
    }
    c += vec3(1., .24, .5)*exp(-abs(r-lim)*2.)*.7*step(lim, FLOOR_RADIUS);
    c = mix(c, ${HAZE_COLOR}*1.25, (1.-exp(-d*.0021))*.8);
    gl_FragColor = vec4(c, 1.);
  }
`,
      { ...arenaUniforms, R: { value: reflectionTarget.texture } },
    ),
  );
  water.frustumCulled = false;
  scene.add(water);
  setWater(water);
}
