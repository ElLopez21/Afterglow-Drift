import * as THREE from 'three';
import { CHARGE, CRAFTS, FLIGHT, GLIDER_COLORS, PHASE, TRAIL } from '../config.js';
import { bend, lift } from '../core/arena.js';
import { clamp, lerp, random, smoothing } from '../core/math.js';
import { sound } from '../audio/sound.js';
import { arenaUniforms, gliderColors } from '../render/materials.js';
import { uniforms, world } from '../render/renderer.js';
import { createGliderMesh } from './gliderMesh.js';
import { animateRider } from './riderMesh.js';
import { createRibbon, updateRibbon } from './ribbon.js';

/** Create a glider. x, z and heading are in map coordinates (see core/arena.js). */
export function createGlider({ index, kind, x, z, heading }) {
  return {
    index,
    kind,
    isPlayer: index === 0,
    craft: CRAFTS[kind],
    x,
    z,
    heading,
    speed: FLIGHT.baseSpeed,
    /** Steering asked for, and the smoothed turn actually applied. Positive is left. */
    steer: 0,
    turn: 0,
    boosting: false,
    charge: CHARGE.start,
    phaseTime: 0,
    /** Seconds left of Pinn's dash, and of being slowed by Miri's dust or Marea's wave. */
    dashTime: 0,
    drowsyTime: 0,
    /** Seconds this ribbon stays harmless to the player, after Marea's wave. */
    claimedTime: 0,
    alive: true,
    deadTime: 0,
    nose: { x, z },
    previousNose: { x, z },
    /** Flat list of ribbon points: x, z, x, z... oldest first. */
    trail: [],
    trailOffset: 0,
    trailGap: 0,
    trailLimit: TRAIL.startPoints,
    /** Rival steering: seconds to the next decision, and how far it has turned lately. */
    thinkTimer: random(0.1),
    windup: 0,
    mesh: createGliderMesh(kind, GLIDER_COLORS[index], index > 0),
    ribbon: createRibbon(GLIDER_COLORS[index]),
  };
}

export function removeGlider(glider) {
  world.remove(glider.mesh, glider.ribbon.mesh);
  glider.ribbon.mesh.geometry.dispose();
}

/** Slip through ribbons for a moment, if there is enough charge. */
export function startPhase(glider) {
  if (glider.phaseTime > 0 || glider.charge < PHASE.cost || !glider.alive) return;
  glider.charge -= PHASE.cost;
  glider.phaseTime = PHASE.duration * glider.craft.phase;
  if (glider.isPlayer) sound.sfx('phase');
}

/** A claimed ribbon takes the player's colour, and flickers in its last moments as a warning. */
function tintRibbon({ index, claimedTime, ribbon }) {
  const flicker = claimedTime < 1.5 && Math.sin(claimedTime * 25) < 0;
  // The player's own ribbon has nothing to change back to, so it flickers white.
  const warning = claimedTime > 0 && index === 0 ? 4 : index;
  ribbon.color.value.copy(gliderColors[claimedTime > 0 && !flicker ? 0 : warning]);
}

const right = new THREE.Vector3();
const up = new THREE.Vector3();
const forward = new THREE.Vector3();
const basis = new THREE.Matrix4();

/** Place the mesh on the surface, bank it into turns and redraw its ribbon. */
export function updateGliderVisuals(glider, dt) {
  const { mesh, index } = glider;
  const { hull, ph } = mesh.userData;
  const hover = FLIGHT.hoverHeight;
  const point = lift(glider.x, glider.z, hover + Math.sin(uniforms.t.value * 3 + index) * 0.14);

  mesh.position.set(point.px, point.py, point.pz);
  forward.set(...bend(point, Math.sin(glider.heading), Math.cos(glider.heading)));
  up.set(point.nx, point.ny, point.nz);
  right.crossVectors(up, forward);
  mesh.quaternion.setFromRotationMatrix(basis.makeBasis(right, up, forward));

  hull.rotation.z = lerp(hull.rotation.z, -glider.turn * 0.72, smoothing(10, dt));
  hull.rotation.x = lerp(hull.rotation.x, glider.boosting ? 0.1 : -0.03, 0.1);
  ph.value = clamp(glider.phaseTime * 5, 0, 1);
  animateRider(mesh.userData.rider, glider, dt);

  tintRibbon(glider);
  updateRibbon(glider);
  arenaUniforms.gp.value[index].set(
    point.px - point.nx * hover,
    point.py - point.ny * hover,
    point.pz - point.nz * hover,
    glider.alive ? 1 : 0,
  );
}
