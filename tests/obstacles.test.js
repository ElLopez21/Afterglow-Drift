import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, arenaFor, MAX_GLIDERS } from '../src/config.js';
import { buildObstacles, castObstacles, clearance, geyserPhase, LAYOUTS, poseAt } from '../src/core/obstacles.js';

const pillar = { kind: 'pillar', x: 10, z: 0, r: 2 };

test('every arena has a layout', () => {
  for (const arena of ARENAS) assert.ok(LAYOUTS[arena.layout], arena.name);
});

test('arenas change every heat, then repeat faster without the first one', () => {
  for (let heat = 1; heat < 30; heat++) assert.notEqual(arenaFor(heat).arena, arenaFor(heat + 1).arena);
  assert.equal(arenaFor(6).pace, 1);
  assert.equal(arenaFor(7).arena, ARENAS[1]);
  assert.ok(arenaFor(7).pace > 1);
  assert.ok(arenaFor(12).pace > arenaFor(11).pace);
});

test('clearance measures to the surface', () => {
  assert.equal(clearance(pillar, 0, 0, 0), 8);
  const bar = { kind: 'bar', x: 0, z: 0, length: 10, r: 1, angle: 0, spin: Math.PI / 2 };
  assert.ok(Math.abs(clearance(bar, 0, 4, 5) - 3) < 1e-9);
  assert.ok(Math.abs(clearance(bar, 1, 5, 4) - 3) < 1e-9);
});

test('a ray stops at an obstacle and ignores one to the side', () => {
  assert.ok(Math.abs(castObstacles([pillar], 0, 0, 0, 1, 0, 50, 1) - 7) < 0.2);
  assert.equal(castObstacles([pillar], 0, 0, 0, 0, 1, 50, 1), 50);
});

test('geysers warn before they become solid', () => {
  const geyser = { kind: 'geyser', x: 0, z: 0, r: 5, period: 10, offset: 0 };
  assert.deepEqual(geyserPhase(geyser, 1), { warning: 0, erupting: false });
  assert.equal(clearance(geyser, 6, 0, 0), Infinity);
  assert.ok(geyserPhase(geyser, 6).warning > 0);
  assert.equal(clearance(geyser, 8, 0, 0), -5);
});

test('orbs stay on their orbit', () => {
  const { x, z } = poseAt({ kind: 'orb', orbit: 40, r: 5, angle: 1, spin: 0.3 }, 12);
  assert.ok(Math.abs(Math.hypot(x, z) - 40) < 1e-9);
});

test('nothing stands where a glider starts, and every arena keeps most of its obstacles', () => {
  for (const { layout } of ARENAS) {
    for (let count = 3; count <= MAX_GLIDERS; count++) {
      const starts = Array.from({ length: count }, (_, i) => {
        const angle = -Math.PI / 2 + (i / count) * Math.PI * 2;
        const [x, z] = [Math.cos(angle) * 112, Math.sin(angle) * 112];
        return { x, z, heading: Math.atan2(-x, -z) + 0.35 };
      });
      const obstacles = buildObstacles(layout, 1, starts);
      assert.ok(obstacles.length >= LAYOUTS[layout]().length * 0.5, `${layout} with ${count} gliders`);
      for (const { x, z } of starts) for (const o of obstacles) assert.ok(clearance(o, 0, x, z) >= 5);
    }
  }
});
