import * as THREE from 'three';
import { camera, onResize, renderer, scene, uniforms, world } from './renderer.js';

/** Draws each frame: reflection, scene, bloom, then colour fringe and grain. */

const createTarget = (options = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, ...options });

export const reflectionTarget = createTarget();
const sceneTarget = createTarget({ samples: 4 });
const bloomNear = [createTarget({ depthBuffer: false }), createTarget({ depthBuffer: false })];
const bloomWide = [createTarget({ depthBuffer: false }), createTarget({ depthBuffer: false })];

onResize((width, height) => {
  const fit = (target, divisor) =>
    target.setSize(Math.max(2, (width / divisor) | 0), Math.max(2, (height / divisor) | 0));
  fit(sceneTarget, 1);
  fit(reflectionTarget, 2);
  bloomNear.forEach((target) => fit(target, 3));
  bloomWide.forEach((target) => fit(target, 10));
});

const screenScene = new THREE.Scene();
const screenCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const screenQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
screenQuad.frustumCulled = false;
screenScene.add(screenQuad);

const createScreenMaterial = (fragmentShader, materialUniforms) =>
  new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 u;\nvoid main() {\n  u = uv;\n  gl_Position = vec4(position.xy, 0., 1.);\n}',
    fragmentShader: 'varying vec2 u;\n' + fragmentShader,
    uniforms: materialUniforms,
    depthTest: false,
    depthWrite: false,
  });

const blurMaterial = createScreenMaterial(
  /* glsl */ `
  uniform sampler2D a;
  uniform vec2 d;
  uniform float th;
  void main() {
    vec3 c = vec3(0.);
    float w = 0.;
    for(int i = -6;i<=6;i++) {
      float f = float(i), g = exp(-f*f*.08);
      vec3 s = min(texture2D(a, u+d*f).rgb, vec3(6.));
      float m = max(s.r, max(s.g, s.b));
      c += s*max(0., m-th)/max(m, .001)*g;
      w += g;
    }
    gl_FragColor = vec4(c/w, 1.);
  }
`,
  { a: { value: null }, d: { value: new THREE.Vector2() }, th: { value: 0 } },
);

const finalMaterial = createScreenMaterial(
  /* glsl */ `
  uniform sampler2D a, b, e;
  uniform float t, ab;
  uniform vec2 res;
  void main() {
    vec2 q = u-.5;
    float r = dot(q, q);
    vec2 o = q*r*ab;
    vec3 c = vec3(texture2D(a, u+o).r, texture2D(a, u).g, texture2D(a, u-o).b);
    c += texture2D(b, u).rgb*.75+texture2D(e, u).rgb*.8;
    c = 1.-exp(-c*1.25);
    c = pow(c, vec3(1.06));
    c *= 1.-r*.75;
    c += (fract(sin(dot(u*res+t, vec2(12.9, 78.2)))*43758.)-.5)*.022;
    gl_FragColor = vec4(c, 1.);
  }
`,
  {
    a: { value: sceneTarget.texture },
    b: { value: bloomNear[0].texture },
    e: { value: bloomWide[0].texture },
    t: uniforms.t,
    res: uniforms.res,
    ab: { value: 0.02 },
  },
);

/** How far red and blue separate towards the screen edges. */
export function setColorFringe(amount) {
  finalMaterial.uniforms.ab.value = amount;
}

function drawScreen(material, target) {
  screenQuad.material = material;
  renderer.setRenderTarget(target);
  renderer.render(screenScene, screenCamera);
}

function blur(source, target, x, y, threshold = 0) {
  blurMaterial.uniforms.a.value = source.texture;
  blurMaterial.uniforms.d.value.set(x / target.width, y / target.height);
  blurMaterial.uniforms.th.value = threshold;
  drawScreen(blurMaterial, target);
}

let water = null;
export function setWater(mesh) {
  water = mesh;
}

export function renderFrame() {
  // Reflection: the same view with the world flipped below the water line.
  water.visible = false;
  world.scale.y = -1;
  renderer.setRenderTarget(reflectionTarget);
  renderer.render(scene, camera);

  water.visible = true;
  world.scale.y = 1;
  renderer.setRenderTarget(sceneTarget);
  renderer.render(scene, camera);

  blur(sceneTarget, bloomNear[1], 1, 0, 0.55);
  blur(bloomNear[1], bloomNear[0], 0, 1);
  blur(bloomNear[0], bloomWide[1], 1, 0);
  blur(bloomWide[1], bloomWide[0], 0, 1);
  drawScreen(finalMaterial, null);
}
