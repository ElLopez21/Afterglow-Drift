import * as THREE from 'three';
import { HEX_GLSL, SURFACE_GLSL } from '../render/glsl.js';
import { arenaUniforms, createMaterial, GLOW } from '../render/materials.js';
import { world } from '../render/renderer.js';

/** The deadly curtain of light that closes in late in a heat. */
export function createClosingEdge() {
  const wall = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 1, 160, 1, true),
    createMaterial(
      SURFACE_GLSL +
        /* glsl */ `
  varying vec3 p;
  varying float v;
  uniform float lim;
  void main() {
    v = position.y+.5;
    vec4 w = modelMatrix*vec4(sf(atan(position.z, position.x), lim, v*13.), 1.);
    p = w.xyz;
    gl_Position = projectionMatrix*viewMatrix*w;
  }
`,
      /* glsl */ `
  varying vec3 p;
  varying float v;
  uniform vec3 me;
  uniform float hot;
  void main() {
    float a = atan(p.z, p.x);
    float d = length(vec3(p.x, abs(p.y), p.z)-me);
    float near = exp(-d*.045);
    float w = sin(a*60.+sin(v*7.+t*1.5)*1.4);
    float th = smoothstep(.9, 1., w);
    float base = smoothstep(.07, 0., v);
    vec3 c = vec3(1., .24, .5)*(base*.9+pow(1.-v, 2.)*(.07+th*.4*near+near*.3))*hot;
    gl_FragColor = vec4(c, 1.);
  }
`,
      arenaUniforms,
      GLOW,
    ),
  );
  wall.frustumCulled = false;
  world.add(wall);
}

/** The glass walls you ride up. */
export function createBowl() {
  const bowl = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1, 160, 30),
    createMaterial(
      SURFACE_GLSL +
        /* glsl */ `
  varying vec3 p;
  varying vec2 m;
  varying float r;
  void main() {
    float a = uv.x*6.2831853;
    r = mix(FLOOR_RADIUS, RIM_DISTANCE, uv.y);
    m = vec2(cos(a), sin(a))*r;
    vec4 w = modelMatrix*vec4(sf(a, r, 0.), 1.);
    p = w.xyz;
    gl_Position = projectionMatrix*viewMatrix*w;
  }
`,
      HEX_GLSL +
        /* glsl */ `
  uniform vec4 gp[6];
  uniform vec3 gc[6];
  uniform float lim, hot;
  varying vec3 p;
  varying vec2 m;
  varying float r;
  void main() {
    float d = length(p-cam), up = (r-FLOOR_RADIUS)/(RIM_DISTANCE-FLOOR_RADIUS);
    vec3 P = vec3(p.x, abs(p.y), p.z);
    vec2 s = vec2(1., 1.7320508), q = m/7.;
    vec2 A = mod(q, s)-s*.5, B = mod(q-s*.5, s)-s*.5;
    vec2 G = dot(A, A)<dot(B, B)?A:B;
    float e = .5-hex(G), aa = fwidth(q.x)+fwidth(q.y);
    float ln = smoothstep(.014+aa, 0., e);
    vec2 id = q-G;
    float lit = step(.94, h1(id+floor(t*.5)))*(1.-exp(-6.*e));
    vec3 tint = mix(vec3(.42, .2, .75), vec3(.2, .6, .75), up);
    vec3 c = vec3(.012, .006, .03)+tint*.03;
    c += ln*tint*(.2+.25*beat+.5*exp(-d*.02))*exp(-d*.006)+lit*tint*.16;
    float sh = fract(r/15.5-t*.12);
    c += tint*smoothstep(.94, 1., sh)*.1;
    for(int i = 0;i<6;i++) {
      vec3 o = P-gp[i].xyz;
      float k = dot(o, o);
      c += gc[i]*gp[i].w*(exp(-k*.05)*.3+ln*exp(-k*.005)*.7);
    }
    c += mix(vec3(.75, .6, 1.), vec3(1., .24, .5), hot)*smoothstep(1.3, .3, RIM_DISTANCE-r)*1.1;
    c += hot*vec3(1., .24, .5)*(exp(-abs(r-lim)*1.3)*1.2+step(lim, r)*(.05+.12*step(.8, fract((r+m.x*.25+m.y*.25)*.12-t*.4))));
    gl_FragColor = vec4(c, mix(.62, .34, up));
  }
`,
      arenaUniforms,
      { transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide },
    ),
  );
  bowl.frustumCulled = false;
  bowl.renderOrder = -1;
  world.add(bowl);
}
