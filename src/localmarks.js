// Places along the Doomben line built one by one, laid out from the State's aerial photographs:
// Holy Cross Laundry, Hendra State School, Clayfield College with Turrawan, Albion Park Paceway, Allan Border Field and the Crosby Park rugby grounds, Oriel Park,
// and the block beside Albion station where the flour mill stood until it burned down in 2013.
import * as THREE from 'three';
import { hAt, resample, nightGlow } from './world.js';
import { Kit } from './tipkit.js';
import { LITE } from './device.js';
import { need, roadsOf, areasOf } from './need.js';

const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const MARK = [['laundry', 1418, -3550], ['hendraA', 4655, -3707], ['hendraB', 4656, -3687], ['hendraC', 4687, -3684], ['college', 2487, -3862], ['collegeS', 2477, -3816], ['turrawan', 2575, -3755], ['judge', 1954, -1751], ['swim', 2579, -3911]];
const STAND = [[1865.8, -1773], [1924.3, -1756.8], [1917.2, -1731.5], [1858.7, -1747.7]];
const LAWN = [      // open ground without trees
  [[4600, -3746], [4644, -3742], [4644, -3700], [4612, -3690], [4602, -3712]], [[2537, -3888], [2600, -3888], [2618, -3862], [2590, -3818], [2530, -3826]],
  [[2986, -2812], [3042, -2812], [3046, -2786], [2982, -2784]], [[2996, -2868], [3022, -2868], [3022, -2842], [2996, -2842]], [[4678, -3713], [4694, -3713], [4694, -3699], [4678, -3699]], [[4640, -3746], [4652, -3746], [4652, -3731], [4640, -3731]],
  [[2552, -3932], [2586, -3930], [2587, -3904], [2553, -3906]], [[2588, -3938], [2638, -3934], [2634, -3897], [2584, -3900]], [[2580, -3900], [2600, -3899], [2597, -3864], [2578, -3866]],
  [[3028, -2880], [3046, -2880], [3046, -2862], [3028, -2862]], [[2512, -3897], [2532, -3897], [2532, -3878], [2512, -3878]]];
export function prepMarks(S) {
  if (!S.lines?.length) return;
  const mid = (p, i) => p.reduce((s, v) => s + v[i], 0) / p.length;
  for (const [n, x, z] of MARK) {
    let b = null, d = 14;
    for (const q of S.buildings) { if (Math.abs(q.p[0][0] - x) > 60 || Math.abs(q.p[0][1] - z) > 60) continue; if (inside(q.p, x, z)) { b = q; break; } const e = Math.hypot(mid(q.p, 0) - x, mid(q.p, 1) - z); if (e < d) { d = e; b = q; } }
    if (b) { b.mk = n; b.n = ''; b.c = 'school'; }
  }
  // Nundah and Toombul, and the memorial at the airport: walls and roofs as they are
  const SEEN = { 'Toombul Shire Hall': { bm: 'brick', wc: '#9a4a36', rs: 'gabled', rc: '#8f959a', h: 7.5 }, 'Royal English Hotel': { wc: '#f0ede2', h: 8 }, 'Prince of Wales Hotel': { wc: '#efe6cc', h: 8, rs: 'hipped', rc: '#8a3a2a' }, 'Main Building and Administration': { bm: 'brick', wc: '#b0653f', rs: 'hipped', rm: 'roof_tiles', rc: '#9c4a30', h: 10 }, 'Nundah-Northgate Memorial Hall': { wc: '#e8e0c8', rs: 'gabled', rc: '#8f959a' }, 'convent': { bm: 'brick', wc: '#9a4a36', rs: 'hipped', rm: 'roof_tiles', rc: '#8a4632', h: 9.5 }, 'Nundah Library': { bm: 'brick', wc: '#b98a62', rs: 'flat' }, 'Sir Charles Kingsford Smith Memorial': { c: 'commercial', bm: 'glass', h: 9 }, 'Brisbane Aviation Rescue Fire Fighting Station': { c: 'industrial', wc: '#b5382c' } };
  for (const b of S.buildings) if (SEEN[b.n] && !b.mk) Object.assign(b, SEEN[b.n]);
  for (const b of S.buildings) if (b.c === 'school' && !b.mk && inside(b.p, 4667, -3728)) { b.c = 'roof'; b.h = 3.2; }
  S.buildings.push({ h: 13, s: 'o', c: 'grandstand', p: STAND, sub: 'albion', mk: 'pace' });
  for (const a of areasOf(S)) if (/Albion Park Raceway/.test(a.n || '') || a.k === 'construction' && inside(a.p, 1385, -2850)) { if (a.k === 'construction') a.mill = 1; a.k = 'dry'; }
  for (const a of S.areas) if (a.k === 'pitch' && !a.n) { const x = mid(a.p, 0), z = mid(a.p, 1); if (x > 1770 && x < 2120 && z > -2015 && z < -1780) a.k = 'dry'; }      // the ground inside the paceway
  for (const b of S.buildings) if (inside(b.p, 2614, -3891)) { b.c = 'roof'; b.h = 3.2; } else if (!b.mk && Math.hypot(mid(b.p, 0) - 2548, mid(b.p, 1) + 3907) < 4) { b.c = 'school'; b.h = 3.8; } else if (!b.mk && inside(b.p, 2513, -3916)) { b.c = 'school'; b.h = 6.8; }
  for (const r of roadsOf(S)) if (r.k === 'track' && mid(r.p, 0) > 1780 && mid(r.p, 0) < 2110 && mid(r.p, 1) > -2003 && mid(r.p, 1) < -1790) { r.w = 0.3; r.sand = 1; need(S, 'roads', r); }      // the tracks inside the paceway are drawn below
  for (const p of LAWN) S.areas.push({ k: 'grass', n: 'Open ground', p });
  for (const [x, z, k] of [[4595, -3735, 1], [4592, -3717, 1.1], [4591, -3690, 0.8], [4628, -3684, 1.15], [4690, -3722, 1.3], [4684, -3738, 1.1], [4666, -3746, 0.8], [3072, -2870, 0.9], [3074, -2848, 1], [3073, -2822, 0.9], [3070, -2800, 0.9], [3022, -2832, 1.1], [2996, -2900, 1.1], [3012, -2890, 1]]) S.trees.push([x, z, 'fig', k]);
}

// ---------------------------------------------------------------- buildings, drawn with the tools of buildings.js
export function drawMark(b, k) {
  const CREAM = 0xe2d3ae, TILE = 0xa8573a, WHITE = 0xf2f0e8, GREY = 0xaeb4b8, GLASS = 0x22303c;
  const wing = (A, B, w) => {      // a block from A to B (the middle of each end), w wide: s runs from A to B, d across
    const L = Math.hypot(B[0] - A[0], B[1] - A[1]), u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], n = [-u[1], u[0]], at = (s, d, y) => [A[0] + u[0] * s + n[0] * d, y, A[1] + u[1] * s + n[1] * d];
    const R = (s0, s1, d0, d1) => [at(s0, d0), at(s1, d0), at(s1, d1), at(s0, d1)].map(q => [q[0], q[2]]), c = A[0] * u[0] + A[1] * u[1], e = A[0] * n[0] + A[1] * n[1];
    let lo = 1e9, hi = -1e9; for (const q of R(0, L, -w / 2, w / 2)) { const h = hAt(q[0], q[1]); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    const o = { L, w, at, R, lo, hi, y: (lo + hi) / 2, obb: (s0, s1, d0, d1) => ({ ax: u[0], az: u[1], bx: n[0], bz: n[1], a0: c + s0, a1: c + s1, b0: e + d0, b1: e + d1 }) };
    o.quad = (a, q, r, t, hex, st = 0, uv = null) => k.poly([at(...a), at(...q), at(...r), at(...t)], hex, st, uv);
    o.block = (s0, s1, d0, d1, y0, y1, hex, st = 0, top = true) => { const q = at((s0 + s1) / 2, (d0 + d1) / 2); k.box(q[0], q[2], u[0], u[1], (s1 - s0) / 2, (d1 - d0) / 2, y0, y1, hex, st, top); };
    o.win = (s, d, out, y, ww, h, trim = WHITE, glass = GLASS) => {
      const e = d + out * 0.05, f = d + out * 0.09; o.quad([s - ww / 2 - 0.1, e, y - 0.1], [s + ww / 2 + 0.1, e, y - 0.1], [s + ww / 2 + 0.1, e, y + h + 0.1], [s - ww / 2 - 0.1, e, y + h + 0.1], trim);
      for (const [a, q] of [[0, 0.48], [0.52, 1]]) for (const [g, j] of [[0, 0.47], [0.53, 1]]) o.quad([s - ww / 2 + ww * a, f, y + h * g], [s - ww / 2 + ww * q, f, y + h * g], [s - ww / 2 + ww * q, f, y + h * j], [s - ww / 2 + ww * a, f, y + h * j], glass);
    };
    return o;
  };
  const look = (v, H, y) => { k.setBase(y); k.setLook(v * 10 + 3.5, Math.floor(H * 10) * 10 + 2); };
  const house = (o, v, H, hex, roof, rise, gable, rst = 5, over = 0.6, y = o.y) => { look(v, H, y); k.walls(o.R(0, o.L, -o.w / 2, o.w / 2), o.lo - 1, y + H, hex, 1, 2.8); k.pitched(o.obb(0, o.L, -o.w / 2, o.w / 2), y + H, rise, over, roof, rst, gable, hex, 7); };
  const uv = (a, c) => [[0, 0], [a, 0], [a, c], [0, c]];

  if (b.mk === 'laundry') {      // cream painted brick, dark red iron roof with white ventilators, arched timber verandah on the western side
    const RED = 0x84352f, FL = 1.1;
    const one = (A, B, w, vents) => {
      const o = wing(A, B, w), y = o.hi + FL, H = 4.6, W = w / 2, v = 2.2, e = W - v, L = o.L, c = (e - W) / 2; look(2, H, o.y);
      k.walls(o.R(0, L, -W, e), o.lo - 1, y + H, CREAM, 0, 1e9); k.pitched(o.obb(0, L, -W, e), y + H, 2.6, 0.45, RED, 4, false, CREAM, 0); o.block(0, L, e, W, o.lo - 1, y, CREAM);
      o.quad([0, e, y + 0.02], [L, e, y + 0.02], [L, W, y + 0.02], [0, W, y + 0.02], 0x8d7c68, 9, uv(L, 1)); o.quad([-0.3, e, y + H - 0.35], [L + 0.3, e, y + H - 0.35], [L + 0.3, W + 0.4, y + H - 1.35], [-0.3, W + 0.4, y + H - 1.35], RED, 4, uv(L, 3));
      for (const s of [0, L]) k.poly([o.at(s, e, y + H - 1.3), o.at(s, W + 0.1, y + H - 1.3), o.at(s, e, y + H - 0.4)], WHITE, 8, [[0, 0], [2, 0], [0, 1]]);
      const n = Math.round(L / 3), top = y + H - 1.28, m = LITE ? 6 : 10;
      for (let i = 0; i <= n; i++) {
        const s = 0.08 + (L - 0.16) * i / n; o.block(s - 0.07, s + 0.07, W - 0.16, W - 0.02, y, top, WHITE, 0, false); if (i === n) break;
        const s1 = 0.08 + (L - 0.16) * (i + 1) / n, P = [...Array(m + 1)].map((_, j) => { const t = Math.PI * j / m; return [(s + s1) / 2 - Math.cos(t) * (s1 - s) / 2, top - 1.15 + Math.sin(t) * 1.05]; });
        for (let j = 0; j < m; j++) o.quad([P[j][0], W - 0.08, P[j][1]], [P[j + 1][0], W - 0.08, P[j + 1][1]], [P[j + 1][0], W - 0.08, Math.min(top, P[j + 1][1] + 0.14)], [P[j][0], W - 0.08, Math.min(top, P[j][1] + 0.14)], WHITE);
        o.quad([s, W - 0.09, y + 0.1], [s1, W - 0.09, y + 0.1], [s1, W - 0.09, y + 0.95], [s, W - 0.09, y + 0.95], 0xb9bcb4, 10, uv(3, 1)); o.win((s + s1) / 2, e, 1, y + 0.35, 0.95, 2.5); o.win((s + s1) / 2, -W, -1, y + 0.9, 1, 2.1);
      }
      for (const [s, q] of [[0, -1], [L, 1]]) for (const d of [-W + 2, -W + 4.6, -W + 7.2].filter(d => d < e - 0.8)) {
        for (const [hex, g, z] of [[WHITE, 0.6, 0.04], [GLASS, 0.48, 0.08]]) o.quad([s + q * z, d - g, y + 0.9], [s + q * z, d + g, y + 0.9], [s + q * z, d + g, y + 3], [s + q * z, d - g, y + 3], hex);
        o.quad([s + q * 0.1, d - 0.85, y + 3.75], [s + q * 0.1, d + 0.85, y + 3.75], [s + q * 0.95, d + 0.85, y + 3.05], [s + q * 0.95, d - 0.85, y + 3.05], RED, 4, uv(2, 1));
      }
      const ring = (s, r0, y0, r1, y1, hex) => { for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + 0.39, f = (i + 1) / 8 * 6.283 + 0.39, q = (a, r, y) => o.at(s + Math.cos(a) * r, c + Math.sin(a) * r, y); k.poly([q(a, r0, y0), q(f, r0, y0), q(f, r1, y1), q(a, r1, y1)], hex); } }, yr = y + H + 2.35;
      for (const s of vents) {
        o.block(s - 0.5, s + 0.5, c - 0.5, c + 0.5, yr - 0.3, yr + 0.35, WHITE); ring(s, 0.36, yr + 0.35, 0.34, yr + 1.5, WHITE); ring(s, 0.34, yr + 1.4, 0.62, yr + 1.45, WHITE); ring(s, 0.62, yr + 1.45, 0.62, yr + 1.6, 0xd9d4c6); ring(s, 0.6, yr + 1.6, 0.06, yr + 2.5, WHITE); ring(s, 0.12, yr + 2.45, 0.1, yr + 2.7, WHITE);
        for (const g of [-1, 1]) o.quad([s - 0.1, c + g * 0.37, yr + 0.55], [s + 0.1, c + g * 0.37, yr + 0.55], [s + 0.1, c + g * 0.37, yr + 1.25], [s - 0.1, c + g * 0.37, yr + 1.25], 0x3a3a38);
      }
    };
    one([1419.2, -3563.4], [1414, -3529], 11, [8, 18, 28]); one([1417.8, -3528.2], [1413.7, -3500.4], 9.4, [8, 19]); house(wing([1419.5, -3522.4], [1426, -3521.4], 6.4), 2, 4.4, CREAM, RED, 1.6, true, 4, 0.4); return true;
  }
  if (b.mk === 'hendraA') {
    house(wing([4645.7, -3709.6], [4672, -3705.4], 9.4), 0, 4.2, 0xeeeae0, GREY, 1.9, true, 4, 0.9); const o = wing([4652.3, -3726.4], [4653.7, -3715], 11.4), BL = 0x6f8fa6; look(2, 3.6, o.y); k.walls(o.R(0, o.L, -5.7, 5.7), o.lo - 1, o.y + 3.6, BL, 1, 2.8); k.pitched(o.obb(0, o.L, -5.7, 5.7), o.y + 3.6, 0.9, 0.5, 0xc9cdcf, 4, 'skillion', BL, 7);
    const c = wing([4660, -3700.6], [4661, -3694], 3); c.block(0, c.L, -1.5, 1.5, c.hi + 2.6, c.hi + 2.75, 0xdfe2e2); return true;
  }
  if (b.mk === 'hendraB') {
    house(wing([4638.1, -3689.5], [4673.7, -3684], 14.4), 2, 4.4, 0xd8cdb4, 0x9aa1a6, 2.2, true, 4, 1); const c = wing([4673, -3692], [4684, -3690], 2.6); c.block(0, c.L, -1.3, 1.3, c.hi + 2.7, c.hi + 2.85, 0xdfe2e2);
    for (let s = 1; s < c.L; s += 4) for (const d of [-1.2, 1.2]) c.block(s - 0.05, s + 0.05, d - 0.05, d + 0.05, c.lo - 0.3, c.hi + 2.7, WHITE, 0, false); return true;
  }
  if (b.mk === 'hendraC') { house(wing([4687, -3693.6], [4684.3, -3672.4], 16), 0, 4.2, 0xf0ede2, GREY, 3, false, 4, 0.9); return true; }
  if (b.mk === 'college') {      // long two-storey wings with orange tiled roofs round a forecourt on Gregory Street
    const H = 7.2, C = 0xeee6d2, y0 = hAt(2483, -3858), W = (A, B, w, g, h = H, r = 3.1) => house(wing(A, B, w), 2, h, C, TILE, r, g, 5, 0.75, y0);
    W([2488.9, -3886.1], [2481.9, -3833.8], 12.7, false); W([2477, -3839], [2503.8, -3835.9], 14, false, H - 0.05, 3.3); W([2472.1, -3876.8], [2471.3, -3859.8], 7.6, true, 6.6, 2); W([2465.6, -3847.1], [2464.5, -3833.3], 7, true, 6.6, 1.9);
    const flat = (A, B, w, h, hex) => { const o = wing(A, B, w), q = w / 2 + 0.3, L = o.L + 0.3; look(2, h, y0); k.walls(o.R(0, o.L, -w / 2, w / 2), o.lo - 1, y0 + h, C, 1, 2.8); o.quad([-0.3, -q, y0 + h], [L, -q, y0 + h], [L, q, y0 + h], [-0.3, q, y0 + h], hex, 4, uv(o.L, w)); };
    flat([2490, -3904.4], [2487.6, -3884], 15, 6.4, 0xa9b4a2); flat([2475, -3868], [2482, -3867], 15, 6, 0xd9dcdc); flat([2468, -3840], [2478, -3839], 12, 5.8, 0x9fa5a8);
    const g = wing([2482, -3858], [2470, -3859.4], 5); g.block(0, 9, -2.4, 2.4, y0 + 3.1, y0 + 3.4, WHITE); for (const d of [-2.1, 2.1]) for (const s of [5, 8.7]) g.block(s - 0.15, s + 0.15, d - 0.15, d + 0.15, g.lo - 0.3, y0 + 3.1, WHITE);
    const t = wing([2484.2, -3853.6], [2483.9, -3851.4], 2.2); t.block(0, 2.2, -1.1, 1.1, y0 + H + 2.2, y0 + H + 4.2, WHITE); t.block(-0.3, 2.5, -1.4, 1.4, y0 + H + 4.2, y0 + H + 4.35, 0x7c8a86); return true;
  }
  if (b.mk === 'collegeS') { house(wing([2478.6, -3833.2], [2475.4, -3798.8], 13.4), 1, 7, 0xa8583f, 0x9c4632, 3.2, false, 5, 0.7); return true; }
  if (b.mk === 'turrawan') {      // the former hospital of 1932: dark brick, white sashes, green shutters, a white porch with a pediment
    const BR = 0x8b5a45, GRN = 0x1f5a3c, RT = 0x9d4f36, y = hAt(2565, -3755) + 0.5, H = 6.9, o = wing([2558.5, -3747.4], [2569.6, -3758.5], 9.6), D = -o.w / 2, m = o.L / 2;
    const body = (q, rise, gable) => { const main = q === o; look(1, H, y); k.walls(q.R(0, q.L, -q.w / 2, q.w / 2), q.lo - 1, y + H, BR, main ? 7 : 1, 2.8); k.pitched(q.obb(0, q.L, -q.w / 2, q.w / 2), y + H, rise, 0.6, RT, 5, gable, BR, 7); };
    body(o, 3, true);
    for (let i = 0; i < 5; i++) { const s = o.L * (i + 0.5) / 5; for (const f of [0, 3.4]) { if (!f && i === 2) continue; o.win(s, D, -1, y + 0.75 + f, 1.15, 1.9); for (const e of [-1, 1]) o.quad([s + e * 0.72, D - 0.1, y + 0.7 + f], [s + e * 1.22, D - 0.1, y + 0.7 + f], [s + e * 1.22, D - 0.1, y + 2.7 + f], [s + e * 0.72, D - 0.1, y + 2.7 + f], GRN); } }
    for (const e of [-1, 1]) { o.block(m + e * 1.05 - 0.16, m + e * 1.05 + 0.16, D - 0.9, D - 0.6, y - 1, y + 2.9, WHITE); o.quad([m + e * 1.5, D - 1.08, y + 3.2], [m, D - 1.08, y + 4.1], [m, D, y + 4.1], [m + e * 1.5, D, y + 3.2], WHITE); }
    o.block(m - 1.4, m + 1.4, D - 1.05, D, y + 2.9, y + 3.2, WHITE); k.poly([o.at(m - 1.5, D - 1.08, y + 3.2), o.at(m + 1.5, D - 1.08, y + 3.2), o.at(m, D - 1.08, y + 4.1)], WHITE); o.quad([m - 0.6, D - 0.05, y], [m + 0.6, D - 0.05, y], [m + 0.6, D - 0.05, y + 2.5], [m - 0.6, D - 0.05, y + 2.5], 0x1d2a2a); o.block(m - 1.2, m + 1.2, D - 2, D, o.lo - 1, y, 0xb9ada0);
    const L = o.L, P = [[L - 0.2, D - 0.2], [L + 1, D - 1.4], [L + 2.8, D - 1.4], [L + 3.8, D - 0.2], [L + 3.8, D + 3.4], [L - 0.2, D + 3.4]];      // the glazed corner porch
    look(1, H, y); k.walls(P.map(q => { const a = o.at(q[0], q[1]); return [a[0], a[2]]; }), o.lo - 1, y + H - 0.1, 0xa06a4a, 7, 2.8); P.forEach((q, i) => { const r = P[(i + 1) % 6]; k.poly([o.at(q[0], q[1], y + H - 0.1), o.at(r[0], r[1], y + H - 0.1), o.at(L + 1.8, D + 1.6, y + H + 1.6)], RT, 5, [[0, 0], [3, 0], [1.5, 3]]); }); for (const f of [0, 3.5]) o.win(L + 1.9, D - 1.4, -1, y + 0.3 + f, 1.1, 2.1);
    body(wing([2569, -3754.5], [2578.6, -3745], 10.4), 2.9, false); body(wing([2574.5, -3770.8], [2588.6, -3757.8], 9.6), 2.8, true); const c = wing([2571, -3764], [2584, -3751.5], 4); c.block(0, c.L, -2, 2, c.lo - 1, y + 5.2, 0xc2c6c6); house(wing([2565.5, -3745.2], [2582, -3740.6], 7.4), 1, 5.2, BR, RT, 2.2, false, 5, 0.5, y - 0.6); return true;
  }
  if (b.mk === 'judge') { const o = wing([1942, -1758.4], [1954.5, -1755], 7); look(2, 4, o.y); o.block(0, o.L, -3.5, 3.5, o.lo - 1, o.hi + 3.2, 0xe9e8e2); o.quad([0.5, -3.55, o.hi + 1], [o.L - 0.5, -3.55, o.hi + 1], [o.L - 0.5, -3.55, o.hi + 2.6], [0.5, -3.55, o.hi + 2.6], GLASS); o.block(-0.8, o.L + 0.8, -5, 4, o.hi + 3.2, o.hi + 3.45, WHITE); return true; }
  if (b.mk === 'swim') {      // the covered seats beside the pool
    const o = wing([2556, -3899.8], [2581, -3897.4], 12), y = o.hi; look(2, 4, o.y); for (let i = 0; i < 4; i++) o.block(0.5, o.L - 0.5, -2.4 + i * 1.5, -0.9 + i * 1.5, o.lo - 1, y + 0.4 * (i + 1), 0xb9b6ad);
    o.quad([0, -6, y + 4], [o.L, -6, y + 4], [o.L, 6, y + 4.8], [0, 6, y + 4.8], 0x6f767b, 4, uv(o.L, 12)); for (let s = 0.5; s <= o.L; s += (o.L - 1) / 5) for (const d of [-5.6, 5.6]) o.block(s - 0.08, s + 0.08, d - 0.08, d + 0.08, o.lo - 1, y + 4.2, 0xdfe2e2, 0, false); return true;
  }
  if (b.mk === 'pace') {      // the old grandstand: a rusty ribbed roof carrying four lighting masts, open towards the track
    const o = wing([1862.25, -1760.35], [1920.75, -1744.15], 26), y = o.hi, W = 13, L = o.L, H = 12, WL = 0xd9d2c0, n = LITE ? 8 : 14, m = 16, u = (W - 2) / n; look(2, H, y); k.walls(o.R(0, L, 0, W), o.lo - 1, y + H, WL, 1, 2.8);
    for (let i = 0; i < n; i++) { const d0 = -W + 2 + i * u, d1 = d0 + u, a = i ? y + 1.2 + 6.4 * i / n : o.lo - 1, c = y + 1.2 + 6.4 * (i + 1) / n; o.quad([0, d0, a], [L, d0, a], [L, d0, c], [0, d0, c], i % 2 ? 0xb03a2e : 0x2f5f8f); o.quad([0, d0, c], [L, d0, c], [L, d1, c], [0, d1, c], 0xb6b2a8); for (const s of [0, L]) o.quad([s, d0, o.lo - 1], [s, d1, o.lo - 1], [s, d1, c], [s, d0, c], WL); }
    for (let i = 0; i < m; i++) { const a = -1 + (L + 2) * i / m, c = -1 + (L + 2) * (i + 1) / m; o.quad([a, -W - 1.5, y + H + 1.6], [c, -W - 1.5, y + H + 1.6], [c, W + 0.6, y + H + 0.2], [a, W + 0.6, y + H + 0.2], i % 4 === 1 ? 0xb9c2c8 : i % 4 === 3 ? 0x96593c : i % 3 ? 0xa8674a : 0xb98a70, 4, [[a, 0], [c, 0], [c, 28], [a, 28]]); }
    o.quad([-1, -W - 1.5, y + H + 0.7], [L + 1, -W - 1.5, y + H + 0.7], [L + 1, -W - 1.5, y + H + 1.65], [-1, -W - 1.5, y + H + 1.65], WHITE); for (let i = 0; i < 7; i++) { const s = 0.4 + (L - 0.8) * i / 6; o.block(s - 0.16, s + 0.16, -3, -2.7, o.lo, y + H + 0.8, WHITE); } for (let i = 0; i < 5; i++) o.block(3, L - 3, -W - 5 + i * 1.2, -W - 3.8 + i * 1.2, o.lo - 1, y + 0.35 * i + 0.3, 0xc4c0b4); return true;
  }
  return false;
}

// ---------------------------------------------------------------- the grounds: tracks, courts, posts, fences, play equipment
export function buildMarks(scene, S) {
  if (!S.lines?.length) return { run: null };
  const K = new Kit(), G = new Kit(), P0 = new Kit(), N = new Kit(), F = new Kit(), root = new THREE.Group(); root.name = 'places'; scene.add(root);      // K solid things, G paint on the ground, N lamps, F netting and cloth
  const ground0 = G, mix = (a, b, t) => a + (b - a) * t, pt = (x, z, l) => [x, hAt(x, z) + l, z], WH = 0xf4f4f0; let run = null;
  const pad = (A, B, w, hex, l = 0.12, G = ground0) => {      // a painted strip from A to B that follows the ground
    const L = Math.hypot(B[0] - A[0], B[1] - A[1]), u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], n = Math.max(1, Math.ceil(L / 3)), m = Math.max(1, Math.ceil(w / 3)), at = (i, j) => { const s = L * i / n, d = w * (j / m - 0.5); return pt(A[0] + u[0] * s - u[1] * d, A[1] + u[1] * s + u[0] * d, l); };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) G.quad(at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), at(i, j), hex);
  };
  const band = (P, w, hex, l, G = ground0) => {
    const n = P.length, E = P.map((q, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / d, (b[0] - a[0]) / d]; }), m = Math.max(1, Math.round(w / 3)), q = (i, k) => { const f = w * (k / m - 0.5); return pt(P[i][0] + E[i][0] * f, P[i][1] + E[i][1] * f, l); };
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) G.quad(q(i, j + 1), q(i + 1, j + 1), q(i + 1, j), q(i, j), hex);
  };
  const ringOf = p => p[0][0] === p.at(-1)[0] && p[0][1] === p.at(-1)[1] ? p.slice(0, -1) : p, closed = P => [...P, P[0]];
  const near = (ring, q) => { let b = null, d = 1e9; for (let i = 0; i < ring.length; i++) { const a = ring[i], c = ring[(i + 1) % ring.length], dx = c[0] - a[0], dz = c[1] - a[1], t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))), x = a[0] + dx * t, z = a[1] + dz * t, e = Math.hypot(x - q[0], z - q[1]); if (e < d) { d = e; b = [x, z]; } } return b; };
  const fence = (P, h, hex, step = 2.5, rails = [1], w = 0.035) => { P = resample(P, step); for (let i = 0; i < P.length; i++) { const a = P[i]; K.box(a[0], hAt(...a) - 0.2, a[1], w * 2, h + 0.2, w * 2, 0, hex); if (i < P.length - 1) { const b = P[i + 1]; for (const r of rails) K.tube([pt(...a, h * r), pt(...b, h * r)], w, 4, hex); } } };
  const sheet = (P, y0, y1, hex, kit = F) => { P = resample(P, 4); for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; kit.quad(pt(...a, y0), pt(...a, y1), pt(...b, y1), pt(...b, y0), hex); } };
  const mast = (x, z, h, tx, tz, n = 3, y = hAt(x, z)) => {
    K.cone(x, y - 0.3, z, 0.1 + h * 0.011, 0.12, h, LITE ? 5 : 8, 0xa9aeb0); const yaw = Math.atan2(tx - x, tz - z), c = Math.cos(yaw), s = Math.sin(yaw);
    for (let r = 0; r < n; r++) { K.box(x, y + h - 0.4 - r * 0.95, z, 3.4, 0.1, 0.1, yaw, 0x8d9294); for (let i = -2; i <= 2; i++) N.box(x + c * i * 0.75 + s * 0.2, y + h - 0.7 - r * 0.95, z - s * i * 0.75 + c * 0.2, 0.55, 0.5, 0.18, yaw, 0xe8ecee); }
  };
  const sign = (x, z, y, w, h, yaw, text, bg, fg = '#ffffff') => {
    const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const g = c.getContext('2d'), L = text.split('|'); g.fillStyle = bg; g.fillRect(0, 0, 512, c.height); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let f = c.height / L.length * 0.7; g.font = `700 ${f}px Arial`; const mw = Math.max(...L.map(t => g.measureText(t).width)); if (mw > 470) { f *= 470 / mw; g.font = `700 ${f}px Arial`; } L.forEach((t, i) => g.fillText(t, 256, c.height * (i + 0.5) / L.length));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 })); m.position.set(x, hAt(x, z) + y, z); m.rotation.y = yaw; m.translateZ(0.06); root.add(m);
    const a = Math.cos(yaw), s = Math.sin(yaw); K.box(x, hAt(x, z) + y - h / 2 - 0.05, z, w + 0.1, h + 0.1, 0.08, yaw, 0x3a3d3f); for (const e of [-1, 1]) K.box(x + a * e * w * 0.42, hAt(x, z) - 0.3, z - s * e * w * 0.42, 0.1, y + 0.3, 0.1, yaw, 0x55595b);
  };

  // Albion Park Paceway: the harness track with its white rails, the greyhound track and the training ring inside it
  const T = S.lines.flatMap(l => l.tracks || []).find(t => t.s === 'unpaved' && t.i.length);
  if (T) {
    const inner = ringOf(T.i[0]), O = resample(closed(ringOf(T.o)), LITE ? 8 : 5), I = O.map(q => near(inner, q)), n = O.length, at = (i, j) => pt(mix(O[i][0], I[i][0], j), mix(O[i][1], I[i][1], j), 0.16), TC = [0x817e78, 0x7e7b75, 0x7c7973, 0x7d7a74, 0x827f79], C = [1980, -1900];
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < 5; j++) { const a = at(i, j / 5), b = at(i, (j + 1) / 5), c = at(i + 1, (j + 1) / 5), d = at(i + 1, j / 5); (b[0] - a[0]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[0] - a[0]) < 0 ? P0.quad(a, b, c, d, TC[j]) : P0.quad(a, d, c, b, TC[j]); }
    fence(O, 1.15, WH, LITE ? 8 : 4, [1, 0.55], 0.05); fence(closed(inner), 0.9, WH, LITE ? 8 : 4, [1], 0.05);
    const L = resample(O.map((q, i) => [mix(q[0], I[i][0], 0.6), mix(q[1], I[i][1], 0.6)]), 4), D = [0]; for (let i = 1; i < L.length; i++) D.push(D[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1])); run = { L, D, len: D.at(-1), pace: 1 };
    resample(closed(inner), 42).slice(0, -1).forEach(q => { const d = Math.hypot(C[0] - q[0], C[1] - q[1]), e = (C[0] - q[0]) / d, f = (C[1] - q[1]) / d, x = q[0] + e * 2.5, z = q[1] + f * 2.5, y = hAt(x, z); K.tube([[x, y, z], [x, y + 9, z], [x - e * 2.4, y + 9.5, z - f * 2.4]], 0.09, 5, 0xb4b8b9); N.box(x - e * 2.6, y + 9.35, z - f * 2.6, 0.5, 0.16, 0.9, Math.atan2(e, f), 0xe8ecee); });
    const ell = (cx, cz, a, b, r, p) => [...Array(73)].map((_, i) => { const t = i / 72 * 6.28319, c = Math.cos(t), s = Math.sin(t), x = Math.sign(c) * Math.abs(c) ** (2 / p) * a, z = Math.sign(s) * Math.abs(s) ** (2 / p) * b; return [cx + x * Math.cos(r) - z * Math.sin(r), cz + x * Math.sin(r) + z * Math.cos(r)]; });
    const sand = roadsOf(S).filter(r => r.sand), loops = sand.filter(r => r.p.length > 9 && Math.hypot(r.p[0][0] - r.p.at(-1)[0], r.p[0][1] - r.p.at(-1)[1]) < 1), east = loops.find(r => r.p.every(q => q[0] > 1880)), west = loops.find(r => r !== east), round = (p, n) => new THREE.CatmullRomCurve3(p.map(q => new THREE.Vector3(q[0], 0, q[1])), true).getSpacedPoints(n).map(v => [v.x, v.z]), dog = east ? round(ringOf(east.p), 90) : ell(1985, -1849, 83, 54, 0.2, 2.5);
    for (const r of sand) if (r !== east && r !== west && r.p.length > 1) band(resample(r.p, 4), 4, 0x9d9482, 0.3, P0); band(west ? round(ringOf(west.p), 80) : ell(1843, -1930, 62, 63, 0, 2), 7, 0xb9b1a0, 0.34, P0); band(dog, 8, 0xc4bfb2, 0.36, P0);
    const side = e => dog.map((q, i) => { const a = dog[(i + 89) % 90], b = dog[(i + 1) % 90], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [q[0] - (b[1] - a[1]) / d * e, q[1] + (b[0] - a[0]) / d * e]; }); fence(side(4.4), 1, WH, 5, [1], 0.045); fence(side(-4.4), 1, WH, 5, [1], 0.045);
    for (const [x, z] of [[1880.4, -1865], [2078, -1888], [2041, -1795], [1921, -1936]]) mast(x, z, 28, 1985, -1849, 4);
    for (const f of [0.14, 0.4, 0.66, 0.92]) { const x = mix(1862.25, 1920.75, f), z = mix(-1760.35, -1744.15, f); mast(x, z, 10, 1985, -1849, 2, hAt(x, z) + 12.6); }
    pad([1922, -1724], [2100, -1716], 22, 0x8b8984); for (let i = 0; i < 30; i++) pad([1932 + i * 5.4, -1727], [1931.6 + i * 5.4, -1721.6], 0.12, WH, 0.17);
    for (const [x, z, w, d, h] of [[1938.5, -2034, 34, 8.5, 4], [1972, -2022, 30, 8.5, 4], [2045, -1997, 14, 10, 3.6]]) {      // stables behind the back straight
      const a = -0.27, y = hAt(x, z), c = Math.cos(a), s = Math.sin(a); K.box(x, y - 0.5, z, w, h + 0.5, d, a, 0xdcd8cc); K.box(x, y + h, z, w + 1, 0.25, d + 1.4, a, 0xc9cdcf); const m = Math.floor(w / 4) - 1; for (let i = 0; i < m; i++) { const t = (i - (m - 1) / 2) * 4; K.box(x + c * t + s * d / 2, y, z - s * t + c * d / 2, 1.5, 2.3, 0.12, a, 0x4a5a52); }
    }
    sign(2099, -1729, 3.2, 9, 1.6, 2.6, 'ALBION PARK PACEWAY', '#12325c');
  }

  // Allan Border Field: picket fence, pitch, sight screens, scoreboard, practice nets and four lighting towers
  const AB = need(S, 'areas', areasOf(S).filter(a => a.n === 'Allan Border Field').sort((a, b) => b.p.length - a.p.length)[0]);
  if (AB) {
    const c = [1906, -2205], P = closed(ringOf(AB.p)).map(q => [mix(q[0], c[0], 0.035), mix(q[1], c[1], 0.035)]); fence(P, 1, WH, LITE ? 4 : 1.6, [1, 0.45], 0.035); if (!LITE) sheet(P, 0.12, 0.95, 0xeeeee8);
    pad([1907, -2219], [1905, -2191], 18, 0x7da04e, 0.1); for (let i = -3; i <= 3; i++) pad([1907 + i * 2.6, -2216], [1905.5 + i * 2.6, -2194], 2.3, i ? 0x9fae62 : 0xd2c08e, 0.14);
    for (const [x, z] of [[1907, -2215.2], [1905.5, -2195]]) { for (const i of [-0.12, 0, 0.12]) K.box(x + i, hAt(x, z), z, 0.035, 0.75, 0.035, 0, 0xe6cf9a); pad([x - 1.4, z], [x + 1.4, z], 0.08, WH, 0.17); }
    for (const [x, z] of [[1910, -2274.5], [1900.5, -2137]]) K.box(x, hAt(x, z) + 0.4, z, 13, 5, 0.25, Math.atan2(c[0] - x, c[1] - z), 0xf6f6f2); for (const [x, z] of [[1853, -2229], [1950, -2222], [1960, -2268], [1944, -2152]]) mast(x, z, 32, ...c, 5);
    sign(1951, -2164, 5.2, 10, 4, Math.atan2(c[0] - 1951, c[1] + 2164), 'ALLAN BORDER FIELD|HOME 4/187  OVERS 32', '#16202a', '#ffe9a0');
    for (let i = 0; i < 6; i++) { const x = 2003 + i * 5, z = -2250 + i * 0.6; F.box(x, hAt(x, z + 13), z + 13, 0.04, 3.4, 26, 0, 0x3a4a44); if (i < 5) pad([x + 2.5, z], [x + 2, z + 26], 3, 0x5f9a5a, 0.12); for (const d of [0, 13, 26]) K.box(x, hAt(x, z + d), z + d, 0.09, 3.4, 0.09, 0, 0xb4b8b9); }
  }
  const rugby = (A, B, w, kind) => {      // A, B: the middle of each goal line
    const L = Math.hypot(B[0] - A[0], B[1] - A[1]), u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], at = (s, d) => [A[0] + u[0] * s - u[1] * d, A[1] + u[1] * s + u[0] * d], line = (s0, d0, s1, d1) => pad(at(s0, d0), at(s1, d1), 0.16, 0xe9ece4, 0.13);
    for (const s of [-6, 0, 0.22 * L, L / 2, 0.78 * L, L, L + 6]) line(s, -w / 2, s, w / 2); for (const e of [-1, 1]) line(-6, e * w / 2, L + 6, e * w / 2); for (const s of [0.05, 0.4, 0.6, 0.95]) for (let d = -w / 2 + 4; d < w / 2 - 3; d += 8) line(s * L, d, s * L, d + 3);
    for (const s of [0, L]) { const p = at(s, -2.8), q = at(s, 2.8), y = hAt(...at(s, 0)); for (const g of [p, q]) { K.tube([[g[0], y, g[1]], [g[0], y + 11, g[1]]], 0.08, 6, WH); K.box(g[0], y, g[1], 0.5, 1.8, 0.5, Math.atan2(u[0], u[1]), kind); } K.tube([[p[0], y + 3, p[1]], [q[0], y + 3, q[1]]], 0.08, 6, WH); }
  };
  rugby([2024.6, -2391], [2011.5, -2292], 64, 0x1f4e8c); rugby([1877, -2465], [1869.5, -2356], 62, 0x8a2432);

  const sail = (P, hex) => { const m = [0, 1, 2].map(i => P.reduce((s, q) => s + q[i], 0) / P.length - (i === 1 ? 0.5 : 0)); P.forEach((q, i) => { const r = P[(i + 1) % P.length], e = [mix((q[0] + r[0]) / 2, m[0], 0.12), (q[1] + r[1]) / 2 - 0.15, mix((q[2] + r[2]) / 2, m[2], 0.12)]; F.tri(q, e, m, hex); F.tri(e, r, m, hex); K.tube([[q[0], hAt(q[0], q[2]) - 0.2, q[2]], q], 0.1, 7, 0x1f6a44); }); };
  const hip = (x, z, w, d, h, rise, hex, yaw = 0) => { const g = hAt(x, z), c = Math.cos(yaw), s = Math.sin(yaw), q = (a, b, yy) => [x + c * a + s * b, g + yy, z - s * a + c * b], C = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], r = Math.max(0, w / 2 - d / 2), A = q(-r, 0, h + rise), B = q(r, 0, h + rise), P = C.map(([a, b]) => q(a, b, h)); for (const [a, b] of C) K.tube([q(a * 0.88, b * 0.88, -0.2), q(a * 0.88, b * 0.88, h + 0.2)], 0.08, 6, 0x6b5a44); K.quad(P[0], A, B, P[1], hex); K.quad(P[2], B, A, P[3], hex); K.tri(P[1], B, P[2], hex); K.tri(P[3], A, P[0], hex); };
  {      // Oriel Park: the castle fort with its blue slides under a shade sail, swings, the old steam roller, picnic shelter, rotunda and the timber tram shelter
    const y = hAt(3009, -2855), PO = 0xc9ccce, YE = 0xe0b020, RE = 0xc9352b, BL = 0x1f5fc0; pad([2997, -2856], [3021, -2853], 24, 0xb58a5c, 0.13); fence([[2996, -2868], [3022, -2866], [3021, -2841], [2995, -2843], [2996, -2868]], 1.15, 0x1f5a3c, LITE ? 2.5 : 0.5, [1, 0.1], 0.02);
    const tower = (x, z, w, h, hex, alt) => { const g = hAt(x, z); for (const a of [-1, 1]) { for (const b of [-1, 1]) K.box(x + a * w / 2, g, z + b * w / 2, 0.12, h + 1.3, 0.12, 0, PO); K.box(x, g + h, z + a * w / 2, w, 1.1, 0.06, 0, hex); for (let i = -1; i <= 1; i++) K.box(x + i * w / 2.6, g + h + 1.1, z + a * w / 2, w / 5, 0.35, 0.06, 0, hex); K.box(x + a * w / 2, g + h, z, 0.06, 1.1, w * 0.5, 0, alt); } K.box(x, g + h, z, w, 0.1, w, 0, 0x8a8f92); };
    tower(3006, -2857, 1.7, 2.1, YE, 0xb9bcbe); tower(3009.4, -2857, 1.7, 1.4, RE, YE); tower(3012.8, -2855, 1.7, 1.4, YE, RE); K.box(3011.1, y + 1.4, -2856, 2, 0.1, 0.9, -0.5, 0x7a7f82); K.box(3007.7, y + 1.7, -2857, 1.8, 0.1, 0.9, 0, 0x7a7f82);
    K.tube([[3005.2, y + 2.6, -2857.5], [3003.4, y + 2.1, -2857.2], [3001.4, y + 0.9, -2856.4], [3000.2, y + 0.45, -2856]], 0.42, 9, BL); K.tube([[3006, y + 2.6, -2856], [3005.4, y + 2, -2854], [3004.4, y + 0.9, -2852.2], [3003.8, y + 0.45, -2851.2]], 0.42, 9, BL); K.tube([[3013.8, y + 1.5, -2855], [3015, y + 0.8, -2854.6], [3016.2, y + 0.4, -2854.3]], 0.3, 7, BL);
    sail([[3002, y + 4.6, -2862], [3016, y + 5.4, -2861], [3015.5, y + 4.4, -2850], [3001, y + 5.2, -2850.5]], 0x3f6a4c);
    for (const x of [3001, 3007.5]) K.tube([[x, y, -2846.5], [x, y + 2.4, -2845.5], [x, y, -2844.5]], 0.06, 6, BL); K.tube([[3001, y + 2.4, -2845.5], [3007.5, y + 2.4, -2845.5]], 0.06, 6, BL); for (const x of [3002.8, 3005.8]) { for (const e of [-0.25, 0.25]) K.tube([[x + e, y + 2.4, -2845.5], [x + e, y + 0.55, -2845.5]], 0.015, 3, 0x555555); K.box(x, y + 0.5, -2845.5, 0.55, 0.06, 0.25, 0, 0x222222); }
    { const x = 3016.5, z = -2847, g = hAt(x, z), GR = 0x24473a;      // the steam roller
      const wheel = (dx, r, w) => { const q = (t, s, e) => [x + dx + Math.cos(t) * s, g + r + Math.sin(t) * s, z + e * w / 2]; for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, b = (i + 1) / 14 * 6.283; for (const e of [-1, 1]) { K.quad(q(a, r, e), q(b, r, e), q(b, r * 0.86, e), q(a, r * 0.86, e), 0x2a2a2a); if (i % 2) K.tube([q(a, 0, e), q(a, r * 0.9, e)], 0.05, 4, RE); } K.quad(q(a, r, -1), q(b, r, -1), q(b, r, 1), q(a, r, 1), 0x35383a); } };
      wheel(1.3, 0.85, 1.9); wheel(-1.9, 0.6, 1.3); K.tube([[x - 2.2, g + 1.5, z], [x + 0.9, g + 1.6, z]], 0.45, 10, GR); K.box(x - 1.9, g + 1.9, z, 0.25, 0.9, 0.25, 0, 0x1c1c1c); K.tube([[x + 0.2, g + 2.15, z - 0.75], [x + 0.2, g + 2.15, z - 0.66]], 0.55, 14, 0xe3b61b); K.box(x + 1.4, g + 1.1, z, 1.3, 0.7, 1, 0, GR); K.box(x - 0.1, g + 3, z, 4.4, 0.1, 1.9, 0, 0xb03028); for (const a of [-1.9, 1.9]) for (const b of [-0.8, 0.8]) K.tube([[x - 0.1 + a, g + 1.2, z + b], [x - 0.1 + a, g + 3, z + b]], 0.04, 5, GR); }
    hip(3009, -2870.5, 9, 5, 2.6, 1.1, 0x4a6a58); { const g = hAt(3009, -2870.5); K.box(3009, g + 0.7, -2870.5, 2.2, 0.08, 0.9, 0, 0x8a7458); for (const e of [-0.8, 0.8]) K.box(3009, g + 0.4, -2870.5 + e, 2.2, 0.06, 0.3, 0, 0x8a7458); }
    hip(3037, -2871, 5, 5, 2.7, 1.7, 0x8a8f92); hip(3079.5, -2836, 5.5, 2.6, 2.5, 0.9, 0x8a3a2e, 1.5); { const x = 3079.5, z = -2836, g = hAt(x, z); K.box(x - 1, g, z, 0.1, 2.4, 4.8, -0.07, 0xd9cba0); K.box(x - 0.6, g + 0.42, z, 0.5, 0.08, 4.4, -0.07, 0x6b5a44); }
    { const x = 3000, z = -2874, g = hAt(x, z); K.box(x, g - 0.5, z, 5, 3.2, 3.4, 0, 0xa8664a); K.box(x, g + 2.7, z, 5.8, 0.18, 4.2, 0, 0xb9bdbf); } sail([[3064, hAt(3064, -2914) + 3.6, -2914], [3075, hAt(3075, -2914) + 4.2, -2914], [3075, hAt(3075, -2904) + 3.6, -2904], [3064, hAt(3064, -2904) + 4.2, -2904]], 0x2b9a8c); sign(3069, -2792, 1.5, 2.6, 0.8, 1.2, 'ORIEL PARK', '#1c4f3a');
  }
  {      // Hendra State School: oval with goals, playground, giant chess board, sign and fence on Nudgee Road
    const goal = (x, z, yaw, w = 5) => { const y = hAt(x, z), c = Math.cos(yaw), s = Math.sin(yaw); K.tube([[x - c * w / 2, y, z + s * w / 2], [x - c * w / 2, y + 2, z + s * w / 2], [x + c * w / 2, y + 2, z - s * w / 2], [x + c * w / 2, y, z - s * w / 2]], 0.05, 6, WH); };
    goal(4611.5, -3730, 1.45); goal(4640.5, -3724.6, 1.45); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) pad([4684 + i * 0.5, -3701.5 + j * 0.5], [4684.5 + i * 0.5, -3701.5 + j * 0.5], 0.5, (i + j) % 2 ? 0xf2f0e8 : 0x2b2b2b, 0.15);
    pad([4641, -3738], [4652, -3737], 13, 0xb58a5c, 0.13); const x = 4647.5, z = -3738.5, y = hAt(x, z), BL = 0x2b6fb3, YE = 0xe3b61b;
    for (const [a, h] of [[0, 1.5], [2.6, 1.1]]) { for (const p of [-0.7, 0.7]) for (const q of [-0.7, 0.7]) K.tube([[x + a + p, y, z + q], [x + a + p, y + h + 2.1, z + q]], 0.06, 6, BL); K.box(x + a, y + h, z, 1.5, 0.1, 1.5, 0, 0x8a8f92); K.cone(x + a, y + h + 2.1, z, 1.15, 0.05, 0.8, 4, YE); } K.box(x + 1.3, y + 1.3, z, 1.3, 0.1, 0.8, 0, 0x8a8f92); K.tube([[x - 0.7, y + 1.7, z], [x - 2.2, y + 0.8, z + 0.2], [x - 3.2, y + 0.35, z + 0.3]], 0.28, 7, YE);
    fence([[4594, -3750], [4589.5, -3722], [4586, -3697]], 1.3, 0x2f4a5c, LITE ? 2.5 : 0.6, [1, 0.1], 0.02); sign(4596, -3706, 1.9, 4.2, 1.1, -1.72, 'HENDRA STATE SCHOOL', '#1f3f7a');
  }
  {      // Clayfield College: swimming pool, tennis courts, umbrellas over the courtyard, name on the corner
    pad([2554, -3918.5], [2585, -3915.8], 23, 0xc9c6bc, 0.16); pad([2557.6, -3919.5], [2582.6, -3917.3], 16, 0x2f9fd0, 0.22); for (let i = -3; i <= 3; i++) pad([2558.4, -3919.4 + i * 2.3], [2581.8, -3917.4 + i * 2.3], 0.16, 0x123f7a, 0.26);
    const court = (A, B, w, rows) => {
      pad(A, B, w, 0x3f7a52, 0.16); const L = Math.hypot(B[0] - A[0], B[1] - A[1]), u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], at = (s, d) => [A[0] + u[0] * (L / 2 + s) - u[1] * d, A[1] + u[1] * (L / 2 + s) + u[0] * d], ln = (a, b, c, d) => pad(at(a, b), at(c, d), 0.1, WH, 0.22);
      for (const o of rows) { pad(at(-11.9, o), at(11.9, o), 11, 0x4f8f66, 0.19); for (const s of [-11.9, 11.9, -6.4, 6.4]) ln(s, o - 5.5, s, o + 5.5); for (const d of [-5.5, 5.5, -4.1, 4.1]) ln(-11.9, o + d, 11.9, o + d); ln(-6.4, o, 6.4, o); const p = at(0, o - 6), q = at(0, o + 6); for (const g of [p, q]) K.box(g[0], hAt(...g), g[1], 0.08, 1.1, 0.08, 0, 0x22332c); sheet([p, q], 0.15, 1, 0xdfe4e0); }
      const c = closed([at(-L / 2, -w / 2), at(L / 2, -w / 2), at(L / 2, w / 2), at(-L / 2, w / 2)]); for (let i = 0; i < 4; i++) fence([c[i], c[i + 1]], 3, 0x2a4a3c, 4, [1], 0.04);
    };
    court([2613.5, -3936], [2610, -3899], 46, [-15, 0, 15]); court([2591, -3898], [2587.6, -3866], 17, [0]);
    for (const [x, z] of [[2512.8, -3893.9], [2519.2, -3889.8], [2511.9, -3886.6], [2518, -3883.3], [2523.3, -3885.8]]) { const y = hAt(x, z); K.tube([[x, y, z], [x, y + 3.2, z]], 0.07, 6, 0xdfe2e2); K.cone(x, y + 2.7, z, 2.8, 0.06, 0.95, 6, 0x4f9aa8); K.box(x, y + 0.7, z, 1.6, 0.07, 1.6, 0.4, 0x9a7a54); } sign(2610, -3842, 1.7, 5, 1.1, 0.75, 'CLAYFIELD COLLEGE', '#14365f');
  }
  // where the Albion flour mill stood: a grassed block behind a fence, with a gravel track
  const M = need(S, 'areas', areasOf(S).find(a => a.mill)); if (M) { const c = [1385, -2850], P = closed(ringOf(M.p)).map(q => { const d = Math.hypot(c[0] - q[0], c[1] - q[1]); return [q[0] + (c[0] - q[0]) / d * 1.2, q[1] + (c[1] - q[1]) / d * 1.2]; }); fence(P, 1.9, 0x8d9294, 3, [1], 0.03); sheet(P, 0.1, 1.8, 0x2c3a34); band(resample([[1384, -2888], [1377, -2866], [1372, -2845], [1364, -2822], [1360.5, -2800]], 3), 5, 0xa39c8c, 0.14); }

  const mat = o => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, ...o }), lamp = mat({ emissive: 0xfff2d0, emissiveIntensity: 0 }); nightGlow.push([lamp, 2.2]);
  const track = mat({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, emissive: 0xfff0d8, emissiveIntensity: 0 }); track.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;'); }; nightGlow.push([track, 0.55]); const pm = P0.mesh(track, 'paceway track'); pm.castShadow = false; root.add(pm);      // floodlit at night
  const ground = G.mesh(mat({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'places ground'); ground.castShadow = false; root.add(K.mesh(mat({}), 'places solid'), ground, N.mesh(lamp, 'places lamps', false), F.mesh(mat({ transparent: true, opacity: 0.62, depthWrite: false }), 'places netting', false));
  return { run, root };
}
