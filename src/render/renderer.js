import * as THREE from 'three';
import { prefersReducedMotion } from '../core/state.js';

// Colours are mixed in display space and tone mapped in postprocessing.js.
// This has to run before any THREE.Color is created, so modules that make
// colours import this one.
THREE.ColorManagement.enabled = false;

const MAX_PIXEL_RATIO = 1.6;

export const renderer = new THREE.WebGLRenderer({
  canvas: document.getElementById('gl'),
  antialias: false,
  powerPreference: 'high-performance',
});
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;

export const scene = new THREE.Scene();
/** Everything above the water. It is flipped upside down to draw the reflection. */
export const world = new THREE.Group();
scene.add(world);

export const camera = new THREE.PerspectiveCamera(66, 1, 0.3, 1500);

/** Uniforms every material receives. */
export const uniforms = {
  t: { value: 0 },
  beat: { value: 0 },
  res: { value: new THREE.Vector2() },
  cam: { value: camera.position },
};

export function tickUniforms(dt) {
  uniforms.t.value += dt;
}

/** Pulse the scene lighting gently in time. */
export function updateBeat() {
  uniforms.beat.value = Math.exp(-((uniforms.t.value * 2.1) % 1) * 4) * (prefersReducedMotion ? 0.3 : 1);
}

const resizeListeners = [];
let quality = 1;

/** `listener(width, height)` gets the size in real pixels, now and on every resize. */
export function onResize(listener) {
  resizeListeners.push(listener);
}

export function resize() {
  const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO) * quality;
  renderer.setPixelRatio(ratio);
  renderer.setSize(innerWidth, innerHeight, false);
  const width = Math.floor(innerWidth * ratio);
  const height = Math.floor(innerHeight * ratio);
  uniforms.res.value.set(width, height);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  resizeListeners.forEach((listener) => listener(width, height));
}
addEventListener('resize', resize);

let elapsed = 0;
let frames = 0;

/** Lower the resolution when frames are slow. */
export function adaptQuality(frameTime) {
  if (frameTime > 0.2) return; // A tab switch, not a slow frame.
  elapsed += frameTime;
  if (++frames < 70) return;
  if (elapsed / frames > 0.0215 && quality > 0.5) {
    quality = Math.max(0.5, quality * 0.82);
    resize();
  }
  elapsed = 0;
  frames = 0;
}
