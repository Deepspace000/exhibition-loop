// Where every stripe at a street crossing goes. One set of rules for 3, 4, 5 and more streets, after the Brisbane City Council drawings BSD-3152 and BSD-3153:
//   with traffic lights: each street that comes in has two walking lines 3 m apart and a solid stop line 45 cm thick 1.2 m behind them. Nothing is painted in the middle.
//   without lights: the main street's lines run straight on. Each other street ends in a dashed give way line (60 cm dash, 60 cm gap), or a solid line where there is a stop sign, with a short unbroken centre line.
const R2 = 24;
export function planLines(S, nodes, lv, lit, key) {
  const main = l => l.filter(e => lv(S.roads[e.ri].k) >= 2 && !S.roads[e.ri].tn), J = new Map(), lines = { stop: [], give: [], walk: [], mid: [], zebra: [] }, stopAt = new Map();
  const cum = r => { if (r.cum) return r.cum; const D = [0]; for (let i = 1; i < r.p.length; i++) D.push(D[i - 1] + Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1])); Object.defineProperty(r, 'cum', { value: D, configurable: true }); return D; };
  for (const [k, l] of nodes) { if (l.length < 2) continue; const m = main(l); if (m.length < 2 || m.reduce((a, e) => a + (e.end ? 1 : 2), 0) < 3) continue; J.set(k, { k, m, x: l[0].x, z: l[0].z, sig: lit(l[0].x, l[0].z), c: null }); }
  const open = (r, gap) => { (r.jn = r.jn || []).push(gap); };
  // follow a street away from a crossing: its pieces, until the next crossing or 60 m
  const walk = (e, dir) => {
    const A = { w: S.roads[e.ri].w, r: S.roads[e.ri], ri: e.ri, dir, P: [[e.x, e.z]], seg: [], len: 0, to: null }; let { ri, i } = e, d = dir;
    for (let guard = 0; guard < 12; guard++) {
      const r = S.roads[ri], D = cum(r), i0 = i; let hit = null;
      while (i + d >= 0 && i + d < r.p.length) { const b = r.p[i + d], L = Math.abs(D[i + d] - D[i]); i += d; A.len += L; A.P.push(b); const k = key(b); if (J.has(k)) { hit = k; break; } if (A.len > 60) break; }
      A.seg.push({ ri, s0: D[i0], s1: D[i], d, t0: A.seg.length ? A.seg.at(-1).t1 : 0, t1: A.len }); if (hit) { A.to = hit; break; } if (A.len > 60) break;
      const nx = (nodes.get(key(r.p[i])) || []).filter(o => !(o.ri === ri) && o.end && lv(S.roads[o.ri].k) >= 2); if (nx.length !== 1 || S.roads[nx[0].ri].p.length < 2) break; ri = nx[0].ri; i = nx[0].i; d = i === 0 ? 1 : -1; } return A;
  };
  const point = (A, t) => { let s = 0; const P = A.P; for (let i = 1; i < P.length; i++) { const L = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (t <= s + L && L > 0.01 || i === P.length - 1) { const f = L > 0.01 ? (t - s) / L : 0; return { x: P[i - 1][0] + (P[i][0] - P[i - 1][0]) * f, z: P[i - 1][1] + (P[i][1] - P[i - 1][1]) * f, tx: (P[i][0] - P[i - 1][0]) / (L || 1), tz: (P[i][1] - P[i - 1][1]) / (L || 1) }; } s += L; } return null; };
  const where = (A, t) => { const g = A.seg.find(q => t <= q.t1 + 0.01) || A.seg.at(-1); return { ri: g.ri, s: g.s0 + g.d * Math.min(t - g.t0, g.t1 - g.t0), d: g.d }; };
  const off = (x, z, P, lim) => { let m = 99; for (let i = 1, s = 0; i < P.length && s < lim; i++) { const a = P[i - 1], dx = P[i][0] - a[0], dz = P[i][1] - a[1], L = dx * dx + dz * dz; if (L < 1e-4) continue; s += Math.sqrt(L); const f = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L)); m = Math.min(m, Math.hypot(a[0] + dx * f - x, a[1] + dz * f - z)); } return m; };
  // the arms of each crossing, and the crossings that are really one: the two halves of a wide street, or both ends of an offset
  for (const j of J.values()) { j.arms = []; for (const e of j.m) { const n = S.roads[e.ri].p.length; if (e.i < n - 1) j.arms.push(walk(e, 1)); if (e.i > 0) j.arms.push(walk(e, -1)); } }
  const par = new Map(), find = k => { let a = k; while (par.has(a)) a = par.get(a); return a; };
  for (const j of J.values()) for (const A of j.arms) if (A.to && A.to !== j.k) { const q = J.get(A.to); if (!q) continue; const two = j.arms.concat(q.arms).filter(a => a.r.ow).length >= 3; if (A.len < (j.sig && q.sig ? R2 + (two ? 6 : 0) : j.sig !== q.sig ? 0 : two ? 20 : 8)) { const a = find(j.k), b = find(q.k); if (a !== b) par.set(a, b); } }
  const G = new Map(); for (const j of J.values()) { const k = find(j.k); let g = G.get(k); if (!g) G.set(k, g = []); g.push(j); }
  // signs and walking places of the map, on the point of the street they belong to
  const tag = new Map(); for (const n of S.roadnodes) if (n.k === 'stop' || n.k === 'give_way' || n.k === 'crossing') { const k = key([n.x, n.z]); if (!tag.has(k)) tag.set(k, n); }
  const used = new Set(); let count = {}; const at = []; let merge = 0;
  for (const [root, js] of G) {
    const inside = new Set(js.map(j => j.k)), arms = [], links = [], sig = js.some(j => j.sig), done = new Set();
    for (const j of js) for (const A of j.arms) { if (A.to && inside.has(A.to)) { const id = A.ri + ':' + Math.round(A.seg[0].s0 + A.seg.at(-1).s1); if (!done.has(id)) { done.add(id); links.push(A); } } else if (A.len > 1) arms.push(A); }
    if (arms.length < 3) continue; const head = A => { const q = point(A, Math.min(10, A.len * 0.9)), l = Math.hypot(q.x - A.P[0][0], q.z - A.P[0][1]) || 1; return [(q.x - A.P[0][0]) / l, (q.z - A.P[0][1]) / l]; }; for (const A of arms) A.h = head(A);
    // the main street through a crossing without lights: the pair that carries on best
    let thru = new Set(); if (!sig) {
      let best = null; for (let a = 0; a < arms.length; a++) for (let b = a + 1; b < arms.length; b++) { const A = arms[a], B = arms[b], c = -(A.h[0] * B.h[0] + A.h[1] * B.h[1]); if (c < 0.5) continue; const v = (lv(A.r.k) + lv(B.r.k)) * 4 + (A.r.n && A.r.n === B.r.n ? 7 : 0) + c * 8 + Math.min(A.w, B.w) * 0.3; if (!best || v > best.v) best = { v, A, B }; }
      if (best) { thru = new Set([best.A, best.B]); for (const A of arms) if (A.r.ow && lv(A.r.k) >= lv(best.A.r.k) && (A.r.n && (A.r.n === best.A.r.n || A.r.n === best.B.r.n))) thru.add(A); }
      else { const o = arms.slice().sort((a, b) => lv(b.r.k) - lv(a.r.k) || b.w - a.w); thru = new Set(o.slice(0, 2)); } }
    const n = arms.length; count[n] = (count[n] || 0) + 1; at.push([n, sig ? 1 : 0, Math.round(js[0].x), Math.round(js[0].z), arms[0].r.n || '']);
    for (const L of links) { const name = [...thru][0]?.r.n; if (!sig && L.r.n && L.r.n === name) continue; for (const g of L.seg) open(S.roads[g.ri], [(g.s0 + g.s1) / 2, Math.abs(g.s1 - g.s0) / 2 + 1]); }
    const spot = A => { for (const g of A.seg) { const r = S.roads[g.ri], D = cum(r); for (let i = 0; i < r.p.length; i++) { const t = g.t0 + (D[i] - g.s0) * g.d; if (t < 1 || t > Math.min(g.t1, 30) + 0.01) continue; const q = tag.get(key(r.p[i])); if (q) (A.tags = A.tags || []).push([t, q]); } } }; for (const A of arms) spot(A);
    for (const A of arms) {
      if (thru.has(A)) continue; const hw = A.w / 2; let mouth = 0;
      for (const o of arms.concat(links)) { if (o === A) continue; if (o.h && o.h[0] * A.h[0] + o.h[1] * A.h[1] < -0.9 && sig) continue; if (o.h && o.r.ow && A.r.ow && o.h[0] * A.h[0] + o.h[1] * A.h[1] > 0.965) continue;      // the other half of the same wide street
        for (let t = 0; t <= Math.min(26, A.len); t += 0.5) { if (t < mouth) continue; const q = point(A, t); for (const e of [-1, 0, 1]) if (off(q.x - q.tz * hw * 0.92 * e, q.z + q.tx * hw * 0.92 * e, o.P, 45) < o.w / 2 - (o.h && o.h[0] * A.h[0] + o.h[1] * A.h[1] > 0.9 && o.r.ow && A.r.ow ? 1.5 : 0)) { mouth = t + 0.5; break; } } }
      const out = A.r.ow && A.dir > 0, into = !out, br = t => { const w = where(A, t); return S.roads[w.ri].br; }; A.mouth = mouth; if (mouth > 20) { open(A.r, [A.seg[0].s0, 6]); merge++; continue; }
      const gapTo = t => { for (const g of A.seg) { if (g.t0 > t) break; open(S.roads[g.ri], [g.s0, Math.min(t, g.t1 + 0.5) - g.t0]); } };
      if (sig) {
        const X = A.tags?.filter(q => q[1].k === 'crossing' && q[0] > mouth - 3 && q[0] < mouth + 14).sort((a, b) => a[0] - b[0])[0]; let t = mouth + 1; const walk = /^(motorway|trunk_link)/.test(A.r.k) ? false : true;
        if (walk && A.len > mouth + 8 && !br(mouth + 3)) { const c = Math.max(mouth + 2, X ? X[0] : mouth + 2.6); if (X) used.add(X[1]); const q = point(A, c), w = where(A, c); lines.walk.push({ ...q, w: S.roads[w.ri].w }); t = c + 1.5 + 1.2 + 0.225; }
        t = Math.min(t, A.len - 1); gapTo(t); if (t < mouth - 0.5 || !into) continue;
        const w = where(A, t); lines.stop.push({ ri: w.ri, d: w.s, dir: -w.d, t: 0.45 }); stopAt.set(A.ri + ':' + -A.dir, { ri: w.ri, d: w.s + w.d * 0.8, dir: -w.d });
      } else {
        const t = Math.min(mouth + 0.3, A.len - 0.5); gapTo(t); A.r.low = A.r.low || []; A.r.low.push([A.seg[0].s0, mouth]); if (!into) continue;
        const T = A.tags?.filter(q => q[0] < mouth + 14), st = T?.some(q => q[1].k === 'stop'); for (const q of T || []) if (q[1].k !== 'crossing') used.add(q[1]); const w = where(A, t); lines[st ? 'stop' : 'give'].push({ ri: w.ri, d: w.s, dir: -w.d, t: 0.3 });
        if (!A.r.ow && A.w > 5.5 && !(A.r.ln && A.r.ln[0] + A.r.ln[1]) && A.len > mouth + 14) lines.mid.push({ A, a: t + 0.3, b: t + (A.w > 7 ? 9 : 6), point });
      }
    }
  }
  { const C = new Map(), k = (x, z) => Math.floor(x / 16) + ',' + Math.floor(z / 16); for (const q of lines.walk) { const i = k(q.x, q.z); let l = C.get(i); if (!l) C.set(i, l = []); l.push(q); }      // a walking place of the map beside one painted here is the same one
    for (const n of S.roadnodes) if (n.k === 'crossing' && n.c === 'traffic_signals' && !used.has(n)) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of C.get(k(n.x + a * 16, n.z + b * 16)) || []) if (Math.hypot(q.x - n.x, q.z - n.z) < 13) used.add(n); }
  return S.lines2 = { ...lines, used, stopAt, count, at, merge };
}
