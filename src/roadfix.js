// Takes out what stands on the motorways by mistake: shapes in the building data that are gantries and bridge ramps, seen from the air as buildings,
// and the loose pieces of the Western Freeway below Mount Coot-tha, which westfwy.js builds as a whole.
const WRONG = [[-6002, 3694], [-5958, 4158], [-5952, 4138], [-8168, 13637], [-8313, 13641], [-8189, 13630]];
export function prepRoadfix(S) {
  for (const b of S.buildings) { if (b.lm) continue; const q = b.p[0]; for (const w of WRONG) if (Math.abs(q[0] - w[0]) < 40 && Math.abs(q[1] - w[1]) < 40) { let x = 0, z = 0; for (const p of b.p) { x += p[0] / b.p.length; z += p[1] / b.p.length; } if (Math.hypot(x - w[0], z - w[1]) < 13) b.lm = 1; } if (b.n && /gantry/i.test(b.n)) b.lm = 1; }
  for (const r of S.roads) if (r.n === 'Western Freeway' && r.p.every(q => q[0] > -5500 && q[1] < 3000)) { r.k = 'none'; r.layer = -3; r.n = ''; }
  // under the Lane Control Gantry the map leaves two metres of road out: the ends are joined
  const ends = []; for (const r of S.roads) if (r.n === 'Western Freeway') for (const i of [0, r.p.length - 1]) if (Math.hypot(r.p[i][0] + 5984, r.p[i][1] - 3693) < 12) ends.push([r, i]);
  for (const [r, i] of ends) for (const [o, j] of ends) if (o !== r && r.p[i] !== o.p[j] && Math.hypot(r.p[i][0] - o.p[j][0], r.p[i][1] - o.p[j][1]) < 4) { const x = (r.p[i][0] + o.p[j][0]) / 2, z = (r.p[i][1] + o.p[j][1]) / 2; r.p[i][0] = o.p[j][0] = x; r.p[i][1] = o.p[j][1] = z; }
}
// Is a place under the deck of a bridge for cars? (within pad metres of it)
export function bridgeDecks(S) {
  const G = new Map(), C = 30; for (const r of S.roads) if ((r.br || r.layer > 0) && r.w > 4 && !/^(footway|cycleway|path|steps|pedestrian|none)$/.test(r.k)) for (let i = 1; i < r.p.length; i++) { const a = r.p[i - 1], b = r.p[i], s = [a[0], a[1], b[0], b[1], r.w / 2]; for (let x = Math.floor(Math.min(a[0], b[0]) / C) - 1; x <= Math.floor(Math.max(a[0], b[0]) / C) + 1; x++) for (let z = Math.floor(Math.min(a[1], b[1]) / C) - 1; z <= Math.floor(Math.max(a[1], b[1]) / C) + 1; z++) { const k = x * 100003 + z; let l = G.get(k); if (!l) G.set(k, l = []); l.push(s); } }
  return (x, z, pad) => { for (const [ax, az, bx, bz, w] of G.get(Math.floor(x / C) * 100003 + Math.floor(z / C)) || []) { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(ax + dx * t - x, az + dz * t - z) < w + pad) return true; } return false; };
}
