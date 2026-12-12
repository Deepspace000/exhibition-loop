// The painted island where two one-way roads part or come together: asphalt, edge lines and chevrons.
import * as THREE from 'three';
import { resample, roadLine } from './world.js';
import { Kit } from './tipkit.js';
import { slim } from './device.js';
const OK = /^(motorway|trunk|primary|secondary|busway)/;

export function buildGores(scene, S) {
  const A = new Map(), key = q => Math.round(q[0] * 2) + ',' + Math.round(q[1] * 2), cache = new Map();
  S.roads.forEach((r, i) => { if (!r.ow || !OK.test(r.k) || r.w < 5) return; [[r.p[0], 1], [r.p[r.p.length - 1], -1]].forEach(([q, d]) => { const k = key(q) + d; let a = A.get(k); if (!a) A.set(k, a = []); a.push([i, d]); }); });
  // a road seen from one end: places, sideways direction and height, up to 130 m
  const ray = (i, dir) => { const k = i + ',' + dir; if (cache.has(k)) return cache.get(k); const r = S.roads[i], p = resample(r.p, 5), y = roadLine(r, i, p); if (dir < 0) { p.reverse(); y.reverse(); } const D = [0]; for (let n = 1; n < p.length; n++) D.push(D[n - 1] + Math.hypot(p[n][0] - p[n - 1][0], p[n][1] - p[n - 1][1])); let j = 0; const L = D[D.length - 1], out = { L, w: r.w / 2, at(d) { if (d < D[j]) j = 0; while (j < p.length - 2 && D[j + 1] < d) j++; const a = p[j], b = p[j + 1], l = D[j + 1] - D[j] || 1, f = Math.min(1, (d - D[j]) / l), tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l; return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, y: y[j] + (y[j + 1] - y[j]) * f, tx, tz, nx: -tz, nz: tx }; } }; cache.set(k, out); return out; };
  const asphalt = new Kit(), white = new Kit(); let n = 0;
  for (const L of A.values()) for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) {
    let P = ray(...L[a]), Q = ray(...L[b]); const m = Math.min(P.L, Q.L, 130); if (m < 12) continue; const p = P.at(10), q = Q.at(10); if (p.tx * q.tx + p.tz * q.tz < 0.85) continue;
    const far = Math.min(m, 40), p2 = P.at(far), q2 = Q.at(far); if ((q2.x - p2.x) * p2.nx + (q2.z - p2.z) * p2.nz < 0) [P, Q] = [Q, P];       // Q lies to the right of P
    const S1 = []; for (let d = 2; d <= m; d += 1.5) { const u = P.at(d), v = Q.at(d), e = [u.x + u.nx * (P.w - 0.15), u.y + 0.03, u.z + u.nz * (P.w - 0.15)], f = [v.x - v.nx * (Q.w - 0.15), v.y + 0.03, v.z - v.nz * (Q.w - 0.15)], g = (f[0] - e[0]) * u.nx + (f[2] - e[2]) * u.nz; if (g < 0.3) { S1.length = 0; continue; } if (g > 5 || Math.abs(e[1] - f[1]) > 0.8) break; S1.push([e, f, g, u]); }
    if (S1.length < 5) continue; n++; const mid = (e, f, t, y = 0) => [e[0] + (f[0] - e[0]) * t, e[1] + (f[1] - e[1]) * t + y, e[2] + (f[2] - e[2]) * t];
    for (let i = 0; i < S1.length - 1; i++) {
      const [e, f, g] = S1[i], [h, k] = S1[i + 1]; asphalt.quad(e, f, k, h, 0x55575b); const s = 0.16 / g; white.quad(mid(e, f, 0, 0.015), mid(e, f, s, 0.015), mid(h, k, s, 0.015), mid(h, k, 0, 0.015), 0xe9e9e4); white.quad(mid(e, f, 1 - s, 0.015), mid(e, f, 1, 0.015), mid(h, k, 1, 0.015), mid(h, k, 1 - s, 0.015), 0xe9e9e4);
      if (g > 0.9 && i % 2 === 0 && i + 2 < S1.length) { const w = 0.42 / 1.5, M = mid(h, k, 0.5, 0.015), lift = (c, t) => [c[0] + t[0], c[1] + t[1], c[2] + t[2]], dv = [(h[0] - e[0]) * w, (h[1] - e[1]) * w, (h[2] - e[2]) * w], a0 = mid(e, f, 0, 0.015), b0 = mid(e, f, 1, 0.015); white.quad(a0, M, lift(M, dv), lift(a0, dv), 0xe9e9e4); white.quad(M, b0, lift(b0, dv), lift(M, dv), 0xe9e9e4); }
    }
  }
  const o = { vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }; for (const [k, name] of [[asphalt, 'gore-asphalt'], [white, 'gore-paint']]) if (k.p.length) { const m = k.mesh(new THREE.MeshStandardMaterial({ ...o, polygonOffset: true, polygonOffsetFactor: name === 'gore-paint' ? -3 : -1, polygonOffsetUnits: -2 }), name, false); m.receiveShadow = true; m.userData.cuttable = true; slim(m.geometry); scene.add(m); }
  return n;
}
