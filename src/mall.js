// Queen Street Mall after photographs: stone paving from shop to shop, the tall steel and glass canopy where Albert Street crosses, louvred awnings,
// raised garden beds with timber seats under tall trees, the long red bench, the covered stage, light poles, and the coloured front of the Wintergarden.
import * as THREE from 'three';
import { hAt, resample, roadLift } from './world.js';
import { Kit, inPoly } from './tipkit.js';
import { LITE, pick, settle } from './device.js';

const STEEL = 0xb9bec2, DARK = 0x3a3f43, STONE = 0x4c4d4e, WOOD = 0x8a4f30, RED = 0xa8412c;
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const line = p => { const D = [0]; for (let i = 1; i < p.length; i++) D.push(D[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const L = D[D.length - 1];      // o = metres to the south-east side
  const raw = d => { let i = 0; while (i < p.length - 2 && D[i + 1] < d) i++; const f = (d - D[i]) / (D[i + 1] - D[i] || 1), a = p[i], b = p[i + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; };
  return { L, at(d) { const a = raw(d - 9), b = raw(d + 9), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], c = raw(d); return { x: c[0], z: c[1], tx: t[0], tz: t[1], nx: -t[1], nz: t[0] }; } }; };
const find = S => { const q = S.roads.find(r => r.k === 'pedestrian' && r.n === 'Queen Street' && r.p.length > 12 && r.p[0][0] < -320), a = S.roads.find(r => r.k === 'pedestrian' && r.n === 'Albert Street' && Math.abs(r.p[0][0] + 118) < 4); return q && a ? { q: line(q.p), a: line(a.p), lift: roadLift('pedestrian', S.roads.indexOf(q)) } : null; };
const X = 211;      // where Albert Street crosses, metres along the mall
// garden beds: [metres along, side, length, kind of tree]
const BEDS = []; for (let d = 14; d < 420; d += 21) for (const s of [-1, 1]) { const at = d + (s > 0 ? 0 : 10); if (Math.abs(at - X) < 27 || at > 108 && at < 142 || s < 0 && at > 218 && at < 268 || at > 414) continue; BEDS.push([at, s, 6.4, (at * 7 + s) % 3 < 1.4 ? 'broad' : 'poin']); }
const BED_O = 5.9;

export function mallTrees(S) {      // before the trees are planted
  const M = find(S); if (!M) return; S.mall = true;
  for (const [d, s, l, k] of BEDS) for (const e of l > 6 && !LITE ? [-1.9, 1.9] : [0]) { const q = M.q.at(d + e); S.trees.push([q.x + q.nx * BED_O * s, q.z + q.nz * BED_O * s, k === 'broad' ? 'broad' : 'gum', k === 'broad' ? 0.92 : 0.8]); }
}

function paving() {
  const N = pick(1024, 512, 256), c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), r = rng(41), u = N / 12;      // 12 m of stone
  for (let j = 0; j < 20; j++) for (let i = -1; i < 10; i++) { const w = 1.2, h = 0.6, x = (i + (j % 2) * 0.5) * w, y = j * h, v = 158 + r() * 24 | 0, dark = r() < 0.05; g.fillStyle = dark ? `rgb(${v - 42},${v - 41},${v - 38})` : `rgb(${v + 4},${v + 1},${v - 5})`; g.fillRect(x * u, y * u, w * u - 1, h * u - 1); }
  g.globalAlpha = 0.5; for (let i = 0; i < 5200; i++) { const v = r() < 0.5 ? 70 : 205; g.fillStyle = `rgba(${v},${v},${v},.18)`; g.fillRect(r() * N, r() * N, 1.6, 1.6); } g.globalAlpha = 1;
  g.fillStyle = '#4b4a49'; g.fillRect(0, 5.4 * u, N, 0.6 * u); g.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 20; i++) g.fillRect(i * 0.6 * u, 5.4 * u, 1, 0.6 * u);      // dark band across the mall
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return settle ? settle(t) || t : t;
}
// the coloured metal screen of the Wintergarden: leaves and wings in layers
function screenArt() {
  const W = pick(2048, 1024, 512), H = W / 4, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), r = rng(977), P = ['#e9e6dc', '#c9d6d8', '#8fb7bd', '#4f8f9a', '#d9a441', '#c2603a', '#7a8f4e', '#b7c48b', '#6b5f86', '#e2c9b0', '#37525c'];
  g.fillStyle = '#5c666a'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 1500; i++) { const x = r() * W, y = r() * H, s = H * (0.05 + r() * r() * 0.2), a = r() * 6.28; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = P[(r() * P.length) | 0]; g.globalAlpha = 0.8;
    for (const m of i % 4 ? [1] : [1, -1]) { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(s * 0.5, -s * 0.5 * m, s * 1.1, -s * 0.35 * m, s, 0); g.bezierCurveTo(s * 0.8, s * 0.18 * m, s * 0.4, s * 0.16 * m, 0, 0); g.fill(); }
    g.globalAlpha = 0.5; g.strokeStyle = '#2e3638'; g.lineWidth = Math.max(0.7, W / 1800); g.beginPath(); g.moveTo(0, 0); g.lineTo(s * 0.9, 0); g.stroke(); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function wordArt(rows) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 1024; const g = c.getContext('2d'); g.fillStyle = '#b3261c'; g.fillRect(0, 0, 256, 1024); g.strokeStyle = '#ffd9a0'; g.lineWidth = 10; g.strokeRect(14, 14, 228, 996); g.fillStyle = '#fff3df'; g.font = 'bold 150px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; [...rows].forEach((t, i) => g.fillText(t, 128, 110 + i * 162)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildMall(scene, S) {
  const M = find(S); if (!M) return null; const { q: Q, a: A, lift } = M, root = new THREE.Group(); root.name = 'mall'; scene.add(root);
  const near = S.buildings.filter(b => b.p.some(q => q[0] > -390 && q[0] < 40 && q[1] > 1440 && q[1] < 1800)), hit = (x, z) => near.some(b => b.c !== 'roof' && !(b.mh > 2) && inPoly(b.p, x, z));
  const K = new Kit(), F = new Kit(), G = new Kit(), glow = new Kit(), glass = new Kit(), r = rng(313), P = (l, d, o, y = 0) => { const q = l.at(d); const x = q.x + q.nx * o, z = q.z + q.nz * o; return [x, hAt(x, z) + lift + y, z]; }, yaw = (l, d) => { const q = l.at(d); return Math.atan2(q.tx, q.tz); };

  // ---- paving from wall to wall
  { const p = [], uv = [], ix = [], strip = (l, d0, d1, max, skip) => { const row = []; for (let d = d0; d <= d1 + 0.01; d += 3) { const q = l.at(d), e = s => { let o = 2.5; while (o < max && !hit(q.x + q.nx * (o + 0.5) * s, q.z + q.nz * (o + 0.5) * s)) o += 0.5; return o * s; }, a = e(-1), b = e(1), c = Math.max(...[-4, -2, 0, 2, 4].flatMap(t => [-3, 0, 3].map(u => hAt(q.x + q.tx * t + q.nx * u, q.z + q.tz * t + q.nz * u)))), R = []; for (let k = 0; k <= 8; k++) { const o = a + (b - a) * k / 8, x = q.x + q.nx * o, z = q.z + q.nz * o; R.push(p.length / 3); p.push(x, Math.max(hAt(x, z), Math.abs(o) < 4 ? c : -99) + lift + (skip ? 0.05 : 0.07), z); uv.push(o / 12 + 0.5, d / 12); } row.push(R); }
      for (let i = 0; i < row.length - 1; i++) for (let k = 0; k < 8; k++) { const [a, b, c, d] = [row[i][k], row[i][k + 1], row[i + 1][k + 1], row[i + 1][k]]; ix.push(a, b, c, a, c, d); } };
    strip(Q, -8, 428, 12.5); strip(A, 2, A.L - 2, 9.5, true);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; g.setIndex(ix); g.computeVertexNormals(); }
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: paving(), color: 0xffffff, roughness: 0.82 })); m.name = 'mall-paving'; m.receiveShadow = true; m.userData.cuttable = true; root.add(m); }

  // ---- garden beds with timber seats
  const bed = (d, s, l) => {
    const c = P(Q, d, BED_O * s), w = yaw(Q, d), y = c[1]; K.box(c[0], y - 0.4, c[2], 2.5, 0.95, l, w, STONE); G.box(c[0], y + 0.5, c[2], 2.2, 0.1, l - 0.3, w, 0x3d3226);
    for (let i = 0; i < pick(26, 12, 0); i++) { const q = P(Q, d + (r() - 0.5) * (l - 0.9), (BED_O + (r() - 0.5) * 1.7) * s), h = 0.25 + r() * 0.5, t = 0.16 + r() * 0.24; G.cone(q[0], y + 0.5, q[2], t * 0.5, t, h * 0.55, 5, [0x3c6a2c, 0x4f7f37, 0x2f5a33, 0x6b8f3e][(r() * 4) | 0]); G.cone(q[0], y + 0.5 + h * 0.55, q[2], t, 0.02, h * 0.45, 5, [0x4a7a35, 0x5f9142, 0x3a6a3c, 0xa8486a][(r() * 4) | 0]); }
    const b = P(Q, d, (BED_O - 1.52) * s); for (const e of [-0.2, 0, 0.2]) { const q = P(Q, d, (BED_O - 1.52 + e) * s); F.box(q[0], b[1] + 0.42, q[2], 0.17, 0.06, l * 0.8, w, WOOD); } for (const e of [-0.32, 0, 0.32]) { const q = P(Q, d + l * e, (BED_O - 1.52) * s); F.box(q[0], b[1] - 0.1, q[2], 0.5, 0.52, 0.08, w, DARK); }
  };
  for (const [d, s, l] of BEDS) bed(d, s, l);

  // ---- the long red bench beside Albert Street, in the sun
  { const n = 17, w = yaw(Q, X - 19); for (let e = 0; e < 5; e++) { const c = P(Q, X - 21, -8.4 + e * 0.2); F.box(c[0], P(Q, X - 21, -8)[1] + 0.42, c[2], 0.17, 0.08, n, w, RED); } for (let k = -2; k <= 2; k++) { const c = P(Q, X - 21 + k * 3.8, -8); F.box(c[0], c[1] - 0.1, c[2], 0.9, 0.52, 0.12, w, RED); } }

  // ---- the canopy over the crossing: a tilted steel and glass roof on leaning legs, with louvred wings hung below it
  const post = (d, o, h, d2, o2, y2, t = 0.24) => { const a = P(Q, d, o), b = P(Q, d2, o2); F.tube([[a[0], a[1] - 0.3, a[2]], [(a[0] + b[0]) / 2, a[1] + h, (a[2] + b[2]) / 2], [b[0], y2, b[2]]], [t, t * 1.15, t * 0.7], 10, 0xd9dcdd); };
  { const base = P(Q, X, 0)[1], L = 19, W = 12.5, y = (u, v) => base + 14 + u * 1.5 + v * 1.1, c = (u, v) => { const p = P(Q, X + u * L, v * W); return [p[0], y(u, v), p[2]]; };
    const bar = (a, b, t, hex = 0xc4c8ca) => F.tube([a, b], [t, t], 4, hex), n = 8, m = 12;
    for (let i = 0; i <= n; i++) bar(c(-1, i / n * 2 - 1), c(1, i / n * 2 - 1), i % 4 ? 0.07 : 0.2); for (let i = 0; i <= m; i++) bar(c(i / m * 2 - 1, -1), c(i / m * 2 - 1, 1), i % 4 ? 0.07 : 0.17);
    glass.quad(c(-1, -1), c(1, -1), c(1, 1), c(-1, 1), 0x8fc0c0);
    for (const s of [-1, 1]) for (const e of [-1, 1]) { const u = e * 0.55, v = s * 0.7; post(X + u * L * 0.9, v * W * 0.8, 6.2, X + e * L * 0.82, s * W * 0.86, y(e * 0.82, s * 0.86) - 0.1); const a = P(Q, X + u * L * 0.9, v * W * 0.8), t = c(e * 0.24, s * 0.4); F.tube([[a[0] + (t[0] - a[0]) * 0.12, a[1] + 5.2, a[2] + (t[2] - a[2]) * 0.12], t], [0.2, 0.13], 8, 0xd9dcdd); }
    // two dark louvred wings, each tilted its own way
    for (const [u0, u1, v0, v1, ya, yb] of [[-1.12, 0.1, -0.95, 0.15, 9.2, 12.2], [0.05, 1.15, 0.0, 1.02, 11.8, 9.0]]) { const k = pick(24, 14, 8), g = (f, v) => { const p = P(Q, X + (u0 + (u1 - u0) * f) * L, v * W); return [p[0], base + ya + (yb - ya) * f, p[2]]; };
      for (let i = 0; i <= k; i++) { const a = g(i / k, v0), b = g(i / k, v1); F.quad(a, b, [b[0], b[1] - 0.26, b[2]], [a[0], a[1] - 0.26, a[2]], 0x4b4d4c); F.quad([a[0], a[1] - 0.26, a[2]], [b[0], b[1] - 0.26, b[2]], b, a, 0x5f615f); const a2 = g((i + 0.55) / k, v0), b2 = g((i + 0.55) / k, v1); if (i < k) F.quad(a, b, b2, a2, 0x6b6d6a); }
      for (const v of [v0, (v0 + v1) / 2, v1]) F.tube([g(0, v), g(1, v)], [0.12, 0.12], 4, 0x8d9294); for (const f of [0.2, 0.8]) for (const v of [v0, v1]) { const a = g(f, v), u = u0 + (u1 - u0) * f; if (Math.abs(u) < 1 && Math.abs(v) < 1) F.tube([a, [a[0], y(u, v), a[2]]], [0.035, 0.035], 4, 0xd0d4d6); } }
    for (let i = 0; i < 6; i++) for (const v of [-0.5, 0.5]) { const p = c(i / 2.5 - 1, v); glow.box(p[0], p[1] - 0.3, p[2], 0.5, 0.08, 0.5, 0, 0xffffff); } }

  // ---- the covered stage between Uptown and the Queen Adelaide Building
  { const d = 125, s = 3.6, b = P(Q, d, s), w = yaw(Q, d); K.box(b[0], b[1] - 0.4, b[2], 7.5, 1.1, 11, w, 0x5b5d5f); F.box(b[0], b[1] + 0.7, b[2], 7.3, 0.05, 10.8, w, 0x6a4a34); const top = 10.2, n = 10;
    for (const u of [-1, 1]) for (const v of [-1, 1]) { const a = P(Q, d + u * 6.4, s + v * 4.3), t = P(Q, d + u * 5.2, s + v * 3.4); F.tube([[a[0], a[1] - 0.3, a[2]], [t[0], b[1] + top - 0.4, t[2]]], [0.2, 0.13], 8, 0xd9dcdd); }
    const arc = (i, u) => { const f = i / n * 2 - 1, p = P(Q, d + u * 8, s + f * 5.6); return [p[0], b[1] + top + (1 - f * f) * 1.6, p[2]]; }; for (let i = 0; i < n; i++) { K.quad(arc(i, -1), arc(i, 1), arc(i + 1, 1), arc(i + 1, -1), 0xe8e8e4); const dn = p => [p[0], p[1] - 0.14, p[2]]; K.quad(dn(arc(i + 1, -1)), dn(arc(i + 1, 1)), dn(arc(i, 1)), dn(arc(i, -1)), 0xc9ccca); } for (const u of [-1, -0.33, 0.33, 1]) for (let i = 0; i < n; i++) F.tube([arc(i, u), arc(i + 1, u)], [0.11, 0.11], 5, STEEL);
    for (const u of [-0.6, 0, 0.6]) { const p = P(Q, d + u * 8, s - 3); glow.box(p[0], b[1] + top - 0.5, p[2], 0.4, 0.25, 0.4, w, 0xffffff); } for (const u of [-1, 1]) { const p = P(Q, d + u * 4.6, s - 2.6); F.box(p[0], b[1] + 0.75, p[2], 0.7, 1.5, 0.6, w, 0x17181a); } }

  // ---- light poles down the middle line of each side, flags, blue direction posts, bins, screens, sun umbrellas
  for (let d = 4, i = 0; d < 424; d += 19, i++) { const s = i % 2 ? 1 : -1; if (Math.abs(d - X) < 20 || d > 112 && d < 138 || s < 0 && d > 220 && d < 268) continue; const a = P(Q, d, 3.4 * s), w = yaw(Q, d); F.tube([[a[0], a[1], a[2]], [a[0], a[1] + 9, a[2]]], [0.1, 0.07], 8, STEEL);
    for (const [h, e] of [[8.7, 0.5], [8.2, -0.5]]) { const p = P(Q, d + e, 3.4 * s); F.tube([[a[0], a[1] + h, a[2]], [p[0], a[1] + h + 0.1, p[2]]], [0.04, 0.04], 5, STEEL); glow.box(p[0], a[1] + h, p[2], 0.24, 0.16, 0.3, w, 0xffffff); }
    const f = P(Q, d + 0.42, 3.4 * s); F.box(f[0], a[1] + 4.6, f[2], 0.03, 2.1, 0.7, w, [0x1f8a9c, 0xd2542f, 0x6b3f86, 0xe0a52f][i % 4]); const bn = P(Q, d + 1.6, 3.9 * s); F.box(bn[0], bn[1], bn[2], 0.6, 1.15, 0.6, w, 0x2c3032); F.box(bn[0], bn[1] + 0.82, bn[2], 0.62, 0.16, 0.4, w, 0x0d0e0f); }
  for (const [d, s] of [[8, 1], [70, -1], [X - 30, 1], [X + 31, 1], [300, -1], [372, 1]]) { const a = P(Q, d, 2.9 * s), w = yaw(Q, d); F.box(a[0], a[1], a[2], 0.5, 2.3, 0.22, w, 0x1d6fa8); F.box(a[0], a[1] + 1.75, a[2], 0.52, 0.28, 0.24, w, 0xf2f2ee); }
  for (const [d, s] of [[40, 1], [160, -1], [345, 1]]) { const a = P(Q, d, 3.2 * s), w = yaw(Q, d); F.box(a[0], a[1], a[2], 1.3, 2.7, 0.3, w, 0x1a1c1e); for (const e of [-1, 1]) { const p = P(Q, d + e * 0.16, 3.2 * s); glow.box(p[0], a[1] + 0.6, p[2], 1.1, 1.9, 0.02, w, [0x3f8fb5, 0xd98a3a, 0x7fae5a][s > 0 ? d % 3 : 1]); } }
  for (const d of [270, 277, 284, 293, 300]) { const a = P(Q, d, -13.4), w = yaw(Q, d); if (hit(a[0], a[2])) continue; F.tube([[a[0], a[1], a[2]], [a[0], a[1] + 2.7, a[2]]], [0.04, 0.04], 6, 0xdadada); G.cone(a[0], a[1] + 2.3, a[2], 1.7, 0.06, 0.65, 8, 0xe9e1cf); F.cone(a[0], a[1] + 0.68, a[2], 0.45, 0.45, 0.05, 10, 0x8a6a4a); for (const k of [0, 2.1, 4.2]) F.box(a[0] + Math.cos(k) * 0.85, a[1], a[2] + Math.sin(k) * 0.85, 0.4, 0.46, 0.4, k, 0x33383b); }

  // ---- louvred awnings high on the shop fronts
  const wall = (d, s) => { const q = Q.at(d); for (let o = 3; o < 24; o += 0.25) if (hit(q.x + q.nx * o * s, q.z + q.nz * o * s)) return o; return 0; };
  const louvres = (d0, d1, s, y, out, hex) => { for (let d = d0; d < d1; d += 8) { const o = wall(d + 4, s); if (!o) continue; const n = pick(9, 6, 4); for (let i = 0; i < n; i++) { const a = P(Q, d + 0.2, (o - 0.3 - out * i / (n - 1)) * s), b = P(Q, Math.min(d1, d + 7.8), (o - 0.3 - out * i / (n - 1)) * s), h = hAt(a[0], a[2]) + lift + y + i * 0.13; F.tube([[a[0], h, a[2]], [b[0], h, b[2]]], [0.1, 0.1], 4, hex); } for (const e of [0.3, 7.7]) { const a = P(Q, d + e, (o - 0.1) * s), b = P(Q, d + e, (o - 0.4 - out) * s), h = hAt(a[0], a[2]) + lift + y; F.tube([[a[0], h - 0.1, a[2]], [b[0], h + n * 0.13, b[2]]], [0.1, 0.07], 5, 0x55595b); } } };
  louvres(300, 384, 1, 6.2, 4.4, DARK); louvres(340, 424, -1, 6.6, 3.6, 0x4a4e50); louvres(58, 106, 1, 7, 3.6, 0x4a4e50); louvres(108, 156, -1, 6.8, 3, DARK);

  // ---- the front of the Wintergarden and the Regent sign
  const pic = (tex, s, parts, rough = 0.7) => { const p = [], uv = [], ix = []; for (const [a, b, u0, u1] of parts) { const o = p.length / 3; p.push(a[0], a[1], a[2], b[0], a[1], b[2], b[0], b[1], b[2], a[0], b[1], a[2]); uv.push(u0, 0, u1, 0, u1, 1, u0, 1); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: rough, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0 })); m.castShadow = m.receiveShadow = true; m.userData.cuttable = true; root.add(m); return m; };
  const art = [], d0 = 301, d1 = 383, st = 8.2; for (let d = d0; d < d1 - 1; d += st) { const o = Math.min(wall(d, 1) || 99, wall(d + st, 1) || 99, wall(d + st / 2, 1) || 99); if (o > 30) continue; const k = Math.round((d - d0) / st), off = o - 0.5 - (k % 2) * 0.5, a = P(Q, d, off), b = P(Q, d + st, off), y = Math.min(a[1], b[1]); a[1] = y + 8.2; b[1] = y + 20.5 + (k % 3) * 0.9; art.push([a, b, (d - d0) / 82, (d + st - d0) / 82]); }
  const W = pic(screenArt(), 1, art); W.name = 'mall-screen';
  const rd = 292, ro = (wall(rd, 1) || 10) - 0.2, ra = P(Q, rd, ro), rb = P(Q, rd, ro - 2.1); ra[1] += 6; rb[1] = ra[1] + 9; const q0 = Q.at(rd), off = (p, k) => [p[0] + q0.tx * k, p[1], p[2] + q0.tz * k], R1 = pic(wordArt('REGENT'), 1, [[off(ra, 0.12), off(rb, 0.12), 0, 1], [off(rb, -0.12), off(ra, -0.12), 0, 1]], 0.5); R1.name = 'mall-regent'; R1.material.side = THREE.FrontSide;      // readable from both ends of the mall

  // ---- put it together
  const vc = o => new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, ...o }), add = (k, mat, name, sh = true) => { const m = k.mesh(mat, name, sh); m.userData.cuttable = true; root.add(m); return m; };
  add(K, vc({ roughness: 0.85 }), 'mall-stone'); add(F, vc({ roughness: 0.5, metalness: 0.25 }), 'mall-steel'); add(G, vc({ roughness: 0.95 }), 'mall-green');
  const gl = add(glass, vc({ roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.34, depthWrite: false }), 'mall-glass', false); gl.renderOrder = 2;
  const lm = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), lights = add(glow, lm, 'mall-lights', false);
  return { beds: BEDS.length, screens: art.length, update(night) { lm.color.setScalar(0.55 + night * 1.5); W.material.emissiveIntensity = night * 0.22; R1.material.emissiveIntensity = night * 0.9; }, at: (d, o) => P(Q, d, o), blocked: (x, z) => BEDS.some(([d, s]) => { const p = P(Q, d, BED_O * s); return Math.hypot(p[0] - x, p[2] - z) < 3; }) };
}
