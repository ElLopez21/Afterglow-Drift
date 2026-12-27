import * as THREE from 'three';
import { RIM_DISTANCE } from '../config.js';
import { lift } from '../core/arena.js';
import { TAU } from '../core/math.js';
import { createMaterial, GLOW } from '../render/materials.js';
import { world } from '../render/renderer.js';

/** A ring of light that spreads over the arena surface and up its walls. */
const SEGMENTS = 128;
const HEIGHT = 7;

const positions = new Float32Array((SEGMENTS + 1) * 6);
const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
geometry.setAttribute(
  'v',
  new THREE.BufferAttribute(
    Float32Array.from({ length: (SEGMENTS + 1) * 2 }, (_, i) => i % 2),
    1,
  ),
);
geometry.setAttribute(
  'a',
  new THREE.BufferAttribute(
    Float32Array.from({ length: (SEGMENTS + 1) * 2 }, (_, i) => (i >> 1) / SEGMENTS),
    1,
  ),
);
const indices = [];
for (let i = 0; i < SEGMENTS; i++) {
  const at = i * 2;
  indices.push(at, at + 1, at + 2, at + 1, at + 3, at + 2);
}
geometry.setIndex(indices);

const color = { value: new THREE.Color() };
const strength = { value: 0 };
const mesh = new THREE.Mesh(
  geometry,
  createMaterial(
    /* glsl */ `
  attribute float v, a;
  varying vec2 q;
  void main() {
    q = vec2(a, v);
    gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.);
  }
`,
    /* glsl */ `
  uniform vec3 c;
  uniform float s;
  varying vec2 q;
  void main() {
    float crest = .55+.25*sin(q.x*75.4-t*9.)+.12*sin(q.x*188.5+t*14.);
    float body = smoothstep(crest+.04, crest-.25, q.y);
    float foam = smoothstep(.09, 0., abs(q.y-crest));
    vec3 o = c*body*(.35+.3*sin(q.y*40.-t*12.))+mix(c, vec3(1.), .6)*foam*1.3;
    gl_FragColor = vec4(o*s, 1.);
  }
`,
    { c: color, s: strength },
    GLOW,
  ),
);
mesh.frustumCulled = false;
mesh.visible = false;
world.add(mesh);

/** Draw the ring around a map point. `power` fades it from 1 to 0. */
export function showShockwave(x, z, radius, power, ringColor) {
  mesh.visible = power > 0;
  color.value.copy(ringColor);
  strength.value = Math.min(1, power * 2);
  for (let i = 0; i <= SEGMENTS; i++) {
    const angle = (i / SEGMENTS) * TAU;
    let px = x + Math.cos(angle) * radius;
    let pz = z + Math.sin(angle) * radius;
    const outside = Math.hypot(px, pz) / RIM_DISTANCE;
    if (outside > 1) {
      px /= outside;
      pz /= outside;
    }
    const point = lift(px, pz);
    for (let edge = 0; edge < 2; edge++) {
      const height = edge * HEIGHT;
      positions.set(
        [point.px + point.nx * height, point.py + point.ny * height, point.pz + point.nz * height],
        i * 6 + edge * 3,
      );
    }
  }
}

export function hideShockwave() {
  mesh.visible = false;
}

export function updateShockwave() {
  if (mesh.visible) geometry.attributes.position.needsUpdate = true;
}
