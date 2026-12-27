import * as THREE from 'three';
import { random } from '../core/math.js';
import { createMaterial, GLOW } from '../render/materials.js';
import { world } from '../render/renderer.js';
import { HULLS } from './hulls.js';
import { createRiderMesh } from './riderMesh.js';

const HULL_VERTEX = /* glsl */ `
  uniform float ph, sd;
  varying vec3 p, n, l;
  void main() {
    vec3 q = position;
    l = q;
    q.y += sin(t*5.+sd)*.12*q.x*q.x*.35;
    float gl = step(.985, fract(sin(floor(t*14.+sd)*12.9)*437.));
    q.x += gl*.35*sin(q.y*30.+t*90.)+ph*.12*sin(q.z*9.+t*40.);
    vec4 w = modelMatrix*vec4(q, 1.);
    p = w.xyz;
    n = mat3(modelMatrix)*normal;
    gl_Position = projectionMatrix*viewMatrix*w;
  }
`;

/** Build a hologram glider with its rider and add it to the world. */
export function createGliderMesh(kind, col, isRival = false) {
  const G = new THREE.Group(),
    c = { value: new THREE.Color(col) },
    ph = { value: 0 },
    sd = { value: random(50) },
    u = { c, ph, sd },
    o = { ...GLOW };
  const body = new THREE.Mesh(
    HULLS[kind].geometry,
    createMaterial(
      HULL_VERTEX,
      /* glsl */ `
  uniform vec3 c;
  uniform float ph, sd;
  varying vec3 p, n, l;
  void main() {
    vec3 V = normalize(cam-p);
    float f = pow(1.-abs(dot(normalize(n), V)), 1.6);
    float s = .62+.38*sin(p.y*34.-t*9.);
    float sw = exp(-pow(fract(l.z*.12-t*.55+sd)-.5, 2.)*90.);
    vec3 k = mix(c, vec3(1.), .35*f+sw*.4);
    vec3 o = k*(.2+f*.62)*s+c*sw*.4;
    o *= .92+.08*sin(t*47.);
    o *= mix(1., .35, ph);
    gl_FragColor = vec4(o, 1.);
  }
`,
      u,
      o,
    ),
  );
  const wire = new THREE.LineSegments(
    HULLS[kind].wireframe,
    createMaterial(
      HULL_VERTEX,
      /* glsl */ `
  uniform vec3 c;
  uniform float ph;
  varying vec3 p, n, l;
  void main() {
    gl_FragColor = vec4(mix(c, vec3(1.), ph*.6)*(.3+ph*.5), 1.);
  }
`,
      u,
      o,
    ),
  );
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.15, 0.045, 6, 48).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: c.value.clone().multiplyScalar(1.4), ...o }),
  );
  ring.position.y = -0.55;
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 0.25, 1, 32, 1, true),
    createMaterial(
      /* glsl */ `
  varying float v;
  void main() {
    v = uv.y;
    gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.);
  }
`,
      /* glsl */ `
  uniform vec3 c;
  varying float v;
  void main() {
    gl_FragColor = vec4(c*.22*(1.-v*.7)*(.8+.2*sin(v*40.-t*12.)), 1.);
  }
`,
      { c },
      o,
    ),
  );
  beam.position.y = -1.05;
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 10, 8),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.2, 2.2), ...o }),
  );
  core.position.set(0, 0.2, -1.1);
  const hull = new THREE.Group();
  const rider = createRiderMesh(kind, u, isRival);
  hull.add(body, wire, core, rider);
  hull.rotation.order = 'YXZ';
  G.add(hull, ring, beam);
  G.userData = { hull, ph, ring, rider };
  G.position.y = 1.6;
  world.add(G);
  return G;
}
