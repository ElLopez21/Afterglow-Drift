import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLOOR_RADIUS, RIM_DISTANCE, RIM_HEIGHT, WALL_RADIUS } from '../src/config.js';
import { bend, lift, travel } from '../src/core/arena.js';

const close = (actual, expected, tolerance = 1e-6) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not close to ${expected}`);

test('the floor is flat', () => {
  const point = lift(20, -30, 2);
  assert.deepEqual([point.px, point.py, point.pz], [20, 2, -30]);
});

test('the rim is at the top of a vertical wall', () => {
  const point = lift(RIM_DISTANCE, 0);
  close(point.px, WALL_RADIUS);
  close(point.py, RIM_HEIGHT);
  close(point.nx, -1);
});

test('the surface has no step where the curve begins', () => {
  const before = lift(FLOOR_RADIUS - 0.001, 0);
  const after = lift(FLOOR_RADIUS + 0.001, 0);
  close(before.px, after.px, 0.01);
  close(before.py, after.py, 0.01);
});

test('travel covers the same 3D distance everywhere', () => {
  for (const distance of [40, FLOOR_RADIUS + 7, FLOOR_RADIUS + 22, RIM_DISTANCE - 10]) {
    for (const heading of [0, 0.7, 2, 4]) {
      const from = lift(distance, 0);
      const next = travel(distance, 0, heading, 0.01);
      const to = lift(next.x, next.z);
      close(Math.hypot(to.px - from.px, to.py - from.py, to.pz - from.pz), 0.01, 1e-4);
    }
  }
});

test('a glider crossing the wall sideways stays at the same height', () => {
  const start = RIM_DISTANCE - 10;
  let position = { x: start, z: 0, heading: 0 };
  for (let i = 0; i < 2000; i++) position = travel(position.x, position.z, position.heading, 0.05);
  close(Math.hypot(position.x, position.z), start, 0.1);
});

test('bend keeps directions at unit length', () => {
  const direction = bend(lift(FLOOR_RADIUS + 20, 40), Math.sin(1), Math.cos(1));
  close(Math.hypot(...direction), 1);
});
