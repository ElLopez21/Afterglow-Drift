import * as THREE from 'three';
import { RIM_HEIGHT, WALL_RADIUS } from '../config.js';
import { TAU } from '../core/math.js';
import { world } from '../render/renderer.js';

/** Glowing lanterns around the rim. */
export function createLanterns() {
  const N = 52,
    s = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.16, 0.3, 9, 6),
      new THREE.MeshBasicMaterial({ color: '#2a1a4a' }),
      N,
    ),
    l = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1.15, 14, 10),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.1, 1.35, 1.55) }),
      N,
    ),
    m = new THREE.Matrix4();
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU,
      x = Math.cos(a) * (WALL_RADIUS + 1.5),
      z = Math.sin(a) * (WALL_RADIUS + 1.5);
    s.setMatrixAt(i, m.makeTranslation(x, RIM_HEIGHT + 1.5, z));
    m.makeScale(1, 1.35, 1).setPosition(x, RIM_HEIGHT + 6.8, z);
    l.setMatrixAt(i, m);
  }
  world.add(s, l);
}
