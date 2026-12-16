// Fits the platforms to the trains. The mapped outlines stand up to 4 m away from some tracks and every platform was level,
// while the tracks beside them slope. Here the edges move to 1.6 m from the track centre, and the surface follows the train floors.
import * as THREE from 'three';

const EDGE = 1.6, REACH = 5.6, STEP = 5;
const inPoly = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
export function fitPlatforms(S) {
  const routes = Array.isArray(S.routes) ? S.routes : Object.values(S.routes), curved = new Map(routes.map(r => {        // the line as the trains run it: a smooth curve through the mapped points
    const o = []; r.nid.forEach((id, i) => { if (!id.includes('_')) o.push(i); }); const c = new THREE.CatmullRomCurve3(o.map(i => new THREE.Vector3(...r.pts[i])), false, 'centripetal'), v = new THREE.Vector3(), P = [];
    for (let k = 0; k < o.length - 1; k++) { const a = r.pts[o[k]], b = r.pts[o[k + 1]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 3)); for (let i = 0; i < n || (i === n && k === o.length - 2); i++) { c.getPoint((k + i / n) / (o.length - 1), v); const f = o[k] + (o[k + 1] - o[k]) * i / n, j = Math.min(r.pts.length - 2, Math.floor(f)); P.push([v.x, r.pts[j][1] + (r.pts[j + 1][1] - r.pts[j][1]) * (f - j), v.z]); } }
    return [r, P]; })), all = [...curved.values()];
  const NG = new Map(); { let seq = 0; const had = new Set(); for (const L of all) for (let i = 1; i < L.length; i++) { const p = L[i - 1], f = v => Math.round(v * 50), u = f(p[0]) + ',' + f(p[2]) + ',' + f(L[i][0]) + ',' + f(L[i][2]); if (had.has(u)) continue; had.add(u); const k = Math.floor(p[0] / 12) * 100003 + Math.floor(p[2] / 12); let l = NG.get(k); if (!l) NG.set(k, l = []); l.push([seq++, p, L[i]]); } }      // every piece of line (3 m each) by 12 m cell
  const near = (x, z, lines = all) => {            // nearest point on a running line: distance, point, direction, height
    let b = null, bd = 1e9;
    if (lines === all) {      // all lines: look only in the cells around (same answer as going through every piece: on a tie the earlier piece wins)
      let bs = 1e9; const ci = Math.floor(x / 12), cj = Math.floor(z / 12);      // ring after ring, until nothing nearer can follow
      for (let n = 0; n < 7 && (n < 2 || bd > ((n - 1) * 12 - 4) ** 2); n++) for (let a = ci - n; a <= ci + n; a++) for (let c = cj - n; c <= cj + n; c += Math.abs(a - ci) === n || !n ? 1 : 2 * n) { const l = NG.get(a * 100003 + c); if (l) for (let i = 0; i < l.length; i++) { const e = l[i], p = e[1], px = p[0], pz = p[2], ax = x - px, az = z - pz; if (ax > 60 || ax < -60 || az > 60 || az < -60) continue; const q = e[2], dx = q[0] - px, dz = q[2] - pz, l2 = dx * dx + dz * dz; if (!l2) continue; let t = (ax * dx + az * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = px + dx * t - x, ez = pz + dz * t - z, d = ex * ex + ez * ez; if (d < bd || d === bd && e[0] < bs) { bd = d; bs = e[0]; b = e; } } }
      if (!b) return b; const p = b[1], q = b[2], dx = q[0] - p[0], dz = q[2] - p[2], l2 = dx * dx + dz * dz, ll = Math.sqrt(l2), t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[2]) * dz) / l2));
      return { x: p[0] + dx * t, z: p[2] + dz * t, y: p[1] + (q[1] - p[1]) * t, ux: dx / ll, uz: dz / ll, d: Math.sqrt(bd) };
    }
    for (const L of lines) for (let i = 1; i < L.length; i++) { const p = L[i - 1], q = L[i], dx = q[0] - p[0], dz = q[2] - p[2], l2 = dx * dx + dz * dz; if (!l2 || Math.abs(p[0] - x) > 60 || Math.abs(p[2] - z) > 60) continue; const t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[2]) * dz) / l2)), ex = p[0] + dx * t, ez = p[2] + dz * t, d = Math.hypot(ex - x, ez - z); if (d < bd) { bd = d; const l = Math.sqrt(l2); b = { x: ex, z: ez, y: p[1] + (q[1] - p[1]) * t, ux: dx / l, uz: dz / l }; } }
    return b && { ...b, d: bd };
  };
  for (const pl of S.platforms) {
    let p = pl.p.slice(); if (p.length > 3 && p[0][0] === p.at(-1)[0] && p[0][1] === p.at(-1)[1]) p.pop(); if (p.length < 3) continue;
    const own = routes.filter(r => r.stops.some(s => s.plat === String(pl.ref) && (pl.name || '').includes(s.name))).map(r => curved.get(r)), fine = []; p.forEach((a, i) => { const b = p[(i + 1) % p.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.5)); for (let k = 0; k < n; k++) fine.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); });
    let cx = 0, cz = 0, far = 0, ax = 1, az = 0; for (const q of fine) { cx += q[0] / fine.length; cz += q[1] / fine.length; }
    for (const q of fine) { const d = Math.hypot(q[0] - cx, q[1] - cz); if (d > far) { far = d; ax = (q[0] - cx) / d; az = (q[1] - cz) / d; } }
    const mine = own.flatMap(L => { const o = []; let run = null; for (let i = 0; i < L.length; i++) { const nearby = Math.abs(L[i][0] - cx) < far + 64 && Math.abs(L[i][2] - cz) < far + 64; if (nearby || run) { if (!run) o.push(run = []); run.push(L[i]); if (!nearby) run = null; } } return o; });      // only the stretch of each line beside this platform
    const n = fine.length, out = [], bins = {}, sAt = (x, z) => (x - cx) * ax + (z - cz) * az; let moved = 0;
    for (let i = 0; i < n; i++) {
      const a = fine[(i + n - 1) % n], q = fine[i], b = fine[(i + 1) % n], N = near(q[0], q[1]); let r = q;
      if (N && N.d < REACH) {
        const k = Math.round(sAt(q[0], q[1]) / STEP), M = own.length ? near(q[0], q[1], mine) : N; if (M && M.d < 12) (bins[k] ||= []).push(M.y + 1);
        const par = (u, v) => { const dx = v[0] - u[0], dz = v[1] - u[1], l = Math.hypot(dx, dz); return l > 0.05 && Math.abs(dx * N.ux + dz * N.uz) / l > 0.9; };
        const back = N.d > EDGE + 0.8 && inPoly(p, q[0] + (N.x - q[0]) / N.d * 0.5, q[1] + (N.z - q[1]) / N.d * 0.5);      // the far edge of a narrow platform stays where it is
        if (!back && N.d > 0.4 && (N.d < EDGE || par(a, q) || par(q, b)) && Math.abs(N.d - EDGE) > 0.04) { r = [N.x + (q[0] - N.x) / N.d * EDGE, N.z + (q[1] - N.z) / N.d * EDGE]; moved++; }
      }
      const L = out.at(-1); if (!L || Math.hypot(L[0] - r[0], L[1] - r[1]) > 0.3) out.push(r);
    }
    pl.hf = () => 0; const ks = Object.keys(bins).map(Number).sort((u, v) => u - v); pl.p = out; pl.p.push(out[0].slice());
    if (ks.length < 3) continue;
    const k0 = ks[0], k1 = ks.at(-1); let T = []; for (let k = k0; k <= k1; k++) { const v = bins[k]; if (v) T.push(v.reduce((u, w) => u + w, 0) / v.length); else { const hi = ks.find(u => u > k), lo = ks.filter(u => u < k).at(-1), m = u => bins[u].reduce((c, w) => c + w, 0) / bins[u].length; T.push(m(lo) + (m(hi) - m(lo)) * (k - lo) / (hi - lo)); } }
    for (let pass = 0; pass < 2; pass++) T = T.map((v, i) => (T[Math.max(0, i - 1)] + 2 * v + T[Math.min(T.length - 1, i + 1)]) / 4);
    const top = T.reduce((u, v) => u + v, 0) / T.length; pl.y = top - 1; pl.bend = { cx, cz, ax, az };
    pl.hf = (x, z) => { const f = Math.max(0, Math.min(T.length - 1, sAt(x, z) / STEP - k0)), i = Math.min(T.length - 2, Math.floor(f)); let h = T[i] + (T[i + 1] - T[i]) * (f - i) - top; if (pl.flat) { const d = Math.abs(sAt(x, z) - pl.flat) - 16, w = Math.max(0, Math.min(1, d / 16)); h *= w * w * (3 - 2 * w); } return h; };
    pl.moved = moved;
  }
  NG.clear(); all.length = 0; curved.clear();      // the heights kept on each platform would otherwise hold on to all of this
}
// after everything on the platforms is built level: lower or raise it to the sloping surface (canopies stay level)
export function warpPlatforms(S, meshes, points = []) {
  const P = S.platforms.filter(q => q.bend).map(q => { const b = { q, top: q.y + 1, x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }; for (const [x, z] of q.p) { b.x0 = Math.min(b.x0, x - 4); b.x1 = Math.max(b.x1, x + 4); b.z0 = Math.min(b.z0, z - 4); b.z1 = Math.max(b.z1, z + 4); } return b; });
  const dist = (p, x, z) => { let c = false, d = 1e9; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[j], b = p[i]; if ((b[1] > z) !== (a[1] > z) && x < (a[0] - b[0]) * (z - b[1]) / (a[1] - b[1]) + b[0]) c = !c; if (a[0] > x + 2.5 && b[0] > x + 2.5 || a[0] < x - 2.5 && b[0] < x - 2.5 || a[1] > z + 2.5 && b[1] > z + 2.5 || a[1] < z - 2.5 && b[1] < z - 2.5) continue; const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l)) : 0, ex = a[0] + dx * t - x, ez = a[1] + dz * t - z, e = ex * ex + ez * ez; if (e < d) d = e; } return c ? 0 : Math.sqrt(d); };      // more than 2.5 m away does not matter
  const PG = new Map(); for (const b of P) for (let i = Math.floor(b.x0 / 60); i <= Math.floor(b.x1 / 60); i++) for (let j = Math.floor(b.z0 / 60); j <= Math.floor(b.z1 / 60); j++) { const k = i * 100003 + j, l = PG.get(k); if (l) l.push(b); else PG.set(k, [b]); }
  const memo = new Map(), shift = (x, y, z) => {
    const near = PG.get(Math.floor(x / 60) * 100003 + Math.floor(z / 60)); if (!near) return 0; const k = (Math.round(x * 100) + 8388608) * 16777216 + Math.round(z * 100) + 8388608; let L = memo.get(k); if (!L) { L = []; for (const b of near) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) { const d = dist(b.q.p, x, z); if (d < 2.5) L.push([d, b.top, b.q.hf(x, z)]); } L.sort((u, v) => u[0] - v[0]); memo.set(k, L); }
    for (const [, top, h] of L) { const e = y - top; if (e < -3.5 || e > 9) continue; const w = Math.max(0, Math.min(1, (e - 3.4) / 0.45)); return h * (1 - w); } return 0;
  };
  for (const m of meshes) { const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i++) { const h = shift(a.getX(i), a.getY(i), a.getZ(i)); if (h) a.setY(i, a.getY(i) + h); } (a.data || a).needsUpdate = true; m.geometry.computeBoundingSphere(); if (m.geometry.boundingBox) m.geometry.computeBoundingBox(); }
  for (const p of points) p[1] += shift(p[0], p[1], p[2]);
  return shift;
}
