// The rides of Dreamworld that are no roller coasters: they start, run for a while, stop to let people off and start again. Where each one stands comes from the map.
import * as THREE from 'three';
import { hAt } from './world.js';
import { Kit, clamp, mix } from './tipkit.js';
import { SLIDES } from './parkrides.js';

const W = 0xe9ebe9, SKIN = [0xc99a78, 0xe0b898, 0x8a6248], WEAR = [0x3a6fb0, 0xe0b030, 0x4a9a5a, 0xd06a9a, 0xc24a3a, 0xf0f0ea, 0x6a4fa0], TAU = Math.PI * 2;
const mat = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1, side: THREE.DoubleSide, ...o });
let who = 0; const rider = (K, x, y, z) => { const i = who++; K.box(x, y, z, 0.42, 0.55, 0.3, 0, WEAR[i % 7]); K.box(x, y + 0.57, z, 0.22, 0.25, 0.22, 0, SKIN[i % 3]); };
const group = (p, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
// one round of a ride: rest, gather speed, run, slow down.  k = how far it is under way (0 to 1), a = the distance turned so far
const round = (rest, run, start) => { let t = start, a = 0; const R = { k: 0, a: 0, t: 0 }; return dt => { t = (t + dt) % (rest + run); const u = t - rest, f = clamp(Math.min(u, run - u) / 9, 0, 1); R.k = u > 0 ? f * f * (3 - 2 * f) : 0; a += dt * R.k; R.a = a; R.t = Math.max(0, u); return R; }; };

// a great pendulum: a ring of seats under a long arm between two frames
function claw(root, x, z) {
  const g = hAt(x, z), H = 22, B = new Kit(), P = 0x4a3a8c, Y = 0xe8b020; for (const s of [-1, 1]) { for (const d of [-1, 1]) B.tube([[x + s * 5.2, g - 0.3, z + d * 8.5], [x + s * 3.4, g + H, z]], 0.42, 8, P); B.tube([[x + s * 4.7, g + 6, z - 6.2], [x + s * 4.7, g + 6, z + 6.2]], 0.2, 6, Y); B.cone(x + s * 3.4, g + H - 0.9, z, 1, 1, 1.8, 12, Y); }
  B.tube([[x - 3.6, g + H, z], [x + 3.6, g + H, z]], 0.5, 10, Y); B.cone(x, g, z, 9.6, 9.6, 0.35, 32, 0xb7b4ab); root.add(B.mesh(mat(), 'King Claw frame'));
  const arm = group(root, x, g + H, z), A = new Kit(); A.tube([[0, 4, 0], [0, -16.5, 0]], 0.46, 8, P); A.box(0, 3.4, 0, 2.2, 2.4, 2.2, 0, Y); arm.add(A.mesh(mat(), 'King Claw arm'));
  const ring = group(arm, 0, -17.6, 0), S = new Kit(), n = 24; S.cone(0, 0.3, 0, 2, 1.1, 1.3, 14, Y); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; S.tube([[0, 0.9, 0], [Math.cos(a) * 5, 0.5, Math.sin(a) * 5]], 0.2, 5, P); }
  for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, c = Math.cos(a), d = Math.sin(a); S.tube([[c * 5, 0.5, d * 5], [Math.cos(b) * 5, 0.5, Math.sin(b) * 5]], 0.22, 5, P); S.box(c * 5.6, -0.9, d * 5.6, 0.62, 0.2, 0.62, -a, 0x22262b); S.box(c * 5.3, -0.9, d * 5.3, 0.16, 1.5, 0.6, -a, i % 2 ? Y : 0xd23a2c); rider(S, c * 5.62, -0.7, d * 5.62); }
  ring.add(S.mesh(mat(), 'King Claw seats')); const go = round(16, 70, 20); return dt => { const r = go(dt); arm.rotation.x = 1.95 * r.k * Math.sin(r.t * 0.82); ring.rotation.y = r.a * 0.9; };
}
// little aeroplanes on a wheel that climbs and tips on its side, each of them rolling over
function tailSpin(root, x, z) {
  const g = hAt(x, z), B = new Kit(); B.cone(x, g, z, 7.8, 7.8, 0.3, 30, 0xb7b4ab); B.cone(x, g, z, 1.6, 0.9, 5.4, 12, 0x2f7fc0); B.box(x, g + 5, z, 2, 1.4, 2, 0, W); root.add(B.mesh(mat(), 'Tail Spin base'));
  const hub = group(root, x, g + 3, z), wheel = group(hub, 0, 0, 0), S = new Kit(), n = 12; S.cone(0, -0.6, 0, 1.5, 1.2, 1.2, 14, 0xe0b030); for (let i = 0; i < n; i++) { const a = i / n * TAU; S.tube([[0, 0, 0], [Math.cos(a) * 6.2, 0, Math.sin(a) * 6.2]], 0.13, 5, W); } wheel.add(S.mesh(mat(), 'Tail Spin wheel')); const mast = new Kit(); mast.tube([[0, 0, 0], [0, -1, 0]], 0.5, 8, 0x2f7fc0); hub.add(mast.mesh(mat(), 'Tail Spin hub'));
  const pk = new Kit(); pk.tube([[0, 0, -1.2], [0, 0, 0], [0, 0.05, 1.3]], [0.16, 0.42, 0.3], 8, 0xf2c21d); pk.box(0, -0.06, 0.15, 3, 0.1, 0.7, 0, 0xd23a2c); pk.box(0, 0.05, -1.05, 1.1, 0.08, 0.36, 0, 0xd23a2c); pk.box(0, 0.05, -1.1, 0.08, 0.6, 0.36, 0, 0xd23a2c); rider(pk, 0, 0.2, 0.1); const planes = new THREE.InstancedMesh(pk.mesh(mat(), 'p').geometry, mat(), n); planes.name = 'Tail Spin planes'; planes.frustumCulled = false; planes.castShadow = true; wheel.add(planes);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 1, 10), new THREE.MeshStandardMaterial({ color: 0x2f7fc0, roughness: 0.5 })); post.castShadow = true; root.add(post); const M = new THREE.Matrix4(), R = new THREE.Matrix4(), go = round(15, 64, 33);
  return dt => { const r = go(dt); hub.position.y = g + mix(3, 10.5, r.k); hub.rotation.z = 1.05 * r.k; post.position.set(x, (g + hub.position.y) / 2, z); post.scale.y = hub.position.y - g; wheel.rotation.y = -r.a * 1.15; for (let i = 0; i < n; i++) { const a = i / n * TAU; M.makeRotationY(-a).setPosition(Math.cos(a) * 6.6, 0, Math.sin(a) * 6.6); M.multiply(R.makeRotationZ(r.k * Math.sin(r.t * 0.7 + i * 2.1) * 2.8)); planes.setMatrixAt(i, M); } planes.instanceMatrix.needsUpdate = true; };
}
// a round plate that rolls up and down a valley of track and turns as it goes
function shockwave(root) {
  const a = [28578.1, 45287.5], b = [28603.6, 45346.8], L = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L, cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, g = hAt(cx, cz), up = s => 2.2 + 11.5 * (s / 32) ** 2 + 2.6 * Math.exp(-((s / 7) ** 2)), B = new Kit(), O = 0xe8742c;
  const pt = (s, e, y) => [cx + tx * s - tz * e, g + y, cz + tz * s + tx * e]; for (const e of [-1.5, 1.5]) { const Q = []; for (let s = -32; s <= 32; s += 1) Q.push(pt(s, e, up(s) - 0.5)); B.tube(Q, 0.24, 6, O); } for (let s = -32; s <= 32; s += 2) B.tube([pt(s, -1.5, up(s) - 0.5), pt(s, 1.5, up(s) - 0.5)], 0.1, 4, O);
  for (let s = -30; s <= 30; s += 7.5) for (const e of [-1, 1]) { const q = pt(s, e * 3.4, 0); B.tube([[q[0], hAt(q[0], q[2]) - 0.3, q[2]], pt(s, e * 1.5, up(s) - 0.6)], 0.2, 6, 0x3b4a8c); } root.add(B.mesh(mat(), 'Shockwave track'));
  const car = group(root, cx, g, cz), disc = group(car, 0, 0, 0), S = new Kit(), n = 20; S.cone(0, 0, 0, 3.6, 3.9, 0.45, 30, 0x2c4f9c); S.cone(0, 0.45, 0, 3.9, 3.7, 0.12, 30, O); S.cone(0, 0.5, 0, 0.9, 0.5, 1.5, 12, 0xf2c21d); for (let i = 0; i < n; i++) { const q = i / n * TAU, c = Math.cos(q), d = Math.sin(q); S.box(c * 2.75, 0.5, d * 2.75, 0.8, 0.62, 0.46, -q, i % 2 ? 0xd23a2c : 0x22262b); rider(S, c * 3, 1, d * 3); } disc.add(S.mesh(mat(), 'Shockwave plate'));
  const go = round(18, 58, 5), yaw = Math.atan2(tx, tz); car.rotation.order = 'YXZ'; return dt => { const r = go(dt), s = 28.5 * r.k * Math.sin(r.t * 0.72); car.position.set(cx + tx * s, g + up(s), cz + tz * s); car.rotation.set(-Math.atan(up(s + 0.5) - up(s - 0.5)), yaw, 0); disc.rotation.y = r.a * 1.5; };
}
// arms round a middle post that lift their cars up and down while the whole turns
function lifter(root, name, x, z, o) {
  const g = hAt(x, z), B = new Kit(); B.cone(x, g, z, o.r + 2, o.r + 2, 0.3, 30, 0xb7b4ab); B.cone(x, g, z, 1.3, 0.8, o.y, 14, o.post); B.cone(x, g + o.y, z, 1.5, 0.1, 1.6, 14, o.top); root.add(B.mesh(mat(), name + ' base'));
  const turn = group(root, x, g + o.y - 0.6, z), ak = new Kit(); ak.tube([[0, 0, 0], [o.r, 0, 0]], 0.14, 6, o.arm); const arms = new THREE.InstancedMesh(ak.mesh(mat(), 'a').geometry, mat(), o.n), K = new Kit(); o.car(K); const cars = new THREE.InstancedMesh(K.mesh(mat(), 'c').geometry, mat(), o.n); arms.name = name + ' arms'; cars.name = name; for (const m of [arms, cars]) { m.frustumCulled = false; m.castShadow = true; turn.add(m); }
  const M = new THREE.Matrix4(), T = new THREE.Matrix4(), go = round(14, o.run, o.start); return dt => { const r = go(dt); turn.rotation.y = r.a * o.speed; for (let i = 0; i < o.n; i++) { const a = i / o.n * TAU, q = mix(o.low, o.high(r, i), r.k); M.makeRotationY(a).multiply(T.makeRotationZ(q)); arms.setMatrixAt(i, M); M.makeRotationY(a).setPosition(Math.cos(a) * Math.cos(q) * o.r, Math.sin(q) * o.r, -Math.sin(a) * Math.cos(q) * o.r); cars.setMatrixAt(i, M); } arms.instanceMatrix.needsUpdate = cars.instanceMatrix.needsUpdate = true; };
}
const plane = hex => K => { K.tube([[0, 0, 1.3], [0, 0, 0.2], [0, 0.1, -1.5]], [0.3, 0.46, 0.16], 8, hex); K.box(0, -0.1, -0.2, 3, 0.1, 0.75, 0, W); K.box(0, 0.05, 1.2, 1.2, 0.08, 0.36, 0, W); K.box(0, 0.1, 1.2, 0.08, 0.7, 0.4, 0, hex); rider(K, 0, 0.15, 0.1); };
const serpent = K => { for (let i = 0; i < 5; i++) K.cone(0, -0.5 + (i % 2) * 0.12, -1.5 + i * 0.75, 0.62 - i * 0.06, 0.55 - i * 0.06, 0.8, 10, i % 2 ? 0x2f8f5a : 0x49b36c); K.box(0, 0.1, -2.1, 0.7, 0.6, 0.9, 0, 0x2f8f5a); for (const s of [-1, 1]) K.box(s * 0.28, 0.55, -2.3, 0.16, 0.18, 0.16, 0, 0xf2c21d); rider(K, 0, 0.2, -0.6); rider(K, 0, 0.2, 0.4); };
// a merry-go-round: animals on poles going up and down
function carousel(root, x, z) {
  const g = hAt(x, z), B = new Kit(); B.cone(x, g, z, 8, 8, 0.35, 32, 0xb7b4ab); root.add(B.mesh(mat(), 'carousel floor')); const turn = group(root, x, g + 0.35, z), S = new Kit(), n = 16; S.cone(0, 0, 0, 7.2, 7.2, 0.25, 32, 0xc9a06a); S.cone(0, 0.25, 0, 1.6, 1.6, 3.9, 12, 0xf2c21d); S.cone(0, 4, 0, 7.6, 7.6, 0.6, 32, 0x2f7fc0); for (let i = 0; i < 32; i++) { const a = i / 32 * TAU, b = (i + 1) / 32 * TAU; S.tri([Math.cos(a) * 7.8, 4.6, Math.sin(a) * 7.8], [0, 7, 0], [Math.cos(b) * 7.8, 4.6, Math.sin(b) * 7.8], i % 2 ? 0xf2c21d : 0xf6f4ea); }
  for (let i = 0; i < n; i++) { const a = i / n * TAU, r = i % 2 ? 5.9 : 4; S.tube([[Math.cos(a) * r, 0.2, Math.sin(a) * r], [Math.cos(a) * r, 4.1, Math.sin(a) * r]], 0.05, 5, 0xd9b44a); } turn.add(S.mesh(mat(), 'carousel')); const K = new Kit(); K.box(0, 0, 0, 0.5, 0.6, 1.5, 0, 0xf4efe2); K.box(0, 0.45, -0.85, 0.34, 0.9, 0.4, 0, 0xf4efe2); K.box(0, 1.1, -1.1, 0.3, 0.34, 0.65, 0, 0xf4efe2); for (const s of [-1, 1]) for (const d of [-0.6, 0.6]) K.box(s * 0.16, -0.7, d, 0.14, 0.75, 0.14, 0, 0xe2d8c0); K.box(0, 0.6, 0, 0.56, 0.12, 0.6, 0, 0xd23a2c); rider(K, 0, 0.7, 0.05);
  const H = new THREE.InstancedMesh(K.mesh(mat(), 'h').geometry, mat(), n), M = new THREE.Matrix4(), go = round(14, 80, 40); H.name = 'carousel horses'; H.frustumCulled = false; turn.add(H); return dt => { const r = go(dt); turn.rotation.y = r.a * 0.55; for (let i = 0; i < n; i++) { const a = i / n * TAU, R = i % 2 ? 5.9 : 4; H.setMatrixAt(i, M.makeRotationY(-a).setPosition(Math.cos(a) * R, 1.35 + 0.4 * Math.sin(r.a * 1.9 + i * 1.6), Math.sin(a) * R)); } H.instanceMatrix.needsUpdate = true; };
}
// a small big wheel for children
function wheel(root, x, z) {
  const g = hAt(x, z), R = 4.3, y = 5.8, n = 8, B = new Kit(); B.cone(x, g, z, 4.2, 4.2, 0.3, 24, 0xb7b4ab); for (const s of [-1, 1]) for (const d of [-1, 1]) B.tube([[x + d * 2.6, g, z + s * 1.2], [x, g + y, z + s * 1]], 0.15, 6, 0xd23a2c); root.add(B.mesh(mat(), 'small wheel frame'));
  const rim = group(root, x, g + y, z), S = new Kit(); S.tube([[0, 0, -1], [0, 0, 1]], 0.2, 8, 0xf2c21d); for (const s of [-0.75, 0.75]) for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, b = (i + 1) / 24 * TAU; S.tube([[Math.cos(a) * R, Math.sin(a) * R, s], [Math.cos(b) * R, Math.sin(b) * R, s]], 0.07, 4, 0x2f7fc0); if (i % 3 === 0) S.tube([[0, 0, s], [Math.cos(a) * R, Math.sin(a) * R, s]], 0.05, 4, W); } rim.add(S.mesh(mat(), 'small wheel'));
  const K = new Kit(); K.cone(0, -1.5, 0, 0.5, 0.75, 0.7, 10, 0xf2c21d); K.cone(0, 0, 0, 0.85, 0.1, 0.45, 10, 0xd23a2c); for (const s of [-1, 1]) K.tube([[s * 0.6, -0.9, 0], [s * 0.6, 0.05, 0]], 0.04, 4, W); rider(K, -0.2, -1.1, 0); rider(K, 0.25, -1.1, 0); const C = new THREE.InstancedMesh(K.mesh(mat(), 'c').geometry, mat(), n), M = new THREE.Matrix4(); C.name = 'small wheel cars'; C.frustumCulled = false; C.castShadow = true; root.add(C); const go = round(10, 90, 25);
  return dt => { const a0 = go(dt).a * 0.4; rim.rotation.z = a0; for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU; C.setMatrixAt(i, M.makeTranslation(x + Math.cos(a) * R, g + y + Math.sin(a) * R, z)); } C.instanceMatrix.needsUpdate = true; };
}
// round seats like egg cups on a turntable, each turning on its own
function cups(root, x, z) {
  const g = hAt(x, z), n = 6, B = new Kit(); B.cone(x, g, z, 6.7, 6.7, 0.25, 30, 0xb7b4ab); root.add(B.mesh(mat(), 'egg cups floor')); const turn = group(root, x, g + 0.25, z), S = new Kit(); S.cone(0, 0, 0, 6, 6, 0.2, 30, 0x7fbfe0); S.cone(0, 0.2, 0, 1, 0.8, 0.9, 12, 0xd23a2c); S.cone(0, 1.1, 0, 0.85, 1.1, 0.9, 14, 0xf6f0de); S.cone(0, 2, 0, 1.1, 0.3, 1.3, 14, 0xf6f0de); turn.add(S.mesh(mat(), 'egg cups table'));
  const K = new Kit(); K.cone(0, 0, 0, 0.5, 1.15, 0.9, 14, 0xf2c21d); K.cone(0, 0.9, 0, 1.15, 1.2, 0.12, 14, 0xd23a2c); K.cone(0, 0.5, 0, 0.1, 0.35, 0.7, 8, W); for (let i = 0; i < 3; i++) rider(K, Math.cos(i * 2.09) * 0.7, 0.55, Math.sin(i * 2.09) * 0.7); const C = new THREE.InstancedMesh(K.mesh(mat(), 'c').geometry, mat(), n), M = new THREE.Matrix4(), go = round(12, 66, 8); C.name = 'egg cups'; C.frustumCulled = false; turn.add(C);
  return dt => { const r = go(dt); turn.rotation.y = r.a * 0.6; for (let i = 0; i < n; i++) { const a = i / n * TAU; C.setMatrixAt(i, M.makeRotationY(-r.a * (1.3 + i % 3 * 0.3)).setPosition(Math.cos(a) * 3.9, 0.2, Math.sin(a) * 3.9)); } C.instanceMatrix.needsUpdate = true; };
}
// people on rings coming down the water slides
function sliders(root) {
  const L = SLIDES.map(([, A]) => { const P = []; for (let i = 0; i < A.length; i += 3) P.push(new THREE.Vector3(A[i], hAt(A[i], A[i + 1]) + A[i + 2], A[i + 1])); if (P[0].y < P.at(-1).y) P.reverse(); const D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + P[i].distanceTo(P[i - 1])); return { P, D, len: D.at(-1) }; }).filter(s => s.len > 12), R = [], K = new Kit();
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, b = (i + 1) / 12 * TAU; K.tube([[Math.cos(a) * 0.42, 0.14, Math.sin(a) * 0.42], [Math.cos(b) * 0.42, 0.14, Math.sin(b) * 0.42]], 0.15, 6, i % 2 ? 0xf2c21d : 0xe8e8e2); } K.box(0, 0.16, -0.1, 0.36, 0.5, 0.26, 0, 0xc99a78); K.box(0, 0.68, -0.1, 0.22, 0.24, 0.22, 0, 0x6a4a34); for (const s of [-1, 1]) K.box(s * 0.12, 0.2, 0.4, 0.13, 0.13, 0.7, 0, 0xc99a78);
  L.forEach((s, i) => { const gap = 24, n = Math.max(1, Math.round(s.len / 6 / gap) + 1); for (let k = 0; k < n; k++) R.push({ s, d: 0, wait: (i * 5.3 + k * gap / n * 1.7) % gap }); }); const m = new THREE.InstancedMesh(K.mesh(mat(), 'r').geometry, mat(), R.length), M = new THREE.Matrix4(), p = new THREE.Vector3(), t = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0); m.name = 'water slide riders'; m.frustumCulled = false; root.add(m);
  return dt => { R.forEach((r, j) => { const { P, D, len } = r.s; if (r.wait > 0) r.wait -= dt; else { r.d += dt * (2.5 + 5 * Math.min(1, r.d / 10)); if (r.d >= len) { r.d = 0; r.wait = 8 + (j * 7) % 11; } } let i = 0; while (i < P.length - 2 && D[i + 1] < r.d) i++; const f = (r.d - D[i]) / (D[i + 1] - D[i] || 1); p.lerpVectors(P[i], P[i + 1], f); t.subVectors(P[i + 1], P[i]).normalize(); u.crossVectors(UP, t).normalize(); v.crossVectors(t, u); m.setMatrixAt(j, M.makeBasis(u, v, t).setPosition(p)); }); m.instanceMatrix.needsUpdate = true; };
}
// what the map draws as houses on these places is left out
export const RIDE_PLACES = [[28561.9, 45313, 14], [28593.3, 45334.7, 9], [28612.4, 45323.4, 4], [28617.4, 45339.2, 4], [28570.5, 45373, 4]];
// no trees here: [x, z, radius]
export const CLEAR = [[28562, 45309, 14], [28563, 45294, 8], [28563, 45326, 8], [28578.3, 45370.8, 11], [28677.8, 45333.6, 14], [28612.4, 45323.4, 9], [28617.4, 45339.2, 12], [28668.6, 45313, 7], [28654.3, 45306.4, 10], ...Array.from({ length: 11 }, (_, i) => [28578.1 + i * 2.55, 45287.5 + i * 5.93, 6]), [28576.4, 45076, 11], [28543.6, 45213.8, 13]];
export function buildFairRides(root) {
  const T = [claw(root, 28561.9, 45309), tailSpin(root, 28578.3, 45370.8), shockwave(root),
    lifter(root, 'Serpent Slayer', 28677.8, 45333.6, { n: 8, r: 9, y: 4.6, run: 62, start: 30, speed: 0.95, post: 0x7a4a2c, top: 0x49b36c, arm: 0x8a5a34, low: -0.36, high: (r, i) => 0.12 + 0.4 * Math.sin(r.t * 1.25 + i * 1.57), car: serpent }),
    lifter(root, 'Big Red Planes', 28612.4, 45323.4, { n: 8, r: 4.6, y: 3, run: 56, start: 12, speed: 0.75, post: 0xf2c21d, top: 0xd23a2c, arm: W, low: -0.3, high: (r, i) => 0.34 + 0.26 * Math.sin(r.t * 0.5 + i * 2.4), car: plane(0xd23a2c) }),
    carousel(root, 28617.4, 45339.2), wheel(root, 28668.6, 45313), cups(root, 28654.3, 45306.4), sliders(root)];
  return dt => { for (const t of T) t(dt); };
}
