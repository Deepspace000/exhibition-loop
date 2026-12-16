// Landmarks south and east of the city, modelled by hand: the Gabba cricket ground at Woolloongabba and the old timber lighthouse at Cleveland Point.
import * as THREE from 'three';
import { hAt, nightGlow } from './world.js';
import { Kit, inPoly } from './tipkit.js';
import { LITE } from './device.js';

const GABBA = [1100.4, 3420.7], has = (S, id) => S.lines?.some(l => (l.id || l) === id);
let bowl = null;      // outline of the ground and of the field inside it
export function prepEast(S) {
  if (has(S, 'cleveland')) { const set = (x, z, o) => { for (const b of S.buildings) if (Math.abs(b.p[0][0] - x) < 90 && Math.abs(b.p[0][1] - z) < 90 && inPoly(b.p, x, z)) Object.assign(b, o); };
    set(25552, 7531, { n: 'Grand View Hotel', c: 'public', h: 8.4, bm: 'plaster', wc: '#f1ecdf', rs: 'hipped', rc: '#8d969b' }); set(22832, 4572, { n: 'Ormiston House', c: 'public', h: 5.6, bm: 'brick', wc: '#a6593f', rs: 'hipped', rc: '#8d969b' });
    const lx = 25888, lz = 6115; (S.bare ||= []).push(Array.from({ length: 12 }, (_, i) => [lx + Math.cos(i * 0.5236) * 24, lz + Math.sin(i * 0.5236) * 24])); S.trees = S.trees.filter(t => Math.hypot(t[0] - lx, t[1] - lz) > 26);      // open grass around the lighthouse
    }
  if (has(S, 'boggo')) for (const b of S.buildings) if (b.c === 'stadium' && b.holes?.length && Math.hypot(b.p[0][0] - GABBA[0], b.p[0][1] - GABBA[1]) < 200) { b.lm = 1; bowl = { out: b.p, hole: b.holes[0] }; S.trees = S.trees.filter(t => Math.abs(t[0] - GABBA[0]) > 130 || Math.abs(t[1] - GABBA[1]) > 130 || !inPoly(b.p, t[0], t[1]) && !inPoly(bowl.hole, t[0], t[1])); }
}
// how far it is from the middle to an outline, in one direction
const reach = (P, c, a) => { const dx = Math.cos(a), dz = Math.sin(a); let r = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [x0, z0] = P[j], [x1, z1] = P[i], ex = x1 - x0, ez = z1 - z0, d = dx * ez - dz * ex; if (Math.abs(d) < 1e-9) continue; const t = ((x0 - c[0]) * ez - (z0 - c[1]) * ex) / d, u = ((x0 - c[0]) * dz - (z0 - c[1]) * dx) / d; if (t > 0 && u >= 0 && u <= 1) r = Math.max(r, t); } return r; };

export function buildEast(scene, S) {
  const K = new Kit(), N = new Kit(), root = new THREE.Group(), spots = []; root.name = 'east side landmarks'; let seed = 77; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  if (bowl) {
    const c = GABBA, n = LITE ? 72 : 144, g = hAt(c[0], c[1]), at = (a, r, y) => [c[0] + Math.cos(a) * r, g + y, c[1] + Math.sin(a) * r], R = Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return { a, i: reach(bowl.hole, c, a), o: reach(bowl.out, c, a) }; });
    for (let k = 0; k < 4; k++) R.forEach((q, i) => { const p = R[(i + n - 1) % n], s = R[(i + 1) % n]; q.o2 = (p.o + q.o * 2 + s.o) / 4; }), R.forEach(q => q.o = Math.min(q.o2, q.i + 44));
    const SEAT = [0x2f6fae, 0x2b5f9a, 0x3d8a86, 0xd9c25a, 0xb9563c, 0xd9dcd8, 0x6f2f3a, 0x4f86b8], band = (q, s, f0, f1, y0, y1, h) => { const r = (e, f) => e.i + 1.5 + (e.o - e.i - 1.5) * f; K.quad(at(q.a, r(q, f0), y0), at(q.a, r(q, f1), y1), at(s.a, r(s, f1), y1), at(s.a, r(s, f0), y0), h); };
    R.forEach((q, i) => {
      const s = R[(i + 1) % n], aisle = i % 6 === 0, seat = () => aisle ? 0xb9b9b2 : SEAT[(rnd() * SEAT.length) | 0];
      K.quad(at(q.a, q.i + 1.5, 0), at(q.a, q.i + 1.5, 1.6), at(s.a, s.i + 1.5, 1.6), at(s.a, s.i + 1.5, 0), i % 4 < 2 ? 0x1f3f6e : 0xe8e8e2);      // the fence with its boards
      for (let k = 0; k < 6; k++) band(q, s, k / 14, (k + 1) / 14, 1.6 + k * 1.35, 1.6 + (k + 1) * 1.35, seat());      // the lower seats
      band(q, s, 6 / 14, 0.44, 9.7, 13.6, i % 3 ? 0x2a343b : 0x9fa6a8); for (let k = 0; k < 7; k++) band(q, s, 0.4 + k * 0.075, 0.4 + (k + 1) * 0.075, 14 + k * 1.95, 14 + (k + 1) * 1.95, seat());      // the glass boxes and the upper seats
      band(q, s, 0.38, 0.4, 13.2, 14.6, 0xe6e8e6);
      // the outside: a pale wall with dark open levels
      for (const [y0, y1, h, e] of [[-3, 4.2, 0x8f979b, 0], [4.2, 6.6, 0x39434a, -0.5], [6.6, 9.4, 0xd9dcd8, 0.1], [9.4, 12, 0x39434a, -0.5], [12, 15, 0xd9dcd8, 0.1], [15, 17.6, 0x39434a, -0.5], [17.6, 27.8, 0xcfd4d4, 0.1]]) K.quad(at(q.a, q.o + e, y0), at(q.a, q.o + e, y1), at(s.a, s.o + e, y1), at(s.a, s.o + e, y0), h);
      if (i % 4 === 0) K.box(at(q.a, q.o + 0.6, 0)[0], g - 3, at(q.a, q.o + 0.6, 0)[2], 1, 32, 1, -q.a, 0xe4e7e6);      // the columns
      // the roof: white sheets that lean out over the seats
      const y = e => 30.5 + (1 - e) * 2.6, r = (p, e) => p.i + 13 + (p.o + 1.2 - p.i - 13) * e; if (i % 36 !== 0) { K.quad(at(q.a, r(q, 0), y(0)), at(q.a, r(q, 1), y(1)), at(s.a, r(s, 1), y(1)), at(s.a, r(s, 0), y(0)), i % 2 ? 0xe9ecec : 0xdfe3e3); K.quad(at(q.a, r(q, 0), y(0) - 1), at(q.a, r(q, 0), y(0)), at(s.a, r(s, 0), y(0)), at(s.a, r(s, 0), y(0) - 1), 0xf4f6f5); N.quad(at(q.a, r(q, 0) + 0.6, y(0) - 1.1), at(q.a, r(q, 0) + 1.6, y(0) - 1.1), at(s.a, r(s, 0) + 1.6, y(0) - 1.1), at(s.a, r(s, 0) + 0.6, y(0) - 1.1), 0xfff4da); }
      if (i % 4 === 0) K.tube([at(q.a, q.o + 0.8, 28), at(q.a, q.o - 1, 36.4), at(q.a, r(q, 0.1), y(0.1))], 0.28, 5, 0xf2f4f3);
      // the field, mown in stripes, and the line around it
      const x0 = at(q.a, q.i + 1.5, 0.12), x1 = at(s.a, s.i + 1.5, 0.12); K.tri(at(0, 0, 0.12), x1, x0, 0x5f9a45); K.quad(at(q.a, q.i - 3, 0.2), at(q.a, q.i - 2.6, 0.2), at(s.a, s.i - 2.6, 0.2), at(s.a, s.i - 3, 0.2), 0xf4f4ee);
    });
    for (let x = -75; x < 75; x += 12) { const a = Math.acos(Math.min(1, Math.abs(x + 6) / 86)), h = Math.sin(a) * 70; if (h > 8) K.prism([[c[0] + x, c[1] - h], [c[0] + x + 6, c[1] - h], [c[0] + x + 6, c[1] + h], [c[0] + x, c[1] + h]], g + 0.1, g + 0.16, 0x6aa74d); }
    K.prism([[c[0] - 13, c[1] - 11], [c[0] + 13, c[1] - 11], [c[0] + 13, c[1] + 11], [c[0] - 13, c[1] + 11]], g + 0.1, g + 0.18, 0x7aa55a); K.prism([[c[0] - 1.6, c[1] - 10.5], [c[0] + 1.6, c[1] - 10.5], [c[0] + 1.6, c[1] + 10.5], [c[0] - 1.6, c[1] + 10.5]], g + 0.1, g + 0.22, 0xcdbd8c);      // the pitch
    for (let k = 0; k < 6; k++) { const q = R[Math.round((k + 0.5) / 6 * n) % n], p = at(q.a, q.o + 4, 0), yaw = -q.a - Math.PI / 2, u = [-Math.sin(q.a), Math.cos(q.a)]; K.tube([[p[0], g - 3, p[2]], [p[0], g + 62, p[2]]], [1.1, 0.6], 8, 0xd9dcdc);      // the light towers
      const v = [-Math.cos(q.a), -Math.sin(q.a)]; for (let a = 0; a < 6; a++) for (let b = 0; b < 5; b++) { const s = (a - 2.5) * 1.9, yy = g + 58 + b * 1.7, f = e => [p[0] + u[0] * (s + e) + v[0] * 1.1, p[2] + u[1] * (s + e) + v[1] * 1.1], A = f(-0.7), B = f(0.7); N.quad([A[0], yy, A[1]], [B[0], yy, B[1]], [B[0], yy + 1.3, B[1]], [A[0], yy + 1.3, A[1]], 0xfdfdf6); }
      const a0 = [p[0] - u[0] * 6, p[2] - u[1] * 6], a1 = [p[0] + u[0] * 6, p[2] + u[1] * 6]; K.prism([a0, a1, [a1[0] + v[0] * 0.8, a1[1] + v[1] * 0.8], [a0[0] + v[0] * 0.8, a0[1] + v[1] * 0.8]], g + 57.4, g + 66.6, 0xb9bec0); }
    spots.push([c[0], c[1]]);
  }
  if (has(S, 'cleveland')) {      // Cleveland Point: the lighthouse of 1864, a white timber tower with six sides, a red lantern and a red door
    const x = 25888, z = 6115, g = hAt(x, z), ring = (r, y) => Array.from({ length: 6 }, (_, i) => [x + Math.cos(i * Math.PI / 3) * r, y, z + Math.sin(i * Math.PI / 3) * r]), W = 0xf3f1e8, RED = 0xa8322a; let a = ring(2.7, g - 1);
    for (let k = 1; k <= 10; k++) { const b = ring(2.7 - k * 0.1, g + k * 0.95); for (let i = 0; i < 6; i++) K.quad(a[i], a[(i + 1) % 6], b[(i + 1) % 6], b[i], k % 2 ? W : 0xe9e6da); a = b; }
    K.prism(ring(2.7, 0).map(p => [p[0], p[2]]), g + 9.4, g + 9.7, RED); for (const y of [10.1, 10.6]) { const r = ring(2.6, g + y); for (let i = 0; i < 6; i++) K.tube([r[i], r[(i + 1) % 6]], 0.05, 4, W); }
    const l0 = ring(1.25, g + 9.7), l1 = ring(1.25, g + 11.6); for (let i = 0; i < 6; i++) { N.quad(l0[i], l0[(i + 1) % 6], l1[(i + 1) % 6], l1[i], 0xffe9b0); K.tube([l0[i], l1[i]], 0.09, 4, RED); const e = ring(1.6, g + 11.6); K.tri(e[i], e[(i + 1) % 6], [x, g + 13, z], RED); } K.box(x + 2.35, g - 0.2, z, 0.9, 2.2, 1, 0, RED); spots.push([x, z]);
  }
  if (!spots.length) return null;
  const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), lit = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, side: THREE.DoubleSide, emissive: 0xfff0cc, emissiveIntensity: 0 }); nightGlow.push([lit, 1.4]);
  root.add(K.mesh(solid, 'east side'), N.mesh(lit, 'east side lights', false)); scene.add(root); return { root, update(camera) { root.visible = spots.some(q => Math.hypot(camera.position.x - q[0], camera.position.z - q[1]) < 12000); } };
}
