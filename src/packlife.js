// The life of the suburb packs: what moves, and what can be walked into, in the squares that packs.js shows.
// Each square has a second, smaller part in its file (made by tools/bake_life.py) with its streets and their heights, traffic lights, parked cars, house outlines, wires, lamps, parks, and the people on its paths.
// It is fetched with the square and handed to the same builders that look after the city (add), and taken away with it (drop), so only the suburbs near the view cost anything.
import { fileOf } from './packs.js';
import { more, inOutline } from './nearby.js';
import { fleet } from './vehicles.js';

const C = 40, KIND = /^(primary|secondary|tertiary|residential|unclassified|living_street)$/, EDGE = /^(trunk|primary|secondary|tertiary|residential|unclassified|living_street|busway)$/;
export async function buildPackLife(APP, packs, v = '') {
  const { traffic, people } = APP.life, on = new Map(), st = { loaded: 0, failed: 0, worst: 0, on }, W = new Worker(new URL('./packwork.js' + v, import.meta.url), { type: 'module' });
  const abs = u => new URL(u, document.baseURI).href, wait = new Set(), ready = [];
  W.onmessage = e => { const { k, err, life } = e.data; if (!wait.delete(k)) return; if (err) { st.failed++; console.warn('life of a pack not loaded', k, err); return; } ready.push([k, life]); };
  packs.came.push(k => { const at = packs.at[k]; if (at[3]) { wait.add(k); W.postMessage({ k, life: true, url: abs(`data/packs/${fileOf(k)}${v}`), at: at.slice(2) }); } });
  packs.gone.push(k => { wait.delete(k); const q = on.get(k); if (!q) return; on.delete(k); st.loaded--; traffic.drop(k); people.drop(k); people.step.unpark(q.solid); APP.kerb.drop(k); APP.hire?.unpark?.(q.solid); APP.roadsigns.drop(k); APP.power.drop(k); APP.green.drop(k); APP.lamps.drop(k); });
  st.update = () => { APP.lamps.update(); if (!ready.length) return; const t = performance.now(); start(...ready.shift()); st.worst = Math.max(st.worst, performance.now() - t); };

  function start(k, L) {
    if (on.has(k)) return; const { h, a } = L, q = { L, solid: [], streets: [] }; on.set(k, q); st.loaded++;
    // ---- traffic lights, and the streets
    const J = []; for (let i = 0; i < a.jg0.length; i++) J.push([a.jg0[i] / 1000, a.jg1[i] / 1000, a.joff[i] / 1000]); const turn = r => [Math.cos(r / 1e4), Math.sin(r / 1e4)];
    const heads = [], peds = []; for (let i = 0; i < a.hx.length; i++) heads.push([a.hx[i] / 100, a.hy[i] / 100, a.hz[i] / 100, ...turn(a.hd[i]), a.hj[i], a.hg[i]]); for (let i = 0; i < a.wx.length; i++) peds.push([a.wx[i] / 100, a.wy[i] / 100, a.wz[i] / 100, ...turn(a.wd[i]), a.wj[i], a.wg[i]]);
    const lights = APP.roadsigns.add(k, J, heads, peds), R = []; let p = 0, s = 0;
    for (let i = 0; i < a.rk.length; i++) {
      const n = a.rn[i], pts = [], D = [0], ends = [], f = a.rf[i]; for (let j = 0; j < n; j++, p++) { pts.push([a.px[p] / 100, a.pz[p] / 100]); if (a.pv[p]) ends.push(j); if (j) D.push(D[j - 1] + Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1])); }
      const ns = a.rs[i], y = new Float32Array(ns * 5); for (let c = 0; c < 5; c++) for (let j = 0; j < ns; j++) y[j * 5 + c] = a['y' + c][s + j] / 100; s += ns;
      const o = { k: h.kinds[a.rk[i]], w: a.rw[i] / 100, ow: !!(f & 1), loop: !!(f & 2), tn: !!(f & 4), low: !!(f & 8), br: !!(f & 16), kerb: !!(f & 32), acc: f >> 6 & 3, ln: a.rl[i] ? [a.rl[i] & 15, a.rl[i] >> 4 & 15, a.rl[i] >> 8 & 15] : null, pts, D, ends, ns, h: y, sg: [], st: [] }; R.push(o); q.streets.push(o);
    }
    for (let i = 0; i < a.sr.length; i++) R[a.sr[i]].sg.push({ d: a.sd[i] / 100, dir: a.sw[i] ? 1 : -1, g: a.sg[i], j: lights[a.sj[i]] });
    for (const [i, X] of h.cross || []) { const x = APP.crossings.list.find(c => c.name === X[0]); if (x) R[i].sg.push({ d: X[1], dir: X[2], g: 0, j: x.sig }); }      // the stop lines of a level crossing
    for (let i = 0; i < a.tr.length; i++) R[a.tr[i]].st.push({ d: a.td[i] / 100, dir: a.tw[i] ? 1 : -1, n: h.stops[i] });
    if (R.length) traffic.add(k, R);
    // ---- parked cars
    if (fleet.ok) { const P = []; for (let i = 0; i < a.cx.length; i++) { const md = fleet.models[h.models[a.cm[i]]]; if (md) P.push({ x: a.cx[i] / 100, y: a.cy[i] / 100, z: a.cz[i] / 100, yaw: a.cw[i] / 1e4, pitch: a.ct[i] / 1e4, md, hex: a.ch[i] }); } if (P.length) { APP.kerb.add(k, P); q.solid = P.map(c => APP.kerb.solid(c)); people.step.park(q.solid); APP.hire?.park?.(q.solid); } }
    // ---- people: each walker keeps to one stretch of path
    const paths = []; let u = 0; for (let i = 0; i < a.an.length; i++) { const pts = [], D = [0]; for (let j = 0; j < a.an[i]; j++, u++) { pts.push([a.ax[u] / 100, a.az[u] / 100]); if (j) D.push(D[j - 1] + Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1])); } paths.push({ pts, D, L: D[D.length - 1], side: a.as[i] / 100, sgn: a.ag[i] ? 1 : -1, mall: a.am[i] / 100, X0: [] }); }
    for (let i = 0; i < a.bp.length; i++) paths[a.bp[i]].X0.push([a.b0[i] / 100, a.b1[i] / 100]);
    const walk = []; for (let i = 0; i < a.mp.length; i++) walk.push({ p: paths[a.mp[i]], z: h.zones[a.mz[i]], u: a.mu[i] / 1e4, d: a.md[i] / 100, dir: a.mw[i] ? 1 : -1, v: a.mv[i] / 100, off: a.mo[i] / 100 });
    const spots = [], fl = [], ib = []; for (let i = 0; i < a.ox.length; i++) spots.push([a.ox[i] / 100, a.oz[i] / 100]); for (let i = 0; i < a.fx.length; i++) fl.push([a.fx[i] / 100, a.fz[i] / 100]); for (let i = 0; i < a.ix.length; i++) ib.push([a.ix[i] / 100, a.iz[i] / 100, a.ia[i] / 1e4]);
    if (walk.length || spots.length) people.add(k, walk, spots); if (fl.length || ib.length) APP.green.add(k, fl, ib);
    // ---- wires and lamps
    if (a.v0.length) { const n = a.v0.length, V = new Float32Array(n * 7); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < n; i++) { for (let c = 0; c < 7; c++) V[i * 7 + c] = a['v' + c][i] / 100; x0 = Math.min(x0, V[i * 7]); x1 = Math.max(x1, V[i * 7]); z0 = Math.min(z0, V[i * 7 + 2]); z1 = Math.max(z1, V[i * 7 + 2]); } APP.power.add(k, V, (x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2); }
    const lamps = []; for (let i = 0; i < a.lx.length; i++) { const [c, H, P] = h.lamps[a.lk[i]]; lamps.push({ x: a.lx[i] / 10, y: a.ly[i] / 10, z: a.lz[i] / 10, c, h: H, p: P }); } if (lamps.length) APP.lamps.add(k, lamps);
    L.a = { bn: a.bn, bx: a.bx, bz: a.bz, lo: a.lo, hi: a.hi, bt: a.bt, bf: a.bf, gn: a.gn, gx: a.gx, gz: a.gz };
  }

  // ================================================================= questions about a place
  const box = (q, a, b) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const v of a) { if (v < x0) x0 = v; if (v > x1) x1 = v; } for (const v of b) { if (v < z0) z0 = v; if (v > z1) z1 = v; } return [x0, x1, z0, z1]; }, key = (i, j) => i * 100003 + j, none = [];
  const grid = () => { const m = new Map(); return { m, put(x0, x1, z0, z1, o) { for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let j = Math.floor(z0 / C); j <= Math.floor(z1 / C); j++) { const k = key(i, j); let l = m.get(k); if (!l) m.set(k, l = []); l.push(o); } } }; };
  // the houses of a square, made into objects the first time anybody asks about a place in it
  const houses = q => { const { a, h } = q.L, G = grid(); let p = 0; for (let i = 0; i < a.bn.length; i++) { const P = []; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let j = 0; j < a.bn[i]; j++, p++) { const x = a.bx[p] / 100, z = a.bz[p] / 100; P.push([x, z]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } G.put(x0, x1, z0, z1, { p: P, lo: a.lo[i] / 100, hi: a.hi[i] / 100, top: a.bt[i] / 100, y0: h.under?.[i] ?? -1e9, pass: !!(a.bf[i] & 1) }); } return G.m; };
  more.buildings = (x, z) => { let R = null; const k = key(Math.floor(x / C), Math.floor(z / C)); for (const q of on.values()) { const b = q.bb ||= box(q, q.L.a.bx, q.L.a.bz); if (x * 100 < b[0] || x * 100 > b[1] || z * 100 < b[2] || z * 100 > b[3]) continue; const l = (q.houses ||= houses(q)).get(k); if (l) R = R ? R.concat(l) : l; } return R || none; };
  more.inside = (x, z) => { for (const b of more.buildings(x, z)) if (inOutline(b.p, x, z)) return true; return false; };
  more.park = (x, z) => { for (const q of on.values()) { const { gn, gx, gz } = q.L.a; if (!gn.length) continue; if (!q.parks) { q.parks = []; let p = 0; for (const n of gn) { const P = []; for (let j = 0; j < n; j++, p++) P.push([gx[p] / 100, gz[p] / 100]); q.parks.push([P, box(q, P.map(e => e[0]), P.map(e => e[1]))]); } } for (const [P, b] of q.parks) if (x > b[0] && x < b[1] && z > b[2] && z < b[3] && inOutline(P, x, z)) return true; } return false; };
  // the streets of a square, sorted the same way
  const lanes = q => { const G = grid(); for (const o of q.streets) if (EDGE.test(o.k) && !o.br && !o.low) { const hw = o.w / 2 + (o.kerb ? 2 : 0); for (let i = 1; i < o.pts.length; i++) { const a = o.pts[i - 1], b = o.pts[i]; G.put(Math.min(a[0], b[0]) - 16, Math.max(a[0], b[0]) + 16, Math.min(a[1], b[1]) - 16, Math.max(a[1], b[1]) + 16, [a[0], a[1], b[0], b[1], hw, o.k]); } } return G.m; };
  const near = (q, x, z, r) => { const b = q.sb ||= box(q, q.streets.flatMap(o => [o.pts[0][0], o.pts[o.pts.length - 1][0], o.pts[o.pts.length >> 1][0]]), q.streets.flatMap(o => [o.pts[0][1], o.pts[o.pts.length - 1][1], o.pts[o.pts.length >> 1][1]])); return x > b[0] - r && x < b[1] + r && z > b[2] - r && z < b[3] + r; };
  more.street = (x, z) => { let m = null; const k = key(Math.floor(x / C), Math.floor(z / C)); for (const q of on.values()) { if (!q.streets.length || !near(q, x, z, 120)) continue; for (const s of (q.lanes ||= lanes(q)).get(k) || none) { const dx = s[2] - s[0], dz = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(s[0] + dx * t - x, s[1] + dz * t - z) - s[4]; if (!m || d < m.d) m = { d, ri: -1, k: s[5] }; } } return m && m.d < 16 ? m : null; };
  more.roads = (x, z, r) => { const R = []; for (const q of on.values()) if (q.streets.length && near(q, x, z, r + 200)) for (const o of q.streets) if (o.pts.some(p => Math.abs(p[0] - x) < r + 200 && Math.abs(p[1] - z) < r + 200)) R.push(o.road ||= { p: o.pts, w: o.w, k: o.k, low: o.low || o.tn, big: /^(motorway|trunk|primary)/.test(o.k) }); return R; };
  more.starts = (x, z) => { const R = []; for (const q of on.values()) if (q.streets.length && near(q, x, z, 800)) for (const o of q.streets) if (KIND.test(o.k) && !o.br && !o.low) for (let i = 1; i < o.pts.length; i++) { const a = o.pts[i - 1], b = o.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l, w = o.w / 2 + 1.4; if (Math.abs(b[0] - x) < 1500 && Math.abs(b[1] - z) < 1500) for (const s of [1, -1]) R.push([a[0] + tz * w * s, a[1] - tx * w * s, tx, tz]); } return R; };
  return st;
}
