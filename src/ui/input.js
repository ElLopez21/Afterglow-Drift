import { clamp } from '../core/math.js';

/** Combines keyboard, touch and gamepad into one steering and boost value. */

const held = {
  keyboard: { left: 0, right: 0, boost: 0 },
  touch: { left: 0, right: 0, boost: 0 },
  gamepad: { steer: 0, boost: false, action: false, special: false },
};

export const input = {
  /** -1 (right) to 1 (left). */
  steer() {
    const { keyboard, touch, gamepad } = held;
    return clamp(keyboard.left - keyboard.right + touch.left - touch.right + gamepad.steer, -1, 1);
  },
  boost() {
    return Boolean(held.keyboard.boost || held.touch.boost || held.gamepad.boost);
  },
  hold(device, control, down) {
    held[device][control] = down ? 1 : 0;
  },
  releaseKeys() {
    Object.assign(held.keyboard, { left: 0, right: 0, boost: 0 });
  },
};

/** Read the first connected gamepad. Calls `onAction` for its main button and `onSpecial` for its top one. */
export function readGamepad(onAction, onSpecial) {
  let pad = null;
  try {
    pad = [...navigator.getGamepads()].find(Boolean);
  } catch {
    // Gamepads are not available here.
  }
  const { gamepad } = held;
  if (!pad) {
    Object.assign(gamepad, { steer: 0, boost: false, action: false, special: false });
    return;
  }
  const pressed = (button) => Boolean(pad.buttons[button]?.pressed);
  const stick = pad.axes[0] || 0;
  gamepad.steer = Math.abs(stick) > 0.15 ? -stick : Number(pressed(14)) - Number(pressed(15));
  gamepad.boost = pressed(7) || pressed(2);
  const action = pressed(0);
  if (action && !gamepad.action) onAction();
  gamepad.action = action;
  const special = pressed(3);
  if (special && !gamepad.special) onSpecial();
  gamepad.special = special;
}
