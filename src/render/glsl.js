import { CURVE_RADIUS, FLOOR_RADIUS, RIM_DISTANCE, WALL_START } from '../config.js';

/** Shared shader snippets. */

export const DEFINES_GLSL = [
  ['FLOOR_RADIUS', FLOOR_RADIUS],
  ['CURVE_RADIUS', CURVE_RADIUS],
  ['WALL_START', WALL_START],
  ['RIM_DISTANCE', RIM_DISTANCE],
]
  .map(([name, value]) => '#define ' + name + ' ' + value.toFixed(4) + '\n')
  .join('');

/** Colour that distant things fade into. */
export const HAZE_COLOR = 'vec3(.13,.045,.22)';

/** h1: hash. ns: smooth value noise. */
export const NOISE_GLSL = `
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}`;

/** sf: 3D point on the arena at an angle, surface distance and height. Matches lift() in core/arena.js. */
export const SURFACE_GLSL = /* glsl */ `
  vec3 sf(float a, float r, float h) {
    float f = clamp((r-FLOOR_RADIUS)/CURVE_RADIUS, 0., 1.5707963);
    float R = min(r, FLOOR_RADIUS)+CURVE_RADIUS*sin(f)-sin(f)*h;
    return vec3(cos(a)*R, CURVE_RADIUS*(1.-cos(f))+max(0., r-WALL_START)+cos(f)*h, sin(a)*R);
  }
`;

/** hex: distance inside a hexagon tile. */
export const HEX_GLSL = `
float hex(vec2 q) {
  q = abs(q);
  return max(dot(q, vec2(.5, .8660254)), q.x);
}
`;
