// Places beside the Gold Coast line built one by one: the rides of Dreamworld and WhiteWater World at Coomera, the roller coasters of Movie World at Oxenford
// and the football stadium at Robina. Each is put together when the camera first comes near and only drawn within a few kilometres. The courses of the rides come from the map (parkrides.js).
import * as THREE from 'three';
import { hAt, nightGlow } from './world.js';
import { Kit, clamp, mix } from './tipkit.js';
import { LITE } from './device.js';
import { RIDES, SLIDES } from './parkrides.js';
import { buildFairRides, CLEAR, RIDE_PLACES } from './fairrides.js';

const TOWER = [28576.4, 45076, 119], FLYER = [28543.6, 45213.8, 16], G = 9.81;
const STAD = { c: [34752, 67756], open: [34702, 67678, 34800, 67837], out: [34675, 67651, 34829, 67862], pitch: [34713, 67692, 34791, 67825] };
const mat = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1, side: THREE.DoubleSide, ...o });
const glow = (hex, k) => { const m = new THREE.MeshStandardMaterial({ color: 0xf4f1e6, emissive: hex, emissiveIntensity: 0 }); nightGlow.push([m, k]); return m; };
// before the houses are drawn: the tower and the stadium are built here, not as plain blocks
export function prepParks(S) { if (!S.lines?.some(l => (l.id || l) === 'coomera')) return; const [x0, z0, x1, z1] = STAD.out, ring = (x, z, r) => Array.from({ length: 10 }, (_, i) => [x + Math.cos(i * 0.6283) * r, z + Math.sin(i * 0.6283) * r]);
  S.bare ||= []; for (const [x, z, r] of CLEAR) S.bare.push(ring(x, z, r)); for (const [A, r] of [...RIDES.map(q => [q[4], 3.5]), ...SLIDES.map(q => [q[1], 2.5])]) for (let i = 0; i < A.length; i += 6) S.bare.push(ring(A[i], A[i + 1], r)); S.trees = S.trees.filter(t => !CLEAR.some(([x, z, r]) => Math.hypot(t[0] - x, t[1] - z) < r));      // no trees in the rides
  S.buildings.forEach(b => { if (!b.p?.length) return; const [x, z] = b.p[0]; if (Math.hypot(x - TOWER[0], z - TOWER[1]) < 12) { b.h = 0.4; b.n = ''; } else if (x > 28500 && x < 28700 && z > 45250 && z < 45400 && RIDE_PLACES.some(([px, pz, d]) => Math.hypot(b.p.reduce((s, q) => s + q[0], 0) / b.p.length - px, b.p.reduce((s, q) => s + q[1], 0) / b.p.length - pz) < d)) { b.lm = 1; b.n = ''; } else if (b.c === 'stadium' && x > x0 - 60 && x < x1 + 60 && z > z0 - 60 && z < z1 + 60) b.lm = 1; }); }

// a track as evenly spaced frames: place, direction, sideways (tilted into the bend), up, and the speed of a train there
function course([name, loop, rail, post, A]) {
  const P = []; for (let i = 0; i < A.length; i += 3) P.push(new THREE.Vector3(A[i], 0, A[i + 1])); const low = Math.min(...P.map(p => hAt(p.x, p.z)));
  P.forEach((p, i) => { p.y = Math.max(hAt(p.x, p.z) + 1, mix(low, hAt(p.x, p.z), 0.5) + A[i * 3 + 2]); });
  const cv = new THREE.CatmullRomCurve3(P, !!loop, 'centripetal'), L = cv.getLength(), n = Math.round(L / 1.6), F = [], top = Math.max(...P.map(p => p.y)); cv.arcLengthDivisions = n; cv.updateArcLengths();
  for (let i = 0; i <= n; i++) F.push({ p: cv.getPointAt(i / n), t: cv.getTangentAt(i / n), v: 0, b: 0 });
  const at = i => loop ? F[((i % n) + n) % n] : F[clamp(i, 0, n)];
  F.forEach((f, i) => { const a = at(i - 4).t, b = at(i + 4).t; f.v = clamp(Math.sqrt(2 * G * Math.max(0, top - f.p.y)) * 0.86, 3.2, 34); const turn = Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z) / (8 * L / n); f.b0 = clamp(Math.atan(turn * f.v * f.v / G), -1.15, 1.15); });
  F.forEach((f, i) => { let s = 0; for (let k = -5; k <= 5; k++) s += at(i + k).b0; f.b = s / 11; f.s = new THREE.Vector3(-f.t.z, 0, f.t.x).normalize(); f.u = new THREE.Vector3().crossVectors(f.s, f.t).normalize(); if (f.u.y < 0) f.u.negate(); f.s.applyAxisAngle(f.t, f.b); f.u.applyAxisAngle(f.t, f.b); });
  return { name, loop, rail, post, F, n, L };
}
function layTrack(K, C) {
  const { F, n } = C, o = (f, s, u) => [f.p.x + f.s.x * s + f.u.x * u, f.p.y + f.s.y * s + f.u.y * u, f.p.z + f.s.z * s + f.u.z * u], st = LITE ? 2 : 1;
  for (const [s, u, r, k] of [[-0.55, 0, 0.09, 4], [0.55, 0, 0.09, 4], [0, -0.75, 0.24, 6]]) { const Q = []; for (let i = 0; i <= n; i += st) Q.push(o(F[i], s, u)); K.tube(Q, r, k, C.rail); }
  for (let i = 0; i < n; i += 1 + st) { const f = F[i]; K.tube([o(f, -0.55, 0), o(f, 0, -0.6), o(f, 0.55, 0)], 0.05, 3, C.rail); }
  for (let i = 4; i < n; i += 7) {      // posts, where no other piece of track is in the way
    const f = F[i], g = hAt(f.p.x, f.p.z), h = f.p.y - g; if (h < 1.6) continue; const blocked = F.some((q, j) => Math.abs(j - i) > 8 && q.p.y < f.p.y - 1 && Math.hypot(q.p.x - f.p.x, q.p.z - f.p.z) < 1.7); if (blocked) continue;
    const r = clamp(0.14 + h * 0.008, 0.16, 0.45), b = o(f, 0, -0.95); K.tube([[b[0], g - 0.3, b[2]], b], r, 6, C.post); K.box(b[0], g - 0.2, b[2], 1.1, 0.4, 1.1, 0, 0xbcbab2);
    if (h > 13) { const w = h * 0.2, s = f.s.clone().setY(0).normalize(), x = b[0] + s.x * w, z = b[2] + s.z * w, y = mix(g, b[1], 0.82); K.tube([[x, hAt(x, z) - 0.3, z], [b[0], y, b[2]]], r * 0.75, 5, C.post); }
  }
}
// a car of the coaster: four seats, riders with their arms up
function carGeo(hex) { const K = new Kit(); K.box(0, 0.12, 0, 1.25, 0.42, 2.1, 0, hex); K.box(0, 0.54, -0.95, 1.2, 0.5, 0.14, 0, hex); K.box(0, 0.54, 0.05, 1.2, 0.45, 0.14, 0, hex); for (const [x, z, c] of [[-0.3, -0.55, 0x3a6fb0], [0.3, -0.55, 0xc24a3a], [-0.3, 0.45, 0xe0b030], [0.3, 0.45, 0x4a9a5a]]) { K.box(x, 0.6, z, 0.34, 0.5, 0.24, 0, c); K.box(x, 1.12, z, 0.2, 0.24, 0.22, 0, 0xc99a78); for (const s of [-1, 1]) K.tube([[x + s * 0.16, 1.02, z], [x + s * 0.2, 1.55, z + 0.1]], 0.045, 4, 0xc99a78); } const m = K.mesh(mat(), 'car'); return m.geometry; }
function buildCoasters(root, rides) {
  const K = new Kit(), runs = []; for (const r of rides) { const C = course(r); layTrack(K, C); const cars = r[0] === 'Big Red Boat' ? 3 : r[0] === 'Superman Escape' ? 5 : 6, m = new THREE.InstancedMesh(carGeo(C.rail), mat(), cars); m.name = r[0] + ' train'; m.castShadow = true; m.frustumCulled = false; root.add(m); runs.push({ C, m, cars, d: 0, wait: Math.random() * 20, dir: 1 }); }
  root.add(K.mesh(mat({ metalness: 0.35 }), 'coaster tracks')); const M = new THREE.Matrix4(), q = new THREE.Vector3(), u = new THREE.Vector3(), s = new THREE.Vector3(), t = new THREE.Vector3();
  return dt => { for (const R of runs) {
    const { C } = R, step = C.L / C.n, get = d => { let i = d / step; if (C.loop) i = ((i % C.n) + C.n) % C.n; else i = clamp(i, 0, C.n - 1e-3); const a = Math.floor(i), f = i - a, A = C.F[a], B = C.F[a + 1]; q.lerpVectors(A.p, B.p, f); t.lerpVectors(A.t, B.t, f).normalize(); u.lerpVectors(A.u, B.u, f).normalize(); s.crossVectors(u, t).normalize(); u.crossVectors(t, s); return A; };
    if (R.wait > 0) R.wait -= dt; else { const a = get(R.d), v = C.loop ? a.v : clamp(a.v, 3, 16); R.d += v * dt * R.dir; const len = R.cars * 2.5; if (C.loop && R.d > C.L) { R.d -= C.L; R.wait = 22; } if (!C.loop) { if (R.d > C.L) { R.dir = -1; R.d = C.L; R.wait = 14; } if (R.d < len) { R.dir = 1; R.d = len; R.wait = 14; } } }
    for (let i = 0; i < R.cars; i++) { get(R.d - i * 2.5); M.makeBasis(s, u, t).setPosition(q); R.m.setMatrixAt(i, M); } R.m.instanceMatrix.needsUpdate = true;
  } };
}
function buildDreamworld(root) {
  const run = buildCoasters(root, RIDES.filter(r => r[4][1] < 47000)), K = new Kit(), [tx, tz, th] = TOWER, g = hAt(tx, tz), W = 0xe9ebe9, R = 0xc8342c, st = 2.4;
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) K.tube([[tx + a * st, g, tz + b * st], [tx + a * st, g + th - 8, tz + b * st]], 0.26, 6, W);
  for (let y = 0; y < th - 9; y += 4.8) for (const [a, b, c, d] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { const up = (y / 4.8) % 2 > 0.5; K.tube([[tx + (up ? a : c) * st, g + y, tz + (up ? b : d) * st], [tx + (up ? c : a) * st, g + y + 4.8, tz + (up ? d : b) * st]], 0.11, 4, W); K.tube([[tx + a * st, g + y, tz + b * st], [tx + c * st, g + y, tz + d * st]], 0.1, 4, W); }
  K.box(tx, g + th - 10, tz, 8.4, 4.6, 8.4, 0, R); K.box(tx, g + th - 5.4, tz, 6.2, 2.6, 6.2, 0, W); K.tube([[tx, g + th - 3, tz], [tx, g + th, tz]], 0.18, 5, W); K.box(tx, g, tz, 15, 0.7, 15, 0, 0xbcbab2);
  // the swing carousel, its mast
  const [fx, fz, fh] = FLYER, fg = hAt(fx, fz); K.cone(fx, fg, fz, 1.4, 0.7, fh - 2, 14, 0x3f7fc4); K.cone(fx, fg, fz, 9, 9, 0.5, 26, 0xcfc9ba);
  // water slides on their posts, and the towers the stairs go up
  for (const [hex, A] of SLIDES) { const P = []; for (let i = 0; i < A.length; i += 3) P.push([A[i], hAt(A[i], A[i + 1]) + A[i + 2], A[i + 1]]); const n = P.length; for (let i = 0; i + 1 < n; i++) { const a = P[i], b = P[i + 1], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, S = [[-0.85, 0.62], [-0.62, 0.12], [0, -0.08], [0.62, 0.12], [0.85, 0.62]]; for (let k = 0; k < 4; k++) { const [s0, h0] = S[k], [s1, h1] = S[k + 1]; K.quad([a[0] + nx * s0, a[1] + h0, a[2] + nz * s0], [a[0] + nx * s1, a[1] + h1, a[2] + nz * s1], [b[0] + nx * s1, b[1] + h1, b[2] + nz * s1], [b[0] + nx * s0, b[1] + h0, b[2] + nz * s0], k === 1 || k === 2 ? 0x9fd6e6 : hex); } if (i % 5 === 2 && a[1] - hAt(a[0], a[2]) > 1.6) K.tube([[a[0], hAt(a[0], a[2]), a[2]], [a[0], a[1] - 0.1, a[2]]], 0.14, 5, W); } }
  for (const [x, z, h] of [[28285, 45487.3, 11], [28424.6, 45533.6, 17], [28514.6, 45510.3, 8], [28300.6, 45372.8, 14]]) { const y = hAt(x, z); for (const a of [-1, 1]) for (const b of [-1, 1]) K.tube([[x + a * 3, y, z + b * 3], [x + a * 3, y + h + 2.6, z + b * 3]], 0.16, 5, W); for (let k = 1; k * 3.3 <= h + 1; k++) K.box(x, y + k * 3.3 - 0.1, z, 7, 0.2, 7, 0, 0xa8aeb0); K.cone(x, y + h + 2.6, z, 5.4, 0.1, 2.2, 4, 0x2f9fd0); }
  root.add(K.mesh(mat(), 'Dreamworld'));
  const cab = new Kit(); for (const s of [-1, 1]) { cab.box(0, 0, s * 3.4, 6.2, 0.5, 1.1, 0, R); cab.box(0, 0.5, s * 3, 6.2, 1.3, 0.25, 0, R); for (let i = 0; i < 4; i++) { cab.box(-2.2 + i * 1.46, 0.5, s * 3.4, 0.5, 0.62, 0.4, 0, [0x3a6fb0, 0xe0b030, 0x4a9a5a, 0xd06a9a][i]); cab.box(-2.2 + i * 1.46, 1.14, s * 3.4, 0.24, 0.26, 0.24, 0, 0xc99a78); } } const drop = cab.mesh(mat(), 'Giant Drop'); drop.position.set(tx, g + 2, tz); root.add(drop);
  const fk = new Kit(); fk.cone(0, 0, 0, 5.6, 6.6, 1.4, 24, 0xf2c21d); fk.cone(0, 1.4, 0, 6.6, 0.4, 2.6, 24, 0xd8402c); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832, r = i % 2 ? 8.2 : 9.6, c = Math.cos(a), d = Math.sin(a); fk.tube([[c * 6, 0, d * 6], [c * r, -6.4, d * r]], 0.035, 3, 0xd5d9db); fk.box(c * r, -7, d * r, 0.5, 0.6, 0.5, -a, [0xd8402c, 0x2f7fc0, 0xf2c21d][i % 3]); fk.box(c * r, -6.5, d * r, 0.3, 0.6, 0.3, -a, 0x6a7fa0); } const fly = fk.mesh(mat(), 'Dreamworld Flyer'); fly.position.set(fx, fg + fh - 2.6, fz); root.add(fly);
  const L = new THREE.InstancedMesh(new THREE.SphereGeometry(0.35, 6, 5), glow(0xff5a3c, 3), 44), m = new THREE.Matrix4(); for (let i = 0; i < 44; i++) { const k = i % 4; L.setMatrixAt(i, m.makeTranslation(tx + (k & 1 ? 1 : -1) * 2.7, g + 6 + Math.floor(i / 4) * 10, tz + (k & 2 ? 1 : -1) * 2.7)); } L.name = 'tower lamps'; root.add(L);
  const fair = buildFairRides(root); let w = 0; return dt => { run(dt); fair(dt); fly.rotation.y += dt * 0.75; w = (w + dt) % 78; const hi = th - 14; drop.position.y = g + 2 + (w < 14 ? 0 : w < 54 ? (w - 14) / 40 * hi : w < 60 ? hi : Math.max(0, hi - (w - 60 < 3.2 ? 0.5 * G * (w - 60) ** 2 : hi * 0.5 + (hi * 0.5) * Math.min(1, (w - 63.2) / 3)))); };
}
function buildStadium(root) {
  const K = new Kit(), { open: o, out: e, pitch: p, c } = STAD, g = hAt(c[0], c[1]), WH = 0xf6f8f8, N = LITE ? 8 : 18;
  const corner = (r, i) => [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]][i % 4], lerp = (a, b, f) => [mix(a[0], b[0], f), mix(a[1], b[1], f)], v = (q, y) => [q[0], g + y, q[1]], inn = [p[0] - 4, p[1] - 5, p[2] + 4, p[3] + 5], back = [e[0] + 5, e[1] + 5, e[2] - 5, e[3] - 5];
  for (let s = 0; s < 4; s++) {
    for (let k = 0; k < N; k++) {      // rows of seats in two tiers, blue with gold in places
      const f0 = k / N, f1 = (k + 1) / N, y = f => f < 0.5 ? 1.2 + f * 17 : 3.4 + f * 21, R = f => [0, 1].map(i => lerp(corner(inn, s + i), corner(back, s + i), f)), [a0, b0] = R(f0), [a1, b1] = R(f1), hex = Math.abs(f0 - 0.5) < 0.03 ? 0xd9dcdc : (k * 7 + s) % 11 === 3 ? 0xc99a2c : 0x2c4f86;
      K.quad(v(a0, y(f0)), v(b0, y(f0)), v(b0, y(f1)), v(a0, y(f1)), hex); K.quad(v(a0, y(f1)), v(b0, y(f1)), v(b1, y(f1)), v(a1, y(f1)), hex); }
    K.quad(v(corner(inn, s), 0), v(corner(inn, s + 1), 0), v(corner(inn, s + 1), 1.2), v(corner(inn, s), 1.2), 0x22324a);
    const a = corner(e, s), b = corner(e, s + 1), ia = corner(o, s), ib = corner(o, s + 1), len = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.round(len / 9.5);
    for (let i = 0; i < m; i++) { const pt = (f, r) => lerp(lerp(a, b, f), lerp(ia, ib, f), r); for (let h = 0; h < 4; h++) { const f0 = (i + h / 4) / m, f1 = (i + (h + 1) / 4) / m, y0 = 25 - Math.sin(h / 4 * Math.PI) * 1.1, y1 = 25 - Math.sin((h + 1) / 4 * Math.PI) * 1.1; K.quad(v(pt(f0, 0), y0), v(pt(f1, 0), y1), v(pt(f1, 1), y1 + 4.5), v(pt(f0, 1), y0 + 4.5), WH); }      // the white cloth roof in bays, sagging between its frames
      const A = lerp(a, b, i / m), B = lerp(ia, ib, i / m), q = lerp(A, B, 0.12); K.tube([v(q, 0), v(A, 24.6)], 0.3, 6, WH); K.tube([v(A, 25.1), v(lerp(A, B, 0.5), 29), v(B, 29.8)], 0.22, 5, WH); K.tube([v(q, 14), v(lerp(A, B, 0.55), 26.6)], 0.16, 4, WH); }
    const ba = corner(back, s), bb = corner(back, s + 1); K.quad(v(ba, 0), v(bb, 0), v(bb, 5), v(ba, 5), 0x6f8fa8); K.quad(v(ba, 5), v(bb, 5), v(bb, 5.8), v(ba, 5.8), WH); K.quad(v(ba, 5.8), v(bb, 5.8), v(bb, 11), v(ba, 11), 0x8fb0c2); K.quad(v(ba, 11), v(bb, 11), v(bb, 24), v(ba, 24), 0xc9d2d8);
  }
  K.prism([[34659, 67697], [34678, 67697], [34678, 67816], [34659, 67816]], g - 0.5, g + 21, 0x8fb0c2, 0x9fb2c8); for (let y = 4; y < 20; y += 4) K.prism([[34658.4, 67696.4], [34678, 67696.4], [34678, 67816.6], [34658.4, 67816.6]], g + y, g + y + 0.5, WH);
  // the field with its lines, the goal posts, two big screens
  const Y = y => g + y; for (let i = 0; i < 12; i++) { const z0 = mix(p[1], p[3], i / 12), z1 = mix(p[1], p[3], (i + 1) / 12); K.flat([[p[0], z0], [p[2], z0], [p[2], z1], [p[0], z1]], Y(0.12), i % 2 ? 0x4f8a3c : 0x5c9a46); }
  const x0 = c[0] - 34, x1 = c[0] + 34; for (let i = 0; i <= 10; i++) { const z = c[1] - 50 + i * 10; K.flat([[x0, z - 0.1], [x1, z - 0.1], [x1, z + 0.1], [x0, z + 0.1]], Y(0.15), 0xf4f4f0); } for (const x of [x0, x1]) K.flat([[x - 0.1, c[1] - 58], [x + 0.1, c[1] - 58], [x + 0.1, c[1] + 58], [x - 0.1, c[1] + 58]], Y(0.15), 0xf4f4f0);
  for (const s of [-1, 1]) { const z = c[1] + s * 50; for (const x of [-2.75, 2.75]) K.tube([[c[0] + x, Y(0), z], [c[0] + x, Y(15), z]], 0.07, 5, WH); K.tube([[c[0] - 2.75, Y(3), z], [c[0] + 2.75, Y(3), z]], 0.07, 5, WH); K.box(c[0] + s * 22, Y(19), c[1] + s * 80, 15, 7.5, 0.6, 0, 0x20262c); }
  root.add(K.mesh(mat({ roughness: 0.7 }), 'Robina stadium'));
  const L = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 0.5, 1.4), glow(0xfff2d8, 4), 36), m = new THREE.Matrix4(); for (let i = 0; i < 36; i++) L.setMatrixAt(i, m.makeTranslation(i % 2 ? o[0] + 0.5 : o[2] - 0.5, g + 28.6, mix(o[1] + 6, o[3] - 6, Math.floor(i / 2) / 17))); L.name = 'stadium lamps'; root.add(L);
  return () => { };
}
export function buildThemeParks(APP) {
  const { camera, scene, hooks, world } = APP, has = id => world.S.lines?.some(l => (l.id || l) === id); const Q = [];
  const add = (n, x, z, line, make) => { if (has(line)) Q.push({ n, x, z, make, root: null, tick: null }); };
  add('Dreamworld', 28550, 45250, 'coomera', buildDreamworld); add('Movie World', 28300, 50150, 'helensvale', r => buildCoasters(r, RIDES.filter(q => q[4][1] > 47000))); add('Robina stadium', 34752, 67756, 'robina', buildStadium);
  const T = APP.themeParks = { list: Q }; let w = 0;
  hooks.tick.push((sdt, dt) => { const c = camera.position; if ((w -= dt) <= 0) { w = 0.4; for (const q of Q) { const d = Math.hypot(c.x - q.x, c.z - q.z); if (!q.root && d < 4500 && !q.bad) { q.root = new THREE.Group(); q.root.name = q.n; try { q.tick = q.make(q.root); } catch (e) { q.bad = 1; console.error(q.n, 'not built', e); } scene.add(q.root); } if (q.root) { q.root.visible = d < (LITE ? 3500 : 7000) && c.y < 9000; q.near = d < 2200; } } }
    for (const q of Q) if (q.root?.visible && q.near) q.tick?.(Math.min(sdt, dt * 4, 0.1)); });
  return T;
}
