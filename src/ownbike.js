// The player's own bicycle and skateboard (ridden in hire.js). Frame: +z forward, y = 0 on the ground, in metres.
import * as THREE from 'three';
import { Kit } from './tipkit.js';

const K = 0x17181a, G = 0x9aa0a3, F = 0x1f6fb0;
const wheel = (R, hex, spokes) => { const k = new Kit(), p = []; for (let i = 0; i <= 28; i++) { const a = i / 28 * 6.28319; p.push([0, Math.cos(a) * R, Math.sin(a) * R]); } k.tube(p, 0.021, 7, hex); k.tube(p.map(q => [0, q[1] * 0.94, q[2] * 0.94]), 0.011, 5, G); for (let i = 0; i < spokes; i++) { const a = i / spokes * 6.28319, s = i % 2 ? 0.02 : -0.02; k.tube([[s, 0, 0], [0, Math.cos(a) * R * 0.93, Math.sin(a) * R * 0.93]], 0.0022, 3, 0xc6cacc); } k.tube([[-0.05, 0, 0], [0.05, 0, 0]], 0.022, 8, G); return k; };
const mesh = (k, m) => { const o = k.mesh(m, 'own bike'); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; return o; };

// returns a group with userData: st (turns with the handlebars), wheels, crank, bar (where the hands are)
export function makeBicycle(mat) {
  const g = new THREE.Group(), st = new THREE.Group(), b = new Kit(), s = new Kit(), BB = [0, 0.29, 0.02], SEAT = [0, 0.8, -0.17], HEAD = [0, 0.86, 0.36], LOW = [0, 0.7, 0.4], BACK = [0, 0.34, -0.5]; g.rotation.order = 'YXZ';
  for (const [a, c, r] of [[SEAT, BB, 0.019], [BB, LOW, 0.023], [[0, 0.78, -0.165], HEAD, 0.018], [HEAD, LOW, 0.024]]) b.tube([a, c], r, 9, F); for (const x of [-1, 1]) { b.tube([[x * 0.02, 0.76, -0.16], [x * 0.062, BACK[1], BACK[2]]], 0.009, 6, F); b.tube([[x * 0.03, BB[1], -0.02], [x * 0.062, BACK[1], BACK[2]]], 0.01, 6, F); }
  b.tube([SEAT, [0, 0.93, -0.215]], 0.014, 8, G); b.box(0, 0.925, -0.28, 0.15, 0.045, 0.14, 0, K); b.box(0, 0.93, -0.15, 0.06, 0.04, 0.16, 0, K); b.box(0, 0.8, -0.27, 0.05, 0.05, 0.02, 0, 0xd02020); b.tube([[0.045, 0.39, 0.02], [0.045, 0.385, -0.5]], 0.004, 4, K); b.tube([[0.045, 0.2, 0.02], [0.045, 0.295, -0.5]], 0.004, 4, K);
  const z0 = 0.38, off = q => [q[0], q[1], q[2] - z0]; for (const x of [-1, 1]) s.tube([off([x * 0.05, 0.68, 0.405]), off([x * 0.055, 0.5, 0.46]), off([x * 0.055, 0.34, 0.53])], 0.011, 6, F); s.tube([off([-0.05, 0.69, 0.4]), off([0.05, 0.69, 0.4])], 0.014, 6, F); s.tube([off(HEAD), off([0, 0.96, 0.335]), off([0, 0.985, 0.4])], 0.015, 7, K); s.tube([[-0.3, 1.0, 0], [-0.12, 0.99, 0.03], [0.12, 0.99, 0.03], [0.3, 1.0, 0]], 0.012, 7, K);
  for (const x of [-1, 1]) { s.tube([[x * 0.18, 0.997, 0.015], [x * 0.3, 1.0, 0]], 0.018, 8, 0x2b2e31); s.tube([[x * 0.16, 0.985, 0.04], [x * 0.25, 0.975, 0.06]], 0.005, 4, G); } s.box(0, 0.99, 0.05, 0.05, 0.05, 0.03, 0, 0xf4f1d8);
  const w0 = mesh(wheel(0.335, K, 22), mat), w1 = mesh(wheel(0.335, K, 22), mat); w0.position.set(0, 0.34, -0.5); w1.position.set(0, 0.34, 0.53 - z0); const cr = new Kit(); { const p = []; for (let i = 0; i <= 18; i++) { const a = i / 18 * 6.28319; p.push([0.045, Math.cos(a) * 0.095, Math.sin(a) * 0.095]); } cr.tube(p, 0.005, 4, G); } for (const x of [-1, 1]) { cr.tube([[x * 0.06, 0, 0], [x * 0.075, x * 0.17, 0]], 0.009, 5, G); cr.box(x * 0.125, x * 0.17 - 0.012, 0, 0.09, 0.024, 0.07, 0, K); } const crank = mesh(cr, mat); crank.position.set(...BB);
  st.position.z = z0; st.add(mesh(s, mat), w1); g.add(mesh(b, mat), w0, crank, st); Object.assign(g.userData, { st, wheels: [w0, w1], R: 0.335, crank, bar: [0.24, 1.02, 0] }); return g;
}
export function makeBoard(mat) {
  const g = new THREE.Group(), k = new Kit(), n = 14, W = 0.105, Z = 0.41, top = [], hi = z => 0.112 + Math.max(0, Math.abs(z) - 0.27) ** 1.4 * 0.62; g.rotation.order = 'YXZ';
  for (let i = 0; i <= n; i++) { const z = -Z + 2 * Z * i / n, e = Math.max(0, Math.abs(z) - 0.3) / 0.11, w = W * Math.sqrt(Math.max(0.02, 1 - e * e)); top.push([w, z, hi(z)]); }
  for (let i = 0; i < n; i++) { const [a, z0, y0] = top[i], [b, z1, y1] = top[i + 1], t = 0.012; k.quad([-a, y0, z0], [-b, y1, z1], [b, y1, z1], [a, y0, z0], 0x1b1c1e); k.quad([a, y0 - t, z0], [b, y1 - t, z1], [-b, y1 - t, z1], [-a, y0 - t, z0], 0xc2342c); k.quad([a, y0, z0], [b, y1, z1], [b, y1 - t, z1], [a, y0 - t, z0], 0xc99a5e); k.quad([-a, y0 - t, z0], [-b, y1 - t, z1], [-b, y1, z1], [-a, y0, z0], 0xc99a5e); }
  for (const z of [-0.2, 0.2]) { k.box(0, 0.062, z, 0.05, 0.04, 0.07, 0, G); k.tube([[-0.1, 0.034, z], [0.1, 0.034, z]], 0.011, 6, G); }
  const wheels = []; for (const z of [-0.2, 0.2]) { const q = new Kit(); for (const x of [-1, 1]) { q.tube([[x * 0.068, 0, 0], [x * 0.104, 0, 0]], 0.028, 12, 0xf0ead8); q.tube([[x * 0.1, 0, 0], [x * 0.107, 0, 0]], 0.012, 8, G); q.box(x * 0.105, 0.012, 0, 0.004, 0.008, 0.008, 0, 0xc2342c); } const m = mesh(q, mat); m.position.set(0, 0.028, z); g.add(m); wheels.push(m); }
  g.add(mesh(k, mat)); Object.assign(g.userData, { st: new THREE.Group(), wheels, R: 0.028 }); return g;
}
