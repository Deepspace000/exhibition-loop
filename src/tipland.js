// Buildings and sights on the southern tip: Parliament House, Old Government House, Riverstage, South Bank, the jetties and the old ship.
import { TERMINALS } from './boats.js';
import { hAt, inMap, rng, resample } from './world.js';
import { clamp, mix, area, ccw, inPoly, grow, tidy, Kit } from './tipkit.js';

const STEEL = 0xdcdfde, DARK = 0x1b2026;
const floorOf = p => { let lo = 1e9, hi = -1e9; for (const q of p) { const h = hAt(q[0], q[1]); lo = Math.min(lo, h); hi = Math.max(hi, h); } return [lo, hi]; };
const mid = p => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
const edgeGap = (p, x, z) => { let m = 1e9; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], dx = b[0] - a[0], dz = b[1] - a[1], k = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); m = Math.min(m, Math.hypot(a[0] + dx * k - x, a[1] + dz * k - z)); } return m; };

export function buildTipLand(S, own, { K, F, win, lamp, neon, fine, spin = {} }) {
  // a row of arches along every long side, in front of dark windows
  function arcade(poly, y0, h, bay, col) {
    const p = ccw(poly), n = p.length, SH = 0xa8946f;
    for (let i = 0; i < n; i++) {
      const a = p[i], b = p[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 4) continue;
      const tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L, nx = tz, nz = -tx, m = Math.max(1, Math.round((L - 1) / bay)), w = L / m, X = (u, o, y) => [a[0] + tx * u + nx * o, y, a[1] + tz * u + nz * o], sp = y0 + h * 0.6, hw = w * 0.5 - 0.42, top = y0 + h * 0.9, rad = Math.min(hw, top - sp), N = fine ? 6 : 3;
      for (let k = 0; k < m; k++) {
        const c = (k + 0.5) * w; win.quad(X(c - hw, 0.04, y0 + 0.1), X(c - hw, 0.04, sp), X(c + hw, 0.04, sp), X(c + hw, 0.04, y0 + 0.1), DARK);
        for (let q = 0; q < N; q++) {
          const A = Math.PI * q / N, B = Math.PI * (q + 1) / N, ux = c - Math.cos(A) * hw, vx = c - Math.cos(B) * hw, uy = sp + Math.sin(A) * rad, vy = sp + Math.sin(B) * rad;
          win.tri(X(c, 0.04, sp), X(ux, 0.04, uy), X(vx, 0.04, vy), DARK); F.quad(X(ux, 0.5, uy), X(ux, 0.5, top + 0.35), X(vx, 0.5, top + 0.35), X(vx, 0.5, vy), col); F.quad(X(ux, 0.04, uy), X(ux, 0.5, uy), X(vx, 0.5, vy), X(vx, 0.04, vy), SH);
        }
      }
      for (let k = 0; k <= m; k++) { const q = X(clamp(k * w, 0.4, L - 0.4), 0.28, 0); K.box(q[0], y0, q[2], 0.8, h * 0.92, 0.5, Math.atan2(-tz, tx), col); }
      for (const [y, t, o] of [[y0 + h * 0.92, h * 0.08, 0.75], [y0 - 0.05, 0.25, 0.7]]) { K.quad(X(0, o, y), X(0, o, y + t), X(L, o, y + t), X(L, o, y), col); K.quad(X(0, o, y + t), X(0, 0, y + t), X(L, 0, y + t), X(L, o, y + t), col); K.quad(X(0, 0, y), X(0, o, y), X(L, o, y), X(L, 0, y), SH); }
      if (fine) for (let u = 0.6; u < L; u += 0.55) { const q = X(u, 0.42, 0); F.box(q[0], y0 + 0.2, q[2], 0.1, 0.75, 0.1, 0, col); }
    }
  }
  const slope = (r0, r1, y0, y1, hex) => { for (let i = 0; i < r0.length; i++) { const j = (i + 1) % r0.length; K.quad([r0[i][0], y0, r0[i][1]], [r1[i][0], y1, r1[i][1]], [r1[j][0], y1, r1[j][1]], [r0[j][0], y0, r0[j][1]], hex); } };

  if (own.ph) {          // Parliament House (1868): two storeys of arches, a zinc roof with dormers, pavilions at the corners
    const p = ccw(tidy(own.ph.p, 4.2)), [lo, hi] = floorOf(p), y = mix(lo, hi, 0.7), STONE = 0xcdb488, PALE = 0xd8c196, ZINC = 0x7d8a8c, y0 = y + 13.5, y1 = y + 19.4, yaw = Math.atan2(p[1][0] - p[0][0], p[1][1] - p[0][1]), cy = Math.cos(yaw), sy = Math.sin(yaw);
    K.prism(p, lo - 2, y + 13, STONE, 0x6f7a7c); arcade(p, y + 0.5, 6.1, 3.5, STONE); arcade(p, y + 6.9, 5.4, 3.5, STONE); K.prism(grow(p, 0.9), y + 12.6, y0, PALE);
    const r0 = grow(p, 0.2), r1 = grow(p, -2.6); slope(r0, r1, y0, y1, ZINC); K.flat(r1, y1, 0x8d999a);
    for (let i = 0; i < r0.length; i++) { const a = r0[i], b = r0[(i + 1) % r0.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L, w = Math.atan2(-tz, tx); for (let u = 3.5; u < L - 3; u += 7) { const x = a[0] + tx * u, z = a[1] + tz * u; K.box(x - tz * 0.7, y0 + 0.8, z + tx * 0.7, 1.7, 2.9, 1.6, w, PALE); win.box(x + tz * 0.14, y0 + 1.2, z - tx * 0.14, 1, 1.9, 0.12, w, DARK); } }
    const pavilion = (x, z, s) => {
      K.box(x, y + 12.6, z, s, 4.6, s, yaw, STONE); K.box(x, y + 17, z, s + 1, 0.7, s + 1, yaw, PALE); const q = k => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [x + (u * cy + v * sy) * s * k / 2, z + (-u * sy + v * cy) * s * k / 2]), a = q(1.02), b = q(0.66);
      slope(a, b, y + 17.7, y + 25.6, ZINC); K.flat(b, y + 25.6, 0x9aa5a6); for (const c of b) F.box(c[0], y + 25.6, c[1], 0.14, 1.3, 0.14, 0, 0x4d5557); for (let i = 0; i < 4; i++) { const u = b[i], v = b[(i + 1) % 4]; F.tube([[u[0], y + 26.7, u[1]], [v[0], y + 26.7, v[1]]], 0.06, 4, 0x4d5557); }
      for (const [u, v] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) win.box(x + (u * cy + v * sy) * (s / 2 + 0.06), y + 13.9, z + (-u * sy + v * cy) * (s / 2 + 0.06), u ? 0.1 : 1.8, 2.4, u ? 1.8 : 0.1, yaw, DARK); F.box(x, y + 26.5, z, 0.12, 6, 0.12, 0, 0xdddddd);
    };
    const [cx, cz] = mid(p), far = p.map(q => [q, Math.hypot(q[0] - cx, q[1] - cz)]).sort((a, b) => b[1] - a[1]), done = [];
    for (const [q] of far) {
      if (done.length >= 5) break; if (done.some(d => Math.hypot(d[0] - q[0], d[1] - q[1]) < 22)) continue; let best = null;
      for (let t = 4; t < 9; t += 0.5) for (let a = 0; a < 6.28; a += 0.25) { const x = q[0] + Math.cos(a) * t, z = q[1] + Math.sin(a) * t; if (inPoly(p, x, z) && (!best || edgeGap(p, x, z) > best[2])) best = [x, z, edgeGap(p, x, z)]; }
      if (best && best[2] > 3.5) { pavilion(best[0], best[1], Math.min(9.5, best[2] * 2 + 0.6)); done.push(q); }
    }
  }
  if (own.annexe) {      // Parliamentary Annexe: a 1970s tower with deep concrete ledges
    const g = own.annexe.p, cx = -20, cz = 2322, y = hAt(cx, cz), yaw = Math.atan2(g[1][0] - g[0][0], g[1][1] - g[0][1]), c = Math.cos(yaw), s = Math.sin(yaw);
    for (let k = 0; k < 22; k++) { K.box(cx, y + 11 + k * 3.5, cz, 27, 1.5, 27, yaw, 0xcfc9bb); win.box(cx, y + 12.5 + k * 3.5, cz, 25.4, 2, 25.4, yaw, 0x20262b); }
    for (let i = -3; i <= 3; i++) for (const e of [-1, 1]) for (const f of [0, 1]) { const a = f ? i * 4.1 : e * 13.4, b = f ? e * 13.4 : i * 4.1; K.box(cx + a * c + b * s, y + 11, cz - a * s + b * c, 0.8, 78, 0.8, yaw, 0xd9d3c5); }
    K.box(cx, y + 88, cz, 27.6, 1.6, 27.6, yaw, 0xcfc9bb); K.box(cx, y + 89.6, cz, 14, 5, 14, yaw, 0xb9b3a5);
  }
  if (own.ogh) {         // Old Government House (1862): cream sandstone, arches, slate roof, chimneys
    const p = ccw(tidy(own.ogh.p, 4)), [lo, hi] = floorOf(p), y = mix(lo, hi, 0.7), STONE = 0xdcc79b, r0 = grow(p, 1), r1 = grow(p, -4);
    K.prism(p, lo - 2, y + 8.6, STONE, 0x6a7073); arcade(p, y + 0.3, 4.2, 3.2, STONE); arcade(p, y + 4.6, 3.8, 3.2, STONE); slope(r0, r1, y + 8.6, y + 11.8, 0x59636a); K.flat(r1, y + 11.8, 0x525c63);
    for (const i of [0, Math.floor(p.length / 3), Math.floor(p.length * 0.66)]) K.box(r1[i][0], y + 10, r1[i][1], 1.3, 4.6, 1.3, 0.8, STONE);
  }
  if (own.stage) {       // Riverstage: a wide white roof over the stage
    const g = own.stage.p, [cx, cz] = mid(g), y = hAt(cx, cz), yaw = Math.atan2(g[1][0] - g[0][0], g[1][1] - g[0][1]) + Math.PI / 2, c = Math.cos(yaw), s = Math.sin(yaw), P = (u, h, v) => [cx + u * c + v * s, y + h, cz - u * s + v * c], top = (u, v) => 13.5 - Math.pow(u / 19, 2) * 2.2 + v * 0.09;
    K.box(cx, y - 1, cz, 30, 2.6, 22, yaw, 0x8d8f90);
    for (let i = 0; i < 6; i++) for (let k = 0; k < 5; k++) { const a = -19 + i * 6.33, b = a + 6.33, v = -15 + k * 6.4, w = v + 6.4; K.quad(P(a, top(a, v), v), P(a, top(a, w), w), P(b, top(b, w), w), P(b, top(b, v), v), STEEL); K.quad(P(a, top(a, v) - 0.4, v), P(b, top(b, v) - 0.4, v), P(b, top(b, w) - 0.4, w), P(a, top(a, w) - 0.4, w), 0xc9cdce); }
    for (const u of [-17, 17]) for (const v of [-13, 14]) K.tube([P(u, -1, v), P(u, 12, v)], 0.45, 8, STEEL); for (const u of [-19, -6.3, 6.3, 19]) F.tube([P(u, 12, -15), P(u, 16.5, 0), P(u, 14, 17)], 0.18, 5, STEEL);
    K.box(...P(0, 1.6, -9), 26, 9, 0.6, yaw, 0x2a2d30); for (let u = -12; u <= 12; u += 4) lamp.box(...P(u, 11.4, 10), 0.8, 0.3, 0.8, yaw, 0xffffff);
  }

  if (inMap(-603, 2240)) {        // the Wheel of Brisbane: 60 m high, 42 cabins. It stands along the river beside its ticket office, over its two boarding roofs, and turns (tip.js).
    const x = -603, z = 2240.5, y = hAt(x, z) + 33, yaw = -0.748, c = Math.cos(yaw), s = Math.sin(yaw), N = 42, A = i => i / N * 6.28319;
    const P = (a, r, o) => [Math.cos(a) * r, Math.sin(a) * r, o], G = (u, h, o) => [x + u * c + o * s, y + h, z - u * s + o * c];      // P: in the wheel's own measure, from the hub; G: on the ground
    const wK = new Kit(), wF = new Kit(), wN = new Kit(), cab = new Kit();
    for (const o of [-1.3, 1.3]) { const ring = r => Array.from({ length: N + 1 }, (_, i) => P(A(i), r, o)); wK.tube(ring(28.6), 0.28, 5, STEEL); wF.tube(ring(26.6), 0.16, 4, STEEL); wN.tube(ring(28.6), 0.31, 3, 0xffffff); for (let i = 0; i < N; i++) { if (i % 2) wF.tube([P(A(i), 1, o), P(A(i), 28.6, o)], 0.07, 3, STEEL); wF.tube([P(A(i), 26.6, o), P(A(i + 0.5), 28.6, o)], 0.08, 3, STEEL); } }
    for (let i = 0; i < N; i++) wF.tube([P(A(i), 28.6, -1.3), P(A(i), 30, 0), P(A(i), 28.6, 1.3)], 0.09, 3, STEEL);      // the bracket each cabin hangs from
    wK.tube([P(0, 0, -4), P(0, 0, 4)], 1.1, 10, STEEL); cab.box(0, -2.3, 0, 1.9, 2.1, 2.1, 0, 0xffffff); cab.tube([[0, 0, 0], [0, -0.25, 0]], 0.12, 4, 0xffffff);
    for (const o of [-1, 1]) for (const u of [-1, 1]) K.tube([G(0, 0, o * 3.6), G(u * 13, -33.5, o * 5.5)], 0.7, 8, STEEL); for (const u of [-1, 1]) K.box(...G(u * 13, -33.6, 0), 3.2, 1.5, 13.5, yaw, 0xd5d8d8);
    spin.wheel = { K: wK, F: wF, neon: wN, cab, at: [x, y, z], yaw, N, R: 30 };
  }
  if (own.pagoda) {      // Nepalese Peace Pagoda
    const [cx, cz] = mid(own.pagoda.p.slice(0, 4)), y = hAt(cx, cz), yaw = 0.24, c = Math.cos(yaw), s = Math.sin(yaw), at = (u, v) => [cx + u * c + v * s, cz - u * s + v * c], sq = w => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => at(u * w / 2, v * w / 2)); K.box(cx, y - 1, cz, 10, 1.7, 10, yaw, 0xa9572e);
    for (const [h, w, r] of [[0.7, 6.4, 11], [5.3, 4.4, 8]]) { K.box(cx, y + h, cz, w, 3.6, w, yaw, 0x5a3218); for (const q of sq(w * 1.28)) K.box(q[0], y + h, q[1], 0.4, 3.4, 0.4, yaw, 0x7a4420); slope(sq(r), sq(r * 0.3), y + h + 3.2, y + h + 5.6, 0x8a4a2c); K.flat(sq(r), y + h + 3.18, 0x43260f); } K.cone(cx, y + 10.6, cz, 0.6, 0.05, 2.6, 8, 0xd9a82c);
  }
  {                      // Grand Arbour: curling steel posts covered in magenta flowers
    const r = rng(31);
    for (const rd of S.roads) if (rd.n === 'Grand Arbour') { const l = resample(rd.p, 6); for (let k = 0; k < l.length - 1; k++) {
      const a = l[k], b = l[k + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L, y = hAt(a[0], a[1]); if (!inMap(a[0], a[1], 5)) continue;
      for (const s of [-1, 1]) { const P = []; for (let t = 0; t <= 6; t++) { const f = t / 6, o = 2.5 + Math.sin(f * 2.4) * 0.9 - f * f * 3.1; P.push([a[0] - tz * o * s, y + f * 4.9, a[1] + tx * o * s]); } F.tube(P, 0.09, 4, 0x9aa3a8); }
      for (let t = 0; t < (fine ? 16 : 6); t++) { const f = r(), o = (r() - 0.5) * 4.4, w = 1.1 + r() * 1.1; F.cone(a[0] + tx * L * f - tz * o, y + 3.8 + r() * 0.8, a[1] + tz * L * f + tx * o, w * 0.6, w * 0.25, 0.35 + r() * 0.3, 6, r() < 0.5 ? 0xb01870 : r() < 0.4 ? 0xd94a9b : 0x3f7a2e); }
    } }
  }
  const near = q => { const c = [0, 1].map(i => (Math.min(...q.p.map(a => a[i])) + Math.max(...q.p.map(a => a[i]))) / 2); return !/Marina/.test(q.n || '') && TERMINALS.some(t => Math.hypot(c[0] - (t[2] - 153.027) * 98782.386, c[1] + (t[1] + 27.455) * 110750) < 45); };      // the ferry terminals are built in ferries.js
  for (const q of S.piers || []) { if (q.built) continue;        // pontoons and jetties
    if (near(q)) continue;
    const c = ccw(tidy(q.p, 0.5)), [lo] = floorOf(c), y = 0.95; if (lo > 1.2) continue; K.prism(c, -0.4, y, 0x8f938f, 0xb3aea2); let d = 0, long = 0, yaw = 0;
    for (let i = 0; i < c.length; i++) { const a = c[i], b = c[(i + 1) % c.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > long) { long = L; yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); } for (; d < L; d += 14) { const x = mix(a[0], b[0], d / L), z = mix(a[1], b[1], d / L); if (hAt(x, z) < 0.3) K.cone(x, -4, z, 0.28, 0.28, 7.2, 8, 0xe9ebe8); } d -= L; }
    if (/Ferry|Quay|South Bank|Garden/.test(q.n || '') && Math.abs(area(c)) > 80) { const [cx, cz] = mid(c); if (inPoly(c, cx, cz)) { K.box(cx, y + 3, cz, 5, 0.25, 13, yaw, 0xf2f4f4); for (const u of [-5, 5]) K.box(cx + Math.sin(yaw) * u, y, cz + Math.cos(yaw) * u, 0.25, 3, 0.25, yaw, 0x2a5f9e); } }
  }
  {                      // the old navy ship HMAS Diamantina in the dry dock of the Maritime Museum
    const a = [3, 2966], b = [-87, 2986], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (a[0] - b[0]) / L, uz = (a[1] - b[1]) / L, cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, y = Math.max(0.2, hAt(cx, cz)) + 0.2, P = (u, v) => [cx + ux * u - uz * v, cz + uz * u + ux * v], yaw = Math.atan2(ux, uz), HULL = 0x8f9aa1;
    K.prism([P(-44, -4), P(-46, 0), P(-44, 4), P(-20, 5.5), P(20, 5.2), P(36, 3), P(46, 0), P(36, -3), P(20, -5.2), P(-20, -5.5)], y - 2, y + 4.2, HULL, 0x6f5d48); const B = (u, h0, w, l, h, hex = HULL) => { const q = P(u, 0); K.box(q[0], y + h0, q[1], w, h, l, yaw, hex); };
    B(10, 4.2, 6.5, 18, 2.6); B(13, 6.8, 5, 8, 2.6); B(14, 9.4, 3.6, 4, 1.4); B(-2, 4.2, 3.2, 4, 7.5, 0xa3adb3); B(-14, 4.2, 5, 14, 2.4); B(26, 4.2, 2.6, 3, 2.2); B(-30, 4.2, 2.6, 3, 2.2); const m = P(8, 0), t = P(27, 0), e = P(33, 0); F.tube([[m[0], y + 9, m[1]], [m[0], y + 24, m[1]]], 0.18, 5, HULL); K.tube([[t[0], y + 5.6, t[1]], [e[0], y + 6.6, e[1]]], 0.14, 5, 0x555c61);
  }
}
