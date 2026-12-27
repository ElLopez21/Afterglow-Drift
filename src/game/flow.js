import { ARENAS, arenaFor, GLIDER_COLORS, LIVES, MAX_GLIDERS, RIM_DISTANCE, SCORE, SPECIAL } from '../config.js';
import { sound } from '../audio/sound.js';
import { TAU } from '../core/math.js';
import { buildObstacles } from '../core/obstacles.js';
import { prefersReducedMotion, state } from '../core/state.js';
import { load, save } from '../core/storage.js';
import { fireflies, placeFirefly } from '../entities/fireflies.js';
import { createGlider, removeGlider } from '../entities/glider.js';
import { createGliderMesh } from '../entities/gliderMesh.js';
import { showObstacles } from '../entities/obstacles.js';
import { shatter } from '../entities/particles.js';
import { hideShockwave } from '../entities/shockwave.js';
import { resetCamera } from '../render/camera.js';
import { arenaUniforms } from '../render/materials.js';
import { setArenaColors, world } from '../render/renderer.js';
import { hideSplash } from '../ui/splash.js';
import { hidePanel, renderRivals, setHudVisible, showBest, showMessage, showNotice, showPanel } from '../ui/hud.js';

/** Everything that moves the game from one screen or heat to the next. */

const START_DISTANCE = 112;

function clearStage() {
  state.gliders.forEach(removeGlider);
  state.gliders = [];
  state.focus = 0;
  hideShockwave();
  hideSplash();
  sound.hush();
  state.obstacles = [];
  showObstacles([]);
  if (state.showcase) world.remove(state.showcase);
  state.showcase = null;
  arenaUniforms.gp.value.forEach((position) => position.set(0, 0, 0, 0));
  arenaUniforms.lim.value = RIM_DISTANCE;
  arenaUniforms.hot.value = 0;
}

export function startHeat() {
  clearStage();
  Object.assign(state, { mode: 'count', countdown: 3.2, clock: 0, graze: 0, timeScale: 1, paused: false });

  const { arena, pace } = arenaFor(state.heat);
  setArenaColors(arena);
  const count = Math.min(3 + Math.floor((state.heat - 1) * 0.6), MAX_GLIDERS);
  for (let index = 0; index < count; index++) {
    const angle = -Math.PI / 2 + (index / count) * TAU;
    state.gliders.push(
      createGlider({
        index,
        kind: index ? (index + state.heat) % 3 : state.craftIndex,
        x: Math.cos(angle) * START_DISTANCE,
        z: Math.sin(angle) * START_DISTANCE,
        heading: Math.atan2(-Math.cos(angle), -Math.sin(angle)) + 0.35,
      }),
    );
  }
  state.obstacles = buildObstacles(arena.layout, pace, state.gliders);
  showObstacles(state.obstacles);
  fireflies.forEach(placeFirefly);
  resetCamera();
  sound.level = 1;
  setHudVisible(true);
  showMessage(arena.name, `Heat ${state.heat}, ${count - 1} rivals`);
}

/** Advance the 3, 2, 1 and start the heat. */
export function tickCountdown(dt) {
  const before = Math.ceil(state.countdown);
  state.countdown -= dt;
  const now = Math.ceil(state.countdown);
  if (state.countdown <= 0) {
    state.mode = 'play';
    showMessage('Glow!', '', 0.7);
    showNotice(arenaFor(state.heat).arena.hint, 4.5);
    sound.sfx('go');
  } else if (now < before && now <= 3) {
    sound.sfx('tick');
    if (now < 3) showMessage(String(now));
  }
}

export function eliminate(glider) {
  if (!glider.alive) return;
  glider.alive = false;
  glider.mesh.visible = false;
  shatter(glider);

  if (glider.isPlayer) {
    sound.sfx('boom');
    sound.level = 0;
    state.lives--;
    Object.assign(state, { mode: 'down', wait: 2.1, timeScale: 0.3, shake: prefersReducedMotion ? 0 : 1.6 });
    showMessage('Shattered', ['', 'One light left'][state.lives] ?? state.lives + ' lights left');
  } else {
    sound.sfx('pop');
    if (state.mode === 'play') {
      state.score += SCORE.rivalDown;
      state.special = Math.min(SPECIAL.max, state.special + SPECIAL.rivalDownGain);
      showNotice('Rival down  +' + SCORE.rivalDown, 1.4);
      if (!state.gliders.some((other) => !other.isPlayer && other.alive)) winHeat();
    }
  }
  renderRivals();
}

function winHeat() {
  const bonus = SCORE.heatClear * state.heat;
  state.score += bonus;
  state.mode = 'won';
  state.wait = 2.8;
  sound.sfx('win');
  showMessage(`Heat ${state.heat} clear`, '+' + bonus);
}

/** After a win or a crash, wait a moment and move on. */
export function tickIntermission(dt) {
  state.wait -= dt;
  if (state.wait > 0) return;
  if (state.mode === 'won') {
    state.heat++;
    startHeat();
  } else if (state.lives > 0) {
    startHeat();
  } else {
    endGame();
  }
}

function endGame() {
  state.mode = 'over';
  const score = Math.floor(state.score);
  const best = load('best', 0);
  const isBest = score > best;
  if (isBest) save('best', score);
  showMessage('');
  showPanel({
    title: 'Lights out',
    facts: [
      ['Score', score.toLocaleString()],
      ['Heat reached', state.heat],
      ['Best', Math.max(best, score).toLocaleString()],
    ],
    text: isBest ? 'That is your new best.' : '',
    action: 'Race again',
    onAction: newGame,
  });
}

export function newGame() {
  sound.init();
  Object.assign(state, { heat: 1, score: 0, lives: LIVES, special: SPECIAL.start });
  startHeat();
}

export function showTitle() {
  clearStage();
  state.mode = 'title';
  state.paused = false;
  sound.level = 0;
  setHudVisible(false);
  setArenaColors(ARENAS[0]);

  state.showcase = createGliderMesh(state.craftIndex, GLIDER_COLORS[0]);
  state.showcase.position.y = 1.7;
  state.showcase.userData.hull.rotation.set(-0.12, 2.5, 0);
  arenaUniforms.gp.value[0].set(0, 0, 0, 1);
  showBest(load('best', 0));
}

export function setPaused(paused) {
  if (state.mode !== 'play' && state.mode !== 'count') return;
  state.paused = paused;
  sound.holdVoice(paused);
  sound.level = paused ? 0 : 1;
  if (!paused) {
    hidePanel();
    return;
  }
  showPanel({
    title: 'Paused',
    facts: [
      ['Score', Math.floor(state.score).toLocaleString()],
      ['Heat', state.heat],
    ],
    action: 'Resume',
    onAction: () => setPaused(false),
  });
}
