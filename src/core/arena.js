import { CURVE_RADIUS, FLOOR_RADIUS, WALL_START } from '../config.js';
import { clamp } from './math.js';

/**
 * The curved arena.
 *
 * Game logic runs on a flat map of the bowl, where distance from the centre is
 * distance travelled along the surface. Collisions and steering stay 2D, and
 * `lift` turns a map point into a 3D one when something needs to be drawn.
 */

/** Surface angle at a map distance: 0 on the floor, PI / 2 on the wall. */
export const slopeAt = (distance) => clamp((distance - FLOOR_RADIUS) / CURVE_RADIUS, 0, Math.PI / 2);

/**
 * Map point to 3D.
 * Returns position (px, py, pz), surface normal (nx, ny, nz), the outward map
 * direction (ux, uz), and the cosine and sine of the slope.
 */
export function lift(x, z, height = 0) {
  const distance = Math.hypot(x, z);
  if (distance <= FLOOR_RADIUS) {
    return { px: x, py: height, pz: z, nx: 0, ny: 1, nz: 0, ux: 1, uz: 0, cos: 1, sin: 0 };
  }
  const slope = slopeAt(distance);
  const cos = Math.cos(slope);
  const sin = Math.sin(slope);
  const ux = x / distance;
  const uz = z / distance;
  const radius = FLOOR_RADIUS + CURVE_RADIUS * sin - sin * height;
  const y = CURVE_RADIUS * (1 - cos) + Math.max(0, distance - WALL_START) + cos * height;
  return { px: ux * radius, py: y, pz: uz * radius, nx: -ux * sin, ny: cos, nz: -uz * sin, ux, uz, cos, sin };
}

/** Turn a map direction (x, z), plus an amount along the normal, into a 3D vector at a lifted point. */
export function bend(point, x, z, alongNormal = 0) {
  const outward = x * point.ux + z * point.uz;
  const sideways = z * point.ux - x * point.uz;
  return [
    point.ux * point.cos * outward - point.uz * sideways + point.nx * alongNormal,
    point.sin * outward + point.ny * alongNormal,
    point.uz * point.cos * outward + point.ux * sideways + point.nz * alongNormal,
  ];
}

/** Move `length` along the surface. The heading is corrected so the path stays straight on the curve. */
export function travel(x, z, heading, length) {
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  const distance = Math.hypot(x, z);
  if (distance <= FLOOR_RADIUS) return { x: x + sin * length, z: z + cos * length, heading };

  const slope = slopeAt(distance);
  const radius = FLOOR_RADIUS + CURVE_RADIUS * Math.sin(slope);
  const ux = x / distance;
  const uz = z / distance;
  const outward = sin * ux + cos * uz;
  const sideways = cos * ux - sin * uz;
  // The map stretches circles on the wall, so sideways movement is scaled to match.
  const stretched = (sideways * length * distance) / radius;
  return {
    x: x + ux * outward * length - uz * stretched,
    z: z + uz * outward * length + ux * stretched,
    heading: heading - ((sideways * length) / radius) * (1 - Math.cos(slope)),
  };
}
