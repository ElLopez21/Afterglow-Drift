import * as THREE from 'three';
import { random, TAU } from '../core/math.js';
import { createMaterial, GLOW } from '../render/materials.js';
import { world } from '../render/renderer.js';

/** Giant hologram jellyfish drifting above the skyline. */
export function createJellyfish() {
  const N = 5200,
    p = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const u = random(TAU);
    if (i < N * 0.55) {
      const v = Math.sqrt(random());
      p.set([(Math.round((u / TAU) * 40) / 40) * TAU, v, 0], i * 3);
    } else p.set([(Math.floor(random(11)) / 11) * TAU + random(0.05), random(), 1], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  [
    [-120, 125, 330, 1.25, '#ff5fae'],
    [330, 95, -60, 0.85, '#5dffc8'],
    [-250, 100, -260, 0.95, '#a785ff'],
  ].forEach(([x, y, z, s, c], i) => {
    const m = new THREE.Points(
      g,
      createMaterial(
        /* glsl */ `
  uniform float o;
  varying float f;
  void main() {
    float a = position.x, v = position.y, pu = sin(t*1.1+o);
    vec3 q;
    if(position.z<.5) {
      float th = v*1.75;
      float r = 34.*(1.+.09*pu*v);
      q = vec3(cos(a)*sin(th)*r, cos(th)*27.*(1.-.06*pu), sin(a)*sin(th)*r);
      f = .35+.65*v;
    }
    else {
      float r = (24.-v*13.)*(1.+.08*pu);
      q = vec3(cos(a+v*.7)*r+sin(v*9.-t*1.6+a*3.)*5.*v, -4.-v*82., sin(a+v*.7)*r+cos(v*8.-t*1.4+a*2.)*5.*v);
      f = (1.-v)*.8;
    }
    q.y += sin(t*.4+o)*6.;
    vec4 w = modelViewMatrix*vec4(q, 1.);
    gl_Position = projectionMatrix*w;
    gl_PointSize = clamp(620./-w.z, 1.2, 4.);
  }
`,
        /* glsl */ `
  uniform vec3 c;
  varying float f;
  void main() {
    gl_FragColor = vec4(c*f*.62, 1.);
  }
`,
        { o: { value: i * 2 }, c: { value: new THREE.Color(c) } },
        GLOW,
      ),
    );
    m.position.set(x, y, z);
    m.scale.setScalar(s);
    m.frustumCulled = false;
    world.add(m);
  });
}
