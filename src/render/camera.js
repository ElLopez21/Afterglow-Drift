import * as THREE from 'three';
import { bend, lift } from '../core/arena.js';
import { lerp, random, smoothing } from '../core/math.js';
import { prefersReducedMotion, state } from '../core/state.js';
import { arenaUniforms } from './materials.js';
import { setColorFringe } from './postprocessing.js';
import { camera, uniforms } from './renderer.js';

/** The C key cycles through these. Distances are relative to the glider. */
const VIEWS = [
  { back: 11, up: 7, ahead: 12 },
  { back: 7, up: 4, ahead: 15 },
  { back: 27, up: 30, ahead: 9 },
];
const FOV = 66;
const BOOST_FOV = 82;

const position = new THREE.Vector3();
const target = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);
const nextPosition = new THREE.Vector3();
const nextTarget = new THREE.Vector3();
const nextUp = new THREE.Vector3();
let fov = FOV;

export function nextView() {
  state.cameraView = (state.cameraView + 1) % VIEWS.length;
}

export function resetCamera() {
  up.set(0, 1, 0);
  state.snapCamera = true;
}

function orbitShowcase() {
  const angle = uniforms.t.value * (prefersReducedMotion ? 0 : 0.1) - 0.2;
  const portrait = innerHeight > innerWidth;
  const radius = portrait ? 10.5 : 6.6;
  position.set(Math.sin(angle) * radius, 3.7, -Math.cos(angle) * radius);
  target.set(0, portrait ? 1.3 : 1.85, 0);
  if (!portrait) {
    // Slide the view sideways, so the glider sits to the right of the rider sheet.
    const shift = 1.7;
    position.x += Math.cos(angle) * shift;
    position.z += Math.sin(angle) * shift;
    target.x += Math.cos(angle) * shift;
    target.z += Math.sin(angle) * shift;
  }
  up.set(0, 1, 0);
  fov = 60;
  arenaUniforms.me.value.set(0, 0, 0);
}

function followPlayer(dt) {
  const player = state.gliders[0];
  const view = VIEWS[state.cameraView];
  const heading = player.heading - player.turn * 0.12;
  const point = lift(player.x, player.z);
  const forward = bend(point, Math.sin(heading), Math.cos(heading));
  arenaUniforms.me.value.set(point.px, point.py, point.pz);

  const intro = state.mode === 'count' ? 1 + Math.max(0, state.countdown - 0.6) * 0.55 : 1;
  const scale = intro * (state.mode === 'down' ? 1.5 : 1);
  const back = view.back * scale;
  const height = view.up * scale;

  nextPosition.set(
    point.px - forward[0] * back + point.nx * height,
    Math.max(1.2, point.py - forward[1] * back + point.ny * height),
    point.pz - forward[2] * back + point.nz * height,
  );
  nextTarget.set(
    point.px + forward[0] * view.ahead + point.nx * 1.4,
    point.py + forward[1] * view.ahead + point.ny * 1.4,
    point.pz + forward[2] * view.ahead + point.nz * 1.4,
  );
  nextUp.set(point.nx, point.ny, point.nz);

  const snap = state.snapCamera;
  up.lerp(nextUp, snap ? 1 : smoothing(7, dt)).normalize();
  position.lerp(nextPosition, snap ? 1 : smoothing(state.mode === 'down' ? 1.6 : 9, dt));
  target.lerp(nextTarget, snap ? 1 : smoothing(12, dt));
  state.snapCamera = false;

  const boosting = player.boosting && player.charge > 0 && player.alive;
  fov = lerp(fov, boosting ? BOOST_FOV : FOV, smoothing(5, dt));
  return player.turn * (prefersReducedMotion ? 0 : 0.05);
}

export function updateCamera(dt) {
  let roll = 0;
  if (state.mode === 'title') orbitShowcase();
  else roll = followPlayer(dt);

  camera.position.copy(position);
  if (state.shake > 0) {
    state.shake = Math.max(0, state.shake - dt * 2);
    camera.position.x += random(state.shake, -state.shake) * 0.5;
    camera.position.y += random(state.shake, -state.shake) * 0.4;
  }
  camera.up.copy(up);
  camera.lookAt(target);
  camera.rotateZ(roll);
  camera.fov = fov * (innerWidth < innerHeight ? 1.2 : 1);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  setColorFringe(prefersReducedMotion ? 0 : 0.008 + (fov - 60) * 0.0014 + state.shake * 0.05);
}
