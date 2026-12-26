/** Every number you are likely to tune lives here. */

/** Arena shape: a flat floor, a quarter-pipe, then a short vertical wall up to the rim. */
export const FLOOR_RADIUS = 88;
export const CURVE_RADIUS = 30;
/** Distance from the centre to the rim, measured along the surface. */
export const RIM_DISTANCE = 150;
export const WALL_RADIUS = FLOOR_RADIUS + CURVE_RADIUS;
/** Surface distance at which the quarter-pipe becomes vertical. */
export const WALL_START = FLOOR_RADIUS + (CURVE_RADIUS * Math.PI) / 2;
export const RIM_HEIGHT = CURVE_RADIUS + RIM_DISTANCE - WALL_START;

export const CLOSING = { warnAt: 31, startAt: 35, speed: 2.2, minRadius: 38 };

export const FLIGHT = {
  baseSpeed: 34,
  speedPerHeat: 0.7,
  boostMultiplier: 1.65,
  climbDrag: 16,
  hoverHeight: 1.65,
  noseOffset: 1.5,
};

export const CHARGE = { start: 60, max: 100, regen: 4.5, boostDrain: 24, grazeGain: 18, fireflyGain: 28 };
export const PHASE = { cost: 35, duration: 1 };

export const TRAIL = { maxPoints: 460, spacing: 1.25, startPoints: 110, pointsPerFirefly: 14, height: 2.5 };

export const SCORE = { perSecond: 10, grazePerSecond: 60, firefly: 50, rivalDown: 250, heatClear: 500 };
export const LIVES = 3;
export const MAX_GLIDERS = 6;
export const FIREFLY_COUNT = 8;

/** Index 0 is the player. */
export const GLIDER_COLORS = ['#d6ff3d', '#ff3d8b', '#9a6bff', '#2dffb0', '#f0ecff', '#ff4343'];

export const CRAFTS = [
  { name: 'Ray', text: 'Balanced. Smooth turns and a steady charge.', turn: 2.15, boost: 1, phase: 1 },
  { name: 'Moth', text: 'Tightest turns of the three, with a gentler boost.', turn: 2.65, boost: 0.82, phase: 1 },
  { name: 'Needle', text: 'Fastest boost and a longer phase, but it turns wide.', turn: 1.85, boost: 1.2, phase: 1.35 },
];
