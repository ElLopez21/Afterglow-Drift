/** Every number you are likely to tune lives here. */

/** Arena shape: a flat floor, a quarter-pipe, then a short vertical wall up to the rim. */
export const FLOOR_RADIUS = 132;
export const CURVE_RADIUS = 36;
/** Distance from the centre to the rim, measured along the surface. */
export const RIM_DISTANCE = 205;
export const WALL_RADIUS = FLOOR_RADIUS + CURVE_RADIUS;
/** Surface distance at which the quarter-pipe becomes vertical. */
export const WALL_START = FLOOR_RADIUS + (CURVE_RADIUS * Math.PI) / 2;
export const RIM_HEIGHT = CURVE_RADIUS + RIM_DISTANCE - WALL_START;

export const CLOSING = { warnAt: 38, startAt: 42, speed: 3.2, minRadius: 48 };

export const FLIGHT = {
  baseSpeed: 38,
  speedPerHeat: 0.7,
  boostMultiplier: 1.65,
  climbDrag: 16,
  hoverHeight: 1.65,
  noseOffset: 1.5,
};

export const CHARGE = { start: 60, max: 100, regen: 4.5, boostDrain: 24, grazeGain: 18, fireflyGain: 28 };
export const PHASE = { cost: 35, duration: 1 };

export const TRAIL = { maxPoints: 600, spacing: 1.25, startPoints: 150, pointsPerFirefly: 16, height: 2.5 };

export const SCORE = { perSecond: 10, grazePerSecond: 60, firefly: 50, rivalDown: 250, heatClear: 500 };
export const LIVES = 3;
export const MAX_GLIDERS = 6;
export const FIREFLY_COUNT = 15;

/**
 * One arena per heat. After the last one they start again from the second, with everything moving
 * faster by `ARENA_PACE_STEP` each time round.
 *
 * layout is one of LAYOUTS in core/obstacles.js. The colours run from cool to hot: `lines` for the
 * floor and the top of the walls, `haze` for the distance and `horizon` for the sky.
 */
export const ARENAS = [
  {
    name: 'Glass garden',
    hint: 'Steer around the pillars. Phasing only works on ribbons.',
    layout: 'garden',
    lines: ['#6b33bf', '#3399bf'],
    haze: '#210b38',
    horizon: '#6b175c',
  },
  {
    name: 'Tower forest',
    hint: 'The gaps are tight, and ribbons close them.',
    layout: 'forest',
    lines: ['#1f7fc4', '#2fd0a8'],
    haze: '#07203c',
    horizon: '#0f4f78',
  },
  {
    name: 'Turnstiles',
    hint: 'Follow the bars around, or cut behind them.',
    layout: 'turnstiles',
    lines: ['#4a4fe0', '#c04fd8'],
    haze: '#14103f',
    horizon: '#4a2a9c',
  },
  {
    name: 'Slow orbit',
    hint: 'The rings turn in opposite directions.',
    layout: 'orbit',
    lines: ['#c42f9c', '#7a5cff'],
    haze: '#330a33',
    horizon: '#9c1f70',
  },
  {
    name: 'Geyser field',
    hint: 'When a ring fills up, get out of it.',
    layout: 'geysers',
    lines: ['#c42a4e', '#d06a9a'],
    haze: '#3a0a1c',
    horizon: '#a82a38',
  },
  {
    name: 'Meltdown',
    hint: 'Everything at once.',
    layout: 'meltdown',
    lines: ['#d8241c', '#ff7a5c'],
    haze: '#420a08',
    horizon: '#d03a18',
  },
];
export const ARENA_PACE_STEP = 0.25;

/** The arena for a heat, and how fast it moves. */
export function arenaFor(heat) {
  if (heat <= ARENAS.length) return { arena: ARENAS[heat - 1], pace: 1 };
  const later = heat - ARENAS.length - 1;
  const round = 1 + Math.floor(later / (ARENAS.length - 1));
  return { arena: ARENAS[1 + (later % (ARENAS.length - 1))], pace: 1 + round * ARENA_PACE_STEP };
}

/** Index 0 is the player. */
export const GLIDER_COLORS = ['#d6ff3d', '#ff3d8b', '#9a6bff', '#2dffb0', '#f0ecff', '#ff4343'];

export const CRAFTS = [
  { name: 'Ray', text: 'Rides the Ray, a smooth all-rounder.', turn: 2.15, boost: 1, phase: 1 },
  { name: 'Moth', text: 'Rides the Moth, which can turn on a dime.', turn: 2.65, boost: 0.82, phase: 1 },
  { name: 'Needle', text: 'Rides the Needle, built for a straight line.', turn: 1.85, boost: 1.2, phase: 1.35 },
];

/** The special ability meter runs from 0 to 100 and carries over between heats. */
export const SPECIAL = {
  start: 50,
  max: 100,
  perSecond: 2,
  grazeGain: 16,
  fireflyGain: 18,
  rivalDownGain: 15,
  /** Slow motion as the ability starts, so there is time to see it: real seconds, and how slow. */
  focusTime: 0.55,
  focusScale: 0.3,
};

export const ABILITIES = {
  /**
   * A wave that claims the ribbons of rivals it reaches for `claim` seconds: the player flies through
   * them and her own, but rivals still crash into them. Rivals caught in it are stunned for `stun` seconds.
   */
  undertow: { radius: 95, speed: 110, claim: 4, stun: 2 },
  /** Rivals fly slowly, steer badly and react late. `thinkDelay` is the seconds between their decisions. */
  lullaby: { duration: 5, speed: 0.6, turn: 0.3, thinkDelay: 0.5 },
  /**
   * A dash that shatters rivals on contact. Ribbons and obstacles still shatter the player.
   * It curves towards a rival within `homingRange` when nothing is in the way, turning at up to
   * `homing` radians per second.
   */
  threadcutter: { duration: 2, speed: 1.9, hitDistance: 5, homingRange: 90, homing: 1.8 },
};

/** One rider per glider in CRAFTS, in the same order. */
export const RIDERS = [
  {
    name: 'Marea',
    ability: 'undertow',
    title: 'Undertow',
    text: 'Claim nearby ribbons for four seconds. You fly through them, rivals still shatter.',
    colors: ['#35d6c1', '#27407f'],
  },
  {
    name: 'Miri',
    ability: 'lullaby',
    title: 'Dust Lullaby',
    text: 'Moon dust makes every rival slow and clumsy for five seconds.',
    colors: ['#ffb35c', '#a9474f'],
  },
  {
    name: 'Pinn',
    ability: 'threadcutter',
    title: 'Threadcutter',
    text: 'Dash at the rival ahead and shatter anyone you hit. Ribbons can still shatter you.',
    colors: ['#ff3f5e', '#7d0f3d'],
  },
];
