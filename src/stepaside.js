// People and cars keep out of each other's way: walkers step around parked and stopped cars, wait at the kerb for moving ones,
// and drivers stop for anybody who is already on the road in front of them. Only worked out near the camera.
import { hAt } from './world.js';
import { LITE } from './device.js';
import { streetGrid, buildingGrid, more } from './nearby.js';

const RANGE = 200, CELL = 48, C = 8, SHIFT = [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2, 2.5, -2.5, 3, -3, 3.5, -3.5, 4, -4], key = (x, z) => x * 73856 + z;
export function buildStepAside(S) {
  const city = streetGrid(S), road = (x, z) => { const a = city(x, z), b = more.street(x, z); return !a || b && b.d < a.d ? b : a; }, B = LITE ? null : buildingGrid(S), parked = new Map(), cars = new Map(), low = new Map(), used = []; let frame = 0, near = 0, cx = 0, cz = 0, dt = 0, veh = null;
  const solid = (x, z) => !!B && (!!B.at(x, z) || more.inside(x, z));
  // ---- where a footpath crosses a street: from d0 to d1 metres along it
  const at = (p, d, i) => { const D = p.D; while (i < D.length - 2 && D[i + 1] < d) i++; const a = p.pts[i], b = p.pts[i + 1], l = D[i + 1] - D[i] || 1, f = (d - D[i]) / l, o = p.side ? p.sgn * p.side : 0; return [a[0] + (b[0] - a[0]) * f + (b[1] - a[1]) / l * o, a[1] + (b[1] - a[1]) * f - (b[0] - a[0]) / l * o, i]; };
  const crossings = p => {
    const L = []; if (p.X0) for (const [d0, d1] of p.X0) L.push({ d0, d1 }); else { let q = null, i = 0; for (let d = 0; d <= p.L; d += 1) { const e = at(p, d, i); i = e[2]; const n = road(e[0], e[1]), on = n && n.d < -0.3 && (n.k || S.roads[n.ri].k) !== 'pedestrian'; if (on) { if (q && d - q.d1 < 2) q.d1 = d; else L.push(q = { d0: d, d1: d }); } } for (const c of L) { c.d0 = Math.max(0, c.d0 - 0.7); c.d1 = Math.min(p.L, c.d1 + 0.7); } }      // X0: worked out beforehand (suburb packs)
    for (const c of L) { const a = at(p, c.d0, 0), b = at(p, c.d1, 0); c.x = (a[0] + b[0]) / 2; c.z = (a[1] + b[1]) / 2; c.l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; c.tx = (b[0] - a[0]) / c.l; c.tz = (b[1] - a[1]) / c.l; c.y = hAt(c.x, c.z); c.f = -1; c.in = []; c.w = p.mall || 0; }
    return L.filter(c => c.l > 2.5);
  };
  // ---- cars coming to a crossing: [vehicle, metres from its nose to the walking line, place on the line]
  const coming = c => {
    if (c.f === frame) return c.v; c.f = frame; c.v = []; c.in.length = 0; used.push(c); const gx = Math.floor(c.x / CELL), gz = Math.floor(c.z / CELL);
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const v of cars.get(key(gx + i, gz + j)) || []) {
      if (Math.abs((v.y ?? c.y) - c.y) > 3) continue; const k = c.tx * v.tz - c.tz * v.tx; if (Math.abs(k) < 0.3) continue;      // driving along the footpath, not across it
      const rx = c.x - v.x, rz = c.z - v.z, al = (rz * c.tx - rx * c.tz) / k, s = -(rx * v.tz - rz * v.tx) / k; if (Math.abs(s) > c.l / 2 + 1 || al < -v.len / 2 - (v.tail || 0) - c.w - 0.8 || al > 45) continue; c.v.push([v, al - v.len / 2 - c.w, s]);
    }
    return c.v;
  };
  const blocked = (c, hurry) => { for (const [v, a] of coming(c)) if ((v.s > 0.6 || v.hold) && a < (hurry ? Math.max(2.5, v.s * 1.3) : Math.max(5, v.s * 3.2))) return true; return false; };
  const add = (G, x, z, o) => { const k = key(Math.floor(x / C), Math.floor(z / C)); let l = G.get(k); if (!l) G.set(k, l = []); l.push(o); };
  return {
    park: L => { for (const c of L) add(parked, c.x, c.z, c); }, crossings,
    unpark: L => { const gone = new Set(L), K = new Set(L.map(c => key(Math.floor(c.x / C), Math.floor(c.z / C)))); for (const k of K) { const l = parked.get(k)?.filter(c => !gone.has(c)); if (l?.length) parked.set(k, l); else parked.delete(k); } }, traffic: t => { veh = t.veh; }, stats: { wait: 0, aside: 0 },
    begin(x, z, h) {
      frame++; cx = x; cz = z; dt = Math.min(h, 0.5); this.stats.wait = this.stats.aside = 0; cars.clear(); low.clear(); if (!veh || !h) return;
      for (const v of veh) { if (!v.x || Math.abs(v.x - x) > RANGE + 50 || Math.abs(v.z - z) > RANGE + 50) { v.yd = null; v.hold = 0; continue; } const k = key(Math.floor(v.x / CELL), Math.floor(v.z / CELL)); let l = cars.get(k); if (!l) cars.set(k, l = []); l.push(v); if (v.s < 0.6) for (let q = v.len / 2 - 2; q > -v.len / 2 - (v.tail || 0); q -= 5) add(low, v.x + v.tx * q, v.z + v.tz * q, { x: v.x + v.tx * q, z: v.z + v.tz * q, tx: v.tx, tz: v.tz, hl: 2.6, hw: v.wd / 2, y: v.y }); }
    },
    // how fast this walker may go now (0 = waits at the kerb)
    pace(w, i) {
      if (!veh || !w.x || Math.abs(w.x - cx) > RANGE || Math.abs(w.zz - cz) > RANGE) return 1; const X = w.p.X || (w.p.X = crossings(w.p)); let k = 1;
      for (const c of X) { if (w.d < c.d0 - 3 || w.d > c.d1 + 3) continue;
        if (w.d >= c.d0 && w.d <= c.d1) { coming(c); c.in.push(w); continue; }
        const gap = w.dir > 0 ? c.d0 - w.d : w.d - c.d1; if (gap < 0 || gap > 0.25 + (i % 7) * 0.3) continue;
        if (blocked(c, w.wt > 18)) { k = 0; w.wt = (w.wt || 0) + dt; this.stats.wait++; } else w.wt = 0; }
      if (k && w.to != null && Math.abs(w.to - (w.sh || 0)) > 0.3) k = w.hit ? 0.1 : 0.6; return k;
    },
    // how far to the side this walker keeps, so as not to walk into a car. (x, z) = the place without stepping aside, (fx, fz) = walking direction
    aside(w, i, x, z, fx, fz) {
      const sh = w.sh || 0; if (Math.abs(x - cx) > RANGE || Math.abs(z - cz) > RANGE) return w.sh = 0;
      w.q = (w.q || 0) - dt; if (w.q <= 0 || w.to == null) { w.q = 0.18 + (i % 5) * 0.03; const L = []; const gx = Math.floor(x / C), gz = Math.floor(z / C);
        for (const G of [parked, low]) if (G.size) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const l = G.get(key(gx + a, gz + b)); if (l) for (const c of l) if (c.y == null || Math.abs(c.y - (w.y || c.y)) < 2.5) L.push(c); }
        w.to = 0; w.hit = false; if (L.length) {
          const free = (s, from, to) => { for (let m = from; m <= to; m += 0.6) { const px = x + fx * m + fz * s, pz = z + fz * m - fx * s; for (const c of L) { const dx = px - c.x, dz = pz - c.z; if (Math.abs(dx * c.tx + dz * c.tz) < c.hl + 0.4 && Math.abs(dx * c.tz - dz * c.tx) < c.hw + 0.38) return false; } } return true; };
          let best = 1e9; if (!free(0, -0.6, 4.2) || sh) for (const s of SHIFT) { const cost = Math.abs(s) + Math.abs(s - sh * w.dir) * 0.4; if (cost >= best || !free(s, -0.6, 4.2)) continue; const px = x + fx * 1.5 + fz * s, pz = z + fz * 1.5 - fx * s, e = s ? road(px, pz) : null, more = cost + (e && e.d < -2.2 ? 2.5 : 0); if (more >= best || s && (solid(x + fz * s, z - fx * s) || solid(px, pz))) continue; best = more; w.to = s * w.dir; }
          w.hit = !free(sh * w.dir, 0, 0.9); } }
      const g = w.to - sh, m = 1.1 * dt; w.sh = Math.abs(g) <= m ? w.to : sh + Math.sign(g) * m; if (w.sh) this.stats.aside++; return w.sh;
    },
    // drivers stop for people on the road; someone who has waited a while gets a turn
    end() {
      if (!veh || !dt) return; for (const l of cars.values()) for (const v of l) v.was = v.yd, v.yd = null;
      for (const c of used) { if (!c.in.length) continue; for (const [v, a, s] of c.v) { if (a < -0.4) continue; for (const w of c.in) { const p = w.d - (c.d0 + c.d1) / 2, q = s - p, r = v.wd / 2 + 0.75; if (Math.abs(q) < r || q * w.dir > 0 && Math.abs(q) < r + 2.2) { const g = Math.max(0, a - 1.1); if (v.yd == null || g < v.yd) v.yd = g; break; } } } }
      used.length = 0; for (const l of cars.values()) for (const v of l) { if (v.yd != null && v.s < 0.4) { v.yt = (v.yt || 0) + dt; if (v.yt > 1.5) v.hold = 1; } else if (v.s > 2 || v.yd == null && v.was == null && v.hold && (v.yt -= dt) < 0) { v.hold = 0; v.yt = 0; } }
    }
  };
}
