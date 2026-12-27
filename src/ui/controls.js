import { CRAFTS, RIDERS } from '../config.js';
import { sound } from '../audio/sound.js';
import { state } from '../core/state.js';
import { save } from '../core/storage.js';
import { startPhase } from '../entities/glider.js';
import { usePlayerSpecial } from '../game/abilities.js';
import { newGame, setPaused, showTitle } from '../game/flow.js';
import { nextView } from '../render/camera.js';
import { EMBLEMS, FULL_ART, PORTRAITS } from './art.js';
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

/** Bars on the rider sheet, out of 5. Each stat runs from the lowest to the highest value shown here. */
const STATS = [
  ['Turning', 'turn', 1.6, 2.65],
  ['Boost', 'boost', 0.65, 1.2],
  ['Phase time', 'phase', 0.65, 1.35],
];

function statRows(craft) {
  return STATS.flatMap(([label, key, low, high]) => {
    const value = Math.round(1 + ((craft[key] - low) / (high - low)) * 4);
    const term = document.createElement('dt');
    term.textContent = label;
    const bars = document.createElement('dd');
    bars.setAttribute('role', 'img');
    bars.setAttribute('aria-label', `${value} out of 5`);
    for (let i = 0; i < 5; i++)
      bars.append(Object.assign(document.createElement('i'), { className: i < value ? 'on' : '' }));
    return [term, bars];
  });
}

function chooseCraft(index) {
  const rider = RIDERS[index];
  state.craftIndex = index;
  save('craft', index);
  [...byId('crafts').children].forEach((button, i) => button.setAttribute('aria-pressed', i === index));
  document.documentElement.style.setProperty('--rider', rider.colors[0]);
  document.documentElement.style.setProperty('--rider-deep', rider.colors[1]);
  byId('riderName').textContent = rider.name;
  byId('craftText').textContent = CRAFTS[index].text;
  byId('stats').replaceChildren(...statRows(CRAFTS[index]));
  byId('emblem').src = EMBLEMS[index];
  byId('abilityName').textContent = byId('specialName').textContent = rider.title;
  byId('abilityText').textContent = rider.text;
  byId('face').src = PORTRAITS[index];
  byId('panelArt').src = FULL_ART[index];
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
    case 'KeyE':
      usePlayerSpecial();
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
    byId('keys').textContent = 'Tap your rider’s picture to use her special when its ring is full.';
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

/** Browsers only allow sound after a click or key press, so the music starts with the first one. */
function startSoundOnFirstInput() {
  const events = ['pointerup', 'keydown'];
  const begin = () => {
    sound.init();
    for (const event of events) removeEventListener(event, begin);
  };
  for (const event of events) addEventListener(event, begin);
}

function setUpMenus() {
  byId('ts').addEventListener('pointerdown', (event) => {
    event.preventDefault();
    usePlayerSpecial();
  });

  const buttons = RIDERS.map((rider, index) => {
    const button = document.createElement('button');
    button.className = 'tile';
    button.style.setProperty('--tone', rider.colors[0]);
    button.style.setProperty('--deep', rider.colors[1]);
    const image = Object.assign(document.createElement('img'), { src: PORTRAITS[index], alt: '', draggable: false });
    const label = document.createElement('span');
    label.append(Object.assign(document.createElement('b'), { textContent: rider.name }));
    button.append(image, label);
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
  start.textContent = 'Start race';
  start.addEventListener('click', () => {
    start.blur();
    newGame();
  });
}

export function setUpControls() {
  startSoundOnFirstInput();
  setUpKeyboard();
  setUpTouch();
  setUpMenus();
  setSound(sound.on);
  chooseCraft(state.craftIndex);
}
