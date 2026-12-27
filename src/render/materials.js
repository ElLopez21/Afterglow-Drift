import * as THREE from 'three';
import { GLIDER_COLORS, MAX_GLIDERS, RIM_DISTANCE } from '../config.js';
import { uniforms } from './renderer.js';
import { DEFINES_GLSL, NOISE_GLSL } from './glsl.js';

/** Settings for anything made of light. */
export const GLOW = {
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
};

export const gliderColors = GLIDER_COLORS.map((color) => new THREE.Color(color));

/** Uniforms shared by the water, the bowl and the closing edge. */
export const arenaUniforms = {
  /** Surface distance of the deadly edge. */
  lim: { value: RIM_DISTANCE },
  /** 1 while the edge is closing in, otherwise 0. */
  hot: { value: 0 },
  /** Player position. */
  me: { value: new THREE.Vector3() },
  /** Glider positions, with w = 1 when alive. */
  gp: { value: Array.from({ length: MAX_GLIDERS }, () => new THREE.Vector4()) },
  gc: { value: gliderColors },
};

const VERTEX_HEADER = 'uniform float t, beat;\nuniform vec3 cam;\n';
const FRAGMENT_HEADER = VERTEX_HEADER + 'uniform vec2 res;\nuniform vec3 tintA, tintB, haze, horizon;\n';

export function createMaterial(vertexShader, fragmentShader, extraUniforms = {}, options = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: DEFINES_GLSL + VERTEX_HEADER + vertexShader,
    fragmentShader: DEFINES_GLSL + FRAGMENT_HEADER + NOISE_GLSL + fragmentShader,
    uniforms: { ...uniforms, ...extraUniforms },
    ...options,
  });
}
