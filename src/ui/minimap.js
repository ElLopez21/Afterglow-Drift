import { FLOOR_RADIUS, GLIDER_COLORS, RIM_DISTANCE } from '../config.js';
import { TAU } from '../core/math.js';
import { state } from '../core/state.js';
import { geyserPhase, poseAt } from '../core/obstacles.js';
import { fireflies } from '../entities/fireflies.js';
import { arenaUniforms } from '../render/materials.js';
import { byId } from './dom.js';

const SIZE = 300;
const CENTER = SIZE / 2;
const SCALE = 142 / RIM_DISTANCE;

const context = byId('map').getContext('2d');
const toX = (x) => CENTER - x * SCALE;
const toY = (z) => CENTER - z * SCALE;

function circle(x, y, radius) {
  context.beginPath();
  context.arc(x, y, radius, 0, TAU);
}

function drawObstacles() {
  context.fillStyle = context.strokeStyle = '#ff8a1f';
  for (const obstacle of state.obstacles) {
    const { x, z, angle } = poseAt(obstacle, state.clock);
    if (obstacle.kind === 'bar') {
      const dx = Math.sin(angle) * obstacle.length;
      const dz = Math.cos(angle) * obstacle.length;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(toX(x - dx), toY(z - dz));
      context.lineTo(toX(x + dx), toY(z + dz));
      context.stroke();
      continue;
    }
    circle(toX(x), toY(z), Math.max(3, obstacle.r * SCALE));
    if (obstacle.kind !== 'geyser' || geyserPhase(obstacle, state.clock).erupting) {
      context.fill();
    } else {
      context.lineWidth = 1.5;
      context.stroke();
    }
  }
}

export function drawMinimap() {
  context.clearRect(0, 0, SIZE, SIZE);
  context.fillStyle = '#0b0618b0';
  circle(CENTER, CENTER, 148);
  context.fill();

  // The edge, then a dashed line where the floor starts to curve up.
  context.strokeStyle = arenaUniforms.hot.value ? '#ff5f9e' : '#c9b6ff';
  context.lineWidth = 3;
  circle(CENTER, CENTER, arenaUniforms.lim.value * SCALE);
  context.stroke();
  context.strokeStyle = '#8a6fd0';
  context.lineWidth = 2;
  context.setLineDash([7, 7]);
  circle(CENTER, CENTER, FLOOR_RADIUS * SCALE);
  context.stroke();
  context.setLineDash([]);

  drawObstacles();

  context.fillStyle = '#ffe7a8';
  for (const { x, z } of fireflies) context.fillRect(toX(x) - 3, toY(z) - 3, 6, 6);

  for (const glider of state.gliders) {
    if (!glider.alive) continue;
    const { trail } = glider;
    context.strokeStyle = context.fillStyle = GLIDER_COLORS[glider.index];
    if (glider.claimedTime > 0) context.strokeStyle = GLIDER_COLORS[0];
    context.lineWidth = glider.isPlayer ? 4 : 3;
    context.beginPath();
    for (let i = 0; i < trail.length; i += 6) context.lineTo(toX(trail[i]), toY(trail[i + 1]));
    context.lineTo(toX(glider.x), toY(glider.z));
    context.stroke();
    circle(toX(glider.x), toY(glider.z), glider.isPlayer ? 8 : 6);
    context.fill();
  }
}
