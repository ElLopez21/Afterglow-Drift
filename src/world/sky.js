import * as THREE from 'three';
import { createMaterial } from '../render/materials.js';
import { world } from '../render/renderer.js';

/** Night sky with stars, an aurora and the moon. */
export function createSky() {
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1200, 32, 20),
    createMaterial(
      /* glsl */ `
  varying vec3 d;
  void main() {
    d = position/1200.;
    gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.);
  }
`,
      /* glsl */ `
  varying vec3 d;
  void main() {
    vec3 n = normalize(d);
    float y = max(n.y, 0.);
    vec3 c = mix(vec3(.42, .09, .36), vec3(.10, .035, .22), smoothstep(0., .22, y));
    c = mix(c, vec3(.018, .012, .06), smoothstep(.15, .75, y));
    vec2 s = vec2(atan(n.z, n.x)*60., n.y*70.);
    float st = h1(floor(s));
    vec2 f = fract(s)-.5;
    c += step(.975, st)*smoothstep(.2, 0., length(f))*smoothstep(.12, .4, y)*(.5+.5*sin(t*2.+st*900.));
    float a = atan(n.z, n.x);
    float w = ns(vec2(a*3.+t*.03, t*.05))*.25+.3;
    float au = exp(-pow((n.y-w)*9., 2.))*ns(vec2(a*22., t*.2));
    c += au*vec3(.08, .5, .42)*.55;
    vec3 m = normalize(vec3(-.35, .34, 1.));
    float q = acos(clamp(dot(n, m), -1., 1.));
    float disc = smoothstep(.118, .114, q);
    vec2 mp = (n-m).xy*22.;
    c = mix(c, vec3(1., .86, .93)*(.72+.3*ns(mp*1.4)), disc);
    c += vec3(.8, .35, .6)*exp(-q*5.)*.3;
    gl_FragColor = vec4(c, 1.);
  }
`,
      {},
      { side: THREE.DoubleSide, depthWrite: false },
    ),
  );
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  world.add(sky);
}
