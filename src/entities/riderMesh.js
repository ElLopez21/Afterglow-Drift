import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import modelsUrl from '../assets/riders.glb?url';
import { clamp, lerp, smoothing } from '../core/math.js';
import { createMaterial } from '../render/materials.js';

/**
 * The holographic riders. The models are made in Blender by tools/blender/build.py.
 *
 * Vertex data: `color` is the paint, with the distance to the shine on her hair in its alpha.
 * uv.x is how far hair and cloth trail behind, and 1 - uv.y says how to light a part:
 * 0 is matte, 0.5 is hair, and above 0.75 is flat, for faces.
 */

/** One rider per glider, in the same order as RIDERS. */
const SEATS = [
  { scale: 1.12, y: -0.02, z: -0.05 },
  { scale: 1.18, y: -0.06, z: -0.1 },
  { scale: 1.16, y: 0.06, z: -0.1 },
];
let geometries = [];

/** Load the models. Call once, before any rider is created. */
export async function loadRiders() {
  const { scene } = await new GLTFLoader().loadAsync(modelsUrl);
  geometries = ['Marea', 'Miri', 'Pinn'].map((name) => scene.getObjectByName(name).geometry);
}

/** `width` pushes the surface outwards for the halo, and `depth` moves it away from the camera. */
const vertexShader = (width, depth) => /* glsl */ `
  uniform float ph, sd, power, lean;
  attribute vec4 color;
  varying vec3 p, n, l;
  varying vec4 k;
  varying float shine;
  void main() {
    vec3 q = position;
    float s = uv.x, kind = 1.-uv.y;
    l = q;
    q += normal*${width.toFixed(4)}*step(kind, .75);
    q.x += s*(sin(t*6.+sd+position.y*2.)*.2-lean*.55);
    q.y += s*(sin(t*7.3+sd+position.x*3.)*.17+power*.4);
    float gl = step(.985, fract(sin(floor(t*14.+sd)*12.9)*437.));
    q.x += gl*.12*sin(q.y*30.+t*90.)+ph*.08*sin(q.y*14.+t*40.);
    vec4 w = modelMatrix*vec4(q, 1.);
    p = w.xyz;
    n = mat3(modelMatrix)*normal;
    k = vec4(color.rgb, kind);
    shine = color.a;
    vec4 view = viewMatrix*w;
    gl_Position = projectionMatrix*view;
    ${depth ? `vec4 far = projectionMatrix*(view-vec4(0., 0., ${depth.toFixed(2)}, 0.)); gl_Position.z = far.z/far.w*gl_Position.w;` : ''}
  }
`;

/** Phasing riders break up into scan lines, so they can stay solid objects the rest of the time. */
const DISSOLVE = 'if (fract(l.y*16.-t*3.) < ph*.55) discard;';

const BODY = /* glsl */ `
  uniform vec3 c;
  uniform float ph, power, tint;
  varying vec3 p, n, l;
  varying vec4 k;
  varying float shine;
  void main() {
    ${DISSOLVE}
    vec3 N = normalize(n+vec3(1e-5)), V = normalize(cam-p);
    float flatPart = step(.75, k.a), hair = step(.25, k.a)*(1.-flatPart);
    // Soft, clay-like shading. Faces stay bright, and contact shadows are painted into the model.
    float lit = max(smoothstep(-.7, .55, dot(N, normalize(vec3(.4, .75, -.2)))), flatPart);
    vec3 paint = mix(pow(max(k.rgb, 0.), vec3(1.5)), c, tint*(1.-flatPart*.7));
    vec3 o = paint*mix(vec3(.5, .4, .68), vec3(1.), lit)*1.02;
    // The zigzag shine on hair.
    o = mix(o, vec3(1.05, 1., .98), hair*.26*smoothstep(.055, .045, abs(shine-.7)));
    // The hologram: light catches the edges, and scan lines run down the body.
    float rim = pow(1.-abs(dot(N, V)), 4.)*(1.-flatPart);
    o += c*rim*(.45+power*.8);
    o *= .93+.07*sin(p.y*52.-t*8.);
    float sweep = exp(-pow(fract(l.y*.22-t*.3)-.5, 2.)*700.);
    o += c*sweep*.12+c*power*.12;
    gl_FragColor = vec4(o, 1.);
  }
`;

const HALO = /* glsl */ `
  uniform vec3 c;
  uniform float ph, power;
  varying vec3 p, n, l;
  varying vec4 k;
  void main() {
    ${DISSOLVE}
    if (k.a > .75) discard;
    gl_FragColor = vec4(c*(.7+power*.7), 1.);
  }
`;

/** Build a rider. `shared` holds the glider's colour, phase and seed uniforms. */
export function createRiderMesh(kind, shared, isRival) {
  const { scale, y, z } = SEATS[kind];
  // Rivals lean towards their ribbon colour, so it is clear who is who.
  const extra = { power: { value: 0 }, lean: { value: 0 }, tint: { value: isRival ? 0.42 : 0 } };
  const layer = (vertex, fragment, side) =>
    new THREE.Mesh(geometries[kind], createMaterial(vertex, fragment, { ...shared, ...extra }, { side }));

  const rider = new THREE.Group();
  rider.add(
    layer(vertexShader(0, 0), BODY, THREE.DoubleSide),
    // Pushed back behind the body, so only the silhouette glows.
    layer(vertexShader(0.022, 1.6), HALO, THREE.BackSide),
  );
  rider.scale.setScalar(scale);
  rider.position.set(0, y, z);
  rider.userData = { ...extra, restY: y, hop: 0 };
  return rider;
}

/** Make a rider throw her weight into turns, and light up while her ability runs. */
export function animateRider(rider, glider, dt) {
  const { power, lean, restY } = rider.userData;
  const ease = smoothing(9, dt);
  lean.value = lerp(lean.value, glider.turn, ease);
  rider.rotation.z = lerp(rider.rotation.z, -glider.turn * 0.22, ease);
  rider.rotation.x = lerp(
    rider.rotation.x,
    glider.boosting || glider.dashTime ? 0.24 : glider.drowsyTime ? 0.4 : 0,
    ease,
  );
  rider.userData.hop = Math.max(0, rider.userData.hop - dt * 1.6);
  rider.position.y = restY + Math.sin(clamp(rider.userData.hop, 0, 1) * Math.PI) * 0.55;
  power.value = lerp(power.value, glider.dashTime || rider.userData.hop ? 1 : 0, ease);
}
