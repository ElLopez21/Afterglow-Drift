import { sound } from '../audio/sound.js';
import { RIDERS } from '../config.js';
import { clamp, lerp } from '../core/math.js';
import { prefersReducedMotion } from '../core/state.js';
import { byId } from './dom.js';
import { SPLASH_ART } from './splashArt.js';

/** The animated splash that pops up when a rider uses her special ability. */

/** Shortest time on screen. A longer line keeps her there until she has finished. */
const DURATION = 2.5;
const LEAVE = 0.28;

/** How each rider moves, in the same order as RIDERS. */
const MOTION = [
  { sway: 5, swaySpeed: 4.2, bob: 7, talk: [0.35, 1.3], flap: 5, flapSpeed: 5 },
  { sway: 7, swaySpeed: 2.6, bob: 9, talk: [0.5, 1.2], flap: 9, flapSpeed: 9 },
  { sway: 4, swaySpeed: 8, bob: 11, talk: [0.25, 1.7], flap: 7, flapSpeed: 10 },
];

const root = byId('splash');
let active = null;

/** Rises past its resting place, then settles. 0 is hidden and 1 is at rest. */
const spring = (time) => (time <= 0 ? 0 : 1 - Math.exp(-6.5 * time) * Math.cos(13 * time));

/** `lineLength` is how many seconds she will be speaking for. */
export function showSplash(index, lineLength = 0) {
  const { colors } = RIDERS[index];
  root.style.setProperty('--a', colors[0]);
  root.style.setProperty('--b', colors[1]);
  root.innerHTML = `
    <div class="shard"></div>
    <div class="figure">${SPLASH_ART[index]}</div>`;
  const parts = {};
  for (const element of root.querySelectorAll('[data-part]')) (parts[element.dataset.part] ??= []).push(element);
  active = {
    time: 0,
    usualVoice: 0.3,
    motion: MOTION[index],
    parts,
    shard: root.querySelector('.shard'),
    figure: root.querySelector('.figure'),
    duration: Math.max(DURATION, lineLength + 0.65),
  };
  root.hidden = false;
  updateSplash(0);
}

export function hideSplash() {
  active = null;
  root.hidden = true;
}

const rotate = ([element], angle, dx = 0, dy = 0, sx = 1, sy = 1) => {
  const [x, y] = element.dataset.pivot.split(' ');
  element.setAttribute(
    'transform',
    `translate(${dx.toFixed(2)} ${dy.toFixed(2)}) rotate(${angle.toFixed(2)} ${x} ${y}) ` +
      `translate(${x} ${y}) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(${-x} ${-y})`,
  );
};

export function updateSplash(dt) {
  if (!active) return;
  active.time += dt;
  const { time, motion, parts, shard, figure, duration } = active;
  if (time >= duration) {
    hideSplash();
    return;
  }

  const leaving = clamp((time - (duration - LEAVE)) / LEAVE, 0, 1);
  // Her mouth follows the recording. With the sound off, it moves on its own for a moment.
  const voice = sound.mouth();
  // Open on anything louder than her own recent average, so loud and quiet voices both flap.
  if (voice !== null) active.usualVoice += (voice - active.usualVoice) * Math.min(1, dt * 9);
  const mumbling = !sound.on && time > motion.talk[0] && time < motion.talk[1] && Math.sin(time * 26) > -0.35;
  const open = !prefersReducedMotion && (voice === null ? mumbling : voice > active.usualVoice);
  parts.shut[0].style.display = open ? 'none' : '';
  parts.open[0].style.display = open ? '' : 'none';

  if (prefersReducedMotion) {
    root.style.opacity = Math.min(1, time * 5) * (1 - leaving);
    for (const lid of parts.lids) lid.setAttribute('transform', `translate(0 ${lid.dataset.rest})`);
    return;
  }

  const arrive = clamp(time / 0.16, 0, 1);
  shard.style.transform = `translateX(${lerp(-110, 0, 1 - (1 - arrive) ** 3) - leaving ** 2 * 115}%)`;

  // Pop up with some stretch. Past her resting place she stretches instead of lifting off the edge.
  const up = spring(time - 0.05);
  const speed = up - spring(time - 0.09);
  figure.style.transform =
    `translateY(${(Math.max(0, 1 - up) * 105 + leaving ** 2 * 110).toFixed(2)}%) ` +
    `scale(${(1 - speed * 0.22).toFixed(3)}, ${(1 + speed * 0.3 + Math.max(0, up - 1) * 0.3).toFixed(3)})`;

  // Each part follows the one below it a little later, which is what makes it feel soft.
  const swing = (delay) => Math.sin((time - delay) * motion.swaySpeed);
  const kick = (delay) => Math.exp(-3.2 * Math.max(0, time - delay)) * Math.sin((time - delay) * 15);
  const bob = Math.sin(time * motion.swaySpeed * 2) * motion.bob;
  rotate(parts.body, swing(0) * motion.sway * 0.3, 0, 0, 1 + bob * 0.0012, 1 - bob * 0.0018);
  rotate(parts.head, swing(0.12) * motion.sway + kick(0.12) * 5, 0, bob * 0.6 + kick(0.08) * 10);
  rotate(parts.strand, swing(0.3) * motion.sway * -2.4 + kick(0.2) * -26);
  rotate(parts.extra, swing(0.22) * motion.sway * -0.35 + kick(0.18) * -7, 0, kick(0.18) * 6);
  const flap = Math.sin(time * motion.flapSpeed) * motion.flap;
  rotate(parts.back, swing(0.2) * motion.sway * 0.5, 0, bob * 0.3, 1 + flap * 0.008, 1 - flap * 0.004);

  const blink = [0.95, 1.95].some((at) => Math.abs(time - at) < 0.07);
  // Sleepy lids open wide as she arrives, then sink back down.
  for (const lid of parts.lids) {
    const rest = Number(lid.dataset.rest) * clamp((time - 0.9) * 2, 0, 1);
    lid.setAttribute('transform', `translate(0 ${blink ? 98 : rest.toFixed(1)})`);
  }
}
