import { arenaFor, CHARGE, GLIDER_COLORS, LIVES, PHASE, SPECIAL } from '../config.js';
import { state } from '../core/state.js';
import { byId } from './dom.js';
import { drawMinimap } from './minimap.js';

/** Everything drawn over the game with HTML. */

const MINIMAP_INTERVAL = 0.06;
const chargeFill = byId('bar').firstElementChild;
let messageTime = 0;
let noticeTime = 0;
let minimapTime = 0;

/** Big centred text with a smaller line under it. Give `seconds` to clear it again. */
export function showMessage(text, detail = '', seconds = 0) {
  byId('msg').textContent = text;
  byId('sub').textContent = detail;
  messageTime = seconds;
  noticeTime = 0;
}

/** Only the smaller line, for a few seconds. */
export function showNotice(text, seconds) {
  byId('sub').textContent = text;
  noticeTime = seconds;
}

export function renderRivals() {
  const markers = state.gliders
    .filter((glider) => !glider.isPlayer)
    .map((glider) => {
      const marker = document.createElement('i');
      marker.style.setProperty('--c', GLIDER_COLORS[glider.index]);
      marker.classList.toggle('x', !glider.alive);
      return marker;
    });
  byId('pips').replaceChildren(...markers);
  const left = state.gliders.filter((glider) => !glider.isPlayer && glider.alive).length;
  byId('pips').setAttribute('aria-label', left === 1 ? '1 rival left' : left + ' rivals left');
}

/** Switch between the in-game display and the title screen. */
export function setHudVisible(visible) {
  byId('hud').hidden = !visible;
  byId('title').hidden = visible;
  hidePanel();
  renderRivals();
}

export function showBest(best) {
  byId('best').textContent = best ? 'Best ' + best.toLocaleString() : '';
}

/** `facts` is a list of [label, value] pairs. */
export function showPanel({ title, facts, text = '', action, onAction }) {
  byId('ph').textContent = title;
  byId('pd').replaceChildren(
    ...facts.map(([label, value]) => {
      const row = document.createElement('div');
      row.append(
        Object.assign(document.createElement('dt'), { textContent: label }),
        Object.assign(document.createElement('dd'), { textContent: value }),
      );
      return row;
    }),
  );
  byId('pp').textContent = text;
  byId('pa').textContent = action;
  byId('pa').onclick = onAction;
  byId('panel').hidden = false;
  byId('pa').focus();
}

export function hidePanel() {
  byId('panel').hidden = true;
  byId('pa').blur();
}

function chargeLabel(player) {
  if (player.phaseTime) return 'Phasing';
  if (state.graze > 0.5) return 'Close call, charging fast';
  return player.charge >= PHASE.cost ? 'Phase ready' : 'Charge';
}

function updateSpecialMeter() {
  const badge = byId('ts');
  const ready = state.special >= SPECIAL.max;
  badge.classList.toggle('ready', ready);
  badge.style.setProperty('--fill', (state.special / SPECIAL.max).toFixed(3));
  byId('speciall').textContent = ready ? 'Press E' : Math.floor((state.special / SPECIAL.max) * 100) + '%';
}

let shownLives = null;
function updateLives() {
  if (shownLives === state.lives) return;
  shownLives = state.lives;
  const lights = Array.from({ length: LIVES }, (_, i) =>
    Object.assign(document.createElement('i'), { className: i < state.lives ? '' : 'x' }),
  );
  byId('lives').replaceChildren(...lights);
  byId('lives').setAttribute('aria-label', state.lives === 1 ? '1 light left' : state.lives + ' lights left');
}

export function updateHud(dt) {
  const player = state.gliders[0];
  if (!player) return;
  byId('heat').textContent = `Heat ${state.heat}, ${arenaFor(state.heat).arena.name}`;
  byId('score').textContent = Math.floor(state.score).toLocaleString();
  updateLives();
  byId('barl').textContent = chargeLabel(player);
  chargeFill.style.transform = `scaleX(${player.charge / CHARGE.max})`;

  updateSpecialMeter();

  if (messageTime > 0 && (messageTime -= dt) <= 0) byId('msg').textContent = '';
  if (noticeTime > 0 && (noticeTime -= dt) <= 0 && state.mode === 'play') byId('sub').textContent = '';

  minimapTime -= dt;
  if (minimapTime <= 0) {
    minimapTime = MINIMAP_INTERVAL;
    drawMinimap();
  }
}
