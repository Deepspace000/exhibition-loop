// Runs inside the game page while the second files of the suburb packs are made (tools/bake_life.py): the streets, lights, parked cars, houses, wires, lamps, parks and people of every map square (read back by src/packlife.js).
import * as THREE from 'three';
const SQ = 800, sq = (x, z) => Math.floor(x / SQ) + ',' + Math.floor(z / SQ), src = n => performance.getEntriesByType('resource').map(r => r.name).find(u => u.includes('/src/' + n + '.js')), mod = {};
const R2 = (x, z) => Math.round(x * 2) + '/' + Math.round(z * 2), cm = v => Math.round(v * 100), ang = v => Math.round(v * 1e4);
export async function open() { for (const n of ['world', 'extras', 'packs']) mod[n] = await import(src(n) || '/src/' + n + '.js'); }
const roadKey = r => 'r' + r.k + R2(...r.p[0]) + R2(...r.p[r.p.length - 1]) + '/' + r.p.length;
// everything that could belong to a pack, as [key, x, z, the thing]; what the railway-only world has as well stays with the city
function things() {
  const S = APP.world.S, T = APP.life.traffic, P = APP.life.people, { hAt, kerbOf } = mod.world, out = { road: [], house: [], car: [], head: [], ped: [], wire: [], lamp: [], spot: [], flock: [], ibis: [], park: [], path: [] };
  for (const r of T.roads) { const rd = S.roads[r.ri], m = r.pts[r.pts.length >> 1]; out.road.push([roadKey(rd), m[0], m[1], r, rd]); }
  for (const b of S.buildings) { if (b.p.length < 3) continue; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of b.p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); } out.house.push(['b' + R2(...b.p[0]) + '/' + b.p.length + '/' + b.h, b.p[0][0], b.p[0][1], b, [(x0 + x1) / 2, (z0 + z1) / 2]]); }
  for (const c of Object.values(APP.kerb.cars).flat()) if (c.md) out.car.push(['c' + R2(c.x, c.z), c.x, c.z, c]);
  for (const h of APP.roadsigns.headI) out.head.push(['h' + R2(h.x, h.z) + Math.round(h.y), h.x, h.z, h]); for (const p of APP.roadsigns.pedI) out.ped.push(['p' + R2(p.x, p.z) + p.g, p.x, p.z, p]);
  for (const t of APP.power.tiles.values()) for (let i = 0; i < t.W.length; i += 7) out.wire.push(['w' + R2(t.W[i], t.W[i + 2]) + R2(t.W[i + 3], t.W[i + 5]) + Math.round(t.W[i + 1] * 2), t.W[i], t.W[i + 2], t.W.subarray(i, i + 7)]);
  for (const l of mod.extras.streetLamps.list) out.lamp.push(['l' + R2(l.x, l.z) + Math.round(l.y), l.x, l.z, l]);
  for (const s of APP.green.spots) out.spot.push(['s' + R2(s[0], s[1]), s[0], s[1], s]); for (const f of APP.green.flocks) if (f.park) out.flock.push(['f' + R2(f.x, f.z), f.x, f.z, f]); for (const w of APP.green.ibis) out.ibis.push(['i' + R2(w.x, w.z), w.x, w.z, w]);
  for (const a of S.areas) if (a.k === 'park') out.park.push(['a' + R2(...a.p[0]) + '/' + a.p.length, a.p[0][0], a.p[0][1], a]);
  const PW = new Map(); for (const w of P.walkers) { let l = PW.get(w.p); if (!l) PW.set(w.p, l = []); l.push(w); } for (const p of P.paths) { const l = PW.get(p) || []; const m = p.pts[p.pts.length >> 1]; out.path.push(['e' + R2(...p.pts[0]) + R2(...p.pts[p.pts.length - 1]) + (p.sgn || 0), m[0], m[1], p, l]); }
  return out;
}
export const keys = () => { const t = things(), o = {}; for (const k in t) o[k] = t[k].map(q => q[0]); o.node = APP.world.S.roads.map(roadKey); return o; };
export const decks = () => Object.fromEntries(APP.crossings.list.map(X => [X.name, X.seen]));
export const totals = () => ({ streets: APP.life.traffic.roads.reduce((a, r) => a + r.wgt, 0), paths: APP.life.people.lengths, roads: APP.world.S.roads.length, buildings: APP.world.S.buildings.length, lamps: mod.extras.streetLamps.list.length, parked: APP.kerb.parked });
let BY = null; export function split(have) {      // the things by square, without those of the city
  BY = new Map(); const t = things(), n = {}, odd = {}; for (const k in t) { const H = new Set(have[k]), A = new Set(t[k].map(q => q[0])); n[k] = 0; odd[k] = [t[k].length, H.size, [...H].filter(q => !A.has(q)).length]; for (const q of t[k]) { if (H.has(q[0]) || k === 'path' && !q[4].length) continue; const s = sq(q[1], q[2]); let B = BY.get(s); if (!B) BY.set(s, B = {}); (B[k] ||= []).push(q); n[k]++; } } return { n, odd, squares: [...BY.keys()] };      // odd: all, those of the city, and those of the city that the full world has not (should be few)
}
const zig = v => (v << 1 ^ v >> 31) >>> 0, cost = b => { const n = new Uint32Array(256); for (const v of b) n[v]++; let s = 0; for (const v of n) if (v) s -= v * Math.log2(v / b.length); return s; };
function pack(h, a) {
  const t = [], parts = []; for (const k in a) { const v = a[k], n = v.length; let best = null; for (const lag of [0, 1, 2, 4, 7]) { const d = new Uint32Array(n); let mx = 0; for (let i = 0; i < n; i++) { d[i] = zig(v[i] - (lag && i >= lag ? v[i - lag] : 0) | 0); if (d[i] > mx) mx = d[i]; } const w = mx < 1 ? 0 : mx < 256 ? 1 : mx < 65536 ? 2 : mx < 16777216 ? 3 : 4, B = []; for (let b = 0; b < w; b++) { const o = new Uint8Array(n); for (let i = 0; i < n; i++) o[i] = d[i] >>> 8 * b & 255; B.push(o); } const c = B.reduce((s, o) => s + cost(o), 0); if (!best || c < best[0] * 0.97) best = [c, w, lag, B]; } t.push([k, n, best[1], best[2]]); parts.push(...best[3]); }
  const j = new TextEncoder().encode(JSON.stringify({ h, t })), n = new Uint8Array(4); new DataView(n.buffer).setUint32(0, j.length, true); return [n, j, ...parts];
}
const NAMES = 'rk rf rw rn rl rs px pz pv y0 y1 y2 y3 y4 sr sd sw sg sj tr td tw jg0 jg1 joff hx hy hz hd hj hg wx wy wz wd wj wg cx cy cz cw ct cm ch bn bx bz lo hi bt bf gn gx gz an ax az as ag am bp b0 b1 mp mz mu md mw mv mo ox oz fx fz ix iz ia v0 v1 v2 v3 v4 v5 v6 lx ly lz lk'.split(' ');
export async function make(k) {
  const B = BY.get(k) || {}, a = {}, h = { kinds: [], models: [], zones: [], stops: [], lamps: [] }, { hAt, kerbOf } = mod.world, S = APP.world.S, word = (L, w) => { let i = L.indexOf(w); if (i < 0) i = L.push(w) - 1; return i; }; for (const n of NAMES) a[n] = [];
  const J = new Map(), junction = j => { let i = J.get(j); if (i === undefined) { J.set(j, i = J.size); a.jg0.push(Math.round(j.G[0] * 1000)); a.jg1.push(Math.round(j.G[1] * 1000)); a.joff.push(Math.round(j.off * 1000)); } return i; }, lines = new Map(APP.crossings.list.map(X => [X.sig, X.name]));
  (B.road || []).forEach(([, , , r, rd], i) => {
    const st = kerbOf(rd, S), verts = new Set(); { let j = 0; for (const q of rd.p) { while (j < r.pts.length && Math.hypot(r.pts[j][0] - q[0], r.pts[j][1] - q[1]) > 0.001) j++; if (j < r.pts.length) verts.add(j); } verts.add(0); verts.add(r.pts.length - 1); }
    a.rk.push(word(h.kinds, r.k)); a.rf.push((rd.ow ? 1 : 0) | (r.loop ? 2 : 0) | (rd.tn ? 4 : 0) | (rd.layer < 0 ? 8 : 0) | (rd.br ? 16 : 0) | (st === 'sub' || st === 'cityP' ? 32 : 0) | (S.accessRoads?.get(r.ri) || 0) << 6); a.rw.push(cm(r.w)); a.rn.push(r.pts.length); a.rl.push(r.ln ? r.ln[0] | r.ln[1] << 4 | r.ln[2] << 8 : 0); a.rs.push(r.ns);
    r.pts.forEach((p, j) => { a.px.push(cm(p[0])); a.pz.push(cm(p[1])); a.pv.push(verts.has(j) ? 1 : 0); }); for (let c = 0; c < 5; c++) for (let s = 0; s < r.ns; s++) a['y' + c].push(cm(r.h[s * 5 + c]));
    for (const e of r.sg) { if (lines.has(e.j)) { (h.cross ||= []).push([i, [lines.get(e.j), +e.d.toFixed(2), e.dir]]); continue; } a.sr.push(i); a.sd.push(cm(e.d)); a.sw.push(e.dir > 0 ? 1 : 0); a.sg.push(e.g); a.sj.push(junction(e.j)); }
    for (const e of r.st) { a.tr.push(i); a.td.push(cm(e.d)); a.tw.push(e.dir > 0 ? 1 : 0); h.stops.push(e.n || ''); }
  });
  for (const [, , , q] of B.head || []) { a.hx.push(cm(q.x)); a.hy.push(cm(q.y)); a.hz.push(cm(q.z)); a.hd.push(ang(Math.atan2(q.tz, q.tx))); a.hj.push(junction(q.j)); a.hg.push(q.g); }
  for (const [, , , p] of B.ped || []) { const x = p.x + p.ax * 0.26 - p.tx * 0.085, z = p.z + p.az * 0.26 - p.tz * 0.085; a.wx.push(cm(x)); a.wy.push(cm(p.y)); a.wz.push(cm(z)); a.wd.push(ang(Math.atan2(p.tz, p.tx))); a.wj.push(junction(p.j)); a.wg.push(p.g); }
  for (const [, , , c] of (B.car || []).sort((p, q) => p[1] - q[1])) { a.cx.push(cm(c.x)); a.cy.push(cm(c.y)); a.cz.push(cm(c.z)); a.cw.push(ang(Math.atan2(Math.sin(c.yaw), Math.cos(c.yaw)))); a.ct.push(ang(c.pitch)); a.cm.push(word(h.models, c.md.name)); a.ch.push(c.hex); }
  (B.house || []).forEach(([, , , b, m], i) => { const base = Math.min(...b.p.map(e => hAt(e[0], e[1]))), top = hAt(m[0], m[1]) + b.h + 1; a.bn.push(b.p.length); for (const p of b.p) { a.bx.push(Math.round(p[0] * 20) * 5); a.bz.push(Math.round(p[1] * 20) * 5); } a.lo.push(cm(base + (b.mh || -3))); a.hi.push(cm(base + b.h)); a.bt.push(cm(top)); a.bf.push(/^(roof|shelter|carport)$/.test(b.c) || b.over ? 1 : 0); if (b.y0 !== undefined) (h.under ||= {})[i] = b.y0; });
  for (const [, , , p] of B.park || []) { a.gn.push(p.p.length); for (const q of p.p) { a.gx.push(Math.round(q[0]) * 100); a.gz.push(Math.round(q[1]) * 100); } }
  (B.path || []).forEach(([, , , p, W], i) => { a.an.push(p.pts.length); for (const q of p.pts) { a.ax.push(cm(q[0])); a.az.push(cm(q[1])); } a.as.push(cm(p.side || 0)); a.ag.push(p.sgn < 0 ? 0 : 1); a.am.push(cm(p.mall || 0)); for (const c of APP.life.people.step.crossings(p)) { a.bp.push(i); a.b0.push(cm(c.d0)); a.b1.push(cm(c.d1)); } for (const w of W) { a.mp.push(i); a.mz.push(word(h.zones, w.z)); a.mu.push(Math.round(w.u * 1e4)); a.md.push(cm(Math.min(p.L, Math.max(0, w.d)))); a.mw.push(w.dir > 0 ? 1 : 0); a.mv.push(cm(w.v)); a.mo.push(cm(w.off)); } });
  for (const [, x, z] of B.spot || []) { a.ox.push(cm(x)); a.oz.push(cm(z)); } for (const [, x, z] of B.flock || []) { a.fx.push(cm(x)); a.fz.push(cm(z)); } for (const [, x, z, w] of B.ibis || []) { a.ix.push(cm(x)); a.iz.push(cm(z)); a.ia.push(ang(w.a % 6.2832)); }
  for (const [, , , w] of (B.wire || []).sort((p, q) => p[1] - q[1])) for (let c = 0; c < 7; c++) a['v' + c].push(cm(w[c]));
  { const T = new Map(); for (const [, , , l] of B.lamp || []) { const q = JSON.stringify([l.c.map(v => +v.toFixed(3)), l.h ?? 7.5, l.p ?? 1]); let i = T.get(q); if (i === undefined) { T.set(q, i = h.lamps.length); h.lamps.push(JSON.parse(q)); } a.lx.push(Math.round(l.x * 10)); a.ly.push(Math.round(l.y * 10)); a.lz.push(Math.round(l.z * 10)); a.lk.push(i); } }
  const z = new Uint8Array(await new Response(new Blob(pack(h, a)).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); let s = ''; for (let i = 0; i < z.length; i += 32768) s += String.fromCharCode(...z.subarray(i, i + 32768)); return btoa(s);
}
