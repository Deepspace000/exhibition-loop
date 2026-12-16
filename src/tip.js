// The southern tip of the city: Riverside Expressway, the bridges round the river bend, and the gardens. The buildings are in tipland.js.
import * as THREE from 'three';
import { streetLamps } from './extras.js';
import { W, hAt, inMap, rng, onCarriageway } from './world.js';
import { overpass, clearanceSigns } from './overpass.js';
import { roadFn, waterExt, bridged } from './bridges.js';
import { Kit, clamp, mix, inPoly } from './tipkit.js';
import { buildTipLand } from './tipland.js';
import { LITE } from './device.js';

const NAMED = { 'Parliament House': 'ph', 'Old Government House': 'ogh', 'Brisbane Riverstage': 'stage', 'Parliamentary Annexe': 'annexe', 'Nepalese Pagoda': 'pagoda' };
const own = {};

// before the ground and the buildings are made: take out the buildings that are modelled in tipland.js, and plant the gardens
export function prepTip(S) {
  if (!W.meta.tip) return; const r = rng(606);
  for (const b of S.buildings) { const k = NAMED[b.n]; if (k && b.p[0][1] > 2104) { own[k] = b; if (k === 'annexe') { b.h = 12; b.s = 'o'; } else b.lm = 1; } }
  for (let i = 0; i < 18; i++) { const a = i / 18 * 6.2832; S.trees.push([318 + Math.cos(a) * 13, 2130 + Math.sin(a) * 13, 'palm', 1.25]); }                         // circle of palms
  for (let i = 0; i < 12; i++) for (const s of [-1, 1]) { const f = i / 11; S.trees.push([mix(156.8, 273.4, f) + 1.95 * s, mix(2256.4, 2153.4, f) + 2.2 * s, 'palm', 1.1]); }      // Palm Avenue
  S.wet = [];          // mangroves in the mud along the Botanic Gardens
  for (const a of S.areas) if (a.k === 'water' && /River/.test(a.n || '')) for (let i = 0; i < a.p.length - 1; i++) {
    const p = a.p[i], q = a.p[i + 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L > 300) continue;
    for (let d = r() * 2; d < L; d += LITE ? 5.5 : 2.6) {
      const x = mix(p[0], q[0], d / L), z = mix(p[1], q[1], d / L); if (!(x > 415 && x < 520 && z > 2270 && z < 2600 || z >= 2560 && z < 2760 && x > 70 && x < 520)) continue;
      const nx = -(q[1] - p[1]) / L, nz = (q[0] - p[0]) / L, s = inPoly(a.p, x + nx * 3, z + nz * 3) ? 1 : -1, o = -5 + r() * 16; S.wet.push([x + nx * s * o, z + nz * s * o, 'broad', 0.42 + r() * 0.3]);
    }
  }
}

const WHITE = 0xd6dad5, SAGE = 0xa8beb0, SAGE2 = 0x8ea597, CONC = 0xcac6ba, STEEL = 0xc3c9cc, GREY = 0xb9bcbd, ASPH = 0x55575a;

// a stone bank along the whole river, over the steep edge of the ground
function riverBank(S, K, fine) {
  const O = [-7, -4.5, -2.5, 0, 2.2, 4.4], r = rng(9), STONE = [0x8a8578, 0x868174, 0x8e897c, 0x838073], MUD = [0x5f6238, 0x66663c, 0x5a5c36, 0x6b643f];      // mud: the Pine Rivers run through paddocks and mangroves
  for (const a of S.areas) if (a.k === 'water' && /River/.test(a.n || '')) {
    const BANK = /Pine River/.test(a.n) ? MUD : STONE, P = []; let L0 = 0; for (let i = 0; i < a.p.length - 1; i++) { const p = a.p[i], q = a.p[i + 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = L > 250 ? 0 : Math.max(1, Math.round(L / (fine ? 4 : 8))); if (!n) { P.push(null); continue; } for (let k = 0; k < n; k++) P.push([mix(p[0], q[0], k / n), mix(p[1], q[1], k / n)]); L0 += L; }
    const N = P.length, s = (() => { let A = 0; for (let i = 0; i < a.p.length - 1; i++) A += a.p[i][0] * a.p[i + 1][1] - a.p[i + 1][0] * a.p[i][1]; return A > 0 ? 1 : -1; })(), rows = P.map((p, i) => {
      if (!p) return null; const u = P[(i + N - 2) % N] || p, v = P[(i + 2) % N] || p, L = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1, nx = (v[1] - u[1]) / L * s, nz = -(v[0] - u[0]) / L * s; if (!inMap(p[0] + nx * 5, p[1] + nz * 5, 3) || !inMap(p[0] - nx * 5, p[1] - nz * 5, 3)) return null;
      return { p, nx, nz, H: hAt(p[0] + nx * 5.5, p[1] + nz * 5.5) };
    });
    const R = rows.map((q, i) => { if (!q) return null; let h = 0, n = 0; for (let k = -2; k <= 2; k++) { const e = rows[(i + k + N) % N]; if (e) { h += e.H; n++; } } const H = Math.min(q.H, h / n + 0.4); return O.map(o => { const x = q.p[0] + q.nx * o, z = q.p[1] + q.nz * o; return [x, Math.max(o < -1 ? -0.9 + (o + 7) * 0.2 : mix(0.1, H, clamp(o / 4.4, 0, 1)), hAt(x, z) + 0.1), z]; }); });
    for (let i = 0; i < N; i++) { const A = R[i], B = R[(i + 1) % N]; if (!A || !B || Math.hypot(A[3][0] - B[3][0], A[3][2] - B[3][2]) > 12) continue; for (let k = 0; k < O.length - 1; k++) K.quad(A[k], A[k + 1], B[k + 1], B[k], BANK[r() * 4 | 0]); }
  }
}

export function buildTip(scene, S) {
  if (!W.meta.tip) return { update() {}, decks: () => null };
  const K = new Kit(), F = new Kit(), win = new Kit(), lamp = new Kit(), neon = new Kit(), fine = !LITE;      // K = big parts, F = thin parts, win = windows, lamp and neon = lights
  const R = S.roads, ids = f => R.map((r, i) => i).filter(i => f(R[i])), named = n => ids(r => r.br && r.n === n);
  const road = ids(r => r.br && r.hy && r.k.startsWith('motorway')), cook = new Set(road.filter(i => R[i].n === 'Pacific Motorway'));
  const lines = new Map(), line = i => { let l = lines.get(i); if (!l) lines.set(i, l = roadFn(S, i)); return l; };
  // every elevated deck, so columns, rails and boats can stay clear of them
  const columns = [], G = new Map(), C = 24, deckIds = ids(r => r.br && r.hy), small = ids(r => r.br && !r.hy && r.k !== 'steps' && !(r.layer < 0)).filter(i => !bridged.has(i));
  for (const i of ids(r => r.br && !(r.layer < 0))) { const l = line(i), hw = R[i].w / 2; for (let d = 0; d <= l.L; d += 2.5) { const q = l.at(d), k = Math.floor(q.x / C) * 100003 + Math.floor(q.z / C); let a = G.get(k); if (!a) G.set(k, a = []); a.push([q.x, q.z, q.y, hw, i]); } }
  const decks = (x, z, pad, f) => { const a = Math.floor(x / C), b = Math.floor(z / C); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of G.get((a + i) * 100003 + (b + j)) || []) if (Math.hypot(q[0] - x, q[1] - z) < q[3] + pad && (!f || f(q))) return q; return null; };
  const bed = (x, z) => { const h = hAt(x, z); return h < 0.3 ? -4 : h - 0.8; }, up = q => q.y - 0.5 - hAt(q.x, q.z), yawOf = q => Math.atan2(q.tx, q.tz);
  const side = (s, P) => s > 0 ? P : P.slice().reverse();

  // ---- edge walls with a rail, and lamp posts
  const lampPost = (q, o, dir) => {
    const x = q.x + q.nx * o, z = q.z + q.nz * o; F.tube([[x, q.y + 0.3, z], [x, q.y + 7.6, z], [x + q.nx * dir * 0.5, q.y + 8.6, z + q.nz * dir * 0.5], [x + q.nx * dir * 2.6, q.y + 8.9, z + q.nz * dir * 2.6]], [0.1, 0.08, 0.07, 0.06], fine ? 5 : 3, 0xdfe2e2);
    streetLamps.list.push({ x: x + q.nx * dir * 2.9, y: q.y, z: z + q.nz * dir * 2.9, c: streetLamps.colour(x, z, 'motorway'), h: 8.8 });
    lamp.box(x + q.nx * dir * 2.9, q.y + 8.78, z + q.nz * dir * 2.9, 0.3, 0.1, 0.9, Math.atan2(q.nx, q.nz), 0xffffff);
  };
  // two bridges side by side at the same height: how wide the gap between them is (null = no neighbour). Such a pair has no railings in the middle of the road, only a strip that fills the gap
  const twin = (i, l, d, o) => { const q = l.at(d), s = Math.sign(o); for (let t = 0.6; t < 4.2; t += 0.6) { const e = decks(q.x + q.nx * (o + s * t), q.z + q.nz * (o + s * t), 0.1, e => e[4] !== i && Math.abs(e[2] - q.y) < 1.2); if (e) return [t, e[4], e[2] - q.y]; } return null; };
  const walls = (i, hw, lamps = true) => {
    const l = line(i), n = Math.ceil(l.L / 2.5);
    if (!lamps) for (const s of [-1, 1]) for (let k = 0; k < n; k++) { const a = k * 2.5, b = Math.min(l.L, a + 2.5), u = twin(i, l, a, hw * s), v = twin(i, l, b, hw * s); if (!u || !v || u[1] < i || R[u[1]].w <= 5) continue; const p = l.at(a), q = l.at(b), P = (r, o, h) => [r.x + r.nx * o * s, r.y + h, r.z + r.nz * o * s], A = [P(p, hw - 0.1, 0.12), P(p, hw + u[0] + 0.3, 0.12 + u[2]), P(q, hw + v[0] + 0.3, 0.12 + v[2]), P(q, hw - 0.1, 0.12)]; if (s > 0) A.reverse(); K.quad(...A, 0xb5b1a6); K.quad(...A.map(v => [v[0], v[1] - 0.5, v[2]]).reverse(), 0x9a968c); }
    for (const s of [-1, 1]) {
      const open = d => { if (!lamps && twin(i, l, d, hw * s)) return true; const q = l.at(d), o = (hw + 0.9) * s, x = q.x + q.nx * o, z = q.z + q.nz * o; return !!decks(x, z, 0.2, e => e[4] !== i && Math.abs(e[2] - q.y) < 1.5) || up(q) < 1.1 && onCarriageway(S, x, z, 0.4); };
      let run = null;
      const flush = e => {
        if (run !== null && e - run > 3) {
          K.sweep(l, run, e, () => side(s, [[(hw + 0.28) * s, 0.5], [(hw + 0.28) * s, -0.7], [hw * s, -0.7], [hw * s, 0.5]]), 5, WHITE);
          if (fine) { F.sweep(l, run, e, () => side(s, [[(hw + 0.22) * s, 1.02], [(hw + 0.22) * s, 0.86], [(hw + 0.06) * s, 0.86], [(hw + 0.06) * s, 1.02]]), 5, STEEL); for (let d = run + 1; d < e; d += 2.5) { const q = l.at(d), o = (hw + 0.14) * s; F.box(q.x + q.nx * o, q.y + 0.45, q.z + q.nz * o, 0.12, 0.45, 0.12, yawOf(q), STEEL); } }
          if (lamps) for (let d = run + 8; d < e - 4; d += 40) lampPost(l.at(d), (hw + 0.15) * s, -s);
        }
        run = null;
      };
      for (let k = 0; k <= n; k++) { const d = Math.min(l.L, k * 2.5); if (open(d)) flush(d); else if (run === null) run = d; }
      flush(l.L);
    }
  };
  // ---- Riverside Expressway: slim pale green girders on round white columns
  const railGround = new Set(); for (const rl of S.rails) if (rl.kind !== 'tunnel') for (const p of rl.pts) railGround.add(Math.round(p.x / 8) + ',' + Math.round(p.z / 8));
  const BG = new Map(); for (const b of S.buildings) { const q = b.p[0]; if (q[1] < 1400 || q[0] < -900 || q[0] > 500) continue; const k = Math.floor(q[0] / 60) * 100003 + Math.floor(q[1] / 60); let a = BG.get(k); if (!a) BG.set(k, a = []); a.push(b); }
  const inBuilding = (x, z) => { const a = Math.floor(x / 60), b = Math.floor(z / 60); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of BG.get((a + i) * 100003 + (b + j)) || []) if (inPoly(q.p, x, z)) return true; return false; };
  const tun = []; S.rails.forEach(r => { for (let i = 0; i < r.pts.length; i++) { const p = r.pts[i], q = r.pts[i + 1] || p, n = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 2)); for (let k = 0; k < n; k++) tun.push([mix(p.x, q.x, k / n), mix(p.y, q.y, k / n), mix(p.z, q.z, k / n), r.kind === 'tunnel']); } });
  const TG = new Map(), TC = 16; for (const p of tun) { const k = Math.floor(p[0] / TC) * 100003 + Math.floor(p[2] / TC); let l = TG.get(k); if (!l) TG.set(k, l = []); l.push(p); }      // the track points by 16 m cell, so a search looks only nearby
  const tunSome = (x, z, r, f) => { const i0 = Math.floor((x - r) / TC), i1 = Math.floor((x + r) / TC), j0 = Math.floor((z - r) / TC), j1 = Math.floor((z + r) / TC); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const l = TG.get(i * 100003 + j); if (l) for (const p of l) if (f(p)) return true; } return false; };
  const inTunnel = (x, z) => { const h = hAt(x, z); return tunSome(x, z, 5.6, p => Math.abs(p[0] - x) < 5.6 && Math.abs(p[2] - z) < 5.6 && h - p[1] < 10 && h - p[1] > -8 && Math.hypot(p[0] - x, p[2] - z) < (p[3] ? 5.6 : 3.3)); };      // no column goes down into a tunnel
  const free = (x, z, y, rad, i) => !inTunnel(x, z) && !decks(x, z, rad + 0.5, e => e[4] !== i && e[2] < y - 1.5 && e[2] > hAt(x, z) - 1) && !onCarriageway(S, x, z, rad + 0.4) && !railGround.has(Math.round(x / 8) + ',' + Math.round(z / 8)) && !inBuilding(x, z);
  const column = (x, z, y, rad, i) => { if (!free(x, z, y, rad, i)) return false; columns.push([x, z]); const y0 = bed(x, z), n = fine ? 14 : 8; K.cone(x, y0, z, rad, rad, y - y0 - 0.9, n, WHITE); K.cone(x, y - 1, z, rad, rad * 1.7, 1, n, WHITE); return true; };
  for (const i of road) {
    if (cook.has(i)) continue; const l = line(i), hw = R[i].w / 2 + 0.35, dep = d => 1.35 + (R[i].w > 8 ? 0.35 : 0) + 0.35 * Math.pow(Math.abs(Math.cos((d - 14) * Math.PI / 30)), 6);
    K.sweep(l, 0, l.L, (d, q) => { const low = up(q) < 2.2, D = low ? up(q) + 1.2 : dep(d), k = low ? 1 : 0.6; return [[hw, -0.06], [hw, -0.6], [hw * k, -Math.max(D, 0.7)], [-hw * k, -Math.max(D, 0.7)], [-hw, -0.6], [-hw, -0.06]]; }, 5, [WHITE, SAGE, SAGE2, SAGE, WHITE, ASPH], (d, q) => up(q) < 0.15);
    walls(i, hw);
    for (let d = 14; d < l.L - 6; d += 30) for (const o of [0, 5, -5, 10, -10]) {
      const q = l.at(clamp(d + o, 3, l.L - 3)); if (up(q) < 3) break; const rad = R[i].w > 8 ? 1.05 : 0.8, y = q.y - dep(d) + 0.3, e = hw * 0.5;
      if (R[i].w > 12.5) { const a = column(q.x + q.nx * e, q.z + q.nz * e, y, rad, i), b = column(q.x - q.nx * e, q.z - q.nz * e, y, rad, i); if (a || b) break; } else if (column(q.x, q.z, y, rad, i)) break;
    }
  }
  // ---- Captain Cook Bridge: long concrete girders that get deeper over the piers
  for (const i of cook) {
    const l = line(i), hw = R[i].w / 2 + 0.4, we = waterExt(l), wet = we && we[1] - we[0] > 60, st = wet ? [we[0] - 4, mix(we[0], we[1], 0.5), we[1] + 4] : [], dep = d => { let v = 2.3; for (const s of st) v += 5.6 * Math.exp(-Math.pow((d - s) / 34, 2)); return v; };
    K.sweep(l, 0, l.L, (d, q) => { const low = up(q) < 2.4, D = Math.max(1.2, low ? up(q) + 1.2 : Math.min(dep(d), up(q) + 1)), k = low ? 1 : 0.62; return [[hw, -0.06], [hw, -0.75], [hw * k, -1.1], [hw * k, -D], [-hw * k, -D], [-hw * k, -1.1], [-hw, -0.75], [-hw, -0.06]]; }, 4, [WHITE, 0xbdb9ad, CONC, 0xb3afa3, CONC, 0xbdb9ad, WHITE, ASPH], (d, q) => up(q) < 0.15);
    walls(i, hw);
    const pier = (d, wd, len) => { const q = l.at(clamp(d, 0, l.L)), y0 = bed(q.x, q.z), y1 = q.y - 0.5 - dep(d); if (y1 - y0 < 1.5 || onCarriageway(S, q.x, q.z, 1.5)) return; K.box(q.x, y0, q.z, wd, y1 - y0, len, yawOf(q), CONC); if (y0 < -3) K.box(q.x, y0, q.z, wd + 4, 5.4, len + 4, yawOf(q), 0xc4c0b4); };
    for (const s of st) pier(s, hw * 1.15, 3.4); for (let d = 18; d < l.L - 8; d += 36) if (!st.some(s => Math.abs(s - d) < 26) && !(wet && d > we[0] && d < we[1])) pier(d, hw * 1.05, 1.8);
  }
  // ---- light decks for paths and buses: slab, rail, posts
  const thin = (i, hw, depth, hex, posts = 20, height = 1.1) => {
    const l = line(i); K.sweep(l, 0, l.L, () => { const t = hw > 2.5 ? -0.1 : 0.02; return [[hw, t], [hw, -depth], [-hw, -depth], [-hw, t]]; }, 5, [hex, hex, hex, 0x9d9a92], (d, q) => up(q) < -0.4);
    if (fine || hw > 2.5) for (const s of [-1, 1]) {
      // no rail across the wide deck of Victoria Bridge, where the bus lanes join
      const shut = R[i].k === 'busway' && R[i].hy ? d => { const q = l.at(d), o = hw * s, x = q.x + q.nx * o, z = q.z + q.nz * o; return !!decks(x, z, 7, e => bridged.has(e[4]) && Math.abs(e[2] - q.y) < 2) || !!decks(x, z, 0.3, e => e[4] !== i && Math.abs(e[2] - q.y) < 1.5); } : null;
      if (shut) { for (let d = 0; d < l.L - 1; d += 2.5) { const e = Math.min(l.L, d + 2.5); if (shut(d) || shut(e)) continue; for (const h of [height, height * 0.55]) F.sweep(l, d, e, () => side(s, [[(hw - 0.02) * s, h], [(hw - 0.02) * s, h - 0.08], [(hw - 0.1) * s, h - 0.08], [(hw - 0.1) * s, h]]), 5, GREY); const q = l.at(d), o = (hw - 0.06) * s; F.box(q.x + q.nx * o, q.y, q.z + q.nz * o, 0.07, height, 0.07, 0, GREY); } continue; }
      for (const h of [height, height * 0.55]) F.sweep(l, 0, l.L, () => side(s, [[(hw - 0.02) * s, h], [(hw - 0.02) * s, h - 0.08], [(hw - 0.1) * s, h - 0.08], [(hw - 0.1) * s, h]]), 5, GREY);
      for (let d = 1; d < l.L; d += 2.5) { const q = l.at(d), o = (hw - 0.06) * s; F.box(q.x + q.nx * o, q.y, q.z + q.nz * o, 0.07, height, 0.07, 0, GREY); }
    }
    if (posts) for (let d = posts / 2; d < l.L; d += posts) { const q = l.at(d), x = q.x, z = q.z; if (up(q) > 1.6 && free(x, z, q.y, 0.35, i)) { const y0 = bed(x, z); K.cone(x, y0, z, 0.35, 0.35, q.y - depth - y0, 8, hex); } }
    return l;
  };
  const special = new Set(['Neville Bonner Bridge', 'Goodwill Bridge', 'Kangaroo Point Bridge'].flatMap(named)), isRoad = new Set(road);
  for (const i of deckIds) if (!isRoad.has(i) && !special.has(i) && !bridged.has(i)) { const big = R[i].w > 5; thin(i, R[i].w / 2 + 0.15, big ? 1 : 0.4, big ? CONC : 0xc9c6bc, big ? 26 : 16); }

  // ---- every other small bridge and overpass: a real deck with side beams, edge walls or rails, and columns
  const RX = new Map(), RC = 10; for (const p of tun) if (!p[3]) { const k = Math.floor(p[0] / RC) * 100003 + Math.floor(p[2] / RC); let a = RX.get(k); if (!a) RX.set(k, a = []); a.push(p); }
  const railAt = (x, z, y, r) => { const a = Math.floor(x / RC), b = Math.floor(z / RC), n = Math.ceil(r / RC); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const p of RX.get((a + i) * 100003 + (b + j)) || []) if (y - p[1] > 4 && y - p[1] < 14 && Math.hypot(p[0] - x, p[2] - z) < r) return true; return false; };
  const roadUnder = (x, z, pad) => onCarriageway(S, x, z, pad) ? { y: hAt(x, z) } : null;
  // is there a track inside a box: half length across the road, half length along it, and between two heights
  const trackIn = (q, x, z, u, v, y0, y1) => tunSome(x, z, u + v, p => { const dx = p[0] - x, dz = p[2] - z; return Math.abs(dx) < u + v && Math.abs(dz) < u + v && Math.abs(dx * q.nx + dz * q.nz) < u && Math.abs(dx * q.tx + dz * q.tz) < v && p[1] + 5.2 > y0 && p[1] < y1; });
  const signs = [], OP = { trackIn, K, F, line, up, yawOf, free, bed, fine, railAt, roadUnder, signs, twin };
  for (const i of small) {
    const l = line(i), w = R[i].w; if (l.L < 5) continue; let high = 0; for (let d = 0; d <= l.L; d += 4) high = Math.max(high, up(l.at(d))); if (high < 1.2) continue;
    if (w <= 5) { thin(i, w / 2 + 0.15, 0.45, 0xb9b6ab, 18); continue; }
    overpass(OP, i, w); walls(i, w / 2 + 0.3, false);
  }

  // ---- Neville Bonner Bridge: one pier in the river, a mast leaning towards the city and a bent arch towards South Bank
  for (const i of named('Neville Bonner Bridge')) {
    const hw = 3.3, l = thin(i, hw, 1.1, STEEL, 0), cityFirst = l.at(0).x > l.at(l.L).x, at = d => l.at(clamp(cityFirst ? d : l.L - d, 0, l.L)), we = waterExt(l) || [40, l.L - 20], w1 = cityFirst ? we[1] : l.L - we[0], dp = clamp(w1 - 138, 60, l.L - 80), off = (hw + 1.5) * (cityFirst ? 1 : -1);
    const pt = (d, o, y) => { const q = at(d); return [q.x + q.nx * o, y, q.z + q.nz * o]; }, deck = d => at(d).y, base = pt(dp, off, 0); K.cone(base[0], -4, base[2], 5.2, 4.4, 6.2, 16, CONC);
    const bar = (A, B, r0, r1) => { K.tube([A, [0, 1, 2].map(c => mix(A[c], B[c], 0.5)), B], [r0, (r0 + r1) / 2, r1], 8, STEEL); neon.tube([[...A.slice(0, 1), A[1] + r0, A[2]], [B[0], B[1] + r1, B[2]]], 0.12, 4, 0xffffff); };
    const foot = pt(dp, off, 2), head = pt(dp - 38, off, 68), apexD = dp + 70, endD = dp + 139, T = pt(apexD, off, 31), A = pt(apexD - 8, off, 28.6), B = pt(apexD + 8, off, 28.4), E = pt(endD, off, deck(endD) - 1.2);
    bar(foot, head, 1.9, 0.9); K.tube([foot, A, T, B, E], [1.8, 1.25, 1.2, 1.25, 1.5], 8, STEEL); neon.tube([foot, A, T, B, E].map(q => [q[0], q[1] + 1.5, q[2]]), 0.12, 4, 0xffffff);
    for (let k = 0; k < 10; k++) { const d = dp - 46 - k * 10, f = 0.98 - k * 0.018, top = [0, 1, 2].map(c => mix(foot[c], head[c], f)); if (d > 4) for (const o of [-hw, hw]) F.tube([top, pt(d, o, deck(d))], 0.06, 4, STEEL); }
    F.tube([head, T], 0.08, 4, STEEL);
    for (let k = 1; k < 13; k++) { const d = dp + 12 + k * 9.4, yy = d < apexD ? mix(2, 30, (d - dp) / (apexD - dp)) : mix(E[1], 30, (endD - d) / (endD - apexD)); if (yy > deck(d) + 2) for (const o of [-hw, hw]) F.tube([pt(d, off, yy), pt(d, o, deck(d))], 0.05, 4, STEEL); }
    for (let d = 8; d < w1 - 6; d += 9) if (Math.abs(d - dp) > 8) { const q = at(d), y = q.y, c = pt(d, hw - 1.3, 0), yw = yawOf(q); F.tube([pt(d, hw - 0.2, y), pt(d, hw - 0.2, y + 3)], 0.07, 4, STEEL); K.box(c[0], y + 3, c[2], 2.6, 0.12, 8.4, yw, STEEL); }      // shade along one side
    for (let d = 14; d < dp - 40; d += 34) { const q = at(d), x = q.x, z = q.z, y = q.y; if (hAt(x, z) > 0.4 && free(x, z, y, 0.8, i)) K.cone(x, bed(x, z), z, 0.8, 0.8, y - 1.1 - bed(x, z), 12, CONC); }
    for (let d = 4; d < l.L; d += 12) for (const o of [-hw, hw]) { const c = pt(d, o * 1.02, deck(d) - 0.35), q = at(d); neon.box(c[0], c[1], c[2], 0.1, 0.12, 6, yawOf(q), 0xffffff); }
  }
  // ---- Goodwill Bridge: steel deck on round piers, two leaning arches over the main span
  for (const i of named('Goodwill Bridge')) {
    const hw = 3.4, l = thin(i, hw, 1.2, 0xdfe3e4, 0), we = waterExt(l) || [80, l.L - 60], m = mix(we[0], we[1], 0.42), a0 = m - 51, a1 = m + 51, pt = (d, o, h) => { const q = l.at(clamp(d, 0, l.L)); return [q.x + q.nx * o, q.y + h, q.z + q.nz * o]; }, N = 20, rise = k => 62 * k / N * (1 - k / N), out = k => hw + 0.5 + rise(k) * 0.16;
    for (const s of [-1, 1]) { const P = []; for (let k = 0; k <= N; k++) P.push(pt(a0 + 102 * k / N, s * out(k), rise(k) - 0.6)); K.tube(P, 0.55, 8, STEEL); neon.tube(P.map(q => [q[0], q[1] + 0.62, q[2]]), 0.1, 3, 0xffffff); for (let k = 1; k < N; k++) F.tube([P[k], pt(a0 + 102 * k / N, s * hw, 0)], 0.07, 4, STEEL); }
    for (let k = 4; k <= N - 4; k += 2) F.tube([pt(a0 + 102 * k / N, out(k), rise(k) - 0.6), pt(a0 + 102 * k / N, -out(k), rise(k) - 0.6)], 0.22, 5, STEEL);
    for (let d = 10; d < l.L; d += 33) { if (d > a0 + 4 && d < a1 - 4) continue; const q = l.at(d), x = q.x, z = q.z, y = q.y, y0 = bed(x, z); if (y - y0 > 2.5 && free(x, z, y, 0.95, i)) K.cone(x, y0, z, 0.95, 0.95, y - 1.2 - y0, 12, CONC); }
    for (const d of [a0, a1]) for (const s of [-1, 1]) { const c = pt(d, s * (hw - 0.4), 0), y0 = bed(c[0], c[2]); K.cone(c[0], y0, c[2], 1.3, 1.3, c[1] - 1.2 - y0, 12, CONC); }
    for (const d of [a0 - 60, a0 - 26, a1 + 26]) if (d > 20 && d < l.L - 20) {       // white sail roofs
      for (const s of [-1, 1]) { for (const e of [-4, 4]) F.tube([pt(d + e, s * hw * 0.95, 0), pt(d + e, s * hw * 1.05, 4.2)], 0.1, 5, STEEL); K.quad(pt(d - 6, s * (hw + 1.2), 3.6), pt(d - 6, 0, 5.2), pt(d + 6, 0, 5.2), pt(d + 6, s * (hw + 1.2), 3.6), WHITE); }
    }
    for (let d = 6; d < l.L; d += 18) { F.tube([pt(d, hw, 0), pt(d, hw, 4.6)], 0.06, 4, STEEL); const c = pt(d, hw - 0.4, 4.6); lamp.box(c[0], c[1], c[2], 0.9, 0.1, 0.3, yawOf(l.at(d)), 0xffffff); }
  }
  // ---- Kangaroo Point Bridge: one tall mast with a fan of cables
  {
    const I = named('Kangaroo Point Bridge'), c = I.find(i => R[i].k === 'cycleway') ?? I[0], f = I.find(i => i !== c && R[i].k === 'footway');
    if (c != null) {
      const l = line(c), hw = 4.6, pt = (d, o, y) => { const q = l.at(clamp(d, 0, l.L)); return [q.x + q.nx * o, y, q.z + q.nz * o]; }, deck = d => l.at(clamp(d, 0, l.L)).y; let mid = 0;
      if (f != null) { const q = { ...l.at(l.L / 2) }, o = line(f); let bd = 99; for (let d = 0; d < o.L; d += 2) { const p = o.at(d), e = Math.hypot(p.x - q.x, p.z - q.z); if (e < bd) { bd = e; mid = ((p.x - q.x) * q.nx + (p.z - q.z) * q.nz) / 2; } } mid = clamp(mid, -3.2, 3.2); }
      K.sweep(l, 0, l.L, () => [[mid + hw, -0.04], [mid + hw, -0.5], [mid + hw * 0.5, -1.7], [mid - hw * 0.5, -1.7], [mid - hw, -0.5], [mid - hw, -0.04]], 5, [STEEL, 0xd8dcdc, 0xc5caca, 0xd8dcdc, STEEL, 0xb4b1a8], (d, q) => up(q) < 0.1);
      for (const s of [-1, 1]) { for (const h of [1.25, 0.7]) F.sweep(l, 0, l.L, () => side(s, [[mid + hw * s, h], [mid + hw * s, h - 0.08], [mid + (hw - 0.08) * s, h - 0.08], [mid + (hw - 0.08) * s, h]]), 5, GREY); for (let d = 1; d < l.L; d += 3) { const q = pt(d, mid + hw * s, deck(d)); F.box(q[0], q[1], q[2], 0.07, 1.25, 0.07, 0, GREY); } }
      let dm = 0, bd = 1e9; for (let d = 0; d < l.L; d++) { const q = l.at(d), e = Math.hypot(q.x - 524, q.z - 1862); if (e < bd) { bd = e; dm = d; } }
      const base = pt(dm, mid, 0); K.cone(base[0], -4, base[2], 8, 7, 5.6, 18, CONC); const up_ = y => [base[0], y, base[2]];
      for (const s of [-1, 1]) K.tube([pt(dm, mid + s * 5.2, 1.4), pt(dm, mid + s * 7.2, 13), up_(46)], 1.5, 8, STEEL); K.tube([up_(44), up_(70), up_(95)], [1.9, 1.5, 0.5], 10, STEEL);
      for (let k = 0; k < 12; k++) for (const g of [-1, 1]) { const d = dm + g * (16 + k * (g < 0 ? 10.5 : 13.6)); if (d < 3 || d > l.L - 3) continue; for (const s of [-1, 1]) F.tube([up_(50 + k * 3.2), pt(d, mid + s * hw, deck(d))], 0.07, 4, STEEL); }
      neon.tube([pt(dm, mid + 2, 52), pt(dm, mid + 0.8, 93)], 0.15, 4, 0xffffff); for (let d = 4; d < l.L; d += 10) for (const s of [-1, 1]) { const q = pt(d, mid + s * hw * 1.02, deck(d) - 0.4); neon.box(q[0], q[1], q[2], 0.1, 0.12, 6, yawOf(l.at(d)), 0xffffff); }
      const post = (d, rad) => { const q = pt(d, mid, 0), y0 = bed(q[0], q[2]), y = deck(d); if (y - y0 > 3 && !onCarriageway(S, q[0], q[2], 1.5)) K.cone(q[0], y0, q[2], rad, rad, y - 1.6 - y0, 14, CONC); };
      for (let d = 16; d < l.L - 5; d += 34) if (d < dm - 60 || d > dm + 190) post(d, 1.1); if (dm + 182 < l.L) post(dm + 182, 1.8);
    }
  }

  clearanceSigns(scene, signs); riverBank(S, K, fine);
  const spin = {}; buildTipLand(S, own, { K, F, win, lamp, neon, fine, decks, spin });
  const std = o => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.02, side: THREE.DoubleSide, ...o });
  const mw = std({ roughness: 0.25, emissive: 0xffb866, emissiveIntensity: 0 }), ml = new THREE.MeshBasicMaterial({ color: 0xcccccc, toneMapped: false }), mn = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false });
  const out = [K.mesh(std(), 'bridge-tip-big'), F.mesh(std({ roughness: 0.55 }), 'bridge-tip-fine'), win.mesh(mw, 'tip-windows', false), lamp.mesh(ml, 'tip-lamps', false), neon.mesh(mn, 'tip-neon', false)]; for (const m of out) scene.add(m); out[1].castShadow = fine;
  // the Wheel of Brisbane turns: one round in two minutes. The cabins hang level all the way round.
  let wheel = null; if (spin.wheel) {
    const w = spin.wheel, g = new THREE.Group(), rim = new THREE.Group(), M = new THREE.Matrix4(), col = new THREE.Color(); g.name = 'wheel of brisbane'; g.position.set(...w.at); g.rotation.y = w.yaw;
    rim.add(w.K.mesh(std(), 'wheel-rim'), w.F.mesh(std({ roughness: 0.55 }), 'wheel-spokes', fine), w.neon.mesh(mn, 'wheel-neon', false)); const cabs = new THREE.InstancedMesh(w.cab.mesh(std(), 'cabin').geometry, std(), w.N); cabs.castShadow = true; cabs.frustumCulled = false;
    for (let i = 0; i < w.N; i++) cabs.setColorAt(i, col.setHex(i % 2 ? 0x2c3440 : 0xe8ebec)); g.add(rim, cabs); scene.add(g);
    wheel = { g, rim, neon: rim.children[2], turn(t) { const a = t / 120 * 6.28319; rim.rotation.z = a; for (let i = 0; i < w.N; i++) { const b = a + i / w.N * 6.28319; cabs.setMatrixAt(i, M.makeTranslation(Math.cos(b) * w.R, Math.sin(b) * w.R, 0)); } cabs.instanceMatrix.needsUpdate = true; } }; wheel.turn(0);
  }
  TG.clear(); RX.clear(); tun.length = 0;      // only needed to choose the places
  return { meshes: out, decks, columns, bed, wheel, update(night) { if (wheel) { wheel.neon.visible = night > 0.02; wheel.turn(performance.now() / 1000); } mw.emissiveIntensity = 1.1 * night; ml.color.setRGB(0.75 + 9 * night, 0.75 + 7 * night, 0.72 + 4.6 * night); out[4].visible = night > 0.02; mn.color.setRGB(2.4 * night, 2.6 * night, 3.2 * night); } };
}
