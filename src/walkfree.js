// Walking outside: streets, parks, bridges, platforms and the railway itself. Used by the "Walk freely" view and when leaving a train on foot.
import * as THREE from 'three';
import { extraGround } from './extraground.js';
import { more } from './nearby.js';
import { landAt } from './region.js';
import { buildSolids } from './solids.js';
import { hAt as hAt0, inMap as inMap0, deckAt, resample } from './world.js';
// Mount Coot-tha stands on its own ground (coottha.js): there its height counts, and it is ground to walk on like the built suburbs.
// Water: the river and the bay stand at 0.25 m, the lakes of Stradbroke at their own height. The bed is the ground under it; past chest height you swim.
let EXT = null, AP = null; const SEA = 0.25, DEEP = 1.3, lake = (x, z) => AP?.stradbroke?.plants?.wet(x, z) || null, open = (x, z) => !inMap0(x, z, 14) && landAt(x, z) < 0.3;
const hAt = (x, z) => { const e = EXT?.(x, z) ?? null; if (e !== null) { const l = e > 5 ? lake(x, z) : null; return l ? Math.min(e, l.y - l.d) : e; } return open(x, z) ? Math.min(0.2, AP?.stradbroke?.bed?.(x, z) ?? -3) : hAt0(x, z); }, inMap = (x, z, pad) => inMap0(x, z, pad) || (EXT?.(x, z) ?? null) !== null || open(x, z);
const waterAt = (x, z, g) => { const y = g > 5 ? lake(x, z)?.y ?? null : SEA; return y !== null && g < y ? y : null; };

const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const edge = (p, x, z) => { let d = 1e9; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[j], b = p[i], dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l)) : 0; d = Math.min(d, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)); } return d; };

export function buildWalk(APP) {
  EXT = extraGround(APP); AP = APP;
  const { world, sim } = APP, S = world.S, EYE = 1.64, STEP = 1.25, v = new THREE.Vector3(), q = new THREE.Vector3();
  const SO = buildSolids(APP), W = { x: 0, y: 0, z: 0, vx: 0, vz: 0, fall: 0, bob: 0, on: false, under: false, line: null };
  // ---- buildings, platforms and tunnel floors in a coarse grid
  const C = 30, cell = new Map(), put = (kind, p, o) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const e of p) { x0 = Math.min(x0, e[0]); x1 = Math.max(x1, e[0]); z0 = Math.min(z0, e[1]); z1 = Math.max(z1, e[1]); } for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let j = Math.floor(z0 / C); j <= Math.floor(z1 / C); j++) { const k = i * 100003 + j; let c = cell.get(k); if (!c) cell.set(k, c = { b: [], p: [], r: [], d: [] }); c[kind].push(o); } };
  const at = (x, z) => cell.get(Math.floor(x / C) * 100003 + Math.floor(z / C));
  for (const b of S.buildings) { if (/^(roof|shelter|carport)$/.test(b.c) || b.over || b.p.length < 3) continue; const base = Math.min(...b.p.map(e => hAt(e[0], e[1]))); put('b', b.p, { p: b.p, lo: base + (b.mh || -3), hi: base + b.h }); }
  for (const pl of S.platforms) put('p', pl.p, pl); for (const d of S.decks || []) put('d', d.p, d);
  for (const r of S.rails) if (r.kind !== 'surface') for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], b = r.pts[i + 1]; put('r', [[a.x - 4, a.z - 4], [a.x + 4, a.z + 4], [b.x - 4, b.z - 4], [b.x + 4, b.z + 4]], { a, b, w: r.kind === 'tunnel' ? 3.6 : 2.3, tun: r.kind === 'tunnel' }); }
  const top = (pl, x, z) => pl.y + 1 + (pl.hf ? pl.hf(x, z) : 0);
  // in a road tunnel: a road surface at foot level that lies under the ground. There the buildings above are not in the way.
  // the track bed of a railway tunnel at this spot, the one nearest to height y (null: none)
  const railBed = (c, x, z, y) => { let best = null; if (c) for (const r of c.r) if (r.tun) { const dx = r.b.x - r.a.x, dz = r.b.z - r.a.z, l = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((x - r.a.x) * dx + (z - r.a.z) * dz) / l)); if (Math.hypot(r.a.x + dx * u - x, r.a.z + dz * u - z) < r.w) { const d = r.a.y + (r.b.y - r.a.y) * u - 0.1; if (best === null || Math.abs(d - y) < Math.abs(best - y)) best = d; } } return best; };
  const inTunnel = (x, y, z) => { const g = hAt(x, z); let d = deckAt(x, z, y - 0.6); if (d !== null && d < g - 0.8 && Math.abs(d - y) < 0.9) return true; d = railBed(at(x, z), x, z, y); return d !== null && d < g - 0.8 && Math.abs(d - y) < 0.9; };
  const onRoad = (x, z, f) => { const d = deckAt(x, z, f - 0.6); return d !== null && Math.abs(d - f) < 0.06; };      // f is the surface of a drawn road
  const wall = (x, y, z) => { for (const b of at(x, z)?.b || []) if (y + 1.7 > b.lo && y < b.hi - 0.5 && inside(b.p, x, z)) return !inTunnel(x, y, z); for (const b of more.buildings(x, z)) if (!b.pass && y + 1.7 > b.lo && y < b.hi - 0.5 && inside(b.p, x, z)) return !inTunnel(x, y, z); return !!APP.coastCity?.city?.wall(x, y, z); };
  // the highest surface that can be reached with one step from height y; null = nothing to stand on
  // wet: may go into the water (on foot, not on a scooter)
  function floor(x, z, y, wet) { const s = W.on ? SO.floor(x, z, y) : null; if (W.on && SO.below(x, z, y)) return s; const g = ground(x, z, y, wet); return s !== null && (g === null || s > g - 0.02) ? s : g; }
  function ground(x, z, y, wet) {
    const up = y + (wet && W.water ? 2.3 : STEP); let best = null; const t = h => { if (h !== null && h <= up && (best === null || h > best)) best = h; }, g = hAt(x, z), c = at(x, z);
    { const d = deckAt(x, z, y - 0.6); if (d !== null && d < g - 0.25 && d > y - 0.9) return g - d > 1 ? d : d + (g + 0.2 - d) * (1 - (g - d)) / 0.75; }      // the road of a tunnel or an underpass, where it has gone under the ground: it counts before the ground above it
    { const d = railBed(c, x, z, y); if (d !== null && d < g - 0.25 && d > y - 0.9 && d <= y + STEP) return g - d > 1 ? d : d + (g + 0.2 - d) * (1 - (g - d)) / 0.75; }      // the same in a railway tunnel
    const wy = waterAt(x, z, g); if (wet && wy !== null && y < wy + 2.2) t(Math.max(g + 0.05, wy - DEEP)); else if (wet && g >= SEA && g <= 0.6) t(g + 0.05);
    if (g > 0.6 && (wy === null || wy - g < 0.2) || APP.nudgee?.wade(x, z)) t(g + (g > 0.6 ? 0.2 : 0.05)); t(deckAt(x, z, y - 0.6)); let h = y; for (let k = 0; k < 3 && best === null; k++) { h -= 3; t(deckAt(x, z, h)); }
    if (c) { for (const d of c.d) if (inside(d.p, x, z)) t(d.y); for (const pl of c.p) if (inside(pl.p, x, z)) t(top(pl, x, z)); for (const r of c.r) { const dx = r.b.x - r.a.x, dz = r.b.z - r.a.z, l = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((x - r.a.x) * dx + (z - r.a.z) * dz) / l)); if (Math.hypot(r.a.x + dx * u - x, r.a.z + dz * u - z) < r.w) t(r.a.y + (r.b.y - r.a.y) * u - 0.1); } }
    if (best === null && y < g - 0.3 && g + 0.2 <= y + 2.4) for (let k = 0; k < 16; k++) { const r = k < 8 ? 2.5 : 5, d = deckAt(x + Math.cos(k * 0.7854) * r, z + Math.sin(k * 0.7854) * r, y - 0.6); if (d !== null && Math.abs(d - y) < 0.9) return g + 0.2; }      // the end of a tunnel road that stops a little under the ground: one tall step up and out
    return best;
  }
  // ---- trains are solid, apart from their open doors
  function train(x, z) {
    for (const T of sim.trains) { const cars = T.model.cars; if (Math.hypot(cars[0].obj.position.x - x, cars[0].obj.position.z - z) > T.len + 30) continue;
      for (let i = 0; i < cars.length; i++) { const c = cars[i], o = c.obj; if (Math.hypot(o.position.x - x, o.position.z - z) > c.len / 2 + 4) continue; v.set(x, W.y + 1, z); o.worldToLocal(v); if (Math.abs(v.x) < 1.68 && Math.abs(v.z) < c.len / 2 + 0.3 && Math.abs(v.y - 1.5) < 3) return { T, i, c, x: v.x, z: v.z }; } }
    return null;
  }
  const doorOpen = (T, c, x, z) => { if (T.state !== 'dwell' || !T.doorSide || !((T.door || 0) > 0.55) || Math.sign(x) !== T.doorSide) return false; const D = APP.interiors.saloon(T.model.base, c.role).D, zi = z * (c.flip ? -1 : 1); return D.some(d => Math.abs(d - zi) < 0.85); };
  W.doorOpen = doorOpen; W.floor = floor; W.wall = (x, y, z) => wall(x, y, z) || SO.hit(x, y, z, 0.2); W.inTunnel = inTunnel; W.onRoad = onRoad; W.lim = (nx, nz, f, x, y, z) => onRoad(nx, nz, f) ? 1.3 : inTunnel(x, y, z) ? 2.4 : 0.55;      // how tall a step a scooter takes: more onto a drawn road, and out of the end of a tunnel W.train = train;
  // ---- places to start from
  let streets = null, plats = null;
  const street = (x, z) => {
    { const e = EXT(x, z); if (e !== null) return { x, z, y: e + 0.1, d: 0 }; }      // on the mountain: start where you are (its roads are part of its ground)
    if (!streets) { streets = []; for (const r of S.roads) if (/^(primary|secondary|tertiary|residential|unclassified|living_street|pedestrian)$/.test(r.k) && !r.br && !(r.layer < 0)) { const P = resample(r.p, 6); for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l, o = r.k === 'pedestrian' ? 0 : r.w / 2 + 1.4; for (const s of o ? [1, -1] : [1]) streets.push([a[0] + tz * o * s, a[1] - tx * o * s, tx, tz]); } } }
    let best = null, bd = 1e9; for (const L of [streets, more.starts(x, z)]) for (const s of L) { const d = Math.hypot(s[0] - x, s[1] - z); if (d >= bd) continue; const g = hAt(s[0], s[1]); if (g < 0.9 || wall(s[0], g, s[1]) || S.rails.some(r => r.kind !== 'tunnel' && r.pts.some(p => Math.hypot(p.x - s[0], p.z - s[1]) < 4))) continue; bd = d; best = { x: s[0], z: s[1], y: g + 0.1, tx: s[2], tz: s[3], d }; } return best;
  };
  const platform = (x, z, y) => {
    if (!plats) { plats = []; for (const pl of S.platforms) { const xs = pl.p.map(e => e[0]), zs = pl.p.map(e => e[1]); for (let a = Math.min(...xs); a < Math.max(...xs); a += 1.5) for (let b = Math.min(...zs); b < Math.max(...zs); b += 1.5) if (inside(pl.p, a, b) && edge(pl.p, a, b) > 1.2) plats.push([a, b, top(pl, a, b), pl]); } }
    let best = null, bd = 1e9; for (const p of plats) { const d = Math.hypot(p[0] - x, p[1] - z) + (y === undefined ? 0 : Math.abs(p[2] - y) * 2); if (d < bd) { bd = d; best = { x: p[0], z: p[1], y: p[2], pl: p[3], d }; } } return best;
  };
  let last = null; const go = (x, y, z) => { W.x = x; W.z = z; W.y = floor(x, z, y + 0.3) ?? y; W.vx = W.vz = W.fall = 0; W.on = true; last = null; };
  W.start = (x, z) => { const p = platform(x, z), s = street(x, z), k = p && p.d < 12 && (!s || p.d < s.d) ? p : s || p; go(k.x, k.y, k.z); return k; };
  W.place = go; W.street = street;
  W.onPlatform = () => (at(W.x, W.z)?.p || []).some(pl => inside(pl.p, W.x, W.z) && Math.abs(top(pl, W.x, W.z) - W.y) < 0.6);
  // E: from a platform or a tunnel up to the street, from the street to the nearest platform
  W.swap = () => { if (W.under || W.onPlatform()) { const s = street(W.x, W.z); if (s) go(s.x, s.y, s.z); return 'street'; } const p = platform(W.x, W.z); if (p) go(p.x, p.y, p.z); return p?.pl.name || 'platform'; };
  // ---- which tunnel the walker is in, for its roof and lamps
  let lines = null, lt = 0; const nearestLine = () => { if (!lines) { lines = []; for (const R of Object.values(sim.routes)) for (let d = 0; d < R.L; d += 5) { R.pos(d, q); lines.push([q.x, q.y, q.z, R, d]); } } let b = null, bd = 25; for (const l of lines) { const e = Math.hypot(l[0] - W.x, l[2] - W.z) + Math.abs(l[1] - W.y); if (e < bd) { bd = e; b = l; } } return b && { R: b[3], d: b[4] }; };

  // in the water: how deep, and the rings that a wader or swimmer leaves
  let sx = 0, sz = 0, st = 0, side = 1; const wade = dt => {
    const was = W.water, g = hAt(W.x, W.z), y = waterAt(W.x, W.z, g), d = y === null ? 0 : y - W.y; W.water = d > 0.08 && d < 2.5 ? { y, d, swim: d > DEEP - 0.15 } : null; if (!W.water) return; const R = APP.wakes; if (!R) return;
    if (!was || W.fall > 2) { for (let i = 0; i < 3; i++) R.ring(W.x, y, W.z, Math.min(1.6, 0.7 + W.fall * 0.2), 0.7 + i * 0.45 + W.fall * 0.1); sx = W.x; sz = W.z; }
    const sp = Math.hypot(W.vx, W.vz), far = Math.hypot(W.x - sx, W.z - sz); st += dt; if (far > 0.3) { side = -side; const c = W.vx / (sp || 1), s = W.vz / (sp || 1), w = W.water.swim ? 0.3 : 0.16; R.ring(W.x + s * w * side * 0.5 + c * 0.25, y, W.z - c * w * side * 0.5 + s * 0.25, Math.min(1.3, 0.55 + sp * 0.25), 0.4 + sp * 0.12, W.vx, W.vz); sx = W.x; sz = W.z; st = 0; } else if (st > 1.4) { st = 0; R.ring(W.x, y, W.z, 0.5, 0.45); }
  };
  W.step = (dt, kx, kz, fast, yaw) => {
    const dip = W.water ? Math.min(1, W.water.d / 1.1) : 0, sp = (fast ? 7 - 4 * dip : 2.2 - 0.7 * dip) / (Math.hypot(kx, kz) || 1), sy = Math.sin(yaw), cy = Math.cos(yaw), k = Math.min(1, dt * 9); W.vx += ((sy * kz - cy * kx) * sp - W.vx) * k; W.vz += ((cy * kz + sy * kx) * sp - W.vz) * k;
    const E = SO.lift(W.x, W.z, W.y), was = wall(W.x, W.y, W.z) || SO.below(W.x, W.z, W.y) || !!E || SO.on(W, hAt(W.x, W.z)); if (E) { W.x += E.vx * dt; W.z += E.vz * dt; } const n = Math.max(1, Math.ceil(Math.hypot(W.vx, W.vz) * dt / 0.25));
    for (let i = 0; i < n; i++) { const x0 = W.x, z0 = W.z; for (const ax of [0, 1]) {
      const nx = W.x + (ax ? 0 : W.vx * dt / n), nz = W.z + (ax ? W.vz * dt / n : 0); if (nx === W.x && nz === W.z) continue; if (!inMap(nx, nz, 14)) continue;
      const px = nx + Math.sign(W.vx) * (ax ? 0 : 0.3), pz = nz + Math.sign(W.vz) * (ax ? 0.3 : 0); if (!was && wall(px, W.y, pz)) continue; if (floor(nx, nz, W.y, true) === null) continue;
      const h = train(nx, nz); if (h && !train(W.x, W.z)) { if (doorOpen(h.T, h.c, h.x, h.z)) return { board: h }; continue; } W.x = nx; W.z = nz;
    } SO.push(W, x0, z0); }
    const hit = train(W.x, W.z); if (hit) { if (doorOpen(hit.T, hit.c, hit.x, hit.z) && Math.hypot(W.vx, W.vz) > 0.5) return { board: hit }; const s = Math.sign(hit.x) || 1; v.set(s * 1.72, 0, hit.z); hit.c.obj.localToWorld(v); W.x = v.x; W.z = v.z; }      // stepped aside for a passing train
    const f = floor(W.x, W.z, W.y, true); if (f === null || f >= W.y) { if (f !== null) W.y += Math.min(f - W.y, dt * (3 + (f - W.y) * 8)); W.fall = 0; } else { const gap = W.y - f; if (gap < 0.45) { W.y -= Math.min(gap, dt * 4); W.fall = 0; } else { if (!W.fall) W.from = W.y; W.fall += 9.8 * dt; W.y = Math.max(f, W.y - W.fall * dt); } }
    { const g = hAt(W.x, W.z); if (g > 0.6 && !SO.below(W.x, W.z, W.y) && W.y < g - 1 && (last ?? W.y) > g - 0.5) { W.y = g + 0.2; W.fall = 0; } last = W.y < g - 1 && W.fall ? W.from : W.y; }      // nobody drops through the ground into a tunnel
    wade(dt); W.bob += Math.hypot(W.vx, W.vz) * dt * 4; lt -= dt; if (lt <= 0) { lt = 0.3; W.under = W.y < hAt(W.x, W.z) - 1.5; W.line = W.under ? nearestLine() : null; }
    return null;
  };
  W.eye = out => out.set(W.x, W.y + EYE + Math.sin(W.bob) * 0.018 + (W.water?.swim ? Math.sin(performance.now() / 900) * 0.045 : 0), W.z);
  W.train = train;      // the scooter asks too (hire.js)
  return W;
}
