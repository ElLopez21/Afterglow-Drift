import * as THREE from 'three';
import { WALL_RADIUS } from '../config.js';
import { random, TAU } from '../core/math.js';
import { createMaterial } from '../render/materials.js';
import { world } from '../render/renderer.js';

/** Skyline of instanced buildings. Windows and neon edges are drawn in the shader. */
export function createCity() {
  const N = 500,
    g = new THREE.InstancedBufferGeometry().copy(new THREE.BoxGeometry(1, 1, 1));
  const a = new Float32Array(N * 4),
    b = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    const near = i < 165,
      an = random(TAU),
      r = WALL_RADIUS + (near ? random(87, 52) : random(402, 97)),
      h = near ? random(42, 9) : random(1) ** 2 * 150 + 28;
    a.set([Math.cos(an) * r, Math.sin(an) * r, random(30, 12), h], i * 4);
    b.set([random(30, 12), -an + (random() < 0.3 ? 0.4 : 0), random(), random()], i * 4);
  }
  g.setAttribute('a', new THREE.InstancedBufferAttribute(a, 4));
  g.setAttribute('b', new THREE.InstancedBufferAttribute(b, 4));
  g.instanceCount = N;
  const m = new THREE.Mesh(
    g,
    createMaterial(
      /* glsl */ `
  attribute vec4 a, b;
  varying vec3 p, l, n;
  varying vec4 s;
  varying vec2 k;
  void main() {
    vec3 q = position;
    q.y += .5;
    l = q;
    s = vec4(a.z, a.w, b.x, 0.);
    k = b.zw;
    q *= vec3(a.z, a.w, b.x);
    float c = cos(b.y), e = sin(b.y);
    mat2 r = mat2(c, e, -e, c);
    q.xz = r*q.xz;
    q.xz += a.xy;
    n = normal;
    vec4 w = modelMatrix*vec4(q, 1.);
    p = w.xyz;
    gl_Position = projectionMatrix*viewMatrix*w;
  }
`,
      /* glsl */ `
  varying vec3 p, l, n;
  varying vec4 s;
  varying vec2 k;
  void main() {
    float d = length(p-cam);
    vec3 tint = k.x<.34?vec3(1., .28, .55):k.x<.67?vec3(.55, .4, 1.):vec3(.25, 1., .75);
    vec3 c = vec3(.028, .016, .06)+abs(n.x)*.012;
    if(abs(n.y)<.5) {
      vec2 f = abs(n.x)>.5?vec2(l.z*s.z, l.y*s.y):vec2(l.x*s.x, l.y*s.y);
      vec2 g = f/vec2(1.9, 2.6);
      vec2 i = floor(g), q = fract(g);
      float h = h1(i+k*91.+n.xz*7.);
      float px = fwidth(g.x)+fwidth(g.y);
      float w = step(.2, q.x)*step(q.x, .8)*step(.25, q.y)*step(q.y, .78);
      w = mix(w, .3, clamp(px*.9, 0., 1.));
      float on = step(.58, h);
      on = mix(on, .35, clamp(px-1., 0., 1.));
      vec3 wc = mix(vec3(1., .74, .5), tint, step(.72, fract(h*17.)));
      c += w*on*wc*(.35+.6*fract(h*31.));
      float e = abs(n.x)>.5?.5-abs(l.z):.5-abs(l.x);
      float ew = (abs(n.x)>.5?s.z:s.x)*e;
      if(k.y>.55)c += tint*smoothstep(.55, .1, ew)*1.3;
      if(k.y>.3)c += tint*smoothstep(.8, .2, abs((1.-l.y)*s.y-1.))*(1.+beat*.8);
      if(k.y<.3) {
        float b = fract(l.y*s.y/14.-t*.12);
        c += tint*smoothstep(.06, 0., b)*.9;
      }
    }
    float fg = 1.-exp(-d*.0021);
    c = mix(c, haze*(1.6-smoothstep(0., 130., abs(p.y))), fg*.85);
    gl_FragColor = vec4(c, 1.);
  }
`,
      {},
      { side: THREE.DoubleSide },
    ),
  );
  m.frustumCulled = false;
  world.add(m);
}
