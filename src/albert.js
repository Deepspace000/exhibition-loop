// The two railway bridges over the river between Indooroopilly and Chelmer.
// East: the Albert Bridge of 1895, two arched ("hogsback") steel spans on one pier in the river. West: the bridge of 1957 beside it, two spans with a level top.
// Both are placed on the tracks the map has (the bridge pieces of the suburban and the main pair).
import * as THREE from 'three';
import { Kit } from './tipkit.js';

const PAIRS = [{ ids: [9000015699366, 9000048165552], arch: true, hex: 0x8d959b }, { ids: [9000015699938, 9000048165545], arch: false, hex: 0x9aa1a5 }];
export function buildAlbert(scene, S) {
  const K = new Kit(), out = { spans: 0 };
  for (const B of PAIRS) {
    const R = B.ids.map(id => S.rails.find(r => r.id === id)).filter(Boolean); if (R.length < 2) continue;
    const ends = R.map(r => { const a = r.p[0], b = r.p[r.p.length - 1]; return a[2] < b[2] ? [a, b] : [b, a]; }), A = [0, 1, 2].map(k => (ends[0][0][k] + ends[1][0][k]) / 2), Z = [0, 1, 2].map(k => (ends[0][1][k] + ends[1][1][k]) / 2);
    const L = Math.hypot(Z[0] - A[0], Z[2] - A[2]), ux = (Z[0] - A[0]) / L, uz = (Z[2] - A[2]) / L, nx = -uz, nz = ux, at = (u, v, y) => [A[0] + ux * u + nx * v, A[1] + (Z[1] - A[1]) * u / L + y, A[2] + uz * u + nz * v], bar = (p, q, r = 0.22) => K.tube([p, q], r, 4, B.hex);
    const HW = 4.7, NP = 10, yaw = Math.atan2(ux, uz);
    K.prism([[-HW - 0.4, 0], [HW + 0.4, 0], [HW + 0.4, L], [-HW - 0.4, L]].map(([v, u]) => { const q = at(u, v, 0); return [q[0], q[2]]; }), Math.min(A[1], Z[1]) - 1.5, Math.min(A[1], Z[1]) - 0.75, 0x6f757a, 0x5d6266);      // the deck under the tracks
    for (let s = 0; s < 2; s++) {
      const u0 = s * L / 2 + 1, u1 = (s + 1) * L / 2 - 1, top = t => B.arch ? 6.2 + 8.6 * 4 * t * (1 - t) : 9.4;
      for (const v of [-HW, HW]) for (let k = 0; k <= NP; k++) { const t = k / NP, u = u0 + (u1 - u0) * t, h = top(t), b = at(u, v, -0.7), c = at(u, v, h); bar(b, c, k % NP ? 0.16 : 0.3);
        if (k < NP) { const t2 = (k + 1) / NP, u2 = u0 + (u1 - u0) * t2, b2 = at(u2, v, -0.7), c2 = at(u2, v, top(t2)); bar(b, b2, 0.3); bar(c, c2, 0.3); if (k < NP / 2) bar(c, b2, 0.14); else bar(b, c2, 0.14); } }
      for (let k = 0; k <= NP; k++) { const t = k / NP, u = u0 + (u1 - u0) * t, h = top(t); bar(at(u, -HW, h), at(u, HW, h), 0.14); if (k < NP) { const u2 = u0 + (u1 - u0) * (k + 1) / NP, h2 = top((k + 1) / NP); bar(at(u, k % 2 ? -HW : HW, h), at(u2, k % 2 ? HW : -HW, h2), 0.09); } }
      out.spans++;
    }
    // piers: one in the middle of the river and one on each bank, stone-coloured, down into the water
    for (const [u, w] of [[0.5, 3.2], [L / 2, 4.4], [L - 0.5, 3.2]]) { const q = at(u, 0, 0); K.box(q[0], -6, q[2], HW * 2 + 2.4, Math.min(A[1], Z[1]) - 1.5 + 6, w, yaw + Math.PI / 2, B.arch ? 0x8f8674 : 0xa3a199); }
  }
  const m = K.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.2, side: THREE.DoubleSide }), 'albert bridge'); scene.add(m); out.mesh = m; return out;
}
