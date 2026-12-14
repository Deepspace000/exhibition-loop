// Brisbane's river ferries, shaped from photographs: the CityCat (25 m, one deck), the newer double-deck CityCat (27 m, open top deck with a
// shade roof) and the 12 m KittyCat with its yellow arch. They run the real order of stops, and wait at the pontoon while people get on and off.
import * as THREE from 'three';
import { extra } from './people.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { settle, LITE } from './device.js';

const WH = 0xf4f6f7, BL = 0x1a56b0, DB = 0x0d2f6b, YL = 0xf4b81a, GR = 0x9aa3a8, DK = 0x1a2026, SEAT = 0x2b4d86;
const tint = (g, hex) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); const c = new THREE.Color(hex), N = n.attributes.position.count, a = new Float32Array(N * 3); for (let i = 0; i < N; i++) a.set([c.r, c.g, c.b], i * 3); n.setAttribute('color', new THREE.BufferAttribute(a, 3)); return n; };
const box = (x, y, z, sx, sy, sz, hex, rx = 0) => { const g = new THREE.BoxGeometry(sx, sy, sz); if (rx) g.rotateX(rx); g.translate(x, y, z); return tint(g, hex); };
const rod = (a, b, r, hex) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), g = new THREE.CylinderGeometry(r, r, L, 5); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return tint(g, hex); };
// a side view [[z, y], ...] pushed out from x = a to x = b
const slab = (pts, a, b, hex) => { const sh = new THREE.Shape(pts.map(p => new THREE.Vector2(-p[0], p[1]))), g = new THREE.ExtrudeGeometry(sh, { depth: b - a, bevelEnabled: false, curveSegments: 8 }); g.rotateY(Math.PI / 2); g.translate(a, 0, 0); return tint(g, hex); };
const pair = (pts, w, t, hex) => [slab(pts, w, w + t, hex), slab(pts, -w - t, -w, hex)];      // the same panel on both sides
const arc = (pts, n = 6) => new THREE.SplineCurve(pts.map(p => new THREE.Vector2(p[0], p[1]))).getPoints(pts.length * n).map(p => [p.x, p.y]);
function hull(cx, w, L, top, hex, low) {      // one slim hull: fine bow that rises and leans forward, square stern
  const out = [], S = 14, sec = []; for (let i = 0; i <= S; i++) { const t = i / S, z = -L / 2 + t * L, f = t < 0.55 ? 1 : 1 - ((t - 0.55) / 0.45) ** 2.2, hw = w / 2 * Math.max(0.03, f), up = t > 0.75 ? (t - 0.75) * 1.6 : 0; sec.push([[cx - hw, top + up, z], [cx - hw * 0.92, 0.5, z - up * 0.9], [cx - hw * 0.25, -0.6, z - up * 1.8], [cx + hw * 0.25, -0.6, z - up * 1.8], [cx + hw * 0.92, 0.5, z - up * 0.9], [cx + hw, top + up, z]]); }
  const face = (from, to, c) => { const p = []; for (let i = 0; i < S; i++) for (let k = from; k < to; k++) { const a = sec[i][k], b = sec[i][k + 1], d = sec[i + 1][k], e = sec[i + 1][k + 1]; p.push(...a, ...d, ...b, ...b, ...d, ...e); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); out.push(tint(g, c)); };
  face(0, 1, hex); face(4, 5, hex); face(1, 4, low); { const p = []; for (let i = 0; i < S; i++) { const a = sec[i][0], b = sec[i][5], d = sec[i + 1][0], e = sec[i + 1][5]; p.push(...a, ...b, ...d, ...d, ...b, ...e); } const s = sec[0]; for (let k = 1; k < 5; k++) p.push(...s[0], ...s[k], ...s[k + 1]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); out.push(tint(g, WH)); } return out;
}
const rail = (x0, z0, x1, z1, y, h = 1.0) => { const o = [rod([x0, y + h, z0], [x1, y + h, z1], 0.03, GR), rod([x0, y + h * 0.55, z0], [x1, y + h * 0.55, z1], 0.02, GR)], n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.6)); for (let i = 0; i <= n; i++) { const f = i / n, x = x0 + (x1 - x0) * f, z = z0 + (z1 - z0) * f; o.push(rod([x, y, z], [x, y + h, z], 0.025, GR)); } return o; };
// passengers: where they sit or stand on each kind of ferry. They are drawn with everybody else (people.js)
export const RIDERS = { cat1: [], cat2: [], kitty: [] }; let deck = null;
const person = (x, y, z, stands) => { deck.push([x, y, z, stands === true]); return []; };

function cityCat(two) {
  const L = two ? 27.2 : 25, B = two ? 7.4 : 7.2, h = L / 2, w = B / 2 - 0.35, P = [], G = [], roof = 4.25;
  for (const s of [-1, 1]) P.push(...hull(s * (B / 2 - 0.95), 1.9, L, 1.55, BL, WH));
  P.push(box(0, 1.5, -0.6, B - 0.3, 0.22, L - 4.2, GR));
  // the cabin sweeps up in one line from the bow to the wheelhouse roof and drops to the cabin roof behind it
  const nose = arc([[h - 3.6, 1.6], [h - 4.6, 2.35], [h - 6.2, 3.3], [h - 7.8, 4.3]]), body = [...nose, [h - 8.2, roof], [-h + 3.2, roof], [-h + 4.2, 1.6]]; P.push(slab(body, -w, w, WH));
  P.push(...pair([...arc([[h - 3.8, 1.6], [h - 6.5, 2.0], [h - 11, 2.2], [-h + 4.05, 2.0]]), [-h + 4.2, 1.6]], w, 0.03, BL));      // blue lower sides
  P.push(...pair([[-h + 6.0, 1.6], [-h + 8.2, 1.6], [-h + 5.2, roof], [-h + 3.25, roof], [-h + 3.4, 3.7]], w, 0.05, YL), ...pair([[-h + 8.5, 1.6], [-h + 9.2, 1.6], [-h + 6.2, roof], [-h + 5.5, roof]], w, 0.05, BL));      // gold and blue stripes that lean back near the stern
  G.push(...pair([...arc([[h - 5.6, 2.35], [h - 6.6, 2.95], [h - 8.0, 3.75]]), [-h + 6.6, 3.75], [-h + 7.9, 2.35]], w, 0.025, DK));
  for (const s of [-1, 1]) for (let z = h - 9.6; z > -h + 7.6; z -= 1.9) P.push(box(s * (w + 0.03), 3.05, z, 0.04, 1.4, 0.09, WH));
  G.push(tint(quad([-w + 0.35, 2.42, h - 4.68], [w - 0.35, 2.42, h - 4.68], [w - 0.6, 3.5, h - 6.52], [-w + 0.6, 3.5, h - 6.52], 0.05), DK));      // front windows of the cabin
  P.push(box(0, roof + 0.06, -2.0, w * 2 + 0.5, 0.14, L - 11.5, WH), box(0, roof + 0.02, -2.0, w * 2 + 0.56, 0.1, L - 11.4, YL));
  // wheelhouse
  const ww = 1.75, z1 = h - 7.4, wh = [[z1 + 0.5, roof], [z1 - 0.7, roof + 1.75], [z1 - 4.2, roof + 1.85], [z1 - 4.9, roof]]; P.push(slab(wh, -ww, ww, WH)); G.push(...pair([[z1 + 0.05, roof + 0.62], [z1 - 0.62, roof + 1.55], [z1 - 3.9, roof + 1.6], [z1 - 4.2, roof + 0.62]], ww, 0.02, DK), tint(quad([-ww + 0.12, roof + 0.62, z1 + 0.1], [ww - 0.12, roof + 0.62, z1 + 0.1], [ww - 0.12, roof + 1.6, z1 - 0.58], [-ww + 0.12, roof + 1.6, z1 - 0.58], 0.04), DK));
  P.push(box(0, roof + 1.93, z1 - 2.4, ww * 2 + 0.6, 0.12, 4.3, BL), rod([0, roof + 1.9, z1 - 3], [0, roof + 4.6, z1 - 3.5], 0.07, WH), box(0, roof + 3.2, z1 - 3.2, 1.5, 0.1, 0.16, WH), box(0, roof + 3.45, z1 - 3.1, 1.2, 0.14, 0.2, GR)); for (const x of [-0.7, 0.7]) P.push(rod([x, roof + 3.2, z1 - 3.2], [x, roof + 4.9, z1 - 3.3], 0.025, DK));
  // open decks at the bow and the stern, with their rails, seats and passengers
  for (const s of [-1, 1]) P.push(...rail(s * (w + 0.1), h - 3.9, s * (B / 2 - 0.95), h - 1.0, 1.6), ...rail(s * (w + 0.1), -h + 4.1, s * (w + 0.1), -h + 0.5, 1.6), rod([s * w, 1.6, -h + 1.4], [s * w, roof, -h + 1.4], 0.06, WH));
  P.push(...rail(-B / 2 + 0.95, h - 1.0, B / 2 - 0.95, h - 1.0, 1.6), ...rail(-w, -h + 0.5, w, -h + 0.5, 1.6), box(0, roof + 0.02, -h + 2.6, w * 2 + 0.2, 0.1, 3.2, two ? WH : BL), box(0, 2.15, -h + 0.5, w * 1.4, 0.75, 0.05, YL));
  for (let i = 0; i < 4; i++) { P.push(box((i - 1.5) * 1.45, 2.0, -h + 2.1, 1.2, 0.12, 0.5, SEAT), box((i - 1.5) * 1.45, 2.35, -h + 2.35, 1.2, 0.6, 0.08, SEAT)); if (i !== 1) P.push(...person((i - 1.5) * 1.45, 1.62, -h + 2.0, i)); }
  P.push(...person(-0.9, 1.6, h - 2.6, true), ...person(0.6, 1.6, h - 2.9, true), ...person(1.6, 1.6, h - 3.1, true));
  if (two) {      // top deck: rails, rows of seats, a shade sail on white posts, and the stairs
    const y = roof + 0.15, z0 = z1 - 5.4, zE = -h + 3.6; for (const s of [-1, 1]) { P.push(...rail(s * w, z0, s * w, zE, y), ...[z0 - 0.2, (z0 + zE) / 2, zE + 0.2].map(z => rod([s * (w - 0.1), y, z], [s * (w - 0.25), y + 2.25, z], 0.06, WH))); P.push(...pair([[z0, y], [z0 - 0.4, y + 0.62], [zE, y + 0.62], [zE, y]], w + 0.01, 0.02, BL)); }
    P.push(...rail(-w, zE, w, zE, y), slab([...arc([[z0 + 0.5, y + 2.25], [(z0 + zE) / 2, y + 2.6], [zE - 0.5, y + 2.2]]), [zE - 0.5, y + 2.1], [z0 + 0.5, y + 2.15]], -w + 0.1, w - 0.1, 0xdfe6ea)); let n = 0; for (let z = z0 - 1.2; z > zE + 0.9; z -= 1.5) for (const x of [-2.2, -1.2, 1.2, 2.2]) { P.push(box(x, y + 0.42, z, 0.85, 0.1, 0.45, SEAT), box(x, y + 0.75, z - 0.22, 0.85, 0.55, 0.07, SEAT)); if (n++ % 3) P.push(...person(x, y, z, n)); }
  } else P.push(box(0, roof + 0.35, -3.2, 2.2, 0.45, 3.6, WH), box(1.6, roof + 0.3, -h + 5.2, 0.9, 0.35, 1.4, GR), box(-1.6, roof + 0.3, -h + 5.2, 0.9, 0.35, 1.4, GR));
  return { body: mergeGeometries(P), glass: mergeGeometries(G), label: sideLabel(w + 0.045, two ? -0.5 : -0.2, two ? 1.98 : 1.96, 4.4, 0.73), hw: B / 2 };
}
function kittyCat() {
  const L = 12.2, B = 4.9, h = L / 2, w = B / 2 - 0.3, P = [], G = [], roof = 3.3; for (const s of [-1, 1]) P.push(...hull(s * (B / 2 - 0.65), 1.25, L, 1.15, WH, 0x1b1f23));
  P.push(box(0, 1.1, -0.3, B - 0.3, 0.16, L - 2.4, GR), box(0, 1.7, -0.9, w * 2, 1.1, 7.2, WH), ...pair([[-4.5, 1.15], [-1.4, 1.15], [-2.2, 2.2], [-4.5, 2.2]], w, 0.03, BL), ...pair([[2.7, 1.15], [2.7, 1.5], [-1.2, 1.5], [-1.4, 1.15]], w, 0.03, 0xc2322b));
  G.push(...pair([[2.5, 2.15], [1.9, 2.95], [-2.1, 2.95], [-2.1, 2.15]], w - 0.02, 0.02, DK), box(0, 2.55, 1.0, w * 2 - 0.3, 0.75, 3.4, DK)); P.push(box(0, roof - 0.1, -0.9, w * 2 + 0.3, 0.12, 7.6, WH)); for (const s of [-1, 1]) for (const z of [2.5, 0.6, -1.0, -2.6, -4.4]) P.push(rod([s * w, 2.2, z], [s * w, roof, z], 0.05, WH));
  P.push(slab([[2.3, roof - 0.1], [1.6, roof + 1.25], [-0.5, roof + 1.3], [-0.9, roof - 0.1]], -1.0, 1.0, WH), box(0, roof + 1.33, 0.5, 2.3, 0.1, 2.6, WH)); G.push(box(0, roof + 0.75, 0.4, 2.04, 0.6, 1.7, DK), tint(quad([-0.9, roof + 0.4, 2.1], [0.9, roof + 0.4, 2.1], [0.9, roof + 1.1, 1.74], [-0.9, roof + 1.1, 1.74], 0.03), DK));
  // the yellow arch from the bow, over the roof, down to the stern
  const up = arc([[h - 1.3, 1.3], [h - 2.3, 2.3], [h - 3.8, 3.1], [1.0, 3.62], [-2.4, 3.6], [-4.4, 3.2], [-5.2, 2.4]]), dn = up.map(([z, y]) => [z - 0.28, y - 0.36]).reverse(); P.push(...pair([...up, ...dn], w - 0.02, 0.14, YL));
  for (const s of [-1, 1]) P.push(...rail(s * (w - 0.1), h - 1.7, s * 1.3, h - 0.5, 1.2), ...rail(s * w, -4.6, s * w, -h + 0.4, 1.2)); P.push(...rail(-1.3, h - 0.5, 1.3, h - 0.5, 1.2), ...rail(-w, -h + 0.4, w, -h + 0.4, 1.2), rod([0, roof + 1.3, 0], [0, roof + 2.8, -0.2], 0.04, GR));
  let n = 0; for (const z of [-2.6, -3.8]) for (const x of [-1.5, -0.5, 0.5, 1.5]) { P.push(box(x, 1.95, z, 0.8, 0.5, 0.08, SEAT)); if (n++ % 3) P.push(...person(x, 1.35, z + 0.25, n)); }
  return { body: mergeGeometries(P), glass: mergeGeometries(G), label: sideLabel(w + 0.035, -3.1, 1.68, 2.1, 0.5, true), hw: B / 2 };
}
function quad(a, b, c, d, lift = 0) { const A = new THREE.Vector3(...a), u = new THREE.Vector3(...b).sub(A), v = new THREE.Vector3(...d).sub(A), n = u.cross(v).normalize().multiplyScalar(lift), g = new THREE.BufferGeometry(), p = []; for (const q of [a, b, c, a, c, d]) p.push(q[0] + n.x, q[1] + n.y, q[2] + n.z); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; }
function sideLabel(x, z, y, w, h, kitty) { const g = [-1, 1].map(s => { const q = new THREE.PlaneGeometry(w, h), uv = q.attributes.uv; for (let i = 0; i < 4; i++) uv.setY(i, uv.getY(i) * 0.5 + (kitty ? 0 : 0.5)); q.rotateY(s * Math.PI / 2); q.translate(s * x, y, z); return q; }); return mergeGeometries(g); }
function labelTex() { const c = document.createElement('canvas'); c.width = 384; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.font = 'italic bold 56px "Trebuchet MS", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CityCat', 192, 33); g.fillText('KittyCat', 192, 97); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; settle(t); return t; }

export const ferryMats = { glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.2, emissive: 0xffdf9e, emissiveIntensity: 0, side: THREE.DoubleSide }) };
export function ferryModels() {
  const label = new THREE.MeshBasicMaterial({ map: labelTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, color: 0xd8dde2 }); ferryMats.label = label;
  const on = (k, f) => { deck = RIDERS[k]; deck.length = 0; return f(); }; return { cat1: on('cat1', () => cityCat(false)), cat2: on('cat2', () => cityCat(true)), kitty: on('kitty', kittyCat) };
}

// The lines, in the order the ferries call. Upstream and downstream ends of the CityCat line are the ends of the river on the map.
export const LINES = [
  { kinds: ['cat1', 'cat2', 'cat1', 'cat2', 'cat1', 'cat2', 'cat1'], stops: ['*up', 'North Quay', 'South Bank', 'QUT Gardens Point', 'Riverside', 'Howard Smith Wharves', '*down'], v: 8.3 },
  { kinds: ['kitty'], stops: ['Holman Street', 'Riverside'], v: 4.2 }, { kinds: ['kitty'], stops: ['Dockside', '*down'], v: 4.2 }, { kinds: ['kitty'], stops: ['Maritime Museum', 'QUT Gardens Point'], v: 4.2 },
];
// grid = { nx, nz, dist, cell, x0, z0 }: cells from the bank. docks = name -> { x, z, hx, hz } (hx, hz = along the pontoon)
export function buildLines(grid, docks) {
  const { nx, nz, dist, cell, x0, z0 } = grid, at = (x, z) => Math.floor((z - z0) / cell) * nx + Math.floor((x - x0) / cell), N = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  const flood = (o, plain) => {      // cheapest way from cell o to everywhere, keeping off the banks
    const D = new Float32Array(nx * nz).fill(1e9), from = new Int32Array(nx * nz).fill(-1), Bk = [[o]]; D[o] = 0;
    for (let b = 0; b < Bk.length; b++) { const L = Bk[b]; if (!L) continue; for (let i = 0; i < L.length; i++) { const c = L[i]; if (D[c] < b - 1e-3) continue; for (const [dx, dz, l] of N) { const k = c + dx + dz * nx; if (!(dist[k] >= 1)) continue; const nd = D[c] + l * (plain ? 1 : 1 + 0.35 * Math.max(0, 6 - dist[k]) ** 2); if (nd < D[k] - 1e-4) { D[k] = nd; from[k] = c; const q = Math.floor(nd); (Bk[q] ||= []).push(k); } } } Bk[b] = null; }
    return { D, from };
  };
  const near = (x, z) => { let b = -1, bd = 1e9; for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const k = at(x + i * cell, z + j * cell); if (dist[k] >= 1 && i * i + j * j < bd) { bd = i * i + j * j; b = k; } } return b; };
  const far = o => { const { D } = flood(o, true); let b = o, m = 0; for (let k = 0; k < D.length; k++) if (D[k] < 1e8 && D[k] > m && dist[k] >= 4) { m = D[k]; b = k; } return b; };
  const pos = k => ({ x: x0 + (k % nx + 0.5) * cell, z: z0 + (Math.floor(k / nx) + 0.5) * cell });
  const nq = docks['North Quay'], rv = docks.Riverside; if (nq && rv) { const a = far(near(rv.x, rv.z)), b = far(a), d = flood(near(nq.x, nq.z), true).D; docks['*up'] = pos(d[a] < d[b] ? a : b); docks['*down'] = pos(d[a] < d[b] ? b : a); docks['*up'].end = docks['*down'].end = true; }
  const out = []; for (const L of LINES) {
    const S = L.stops.map(n => docks[n]).filter(Boolean).filter((s, i, A) => !s.end || !A.some(q => !q.end && Math.hypot(q.x - s.x, q.z - s.z) < 200)); if (S.length < 2) continue; const raw = [], mark = [];
    for (let i = 0; i < S.length; i++) {
      const s = S[i], nb = S[i + 1] || S[i - 1], push = q => raw.push(q);
      if (i) { const p = S[i - 1], { from } = flood(near(p.x, p.z)), c = []; let k = near(s.x, s.z); while (k >= 0) { c.push(pos(k)); k = from[k]; } c.reverse(); const keep = c.filter((q, j) => j % 4 === 0 && Math.hypot(q.x - p.x, q.z - p.z) > (p.end ? 0 : 52) && Math.hypot(q.x - s.x, q.z - s.z) > (s.end ? 0 : 52)); keep.forEach(push);
        if (!s.end) { const q = keep[keep.length - 1] || p, sg = (s.x - q.x) * s.hx + (s.z - q.z) * s.hz >= 0 ? 1 : -1; s.sg = sg; } }
      if (s.end) { mark.push([raw.length, s]); push({ x: s.x, z: s.z }); continue; }
      if (!i) { const g = (nb.x - s.x) * s.hx + (nb.z - s.z) * s.hz; s.sg = g >= 0 ? 1 : -1; }
      const g = s.sg, o = s.out; if (i) push({ x: s.x - s.hx * g * 26 + o[0] * 5, z: s.z - s.hz * g * 26 + o[1] * 5 }); push({ x: s.x - s.hx * g * 9, z: s.z - s.hz * g * 9 }); mark.push([raw.length, s]); push({ x: s.x, z: s.z }); push({ x: s.x + s.hx * g * 9, z: s.z + s.hz * g * 9 }); if (i < S.length - 1) push({ x: s.x + s.hx * g * 26 + o[0] * 5, z: s.z + s.hz * g * 26 + o[1] * 5 });
    }
    const curve = new THREE.CatmullRomCurve3(raw.map(q => new THREE.Vector3(q.x, 0, q.z)), false, 'centripetal'), P = []; const T = raw.length - 1, sub = 8; for (let i = 0; i < T; i++) for (let k = 0; k < sub; k++) P.push(curve.getPoint((i + k / sub) / T)); P.push(curve.getPoint(1));
    const D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + P[i].distanceTo(P[i - 1])); out.push({ P, D, L: D[D.length - 1], v: L.v, kinds: L.kinds, stops: mark.map(([i, s]) => ({ d: D[i * sub], s })) });
  }
  return out;
}
// A ferry terminal at each stop: floating pontoon held by tall piles, white folded roof, name board, people waiting, and a covered bridge to the bank.
export function buildTerminals(scene, docks, hAt, isLand) {
  const P = [], list = Object.values(docks).filter(d => !d.end && !d.model), q0 = LITE ? 0.5 : 1, tex = document.createElement('canvas'); tex.width = 512 * q0; tex.height = 64 * 16 * q0; const g = tex.getContext('2d'); g.scale(q0, q0); g.fillStyle = '#12469a'; g.fillRect(0, 0, 512, 1024); const signs = [];
  list.forEach((d, n) => {
    const a = Math.atan2(d.hx, d.hz), M = new THREE.Matrix4(), sx = d.hz * d.out[0] - d.hx * d.out[1] > 0 ? 1 : -1, cx = d.x - d.out[0] * 6.7, cz = d.z - d.out[1] * 6.7, L = 25, Q = []; M.makeRotationY(a).setPosition(cx, 0, cz);      // local: z along the pontoon, x * sx towards the river
    Q.push(box(0, 0.45, 0, 5.4, 1.5, L, 0xa9adad), box(0, 1.22, 0, 5.2, 0.06, L - 0.2, 0xc9cbc6), box(sx * 2.55, 1.26, 0, 0.28, 0.05, L, YL)); for (const z of [-L / 2 + 0.2, L / 2 - 0.2]) Q.push(box(0, 0.6, z, 5.5, 0.5, 0.3, 0x22272b));
    for (const z of [-L / 2 + 1.2, -4, 4, L / 2 - 1.2]) { const x = -sx * 2.95; Q.push(rod([x, -4, z], [x, 6.3, z], 0.36, 0x3b4146), tint(new THREE.ConeGeometry(0.42, 0.6, 10).translate(x, 6.6, z), WH)); }
    for (let i = -1; i <= 1; i++) { const z = i * 5.4; Q.push(slab([[z - 2.6, 4.0], [z, 4.9], [z + 2.6, 4.0], [z + 2.6, 3.88], [z, 4.76], [z - 2.6, 3.88]], -2.6, 2.5, WH)); for (const s of [-1.9, 1.9]) Q.push(rod([s, 1.2, z - 2.5], [s, 4, z - 2.5], 0.08, GR), rod([s, 1.2, z + 2.5], [s, 4, z + 2.5], 0.08, GR)); Q.push(box(-sx * 1.95, 2.25, z, 0.06, 1.5, 4.4, 0x9fc3cf), box(-sx * 1.4, 1.65, z, 0.5, 0.1, 3.4, SEAT)); }
    for (let i = 0; i < 9; i++) { const z = (i - 4) * 1.75 + (i * 37 % 10) * 0.07; const f = new THREE.Vector3((i % 3 - 1) * 0.9 + sx * 0.5, 1.25, z).applyMatrix4(M); extra.push([f.x, f.y, f.z, i * 2.3 + n]); }
    for (const q of Q) { q.applyMatrix4(M); P.push(q); }
    // the bridge to the bank: the shortest way to dry land
    let e = null; for (let r = 4; r < 90 && !e; r += 2) for (let k = -10; k <= 10; k++) { const b = Math.atan2(-d.out[0], -d.out[1]) + k * 0.12, x = cx + Math.sin(b) * r, z = cz + Math.cos(b) * r; if (isLand(x, z)) { e = [x + Math.sin(b) * 2, z + Math.cos(b) * 2]; break; } }
    if (e) { const s = [cx - d.out[0] * 2.4, 1.25, cz - d.out[1] * 2.4], y = Math.max(1.4, hAt(e[0], e[1])) + 0.1, l = Math.hypot(e[0] - s[0], e[1] - s[2]), tx = (e[0] - s[0]) / l, tz = (e[1] - s[2]) / l, m = Math.max(2, Math.round(l / 2.4)), at = (f, o, h) => [s[0] + tx * l * f - tz * o, s[1] + (y - s[1]) * f + h, s[2] + tz * l * f + tx * o]; d.br = { s, e: [e[0], y, e[1]] }; 
      P.push(tint(strip(at(0, -1.2, 0), at(1, -1.2, 0), at(1, 1.2, 0), at(0, 1.2, 0)), 0xb9bcb8), tint(strip(at(0, -1.2, -0.25), at(1, -1.2, -0.25), at(1, 1.2, -0.25), at(0, 1.2, -0.25)), GR));
      for (const o of [-1.2, 1.2]) { P.push(rod(at(0, o, 0), at(1, o, 0), 0.1, WH), rod(at(0, o, 2.3), at(1, o, 2.3), 0.07, WH), rod(at(0, o, 1.05), at(1, o, 1.05), 0.04, WH)); for (let i = 0; i <= m; i++) { P.push(rod(at(i / m, o, 0), at(i / m, o, 2.3), 0.05, WH)); if (i < m) P.push(rod(at(i / m, o, i % 2 ? 2.3 : 0), at((i + 1) / m, o, i % 2 ? 0 : 2.3), 0.04, WH)); } }
      for (let f = 14 / l; f < 0.95; f += 14 / l) { const q = at(f, 0, 0); P.push(rod([q[0], -4, q[2]], [q[0], q[1] - 0.2, q[2]], 0.3, 0x6c7377)); } }
    g.fillStyle = '#fff'; let fs = 44; do g.font = `bold ${fs--}px Arial`; while (g.measureText(d.n).width > 480); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(d.n, 256, n * 64 + 34); for (const f of [1, -1]) { const q = new THREE.PlaneGeometry(5.2, 0.65), uv = q.attributes.uv; for (let i = 0; i < 4; i++) uv.setY(i, 1 - (n + 1 - uv.getY(i)) / 16); q.rotateY(f * Math.PI / 2); q.translate(f === sx ? sx * 2.62 : -sx * 2.7, 4.0, 0); q.applyMatrix4(M); signs.push(q); }
  });
  if (!P.length) return; const strip0 = P.map(q => { if (!q.attributes.normal) q.computeVertexNormals(); return q; }), m = new THREE.Mesh(mergeGeometries(strip0), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; m.name = 'ferry terminals'; scene.add(m);
  const t = new THREE.CanvasTexture(tex); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; settle(t); scene.add(new THREE.Mesh(mergeGeometries(signs), new THREE.MeshBasicMaterial({ map: t, color: 0xc8c8c8 })));
}
const strip = (a, b, c, d) => quad(a, b, c, d);
