// The floor of the forests of Stradbroke and Bribie: fallen leaves and bark, low green, and pale sand showing through, instead of plain green. Used by the ground of each (stradbroke.js, world.js, region.js).
import * as THREE from 'three';
const none = new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat); none.needsUpdate = true;
let tex = null; const noise = () => { if (!tex) { tex = new THREE.TextureLoader().load('moreton/assets/noise.png'); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 8; } return tex; };
export const floorUni = { uFlN: { get value() { return noise(); } }, uFlM: { value: none }, uFlR: { value: new THREE.Vector4(0, 0, 0, 0) } };      // uFlM: where the forest of Bribie stands, uFlR: its corner and 1 / its size
export const FLOOR = `uniform sampler2D uFlN, uFlM; uniform vec4 uFlR;
vec3 forestFloor(vec2 w, float d) {
  mat2 r1 = mat2(0.79, 0.61, -0.61, 0.79), r2 = mat2(0.34, 0.94, -0.94, 0.34); vec2 w1 = r1 * w, w2 = r2 * w; vec4 a = texture2D(uFlN, w / 83.0), b = texture2D(uFlN, w1 / 31.0 + 0.3), b2 = texture2D(uFlN, w2 / 47.0 + 0.6), c = texture2D(uFlN, w2 / 11.3 + 0.7), c2 = texture2D(uFlN, w / 7.9 + 0.2), e = (texture2D(uFlN, w1 / 5.3 + 0.1) + texture2D(uFlN, w2 / 3.7 + 0.5)) * 0.5; float nr = 1.0 - smoothstep(60.0, 420.0, d), hi = 1.0 - smoothstep(25.0, 110.0, d);
  vec3 f = mix(vec3(0.135, 0.098, 0.062), vec3(0.07, 0.082, 0.034), smoothstep(0.4, 0.62, b.r * 0.6 + a.b * 0.4)); f = mix(f, vec3(0.34, 0.29, 0.205), smoothstep(0.56, 0.72, a.g * 0.55 + b.g * 0.3 + c.r * 0.15));
  f *= mix(1.0, (0.62 + 0.38 * (c.g + c2.g)) * (0.72 + 0.56 * b2.b), nr); f = mix(f, f * mix(vec3(0.5), vec3(1.6, 1.48, 1.3), smoothstep(0.43, 0.58, e.r * 0.6 + e.g * 0.4)), 0.7 * hi); return mix(f, vec3(0.05, 0.088, 0.032), smoothstep(90.0, 900.0, d));
}
float forestAt(vec2 w) { vec2 u = (w - uFlR.xy) * uFlR.zw; return uFlR.z > 0.0 && u.x > 0.0 && u.y > 0.0 && u.x < 1.0 && u.y < 1.0 ? smoothstep(0.3, 0.7, texture2D(uFlM, u).r + (texture2D(uFlN, w / 17.0).r - 0.5) * 0.5) : 0.0; }
`;

// ---- trees painted on the far ground (the Gold Coast hills): a crown on the very spot where src/wildwood.js would stand its far tree, so the real
// trees take over in the same places as the camera comes near; further out, where a crown is smaller than a dot of the screen, only how thickly they stand.
// uFwT: the woods maps of the Gold Coast in one (red: kind of each 8 m, green: how much of the ground the crowns cover there; one texture, as slots are few), uFwR: corner and size of a dot, uFwS: dots across and down,
// uFwP: from how far, full from, the sun's way (x, z). uFwQ: per kind [share with a tree, height factor, town], uFwC: the kinds' parts of each tree, uFwW: [low, high] heights
const none2 = new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat); none2.needsUpdate = true;
// a Glass House peak that stands inside a built section is drawn by src/glasspeaks.js; that section's own ground is left out under it. uGpM: where (one small picture for all of them), uGpB: its corner and 1 / size
export const peakUni = { uGpM: { value: none2 }, uGpB: { value: new THREE.Vector4(0, 0, 0, 0) } };
export const PEAKCUT = 'uniform sampler2D uGpM; uniform vec4 uGpB; bool peakHere(vec2 p) { vec2 q = (p - uGpB.xy) * uGpB.zw; return q.x > 0.0 && q.y > 0.0 && q.x < 1.0 && q.y < 1.0 && texture2D(uGpM, q).r > 0.5; }\n';
export const farUni = { uFwT: { value: none2 }, uFwR: { value: new THREE.Vector4(0, 0, 0, 0) }, uFwS: { value: new THREE.Vector2(1, 1) }, uFwP: { value: new THREE.Vector4(3000, 3800, 0.6, 0.6) }, uFwQ: { value: Array.from({ length: 12 }, () => new THREE.Vector3()) },
  uFwC: { value: new Float32Array(12 * 9) }, uFwW: { value: Array.from({ length: 15 }, () => new THREE.Vector2()) }, uFwF: { value: 0.5 }, uFwOn: { value: 0 } };
export const FARWOOD = `uniform sampler2D uFwT; uniform vec4 uFwR, uFwP; uniform vec2 uFwS; uniform vec3 uFwQ[12]; uniform float uFwC[108]; uniform vec2 uFwW[15]; uniform float uFwF, uFwOn;
float fwH(int i, int j, int k) { uint h = (uint(i + k * 977) * 73856093u) ^ (uint(j - k * 311) * 19349663u); h = (h ^ (h >> 13u)) * 1274126177u; return float(h ^ (h >> 16u)) / 4294967296.0; }
float fwWave(vec2 p) { ivec2 i = ivec2(floor(p)); vec2 f = fract(p), u = f * f * (3.0 - 2.0 * f); return mix(mix(fwH(i.x, i.y, 9), fwH(i.x + 1, i.y, 9), u.x), mix(fwH(i.x, i.y + 1, 9), fwH(i.x + 1, i.y + 1, 9), u.x), u.y); }
int fwKind(vec2 p) { vec2 u = (p - uFwR.xy) / uFwR.zw; return u.x >= 0.0 && u.y >= 0.0 && u.x < uFwS.x && u.y < uFwS.y ? int(texelFetch(uFwT, ivec2(u), 0).r * 255.0 + 0.5) : 0; }
float fwCover(vec2 p) { vec2 u = (p - uFwR.xy) / (uFwR.zw * uFwS); return min(u.x, u.y) > 0.0 && max(u.x, u.y) < 1.0 ? texture2D(uFwT, u).g : 0.0; }
// the ground colour with the far trees on it. d: how far from the camera
// the forest of the rest of the map (wherever the plain map is painted as forest; the real trees stand on it near the view, wildwood.js): under the trees the forest floor,
// from some way off the tree tops themselves, in the same greens as the real crowns, and so on out to the horizon: a forested hill keeps its colour at every distance
vec3 farWild(vec2 p, vec3 g, float d) {
  vec2 q = (p - uFwR.xy) / (uFwR.zw * uFwS); if (q.x >= 0.0 && q.y >= 0.0 && q.x < 1.0 && q.y < 1.0) return g;
  float gk = smoothstep(0.012, 0.04, g.g - max(g.r, g.b)) * (1.0 - smoothstep(0.20, 0.27, g.g)) * (1.0 - smoothstep(0.13, 0.17, g.r)); if (gk < 0.001) return g;
  float on = smoothstep(350.0, 1100.0, d), px = length(fwidth(p)), sc = max(24.0, px * 2.6), cl = fwWave(p / sc) * 0.62 + fwWave(p / (sc * 2.7) + 17.0) * 0.38, amp = 1.0 - smoothstep(90.0, 260.0, px);
  vec3 top = vec3(0.075, 0.105, 0.038), hole = vec3(0.022, 0.036, 0.016), cc = mix(vec3(0.042, 0.068, 0.026), mix(hole, top, smoothstep(0.28, 0.78, cl)), amp);
  if (on < 0.999) { vec3 fl = forestFloor(p, d); cc = mix(mix(fl * 0.5, vec3(0.04, 0.062, 0.024), 0.45), cc, on); }      // (leaf litter and low growth in the shade, not the pale sand of the islands)
  return mix(g, cc, gk * 0.92);
}
vec3 farWood(vec2 p, vec3 g, float d) {
  float on = smoothstep(uFwP.x, uFwP.y, d); if (on < 0.001 || uFwOn < 0.5) return g;
  float px = length(fwidth(p)); vec3 crownC = vec3(0.042, 0.068, 0.026), shadeC = g * 0.55; vec2 sun = uFwP.zw;
  float cov = fwCover(p); if (cov < 0.004) return g;
  // from far off: clumps of crowns, lit tops and dark gaps, that grow with the distance so that they never shrink below a few dots (a canopy seen from afar)
  float sc = max(24.0, px * 2.6), cl = fwWave(p / sc) * 0.62 + fwWave(p / (sc * 2.7) + 17.0) * 0.38, amp = 1.0 - smoothstep(90.0, 260.0, px);
  vec3 top = vec3(0.075, 0.105, 0.038), hole = vec3(0.022, 0.036, 0.016), cc = mix(hole, top, smoothstep(0.28, 0.78, cl));
  vec3 far = mix(g, mix(crownC, cc, amp), min(1.0, cov * 1.25));
  float fine = 1.0 - smoothstep(3.0, 7.0, px); if (fine < 0.01) return mix(g, far, on);
  // the trees whose crowns may reach here: one place in every 22 m (the far squares plant every other 11 m), the two nearest each way
  ivec2 A = ivec2(floor(p / 11.0)); A -= ivec2(A.x & 1, A.y & 1); ivec2 B = A + ivec2(fract(p.x / 22.0) > 0.5 ? 2 : -2, fract(p.y / 22.0) > 0.5 ? 2 : -2);
  float lit = -1.0, shade = 0.0;
  for (int n = 0; n < 4; n++) {
    int a = (n & 1) == 0 ? A.x : B.x, b = n < 2 ? A.y : B.y; vec2 t = (vec2(a, b) + vec2(fwH(a, b, 1), fwH(a, b, 2))) * 11.0; int k = fwKind(t); if (k == 0) continue;
    vec3 q = uFwQ[k]; bool town = q.z > 0.5 && t.y > 28000.0 && t.x > 20000.0; float grove = fwWave(t / 60.0);
    if (fwH(a, b, 3) > q.x * (0.62 + 0.75 * grove) * (town ? 1.45 : 1.0)) continue;
    float s = fwH(a, b, 4); int sp = 0; for (int i = 0; i < 9; i++) { if (s > uFwC[k * 9 + i]) sp = i + 1; }
    vec2 w = uFwW[min(sp, 14)]; float h = (w.x + (w.y - w.x) * fwH(a, b, 5) * (0.5 + 0.5 * grove)) * q.y, r = h * uFwF, e = length(p - t);
    shade = max(shade, 1.0 - smoothstep(r * 0.7, r * 1.05, length(p - t + sun * r * 0.8)));
    if (e < r + px) { float c = 1.0 - smoothstep(r - px, r + px, e), m = sqrt(max(0.0, 1.0 - e * e / (r * r))); float l = 0.62 + 0.55 * dot((p - t) / max(r, 0.1), sun) * m + 0.25 * m; lit = max(lit, c * l); }
  }
  vec3 near = mix(g, shadeC, shade * 0.75); if (lit > 0.0) near = mix(near, crownC * (0.55 + lit * 1.1), min(1.0, lit * 1.6));
  return mix(g, mix(far, near, fine), on);
}
`;
