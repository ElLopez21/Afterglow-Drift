import * as THREE from 'three';
import { bend, lift } from '../core/arena.js';
import { geyserPhase, poseAt } from '../core/obstacles.js';
import { state } from '../core/state.js';
import { createMaterial, GLOW } from '../render/materials.js';
import { world } from '../render/renderer.js';

/** Draws the obstacles. They are always hazard orange with white edges, whatever colour the arena is. */

const HAZARD = 'vec3(1., .46, .08)';
const HEIGHT = { pillar: 17, bar: 3.4, geyser: 24 };

const SHAPES = {
  pillar: new THREE.CylinderGeometry(0.92, 1, 1, 6, 1).translate(0, 0.5, 0),
  bar: new THREE.BoxGeometry(1, 1, 1),
  hub: new THREE.CylinderGeometry(1, 1.15, 1, 6, 1).translate(0, 0.5, 0),
  orb: new THREE.IcosahedronGeometry(1, 1),
  column: new THREE.CylinderGeometry(1, 1, 1, 40, 1, true).translate(0, 0.5, 0),
  disc: new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2),
};

const VERTEX = /* glsl */ `
  varying vec3 p, n, l;
  varying vec2 q;
  void main() {
    l = position;
    q = uv;
    vec4 w = modelMatrix*vec4(position, 1.);
    p = w.xyz;
    n = normalize(mat3(modelMatrix)*normal);
    gl_Position = projectionMatrix*viewMatrix*w;
  }
`;

/** Solid parts: dark glass, bright edges and hazard stripes that climb the sides. */
const solid = (edges, stripes) =>
  createMaterial(
    VERTEX,
    /* glsl */ `
  varying vec3 p, n, l;
  varying vec2 q;
  void main() {
    float d = length(p-cam);
    // Thin out right in front of the camera, so nothing blocks the view.
    if (d < 13. && h1(floor(gl_FragCoord.xy*.5)) > d/13.) discard;
    float rim = pow(1.-abs(dot(normalize(n), normalize(cam-p))), 2.5);
    float edge = ${edges};
    float stripe = ${stripes};
    vec3 c = vec3(.05, .022, .035);
    c += ${HAZARD}*(stripe*.62+rim*.6+.1);
    c += mix(${HAZARD}, vec3(1.), .35)*edge*(1.15+beat*.7);
    gl_FragColor = vec4(c, 1.);
  }
`,
    {},
    { side: THREE.DoubleSide },
  );

const FACET_EDGE = 'max(smoothstep(.44, .49, abs(fract(q.x*6.)-.5)), step(.5, abs(n.y))*.35)';
const pillarMaterial = solid(
  FACET_EDGE,
  'step(.5, fract(q.y*7.+q.x*6.-t*.5))*smoothstep(.55, 0., q.y)*step(abs(n.y), .5)',
);
const barMaterial = solid(
  'step(.5, abs(n.y))*max(smoothstep(.38, .48, abs(l.x)), smoothstep(.485, .5, abs(l.z)))+smoothstep(.36, .48, abs(l.y))*step(abs(n.y), .5)',
  'step(.5, fract(l.z*9.+l.y*.6-sign(l.x)*t*1.2))',
);
const orbMaterial = solid('smoothstep(.12, .02, min(q.y, 1.-q.y))*.3', 'step(.62, fract(l.y*2.5+l.x*1.3))');
const wireMaterial = new THREE.MeshBasicMaterial({
  color: new THREE.Color(0.42, 0.17, 0.02),
  wireframe: true,
  ...GLOW,
});

/** A ring on the floor that fills up as a warning, and a column of light when it goes off. */
function createGeyser(group, { r }) {
  const warning = { value: 0 };
  const power = { value: 0 };
  const disc = new THREE.Mesh(
    SHAPES.disc,
    createMaterial(
      VERTEX,
      /* glsl */ `
  uniform float warning, power;
  varying vec3 p, n, l;
  varying vec2 q;
  void main() {
    float r = length(l.xz);
    float ring = smoothstep(.9, .95, r)+smoothstep(.05, .0, abs(r-warning))*step(.01, warning);
    float fill = step(r, warning)*(.25+.2*sin(t*22.));
    float idle = .5+.5*step(.5, fract(atan(l.x, l.z)*2.546+t*.3));
    gl_FragColor = vec4(${HAZARD}*(ring*(.45*idle+warning)+fill*step(.01, warning)+power*(1.4-r)), 1.);
  }
`,
      { warning, power },
      GLOW,
    ),
  );
  disc.scale.set(r, 1, r);
  disc.position.y = 0.25;
  const column = new THREE.Mesh(
    SHAPES.column,
    createMaterial(
      VERTEX,
      /* glsl */ `
  uniform float power;
  varying vec3 p, n, l;
  varying vec2 q;
  void main() {
    float d = length(p-cam);
    float streak = ns(vec2(q.x*46., q.y*5.-t*9.));
    vec3 c = mix(${HAZARD}, vec3(1., .9, .7), streak*.6)*(.28+streak*.75)*(1.-q.y*.85);
    c += vec3(1., .85, .6)*smoothstep(.06, 0., q.y);
    gl_FragColor = vec4(c*power*smoothstep(3., 14., d), 1.);
  }
`,
      { power },
      GLOW,
    ),
  );
  column.scale.set(r, HEIGHT.geyser, r);
  group.add(disc, column);
  return (obstacle, time) => {
    const phase = geyserPhase(obstacle, time);
    warning.value = phase.erupting ? 0 : phase.warning;
    power.value += ((phase.erupting ? 1 : 0) - power.value) * 0.35;
    column.visible = power.value > 0.02;
    column.scale.y = HEIGHT.geyser * power.value;
  };
}

const builders = {
  pillar(group, { r }) {
    const body = new THREE.Mesh(SHAPES.pillar, pillarMaterial);
    body.scale.set(r, HEIGHT.pillar + r, r);
    group.add(body);
  },
  bar(group, { length, r }) {
    const beam = new THREE.Mesh(SHAPES.bar, barMaterial);
    beam.scale.set(r * 2, HEIGHT.bar, length * 2);
    beam.position.y = HEIGHT.bar / 2 + 0.3;
    const hub = new THREE.Mesh(SHAPES.hub, pillarMaterial);
    hub.scale.set(2.6, 7, 2.6);
    group.add(beam, hub);
  },
  orb(group, { r }) {
    const ball = new THREE.Group();
    ball.add(new THREE.Mesh(SHAPES.orb, orbMaterial), new THREE.Mesh(SHAPES.orb, wireMaterial));
    ball.children[1].scale.setScalar(1.03);
    ball.scale.setScalar(r);
    ball.position.y = r * 0.8;
    group.add(ball);
    return (obstacle, time) => {
      ball.rotation.x = time * obstacle.spin * 6;
    };
  },
  geyser: createGeyser,
};

let shown = [];

/** Replace whatever is on the map with a new set. */
export function showObstacles(obstacles) {
  for (const { group } of shown) world.remove(group);
  shown = obstacles.map((obstacle) => {
    const group = new THREE.Group();
    const update = builders[obstacle.kind](group, obstacle);
    world.add(group);
    return { obstacle, group, update };
  });
  updateObstacles();
}

const right = new THREE.Vector3();
const up = new THREE.Vector3();
const forward = new THREE.Vector3();
const basis = new THREE.Matrix4();

/** Stand every obstacle on the surface where it is right now. */
export function updateObstacles() {
  for (const { obstacle, group, update } of shown) {
    const { x, z, angle } = poseAt(obstacle, state.clock);
    const point = lift(x, z);
    group.position.set(point.px, point.py, point.pz);
    up.set(point.nx, point.ny, point.nz);
    forward.set(...bend(point, Math.sin(angle), Math.cos(angle)));
    right.crossVectors(up, forward);
    group.quaternion.setFromRotationMatrix(basis.makeBasis(right, up, forward));
    update?.(obstacle, state.clock);
  }
}
