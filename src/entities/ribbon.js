import * as THREE from 'three';
import { FLIGHT, TRAIL } from '../config.js';
import { lift, travel } from '../core/arena.js';
import { createMaterial, GLOW } from '../render/materials.js';
import { world } from '../render/renderer.js';

/** The trail of light behind a glider. */
export function createRibbon(col) {
  const g = new THREE.BufferGeometry(),
    P = new Float32Array(TRAIL.maxPoints * 2 * 3),
    K = new Float32Array(TRAIL.maxPoints * 2 * 3),
    N = new Float32Array(TRAIL.maxPoints * 2 * 3),
    ix = [];
  for (let i = 0; i < TRAIL.maxPoints - 1; i++) {
    const a = i * 2;
    ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('k', new THREE.BufferAttribute(K, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('up', new THREE.BufferAttribute(N, 3).setUsage(THREE.DynamicDrawUsage));
  g.setIndex(ix);
  const color = { value: new THREE.Color(col) },
    fade = { value: 1 },
    m = new THREE.Mesh(
      g,
      createMaterial(
        /* glsl */ `
  attribute vec3 k, up;
  varying vec3 q;
  varying vec3 p;
  uniform float fade;
  void main() {
    q = k;
    vec3 o = position;
    o += up*k.x*(sin(k.z*.35-t*4.)*.16+(1.-fade)*3.*sin(k.z*1.7));
    vec4 w = modelMatrix*vec4(o, 1.);
    p = w.xyz;
    gl_Position = projectionMatrix*viewMatrix*w;
  }
`,
        /* glsl */ `
  uniform vec3 c;
  uniform float fade;
  varying vec3 q, p;
  void main() {
    float v = q.x;
    float tail = smoothstep(0., .1, q.y);
    float top = smoothstep(.86, .97, v), bot = smoothstep(.06, 0., v);
    float sc = .7+.3*sin(v*42.+t*6.);
    float fl = .55+.45*sin(q.z*.22+v*3.-t*5.);
    float run = smoothstep(.93, 1., fract(q.z*.02-t*.6));
    vec3 o = c*(.13+.2*v*v*fl)*sc+c*(top*1.15+bot*.6)+vec3(1.)*top*.28+c*run*.4;
    if(fade<1.)o *= step(h1(floor(vec2(q.z*2., v*9.))), fade);
    float d = length(p-cam);
    o *= smoothstep(2., 9., d);
    gl_FragColor = vec4(o*tail, 1.);
  }
`,
        { c: color, fade },
        GLOW,
      ),
    );
  m.frustumCulled = false;
  world.add(m);
  return { mesh: m, positions: P, info: K, normals: N, fade, color };
}

/** Rebuild the ribbon from the glider's trail points. */
export function updateRibbon(glider) {
  const { positions, info, normals, mesh } = glider.ribbon;
  const { trail } = glider;
  const pointCount = trail.length / 2;
  let index = 0;

  const addPoint = (x, z) => {
    const point = lift(x, z);
    const age = index / (pointCount + 1);
    for (let edge = 0; edge < 2; edge++) {
      const height = edge ? TRAIL.height : 0.12;
      const at = index * 6 + edge * 3;
      positions[at] = point.px + point.nx * height;
      positions[at + 1] = point.py + point.ny * height;
      positions[at + 2] = point.pz + point.nz * height;
      normals[at] = point.nx;
      normals[at + 1] = point.ny;
      normals[at + 2] = point.nz;
      info[at] = edge;
      info[at + 1] = age;
      info[at + 2] = glider.trailOffset + index;
    }
    index++;
  };

  for (let i = 0; i < trail.length; i += 2) addPoint(trail[i], trail[i + 1]);
  if (pointCount && glider.alive) {
    const tail = travel(glider.x, glider.z, glider.heading, -FLIGHT.noseOffset);
    addPoint(tail.x, tail.z);
  }

  const { geometry } = mesh;
  geometry.setDrawRange(0, Math.max(0, index - 1) * 6);
  geometry.attributes.position.needsUpdate = true;
  geometry.attributes.k.needsUpdate = true;
  geometry.attributes.up.needsUpdate = true;
}
