// Eagle Farm and Doomben racecourses: white running rails round the turf tracks, winning posts and a field of horses out on track work.
import * as THREE from 'three';
import { hAt, onCarriageway, resample } from './world.js';
import { LITE } from './device.js';

export function buildRacecourses(scene, S) {
  const T = (S.lines || []).flatMap(l => l.tracks || []); if (!T.length) return { update() { } };
  const root = new THREE.Group(); root.name = 'racecourses'; scene.add(root);
  const p = [], ix = [], quad = (a, b, c, d) => { const o = p.length / 3; p.push(...a, ...b, ...c, ...d); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }, bar = (a, b, w, h) => { const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, nx = -dz / l * w, nz = dx / l * w; quad([a[0] - nx, a[1], a[2] - nz], [a[0] + nx, a[1], a[2] + nz], [b[0] + nx, b[1], b[2] + nz], [b[0] - nx, b[1], b[2] - nz]); quad([a[0], a[1] - h, a[2]], [b[0], b[1] - h, b[2]], b, a); };
  const post = (x, y, z, h, w = 0.04) => { quad([x - w, y, z], [x + w, y, z], [x + w, y + h, z], [x - w, y + h, z]); quad([x, y, z - w], [x, y, z + w], [x, y + h, z + w], [x, y + h, z - w]); };
  const size = t => Math.abs(t.o.reduce((s, a, i) => { const b = t.o[(i + 1) % t.o.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2, big = T.filter(t => size(t) > 2e5), mains = []; for (const t of big.sort((a, b) => size(b) - size(a))) { const mx = t.o.reduce((s, q) => s + q[0], 0) / t.o.length; if (!mains.some(m => Math.abs(m.mx - mx) < 300)) mains.push({ t, mx }); }
  const runs = [];
  for (const t of big) for (const ring of [t.o, ...(mains.some(m => m.t === t) ? t.i : [])]) {
    const P = resample([...ring, ring[0]], LITE ? 9 : 5); for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; if (onCarriageway(S, a[0], a[1], 1)) continue; const ya = hAt(a[0], a[1]), yb = hAt(b[0], b[1]); bar([a[0], ya + 1.12, a[1]], [b[0], yb + 1.12, b[1]], 0.06, 0.09); post(a[0], ya, a[1], 1.1); }
  }
  for (const { t, mx } of mains) {      // the racing line lies between the outer and inner rails
    const inn = t.i[0] || t.o, L = resample([...t.o, t.o[0]], 4).map(a => { let b = null, d = 1e9; for (const q of resample([...inn, inn[0]], 6)) { const e = Math.hypot(q[0] - a[0], q[1] - a[1]); if (e < d) { d = e; b = q; } } return [a[0] + (b[0] - a[0]) * 0.6, a[1] + (b[1] - a[1]) * 0.6]; }), D = [0]; for (let i = 1; i < L.length; i++) D.push(D[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1])); runs.push({ L, D, len: D.at(-1) });
    const g = mx > 4400 ? [4660, -3010] : [3690, -2900]; let w = t.o[0], d = 1e9; for (const q of resample([...t.o, t.o[0]], 4)) { const e = Math.hypot(q[0] - g[0], q[1] - g[1]); if (e < d) { d = e; w = q; } } const wy = hAt(...w), m = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 7, 10), new THREE.MeshStandardMaterial({ color: 0xf2f2ee })), r = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.12, 24).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc41c1c })); m.position.set(w[0], wy + 3.5, w[1]); r.position.set(w[0], wy + 7.4, w[1]); m.castShadow = true; root.add(m, r);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); const rail = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xf6f6f2, roughness: 0.5, side: THREE.DoubleSide, emissive: 0x2a2a28 })); rail.name = 'running rails'; root.add(rail);
  // horses and riders
  const B = (w, h, d, x, y, z, rx = 0) => { const b = new THREE.BoxGeometry(w, h, d); if (rx) b.rotateX(rx); return b.translate(x, y, z); }, parts = [B(0.5, 0.6, 1.5, 0, 1.3, 0), B(0.28, 0.85, 0.36, 0, 1.75, 0.88, 0.7), B(0.22, 0.26, 0.6, 0, 2.08, 1.3, 0.35), B(0.1, 0.6, 0.14, 0, 1.2, -0.85, 0.5)], leg = B(0.14, 0.95, 0.17, 0, -0.45, 0), man = [B(0.34, 0.5, 0.42, 0, 1.98, 0.05, 0.7), B(0.22, 0.24, 0.26, 0, 2.32, 0.32)];
  const merge = G => { const a = [], n = [], i = []; for (const q of G) { const o = a.length / 3; a.push(...q.attributes.position.array); n.push(...q.attributes.normal.array); for (const k of q.index.array) i.push(k + o); } const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); r.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); r.setIndex(i); return r; };
  const N = 9 * runs.length, mat = () => new THREE.MeshStandardMaterial({ roughness: 0.7 }), bod = new THREE.InstancedMesh(merge(parts), mat(), N), legs = new THREE.InstancedMesh(leg, mat(), N * 4), men = new THREE.InstancedMesh(merge(man), mat(), N), col = new THREE.Color(), COAT = [0x5a3420, 0x3a2418, 0x7a4a2a, 0x2a1c14, 0x8a8580, 0x6a3c22], SILK = [0xc41c1c, 0x1f4e8c, 0xe3b61b, 0xf2f2ee, 0x2f7d4f, 0x7a3a8a, 0xe8641b, 0x2bb0c0, 0xd84a8a];
  for (let i = 0; i < N; i++) { const c = col.setHex(COAT[i * 5 % 6]); bod.setColorAt(i, c); for (let k = 0; k < 4; k++) legs.setColorAt(i * 4 + k, c); men.setColorAt(i, col.setHex(SILK[i % 9])); } for (const m of [bod, legs, men]) { m.frustumCulled = false; m.castShadow = true; root.add(m); }
  const q = new THREE.Object3D(), l = new THREE.Object3D(), mid = new THREE.Vector3(4350, 8, -3050); q.add(l); let t = 0;
  const update = (dt, cam, hour = 10) => {
    t += dt; const day = hour > 5 && hour < 18, show = day && (!cam || cam.position.distanceTo(mid) < 1500); bod.visible = legs.visible = men.visible = show; if (!show) return;
    runs.forEach((R, j) => { for (let i = 0; i < 9; i++) { const k = j * 9 + i, v = 14.5, s = (((t * v + j * 500 - i * 3.4 - (i % 3) * 0.8 + Math.sin(t * 0.13 + i * 2.1) * 3) % R.len) + R.len) % R.len; let a = 0, b = R.D.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (R.D[m] <= s) a = m; else b = m; } const A = R.L[a], C = R.L[b], f = (s - R.D[a]) / (R.D[b] - R.D[a] || 1), dx = C[0] - A[0], dz = C[1] - A[1], n = Math.hypot(dx, dz) || 1, o = (i % 3 - 1) * 1.7, x = A[0] + dx * f - dz / n * o, z = A[1] + dz * f + dx / n * o, ph = t * 13 + i * 1.7;
      q.position.set(x, hAt(x, z) + 0.08 + Math.abs(Math.sin(ph)) * 0.16, z); q.rotation.set(Math.sin(ph) * 0.05, Math.atan2(dx, dz), 0, 'YXZ'); q.updateMatrix(); bod.setMatrixAt(k, q.matrix); men.setMatrixAt(k, q.matrix);
      for (let e = 0; e < 4; e++) { l.position.set(e % 2 ? 0.16 : -0.16, 1.05, e < 2 ? 0.6 : -0.6); l.rotation.x = Math.sin(ph + (e < 2 ? 0 : 2.4) + (e % 2) * 0.7) * 0.75; l.updateMatrix(); l.matrixWorld.multiplyMatrices(q.matrix, l.matrix); legs.setMatrixAt(k * 4 + e, l.matrixWorld); } } });
    for (const m of [bod, legs, men]) m.instanceMatrix.needsUpdate = true;
  };
  update(0); return { update, runs };
}
