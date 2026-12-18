// Static world: terrain, ground paint, roads, buildings, water, trees.
import { FLOOR, floorUni, peakUni, PEAKCUT } from './litter.js';
import { FADE } from './sqfade.js';
import { TERMINALS } from './boats.js';
import { planRoadTunnels } from './roadtunnels.js';
import { planFronts } from './streetfronts.js';
import { prepareStreets, junctionGap, roadCode, roadMaterial } from './roadpaint.js';
import { railClear, clearRuns } from './railclear.js';
import { prepareCrossings } from './crossings.js';
import { fetchLines, joinLines } from './lines.js';
import { packCells } from './cells.js';
import { stones } from './track.js';
import * as THREE from 'three';
import { pick, settle, soften, slim } from './device.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { prepTip } from './tip.js';
import { prepArts } from './arts.js';
import { prepBusway } from './busway.js';
import { prepMarks } from './localmarks.js';
import { prepBay } from './bayside.js';
import { prepNorth } from './northside.js';
import { prepIpswich } from './ipswich.js';
import { prepEast } from './eastside.js';
import { prepPeninsula } from './peninsula.js'; import { prepParks } from './themeparks.js'; import { prepFuel } from './fuel.js';
import { prepSchools } from './schools.js'; import { prepIslands } from './islands.js'; import { WIDTHS } from './streetwidths.js'; import { prepHospital } from './hospital.js'; import { prepHarbour } from './harbour.js'; import { loadCanopy } from './canopy.js'; import { loadCliffs, rockShader } from './cliffs.js'; import { prepSeaside, groundSeaside } from './seaside.js'; import { prepCBD } from './cbd.js';
import { prepTerminals } from './terminals.js';
import { prepChurches } from './churches.js';
import { prepRoadfix } from './roadfix.js';
import { prepKpcliffs } from './kpcliffs.js';
import { prepSouth } from './southbris.js';
import { buildBuildings, buildingUniforms } from './buildings.js';
import { squareMaker, SQ, sqKey, sqBox } from './squares.js';
import { groundTexture, canPack } from './groundpack.js';
export { buildingUniforms };

export const W = { meta: null, H: null, H0: null, more: [] };      // the ground of the first model, and of each line added to it ({ meta, H, H0 })
export const grounds = () => [W, ...W.more];

function decodeGrid(b64, k = 10) {
  const bin = atob(b64), n = bin.length / 2, a = new Float32Array(n);
  for (let i = 0; i < n; i++) { let v = bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8); if (v > 32767) v -= 65536; a[i] = v / k; }
  return a;
}
let MORE = null, MORE_N = -1; const NONE = [];      // which added sections of the map lie over each 250 m square
function moreAt(x, z) {
  if (MORE_N !== W.more.length) { MORE = new Map(); MORE_N = W.more.length; for (const g of W.more) { const q = g.meta; for (let i = Math.floor(q.xmin / 250); i <= Math.floor(q.xmax / 250); i++) for (let j = Math.floor(q.zmin / 250); j <= Math.floor(q.zmax / 250); j++) { const k = i * 100003 + j, l = MORE.get(k); if (l) l.push(g); else MORE.set(k, [g]); } } }
  return MORE.get(Math.floor(x / 250) * 100003 + Math.floor(z / 250)) || NONE;
}
function sampleGrid(key, x, z) {
  let m = W.meta, G = W[key]; if (z < m.zmin || x < m.xmin || x > m.xmax || z > m.zmax) for (const g of moreAt(x, z)) { const q = g.meta; if (x >= q.xmin && x <= q.xmax && z >= q.zmin && z <= q.zmax) { const own = !g.own || g.own[Math.min(q.nz - 1, (z - q.zmin) / q.cell | 0) * q.nx + Math.min(q.nx - 1, (x - q.xmin) / q.cell | 0)]; if (own || m === W.meta) { m = q; G = g[key]; } if (own) break; } }
  let fx = (x - m.xmin) / m.cell, fz = (z - m.zmin) / m.cell;
  fx = Math.min(Math.max(fx, 0), m.nx - 1.001); fz = Math.min(Math.max(fz, 0), m.nz - 1.001);
  const i = fx | 0, j = fz | 0, a = fx - i, b = fz - j, o = j * m.nx + i;
  return G[o] * (1 - a) * (1 - b) + G[o + 1] * a * (1 - b) + G[o + m.nx] * (1 - a) * b + G[o + m.nx + 1] * a * b;
}
export const hAt = (x, z) => sampleGrid('H', x, z);
export const hAt0 = (x, z) => sampleGrid('H0', x, z);

// A seed from a place on the map, so that anything built there comes out the same whatever else is loaded and in whatever order. k tells different uses apart.
export const seedAt = (x, z, k = 0) => (Math.imul(Math.round(x * 8), 73856093) ^ Math.imul(Math.round(z * 8), 19349663) ^ Math.imul(k + 1, 83492791)) >>> 0;
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function inPoly(p, x, z) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
  }
  return c;
}

// where the outline p crosses the row z, from left to right: inside from each even one up to the next
export function crossRow(p, z) { const X = []; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z)) X.push((p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]); return X.sort((a, b) => a - b); }

// the edge of the model: the outline of the city and every line joined to it (meta.outline)
let RIM = null, RIMOF = null;      // the pieces of the outline: by 100 m row, and by 100 m square for the distance to the edge
function rimOf(T) {
  if (RIMOF === T) return RIM; const row = new Map(), sq = new Map(), add = (m, k, e) => { const l = m.get(k); if (l) l.push(e); else m.set(k, [e]); };
  for (let i = 0, j = T.length - 1; i < T.length; j = i++) { const a = T[j], b = T[i], e = [a[0], a[1], b[0], b[1]], f = v => Math.floor(v / 100), x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), z0 = Math.min(a[1], b[1]), z1 = Math.max(a[1], b[1]);
    for (let k = f(z0); k <= f(z1); k++) add(row, k, e); for (let p = f(x0 - 100); p <= f(x1 + 100); p++) for (let q = f(z0 - 100); q <= f(z1 + 100); q++) add(sq, p * 100003 + q, e); }
  RIMOF = T; return RIM = { row, sq };
}
export function inMap(x, z, pad = 0) {
  const m = W.meta, T = m.outline; if (x > m.xmin + pad && x < m.xmax - pad && z > m.zmin + pad && z < m.edge - pad) return true;
  const R = rimOf(T); let c = false; for (const e of R.row.get(Math.floor(z / 100)) || NONE) if ((e[3] > z) !== (e[1] > z) && x < (e[0] - e[2]) * (z - e[3]) / (e[1] - e[3]) + e[2]) c = !c; if (!c) return false;
  if (pad && pad <= 100) { for (const [ax, az, bx, bz] of R.sq.get(Math.floor(x / 100) * 100003 + Math.floor(z / 100)) || NONE) { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), ex = ax + dx * t - x, ez = az + dz * t - z; if (ex * ex + ez * ez < pad * pad) return false; } return true; }
  if (pad) for (let i = 0, j = T.length - 1; i < T.length; j = i++) { const a = T[j], dx = T[i][0] - a[0], dz = T[i][1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z) < pad) return false; }
  return true;
}
// is this shape near this section of the map? (so a section's picture is not painted with the shapes of all the others)
const BOXES = new WeakMap();
export function nearMap(m, pad = 60) {
  return (p, small) => { if (small) { const q = p[0]; return q && q[0] > m.xmin - 300 && q[0] < m.xmax + 300 && q[1] > m.zmin - 300 && q[1] < m.zmax + 300; }
    let b = BOXES.get(p); if (!b) { b = [1e9, -1e9, 1e9, -1e9]; for (const q of p) { const x = q.x ?? q[0], z = q.z ?? q[1]; if (x < b[0]) b[0] = x; if (x > b[1]) b[1] = x; if (z < b[2]) b[2] = z; if (z > b[3]) b[3] = z; } BOXES.set(p, b); } return b[1] > m.xmin - pad && b[0] < m.xmax + pad && b[3] > m.zmin - pad && b[2] < m.zmax + pad; };
}
// the box round a shape [x0, x1, z0, z1], remembered; and the buildings whose first corner lies within r metres of a place, in the order of the list
export function boxOf(p) { let b = BOXES.get(p); if (!b) { b = [1e9, -1e9, 1e9, -1e9]; for (const q of p) { const x = q.x ?? q[0], z = q.z ?? q[1]; if (x < b[0]) b[0] = x; if (x > b[1]) b[1] = x; if (z < b[2]) b[2] = z; if (z > b[3]) b[3] = z; } BOXES.set(p, b); } return b; }
let BN = null, BNOF = null, BNL = 0;
export function buildingsNear(S, x, z, r) {
  if (BNOF !== S.buildings || BNL !== S.buildings.length) { BN = new Map(); BNOF = S.buildings; BNL = BNOF.length; BNOF.forEach((b, i) => { const k = Math.floor(b.p[0][0] / 200) * 100003 + Math.floor(b.p[0][1] / 200), l = BN.get(k); if (l) l.push(i); else BN.set(k, [i]); }); }
  const o = []; for (let i = Math.floor((x - r - 20) / 200); i <= Math.floor((x + r + 20) / 200); i++) for (let j = Math.floor((z - r - 20) / 200); j <= Math.floor((z + r + 20) / 200); j++) { const l = BN.get(i * 100003 + j); if (l) for (const q of l) o.push(q); }
  return o.sort((a, b) => a - b).map(i => S.buildings[i]);
}
// paints everything outside an added line's ground (for the maps of where things may stand)
export function outside(m, g, X, Z) { if (!m.poly) return; g.beginPath(); for (const [x, z] of [[m.xmin - 50, m.zmin - 50], [m.xmax + 50, m.zmin - 50], [m.xmax + 50, m.zmax + 50], [m.xmin - 50, m.zmax + 50]]) g.lineTo(X(x), Z(z)); g.closePath(); m.poly.forEach((q, i) => i ? g.lineTo(X(q[0]), Z(q[1])) : g.moveTo(X(q[0]), Z(q[1]))); g.closePath(); g.fill('evenodd'); }
// the height of an elevated road at each of the points made by resample(road.p, 5), without the ground and the 0.5 m of the deck
export function deckLine(r, pts) {
  const D = [0]; for (let i = 1; i < pts.length; i++) D.push(D[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const hy = r.hy || r.vy; if (!hy) { const n = pts.length, y0 = r.ye?.[0] ?? hAt0(pts[0][0], pts[0][1]), y1 = r.ye?.[1] ?? hAt0(pts[n - 1][0], pts[n - 1][1]); return D.map(d => y0 + (y1 - y0) * (D[n - 1] ? d / D[n - 1] : 0)); }
  const E = [0]; for (let i = 1; i < r.p.length; i++) E.push(E[i - 1] + Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1])); let k = 0;
  return D.map(d => { while (k < E.length - 2 && E[k + 1] < d) k++; const f = Math.max(0, Math.min(1, (d - E[k]) / (E[k + 1] - E[k] || 1))); return hy[k] + (hy[k + 1] - hy[k]) * f; });
}
// the height of the middle of the drawn road at each of those points
export function roadLine(r, ri, pts) {
  const Y = r.br || r.vy ? deckLine(r, pts) : null, lift = r.tn ? 0.4 : r.br ? 0.5 : roadLift(r.k, ri);
  return pts.map((p, i) => r.tn ? Y[i] + lift : Math.max(Y ? Y[i] : -99, hAt(p[0], p[1])) + lift);
}

// ------------------------------------------------------------------ ground paint
const AREA_COL = { park: '#4c7238', grass: '#587c3c', pitch: '#4f8a40', wood: '#3e6a34', scrub: '#58764a', water: '#6f6b60', pool: '#4fb2d4', railway: '#6b655d', turf: '#5d8a3c', dry: '#7c8149', construction: '#a8926f', yard: '#9a978e', sand: '#cbb98c', parking: '#5d5f62' };
const HOMES = new Set(['', 'house', 'detached', 'residential', 'apartments', 'terrace', 'semidetached_house', 'bungalow', 'shed', 'garage', 'garages', 'school', 'church', 'stable', 'grandstand']);
// The picture of one section of ground, drawn in small steps (a section outside the city is made while the game runs). raw: give back the two drawings themselves.
const paintGround = (S, m) => { const it = paintSteps(S, m); let r; do r = it.next(); while (!r.done); return r.value; };
// the bush that wildwood.js plants inside the sections north of Petrie (woods/nl_*.png, tools/make_northwoods.py): painted on their ground when it is baked (the baking tools call this first)
const WILD = []; export async function loadWild() { if (WILD.done) return; WILD.done = 1; const info = await (await fetch('woods/woods.json')).json(); for (const n in info) if (n.startsWith('nl_')) { const [x, z, a, b, w, h] = info[n], i = await createImageBitmap(await (await fetch('woods/' + n + '.png')).blob(), { colorSpaceConversion: 'none' }), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, w, h), q = d.data; for (let k = 0; k < w * h; k++) { const v = q[k * 4]; q[k * 4] = 0x3e; q[k * 4 + 1] = 0x6a; q[k * 4 + 2] = 0x34; q[k * 4 + 3] = v === 1 ? 255 : v ? 110 : 0; } g.putImageData(d, 0, 0); WILD.push({ c, x, z, x1: x + a * w, z1: z + b * h }); } }
export function* paintSteps(S, m, raw) {
  const SZ = 4096, c = document.createElement('canvas'), fine = pick(1, 0.625, 0.5) * (m.poly ? pick(1, 0.72, 0.6) : 1), tall = m.edge ? 1.25 : 0.75; c.width = SZ * fine; c.height = SZ * fine * tall;
  const g = c.getContext('2d', { willReadFrequently: true }); g.scale(fine, fine * tall); const sx = SZ / (m.xmax - m.xmin), sz = SZ / (m.zmax - m.zmin);
  const X = x => (x - m.xmin) * sx, Z = z => (z - m.zmin) * sz;
  if (m.pic && !raw) {      // a section whose suburbs come in packs: its ground was painted beforehand (tools/bake_packs.py)
    const P = {}, v = window.BTEL_V ? '?v=' + window.BTEL_V : '', load = (k, f) => fetch(`data/packs/ground/${f}.webp${v}`).then(r => r.blob()).then(createImageBitmap).then(b => { P[k] = b; }).catch(e => console.warn('no ground picture', f, e)); yield Promise.all([load('day', m.pic), load('night', m.pic + '-night')]);
    g.setTransform(1, 0, 0, 1, 0, 0); if (P.day) g.drawImage(P.day, 0, 0, c.width, c.height); yield; let px = null; if (canPack()) { const w = c.width, h = c.height, n = 16; px = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < n; i++) { const a = Math.floor(h * i / n), b = Math.floor(h * (i + 1) / n); px.set(g.getImageData(0, a, w, b - a).data, a * w * 4); yield; } }
    const t = groundTexture(c, px); yield; const c2 = document.createElement('canvas'); c2.width = c2.height = 1024; if (P.night) c2.getContext('2d').drawImage(P.night, 0, 0, 1024, 1024); const glow = new THREE.CanvasTexture(c2); glow.colorSpace = THREE.SRGBColorSpace; glow.flipY = false; settle(glow); P.day?.close(); P.night?.close(); return [t, glow];
  }
  if (!m.poly) { g.fillStyle = '#7d796f'; g.fillRect(0, 0, SZ, SZ); }
  const poly = p => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(X(q[0]), Z(q[1])) : g.moveTo(X(q[0]), Z(q[1]))); g.closePath(); };
  const order = ['railway', 'construction', 'turf', 'dry', 'grass', 'park', 'scrub', 'wood', 'pitch', 'sand', 'parking', 'water', 'pool'], near = p => p.some(q => q[0] > m.xmin - 60 && q[0] < m.xmax + 60 && q[q.length - 1] > m.zmin - 60 && q[q.length - 1] < m.zmax + 60);
  const hits = p => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of p) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < z0) z0 = q[1]; if (q[1] > z1) z1 = q[1]; } return x1 > m.xmin && x0 < m.xmax && z1 > m.zmin && z0 < m.zmax; };
  for (const k of order) { g.fillStyle = AREA_COL[k]; for (const a of S.areas) if (a.k === k && hits(a.p)) { poly(a.p); g.fill(); if (a.rim) { g.strokeStyle = AREA_COL[k]; g.lineJoin = 'round'; g.lineWidth = a.rim * 2 * sx; g.stroke(); } } yield; } let turn = 0;      // reading one point back now and then makes the browser draw what it has been given so far, so the work does not pile up
  for (const q of WILD) if (q.x1 > m.xmin && q.x < m.xmax && q.z1 > m.zmin && q.z < m.zmax) { g.globalCompositeOperation = 'destination-over'; g.drawImage(q.c, X(q.x), Z(q.z), (q.x1 - q.x) * sx, (q.z1 - q.z) * sz); g.globalCompositeOperation = 'source-over'; }      /* the wild bush, under everything else */
  const B4 = 4095, R4 = 511, off = (x, z, pad) => x < m.xmin - pad || x > m.xmax + pad || z < m.zmin - pad || z > m.zmax + pad;
  if (m.poly) {      // suburbs: lawns everywhere, with paved ground around the shops and workshops
    g.fillStyle = '#5f7a41'; g.globalCompositeOperation = 'destination-over'; g.fillRect(0, 0, SZ, SZ); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#7d796f';
    for (const b of S.buildings) { if (!(++turn & B4)) yield; if (b.sub && !HOMES.has(b.c) && !off(b.p[0][0], b.p[0][1], 500)) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of b.p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); } g.beginPath(); g.ellipse(X((x0 + x1) / 2), Z((z0 + z1) / 2), ((x1 - x0) / 2 + 11) * sx, ((z1 - z0) / 2 + 11) * sz, 0, 0, 7); g.fill(); } }
  }
  // house yards: soft green under small buildings so suburbs do not read as bare concrete
  for (const b of S.buildings) { if (!(++turn & B4)) yield; g.fillStyle = /^(kipparing|redcliffe|margate|woodypoint|clontarf|bongaree|bellara|woorim|whitepatch|beachmere|godwinbeach)$/.test(b.sub || '') ? 'rgba(124,126,78,.75)' : 'rgba(88,124,60,.8)'; if (!(b.h < 9 && (b.c === 'house' || b.c === 'detached' || b.c === 'residential' || b.c === '')) || off(b.p[0][0], b.p[0][1], 300)) continue;
    let cx = 0, cz = 0; b.p.forEach(q => { cx += q[0]; cz += q[1]; }); cx /= b.p.length; cz /= b.p.length;
    g.beginPath(); g.arc(X(cx), Z(cz), 21 * sx, 0, 7); g.fill();
  }
  g.fillStyle = g.strokeStyle = AREA_COL.yard; for (const a of S.areas) if (a.k === 'yard' && hits(a.p)) { poly(a.p); g.fill(); g.lineWidth = a.rim * 2 * sx; g.stroke(); } g.fillStyle = AREA_COL.parking; for (const a of S.areas) if (a.k === 'parking' && a.p[0][1] < -28600 && hits(a.p)) { poly(a.p); g.fill(); }      // paved yards, over the lawns; the car parks on top
  // footpath / kerb casing under roads
  g.lineCap = 'round'; g.lineJoin = 'round';
  const stroke = (r, w, col) => { g.strokeStyle = col; g.lineWidth = w * (sx + sz) / 2; if (!near(r.p)) return; g.beginPath(); r.p.forEach((q, i) => i ? g.lineTo(X(q[0]), Z(q[q.length - 1])) : g.moveTo(X(q[0]), Z(q[q.length - 1]))); g.stroke(); };
  for (const r of S.roads) { if (!(++turn & R4)) { if (!(turn & 4095)) g.getImageData(0, 0, 1, 1); yield; } if (!r.br && !r.tn && r.w > 4 && (r.k === 'residential' || r.k === 'tertiary' || r.k === 'unclassified' || r.k === 'living_street' || r.k === 'secondary')) stroke(r, r.w + 12, '#465f33'); }
  for (const r of S.roads) { if (!(++turn & R4)) { if (!(turn & 4095)) g.getImageData(0, 0, 1, 1); yield; } if (!r.br && !r.tn && r.w > 4 && r.k !== 'service') stroke(r, r.w + 5, '#aaa69d'); }
  for (const r of S.roads) { if (!(++turn & R4)) { if (!(turn & 4095)) g.getImageData(0, 0, 1, 1); yield; } if (!r.br && !r.tn && r.w > 3) stroke(r, r.w, '#45464a'); }
  // ballast stain along the railway
  for (const r of S.rails) if (r.kind !== 'tunnel') stroke(r, 6.5, '#6f685f');
  // speckle
  const rnd = rng(7); g.globalAlpha = .05;
  for (let i = 0; i < 160000; i++) { if (!(i & 2047)) { if (!(i & 16383)) g.getImageData(0, 0, 1, 1); yield; } g.fillStyle = rnd() < .5 ? '#000' : '#fff'; g.fillRect(rnd() * SZ, rnd() * SZ, 1 + rnd() * 3, 1 + rnd() * 3); }
  g.globalAlpha = 1;
  let px = null; if (!raw && canPack()) { const w = c.width, h = c.height, n = 8; px = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < n; i++) { const a = Math.floor(h * i / n), b = Math.floor(h * (i + 1) / n); px.set(g.getImageData(0, a, w, b - a).data, a * w * 4); yield; } }      // read back in strips
  const t = raw ? null : groundTexture(c, px);
  // street-light spill for the night view
  yield; const c2 = document.createElement('canvas'); c2.width = c2.height = 1024; const g2 = c2.getContext('2d'), k = 1024 / SZ;
  g2.fillStyle = '#000'; g2.fillRect(0, 0, 1024, 1024); g2.lineCap = g2.lineJoin = 'round'; g2.strokeStyle = 'rgb(150,105,60)';
  for (const r of S.roads) if (!(++turn & R4) && (yield, 0)) { /* a pause */ } else if (!r.br && r.w > 4.5 && !(r.layer < 0) && near(r.p)) { g2.lineWidth = (r.w + 16) * sx * k; g2.beginPath(); r.p.forEach((q, i) => i ? g2.lineTo(X(q[0]) * k, Z(q[1]) * k) : g2.moveTo(X(q[0]) * k, Z(q[1]) * k)); g2.stroke(); }
  yield; if (!soften(c2, 3)) { const c3 = document.createElement('canvas'); c3.width = c3.height = 1024; c3.getContext('2d').drawImage(c2, 0, 0); g2.filter = 'blur(3px)'; g2.drawImage(c3, 0, 0); g2.filter = 'none'; c3.width = 0; } if (raw) return [c, c2]; yield; const glow = new THREE.CanvasTexture(c2); glow.colorSpace = THREE.SRGBColorSpace; glow.flipY = false; settle(glow);
  return [t, glow];
}

// Story Bridge: both ends of the steel bridge at the same height, and the ground under it and its south approach kept below the road
function levelStory(S) {
  const m = W.meta, TOP = 29, L = [[4585, TOP, TOP], [4141, TOP, TOP], [3955, null, TOP], [3957, TOP, null]], H = [];
  for (const [i, a, b] of L) { const r = S.roads[i]; if (!/Bradfield/.test(r?.n || '')) return; const p = r.p, e = p[p.length - 1]; r.ye = [a ?? hAt0(p[0][0], p[0][1]), b ?? hAt0(e[0], e[1])]; }
  for (const [i] of L) { const r = S.roads[i], P = resample(r.p, 6), Y = deckLine(r, P), n = P.length, A = r.ye[0] < TOP, B = r.ye[1] < TOP; P.forEach((q, k) => { const end = A ? k * 6 : B ? (n - 1 - k) * 6 : 999, north = q[1] < 800 ? (q[1] - 741) * 0.2 : 99; H.push([q[0], q[1], Y[k] - 0.4 - Math.max(0, Math.min(9, end * 0.06, north))]); }); }
  for (let j = Math.floor((690 - m.zmin) / m.cell); j < (1760 - m.zmin) / m.cell; j++) for (let i = Math.floor((800 - m.xmin) / m.cell); i < (930 - m.xmin) / m.cell; i++) {
    const x = m.xmin + i * m.cell, z = m.zmin + j * m.cell; let lim = 1e9; for (const q of H) { const d = Math.hypot(q[0] - x, q[1] - z); if (d < 45) lim = Math.min(lim, q[2] + Math.max(0, d - 13) * 0.7); }
    const k = j * m.nx + i; if (W.H[k] > lim) W.H[k] = lim; if (W.H0 !== W.H && W.H0[k] > lim) W.H0[k] = lim;
  }
}
function lowerWater(S) {
  S.areas = S.areas.filter(a => a.k !== 'pool' || Math.hypot(a.p[0][0] + 82, a.p[0][1] - 1174) > 25);      // a hotel roof pool that the map puts over the tracks at Central
  for (const a of S.areas) if (a.k === 'water' || a.k === 'pool') {      // rivers sit at sea level, ponds at the level of their lowest bank
    let lo = 1e9, hi = -1e9; for (const q of a.p) { const h = hAt0(q[0], q[1]); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    a.wy = a.k === 'pool' ? hi + 0.1 : lo < 2.5 ? 0.25 : lo - 0.25;      // swimming pools are too small for the terrain grid: lay them on the ground
  }
  for (const a of S.areas) if (a.k === 'water') {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const q of a.p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
    for (const { meta: m, H } of grounds()) {
      const i0 = Math.max(0, Math.floor((x0 - m.xmin) / m.cell)), i1 = Math.min(m.nx - 1, Math.ceil((x1 - m.xmin) / m.cell));
      const j0 = Math.max(0, Math.floor((z0 - m.zmin) / m.cell)), j1 = Math.min(m.nz - 1, Math.ceil((z1 - m.zmin) / m.cell));
      for (let j = j0; j <= j1; j++) { const X = crossRow(a.p, m.zmin + j * m.cell); for (let q = 0; q + 1 < X.length; q += 2) for (let i = Math.max(i0, Math.ceil((X[q] - m.xmin) / m.cell)); i <= i1 && m.xmin + i * m.cell < X[q + 1]; i++) H[j * m.nx + i] = Math.min(H[j * m.nx + i], a.wy - 1.3); }
    }
  }
}

function detailTexture() {        // tiling detail: R = grass blades, G = paving slabs and cracks, B = slow blotches
  const N = 512, r = rng(99), mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, N, N); return [c, g]; };
  const [ca, ga] = mk(), [cb, gb] = mk(), [cc, gc] = mk();
  for (let i = 0; i < 26000; i++) { const v = (40 + r() * 175) | 0; ga.fillStyle = `rgba(${v},${v},${v},.55)`; ga.fillRect(r() * N, r() * N, 1 + r() * 2, 2 + r() * 5); }
  for (let i = 0; i < 9000; i++) { const v = r() < 0.5 ? 60 : 200; gb.fillStyle = `rgba(${v},${v},${v},.12)`; gb.fillRect(r() * N, r() * N, 1 + r() * 3, 1 + r() * 3); }
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = (104 + r() * 48) | 0; gb.fillStyle = `rgba(${v},${v},${v},.35)`; gb.fillRect(x * 128, y * 128, 128, 128); }
  gb.fillStyle = 'rgba(30,30,30,.8)'; for (let k = 0; k < 4; k++) { gb.fillRect(k * 128, 0, 2, N); gb.fillRect(0, k * 128, N, 2); }
  gb.strokeStyle = 'rgba(40,40,40,.5)'; gb.lineWidth = 1; for (let i = 0; i < 9; i++) { let x = r() * N, y = r() * N; gb.beginPath(); gb.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (r() - 0.5) * 34; y += (r() - 0.5) * 34; gb.lineTo(x, y); } gb.stroke(); }
  gc.filter = 'blur(14px)'; for (let i = 0; i < 70; i++) { const v = (60 + r() * 140) | 0, x = r() * N, y = r() * N, rad = 20 + r() * 60; gc.fillStyle = `rgba(${v},${v},${v},.6)`; for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { gc.beginPath(); gc.arc(x + ox, y + oy, rad, 0, 7); gc.fill(); } }
  soften(cc, 14); const a = ga.getImageData(0, 0, N, N), b = gb.getImageData(0, 0, N, N).data, c3 = gc.getImageData(0, 0, N, N).data;
  for (let i = 0; i < N * N * 4; i += 4) { a.data[i + 1] = b[i]; a.data[i + 2] = c3[i]; a.data[i + 3] = 255; }
  ga.putImageData(a, 0, 0);
  const t = new THREE.CanvasTexture(ca); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; return t;
}
export function cutSquare(m, x0, z0, x1, z1) {       // the part of one ground square that lies inside the model
  let P = m.poly || [[m.tip[0][0], m.edge - 60], ...m.tip, [m.tip[m.tip.length - 1][0], m.edge - 60]]; if (!m.poly && z0 < m.edge && (x1 <= m.tip[0][0] || x0 >= m.tip[m.tip.length - 1][0])) return [[x0, z0], [x1, z0], [x1, m.edge], [x0, m.edge]];
  for (const [ax, v, s] of [[0, x0, 1], [0, x1, -1], [1, z0, 1], [1, z1, -1]]) { const o = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], da = (a[ax] - v) * s, db = (b[ax] - v) * s; if (da >= 0) o.push(a); if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } P = o; }
  return P.filter((q, i) => { const p = P[(i + P.length - 1) % P.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-3; });
}
// Where the railway's own ground is (tracks, yards and the strip beside them), and what it looks like close up: crushed stone, brown fines, oil and weeds
export function railMask(S, m) {
  const N = pick(2048, 1024, 1024), c = document.createElement('canvas'); c.width = N; c.height = N; const g = c.getContext('2d'), sx = N / (m.xmax - m.xmin), sz = N / (m.zmax - m.zmin); g.fillStyle = '#000'; g.fillRect(0, 0, N, N);
  const path = p => { g.beginPath(); p.forEach((q, i) => { const x = (q[0] - m.xmin) * sx, y = ((q.length > 2 ? q[2] : q[1]) - m.zmin) * sz; i ? g.lineTo(x, y) : g.moveTo(x, y); }); }; g.lineCap = g.lineJoin = 'round';
  g.fillStyle = 'rgb(150,0,0)'; for (const a of S.areas) if (a.k === 'railway') { path(a.p); g.fill(); }
  for (const [w, v] of [[15, 105], [11, 165], [7.5, 255]]) { g.strokeStyle = `rgb(${v},0,0)`; g.lineWidth = w * (sx + sz) / 2; g.globalCompositeOperation = 'lighten'; for (const r of S.rails) if (r.kind !== 'tunnel' && r.kind !== 'bridge') { path(r.p); g.stroke(); } }
  g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; for (const a of S.areas) if (a.k === 'water') { path(a.p); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.format = THREE.RedFormat; t.colorSpace = THREE.NoColorSpace; return settle(t);      // only red is used: a quarter of the memory
}
function railGroundTexture() {       // 5 m of railway yard
  const N = pick(1024, 512, 256), c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), r = rng(404), k = N / 1024; g.fillStyle = '#6b5f50'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 12000; i++) { const v = r(); g.fillStyle = v < 0.5 ? `rgba(60,50,40,${r() * 0.3})` : `rgba(168,152,130,${r() * 0.3})`; g.fillRect(r() * N, r() * N, (1 + r() * 4) * k, (1 + r() * 4) * k); }
  stones(g, N, N, 6.5 * k, r, 9000, [[138, 131, 122], [118, 108, 97], [152, 143, 130], [104, 92, 78], [128, 111, 92], [90, 84, 78]]);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return settle(t);
}
let shared = null;
// close-up look of the ground, for the city and for each section outside it
export function groundMaterial(m, map, glow, rail, rocky) {
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 1, metalness: 0 }); shared = shared || { uYard: { value: railGroundTexture() }, uDetail: { value: detailTexture() } };
  const uni = { ...shared, ...floorUni, ...peakUni, uFlO: { value: new THREE.Vector2(m.xmin, m.zmin) }, uRail: { value: rail }, uSize: { value: new THREE.Vector2(m.xmax - m.xmin, m.zmax - m.zmin) }, uFade: { value: 1 } }; mat.userData.fade = uni.uFade;
  mat.onBeforeCompile = sh => {        // close-up detail: bladed grass on green ground, slabs and cracks on paved ground
    Object.assign(sh.uniforms, uni);
    sh.fragmentShader = 'uniform sampler2D uDetail, uRail, uYard; uniform vec2 uSize, uFlO; uniform float uFade;\n' + FLOOR + FADE + PEAKCUT + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (uFade < 0.999 && sqDither() >= uFade) discard; if (peakHere(vMapUv * uSize + uFlO)) discard;').replace('#include <map_fragment>', `#include <map_fragment>
      { vec2 wp = vMapUv * uSize; float gr = smoothstep(0.015, 0.06, diffuseColor.g - max(diffuseColor.r, diffuseColor.b));
        vec3 d1 = texture2D(uDetail, wp / 6.0).rgb, d2 = texture2D(uDetail, wp / 97.0).rgb, d3 = texture2D(uDetail, wp / 12.0).rgb, d4 = texture2D(uDetail, wp / 23.0).rgb;
        float grassD = (0.5 + 1.0 * d1.r) * (0.72 + 0.56 * d2.b) * (0.85 + 0.3 * d4.r), paveD = (0.72 + 0.56 * d3.g) * (0.86 + 0.28 * d2.b);
        diffuseColor.rgb *= mix(paveD, grassD, gr); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, 1.04, 0.8), gr * smoothstep(0.55, 0.8, d2.b) * 0.6);
        float rm = texture2D(uRail, vMapUv).r + (d4.b - 0.5) * 0.5 + (d3.r - 0.5) * 0.25, rk = smoothstep(0.34, 0.56, rm);
        if (rk > 0.001) { vec3 y1 = texture2D(uYard, wp / 5.0).rgb, y2 = texture2D(uYard, wp.yx / 13.7 + 0.31).rgb; float wd = smoothstep(0.5, 0.64, d2.b * 0.55 + d4.b * 0.45 + (d1.r - 0.5) * 0.28) * smoothstep(1.1, 0.62, rm);
          vec3 yard = y1 * vec3(1.42, 1.36, 1.28) * (0.62 + 1.7 * y2.g) * (0.78 + 0.44 * d2.b); yard = mix(yard, vec3(0.085, 0.125, 0.035) * (0.5 + d1.r), wd * 0.85);
          diffuseColor.rgb = mix(diffuseColor.rgb, yard, rk); }
        float wood = uFlR.z > 0.0 ? forestAt(wp + uFlO) * smoothstep(0.0, 0.03, diffuseColor.g - max(diffuseColor.r, diffuseColor.b)) : 0.0; if (wood > 0.001) diffuseColor.rgb = mix(diffuseColor.rgb, forestFloor(wp + uFlO, length(vViewPosition)), wood);
        float bank = smoothstep(0.86, 0.72, normalize(vGN).y + (d4.b - 0.5) * 0.1);      // a steep bank is grass and earth, whatever is painted above or below it
        if (bank > 0.001) diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.085, 0.125, 0.035) * (0.5 + d1.r), vec3(0.2, 0.16, 0.115) * (0.5 + d3.r), smoothstep(0.35, 0.7, d2.b * 0.5 + d4.b * 0.5 + rk * 0.35)), bank); }`);
    sh.fragmentShader = 'varying vec3 vGN;\n' + sh.fragmentShader; sh.vertexShader = 'varying vec3 vGN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGN = normal;'); if (rocky) rockShader(sh);
  };
  if (rocky) mat.defines.ROCKY = 1; mat.emissiveMap = glow; mat.emissive = new THREE.Color(1, 1, 1); mat.emissiveIntensity = 0; return mat;
}
function buildTerrain(scene, S, ground = W) {
  const { meta: m, H } = ground, n = m.nx * m.nz;
  let pos = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  for (let j = 0; j < m.nz; j++) for (let i = 0; i < m.nx; i++) {
    const o = j * m.nx + i;
    pos[o * 3] = m.xmin + i * m.cell; pos[o * 3 + 1] = H[o]; pos[o * 3 + 2] = m.zmin + j * m.cell;
    uv[o * 2] = i / (m.nx - 1); uv[o * 2 + 1] = j / (m.nz - 1);
  }
  const idx = new Uint32Array((m.nx - 1) * (m.nz - 1) * 6); let k = 0;
  const rim = { p: [], uv: [], i: [] }, gi = grounds().findIndex(g => g.meta === m);
  const inside = m.poly && new Uint8Array(n); if (inside) for (let j = 0; j < m.nz; j++) {      // row by row: where the outline crosses the row, inside and outside change places
    const z = m.zmin + j * m.cell - 1e-3, X = []; for (let i = 0, l = m.poly.length - 1; i < m.poly.length; l = i++) { const a = m.poly[i], b = m.poly[l]; if ((a[1] > z) !== (b[1] > z)) X.push((b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]); } X.sort((a, b) => a - b);
    for (let q = 0; q + 1 < X.length; q += 2) for (let i = Math.max(0, Math.ceil((X[q] - m.xmin - 1e-3) / m.cell)); i < m.nx && m.xmin + i * m.cell + 1e-3 < X[q + 1]; i++) inside[j * m.nx + i] = 1; }
  for (let j = 0; j < m.nz - 1; j++) for (let i = 0; i < m.nx - 1; i++) {
    const o4 = j * m.nx + i, cnt = inside ? inside[o4] + inside[o4 + 1] + inside[o4 + m.nx] + inside[o4 + m.nx + 1] : 4;
    if (cnt < 4 || m.tip && m.zmin + j * m.cell > m.edge - m.cell) {        // past the straight edge only the shaped tip is kept; the squares on its outline are cut to it
      const x0 = m.xmin + i * m.cell, z0 = m.zmin + j * m.cell, x1 = x0 + m.cell, z1 = z0 + m.cell, full = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], c = inside ? cnt : full.filter(q => inMap(q[0], q[1])).length;
      if (c < 4) { const q = cutSquare(m, x0, z0, x1, z1); if (q.length > 2) { const o = n + rim.p.length / 3; for (const v of q) { rim.p.push(v[0], hAt(v[0], v[1]), v[1]); rim.uv.push((v[0] - m.xmin) / ((m.nx - 1) * m.cell), (v[1] - m.zmin) / ((m.nz - 1) * m.cell)); } for (const t of THREE.ShapeUtils.triangulateShape(q.map(v => new THREE.Vector2(v[0], v[1])), [])) { const [a, b, c2] = t, ar = (q[b][0] - q[a][0]) * (q[c2][1] - q[a][1]) - (q[b][1] - q[a][1]) * (q[c2][0] - q[a][0]); ar > 0 ? rim.i.push(o + a, o + c2, o + b) : rim.i.push(o + a, o + b, o + c2); } } continue; }
    }
    const a = j * m.nx + i, b = a + 1, c = a + m.nx, d = c + 1; if (S.groundHoles?.has(gi * 1e7 + a)) continue;       // the mouth of a road tunnel
    idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d;
  }
  let use = null; if (inside) { use = new Int32Array(n).fill(-1); let c = 0; for (let i = 0; i < k; i++) { const v = idx[i]; if (use[v] < 0) { use[v] = c; c++; } } const p2 = new Float32Array(c * 3), u2 = new Float32Array(c * 2); for (let v = 0; v < n; v++) if (use[v] >= 0) { const w = use[v]; p2.set([m.xmin + v % m.nx * m.cell, H[v], m.zmin + (v / m.nx | 0) * m.cell], w * 3); u2.set([v % m.nx / (m.nx - 1), (v / m.nx | 0) / (m.nz - 1)], w * 2); } for (let i = 0; i < k; i++) idx[i] = use[idx[i]]; rim.i = rim.i.map(v => v - n + c); pos = p2; uv = u2; }      // only the points that are used
  const geo = new THREE.BufferGeometry(), join = (a, b) => { const o = new a.constructor(a.length + b.length); o.set(a); o.set(b, a.length); return o; };
  geo.setAttribute('position', new THREE.BufferAttribute(join(pos, rim.p), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(join(uv, rim.uv), 2));
  geo.setIndex(new THREE.BufferAttribute(join(idx.subarray(0, k), rim.i), 1)); geo.computeVertexNormals();
  const [map, glow] = paintGround(S, m), mat = groundMaterial(m, map, glow, railMask(S, m)); nightGlow.push([mat, 0.55]);
  const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; mesh.name = 'terrain';
  scene.add(mesh);
  if (ground !== W) return mesh;
  // skirt so the diorama reads as a cut block of city, and its cut sides from the ground down
  const base = new THREE.Mesh(new THREE.BoxGeometry(m.xmax - m.xmin, 60, m.edge - m.zmin), new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 1 }));
  base.position.set((m.xmin + m.xmax) / 2, -31.2, (m.zmin + m.edge) / 2); scene.add(base);
  const P = resample([...m.outline, m.outline[0]], 5), v = [], ix = [];
  for (const q of P) { v.push(q[0], Math.max(hAt(q[0], q[1]), 0.24), q[1], q[0], -61, q[1]); } for (let i = 0; i < P.length - 1; i++) { const o = i * 2; ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); const sk = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x64564a, roughness: 1, side: THREE.DoubleSide })); sk.name = 'cut-side'; scene.add(sk);
  return mesh;
}

// ------------------------------------------------------------------ water
function buildWater(scene, S) {
  const parts = [], pools = [];
  for (const a of S.areas) if (a.k === 'water' || a.k === 'pool') {
    const g = new THREE.ShapeGeometry(new THREE.Shape(a.p.map(q => new THREE.Vector2(q[0], -q[1])))); g.rotateX(-Math.PI / 2); g.translate(0, a.wy - 0.25, 0); (a.k === 'pool' ? pools : parts).push(g);
  }
  if (pools.length) { const m = new THREE.Mesh(mergeGeometries(pools), new THREE.MeshPhysicalMaterial({ color: 0x1fa3b8, roughness: 0.12, ior: 1.33, envMapIntensity: 0.55 })); m.position.y = 0.25; m.receiveShadow = true; m.name = 'pools'; scene.add(m); }      // clear blue swimming water
  if (!parts.length) return;
  const geo = mergeGeometries(parts);
  const mat = new THREE.MeshPhysicalMaterial({ color: 0x24505e, roughness: 0.06, metalness: 0.0, ior: 1.33, reflectivity: 1, envMapIntensity: 1.4 });
  const mesh = new THREE.Mesh(geo, mat); mesh.position.y = 0.25; mesh.receiveShadow = true; mesh.name = 'water'; scene.add(mesh);
}

// ------------------------------------------------------------------ roads
const RANK = { motorway: 9, trunk: 8, primary: 7, secondary: 6, tertiary: 5, busway: 5, residential: 3, unclassified: 3, service: 2 };
export const nightGlow = [];   // [material, emissive strength at night]
export const roadLift = (k, i) => 0.2 + (RANK[k] || 1) * 0.035 + (i % 7) * 0.006;   // each road sits at its own level so crossings do not flicker
// Kerbside layouts, measured outwards from the road edge (metres): parking strip, kerb, verge, path.
export const KERB = {
  sub: { w: 5.0, park: 2.0, walk: 4.25, bands: [[0, 2.0, 'asph'], [2.0, 2.25, 'kerb'], [2.25, 3.55, 'grass'], [3.55, 5.0, 'conc']] },
  subNP: { w: 3.0, park: 0, walk: 2.3, bands: [[0, 0.25, 'kerb'], [0.25, 1.55, 'grass'], [1.55, 3.0, 'conc']] },
  cityP: { w: 5.3, park: 2.0, walk: 3.8, bands: [[0, 2.0, 'asph'], [2.0, 2.25, 'kerb'], [2.25, 5.3, 'pave']] },
  city: { w: 3.6, park: 0, walk: 2.0, bands: [[0, 0.25, 'kerb'], [0.25, 3.6, 'pave']] },
};
const BIG = new Set(['primary', 'secondary', 'trunk']), SMALL = new Set(['residential', 'unclassified', 'living_street', 'tertiary']);
let denseGrid = null;
export function isDense(S, x, z) {       // true in built-up blocks (tall buildings nearby)
  if (!denseGrid) { denseGrid = new Map(); for (const b of S.buildings) if (b.h >= 17) { const q = b.p[0], k = Math.floor(q[0] / 60) * 100003 + Math.floor(q[1] / 60); denseGrid.set(k, (denseGrid.get(k) || 0) + 1); } }
  let n = 0; const gx = Math.floor(x / 60), gz = Math.floor(z / 60); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) n += denseGrid.get((gx + i) * 100003 + (gz + j)) || 0;
  return n >= 3;
}
export function kerbOf(r, S) {           // which kerbside layout a road gets, or null
  if (r.br || r.layer < 0 || r.w <= 4 || !(BIG.has(r.k) || SMALL.has(r.k))) return null;
  if (r.kerb === undefined) { const q = r.p[r.p.length >> 1], dense = isDense(S, q[0], q[1]); r.kerb = dense ? (BIG.has(r.k) ? 'city' : 'cityP') : (BIG.has(r.k) ? 'subNP' : 'sub'); }
  return r.kerb;
}
// the streets of the Redcliffe peninsula get the width they have on the aerial photos
function widen(S) {
  S.lines.forEach((l, i) => { if (!/^(redcliffe|clontarf)$/.test(l.id)) return; const e = S.lines[i + 1]?.at.roads ?? S.roads.length; for (let j = l.at.roads; j < e; j++) { const r = S.roads[j]; if (r.ow) { if (r.k === 'residential' && r.n === 'Shields Street') { r.w = 6; r.kerb = 'subNP'; } continue; } const w = WIDTHS[r.n + '|' + r.k]; if (!w || r.br) continue; r.w = w; r.one = 1; if (r.k === 'secondary') r.kerb = 'sub'; } });
}
// Is (x, z) on a carriageway or its parking strip? Exact distance to every ground-level drivable road; pad widens the test. Used by everything that stands on a pole.
let roadGrid = null, roadSeg = null;      // the pieces of road: from, to, half the width, number of the road
export function onCarriageway(S, x, z, pad = 0, skip = -1) {
  const C = 30;
  if (!roadGrid) {
    roadGrid = new Map(); const SEG = [], WALK = new Set(['footway', 'path', 'steps', 'cycleway', 'pedestrian', 'bridleway', 'corridor', 'track']);
    S.roads.forEach((o, oi) => {
      if (o.br || o.layer || WALK.has(o.k)) return; const st = kerbOf(o, S), hw = o.w / 2 + (st ? KERB[st].park : 0);
      for (let i = 0; i < o.p.length - 1; i++) { const a = o.p[i], b = o.p[i + 1], sg = SEG.length; SEG.push(a[0], a[1], b[0], b[1], hw, oi);
        for (let gx = Math.floor(Math.min(a[0], b[0]) / C) - 1; gx <= Math.floor(Math.max(a[0], b[0]) / C) + 1; gx++) for (let gz = Math.floor(Math.min(a[1], b[1]) / C) - 1; gz <= Math.floor(Math.max(a[1], b[1]) / C) + 1; gz++) { const k = gx * 100003 + gz; let l = roadGrid.get(k); if (!l) roadGrid.set(k, l = []); l.push(sg); } }
    });
    roadSeg = Float64Array.from(SEG); roadGrid = packCells(roadGrid, Uint32Array);
  }
  const g = roadSeg; for (const o of roadGrid.get(Math.floor(x / C) * 100003 + Math.floor(z / C)) || []) {
    if (g[o + 5] === skip) continue; const dx = g[o + 2] - g[o], dz = g[o + 3] - g[o + 1], t = Math.max(0, Math.min(1, ((x - g[o]) * dx + (z - g[o + 1]) * dz) / (dx * dx + dz * dz || 1)));
    if (Math.hypot(g[o] + dx * t - x, g[o + 1] + dz * t - z) < g[o + 4] + pad) return true;
  }
  return false;
}
export function resample(p, step) {
  const out = [p[0]];
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / step));
    for (let k = 1; k <= n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  }
  return out;
}
// the drawn road surface, so traffic can be set down exactly on it: deckAt gives the top road surface near height y (or null)
let DECK = new Map(); const DC = 10; let TRI = new Float32Array(1 << 18), nTri = 0;      // nine numbers for each triangle
export const packDeck = () => { if (DECK instanceof Map) { DECK = packCells(DECK, Uint32Array); TRI = TRI.slice(0, nTri * 9); } };      // when the map is complete
export function addDeck(arr) {
  const ix = arr.idx || []; for (let i = 0; i < ix.length; i += 3) {
    if (nTri * 9 + 9 > TRI.length) { const b = new Float32Array(Math.ceil(TRI.length * 1.5 / 9) * 9); b.set(TRI); TRI = b; } const n = nTri++, t = TRI.subarray(n * 9, n * 9 + 9); for (let k = 0; k < 3; k++) { const o = ix[i + k] * 8; t[k * 3] = arr[o]; t[k * 3 + 1] = arr[o + 1]; t[k * 3 + 2] = arr[o + 2]; }
    const x0 = Math.floor(Math.min(t[0], t[3], t[6]) / DC), x1 = Math.floor(Math.max(t[0], t[3], t[6]) / DC), z0 = Math.floor(Math.min(t[2], t[5], t[8]) / DC), z1 = Math.floor(Math.max(t[2], t[5], t[8]) / DC);
    for (let a = x0; a <= x1; a++) for (let b = z0; b <= z1; b++) { const k = a * 100003 + b; let L = DECK.get(k); if (!L) DECK.set(k, L = []); L.push(n * 9); }
  }
}
// The road surfaces of the suburb packs that are loaded (packs.js): points and triangles of each road mesh, sorted into squares of 10 m when somebody first walks there.
const PACKDECK = new Map();
export const moreDeck = { add(k, P, I, s) { let l = PACKDECK.get(k); if (!l) PACKDECK.set(k, l = []); l.push({ P, I, x0: s[0], z0: s[2], x1: s[3], z1: s[5], at: null }); }, drop(k) { PACKDECK.delete(k); } };
function sortDeck(q) {
  const { P, I } = q, nx = q.nx = Math.floor((q.x1 - q.x0) / DC) + 1, nz = Math.floor((q.z1 - q.z0) / DC) + 1, at = new Uint32Array(nx * nz + 1), each = fn => { for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, g = v => Math.max(0, Math.floor(v / DC)), i0 = g(Math.min(P[a], P[b], P[c]) - q.x0), i1 = Math.min(nx - 1, g(Math.max(P[a], P[b], P[c]) - q.x0)), j0 = g(Math.min(P[a + 2], P[b + 2], P[c + 2]) - q.z0), j1 = Math.min(nz - 1, g(Math.max(P[a + 2], P[b + 2], P[c + 2]) - q.z0)); for (let u = i0; u <= i1; u++) for (let v = j0; v <= j1; v++) fn(v * nx + u, i); } };
  each(k => at[k + 1]++); for (let k = 0; k < nx * nz; k++) at[k + 1] += at[k]; const to = at.slice(), V = q.V = new Uint32Array(at[nx * nz]); each((k, i) => { V[to[k]++] = i; }); q.at = at;
}
function deckMore(x, z, y) {
  let best = null; for (const L of PACKDECK.values()) for (const q of L) {
    if (x < q.x0 || x > q.x1 || z < q.z0 || z > q.z1) continue; if (!q.at) sortDeck(q); const { P, I, V } = q, k = Math.floor((z - q.z0) / DC) * q.nx + Math.floor((x - q.x0) / DC);
    for (let e = q.at[k]; e < q.at[k + 1]; e++) { const i = V[e], a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ax = P[a], az = P[a + 2], bx = P[b], bz = P[b + 2], cx = P[c], cz = P[c + 2], d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-9) continue;
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, w = 1 - u - v; if (u < -0.001 || v < -0.001 || w < -0.001) continue; const h = u * P[a + 1] + v * P[b + 1] + w * P[c + 1]; if (h < y + 1.6 && h > y - 2 && (best === null || h > best)) best = h; }
  } return best;
}
export function deckAt(x, z, y) {
  let best = PACKDECK.size ? deckMore(x, z, y) : null; const L = DECK.get(Math.floor(x / DC) * 100003 + Math.floor(z / DC)); if (!L) return best;
  const T = TRI; for (const q of L) {
    const ax = T[q], az = T[q + 2], bx = T[q + 3], bz = T[q + 5], cx = T[q + 6], cz = T[q + 8], d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-9) continue;
    const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, w = 1 - u - v; if (u < -0.001 || v < -0.001 || w < -0.001) continue;
    const h = u * T[q + 1] + v * T[q + 4] + w * T[q + 7]; if (h < y + 1.6 && h > y - 2 && (best === null || h > best)) best = h;
  }
  return best;
}
let ROADMATS = null;      // the road materials, made once and shared by every map square
function buildRoads(scene, S) {
  const sets = new Map(), setOf = k => { let g = sets.get(k); if (!g) sets.set(k, g = { marked: [], plain: [], path: [], SK: { p: [], n: [], i: [] } }); return g; };      // one set of meshes per map square; a road belongs to the square of its middle point
  const MARK = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'busway']);
  const PATH = new Set(['footway', 'cycleway', 'path', 'steps', 'pedestrian']);
  const dense = P => { const o = []; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 2)); for (let k = 0; k <= n; k++) o.push([a.x + (b.x - a.x) * k / n, a.y + (b.y - a.y) * k / n, a.z + (b.z - a.z) * k / n]); } return o; };
  let RB = null; const none = [], railsBy = (x, z) => {      // points of the railway within about 9 m, from squares of 9 m
    if (!RB) { RB = new Map(); const sb = SQ.only && sqBox(SQ.only), gone = r => { if (!sb) return false; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const q of r.p) { if (q[0] < a) a = q[0]; if (q[0] > b) b = q[0]; if (q[2] < c) c = q[2]; if (q[2] > d) d = q[2]; } return b < sb.x0 - 900 || a > sb.x1 + 900 || d < sb.z0 - 900 || c > sb.z1 + 900; }; for (const r of S.rails) if (!gone(r)) for (const q of dense(r.p.map(q => ({ x: q[0], y: q[1], z: q[2] })))) { const i = Math.floor(q[0] / 9), j = Math.floor(q[2] / 9); for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const k = (i + u) * 100003 + j + v; let l = RB.get(k); if (!l) RB.set(k, l = []); l.push(q); } } }
    return RB.get(Math.floor(x / 9) * 100003 + Math.floor(z / 9)) || none;
  };
  let ri = -1, RCL = null; const onTrack = (...a) => (RCL || (RCL = railClear(S))).onTrack(...a);      // made only when a footpath needs it (a square built again has its paths' cut points already)
  for (const r of S.roads) {
    ri++; if (r.k === 'none' || PATH.has(r.k) && !r.br && r.layer < 0 && !r.tn) continue;        // subways are not drawn on the ground, nor is what another file draws
    const sk0 = sqKey(r.p[r.p.length >> 1][0], r.p[r.p.length >> 1][1]); if (SQ.only && SQ.only !== sk0) continue; const groups = setOf(sk0), SK = groups.SK;
    const grp = PATH.has(r.k) ? groups.path : MARK.has(r.k) ? groups.marked : groups.plain;
    const pts = resample(r.p, 5), n = pts.length, hw = r.w / 2, lift = roadLift(r.k, ri);
    const YL = r.br || r.vy ? deckLine(r, pts) : null;
    const foot = PATH.has(r.k), code = foot ? 0 : roadCode(r, S, ri); let gap = 99; grp.ex = grp.ex || [];
    let d = 0; const base = grp.length / 8, sk = [[], []]; // 8 floats per vertex
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      let tx = b[0] - a[0], tz = b[1] - a[1]; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
      if (i) d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (!foot) gap = junctionGap(r, d);
      // a street lies on the ground at both of its edges, so it tilts with a slope and meets the kerb and the footpath on either side. Where the ground between the edges bulges, both edges go up by the same amount.
      let up = 0; if (!r.tn && !r.br && !YL) { const px = pts[i][0], pz = pts[i][1], eA = hAt(px + tz * hw, pz - tx * hw), eB = hAt(px - tz * hw, pz + tx * hw); for (const f of [0.25, 0.5, 0.75]) up = Math.max(up, hAt(px - tz * hw * (2 * f - 1), pz + tx * hw * (2 * f - 1)) - (eB * f + eA * (1 - f))); }
      for (const s of [-1, 1]) {
        const x = pts[i][0] - tz * hw * s, z = pts[i][1] + tx * hw * s;
        let y;
        if (r.tn) y = YL[i] + 0.4; else if (r.br) { y = Math.max(YL[i], r.hy || r.vy ? hAt(pts[i][0], pts[i][1]) : hAt(x, z)) + 0.5; }
        else { y = Math.max(hAt(x, z) + up, YL ? YL[i] : -99) + lift; if (r.low) for (const q of r.low) if (Math.abs(d - q[0]) < q[1]) { y -= 0.05; break; } }      // a side street's end lies just under the main street, so the main street's stripes run on
        grp.push(x, y, z, 0, 1, 0, s < 0 ? 0 : 1, d / 12); if (!foot) grp.ex.push(hw, code, gap, hw * s, d);
        if (!r.br && !r.tn && (YL || !PATH.has(r.k))) sk[s < 0 ? 0 : 1].push([x, y, z, hAt(x, z), tz * -s, tx * s]);
      }
    }
    for (const E of sk) for (let i = 1; i < E.length; i++) { const a = E[i - 1], b = E[i]; if (a[1] - a[3] < lift + 0.12 && b[1] - b[3] < lift + 0.12) continue; let ov = -99; for (const q of railsBy(a[0], a[2])) if (Math.abs(q[0] - a[0]) < 9 && Math.abs(q[2] - a[2]) < 9 && q[1] + 5.4 > Math.min(a[3], b[3]) && q[1] + 3 < Math.max(a[1], b[1]) && (Math.hypot(q[0] - a[0], q[2] - a[2]) < 2.4 || Math.hypot(q[0] - b[0], q[2] - b[2]) < 2.4 || Math.hypot(q[0] - (a[0] + b[0]) / 2, q[2] - (a[2] + b[2]) / 2) < 2.4)) ov = Math.max(ov, q[1] + 5.4);
      const o = SK.p.length / 3; for (const [e, y] of [[a, a[1] - 0.01], [b, b[1] - 0.01], [a, Math.max(Math.min(a[1] - 0.1, ov), a[3] - 0.6)], [b, Math.max(Math.min(b[1] - 0.1, ov), b[3] - 0.6)]]) { SK.p.push(e[0], y, e[2]); SK.n.push(e[4], 0, e[5]); } SK.i.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }      // a low wall under road edges that stand above a slope
    grp.idx = grp.idx || [];
    let runs = [[0, n - 1]];        // footpaths stop at the railway
    if (r._runs) runs = r._runs; else if (PATH.has(r.k) && !r.br && !r.tn) { const at = (i, f) => { const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, z = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f; return onTrack(x, hAt(x, z), z, 3.4); }, ok = []; for (let i = 0; i < n - 1; i++) ok.push(!at(i, 0) && !at(i, 0.5) && !at(i, 1)); runs = clearRuns(pts, ok, onTrack, hAt); r._runs = runs; }      // kept on the road: platforms move the track a little after this, and a square built again later must stop its paths at the same places
    for (const [r0, r1] of runs) for (let i = r0; i < r1; i++) { const o = base + i * 2; grp.idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  }
  const mk = (arr, mat, key, kind) => {
    if (!arr.length) return;
    const f = new Float32Array(arr), ib = new THREE.InterleavedBuffer(f, 8), geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0));
    geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(ib, 3, 3));
    geo.setAttribute('uv', new THREE.InterleavedBufferAttribute(ib, 2, 6));
    if (arr.ex?.length) { const eb = new THREE.InterleavedBuffer(new Float32Array(arr.ex), 5); geo.setAttribute('road', new THREE.InterleavedBufferAttribute(eb, 3, 0)); geo.setAttribute('uv2r', new THREE.InterleavedBufferAttribute(eb, 2, 3)); }
    geo.setIndex(arr.idx);
    const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; mesh.userData.cuttable = true; mesh.userData.sq = key; mesh.userData.kind = kind; scene.add(mesh);
  };
  if (!ROADMATS) { const o = { roughness: .93, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, emissive: new THREE.Color(1, 0.7, 0.4), emissiveIntensity: 0 }; ROADMATS = { m1: roadMaterial(o), m2: roadMaterial({ ...o, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), path: new THREE.MeshStandardMaterial({ ...o, color: 0xb9b4a8, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), edge: new THREE.MeshStandardMaterial({ color: 0x8e8b85, roughness: 0.95, side: THREE.DoubleSide }) }; nightGlow.push([ROADMATS.m1, 0.9], [ROADMATS.m2, 0.9]); }
  if (!SQ.only) { for (const g of sets.values()) addDeck(g.plain); for (const g of sets.values()) addDeck(g.marked); TRI = TRI.slice(0, nTri * 9); for (const r of S.rails) delete r.sk; }      // the drawn road surface that cars are set down on: made once, kept for the whole map
  // where two streets run side by side above the ground, the slot between them is closed with a strip of road
  const closeSlots = G => { const { p, n } = G.SK, A = G.plain; A.ex = A.ex || []; A.idx = A.idx || []; const far = (x, y, z, u, v) => { if (deckAt(x + u * 0.25, z + v * 0.25, y) !== null) return null; for (let t = 0.6; t < 5; t += 0.4) { const h = deckAt(x + u * t, z + v * t, y); if (h !== null) return Math.abs(h - y) < 0.9 ? [x + u * (t + 0.1), h, z + v * (t + 0.1)] : null; } return null; };
    for (let o = 0; o < p.length; o += 12) { const a = [p[o], p[o + 1], p[o + 2]], b = [p[o + 3], p[o + 4], p[o + 5]], c = far(...a, n[o], n[o + 2]), d = far(...b, n[o + 3], n[o + 5]); if (!c || !d) continue; const base = A.length / 8; for (const q of [a, b, c, d]) { A.push(q[0], q[1] - 0.01, q[2], 0, 1, 0, 0, 0); A.ex.push(1e4, 7 * 512, 99, q[0] % 800, q[2] % 800); } const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0; A.idx.push(...(up ? [0, 1, 2, 1, 3, 2] : [0, 2, 1, 1, 2, 3]).map(i => base + i)); } };
  for (const [key, G] of sets) {
    if (!SQ.only && SQ.later?.(key)) continue;      // roads of the far suburbs are made when the view comes near, like their houses
    if (G.SK.p.length) closeSlots(G);
    if (G.SK.p.length) { const SK = G.SK, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(SK.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(SK.n, 3)); g.setIndex(SK.i); const m = new THREE.Mesh(g, ROADMATS.edge); m.name = 'road-edge'; m.receiveShadow = true; m.userData.cuttable = true; m.userData.sq = key; m.userData.kind = 'road-edge'; scene.add(m); }
    mk(G.plain, ROADMATS.m1, key, 'roads-plain'); mk(G.marked, ROADMATS.m2, key, 'roads-marked'); mk(G.path, ROADMATS.path, key, 'roads-path');
  }
}

export async function buildWorld(scene) {
  const v = window.BTEL_V ? '?v=' + window.BTEL_V : '', lines = fetchLines(v); lines.catch(() => {});
  const streets = fetch('data/streets.json' + (window.BTEL_V ? '?v=' + window.BTEL_V : '')).then(r => r.ok ? r.json() : {}).catch(() => ({}));       // lanes, shops and overhead power
  const S = await (async () => {   // streamed so the loading screen can show download progress
    const r = await fetch('data/scene.json' + (window.BTEL_V ? '?v=' + window.BTEL_V : '')), cb = globalThis.btelDownload; if (!r.body || !cb) return r.json();
    const tot = +r.headers.get('content-length') || 0, rd = r.body.getReader(), parts = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; cb(n, tot); }
    await globalThis.btelPaint?.(); return JSON.parse(await new Blob(parts).text());
  })();
  const roofs = fetch('data/roofs.json' + v).then(r => r.ok ? r.json() : {}).catch(() => ({}));      // one roof colour per building, read from aerial photos (tools/make_roofs.py)
  const cliffs = Promise.all([loadCliffs(), loadCanopy()]), st = await streets, ln = await lines; await cliffs; joinLines(S, st, ln);
  { const R = await roofs, put = (id, at, n) => { const q = R[id]; if (!q) return; let k = 0; for (let i = 0; i < n; i++) { const p = S.buildings[at + i].p[0]; if (p) k = (k + Math.floor(p[0]) + Math.floor(p[1])) % 1000000007; }
      if (q.n !== n || q.k !== (k + 1000000007) % 1000000007) { console.warn('roof colours do not match the map file: run tools/make_roofs.py', id); return; } for (let i = 0; i < n; i++) if (q.c[i] && !S.buildings[at + i].rc) S.buildings[at + i].ra = q.c[i]; };      // a colour mapped by hand wins
    put('scene', 0, S.lines.length ? S.lines[0].at.buildings : S.buildings.length); S.lines.forEach((L, i) => L.slim || put(L.id, L.at.buildings, (S.lines[i + 1] ? S.lines[i + 1].at.buildings : S.buildings.length) - L.at.buildings)); }

  W.more = S.lines.map(L => { const k = L.meta.hs || 10, H = decodeGrid(L.height, k), H0 = H.slice(), b = s => { const t = atob(s); return Uint8Array.from(t, c => c.charCodeAt(0)).buffer; }, at = new Uint32Array(b(L.h0[0])), v = new Int16Array(b(L.h0[1])); at.forEach((o, i) => { H0[o] = v[i] / k; }); return { id: L.id, meta: L.meta, H, H0 }; }); for (const L of S.lines) delete L.height, delete L.h0;
  if (W.more.length > 1) for (const g of W.more) { const q = g.meta, a = g.own = new Uint8Array(q.nx * q.nz), c = q.cell; for (let j = 0; j < q.nz; j++) { const X = crossRow(q.poly, q.zmin + (j + 0.5) * c); for (let w = 0; w + 1 < X.length; w += 2) for (let i = Math.max(0, Math.ceil((X[w] - q.xmin) / c - 0.5)); i < q.nx && q.xmin + (i + 0.5) * c < X[w + 1]; i++) for (const [u, v] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (i + u >= 0 && i + u < q.nx && j + v >= 0 && j + v < q.nz) a[(j + v) * q.nx + i + u] = 1; } }      // which squares of ground belong to which section
  W.meta = S.meta; W.H = decodeGrid(S.height, S.meta.hs); W.H0 = decodeGrid(S.height0, S.meta.hs);
  { const T = TERMINALS.map(t => [(t[2] - 153.027) * 98782.386, -(t[1] + 27.455) * 110750]);      // the ferry terminals have their own pontoons and bridges: end the mapped walkways at the bank
    for (const r of S.roads) if (/footway|path|steps|pedestrian/.test(r.k) && r.p.some(q => T.some(t => Math.hypot(q[0] - t[0], q[1] - t[1]) < 60))) { const wet = r.p.map(q => hAt(q[0], q[1]) < 0.45 && T.some(t => Math.hypot(q[0] - t[0], q[1] - t[1]) < 75)); if (!wet.includes(true)) continue; let a = 0, b = r.p.length; while (a < b && wet[a]) a++; while (b > a && wet[b - 1]) b--; if (b - a < 2) { r.layer = -1; delete r.br; } else if (!r.br) { if (Array.isArray(r.vy) && r.vy.length === r.p.length) r.vy = r.vy.slice(a, b); if (!r.vy || Array.isArray(r.vy)) r.p = r.p.slice(a, b); } } }

  prepRoadfix(S); prepKpcliffs(S); prepBusway(S); prepMarks(S); prepBay(S); prepNorth(S); prepPeninsula(S); prepParks(S); try { prepFuel(S); } catch (e) { console.error('petrol stations not planned', e); S.fuel = []; } prepHospital(S); prepIpswich(S); prepEast(S); prepHarbour(S); prepTerminals(S); prepChurches(S); prepCBD(S); levelStory(S); prepareCrossings(S); widen(S); prepareStreets(S, st); prepIslands(S); planFronts(S); prepSeaside(S); lowerWater(S); groundSeaside(S); prepTip(S); prepArts(S); prepSouth(S); planRoadTunnels(S); try { prepSchools(S); } catch (e) { console.error('schools not planned', e); }
  for (const L of S.lines) if (L.dh) { const g = W.more.find(q => q.id === L.id), b = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer; for (const [k, i] of [['H', 0], ['H0', 2]]) if (L.dh[i]) { const at = new Uint32Array(b(L.dh[i])), y = new Int16Array(b(L.dh[i + 1])); at.forEach((o, j) => { g[k][o] = y[j] / 100; }); } delete L.dh; }      // where a street or a pond in a pack has changed the ground
  const terrain = buildTerrain(scene, S);      // the ground of the lines outside the city: farground.js
  buildWater(scene, S);
  buildRoads(scene, S); squareMaker(sc => buildRoads(sc, S));
  const b = buildBuildings(scene, S); squareMaker(sc => buildBuildings(sc, S));
  return { S, terrain, buildings: b };
}
