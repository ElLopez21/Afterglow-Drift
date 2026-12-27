import { TAU } from './math.js';

/**
 * Obstacle shapes and movement, in map coordinates.
 *
 * Every obstacle is a pure function of the heat's clock, so rivals can look ahead and see where it
 * will be. For collisions each one is a line with a thickness; a round one is a line with no length.
 *
 * pillar  { x, z, r }                              stands still
 * bar     { x, z, length, r, angle, spin }         turns around its middle
 * orb     { orbit, r, angle, spin }                circles the centre
 * geyser  { x, z, r, period, offset }              only solid while it erupts
 */

/** Share of a geyser's cycle spent warning, and then erupting. The rest is quiet. */
export const GEYSER = { warning: 0.3, eruption: 0.3 };

/** Where a geyser is in its cycle: `warning` rises from 0 to 1, then `erupting` is true. */
export function geyserPhase(obstacle, time) {
  const cycle = (((time + obstacle.offset) / obstacle.period) % 1) + (time + obstacle.offset < 0 ? 1 : 0);
  const quiet = 1 - GEYSER.warning - GEYSER.eruption;
  return {
    warning: cycle < quiet ? 0 : Math.min(1, (cycle - quiet) / GEYSER.warning),
    erupting: cycle >= quiet + GEYSER.warning,
  };
}

/** Middle and direction of an obstacle at a moment. */
export function poseAt(obstacle, time) {
  const angle = (obstacle.angle ?? 0) + (obstacle.spin ?? 0) * time;
  if (obstacle.kind === 'orb') {
    return { x: Math.cos(angle) * obstacle.orbit, z: Math.sin(angle) * obstacle.orbit, angle };
  }
  return { x: obstacle.x, z: obstacle.z, angle };
}

/** Distance from a point to an obstacle's surface. Negative inside, Infinity when it is not solid. */
export function clearance(obstacle, time, x, z) {
  if (obstacle.kind === 'geyser' && !geyserPhase(obstacle, time).erupting) return Infinity;
  const pose = poseAt(obstacle, time);
  let dx = x - pose.x;
  let dz = z - pose.z;
  if (obstacle.kind === 'bar') {
    const sin = Math.sin(pose.angle);
    const cos = Math.cos(pose.angle);
    const along = Math.max(-obstacle.length, Math.min(obstacle.length, dx * sin + dz * cos));
    dx -= sin * along;
    dz -= cos * along;
  }
  return Math.hypot(dx, dz) - obstacle.r;
}

/** Distance to the closest solid obstacle. */
export function nearestObstacle(obstacles, time, x, z) {
  let nearest = Infinity;
  for (const obstacle of obstacles) nearest = Math.min(nearest, clearance(obstacle, time, x, z));
  return nearest;
}

/** How far a glider of a given size can fly along a direction before it touches an obstacle. */
export function castObstacles(obstacles, time, x, z, dx, dz, maxDistance, size) {
  let nearest = maxDistance;
  for (const obstacle of obstacles) {
    let travelled = 0;
    // Step forward by the free distance each time. It cannot overshoot.
    for (let i = 0; i < 14 && travelled < nearest; i++) {
      const gap = clearance(obstacle, time, x + dx * travelled, z + dz * travelled) - size;
      if (gap < 0.15) {
        nearest = travelled;
        break;
      }
      travelled += gap;
    }
  }
  return nearest;
}

const ring = (count, distance, make, turn = 0) =>
  Array.from({ length: count }, (_, i) => {
    const angle = ((i + turn) / count) * TAU;
    return make(Math.cos(angle) * distance, Math.sin(angle) * distance, i, angle);
  });

const pillar = (r) => (x, z) => ({ kind: 'pillar', x, z, r });
const bar = (length, spin) => (x, z, i, angle) => ({
  kind: 'bar',
  x,
  z,
  length,
  r: 1.3,
  angle: angle ?? 0,
  spin: (i ?? 0) % 2 ? -spin : spin,
});
const orbs = (count, orbit, r, spin) =>
  ring(count, orbit, (_x, _z, _i, angle) => ({ kind: 'orb', orbit, r, angle, spin }));
const geyser = (r, period) => (x, z, i) => ({ kind: 'geyser', x, z, r, period, offset: (i * 0.37 * period) % period });

/** Obstacle layouts, named by the arenas in config.js. */
export const LAYOUTS = {
  garden: () => [...ring(6, 62, pillar(4.5))],
  forest: () => [
    ...ring(5, 40, pillar(3.6)),
    ...ring(9, 86, (x, z, i) => pillar(i % 3 ? 3.6 : 6.5)(x, z), 0.5),
    ...ring(6, 122, pillar(3)),
    ...ring(8, 166, pillar(3.4), 0.5),
  ],
  turnstiles: () => [bar(19, 0.55)(0, 0), ...ring(5, 80, bar(17, 0.8), 0.25), ...ring(5, 164, bar(11, 0.9), 0.75)],
  orbit: () => [pillar(8)(0, 0), ...orbs(3, 46, 5, 0.34), ...orbs(5, 88, 5.5, -0.24), ...orbs(6, 146, 5, 0.17)],
  geysers: () => [
    ...ring(5, 38, geyser(7.5, 5.2)),
    ...ring(9, 82, geyser(9, 6), 0.5),
    ...ring(8, 122, geyser(7.5, 5.6)),
    ...ring(8, 168, geyser(8, 6.4), 0.5),
  ],
  meltdown: () => [
    bar(20, 0.75)(0, 0),
    ...orbs(4, 58, 5, -0.4),
    ...ring(7, 92, geyser(8.5, 4.8), 0.3),
    ...ring(7, 122, pillar(3.4), 0.8),
    ...orbs(5, 166, 5, 0.18),
  ],
};

/**
 * Build a layout at a given pace. Obstacles too close to where a glider starts, or to the first
 * stretch it flies, are left out. `starts` is a list of { x, z, heading }.
 */
export function buildObstacles(layout, pace, starts = []) {
  const all = LAYOUTS[layout]().map((obstacle) => ({
    ...obstacle,
    ...(obstacle.spin && { spin: obstacle.spin * pace }),
    ...(obstacle.period && { period: obstacle.period / Math.sqrt(pace) }),
  }));
  return all.filter((obstacle) =>
    starts.every(({ x, z, heading }) => {
      for (let step = 0; step <= 40; step += 4) {
        const time = step / 38;
        const solid = obstacle.kind === 'geyser' ? { ...obstacle, kind: 'pillar' } : obstacle;
        if (clearance(solid, time, x + Math.sin(heading) * step, z + Math.cos(heading) * step) < 5) return false;
      }
      return true;
    }),
  );
}
