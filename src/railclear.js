// Where the railway is at ground level, so footpaths and people can be kept off it.
export function railClear(S) {
  const g = new Map(), C = 6, key = (x, z) => Math.floor(x / C) + ',' + Math.floor(z / C);
  for (const rl of S.rails) if (rl.kind !== 'tunnel') {
    const P = rl.pts ? rl.pts.map(q => [q.x, q.y, q.z]) : rl.p;
    for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.5)); for (let j = 0; j < n; j++) { const t = j / n, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t, k = key(x, z); let L = g.get(k); if (!L) g.set(k, L = []); L.push(x, a[1] + (b[1] - a[1]) * t, z); } }
  }
  // is there a track at about this height within d metres? (tracks on bridges overhead do not count)
  const onTrack = (x, y, z, d) => {
    const r = Math.ceil(d / C), i0 = Math.floor(x / C), j0 = Math.floor(z / C);
    for (let i = i0 - r; i <= i0 + r; i++) for (let j = j0 - r; j <= j0 + r; j++) { const L = g.get(i + ',' + j); if (L) for (let q = 0; q < L.length; q += 3) if (Math.abs(L[q + 1] - y) < 3.2 && Math.hypot(L[q] - x, L[q + 2] - z) < d) return true; }
    return false;
  };
  return { onTrack };
}
// good runs of a path: ok[i] says whether the piece from point i to i + 1 is clear. Pieces that lie wholly between tracks (never 14 m clear) are left out too.
export function clearRuns(pts, ok, onTrack, hAt) {
  if (ok.every(Boolean)) return [[0, pts.length - 1]]; const out = []; let s = -1;
  for (let i = 0; i <= ok.length; i++) { if (ok[i] && s < 0) s = i; if (!ok[i] && s >= 0) { let open = false; for (let j = s; j <= i && !open; j++) open = !onTrack(pts[j][0], hAt(pts[j][0], pts[j][1]), pts[j][1], 14); if (open) out.push([s, i]); s = -1; } }
  return out;
}
