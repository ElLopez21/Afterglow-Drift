import * as THREE from 'three';
import { WALL_RADIUS } from '../config.js';
import { random, TAU } from '../core/math.js';
import { createMaterial, GLOW } from '../render/materials.js';
import { world } from '../render/renderer.js';

/** Lanes of flying traffic circling the arena. */
export function createTraffic() {
  const N = 260,
    p = new Float32Array(N * 2 * 4);
  for (let i = 0; i < N; i++) {
    const lane = i % 5,
      r = WALL_RADIUS + [67, 97, 132, 172, 227][lane] + random(4),
      an = random(TAU),
      y = [30, 48, 66, 40, 85][lane] + random(3),
      w = ((lane % 2 ? 1 : -1) * (16 + lane * 3)) / r;
    for (let e = 0; e < 2; e++) p.set([r, an + (e ? 0.018 : 0), y, w], (i * 2 + e) * 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
  g.setAttribute('q', new THREE.BufferAttribute(p, 4));
  const m = new THREE.LineSegments(
    g,
    createMaterial(
      /* glsl */ `
  attribute vec4 q;
  varying float f;
  void main() {
    float a = q.y+t*q.w;
    f = step(0., q.w);
    gl_Position = projectionMatrix*modelViewMatrix*vec4(cos(a)*q.x, q.z, sin(a)*q.x, 1.);
  }
`,
      /* glsl */ `
  varying float f;
  void main() {
    gl_FragColor = vec4(mix(vec3(1.6, .3, .5), vec3(1.5, 1.3, 1.1), f), 1.);
  }
`,
      {},
      GLOW,
    ),
  );
  m.frustumCulled = false;
  world.add(m);
}
