import { CRAFTS } from '../config.js';
import { sound } from '../audio/sound.js';
import { state } from '../core/state.js';
import { save } from '../core/storage.js';
import { startPhase } from '../entities/glider.js';
import { newGame, setPaused, showTitle } from '../game/flow.js';
import { nextView } from '../render/camera.js';
import { byId } from './dom.js';
import { input } from './input.js';

/** Connects keys, buttons and touch controls to the game. */

const DRIVE_KEYS = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'boost',
  KeyW: 'boost',
  ShiftLeft: 'boost',
  ShiftRight: 'boost',
};

const inMenu = () => state.mode === 'title' || state.mode === 'over' || state.paused;

function phasePlayer() {
  if (state.mode === 'play' && !state.paused) startPhase(state.gliders[0]);
}

/** The gamepad's main button does whatever makes sense right now. */
export function mainAction() {
  if (state.paused) setPaused(false);
  else if (state.mode === 'play') phasePlayer();
  else if (state.mode === 'title' || state.mode === 'over') newGame();
}

function setSound(on) {
  sound.set(on);
  byId('snd').textContent = on ? 'Sound on' : 'Sound off';
  byId('snd').setAttribute('aria-pressed', on);
}

function chooseCraft(index) {
  state.craftIndex = index;
  save('craft', index);
  [...byId('crafts').children].forEach((button, i) => button.setAttribute('aria-pressed', i === index));
  byId('blurb').textContent = CRAFTS[index].text;
  showTitle();
}

function onKeyDown(event) {
  const control = DRIVE_KEYS[event.code];
  if (control) {
    if (!inMenu()) {
      input.hold('keyboard', control, true);
      event.preventDefault();
    } else if (state.mode === 'title' && (event.code === 'ArrowLeft' || event.code === 'ArrowRight')) {
      const step = event.code === 'ArrowLeft' ? CRAFTS.length - 1 : 1;
      chooseCraft((state.craftIndex + step) % CRAFTS.length);
    }
    return;
  }
  if (event.repeat) return;
  switch (event.code) {
    case 'Space':
      if (inMenu()) return;
      event.preventDefault();
      phasePlayer();
      break;
    case 'KeyC':
      nextView();
      break;
    case 'KeyM':
      setSound(!sound.on);
      break;
    case 'KeyP':
    case 'Escape':
      setPaused(!state.paused);
      break;
    case 'Enter':
      if (state.mode === 'title' && !(event.target instanceof HTMLButtonElement)) newGame();
      break;
  }
}

function setUpKeyboard() {
  addEventListener('keydown', onKeyDown);
  addEventListener('keyup', (event) => {
    const control = DRIVE_KEYS[event.code];
    if (control) input.hold('keyboard', control, false);
  });
  addEventListener('blur', () => {
    input.releaseKeys();
    setPaused(true);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) setPaused(true);
  });
}

function setUpTouch() {
  if (matchMedia('(pointer:coarse)').matches) {
    document.body.classList.add('touch');
    byId('touch').hidden = false;
    byId('keys').textContent =
      'Hold ‹ and › to steer. Hold Boost to go faster, and tap Phase to slip through a ribbon.';
  }
  for (const [id, control] of [
    ['tl', 'left'],
    ['tr', 'right'],
    ['tb', 'boost'],
  ]) {
    const button = byId(id);
    const release = () => input.hold('touch', control, false);
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      input.hold('touch', control, true);
    });
    // Touch pointers are captured by the button automatically, so these always arrive.
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
  }
  byId('tp').addEventListener('pointerdown', (event) => {
    event.preventDefault();
    phasePlayer();
  });
}

function setUpMenus() {
  const buttons = CRAFTS.map((craft, index) => {
    const button = document.createElement('button');
    button.textContent = craft.name;
    button.addEventListener('click', () => chooseCraft(index));
    return button;
  });
  byId('crafts').replaceChildren(...buttons);

  byId('snd').addEventListener('click', () => setSound(!sound.on));
  byId('pb').addEventListener('click', showTitle);
  byId('pz').addEventListener('click', (event) => {
    event.currentTarget.blur();
    setPaused(!state.paused);
  });

  const start = byId('start');
  start.disabled = false;
  start.textContent = 'Start racing';
  start.addEventListener('click', () => {
    start.blur();
    newGame();
  });
}

export function setUpControls() {
  setUpKeyboard();
  setUpTouch();
  setUpMenus();
  setSound(sound.on);
  chooseCraft(state.craftIndex);
}
