import * as THREE from 'three';
import { lerp, TAU } from '../core/math.js';

/** Glider shapes, built from simple parametric surfaces. */

/** Grid of points from fn(u, v), both 0 to 1. */
function shell(fn, nu, nv) {
  const p = [],
    ix = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) p.push(...fn(i / nu, j / nv));
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++) {
      const a = i * (nv + 1) + j,
        b = a + nv + 1;
      ix.push(a, b, a + 1, b, b + 1, a + 1);
    }
  return { p, ix };
}
/** Swept wing that thins towards the tips. */
function wing(span, front, back, sweep, lift, z0, y0 = 0) {
  return shell(
    (u, v) => {
      const s = u * 2 - 1,
        k = Math.abs(s),
        ch = lerp(front, -back, v),
        tap = (1 - k ** 1.7) * 0.93 + 0.07,
        x = s * span;
      return [x, y0 + lift * 1.7 * k ** 1.5 + 0.16 * Math.sin(v * Math.PI) * tap, z0 + ch * tap - sweep * k ** 1.4];
    },
    22,
    7,
  );
}
/** Rounded fuselage. */
function pod(l, w, h, z = 0, y = 0) {
  return shell(
    (u, v) => {
      const a = u * Math.PI,
        b = v * TAU,
        r = Math.sin(a) ** 0.8;
      return [Math.cos(b) * r * w, y + Math.sin(b) * r * h, z + Math.cos(a) * l];
    },
    14,
    10,
  );
}
/** One hull per entry in CRAFTS, in the same order. */
export const HULLS = [
  [wing(2.7, 1.7, 1.0, 1.5, 0.55, 0.2), pod(2.1, 0.42, 0.36, 0.3, 0.12), pod(1.6, 0.07, 0.07, -2.4, 0.1)],
  [
    wing(2.5, 1.5, 0.5, -0.5, 1.0, 0.6, 0.05),
    wing(1.8, 0.6, 1.2, 1.0, -0.35, -0.8, -0.05),
    pod(1.7, 0.36, 0.4, 0.1, 0.12),
  ],
  [wing(1.55, 1.0, 1.1, 1.9, 0.2, -0.6), wing(0.9, 0.5, 0.3, 0.5, -0.3, 1.7), pod(3.0, 0.33, 0.3, 0.2, 0.08)],
].map((parts) => {
  const p = [],
    ix = [];
  for (const s of parts) {
    const o = p.length / 3;
    p.push(...s.p);
    ix.push(...s.ix.map((i) => i + o));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return { geometry: g, wireframe: new THREE.WireframeGeometry(g) };
});
