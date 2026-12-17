// Safety barriers: steel guard rails where a road stands above the ground beside it, and concrete barriers between the two sides of a motorway.
import * as THREE from 'three';
import { hAt, resample, roadLine, onCarriageway } from './world.js';
import { Kit } from './tipkit.js';
import { slim, LITE } from './device.js';
const PATH = /^(footway|cycleway|path|steps|pedestrian|service|living_street)$/, MAIN = /^(motorway|trunk|busway)/;

export function buildBarriers(scene, S) {
  const K = new Kit(), STEEL = 0xa9b0b3, POST = 0x7f8689, CON = 0xc3bfb3, G = new Map(), key = (x, z) => Math.floor(x / 20) * 100003 + Math.floor(z / 20), L = []; let rails = 0, walls = 0;
  S.roads.forEach((r, ri) => {
    if (r.br || r.tn || r.layer < 0 || PATH.test(r.k) || r.w < 5) return; const p = resample(r.p, 4), y = roadLine(r, ri, p), n = p.length; if (n < 4) return;
    const P = p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { x: q[0], z: q[1], y: y[i], tx: (b[0] - a[0]) / l, tz: (b[1] - a[1]) / l }; }); L.push({ r, ri, P });
    if (r.ow && MAIN.test(r.k)) for (const q of P) { const k = key(q.x, q.z); let a = G.get(k); if (!a) G.set(k, a = []); a.push([q, r, ri]); }
  });
  const run = (Q, f) => { let a = []; for (const q of Q.concat([null])) { if (q) a.push(q); else { if (a.length > 2) f(a); a = []; } } };
  const done = new Map(), used = (x, z) => { const i0 = Math.floor(x / 4), j0 = Math.floor(z / 4); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of done.get((i0 + i) * 100003 + (j0 + j)) || []) if (Math.hypot(q[0] - x, q[1] - z) < 2.6) return true; return false; };
  for (const { r, ri, P } of L) {
    const hw = r.w / 2;
    // between the two carriageways (traffic keeps left, so the other side is on the right)
    const mid = !(r.ow && MAIN.test(r.k)) ? [] : P.map(q => {
      let best = null; const a = Math.floor(q.x / 20), b = Math.floor(q.z / 20); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const [o, s, si] of G.get((a + i) * 100003 + (b + j)) || []) { if (si === ri || o.tx * q.tx + o.tz * q.tz > -0.9) continue; const dx = o.x - q.x, dz = o.z - q.z, al = dx * q.tx + dz * q.tz, lat = -dx * q.tz + dz * q.tx, gap = lat - hw - s.w / 2; if (Math.abs(al) < 2.6 && gap > -0.6 && gap < 4.5 && Math.abs(o.y - q.y) < 1.4 && (!best || lat < best[0])) best = [lat, gap, o.y]; }
      if (!best) return null; const m = hw + best[1] / 2, x = q.x - q.tz * m, z = q.z + q.tx * m; if (used(x, z) || onCarriageway(S, x, z, -0.4)) return null; return { x, z, y: (q.y + best[2]) / 2, nx: -q.tz, nz: q.tx };
    });
    run(mid, a => { walls++; for (const q of a) { const k = Math.floor(q.x / 4) * 100003 + Math.floor(q.z / 4); let l = done.get(k); if (!l) done.set(k, l = []); l.push([q.x, q.z]); } const R = a.map(q => [[0.3, -0.5], [0.3, 0.1], [0.12, 0.4], [0.08, 0.9], [-0.08, 0.9], [-0.12, 0.4], [-0.3, 0.1], [-0.3, -0.5]].map(([o, h]) => [q.x + q.nx * o, q.y + h, q.z + q.nz * o])); for (let i = 1; i < R.length; i++) for (let k = 0; k < 7; k++) K.quad(R[i - 1][k], R[i - 1][k + 1], R[i][k + 1], R[i][k], CON); for (const e of [R[0], R[R.length - 1]]) for (let k = 1; k < 7; k++) K.tri(e[0], e[k], e[k + 1], CON); });
    for (const s of [-1, 1]) run(P.map((q, i) => {
      if (i < 1 || i > P.length - 2) return null; const at = o => [q.x - q.tz * o * s, q.z + q.tx * o * s], e = at(hw + 0.45); if (onCarriageway(S, e[0], e[1], 0.3) || onCarriageway(S, ...at(hw + 2.2), 0.2) || used(...e)) return null; const g = Math.min(hAt(...at(hw + 2.5)), hAt(...at(hw + 4.5))); return q.y - g > (MAIN.test(r.k) ? 2.6 : 1.8) ? { x: e[0], z: e[1], y: q.y, nx: -q.tz * s, nz: q.tx * s } : null;
    }), a => { if (a.length < 6) return; rails++; for (let i = 1; i < a.length; i++) { const u = a[i - 1], v = a[i], W = LITE ? [[0, 0.45], [0, 0.78]] : [[0, 0.45], [-0.07, 0.53], [0, 0.615], [-0.07, 0.7], [0, 0.78]]; for (let k = 1; k < W.length; k++) K.quad([u.x + u.nx * W[k - 1][0], u.y + W[k - 1][1], u.z + u.nz * W[k - 1][0]], [u.x + u.nx * W[k][0], u.y + W[k][1], u.z + u.nz * W[k][0]], [v.x + v.nx * W[k][0], v.y + W[k][1], v.z + v.nz * W[k][0]], [v.x + v.nx * W[k - 1][0], v.y + W[k - 1][1], v.z + v.nz * W[k - 1][0]], STEEL); } for (const q of a) K.box(q.x + q.nx * 0.09, q.y - 0.6, q.z + q.nz * 0.09, 0.1, 1.35, 0.1, Math.atan2(q.nx, q.nz), POST); });
  }
  const m = K.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }), 'road-barriers'); m.userData.cuttable = true; slim(m.geometry); scene.add(m); return { rails, walls };
}
