import * as THREE from 'three';
import { FIREFLY_COUNT } from '../config.js';
import { lift } from '../core/arena.js';
import { random, TAU } from '../core/math.js';
import { nearestObstacle } from '../core/obstacles.js';
import { state } from '../core/state.js';
import { arenaUniforms, GLOW } from '../render/materials.js';
import { uniforms, world } from '../render/renderer.js';

/** Pickups that refill charge and lengthen your ribbon. */
function createFirefly() {
  const mesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.75, 1),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.6, 0.9), wireframe: true, ...GLOW }),
  );
  mesh.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 10, 8),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2, 1.2) }),
    ),
  );
  world.add(mesh);
  return { mesh, x: 0, z: 0 };
}

export const fireflies = Array.from({ length: FIREFLY_COUNT }, createFirefly);

/** Move a firefly somewhere random inside the current edge, clear of the obstacles. */
export function placeFirefly(firefly) {
  for (let attempt = 0; attempt < 12; attempt++) {
    const angle = random(TAU);
    const distance = Math.sqrt(random()) * arenaUniforms.lim.value * 0.85;
    firefly.x = Math.cos(angle) * distance;
    firefly.z = Math.sin(angle) * distance;
    if (nearestObstacle(state.obstacles, state.clock, firefly.x, firefly.z) > 5) return;
  }
}

export function updateFireflies(visible) {
  const time = uniforms.t.value;
  for (const { mesh, x, z } of fireflies) {
    const point = lift(x, z, 1.9 + Math.sin(time * 2.4 + x) * 0.4);
    mesh.visible = visible;
    mesh.position.set(point.px, point.py, point.pz);
    mesh.rotation.y = time * 1.5;
  }
}
