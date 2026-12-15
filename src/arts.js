// The arts precinct at South Bank, modelled from photographs: the Gallery of Modern Art (GOMA), the State Library, the Queensland Art Gallery,
// the Queensland Museum, the Performing Arts Centre (QPAC) and its new Glasshouse Theatre with the rippled glass.
import * as THREE from 'three';
import { hAt } from './world.js';
import { Kit, ccw, grow, inPoly, tidy, mix } from './tipkit.js';
import { settle, LITE } from './device.js';
import { extra } from './people.js';

const NAMES = { 'Gallery of Modern Art': 'goma', 'State Library of Queensland': 'slq', 'Queensland Art Gallery': 'qag', 'Queensland Museum': 'museum', 'Queensland Performing Arts Centre': 'qpac', 'Glasshouse Theatre': 'glass' };
const own = {};
export function prepArts(S) {
  for (const b of S.buildings) { const k = NAMES[b.n]; if (k) { own[k] = b; b.lm = 1; } }
  for (const b of S.buildings) if (!b.lm && !b.n && b.h <= 7 && /^(|service|house|detached|residential|hut|shed)$/.test(b.c || '') && b.p[0][0] > -1060 && b.p[0][0] < -380 && b.p[0][1] > 1640 && b.p[0][1] < 2700 && b.p[0][0] < -560 + (b.p[0][1] - 2240) * 0.5) b.c = 'roof';      // the small shelters and stages on the lawns are not cottages
  if (own.goma) for (const b of S.buildings) if (b.c === 'roof' && !b.n && b.holes?.length && inPoly(own.goma.p, b.holes[0][0][0], b.holes[0][0][1] - 8)) b.lm = 1;
}
const CON = 0xaca592, CON2 = 0x9c9584, CON3 = 0xbab3a2, DARK = 0x2a2833, DARK2 = 0x35323f, GLS = 0x22323d, GLB = 0x8fb0bd, WHT = 0xc6c8c4, MET = 0x9ba1a3, GRN = 0x3f7a35;

// walls seen from outside: a = metres to the right, y = up, b = metres out of the middle
export class Frame {
  constructor(cx, cz, nx, nz, y) { const l = Math.hypot(nx, nz); this.n = [nx / l, nz / l]; this.r = [nz / l, -nx / l]; this.c = [cx, cz]; this.y = y; this.yaw = Math.atan2(nx, nz); }
  at(a, y, b) { return [this.c[0] + this.r[0] * a + this.n[0] * b, this.y + y, this.c[1] + this.r[1] * a + this.n[1] * b]; }
  poly(q) { return q.map(([a, b]) => { const p = this.at(a, 0, b); return [p[0], p[2]]; }); }
  box(K, a0, a1, y0, y1, b0, b1, hex, top) { K.prism(this.poly([[a0, b0], [a1, b0], [a1, b1], [a0, b1]]), this.y + y0, this.y + y1, hex, top); }
  quad(K, p, q, r, s, hex) { K.quad(this.at(...p), this.at(...q), this.at(...r), this.at(...s), hex); }
}
const low = p => { let h = 1e9, m = 0; for (const q of p) { const y = hAt(q[0], q[1]); h = Math.min(h, y); m += y; } return Math.max(h, m / p.length - 1.2); };
const around = (poly, f) => { const p = ccw(poly), n = p.length; for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > 0.4) f(a, b, L, (b[0] - a[0]) / L, (b[1] - a[1]) / L, i); } };      // outside is to the right of the direction: (tz, -tx)

export function buildArts(scene, S) {
  if (!own.goma) return { update() {} };
  const K = new Kit(), G = new Kit(), P = new Kit(), W = new Kit(), signs = [], cv = document.createElement('canvas'); cv.width = cv.height = LITE ? 512 : 1024; const g = cv.getContext('2d'); if (LITE) g.scale(0.5, 0.5); g.clearRect(0, 0, 1024, 1024); let row = 0;      // K = solid, G = clear glass, P = pale glass that glows, W = walls washed with coloured light at night
  const sign = (F, a, y, b, h, text, col = '#fff', back = null, font = 'bold') => {      // one line of letters on a wall
    g.save(); g.beginPath(); g.rect(0, row * 64, 1024, 64); g.clip(); if (back) { g.fillStyle = back; g.fillRect(0, row * 64, 1024, 64); } g.fillStyle = col; let s = 50; do g.font = `${font} ${s--}px "Helvetica Neue", Arial`; while (g.measureText(text).width > 1000); const w = Math.min(1024, g.measureText(text).width + 20); g.textBaseline = 'middle'; g.fillText(text, 10, row * 64 + 34); g.restore();
    const wd = h * w / 64, q = new THREE.PlaneGeometry(wd, h), uv = q.attributes.uv; for (let i = 0; i < 4; i++) { uv.setX(i, uv.getX(i) * w / 1024); uv.setY(i, 1 - (row + 1 - uv.getY(i)) / 16); } q.rotateY(F.yaw); const p = F.at(a, y, b); q.translate(p[0], p[1], p[2]); signs.push(q); row++;
  };
  const poster = (F, a, y, b, w, h, c1, c2) => { F.box(K, a - w / 2 - 0.1, a + w / 2 + 0.1, y - 0.1, y + h + 0.1, b, b + 0.12, 0x333538); F.box(W, a - w / 2, a + w / 2, y, y + h, b + 0.1, b + 0.2, c1); F.box(W, a - w * 0.3, a + w * 0.3, y + h * 0.3, y + h * 0.62, b + 0.18, b + 0.24, c2); };
  // a wall of glass with its bars between two corners
  const glaze = (F, a0, a1, y0, y1, b, sa, sy, hex = GLS, bar = MET, kit = G) => { F.box(kit, a0, a1, y0, y1, b - 0.12, b, hex, null); const n = Math.max(1, Math.round((a1 - a0) / sa)), m = Math.max(1, Math.round((y1 - y0) / sy)); for (let i = 0; i <= n; i++) { const a = mix(a0, a1, i / n); F.box(K, a - 0.06, a + 0.06, y0, y1, b, b + 0.14, bar, null); } for (let j = 0; j <= m; j++) { const y = mix(y0, y1, j / m); F.box(K, a0, a1, y - 0.05, y + 0.05, b, b + 0.1, bar); } };
  const person = (F, a, b, i, y = 0) => { const p = F.at(a, y, b); extra.push([p[0], p[1], p[2], i * 1.7]); };

  goma: {      // ---------------------------------------------------------------- Gallery of Modern Art
    const F = new Frame(-977, 1721.5, 0.655, 0.755, low(own.goma.p) + 0.1), V = new Frame(-977, 1721.5, 0.755, -0.655, F.y), N = new Frame(-977, 1721.5, -0.655, -0.755, F.y);      // F: the side with the entrance; V: the river end; N: the side to the bridge
    F.box(K, -51, 51, -2.5, 0.15, -34, 36, 0xb9b5aa); F.box(K, -24, 49, 0.1, 20.4, -29, 25, WHT, 0xc9cccb);
    // long wall of white glass, with a ledge on brackets along it
    F.box(K, -7, 49, 0.1, 2.2, 25, 25.5, CON3); for (let j = 0; j < 6; j++) for (let i = 0; i < 14; i++) { const a = -7 + i * 4, y = 2.25 + j * 1.75; F.box(P, a + 0.05, a + 3.95, y + 0.05, y + 1.7, 25, 25.35, (i * 5 + j * 3) % 7 ? 0xc4d6da : 0xb4cad0); }
    F.box(K, -13, 50, 12.9, 14.2, 25, 29.6, CON3); for (let i = 0; i < 8; i++) F.box(K, -9 + i * 7.6, -8.4 + i * 7.6, 12.1, 12.9, 25, 29.3, CON2); for (let i = 0; i < 14; i++) for (let j = 0; j < 3; j++) F.box(P, -7 + i * 4 + 0.05, -7 + i * 4 + 3.95, 14.3 + j * 2, 16.2 + j * 2, 25, 25.35, 0xe2e4da);
    // the glass entrance
    glaze(F, -25, -7.4, 0.15, 20.3, 23, 2.2, 2.6, 0x3a5361); F.box(K, -25, -7.4, 4.7, 5.2, 23, 26.4, 0x3c3f42); sign(F, -15.5, 5.95, 26.5, 1.35, 'GALLERY OF MODERN ART'); F.box(K, -25, -7.2, 5.25, 6.65, 26.1, 26.4, 0x4a4e52); poster(F, -9.3, 6.9, 23.2, 2.6, 5.2, 0xc8202c, 0xf3efe6);
    // the dark box of the cinema, held over a glass ground floor
    F.box(G, -50, -28, 0.15, 4.6, -6, 33, GLS, null); for (let a = -50; a <= -28; a += 2.75) F.box(K, a - 0.07, a + 0.07, 0.15, 4.6, 33, 33.15, 0x2d3033); F.box(K, -53.5, -25.4, 4.6, 18.6, -12, 39, DARK, 0x55565c);
    const shingle = (Fr, a0, a1, y0, y1, b) => { for (let j = 0, y = y0; y < y1 - 0.2; j++, y += 1.15) for (let a = a0 - (j % 3) * 1.1, i = 0; a < a1; a += 3.1, i++) { const u = Math.max(a0, a), v = Math.min(a1, a + 3.05); if (v > u + 0.2) Fr.box(K, u, v, y, Math.min(y1, y + 1.1), b, b + 0.06 + ((i * 7 + j * 5) % 4) * 0.03, (i * 3 + j * 7) % 5 ? DARK2 : 0x413d4e); } };
    shingle(F, -53.5, -25.4, 4.7, 18.6, 39); const Wf = new Frame(...[F.at(-53.5, 0, 13.5)].flatMap(p => [p[0], p[2]]), -F.r[0], -F.r[1], F.y), Ef = new Frame(...[F.at(-25.4, 0, 31)].flatMap(p => [p[0], p[2]]), F.r[0], F.r[1], F.y); shingle(Wf, -25.5, 25.5, 4.7, 18.6, 0); shingle(Ef, -8, 8, 4.7, 18.6, 0); F.box(P, -40, -37.6, 8, 10.4, 39.05, 39.3, 0xa9d3da); sign(F, -45.5, 15.6, 39.35, 3.1, 'GOMA', '#f2f2ee');
    // the side to the Kurilpa Bridge: dark screens, a white-framed glass balcony, sunshades
    N.box(K, -49, 10, 3.6, 19.4, 29, 30.4, 0x2b2a30); for (let a = -48.6; a < 10; a += LITE ? 2.2 : 1.1) N.box(K, a, a + 0.28, 3.8, 19.2, 30.4, 30.75, 0x4a4650); glaze(N, 10, 24, 0.2, 19.8, 29.2, 2.8, 3.2, 0x35505c); for (let k = 0; k < 4; k++) { N.box(K, -20, -13, 6 + k * 3.2, 6.12 + k * 3.2, 30.6, 33.6, WHT); N.box(P, -20, -13, 6.1 + k * 3.2, 7.1 + k * 3.2, 33.4, 33.5, GLB); } N.box(K, -49, 24, 0.1, 3.6, 29, 29.6, CON);
    // the river end: tall foyer glass and the balcony room
    glaze(V, -26, 28, 0.2, 20, 49, 3, 3.4, 0x3b5664); V.box(K, -12, 14, 5.4, 6.2, 49, 59, WHT); glaze(V, -11.5, 13.5, 6.2, 10.6, 58.4, 2.5, 2.2, 0x4b6a76); V.box(K, -12.5, 14.5, 10.6, 11.2, 49, 60, WHT); for (const a of [-11, 1, 13]) V.box(K, a - 0.3, a + 0.3, -2, 5.4, 57, 57.6, CON);
    // the great flat roof: thin at the edge, reaching far out on every side
    { const IN = [[-51, -31], [50, -31], [50, 27], [-51, 37]], OUT = [[-57, -42], [64, -44], [66, 41], [-58, 45]]; const ring = (A, ya, B, yb, hex) => { for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; F.quad(K, [A[i][0], ya, A[i][1]], [A[j][0], ya, A[j][1]], [B[j][0], yb, B[j][1]], [B[i][0], yb, B[i][1]], hex); } };
      ring(IN, 20.3, OUT, 22.3, 0xb6b9ba); ring(OUT, 22.3, OUT, 22.75, 0xdfe1e0); ring(OUT, 22.75, IN.map(q => [q[0] * 0.8, q[1] * 0.8]), 24.6, 0xa4a9ab); K.flat(F.poly(IN.map(q => [q[0] * 0.8, q[1] * 0.8])), F.y + 24.6, 0x9da2a4); F.box(K, -30, 30, 24.5, 26.2, -14, 8, 0x8d9294); for (const b of [-20, 0, 20]) V.box(K, b - 0.22, b + 0.22, -1, 21.6, 57.6, 58, MET); for (const a of [-5, 18, 41]) F.box(K, a - 0.2, a + 0.2, 0, 21.4, 35.6, 36, MET); }
    for (let i = 0; i < 9; i++) person(F, -24 + i * 2.7, 30 + (i * 37 % 11), i, 0.15); for (const [a, b] of [[-20, 45], [-10, 47], [4, 40], [14, 41], [26, 40]]) F.box(K, a - 2.2, a + 2.2, 0, 0.55, b - 0.5, b + 0.5, 0xc9c5ba);
  }
  library: if (own.slq) {      // ---------------------------------------------------------------- State Library of Queensland
    const p = tidy(ccw(own.slq.p), 2), y = low(p) + 0.1, SEA = [0x9cc7b8, 0x86b5a8, 0xb7d8ca, 0xd7e6dd, 0x78a69c, 0xc6ddd2], BASE = 0x8fa391; K.prism(p, y - 2, y + 4.6, BASE, 0x969a8e); K.prism(grow(p, -4), y + 4.6, y + 8.6, 0x5a6b66, 0xa9b0a8); G.prism(grow(p, -3.9), y + 4.8, y + 8.4, GLS, null);
    around(grow(p, -0.8), (a, b, L, tx, tz) => { for (let d = 3; d < L; d += 7.5) K.box(a[0] + tx * d, y + 4.6, a[1] + tz * d, 0.7, 4.2, 0.7, Math.atan2(tx, tz), BASE); }); K.prism(p, y + 8.6, y + 9.7, 0xb4bdb2); K.prism(grow(p, -0.9), y + 9.7, y + 20.4, 0x93aea5, 0x979d97); G.prism(grow(p, -0.75), y + 10.2, y + 19.6, 0x46636a, null);
    let n = 0; around(p, (a, b, L, tx, tz) => { for (let d = 0.5; d < L - 0.3; d += LITE ? 2.1 : 1.05, n++) { const h = [8.6, 10.2, 7.2, 10.9, 9.4][(n * 7 + (n >> 3)) % 5], x = a[0] + tx * d, z = a[1] + tz * d; P.box(x, y + 9.7 + ((n * 5) % 3) * 0.5, z, 0.12, h, LITE ? 1.6 : 0.8, Math.atan2(tx, tz) + 0.16, SEA[(n * 11 + (n >> 2)) % 6]); } });
    K.prism(grow(p, 0.5), y + 20.2, y + 20.8, 0xbcc2bd); const F = new Frame(-872, 1790, 0.85, -0.52, y); F.box(K, -14, 14, 20.8, 25.6, -12, 12, 0xc2c6c1, 0xa2a8a3); F.box(G, -8, 8, 21.6, 24.8, 11.9, 12.1, GLS); sign(F, 0, 25.0, 12.2, 0.9, 'STATE LIBRARY OF QUEENSLAND', '#2c4a44'); sign(new Frame(-826, 1801, 0.85, -0.52, y), 0, 9.2, 2.2, 1.1, 'State Library of Queensland', '#37534c');
  }
  // the older buildings of the Cultural Centre: layers of pale concrete with planter boxes, and deep shadows between them
  const layers = (poly, y, floors, fh, step, o = {}) => {
    let p = tidy(ccw(poly), 1.5); K.prism(p, y - 3, y + 0.5, CON2, 0x908b7e); for (let f = 0; f < floors; f++) {
      const y0 = y + f * fh, q = f >= floors - (o.top || 0) ? grow(poly, -step) : p; K.prism(grow(q, -2.6), y0, y0 + fh, f % 2 ? CON2 : CON, null); G.prism(grow(q, -2.45), y0 + 0.4, y0 + fh - 1.9, GLS, null); around(grow(q, -2.3), (a, b, L, tx, tz) => { for (let d = 2; d < L; d += 4.4) K.box(a[0] + tx * d, y0, a[1] + tz * d, 0.5, fh - 1.6, 0.6, Math.atan2(tx, tz), CON); });
      K.prism(q, y0 + fh - 1.9, y0 + fh, f % 2 ? CON3 : CON, 0x9a9587); around(grow(q, -0.9), (a, b, L, tx, tz, i) => { if (L < 8) return; for (let d = 1.5; d < L - 2; d += 2.1) if ((Math.round(d * 3) + i + f) % 4) K.box(a[0] + tx * d, y0 + fh, a[1] + tz * d, 0.9, 0.45 + (Math.round(d * 7) % 3) * 0.2, 1.9, Math.atan2(tx, tz), [GRN, 0x4d8a3f, 0x5f8f3d][(i + Math.round(d)) % 3]); });
    }
    return y + floors * fh;
  };
  if (own.qag) {      // ---------------------------------------------------------------- Queensland Art Gallery
    const y = low(own.qag.p) + 0.1, top = layers(own.qag.p, y, 3, 4.9, 9, { top: 1 }), F = new Frame(-830, 1948, 0.85, -0.52, y); for (let i = 0; i < 6; i++) { F.box(K, -38 + i * 13, -30 + i * 13, top - 15 + 14.6, top - y + 2.6, -22, 4, CON3, 0x8e8a7f); F.quad(P, [-38 + i * 13, top - y + 2.7, 4], [-30 + i * 13, top - y + 2.7, 4], [-30 + i * 13, top - y + 2.7, -22], [-38 + i * 13, top - y + 2.7, -22], 0x9fb7bf); }
    const f = own.qag.p.reduce((b, q) => Math.max(b, (q[0] + 830) * F.n[0] + (q[1] - 1948) * F.n[1]), -99); sign(F, -6, 3.95, f + 0.4, 1.6, 'QUEENSLAND ART GALLERY', '#26251f'); F.box(K, -22, 10, 0, 0.25, f, f + 9, 0x9d988b); for (let s = 0; s < 4; s++) F.box(K, -24 - s * 0.6, 12 + s * 0.6, -0.9, 0.2 - s * 0.2, f + 8, f + 9 + s * 0.5, 0xa59f91);
    for (let i = 0; i < 7; i++) { const a = -34 + i * 11; F.box(K, a - 0.08, a + 0.08, 0, 8.4, f + 12, f + 12.16, 0x1c1d1f); F.box(W, a + 0.12, a + 1.5, 3.2, 8, f + 12.02, f + 12.12, [0xc2185b, 0x00838f, 0xf9a825, 0x5e35b1][i % 4]); }
  }
  if (own.museum) { const y = low(own.museum.p) + 0.1, top = layers(own.museum.p, y, 4, 4.9, 7, { top: 1 }), F = new Frame(-887, 1980, -0.85, 0.52, y); F.box(K, -26, 26, top - y, top - y + 3.4, -10, 8, CON2, 0x8e8a7f); const f = own.museum.p.reduce((b, q) => Math.max(b, (q[0] + 887) * F.n[0] + (q[1] - 1980) * F.n[1]), -99); sign(new Frame(-846, 2034.6, 0.12, 0.99, y), 0, 8.8, 1.4, 1.3, 'QUEENSLAND MUSEUM', '#33322d'); sign(F, 10, 8.8, f + 0.15, 1.5, 'Queensland Museum', '#33322d'); }
  if (own.qpac) {      // ---------------------------------------------------------------- Queensland Performing Arts Centre
    const p = own.qpac.p, y = low(p) + 0.1, q = tidy(ccw(p), 3); K.prism(q, y - 3, y + 0.4, CON2, 0x908b7e);
    K.prism(grow(q, -3.2), y, y + 5.4, CON2, null); G.prism(grow(q, -3), y + 0.3, y + 4.8, 0x4a4234, null); around(grow(q, -1.2), (a, b, L, tx, tz) => { for (let d = 2; d < L; d += 5.6) K.box(a[0] + tx * d, y, a[1] + tz * d, 0.9, 5.4, 0.9, Math.atan2(tx, tz), CON3); });
    W.prism(q, y + 5.2, y + 9.6, CON3, 0x9a9587); W.prism(grow(q, -4.5), y + 9.6, y + 14.6, CON, 0x948f82); W.prism(grow(q, -10), y + 14.6, y + 18.4, CON3, 0x908b7e); around(grow(q, -1), (a, b, L, tx, tz, i) => { if (L > 9) for (let d = 2; d < L - 2; d += 2.2) K.box(a[0] + tx * d, y + 9.6, a[1] + tz * d, 0.8, 0.5 + (Math.round(d * 5) % 3) * 0.15, 1.9, Math.atan2(tx, tz), [GRN, 0x4d8a3f][(i + Math.round(d)) % 2]); });
    const F = new Frame(-734, 2170, 0.85, -0.52, y), f = 0, pos = (a, b) => { const c = F.at(a, 0, b); return inPoly(p, c[0], c[2]); };      // facing the river
    // two stage towers and the halls
    F.box(W, -46, -16, 18, 31, -24, 6, CON3, 0x8f8a7d); F.box(W, 8, 40, 18, 28, -26, 8, CON, 0x8f8a7d); F.box(W, -14, 6, 18, 22.5, -20, 12, CON2, 0x8f8a7d); for (const [a0, a1, b1, t] of [[-46, -16, 6, 31], [8, 40, 8, 28]]) for (let a = a0 + 1; a < a1; a += 2.4) F.box(W, a, a + 0.9, 18.6, t - 0.8, b1, b1 + 0.5, CON3); F.box(K, -40, -22, 31, 32.6, -18, 0, 0xa9a598); F.box(K, 14, 34, 28, 29.4, -18, -2, 0xa9a598);
    const edge = a => { for (let b = 70; b > 0; b -= 0.5) if (pos(a, b)) return b; return 0; };
    { const e = Math.max(...[-10, 0, 10, 20].map(edge)); for (let s = 0; s < 3; s++) { const a0 = -12 + s * 12, hh = [13, 16, 12][s], b = edge(a0 + 6) - 0.5; F.box(K, a0 - 0.6, a0 + 12.6, 0, hh + 1.6, b - 7, b - 0.3, CON3, 0x9a9587); F.box(G, a0 + 0.4, a0 + 11.6, 0.4, hh, b - 0.4, b, 0x55462f, null); for (let a = a0 + 0.9; a < a0 + 11.6; a += 1.15) F.box(K, a - 0.14, a + 0.14, 0.4, hh, b, b + 0.9, CON3); } sign(F, 5, 7.1, e + 0.9, 1.7, 'QUEENSLAND PERFORMING ARTS CENTRE', '#2d2c28'); F.box(K, -14, 26, 6.1, 8.1, e - 1, e + 0.6, CON3);
      for (const [a, c, d] of [[-34, 0x7b1fa2, 0xffd54f], [-28, 0xc62828, 0xfff3e0], [34, 0x00695c, 0xffe082], [40, 0xef6c00, 0x1a237e]]) poster(F, a, 6, edge(a) + 0.1, 4, 7.5, c, d); for (let i = 0; i < 14; i++) person(F, -10 + i * 2.4, e + 3 + (i * 31 % 9), i, hAt(F.at(-10 + i * 2.4, 0, e + 5)[0], F.at(-10 + i * 2.4, 0, e + 5)[2]) - y); }
    {      // the front to Melbourne Street: The Bistro on the river side and The Cafe on the Grey Street side, each with tables outside; planted concrete ledges and square columns along the wall; the footbridge comes in between them
      const M = new Frame(-775.5, 2118.5, -0.521, -0.853, y), gy = (a, b) => { const c = M.at(a, 0, b); return hAt(c[0], c[2]) - y; }, ORA = 0xe07a2a, PLT = [GRN, 0x4d8a3f, 0x5f8f3d];
      sign(M, -27, 7.4, 0.3, 1.9, 'QPAC', '#2d2c28'); sign(M, -24, 4.95, 1.72, 0.5, 'THE BISTRO', '#2d2c28'); sign(M, 24, 4.95, 1.72, 0.5, 'THE CAFE', '#2d2c28');
      for (const [a0, a1] of [[-44, -6.5], [6.5, 44]]) {      // the ledge over the ground floor, plants on it and hanging from it, on square columns
        M.box(K, a0, a1, 4.6, 5.3, -0.4, 1.6, CON3, 0x9a9587); for (let a = a0 + 0.4, i = 0; a < a1 - 1.4; a += 1.9, i++) { if (i % 5 !== 4) M.box(K, a, a + 1.7, 5.3, 5.62 + (i * 7 % 3) * 0.14, 0.5, 1.45, PLT[i % 3]); if (i % 3 !== 1) M.box(K, a + 0.2, a + 1.5, 4.0 - (i * 5 % 3) * 0.35, 4.62, 1.6, 1.78, PLT[(i + 1) % 3]); }
        for (let a = a0 + 2.6; a < a1 - 1; a += 5.6) M.box(K, a - 0.45, a + 0.45, gy(a, 1.2) - 0.3, 4.6, 0.75, 1.65, CON3); M.box(G, a0 + 0.5, a1 - 0.5, 0.4, 4.3, -3.25, -3.1, 0x6b5632, null);
      }
      const table = (a, b, t, hex) => { M.box(K, a - 0.07, a + 0.07, t, t + 0.72, b - 0.07, b + 0.07, 0x2f3033); M.box(K, a - 0.42, a + 0.42, t + 0.72, t + 0.77, b - 0.42, b + 0.42, 0x4a4844, 0x57544f); for (const [da, db] of [[-0.78, 0], [0.78, 0], [0, -0.78], [0, 0.78]]) { M.box(K, a + da - 0.2, a + da + 0.2, t + 0.38, t + 0.45, b + db - 0.2, b + db + 0.2, hex); M.box(K, a + da * 1.26 - (da ? 0.03 : 0.2), a + da * 1.26 + (da ? 0.03 : 0.2), t + 0.1, t + 0.86, b + db * 1.26 - (db ? 0.03 : 0.2), b + db * 1.26 + (db ? 0.03 : 0.2), hex); } };
      const deck = (a0, a1, b0, b1) => {      // a paved terrace with planter walls on three sides and two ways in
        const t = Math.max(gy(a0, b0), gy(a1, b0), gy(a0, b1), gy(a1, b1), gy((a0 + a1) / 2, (b0 + b1) / 2)) + 0.25, m = (a0 + a1) / 2; M.box(K, a0, a1, t - 3, t, b0, b1, 0xb5b0a3, 0xc4bfb2);
        for (const [u0, u1, v0, v1] of [[a0, m - 1.6, b1 - 0.6, b1], [m + 1.6, a1, b1 - 0.6, b1], [a0, a0 + 0.6, b0 + 2, b1], [a1 - 0.6, a1, b0 + 2, b1]]) { M.box(K, u0, u1, t, t + 0.55, v0, v1, CON3); M.box(K, u0 + 0.1, u1 - 0.1, t + 0.55, t + 0.85, v0 + 0.1, v1 - 0.1, PLT[Math.abs(Math.round(u0 + v0)) % 3]); }
        return t;
      };
      { const t = deck(-41, -8, 4.6, 13.4);      // The Bistro: cream shade sails over tables with orange chairs
        for (let i = 0; i < 4; i++) { const a0 = -40 + i * 8, a1 = a0 + 7.2, c = [[a0, 5.6, 3.7], [a1, 5.6, 2.7], [a1, 12.4, 3.7], [a0, 12.4, 2.7]]; for (const [a, b, h] of c) M.box(K, a - 0.06, a + 0.06, t, t + h, b - 0.06, b + 0.06, 0xd9d6cc); const q = c.map(([a, b, h]) => [a, t + h, b]); M.quad(K, q[0], q[1], q[2], q[3], 0xefe6cf); M.quad(K, q[3], q[2], q[1], q[0], 0xe2d8bf);
          for (const [a, b] of [[a0 + 1.9, 7.4], [a0 + 5.3, 7.4], [a0 + 1.9, 10.6], [a0 + 5.3, 10.6]]) table(a, b, t, ORA); }
        for (let i = 0; i < 9; i++) person(M, -39 + i * 3.6, 6.2 + (i * 29 % 6), i + 4, t); }
      { const t = deck(9, 40, 4.6, 11.4);      // The Cafe: white umbrellas
        for (let i = 0; i < 7; i++) { const a = 11.6 + i * 4.3, b = 6.9 + (i % 2) * 2.4, c = M.at(a, t, b); table(a, b, t, i % 2 ? 0xd9d6cc : ORA); K.box(c[0], c[1], c[2], 0.07, 2.5, 0.07, 0, 0xd9d6cc); K.cone(c[0], c[1] + 2.05, c[2], 1.55, 0.06, 0.6, 8, 0xf4f4f0); }
        for (let i = 0; i < 7; i++) person(M, 10.5 + i * 4.2, 5.6 + (i * 17 % 5), i + 11, t); }
    }
  }
  if (own.glass) {      // ---------------------------------------------------------------- Glasshouse Theatre: rippled glass in curved steps over a recessed ground floor
    const p = tidy(ccw(own.glass.p), 4), y = low(p) + 0.1; K.prism(p, y - 3, y + 0.2, 0xb3b1ab); K.prism(grow(p, -4.5), y, y + 6, 0x4a4d50, null); G.prism(grow(p, -4.3), y + 0.2, y + 5.6, 0x57492f, null); K.prism(grow(p, -0.6), y + 5.7, y + 6.3, 0xd9dcdc, 0xd9dcdc);
    const pts = []; around(p, (a, b, L, tx, tz) => { const n = Math.round(L / (LITE ? 0.9 : 0.45)); for (let i = 0; i < n; i++) pts.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, tz, -tx]); }); const N = pts.length, sm = pts.map((q, i) => { let x = 0, z = 0, u = 0, v = 0, m = LITE ? 5 : 10; for (let k = -m; k <= m; k++) { const e = pts[(i + k + N) % N]; x += e[0]; z += e[1]; u += e[2]; v += e[3]; } const w = 2 * m + 1, l = Math.hypot(u, v) || 1; return [x / w, z / w, u / l, v / l]; });
    const tier = (y0, y1, off, amp) => { const R = sm.map((q, i) => { const s = Math.sin(i / N * Math.PI * 2 * 74), o = off + amp * s; return [q[0] + q[2] * o, q[1] + q[3] * o, s]; }); for (let i = 0; i < N; i++) { const a = R[i], b = R[(i + 1) % N], lit = a[2] > 0.5 ? 0x9cc4d6 : a[2] > -0.2 ? 0x6f9fb8 : 0x44728d; P.quad([a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [b[0], y0, b[1]], lit); } const o = sm.map(q => [q[0] + q[2] * (off + amp + 0.15), q[1] + q[3] * (off + amp + 0.15)]).filter((q, i) => i % 6 === 0); K.prism(o, y1 - 0.02, y1 + 0.35, 0xbcc4c6, 0xbfc5c7); K.prism(o, y0 - 0.3, y0, 0xbcc4c6, 0xbfc5c7); };
    tier(y + 6.6, y + 15, 0, 0.42); tier(y + 15.4, y + 23, -1.6, 0.38); const q = grow(p, -9); K.prism(q, y + 23, y + 31, 0xb6bcc0, 0xa5abaf); const c = p.reduce((s, v) => [s[0] + v[0] / p.length, s[1] + v[1] / p.length], [0, 0]), F = new Frame(c[0], c[1], -0.85, 0.52, y); let e = 60; while (e > 0 && !inPoly(p, F.at(0, 0, e)[0], F.at(0, 0, e)[2])) e -= 0.5; sign(F, 0, 6.05, e - 0.2, 1.0, 'GLASSHOUSE THEATRE', '#22313a'); for (let i = 0; i < 8; i++) person(F, -14 + i * 3.6, e + 1.5 + i % 3, i + 2, 0.1);
  }
  {      // ---------------------------------------------------------------- Streets Beach: the sand around the lagoon, with umbrellas, towels and swimmers
    const a = S.areas.find(q => q.k === 'pool' && inPoly(q.p, -400, 2545) || q.k === 'pool' && q.p.length > 50 && q.p[0][0] < -290 && q.p[0][0] > -440 && q.p[0][1] > 2480 && q.p[0][1] < 2650);
    if (a) { const p = tidy(ccw(a.p), 2.5), o = grow(p, 8), o2 = grow(p, -3.2), n = p.length, SAND = 0xd9c08c, on = p.map((q, i) => (q[0] + 367) * -0.86 + (q[1] - 2567) * 0.5 > -4), Y = q => hAt(q[0], q[1]); let k = 0;
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (!on[i] || !on[j]) continue; const L = Math.hypot(p[j][0] - p[i][0], p[j][1] - p[i][1]), m = Math.max(1, Math.round(L / 3)); for (let t = 0; t < m; t++) { const at = (A, f) => [mix(A[i][0], A[j][0], f), mix(A[i][1], A[j][1], f)], f0 = t / m, f1 = (t + 1) / m, q = (A, f, h) => { const c = at(A, f); return [c[0], Math.max(h === null ? Y(c) + 0.16 : h, h ?? -9), c[1]]; }; const w = a.wy; K.quad(q(p, f0, w + 0.05), q(o, f0, null), q(o, f1, null), q(p, f1, w + 0.05), SAND); K.quad(q(o2, f0, w - 0.1), q(p, f0, w + 0.05), q(p, f1, w + 0.05), q(o2, f1, w - 0.1), 0xc4ab78);
          k++; const c = at(p, f0), d = at(o, f0), u = [mix(c[0], d[0], 0.6), mix(c[1], d[1], 0.6)], y = mix(w, Y(d) + 0.16, 0.6); if (k % 3 === 0) { K.tube([[u[0], y, u[1]], [u[0], y + 2.3, u[1]]], 0.04, 5, 0xe8e8e8); K.cone(u[0], y + 1.95, u[1], 1.35, 0.05, 0.5, 8, [0xe53935, 0xfdd835, 0x1e88e5, 0xfb8c00, 0x43a047][k / 3 % 5 | 0]); } else if (k % 3 === 1) { K.box(u[0], y + 0.02, u[1], 0.8, 0.05, 1.8, k, [0x1565c0, 0xef5350, 0x26a69a, 0xffca28][k % 4]); K.box(u[0], y + 0.07, u[1], 0.36, 0.2, 1.5, k, 0xc99873); } } }
      for (let i = 0; i < 26; i++) { const x = -367 + Math.sin(i * 2.4) * 52, z = 2567 + Math.cos(i * 3.7) * 62; if (inPoly(grow(p, -5), x, z)) { K.box(x, a.wy - 0.1, z, 0.42, 0.35, 0.24, i, [0x1e88e5, 0xe53935, 0xc99873, 0x2b2b2b][i % 4]); K.box(x, a.wy + 0.27, z, 0.22, 0.26, 0.22, i, [0x4a3526, 0xd9b36c, 0x1f1a17][i % 3]); } } }
  }
  const std = o => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide, ...o }), glow = m => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb * vColor.rgb * 2.2;'); }; return m; }, mg = std({ roughness: 0.1, metalness: 0.25, emissive: 0xffc980, emissiveIntensity: 0 }), mp = glow(std({ roughness: 0.16, metalness: 0.1, emissive: 0x9fd8e8, emissiveIntensity: 0 })), mw = glow(std({ emissive: 0x2ec4a0, emissiveIntensity: 0 }));
  const out = [K.mesh(std({}), 'arts precinct'), G.mesh(mg, 'arts glass', false), P.mesh(mp, 'arts pale glass'), W.mesh(mw, 'arts walls')]; for (const m of out) { m.userData.reflect = true; scene.add(m); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; settle(t); const ms = new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.4, color: 0xd0d0d0 }); for (const q of signs) scene.add(new THREE.Mesh(q, ms));
  const wash = [new THREE.Color(0x2ec4a0), new THREE.Color(0x7a5cff), new THREE.Color(0xff5c8a), new THREE.Color(0x3aa0ff)]; let tm = 0;
  return { update(dt, night) { tm += dt; mg.emissiveIntensity = 0.75 * night; mp.emissiveIntensity = 0.34 * night; mw.emissiveIntensity = 0.16 * night; if (night > 0) { const i = Math.floor(tm / 20) % 4; mw.emissive.copy(wash[i]).lerp(wash[(i + 1) % 4], Math.max(0, tm / 20 % 1 * 4 - 3)); } } };
}
