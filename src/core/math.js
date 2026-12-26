export const TAU = Math.PI * 2;
export const clamp = (value, min, max) => (value < min ? min : value > max ? max : value);
export const lerp = (from, to, amount) => from + (to - from) * amount;
/** Random number between `min` and `max`. Note the order: random(max, min). */
export const random = (max = 1, min = 0) => min + Math.random() * (max - min);
/** Frame-rate independent smoothing factor for lerp. */
export const smoothing = (rate, dt) => 1 - Math.exp(-dt * rate);
