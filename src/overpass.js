// Parts of the ordinary road overpasses: girders, headstocks and columns, end walls, screens over the railway and clearance signs.
import * as THREE from 'three';
import { hAt } from './world.js';
import { clamp } from './tipkit.js';
const CONC = 0xc9c5b9, BEAM = 0x9a968c, DARK = 0x6f6c64, STEEL = 0x8d969a;

export function overpass(c, i, w) {
  const { K, F, line, up, yawOf, free, bed, fine, railAt, roadUnder, signs, trackIn, twin } = c, l = line(i), hw = w / 2 + 0.3, n = Math.max(2, Math.round((w - 1) / 2.3)), gap = (w - 1.4) / (n - 1 || 1);
  // the slab, and girders under it wherever the deck is clear of the ground
  K.sweep(l, 0, l.L, (d, q) => { const D = up(q) < 2 ? Math.max(0.5, up(q) + 0.9) : 0.42; return [[hw, -0.06], [hw, -0.5], [hw - 0.35, -D], [-hw + 0.35, -D], [-hw, -0.5], [-hw, -0.06]]; }, 5, [CONC, 0xb0aca0, DARK, 0xb0aca0, CONC, 0x8a867c], (d, q) => up(q) < 0.15);
  const runs = []; let r0 = null; for (let d = 0; d <= l.L + 1.9; d += 2) { const ok = d <= l.L && up(l.at(d)) >= 2; if (ok && r0 === null) r0 = d; if (!ok && r0 !== null) { if (d - 2 - r0 > 5) runs.push([r0, Math.min(l.L, d - 2)]); r0 = null; } }
  for (const [a, b] of runs) {
    const deep = 1.15; for (let k = 0; k < n; k++) { const o = -(w - 1.4) / 2 + k * gap; K.sweep(l, a, b, fine ? () => [[o + 0.22, -0.4], [o + 0.12, -0.6], [o + 0.12, -deep + 0.22], [o + 0.3, -deep], [o - 0.3, -deep], [o - 0.12, -deep + 0.22], [o - 0.12, -0.6], [o - 0.22, -0.4]] : () => [[o + 0.24, -0.4], [o + 0.24, -deep], [o - 0.24, -deep], [o - 0.24, -0.4]], 7, BEAM); }
    // columns under a headstock, about every 24 m
    const at = []; for (let d = a + Math.min(12, (b - a) / 2); d < b - 5; d += 24) for (const o of [0, 4, -4, 8, -8]) {
      const q = l.at(clamp(d + o, 2, l.L - 2)), y = q.y - 0.5; if (up(q) < 3.2) break; const e = w > 11 ? w * 0.28 : 0, P = e ? [[q.x + q.nx * e, q.z + q.nz * e], [q.x - q.nx * e, q.z - q.nz * e]] : [[q.x, q.z]]; if (!P.every(p => free(p[0], p[1], q.y, 0.7, i)) || trackIn(q, q.x, q.z, w * 0.42 + 1.9, 2.5, y - deep - 6, y)) continue;
      for (const p of P) { const y0 = bed(...p), g = Math.max(y0, hAt(...p)); K.cone(p[0], y0, p[1], 0.62, 0.62, y - deep - 0.75 - y0, fine ? 12 : 7, CONC); if (fine) K.box(p[0], g - 0.3, p[1], 2.1, 0.5, 2.1, yawOf(q), 0xa9a599); }
      K.box(q.x, y - deep - 0.85, q.z, w * 0.84, 0.8, 1.25, yawOf(q), CONC); if (fine) for (let k = 0; k < n; k++) { const u = -(w - 1.4) / 2 + k * gap; K.box(q.x + q.nx * u, y - deep - 0.06, q.z + q.nz * u, 0.5, 0.16, 0.6, yawOf(q), 0x2b2b2b); } at.push(d + o); break;
    }
    // end walls with wings
    for (const [d, s] of [[a, -1], [b, 1]]) {
      const q = l.at(d), g = hAt(q.x, q.z), x = q.x + q.tx * s * 0.5, z = q.z + q.tz * s * 0.5; if (q.y - g > 9 || roadUnder(x, z, 1.4) || trackIn(q, x, z, w / 2 + 2.4, 2.6, g - 2, q.y)) continue; K.box(x, g - 2, z, w + 1.2, q.y - 0.95 - g + 2, 1.2, yawOf(q), CONC);
      for (const t of [-1, 1]) { const o = (hw + 0.35) * t, A = [q.x + q.nx * o, q.z + q.nz * o], B = [A[0] + q.tx * s * 6 + q.nx * t * 1.5, A[1] + q.tz * s * 6 + q.nz * t * 1.5]; if (roadUnder(B[0], B[1], 0.6) || [0, 0.5, 1].some(f => trackIn(q, A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, 2.6, 2.6, g - 3, q.y))) continue; const ga = hAt(...A) - 2, gb = hAt(...B) - 2; K.quad([A[0], ga, A[1]], [A[0], q.y - 0.4, A[1]], [B[0], Math.max(gb + 2.4, Math.min(q.y - 0.4, gb + 3)), B[1]], [B[0], gb, B[1]], 0xb7b3a7); }
    }
  }
  for (const d of [0.4, l.L - 0.4]) { const q = l.at(d); K.box(q.x, q.y - 0.12, q.z, w - 0.2, 0.135, 0.28, yawOf(q), 0x34363a); }        // the joint at each end of the deck
  // mesh screens above the tracks
  let s0 = null; for (let d = 0; d <= l.L + 1.4; d += 1.5) {
    const q = l.at(Math.min(d, l.L)), on = d <= l.L && railAt(q.x, q.z, q.y, w / 2 + 3); if (on && s0 === null) s0 = d;
    if (!on && s0 !== null) { const a = Math.max(0, s0 - 4), b = Math.min(l.L, d + 3); s0 = null; for (const s of [-1, 1]) { const o = (hw + 0.2) * s; if (twin(i, l, (a + b) / 2, hw * s)) continue; for (const h of fine ? [1.5, 1.95, 2.4, 2.85] : [2.85]) F.sweep(l, a, b, () => { const P = [[o + 0.03, h], [o + 0.03, h - 0.06], [o - 0.03, h - 0.06], [o - 0.03, h]]; return s > 0 ? P : P.reverse(); }, 6, STEEL); for (let e = a; e <= b; e += fine ? 0.75 : 3) { const p = l.at(e), big = Math.round((e - a) / 0.75) % 4 === 0; F.box(p.x + p.nx * o, p.y + 0.45, p.z + p.nz * o, big ? 0.1 : 0.03, 2.4, big ? 0.1 : 0.03, yawOf(p), STEEL); } } }
  }
  // a clearance sign where a road passes below
  let last = -99; for (let d = 2; d < l.L - 2; d += 2) { const q = l.at(d); if (d - last < 14) continue; const u = roadUnder(q.x, q.z, -1, true); if (!u || u.y > q.y - 4.6 || u.y < q.y - 11) continue; const cl = q.y - 1.25 - u.y; last = d; for (const s of [-1, 1]) signs.push([q.x + q.nx * (hw + 0.36) * s, q.y - 0.62, q.z + q.nz * (hw + 0.36) * s, Math.atan2(q.nx * s, q.nz * s), cl]); }
}

export function clearanceSigns(scene, signs) {
  if (!signs.length) return; const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d'), LO = 4.6; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let k = 0; k < 32; k++) { const x = k % 4 * 128, y = (k >> 2) * 64; g.fillStyle = '#111'; g.fillRect(x, y, 128, 64); g.fillStyle = '#f6c915'; g.fillRect(x + 3, y + 3, 122, 58); g.fillStyle = '#111'; g.font = 'bold 15px Arial'; g.fillText('CLEARANCE', x + 64, y + 16); g.font = 'bold 32px Arial'; g.fillText((LO + k * 0.1).toFixed(1) + ' m', x + 64, y + 42); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const P = [], U = [], I = [], N = [];
  for (const [x, y, z, a, h] of signs) { const k = clamp(Math.floor((h - LO) * 10), 0, 31), o = P.length / 3, cs = Math.cos(a), sn = Math.sin(a), u = k % 4 / 4, v = 1 - (k >> 2) / 8; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x + p * 1.1 * cs, y + q * 0.55, z - p * 1.1 * sn); N.push(sn, 0, cs); U.push(u + (p + 1) / 8, v - 0.125 + (q + 1) / 16); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); b.setIndex(I); const m = new THREE.Mesh(b, new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 })); m.name = 'clearance-signs'; scene.add(m);
}
