import { packCells } from './cells.js';
// Where the railway is at ground level, so footpaths and people can be kept off it.
export function railClear(S) {
  let g = new Map(); const C = 6, key = (x, z) => Math.floor(x / C) * 100003 + Math.floor(z / C);      // number keys: several times quicker to look up than text ones
  for (const rl of S.rails) if (rl.kind !== 'tunnel') {
    const P = rl.pts ? rl.pts.map(q => [q.x, q.y, q.z]) : rl.p;
    for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.5)); for (let j = 0; j < n; j++) { const t = j / n, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t, k = key(x, z); let L = g.get(k); if (!L) g.set(k, L = []); L.push(x, a[1] + (b[1] - a[1]) * t, z); } }
  }
  g = packCells(g);
  // is there a track at about this height within d metres? (tracks on bridges overhead do not count)
  const onTrack = (x, y, z, d) => {
    const r = Math.ceil(d / C), i0 = Math.floor(x / C), j0 = Math.floor(z / C);
    for (let i = i0 - r; i <= i0 + r; i++) for (let j = j0 - r; j <= j0 + r; j++) { const L = g.get(i * 100003 + j); if (L) for (let q = 0; q < L.length; q += 3) if (Math.abs(L[q + 1] - y) < 3.2 && Math.hypot(L[q] - x, L[q + 2] - z) < d) return true; }
    return false;
  };
  return { onTrack };
}
// would a pole here (from y0 up to y1) stand in the way of trains?
let poleGrid = null, poleOf = null;      // one list for everybody who asks; dropPoleCheck lets it go when the city is built (it is made again if needed)
export const dropPoleCheck = () => { poleGrid = poleOf = null; };
function poleList(S) {
  if (poleGrid && poleOf === S) return poleGrid; const g = poleGrid = new Map(), C = 4; poleOf = S; const add = (x, y, z) => { const k = Math.floor(x / C) * 100003 + Math.floor(z / C); let L = g.get(k); if (!L) g.set(k, L = []); L.push(x, y, z); };
  for (const rl of S.rails) { const P = rl.pts || rl.p.map(q => ({ x: q[0], y: q[1], z: q[2] })); for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z))); for (let j = 0; j <= n; j++) add(a.x + (b.x - a.x) * j / n, a.y + (b.y - a.y) * j / n, a.z + (b.z - a.z) * j / n); } }
  return g;
}
export function poleCheck(S) {
  const C = 4; return (x, z, y0, y1) => { const g = poleList(S), i0 = Math.floor(x / C), j0 = Math.floor(z / C); for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) { const L = g.get(i * 100003 + j); if (L) for (let q = 0; q < L.length; q += 3) if (Math.hypot(L[q] - x, L[q + 2] - z) < 2.3 && y1 > L[q + 1] && y0 < L[q + 1] + 4.6) return true; } return false; };
}
// a clear spot beside the track for something about `half` metres wide: the wanted distance out, or the nearest one that no train on any line touches
export function besideTrack(S) {
  let g = new Map(); const C = 4, put = (x, y, z) => { const k = Math.floor(x / C) * 100003 + Math.floor(z / C); let L = g.get(k); if (!L) g.set(k, L = []); L.push(x, y, z); };
  for (const rl of S.rails) { const P = rl.pts; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], n = Math.max(1, Math.ceil(a.distanceTo(b) / 0.8)); for (let j = 0; j < n; j++) put(a.x + (b.x - a.x) * j / n, a.y + (b.y - a.y) * j / n, a.z + (b.z - a.z) * j / n); } }
  g = packCells(g);
  const gap = (x, y, z) => { let b = 9; const i0 = Math.floor(x / C), j0 = Math.floor(z / C); for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) { const L = g.get(i * 100003 + j); if (L) for (let q = 0; q < L.length; q += 3) if (Math.abs(L[q + 1] - y) < 4.5) b = Math.min(b, Math.hypot(L[q] - x, L[q + 2] - z)); } return b; };
  // o: a point on the track with its heading hx, hz. Positive = left of the driver
  return (o, off, half, always) => {
    const want = 1.48 + half, ok = s => gap(o.x + o.hz * s, o.y, o.z - o.hx * s) >= want; let best = off, bg = -1;
    for (const s of [off, 2.0, 1.9, 1.8, 2.2, 2.4, 2.8, 3.2, 3.6, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, -2.0, -2.2, -2.5, -3, -3.5, -4, -5, -6]) { if (ok(s)) return s; const q = gap(o.x + o.hz * s, o.y, o.z - o.hx * s); if (q > bg) { bg = q; best = s; } }
    return always || bg > 1.45 + half * 0.6 ? best : null;
  };
}
// good runs of a path: ok[i] says whether the piece from point i to i + 1 is clear. Pieces that lie wholly between tracks (never 14 m clear) are left out too.
export function clearRuns(pts, ok, onTrack, hAt) {
  if (ok.every(Boolean)) return [[0, pts.length - 1]]; const out = []; let s = -1;
  for (let i = 0; i <= ok.length; i++) { if (ok[i] && s < 0) s = i; if (!ok[i] && s >= 0) { let open = false; for (let j = s; j <= i && !open; j++) open = !onTrack(pts[j][0], hAt(pts[j][0], pts[j][1]), pts[j][1], 14); if (open) out.push([s, i]); s = -1; } }
  return out;
}
