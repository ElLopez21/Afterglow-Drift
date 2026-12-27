import { ABILITIES, RIDERS, SPECIAL } from '../config.js';
import { sound } from '../audio/sound.js';
import { clamp, random, TAU } from '../core/math.js';
import { state } from '../core/state.js';
import { newestWithin } from '../core/trail.js';
import { emitSpark } from '../entities/particles.js';
import { hideShockwave, showShockwave } from '../entities/shockwave.js';
import { gliderColors } from '../render/materials.js';
import { showSplash } from '../ui/splash.js';
import { castRay } from './rivals.js';

/** The riders' special abilities. Only the player has them. Numbers are in config.js. */

const DUST = gliderColors[4];
let wave = null;

const start = {
  undertow(player) {
    // Her own ribbon is harmless to her as well.
    player.claimedTime = ABILITIES.undertow.claim;
    wave = { x: player.x, z: player.z, radius: 0, player, claimed: new Set(), caught: new Set() };
  },
  lullaby(player) {
    for (const glider of state.gliders) {
      if (glider !== player && glider.alive) glider.drowsyTime = ABILITIES.lullaby.duration;
    }
    for (let i = 0; i < 260; i++) {
      const angle = random(TAU);
      const speed = random(42, 8);
      emitSpark(
        player.x,
        random(5, 1),
        player.z,
        DUST,
        Math.sin(angle) * speed,
        random(13, 3),
        Math.cos(angle) * speed,
        random(1.8, 0.7),
      );
    }
  },
  threadcutter(player) {
    player.dashTime = ABILITIES.threadcutter.duration;
  },
};

/** Use the player's special ability, if the meter is full. */
export function usePlayerSpecial() {
  const player = state.gliders[0];
  if (state.mode !== 'play' || state.paused || !player?.alive || state.special < SPECIAL.max) return;
  const rider = RIDERS[player.kind];
  state.special = 0;
  state.focus = SPECIAL.focusTime;
  start[rider.ability](player);
  player.mesh.userData.rider.userData.hop = 1;
  sound.sfx(rider.ability);
  showSplash(player.kind, sound.say(player.kind));
}

/** Claim the ribbon of every rival the wave has reached, and stun the rivals themselves. */
function updateWave(dt) {
  if (!wave) return;
  const { radius, speed, claim, stun } = ABILITIES.undertow;
  wave.radius += speed * dt;
  for (const glider of state.gliders) {
    if (glider === wave.player || !glider.alive) continue;
    if (!wave.claimed.has(glider) && newestWithin(glider.trail, wave.x, wave.z, wave.radius)) {
      wave.claimed.add(glider);
      glider.claimedTime = claim;
    }
    if (!wave.caught.has(glider) && Math.hypot(glider.x - wave.x, glider.z - wave.z) < wave.radius) {
      wave.caught.add(glider);
      glider.charge = 0;
      glider.drowsyTime = Math.max(glider.drowsyTime, stun);
    }
  }
  showShockwave(wave.x, wave.z, wave.radius, 1 - wave.radius / radius, gliderColors[0]);
  if (wave.radius >= radius) endWave();
}

function endWave() {
  wave = null;
  hideShockwave();
}

/** Bend a dash towards the nearest rival that is roughly ahead, but never into something deadly. */
function homeIn(glider, dt) {
  const { homingRange, homing } = ABILITIES.threadcutter;
  let nearest = homingRange;
  let turn = 0;
  for (const other of state.gliders) {
    if (other === glider || !other.alive) continue;
    const dx = other.x - glider.x;
    const dz = other.z - glider.z;
    const distance = Math.hypot(dx, dz);
    const off = Math.atan2(dx, dz) - glider.heading;
    const angle = Math.atan2(Math.sin(off), Math.cos(off));
    if (distance > nearest || Math.abs(angle) > 1.2) continue;
    // Stop looking just short of the rival, whose own ribbon starts there.
    const reach = distance - ABILITIES.threadcutter.hitDistance;
    if (castRay(glider, dx / distance, dz / distance, reach, glider.x, glider.z) < reach) continue;
    nearest = distance;
    turn = angle;
  }
  glider.heading += clamp(turn, -homing * dt, homing * dt);
}

export function updateAbilities(dt) {
  // A new heat replaces the gliders, so drop a wave left over from the last one.
  if (wave && wave.player !== state.gliders[0]) endWave();
  updateWave(dt);
  for (const glider of state.gliders) {
    if (!glider.alive) continue;
    glider.claimedTime = Math.max(0, glider.claimedTime - dt);
    if (glider.dashTime > 0) {
      homeIn(glider, dt);
      glider.dashTime = Math.max(0, glider.dashTime - dt);
    }
    if (glider.drowsyTime > 0) {
      glider.drowsyTime = Math.max(0, glider.drowsyTime - dt);
      if (Math.random() < dt * 24) {
        emitSpark(glider.x + random(2, -2), random(4, 2), glider.z + random(2, -2), DUST, 0, random(3), 0, 0.8);
      }
    }
  }
}
