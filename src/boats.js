// River traffic: CityCat ferries calling at their terminals, cross-river ferries, powerboats, yachts under way and at moorings,
// paddlers and rowing crews by day. The boat models come from riverboats.js. Passengers walk on and off at the terminals.
import * as THREE from 'three';
import { W, rng, hAt } from './world.js';
import { makeLook, makeStaff, POSE } from './people.js';
import { buildLines, buildTerminals } from './ferries.js';
import { terminals, buildTerminalModels } from './terminals.js';
import { river, riverMesh, riverDark } from './riverboats.js';

const WATER_Y = 0.25, CELL = 8;
// terminals inside the modelled area (lat, lon)
export const TERMINALS = [      // Brisbane City Council open data
  ['North Quay', -27.47280, 153.02254], ['Riverside', -27.46707, 153.03126], ['Holman Street', -27.46571, 153.03350],
  ['Howard Smith Wharves', -27.46324, 153.03756], ['Dockside', -27.47239, 153.03919], ['South Bank', -27.47586, 153.02234],
  ['QUT Gardens Point', -27.47835, 153.02646], ['Maritime Museum', -27.47983, 153.02487],
];
const MARINAS = [[-27.4725, 153.0385, 18], [-27.4680, 153.0312, 5], [-27.4634, 153.0372, 6]];   // Dockside marina, Riverside pontoons, Howard Smith Wharves berths

export function buildBoats(scene, S, tip) {
  const m = W.meta, r = rng(8088), nx = Math.ceil((m.xmax - m.xmin) / CELL), nz = Math.ceil((m.zmax - m.zmin) / CELL);
  // river mask and distance from the bank, in cells
  const c = document.createElement('canvas'); c.width = nx; c.height = nz; const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000'; g.fillRect(0, 0, nx, nz); g.fillStyle = '#fff';
  for (const a of S.areas) if (a.k === 'water' && a.wy === WATER_Y && /River/.test(a.n || '')) { g.beginPath(); a.p.forEach((q, i) => { const x = (q[0] - m.xmin) / CELL, z = (q[1] - m.zmin) / CELL; i ? g.lineTo(x, z) : g.moveTo(x, z); }); g.closePath(); g.fill(); }
  const D = g.getImageData(0, 0, nx, nz).data, dist = new Float32Array(nx * nz);
  for (let i = 0; i < nx * nz; i++) dist[i] = D[i * 4] > 128 ? 99 : 0;
  for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const o = j * nx + i; if (dist[o]) dist[o] = Math.min(dist[o], dist[o - 1] + 1, dist[o - nx] + 1, dist[o - nx - 1] + 1.4, dist[o - nx + 1] + 1.4); }
  for (let j = nz - 2; j > 0; j--) for (let i = nx - 2; i > 0; i--) { const o = j * nx + i; if (dist[o]) dist[o] = Math.min(dist[o], dist[o + 1] + 1, dist[o + nx] + 1, dist[o + nx + 1] + 1.4, dist[o + nx - 1] + 1.4); }
  const clr = (x, z) => { const i = Math.floor((x - m.xmin) / CELL), j = Math.floor((z - m.zmin) / CELL); return (i < 2 || j < 2 || i >= nx - 2 || j >= nz - 2) ? 0 : dist[j * nx + i]; };
  const cells = []; for (let j = 2; j < nz - 2; j++) for (let i = 2; i < nx - 2; i++) if (dist[j * nx + i] >= 1) cells.push([m.xmin + (i + 0.5) * CELL, m.zmin + (j + 0.5) * CELL, dist[j * nx + i]]);
  if (cells.length < 50) return { update() {}, count: 0 };
  const ll = (lat, lon) => [(lon - m.lon0) * 111320 * Math.cos(m.lat0 * Math.PI / 180), -(lat - m.lat0) * 110750];
  const nearestCell = (x, z, lo, hi) => { let b = null, bd = 1e12; for (const q of cells) if (q[2] >= lo && q[2] <= hi) { const d = (q[0] - x) ** 2 + (q[1] - z) ** 2; if (d < bd) { bd = d; b = q; } } return b && bd < 200 * 200 ? b : null; };
  const stops = TERMINALS.map(t => { const p = ll(t[1], t[2]), q = nearestCell(p[0], p[1], 2, 4); return q ? { n: t[0], x: q[0], z: q[1] } : null; }).filter(Boolean);
  const flow = (x, z) => { const gx = clr(x + CELL, z) - clr(x - CELL, z), gz = clr(x, z + CELL) - clr(x, z - CELL); return Math.atan2(-gz, gx) + (Math.hypot(gx, gz) < 0.01 ? r() * 6.28 : 0); };   // heading along the bank

  // m = the models of a kind (see riverboats.js), n = how many roam the river, v = speed in m/s, clr = cells kept from the bank, day = out by day only
  const KIND = {
    cat1: { m: ['citycat_g1', 'citycat_g2', 'citycat_g3'], n: 0, v: 8.3, wake: 1 }, cat2: { m: ['citycat_g4'], n: 0, v: 8.3, wake: 1 }, kitty: { m: ['kittycat'], n: 0, v: 4.2, wake: 0.5 },
    power: { m: ['tinny', 'canopy', 'fish', 'sport', 'rib'], n: 10, v: 5.25, clr: 2, wake: 0.4 }, cruiser: { m: ['motor_yacht', 'sports_cruiser'], n: 4, v: 5, clr: 2.5, wake: 0.7 },
    sail: { m: ['sailing'], n: 3, v: 3.2, clr: 2.5, wake: 0.3 }, tour: { m: ['sightseeing'], n: 2, v: 3.6, clr: 2.5, wake: 0.7 }, paddle: { m: ['paddle_steamer'], n: 1, v: 3, clr: 4, wake: 1.1 },
    hire: { m: ['hire'], n: 3, v: 2.1, clr: 1.8, wake: 0.25 }, house: { m: ['houseboat'], n: 1, v: 1.5, clr: 2.5, wake: 0.3 }, jet: { m: ['jetski'], n: 2, v: 7, clr: 2, wake: 0.3 },
    paddler: { m: ['kayak1', 'kayak1', 'kayak2', 'sup1'], n: 12, v: 1.3, clr: 1.3, wake: 0.08, day: true }, rower: { m: ['shell1', 'shell4', 'shell8'], n: 8, v: 3.6, clr: 2.5, wake: 0.15, day: true },
    moor: { n: 0, v: 0 },
  };
  if (!river.ok) { console.warn('no river boats: the models are missing'); return { update() {}, riders() {}, count: 0 }; }
  const pk = a => a[(r() * a.length) | 0], MD = river.models;
  const PAL = { white: [0xf4f5f3, 0xf4f5f3, 0xe9ebe8, 0xdfe6ee, 0x1b2c4a, 0x24303a], bright: [0xd8281e, 0xf08a12, 0xf2c81a, 0x8fce2a, 0x1f8fd6, 0x15a39a, 0xe0559a, 0xf4f5f3], shell: [0xf2c81a, 0xf4f5f3, 0xb3231d, 0x1b3f8f, 0x0f5c3a, 0x6b1f2e], small: [0xf4f5f3, 0xb3261e, 0x1d4f8f, 0x1f6f66, 0xe8a41c, 0x8f979c], house: [0x2f7d62, 0x8a6a45, 0x3d5f8a, 0xe9e4d6], tug: [0xc23a1e] };
  const palOf = m => /yacht|cruiser|sailing/.test(m) ? 'white' : /kayak|sup|jetski/.test(m) ? 'bright' : /shell/.test(m) ? 'shell' : /house/.test(m) ? 'house' : /tug/.test(m) ? 'tug' : 'small';
  // ferries: each stop is beside its pontoon, on the river side
  const docks = {};
  for (const t of TERMINALS) {
    const T = terminals.list[t[0]]; if (T) { docks[t[0]] = { n: t[0], x: T.berth[0], z: T.berth[1], hx: T.along[0], hz: T.along[1], out: T.out, busy: null, model: true, br: { s: T.way[0], e: T.way[T.way.length - 1], way: T.way } }; continue; }
    const p = ll(t[1], t[2]); let b = null, bd = 45; for (const q of S.piers || []) { const c = [0, 1].map(i => (Math.min(...q.p.map(a => a[i])) + Math.max(...q.p.map(a => a[i]))) / 2), d = Math.hypot(c[0] - p[0], c[1] - p[1]); if (d < bd && !/Marina/.test(q.n || '')) { bd = d; b = { c, p: q.p }; } }
    let c = b ? b.c : p; { const q = nearestCell(c[0], c[1], 2.4, 99); if (q && clr(c[0], c[1]) < 2.4) c = [q[0], q[1]]; } const w = nearestCell(c[0], c[1], 5, 99); if (!w || t[0] === 'Dockside' && !b) continue; let a = flow(w[0], w[1]); const e = nearestCell(c[0], c[1], 1.5, 4); if (e) a = flow(e[0], e[1]);
    let hx = Math.sin(a), hz = Math.cos(a), ox = -hz, oz = hx; if (ox * (w[0] - c[0]) + oz * (w[1] - c[1]) < 0) { ox = -ox; oz = -oz; }
    docks[t[0]] = { n: t[0], x: c[0] + ox * 6.7, z: c[1] + oz * 6.7, hx, hz, out: [ox, oz], busy: null };
  }
  buildTerminalModels(scene, WATER_Y); buildTerminals(scene, docks, hAt, (x, z) => clr(x, z) < 0.5 && hAt(x, z) > 0.8);
  const lines = buildLines({ nx, nz, dist, cell: CELL, x0: m.xmin, z0: m.zmin }, docks);
  const boats = [], deep = cells.filter(q => q[2] >= 4);
  for (const k in KIND) for (let i = 0; i < KIND[k].n; i++) { const q = deep[(r() * deep.length) | 0]; boats.push({ K: KIND[k], k, m: pk(KIND[k].m), x: q[0], z: q[1], hd: flow(q[0], q[1]) + (r() < 0.5 ? Math.PI : 0), v: KIND[k].v * (0.85 + r() * 0.3), tx: null, tz: null, dock: 0, cool: 20 + r() * 60, ph: r() * 6.28 }); }
  for (const Ln of lines) Ln.kinds.forEach((k, i) => boats.push({ K: KIND[k], k, m: KIND[k].m[i % KIND[k].m.length], crew: makeStaff(r, 'ferry'), line: Ln, d: Ln.L * (i + 0.4) / Ln.kinds.length, dir: i % 2 ? -1 : 1, x: 0, z: 0, hd: null, v: Ln.v, sp: 0, dock: 0, ph: r() * 6.28 }));
  // moorings
  const moor = (x, z, kind) => Object.values(docks).some(d => Math.hypot(d.x - x, d.z - z) < 40) || boats.push({ K: KIND.moor, k: 'moor', m: kind, x, z, hd: flow(x, z) + (r() < 0.5 ? Math.PI : 0) + (r() - 0.5) * 0.25, v: 0, moored: true, ph: r() * 6.28 });
  for (const M of MARINAS) { const p = ll(M[0], M[1]); for (let i = 0, t = 0; i < M[2] && t < 400; t++) { const x = p[0] + (r() - 0.5) * 150, z = p[1] + (r() - 0.5) * 150, d = clr(x, z); if (d >= 1.2 && d <= 4.5 && !boats.some(b => b.moored && Math.hypot(b.x - x, b.z - z) < 13)) { moor(x, z, r() < 0.7 ? 'moored_yacht' : r() < 0.5 ? pk(['fish', 'tinny-', 'canopy-', 'sport-', 'rib-', 'hire-']) : pk(['motor_yacht', 'sports_cruiser'])); i++; } } }
  if (tip?.decks) {      // boats tied up beside and under the Riverside Expressway, along the bank
    const row = ['paddle_steamer', 'kittycat', 'sightseeing', 'motor_yacht', 'houseboat', 'sports_cruiser', 'sightseeing', 'kittycat', 'motor_yacht', 'pilot', 'sports_cruiser', 'houseboat'], L = {}; for (const k of row) L[k] = MD[k].len / 2; let n = 0, last = [1e9, 0, 0];
    const bank = cells.filter(q => q[2] >= 1.8 && q[2] <= 3.6 && q[0] > -740 && q[0] < -150 && q[1] > 1640 && q[1] < 2345 && tip.decks(q[0], q[1], 16)).sort((a, b) => a[1] - b[1]);
    for (const q of bank) { const k = row[n % row.length]; if (Math.hypot(q[0] - last[0], q[1] - last[1]) < L[k] + last[2] + 8) continue; const h = flow(q[0], q[1]); let ok = true; for (let t = -L[k]; t <= L[k]; t += 3) { const x = q[0] + Math.sin(h) * t, z = q[1] + Math.cos(h) * t, d = tip.decks(x, z, 4); if (clr(x, z) < 1 || (S.piers || []).some(p => Math.hypot(p.p[0][0] - x, p.p[0][1] - z) < 14) || tip.columns.some(c => Math.hypot(c[0] - x, c[1] - z) < 5.8) || d && d[2] < MD[k].h + 1.5) { ok = false; break; } } if (!ok) continue; moor(q[0], q[1], k); last = [q[0], q[1], L[k]]; n++; } console.log('boats under the expressway', n);
  }
  const edge = cells.filter(q => q[2] >= 1.3 && q[2] <= 2.6);
  for (let i = 0, t = 0; i < 26 && t < 600; t++) { const q = edge[(r() * edge.length) | 0]; if (!boats.some(b => b.moored && Math.hypot(b.x - q[0], b.z - q[1]) < 30) && !stops.some(s => Math.hypot(s.x - q[0], s.z - q[1]) < 90)) { moor(q[0], q[1], r() < 0.6 ? 'moored_yacht' : r() < 0.6 ? pk(['fish', 'tinny-', 'canopy-', 'sport-', 'rib-', 'hire-']) : pk(['motor_yacht', 'sports_cruiser', 'houseboat'])); i++; } }

  const per = {}; boats.forEach(b => { b.mk = b.m + (b.moored ? '|m' : ''); b.i = per[b.mk] = (per[b.mk] || 0) + 1; b.i--; });      // moored boats are their own meshes: their cabins stay dark
  const mesh = {}; for (const k in per) mesh[k] = riverMesh(scene, MD[k.split('|')[0]], per[k], !k.includes('|'));
  { const C = new THREE.Color(); for (const b of boats) mesh[b.mk].setColorAt(b.i, C.setHex(pk(PAL[palOf(b.m)]))); }
  const movers = boats.filter(b => !b.moored); { const c = {}, t = {}; for (const b of movers) t[b.k] = (t[b.k] || 0) + 1; for (const b of movers) { c[b.k] = (c[b.k] || 0) + 1; b.rank = (c[b.k] - 0.5) / t[b.k]; } } let part = 1;
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.5, -1, 0, -1, 1, 0, -1, 0, 0, 0.5, -0.45, 0, -0.75, 0.45, 0, -0.75], 3));
  const wake = new THREE.InstancedMesh(wg, new THREE.MeshBasicMaterial({ color: 0xdfeaf0, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }), movers.length); wake.frustumCulled = false; scene.add(wake);

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), Sc = new THREE.Vector3(1, 1, 1);
  const los = (x, z, a, c, max) => { let d = 0; const sx = Math.sin(a), sz = Math.cos(a); while (d < max) { d += CELL; if (clr(x + sx * d, z + sz * d) < c) break; } return d - CELL * 1.5; };
  function retarget(b) {
    let best = null, bs = 0;
    for (let k = 0; k < 22; k++) { const a = b.hd + (k < 16 ? (r() - 0.5) * 1.7 : r() * 6.283), d = los(b.x, b.z, a, b.K.clr, 520), s = d * (0.55 + 0.45 * Math.cos(a - b.hd)); if (d > 40 && s > bs) { bs = s; best = [a, d]; } }
    if (!best) { b.hd += Math.PI; const q = nearestCell(b.x, b.z, b.K.clr + 0.5, 99); if (q) { b.tx = q[0]; b.tz = q[1]; } return; }
    b.tx = b.x + Math.sin(best[0]) * best[1] * 0.8; b.tz = b.z + Math.cos(best[0]) * best[1] * 0.8;
  }
  // a ferry on its line: keeps to the right-hand side of the river, slows down for the pontoon, waits, and goes on
  const AC = 0.35;
  function sail(b, dt) {
    const Ln = b.line, P = Ln.P, D = Ln.D; let want = b.v, nextS = null, nd = 1e9, close = 1e9;
    for (const q of Ln.stops) { const a = (q.d - b.d) * b.dir; close = Math.min(close, Math.abs(a) + (q.s.end ? 60 : 0)); if (a > -0.5 && a < nd && q !== b.last) { nd = a; nextS = q; } if (q.s.busy === b && Math.abs(a) > 48) q.s.busy = null; }
    if (b.dock > 0) { b.dock -= dt; want = 0; b.sp = 0; if (b.dock <= 0 && b.turn) { b.dir = -b.dir; b.turn = false; } }
    else if (!nextS) { b.dir = -b.dir; b.last = null; }
    else { const s = nextS.s; let stop = nd; if (!s.end && s.busy && s.busy !== b) stop = nd - 62; else if (!s.end && nd < 75) s.busy = b; want = Math.min(want, Math.sqrt(2 * AC * Math.max(0, stop)) * 0.9 + (stop > 0.3 ? 0.25 : 0)); if (nd < 0.5) { b.last = nextS; b.dock = s.end ? 1 : 28 + r() * 14; b.turn = nextS === Ln.stops[b.dir > 0 ? Ln.stops.length - 1 : 0]; if (!s.end) arrive(b, s); if (!b.turn) b.turn = false; } }
    let i = Math.min(P.length - 2, Math.max(0, b.si | 0)); while (i < P.length - 2 && D[i + 1] < b.d) i++; while (i > 0 && D[i] > b.d) i--; b.si = i; const f = Math.min(1, Math.max(0, (b.d - D[i]) / (D[i + 1] - D[i] || 1))), p = P[i], q = P[i + 1];
    let tx = (q.x - p.x) * b.dir, tz = (q.z - p.z) * b.dir; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; const x = p.x + (q.x - p.x) * f, z = p.z + (q.z - p.z) * f, th = Math.atan2(tx, tz); if (b.hd === null) b.hd = th;
    const room = Math.max(0, Math.min(1, (clr(x, z) - 4) / 3)) * Math.max(0, Math.min(1, (close - 30) / 60)), off = 13 * room; b.off = b.off === undefined ? off : b.off + Math.max(-1.2 * dt, Math.min(1.2 * dt, off - b.off)); b.x = x - tz * b.off; b.z = z + tx * b.off;
    let da = th - b.hd; da = Math.atan2(Math.sin(da), Math.cos(da)); if (b.dock > 0) da *= 0.5; b.hd += Math.max(-0.3 * dt, Math.min(0.3 * dt, da)); if (Math.abs(da) > 0.5) want = Math.min(want, 0.6);
    b.sp += Math.max(-0.9 * dt, Math.min(AC * dt, want - b.sp)); b.d = Math.max(0, Math.min(Ln.L, b.d + Math.min(b.sp * dt, nd + 0.1) * b.dir)); return b.sp;
  }
  function update(dt, t) {
    const dark = riverDark() > 0.5; walk(dt);
    movers.forEach((b, wi) => {
      let sp = b.v;
      if (b.line) sp = sail(b, dt); else if (b.dock > 0) { b.dock -= dt; sp = 0; if (b.dock <= 0) { b.cool = 90; b.tx = null; } }
      else {
        b.cool -= dt;
        if (b.K.ferry && b.cool <= 0 && !b.stop) for (const s of stops) { const d = Math.hypot(s.x - b.x, s.z - b.z); if (d < 260 && d > 30) { const a = Math.atan2(s.x - b.x, s.z - b.z); if (los(b.x, b.z, a, 1.5, d) >= d - CELL * 3) { b.stop = s; b.tx = s.x; b.tz = s.z; break; } } }
        if (b.tx === null || Math.hypot(b.tx - b.x, b.tz - b.z) < (b.stop ? 6 : 28)) { if (b.stop) { b.dock = 28 + r() * 12; b.stop = null; sp = 0; } else retarget(b); }
        if (b.stop) sp = Math.min(sp, 1.2 + Math.hypot(b.tx - b.x, b.tz - b.z) * 0.09);
        if (clr(b.x + Math.sin(b.hd) * 14, b.z + Math.cos(b.hd) * 14) < (b.stop ? 0.8 : 1) && !b.stop) retarget(b);
        let da = Math.atan2(b.tx - b.x, b.tz - b.z) - b.hd; da = Math.atan2(Math.sin(da), Math.cos(da));
        const tr = (b.K.ferry ? 0.22 : 0.35) * dt; b.hd += Math.max(-tr, Math.min(tr, da)); sp *= 1 - 0.55 * Math.min(1, Math.abs(da));
        b.x += Math.sin(b.hd) * sp * dt; b.z += Math.cos(b.hd) * sp * dt;
      }
      b.sp = sp;
      const s = sp > 0.4 && b.rank <= part && !(dark && b.K.day) ? b.K.wake * (0.5 + sp / b.K.v) : 0.0001; P.set(b.x - Math.sin(b.hd) * 9 * b.K.wake, WATER_Y + 0.06, b.z - Math.cos(b.hd) * 9 * b.K.wake);
      Q.setFromEuler(E.set(0, b.hd, 0)); M.compose(P, Q, Sc.set(3.4 * s, 1, 20 * s)); wake.setMatrixAt(wi, M);
    });
    for (const b of boats) {
      E.set(Math.sin(t * 0.9 + b.ph) * 0.012, b.hd, Math.sin(t * 0.7 + b.ph * 2) * (b.k === 'sail' ? 0.07 : 0.02), 'YXZ'); Q.setFromEuler(E);
      M.compose(P.set(b.x, WATER_Y + Math.sin(t * 1.1 + b.ph) * 0.05, b.z), Q, Sc.setScalar(b.rank > part || dark && b.K.day ? 0.0001 : 1)); mesh[b.mk].setMatrixAt(b.i, M);
    }
    for (const k in mesh) mesh[k].instanceMatrix.needsUpdate = true; wake.instanceMatrix.needsUpdate = true;
  }
  // the passengers on the open decks of the ferries: [x, deck, z, the way they face, stands]. Seats are where the model's benches are.
  const FOLK = Array.from({ length: 90 }, () => makeLook(r, 'park')), L = new THREE.Matrix4(), RT = new THREE.Matrix4(), SC = new THREE.Matrix4();
  const CAT = { y: 1.03, gx: 3.1, gz: 9.8, cz: 7.4, stand: [[1.2, 1.03, 10.4], [-1.4, 1.03, 9.3], [0.3, 1.03, 11.3], [0, 1.03, -9.8], [-0.5, 1.03, -12]] };
  const FERRY = { citycat_g1: CAT, citycat_g2: CAT, citycat_g3: CAT, citycat_g4: { ...CAT, stand: [[1.3, 1.03, 10.6], [-1.5, 1.03, 9.6], [0.2, 1.03, 11.6], [0, 3.62, -2.9], [-0.2, 3.62, -5.4], [1.2, 3.6, -5.6]] }, kittycat: { y: 1, gx: 1.9, gz: -5.1, cz: -3.4, stand: [[0.8, 1, -5.3], [-0.9, 1, -5.5]] } };
  for (const k in FERRY) FERRY[k] = { ...FERRY[k], R: [...MD[k].people.map(p => [p[0], p[1] - 0.05, p[2], p[4], false]), ...FERRY[k].stand.map(p => [...p, 0, true])] };
  // people getting on and off. Each walker follows a path of points; before its start time it waits at the first point (hide: not drawn until then).
  const walkers = [], WSP = 1.3, far = (x, z, c) => Math.hypot(x - c.position.x, z - c.position.z) > 500;
  const go = (look, P, wait, hide, then) => { const D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2])); walkers.push({ look, P, D, d: -wait * WSP, hide, then, ph: r() * 6 }); };
  function arrive(b, s) {      // a ferry has stopped at pontoon s: some get off and walk up the bridge, those waiting get on
    const F = FERRY[b.m]; if (!F || !s.br) return; const sx = Math.cos(b.hd), sz = -Math.sin(b.hd), fx = Math.sin(b.hd), fz = Math.cos(b.hd), side = sx * s.out[0] + sz * s.out[1] < 0 ? 1 : -1, y = WATER_Y + F.y, loc = (x, z) => [b.x + sx * x + fx * z, y, b.z + sz * x + fz * z];
    const g = loc(side * F.gx, F.gz), mid = loc(0, F.gz), cab = loc(0, F.cz), cx = s.x - s.out[0] * 6.7, cz = s.z - s.out[1] * 6.7, t = (g[0] - cx) * s.out[0] + (g[2] - cz) * s.out[1] - 2.2, pg = [g[0] - s.out[0] * t, 1.25, g[2] - s.out[1] * t];
    s.ferry = b; b.at = { crew: [pg[0] + fx * 1.3, 1.25, pg[2] + fz * 1.3], yaw: Math.atan2(-fx, -fz) };
    for (let i = 0, n = 2 + (r() * 4 | 0); i < n; i++) go(pk(FOLK), [cab, mid, g, pg, ...(s.br.way || [s.br.s, s.br.e])], 1.5 + i * 1.5, true);
    (s.wait || []).forEach((w, i) => go(w.look, [w.at, pg, g, mid, cab], 8 + i * 1.4, false)); s.wait = [];
  }
  const piers = Object.values(docks).filter(d => d.br); for (const s of piers) { s.wait = []; s.coming = 0; s.next = r() * 15; }
  function walk(dt) {
    for (const s of piers) {
      if (s.ferry && s.ferry.dock <= 0) { s.ferry.at = null; s.ferry = null; }
      if ((s.next -= dt) > 0) continue; s.next = 10 + r() * 22; if (s.wait.length + s.coming >= 6) continue;      // somebody new comes down the bridge and waits on the pontoon
      const a = (r() - 0.5) * 14, o = 0.5 + r() * 1.3 - 6.7, at = [s.x + s.out[0] * o + s.hx * a, 1.25, s.z + s.out[1] * o + s.hz * a], look = pk(FOLK); s.coming++; go(look, [...(s.br.way ? [...s.br.way].reverse() : [s.br.e, s.br.s]), at], 0, false, () => { s.coming--; s.wait.push({ look, at }); });
    }
    for (let i = walkers.length - 1; i >= 0; i--) { const w = walkers[i]; w.d += WSP * dt; if (w.d >= w.D[w.D.length - 1]) { w.then?.(); walkers.splice(i, 1); } }
  }
  const put = (folk, q, x, y, z, yaw, pose, ph = 0) => { L.makeRotationY(yaw).setPosition(x, y, z).multiply(SC.makeScale(q.h, q.h, q.h)); folk.addM(q, L, pose, ph, 0); };
  const riders = (folk, camera) => {
    let bi = 0; for (const b of boats) {
      const F = FERRY[b.m]; if (!F || b.moored) continue; bi++; if (b.rank > part || far(b.x, b.z, camera)) continue; mesh[b.mk].getMatrixAt(b.i, M);
      F.R.forEach((p, i) => { if ((i * 7 + bi * 3) % 10 < 3) return; const q = FOLK[(i * 7 + bi * 13) % 90]; L.copy(M).multiply(RT.makeRotationY(p[4] ? i * 2.1 + bi : p[3]).setPosition(p[0], p[1], p[2])).multiply(SC.makeScale(q.h, q.h, q.h)); folk.addM(q, L, p[4] ? POSE.stand : POSE.sit, 0, Math.sin(i * 5 + bi) * 0.6); });
      // the deckhand: by the gate on the fore deck, and on the pontoon beside the gate while people get on and off
      const q = b.crew; if (b.at) put(folk, q, ...b.at.crew, b.at.yaw, POSE.stand); else { L.copy(M).multiply(RT.makeRotationY(0).setPosition(-(F.gx - 0.8), F.y, F.gz + (F.gz > 0 ? 0.9 : 0.4))).multiply(SC.makeScale(q.h, q.h, q.h)); folk.addM(q, L, POSE.stand, 0, 0); }
    }
    for (const s of piers) { if (far(s.x, s.z, camera)) continue; const yaw = Math.atan2(s.out[0], s.out[1]); for (const w of s.wait) put(folk, w.look, ...w.at, yaw, POSE.stand); }
    for (const w of walkers) {
      const P = w.P, D = w.D; if (far(P[0][0], P[0][2], camera)) continue; if (w.d < 0) { if (!w.hide) put(folk, w.look, ...P[0], Math.atan2(P[1][0] - P[0][0], P[1][2] - P[0][2]), POSE.stand); continue; }
      let i = 0; while (i < D.length - 2 && D[i + 1] < w.d) i++; const f = (w.d - D[i]) / (D[i + 1] - D[i] || 1), a = P[i], c = P[i + 1]; put(folk, w.look, a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f, a[2] + (c[2] - a[2]) * f, Math.atan2(c[0] - a[0], c[2] - a[2]), POSE.walk, w.ph);
    }
  };
  update(0, 0);
  return { update, riders, walkers, count: boats.length, stops: Object.keys(docks), boats, lines, docks, setLevel(f) { part = f; } };
}
