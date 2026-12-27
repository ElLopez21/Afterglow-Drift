/** Trails are flat lists of map points: x, z, x, z... oldest first. */

/** Entry just past the newest point within `radius` of (x, z), or 0 when none is that close. */
export function newestWithin(trail, x, z, radius) {
  for (let i = trail.length - 2; i >= 0; i -= 2) {
    if (Math.hypot(trail[i] - x, trail[i + 1] - z) <= radius) return i + 2;
  }
  return 0;
}
