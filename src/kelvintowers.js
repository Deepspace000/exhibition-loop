// The four apartment towers above the Village Centre in Kelvin Grove, modelled by hand after street photographs:
//   Building 1, Blamey Street: white render, dark grey block blades, glass balustrades, stepping roofs.
//   Building 2, Ramsgate Street: mustard render, cream balconies, concrete blades to the ground, grey metal window boxes, orange base, wing roofs.
//   Building 3, Carraway Street: light grey with mauve bands, corner window boxes, dark blades in the middle.
//   Building 4, Musk Avenue: yellow render, brick-red balcony fronts, concrete blades, wing roofs.
import * as THREE from 'three';
import { hAt } from './world.js';

const T = {
  'Building 1': { wall: 0xf0eeea, side: 0xe4e1db, front: 0xf0eeea, blade: 0x8b8782, slab: 0xf3f2ee, rail: 'glass', back: 0xb9b5ae, wing: 0, roof: 0xd9dbda, small: 'win', step: 1 },
  'Building 2': { wall: 0xd5a351, side: 0xcf7f52, front: 0xcfc6a6, blade: 0xa9aaa6, slab: 0xd8d2b8, rail: 'bars', back: 0xd9cfae, wing: 1, roof: 0xdcdedd, small: 'box', box: 0x9aa4a8, base: 0xcf8358, up: 0.28 },
  'Building 3': { wall: 0xdbdad6, side: 0xcfcfcb, front: 0x8f7f86, blade: 0x55565a, slab: 0xe6e5e1, rail: 'glass', back: 0xc9c4b4, wing: 0, roof: 0xcfd1d1, small: 'band', box: 0x8f7f86, up: 0.3 },
  'Building 4': { wall: 0xe0bb6c, side: 0xead9b0, front: 0xb4533b, blade: 0xb3b3ae, slab: 0xe6dcc0, rail: 'bars', back: 0xe6d3a0, wing: 1, roof: 0xdcdedd, small: 'box', box: 0xb7bfc2, up: 0.55 },
};
const GLASS = 0x414c55, inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const mean = p => p.reduce((s, q) => s + hAt(q[0], q[1]), 0) / p.length;

export const isKelvinTower = n => !!T[n];
export function kelvinTower(b, p, k) {
  const D = T[b.n]; if (!D) return false;
  const pod = k.S.buildings.find(q => q.n === 'Village Centre'), base = mean(p), yP = pod ? mean(pod.p) + pod.h : base + 8.7, yT = base + b.h - 0.6, n = Math.max(5, Math.round((yT - yP) / 3.05)), fh = (yT - yP) / n, N = p.length;
  k.setBase(base);
  const flat = (poly, y, hex, st) => { for (const t of THREE.ShapeUtils.triangulateShape(poly.map(q => new THREE.Vector2(q[0], q[1])), [])) k.poly([t[0], t[2], t[1]].map(i => [poly[i][0], y, poly[i][1]]), hex, st, [t[0], t[2], t[1]].map(i => [poly[i][0], poly[i][1]])); };
  p.forEach((a, i) => {
    const q = p[(i + 1) % N], L = Math.hypot(q[0] - a[0], q[1] - a[1]); if (L < 0.05) return;
    const tx = (q[0] - a[0]) / L, tz = (q[1] - a[1]) / L, nx = tz, nz = -tx;      // along the face, and out of it
    const at = (u, o, y) => [a[0] + tx * u + nx * o, y, a[1] + tz * u + nz * o];
    const wall = (u0, u1, y0, y1, hex, o = 0) => { k.setLook(0.5, b.h); k.poly([at(u0, o, y0), at(u1, o, y0), at(u1, o, y1), at(u0, o, y1)], hex, 0); };
    const bar = (u0, u1, o0, o1, y0, y1, hex) => { const m = at((u0 + u1) / 2, (o0 + o1) / 2, 0); k.setLook(0.5, b.h); k.box(m[0], m[2], tx, tz, (u1 - u0) / 2, (o1 - o0) / 2, y0, y1, hex, 0); };
    const glass = (u0, u1, y0, y1, o, f) => { k.setLook(3.5, b.h); const s = i * 48, v = f * 3.3; k.poly([at(u0, o, y0), at(u1, o, y0), at(u1, o, y1), at(u0, o, y1)], GLASS, 12, [[s + u0, v + 0.25], [s + u1, v + 0.25], [s + u1, v + 3.2], [s + u0, v + 3.2]]); };
    const rail = (u0, u1, y, o) => { if (D.rail === 'glass') { k.setLook(0.5, b.h); k.poly([at(u0, o, y), at(u1, o, y), at(u1, o, y + 0.95), at(u0, o, y + 0.95)], 0xa9bfc6, 0); } else { k.setLook(0.5, b.h); k.poly([at(u0, o, y), at(u1, o, y), at(u1, o, y + 0.95), at(u0, o, y + 0.95)], 0xd4d7d6, 10, [[u0, 0], [u1, 0], [u1, 1], [u0, 1]]); } bar(u0, u1, o - 0.04, o + 0.04, y + 0.95, y + 1.02, 0xd4d7d6); };
    const mid = at(L / 2, 0.5, 0), hidden = pod && inside(pod.p, mid[0], mid[2]), edgeOnPod = !hidden && pod && inside(pod.p, at(L / 2, -0.5, 0)[0], at(L / 2, -0.5, 0)[2]);
    const free = !hidden, side = i % 3 === 1 && L < 7;
    // below the first floor of flats: the shopping centre's own wall shows, except where the tower comes down to the street
    if (!hidden && (D.base || !edgeOnPod)) {
      const o = edgeOnPod ? 0.18 : 0, lo = Math.min(hAt(a[0], a[1]), hAt(q[0], q[1])) - 1; wall(0, L, lo, yP, D.base || D.wall, o); if (edgeOnPod) bar(0, L, 0, 0.2, yP - 0.2, yP + 0.02, D.slab);
      if (D.base && L > 6) for (let u = 1.2; u + 3 < L; u += 4.2) { k.setLook(0.5, b.h); for (const y of [yP - 3, yP - 6.4]) if (y > lo + 1.4) k.poly([at(u, o + 0.05, y), at(u + 2.8, o + 0.05, y), at(u + 2.8, o + 0.05, y + 1.5), at(u, o + 0.05, y + 1.5)], 0xb6b9b8, 11, [[0, 0], [2.8, 0], [2.8, 1.5], [0, 1.5]]); }
    }
    if (L < 2.4) { wall(0, L, yP, yT + 0.6, D.wall); return; }
    if (L < 6.2) {      // a short face: plain wall with one line of windows
      wall(0, L, yP, yT + 0.6, side ? D.side : D.wall); const m = L / 2;
      for (let f = 0; f < n; f++) { const y = yP + f * fh;
        if (D.small === 'box') { bar(m - 0.85, m + 0.85, 0, 0.95, y + 0.75, y + 2.55, D.box); glass(m - 0.72, m + 0.72, y + 0.95, y + 2.35, 0.97, f); bar(m - 1, m + 1, 0, 1.15, y + 2.55, y + 2.65, 0xc7ccce); }      // grey metal box with a sunshade
        else if (D.small === 'band') { bar(0.25, L - 0.25, 0, 0.45, y + 0.02, y + 1.0, D.box); bar(0.3, L - 0.3, 0, 0.36, y + 1.0, y + fh, 0xd4d6d4); glass(0.4, L - 0.4, y + 1.05, y + fh - 0.1, 0.4, f); }
        else { bar(m - 1.05, m + 1.05, 0, 0.07, y + 0.95, y + 2.35, 0x6d6f70); glass(m - 0.95, m + 0.95, y + 1.05, y + 2.25, 0.09, f); } }
      return;
    }
    // a long face: balconies set back between blades, with a plain end wall
    const end = 0.9, bays = Math.max(1, Math.round((L - 2 * end) / 3.9)), w = (L - 2 * end) / bays, dp = 1.7, plain = bays > 3 ? (i * 7 + 2) % bays : -1;
    wall(0, end, yP, yT + 0.6, D.wall); wall(L - end, L, yP, yT + 0.6, D.wall); wall(end, L - end, yT, yT + 0.6, D.slab);
    for (let c = 0; c < bays; c++) {
      const u0 = end + c * w, u1 = u0 + w;
      if (c === plain) {      // a wall of small windows between the balconies
        wall(u0, u1, yP, yT, D.side); for (let f = 0; f < n; f++) { const y = yP + f * fh; bar(u0 + 0.7, u1 - 0.7, 0, 0.06, y + 1.05, y + 2.3, 0x6d6f70); glass(u0 + 0.8, u1 - 0.8, y + 1.12, y + 2.22, 0.08, f); } continue;
      }
      for (let f = 0; f < n; f++) {
        const y = yP + f * fh, red = D.front; k.setLook(0.5, b.h);
        glass(u0, u1 - 0.9, y + 0.05, y + 2.35, -dp, f); wall(u1 - 0.9, u1, y, y + fh, D.back, -dp); wall(u0, u1, y + 2.35, y + fh, D.back, -dp);
        k.setLook(0.5, b.h); k.poly([at(u0, -dp, y + 0.04), at(u0, 0, y + 0.04), at(u1, 0, y + 0.04), at(u1, -dp, y + 0.04)], 0xbdb7aa, 0); k.poly([at(u0, 0, y + fh - 0.22), at(u0, -dp, y + fh - 0.22), at(u1, -dp, y + fh - 0.22), at(u1, 0, y + fh - 0.22)], 0xe9e8e4, 0);      // floor and ceiling
        bar(u0, u1, -0.15, 0.12, y - 0.22, y + 0.06, D.slab);
        const solid = D.up && (c + f * (D.front === 0xb4533b ? 0 : 1)) % 3 !== 1; if (solid) { bar(u0 + 0.1, u1 - 0.1, 0, 0.1, y + 0.06, y + 0.06 + D.up * 1.1 + 0.25, red); rail(u0 + 0.1, u1 - 0.1, y + 0.1, 0.05); } else rail(u0 + 0.1, u1 - 0.1, y + 0.06, 0.05);
        if ((c * 5 + f * 3 + i) % 11 === 0) bar(u0 + 0.15, u1 - 0.15, -0.06, -0.02, y + 1.3, y + fh - 0.25, 0xe9e7e0);      // a blind pulled down
      }
    }
    for (let c = 0; c <= bays; c++) { const u = end + c * w, long = c % 2 === 0, o1 = long ? 0.5 : 0.16, lo = long && D.base && free ? hAt(...[at(u, 0, 0)[0], at(u, 0, 0)[2]]) - 0.5 : yP - 0.1; bar(u - 0.16, u + 0.16, -dp, o1, lo, yT + (long ? 0.6 : 0), long ? D.blade : D.slab); }
    if (D.wing && bays > 1) {      // thin roofs like wings, tipped up over the balconies
      for (let c = 0; c < bays; c += 2) { const u0 = end + c * w - 0.5, u1 = Math.min(L - 0.2, end + (c + 2) * w + 0.5), y0 = yT + 0.9, y1 = yT + 2.2, g = (h, d) => [at(u0, -4.5, y0 + d), at(u0, 1.9, y1 + d), at(u1, 1.9, y1 + d), at(u1, -4.5, y0 + d)]; k.setLook(0.5, b.h);
        const up = g(0, 0.2), dn = g(0, 0); k.poly(up, D.roof, 0); k.poly(dn.slice().reverse(), 0xb9bcbc, 0); for (let e = 0; e < 4; e++) { const f = (e + 1) % 4; k.poly([dn[f], dn[e], up[e], up[f]], 0xc9cccc, 0); }
        for (const u of [u0 + 0.8, u1 - 0.8]) bar(u - 0.08, u + 0.08, -0.4, -0.24, yT, yT + 1.75, 0xa9adad); }
    } else if (D.step && bays > 1) for (let c = 0; c < bays; c += 3) bar(end + c * w, end + Math.min(bays, c + 2) * w, -2.6, 0.25, yT + 0.6, yT + 1.3, D.slab);
  });
  flat(p, yT + 0.02, 0xb9bab6, 6); k.setLook(5, b.h);
  const c = p.reduce((s, q) => [s[0] + q[0] / N, s[1] + q[1] / N], [0, 0]), s = Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]); k.box(c[0], c[1], Math.cos(s), Math.sin(s), 4.2, 2.6, yT, yT + 3, D.wall, 0); k.box(c[0] + 6 * Math.cos(s), c[1] + 6 * Math.sin(s), Math.cos(s), Math.sin(s), 1.4, 1, yT, yT + 1.3, 0xa7aaab, 11);
  return true;
}
