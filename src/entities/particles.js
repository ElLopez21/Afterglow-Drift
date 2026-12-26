import * as THREE from 'three';
import { bend, lift } from '../core/arena.js';
import { random } from '../core/math.js';
import { createMaterial, GLOW, gliderColors } from '../render/materials.js';
import { world } from '../render/renderer.js';
import { HULLS } from './hulls.js';

/** Sparks, held in one fixed-size pool. The oldest are reused first. */
const POOL_SIZE = 2600;
const GRAVITY = 14;

const positions = new Float32Array(POOL_SIZE * 3);
const colors = new Float32Array(POOL_SIZE * 3);
const velocities = new Float32Array(POOL_SIZE * 3);
const life = new Float32Array(POOL_SIZE);
let next = 0;

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
geometry.setAttribute('col', new THREE.BufferAttribute(colors, 3));
geometry.setAttribute('l', new THREE.BufferAttribute(life, 1));
const points = new THREE.Points(
  geometry,
  createMaterial(
    /* glsl */ `
  attribute vec3 col;
  attribute float l;
  varying vec3 c;
  void main() {
    c = col*min(l, 1.)*1.5;
    vec4 w = modelViewMatrix*vec4(position, 1.);
    gl_Position = projectionMatrix*w;
    gl_PointSize = l<=0.?0.:clamp(190./-w.z, 1.5, 9.);
  }
`,
    /* glsl */ `
  varying vec3 c;
  void main() {
    gl_FragColor = vec4(c, 1.);
  }
`,
    {},
    GLOW,
  ),
);
points.frustumCulled = false;
world.add(points);

/** Emit one spark. Position and velocity are in map coordinates, with y as height above the surface. */
export function emitSpark(x, y, z, color, vx, vy, vz, lifetime) {
  const index = next++ % POOL_SIZE;
  const point = lift(x, z, y);
  positions.set([point.px, point.py, point.pz], index * 3);
  velocities.set(bend(point, vx, vz, vy), index * 3);
  colors.set([color.r, color.g, color.b], index * 3);
  life[index] = lifetime;
}

/** Shatter a glider into sparks taken from its own hull. */
export function shatter(glider) {
  const hull = HULLS[glider.kind].geometry.attributes.position;
  const sin = Math.sin(glider.heading);
  const cos = Math.cos(glider.heading);
  for (let i = 0; i < 420; i++) {
    const vertex = Math.floor(random(hull.count));
    const x = hull.getX(vertex);
    const z = hull.getZ(vertex);
    const speed = random(26);
    emitSpark(
      glider.x + x * cos + z * sin,
      1.6 + hull.getY(vertex),
      glider.z - x * sin + z * cos,
      gliderColors[glider.index],
      sin * speed + random(12, -12),
      random(16, -2),
      cos * speed + random(12, -12),
      random(1.7, 0.5),
    );
  }
}

export function updateParticles(dt) {
  if (!next) return;
  for (let i = 0; i < POOL_SIZE; i++) {
    if (life[i] <= 0) continue;
    life[i] -= dt;
    const at = i * 3;
    velocities[at + 1] -= GRAVITY * dt;
    for (let axis = 0; axis < 3; axis++) positions[at + axis] += velocities[at + axis] * dt;
    if (positions[at + 1] < 0.1) {
      positions[at + 1] = 0.1;
      velocities[at + 1] *= -0.45;
    }
  }
  geometry.attributes.position.needsUpdate = true;
  geometry.attributes.col.needsUpdate = true;
  geometry.attributes.l.needsUpdate = true;
}
