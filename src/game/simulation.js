import { ABILITIES, CHARGE, CLOSING, FLIGHT, RIM_DISTANCE, SCORE, SPECIAL, TRAIL } from '../config.js';
import { sound } from '../audio/sound.js';
import { slopeAt, travel } from '../core/arena.js';
import { clamp, lerp, random, smoothing } from '../core/math.js';
import { nearestObstacle } from '../core/obstacles.js';
import { state } from '../core/state.js';
import { fireflies, placeFirefly } from '../entities/fireflies.js';
import { emitSpark } from '../entities/particles.js';
import { arenaUniforms, gliderColors } from '../render/materials.js';
import { showNotice } from '../ui/hud.js';
import { input } from '../ui/input.js';
import { updateAbilities } from './abilities.js';
import { eliminate } from './flow.js';
import { GLIDER_SIZE, OWN_TRAIL_SKIP, steerRival } from './rivals.js';

/** One small step of the game. All positions are map coordinates. */

const GRAZE_DISTANCE = 3.4;
const GLIDER_HIT_DISTANCE = 2.3;
const FIREFLY_HIT_DISTANCE = 3.1;
const WHITE = gliderColors[4];

const isClosing = () => arenaUniforms.lim.value < RIM_DISTANCE;

function updateEdge(dt) {
  if (state.mode === 'play') {
    if (state.clock > CLOSING.warnAt && state.clock - dt <= CLOSING.warnAt) {
      showNotice('The rim is about to close in. Come down!', 4);
    }
    if (state.clock > CLOSING.startAt) {
      arenaUniforms.lim.value = Math.max(CLOSING.minRadius, arenaUniforms.lim.value - CLOSING.speed * dt);
    }
  }
  arenaUniforms.hot.value = isClosing() ? 1 : 0;
}

/** On the walls, climbing costs speed and the rim curls gliders back down. */
function applyWallForces(glider, dt) {
  const distance = Math.hypot(glider.x, glider.z) || 1;
  const steepness = Math.sin(slopeAt(distance));
  if (steepness <= 0) return;
  const sin = Math.sin(glider.heading);
  const cos = Math.cos(glider.heading);
  const climb = (sin * glider.x + cos * glider.z) / distance;
  const sideways = (cos * glider.x - sin * glider.z) / distance;
  glider.speed -= climb * steepness * FLIGHT.climbDrag * dt;

  if (!isClosing() && distance > RIM_DISTANCE - 16 && climb > -0.2) {
    // Heading straight up, the player's steering picks the side.
    const side = Math.abs(sideways) < 0.06 && glider.steer ? -Math.sign(glider.steer) : sideways < 0 ? -1 : 1;
    glider.heading -= side * 7 * clamp((distance - RIM_DISTANCE + 16) / 14, 0, 1) * dt;
  }
}

function moveGlider(glider, dt) {
  if (!glider.isPlayer || state.autopilot || state.mode === 'won') {
    steerRival(glider, dt);
  } else {
    glider.steer = input.steer();
    glider.boosting = input.boost();
  }

  const { craft } = glider;
  const dashing = glider.dashTime > 0;
  const drowsy = glider.drowsyTime > 0;
  glider.turn = lerp(glider.turn, glider.steer, smoothing(11, dt));
  const boosting = glider.boosting && glider.charge > 0 && !dashing && !drowsy;
  glider.charge = boosting
    ? Math.max(0, glider.charge - CHARGE.boostDrain * dt)
    : Math.min(CHARGE.max, glider.charge + CHARGE.regen * dt);

  const cruise = FLIGHT.baseSpeed + Math.min(state.heat, 10) * FLIGHT.speedPerHeat;
  const boost = boosting ? 1 + (FLIGHT.boostMultiplier - 1) * craft.boost : 1;
  const effect = dashing ? ABILITIES.threadcutter.speed : drowsy ? ABILITIES.lullaby.speed : 1;
  glider.speed = lerp(
    glider.speed,
    cruise * boost * effect * (glider.isPlayer ? 1 : 0.97),
    smoothing(dashing ? 9 : 4, dt),
  );
  glider.phaseTime = Math.max(0, glider.phaseTime - dt);

  const turned = glider.turn * craft.turn * (boosting ? 0.86 : 1) * (drowsy ? ABILITIES.lullaby.turn : 1) * dt;
  glider.heading += turned;
  glider.windup = (glider.windup + turned) * Math.exp(-dt * 0.35);
  applyWallForces(glider, dt);

  const { x: startX, z: startZ } = glider;
  glider.previousNose = travel(startX, startZ, glider.heading, FLIGHT.noseOffset);
  const { x, z, heading } = travel(startX, startZ, glider.heading, glider.speed * dt);
  Object.assign(glider, { x, z, heading });
  const distance = Math.hypot(x, z);
  if (!isClosing() && distance > RIM_DISTANCE - 2) {
    glider.x *= (RIM_DISTANCE - 2) / distance;
    glider.z *= (RIM_DISTANCE - 2) / distance;
  }
  glider.nose = travel(glider.x, glider.z, glider.heading, FLIGHT.noseOffset);

  growTrail(glider, Math.hypot(glider.x - startX, glider.z - startZ));
  if ((boosting || dashing) && Math.random() < 0.7) {
    const sin = Math.sin(glider.heading);
    const cos = Math.cos(glider.heading);
    emitSpark(
      glider.x - sin * 2 + random(0.8, -0.8),
      1.6,
      glider.z - cos * 2 + random(0.8, -0.8),
      gliderColors[glider.index],
      -sin * 9,
      random(3),
      -cos * 9,
      0.5,
    );
  }
}

function growTrail(glider, moved) {
  glider.trailGap += moved;
  if (glider.trailGap < TRAIL.spacing) return;
  glider.trailGap %= TRAIL.spacing;
  const tail = travel(glider.x, glider.z, glider.heading, -FLIGHT.noseOffset);
  glider.trail.push(tail.x, tail.z);
  while (glider.trail.length / 2 > glider.trailLimit) {
    glider.trail.splice(0, 2);
    glider.trailOffset++;
  }
}

function segmentsCross(ax, az, bx, bz, cx, cz, dx, dz) {
  const denominator = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx);
  if (Math.abs(denominator) < 1e-7) return false;
  const s = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / denominator;
  const u = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / denominator;
  return s >= 0 && s <= 1 && u >= 0 && u <= 1;
}

function distanceToSegment(x, z, ax, az, bx, bz) {
  const ex = bx - ax;
  const ez = bz - az;
  const along = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1), 0, 1);
  return Math.hypot(ax + ex * along - x, az + ez * along - z);
}

/**
 * Check a glider against one ribbon: did it cross, and how close is it?
 */
function checkRibbon(glider, owner) {
  const { trail } = owner;
  const own = owner === glider;
  const end = trail.length - (own ? OWN_TRAIL_SKIP : 0);
  let nearest = Infinity;
  for (let i = 2; i <= end; i += 2) {
    const ax = trail[i - 2];
    const az = trail[i - 1];
    if (Math.abs(ax - glider.x) + Math.abs(az - glider.z) > 9) continue;
    // The last segment joins the newest point to the glider itself.
    const isLast = i === trail.length;
    const bx = isLast ? owner.x : trail[i];
    const bz = isLast ? owner.z : trail[i + 1];
    if (!own || i < end - 24) nearest = Math.min(nearest, distanceToSegment(glider.x, glider.z, ax, az, bx, bz));
    const { nose, previousNose } = glider;
    if (!glider.phaseTime && segmentsCross(previousNose.x, previousNose.z, nose.x, nose.z, ax, az, bx, bz)) {
      return { crossed: true, nearest };
    }
  }
  return { crossed: false, nearest };
}

/** Find every glider that crashed this step, and how close the player is to a ribbon. */
function findCrashes() {
  const crashed = new Set();
  let playerGap = Infinity;
  for (const glider of state.gliders) {
    if (!glider.alive) continue;
    if (isClosing() && Math.hypot(glider.nose.x, glider.nose.z) > arenaUniforms.lim.value) {
      crashed.add(glider);
      continue;
    }
    // Obstacles are solid, so phasing does not help.
    const room = nearestObstacle(state.obstacles, state.clock, glider.nose.x, glider.nose.z) - GLIDER_SIZE;
    if (glider.isPlayer) playerGap = Math.min(playerGap, room);
    if (room < 0) {
      crashed.add(glider);
      continue;
    }
    for (const other of state.gliders) {
      if (!other.alive) continue;
      const gap = Math.hypot(glider.x - other.x, glider.z - other.z);
      if (glider.dashTime > 0) {
        if (other !== glider && gap < ABILITIES.threadcutter.hitDistance) crashed.add(other);
      } else if (glider.index < other.index && !other.dashTime) {
        const solid = !glider.phaseTime && !other.phaseTime;
        if (solid && gap < GLIDER_HIT_DISTANCE) crashed.add(glider).add(other);
      }
      if (glider.isPlayer && other.claimedTime > 0) continue;
      const { crossed, nearest } = checkRibbon(glider, other);
      if (glider.isPlayer) playerGap = Math.min(playerGap, nearest);
      // Ramming a rival counts first, so the end of its ribbon does not take the player down too.
      if (!crossed || (glider.dashTime > 0 && crashed.has(other))) continue;
      crashed.add(glider);
      break;
    }
  }
  return { crashed, playerGap };
}

function collectFireflies(glider) {
  for (const firefly of fireflies) {
    if (Math.hypot(firefly.x - glider.x, firefly.z - glider.z) >= FIREFLY_HIT_DISTANCE) continue;
    for (let i = 0; i < 26; i++) {
      emitSpark(
        firefly.x,
        1.8,
        firefly.z,
        gliderColors[glider.index],
        random(9, -9),
        random(10),
        random(9, -9),
        random(0.9, 0.3),
      );
    }
    placeFirefly(firefly);
    glider.charge = Math.min(CHARGE.max, glider.charge + CHARGE.fireflyGain);
    glider.trailLimit = Math.min(TRAIL.maxPoints - 4, glider.trailLimit + TRAIL.pointsPerFirefly);
    if (glider.isPlayer) {
      state.score += SCORE.firefly;
      addSpecial(SPECIAL.fireflyGain);
      sound.sfx('orb');
    }
  }
}

function addSpecial(amount) {
  state.special = Math.min(SPECIAL.max, state.special + amount);
}

/** Reward flying close to a ribbon. */
function scorePlayer(player, gap, dt) {
  const grazing = gap < GRAZE_DISTANCE && !player.phaseTime && !player.dashTime;
  state.graze = lerp(state.graze, grazing ? 1 : 0, smoothing(9, dt));
  state.score += SCORE.perSecond * dt;
  addSpecial(SPECIAL.perSecond * dt);
  if (!grazing) return;
  player.charge = Math.min(CHARGE.max, player.charge + CHARGE.grazeGain * dt);
  state.score += SCORE.grazePerSecond * dt;
  addSpecial(SPECIAL.grazeGain * dt);
  emitSpark(
    player.x + random(1, -1),
    1.4,
    player.z + random(1, -1),
    WHITE,
    random(6, -6),
    random(7),
    random(6, -6),
    0.45,
  );
}

export function simulate(dt) {
  state.clock += dt;
  updateEdge(dt);
  updateAbilities(dt);

  for (const glider of state.gliders) {
    if (glider.alive) {
      moveGlider(glider, dt);
      continue;
    }
    glider.deadTime += dt;
    glider.ribbon.fade.value = Math.max(0, 1 - glider.deadTime * 1.1);
    if (glider.deadTime > 1) glider.trail.length = 0;
  }

  const { crashed, playerGap } = findCrashes();
  for (const glider of state.gliders) {
    if (glider.alive && !crashed.has(glider)) collectFireflies(glider);
  }

  const player = state.gliders[0];
  if (state.mode === 'play') {
    scorePlayer(player, playerGap, dt);
    // The player goes first: a shared crash is not a win.
    if (crashed.has(player)) eliminate(player);
    else crashed.forEach(eliminate);
  } else if (state.mode === 'won') {
    crashed.forEach((glider) => !glider.isPlayer && eliminate(glider));
  }
}
