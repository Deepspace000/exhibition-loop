// River traffic: CityCat ferries calling at their terminals, cross-river ferries, powerboats, yachts under way and at moorings.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { W, rng, hAt } from './world.js';
import { makeLook, POSE } from './people.js';
import { RIDERS, ferryModels, ferryMats, buildLines, buildTerminals } from './ferries.js';

const WATER_Y = 0.25, CELL = 8;
// terminals inside the modelled area (lat, lon)
export const TERMINALS = [      // Brisbane City Council open data
  ['North Quay', -27.47280, 153.02254], ['Riverside', -27.46707, 153.03126], ['Holman Street', -27.46571, 153.03350],
  ['Howard Smith Wharves', -27.46324, 153.03756], ['Dockside', -27.47239, 153.03919], ['South Bank', -27.47586, 153.02234],
  ['QUT Gardens Point', -27.47835, 153.02646], ['Maritime Museum', -27.47983, 153.02487],
];
const MARINAS = [[-27.4725, 153.0385, 18], [-27.4680, 153.0312, 5], [-27.4634, 153.0372, 6]];   // Dockside marina, Riverside pontoons, Howard Smith Wharves berths

const prep = (g, hex) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); const c = new THREE.Color(hex), a = new Float32Array(n.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; } n.setAttribute('color', new THREE.BufferAttribute(a, 3)); n.computeVertexNormals(); return n; };
const box = (cx, cy, cz, sx, sy, sz, hex) => { const g = new THREE.BoxGeometry(sx, sy, sz); g.translate(cx, cy, cz); return prep(g, hex); };
function hull(outline, y0, y1, hex, cx = 0) {       // outline [[x, forward], ...] seen from above
  const sh = new THREE.Shape(); outline.forEach((q, i) => i ? sh.lineTo(q[0], -q[1]) : sh.moveTo(q[0], -q[1]));
  const g = new THREE.ExtrudeGeometry(sh, { depth: y1 - y0, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(cx, y0, 0); return prep(g, hex);
}
const boatShape = (w, L, bow = 0.3) => [[-w / 2, -L / 2], [w / 2, -L / 2], [w / 2, L / 2 - L * bow], [w * 0.2, L / 2 - L * bow * 0.35], [0, L / 2], [-w * 0.2, L / 2 - L * bow * 0.35], [-w / 2, L / 2 - L * bow]];
const tri = (pts, hex) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); return prep(g, hex); };

function crossRiver() {         // small cross-river ferry
  const WH = 0xf4f5f6, RD = 0x0b4f9e, GL = 0x10161c, parts = [];
  for (const s of [-1, 1]) parts.push(hull(boatShape(1.5, 12, 0.25), -0.4, 1.0, WH, s * 1.6), hull(boatShape(1.54, 11.8, 0.25), 0.4, 0.65, RD, s * 1.6));
  parts.push(box(0, 1.1, -0.2, 4.7, 0.24, 9.6, WH), box(0, 2.1, -0.6, 4.2, 1.8, 6, WH), box(0, 2.25, -0.6, 4.24, 0.85, 5.6, GL), box(0, 3.06, -0.6, 4.5, 0.12, 6.6, 0xf2b90f));
  return mergeGeometries(parts);
}
function powerboat(big) {
  const WH = 0xf6f6f4, GL = 0x10161c, L = big ? 12.5 : 7, Bm = big ? 3.9 : 2.5, parts = [hull(boatShape(Bm, L, 0.42), -0.3, big ? 1.5 : 0.95, WH), hull(boatShape(Bm + 0.04, L - 0.2, 0.42), 0.25, 0.42, big ? 0x1d2f4f : 0xb3261e)];
  if (big) parts.push(box(0, 2.2, -0.9, Bm - 0.7, 1.4, L * 0.45, WH), box(0, 2.3, -0.9, Bm - 0.66, 0.7, L * 0.42, GL), box(0, 3.0, -1.6, Bm - 0.5, 0.12, L * 0.42, WH), box(0, 3.5, -1.4, 1.8, 0.8, 1.6, WH), box(0, 3.6, -1.3, 1.84, 0.4, 1.5, GL));
  else parts.push(box(0, 1.25, 0.5, Bm - 0.5, 0.6, 0.12, GL), box(0, 1.0, -0.8, Bm - 0.6, 0.12, 1.4, 0x2b3a4a), box(0, 1.15, -L / 2 + 0.25, 0.5, 0.7, 0.45, 0x1c1c1e));
  return mergeGeometries(parts);
}
function cruiseBoat(red) {       // river cruise boat: two decks of windows, open top deck under a canopy
  const WH = 0xf1f2f0, GL = 0x182028, C = red ? 0xb3231d : 0x24487c, L = red ? 24 : 34, B = red ? 7 : 8.6, parts = [hull(boatShape(B, L, 0.24), -0.5, 1.7, WH), hull(boatShape(B + 0.05, L - 0.2, 0.24), 0.7, 1.15, C)];
  const deck = (y, l, w, z) => { parts.push(box(0, y + 1.15, z, w, 2.3, l, WH), box(0, y + 2.36, z, w + 0.5, 0.14, l + 0.8, red ? C : WH)); const n = Math.round(l / 1.9); for (let i = 0; i < n; i++) for (const s of [-1, 1]) parts.push(box(s * (w / 2 + 0.01), y + 1.35, z - l / 2 + (i + 0.5) * l / n, 0.05, 1.05, l / n - 0.45, GL)); parts.push(box(0, y + 1.35, z + l / 2 + 0.01, w - 1, 1.05, 0.05, GL)); };
  deck(1.7, L * 0.68, B - 0.9, -L * 0.07); deck(4.15, L * 0.54, B - 1.7, -L * 0.1); const t = 6.6;
  for (const s of [-1, 1]) { parts.push(box(s * (B / 2 - 1), t + 0.95, -L * 0.14, 0.05, 0.07, L * 0.44, 0xaab0b4)); for (let i = 0; i < 5; i++) parts.push(box(s * (B / 2 - 1.1), t + 1.1, -L * 0.14 + (i - 2) * L * 0.1, 0.09, 2.2, 0.09, 0xd9dcde)); }
  parts.push(box(0, t + 2.2, -L * 0.14, B - 1.9, 0.12, L * 0.42, red ? C : 0xdfe6ea), box(0, t + 0.8, L * 0.12, 2.8, 1.7, 2.4, WH), box(0, t + 1, L * 0.12, 2.86, 0.8, 2.3, GL)); return mergeGeometries(parts);
}
function tourBoat() {            // little river tour boat: white cabin with square windows, red canopy, round fenders at the stern
  const WH = 0xf4f3ee, GL = 0x1c252d, parts = [hull(boatShape(4.2, 15, 0.3), -0.35, 1.2, WH), hull(boatShape(4.25, 14.8, 0.3), 0.05, 0.4, 0x1f6f86), box(0, 2.15, -0.6, 3.6, 1.9, 10, WH), box(0, 3.2, -0.6, 4.1, 0.14, 11, WH)];
  for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) parts.push(box(s * 1.81, 2.35, -4.7 + i * 1.37, 0.05, 1, 1, GL)); for (let i = 0; i < 4; i++) parts.push(box(s * 1.8, 4.2, -4.6 + i * 2.6, 0.07, 1.9, 0.07, 0xd9dcde)); parts.push(box(s * 1.9, 3.95, -0.8, 0.05, 0.07, 9.6, 0xaab0b4)); }
  for (let i = 0; i < 4; i++) { const g = new THREE.SphereGeometry(0.42, 8, 6); g.translate(-1.5 + i, 0.7, -7.7); parts.push(prep(g, 0xf6f6f2)); } parts.push(box(0, 5.2, -0.8, 4, 0.14, 9.4, 0xa8243a)); return mergeGeometries(parts);
}
function yacht(sails) {
  const WH = 0xf6f6f4, parts = [hull(boatShape(3.5, 11.5, 0.5), -0.3, 1.05, WH), hull(boatShape(3.54, 11.3, 0.5), 0.2, 0.36, 0x1d2f4f), box(0, 1.35, 0.3, 2.0, 0.6, 4.2, WH), box(0, 1.4, 0.3, 2.04, 0.25, 3.6, 0x10161c)];
  const mast = new THREE.CylinderGeometry(0.07, 0.09, 14.5, 6); mast.translate(0, 8.3, 1.2); parts.push(prep(mast, 0xc9ccce));
  const boom = new THREE.CylinderGeometry(0.06, 0.06, 4.6, 5); boom.rotateX(Math.PI / 2); boom.translate(0, 2.5, -1.1); parts.push(prep(boom, 0xc9ccce));
  if (sails) {
    parts.push(tri([[0.02, 2.6, 1.1], [0.02, 2.6, -3.3], [0.02, 15.2, 1.1], [-0.02, 2.6, 1.1], [-0.02, 15.2, 1.1], [-0.02, 2.6, -3.3]], 0xf2f1ea));
    parts.push(tri([[0.02, 1.4, 5.6], [0.02, 1.6, 1.5], [0.02, 13.2, 1.25], [-0.02, 1.4, 5.6], [-0.02, 13.2, 1.25], [-0.02, 1.6, 1.5]], 0xe9e7df));
  } else parts.push(box(0, 2.66, -1.1, 0.22, 0.24, 4.3, 0x2f5f9e));      // sail cover
  return mergeGeometries(parts);
}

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

  const KIND = {
    cat1: { n: 0, v: 10, wake: 1 }, cat2: { n: 0, v: 10, wake: 1 }, kitty: { n: 0, v: 6, wake: 0.55 }, power: { geo: powerboat(false), n: 8, v: 8, clr: 2, wake: 0.55 }, cruiser: { geo: powerboat(true), n: 4, v: 5.5, clr: 2.5, wake: 0.7 },
    sail: { geo: yacht(true), n: 5, v: 2.6, clr: 2.5, wake: 0.3 }, yachtM: { geo: yacht(false), n: 0, v: 0 }, powerM: { geo: powerboat(false), n: 0, v: 0 }, cruiserM: { geo: powerboat(true), n: 0, v: 0 },
    tour: { geo: tourBoat(), n: 2, v: 3.6, clr: 2.5, wake: 0.6 }, cruise: { geo: cruiseBoat(false), n: 1, v: 3.4, clr: 4, wake: 1.1 }, cruiseM: { geo: cruiseBoat(false), n: 0, v: 0 }, partyM: { geo: cruiseBoat(true), n: 0, v: 0 }, crossM: { geo: crossRiver(), n: 0, v: 0 }, tourM: { geo: tourBoat(), n: 0, v: 0 },
  };
  // ferries: each stop is beside its pontoon, on the river side
  const FM = ferryModels(), docks = {}; for (const k in FM) KIND[k].geo = FM[k].body;
  for (const t of TERMINALS) {
    const p = ll(t[1], t[2]); let b = null, bd = 45; for (const q of S.piers || []) { const c = [0, 1].map(i => (Math.min(...q.p.map(a => a[i])) + Math.max(...q.p.map(a => a[i]))) / 2), d = Math.hypot(c[0] - p[0], c[1] - p[1]); if (d < bd && !/Marina/.test(q.n || '')) { bd = d; b = { c, p: q.p }; } }
    let c = b ? b.c : p; { const q = nearestCell(c[0], c[1], 2.4, 99); if (q && clr(c[0], c[1]) < 2.4) c = [q[0], q[1]]; } const w = nearestCell(c[0], c[1], 5, 99); if (!w || t[0] === 'Dockside' && !b) continue; let a = flow(w[0], w[1]); const e = nearestCell(c[0], c[1], 1.5, 4); if (e) a = flow(e[0], e[1]);
    let hx = Math.sin(a), hz = Math.cos(a), ox = -hz, oz = hx; if (ox * (w[0] - c[0]) + oz * (w[1] - c[1]) < 0) { ox = -ox; oz = -oz; }
    docks[t[0]] = { n: t[0], x: c[0] + ox * 6.7, z: c[1] + oz * 6.7, hx, hz, out: [ox, oz], busy: null };
  }
  buildTerminals(scene, docks, hAt, (x, z) => clr(x, z) < 0.5 && hAt(x, z) > 0.8);
  const lines = buildLines({ nx, nz, dist, cell: CELL, x0: m.xmin, z0: m.zmin }, docks);
  const boats = [], deep = cells.filter(q => q[2] >= 4);
  for (const k in KIND) for (let i = 0; i < KIND[k].n; i++) { const q = deep[(r() * deep.length) | 0]; boats.push({ K: KIND[k], k, x: q[0], z: q[1], hd: flow(q[0], q[1]) + (r() < 0.5 ? Math.PI : 0), v: KIND[k].v * (0.85 + r() * 0.3), tx: null, tz: null, dock: 0, cool: 20 + r() * 60, ph: r() * 6.28 }); }
  for (const Ln of lines) Ln.kinds.forEach((k, i) => boats.push({ K: KIND[k], k, line: Ln, d: Ln.L * (i + 0.4) / Ln.kinds.length, dir: i % 2 ? -1 : 1, x: 0, z: 0, hd: null, v: Ln.v, sp: 0, dock: 0, ph: r() * 6.28 }));
  // moorings
  const moor = (x, z, kind) => Object.values(docks).some(d => Math.hypot(d.x - x, d.z - z) < 40) || boats.push({ K: KIND[kind], k: kind, x, z, hd: flow(x, z) + (r() < 0.5 ? Math.PI : 0) + (r() - 0.5) * 0.25, v: 0, moored: true, ph: r() * 6.28 });
  for (const M of MARINAS) { const p = ll(M[0], M[1]); for (let i = 0, t = 0; i < M[2] && t < 400; t++) { const x = p[0] + (r() - 0.5) * 150, z = p[1] + (r() - 0.5) * 150, d = clr(x, z); if (d >= 1.2 && d <= 4.5 && !boats.some(b => b.moored && Math.hypot(b.x - x, b.z - z) < 13)) { moor(x, z, r() < 0.7 ? 'yachtM' : r() < 0.5 ? 'powerM' : 'cruiserM'); i++; } } }
  if (tip?.decks) {      // boats tied up beside and under the Riverside Expressway, along the bank
    const row = ['cruiseM', 'crossM', 'tourM', 'partyM', 'crossM', 'cruiserM', 'cruiseM', 'tourM', 'crossM', 'partyM', 'cruiserM', 'crossM'], L = { cruiseM: 17, partyM: 12, crossM: 6, tourM: 8, cruiserM: 6.5 }; let n = 0, last = [1e9, 0, 0];
    const bank = cells.filter(q => q[2] >= 1.8 && q[2] <= 3.6 && q[0] > -740 && q[0] < -150 && q[1] > 1640 && q[1] < 2345 && tip.decks(q[0], q[1], 16)).sort((a, b) => a[1] - b[1]);
    for (const q of bank) { const k = row[n % row.length]; if (Math.hypot(q[0] - last[0], q[1] - last[1]) < L[k] + last[2] + 8) continue; const h = flow(q[0], q[1]); let ok = true; for (let t = -L[k]; t <= L[k]; t += 3) { const x = q[0] + Math.sin(h) * t, z = q[1] + Math.cos(h) * t, d = tip.decks(x, z, 4); if (clr(x, z) < 1 || (S.piers || []).some(p => Math.hypot(p.p[0][0] - x, p.p[0][1] - z) < 14) || tip.columns.some(c => Math.hypot(c[0] - x, c[1] - z) < 5.8) || d && d[2] < (k[0] === 'c' && k !== 'crossM' ? 10.5 : 8)) { ok = false; break; } } if (!ok) continue; moor(q[0], q[1], k); last = [q[0], q[1], L[k]]; n++; } console.log('boats under the expressway', n);
  }
  const edge = cells.filter(q => q[2] >= 1.3 && q[2] <= 2.6);
  for (let i = 0, t = 0; i < 26 && t < 600; t++) { const q = edge[(r() * edge.length) | 0]; if (!boats.some(b => b.moored && Math.hypot(b.x - q[0], b.z - q[1]) < 30) && !stops.some(s => Math.hypot(s.x - q[0], s.z - q[1]) < 90)) { moor(q[0], q[1], r() < 0.6 ? 'yachtM' : r() < 0.6 ? 'powerM' : 'cruiserM'); i++; } }

  const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.1, clearcoat: 0.7, clearcoatRoughness: 0.2, side: THREE.DoubleSide });
  const per = {}; boats.forEach(b => { b.i = per[b.k] = (per[b.k] || 0) + 1; b.i--; });
  const mesh = {}; for (const k in per) { const im = new THREE.InstancedMesh(KIND[k].geo, mat, per[k]); im.castShadow = true; im.frustumCulled = false; scene.add(im); mesh[k] = im; if (FM[k]) for (const [g, mt] of [[FM[k].glass, ferryMats.glass], [FM[k].label, ferryMats.label]]) { const q = new THREE.InstancedMesh(g, mt, per[k]); q.instanceMatrix = im.instanceMatrix; q.frustumCulled = false; scene.add(q); } }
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
    else { const s = nextS.s; let stop = nd; if (!s.end && s.busy && s.busy !== b) stop = nd - 62; else if (!s.end && nd < 75) s.busy = b; want = Math.min(want, Math.sqrt(2 * AC * Math.max(0, stop)) * 0.9 + (stop > 0.3 ? 0.25 : 0)); if (nd < 0.5) { b.last = nextS; b.dock = s.end ? 1 : 28 + r() * 14; b.turn = nextS === Ln.stops[b.dir > 0 ? Ln.stops.length - 1 : 0]; if (!b.turn) b.turn = false; } }
    let i = Math.min(P.length - 2, Math.max(0, b.si | 0)); while (i < P.length - 2 && D[i + 1] < b.d) i++; while (i > 0 && D[i] > b.d) i--; b.si = i; const f = Math.min(1, Math.max(0, (b.d - D[i]) / (D[i + 1] - D[i] || 1))), p = P[i], q = P[i + 1];
    let tx = (q.x - p.x) * b.dir, tz = (q.z - p.z) * b.dir; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; const x = p.x + (q.x - p.x) * f, z = p.z + (q.z - p.z) * f, th = Math.atan2(tx, tz); if (b.hd === null) b.hd = th;
    const room = Math.max(0, Math.min(1, (clr(x, z) - 4) / 3)) * Math.max(0, Math.min(1, (close - 30) / 60)), off = 13 * room; b.off = b.off === undefined ? off : b.off + Math.max(-1.2 * dt, Math.min(1.2 * dt, off - b.off)); b.x = x - tz * b.off; b.z = z + tx * b.off;
    let da = th - b.hd; da = Math.atan2(Math.sin(da), Math.cos(da)); if (b.dock > 0) da *= 0.5; b.hd += Math.max(-0.3 * dt, Math.min(0.3 * dt, da)); if (Math.abs(da) > 0.5) want = Math.min(want, 0.6);
    b.sp += Math.max(-0.9 * dt, Math.min(AC * dt, want - b.sp)); b.d = Math.max(0, Math.min(Ln.L, b.d + Math.min(b.sp * dt, nd + 0.1) * b.dir)); return b.sp;
  }
  function update(dt, t) {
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
      const s = sp > 0.4 && b.rank <= part ? b.K.wake * (0.5 + sp / b.K.v) : 0.0001; P.set(b.x - Math.sin(b.hd) * 9 * b.K.wake, WATER_Y + 0.06, b.z - Math.cos(b.hd) * 9 * b.K.wake);
      Q.setFromEuler(E.set(0, b.hd, 0)); M.compose(P, Q, Sc.set(3.4 * s, 1, 20 * s)); wake.setMatrixAt(wi, M);
    });
    for (const b of boats) {
      E.set(Math.sin(t * 0.9 + b.ph) * 0.012, b.hd, Math.sin(t * 0.7 + b.ph * 2) * (b.k === 'sail' ? 0.07 : 0.02), 'YXZ'); Q.setFromEuler(E);
      M.compose(P.set(b.x, WATER_Y + Math.sin(t * 1.1 + b.ph) * 0.05, b.z), Q, Sc.setScalar(b.rank > part ? 0.0001 : 1)); mesh[b.k].setMatrixAt(b.i, M);
    }
    for (const k in mesh) mesh[k].instanceMatrix.needsUpdate = true; wake.instanceMatrix.needsUpdate = true;
  }
  // the passengers on the open decks of the ferries
  const FOLK = Array.from({ length: 90 }, () => makeLook(r, 'park')), L = new THREE.Matrix4(), RT = new THREE.Matrix4(), SC = new THREE.Matrix4();
  const riders = (folk, camera) => { let bi = 0; for (const b of boats) { const R = RIDERS[b.k]; if (!R) continue; bi++; if (b.rank > part || Math.hypot(b.x - camera.position.x, b.z - camera.position.z) > 500) continue; mesh[b.k].getMatrixAt(b.i, M); R.forEach((p, i) => { const q = FOLK[(i * 7 + bi * 13) % 90]; L.copy(M).multiply(RT.makeRotationY(p[3] ? i * 2.1 : 0).setPosition(p[0], p[1], p[2])).multiply(SC.makeScale(q.h, q.h, q.h)); folk.addM(q, L, p[3] ? POSE.stand : POSE.sit, 0, Math.sin(i * 5 + bi) * 0.6); }); } };
  update(0, 0);
  return { update, riders, count: boats.length, stops: Object.keys(docks), boats, lines, docks, setLevel(f) { part = f; } };
}
