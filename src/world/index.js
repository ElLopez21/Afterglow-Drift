import { createBowl, createClosingEdge } from './bowl.js';
import { createCity } from './city.js';
import { createJellyfish } from './jellyfish.js';
import { createLanterns } from './lanterns.js';
import { createSky } from './sky.js';
import { createTraffic } from './traffic.js';
import { createWater } from './water.js';

/** Build all the scenery. */
export function createWorld() {
  createSky();
  createCity();
  createJellyfish();
  createTraffic();
  createLanterns();
  createClosingEdge();
  createBowl();
  createWater();
}
