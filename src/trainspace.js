// Last check once everything is built: station furniture, roof steel and building parts that reach into the space a train passes through.
// Station pieces are pushed sideways until they are clear; building faces that hang across the line are taken out.
import * as THREE from 'three';
import { squareFixer } from './squares.js';

export function clearTrainSpace(scene, sim) {
  let g = new Map(); const C = 4, key = (x, z) => Math.floor(x / C) * 100003 + Math.floor(z / C), a = new THREE.Vector3(), b = new THREE.Vector3();
  const fill = () => { for (const R of Object.values(sim.routes)) for (let d = 1; d < R.L - 1; d += 1) { R.pos(d - 1, a); R.pos(d + 1, b); const l = Math.hypot(b.x - a.x, b.z - a.z) || 1, k = key((a.x + b.x) / 2, (a.z + b.z) / 2); let L = g.get(k); if (!L) g.set(k, L = []); const y = (a.y + b.y) / 2; if (!(L.lo < y)) L.lo = y; if (!(L.hi > y)) L.hi = y; L.push({ x: (a.x + b.x) / 2, y, z: (a.z + b.z) / 2, tx: (b.x - a.x) / l, tz: (b.z - a.z) / l }); } }; fill();
  const HW = 1.42, LO = 0.5, HI = 4.0;
  const hit = (x, y, z) => { const i = Math.floor(x / C), j = Math.floor(z / C); for (let p = i - 1; p <= i + 1; p++) for (let q = j - 1; q <= j + 1; q++) for (const c of g.get(p * 100003 + q) || []) { const h = y - c.y; if (h < LO || h > HI) continue; const dx = x - c.x, dz = z - c.z; if (Math.abs(dx * c.tx + dz * c.tz) > 0.8) continue; const v = dx * c.tz - dz * c.tx; if (Math.abs(v) < HW) return { c, v }; } return null; };
  const P = [0, 1, 2].map(() => new THREE.Vector3()), tri = (m, t, f) => { const ix = m.geometry.index.array, pa = m.geometry.attributes.position; if (ix[t] === ix[t + 1]) return; for (let k = 0; k < 3; k++) P[k].fromBufferAttribute(pa, ix[t + k]); const n = Math.min(40, Math.max(1, Math.ceil(Math.max(P[0].distanceTo(P[1]), P[1].distanceTo(P[2]), P[2].distanceTo(P[0])) / 0.5))); for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, w = 1 - u - v, h = hit(P[0].x * w + P[1].x * u + P[2].x * v, P[0].y * w + P[1].y * u + P[2].y * v, P[0].z * w + P[1].z * u + P[2].z * v); if (h && f(h) === false) return; } };
  const near = m => { const ix = m.geometry.index.array, pa = m.geometry.attributes.position, out = []; for (let t = 0; t < ix.length; t += 3) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, lo = 1e9, hi = -1e9; for (let k = 0; k < 3; k++) { const x = pa.getX(ix[t + k]), z = pa.getZ(ix[t + k]), h = pa.getY(ix[t + k]); if (h < lo) lo = h; if (h > hi) hi = h; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } let y = false; for (let i = Math.floor(x0 / C) - 1; i <= Math.floor(x1 / C) + 1 && !y; i++) for (let j = Math.floor(z0 / C) - 1; j <= Math.floor(z1 / C) + 1; j++) { const L = g.get(i * 100003 + j); if (L && lo <= L.hi + HI && hi >= L.lo + LO) { y = true; break; } } if (y) out.push(t); } return out; };
  const over = m => { const ix = m.geometry.index.array; let n = 0; for (const t of near(m)) { let bad = false; tri(m, t, () => { bad = true; return false; }); if (bad) { ix[t + 1] = ix[t + 2] = ix[t]; n++; } } if (n) m.geometry.index.needsUpdate = true; return n; };      // building faces that hang across the line are taken out
  squareFixer(m => { if (m.name === 'buildings-over' && m.geometry.index?.array) { g = new Map(); fill(); over(m); g = null; } });      // the same again for a map square that is built again later
  let moved = 0, cut = 0; const list = []; scene.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.geometry.index && (o.name === 'buildings-over' || /furniture|roofsteel|roofsB|signs/.test(o.name))) list.push(o); });
  for (const m of list) {
    const ix = m.geometry.index.array, pa = m.geometry.attributes.position;
    if (m.name === 'buildings-over') { cut += over(m); continue; }
    const cand = near(m), par = new Map(), find = i => { let r = i; while (par.has(r) && par.get(r) !== r) r = par.get(r); return r; }, at = new Map();
    for (let pass = 0; pass < 3; pass++) {
      const bad = new Map(); for (const t of cand) tri(m, t, h => { const r = ix[t], s = (HW + 0.04 - Math.abs(h.v)) * (h.v < 0 ? -1 : 1), e = bad.get(r); if (!e || Math.abs(s) > Math.abs(e.s)) bad.set(r, { s, c: h.c }); }); if (!bad.size) break;
      if (!par.size) for (let t = 0; t < ix.length; t += 3) for (let k = 0; k < 3; k++) { const i = ix[t + k]; if (!par.has(i)) { par.set(i, i); const q = pa.getX(i).toFixed(2) + ',' + pa.getY(i).toFixed(2) + ',' + pa.getZ(i).toFixed(2); if (at.has(q)) par.set(find(i), find(at.get(q))); else at.set(q, i); } const r0 = find(ix[t]), r1 = find(i); if (r0 !== r1) par.set(r1, r0); }
      const grp = new Map(); for (const [i, e] of bad) { const r = find(i), q = grp.get(r); if (!q || Math.abs(e.s) > Math.abs(q.s)) grp.set(r, e); }
      for (const i of par.keys()) { const e = grp.get(find(i)); if (e) pa.setXYZ(i, pa.getX(i) + e.c.tz * e.s, pa.getY(i), pa.getZ(i) - e.c.tx * e.s); } moved += grp.size; (pa.data || pa).needsUpdate = true;
    }
  }
  g = null;      // the grid of train paths is large: made again only if a map square near the track is built again
  return { moved, cut };
}
