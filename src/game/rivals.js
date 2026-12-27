import { ABILITIES, CHARGE, PHASE } from '../config.js';
import { travel } from '../core/arena.js';
import { castObstacles } from '../core/obstacles.js';
import { clamp, lerp, random } from '../core/math.js';
import { state } from '../core/state.js';
import { fireflies } from '../entities/fireflies.js';
import { startPhase } from '../entities/glider.js';
import { arenaUniforms } from '../render/materials.js';

/** How rivals steer: fly each choice ahead in their heads, then take the one with the most room. */

const STEERING_CHOICES = [-1, -0.6, -0.25, 0, 0.25, 0.6, 1];
const LOOKAHEAD_STEP = 0.09;
/** Newest trail points a glider ignores on its own ribbon, as array entries (2 per point). */
export const OWN_TRAIL_SKIP = 16;

/** How wide a glider counts as when it meets an obstacle. */
export const GLIDER_SIZE = 1.1;

/**
 * Distance along a map direction to the first ribbon, obstacle or the edge, up to `maxDistance`.
 * `ahead` is how many seconds from now to look for obstacles, since many of them move.
 */
export function castRay(glider, dx, dz, maxDistance, originX, originZ, ahead = 0) {
  let nearest = maxDistance;

  const edge = arenaUniforms.lim.value;
  const b = originX * dx + originZ * dz;
  const discriminant = b * b - (originX * originX + originZ * originZ - edge * edge);
  if (discriminant > 0) nearest = Math.min(nearest, Math.max(0, -b + Math.sqrt(discriminant)));

  const wary = GLIDER_SIZE + 1.2;
  nearest = castObstacles(state.obstacles, state.clock + ahead, originX, originZ, dx, dz, nearest, wary);

  const testSegment = (ax, az, bx, bz) => {
    const ex = bx - ax;
    const ez = bz - az;
    const denominator = dx * ez - dz * ex;
    if (Math.abs(denominator) < 1e-6) return;
    const qx = ax - originX;
    const qz = az - originZ;
    const distance = (qx * ez - qz * ex) / denominator;
    const along = (qx * dz - qz * dx) / denominator;
    if (distance > 0 && distance < nearest && along >= -0.05 && along <= 1.05) nearest = distance;
  };

  for (const other of state.gliders) {
    if (!other.alive) continue;
    // Ribbons this glider can fly through are not obstacles.
    if (glider.isPlayer && other.claimedTime > 0) continue;
    const { trail } = other;
    const end = trail.length - (other === glider ? OWN_TRAIL_SKIP : 0);
    for (let i = 2; i < end; i += 2) {
      const ax = trail[i - 2];
      const az = trail[i - 1];
      const reach = nearest + 3;
      if ((ax - originX) ** 2 + (az - originZ) ** 2 > reach * reach) continue;
      testSegment(ax, az, trail[i], trail[i + 1]);
    }
    if (other !== glider) {
      // Treat the space just ahead of other gliders as already taken.
      const last = trail.length;
      testSegment(
        last ? trail[last - 2] : other.x,
        last ? trail[last - 1] : other.z,
        other.x + Math.sin(other.heading) * 13,
        other.z + Math.cos(other.heading) * 13,
      );
    }
  }
  return nearest;
}

/** Fly one steering choice ahead. Returns where it ends, how far it got and how open the exit is. */
function predict(glider, steer, steps) {
  let { x, z, heading, turn } = glider;
  let travelled = 0;
  for (let i = 0; i < steps; i++) {
    turn = lerp(turn, steer, 0.63);
    heading += turn * glider.craft.turn * LOOKAHEAD_STEP;
    const next = travel(x, z, heading, glider.speed * LOOKAHEAD_STEP);
    const length = Math.hypot(next.x - x, next.z - z) || 0.01;
    const clear = castRay(glider, (next.x - x) / length, (next.z - z) / length, length + 1.6, x, z, i * LOOKAHEAD_STEP);
    if (clear < length + 1.6) return { x, z, travelled: travelled + clear, open: 0 };
    ({ x, z, heading } = next);
    travelled += length;
  }
  let open = 0;
  for (const offset of [-1, -0.4, 0, 0.4, 1]) {
    open = Math.max(
      open,
      castRay(glider, Math.sin(heading + offset), Math.cos(heading + offset), 45, x, z, steps * LOOKAHEAD_STEP),
    );
  }
  return { x, z, travelled, open };
}

/** Half the rivals cut the player off. The rest go for fireflies. */
function chooseTarget(glider) {
  const player = state.gliders[0];
  if (!glider.isPlayer && player.alive && (glider.index + state.heat) % 2 === 0) {
    return { x: player.x + Math.sin(player.heading) * 26, z: player.z + Math.cos(player.heading) * 26 };
  }
  const sin = Math.sin(glider.heading);
  const cos = Math.cos(glider.heading);
  let target = { x: glider.x + sin * 40, z: glider.z + cos * 40 };
  let nearest = Infinity;
  for (const { x, z } of fireflies) {
    const dx = x - glider.x;
    const dz = z - glider.z;
    const distanceSquared = dx * dx + dz * dz;
    const facing = (dx * sin + dz * cos) / Math.sqrt(distanceSquared + 0.01);
    // Skip close ones off to the side, or it would circle them and trap itself.
    if (distanceSquared < 1600 && facing < 0.65) continue;
    if (distanceSquared < nearest) {
      nearest = distanceSquared;
      target = { x, z };
    }
  }
  return target;
}

export function steerRival(glider, dt) {
  glider.thinkTimer -= dt;
  if (glider.thinkTimer > 0) return;

  const skill = glider.isPlayer ? 1 : clamp(0.35 + state.heat * 0.09, 0, 1);
  const drowsy = glider.drowsyTime > 0;
  glider.thinkTimer = drowsy ? ABILITIES.lullaby.thinkDelay : lerp(0.15, 0.05, skill);

  const target = chooseTarget(glider);
  const steps = skill > 0.6 ? 17 : 13;
  let best = { score: -Infinity, steer: 0, room: 0 };
  let roomAhead = 0;
  for (const steer of STEERING_CHOICES) {
    const path = predict(glider, steer, steps);
    const room = path.travelled + path.open;
    if (steer === 0) roomAhead = room;
    const score =
      path.travelled * 1.6 +
      Math.min(path.open, 30) -
      Math.hypot(target.x - path.x, target.z - path.z) * 0.12 -
      Math.abs(steer - glider.steer) * 2 -
      Math.max(0, steer * glider.windup - 2.6) * 9 + // Do not spiral into its own loop.
      random((1 - skill) * 26); // Weaker rivals misjudge.
    if (score > best.score) best = { score, steer, room };
  }

  glider.steer = best.steer;
  glider.boosting =
    roomAhead > glider.speed * 1.1 + 40 &&
    glider.charge > CHARGE.max * 0.45 &&
    Math.abs(best.steer) < 0.3 &&
    skill > 0.4;

  const insideEdge = Math.hypot(glider.x, glider.z) < arenaUniforms.lim.value - 9;
  if (!drowsy && best.room < 11 && glider.charge >= PHASE.cost && insideEdge && Math.random() < skill * 0.7)
    startPhase(glider);
}
