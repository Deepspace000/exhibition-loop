// What you see at footpath level: real shops in their real places (names and kinds from OpenStreetMap), awnings over the footpath,
// and the well-known old hotels and shops along the main streets, painted to match photographs of them.
import * as THREE from 'three';
import { hAt, rng, seedAt, inMap } from './world.js';
import { buildingGrid, streetGrid } from './nearby.js';
import { pick, settle } from './device.js';
import { KIND, LOBBY, LACE, SIGN, FONT, shopTexture, heroTexture } from './shoppaint.js';

// where: a building or place name, or [x, z]. s: storeys above the ground floor, w: wall, t: trim, v: verandah floors, a: arched windows, p: gable, m: brick, grd: no shops below
const HERO = [
  { where: 'Empire Hotel', s: 2, w: '#5b3b37', t: '#cdbb9e', v: 2, txt: 'EMPIRE HOTEL' },
  { where: 'The Wickham', s: 2, w: '#8f8c7a', t: '#5c6857', txt: 'THE WICKHAM' },
  { where: 'Royal George Hotel', s: 2, w: '#5e7f89', t: '#cfd8d8', txt: 'ROYAL GEORGE HOTEL' },
  { where: 'Prince Consort Hotel', s: 2, w: '#b5ae9f', t: '#f1ebdd', v: 2, p: 1, txt: 'PRINCE CONSORT HOTEL' },
  { where: [-1254.2, 459.2], s: 1, w: '#9b4c39', t: '#f0ebe0', v: 1, p: 1, m: 1, txt: 'NORMANBY HOTEL' },
  { where: 'Breakfast Creek Hotel', s: 1, w: '#d8b582', t: '#f3e3bd', a: 1, p: 1, txt: 'BREAKFAST CREEK HOTEL' },
  { where: 'Transcontinental', s: 1, w: '#6a2e34', t: '#efe5d5', v: 1, p: 1, txt: 'TRANSCONTINENTAL HOTEL' },
  { where: 'Lord Alfred Hotel', s: 1, w: '#927f6f', t: '#2c2523', v: 1, txt: 'LORD ALFRED HOTEL' },
  { where: 'Embassy Hotel', s: 3, w: '#a65b42', t: '#cba682', m: 1, txt: 'EMBASSY HOTEL' },
  { where: 'Stock Exchange Hotel', s: 1, w: '#6c8595', t: '#e2e8eb', txt: 'STOCK EXCHANGE HOTEL' },
  { where: 'Port Office Hotel', s: 1, w: '#24282d', t: '#dddcd5', v: 1, txt: 'PORT OFFICE HOTEL' },
  { where: 'Story Bridge Hotel', s: 1, w: '#7b3c33', t: '#efe7da', v: 1, txt: 'STORY BRIDGE HOTEL' },
  { where: 'Caxton Hotel', s: 1, w: '#ecd69c', t: '#37322c', p: 1, aw: 0xe0a91c, txt: 'CAXTON HOTEL' },
  { where: 'McWhirters', s: 4, w: '#bb8a4b', t: '#7d4b2d', m: 1, txt: 'McWHIRTERS' },
  { where: 'TC Beirne', s: 2, w: '#e6dfcb', t: '#b9ab8c', a: 1, txt: 'T. C. BEIRNE' },
  { where: 'Rowes Building', s: 2, w: '#d8caa8', t: '#f0e8d4', a: 1 },
  { where: 'Metro Arts', s: 4, w: '#a8644b', t: '#dcc6a4', a: 1, m: 1 },
  { where: 'Smellie & Co.', s: 2, w: '#9c5039', t: '#dcc09a', a: 1, m: 1 },
  { where: 'Harris Terrace', s: 1, w: '#dbd5c5', t: '#2e6b5b', v: 1, grd: 1 },
  { where: 'The Mansions', s: 2, w: '#a65b3d', t: '#e2cfaa', v: 2, a: 1, m: 1, grd: 1 },
  { where: 'Judith Wright Centre of Contemporary Arts', s: 2, w: '#5c443b', t: '#d3d8d6', m: 1, txt: 'JUDITH WRIGHT CENTRE' },
  { where: 'Macarthur Chambers', s: 10, w: '#cfb891', t: '#ead9b6' },
  { where: 'Hermes', s: 1, w: '#ebe0c2', t: '#f6efdc', aw: 0xe9ddbd },
  { where: 'Naval Offices', s: 1, w: '#cda765', t: '#7a5a3a', grd: 1 },
  { where: [-161.8, 1344.2], s: 4, w: '#8f4c3b', t: '#dccaa9', v: 3, m: 1, txt: "PEOPLE'S PALACE" },
  { where: [-91.3, 1599.6], s: 4, w: '#d8ccb1', t: '#efe6d0', a: 1, txt: 'REGENT' },
  { where: [214.7, 1707.5], s: 3, w: '#a35130', t: '#dab88e', a: 1, m: 1 },
  { where: 'Brisbane Arcade', s: 2, w: '#9a5b41', t: '#dcc9a5', m: 1, txt: 'BRISBANE ARCADE' },
  { where: 'Albion Hotel', s: 2, w: '#e9dfc6', t: '#b98a4a', v: 1, p: 1, txt: 'ALBION HOTEL' },
  { where: 'Hamilton Hotel', s: 2, w: '#efe9dc', t: '#8a5a3a', v: 1, p: 1, txt: 'HAMILTON HOTEL' },
  { where: 'Contessa', s: 1, w: '#7e4b36', t: '#c38d56', p: 1, m: 1, txt: 'KING GEORGE CHAMBERS' },
];
const BUSY = new Set(['Racecourse Road', 'Junction Road', 'Bonney Avenue', 'Melrose Avenue', 'Roma Street', 'George Street', 'Albert Street', 'Edward Street', 'Creek Street', 'Queen Street', 'Queen Street Mall', 'Brunswick Street Mall', 'Adelaide Street', 'Ann Street', 'Elizabeth Street', 'Charlotte Street', 'Mary Street', 'Margaret Street', 'Alice Street', 'Eagle Street', 'Turbot Street', 'Wickham Street', 'Wickham Terrace', 'Brunswick Street', 'Upper Roma Street', 'Caxton Street', 'Petrie Terrace', 'Kelvin Grove Road', 'Musgrave Road', 'Coronation Drive', 'Milton Road', 'Melbourne Street', 'Grey Street', 'Boundary Street', 'James Street', 'St Pauls Terrace', 'Constance Street', 'Main Street', 'Breakfast Creek Road', 'Felix Street', 'Market Street', 'William Street', 'Musk Avenue']);
const NOT = new Set(['house', 'detached', 'roof', 'carport', 'garage', 'shed', 'church', 'cathedral', 'chapel', 'temple', 'stadium', 'grandstand', 'train_station', 'shelter', 'service', 'school', 'hospital', 'parking', 'kindergarten', 'government', 'civic', 'terrace', 'residential', 'semidetached_house', 'toilets', 'transportation']);
const inner = (x, z) => x > -800 && x < 560 && z > 900 && z < 2120, AWN = [0x2f3336, 0x7a1f1c, 0x1f3f5c, 0x254a36, 0x3a3c3f, 0xcfcabd, 0x54585c];

// Before the buildings go up: choose the walls, so that buildings leave their own awnings off there and the old ones get their right height.
export function planFronts(S) {
  const B = buildingGrid(S), road = streetGrid(S), shops = S.streets.shops || [], plan = new Map(), byName = new Map(); S.frontNames = new Set(); S.fronts = [];
  const wallOf = (b, i, reach = [1.2, 4, 8, 13]) => {
    const p = b.p, a = p[i], q = p[(i + 1) % p.length], dx = q[0] - a[0], dz = q[1] - a[1], L = Math.hypot(dx, dz); if (L < 3.4) return null;
    let nx = dz / L, nz = -dx / L; if (B.at((a[0] + q[0]) / 2 + nx * 0.4, (a[1] + q[1]) / 2 + nz * 0.4) === b) { nx = -nx; nz = -nz; }
    const w = { b, i, a, q, L, nx, nz, shops: [] }; let m = null;       // the street it looks onto, with no other building in between
    for (const f of [0.5, 0.2, 0.8]) for (const d of reach) { const x = a[0] + dx * f + nx * d, z = a[1] + dz * f + nz * d, o = B.at(x, z); if (o && o.c !== 'roof') break; const r = road(x, z); if (r && r.d < 3.5) { const D = d + Math.max(0, r.d); if (!m || D < m.d) m = { d: D, ri: r.ri }; } }
    w.out = m; return m ? w : null;
  };
  const get = (b, i) => { let e = plan.get(b); if (!e) plan.set(b, e = new Map()); if (!e.has(i)) e.set(i, wallOf(b, i)); return e.get(i); };
  let put = 0;
  for (const [x, z, n, k] of shops) {       // each shop goes on the street wall nearest to where the map has it
    if (!inMap(x, z, 3)) continue; let best = null;
    for (const b of B.near(x, z, 24)) {
      if (b.lm || b.h < 3 || b.c === 'roof' || b.mh > 2) continue; const own = B.at(x, z) === b ? 6 : 0;
      for (let i = 0; i < b.p.length; i++) { const a = b.p[i], q = b.p[(i + 1) % b.p.length], dx = q[0] - a[0], dz = q[1] - a[1], L2 = dx * dx + dz * dz; if (L2 < 12) continue; const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2)), d = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z) - own; if (d > 24 || best && d >= best.s) continue; const w = get(b, i); if (!w) continue; const s = d + w.out.d * 0.25; if (!best || s < best.s) best = { s, w, t }; }
    }
    if (best) { best.w.shops.push({ t: best.t, n, k }); S.frontNames.add(n); put++; if (!byName.has(n)) byName.set(n, best.w.b); }
  }
  for (const b of S.buildings) {       // shopfronts without a known name, and office lobbies, on the other walls along the main streets
    if (b.lm || NOT.has(b.c) || b.h < 4.6 || b.mh > 2) continue; const cb = inner(b.p[0][0], b.p[0][1]); if (!cb && (b.c === '' || b.c === 'apartments') && b.h < 12) continue;
    for (let i = 0; i < b.p.length; i++) { const a = b.p[i], q = b.p[(i + 1) % b.p.length]; if (Math.hypot(q[0] - a[0], q[1] - a[1]) < 5) continue; const g = road((a[0] + q[0]) / 2, (a[1] + q[1]) / 2); if (!g || g.d > 13 || !BUSY.has(S.roads[g.ri].n) && !cb) continue; const w = get(b, i); if (w && (cb || BUSY.has(S.roads[w.out.ri].n))) w.plain = true; }
  }
  const named = new Map(); for (const b of S.buildings) if (b.n && !named.has(b.n)) named.set(b.n, b);
  let heroes = 0; for (const h of HERO) {
    const b = Array.isArray(h.where) ? B.at(...h.where) : named.get(h.where) || byName.get(h.where); if (!b || b.lm || b.hero) continue;
    b.hero = { ...h }; heroes++; b.h = Math.max(h.s * 3.8 + 4.4, Math.min(b.h, h.s * 4.6 + 5.5)); if (h.txt) b.n = undefined; for (let i = 0; i < b.p.length; i++) { const w = get(b, i); if (w) w.hero = b.hero; }
    if (![...(plan.get(b)?.values() || [])].some(w => w?.hero)) for (let i = 0; i < b.p.length; i++) { const w = wallOf(b, i, [1.2, 4, 8, 13, 19, 26]); if (w) { plan.get(b).set(i, w); w.hero = b.hero; } }       // set back from the street
  }
  for (const [b, e] of plan) for (const [i, w] of e) if (w && (w.shops.length || w.plain || w.hero)) { S.fronts.push(w); (b.front = b.front || new Set()).add(i); }
  S.frontPlan = { walls: S.fronts.length, shops: put, heroes };
}

const list = () => ({ p: [], n: [], u: [], c: [], i: [] });
function geometry(T) {
  const g = new THREE.BufferGeometry(), N = T.p.length / 3, nn = new Int8Array(N * 4); for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) nn[i * 4 + k] = Math.round(T.n[i * 3 + k] * 127);
  g.setAttribute('position', new THREE.Float32BufferAttribute(T.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 4, true)); if (T.u.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(T.u, 2));
  if (T.c.length) { const c = new Uint8Array(N * 4); for (let i = 0; i < N; i++) { for (let k = 0; k < 3; k++) c[i * 4 + k] = Math.round(T.c[i * 3 + k] * 255); c[i * 4 + 3] = 255; } g.setAttribute('color', new THREE.BufferAttribute(c, 4, true)); }
  g.setIndex(T.i); return g;
}
export function buildFronts(scene, S) {
  let r = rng(909); const F = list(), H = list(), A = list(), signs = [], heroes = [], mats = [], stats = { ...S.frontPlan, bays: 0, signs: 0, awnings: 0 }, col = new THREE.Color();
  const idx = (T, o) => T.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  const quad = (T, P, n, v) => { const o = T.p.length / 3; for (const q of P) { T.p.push(...q); T.n.push(...n); } T.u.push(v[0], v[1], v[2], v[1], v[2], v[3], v[0], v[3]); idx(T, o); };
  const face = (P, n, hex) => { const o = A.p.length / 3; col.setHex(hex); for (const q of P) { A.p.push(...q); A.n.push(...n); A.c.push(col.r, col.g, col.b); } idx(A, o); };
  for (const w of S.fronts) { r = rng(seedAt(w.a[0] + w.q[0] * 0.37, w.a[1] + w.q[1] * 0.37, 20));      // each wall draws from its own seed
    // u runs left to right as seen from the street; d is the distance out from the wall
    const R = [w.nz, -w.nx], fl = (w.q[0] - w.a[0]) * R[0] + (w.q[1] - w.a[1]) * R[1] > 0, left = fl ? w.a : w.q, L = w.L, N = [w.nx, 0, w.nz], h = w.hero, tall = w.b.h > 30;
    const at = (u, d, y) => [left[0] + R[0] * u + w.nx * d, y, left[1] + R[1] * u + w.nz * d], ground = u => { const q = at(u, 1, 0); return hAt(q[0], q[2]); };
    const box = (u0, u1, d0, d1, y0, y1, hex, drop = 0) => { const a = at(u0, d0, y0), b = at(u1, d0, y0), c = at(u1, d1, y0 - drop), d = at(u0, d1, y0 - drop), up = q => [q[0], q[1] + y1 - y0, q[2]]; face([d, c, up(c), up(d)], N, hex); face([up(d), up(c), up(b), up(a)], [0, 1, 0], hex); face([a, b, c, d], [0, -1, 0], hex); face([a, d, up(d), up(a)], [-R[0], 0, -R[1]], hex); face([c, b, up(b), up(c)], [R[0], 0, R[1]], hex); };
    const n = Math.max(1, Math.round(L / 5.6)), bw = L / n, bays = new Array(n).fill(null);
    for (const s of w.shops.sort((a, b) => a.t - b.t)) { const j = Math.min(n - 1, Math.max(0, Math.floor((fl ? s.t : 1 - s.t) * n))); for (let d = 0, k = -1; d < n && k < 0; d++) for (const e of [j + d, j - d]) if (k < 0 && e >= 0 && e < n && !bays[e]) { bays[k = e] = s; } }
    const fit = Math.max(0, Math.min(2.75, w.out.d - 0.7)), low = w.b.c === 'retail' || w.b.h < 16, yard = /car|fuel/.test(w.shops[0]?.k || ''), awn = !h?.grd && fit > 1 && (w.shops.length > 0 || h || low) && !yard && !(w.b.c === 'apartments' && !w.shops.length);
    const g = []; for (let j = 0; j < n; j++) g.push(ground((j + 0.5) * bw)); const hi = Math.max(...g), lo = Math.min(...g), level = hi - lo < 0.9, full = Math.min(3.35, w.b.h - 0.9), vs = fit > 1.2 ? h?.v || 0 : 0, mod = (r() * 5) | 0, ac = h?.aw ?? AWN[(r() * AWN.length) | 0], yA = j => (level ? hi : g[j]) + full;
    if (!h?.grd) for (let j = 0; j < n; j++) {
      const s = bays[j]; if (!s && !w.plain && !h) continue; const set = s ? KIND[s.k] || KIND.shop : h ? KIND.pub : low ? [...KIND.shop, 20, 18, 13, 30] : LOBBY, c = !s && !low && !h ? set[mod] : set[(r() * set.length) | 0], u0 = (c % 8) / 8, v1 = 1 - (c >> 3) / 4, e = 0.0012;
      quad(F, [at(j * bw + 0.06, 0.13, g[j] - 0.25), at((j + 1) * bw - 0.06, 0.13, g[j] - 0.25), at((j + 1) * bw - 0.06, 0.13, yA(j)), at(j * bw + 0.06, 0.13, yA(j))], N, [u0 + e, v1 - 0.25 + e, u0 + 0.125 - e, v1 - e]); stats.bays++;
      if (s) { const sw = Math.min(bw - 0.3, Math.max(2.4, 0.9 + s.n.length * 0.3)), m = (j + 0.5) * bw, d = awn ? fit + 0.06 : 0.22, y = yA(j) + (awn ? 0.1 : -0.3); signs.push({ t: s.n, P: [at(m - sw / 2, d, y - 0.29), at(m + sw / 2, d, y - 0.29), at(m + sw / 2, d, y + 0.29), at(m - sw / 2, d, y + 0.29)], N, st: SIGN[s.k === 'lease' ? 6 : (r() * SIGN.length) | 0] }); }
    }
    if (awn) { const run = (a, b, y) => box(a, b, 0.05, fit, y - 0.16, y + 0.34, ac); if (level) run(0, L, hi + full); else for (let j = 0; j < n; j++) run(j * bw, (j + 1) * bw, yA(j)); stats.awnings++; }
    if (!h) continue;
    let id = heroes.indexOf(h); if (id < 0) id = heroes.push(h) - 1; const W = parseInt(h.w.slice(1), 16), T = parseInt(h.t.slice(1), 16), top = lo + w.b.h + 0.9, y0 = h.grd ? lo - 0.2 : lo + full - 0.2, m = Math.max(1, Math.round(L / 9.6)), u0 = (id % 8) / 8, v1 = 1 - (id >> 3) / 4, part = L < 6 ? Math.max(1, Math.round(L / 3.2)) / 3 : 1;
    for (let j = 0; j < m; j++) quad(H, [at(j * L / m, 0.09, y0), at((j + 1) * L / m, 0.09, y0), at((j + 1) * L / m, 0.09, top), at(j * L / m, 0.09, top)], N, [u0 + 0.0005, v1 - 0.2498, u0 + 0.125 * part - 0.0005, v1 - 0.0002]);
    box(0, L, -0.3, 0.42, top, top + 0.22, T);
    if (h.p && L > 9) { const c = L / 2, k = Math.min(4.5, L * 0.22); face([at(c - k, 0.2, top), at(c + k, 0.2, top), at(c + k * 0.45, 0.2, top + 1.5), at(c - k * 0.45, 0.2, top + 1.5)], N, W); box(c - k * 0.5, c + k * 0.5, -0.1, 0.34, top + 1.45, top + 1.65, T); }
    if (h.txt && L > 8) { const sw = Math.min(L * 0.7, h.txt.length * 0.52), y = top + (h.p ? 0.75 : -0.62), hh = sw / 16, d = vs ? fit + 0.3 : 0.3; signs.push({ t: h.txt, P: [at(L / 2 - sw / 2, d, y - hh), at(L / 2 + sw / 2, d, y - hh), at(L / 2 + sw / 2, d, y + hh), at(L / 2 - sw / 2, d, y + hh)], N, st: [h.w, h.t], hero: 1 }); }
    if (vs) {        // verandahs over the footpath, with iron lace
      const b0 = h.grd ? lo + 3.4 : hi + full, fh = (top - 1.2 - b0) / h.s, k = Math.max(1, Math.round(L / 2.6)), q = Math.max(1, Math.round(L / 3.2));
      for (let s = 0; s < vs; s++) { const y = b0 + s * fh; box(0, L, 0.1, fit, y - 0.15, y + 0.12, T); for (let j = 0; j < k; j++) quad(F, [at(j * L / k, fit - 0.06, y + 0.14), at((j + 1) * L / k, fit - 0.06, y + 0.14), at((j + 1) * L / k, fit - 0.06, y + 1.1), at(j * L / k, fit - 0.06, y + 1.1)], N, LACE); }
      const yr = b0 + vs * fh; box(-0.1, L + 0.1, 0.1, fit + 0.2, yr, yr + 0.12, 0x8a8f90, 0.5); for (let j = 0; j <= q; j++) { const u = Math.min(L - 0.13, Math.max(0.01, j * L / q)); box(u, u + 0.12, fit - 0.2, fit - 0.08, ground(u) - 0.2, yr - 0.4, T); }
    }
  }
  const add = (T, mat, cast) => { if (!T.i.length) return; const m = new THREE.Mesh(geometry(T), mat); m.name = 'buildings-fronts'; m.receiveShadow = true; m.castShadow = !!cast; m.userData.cuttable = true; scene.add(m); };
  const lit = (t, glow, o) => { const m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: o.e || 0xffffff, emissiveIntensity: 0, roughness: o.r, alphaTest: o.a || 0, side: THREE.DoubleSide }); mats.push([m, glow]); return m; };
  add(F, lit(shopTexture(), 0.85, { e: 0xffe3b8, r: 0.35, a: 0.3 })); if (heroes.length) add(H, lit(heroTexture(heroes), 0.2, { e: 0xffd9a8, r: 0.85 }));
  add(A, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }), true);
  // name boards: 4 x 32 to a sheet, all on one mesh for each sheet
  const PER = 128, f = pick(1, 0.44, 0.36);
  for (let a = 0; a < signs.length; a += PER) {
    const c = document.createElement('canvas'), T = list(); c.width = c.height = 1024 * f | 0; const g = c.getContext('2d'); g.scale(f, f);
    signs.slice(a, a + PER).forEach((s, k) => {
      const X = (k % 4) * 256, Y = (k >> 2) * 32, fo = s.hero ? '600 {s}px Georgia' : FONT[(rng(seedAt(s.P[0][0], s.P[0][2], 21))() * FONT.length) | 0]; g.fillStyle = s.st[0]; g.fillRect(X, Y, 256, 32); let z = 23; g.font = fo.replace('{s}', z); while (g.measureText(s.t).width > 242 && z > 9) { z--; g.font = fo.replace('{s}', z); }
      g.fillStyle = s.st[1]; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s.t, X + 128, Y + 17); const want = Math.hypot(s.P[1][0] - s.P[0][0], s.P[1][2] - s.P[0][2]) / (s.P[2][1] - s.P[0][1]) * 32, tw = Math.min(255, Math.max(want, g.measureText(s.t).width + 10));
      quad(T, s.P, s.N, [(X + 128 - tw / 2) / 1024, 1 - (Y + 31.5) / 1024, (X + 128 + tw / 2) / 1024, 1 - (Y + 0.5) / 1024]);
    });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; settle(t); add(T, lit(t, 0.6, { r: 0.55 })); stats.signs += T.p.length / 12;
  }
  return { ...stats, mats };
}
