import { CHARGE, GLIDER_COLORS, PHASE } from '../config.js';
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

export function showPanel({ title, text, action, onAction }) {
  byId('ph').textContent = title;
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
  if (state.graze > 0.5) return 'Close call, charging';
  return player.charge >= PHASE.cost ? 'Charge, phase ready' : 'Charge';
}

export function updateHud(dt) {
  const player = state.gliders[0];
  if (!player) return;
  byId('heat').textContent = 'Heat ' + state.heat;
  byId('score').textContent = Math.floor(state.score).toLocaleString();
  byId('lives').textContent = state.lives === 1 ? '1 light' : state.lives + ' lights';
  byId('barl').textContent = chargeLabel(player);
  chargeFill.style.transform = `scaleX(${player.charge / CHARGE.max})`;

  if (messageTime > 0 && (messageTime -= dt) <= 0) byId('msg').textContent = '';
  if (noticeTime > 0 && (noticeTime -= dt) <= 0 && state.mode === 'play') byId('sub').textContent = '';

  minimapTime -= dt;
  if (minimapTime <= 0) {
    minimapTime = MINIMAP_INTERVAL;
    drawMinimap();
  }
}
