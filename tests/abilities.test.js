import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ABILITIES, CRAFTS, RIDERS } from '../src/config.js';
import { newestWithin } from '../src/core/trail.js';
import { SPLASH_ART } from '../src/ui/splashArt.js';

const trail = () => [0, 0, 10, 0, 20, 0, 30, 0];

test('every glider has a rider with an ability and splash art', () => {
  assert.equal(RIDERS.length, CRAFTS.length);
  assert.equal(SPLASH_ART.length, CRAFTS.length);
  for (const rider of RIDERS) assert.ok(ABILITIES[rider.ability], rider.name);
});

test('newestWithin finds the point closest to the glider', () => {
  assert.equal(newestWithin(trail(), 0, 0, 12), 4);
  assert.equal(newestWithin(trail(), 0, 0, 100), 8);
  assert.equal(newestWithin(trail(), 0, 50, 5), 0);
});
