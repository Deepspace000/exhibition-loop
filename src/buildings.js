// Buildings: real footprints and heights, with drawn-in-shader facades (weatherboard, brick, precast, curtain wall),
// pitched iron and tile roofs, verandahs, stilts, awnings and rooftop plant.
import * as THREE from 'three';
import { hAt, rng, resample } from './world.js';
import { suburbHouse, suburbSpecial } from './suburbs.js';
import { placeLandmarks, buildLandmarks } from './landmarks.js';
import { SQ, sqKey, sqBox } from './squares.js';
import { isKelvinTower, kelvinTower } from './kelvintowers.js';

let MATS = null;      // the two building materials, made once and shared by every square

export const buildingUniforms = { uNight: { value: 0 }, uClock: { value: 0 }, uLate: { value: 0 }, uGold: { value: 0 }, uSunD: { value: new THREE.Vector3(0, 1, 0) } };
const inPoly = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };

const BOARD = [0xf1eee6, 0xe9e4d8, 0xdfe6e8, 0xe8dcc4, 0xc3cfc0, 0xf0e6b8, 0xcdd6dc, 0xb9c7cf, 0xe6d3c4, 0xf4f1ea];
const BRICK = [0x9a4a36, 0x7d4a38, 0xb98a62, 0x6b3a30, 0xa8603f, 0x8a5a48, 0xc09a78];
const RENDER = [0xe6dfd0, 0xcfc8ba, 0xd8d2c6, 0xb9b3a8, 0xe9e2c9, 0xc4b59c, 0xdcd8d0, 0xa9a39a];
const IRON = [0xb9bcbe, 0x9a9ea1, 0x5a5f64, 0x7a2f28, 0x47584a, 0xd8d3c2, 0x3c4045, 0x8b3f33, 0xaeb2b4];
const TILE = [0x9c4a32, 0x7e3b2a, 0x4a4643, 0x6a5a4c, 0xa85a3c];
const GLASS = [0x4e6b82, 0x3d5a70, 0x5f7f8f, 0x2f4353, 0x6b8a94, 0x54606e, 0x7a6a55, 0x3f5560, 0x2a6f8a, 0x1f3a56, 0x3f7f78, 0x24313c, 0x8a9aa2, 0x5a4a3a, 0x356a9a, 0x18222c, 0x4f8a8f, 0x9a7b4f];
const BLUES = [0x3f6788, 0x31587c, 0x4a7896, 0x2a4c6b, 0x5584a3, 0x23415c, 0x3c7288, 0x2f6a80, 0x41708f, 0x1d3247, 0x4c8793, 0x394f63];       // tinted and mirror glass as seen in photos of the CBD
const FACE = { '400 George': [0, 0x3f7f86], 'Santos Place': [5, 0x4a7590], '180 Brisbane': [0, 0x3d7a94], 'Riverside Centre': [3, 0x46697f], 'Waterfront Place': [1, 0x5b7f90], 'Central Plaza 2': [3, 0x2f6690], '275 George St': [7, 0x2c4a60], 'State Law Building': [1, 0x4f7386], 'AMP Place': [6, 0x8a7a4c], 'Blue Tower': [0, 0x2c5f94], 'King George Central': [5, 0x3a6580], 'Abian': [0, 0x55809a], 'Hitachi': [0, 0x1f3850], 'HSBC': [2, 0x34566e], 'Northbank Plaza': [1, 0x3a5d74], 'M on Mary': [3, 0x5c8aa5] };      // [make, glass colour]
const CONC = [0xc9c2b4, 0xb8b2a6, 0xd6cfc2, 0xa8a49b, 0xbfae98, 0xcdbfa8, 0x9e9a94, 0xd9d4cb];
const SHED = [0xc4c7c8, 0xa9adb0, 0xd8d4c6, 0x8f9aa0, 0xb9c2b4, 0x7f8a8f];
const AWN = [0x2f3336, 0x7a1f1c, 0x1f3f5c, 0x254a36, 0x3a3c3f, 0xe9e4d8];

const GABLED = { gabled: 1, gabled_height_moved: 1, 'half-hipped': 1, 'hipped-and-gabled': 1, gambrel: 1, saltbox: 1 }, HIPPED = { hipped: 1, pyramidal: 1, side_hipped: 1, round: 1, dome: 1 };
const hexOf = c => parseInt(c.slice(1), 16);
const roofMode = (rs, fallback) => rs === 'skillion' ? 'skillion' : GABLED[rs] ? true : HIPPED[rs] ? false : fallback;   // tagged roof shape from OpenStreetMap, else a guess

class Buf {
  constructor(n = 1 << 22) { this.v = new Float32Array(n); this.n = 0; this.i = new Uint32Array(n >> 1); this.m = 0; }
  vert(x, y, z, nx, ny, nz, r, g, b, u, v, st, seed, bh) {
    if (this.n + 14 > this.v.length) { const t = new Float32Array(this.v.length * 2); t.set(this.v); this.v = t; }
    const a = this.v, o = this.n; a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = nx; a[o + 4] = ny; a[o + 5] = nz; a[o + 6] = r; a[o + 7] = g; a[o + 8] = b; a[o + 9] = u; a[o + 10] = v; a[o + 11] = st; a[o + 12] = seed; a[o + 13] = bh;
    this.n += 14; return o / 14;
  }
  tri(a, b, c) { if (this.m + 3 > this.i.length) { const t = new Uint32Array(this.i.length * 2); t.set(this.i); this.i = t; } this.i[this.m++] = a; this.i[this.m++] = b; this.i[this.m++] = c; }
}

function obbOf(p) {
  let best = 0, ax = 1, az = 0;
  for (let i = 0; i < p.length; i++) { const a = p[i], q = p[(i + 1) % p.length], dx = q[0] - a[0], dz = q[1] - a[1], L = Math.hypot(dx, dz); if (L > best) { best = L; ax = dx / L; az = dz / L; } }
  const bx = -az, bz = ax; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
  for (const q of p) { const a = q[0] * ax + q[1] * az, b = q[0] * bx + q[1] * bz; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
  return { ax, az, bx, bz, a0, a1, b0, b1 };
}

// Kelvin Grove Urban Village, colours from photos: [wall, accent on some faces, roof]
const KGV = {
  'Zest': ['#f1f1ee', '#cf6a2c', '#dfe2e2'], 'Building 1': ['#d9aa55', '#c9592f', '#e6e8e8'], 'Building 2': ['#d98a3e', '#e6cf9c', '#e6e8e8'], 'Building 3': ['#e0b65c', '#b9b0a2', '#e6e8e8'], 'Building 4': ['#e3d2ae', '#c9592f', '#e6e8e8'],
  'Village Centre': ['#d8d5cc', '#8f9497', '#e9ebeb'], 'KG[8] Apartments': ['#e6d3a8', '#d59a45', '#e2e4e4'], 'Theodore Apartments': ['#ece8dd', '#b9b4aa', '#e6e8e8'], 'Ramsgate Residences': ['#d9c9a6', '#b5533a', '#dfe2e2'], 'Quest Kelvin Grove': ['#ebe7dc', '#c98b4a', '#e2e4e4'],
  'Skyview': ['#f3f3f0', '#c9d0d2', '#eceeee'], 'Horizons': ['#f1f0ec', '#c4cbcd', '#eceeee'], 'Vista': ['#eeece5', '#b8bfc2', '#eceeee'], 'Binary Apartments': ['#ecebe6', '#7d8487', '#e2e4e4'], 'Edenview Apartments': ['#efeee9', '#b9c2c4', '#eceeee'],
  'Queensland Academy for Creative Industries': ['#b4453a', '#e2ded6', '#a33a33'], 'The Works': ['#a7abac', '#5c6265', '#c9cccc'], 'The Hub': ['#b7b9b7', '#62686b', '#c9cccc'],
};
// Two buildings that share a wall line (a tower above a shopping centre, or a part mapped twice) would flicker where both walls are drawn in one plane.
// For the higher building: where the lower one covers the whole of that wall, start above it; where it covers only a part, stand 12 cm further out. Returns 'building|x,z|x,z' -> { up } or { out }.
const wallKey = (i, a, q) => `${i}|${a[0]},${a[1]}|${q[0]},${q[1]}`;
function sharedWalls(S) {
  if (S._shared) return S._shared; const fix = S._shared = new Map(), G = new Map(), E = [], C = 8;
  S.buildings.forEach((b, i) => { let p = b.p; if (p.length < 3) return; if (p[0][0] === p[p.length - 1][0] && p[0][1] === p[p.length - 1][1]) p = p.slice(0, -1); let A = 0; for (let k = 0; k < p.length; k++) { const q = p[(k + 1) % p.length]; A += p[k][0] * q[1] - q[0] * p[k][1]; } if (A < 0) p = p.slice().reverse();
    for (let k = 0; k < p.length; k++) { const a = p[k], q = p[(k + 1) % p.length], L = Math.hypot(q[0] - a[0], q[1] - a[1]); if (L < 1) continue; const e = { i, a, q, L, tx: (q[0] - a[0]) / L, tz: (q[1] - a[1]) / L }; E.push(e); let last = NaN; for (let s = 0; s <= L; s += 4) { const key = Math.floor((a[0] + e.tx * s) / C) * 100003 + Math.floor((a[1] + e.tz * s) / C); if (key === last) continue; last = key; let g = G.get(key); if (!g) G.set(key, g = []); g.push(e); } } });
  const top = b => b.p.reduce((s, q) => s + hAt(q[0], q[1]), 0) / b.p.length + b.h;
  for (const e of E) { const b = S.buildings[e.i], mx = (e.a[0] + e.q[0]) / 2, mz = (e.a[1] + e.q[1]) / 2, ci = Math.floor(mx / C), cj = Math.floor(mz / C); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = G.get((ci + i) * 100003 + cj + j); if (l) for (const g of l) {
    if (g.i === e.i || e.tx * g.tx + e.tz * g.tz < 0.999 || Math.abs((mz - g.a[1]) * g.tx - (mx - g.a[0]) * g.tz) > 0.12) continue; const o = S.buildings[g.i]; if (o.h > b.h || o.h === b.h && g.i > e.i) continue;
    const f = q => (q[0] - g.a[0]) * g.tx + (q[1] - g.a[1]) * g.tz, s0 = f(e.a), s1 = f(e.q); if (s1 < 0.3 || s0 > g.L - 0.3) continue; fix.set(wallKey(e.i, e.a, e.q), s0 > -0.4 && s1 < g.L + 0.4 ? { up: top(o) } : { out: 0.12 }); } } }
  return fix;
}
export function buildBuildings(scene, S) {
  const sets = { main: new Buf(SQ.only ? 16 : 1 << 22), over: new Buf(SQ.only ? 16 : 1 << 22) }, col = new THREE.Color();      // the hand-built landmarks: always loaded
  const sq = new Map(), setOf = (x, z, over) => { const k = sqKey(x, z) + (over ? '|over' : '|main'); let B = sq.get(k); if (!B) sq.set(k, B = new Buf(1 << 16)); return B; };      // everything else: one set per map square
  // roads, to find which side of a building faces the street
  const RH = new Map(), RC = 16, DRIVE = { residential: 1, tertiary: 1, secondary: 1, primary: 1, unclassified: 1, living_street: 1, pedestrian: 1, trunk: 1, service: 1 };
  const BX0 = SQ.only ? sqBox(SQ.only) : null, farRd = p => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); } return x1 < BX0.x0 - 600 || x0 > BX0.x1 + 600 || z1 < BX0.z0 - 600 || z0 > BX0.z1 + 600; };      // one square: only the streets its buildings can reach
  for (const rd of S.roads) { if (!DRIVE[rd.k] || rd.layer < 0 || BX0 && farRd(rd.p)) continue; for (const q of resample(rd.p, 8)) { const k = Math.floor(q[0] / RC) + ',' + Math.floor(q[1] / RC); let a = RH.get(k); if (!a) RH.set(k, a = []); a.push([q[0], q[1], rd.w]); } }
  const nearRoad = (x, z, rad) => {
    let best = null, bd = rad * rad; const n = Math.ceil(rad / RC), ci = Math.floor(x / RC), cj = Math.floor(z / RC);
    for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) { const a = RH.get(i + ',' + j); if (a) for (const q of a) { const d = (q[0] - x) ** 2 + (q[1] - z) ** 2; if (d < bd) { bd = d; best = q; } } }
    return best;
  };
  let T, seed = 0, bh = 0, base = 0;
  const poly = (pts, hex, st = 0, uvs = null) => {
    const a = pts[0], b = pts[1], c = pts[2], e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0]; const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
    col.setHex(hex); let o = 0;
    pts.forEach((p, i) => { const k = T.vert(p[0], p[1], p[2], nx, ny, nz, col.r, col.g, col.b, uvs ? uvs[i][0] : 0, uvs ? uvs[i][1] : 0, st, seed, bh); if (!i) o = k; });
    for (let i = 1; i < pts.length - 1; i++) T.tri(o, o + i, o + i + 1);
  };
  const box = (cx, cz, tx, tz, ht, hn, y0, y1, hex, st = 0, top = true) => {
    const nx = -tz, nz = tx, c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(k => [cx + tx * ht * k[0] + nx * hn * k[1], cz + tz * ht * k[0] + nz * hn * k[1]]);
    for (let i = 0; i < 4; i++) { const a = c[i], q = c[(i + 1) % 4]; poly([[a[0], y0, a[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [a[0], y1, a[1]]], hex, st); }
    if (top) poly(c.map(q => [q[0], y1, q[1]]), hex, st);
  };
  let accent = null;                          // second wall colour on about a third of the faces
  let cur = -1; const shared = sharedWalls(S), walls = (p, yLow, y1, hex, st, cellW) => {
    for (let i = 0; i < p.length; i++) {
      let a = p[i], q = p[(i + 1) % p.length], y0 = yLow; const L = Math.hypot(q[0] - a[0], q[1] - a[1]); if (L < 0.05) continue;
      const fx = shared.get(wallKey(cur, a, q)); if (fx) { if (fx.up) { y0 = Math.max(y0, fx.up); if (y0 >= y1 - 0.05) continue; } else { const nx = (q[1] - a[1]) / L * fx.out, nz = (a[0] - q[0]) / L * fx.out; a = [a[0] + nx, a[1] + nz]; q = [q[0] + nx, q[1] + nz]; } }
      let s = st, u0 = i * (st === 1 ? 112 : 96), u1 = u0 + Math.max(1, Math.round(L / cellW)) * cellW;
      if (L < cellW * 0.55) { if (st === 1) { s = 7; u1 = u0 + L; } else { u0 += cellW * 0.03; u1 = u0; } }
      poly([[a[0], y0, a[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [a[0], y1, a[1]]], accent != null && st === 3 && L > 3 && i % 5 === 2 ? accent : hex, s, [[u0, y0 - base], [u1, y0 - base], [u1, y1 - base], [u0, y1 - base]]);
    }
  };
  // pitched roof over the bounding rectangle
  const pitched = (o, yE, rise, over, hex, st, gable, gHex, gSt) => {
    const la = (o.a1 - o.a0) >= (o.b1 - o.b0), l0 = (la ? o.a0 : o.b0) - over, l1 = (la ? o.a1 : o.b1) + over, s0 = (la ? o.b0 : o.a0) - over, s1 = (la ? o.b1 : o.a1) + over;
    const Lp = (l, s, y) => la ? [o.ax * l + o.bx * s, y, o.az * l + o.bz * s] : [o.ax * s + o.bx * l, y, o.az * s + o.bz * l];
    const sm = (s0 + s1) / 2, hs = (s1 - s0) / 2, sl = Math.hypot(hs, rise), y0 = yE - 0.1, yr = y0 + rise;
    if (gable === 'skillion') {       // one plane, low on one long side
      const w = s1 - s0, top = y0 + rise, yw = yE + rise * (w - 2 * over) / w;
      poly([Lp(l0, s0, y0), Lp(l1, s0, y0), Lp(l1, s1, top), Lp(l0, s1, top)], hex, st, [[l0, 0], [l1, 0], [l1, Math.hypot(w, rise)], [l0, Math.hypot(w, rise)]]);
      poly([Lp(l0 + over, s1 - over, yE - 0.1), Lp(l1 - over, s1 - over, yE - 0.1), Lp(l1 - over, s1 - over, yw), Lp(l0 + over, s1 - over, yw)], gHex, gSt, [[0.1, yE - base], [0.1, yE - base], [0.1, yw - base], [0.1, yw - base]]);
      for (const lg of [l0 + over, l1 - over]) poly([Lp(lg, s0 + over, yE - 0.1), Lp(lg, s1 - over, yE - 0.1), Lp(lg, s1 - over, yw)], gHex, gSt, [[0.1, yE - base], [0.1, yE - base], [0.1, yw - base]]);
    } else if (gable) {
      poly([Lp(l0, s0, y0), Lp(l1, s0, y0), Lp(l1, sm, yr), Lp(l0, sm, yr)], hex, st, [[l0, 0], [l1, 0], [l1, sl], [l0, sl]]);
      poly([Lp(l1, s1, y0), Lp(l0, s1, y0), Lp(l0, sm, yr), Lp(l1, sm, yr)], hex, st, [[l1, 0], [l0, 0], [l0, sl], [l1, sl]]);
      const yt = y0 + rise * (hs - over) / hs;
      for (const lg of [l0 + over, l1 - over]) poly([Lp(lg, s0 + over, yE - 0.1), Lp(lg, s1 - over, yE - 0.1), Lp(lg, sm, yt)], gHex, gSt, [[s0 * 0 + 0.1, yE - base], [0.1, yE - base], [0.1, yt - base]]);
    } else {
      const ins = Math.min(hs, (l1 - l0) / 2 - 0.01), r0 = l0 + ins, r1 = l1 - ins, se = Math.hypot(ins, rise);
      poly([Lp(l0, s0, y0), Lp(l1, s0, y0), Lp(r1, sm, yr), Lp(r0, sm, yr)], hex, st, [[l0, 0], [l1, 0], [r1, sl], [r0, sl]]);
      poly([Lp(l1, s1, y0), Lp(l0, s1, y0), Lp(r0, sm, yr), Lp(r1, sm, yr)], hex, st, [[l1, 0], [l0, 0], [r0, sl], [r1, sl]]);
      poly([Lp(l0, s1, y0), Lp(l0, s0, y0), Lp(r0, sm, yr)], hex, st, [[s1, 0], [s0, 0], [sm, se]]);
      poly([Lp(l1, s0, y0), Lp(l1, s1, y0), Lp(r1, sm, yr)], hex, st, [[s0, 0], [s1, 0], [sm, se]]);
    }
  };

  let nHouse = 0, nVer = 0; const KIT = { S, poly, box, walls, pitched, nearRoad, ground: hAt, setBase: y => { base = y; }, setLook: (s, h) => { seed = s; bh = h; } };
  if (!SQ.only) placeLandmarks(S);
  T = sets.main;
  if (!SQ.only) { const hexes = new Map(); let kind = 0;
    buildLandmarks({ box: (...a) => box(...a, 0), setBase: y => { base = y; }, setKind: (k, h) => { kind = k; seed = k + 0.5; bh = h; }, color: h => { let c = hexes.get(h); if (!c) { c = new THREE.Color().setHex(h); hexes.set(h, c); } return c; },
      vert: (q, n, c, u, v, ny = 0) => T.vert(q[0], q[1], q[2], n[0], ny, n[1], c.r, c.g, c.b, u, v, kind < 0 ? 0 : 12, seed, bh), tri: (a, b, c) => T.tri(a, c, b),
      flat: (q, hex) => { seed = 0.5; const t = THREE.ShapeUtils.triangulateShape(q.map(v => new THREE.Vector2(v[0], v[2])), []); for (const k of t) poly([q[k[0]], q[k[2]], q[k[1]]], hex, 6, [q[k[0]], q[k[2]], q[k[1]]].map(v => [v[0], v[2]])); } }); }
  // the railway above ground, to keep buildings clear of it
  const lines = new Map(), BX = SQ.only ? sqBox(SQ.only) : null; for (const q of S.rails) if (q.kind !== 'tunnel') for (let i = 1; i < q.p.length; i++) { const a = q.p[i - 1], e = q.p[i]; if (BX && (Math.max(a[0], e[0]) < BX.x0 - 500 || Math.min(a[0], e[0]) > BX.x1 + 500 || Math.max(a[2], e[2]) < BX.z0 - 500 || Math.min(a[2], e[2]) > BX.z1 + 500)) continue; const n = Math.ceil(Math.hypot(e[0] - a[0], e[2] - a[2]) / 4); for (let k = 0; k <= n; k++) { const f = k / n, x = a[0] + (e[0] - a[0]) * f, z = a[2] + (e[2] - a[2]) * f, g = Math.floor(x / 20) + ',' + Math.floor(z / 20); let l = lines.get(g); if (!l) lines.set(g, l = []); l.push([x, a[1] + (e[1] - a[1]) * f, z, q.kind]); } }
  const railIn = p => { const X = p.map(q => q[0]), Z = p.map(q => q[1]); let r = null; for (let i = Math.floor(Math.min(...X) / 20); i <= Math.floor(Math.max(...X) / 20); i++) for (let j = Math.floor(Math.min(...Z) / 20); j <= Math.floor(Math.max(...Z) / 20); j++) for (const q of lines.get(i + ',' + j) || []) if (inPoly(p, q[0], q[2])) r = !r ? [q[1], q[1], q[3]] : [Math.min(r[0], q[1]), Math.max(r[1], q[1]), q[3]]; return r; };
  for (let bi = 0; bi < S.buildings.length; bi++) {
    const b = S.buildings[bi]; cur = bi; let p = b.p; if (p.length < 3 || b.lm || (SQ.only ? SQ.only !== sqKey(p[0][0], p[0][1]) : SQ.later?.(sqKey(p[0][0], p[0][1])))) continue; if (b._o) [b.c, b.wc, b.bm, b.rs] = b._o; else b._o = [b.c, b.wc, b.bm, b.rs];      // some steps below rewrite these: start every build from the map's own values
    const ra = c => b.ra || c;      // the roof colour read from the aerial photo, where there is one
    if (p.length > 3 && p[0][0] === p[p.length - 1][0] && p[0][1] === p[p.length - 1][1]) p = p.slice(0, -1);
    let A = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; A += p[i][0] * q[1] - q[0] * p[i][1]; }
    if (A < 0) p = p.slice().reverse();
    const area = Math.abs(A) / 2; if (area < 6) continue;
    const r = rng(bi * 7919 + 13), kgv = KGV[b.n] && b.h > 5 ? KGV[b.n] : !b.n && b.h > 30 && p[0][0] > -1085 && p[0][0] < -825 && p[0][1] > 835 && p[0][1] < 1055 ? ['#eeeeea', '#a8b878', '#e2e4e4'] : null; if (kgv) { b.wc = kgv[0]; b.rc = kgv[2]; } accent = kgv ? hexOf(kgv[1]) : null;
    let ymin = 1e9, ysum = 0, cx = 0, cz = 0; for (const q of p) { const h = hAt(q[0], q[1]); ymin = Math.min(ymin, h); ysum += h; cx += q[0]; cz += q[1]; }
    cx /= p.length; cz /= p.length; base = ysum / p.length + (b.up || 0);
    const roofOnly = b.c === 'roof' || b.c === 'carport' || b.c === 'shelter';
    const small = !roofOnly && b.h < 10.5 && area < 420 && b.c !== 'industrial' && b.c !== 'warehouse' && b.c !== 'retail' && b.c !== 'commercial';
    let hgt = Math.max(small ? 3.7 : 2.6, b.h), yb = ymin - 1.2;
    if (small) { const l = railIn(p); if (l && l[2] === 'bridge' && l[0] > base + 2.5) { hgt = Math.min(hgt, Math.max(2, l[0] - 1.5 - base)); b.h = hgt; } else if (l && b.c === 'train_station') { const top = base + hgt; yb = base = l[1] + 4.7 + (b.up || 0); hgt = Math.max(3.7, top - base); b.y0 = yb; } }      // lower than a rail bridge above it; a station building over the line starts above the trains
    if (b.over) { const X = p.map(q => q[0]), Z = p.map(q => q[1]), x0 = Math.min(...X) - 2, x1 = Math.max(...X) + 2, z0 = Math.min(...Z) - 2, z1 = Math.max(...Z) + 2; let up = -99; for (const q of S.rails) if (q.kind === 'tunnel') for (let i = 1; i < q.p.length; i++) { const a = q.p[i - 1], e = q.p[i]; if (Math.max(a[0], e[0]) < x0 || Math.min(a[0], e[0]) > x1 || Math.max(a[2], e[2]) < z0 || Math.min(a[2], e[2]) > z1) continue; const n = Math.ceil(Math.hypot(e[0] - a[0], e[2] - a[2]) / 4) || 1; for (let k = 0; k <= n; k++) { const f = k / n, x = a[0] + (e[0] - a[0]) * f, z = a[2] + (e[2] - a[2]) * f; if (x > x0 && x < x1 && z > z0 && z < z1) up = Math.max(up, a[1] + (e[1] - a[1]) * f + 6.2); } } if (up < base + hgt - 2) yb = Math.max(yb, up); }      // a building over a station starts above its roof
    const yt = base + hgt, o = obbOf(p), rectish = area / ((o.a1 - o.a0) * (o.b1 - o.b0)) > 0.74;
    T = setOf(b.p[0][0], b.p[0][1], b.over);
    const P2 = (a, bb) => [o.ax * a + o.bx * bb, o.az * a + o.bz * bb];

    if (roofOnly) {        // canopies and shelters: a slab on posts
      seed = r() * 9; bh = hgt; const hex = Math.hypot(cx + 800, cz - 1130) < 330 ? 0x7d2a26 : 0xb9bcbd;
      walls(p, yt - 0.35, yt, 0x8d9092, 0, 1e9);
      const tris = THREE.ShapeUtils.triangulateShape(p.map(q => new THREE.Vector2(q[0], q[1])), []);
      for (const t of tris) poly([t[0], t[2], t[1]].map(k => [p[k][0], yt, p[k][1]]), hex, 4, [t[0], t[2], t[1]].map(k => [p[k][0] * o.ax + p[k][1] * o.az, 0]));
      if (hgt > 2.4 && !b.mh) for (const k of [[0.12, 0.2], [0.88, 0.2], [0.88, 0.8], [0.12, 0.8], [0.5, 0.2], [0.5, 0.8]]) {
        const q = P2(o.a0 + (o.a1 - o.a0) * k[0], o.b0 + (o.b1 - o.b0) * k[1]); if (inPoly(p, q[0], q[1])) box(q[0], q[1], o.ax, o.az, 0.11, 0.11, hAt(q[0], q[1]) - 0.3, yt - 0.3, 0x74787b, 0, false);
      }
      continue;
    }

    if (isKelvinTower(b.n) && kelvinTower(b, p, KIT)) continue;
    if (b.sub && suburbSpecial(b, p, area, cx, cz, o, KIT)) continue;
    if (b.sub && b.sub !== 'airport' && suburbHouse(b, p, area, cx, cz, o, KIT)) { nHouse++; continue; }
    if (small) {           // ------------------------------------------------ houses
      nHouse++;
      const v = r(), bm = b.bm, variant = bm === 'brick' ? 1 : bm === 'wood' ? 0 : bm ? 2 : v < 0.56 ? 0 : v < 0.8 ? 1 : 2, wall = b.wc ? hexOf(b.wc) : variant === 0 ? BOARD[(r() * BOARD.length) | 0] : variant === 1 ? BRICK[(r() * BRICK.length) | 0] : RENDER[(r() * RENDER.length) | 0];
      const rm = b.rm, tile = rm ? (rm === 'roof_tiles' || rm === 'tiles' || rm === 'slate') : variant === 1 && r() < 0.6, roof = b.rc ? hexOf(b.rc) : rm === 'copper' ? 0x5f8f7a : ra(tile ? TILE[(r() * TILE.length) | 0] : IRON[(r() * IRON.length) | 0]), rst = tile ? 5 : 4;
      const hsHalf = Math.min(o.a1 - o.a0, o.b1 - o.b0) / 2, rise = b.rs === 'flat' ? 0.3 : Math.max(0.7, Math.min(b.rs === 'skillion' ? 1.6 : 2.6, hsHalf * 0.55, hgt - 2.7)), eave = yt - rise;
      let stilt = variant === 0 && r() < 0.62 ? 0.7 + r() * 1.5 : 0; stilt = Math.max(0, Math.min(stilt, eave - base - 2.5));
      const Hw = eave - base - stilt; seed = variant * 10 + 0.5 + r() * 9; bh = Math.floor(Hw * 10) * 10 + stilt + 2;
      walls(p, yb, eave, wall, 1, 2.8);
      if (rectish) pitched(o, eave, rise, 0.45, roof, rst, roofMode(b.rs, r() < 0.38), wall, 7);
      else for (let i = 0; i < p.length; i++) { const a = p[i], q = p[(i + 1) % p.length], L = Math.hypot(q[0] - a[0], q[1] - a[1]), mx = (a[0] + q[0]) / 2, mz = (a[1] + q[1]) / 2; poly([[a[0], eave, a[1]], [q[0], eave, q[1]], [cx, yt, cz]], roof, rst, [[0, 0], [L, 0], [L / 2, Math.hypot(mx - cx, mz - cz, rise)]]); }
      // verandah on the street side
      if (rectish && variant !== 1 && r() < 0.72 && Hw > 2.4) {
        const rp = nearRoad(cx, cz, 45), sides = [[P2(o.a0, o.b1), [o.ax, o.az], o.a1 - o.a0, [o.bx, o.bz]], [P2(o.a0, o.b0), [o.ax, o.az], o.a1 - o.a0, [-o.bx, -o.bz]], [P2(o.a1, o.b0), [o.bx, o.bz], o.b1 - o.b0, [o.ax, o.az]], [P2(o.a0, o.b0), [o.bx, o.bz], o.b1 - o.b0, [-o.ax, -o.az]]];
        let sd = sides[0], bs = -9; if (rp) for (const s of sides) { const d = (rp[0] - cx) * s[3][0] + (rp[1] - cz) * s[3][1]; if (d > bs && s[2] > 3.5) { bs = d; sd = s; } }
        const [O, t, Ls, n] = sd, dv = 2.0, yF = base + Math.max(stilt, 0.3), yR1 = eave - 0.15, yR0 = Math.max(yF + 2.05, yR1 - 0.6), trim = 0xf1eee6;
        const at = (s, d, y) => [O[0] + t[0] * s + n[0] * d, y, O[1] + t[1] * s + n[1] * d];
        nVer++;
        poly([at(0, 0, yF), at(Ls, 0, yF), at(Ls, dv, yF), at(0, dv, yF)], 0x8a7a66, 9, [[0, 0], [Ls, 0], [Ls, 0.6], [0, 0.6]]);
        poly([at(0, dv, yF - 0.2), at(Ls, dv, yF - 0.2), at(Ls, dv, yF), at(0, dv, yF)], trim, 0);
        poly([at(-0.2, 0, yR1), at(Ls + 0.2, 0, yR1), at(Ls + 0.2, dv + 0.35, yR0), at(-0.2, dv + 0.35, yR0)], roof, 4, [[0, 0], [Ls, 0], [Ls, 2.4], [0, 2.4]]);
        const np = Math.max(2, Math.round(Ls / 2.6) + 1);
        for (let i = 0; i < np; i++) { const q = at(0.1 + (Ls - 0.2) * i / (np - 1), dv - 0.08, 0); box(q[0], q[2], t[0], t[1], 0.06, 0.06, yF, yR0 + 0.12, trim, 0, false); }
        for (const y of [yF + 0.12, yF + 0.92]) poly([at(0, dv - 0.08, y), at(Ls, dv - 0.08, y), at(Ls, dv - 0.08, y + 0.09), at(0, dv - 0.08, y + 0.09)], trim, 0);
        poly([at(0, dv - 0.08, yF + 0.12), at(Ls, dv - 0.08, yF + 0.12), at(Ls, dv - 0.08, yF + 0.92), at(0, dv - 0.08, yF + 0.92)], trim, 10, [[0, 0], [Ls, 0], [Ls, 1], [0, 1]]);
        if (stilt > 0.5) {
          poly([at(0, dv, yb), at(Ls, dv, yb), at(Ls, dv, yF - 0.2), at(0, dv, yF - 0.2)], wall, 8, [[0, 0], [Ls, 0], [Ls, 1], [0, 1]]);
          const run = stilt * 1.5, s0 = Ls / 2 - 0.6, s1 = Ls / 2 + 0.6;
          poly([at(s0, dv, yF), at(s1, dv, yF), at(s1, dv + run, base), at(s0, dv + run, base)], 0x8a7a66, 9, [[0, stilt * 1.8], [1, stilt * 1.8], [1, 0], [0, 0]]);
        }
      }
      continue;
    }

    // ------------------------------------------------ larger buildings
    const tall = hgt > 34, cc = b.c || '';
    let style = 3, variant, wall, cellW = 3.2;
    const shed = cc === 'industrial' || cc === 'warehouse' || (cc === '' && hgt < 9.5 && area > 600);
    const cbd = cx > -820 && cx < 680 && cz > 760 && cz < 2110, office = cc === 'office' || cc === 'commercial' || cc === 'hotel' || cc === '', chance = cbd ? (office ? (hgt > 34 ? 0.84 : hgt > 13 ? 0.38 : 0) : tall ? 0.55 : 0) : tall ? 0.7 : 0;
    if ((!kgv && r() < chance && b.bm !== 'brick' && b.bm !== 'concrete') || b.bm === 'glass') { style = 2; const q = r(); variant = cbd ? [0, 0, 0, 0, 5, 5, 7, 7, 2, 2, 3, 1, 6][(q * 13) | 0] : (q * 8) | 0; const pal = cbd && r() < 0.8 ? BLUES : GLASS; wall = pal[(r() * pal.length) | 0]; cellW = 1.6; const f = FACE[b.n]; if (f) { variant = f[0]; wall = f[1]; } }
    else if (shed || b.bm === 'metal') { variant = 3; wall = SHED[(r() * SHED.length) | 0]; cellW = 8; }
    else if (cc === 'apartments' || cc === 'residential' || cc === 'hotel' || (cc === '' && hgt > 12 && r() < 0.3)) { variant = 4; wall = RENDER[(r() * RENDER.length) | 0]; }
    else if (b.bm === 'brick' || (!b.bm && hgt < 24 && r() < 0.5)) { variant = 1; wall = BRICK[(r() * BRICK.length) | 0]; }
    else if (r() < 0.5) { variant = 0; wall = CONC[(r() * 8) | 0]; } else { variant = 2; wall = RENDER[(r() * RENDER.length) | 0]; }
    if (b.wc && style === 3) wall = hexOf(b.wc);
    seed = variant * 10 + 0.5 + r() * 9; bh = hgt;
    const wb = b.mh ? base + b.mh : yb;
    if (!shed && style === 3 && rectish && hgt < 22 && !b.mh && !(b.holes && b.holes.length) && (GABLED[b.rs] || HIPPED[b.rs] || b.rs === 'skillion')) {   // tagged pitched roof on a hall, church or shop
      const rise = Math.min(b.rs === 'skillion' ? 2 : 4.5, Math.min(o.a1 - o.a0, o.b1 - o.b0) * 0.28, hgt * 0.4), eave = yt - rise, tile = b.rm === 'roof_tiles' || b.rm === 'tiles' || b.rm === 'slate';
      walls(p, wb, eave, wall, 3, cellW); pitched(o, eave, rise, 0.4, b.rc ? hexOf(b.rc) : ra(tile ? TILE[(r() * TILE.length) | 0] : IRON[(r() * IRON.length) | 0]), tile ? 5 : 4, roofMode(b.rs, false), wall, 0);
      continue;
    }
    if (shed && rectish && !b.mh && !(b.holes && b.holes.length)) {      // low-pitch iron roof
      const rise = Math.min(2.4, Math.min(o.a1 - o.a0, o.b1 - o.b0) * 0.11), eave = yt - rise;
      walls(p, wb, eave, wall, 3, cellW); pitched(o, eave, rise, 0.3, b.rc ? hexOf(b.rc) : ra(IRON[(r() * 3) | 0]), 4, roofMode(b.rs, true), wall, 0);
      continue;
    }
    walls(p, wb, yt, wall, style, cellW);
    for (const h of (b.holes || [])) walls(h, wb, yt, wall, style, cellW);
    const par = hgt > 7 ? 0.55 : 0.12, yr = yt - par, roofc = b.rc ? hexOf(b.rc) : ra([0x8f8f8c, 0xa9a7a1, 0x77797b, 0x9c9891][(r() * 4) | 0]);
    const all = p.concat(...(b.holes || [])), tris = THREE.ShapeUtils.triangulateShape(p.map(q => new THREE.Vector2(q[0], q[1])), (b.holes || []).map(h => h.map(q => new THREE.Vector2(q[0], q[1]))));
    for (const t of tris) poly([t[0], t[2], t[1]].map(k => [all[k][0], yr, all[k][1]]), roofc, 6, [t[0], t[2], t[1]].map(k => [all[k][0], all[k][1]]));
    // rooftop plant
    if (hgt > 30 && area > 300) {
      const s = Math.sqrt(area) * 0.22, ph = 3 + r() * 3;
      if ([[-s, -s * .7], [s, -s * .7], [s, s * .7], [-s, s * .7]].every(k => inPoly(p, cx + o.ax * k[0] + o.bx * k[1], cz + o.az * k[0] + o.bz * k[1]))) box(cx, cz, o.ax, o.az, s, s * 0.7, yr, yr + ph, 0x8d9092, 11);
    }
    if (area > 180 && hgt > 7) for (let i = 0, n = 1 + (r() * 4 | 0); i < n; i++) {
      const x = cx + (r() - 0.5) * (o.a1 - o.a0) * 0.6 * o.ax + (r() - 0.5) * (o.b1 - o.b0) * 0.6 * o.bx, z = cz + (r() - 0.5) * (o.a1 - o.a0) * 0.6 * o.az + (r() - 0.5) * (o.b1 - o.b0) * 0.6 * o.bz;
      if (inPoly(p, x, z) && !(b.holes || []).some(h => inPoly(h, x, z))) box(x, z, o.ax, o.az, 0.9 + r() * 0.8, 0.6 + r() * 0.4, yr, yr + 0.9 + r() * 0.7, 0xa7aaab, 11);
    }
    // street awnings on shops
    if (style === 3 && variant < 3 && hgt < 42 && !b.mh && (cc === 'retail' || cc === 'commercial' || b.n)) {
      const ac = AWN[(r() * AWN.length) | 0];
      for (let i = 0; i < p.length; i++) {
        const a = p[i], q = p[(i + 1) % p.length], dx = q[0] - a[0], dz = q[1] - a[1], L = Math.hypot(dx, dz); if (L < 6 || b.front) continue;
        let nx = dz / L, nz = -dx / L; const mx = (a[0] + q[0]) / 2, mz = (a[1] + q[1]) / 2; if (inPoly(p, mx + nx * 0.6, mz + nz * 0.6)) { nx = -nx; nz = -nz; }
        if (!nearRoad(mx + nx * 5, mz + nz * 5, 9)) continue;
        const y = base + 3.42, d = 2.3, A1 = [a[0] + nx * d, y, a[1] + nz * d], Q1 = [q[0] + nx * d, y, q[1] + nz * d];
        poly([[a[0], y, a[1]], [q[0], y, q[1]], Q1, A1], 0x3a3c3f, 0);
        poly([[A1[0], y - 0.32, A1[2]], [Q1[0], y - 0.32, Q1[2]], Q1, A1], ac, 0);
      }
    }
  }

  const mat = MATS ? MATS.main : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
  if (!MATS) mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, buildingUniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 info; attribute float bh; varying vec4 vInfo; varying vec3 vWp; flat varying float vBh; flat varying float vSeed; flat varying float vSt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = position; vInfo = info; vBh = bh; vSeed = info.w; vSt = info.z;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vInfo; varying vec3 vWp; flat varying float vBh; flat varying float vSeed; flat varying float vSt; uniform float uNight, uClock, uLate, uGold; uniform vec3 uSunD; float bGlass; float bLit; float bRo; float bMe; float bGm; vec2 bPanel; float bJit; vec3 bLitC; vec3 bGlow; float bKind;
      vec3 hue3(float h){ return clamp(abs(fract(h + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
      float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float aa(float period, float coord){ return 1.0 - smoothstep(0.3 * period, 0.9 * period, fwidth(coord)); }
      float bFh; float bFy; float bCw;      // the storey behind this spot of an office wall: its height, and how far above its floor the spot is (0: no room is worked out here)
      // is the light of one office room on at this hour (e: the hour, counted on past midnight)
      float officeOn(vec2 cell, float seed, float bld, float e){
        float r1 = h21(cell + seed * 3.7), r2 = h21(cell * 1.3 + seed), r3 = h21(cell.yx * 2.1 + seed * 0.7), blip = h21(cell + seed * 2.1 + floor(uClock / 7.0 + r2));
        float leave = 16.8 + 5.2 * r2 * r2 * (0.6 + 0.8 * bld), come = 28.8 + 3.4 * r3;           // going home: most by seven, a few near ten; and the early starters
        float on = step(r1, 0.72) * max(step(e, leave), step(come, e));
        float fl = h21(vec2(cell.y, seed * 1.7)), start = 18.8 + 6.5 * h21(vec2(cell.y * 1.9, seed)) + 0.5 * r3;      // the cleaners: this floor's turn, then room by room
        on = max(on, step(fl, 0.6) * step(start, e) * step(e, start + 0.35));
        on = max(on, step(r1, mix(0.01, 0.1, bld * bld)));                                       // left on all night: security, plant, a forgotten switch
        if (fl < 0.03) on = max(on, step(r1, 0.8));                                              // a floor that works all night
        return max(on, step(blip, 0.006)) * step(0.1, bld);                                      // a short visit; and some buildings are empty at night
      }
      // The ceiling lights of an office floor: narrow fittings (1.2 m by 0.3 m) every 3 m, in three rows 1.5, 4.5 and 7.5 m behind the glass. Each has its own switch.
      // After hours a floor is dark (mode 0), has a light or two left on (1), is fully lit (2), or each room keeps its own hours (3).
      float ceilOn(vec2 id, float F, float seed, float bld, float e, float mode){
        if (mode < 0.5) return 0.0; if (mode < 1.5) return step(h21(id * 1.7 + vec2(F, seed)), 0.06) * step(0.1, bld); if (mode < 2.5) return step(0.1, bld);
        return officeOn(vec2(id.x + id.y * 17.0, F), seed, bld, e);
      }
      // how much light the fittings throw on a spot of the room (x along the wall, y above the floor, z behind the glass); ch: the ceiling's height
      float roomE(vec3 p, float ch, float F, float seed, float bld, float e, float mode){
        float fi = floor(p.x / 3.0), r = clamp(floor(p.z / 3.0), 0.0, 2.0), E = 0.0, h = max(0.4, ch - p.y);
        for (int j = -1; j <= 1; j++) { vec2 id = vec2(fi + float(j), r), c = (id + 0.5) * 3.0 - p.xz; E += ceilOn(id, F, seed, bld, e, mode) * h / pow(dot(c, c) + h * h, 1.5); }
        for (int j = -1; j <= 1; j += 2) { float r2 = r + float(j); if (r2 < 0.0 || r2 > 2.0) continue; vec2 id = vec2(fi, r2), c = (id + 0.5) * 3.0 - p.xz; E += ceilOn(id, F, seed, bld, e, mode) * h / pow(dot(c, c) + h * h, 1.5); }
        return E * 7.5;
      }
      vec3 brick(vec3 c, float u, float v, float seed){
        vec2 b = vec2(u / 0.46, v / 0.172); b.x += 0.5 * mod(floor(b.y), 2.0); vec2 f = fract(b);
        float mortar = 1.0 - step(0.05, f.x) * step(0.14, f.y), tone = 0.8 + 0.4 * h21(floor(b) + seed);
        return mix(c * 0.96, mix(c * tone, vec3(0.74, 0.71, 0.66), mortar), aa(0.172, v));
      }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      bGlass = 0.0; bLit = 0.0; bFh = 0.0; bFy = 0.0; bCw = 0.0; bRo = -1.0; bMe = -1.0; bGm = 0.0; bPanel = vec2(0.0); bJit = 0.0; bLitC = vec3(1.0, 0.8, 0.52); bGlow = vec3(0.0); bKind = 0.0;
      {
        float st = floor(vSt + 0.5), seed = vSeed, variant = floor(seed / 10.0), u = vInfo.x, v = vInfo.y;
        vec3 base = diffuseColor.rgb; vec2 cell = vec2(0.0);
        if (st == 1.0 || st == 7.0) {                                   // house walls
          float stilt = max(0.0, mod(vBh, 10.0) - 2.0), Hw = floor(vBh / 10.0) / 10.0, y = v - stilt; vec3 wallc = base;
          if (variant < 0.5) base *= mix(0.93, 0.72 + 0.28 * smoothstep(0.0, 0.3, fract(v / 0.2)), aa(0.2, v));
          else if (variant < 1.5) base = brick(base, u, v, seed);
          else base *= 0.95 + 0.07 * h21(floor(vec2(u, v) * 0.7) + seed);
          if (st == 1.0 && y > 0.0 && y < Hw) {
            float n = max(1.0, floor(Hw / 2.8 + 0.5)); vec2 q = vec2(u / 2.8, y * n / Hw); cell = floor(q); q = fract(q);
            float hh = h21(cell + seed), door = step(0.84, hh) * step(cell.y, 0.5), has = step(hh, 0.76) * (1.0 - door);
            float fr = step(0.24, q.x) * step(q.x, 0.76) * step(0.31, q.y) * step(q.y, 0.81);
            float gl = step(0.275, q.x) * step(q.x, 0.725) * step(0.345, q.y) * step(q.y, 0.775) * step(0.014, abs(q.x - 0.5)) * step(0.012, abs(q.y - 0.56));
            base = mix(base, variant < 1.5 ? vec3(0.9, 0.89, 0.85) : vec3(0.22, 0.23, 0.25), fr * has);
            bGlass = gl * has; bKind = 1.0;
            float dr = step(0.34, q.x) * step(q.x, 0.66) * step(q.y, 0.74);
            base = mix(base, mix(vec3(0.42, 0.11, 0.09), vec3(0.1, 0.22, 0.3), step(0.5, fract(hh * 37.0))), dr * door);
          }
          if (v < stilt && variant < 0.5) { float k = aa(0.16, u); base = mix(vec3(0.2, 0.19, 0.17), wallc * 0.78, step(0.3, fract(u / 0.12)) * k + 0.7 * (1.0 - k)); }
          else if (y < 0.22 && variant > 0.5) base = vec3(0.5, 0.49, 0.47);
          base = mix(base, vec3(0.06, 0.09, 0.12), bGlass);
        } else if (st == 3.0) {                                         // masonry and precast
          float Hb = vBh; bGm = 0.5;
          if (variant > 2.5 && variant < 3.5) {                         // steel shed
            base *= mix(0.93, 0.84 + 0.16 * step(0.5, fract(u / 0.3)), aa(0.3, u));
            float bay = fract(u / 8.0), dr = step(0.18, bay) * step(bay, 0.7) * step(0.0, v) * step(v, min(4.4, Hb - 1.2)) * step(h21(vec2(floor(u / 8.0), seed)), 0.62);
            base = mix(base, vec3(0.4, 0.42, 0.44) * (0.82 + 0.18 * step(0.5, fract(v / 0.28))), dr);
            cell = vec2(floor(u / 8.0), 1.0);
          } else {
            float p1 = h21(vec2(seed, 1.37)), p2 = h21(vec2(seed, 7.71)), p3 = h21(vec2(seed, 13.3));
            float cw = variant > 3.5 ? 3.2 : (p1 < 0.3 ? 1.6 : p1 < 0.6 ? 2.4 : p1 < 0.85 ? 3.2 : 4.8), fh = variant > 3.5 ? 3.1 : 3.4 + 0.5 * p2;
            vec2 q = vec2(u / cw, (v - 3.4) / fh + 1.0); cell = floor(q); q = fract(q); if (v > 3.4) { bFh = fh; bFy = q.y * fh; bCw = cw; }
            float upper = step(3.4, v) * step(v, Hb - 0.9);
            if (variant > 3.5) {                                        // apartments with balconies
              float open = step(0.07, q.x) * step(q.x, 0.93);
              base = mix(base, base * 0.5, step(0.07, q.y) * step(q.y, 0.86) * open * upper);
              bGlass = step(0.38, q.y) * step(q.y, 0.82) * step(0.13, q.x) * step(q.x, 0.87) * step(0.012, abs(q.x - 0.5)) * upper; bKind = 1.0;
              base = mix(base, vec3(0.62, 0.68, 0.72), step(0.07, q.y) * step(q.y, 0.34) * open * upper * 0.8);
              base = mix(base, vec3(0.84, 0.84, 0.82), step(q.y, 0.07) * upper);
            } else {
              if (variant > 0.5 && variant < 1.5) { base = brick(base, u, v, seed); base = mix(base, vec3(0.72, 0.7, 0.66), step(q.y, 0.06) * step(3.4, v)); }
              else if (variant < 0.5) base *= (0.92 + 0.12 * h21(cell + seed)) * (1.0 - 0.28 * (1.0 - step(0.012, q.x) * step(0.014, q.y)) * aa(0.16, u));
              else base = mix(base, base * 0.7, step(q.y, 0.13) * step(3.4, v));
              // window shape differs from building to building: punched, ribbon, tall slot, square, deep-set
              float x0 = 0.16, x1 = 0.84, y0 = 0.28, y1 = 0.82;
              if (p3 < 0.22) { x0 = -0.1; x1 = 1.1; y0 = 0.3; y1 = 0.74; }                 // ribbon windows right across
              else if (p3 < 0.42) { x0 = 0.3; x1 = 0.7; y0 = 0.1; y1 = 0.92; }            // tall slots between piers
              else if (p3 < 0.6) { x0 = 0.08; x1 = 0.92; y0 = 0.22; y1 = 0.88; }          // big panes, thin frame
              else if (p3 < 0.76) { x0 = 0.26; x1 = 0.74; y0 = 0.34; y1 = 0.74; }         // small square windows
              float fr = step(x0, q.x) * step(q.x, x1) * step(y0, q.y) * step(q.y, y1);
              float gl = step(x0 + 0.025, q.x) * step(q.x, x1 - 0.025) * step(y0 + 0.025, q.y) * step(q.y, y1 - 0.025) * step(0.012, abs(q.x - 0.5) + step(p2, 0.5));
              if (p3 >= 0.22 && p3 < 0.42 && variant < 0.5) base = mix(base, base * 0.86, step(abs(q.x - 0.5), 0.26));      // recessed strip behind the slots
              base = mix(base, p2 < 0.3 ? vec3(0.78, 0.76, 0.72) : vec3(0.17, 0.18, 0.2), fr * upper); bGlass = gl * upper; bPanel = cell + seed; bJit = 0.5;
              if (h21(vec2(seed, 31.0)) < 0.35) base = mix(base, base * 0.8, step(0.93, q.x) * upper);                       // expressed piers
            }
            float bay = fract(u / 6.4), bid = floor(u / 6.4);          // street level: shopfronts and fascia
            float shop = step(0.45, v) * step(v, 2.95) * step(0.05, bay) * step(bay, 0.95) * step(0.012, abs(fract(u / 1.6) - 0.5));
            vec3 fc = fract(seed) < 0.35 ? 0.05 + 0.22 * vec3(h21(vec2(bid, seed)), h21(vec2(bid, seed + 3.1)), h21(vec2(bid, seed + 7.7))) : vec3(0.2, 0.21, 0.22);
            base = mix(base, fc, step(2.95, v) * step(v, 3.4));
            bGlass = max(bGlass, shop * 0.9);
            if (v < 3.4) cell = vec2(bid, 0.0);
          }
          base = mix(base, vec3(0.07, 0.10, 0.13), bGlass);
        } else if (st == 2.0) {                                         // curtain wall: eight makes, each with its own panel size
          float Hb = vBh, p1 = h21(vec2(seed, 1.37)), p2 = h21(vec2(seed, 7.71)), p3 = h21(vec2(seed, 13.3));
          float pw = p1 < 0.25 ? 1.2 : p1 < 0.55 ? 1.5 : p1 < 0.8 ? 1.8 : 2.4, fh = 3.6 + 0.6 * p2;
          vec2 q = vec2(u / pw, v / fh), id = floor(q), f = fract(q); bGm = 0.92; bRo = -1.0; bFh = fh; bFy = f.y * fh;
          float crown = step(Hb - (2.4 + 3.0 * p3), v), lobby = step(v, fh * 1.35);
          vec3 glassc = min(mix(vec3(dot(base, vec3(0.33))), base, 0.85) * 1.6 + 0.015, vec3(0.9)), lightc = p3 < 0.5 ? vec3(0.84, 0.84, 0.82) : p3 < 0.8 ? vec3(0.8, 0.76, 0.68) : vec3(0.62, 0.64, 0.66), solid = vec3(0.0); float sol = 0.0;
          float mull = step(0.04, f.x) * step(0.028, f.y), sp = step(f.y, 0.22);
          if (variant < 0.5) { mull = step(0.018, f.x) * step(0.012, f.y); sp = 0.0; glassc *= 0.92 + 0.16 * h21(id + seed); }                       // flush mirror glass
          else if (variant < 1.5) { sol = step(f.y, 0.34); solid = lightc; sp = 0.0; }                                                                 // light bands between ribbon windows
          else if (variant < 2.5) { sol = step(abs(fract(q.x / 2.0) - 0.5), 0.06); solid = lightc; }                                                   // vertical fins
          else if (variant < 3.5) { sol = max(step(abs(fract(q.x / 2.0) - 0.5), 0.09), step(f.y, 0.2)); solid = lightc; sp = 0.0; }                   // light frame, glass infill
          else if (variant < 4.5) { float fl = mod(id.y, 2.0); sol = step(f.y, 0.46); solid = mix(lightc, vec3(0.08, 0.09, 0.1), fl); sp = 0.0; }      // striped floors
          else if (variant < 5.5) { float k = h21(id + seed * 1.9); glassc = mix(glassc * 0.62, glassc * 1.25 + vec3(0.0, 0.02, 0.05), step(0.33, k) * (0.5 + 0.5 * step(0.66, k))); sp *= 0.5; }   // mosaic of tinted panels
          else if (variant < 6.5) { float col = step(0.5, fract(q.x / 6.0)); sol = col * step(0.5, p2 + 0.2); solid = mix(glassc * 0.35, lightc * 0.8, step(0.5, p3)); }  // wide vertical ribbons
          else { sol = step(mod(id.y, 9.0), 0.5) * step(0.5, id.y); solid = vec3(0.34, 0.35, 0.36) * (0.8 + 0.2 * step(0.5, fract(v / 0.3))); glassc *= 0.7; }             // dark glass, plant floors
          base = mix(glassc * 0.42, glassc, mull); base = mix(base, base * 0.7 + 0.02, sp * mull);
          bGlass = mull * (1.0 - 0.45 * sp);
          base = mix(base, solid, sol); bGlass *= 1.0 - sol;
          base = mix(base, vec3(0.5, 0.52, 0.53) * (0.78 + 0.22 * step(0.5, fract(v / 0.35))), crown); bGlass *= 1.0 - crown;
          if (lobby > 0.5) { float lf = fract(u / (pw * 2.0)); base = mix(vec3(0.12, 0.13, 0.15), glassc * 0.8, step(0.03, lf)); bGlass = step(0.03, lf) * step(0.4, v); base = mix(base, vec3(0.1, 0.12, 0.14), step(v, 0.4)); }
          cell = vec2(floor(u / (pw * 2.0)), id.y); bPanel = id + seed; bJit = 1.0;
          // feature lighting after dark: a lit crown, a wash below it, and on some towers thin vertical lines
          float cf = h21(vec2(seed, 21.7));
          if (Hb > 62.0 && cf < 0.48) {
            float ck = fract(cf * 7.3); vec3 lc = ck < 0.28 ? vec3(1.0, 0.78, 0.46) : ck < 0.5 ? vec3(0.85, 0.93, 1.0) : ck < 0.7 ? vec3(0.14, 0.3, 1.0) : ck < 0.82 ? vec3(0.1, 0.8, 0.85) : ck < 0.92 ? vec3(1.0, 0.14, 0.2) : hue3(uClock / 70.0);
            bGlow = lc * (crown * 1.5 + 0.22 * smoothstep(Hb * 0.86, Hb, v) + (cf < 0.26 ? 1.1 * step(abs(fract(u / (pw * 10.0)) - 0.5), 0.012) : 0.0));
          }
        } else if (st == 12.0) {                                        // the named skyscrapers
          float k = floor(seed), Hb = vBh, home = (k == 3.0 || k == 4.0 || k == 5.0 || k == 6.0 || k == 9.0) ? 1.0 : 0.0, fh = home > 0.5 ? 3.3 : 3.9, pw = k == 10.0 ? 3.0 : 1.5;
          vec2 q = vec2(u / pw, v / fh), id = floor(q), f = fract(q); bGm = 0.95; bJit = 1.0; bPanel = id + seed; cell = vec2(floor(u / (pw * 2.0)), id.y); bKind = home; bFh = fh; bFy = f.y * fh; bCw = pw * 2.0;
          vec3 g = min(mix(vec3(dot(base, vec3(0.33))), base, 0.85) * 1.75 + 0.012, vec3(0.9)) * (0.9 + 0.2 * h21(id + seed)), solid = vec3(0.8, 0.81, 0.81); float sol = 0.0;
          float mull = mix(1.0, step(0.035, f.x), aa(pw, u)) * mix(0.96, step(0.03, f.y), aa(fh, v));
          if (k == 0.0) { sol = step(f.y, 0.085); solid = g * 0.5 + 0.06; }
          else if (k == 1.0) { float d1 = abs(fract((u + v * 0.2) / 52.0) - 0.5), d2 = abs(fract((u - v * 0.13) / 61.0) - 0.5); sol = max(step(f.y, 0.06) * 0.7, max(step(d1, 0.005), step(d2, 0.004))); solid = g * 0.4 + 0.2; }
          else if (k == 2.0) { sol = step(f.x, 0.2); solid = vec3(0.1, 0.085, 0.075); g *= 0.62; }
          else if (k == 15.0) { float w = fract(u / 9.0); sol = max(step(f.x, 0.1), step(w, 0.035)); solid = mix(vec3(0.16, 0.24, 0.36), vec3(0.5, 0.58, 0.68), step(w, 0.035)); g *= 0.72 + 0.1 * step(f.y, 0.12); }      // deep blue glass with pale upright bars
          else if (k == 3.0 || k == 4.0) { g *= 0.75; sol = step(f.y, 0.05); solid = vec3(0.7); if (k == 4.0) sol = max(sol, step(abs(fract(u / 9.0) - 0.5), 0.05)); }
          else if (k == 5.0) { sol = step(f.y, 0.1); solid = vec3(0.45, 0.5, 0.54); }
          else if (k == 6.0) { sol = step(f.y, 0.07); solid = vec3(0.72, 0.76, 0.78); }
          else if (k == 7.0) { float wx = fract(u / 2.4); sol = 1.0 - step(0.3, wx) * step(wx, 0.8) * step(0.3, f.y) * step(f.y, 0.82); solid = base; g = vec3(0.12, 0.17, 0.2); }
          else if (k == 8.0) { sol = step(f.y, 0.05); solid = g * 0.35; }
          else if (k == 9.0) { sol = step(abs(fract(u / 7.5) - 0.5), 0.08); solid = vec3(0.82, 0.82, 0.79); g = vec3(0.16, 0.2, 0.22); }
          else if (k == 11.0) { float wx = fract(u / 3.0); sol = 1.0 - step(0.2, wx) * step(wx, 0.86) * step(0.26, f.y) * step(f.y, 0.9); solid = base; g = vec3(0.12, 0.26, 0.38); }
          else if (k == 14.0) { sol = step(f.y, 0.06); solid = g * 0.45; g *= 1.05; }
          else if (k == 13.0) { sol = step(f.y, 0.1); solid = vec3(0.6); }
          base = mix(g * 0.35, g, mull); bGlass = mull; base = mix(base, solid, sol); bGlass *= 1.0 - sol;
        } else if (st == 4.0) {                                         // corrugated iron
          base *= mix(0.93, 0.8 + 0.2 * abs(sin(u * 3.14159 / 0.24)), aa(0.24, u)); base *= 0.92 + 0.12 * h21(vec2(floor(u / 0.84), seed)); bRo = 0.42; bMe = 0.5;
        } else if (st == 5.0) {                                         // roof tiles
          vec2 t = vec2(u / 0.34, v / 0.38); t.x += 0.5 * mod(floor(t.y), 2.0);
          base *= mix(0.9, (0.7 + 0.3 * fract(t.y)) * (0.88 + 0.22 * h21(floor(t) + seed)), aa(0.38, v)); bRo = 0.7;
        } else if (st == 6.0) {                                         // flat roof
          base *= (0.9 + 0.13 * h21(floor(vec2(u, v) * 0.45) + seed)) * (0.93 + 0.07 * step(0.04, fract(u / 4.0)));
        } else if (st == 8.0) {                                         // battens under a verandah
          float k = aa(0.12, u); base = mix(vec3(0.2, 0.19, 0.17), base * 0.8, step(0.3, fract(u / 0.12)) * k + 0.7 * (1.0 - k));
        } else if (st == 9.0) {                                         // deck boards and steps
          base *= mix(0.85, 0.62 + 0.38 * step(0.3, fract(v / 0.19)), aa(0.19, v));
        } else if (st == 10.0) {                                        // balustrade
          float k = aa(0.14, u); base = mix(vec3(0.3, 0.29, 0.27), base, step(0.45, fract(u / 0.14)) * k + 0.6 * (1.0 - k));
        } else if (st == 11.0) {                                        // louvred plant
          base *= 0.8 + 0.2 * step(0.5, fract(v / 0.3 + 0.01)); bRo = 0.5; bMe = 0.4;
        }
        diffuseColor.rgb = base;
        {      // which windows are lit. Every window keeps its own hours. Offices: each desk has its own going-home time, the cleaners light a floor room by room, a few rooms stay lit all night, the early starters come in before dawn.
               // Homes: each household comes home, eats, and goes to bed at its own times, and each room does its part: living room all evening, kitchen until after dinner, bedroom the last while, bathroom in short visits.
          float bld = h21(vec2(seed, 4.2)), shop = (st == 3.0 && v < 3.4) ? 1.0 : 0.0, on = 0.0;
          float hr = uClock / 60.0, e = hr < 12.0 ? hr + 24.0 : hr;                                   // the hour, counted on past midnight (25 is 1 am)
          float r1 = h21(cell + seed * 3.7), r2 = h21(cell * 1.3 + seed), r3 = h21(cell.yx * 2.1 + seed * 0.7), k = h21(cell.yx + seed);
          float blip = h21(cell + seed * 2.1 + floor(uClock / 7.0 + r2));                             // a new number every seven minutes, for short visits
          if (shop > 0.5) on = (r1 < 0.22 || e < 17.5 + 4.5 * r2 || e > 30.0 + 2.0 * r3) ? 1.0 : 0.0;      // shops: closing time differs, some leave the window lit
          else if (bKind > 0.5) {
            vec2 home = st == 1.0 ? vec2(seed, 1.0) : vec2(floor(cell.x / 3.0), cell.y) + seed;       // a house is one household; in flats, three windows side by side
            float a1 = h21(home * 1.7), a2 = h21(home.yx * 2.3 + 1.1), a3 = h21(home + 5.3);
            float back = 16.5 + 3.0 * a1, bed = 21.0 + 3.5 * a2 * a2 + (a3 > 0.94 ? 2.5 : 0.0), wake = 28.5 + 2.5 * a3;      // home from work, bedtime (a few stay up late), getting up
            float up = step(back, e) * step(e, bed);
            if (r1 < 0.36) on = step(back + 0.3 * r2, e) * step(e, bed - 0.3 * r2);                   // living room
            else if (r1 < 0.5) on = step(back + 0.2, e) * step(e, min(bed, 19.8 + 1.4 * r2));         // kitchen
            else if (r1 < 0.8) on = step(bed - 0.3 - 1.6 * r2 * r2, e) * step(e, bed + 0.1 * r3);     // bedroom
            else on = up * step(blip, 0.07);                                                         // bathroom and hall
            on = max(on, up * step(blip, 0.012));
            if (r1 >= 0.36) on = max(on, step(wake, e) * step(e, wake + 1.2) * step(r3, 0.7));        // the morning: kitchen, bathroom, bedroom
            on = max(on, step(blip, 0.004)) * step(0.12, a3);                                        // someone up in the night; and some households are away
          } else {
            on = officeOn(cell, seed, bld, e);
          }
          float bc = h21(vec2(seed, 9.1)); vec3 tone = bc < 0.6 ? vec3(1.0, 0.68, 0.34) : bc < 0.82 ? vec3(1.0, 0.86, 0.62) : bc < 0.92 ? vec3(0.78, 0.9, 1.0) : vec3(0.84, 1.0, 0.9);
          if (bKind > 0.5) { tone = k < 0.08 ? vec3(0.45, 0.6, 1.0) : mix(vec3(1.0, 0.7, 0.4), vec3(1.0, 0.86, 0.66), k); if (k < 0.08) tone *= 0.75 + 0.5 * h21(cell + floor(uClock * 18.0)); }      // a television flickers
          bLitC = tone * (0.16 + 0.95 * k * k); bLit = bGlass * on * smoothstep(0.02, 0.22, uNight);
          if (bFh > 0.0 && shop < 0.5 && bGlass > 0.01 && (uNight > 0.02 || bKind < 0.5)) {
            // An office floor: the glass shows the room behind it. The look goes in through the glass to the ceiling, the floor or the back wall;
            // what it meets is as bright as the ceiling lights make it there, and a fitting that is on is seen as itself.
            vec3 Pv = -vViewPosition, dv = normalize(Pv), Nv = normalize(vNormal); if (dot(Nv, dv) > 0.0) Nv = -Nv;
            vec3 Uv = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), Tv = normalize(cross(Uv, Nv)); if (dFdx(u) * dot(Tv, dFdx(Pv)) + dFdy(u) * dot(Tv, dFdy(Pv)) < 0.0) Tv = -Tv;
            vec3 d = vec3(dot(dv, Tv), dot(dv, Uv), max(0.05, dot(dv, -Nv)));
            if (bKind > 0.5 && uNight <= 0.02) { } else if (bKind > 0.5) {      // a flat: one room behind each window, with its own ceiling light; some have the curtains drawn
              float ch = bFh - 0.6, D = 4.4, lx = u - cell.x * bCw, fy = min(bFy, ch - 0.02), L = 0.38, sharp = aa(1.5, u); vec2 c = vec2(bCw * 0.5, 2.0);
              if (sharp > 0.01) {
                float tz = D / d.z, ty = d.y > 0.0 ? (ch - fy) / d.y : fy / max(1e-4, -d.y), tx = d.x > 0.0 ? (bCw - lx) / d.x : lx / max(1e-4, -d.x), t = min(tz, min(ty, tx)); vec3 q3 = vec3(lx, fy, 0.0) + d * t;
                float h = max(0.4, ch - q3.y), E = 5.0 * h / pow(dot(q3.xz - c, q3.xz - c) + h * h, 1.5), Ln;
                if (ty <= t && d.y > 0.0) Ln = length(q3.xz - c) < 0.22 ? 3.0 : 0.6 / pow(dot(q3.xz - c, q3.xz - c) + 1.44, 1.5) + 0.05;      // the ceiling and the fitting
                else if (ty <= t) Ln = E * (0.2 + 0.1 * h21(floor(q3.xz / 1.1) + cell + seed));      // the floor and furniture
                else Ln = E * (tx <= t ? 0.42 : 0.36 + 0.1 * step(0.5, fract(q3.x / bCw * 2.0 + r3)));      // side walls and the back wall
                if (r3 < 0.3) Ln = 0.3 * (0.93 + 0.07 * sin(u * 26.0)) * (0.7 + 0.3 * fy / ch);      // curtains drawn: an even glow, the folds just showing
                L = mix(L, Ln, sharp);
              }
              bLitC = tone * L * (0.6 + 0.6 * k); bLit = bGlass * on * smoothstep(0.02, 0.22, uNight) * (0.5 + 0.5 * d.z);
            } else {
            float F = cell.y, ch = bFh - 0.95, D = 9.0, fm = h21(vec2(F * 1.31, seed * 1.3 + 2.0)), f2 = h21(vec2(F * 0.77 + 5.0, seed));
            float mode = (e > 17.3 + 2.6 * f2 && e < 28.6 + 1.5 * f2) ? (fm < 0.3 ? 0.0 : fm < 0.52 ? 1.0 : fm < 0.6 ? 2.0 : 3.0) : 3.0;
            // L: the light of the lamps on what is seen; A: its own colour; dayL: what daylight through the glass shows of it
            float L = 0.0, fy = min(bFy, ch - 0.02), sharp = aa(1.5, u), dayL = 0.0; vec3 A = vec3(1.0);
            if (sharp > 0.01) {
              float tz = D / d.z, ty = d.y > 0.0 ? (ch - fy) / d.y : fy / max(1e-4, -d.y), t = min(tz, ty); vec3 p = vec3(u, fy, 0.0) + d * t;
              float furn = step(h21(vec2(F * 0.61 + 3.0, seed * 2.3)), 0.7);      // most floors are furnished, some are empty
              float td = (d.y < 0.0 && fy > 0.74) ? (fy - 0.74) / -d.y : 1e9; vec3 pd = vec3(u, fy, 0.0) + d * td; vec2 dc = floor(pd.xz / vec2(3.0, 2.25)), dl = abs(pd.xz - (dc + 0.5) * vec2(3.0, 2.25));      // desk tops, 74 cm up
              if (td < t && pd.z > 0.5 && furn > 0.5 && dl.x < 0.85 && dl.y < 0.4 && h21(dc + vec2(F, seed * 1.9)) < 0.72) {
                p = pd; A = mix(vec3(0.62, 0.6, 0.56), vec3(0.5, 0.36, 0.22), step(0.5, h21(vec2(F, seed * 3.1)))); float scr = step(dl.x, 0.3) * step(abs(dl.y - 0.22), 0.05); A = mix(A, vec3(0.05, 0.06, 0.08), scr);      // the desk, and the back of a screen on it
                L = roomE(p, ch, F, seed, bld, e, mode);
              } else if (ty < tz && d.y > 0.0) {      // the ceiling: tiles, and the fittings themselves
                vec2 id = floor(p.xz / 3.0), lc = abs(p.xz - (id + 0.5) * 3.0); float lamp = step(lc.x, 0.6) * step(lc.y, 0.15) * ceilOn(id, F, seed, bld, e, mode);
                L = mix(0.1 * roomE(vec3(p.x, ch - 1.2, p.z), ch, F, seed, bld, e, mode), 3.2, lamp); A = vec3(0.8);
              } else if (ty < tz) { L = roomE(p, ch, F, seed, bld, e, mode); A = vec3(0.2 + 0.16 * h21(floor(p.xz / vec2(1.6, 0.8)) + seed)) * vec3(0.9, 0.95, 1.05); }      // the floor: carpet
              else {      // the back wall: the core, doors and partitions, and shelves of files and books
                L = roomE(vec3(p.x, p.y, D - 0.3), ch, F, seed, bld, e, mode); A = vec3(0.34 + 0.12 * h21(vec2(floor(p.x / 2.4), F) + seed));
                float bay = floor(p.x / 1.2); if (furn > 0.5 && p.y < 2.1 && h21(vec2(floor(bay / 3.0), F * 1.7 + seed)) < 0.45) { float row = floor(p.y / 0.38), bk = h21(vec2(floor(p.x / 0.09), row + F * 7.0)); A = mix(vec3(0.16, 0.13, 0.1), 0.25 + 0.6 * hue3(bk * 3.0 + seed) * vec3(0.9, 0.8, 0.7), step(0.06, fract(p.y / 0.38)) * step(0.02, fract(p.x / 1.2)) * step(bk, 0.85)); }
              }
              if (bFy > ch) { L *= 0.35; A *= 0.5; }      // above the ceiling: the edge of the slab behind the glass
              dayL = exp(-p.z / 4.5) * sharp;
            }
            vec3 Lc = A * L;
            if (sharp < 0.99) Lc = mix(vec3(0.3 * roomE(vec3((floor(u / 1.5) + 0.5) * 1.5, 0.8, 2.2), ch, F, seed, bld, e, mode)), Lc, sharp);      // far off: the average of what the window shows
            float nt = smoothstep(0.02, 0.22, uNight);
            bLitC = tone * Lc * 1.3 * nt + A * dayL * 0.2 * (1.0 - nt); bLit = bGlass * (0.72 + 0.28 * d.z);      // clear glass: a little less comes out when it is seen at a slant; by day the room shows faintly in the daylight that falls in
            }
          }
          if (abs(seed - 777.0) < 0.5) { bLitC = vec3(1.0, 0.9, 0.72) * (0.5 + 0.35 * k); bLit = bGlass * uNight; }      // the airport terminals stay lit all night
        }
      }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (bRo >= 0.0) roughnessFactor = bRo; roughnessFactor = mix(roughnessFactor, bJit > 0.9 ? 0.035 : 0.07, bGlass);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif (bMe >= 0.0) metalnessFactor = bMe; metalnessFactor = mix(metalnessFactor, bGm, bGlass);')
      // a low sun sets the windows on its side of the city alight: only where its light really reaches (the shadow is already in directDiffuse)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nif (uGold > 0.0) { vec3 ir = reflectedLight.directDiffuse / max(material.diffuseColor, vec3(0.02)); vec3 sv = normalize((viewMatrix * vec4(uSunD, 0.0)).xyz); float gl = pow(max(dot(reflect(-geometryViewDir, normal), sv), 0.0), 5.0); reflectedLight.directSpecular += ir * vec3(1.0, 0.6, 0.3) * uGold * (bGlass * (0.3 + 1.1 * gl) + (1.0 - bGlass) * 0.06); }')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += bLitC * bLit * 1.25 + bGlow * uNight;')
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      #if defined( USE_ENVMAP )
      if (bGlass > 0.02 && bGm > 0.8) {       // glass towers mirror the sky above and the neighbouring buildings below
        vec3 wr = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix); vec2 dr = normalize(wr.xz + 1e-5); float slope = wr.y / max(0.05, length(wr.xz)), city = 0.0; vec3 cc = vec3(0.0);
        for (int i = 0; i < 2; i++) {
          float D = i == 0 ? 190.0 : 70.0, sz = i == 0 ? 34.0 : 26.0; vec2 hit = vWp.xz + dr * D; float al = dot(hit, vec2(-dr.y, dr.x)) + 0.37 * dot(hit, dr); float bid = floor(al / sz), hb = (i == 0 ? 34.0 : 14.0) + (i == 0 ? 120.0 : 60.0) * pow(h21(vec2(bid, float(i) + 3.0)), 1.6), y = vWp.y + slope * D;
          float m = 1.0 - smoothstep(hb - 1.5, hb + 1.5, y); float w = step(0.35, fract(y / 3.7)) * step(0.2, fract(al / 3.1)); float tn = 0.18 + 0.5 * h21(vec2(bid, 9.0 + float(i)));
          cc = mix(cc, vec3(0.92, 0.96, 1.0) * mix(tn, tn * 0.45, w * 0.8), m); city = max(city, m);
        }
        float lum = dot(radiance, vec3(0.3, 0.5, 0.2)); radiance = mix(mix(vec3(lum), radiance, 0.82) * mix(0.62, 1.05, smoothstep(0.0, 0.9, slope)), cc * (0.22 + 0.9 * lum) * mix(1.0, 0.25, uNight), city * 0.82);
      }
      #endif`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (bJit > 0.0 && bGlass > 0.5) normal = normalize(normal + (vec3(h21(bPanel), h21(bPanel + 3.1), h21(bPanel + 7.7)) - 0.5) * 0.022 * bJit);      // no two panes sit quite flat, so each catches the sky differently');
  };
  const out = { houses: nHouse, verandahs: nVer };
  if (!MATS) { MATS = { main: mat, over: mat.clone() }; MATS.over.onBeforeCompile = mat.onBeforeCompile; }
  for (const [k, B, key] of [['main', sets.main], ['over', sets.over], ...[...sq].map(([q, B]) => { const [key, k] = q.split('|'); return [k, B, key]; })]) {
    if (!B.n) continue;
    const ib = new THREE.InterleavedBuffer(B.v.slice(0, B.n), 14), geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0));
    geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(ib, 3, 3));
    geo.setAttribute('color', new THREE.InterleavedBufferAttribute(ib, 3, 6));
    geo.setAttribute('info', new THREE.InterleavedBufferAttribute(ib, 4, 9));
    geo.setAttribute('bh', new THREE.InterleavedBufferAttribute(ib, 1, 13));
    geo.setIndex(new THREE.BufferAttribute(B.i.slice(0, B.m), 1)); B.v = B.i = null;      // the working copies are large: let them go
    const mesh = new THREE.Mesh(geo, MATS[k]);
    mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'buildings-' + k; scene.add(mesh); if (key) mesh.userData.sq = key; else out[k] = mesh;
  }
  RH.clear(); return out;
}
