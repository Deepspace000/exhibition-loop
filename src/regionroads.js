// Every street, road and highway of the region outside the suburbs that are built: only the roads themselves, with their kerbs, lines, bridges and the banks that lead up to them.
// The data come from OpenStreetMap through tools/make_region_roads.py: data/regionroads.bin, and regionroadsnorth.bin (up to Gympie). Main roads are always there; streets are made in squares of 2 km around the camera.
import * as THREE from 'three';
import { inMap } from './world.js';
import { surf, fineAt, landAt, region, uni, STRAD, MORCUT } from './region.js';

const TILE = 2000, BIG = 16000, MAIN = 6, B = { name: 0 };      // classes: 0 service … 5 busway, 6 tertiary link … 15 motorway
const gateway = (r, Q) => r.n === 'Gateway Motorway' && Math.abs(Q[0][0] - 6900) < 1600 && Math.abs(Q[0][1] + 1970) < 1600 && Q[Q.length - 1][2] - Q[0][2] > 900;      // the high bridge over the river: 50 m above the banks in the middle
let D = null;
const ss = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
function read(buf) {
  const v = new DataView(buf), n = v.getInt32(0, true), np = v.getInt32(4, true), nb = v.getInt32(8, true), o = 16 + n * 16, R = new Array(n);
  const pt = new Int16Array(buf.slice(o, o + np * 4)), jn = new Uint8Array(buf, o + np * 4, np), up = new Uint8Array(buf, o + np * 5, np), names = new TextDecoder().decode(new Uint8Array(buf, o + np * 6, nb)).split('\n'); let a = 0;
  for (let i = 0; i < n; i++) { const p = 16 + i * 16, ln = v.getUint8(p + 2), c = v.getUint16(p + 6, true); R[i] = { k: v.getUint8(p), w: v.getUint8(p + 1) / 5, ln: ln & 15, f: v.getUint8(p + 3), n: names[v.getUint16(p + 4, true)], x: v.getInt32(p + 8, true), z: v.getInt32(p + 12, true), a, c }; a += c; }
  return { R, pt, jn, up };
}
// two files read one after the other as one
function join(A, B) {
  const cat = (a, b) => { const o = new a.constructor(a.length + b.length); o.set(a); o.set(b, a.length); return o; }, at = A.jn.length; for (const r of B.R) { r.a += at; r.north = true; }
  return { R: A.R.concat(B.R), pt: cat(A.pt, B.pt), jn: cat(A.jn, B.jn), up: cat(A.up, B.up) };
}
export const pts = r => { const P = []; let x = r.x, z = r.z; for (let i = 0; i < r.c; i++) { x += D.pt[(r.a + i) * 2]; z += D.pt[(r.a + i) * 2 + 1]; P.push([x / 4, z / 4, D.jn[r.a + i], D.up[r.a + i] / 8]); } return P; };
// the line of a road with a point at every fold of the ground, in pieces that lie outside the built part: [x, z, metres along, metres to the next crossing, height above the ground]
function line(r) {
  const P = pts(r), out = []; let s = 0, run = null; const J = [], L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const len = L[P.length - 1]; P.forEach((p, i) => { if (p[2]) J.push(L[i]); });
  const jd = d => { let m = 31; for (const q of J) { const e = Math.abs(q - d); if (e < m) m = e; } return m; }, bridge = r.f & 2; r.len = len;
  const add = (x, z, d, u) => { if (inMap(x, z, 1)) { run = null; return; } if (!run) out.push(run = []); run.push([x, z, d, jd(d), u]); };
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i], l = L[i] - L[i - 1]; if (l < 0.05) continue; const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, T = [0]; let step = bridge ? 20 : 60;
    if (fineAt(a[0], a[1]) || fineAt(b[0], b[1])) step = 12; for (let k = 1, n = Math.ceil(l / step); k < n; k++) T.push(l * k / n);
    if (step > 12 && !bridge) { const gx = a[0] + 57000, gz = a[1] + 54750, cut = (g, d) => { if (Math.abs(d) < 1e-6) return; const e = g + d * l, lo = Math.min(g, e), hi = Math.max(g, e); for (let q = Math.ceil(lo / 250) * 250; q < hi; q += 250) T.push((q - g) / d); }; cut(gx, dx); cut(gz, dz); cut(gx + gz, dx + dz); }
    for (const q of J) for (const e of [-9, 9, -20, 20]) if (q + e > L[i - 1] && q + e < L[i]) T.push(q + e - L[i - 1]);
    T.sort((p, q) => p - q); let t0 = -1; for (const t of T) { if (t - t0 < 0.4) continue; t0 = t; add(a[0] + dx * t, a[1] + dz * t, L[i - 1] + t, a[3] + (b[3] - a[3]) * t / l); }
  }
  const e = P[P.length - 1]; add(e[0], e[1], len, e[3]); return out.filter(q => q.length > 1);
}
class Buf {      // one set of strips
  constructor() { this.p = []; this.q = []; this.i = []; this.s = []; this.t = []; this.n = 0; }
  v(x, y, z, sx, sz, u, d, s, r) { this.p.push(x, y, z); this.q.push(sx * 63, sz * 63, u * 127, Math.min(127, d * 4)); this.t.push(r.k, Math.round(r.w * 5), r.ln, r.f); this.s.push(s); return this.n++; }
  geo() { if (!this.n) return null; const g = new THREE.BufferGeometry(), F = (a, n, T, N) => new THREE.BufferAttribute(new T(a), n, N); g.setAttribute('position', F(this.p, 3, Float32Array)); g.setAttribute('aQ', F(this.q, 4, Int8Array)); g.setAttribute('aT', F(this.t, 4, Uint8Array)); g.setAttribute('aS', F(this.s, 1, Float32Array)); g.setIndex(this.n > 65535 ? F(this.i, 1, Uint32Array) : F(this.i, 1, Uint16Array)); g.computeBoundingSphere(); g.boundingSphere.radius += 60; return g; }
}
const side = (Q, i) => { const a = Q[Math.max(0, i - 1)], c = Q[i], b = Q[Math.min(Q.length - 1, i + 1)], n = (p, q) => { const x = q[0] - p[0], z = q[1] - p[1], l = Math.hypot(x, z) || 1; return [-z / l, x / l]; }; if (i === 0) return n(c, b); if (i === Q.length - 1) return n(a, c); const u = n(a, c), v = n(c, b), x = u[0] + v[0], z = u[1] + v[1], l = Math.hypot(x, z) || 1, m = Math.min(1.8, 2 / l); return [x / l * m, z / l * m]; };
// heights of the road at both its edges
function level(r, Q) {
  const n = Q.length, hw = r.w / 2, deck = r.f & 2, L = Q[n - 1][2] - Q[0][2], y0 = surf(Q[0][0], Q[0][1]) + Q[0][4], y1 = surf(Q[n - 1][0], Q[n - 1][1]) + Q[n - 1][4], hump = deck ? gateway(r, Q) ? 50 : Math.min(1.6, L * 0.008) : 0;
  return Q.map((q, i) => { const s = side(Q, i), x0 = q[0] - s[0] * hw, z0 = q[1] - s[1] * hw, x1 = q[0] + s[0] * hw, z1 = q[1] + s[1] * hw; let a, b; if (deck) { const t = L ? (q[2] - Q[0][2]) / L : 0; a = b = Math.max(y0 + (y1 - y0) * t + hump * Math.sin(Math.PI * t) ** 2, Math.min(y0, y1, 3)); } else { const c = surf(q[0], q[1]) + q[4], f = Math.min(1, q[4] / 0.8); a = surf(x0, z0) * (1 - f) + c * f; b = surf(x1, z1) * (1 - f) + c * f; } return [x0, a, z0, x1, b, z1, s]; });
}
function strip(b, r) {
  for (const Q of r.q ||= line(r)) { const E = level(r, Q), o = b.n; E.forEach((e, i) => { b.v(e[0], e[1], e[2], -e[6][0], -e[6][1], -1, Q[i][3], Q[i][2], r); b.v(e[3], e[4], e[5], e[6][0], e[6][1], 1, Q[i][3], Q[i][2], r); if (i) { const k = o + i * 2; b.i.push(k - 2, k - 1, k, k, k - 1, k + 1); } }); }
  if (r.k > 4 || r.f & 2) return; const Q = r.q; if (!Q.length) return;      // the round end of a street that goes nowhere
  const end = (q, d) => { if (Math.abs(q[2] - d) > 0.5) return; const R = r.k === 1 || r.k === 2 ? Math.max(r.w / 2 + 3.4, 7.5) : r.w / 2, c = b.v(q[0], surf(q[0], q[1]), q[1], 0, 0, 0, 0, d, r); for (let i = 0; i <= 14; i++) { const a = i / 14 * 2 * Math.PI, x = Math.cos(a), z = Math.sin(a); b.v(q[0] + x * R, surf(q[0] + x * R, q[1] + z * R), q[1] + z * R, x, z, 1, 0, d, r); if (i) b.i.push(c, c + i + 1, c + i); } };
  if (r.f & 16) end(Q[0][0], 0); if (r.f & 32) { const l = Q[Q.length - 1]; end(l[l.length - 1], r.len); }
}
// bridges, their piers and rails, and the banks of earth under roads that climb
function solid(list) {
  const P = [], C = [], I = [], quad = (a, b, c, d, col) => { const o = P.length / 3; P.push(...a, ...b, ...c, ...d); for (let i = 0; i < 4; i++) C.push(...col); I.push(o, o + 1, o + 2, o, o + 2, o + 3); }, CON = [0.52, 0.51, 0.48], DARK = [0.3, 0.3, 0.29], GRASS = [0.25, 0.32, 0.15];
  const box = (x, z, y0, y1, ux, uz, a, b) => { const p = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, v]) => [x + ux * u - uz * v, z + uz * u + ux * v]); for (let i = 0; i < 4; i++) { const m = p[i], n = p[(i + 1) % 4]; quad([m[0], y0, m[1]], [n[0], y0, n[1]], [n[0], y1, n[1]], [m[0], y1, m[1]], CON); } };
  for (const r of list) for (const Q of r.q ||= line(r)) {
    const deck = r.f & 2; if (!deck && !Q.some(q => q[4] > 0.3)) continue; const E = level(r, Q), e = deck ? 0.5 : 0.8, gw = deck && gateway(r, Q), gl = (Q[Q.length - 1][2] + Q[0][2]) / 2; let last = -1;
    for (let i = 1; i < Q.length; i++) {
      const a = E[i - 1], b = E[i], u = Q[i - 1][4], v = Q[i][4]; if (!deck && u < 0.15 && v < 0.15) continue;
      const at = (E, s, k, dy) => { const x = s < 0 ? E[0] : E[3], z = s < 0 ? E[2] : E[5], y = s < 0 ? E[1] : E[4]; return [x + s * E[6][0] * k, y + dy, z + s * E[6][1] * k]; };
      quad(at(a, -1, e, -0.12), at(b, -1, e, -0.12), at(b, 1, e, -0.12), at(a, 1, e, -0.12), deck ? CON : GRASS);
      for (const s of [-1, 1]) {
        if (deck) { quad(at(a, s, e, 0.95), at(b, s, e, 0.95), at(b, s, e, -1.25), at(a, s, e, -1.25), CON); quad(at(a, s, e - 0.3, 0.95), at(b, s, e - 0.3, 0.95), at(b, s, e - 0.3, -0.12), at(a, s, e - 0.3, -0.12), CON); quad(at(a, s, e, 0.95), at(b, s, e, 0.95), at(b, s, e - 0.3, 0.95), at(a, s, e - 0.3, 0.95), CON); }
        else { const f = (E, h) => { const k = e + h * 1.6 + 0.4, p = at(E, s, k, 0); p[1] = surf(p[0], p[2]) - 0.15; return p; }; quad(at(a, s, e, -0.12), at(b, s, e, -0.12), f(b, v), f(a, u), GRASS); }
      }
      if (deck) { quad(at(a, -1, e, -1.25), at(b, -1, e, -1.25), at(b, 1, e, -1.25), at(a, 1, e, -1.25), DARK); if (Q[i][2] - Math.max(last, Q[0][2]) > (gw ? 66 : 26) && !(gw && Math.abs(Q[i][2] - gl) < 130) && Q[Q.length - 1][2] - Q[i][2] > 12) { last = Q[i][2]; const g = surf(Q[i][0], Q[i][1]) - 2, [sx, sz] = b[6]; if (b[1] - g > 4.5) { box(Q[i][0], Q[i][1], b[1] - 2.4, b[1] - 1.2, sx, sz, r.w / 2 - 0.3, 0.7); for (const k of r.w > 11 ? [-0.3, 0.3] : [0]) box(Q[i][0] + sx * r.w * k, Q[i][1] + sz * r.w * k, g, b[1] - 2.3, sx, sz, 0.75, 0.6); } } }
    }
  }
  if (!P.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(P.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(I, 1) : new THREE.Uint16BufferAttribute(I, 1)); g.computeVertexNormals(); return g;
}
function paint(kerb, order) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.94, side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 - order * 0.3, polygonOffsetUnits: -6 - order * 4 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = `varying vec2 vMw; attribute vec4 aQ, aT; attribute float aS; varying vec4 vR; varying vec4 vT; varying float vD;\n` + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);').replace('#include <begin_vertex>', `#include <begin_vertex>
      float dd = distance(cameraPosition, position), hw = aT.y * 0.1, cl = aT.x;
      float k = cl > 14.5 ? 0.0017 : cl > 10.5 ? 0.0013 : cl > 8.5 ? 0.0010 : cl > 5.5 ? 0.0008 : 0.0005, ex = max(0.0, min(dd * k, cl > 14.5 ? 120.0 : 80.0) - hw)${kerb ? ' + 0.42' : ''};
      transformed.xz += aQ.xy / 63.0 * ex; transformed.y += 0.06 + dd * 0.0016; vR = vec4(aQ.z / 127.0 * hw, aS, aQ.w / 4.0, hw); vT = aT; vD = dd; vMw = position.xz;`);
    s.fragmentShader = STRAD + `uniform float uNight, uMorOn, uPortOn; uniform vec4 uMor, uPort;` + MORCUT + ` uniform sampler2D uPortM, uCootM; uniform vec4 uCoot; uniform float uCootOn; varying vec2 vMw; varying vec4 vR; varying vec4 vT; varying float vD;
      float ln(float x, float at, float w) { float f = max(fwidth(x), 0.02); return 1.0 - smoothstep(w - f * 0.5, w + f, abs(x - at)); }
      float h1(float n) { return fract(sin(n * 91.7) * 4375.5); }\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      if (uStrT_(vMw) > 0.5) discard; if (uPortOn > 0.5) { vec2 pq = (vMw - uPort.xy) * uPort.zw; if (pq.x > 0.0 && pq.y > 0.0 && pq.x < 1.0 && pq.y < 1.0 && texture2D(uPortM, pq).r > 0.5) discard; } if (uCootOn > 0.5) { vec2 cq = (vMw - uCoot.xy) * uCoot.zw; if (cq.x > 0.0 && cq.y > 0.0 && cq.x < 1.0 && cq.y < 1.0 && texture2D(uCootM, cq).r > 0.5) discard; } if (uMorOn > 0.5 && (uMorK > 0.5 ? morHide(vMw) : all(lessThan(abs(vMw - uMor.xy), uMor.zw - 1700.0)))) discard; vec4 tq = floor(vT + 0.5); float cl = tq.x, fl = tq.w, one = mod(fl, 2.0), dirt = mod(floor(fl / 4.0), 2.0), n = tq.z, hw = vR.w, x = vR.x;
      ${kerb ? `if (dirt > 0.5 || vD > 1800.0) discard; diffuseColor.rgb = vec3(0.50, 0.49, 0.46); diffuseColor.a = 1.0 - smoothstep(1100.0, 1800.0, vD);` : `
      vec3 c = cl > 14.5 ? vec3(0.205, 0.205, 0.2) : cl > 8.5 ? vec3(0.15, 0.152, 0.155) : vec3(0.175, 0.175, 0.172);
      float wear = 0.06 * sin(vR.y * 0.21 + cl) * sin(vR.y * 0.047) + 0.10 * (h1(floor(vR.y * 1.3) + floor(x * 1.7) * 57.0) - 0.5) * (1.0 - smoothstep(60.0, 220.0, vD)) * (1.0 - smoothstep(0.25, 0.9, fwidth(vR.y) + fwidth(x))); c *= 1.0 + wear;
      if (dirt > 0.5) c = vec3(0.36, 0.27, 0.17) * (1.0 + wear);
      float mk = 0.0, near = 1.0 - smoothstep(500.0, 1300.0, vD);
      if (near > 0.0 && dirt < 0.5 && cl > 2.5 && cl != 4.0) {
        float go = step(8.5, vR.z), w = hw * 2.0, dash = step(fract(vR.y / 12.0), 0.3);
        if (cl > 14.5) { mk = max(ln(x, -hw + 0.9, 0.07), ln(x, hw - 2.3, 0.07)); float lw = (w - 3.2) / n; for (float i = 1.0; i < 7.5; i++) { if (i >= n) break; mk = max(mk, ln(x, -hw + 0.9 + lw * i, 0.07) * dash); } }
        else if (one > 0.5) { float lw = w / n; for (float i = 1.0; i < 7.5; i++) { if (i >= n) break; mk = max(mk, ln(x, -hw + lw * i, 0.06) * dash); } if (cl > 11.5) mk = max(mk, max(ln(x, -hw + 0.4, 0.06), ln(x, hw - 0.4, 0.06))); mk *= go; }
        else { if (n > 2.5) { mk = max(ln(x, -0.13, 0.06), ln(x, 0.13, 0.06)); float lw = w / n; for (float i = 1.0; i < 7.5; i++) { if (i >= n) break; float at = -hw + lw * i; if (abs(at) > 0.6) mk = max(mk, ln(x, at, 0.06) * dash); } } else mk = ln(x, 0.0, 0.06) * dash; if (cl > 8.5 && n < 2.5) mk = max(mk, max(ln(x, -hw + 0.5, 0.05), ln(x, hw - 0.5, 0.05))); mk *= go; }
      }
      c = mix(c, vec3(0.8, 0.79, 0.74), mk * near * 0.85);
      float far = smoothstep(3500.0, 14000.0, vD); c = mix(c, cl > 14.5 ? vec3(0.80, 0.50, 0.20) : cl > 10.5 ? vec3(0.78, 0.70, 0.46) : cl > 8.5 ? vec3(0.62, 0.61, 0.54) : vec3(0.42, 0.43, 0.39), far);
      diffuseColor.rgb = c; diffuseColor.a = cl < 5.5 ? 1.0 - smoothstep(8500.0, 12500.0, vD) : cl < 8.5 ? 1.0 - smoothstep(26000.0, 40000.0, vD) : cl < 10.5 ? 1.0 - smoothstep(50000.0, 75000.0, vD) : 1.0;`}
      if (diffuseColor.a < 0.02) discard;`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      ${kerb ? '' : `{ float lamp = cl > 5.5 ? 46.0 : 62.0, p = abs(fract(vR.y / lamp) - 0.5) * lamp, g = mix(0.16 + 0.84 * exp(-p * p / 210.0) * exp(-x * x / 90.0), 0.36, smoothstep(250.0, 900.0, vD)); if (dirt < 0.5) totalEmissiveRadiance += vec3(1.0, 0.66, 0.34) * uNight * g * (cl > 8.5 ? 0.24 : 0.15) * (1.0 + smoothstep(2000.0, 12000.0, vD)); }`}`);
  };
  m.customProgramCacheKey = () => 'region-road-' + (kerb ? 1 : 0); return m;
}
export async function buildRegionRoads(APP, v = '') {
  const get = async f => { const b = await fetch('data/' + f + v); if (!b.ok) throw new Error('roads ' + b.status); return read(await b.arrayBuffer()); }; D = join(...await Promise.all([get('regionroads.bin'), get('regionroadsnorth.bin')]));
  const root = new THREE.Group(); root.name = 'region roads'; APP.scene.add(root); const M = { mk: paint(1, 0), sk: paint(1, 1), s: paint(0, 2), m: paint(0, 3), b: paint(0, 4), so: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, flatShading: true }) };
  const add = (g, mat, order, name, to = root) => { const o = new THREE.Mesh(g, mat); o.name = 'region ' + name; o.renderOrder = order; o.matrixAutoUpdate = false; to.add(o); return o; }, mid = r => { let x = r.x, z = r.z; for (let i = 0; i < r.c >> 1; i++) { x += D.pt[(r.a + i) * 2]; z += D.pt[(r.a + i) * 2 + 1]; } return [x / 4, z / 4]; };
  const kerbs = [], T = new Map(), TN = new Map(), big = new Map(), all = []; let t0 = performance.now();
  for (const r of D.R) { const [x, z] = mid(r); r.m = [x, z]; const k = Math.floor(x / TILE) + ',' + Math.floor(z / TILE); const Tk = r.north ? TN : T; let t = Tk.get(k); if (!t) { Tk.set(k, t = { x: (Math.floor(x / TILE) + 0.5) * TILE, z: (Math.floor(z / TILE) + 0.5) * TILE, s: [], m: [], g: null }); all.push(t); } (r.k < MAIN ? t.s : t.m).push(r); if (r.k >= MAIN) { const q = Math.floor(x / BIG) + ',' + Math.floor(z / BIG); let l = big.get(q); if (!l) big.set(q, l = []); l.push(r); } }
  for (const l of big.values()) {      // the main roads of the whole region, made once
    const a = new Buf(), d = new Buf(); for (const r of l) { strip(r.f & 2 ? d : a, r); r.q = null; } const g = a.geo(), h = d.geo(); if (g) { kerbs.push(add(g, M.mk, 5, 'road kerbs')); add(g, M.m, 8, 'main roads'); } if (h) add(h, M.b, 9, 'road bridges'); if (performance.now() - t0 > 30) { await new Promise(r => setTimeout(r)); t0 = performance.now(); }
  }
  const H = region.roads = { root, tiles: T, north: TN, count: D.R.length, loaded: 0 };
  const make = t => { const g = t.g = new THREE.Group(), a = new Buf(), d = new Buf(); g.name = 'region streets'; for (const r of t.s) strip(r.f & 2 ? d : a, r); const s = a.geo(), h = d.geo(), o = solid([...t.s, ...t.m]); if (s) { t.kb = add(s, M.sk, 6, 'street kerbs', g); add(s, M.s, 7, 'streets', g); } if (h) add(h, M.b, 9, 'street bridges', g); if (o) { const q = add(o, M.so, 0, 'bridges and banks', g); q.receiveShadow = true; } for (const r of [...t.s, ...t.m]) r.q = null; root.add(g); H.loaded++; };
  const drop = t => { root.remove(t.g); t.g.traverse(o => o.geometry?.dispose()); t.g = null; H.loaded--; };
  let n = 0, todo = []; const look = () => { const p = APP.camera.position, hi = p.y - landAt(p.x, p.z), R = hi > 12800 ? 0 : 12600; todo = []; for (const k of kerbs) k.visible = hi < 1800; for (const t of all) { const d = Math.hypot(t.x - p.x, t.z - p.z); if (t.kb) t.kb.visible = hi < 1800 && d < 3300; if (d < R) { if (!t.g) todo.push([d, t]); } else if (t.g && d > R + 2500) drop(t); } todo.sort((a, b) => b[0] - a[0]); };
  APP.hooks.tick.push(() => { if (n++ % 20 === 0) look(); const t = performance.now(); while (todo.length && performance.now() - t < 3) { const q = todo.pop()[1]; if (!q.g) make(q); } });
  // ---- names along the roads: highways from far off, streets when the camera is low
  const v0 = new THREE.Vector3(), scr = (x, z, cam, W, Hh) => { v0.set(x, landAt(x, z) + 2, z).project(cam); return v0.z > 1 ? null : [(v0.x + 1) * W / 2, (1 - v0.y) * Hh / 2]; };
  let near = [], pickT = 0, pickR = 0;      // which roads are near is worked out five times a second, where their names stand for every picture
  region.roadNames = (c, cam, hi, W, Hh, free) => {
    if (hi > 9000) return; const p = cam.position, R = hi > 2500 ? 14000 : hi > 900 ? 6000 : 1800, seen = []; if (--pickT < 0 || pickR !== R) { pickT = 12; pickR = R; const C = []; for (const t of all) { if (Math.hypot(t.x - p.x, t.z - p.z) > R + 1500) continue; for (const r of hi > 900 ? t.m : [...t.m, ...t.s]) { if (!r.n || r.f & 8 || hi > 2500 && r.k < 11) continue; const d = Math.hypot(r.m[0] - p.x, r.m[1] - p.z); if (d < R) C.push([d * (r.k > 8 ? 0.5 : 1), r]); } }
    C.sort((a, b) => a[0] - b[0]); near = C.slice(0, 400); } let k = 0; c.font = '600 11px system-ui, sans-serif';
    for (const [, r] of near) {
      if (inMap(r.m[0], r.m[1])) continue; const P = r.P ||= pts(r), i = Math.max(1, P.length >> 1), a = scr(P[i - 1][0], P[i - 1][1], cam, W, Hh), b = scr(P[i][0], P[i][1], cam, W, Hh); if (!a || !b) continue; const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; if (x < 0 || y < 0 || x > W || y > Hh || seen.some(q => q[0] === r.n && Math.hypot(q[1] - x, q[2] - y) < 420)) continue;
      const e = scr(P[0][0], P[0][1], cam, W, Hh), f = scr(P[P.length - 1][0], P[P.length - 1][1], cam, W, Hh), w = c.measureText(r.n).width / 2 + 2; if (r.k < 9 && e && f && Math.hypot(e[0] - f[0], e[1] - f[1]) < w * 1.3) continue; let g = Math.atan2(b[1] - a[1], b[0] - a[0]); if (g > Math.PI / 2) g -= Math.PI; if (g < -Math.PI / 2) g += Math.PI; const bw = Math.abs(Math.cos(g)) * w + 6, bh = Math.abs(Math.sin(g)) * w + 6; if (!free(x - bw, y - bh, x + bw, y + bh)) continue;
      seen.push([r.n, x, y]); c.save(); c.translate(x, y); c.rotate(g); c.lineWidth = 3; c.strokeStyle = r.k > 12 ? 'rgba(96,52,8,.85)' : 'rgba(24,28,32,.8)'; c.strokeText(r.n, 0, 0); c.fillStyle = r.k > 12 ? '#ffe2b4' : '#f1f1ec'; c.fillText(r.n, 0, 0); c.restore(); if (++k > 70) break;
    }
  };
  return H;
}
