// Houses drawn in the style of each suburb along the Doomben line, after photographs of their streets:
// Albion: small workers' cottages. Wooloowin: gabled timber houses between the wars. Clayfield: Queenslanders, Spanish stucco, brick flats.
// Hendra: high-set timber and new rendered houses. Ascot: big white Queenslanders behind hedges and pickets.
import { hAt, rng, inMap, onCarriageway } from './world.js';
import * as THREE from 'three';
import { LITE } from './device.js';
import { drawMark } from './localmarks.js';
import { ROUGH, roughHouse } from './ratty.js';

const MIX = {      // how common each kind is
  albion: { cottage: 48, queens: 14, interwar: 12, brick: 10, modern: 16 },
  wooloowin: { interwar: 50, cottage: 12, queens: 15, brick: 13, modern: 10 },
  clayfield: { queens: 34, interwar: 16, mission: 13, duke: 10, brick: 15, modern: 12 },
  ascot: { mansion: 30, queens: 32, mission: 9, duke: 6, interwar: 8, modern: 15 },
  hendra: { queens: 30, interwar: 15, brick: 19, modern: 36 },
};
MIX.race = MIX.hendra;
MIX.nundah = { cottage: 24, interwar: 26, queens: 12, brick: 20, modern: 18 }; MIX.kalinga = { queens: 26, interwar: 40, cottage: 10, brick: 14, modern: 10 };
MIX.northgate = { interwar: 26, cottage: 14, queens: 10, brick: 32, modern: 18 }; MIX.virginia = { interwar: 28, cottage: 14, queens: 8, brick: 36, modern: 14 }; MIX.banyo = { interwar: 32, cottage: 16, queens: 6, brick: 30, modern: 16 }; MIX.nudgee = { interwar: 14, cottage: 8, queens: 10, brick: 42, modern: 26 }; MIX.boondall = { interwar: 6, cottage: 4, queens: 5, brick: 58, modern: 27 };
MIX.deagon = { cottage: 24, interwar: 24, queens: 14, brick: 26, modern: 12 }; MIX.sandgate = { queens: 36, cottage: 22, interwar: 16, brick: 16, modern: 10 }; MIX.shorncliffe = { queens: 40, cottage: 16, interwar: 14, brick: 14, modern: 16 };
// to Petrie: Wavell, Geebung and Zillmere are fibro and brick homes of the 1950s; from Carseldine on it is low brick with tiled roofs, and Fitzgibbon is new
MIX.wavell = { interwar: 34, cottage: 22, queens: 4, brick: 32, modern: 8 }; MIX.geebung = { interwar: 26, cottage: 28, queens: 6, brick: 30, modern: 10 }; MIX.zillmere = { interwar: 14, cottage: 34, queens: 4, brick: 34, modern: 14 }; MIX.carseldine = { interwar: 2, cottage: 3, queens: 3, brick: 64, modern: 28 };
MIX.fitzgibbon = { interwar: 0, cottage: 2, queens: 2, brick: 26, modern: 70 }; MIX.baldhills = { interwar: 6, cottage: 10, queens: 8, brick: 56, modern: 20 }; MIX.bracken = { interwar: 2, cottage: 2, queens: 3, brick: 66, modern: 27 }; MIX.strathpine = { interwar: 8, cottage: 14, queens: 6, brick: 56, modern: 16 };
MIX.braypark = { interwar: 2, cottage: 4, queens: 4, brick: 70, modern: 20 }; MIX.lawnton = { interwar: 8, cottage: 12, queens: 8, brick: 54, modern: 18 }; MIX.petrie = { interwar: 8, cottage: 12, queens: 12, brick: 50, modern: 18 };
// the Redcliffe line: Kallangur, Murrumba Downs, North Lakes, Mango Hill and Rothwell are brick homes of the last forty years; the peninsula has fibro and timber beach houses, brick homes of the 1960s and 70s and new rendered ones by the water
MIX.kallangur = { cottage: 10, interwar: 2, queens: 5, brick: 63, modern: 20 }; MIX.murrumba = { cottage: 2, interwar: 0, queens: 4, brick: 60, modern: 34 }; MIX.northlakes = MIX.mangohill = { cottage: 0, interwar: 0, queens: 2, brick: 42, modern: 56 }; MIX.rothwell = { cottage: 4, interwar: 0, queens: 4, brick: 70, modern: 22 }; MIX.newport = { cottage: 0, interwar: 0, queens: 2, brick: 22, modern: 76 };
MIX.kipparing = { cottage: 6, interwar: 3, queens: 3, brick: 26, modern: 9, worn: 14, fibro: 14, eighties: 28 }; MIX.scarborough = { cottage: 12, interwar: 8, queens: 8, brick: 22, modern: 18, worn: 10, fibro: 8, eighties: 14 }; MIX.redcliffe = { cottage: 8, interwar: 6, queens: 3, brick: 13, modern: 6, worn: 26, fibro: 16, eighties: 26 }; MIX.margate = { cottage: 8, interwar: 6, queens: 3, brick: 14, modern: 7, worn: 23, fibro: 17, eighties: 26 }; MIX.woodypoint = { cottage: 10, interwar: 8, queens: 5, brick: 16, modern: 12, worn: 18, fibro: 13, eighties: 20 }; MIX.clontarf = { cottage: 6, interwar: 3, queens: 3, brick: 20, modern: 7, worn: 14, fibro: 20, eighties: 30 };
MIX.deception = { cottage: 22, interwar: 2, queens: 8, brick: 50, modern: 18 }; MIX.brighton = { cottage: 24, interwar: 20, queens: 12, brick: 32, modern: 12 };
const WHITE = [0xf4f2ea, 0xf1eee4, 0xeef0ee, 0xf6f3e6], SOFT = [0xe9e2cc, 0xdfe5e2, 0xcfd9d3, 0xe8dcc0, 0xd5dde2, 0xc9d3c4, 0xefe6c6, 0xb9c6cc], SILVER = [0xb9bdbf, 0xa9aeb1, 0xc6c9c8, 0x989da0], GREY = [0x868c90, 0x9fa4a7, 0x63696e, 0x92979a], RED = [0x8a3227, 0x99402f, 0x7a2c25, 0xa24a38];
const CLAY = [0x94492f, 0x87402b, 0x9c563a, 0x7c3c2a], BRICKS = [0x9a4a36, 0x8a4634, 0xb98a62, 0xc8a878, 0xa8603f, 0x7d4438, 0xcdb48c], MAROON = [0x6e2a26, 0x7a3029, 0x4a5a48, 0x3f4f5e, 0x5a2a2a], NEWW = [0xf2f2ef, 0xdedcd6, 0x9b9d9c, 0x4b4f52, 0xcfc8ba, 0xe8e6e0];
const HOME = new Set(['', 'house', 'detached', 'residential', 'apartments', 'terrace', 'semidetached_house', 'bungalow']);
// tablets: houses away from the railway get plain walls, a roof and a porch, to save memory
let by = null; const nearLine = (S, x, z) => { if (!by) { by = new Set(); for (const r of S.rails) for (const q of r.pts || []) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) by.add((Math.floor(q.x / 70) + i) * 4096 + Math.floor(q.z / 70) + j); } return by.has(Math.floor(x / 70) * 4096 + Math.floor(z / 70)); };
export const styles = {};      // how many of each were built

// the two terminals: a plain ground floor for the bags and the trucks, a long wall of glass above it and a pale roof that reaches out over the walls
function terminal(b, p, cx, cz, k) {
  const intl = /International/.test(b.n), base = Math.min(...p.map(q => hAt(q[0], q[1]))), yF = base + 4.3, yT = base + (intl ? 14.5 : 10.4), n = p.length, N = p.map((q, i) => { const a = p[(i + n - 1) % n], c = p[(i + 1) % n], tx = c[0] - a[0], tz = c[1] - a[1], L = Math.hypot(tx, tz) || 1; return [tz / L, -tx / L]; }), out = d => p.map((q, i) => [q[0] + N[i][0] * d, q[1] + N[i][1] * d]);
  k.setBase(base); k.setLook(5, 4); k.walls(p, base - 1, yF, 0xbfc2c2, 0, 1e9); k.setLook(3, 12); k.walls(out(0.15), yF - 0.5, yF, 0xeceeec, 0, 1e9); k.setLook(777, 10); k.walls(p, yF, yT - 1, intl ? 0x7fa3b4 : 0x8fb0b8, 2, 3); k.setLook(3, 12); const rim = out(1.8); k.walls(rim, yT - 1, yT, 0xf3f4f2, 0, 1e9);
  const tri = (poly, y, hex, st, s) => { for (const t of THREE.ShapeUtils.triangulateShape(poly.map(q => new THREE.Vector2(q[0], q[1])), [])) k.poly([t[0], t[2], t[1]].map(i => [poly[i][0], y, poly[i][1]]), hex, st, [t[0], t[2], t[1]].map(i => [poly[i][0] * 0.89 + poly[i][1] * 0.456, 0])); };
  tri(rim, yT, 0xe9ebea, 4); tri(rim.slice().reverse(), yT - 1, 0xd9dbd9, 0);
  // posts between the panes, and plant boxes on the roof
  for (let i = 0, run = 0; i < n; i++) { const a = p[i], c = p[(i + 1) % n], L = Math.hypot(c[0] - a[0], c[1] - a[1]); for (let s = (9 - run % 9) % 9; s < L; s += 9) { const f = s / L; k.box(a[0] + (c[0] - a[0]) * f + N[i][0] * 0.25, a[1] + (c[1] - a[1]) * f + N[i][1] * 0.25, N[i][0], N[i][1], 0.3, 0.14, base, yT - 1, 0xf1f2f0, 0, false); } run += L; }
  styles.terminal = (styles.terminal || 0) + 1; return true;
}

// the larger landmarks of these suburbs: churches and the racecourse grandstands. Returns true when drawn.
export function suburbSpecial(b, p, area, cx, cz, o, k) {
  if (b.mk) return drawMark(b, k);
  if (b.sub === 'airport') { if (/^Brisbane (International|Domestic) Terminal/.test(b.n || '')) return terminal(b, p, cx, cz, k); if (b.c === 'parking') { b.wc = '#b3b0a8'; b.bm = 'concrete'; b.rs = 'flat'; } if (!b.c || /^(yes|roof|shed|carport|bridge|hangar|industrial)$/.test(b.c)) { b.c = 'industrial'; b.wc ||= '#dcdfe0'; b.bm ||= 'metal'; b.rs = 'flat'; } return false; }
  const church = /church/i.test(b.n || '') || /^(church|chapel)$/.test(b.c) || /^St Marks/.test(b.n || ''), stand = b.sub === 'race' && (b.c === 'grandstand' || /^Eagle Farm Members/.test(b.n || '') || Math.hypot(cx - 4627, cz + 2991) < 12); if (!church && !stand || area < 200) return false;
  const la = o.a1 - o.a0, lb = o.b1 - o.b0, fill = Math.sqrt(Math.min(1, area / (la * lb))), am = (o.a0 + o.a1) / 2, bm = (o.b0 + o.b1) / 2, mx = am * o.ax + bm * o.bx, mz = am * o.az + bm * o.bz, rp = k.nearRoad(cx, cz, 90), tx = stand ? (cx > 4400 ? 4840 : 3985) : rp ? rp[0] : cx + 1, tz = stand ? (cx > 4400 ? -3220 : -3040) : rp ? rp[1] : cz;
  const longA = la >= lb, t = longA ? [o.ax, o.az] : [o.bx, o.bz]; let n = longA ? [o.bx, o.bz] : [o.ax, o.az], L = Math.max(la, lb) * (stand ? fill : 1) / 2, D = Math.min(la, lb) * (stand ? fill : 0.5 + fill / 2) / 2, base = 1e9;
  if (church) { const s = (tx - mx) * t[0] + (tz - mz) * t[1] >= 0 ? 1 : -1; n = [t[0] * s, t[1] * s]; } else if ((tx - mx) * n[0] + (tz - mz) * n[1] < 0) n = [-n[0], -n[1]]; const u = [n[1], -n[0]], at = (s, d, y) => [mx + u[0] * s + n[0] * d, y, mz + u[1] * s + n[1] * d];
  for (const [s, d] of [[-L, -D], [L, -D], [L, D], [-L, D], [0, 0]]) { const q = church ? at(d, s, 0) : at(s, d, 0); base = Math.min(base, hAt(q[0], q[2])); } k.setBase(base);
  const block = (s0, s1, d0, d1, y0, y1, h, st = 0, top = true) => { const q = at((s0 + s1) / 2, (d0 + d1) / 2, 0); k.box(q[0], q[2], u[0], u[1], (s1 - s0) / 2, (d1 - d0) / 2, y0, y1, h, st, top); }, quad = (a, c, d, e, h, st = 0, uv = null) => k.poly([at(...a), at(...c), at(...d), at(...e)], h, st, uv), rect = (s0, s1, d0, d1) => [at(s0, d0, 0), at(s1, d0, 0), at(s1, d1, 0), at(s0, d1, 0)].map(q => [q[0], q[2]]), roofOf = (s0, s1, d0, d1) => { const c = mx * u[0] + mz * u[1], e = mx * n[0] + mz * n[1]; return { ax: u[0], az: u[1], bx: n[0], bz: n[1], a0: c + s0, a1: c + s1, b0: e + d0, b1: e + d1 }; };
  if (church) {      // brick nave with a steep roof, side windows and a tower with a spire at the street end
    const white = /^St Marks|Uniting/.test(b.n || ''), brick = white ? 0xb98a62 : 0x9a4a36, trim = 0xeee4cc, W = Math.min(D, 7.5), yE = base + 7.2, rise = W * 1.15; k.setLook(white ? 15 : 12, 70); k.walls(rect(-W, W, -L, L - 1), base - 1, yE, brick, 0, 1e9); k.pitched(roofOf(-W, W, -L, L - 1), yE, rise, 0.5, white ? 0x7a3a2a : 0x8f959a, white ? 5 : 4, true, brick, 0);
    if (D > W + 2) for (const e of [-1, 1]) { const a = e > 0 ? W : -D, c = e > 0 ? D : -W; k.walls(rect(a, c, -L + 3, L - 5), base - 1, base + 4, brick, 0, 1e9); quad([e * W, -L + 2.6, base + 6], [e * W, L - 4.6, base + 6], [e * (D + 0.4), L - 4.6, base + 3.9], [e * (D + 0.4), -L + 2.6, base + 3.9], 0x8f959a, 4, [[0, 0], [2 * L, 0], [2 * L, 4], [0, 4]]); }
    const ws = D > W + 2 ? D : W; for (let d = -L + 4; d < L - 5; d += 4.2) for (const e of [-1, 1]) { const s = e * (ws + 0.04), h = ws > W ? 3.2 : 5.4; quad([s, d - 0.55, base + 1.3], [s, d + 0.55, base + 1.3], [s, d + 0.55, base + h - 0.6], [s, d - 0.55, base + h - 0.6], 0x2c3a5a); k.poly([at(s, d - 0.55, base + h - 0.6), at(s, d + 0.55, base + h - 0.6), at(s, d, base + h + 0.2)], 0x2c3a5a); block(e * ws + (e > 0 ? 0 : -0.5), e * ws + (e > 0 ? 0.5 : 0), d + 1.8, d + 2.3, base - 0.5, base + h + 0.2, trim); }
    const tw = 2.4, yT = base + 14, f = L - 1; block(-tw, tw, f - tw * 2 + 1.2, f + 1.2, base - 1, yT, brick); for (const y of [base + 7, base + 10.6, yT - 0.2]) block(-tw - 0.12, tw + 0.12, f - tw * 2 + 1.08, f + 1.32, y, y + 0.3, trim); const c = f + 1.2 - tw, S = [[-tw, c - tw], [tw, c - tw], [tw, c + tw], [-tw, c + tw]]; for (let i = 0; i < 4; i++) { const a = S[i], e = S[(i + 1) % 4]; k.poly([at(a[0], a[1], yT + 0.1), at(e[0], e[1], yT + 0.1), at(0, c, yT + 9)], white ? 0x7a3a2a : 0x7c8a86); } block(-0.06, 0.06, c - 0.06, c + 0.06, yT + 8.8, yT + 10.6, 0xd8b860); block(-0.45, 0.45, c - 0.06, c + 0.06, yT + 9.7, yT + 9.85, 0xd8b860);
    quad([-0.9, f + 1.23, base], [0.9, f + 1.23, base], [0.9, f + 1.23, base + 2.6], [-0.9, f + 1.23, base + 2.6], 0x4a2c1c, 9, [[0, 0], [1, 0], [1, 2.6], [0, 2.6]]); for (const y of [base + 8, base + 11.4]) quad([-0.6, f + 1.23, y], [0.6, f + 1.23, y], [0.6, f + 1.23, y + 1.9], [-0.6, f + 1.23, y + 1.9], 0x2c3a5a); styles.church = (styles.church || 0) + 1; return true;
  }
  const old = /Members/.test(b.n || '') || cx < 3700, H = old ? 12 : 10.5, col = old ? 0xa8553a : 0xe6e2d6, roof = old ? 0x9a4030 : cx > 4400 ? 0x3f6a4c : cx > 3800 ? 0xd8b23a : 0x4f7a50, nT = LITE ? 7 : 12, d0 = -D * 0.55, d1 = D;
  k.setLook(old ? 12 : 25, 70); k.walls(rect(-L, L, -D, d0), base - 1, base + H, col, old ? 0 : 1, 3.2); if (old) for (const y of [2.6, 5.6, 8.6, 11.4]) block(-L - 0.08, L + 0.08, -D - 0.08, d0 + 0.05, base + y, base + y + 0.5, 0xe9dcc0, 0, false); if (old) for (let s = -L + 2.5; s < L - 1; s += 3.4) for (const y of [0.8, 3.7, 6.7, 9.5]) quad([s + 1.5, -D - 0.1, base + y], [s, -D - 0.1, base + y], [s, -D - 0.1, base + y + 1.6], [s + 1.5, -D - 0.1, base + y + 1.6], 0x2a3640);
  for (let i = 0; i < nT; i++) { const a = d1 - (d1 - d0) * i / nT, c = d1 - (d1 - d0) * (i + 1) / nT, y = base + 1 + (H - 4.8) * i / nT, y1 = base + 1 + (H - 4.8) * (i + 1) / nT; quad([-L, a, i ? y : base - 1], [L, a, i ? y : base - 1], [L, a, y1], [-L, a, y1], i % 2 ? 0x3d6f52 : 0x4a8060); quad([-L, a, y1], [L, a, y1], [L, c, y1], [-L, c, y1], 0xb9b6ad); for (const s of [-L, L]) quad([s, a, base - 1], [s, c, base - 1], [s, c, y1], [s, a, y1], col); }      // seats facing the track
  const yb = base + H + 0.6, yf = base + H + 2.2, m = Math.max(2, Math.round(L / 5)); quad([-L - 0.6, d0 - 1.5, yb], [L + 0.6, d0 - 1.5, yb], [L + 0.6, d1 + 1, yf], [-L - 0.6, d1 + 1, yf], roof, 4, [[0, 0], [2 * L, 0], [2 * L, 2 * D], [0, 2 * D]]); quad([-L - 0.6, d1 + 1, yf - 0.7], [L + 0.6, d1 + 1, yf - 0.7], [L + 0.6, d1 + 1, yf + 0.05], [-L - 0.6, d1 + 1, yf + 0.05], 0xf2f0e8); for (let i = 0; i <= m; i++) { const s = -L + 2 * L * i / m; block(s - 0.14, s + 0.14, 0, 0.28, base + 3, yf - 0.9, 0xf2f0e8); block(s - 0.1, s + 0.1, d0, d1 + 0.8, yb + 0.2 - 0.5, yb - 0.05, 0xe4e2da); }
  k.pitched(roofOf(-L, L, -D, d0 - 1.2), base + H, 2, 0.6, old ? 0x8a3a2a : roof, old ? 5 : 4, false, col, 0);
  if (/Farm Grandstand/.test(b.n || '')) { const tw = 3.2; block(-tw, tw, -D - 1.6, -D + tw * 2 - 1.6, base - 1, base + 20, 0xa8553a); for (let y = 3; y < 20; y += 3.4) block(-tw - 0.1, tw + 0.1, -D - 1.7, -D + tw * 2 - 1.5, base + y, base + y + 0.6, 0xe9dcc0); k.pitched(roofOf(-tw, tw, -D - 1.6, -D + tw * 2 - 1.6), base + 20, 3.2, 0.7, 0x8a3a2a, 5, false, col, 0); const c = -D + tw - 1.6; block(-0.06, 0.06, c - 0.06, c + 0.06, base + 23, base + 28, 0xf2f0e8); }      // the central tower
  styles.stand = (styles.stand || 0) + 1; return true;
}

// k: the drawing tools of buildings.js. Returns true when the house has been drawn.
export function suburbHouse(b, p, area, cx, cz, o, k) {
  const mix = MIX[b.sub]; if (!mix || !HOME.has(b.c) || area < 46 || area > 1300 || b.h > 13 || b.sub === 'race' && area > 620) return false;
  const la = o.a1 - o.a0, lb = o.b1 - o.b0, fill = area / (la * lb); if (fill < 0.45) return false;
  const r = rng(Math.round(cx * 31 + cz * 17)), any = a => a[(r() * a.length) | 0], rf = a => { const c = any(a); return b.ra || c; }, rp = k.nearRoad(cx, cz, 60), rich = !LITE;
  // the house as a rectangle of the same area, its front towards the street
  const sc = fill > 0.9 ? 1 : Math.sqrt(fill) * 1.03, ox = (o.a0 + o.a1) / 2 * o.ax + (o.b0 + o.b1) / 2 * o.bx, oz = (o.a0 + o.a1) / 2 * o.az + (o.b0 + o.b1) / 2 * o.bz, mx = cx * 0.5 + ox * 0.5, mz = cz * 0.5 + oz * 0.5;
  const dirs = [[o.ax, o.az, la, lb], [-o.ax, -o.az, la, lb], [o.bx, o.bz, lb, la], [-o.bx, -o.bz, lb, la]]; let f = dirs[0], bs = -1e9; for (const q of dirs) { const d = rp ? ((rp[0] - mx) * q[0] + (rp[1] - mz) * q[1]) + (q[3] < q[2] ? 2.5 : 0) : q[3]; if (d > bs) { bs = d; f = q; } }
  const n = [f[0], f[1]], t = [f[1], -f[0]], D = f[2] * sc, W = f[3] * sc, fx = mx + n[0] * D / 2, fz = mz + n[1] * D / 2;      // s along the front, d towards the street, 0 = the front edge of the roof
  const at = (s, d, y) => [fx + t[0] * s + n[0] * d, y, fz + t[1] * s + n[1] * d];
  let lo = 1e9, sum = 0; for (const [s, d] of [[-W / 2, 0], [W / 2, 0], [W / 2, -D], [-W / 2, -D]]) { const q = at(s, d, 0), h = hAt(q[0], q[2]); lo = Math.min(lo, h); sum += h; } const base = sum / 4, yb = Math.min(lo, base) - 1; k.setBase(base);
  const rect = (s0, s1, d0, d1) => [at(s0, d0, 0), at(s1, d0, 0), at(s1, d1, 0), at(s0, d1, 0)].map(q => [q[0], q[2]]);
  const obb = (s0, s1, d0, d1) => { const c = fx * t[0] + fz * t[1], e = fx * n[0] + fz * n[1]; return { ax: t[0], az: t[1], bx: n[0], bz: n[1], a0: c + s0, a1: c + s1, b0: e + d0, b1: e + d1 }; };
  const quad = (a, c, d, e, hex, st = 0, uv = null) => k.poly([a, c, d, e], hex, st, uv), q4 = (L, h) => [[0, 0], [L, 0], [L, h], [0, h]];
  const post = (s, d, y0, y1, hex, w = 0.065) => { const q = at(s, d, 0); k.box(q[0], q[2], t[0], t[1], w, w, y0, y1, hex, 0, false); };
  const block = (s0, s1, d0, d1, y0, y1, hex, st = 0) => { const q = at((s0 + s1) / 2, (d0 + d1) / 2, 0); k.box(q[0], q[2], t[0], t[1], (s1 - s0) / 2, (d1 - d0) / 2, y0, y1, hex, st); };
  const variant = (v, Hw, stilt = 0) => k.setLook(v * 10 + 0.5 + r() * 9, Math.floor(Hw * 10) * 10 + Math.min(7.9, stilt) + 2);
  const body = (s0, s1, d0, d1, y1, hex) => k.walls(rect(s0, s1, d0, d1), yb, y1, hex, 1, 2.8);
  const rail = (s0, d0, s1, d1, y, hex) => { const a = (s, d, h) => at(s, d, y + h), L = Math.hypot(s1 - s0, d1 - d0); quad(a(s0, d0, 0.1), a(s1, d1, 0.1), a(s1, d1, 0.92), a(s0, d0, 0.92), hex, 10, q4(L, 1)); if (rich) quad(a(s0, d0, 0.9), a(s1, d1, 0.9), a(s1, d1, 1), a(s0, d0, 1), hex); };
  const free = rp ? (rp[0] - fx) * n[0] + (rp[1] - fz) * n[1] - rp[2] / 2 - 5.3 : 20;      // room between the house and the footpath
  const steps = (s, w, y, d0, hex = 0x8a7a66) => {
    const h = y - base; if (h < 0.25) return; const run = h * 1.35, side = d0 + run > free, e = side ? (s > 0 ? -1 : 1) : 0, P_ = (u, v, yy) => side ? at(s + e * (u - w), d0 + 0.05 + (v + w) * 0.5, yy) : at(s + v, d0 + u, yy), q = P_(run, 0, 0), g = Math.min(y - 0.2, hAt(q[0], q[2]));      // turned along the front where there is no room
    quad(P_(0, -w, y), P_(0, w, y), P_(run, w, g + 0.05), P_(run, -w, g + 0.05), hex, 9, [[0, h * 1.8], [1, h * 1.8], [1, 0], [0, 0]]); if (rich) for (const v of [-w, w]) quad(P_(0, v, y + 0.06), P_(run, v, g + 0.1), P_(run, v, g + 0.95), P_(0, v, y + 0.95), 0xf1eee6, 10, q4(run * 1.2, 1));
  };
  // an open verandah: floor, edge, posts, rails. gap: where the steps come up
  const verandah = (s0, s1, d0, d1, yF, yT, hex, gap = null, lace = false) => {
    const L = s1 - s0, np = Math.max(2, Math.round(L / (rich ? 2.5 : 4)) + 1); quad(at(s0, d0, yF), at(s1, d0, yF), at(s1, d1, yF), at(s0, d1, yF), 0x8d7c68, 9, [[0, 0], [L, 0], [L, 0.6], [0, 0.6]]); quad(at(s0, d1, yF - 0.22), at(s1, d1, yF - 0.22), at(s1, d1, yF), at(s0, d1, yF), hex);
    for (let i = 0; i < np; i++) post(s0 + 0.08 + (L - 0.16) * i / (np - 1), d1 - 0.1, yF, yT, hex);
    if (gap) { if (gap[0] - s0 > 0.4) rail(s0, d1 - 0.1, gap[0], d1 - 0.1, yF, hex); if (s1 - gap[1] > 0.4) rail(gap[1], d1 - 0.1, s1, d1 - 0.1, yF, hex); } else rail(s0, d1 - 0.1, s1, d1 - 0.1, yF, hex);
    for (const s of [s0 + 0.05, s1 - 0.05]) if (d1 - d0 > 1) rail(s, d0, s, d1 - 0.1, yF, hex);
    if (lace) quad(at(s0, d1 - 0.1, yT - 0.32), at(s1, d1 - 0.1, yT - 0.32), at(s1, d1 - 0.1, yT), at(s0, d1 - 0.1, yT), hex, 10, q4(L * 1.6, 1));      // iron lace or timber fretwork under the roof edge
  };
  const skirt = (s0, s1, d, y, hex) => { if (y - base > 0.5) quad(at(s0, d, yb), at(s1, d, yb), at(s1, d, y - 0.2), at(s0, d, y - 0.2), hex, 8, q4(s1 - s0, 1)); };
  const lean = (s0, s1, d0, d1, y0, y1, hex, st = 4) => quad(at(s0, d0, y0), at(s1, d0, y0), at(s1, d1, y1), at(s0, d1, y1), hex, st, q4(s1 - s0, d1 - d0));
  // a gable facing the street, with barge boards and a coloured panel
  const gable = (s0, s1, d1, back, y, hex, st, wall, trim, fill_) => {
    const w = s1 - s0, rise = w * 0.36, sm = (s0 + s1) / 2, ov = 0.35, e = d1 + 0.45; k.pitched(obb(s0, s1, Math.min(back, d1 - w - 0.5), d1), y, rise, ov, hex, st, true, wall, 7); const Y = y - 0.1, yr = Y + rise, yt = Y + rise * (w / 2) / (w / 2 + ov);
    if (fill_ != null) k.poly([at(s0 + w * 0.12, d1 + 0.04, y + rise * 0.14), at(s1 - w * 0.12, d1 + 0.04, y + rise * 0.14), at(sm, d1 + 0.04, yt - 0.12)], fill_, 8, [[0, 0], [w * 1.2, 0], [w * 0.6, 1]]);
    for (const [a, c] of [[s0 - ov, sm], [s1 + ov, sm]]) quad(at(a, e, Y - 0.16), at(c, e, yr - 0.16), at(c, e, yr + 0.05), at(a, e, Y + 0.05), trim); return yr;
  };
  const bay = (s, d, y, hex, roof) => { block(s - 1.05, s + 1.05, d, d + 0.55, y + 0.75, y + 2.25, hex); quad(at(s - 0.95, d + 0.57, y + 0.95), at(s + 0.95, d + 0.57, y + 0.95), at(s + 0.95, d + 0.57, y + 2.1), at(s - 0.95, d + 0.57, y + 2.1), 0x25323a); if (rich) for (const e of [-0.33, 0.33]) quad(at(s + e - 0.04, d + 0.58, y + 0.95), at(s + e + 0.04, d + 0.58, y + 0.95), at(s + e + 0.04, d + 0.58, y + 2.1), at(s + e - 0.04, d + 0.58, y + 2.1), hex); lean(s - 1.3, s + 1.3, d, d + 1, y + 2.6, y + 2.22, roof); };
  const chimney = (s, d, y0, y1) => { if (rich) { block(s - 0.35, s + 0.35, d - 0.25, d + 0.25, y0, y1, 0x8a4a38); block(s - 0.42, s + 0.42, d - 0.32, d + 0.32, y1 - 0.25, y1 - 0.1, 0xb89a80); } };
  const hip = (s0, s1, d0, d1, y, rise, hex, st, ov = 0.4) => k.pitched(obb(s0, s1, d0, d1), y, rise, ov, hex, st, false, hex, 0);
  const half = Math.min(W, D) / 2;
  // the front boundary
  const fence = kind => {
    if (!rp || !kind || LITE && kind === 'hedge') return; const dd = (rp[0] - fx) * n[0] + (rp[1] - fz) * n[1], fd = dd - rp[2] / 2 - 5.7; if (fd < 1.7 || fd > 15) return; const w2 = W / 2 + 1.2, gate = (r() - 0.5) * W * 0.5;
    for (const [a, c] of [[-w2, gate - 0.6], [gate + 0.6, W / 2 - 1.6]]) {
      if (c - a < 1) continue; const A = at(a, fd, 0), C = at(c, fd, 0); if (!inMap(A[0], A[2], 3) || !inMap(C[0], C[2], 3) || onCarriageway(k.S, A[0], A[2], 4.6) || onCarriageway(k.S, C[0], C[2], 4.6)) continue; const y0 = hAt(A[0], A[2]), y1 = hAt(C[0], C[2]), L = c - a;
      if (kind === 'picket') { quad(at(a, fd, y0 + 0.08), at(c, fd, y1 + 0.08), at(c, fd, y1 + 1), at(a, fd, y0 + 1), 0xf4f2ea, 10, q4(L, 1)); quad(at(a, fd + 0.03, y0 + 0.72), at(c, fd + 0.03, y1 + 0.72), at(c, fd + 0.03, y1 + 0.8), at(a, fd + 0.03, y0 + 0.8), 0xf4f2ea); if (rich) for (const s of [a, c]) post(s, fd, hAt(...[0, 2].map(i => at(s, fd, 0)[i])) - 0.3, (s === a ? y0 : y1) + 1.15, 0xf4f2ea, 0.07); }
      else if (kind === 'wire') { quad(at(a, fd, y0 + 1.02), at(c, fd, y1 + 1.02), at(c, fd, y1 + 1.07), at(a, fd, y0 + 1.07), 0x9a9d9c); quad(at(a, fd, y0 + 0.5), at(c, fd, y1 + 0.5), at(c, fd, y1 + 0.52), at(a, fd, y0 + 0.52), 0x8a8d8c); const m = Math.max(1, Math.round(L / 2.6)); for (let i = 0; i <= m; i++) { const s = a + L * i / m, y = y0 + (y1 - y0) * i / m; post(s, fd, y - 0.3, y + 1.08, 0x8f9290, 0.028); } }
      else if (kind === 'paling') quad(at(a, fd, Math.min(y0, y1) - 0.1), at(c, fd, Math.min(y0, y1) - 0.1), at(c, fd, y1 + 1.4), at(a, fd, y0 + 1.4), any([0x8a7d6a, 0x7c7266, 0x968874]), 8, q4(L, 1.4));
      else if (kind === 'hedge') { const g = any([0x3f6a2c, 0x4a7a34, 0x35602a]), h = 1 + r() * 0.7; for (const e of [[a, c]]) { const Y = Math.min(y0, y1) - 0.2; quad(at(a, fd + 0.35, Y), at(c, fd + 0.35, Y), at(c, fd + 0.35, y1 + h), at(a, fd + 0.35, y0 + h), g); quad(at(a, fd - 0.35, Y), at(c, fd - 0.35, Y), at(c, fd - 0.35, y1 + h), at(a, fd - 0.35, y0 + h), g); quad(at(a, fd - 0.35, y0 + h), at(c, fd - 0.35, y1 + h), at(c, fd + 0.35, y1 + h), at(a, fd + 0.35, y0 + h), g); for (const s of e) quad(at(s, fd - 0.35, Y), at(s, fd + 0.35, Y), at(s, fd + 0.35, (s === a ? y0 : y1) + h), at(s, fd - 0.35, (s === a ? y0 : y1) + h), g); } }
      else { const h = kind === 'wall' ? 1.75 : 0.75, hx = kind === 'brick' ? 0x9a4a36 : kind === 'stucco' ? 0xf1ece0 : any([0xe9e7e1, 0xbdbbb5, 0x6d7072]); block(a, c, fd - 0.1, fd + 0.1, Math.min(y0, y1) - 0.4, Math.max(y0, y1) + h, hx); }
    }
  };

  // ---- which kind
  const long = Math.max(W, D) / Math.min(W, D); let kind = '';
  if (b.c === 'apartments' || area > 250 && area < 900 && long > 1.55 && Math.min(W, D) > 8.5 && b.sub !== 'hendra' && b.sub !== 'race' && r() < 0.4 || area > 520 && r() < 0.5) kind = 'flats';
  else if (area < 74) kind = 'shed'; else { let q = r() * Object.values(mix).reduce((a, c) => a + c, 0); for (const i in mix) if ((q -= mix[i]) < 0) { kind = i; break; } if (kind === 'mansion' && area < 190) kind = 'queens'; if (kind === 'cottage' && area > 230) kind = 'queens'; if (kind === 'worn' && area > 210 || kind === 'fibro' && area > 190) kind = 'eighties'; if (W < 6.5 && kind !== 'modern') kind = ROUGH.has(kind) ? 'worn' : 'cottage'; }
  if (b.h < 4.2 && kind === 'duke') kind = 'brick'; styles[kind] = (styles[kind] || 0) + 1;

  if (LITE === 2 && !nearLine(k.S, cx, cz)) return true;      // a tablet that ran out of memory last time: leave these out
  if (LITE && kind !== 'shed' && kind !== 'flats' && !nearLine(k.S, cx, cz)) {
    const tile = kind === 'mission' || kind === 'duke' || kind === 'brick', v = kind === 'brick' ? 1 : tile || kind === 'modern' ? 2 : 0, Hw = kind === 'mansion' || kind === 'duke' ? 5.9 : kind === 'modern' && b.h > 4.8 ? 5.8 : 3, st = v ? 0.3 : 1, y = base + st + Hw, p1 = Math.min(1.8, D * 0.2), wall = any(v === 1 ? BRICKS : v ? NEWW.slice(0, 2) : WHITE), roof = rf(tile ? CLAY : r() < 0.5 ? GREY : r() < 0.5 ? RED : SILVER);
    variant(v, Hw, v ? 0 : st); body(-W / 2, W / 2, -D, -p1, y, wall); hip(-W / 2, W / 2, -D, v ? -p1 : 0, y, Math.min(3, half * 0.55), roof, tile ? 5 : 4); if (!v) { quad(at(-W / 2, 0, y - Hw), at(W / 2, 0, y - Hw), at(W / 2, 0, y - Hw + 0.95), at(-W / 2, 0, y - Hw + 0.95), 0xf4f2ea, 10, q4(W, 1)); quad(at(-W / 2, 0, yb), at(W / 2, 0, yb), at(W / 2, 0, y - Hw), at(-W / 2, 0, y - Hw), wall, 8, q4(W, 1)); quad(at(-W / 2, -p1, y - Hw), at(W / 2, -p1, y - Hw), at(W / 2, 0, y - Hw), at(-W / 2, 0, y - Hw), 0x8d7c68, 9, q4(W, 1)); for (const e of [-W / 2 + 0.1, 0, W / 2 - 0.1]) post(e, -0.1, y - Hw, y, 0xf4f2ea); }
    return true;
  }
  if (kind === 'shed') { variant(2, 2.6); const hx = any(SOFT), y = base + 2.5; k.setLook(30.5 + r() * 9, 3); k.walls(rect(-W / 2, W / 2, -D, 0), yb, y, hx, 0, 1e9); k.pitched(obb(-W / 2, W / 2, -D, 0), y, 0.8, 0.2, rf(GREY), 4, true, hx, 0); if (W > 3) quad(at(-1.4, 0.03, base), at(1.4, 0.03, base), at(1.4, 0.03, base + 2.1), at(-1.4, 0.03, base + 2.1), 0xd8d6cf, 9, q4(1, 2.1)); return true; }
  if (ROUGH.has(kind)) { roughHouse(kind, { k, r, any, at, quad, q4, block, post, rect, obb, body, variant, rail, lean, steps, base, yb, W, D, half, fence, b, free }); return true; }
  if (kind === 'cottage') {
    const st = 0.4 + r() * 0.8, Hw = 2.9, yF = base + st, yT = yF + Hw, wall = any(r() < 0.6 ? SOFT : WHITE), trim = 0xf4f2ea, roof = rf(r() < 0.75 ? GREY : RED), v = Math.min(2, D * 0.22), wing = W > 7.5 && r() < 0.45, side = r() < 0.5 ? 1 : -1, ws = W * 0.46;
    variant(0, Hw, st); body(-W / 2, W / 2, -D, -v, yT, wall); hip(-W / 2, W / 2, -D, -v, yT, Math.min(3, half * 0.68), roof, 4);
    const a = wing && side < 0 ? -W / 2 + ws : -W / 2, c = wing && side > 0 ? W / 2 - ws : W / 2, m = (a + c) / 2; verandah(a, c, -v, 0, yF, yT - 0.55, trim, [m - 0.6, m + 0.6], r() < 0.6); lean(a - 0.2, c + 0.2, -v, 0.3, yT - 0.12, yT - 0.62, roof); skirt(a, c, 0, yF, wall); steps(m, 0.55, yF, 0);
    if (wing) { const w0 = side < 0 ? -W / 2 : W / 2 - ws; variant(0, Hw, st); body(w0, w0 + ws, -v - 0.5, -0.1, yT, wall); gable(w0, w0 + ws, -0.1, -D / 2, yT, roof, 4, wall, trim, null); bay(w0 + ws / 2, -0.1, yF, trim, roof); } if (r() < 0.6) chimney(W * 0.2, -D * 0.6, yT, yT + half * 0.68 + 1); fence(r() < 0.72 ? 'picket' : r() < 0.5 ? 'hedge' : '');
  } else if (kind === 'queens' || kind === 'mansion') {
    const two = kind === 'mansion', st = two ? 0.5 : 1.2 + r() * 1.2, Hw = two ? 5.9 : 3.1, yF = base + st, yT = yF + Hw, wall = any(r() < (b.sub === 'ascot' || b.sub === 'clayfield' ? 0.85 : 0.5) ? WHITE : SOFT), trim = 0xf7f5ee, roof = rf(b.sub === 'ascot' ? (r() < 0.8 ? SILVER : RED) : r() < 0.6 ? GREY : RED), v = Math.min(2.4, D * 0.22, W * 0.24), wl = r() < 0.7 ? v : 0, wr = r() < 0.6 ? v : 0, dep = D * (0.5 + r() * 0.4), m = (r() - 0.5) * W * 0.3;
    variant(0, Hw, st); k.walls(rect(-W / 2 + wl, W / 2 - wr, -D, -v), yb, yT, wall, 1, 2.8); const rise = Math.min(3.6, half * 0.52); hip(-W / 2, W / 2, -D, 0, yT, rise, roof, 4, 0.45);
    for (const [y0, g] of two ? [[yF, 1], [yF + 3, 0]] : [[yF, 1]]) { const y1 = two && g ? yF + 2.8 : yT - 0.05; verandah(-W / 2, W / 2, -v, 0, y0, y1, trim, g ? [m - 0.8, m + 0.8] : null, r() < 0.45); for (const [s, q] of [[-1, wl], [1, wr]]) if (q) { const e = s * W / 2, i = e - s * q; quad(at(e, -v, y0), at(i, -v, y0), at(i, -dep, y0), at(e, -dep, y0), 0x8d7c68, 9, [[0, 0], [2, 0], [2, 0.6], [0, 0.6]]); rail(e - s * 0.08, -v, e - s * 0.08, -dep, y0, trim); const c = Math.max(1, Math.round((dep - v) / 2.8)); for (let j = 1; j <= c; j++) post(e - s * 0.1, -v - (dep - v) * j / c, y0, y1, trim); if (g) quad(at(e, 0, yb), at(e, -dep, yb), at(e, -dep, y0 - 0.15), at(e, 0, y0 - 0.15), wall, 8, q4(dep, 1)); } }
    for (const [s, q] of [[-1, wl], [1, wr]]) if (q && D - dep > 1) { variant(0, Hw, st); k.walls(rect(...(s < 0 ? [-W / 2, -W / 2 + q + 0.1] : [W / 2 - q - 0.1, W / 2]), -D, -dep), yb, yT, wall, 1, 2.8); }      // the end of the side verandah is closed in
    skirt(-W / 2, W / 2, -0.02, yF, wall); steps(m, two ? 1.1 : 0.75, yF, 0); if (W > 8 && r() < 0.55) gable(m - 1.7, m + 1.7, 0.35, -v - 1.5, yT - 0.05, roof, 4, wall, trim, r() < 0.5 ? any(MAROON) : null);
    if (rich && rise > 2 && r() < 0.35) { const d = -D / 2, y = yT + rise - 0.5; block(-0.45, 0.45, d - 0.45, d + 0.45, y, y + 1, trim, 11); k.pitched(obb(-0.45, 0.45, d - 0.46, d + 0.45), y + 1, 0.8, 0.2, roof, 4, false, roof, 0); } else if (r() < 0.4) chimney(W * 0.22, -D * 0.6, yT, yT + rise + 0.9);
    const hi = b.sub === 'ascot'; fence(r() < (hi ? 0.4 : 0.45) ? 'picket' : r() < (hi ? 0.75 : 0.4) ? 'hedge' : r() < 0.5 ? 'wall' : '');
  } else if (kind === 'interwar') {
    const st = 0.6 + r() * 1.3, Hw = 2.9, yF = base + st, yT = yF + Hw, wall = any(r() < 0.75 ? WHITE : SOFT), tr = any(MAROON), roof = rf(r() < 0.62 ? RED : GREY), side = r() < 0.5 ? 1 : -1, w1 = Math.min(W * 0.58, 6.4), p1 = Math.min(1.6, D * 0.15), s0 = side < 0 ? -W / 2 : W / 2 - w1;
    variant(0, Hw, st); body(-W / 2, W / 2, -D, -p1, yT, wall); if (D > W * 0.9 && r() < 0.6) k.pitched(obb(-W / 2, W / 2, -D, -p1), yT, Math.min(2.8, half * 0.6), 0.45, roof, 4, true, wall, 7); else hip(-W / 2, W / 2, -D, -p1, yT, Math.min(2.8, half * 0.58), roof, 4);
    variant(0, Hw, st); body(s0, s0 + w1, -p1 - 0.5, 0, yT, wall); gable(s0, s0 + w1, 0, -D / 2, yT, roof, 4, wall, 0xf4f2ea, tr); bay(s0 + w1 / 2, 0, yF, 0xf4f2ea, tr); if (rich && w1 > 4.5) { for (const e of [0.12, 0.88]) lean(s0 + w1 * e - 0.6, s0 + w1 * e + 0.6, 0, 0.5, yF + 2.45, yF + 2.15, tr); }
    const a = side < 0 ? s0 + w1 : -W / 2, c = side < 0 ? W / 2 : s0, m = (a + c) / 2; if (c - a > 1.4) { verandah(a, c, -p1 - 0.1, 0.1, yF, yT - 0.5, 0xf4f2ea, [m - 0.55, m + 0.55]); lean(a, c + 0.2, -p1, 0.35, yT - 0.1, yT - 0.5, roof); steps(m, 0.55, yF, 0.1); skirt(a, c, 0.1, yF, wall); }
    fence(r() < 0.4 ? 'picket' : r() < 0.45 ? 'brick' : r() < 0.4 ? 'hedge' : '');
  } else if (kind === 'mission') {
    const wall = any([0xf3eee2, 0xf6f3ea, 0xeadfc6]), roof = rf(CLAY), y0 = base + 0.35, two = b.h > 6.6 && W > 8, Hw = two ? 5.8 : 3.1, yT = y0 + Hw, p1 = Math.min(1.9, D * 0.18), w1 = Math.min(5.4, W * 0.55), side = r() < 0.5 ? 1 : -1, s0 = side * (W / 2 - w1 / 2) - w1 / 2;
    variant(2, Hw, 0.35); body(-W / 2, W / 2, -D, -p1, yT, wall); hip(-W / 2, W / 2, -D, -p1, yT, Math.min(2.4, half * 0.42), roof, 5);
    k.setLook(25, 3); k.walls(rect(s0, s0 + w1, -p1 - 0.3, 0), yb, y0 + 3, wall, 0, 1e9); lean(s0, s0 + w1, -p1, 0, y0 + 3.02, y0 + 3, roof, 5); const sm = s0 + w1 / 2, ar = (s, w, h) => { const q = []; for (let i = 0; i <= 8; i++) { const a = Math.PI * i / 8; q.push(at(s + Math.cos(a) * w, 0.03, y0 + h + Math.sin(a) * w)); } q.push(at(s - w, 0.03, y0)); q.push(at(s + w, 0.03, y0)); k.poly(q, 0x2d2824); }; const na = w1 > 4 ? 3 : 2; for (let i = 0; i < na; i++) ar(s0 + w1 * (i + 0.5) / na, w1 / na * 0.36, 1.5);      // an arched porch
    const cr = [at(s0, 0.05, y0 + 3)]; cr.push(at(s0 + w1, 0.05, y0 + 3), at(s0 + w1, 0.05, y0 + 3.4), at(s0 + w1 * 0.8, 0.05, y0 + 3.45)); for (let i = 0; i <= 6; i++) { const a = Math.PI * i / 6; cr.push(at(sm + Math.cos(a) * w1 * 0.26, 0.05, y0 + 3.5 + Math.sin(a) * 0.95)); } cr.push(at(s0 + w1 * 0.2, 0.05, y0 + 3.45), at(s0, 0.05, y0 + 3.4)); k.poly(cr, wall); quad(at(sm - 0.3, 0.07, y0 + 3.7), at(sm + 0.3, 0.07, y0 + 3.7), at(sm + 0.3, 0.07, y0 + 4.1), at(sm - 0.3, 0.07, y0 + 4.1), 0x5a4636, 10, q4(0.8, 1));
    for (const e of [-1, 1]) chimney(e * W * 0.3, -D * 0.7, yT, yT + half * 0.42 + 0.7), e; fence(r() < 0.6 ? 'stucco' : 'hedge');
  } else if (kind === 'duke' || kind === 'brick') {
    const two = kind === 'duke', v = two ? (r() < 0.5 ? 2 : 1) : 1, wall = v === 2 ? any([0xeee3c4, 0xf0ead8, 0xe6d8b4]) : any(BRICKS), roof = rf(r() < 0.75 ? CLAY : [0x55504b, 0x6a5a4c]), Hw = two ? 5.7 : 2.9, y0 = base + 0.4, yT = y0 + Hw, w1 = W * 0.48, side = r() < 0.5 ? 1 : -1, s0 = side < 0 ? -W / 2 : W / 2 - w1, p1 = Math.min(1.7, D * 0.16);
    variant(v, Hw, 0.4); body(-W / 2, W / 2, -D, -p1, yT, wall); hip(-W / 2, W / 2, -D, -p1, yT, Math.min(2.6, half * 0.45), roof, 5); variant(v, Hw, 0.4); body(s0, s0 + w1, -p1 - 0.4, 0, yT, wall); if (r() < 0.5) hip(s0, s0 + w1, -D * 0.5, 0, yT, w1 * 0.24, roof, 5); else gable(s0, s0 + w1, 0, -D * 0.5, yT, roof, 5, wall, 0xf1ece0, null);
    const a = side < 0 ? s0 + w1 : -W / 2, c = side < 0 ? W / 2 : s0; if (c - a > 1.5) { block(a, c, -p1, 0, yb, y0, 0xa8a49b); lean(a, c, -p1, 0.15, y0 + 2.95, y0 + 2.6, roof, 5); for (const s of [a + 0.15, c - 0.15]) post(s, -0.1, y0, y0 + 2.65, two ? 0xf1ece0 : wall, 0.16); if (two) rail(a, 0, c, 0, y0 + 2.85, 0xf1ece0); } if (r() < 0.6) chimney(W * -0.25, -D * 0.5, yT, yT + half * 0.45 + 0.8); fence(r() < 0.55 ? 'brick' : r() < 0.5 ? 'hedge' : '');
  } else if (kind === 'modern') {
    const wall = any(NEWW), w2 = any(NEWW.filter(h => h !== wall)), y0 = base + 0.15, two = b.h > 4.8 || area < 170, y1 = y0 + 2.95, yT = two ? y1 + 2.9 : y1, g0 = r() < 0.5 ? -W / 2 + 0.4 : W / 2 - Math.min(5.8, W * 0.55) - 0.4, gw = Math.min(5.4, W * 0.5), st = r();
    variant(2, two ? 5.8 : 2.9, 0); body(-W / 2 + 0.2, W / 2 - 0.2, -D, -1.6, y1, two ? w2 : wall); if (two) { variant(2, 5.8, 0); k.walls(rect(-W / 2, W / 2, -D, -0.4), y1, yT, wall, 1, 2.8); quad(at(-W / 2, -0.4, y1), at(W / 2, -0.4, y1), at(W / 2, -1.6, y1), at(-W / 2, -1.6, y1), 0xcfccc5); }
    if (st < 0.4) k.pitched(obb(-W / 2, W / 2, -D, two ? -0.4 : -1.6), yT, 1.1, 0.5, rf(SILVER), 4, 'skillion', wall, 0); else if (st < 0.75) hip(-W / 2, W / 2, -D, two ? -0.4 : -1.6, yT, Math.min(2, half * 0.36), rf([0x4a4e52, 0x5d6368, 0x3c4045, 0xc3c7c9]), r() < 0.5 ? 4 : 5, 0.55); else { block(-W / 2 - 0.05, W / 2 + 0.05, -D - 0.05, two ? -0.35 : -1.55, yT, yT + 0.45, wall); }
    quad(at(g0, -1.55, y0), at(g0 + gw, -1.55, y0), at(g0 + gw, -1.55, y0 + 2.3), at(g0, -1.55, y0 + 2.3), any([0xd8d6cf, 0x55585a, 0xf0eee8, 0x8a6a4a]), 9, q4(1, 1.4)); if (two) { const s0 = g0 > -W / 2 + 1 ? -W / 2 : W / 2 - W * 0.42; block(s0, s0 + W * 0.42, -0.4, 0.9, y1 - 0.2, y1, wall); quad(at(s0, 0.9, y1), at(s0 + W * 0.42, 0.9, y1), at(s0 + W * 0.42, 0.9, y1 + 1), at(s0, 0.9, y1 + 1), 0x9fb4b8); block(s0 + W * 0.2, s0 + W * 0.2 + 0.3, 0.4, 0.7, yb, y1 - 0.2, w2); }
    fence(r() < 0.5 ? 'wall' : r() < 0.4 ? 'hedge' : '');
  } else {      // three floors of brick flats, garages underneath
    const v = r() < 0.75 ? 1 : 2, wall = v === 1 ? any(BRICKS) : any([0xe9e2cc, 0xf0ede2, 0xd8cdb6]), Hw = Math.max(8.6, Math.min(b.h, 12)), yT = base + Hw, fl = Hw / 3, tile = r() < 0.6;
    variant(v, Hw, 0); body(-W / 2, W / 2, -D, 0, yT, wall); if (tile) hip(-W / 2, W / 2, -D, 0, yT, Math.min(2.4, half * 0.34), rf(CLAY), 5, 0.6); else { block(-W / 2 - 0.4, W / 2 + 0.4, -D - 0.4, 0.4, yT, yT + 0.35, 0xe2e0d8); }
    const face = D > W * 1.2, L = face ? D : W, nb = Math.max(2, Math.round(L / 6.5)); for (let i = 0; i < nb; i++) { const u = (i + 0.5) / nb, w = Math.min(3.4, L / nb * 0.62); quad(...(face ? [[0, -0.5], [0, 0.5], [2.1, 0.5], [2.1, -0.5]].map(q => at(W / 2 + 0.03, -D * u + q[1] * 2.5, base + q[0])) : [[0, -0.5], [0, 0.5], [2.1, 0.5], [2.1, -0.5]].map(q => at(-W / 2 + W * u + q[1] * 2.5, 0.03, base + q[0]))), 0xd2cfc6, 9, q4(1, 1.6));
      for (let j = 1; j < 3; j++) { const y = base + fl * j; if (face) { block(W / 2, W / 2 + 1.3, -D * u - w / 2, -D * u + w / 2, y - 0.15, y, 0xe2e0d8); rail(W / 2 + 1.25, -D * u - w / 2, W / 2 + 1.25, -D * u + w / 2, y, 0xf1eee6); } else { const s = -W / 2 + W * u; block(s - w / 2, s + w / 2, 0, 1.3, y - 0.15, y, 0xe2e0d8); rail(s - w / 2, 1.25, s + w / 2, 1.25, y, 0xf1eee6); } } } fence(r() < 0.5 ? 'brick' : '');
  }
  return true;
}
