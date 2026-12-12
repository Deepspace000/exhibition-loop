// Dev check: finds carriages that overlap. In the page: O = await import('/tools/overlap.js'); O.run(APP, minutes)
const boxOf = (c) => { const e = c.obj.matrix.compose(c.obj.position, c.obj.quaternion, c.obj.scale).elements, l = Math.hypot(e[8], e[10]) || 1; return { x: e[12], y: e[13], z: e[14], fx: e[8] / l, fz: e[10] / l, hl: c.len / 2 }; };
// penetration of two flat boxes in metres (<= 0: apart)
export function pen(a, b, hw) {
  const dx = b.x - a.x, dz = b.z - a.z; let m = 1e9;
  for (const [ax, az] of [[a.fx, a.fz], [a.fz, -a.fx], [b.fx, b.fz], [b.fz, -b.fx]]) {
    const r = o => o.hl * Math.abs(o.fx * ax + o.fz * az) + hw * Math.abs(o.fz * ax - o.fx * az); m = Math.min(m, r(a) + r(b) - Math.abs(dx * ax + dz * az)); if (m <= 0) return m;
  }
  return m;
}
export function check(sim, hw = 1.4) {
  const L = []; for (const T of sim.trains) T.model.cars.forEach((c, k) => { if (c.obj.visible) L.push({ T, k, b: boxOf(c) }); });
  const out = []; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const p = L[i], q = L[j]; if (Math.abs(p.b.x - q.b.x) > 27 || Math.abs(p.b.z - q.b.z) > 27 || Math.abs(p.b.y - q.b.y) > 3.6) continue; const d = pen(p.b, q.b, hw); if (d > 0) out.push({ p, q, d, same: p.T === q.T }); }
  return out;
}
export function run(APP, min = 30, place = true) {
  const sim = APP.sim, res = new Map(), tick = APP.hooks.tick; let n = 0;
  for (let t = 0; t < min * 60; t += 1) {
    sim.step(0.5); sim.step(0.5); sim.placeAll(); n++;
    for (const o of check(sim)) { const k = o.same ? 'same train ' + o.p.T.R.id : [o.p.T.R.id, o.q.T.R.id].sort().join(' x '), e = res.get(k) || { k, secs: 0, max: 0, at: new Map() }; e.secs++; const a = `${Math.round(o.p.b.x / 60) * 60},${Math.round(o.p.b.z / 60) * 60}`; e.at.set(a, Math.max(e.at.get(a) || 0, +o.d.toFixed(2))); if (o.d > e.max) e.max = +o.d.toFixed(2); res.set(k, e); }
  }
  return [...res.values()].map(e => `${e.k}: ${e.secs}s max ${e.max}m | ${[...e.at].sort((a, b) => b[1] - a[1]).slice(0, 8).map(x => x.join('=')).join('  ')}`);
}
// smallest distance between neighbouring cars' ends along each line
export function gaps(APP) {
  const V = APP.camera.position.constructor, out = {}; for (const R of Object.values(APP.sim.routes)) { let w = 0, at = 0, b = 0; const A = new V(), B = new V(); for (let d = 30; d < R.L - 30; d += 1) { R.pos(d, A); R.pos(d + 24.35, B); const s = Math.hypot(A.x - B.x, A.z - B.z, A.y - B.y) - 24.35; if (s < w) { w = s; at = d; } if (s > b) b = s; } out[R.id] = `min ${w.toFixed(2)} at ${at}, max ${b.toFixed(2)}`; } return out;
}
// places where two lines run closer than `lim` without sharing the node
export function close(APP, lim = 2.9) {
  const RR = Object.values(APP.sim.routes), V = APP.camera.position.constructor, A = new V(), out = []; const g = new Map();
  for (const R of RR) for (let d = 0; d < R.L; d += 3) { R.pos(d, A); const k = Math.floor(A.x / 6) + ',' + Math.floor(A.z / 6); let l = g.get(k); if (!l) g.set(k, l = []); l.push([R, d, A.x, A.y, A.z]); }
  for (let i = 0; i < RR.length; i++) { const R = RR[i], runs = {}; for (let d = 0; d < R.L; d += 3) { R.pos(d, A); const cx = Math.floor(A.x / 6), cz = Math.floor(A.z / 6); const best = {}; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const q of g.get((cx + u) + ',' + (cz + v)) || []) { if (RR.indexOf(q[0]) <= i || Math.abs(q[3] - A.y) > 3.6) continue; const s = Math.hypot(q[2] - A.x, q[4] - A.z); if (s < (best[q[0].id] ?? 1e9)) best[q[0].id] = s; } for (const id in best) if (best[id] < lim) { const r = runs[id] ||= []; const e = r[r.length - 1]; if (e && d - e[1] < 10) { e[1] = d; e[2] = Math.min(e[2], best[id]); } else r.push([d, d, best[id]]); } }
    for (const id in runs) out.push(`${R.id} x ${id}: ` + runs[id].map(e => `${e[0]}-${e[1]} (${e[2].toFixed(1)})`).join(', ')); }
  return out;
}
