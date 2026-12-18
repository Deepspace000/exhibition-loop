// Street life: name signs on buildings, road vehicles, pedestrians and waiting passengers.
import { railClear, clearRuns } from './railclear.js';
import { streetGrid } from './nearby.js';
import { buildStepAside } from './stepaside.js';
import * as THREE from 'three';
import { pick, settle, KEEP } from './device.js';
import { buildBuses, BUS } from './buses.js';
import { fleet, fleetMaterial, modelForRoad, paintOf } from './vehicles.js';
import { Folk, makeLook } from './people.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { W, buildingsNear, deckAt, hAt, deckLine, roadLine, rng, resample, roadLift, kerbOf, KERB } from './world.js';

// ---------------------------------------------------------------- signs (real names, original lettering)
const SIGN_STYLES = [
  ['#12355b', '#ffffff', 'bold {s}px Arial'], ['#ffffff', '#b3261e', 'bold {s}px Georgia'], ['#1d1d1d', '#f2c200', 'bold {s}px Impact'], ['#0f6b4f', '#f4f1e6', 'italic bold {s}px Georgia'],
  ['#b3261e', '#ffffff', 'bold {s}px Verdana'], ['#f4f1e6', '#1d1d1d', 'bold {s}px "Trebuchet MS"'], ['#5b2a86', '#ffffff', 'bold {s}px Arial'], ['#e8641b', '#ffffff', 'italic bold {s}px Arial'],
  ['#0b7285', '#ffffff', 'bold {s}px "Trebuchet MS"'], ['#2b2b2b', '#ffffff', '{s}px Georgia'], ['#f2c200', '#1d1d1d', 'bold {s}px Arial'], ['#ffffff', '#12355b', 'bold {s}px Verdana'],
];
export const signMats = [];
export function buildSigns(scene, S, railPts) {
  const items = [], r = rng(4242);
  const RX = new Map(), BX = new Map(), put = (m, x, z, c, v) => { const k = Math.floor(x / c) * 100003 + Math.floor(z / c), l = m.get(k); if (l) l.push(v); else m.set(k, [v]); }; for (const p of railPts) put(RX, p[0], p[1], 300, p); S.buildings.forEach((b, i) => put(BX, b.p[0][0], b.p[0][1], 90, i));
  const nearestRail = (x, z) => { let b = null, bd = 1e18; const ci = Math.floor(x / 300), cj = Math.floor(z / 300);      // ring after ring of 300 m squares, until nothing nearer can follow
    for (let n = 0; n < 400 && (n - 1) * (n - 1) * 90000 <= bd; n++) for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j += Math.abs(i) === n || !n ? 1 : 2 * n) { const l = RX.get((ci + i) * 100003 + cj + j); if (l) for (const p of l) { const d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < bd) { bd = d; b = p; } } } return b; };
  const seen = new Set();
  S.buildings.forEach(b => {
    if (!b.n || b.ch || b.p.length < 3 || seen.has(b.n) || /^Building \d+$/.test(b.n)) return; seen.add(b.n);
    let cx = 0, cz = 0; b.p.forEach(q => { cx += q[0]; cz += q[1]; }); cx /= b.p.length; cz /= b.p.length;
    const rp = nearestRail(cx, cz); let best = null;
    for (let i = 0; i < b.p.length; i++) {
      const a = b.p[i], q = b.p[(i + 1) % b.p.length], L = Math.hypot(q[0] - a[0], q[1] - a[1]); if (L < 3) continue;
      const mx = (a[0] + q[0]) / 2, mz = (a[1] + q[1]) / 2; let nx = (q[1] - a[1]) / L, nz = -(q[0] - a[0]) / L; if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
      const facing = ((rp[0] - mx) * nx + (rp[1] - mz) * nz) / (Math.hypot(rp[0] - mx, rp[1] - mz) || 1), score = L * (1.2 + facing);
      if (!best || score > best.score) best = { score, mx, mz, nx, nz, L };
    }
    if (!best) return;
    const tall = b.h > 30, w = Math.min(best.L * 0.8, tall ? 14 : 8, 1.2 + b.n.length * (tall ? 0.75 : 0.45));
    items.push({ text: b.n, x: best.mx + best.nx * 0.2, z: best.mz + best.nz * 0.2, nx: best.nx, nz: best.nz, w, h: w / 5, y: hAt(cx, cz) + (tall ? b.h - 2.2 - w / 10 : Math.min(b.h - 0.9, b.front ? 5.1 : 4.2)) });
  });
  // shop and venue names: hang the sign on the nearest wall
  for (const poi of S.pois) {
    if (seen.has(poi.n) || S.frontNames?.has(poi.n)) continue; seen.add(poi.n);
    let best = null; const near = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = BX.get((Math.floor(poi.x / 90) + i) * 100003 + Math.floor(poi.z / 90) + j); if (l) near.push(...l); } near.sort((a, b) => a - b);
    for (const bi of near) { const b = S.buildings[bi];
      const q0 = b.p[0]; if (Math.abs(q0[0] - poi.x) > 90 || Math.abs(q0[1] - poi.z) > 90) continue;
      for (let i = 0; i < b.p.length; i++) {
        const a = b.p[i], q = b.p[(i + 1) % b.p.length], dx = q[0] - a[0], dz = q[1] - a[1], L2 = dx * dx + dz * dz; if (L2 < 9) continue;
        const t = Math.min(0.85, Math.max(0.15, ((poi.x - a[0]) * dx + (poi.z - a[1]) * dz) / L2)), px = a[0] + dx * t, pz = a[1] + dz * t, d = Math.hypot(px - poi.x, pz - poi.z);
        if (d < 22 && (!best || d < best.d)) { const L = Math.sqrt(L2); let nx = dz / L, nz = -dx / L; if ((poi.x - px) * nx + (poi.z - pz) * nz < 0) { nx = -nx; nz = -nz; } best = { d, px, pz, nx, nz, L, h: b.h }; }
      }
    }
    if (!best) continue;
    const w = Math.min(best.L * 0.7, 5.5, 1 + poi.n.length * 0.32);
    items.push({ text: poi.n, x: best.px + best.nx * 0.22, z: best.pz + best.nz * 0.22, nx: best.nx, nz: best.nz, w, h: w / 5, y: hAt(best.px, best.pz) + Math.min(4.35, Math.max(2.2, best.h - 0.8)) });
  }
  // paint into atlases, 8 x 32 cells of 256 x 64
  const PER = 256, COLS = 8, ROWS = 32;
  for (let a = 0; a * PER < items.length; a++) {
    const c = document.createElement('canvas'); const fine = pick(1, 0.6, 0.4); c.width = c.height = Math.round(2048 * fine); const g = c.getContext('2d'), V = [], I = []; g.scale(c.width / 2048, c.width / 2048);
    items.slice(a * PER, (a + 1) * PER).forEach((it, k) => {
      const cx = (k % COLS) * 256, cy = Math.floor(k / COLS) * 64, st = SIGN_STYLES[(r() * SIGN_STYLES.length) | 0];
      g.fillStyle = st[0]; g.fillRect(cx, cy, 256, 64); if (r() < 0.4) { g.fillStyle = st[1]; g.fillRect(cx, cy + 56, 256, 4); }
      let s = 40; g.font = st[2].replace('{s}', s); while (g.measureText(it.text).width > 236 && s > 10) { s -= 2; g.font = st[2].replace('{s}', s); }
      g.fillStyle = st[1]; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(it.text, cx + 128, cy + 30);
      const tx = -it.nz, tz = it.nx, hw = it.w / 2, o = V.length / 8, u0 = cx / 2048, u1 = (cx + 256) / 2048, v0 = 1 - (cy + 64) / 2048, v1 = 1 - cy / 2048;
      const pt = (sx, sy, u, v) => V.push(it.x + tx * sx * hw, it.y + sy * it.h / 2, it.z + tz * sx * hw, it.nx, 0, it.nz, u, v);
      pt(-1, -1, u1, v0); pt(1, -1, u0, v0); pt(1, 1, u0, v1); pt(-1, 1, u1, v1); I.push(o, o + 2, o + 1, o, o + 3, o + 2);
    });
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; settle(tex);
    const ib = new THREE.InterleavedBuffer(new Float32Array(V), 8), geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0)); geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(ib, 3, 3)); geo.setAttribute('uv', new THREE.InterleavedBufferAttribute(ib, 2, 6)); geo.setIndex(I);
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.6 });
    const mesh = new THREE.Mesh(geo, mat); mesh.name = 'buildings-signs'; scene.add(mesh); signMats.push(mat);
  }
  return items.length;
}

// ---------------------------------------------------------------- vehicles
const strip = g => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; };
const box = (cx, cy, cz, sx, sy, sz) => { const g = new THREE.BoxGeometry(sx, sy, sz); g.translate(cx, cy, cz); return strip(g); };
function prof(pts, width) {   // side profile [[z, y], ...] (front = +z), extruded across the width
  const sh = new THREE.Shape(); pts.forEach((q, i) => i ? sh.lineTo(-q[0], q[1]) : sh.moveTo(-q[0], q[1]));
  const g = new THREE.ExtrudeGeometry(sh, { depth: width, bevelEnabled: false }); g.rotateY(Math.PI / 2); g.translate(-width / 2, 0, 0); return strip(g);
}
function wheelSet(zs, w, rad) {
  const out = []; for (const z of zs) for (const s of [-1, 1]) { const g = new THREE.CylinderGeometry(rad, rad, 0.24, 10); g.rotateZ(Math.PI / 2); g.translate(s * w / 2, rad, z); out.push(strip(g)); } return out;
}
export const VT = {
  car: { len: 4.4, w: 1.78,
    paint: () => [prof([[2.2, 0.32], [2.2, 0.72], [1.5, 0.9], [0.85, 0.97], [-1.5, 1.0], [-2.2, 0.95], [-2.2, 0.32]], 1.78), box(0, 1.43, -0.42, 1.36, 0.06, 1.5)],
    dark: () => [prof([[0.85, 0.95], [0.3, 1.41], [-1.12, 1.41], [-1.72, 0.97]], 1.6), ...wheelSet([1.38, -1.35], 1.62, 0.32)],
    cols: [0xf2f2f2, 0xd9dadb, 0x1c1c1e, 0x8a8d91, 0x2f5f9e, 0xa8261f, 0x4b4f55, 0xf2f2f2, 0x7c8a6e, 0xc9b28a, 0x23344f] },
  uber: { len: 4.4, w: 1.78,      // a ride-share car: a plain sedan with "Uber" on the front doors and a small light at the top of the windscreen
    paint: () => [prof([[2.2, 0.32], [2.2, 0.72], [1.5, 0.9], [0.85, 0.97], [-1.5, 1.0], [-2.2, 0.95], [-2.2, 0.32]], 1.78), box(0, 1.43, -0.42, 1.36, 0.06, 1.5)],
    dark: () => [prof([[0.85, 0.95], [0.3, 1.41], [-1.12, 1.41], [-1.72, 0.97]], 1.6), ...wheelSet([1.38, -1.35], 1.62, 0.32)],
    cols: [0xf2f2f2, 0xf2f2f2, 0xf2f2f2, 0x1c1c1e, 0x1c1c1e, 0xd9dadb, 0x8a8d91, 0x4b4f55], extra: true },
  suv: { len: 4.7, w: 1.88,
    paint: () => [prof([[2.35, 0.4], [2.35, 0.95], [1.5, 1.1], [0.95, 1.14], [-2.3, 1.16], [-2.35, 0.4]], 1.88), box(0, 1.73, -0.62, 1.5, 0.07, 2.5)],
    dark: () => [prof([[0.95, 1.12], [0.5, 1.7], [-2.05, 1.7], [-2.28, 1.14]], 1.72), ...wheelSet([1.5, -1.45], 1.72, 0.37)],
    cols: [0xf2f2f2, 0x1c1c1e, 0x8a8d91, 0x4b4f55, 0x2f4f6e, 0x7a1f1c, 0xd9dadb] },
  ute: { len: 5.3, w: 1.86,
    paint: () => [prof([[2.65, 0.42], [2.65, 0.98], [1.75, 1.12], [1.2, 1.15], [-2.65, 1.15], [-2.65, 0.42]], 1.86), box(0, 1.76, 0.25, 1.5, 0.07, 1.35)],
    dark: () => [prof([[1.2, 1.13], [0.8, 1.73], [-0.45, 1.73], [-0.5, 1.15]], 1.7), box(0, 1.17, -1.55, 1.56, 0.04, 2.0), ...wheelSet([1.7, -1.6], 1.7, 0.39)],
    cols: [0xf2f2f2, 0xf2f2f2, 0x3a3d42, 0xb8bcc0, 0x24457a, 0x8a1f1c] },
  van: { len: 5.4, w: 1.95,
    paint: () => [prof([[2.7, 0.4], [2.7, 1.05], [2.2, 1.35], [1.7, 2.2], [-2.7, 2.25], [-2.7, 0.4]], 1.95)],
    dark: () => [prof([[2.22, 1.36], [1.74, 2.12], [0.9, 2.12], [0.9, 1.36]], 1.97), ...wheelSet([1.75, -1.7], 1.8, 0.37)],
    cols: [0xf4f4f2, 0xf4f4f2, 0xf4f4f2, 0xd9dadb, 0x2c5d9a, 0xf2c200] },
  truck: { len: 9.4, w: 2.45,
    paint: () => [box(0, 2.3, -1.2, 2.45, 2.7, 6.8), prof([[4.7, 0.6], [4.7, 1.5], [4.5, 2.6], [2.6, 2.6], [2.6, 0.6]], 2.35)],
    dark: () => [prof([[4.72, 1.55], [4.54, 2.42], [3.3, 2.42], [3.3, 1.55]], 2.37), box(0, 0.72, -0.6, 2.2, 0.36, 8.0), ...wheelSet([3.55, -2.2, -3.4], 2.2, 0.5)],
    cols: [0xf4f4f2, 0xe9e6dc, 0x2c5d9a, 0xbb2a22, 0xf2c200, 0x2f7d4f] },
  bus: { len: 12.4, w: 2.5,
    paint: () => [prof([[6.2, 0.4], [6.2, 2.5], [5.9, 3.0], [-6.1, 3.0], [-6.2, 2.7], [-6.2, 0.4]], 2.5), box(0, 3.12, -2.2, 1.8, 0.24, 3.4)],
    dark: () => [prof([[6.22, 1.25], [6.22, 2.45], [5.98, 2.72], [-5.6, 2.72], [-5.6, 1.5], [4.6, 1.5], [4.6, 1.25]], 2.52), ...wheelSet([3.9, -3.3], 2.3, 0.5)],
    cols: [0xf4f4f2, 0xe8eef4, 0x2a6fb4, 0xf4f4f2, 0xf0c419] },
  bike: { len: 2.1, w: 0.8,      // a motorbike and its rider, as a far-away shape
    paint: () => [box(0, 0.72, 0.1, 0.32, 0.38, 1.15)],
    dark: () => [box(0, 1.25, -0.2, 0.44, 0.72, 0.42), ...wheelSet([0.74, -0.73], 0, 0.31)],
    cols: [0xc8201c, 0x121315, 0x24509a] },
};
let uberMats = null;
export function uberExtras(md = null) {      // the door stickers and the windscreen light of a ride-share car: [[shape, material], ...]
  if (!uberMats) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 96); g.fillStyle = '#fff'; g.font = '600 72px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Uber', 128, 52);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    uberMats = [new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 }), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 1.9, 1.75), toneMapped: false })];
  }
  let sx = 0.895, sy = 0.63, sz = 0, ly = 1.35, lz = 0.47;
  if (md) {      // on a model: find the side of the front door and the top of the windscreen from its shape
    const p = md.geo.attributes.position, k = md.geo.attributes.aS; sx = 0; sz = 0.25; let top = 0;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), paint = Math.abs(k.getW(i) - 0.25) < 0.05; if (paint && Math.abs(z) < 1.3 && y > 0.4 && y < 0.9) sx = Math.max(sx, Math.abs(x)); if (!paint && k.getX(i) < 0.12 && z > 0.2 && y > top) { top = y; lz = z; } }
    sx += 0.004; sy = 0.66; ly = top - 0.1; lz += 0.15;
  }
  const side = s => { const g = new THREE.BoxGeometry(0.02, 0.3, 0.85).toNonIndexed(); g.translate(s * sx, sy, sz); return g; };
  return [[mergeGeometries([side(-1), side(1)]), uberMats[0]], [box(0, ly, lz, 0.5, 0.09, 0.06), uberMats[1]]];
}
const UBER = { city: [0, 0, 0], air: [0, 0, 0] };      // [x, z, radius] of the two places ride-share cars keep to; set by the caller
export const uberPlaces = (city, air) => { UBER.city = city; UBER.air = air; };
export const lifeMats = { head: new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false }), tail: new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false }) };

export const FULL_STREETS = 2755043;      // all streets of the map of version 0.39.1, in metres times their importance: 4600 vehicles belong to so many
export function buildTraffic(scene, S, count = 900, rs = null, cx = null) {
  const r = rng(77), CLS = { motorway: 27.8, motorway_link: 17, trunk: 16, trunk_link: 12, primary: 14, primary_link: 11, secondary: 13, secondary_link: 11, tertiary: 12, tertiary_link: 10, residential: 9, unclassified: 9, living_street: 5, busway: 14 };
  const roads = [], joins = new Map(), key = q => Math.round(q[0] * 2) * 100003 + Math.round(q[1] * 2);
  // what traffic needs to know of a street; o: kind, width, one way, loop, tunnel, access road to a level crossing, lanes. D = metres along it at every point
  const street = (o, pts, D) => {
    const n = pts.length, k = o.k, v = CLS[k] || 8, L = D[n - 1], R = { pts, D, L, v: o.loop ? Math.min(v, 7) : v, w: o.w, k, ow: o.ow || o.loop, loop: o.loop, ln: o.ln, x: [], sg: [], st: [], id: -1, ri: -1, wgt: L * (k === 'residential' || k === 'unclassified' ? 0.22 : k === 'busway' ? 0.35 : k.startsWith('motorway') ? 5.2 : k === 'trunk' ? 3 : k === 'primary' ? 2.2 : k === 'secondary' ? 1.6 : 1.1) * (o.tn ? 0.25 : 1) };
    R.rank = /^(motorway|trunk|primary)/.test(k) ? 3.2 : k.startsWith('secondary') ? 2.2 : k.startsWith('tertiary') ? 1.5 : 0.35;
    { const m = pts[n >> 1]; if (Math.hypot(m[0] + 50, m[1] - 1350) < 900 && R.rank > 1) R.wgt *= 1.8; }        // busier streets in the city centre
    R.ns = Math.max(2, Math.ceil(L / 3) + 1); R.hs = L / (R.ns - 1); R.e = Math.max(1.2, R.w / 2 - 0.25);
    if (o.acc) { R.rank = o.acc > 1 ? 1.3 : 0.8; R.wgt = L * (o.acc > 1 ? 1.5 : 0.5); }        // access roads that lead to a level crossing
    R.pk = /residential|service|living/.test(k); R.bw = k === 'busway'; return R;
  };
  const join = (R, k, d, end, side) => { let a = joins.get(k); if (!a) joins.set(k, a = []); a.push({ R, d, end }); if (side) R.x.push({ d, k }); };
  let ri = -1;
  for (const rd of S.roads) {
    ri++; const acc = S.accessRoads?.get(ri) || 0, v = CLS[rd.k] || (acc ? 8 : 0); if (!v || rd.layer < 0 && !rd.tn) continue;
    const pts = resample(rd.p, 5), n = pts.length; if (n < 3) continue;        // the same points as the drawn road
    const D = [0]; for (let i = 1; i < n; i++) D.push(D[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const Y = roadLine(rd, ri, pts).map(y => y + 0.02);
    const loop = Math.hypot(rd.p[0][0] - rd.p[rd.p.length - 1][0], rd.p[0][1] - rd.p[rd.p.length - 1][1]) < 0.5;
    const R = street({ k: rd.k, w: rd.w, ow: rd.ow, loop, tn: rd.tn, acc, ln: rd.ln }, pts, D); R.Y = Y; R.id = roads.length; R.ri = ri;
    // height of the drawn road every 3 m along and at five places across
    const NS = R.ns, hs = R.hs, E = R.e, raw = new Float32Array(NS * 5); R.h = new Float32Array(NS * 5);
    for (let s = 0, i = 0; s < NS; s++) { const at = s * hs; while (i < n - 2 && D[i + 1] < at) i++; const a = pts[i], b = pts[i + 1], l = D[i + 1] - D[i] || 1, f = Math.min(1, (at - D[i]) / l), nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l, x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f, y = Y[i] + (Y[i + 1] - Y[i]) * f; for (let c = 0; c < 5; c++) { const o = (c / 2 - 1) * E, h = deckAt(x + nx * o, z + nz * o, y); raw[s * 5 + c] = h === null ? y : h + 0.02; } }
    for (let s = 0; s < NS; s++) for (let c = 0; c < 5; c++) { const m = raw[s * 5 + c]; R.h[s * 5 + c] = s && s < NS - 1 ? m * 0.5 + (raw[s * 5 - 5 + c] + raw[s * 5 + 5 + c]) * 0.25 : m; }
    roads.push(R);
    let d = 0; rd.p.forEach((q, i) => { if (i) d += Math.hypot(q[0] - rd.p[i - 1][0], q[1] - rd.p[i - 1][1]); const end = loop ? -1 : i === 0 ? 0 : i === rd.p.length - 1 ? 1 : -1; join(R, key(q) + (rd.tn && i && i < rd.p.length - 1 ? 't' : ''), Math.min(d, R.L), end, end < 0 && !(loop && i === rd.p.length - 1)); });
  }
  if (rs) { const byRi = new Map(roads.map(R => [R.ri, R])); for (const a of rs.approaches.concat(cx ? cx.approaches : [])) { const R = byRi.get(a.ri); if (R && !R.loop && (a.dir > 0 || !R.ow)) R.sg.push(a); } }
  {     // bus stops: on the left-hand side of the nearest road
    const cell = new Map(); for (const R of roads) { if (/residential|motorway|service/.test(R.k) || R.loop) continue; R.pts.forEach((p, i) => { const k = Math.floor(p[0] / 20) * 100003 + Math.floor(p[1] / 20); let a = cell.get(k); if (!a) cell.set(k, a = []); a.push([R, i]); }); }
    for (const q of S.roadnodes) if (q.k === 'bus_stop') { let b = null, bd = 15; const i0 = Math.floor(q.x / 20), j0 = Math.floor(q.z / 20); for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) for (const [R, k] of cell.get(i * 100003 + j) || []) { const p = R.pts[k], d = Math.hypot(p[0] - q.x, p[1] - q.z) - (R.k === 'busway' ? 1 : 0); if (d < bd) { bd = d; b = [R, k]; } }
      if (!b) continue; const [R, k] = b, a = R.pts[Math.max(0, k - 1)], c = R.pts[Math.min(R.pts.length - 1, k + 1)], dir = R.ow || (q.x - R.pts[k][0]) * (c[1] - a[1]) - (q.z - R.pts[k][1]) * (c[0] - a[0]) > 0 ? 1 : -1, d = Math.max(14, Math.min(R.L - 14, R.D[k])); if (R.L > 40 && !R.st.some(s => s.dir === dir && Math.abs(s.d - d) < 25)) R.st.push({ d, dir, n: q.n }); }
  }
  // ---- the streets in use: those of the city, and one group for every suburb pack that is loaded (packlife.js). Cars are spread over the groups by the length and the importance of their streets.
  const CBD = /Victoria Bridge|Adelaide Street|North Quay|Melbourne Street|Roma Street/, fits = (v, R) => v.type === 'bus' ? !R.pk && !(R.bw && v.bus === 'glider') : !R.bw && !(v.type === 'truck' && R.pk), groups = [];
  const group = (k, L) => { let t = 0; const G = { k, roads: L, upTo: Float64Array.from(L, R => t += R.wgt), bus: L.filter(R => !R.pk && !/motorway/.test(R.k) && !R.loop && R.L > 30) }; G.tot = t; G.metro = G.bus.filter(R => R.k === 'busway' || R.ri >= 0 && CBD.test(S.roads[R.ri].n || '')); for (const R of G.metro) R.metro = true; groups.push(G); return G; };
  const G0 = group('', roads);
  const pickRoad = G => { if (!G) { let t = 0; for (const q of groups) t += q.tot; t *= r(); for (G of groups) if ((t -= G.tot) <= 0) break; } const t = r() * G.tot; let a = 0, b = G.roads.length - 1; while (a < b) { const m = (a + b) >> 1; if (G.upTo[m] < t) a = m + 1; else b = m; } return G.roads[a]; };      // found by halving, so a longer list of roads costs nothing
  const pickBus = (w, G) => { if (G) return G[w][(r() * G[w].length) | 0]; let n = 0; for (const q of groups) n += q[w].length; let i = (r() * n) | 0; for (const q of groups) { if (i < q[w].length) return q[w][i]; i -= q[w].length; } };
  const inCity = R => { const p = R.pts[R.pts.length >> 1]; return Math.hypot(p[0] - UBER.city[0], p[1] - UBER.city[1]) < UBER.city[2]; }, atAir = R => { const p = R.pts[R.pts.length >> 1]; return Math.hypot(p[0] - UBER.air[0], p[1] - UBER.air[1]) < UBER.air[2]; };
  const okU = R => !R.bw && !/motorway/.test(R.k) && R.L > 20, cityRoads = roads.filter(R => okU(R) && inCity(R)), airRoads = roads.filter(R => okU(R) && atAir(R));
  const pickFor = (v, G) => {      // a street for this vehicle, in the whole town or in one group
    if (v.type === 'uber' && !G) { const u = r(), A = u < 0.45 ? cityRoads : u < 0.75 ? airRoads : null; if (A?.length) for (let t = 0; t < 40; t++) { const R = A[(r() * A.length) | 0]; if (r() < R.L / 150) return R; } }
    if (v.type !== 'bus') { for (let t = 0; t < 40; t++) { const R = pickRoad(G); if (fits(v, R)) return R; } return pickRoad(G); }
    const w = v.bus === 'metro' ? 'metro' : 'bus'; let R = null; for (let t = 0; t < 60; t++) { R = pickBus(w, G); if (!R) return null; if (fits(v, R) && r() < R.L * (R.k === 'busway' ? R.ri === 783 ? 4 : 1.4 : R.rank) / 260) return R; } return R; };
  const lane = (R, dir, was) => {       // the middle of one of the painted lanes, measured left from the middle of the road
    const n = R.ln || [0, 0, 0], T = n[0] + n[1] + n[2]; if (!T || R.loop) return R.ow ? 0 : Math.min(R.w / 4, 3.4);
    const k = R.ow || dir > 0 ? n[0] : n[1], lw = R.w / T; if (!k) return Math.min(R.w / 4, 3.4); let j = (r() * k) | 0; if (was !== undefined && r() < 0.75) j = Math.min(k - 1, Math.max(0, Math.round((R.w / 2 - was) / lw - 0.5))); return R.w / 2 - lw * (j + 0.5); };
  const types = ['car', 'car', 'car', 'car', 'suv', 'suv', 'suv', 'ute', 'ute', 'van', 'truck', 'uber'], veh = [], per = {}, c0 = new THREE.Color();
  const DYN = { car: 2.2, uber: 2.2, suv: 2.0, ute: 1.9, van: 1.8, truck: 1.2, bus: 1.3, bike: 2.6 };
  const onRoad = roads.map(() => []);      // vehicles by road, rebuilt each step
  const clear = (v) => { for (const o of onRoad[v.rd.id]) if (o !== v && o.rd === v.rd && o.dir === v.dir && Math.abs(o.d - v.d) < 14 + (o.tail || 0) + (v.tail || 0) && Math.abs(o.lane - v.lane) < 2.4) return false; return true; };
  const nBus = G0.metro.length ? Math.round(count * 0.075) : 0, PER = 1 / FULL_STREETS, full = bus => { let t = 0; for (const G of groups) t += G.tot; const n = bus ? nBus : count - nBus; return Math.min(n, Math.round(n * t * PER)); }, all = [], spare = [], spareB = [], KINDS = ['metro', 'std', 'glider', 'std', 'bendy', 'std', 'std', 'maroon', 'metro', 'std', 'std', 'bendy'];
  for (let i = 0; i < count; i++) {      // all vehicles are made now; those that the streets in use have no room for wait in spare and spareB until a suburb is loaded
    let v;
    for (let tries = 0; tries < 30; tries++) {
      const kind = i < nBus ? KINDS[i % KINDS.length] : null, md = kind || !fleet.ok ? null : modelForRoad(r()), type = kind ? 'bus' : md ? md.type : types[(r() * types.length) | 0], w = { type, bus: kind, md }, rd = pickFor(w);
      v = { ...w, tail: kind ? BUS[kind].tail : md ? Math.max(0, md.len - 12.5) : 0, rd, type, d: r() * rd.L, dir: rd.ow ? 1 : (r() < 0.5 ? 1 : -1), f: 0.82 + r() * 0.3, lane: 0 }; v.lane = lane(rd, v.dir); if (clear(v)) break;
    }
    v.k = (per[v.type] = (per[v.type] || 0) + 1) - 1; v.len = v.bus ? BUS[v.bus].L : v.md ? v.md.len : VT[v.type].len; v.wd = v.md ? v.md.w : VT[v.type].w; v.fs = v.md ? v.md.len / VT[v.type].len : 1;
    if (!v.bus) { c0.setHex(v.md ? paintOf(v.md, r()) : VT[v.type].cols[(r() * VT[v.type].cols.length) | 0]); v.cr = c0.r; v.cg = c0.g; v.cb = c0.b; }      // every vehicle has its own paint colour
    v.a = DYN[v.type]; v.s = v.rd.v * v.f * 0.7; v.stopT = 0; v.commit = v.nx = v.cv = v.bx = null; v.sc = v.d; v.x = v.z = v.tx = v.tz = 0;
    all.push(v); if ((v.bus ? i : i - nBus) < full(!!v.bus)) { veh.push(v); onRoad[v.rd.id].push(v); } else (v.bus ? spareB : spare).push(v);
  }
  const meshes = {}, c = new THREE.Color();
  for (const t of Object.keys(VT)) {
    const n = per[t] || 0; if (!n || t === 'bus') continue; const T = VT[t], L = T.len / 2, hw = T.w / 2 - 0.3, hy = t === 'truck' ? 1.0 : t === 'bus' ? 0.75 : t === 'car' || t === 'uber' ? 0.66 : 0.82;
    const paint = new THREE.InstancedMesh(mergeGeometries(T.paint()), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.28, metalness: 0.4, clearcoat: 0.9, clearcoatRoughness: 0.12 }), n);
    const dark = new THREE.InstancedMesh(mergeGeometries(T.dark()), new THREE.MeshStandardMaterial({ color: 0x101214, roughness: 0.2, metalness: 0.6 }), n);
    const head = new THREE.InstancedMesh(mergeGeometries([box(-hw, hy, L, 0.34, 0.16, 0.05), box(hw, hy, L, 0.34, 0.16, 0.05)]), lifeMats.head, n);
    const tail = new THREE.InstancedMesh(mergeGeometries([box(-hw, hy + 0.12, -L, 0.3, 0.14, 0.05), box(hw, hy + 0.12, -L, 0.3, 0.14, 0.05)]), lifeMats.tail, n);
    paint.setColorAt(0, c);
    dark.instanceMatrix = head.instanceMatrix = tail.instanceMatrix = paint.instanceMatrix; for (const b of [paint.instanceMatrix, paint.instanceColor]) b.setUsage(THREE.DynamicDrawUsage);      // the four parts of a car share one list of places
    paint.castShadow = true; for (const m of [paint, dark, head, tail]) { m.userData.cuttable = true; m.frustumCulled = false; scene.add(m); }
    const more = T.extra && !fleet.ok ? uberExtras().map(([g, m]) => { const x = new THREE.InstancedMesh(g, m, n); x.instanceMatrix = paint.instanceMatrix; x.userData.cuttable = true; x.frustumCulled = false; x.name = 'uber-marks'; scene.add(x); return x; }) : [];
    meshes[t] = { parts: [paint, dark, head, tail, ...more], m: paint.instanceMatrix, c: paint.instanceColor, n: 0 };
  }
  // the detailed models, one mesh for each design; a vehicle near the eye is drawn as its model, a far one as the simple shape above
  const ND2 = fleet.ok ? pick(900, 380, 240) ** 2 : 0;
  if (fleet.ok) { const mat = fleetMaterial(0), perM = {}; for (const v of all) if (v.md) perM[v.md.name] = (perM[v.md.name] || 0) + 1;
    for (const name in perM) { const md = fleet.models[name], n = perM[name], body = new THREE.InstancedMesh(md.geo, mat, n); body.setColorAt(0, c); for (const b of [body.instanceMatrix, body.instanceColor]) b.setUsage(THREE.DynamicDrawUsage); body.castShadow = true; body.name = 'traffic-' + name;
      const more = md.type === 'uber' ? uberExtras(md).map(([g, m]) => { const x = new THREE.InstancedMesh(g, m, n); x.instanceMatrix = body.instanceMatrix; x.name = 'uber-marks'; return x; }) : [];
      for (const m of [body, ...more]) { m.userData.cuttable = true; m.frustumCulled = false; scene.add(m); }
      meshes['m:' + name] = { parts: [body, ...more], m: body.instanceMatrix, c: body.instanceColor, n: 0 }; } }
  for (const v of all) if (!v.bus) { v.G0 = meshes[v.type]; v.G1 = v.md ? meshes['m:' + v.md.name] : null; }
  const buses = nBus ? buildBuses(scene, all.filter(v => v.bus), lifeMats) : null; let frame = 0;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), One = new THREE.Vector3(1, 1, 1), F = new THREE.Vector3(), Zp = new THREE.Vector3(0, 0, 1);
  const room = (v, o) => {   // is there space to join road o.R at o.d (no vehicle within a car length, either way)?
    const dir = o.end === 0 ? 1 : o.end === 1 ? -1 : 0;
    for (const q of onRoad[o.R.id]) if (q !== v && q.rd === o.R && Math.abs(q.d - o.d) < (q.len + v.len) / 2 + 1.0 + (q.tail || 0) + (v.tail || 0) * 0.5 && (dir === 0 || q.dir === dir || o.R.ow)) return false;
    return true;
  };
  const choose = L => { let t = 0; for (const o of L) t += o.R.rank; t *= r(); for (const o of L) { t -= o.R.rank; if (t <= 0) return o; } return L[0]; };       // drivers mostly stay on the main roads
  // ---- corners. The next street is chosen up to 40 m ahead (v.nx); the driver slows down for it, and the way round the corner is a curve (v.cv) from the old lane into the new one.
  const LOOK = 40, fresh = v => { way(v); v.nx = v.cv = v.bx = null; v.sc = v.d; v.wait = 0; };
  const laneAt = (R, d, dir, l) => { const D = R.D; if (R.loop) d = (d % R.L + R.L) % R.L; let a = 0, b = D.length - 2; while (a < b) { const m = (a + b + 1) >> 1; if (D[m] <= d) a = m; else b = m - 1; } const p = R.pts[a], q = R.pts[a + 1], k = D[a + 1] - D[a] || 1, f = (d - D[a]) / k, tx = (q[0] - p[0]) / k * dir, tz = (q[1] - p[1]) / k * dir; return [p[0] + (q[0] - p[0]) * f + tz * l, p[1] + (q[1] - p[1]) * f - tx * l, tx, tz]; };
  const BZ = [0, 0, 0, 0], onCurve = (c, p) => {      // the place p metres along the curve; the car is slowest in the middle of it
    const t = Math.min(1, Math.max(0, p / c.L)), u = c.m * t * (2 * t * t - 3 * t + 1) + t * t * (3 - 2 * t), w = 1 - u, a = w * w * w, b = 3 * w * w * u, e = 3 * w * u * u, g = u * u * u, h = p < 0 ? p : 0;
    BZ[0] = c.x0 * (a + b) + c.x1 * (e + g) + c.tx0 * (c.k * b + h) - c.tx1 * c.k * e; BZ[1] = c.z0 * (a + b) + c.z1 * (e + g) + c.tz0 * (c.k * b + h) - c.tz1 * c.k * e;
    const A = w * w, B = 2 * w * u, G = u * u, X = c.x1 - c.x0 - c.k * (c.tx0 + c.tx1), Z = c.z1 - c.z0 - c.k * (c.tz0 + c.tz1), x = c.k * (A * c.tx0 + G * c.tx1) + B * X, z = c.k * (A * c.tz0 + G * c.tz1) + B * Z, l = Math.hypot(x, z) || 1; BZ[2] = x / l; BZ[3] = z / l; return BZ; };
  const swing = (v, a, R, d, dir, ln, b, nx) => {      // a curve that starts here, a metres before the corner, and ends b metres after it
    const o = v.cv && v.cv.p < v.cv.L ? onCurve(v.cv, v.cv.p) : laneAt(v.rd, v.d, v.dir, v.lane), lin = !!(v.cv && v.cv.p < v.cv.L + v.len), e = laneAt(R, d + dir * b, dir, ln), D = Math.hypot(e[0] - o[0], e[1] - o[1]), th = Math.acos(Math.max(-1, Math.min(1, o[2] * e[2] + o[3] * e[3]))), k = nx && nx.o.R === v.rd ? Math.max(D * 0.67, a * 0.6) : th < 0.05 ? D / 3 : D * (2 / 3) * Math.tan(th / 4) / Math.sin(th / 2), L = Math.max(0.5, a + b);
    v.cv = { x0: o[0], z0: o[1], tx0: o[2], tz0: o[3], x1: e[0], z1: e[1], tx1: e[2], tz1: e[3], k, L, a, b, p: 0, m: Math.min(2.6, Math.max(0.4, L / Math.max(0.1, 3 * k))), in: !nx, lin, nx, back: !!nx && nx.o.R === v.rd, v: nx ? nx.v : 99, e: null }; };
  const plan = (v, o, d, side) => {
    let dir = o.end === 0 ? 1 : o.end === 1 ? -1 : (o.R.ow || r() < 0.5 ? 1 : -1); if (o.end < 0 && !o.R.ow && !leads(v, o.R, dir, 1)) dir = -dir; const back = o.R === v.rd, ln = lane(o.R, dir, v.lane), p = laneAt(v.rd, d, v.dir, 0), q = laneAt(o.R, o.d, dir, 0), th = Math.acos(Math.max(-1, Math.min(1, p[2] * q[2] + p[3] * q[3]))), big = v.len > 8 ? 2.5 : 0, calm = th < 0.6;
    const turnR = v.len > 8 ? 8 : 3, a = back ? turnR : calm ? Math.min(24, Math.max(8, v.s * 0.8)) : Math.min(13, Math.max(6, o.R.w / 2 + 3.2)) + big, b = back ? turnR : calm ? a : Math.min(13, Math.max(6, v.rd.w / 2 + 3.2)) + big;
    v.nx = { o, d, dir, ln, side, a, b: Math.min(b, Math.max(3, o.R.loop ? 99 : dir > 0 ? o.R.L - o.d : o.d)), v: back ? 2.4 : Math.max(2.6, Math.sqrt(5 * a / Math.max(0.02, Math.tan(Math.min(1.5, th / 2))))) };
  };
  // does a street lead on to others, this way along it? (looks two streets further). Drivers stay out of dead ends.
  const exits = (v, R, dir) => (joins.get(key(dir > 0 ? R.pts[R.pts.length - 1] : R.pts[0])) || []).filter(o => o.R !== R && !(o.R.ow && o.end === 1) && fits(v, o.R));
  const leads = (v, R, dir, n = 2) => R.loop || exits(v, R, dir).some(o => n < 1 || o.R.loop || (o.end !== 1 && leads(v, o.R, 1, n - 1)) || (o.end !== 0 && !o.R.ow && leads(v, o.R, -1, n - 1)));
  const open = (v, o) => o.R.loop || (o.end !== 1 && leads(v, o.R, 1, 1)) || (o.end !== 0 && !o.R.ow && leads(v, o.R, -1, 1));
  const way = v => { if (!v.rd.ow && !v.rd.loop && !leads(v, v.rd, v.dir) && leads(v, v.rd, -v.dir)) { v.dir = -v.dir; v.lane = lane(v.rd, v.dir); } };      // set down on a street: head for the end that leads on
  const ahead40 = v => {      // which way at the next corner?
    const R = v.rd, from = v.sc, to = v.d + v.dir * LOOK; if ((to - from) * v.dir <= 0) return; const out = !leads(v, R, v.dir); v.sc = to; const X = R.x, m = X.length;
    for (let lap = 0; lap < (R.loop ? 2 : 1); lap++) for (let i = 0; i < m; i++) { const x = X[v.dir > 0 ? i : m - 1 - i], d = x.d + lap * R.L * v.dir; if ((d - from) * v.dir <= 0 || (d - to) * v.dir > 0 || !out && r() >= (R.loop ? 0.45 : 0.3)) continue;      // a side road: maybe take it, and take it for sure when this street is a dead end
      const opts = (joins.get(x.k) || []).filter(o => o.R !== R && !(o.R.ow && o.end === 1) && !(o.R.loop && R.loop) && fits(v, o.R) && open(v, o)); if (!opts.length) continue; const o = choose(opts); if (!out && r() > o.R.rank / R.rank) continue; plan(v, o, d, true); v.sc = d; return; }
    if (R.loop || (v.dir > 0 ? to < R.L : to > 0)) return;
    const at = v.dir > 0 ? R.L : 0, all = exits(v, R, v.dir), good = all.filter(o => open(v, o)), opts = good.length ? good : all;      // the end of the street: carry on along one that joins here
    if (v.bus === 'metro') { const b = opts.filter(o => o.R.metro); if (b.length) { opts.length = 0; opts.push(...b); } }
    if (opts.length) { const fr = opts.filter(o => room(v, o)); plan(v, choose(fr.length ? fr : opts), at, false); } else if (v === mine && !R.ow) plan(v, { R, d: at, end: v.dir > 0 ? 1 : 0 }, at, false); else v.nx = { dead: true, d: at - v.dir * Math.min(R.L / 2, 3 + v.len / 2) };      // a dead end: park there
  };
  const enter = (v, q, over) => { v.rd = q.o.R; onRoad[q.o.R.id].push(v); v.dir = q.dir; v.d = Math.min(q.o.R.L, Math.max(0, q.o.d + q.dir * over)); v.lane = q.ln; v.commit = null; v.nx = null; v.sc = q.o.d; v.wait = 0; if (v.cv) v.cv.in = true; };
  // ---- car following (IDM) with signals acting as a stopped vehicle at the stop line
  const keys = new Float64Array(all.length), grp = new Int32Array(all.length); let n = veh.length, ord = Array.from({ length: n }, (_, i) => i), target = n;
  // the number of vehicles follows the time of day: they come and go away from the camera
  let lev = 1, levB = 1; const recount = () => { n = veh.length; ord = Array.from({ length: n }, (_, i) => i); };
  function setLevel(f, cam, jump, fb = f) {
    near = cam; lev = f; levB = Math.min(1, fb); const A = fill(veh, spare, false, Math.round(full(false) * f), cam, jump), B = fill(veh, spareB, true, Math.round(full(true) * levB), cam, jump); if (A || B) recount();
  }
  // sets a waiting vehicle down on some street (of one group), not within 350 m of cam
  function put(v, G, cam) {
    for (let t = 0; t < 12; t++) { const rd = pickFor(v, G); if (!rd) return false; v.rd = rd; v.d = r() * rd.L; v.dir = rd.ow ? 1 : r() < 0.5 ? 1 : -1; v.lane = lane(rd, v.dir); if (cam) { const p = rd.pts[Math.min(rd.pts.length - 1, Math.floor(v.d / 5))]; if (Math.hypot(p[0] - cam.x, p[1] - cam.z) < 350) continue; } if (!clear(v)) continue;
      v.s = rd.v * v.f * (rd.k === 'motorway' ? 0.97 : 0.6); v.stopT = 0; v.wait = 0; v.commit = v.due = v.past = null; v.dwell = 0; v.y = undefined; v.i = 0; fresh(v); onRoad[rd.id].push(v); return true; } return false;
  }
  // ---- the streets of a suburb pack come and go with their share of the cars
  const ids = [];
  function add(k, L) {
    const R0 = L.map(o => { const R = street(o, o.pts, o.D); R.h = o.h; R.sg = R.loop ? [] : o.sg.filter(a => a.dir > 0 || !R.ow); R.st = o.st; R.id = ids.length ? ids.pop() : onRoad.length; onRoad[R.id] = []; R.keys = [];
      const last = o.ends.length - 1; o.ends.forEach((i, j) => { const end = o.loop ? -1 : j === 0 ? 0 : j === last ? 1 : -1, q = key(o.pts[i]) + (o.tn && j && j < last ? 't' : ''); R.keys.push(q); join(R, q, o.D[i], end, end < 0 && !(o.loop && j === last)); }); return R; });
    const G = group(k, R0); for (const [sp, bus, f] of [[spare, false, lev], [spareB, true, levB]]) { let q = Math.min(sp.length, Math.round((bus ? nBus : count - nBus) * G.tot * PER * f + r() * 0.8 - 0.4)); while (q-- > 0) { const v = sp.splice((r() * sp.length) | 0, 1)[0]; if (put(v, G, null)) veh.push(v); else sp.push(v); } }
    recount(); return G;
  }
  function drop(k) {
    const j = groups.findIndex(G => G.k === k); if (j < 1) return; const G = groups.splice(j, 1)[0], gone = new Set(G.roads);
    for (const R of G.roads) { for (const q of R.keys) { const a = joins.get(q)?.filter(o => o.R !== R); if (a?.length) joins.set(q, a); else joins.delete(q); } onRoad[R.id] = []; ids.push(R.id); }
    for (const v of veh) if (v.nx?.o && gone.has(v.nx.o.R)) { if (v.cv?.nx === v.nx) v.cv = null; v.nx = null; v.sc = v.d; } let m = 0; for (const v of veh) if (!gone.has(v.rd)) veh[m++] = v; else if (v === mine) { respawn(v); veh[m++] = v; } else (v.bus ? spareB : spare).push(v); veh.length = m; recount();
  }
  function fill(veh, spare, bus, target, cam, jump) {
    let have = 0; for (const v of veh) if (!!v.bus === bus) have++; let left = jump ? 1e9 : 4, changed = false;
    while (have > target && left-- > 0) { let i = -1; for (let t = 0; t < (jump ? 400 : 40); t++) { const j = (r() * veh.length) | 0; if (!!veh[j].bus !== bus || veh[j] === mine) continue; if (jump || !cam || Math.hypot(veh[j].x - cam.x, veh[j].z - cam.z) > 350) { i = j; break; } } if (i < 0) break; const v = veh[i]; veh[i] = veh[veh.length - 1]; veh.pop(); have--; spare.push(v); changed = true; }
    while (have < target && spare.length && left-- > 0) { const v = spare.splice((r() * spare.length) | 0, 1)[0]; if (!put(v, null, jump ? null : cam)) { spare.push(v); continue; } veh.push(v); have++; changed = true; }
    return changed;
  }
  // the vehicle somebody sits in: the nearest one of that kind (other than the last one), or one that was waiting to come onto the road
  let mine = null; const isKind = (v, id) => id.startsWith('bus:') ? v.bus === id.slice(4) : v.md?.name === id;
  let outside = false;      // the vehicle someone sits in is only drawn while it is looked at from outside
  // puts a vehicle on the street nearest to a place
  function bring(v, x, z) {
    let b = null, bd = 900 ** 2; for (const G of groups) for (const R of G.roads) if (!R.loop && R.L > 30 && fits(v, R) && Math.abs(R.pts[0][0] - x) < 900 + R.L && Math.abs(R.pts[0][1] - z) < 900 + R.L) for (let i = 1; i < R.pts.length - 1; i++) { const p = R.pts[i], d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < bd) { bd = d; b = [R, i]; } }
    if (!b) return false; const [R, i] = b; v.rd = R; v.d = Math.max(Math.min(12, R.L / 2), Math.min(R.L - 12, R.D[i])); v.dir = R.ow ? 1 : v.d < R.L / 2 ? 1 : -1; v.lane = lane(R, v.dir); v.s = 0; v.stopT = 0; v.commit = v.due = v.past = null; v.dwell = 0; v.y = undefined; v.i = 0; fresh(v); for (const o of veh) if (o !== v && o.rd === R && Math.abs(o.d - v.d) < 18) respawn(o); return true;
  }
  function seat(id, at, not, near) {
    let b = null, bd = 1e18; for (const v of veh) if (v !== not && isKind(v, id)) { const d = (v.x - at.x) ** 2 + (v.z - at.z) ** 2 + (v.s < 1 ? 250 ** 2 : 0); if (d < bd) { bd = d; b = v; } }
    if (!b) for (const sp of [spare, spareB]) { const i = sp.findIndex(v => isKind(v, id)); if (i >= 0) { b = sp.splice(i, 1)[0]; respawn(b); veh.push(b); recount(); break; } }
    if (!b && not && isKind(not, id)) b = not; mine = b; if (b) { b.man = null; b.pose = null; if (near && !bring(b, at.x, at.z)) b.far = true; else b.far = false; } return b;
  }
  const stats = { maxStop: 0, respawns: 0 };
  const respawn = (v) => { stats.respawns++; v.due = v.past = null; v.dwell = 0; for (let t = 0; t < 12; t++) { const rd = pickFor(v); v.rd = rd; v.d = r() * rd.L; v.dir = rd.ow ? 1 : (r() < 0.5 ? 1 : -1); v.lane = lane(rd, v.dir); if (near && t < 8) { const p = rd.pts[Math.min(rd.pts.length - 1, Math.floor(v.d / 5))]; if (Math.hypot(p[0] - near.x, p[1] - near.z) < 350) continue; } if (clear(v)) break; } fresh(v); onRoad[v.rd.id].push(v); v.s = v.rd.v * v.f * (v.rd.k === 'motorway' ? 0.97 : 0.4); v.stopT = 0; v.commit = null; };      // not right in front of the camera
  let curDt = 0.1, near = null, foot = null;
  function step(dt) {
    curDt = dt; for (const L of onRoad) L.length = 0; for (const v of veh) if (!v.man) onRoad[v.rd.id].push(v); const me = mine?.man;
    for (let i = 0; i < n; i++) { const v = veh[i], g = v.man ? -1 : v.rd.id * 2 + (v.dir > 0 ? 1 : 0); grp[i] = g; keys[i] = g * 1e5 + Math.min(Math.max(v.d, 0), 99999); }
    for (let i = 1; i < n; i++) { const o = ord[i], k = keys[o]; let j = i - 1; while (j >= 0 && keys[ord[j]] > k) { ord[j + 1] = ord[j]; j--; } ord[j + 1] = o; }
    for (let p = 0; p < n; p++) {     // pass 1: decide new speed from positions at the start of the step
      const i = ord[p], v = veh[i], R = v.rd, s = v.s; if (v.man) { v.ns = Math.abs(v.man.v); v.ds = 0; continue; } let v0 = Math.max(0.5, R.k === 'motorway' ? 25 + (v.f - 0.82) * 18 - (v.type === 'truck' ? 1 : 0) : R.v * v.f), hold = 1e9; const q = v.nx, c = v.cv; if (c && c.p < c.L) v0 = Math.min(v0, c.v);
      if (q?.dead) { hold = (q.d - v.d) * v.dir; if (hold < 25) { const k = R.w / 2 - v.wd / 2 - 0.25; if (k > v.lane) v.lane += (k - v.lane) * Math.min(1, dt * 0.4 * Math.min(1, s)); } hold = Math.max(0, hold); }
      else if (q) { const rem = (q.d - v.d) * v.dir; v0 = Math.min(v0, Math.sqrt(q.v * q.v + 4.4 * Math.max(0, rem - q.a)));      // slow down for the corner
        if (rem - q.a < 4 && c?.nx !== q && !room(v, q.o)) { if (q.side) { v.nx = null; } else { hold = Math.max(0, rem - q.a - 0.3); if ((v.wait += dt) > (near && Math.hypot(v.x - near.x, v.z - near.z) < 400 ? 45 : 15)) { hold = -1; } } } }      // no space there: drive on, or wait before the corner
      const a = R.k === 'motorway' ? v.a * 1.5 : v.a, b = 3.0, sq = 2 * Math.sqrt(a * b);
      let lead = null;
      if (v.dir > 0) { for (let q = p + 1, c = 0; q < n && c < 5; q++, c++) { const j = ord[q]; if (grp[j] !== grp[i]) break; if (Math.abs(veh[j].lane - v.lane) < (veh[j].wd + v.wd) * 0.52) { lead = veh[j]; break; } } }
      else { for (let q = p - 1, c = 0; q >= 0 && c < 5; q--, c++) { const j = ord[q]; if (grp[j] !== grp[i]) break; if (Math.abs(veh[j].lane - v.lane) < (veh[j].wd + v.wd) * 0.52) { lead = veh[j]; break; } } }
      let acc = Math.max(-3.2, a * (1 - Math.pow(s / v0, 4))), maxMove = 1e9;
      if (lead) {
        const gap = (lead.d - v.d) * v.dir - (v.len + lead.len) / 2 - (lead.tail || 0);
        if (gap < 80) { const ss = 2.0 + Math.max(0, s * 1.2 + s * (s - lead.s) / sq); acc = Math.min(acc, a * (1 - Math.pow(s / v0, 4) - (ss / Math.max(gap, 0.1)) ** 2)); maxMove = Math.max(0, gap - 0.5); }
      }
      for (const e of R.sg) {
        if (e.dir !== v.dir) continue; const dist = (e.d - v.d) * v.dir - v.len / 2;
        if (dist < -0.3) { if (v.commit === e) v.commit = null; continue; } if (dist > 90 || v.commit === e) continue;
        const st = e.j.st[e.g]; if (st === 0) continue;
        const need = s * s / (2 * Math.max(dist, 0.5));
        if ((st === 1 && need > 4.5) || (st === 2 && need > 9)) { v.commit = e; continue; }
        const ss = 2.0 + Math.max(0, s * 1.2 + s * s / sq); acc = Math.min(acc, a * (1 - Math.pow(s / v0, 4) - (ss / Math.max(dist + 1.0, 0.1)) ** 2));
        maxMove = Math.min(maxMove, Math.max(0, dist - 0.3 + 0.3));
      }
      if (v.bus && R.st.length) for (const q of R.st) {      // pull up at the bus stops
        if (q.dir !== v.dir || v.past === q) continue; const dist = (q.d - v.d) * v.dir - v.len / 2 + 3; if (dist < -3 || dist > 75) continue; if (v.skip !== q && v.due !== q) { if (r() < (v.bus === 'metro' || R.k === 'busway' ? 0.9 : 0.5)) v.due = q; else v.skip = q; } if (v.due !== q) continue;
        if (v.dwell > 0) { v.dwell -= dt; maxMove = 0; acc = -9; v.stopT = 0; if (v.dwell <= 0) { v.past = q; v.due = null; } break; }
        if (dist < 1.2 && s < 0.6) { v.dwell = 9 + r() * 13; maxMove = 0; acc = -9; break; }
        const ss = 0.6 + Math.max(0, s * 1.1 + s * s / (2 * Math.sqrt(a * 1.6))); acc = Math.min(acc, a * (1 - (ss / Math.max(dist + 0.6, 0.1)) ** 2)); maxMove = Math.min(maxMove, Math.max(0, dist + 0.2)); const kl = R.w / 2 - v.wd / 2 - 0.25; if (!v.cv && kl > v.lane && dist < 40) v.lane += (kl - v.lane) * Math.min(1, dt * 0.5 * Math.min(1, s)); break;
      }
      if (foot && v.x) { const fx = foot.x - v.x, fz = foot.z - v.z, al = fx * v.tx + fz * v.tz; if (al > 0 && al < 45 && Math.abs(fx * v.tz - fz * v.tx) < v.wd / 2 + 0.9 && Math.abs(foot.y - (v.y ?? foot.y)) < 3) { const g = al - v.len / 2 - 1.2, ss = 1.5 + s * 1.2 + s * s / sq; acc = Math.min(acc, a * (1 - (ss / Math.max(g, 0.1)) ** 2)); maxMove = Math.min(maxMove, Math.max(0, g)); } }      // cars stop for whoever is on foot in front of them
      if (me && v.x) { const fx = me.x - v.x, fz = me.z - v.z, al = fx * v.tx + fz * v.tz; if (al > 0 && al < 60) { const mx = Math.sin(me.yaw), mz = Math.cos(me.yaw), c = mx * v.tx + mz * v.tz, k = Math.abs(mx * v.tz - mz * v.tx), he = Math.abs(c) * me.len / 2 + k * me.wd / 2, hs = k * me.len / 2 + Math.abs(c) * me.wd / 2; if (Math.abs(fx * v.tz - fz * v.tx) < v.wd / 2 + hs + 0.15 && Math.abs(me.y - (v.y ?? me.y)) < 3) { const g = al - v.len / 2 - he - 0.8, ss = 1.2 + Math.max(0, s * 1.1 + s * (s - Math.max(0, me.v * c)) / sq); acc = Math.min(acc, a * (1 - (ss / Math.max(g, 0.1)) ** 2)); maxMove = Math.min(maxMove, Math.max(0, g)); } } }      // they keep behind the vehicle that the player drives
      if (v.yd != null) { const g = v.yd, ss = 0.8 + s * 1.0 + s * s / sq; acc = Math.min(acc, a * (1 - (ss / Math.max(g, 0.1)) ** 2)); maxMove = Math.min(maxMove, g); }      // somebody is crossing in front (stepaside.js)
      if (hold < 1e8) { const ss = 0.5 + s * s / 4; acc = Math.min(acc, a * (1 - (ss / Math.max(hold, 0.1)) ** 2)); maxMove = Math.min(maxMove, Math.max(0, hold)); if (hold < 0) v.stopT = 999; }
      let ns = Math.max(0, s + Math.max(acc, -9) * dt); ns = Math.min(ns, v0 * 1.15); let ds = ns * dt; if (ds > maxMove) { ds = maxMove; ns = ds / dt; }
      v.ns = ns; v.ds = ds;
    }
    for (const v of veh) {   // pass 2: move, then road logic
      v.s = v.ns; if (v.man) { v.stopT = 0; continue; } if (v.s < 0.3) { v.stopT += dt; if (v.stopT > stats.maxStop && v.stopT < 900) stats.maxStop = v.stopT; } else if (v.stopT < 900) v.stopT = 0;
      if (v.stopT > (v.nx?.dead ? 3 : 110) && (v !== mine || !v.nx?.dead) && (v.away || !near || v.stopT > 400 || Math.hypot(v.x - near.x, v.z - near.z) > 400)) { respawn(v); continue; }      // (never in front of the camera)
      v.d += v.ds * v.dir; const c = v.cv; if (c && (c.p += v.ds) > c.L + v.len * 0.4) v.cv = null;
      if (!v.nx) ahead40(v); const q = v.nx;
      if (!q) { const R = v.rd; if (v.d > R.L || v.d < 0) { if (R.loop) { const k = v.d < 0 ? R.L : -R.L; v.d += k; v.sc += k; } else respawn(v); } continue; }
      if (q.dead) continue; const rem = (q.d - v.d) * v.dir; if (rem <= q.a && v.cv?.nx !== q) swing(v, Math.max(0, rem), q.o.R, q.o.d, q.dir, q.ln, q.b, q);
      if (rem <= 0) { if (!room(v, q.o) && (v.wait += dt) < 6) { v.d = q.d; v.s = 0; v.cv.p = Math.min(v.cv.p, v.cv.a); } else enter(v, q, -rem); }
      else if (v.rd.loop && v.d > v.rd.L) { v.d -= v.rd.L; v.sc -= v.rd.L; q.d -= v.rd.L; }
    }
  }
  // the place s metres in front of the middle of a vehicle, on its way
  const PT = [0, 0], along = (v, rd, at, s) => {
    const c = v.cv; if (c) { const p = c.p + v.s * ahead + s; if (p < 0 ? c.in || c.lin : p <= c.L || !c.in) { onCurve(c, p); PT[0] = BZ[0]; PT[1] = BZ[1]; return; } }
    let d = at + s * v.dir; if (rd.loop) d = (d % rd.L + rd.L) % rd.L; const D = rd.D, nD = D.length; let i = v.i; while (i < nD - 2 && D[i + 1] <= d) i++; while (i > 0 && D[i] > d) i--; const a = rd.pts[i], b = rd.pts[i + 1], k = D[i + 1] - D[i] || 1, f = (d - D[i]) / k, o = v.lane * v.dir / k; PT[0] = a[0] + (b[0] - a[0]) * f + (b[1] - a[1]) * o; PT[1] = a[1] + (b[1] - a[1]) * f - (b[0] - a[0]) * o; };
  const surf = (R, d, o) => {      // road height d metres along and o metres to the left of its direction
    const s = Math.min(R.ns - 1.001, Math.max(0, d / R.hs)), c = Math.min(3.999, Math.max(0, (o / R.e + 1) * 2)), i = s | 0, j = c | 0, f = s - i, g = c - j, h = R.h, k = i * 5 + j;
    return (h[k] * (1 - g) + h[k + 1] * g) * (1 - f) + (h[k + 5] * (1 - g) + h[k + 6] * g) * f;
  };
  let ahead = 0, vi = 0; const lz = [9, 9, 0, 0]; const fr = new THREE.Frustum(), fm = new THREE.Matrix4();
  function write(cam) {
    if (cam) { cam.updateMatrixWorld(); fr.setFromProjectionMatrix(fm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); } for (const t in meshes) meshes[t].n = 0; const pl = fr.planes, cp = cam?.position; buses?.begin(); frame++;
    vi = 0; const quick = cam && (Math.abs(cam.matrixWorld.elements[8] - lz[0]) + Math.abs(cam.matrixWorld.elements[10] - lz[1]) > 0.03 || Math.abs(cp.x - lz[2]) + Math.abs(cp.z - lz[3]) > 40); if (cam) { lz[0] = cam.matrixWorld.elements[8]; lz[1] = cam.matrixWorld.elements[10]; lz[2] = cp.x; lz[3] = cp.z; }
    for (const v of veh) {
      if (v.away && v !== mine && !quick && (++vi + frame) % 4) continue;      // far outside the picture: looked at every fourth time
      const rd = v.rd, at = v.d + v.s * v.dir * ahead; const nD = rd.D.length; let lo = Math.min(nD - 2, Math.max(0, v.i | 0)); while (lo < nD - 2 && rd.D[lo + 1] <= at) lo++; while (lo > 0 && rd.D[lo] > at) lo--; v.i = lo; const hi = lo + 1;
      const a = rd.pts[lo], b = rd.pts[hi], f = (at - rd.D[lo]) / Math.max(1e-6, rd.D[hi] - rd.D[lo]);
      let tx = (b[0] - a[0]) * v.dir, tz = (b[1] - a[1]) * v.dir; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
      v.x = a[0] + (b[0] - a[0]) * f + tz * v.lane; v.z = a[1] + (b[1] - a[1]) * f - tx * v.lane; v.tx = tx; v.tz = tz;
      if (cam && v !== mine) {      // out of the picture (with room for its shadow): nothing to draw
        const y = v.y ?? rd.h[2]; let out = false; for (let q = 0; q < 4; q++) { const n = pl[q].normal; if (n.x * v.x + n.y * y + n.z * v.z + pl[q].constant < (v.bus ? -36 : -22)) { out = true; break; } }
        v.away = out && (Math.abs(v.x - cp.x) > 70 || Math.abs(v.z - cp.z) > 70); if (v.away) continue;
      }
      const M = v.man, cv = M ? null : v.cv; if (M) { v.x = M.x; v.z = M.z; v.tx = tx = Math.sin(M.yaw); v.tz = tz = Math.cos(M.yaw); v.bx = null; } else if (cv || !cp || v.bus || (v.x - cp.x) ** 2 + (v.z - cp.z) ** 2 < 250000) {      // the front and the back wheels both follow the way, so the body turns gradually round bends and corners
        const w = v.len * 0.3; along(v, rd, at, w); const x = PT[0], z = PT[1]; let B = v.bx; if (B) { const l = Math.hypot(x - B.x, z - B.z); if (l < w || l > w * 4 || B.rd !== rd && !cv) B = null; } if (!B) { along(v, rd, at, -w); B = v.bx ||= {}; B.x = PT[0]; B.z = PT[1]; }      // the front wheels follow the way and pull the back wheels behind them: a car cannot turn on the spot
        const ex = x - B.x, ez = z - B.z, l = Math.hypot(ex, ez) || 1; tx = ex / l; tz = ez / l; B.x = x - tx * 2 * w; B.z = z - tz * 2 * w; B.rd = rd; v.x = x - tx * w; v.z = z - tz * w; v.tx = tx; v.tz = tz; } else v.bx = null;
      const ax = v.len * 0.3, off = v.lane * v.dir, d0 = Math.max(0, at - ax), d1 = Math.min(rd.L, at + ax), h0 = surf(rd, d0, off), h1 = surf(rd, d1, off), hl = surf(rd, at, off + v.dir * 0.8), hr = surf(rd, at, off - v.dir * 0.8);      // wheels: rear, front, and either side
      let y = (h0 + h1) / 2, dy = (h1 - h0) / Math.max(0.5, d1 - d0) * v.dir, ro = Math.max(-0.2, Math.min(0.2, (hl - hr) / 1.6));
      if (cv?.in && cv.nx) { const e = cv.e ||= Math.abs(v.y - y) < 0.8 ? [v.y - y, v.dy - dy, v.ro - ro] : [0, 0, 0], k = Math.max(0, 1 - (cv.p - cv.a) / cv.b); y += e[0] * k; dy += e[1] * k; ro += e[2] * k; }      // the new street may lean another way: no step in height or tilt
      if (M) { y = M.y; dy = M.nose ?? M.dy; ro = M.ro; }
      v.y = y; v.dy = dy; v.ro = ro;
      const q = 1 / Math.sqrt(1 + dy * dy), fx = tx * q, fy = dy * q, fz = tz * q; if (v === mine) { const o = v.pose ||= {}; o.x = v.x; o.y = y; o.z = v.z; o.fx = fx; o.fy = fy; o.fz = fz; o.ro = ro; if (!outside) continue; } if (v.bus) { buses.place(v, v.x, y, v.z, fx, fy, fz, ro, frame); continue; } const nearV = v.G1 && cp && (v.x - cp.x) ** 2 + (y - cp.y) ** 2 + (v.z - cp.z) ** 2 < ND2, G = nearV ? v.G1 : v.G0, fs = nearV ? 1 : v.fs, g = G.n++, o = g * 16, e = G.m.array, u = G.c.array; u[g * 3] = v.cr; u[g * 3 + 1] = v.cg; u[g * 3 + 2] = v.cb;      // keep left; forward = (fx, fy, fz)
      e[o] = tz; e[o + 1] = ro; e[o + 2] = -tx; e[o + 3] = 0; e[o + 4] = -fy * tx - ro * tz; e[o + 5] = fz * tz + fx * tx; e[o + 6] = -fy * tz + ro * tx; e[o + 7] = 0; e[o + 8] = fx * fs; e[o + 9] = fy * fs; e[o + 10] = fz * fs; e[o + 11] = 0; e[o + 12] = v.x; e[o + 13] = y; e[o + 14] = v.z; e[o + 15] = 1;
    }
    buses?.end(); for (const t in meshes) { const G = meshes[t]; for (const m of G.parts) { m.count = G.n; m.visible = G.n > 0; } for (const b of [G.m, G.c]) { b.clearUpdateRanges(); b.addUpdateRange(0, G.n * b.itemSize); b.needsUpdate = true; } }
  }
  function update(dt, cam) {
    ahead += dt; if (ahead >= 0.045) { step(Math.min(ahead, 0.4)); ahead = 0; }      // one step a frame at most: with the clock sped up the cars run up to about 12 times faster, not 60 (five steps a frame cost over 100 ms)      // about 20 steps a second; in between, cars are drawn a little further along
    write(cam);
  }
  update(0); return { update, setLevel, seat, unseat: () => { if (mine?.man) { const M = mine.man; mine.man = null; if (!bring(mine, M.x, M.z)) respawn(mine); } mine = null; outside = false; }, outside: v => { outside = v; }, drawn: () => Object.values(meshes).reduce((a, G) => a + G.n, 0), count: all.length, veh, stats, add, drop, roads, groups, walker: w => { foot = w; } };
}

// ---------------------------------------------------------------- people
// how far people can spread out on a street closed to cars: up to the building fronts, 8 m at most
function mallWidth(S, pts) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
  const near = buildingsNear(S, (x0 + x1) / 2, (z0 + z1) / 2, Math.max(x1 - x0, z1 - z0) / 2 + 340).filter(b => b.p.some(q => q[0] > x0 - 40 && q[0] < x1 + 40 && q[1] > z0 - 40 && q[1] < z1 + 40)).map(b => b.p), inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; }, W = [];
  for (let i = 0; i < pts.length - 1; i += 2) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L; let w = 1; for (; w < 9; w += 0.5) if (near.some(p => inside(p, a[0] + nx * w, a[1] + nz * w) || inside(p, a[0] - nx * w, a[1] - nz * w))) break; W.push(w); }
  W.sort((a, b) => a - b); return Math.max(1.2, (W[W.length >> 2] || 2) - 1);
}
export const FULL_PATHS = { city: 176665, bars: 81773, street: 14801499, park: 260000 };      // the same for the paths people walk on (metres times how busy)
export function buildPeople(scene, S, stationOf, green) {
  const r = rng(555), walkers = [], standing = [];
  // ---- nobody walks on the railway: footpaths are cut where they meet the tracks or run under a platform. Paths over tunnels and under rail bridges stay whole.
  const { onTrack } = railClear(S);
  const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
  const plats = S.platforms.filter(pl => !(pl.layer < 0)).map(pl => ({ p: pl.p, x0: Math.min(...pl.p.map(q => q[0])), x1: Math.max(...pl.p.map(q => q[0])), z0: Math.min(...pl.p.map(q => q[1])), z1: Math.max(...pl.p.map(q => q[1])) }));
  const PX = new Map(); for (const q of plats) for (let i = Math.floor(q.x0 / 60); i <= Math.floor(q.x1 / 60); i++) for (let j = Math.floor(q.z0 / 60); j <= Math.floor(q.z1 / 60); j++) { const k = i * 100003 + j; let l = PX.get(k); if (!l) PX.set(k, l = []); l.push(q); }
  const barred = (x, z) => onTrack(x, hAt(x, z), z, 3.6) || !!PX.get(Math.floor(x / 60) * 100003 + Math.floor(z / 60))?.some(q => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && inside(q.p, x, z));
  const road = streetGrid(S), keepOff = L => L.flatMap(p => {
    const off = p.side ? [0, p.sgn * (p.side + 0.6)] : [0, p.mall || 0.8, -(p.mall || 0.8)], fine = [];
    for (let i = 0; i < p.pts.length - 1; i++) { const a = p.pts[i], b = p.pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l, n = Math.ceil(l / 2.5); let ok = true; for (let j = 0; j <= n && ok; j++) for (const o of off) if (barred(a[0] + (b[0] - a[0]) * j / n + nx * o, a[1] + (b[1] - a[1]) * j / n + nz * o)) { ok = false; break; } fine.push(ok); }
    // nor along the traffic lanes: only stretches short enough to be a crossing may lie on a road
    const wet = p.pts.map((q, i) => { const a = p.pts[Math.max(0, i - 1)], b = p.pts[Math.min(p.pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, o = p.side ? p.sgn * p.side : 0, e = road(q[0] + (b[1] - a[1]) / l * o, q[1] - (b[0] - a[0]) / l * o); return !!e && e.d < -0.6 && S.roads[e.ri].k !== 'pedestrian'; });
    if (!p.mall) for (let i = 0; i < wet.length; i++) if (wet[i]) { let j = i; while (j < wet.length && wet[j]) j++; if (p.D[j - 1] - p.D[i] > 24) for (let m = Math.max(0, i - 1); m < Math.min(j, fine.length); m++) fine[m] = false; i = j; }
    return clearRuns(p.pts, fine, onTrack, hAt).map(([a, b]) => { const d0 = p.D[a], L2 = p.D[b] - d0; return { ...p, pts: p.pts.slice(a, b + 1), D: p.D.slice(a, b + 1).map(q => q - d0), L: L2, wgt: p.wgt * L2 / p.L }; }).filter(q => q.L > 12);
  });
  let paths = S.roads.filter(rd => (rd.k === 'footway' || rd.k === 'pedestrian' || rd.k === 'path') && !rd.br && !(rd.layer < 0)).map(rd => {
    const pts = resample(rd.p, 5), D = [0]; for (let i = 1; i < pts.length; i++) D.push(D[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const mid = pts[pts.length >> 1], L = D[D.length - 1]; return { mall: rd.k === 'pedestrian' ? mallWidth(S, pts) : 0, pts, D, L, wgt: L * (green && green.inPark(mid[0], mid[1]) ? 5 : 1) };
  }).filter(p => p.L > 25);
  for (const rd of S.roads) {          // street footpaths: walkers keep to the path on either side of the road
    const st = kerbOf(rd, S); if (!st) continue;
    const pts = resample(rd.p, 5), D = [0]; for (let i = 1; i < pts.length; i++) D.push(D[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const L = D[D.length - 1]; if (L > 40) for (const sgn of [1, -1]) paths.push({ pts, D, L, sgn, wgt: L * (st === 'city' || st === 'cityP' ? 1.1 : 0.225), side: rd.w / 2 + KERB[st].walk, main: /primary|secondary|tertiary|trunk/.test(rd.k) });
  }
  paths = keepOff(paths);
  // where people go: CBD streets, the night-time areas, parks, and everywhere else. Each place fills and empties at its own hours.
  const NIGHT = [[741, 244, 330], [-1600, 920, 260], [790, 720, 210]], CITY = [[-198, 1640, 620], [250, 1150, 420], [-750, 1080, 260]];
  const zoneAt = (x, z) => NIGHT.some(q => Math.hypot(x - q[0], z - q[1]) < q[2]) ? 'bars' : CITY.some(q => Math.hypot(x - q[0], z - q[1]) < q[2]) ? 'city' : 'street';
  const SHARE = { city: 14000, bars: 7500, street: 5000, park: 1500 }, by = { city: [], bars: [], street: [], park: [] }, lengths = {};
  for (const p of paths) { const q = p.pts[p.pts.length >> 1]; by[green && !p.side && green.inPark(q[0], q[1]) ? 'park' : zoneAt(q[0], q[1])].push(p); }
  for (const z in SHARE) {
    const P = by[z]; if (!P.length) continue; const C = []; let tot = 0; for (const p of P) C.push(tot += p.L * (p.mall ? 4 + 2 * p.mall : z === 'park' || !p.side ? 1 : p.main ? 4 : 2)); lengths[z] = tot; const N = Math.min(SHARE[z], Math.round(SHARE[z] * tot / FULL_PATHS[z]));
    for (let i = 0; i < N; i++) { const t = r() * tot; let lo = 0, hi = C.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (C[m] < t) lo = m + 1; else hi = m; } const p = P[lo]; walkers.push({ p, z, u: (i + 0.5) / N, d: r() * p.L, dir: r() < 0.5 ? 1 : -1, v: 1.05 + r() * 0.55, off: p.side ? p.sgn * (p.side + (r() - 0.5) * 1.1) : S.mall && p.mall > 8 ? (r() < 0.72 ? (r() - 0.5) * 6 : (r() < 0.5 ? -1 : 1) * (7.7 + r() * (p.mall - 7.7))) : (r() - 0.5) * 2 * (p.mall || 0.8), x: 0, y: 0, zz: 0, a: 0 }); }
  }
  const inPoly = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
  const edge = (p, x, z) => { let d = 1e9; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[j], b = p[i], dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l)) : 0; d = Math.min(d, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)); } return d; };
  for (const pl of S.platforms) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, cx = 0, cz = 0; for (const q of pl.p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); cx += q[0]; cz += q[1]; }
    const nm = stationOf(cx / pl.p.length, cz / pl.p.length); if (!nm) continue; const max = /Central|Roma|Valley/.test(nm) ? 190 : 110, here = [];
    for (let tries = 0; here.length < max && tries < 5000; tries++) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0); if (!inPoly(pl.p, x, z) || edge(pl.p, x, z) < 1.15 || here.some(q => Math.abs(q[0] - x) < 0.55 && Math.abs(q[2] - z) < 0.55)) continue; here.push([x, pl.y + 1.0, z, 'platform', 0, r() * 6.28]); }
    here.forEach((q, i) => { q[4] = (i + 0.5) / here.length; standing.push(q); });
  }
  // a footpath of the map can run through a station: there people walk on the platform, not through it
  const PC = new Map(); for (const pl of S.platforms) { const xs = pl.p.map(q => q[0]), zs = pl.p.map(q => q[1]); for (let i = Math.floor(Math.min(...xs) / 30); i <= Math.floor(Math.max(...xs) / 30); i++) for (let j = Math.floor(Math.min(...zs) / 30); j <= Math.floor(Math.max(...zs) / 30); j++) { const k = i * 100003 + j, l = PC.get(k); if (l) l.push(pl); else PC.set(k, [pl]); } }
  const platTop = (x, z, g) => { const l = PC.get(Math.floor(x / 30) * 100003 + Math.floor(z / 30)); let b = null; if (l) for (const pl of l) if (inPoly(pl.p, x, z)) { const y = pl.y + 1 + (pl.hf ? pl.hf(x, z) : 0); if (y > g && y - g < 2.4 && (b === null || y > b)) b = y; } return b; };
  const nPlat = standing.length, step = buildStepAside(S);
  if (green) green.spots.forEach((q, i) => standing.push([q[0], hAt(q[0], q[1]) + 0.02, q[1], 'park', (i * 0.618) % 1, i * 2.4]));
  // ---- only people near the camera are drawn (they are a fraction of a pixel further out)
  const folk = new Folk(scene), MAX = 9000, NEAR = 600, lev = { city: 0.5, bars: 0.5, street: 0.5, park: 0.5, platform: 0.5 }, LOOKS = {}; for (const z in lev) LOOKS[z] = Array.from({ length: 300 }, () => makeLook(r, z)); let frame = 0, clock = 0; const near = [], lastC = [1e9, 1e9];
  const fr = new THREE.Frustum(), fm = new THREE.Matrix4(), v3 = new THREE.Vector3();
  const stood = new Map(); let stoodN = -1, stoodT = 0;
  const seen = (x, y, z) => { for (let i = 0; i < 4; i++) if (fr.planes[i].distanceToPoint(v3.set(x, y, z)) < -9) return false; return true; };
  function update(dt, t, camera) {
    const cam = camera && camera.position; if (camera) { camera.updateMatrixWorld(); fr.setFromProjectionMatrix(fm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); }
    folk.begin(camera, performance.now() / 1000 % 3600); frame++; const cx = cam ? cam.x : 0, cz = cam ? cam.z : 0, high = cam && cam.y > 750;
    clock += dt; const jump = Math.abs(cx - lastC[0]) + Math.abs(cz - lastC[1]) > 150; lastC[0] = cx; lastC[1] = cz;
    const all = jump || !near.length && frame < 3; if (all) near.length = 0;
    step.begin(cx, cz, high ? 0 : dt);
    // everybody is looked at every twelfth time; those close to the camera are kept in a list and drawn every time
    for (let i = all ? 0 : frame % 12; i < walkers.length; i += all ? 1 : 12) { const w = walkers[i]; if (all) w.on = false; if (w.on) continue; const g = clock - (w.t || 0); w.t = clock; w.d += w.v * w.dir * g; if (w.d > w.p.L || w.d < 0) { w.dir = -w.dir; w.d = Math.min(Math.max(w.d, 0), w.p.L); } if (w.u > lev[w.z] || high) continue; const q = w.p.pts[Math.min(w.p.pts.length - 1, Math.floor(w.d / w.p.L * w.p.pts.length))]; if (Math.abs(q[0] - cx) < NEAR + 60 && Math.abs(q[1] - cz) < NEAR + 60) { w.on = true; w.n = i; near.push(w); } }
    for (let e = near.length - 1; e >= 0; e--) {
      const w = near[e], i = w.n; if (w.hid && (i + frame) & 3 && !all) { w.late = (w.late || 0) + dt; continue; }      // out of the picture: worked out every fourth time
      const go = step.pace(w, i); w.t = clock; w.d += w.v * w.dir * (dt + (w.late || 0)) * go; w.late = 0; w.hid = false;
      const far = w.x && (Math.abs(w.x - cx) > NEAR + 130 || Math.abs(w.zz - cz) > NEAR + 130) || high; if (far || w.u > lev[w.z]) { w.on = false; w.x = 0; near[e] = near[near.length - 1]; near.pop(); continue; }
      if (w.d > w.p.L || w.d < 0) { w.dir = -w.dir; w.d = Math.min(Math.max(w.d, 0), w.p.L); }
      const D = w.p.D, nD = D.length; let lo = w.i | 0; while (lo < nD - 2 && D[lo + 1] <= w.d) lo++; while (lo > 0 && D[lo] > w.d) lo--; w.i = lo; const hi = lo + 1;
      const a = w.p.pts[lo], b = w.p.pts[hi], f = (w.d - w.p.D[lo]) / Math.max(1e-6, w.p.D[hi] - w.p.D[lo]), tx = b[0] - a[0], tz = b[1] - a[1], L = Math.hypot(tx, tz) || 1;
      w.x = a[0] + tx * f + tz / L * w.off; w.zz = a[1] + tz * f - tx / L * w.off; const sh = step.aside(w, i, w.x, w.zz, tx / L * w.dir, tz / L * w.dir); if (sh) { w.x += tz / L * sh; w.zz -= tx / L * sh; } if (Math.abs(w.x - cx) > NEAR || Math.abs(w.zz - cz) > NEAR || cam && !seen(w.x, w.y || cam.y - 2, w.zz) && (w.y || 0)) { w.hid = true; continue; } let gy = hAt(w.x, w.zz); { const pt = platTop(w.x, w.zz, gy); if (pt !== null) gy = pt - 0.28; else { const dk = deckAt(w.x, w.zz, gy); if (dk !== null && dk > gy + 0.28) gy = dk - 0.28; } } w.y = gy;      /* a street laid above the ground (a smoothed road): stand on its surface */
      if (folk.n < MAX) { const L = LOOKS[w.z][i % 300]; folk.add(L, w.x, gy + (w.p.low ? 0.03 : 0.28), w.zz, Math.atan2(tx * w.dir, tz * w.dir) + (go && sh !== w.to ? Math.sign(w.to - sh) * w.dir * 0.5 : 0), go ? 1 : 0, w.d * w.dir * 4.8 / L.h + i + 6283.19); }
    }
    step.end();
    if (standing.length !== stoodN || ++stoodT > 900) {      // everybody who stands still, by squares of 200 m, so only those close by are looked at
      stood.clear(); stoodN = standing.length; stoodT = 0; for (let i = 0; i < stoodN; i++) { const p = standing[i], k = Math.floor(p[0] / 200) * 100003 + Math.floor(p[2] / 200); let l = stood.get(k); if (!l) stood.set(k, l = []); l.push(i); }
    }
    if (!high) for (let a = Math.floor((cx - NEAR) / 200); a <= Math.floor((cx + NEAR) / 200); a++) for (let b = Math.floor((cz - NEAR) / 200); b <= Math.floor((cz + NEAR) / 200); b++) for (const i of stood.get(a * 100003 + b) || []) { const p = standing[i]; if (p[4] > lev[p[3]] || Math.abs(p[0] - cx) > NEAR || Math.abs(p[2] - cz) > NEAR || cam && !seen(p[0], p[1], p[2])) continue; const v = (i * 0.377) % 1; folk.add(p[6] || LOOKS[p[3]][(i * 7) % 300], p[0], p[1], p[2], p[5], v < 0.3 ? 4 : 0, 0, (v * 13 % 1 - 0.5) * 0.7); }
  }
  // everyone on a platform stands exactly on its surface, also where it slopes
  const ground = mesh => {
    const P = mesh?.geometry.attributes.position, I = mesh?.geometry.index, G = new Map(); if (!P) return; const n = I ? I.count : P.count, at = i => I ? I.getX(i) : i; mesh.updateMatrixWorld(); const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (let i = 0; i < n; i += 3) { for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(P, at(i + k)).applyMatrix4(mesh.matrixWorld); const [a, b, c] = v, D = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z); if (Math.abs(D) < 1e-4 || Math.max(a.y, b.y, c.y) - Math.min(a.y, b.y, c.y) > 2) continue; const T = [a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, D]; for (let x = Math.floor(Math.min(a.x, b.x, c.x) / 6); x <= Math.floor(Math.max(a.x, b.x, c.x) / 6); x++) for (let z = Math.floor(Math.min(a.z, b.z, c.z) / 6); z <= Math.floor(Math.max(a.z, b.z, c.z) / 6); z++) { const k = x * 100003 + z; let l = G.get(k); if (!l) G.set(k, l = []); l.push(T); } }
    for (const p of standing) if (p[3] === 'platform') { let best = null; for (const T of G.get(Math.floor(p[0] / 6) * 100003 + Math.floor(p[2] / 6)) || []) { const u = ((T[5] - T[8]) * (p[0] - T[6]) + (T[6] - T[3]) * (p[2] - T[8])) / T[9], w = ((T[8] - T[2]) * (p[0] - T[6]) + (T[0] - T[6]) * (p[2] - T[8])) / T[9]; if (u < -0.001 || w < -0.001 || u + w > 1.001) continue; const y = u * T[1] + w * T[4] + (1 - u - w) * T[7]; if (Math.abs(y - p[1]) < 1.3 && (best === null || y > best)) best = y; } if (best !== null) p[1] = best; }
    // the two halves of an island platform can lie at different heights and overlap: there the higher one counts, and nobody stands in the step between them
    for (const p of standing) if (p[3] === 'platform') { const top = platTop(p[0], p[2], p[1] - 0.1); if (top !== null && top - p[1] > 0.3 && top - p[1] < 1.6) p[1] = top; for (const [a, b] of [[0.32, 0], [-0.32, 0], [0, 0.32], [0, -0.32]]) { const q = platTop(p[0] + a, p[2] + b, p[1] - 0.1); if (q !== null && q - p[1] > 0.3) p[4] = 9; } }
  };
  const shift = f => { for (const p of standing) p[1] += f(p[0], p[1], p[2]); };
  const place = L => { for (const e of L) standing.push([e[0], e[1], e[2], 'city', r() * 0.6, e[3]]); };      // people put somewhere by hand
  const clearOut = f => { for (const p of standing) if (p[6]) continue; else if (f(p[0], p[2]) || onTrack(p[0], p[1], p[2], p[3] === 'platform' ? 2.2 : 3.6)) p[4] = 9; };      // nobody stands here (escalator openings)
  // ---- the people of a suburb pack (packlife.js): walkers = [path, metres along it, ...], spots = places where somebody stands in a park
  const packs = new Map();
  function add(k, W, spots) {
    const st = spots.map((q, i) => [q[0], hAt(q[0], q[1]) + 0.02, q[1], 'park', (i * 0.618 + W.length * 0.1) % 1, i * 2.4]); packs.set(k, { W: new Set(W), st: new Set(st) });
    for (const w of W) { w.t = clock; w.x = w.y = w.zz = w.a = 0; walkers.push(w); } if (st.length) { for (const q of st) standing.push(q); stoodN = -1; }
  }
  function drop(k) {
    const q = packs.get(k); if (!q) return; packs.delete(k); const thin = (L, f) => { let m = 0; for (const e of L) if (f(e)) L[m++] = e; L.length = m; };
    if (q.W.size) { thin(near, w => !q.W.has(w)); thin(walkers, w => !q.W.has(w)); } if (q.st.size) { thin(standing, p => !q.st.has(p)); stoodN = -1; }
  }
  const setLevels = f => { for (const q in lev) lev[q] = f(q); };
  return { step, update, place, shift, ground, clearOut, setLevels, add, drop, lengths, ...(KEEP ? { paths: Object.values(by).flat() } : {}), lev, onTrack, walkers, standing, folk, get count() { return walkers.length + standing.length; }, platform: nPlat, drawn: () => folk.n };
}
