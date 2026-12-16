// Quick lookups shared by the street modules: which building or which street is at a place.
const IN = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const C = 40, k = (a, b) => a * 100003 + b;
export function buildingGrid(S) {
  if (S._bg) return S._bg; const g = new Map();
  for (const b of S.buildings) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of b.p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); } for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let j = Math.floor(z0 / C); j <= Math.floor(z1 / C); j++) { let l = g.get(k(i, j)); if (!l) g.set(k(i, j), l = []); l.push(b); } }
  const cell = (x, z) => g.get(k(Math.floor(x / C), Math.floor(z / C))) || [];
  return S._bg = { at: (x, z) => { for (const b of cell(x, z)) if (IN(b.p, x, z)) return b; return null; },
    near: (x, z, r) => { const s = new Set(); for (let i = Math.floor((x - r) / C); i <= Math.floor((x + r) / C); i++) for (let j = Math.floor((z - r) / C); j <= Math.floor((z + r) / C); j++) for (const b of g.get(k(i, j)) || []) s.add(b); return [...s]; } };
}
// nearest point on a building's walls: { d, i, t, x, z }
export function nearestWall(b, x, z) { let m = null; const p = b.p; for (let i = 0; i < p.length; i++) { const a = p[i], q = p[(i + 1) % p.length], dx = q[0] - a[0], dz = q[1] - a[1], L2 = dx * dx + dz * dz; if (L2 < 0.01) continue; const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2)), px = a[0] + dx * t, pz = a[1] + dz * t, d = Math.hypot(px - x, pz - z); if (!m || d < m.d) m = { d, i, t, x: px, z: pz }; } return m; }
const ST = { motorway: 0, trunk: 1, primary: 1, secondary: 1, tertiary: 1, residential: 1, unclassified: 1, living_street: 1, pedestrian: 2, busway: 1 };
export function streetGrid(S) {
  if (S._sg) return S._sg; const g = new Map();
  S.roads.forEach((r, ri) => { if (!ST[r.k] || r.br || r.layer < 0) return; const hw = r.w / 2 + (r.kerb === 'sub' || r.kerb === 'cityP' ? 2 : 0); for (let i = 1; i < r.p.length; i++) { const a = r.p[i - 1], b = r.p[i], s = [a[0], a[1], b[0], b[1], hw, ri]; for (let x = Math.floor((Math.min(a[0], b[0]) - 16) / C); x <= Math.floor((Math.max(a[0], b[0]) + 16) / C); x++) for (let z = Math.floor((Math.min(a[1], b[1]) - 16) / C); z <= Math.floor((Math.max(a[1], b[1]) + 16) / C); z++) { let l = g.get(k(x, z)); if (!l) g.set(k(x, z), l = []); l.push(s); } } });
  // the nearest street edge within 16 m: { d (from its kerb), ri }
  return S._sg = (x, z) => { let m = null; for (const s of g.get(k(Math.floor(x / C), Math.floor(z / C))) || []) { const dx = s[2] - s[0], dz = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(s[0] + dx * t - x, s[1] + dz * t - z) - s[4]; if (!m || d < m.d) m = { d, ri: s[5] }; } return m && m.d < 16 ? m : null; };
}
// What the loaded suburb packs add to these answers (filled in by packlife.js): the buildings with a wall at a place ({ p, lo, hi, top, y0, pass }), whether a place is inside one, the nearest street edge, and the streets within r metres, places beside a street to start walking from, and whether a place lies in a park.
export const more = { buildings: () => [], inside: () => false, street: () => null, roads: () => [], starts: () => [], park: () => false };
export const inOutline = IN;
