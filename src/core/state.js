import { CRAFTS, LIVES, SPECIAL } from '../config.js';
import { clamp } from './math.js';
import { load } from './storage.js';

/**
 * Shared game state.
 * mode: 'title' | 'count' | 'play' | 'won' | 'down' | 'over'
 */
export const state = {
  mode: 'title',
  paused: false,
  /** Let the computer fly the player's glider (used in development). */
  autopilot: false,
  craftIndex: clamp(load('craft', 0) | 0, 0, CRAFTS.length - 1),
  /** All gliders in the heat. Index 0 is the player. */
  gliders: [],
  /** What stands in the arena this heat. See core/obstacles.js. */
  obstacles: [],
  /** The glider on display on the title screen. */
  showcase: null,
  heat: 1,
  score: 0,
  lives: LIVES,
  /** Seconds since the heat started. */
  clock: 0,
  countdown: 0,
  /** Seconds until the next heat or retry. */
  wait: 0,
  timeScale: 1,
  /** Special ability meter, 0 to SPECIAL.max. */
  special: SPECIAL.start,
  /** Real seconds of slow motion left after a special ability starts. */
  focus: 0,
  /** 0 to 1, how close the player is to a ribbon right now. */
  graze: 0,
  shake: 0,
  cameraView: 0,
  /** Jump the camera into place on the next frame instead of easing. */
  snapCamera: true,
};

export const prefersReducedMotion = matchMedia('(prefers-reduced-motion:reduce)').matches;
