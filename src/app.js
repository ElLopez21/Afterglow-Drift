import { sound } from './audio/sound.js';
import { SPECIAL } from './config.js';
import { clamp } from './core/math.js';
import { state } from './core/state.js';
import { updateFireflies } from './entities/fireflies.js';
import { updateGliderVisuals } from './entities/glider.js';
import { updateObstacles } from './entities/obstacles.js';
import { loadRiders } from './entities/riderMesh.js';
import { updateParticles } from './entities/particles.js';
import { updateShockwave } from './entities/shockwave.js';
import { usePlayerSpecial } from './game/abilities.js';
import { startHeat, tickCountdown, tickIntermission } from './game/flow.js';
import { simulate } from './game/simulation.js';
import { updateCamera } from './render/camera.js';
import { renderFrame } from './render/postprocessing.js';
import { adaptQuality, resize, tickUniforms, updateBeat } from './render/renderer.js';
import { mainAction, setUpControls } from './ui/controls.js';
import { updateHud } from './ui/hud.js';
import { readGamepad } from './ui/input.js';
import { updateSplash } from './ui/splash.js';
import { createWorld } from './world/index.js';

const MAX_FRAME_TIME = 0.05;
/** Physics runs in steps no longer than this, so fast gliders cannot skip through ribbons. */
const MAX_STEP = 0.0125;

function updateMusic() {
  if (state.mode === 'down') {
    sound.level = 0;
    return;
  }
  const alive = state.gliders.filter((glider) => glider.alive).length;
  sound.level = (alive <= 2 && state.mode === 'play') || state.heat > 3 ? 2 : 1;
}

function updateGame(dt) {
  if (state.mode === 'count') {
    tickCountdown(dt);
    return;
  }
  const focused = state.focus > 0;
  state.focus = Math.max(0, state.focus - dt);
  const scaled = dt * state.timeScale * (focused ? SPECIAL.focusScale : 1);
  const steps = Math.ceil(scaled / MAX_STEP);
  for (let i = 0; i < steps; i++) simulate(scaled / steps);
  updateMusic();
  if (state.mode === 'won' || state.mode === 'down') tickIntermission(dt);
}

function updateVisuals(dt) {
  state.gliders.forEach((glider) => updateGliderVisuals(glider, dt));
  updateObstacles();
  updateFireflies(state.gliders.length > 0);
  updateParticles(dt);
  updateShockwave();
  updateSplash(dt);
  updateCamera(dt);
  updateBeat();
}

/** Advance everything by `dt` seconds. */
function advance(dt) {
  tickUniforms(dt);
  const running = state.mode !== 'title' && state.mode !== 'over' && !state.paused;
  if (running) updateGame(dt);
  if (!state.paused) updateVisuals(dt);
  updateHud(dt);
  sound.update();

  const player = state.gliders[0];
  sound.engine(player?.alive && !state.paused && state.mode === 'play' ? player.speed : null);
}

let lastTime = 0;
let looping = true;

function loop(time) {
  if (!looping) return;
  requestAnimationFrame(loop);
  const elapsed = (time - lastTime) / 1000;
  lastTime = time;
  adaptQuality(elapsed);
  readGamepad(mainAction, usePlayerSpecial);
  advance(clamp(elapsed, 0, MAX_FRAME_TIME));
  renderFrame();
}

await loadRiders();
createWorld();
resize();
setUpControls();
requestAnimationFrame(loop);

if (import.meta.env.DEV) {
  /** Console helpers for development. They are left out of the production build. */
  window.afterglow = {
    state,
    startAt(heat) {
      state.heat = heat;
      state.lives = 3;
      startHeat();
    },
    autopilot(on) {
      state.autopilot = on;
    },
    /** Fill the meter and use the rider's special ability. */
    special() {
      state.special = SPECIAL.max;
      usePlayerSpecial();
    },
    stop() {
      looping = false;
    },
    step(seconds, dt = 1 / 60) {
      for (let i = 0; i < seconds / dt; i++) advance(dt);
    },
    render: renderFrame,
  };
}
