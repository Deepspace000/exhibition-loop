// The floor of the forests of Stradbroke and Bribie: fallen leaves and bark, low green, and pale sand showing through, instead of plain green. Used by the ground of each (stradbroke.js, world.js, region.js).
import * as THREE from 'three';
const none = new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat); none.needsUpdate = true;
let tex = null; const noise = () => { if (!tex) { tex = new THREE.TextureLoader().load('moreton/assets/noise.png'); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 8; } return tex; };
export const floorUni = { uFlN: { get value() { return noise(); } }, uFlM: { value: none }, uFlR: { value: new THREE.Vector4(0, 0, 0, 0) } };      // uFlM: where the forest of Bribie stands, uFlR: its corner and 1 / its size
export const FLOOR = `uniform sampler2D uFlN, uFlM; uniform vec4 uFlR;
vec3 forestFloor(vec2 w, float d) {
  mat2 r1 = mat2(0.79, 0.61, -0.61, 0.79), r2 = mat2(0.34, 0.94, -0.94, 0.34); vec2 w1 = r1 * w, w2 = r2 * w; vec4 a = texture2D(uFlN, w / 83.0), b = texture2D(uFlN, w1 / 31.0 + 0.3), b2 = texture2D(uFlN, w2 / 47.0 + 0.6), c = texture2D(uFlN, w2 / 11.3 + 0.7), c2 = texture2D(uFlN, w / 7.9 + 0.2), e = (texture2D(uFlN, w1 / 5.3 + 0.1) + texture2D(uFlN, w2 / 3.7 + 0.5)) * 0.5; float nr = 1.0 - smoothstep(60.0, 420.0, d), hi = 1.0 - smoothstep(25.0, 110.0, d);
  vec3 f = mix(vec3(0.135, 0.098, 0.062), vec3(0.07, 0.082, 0.034), smoothstep(0.4, 0.62, b.r * 0.6 + a.b * 0.4)); f = mix(f, vec3(0.34, 0.29, 0.205), smoothstep(0.56, 0.72, a.g * 0.55 + b.g * 0.3 + c.r * 0.15));
  f *= mix(1.0, (0.62 + 0.38 * (c.g + c2.g)) * (0.72 + 0.56 * b2.b), nr); f = mix(f, f * mix(vec3(0.5), vec3(1.6, 1.48, 1.3), smoothstep(0.43, 0.58, e.r * 0.6 + e.g * 0.4)), 0.7 * hi); return mix(f, vec3(0.062, 0.072, 0.034), smoothstep(90.0, 900.0, d));
}
float forestAt(vec2 w) { vec2 u = (w - uFlR.xy) * uFlR.zw; return uFlR.z > 0.0 && u.x > 0.0 && u.y > 0.0 && u.x < 1.0 && u.y < 1.0 ? smoothstep(0.3, 0.7, texture2D(uFlM, u).r + (texture2D(uFlN, w / 17.0).r - 0.5) * 0.5) : 0.0; }
`;
