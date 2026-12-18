// Schools, state and private, in the built suburbs. Where they are, their names and which of the game's buildings stand on their grounds: src/schooldata.js (tools/make_schools.py).
// Those buildings are not drawn as plain blocks (prepSchools for the first map, schoolCut for the suburb packs); here they are built as school buildings on the same outlines:
// state schools in painted timber and render with metal roofs, private schools in brick with dark roofs; classroom windows in rows, a verandah along the long side,
// and by the street a name sign and a flagpole. One mesh for the schools of each square of 1.5 km, made when the view comes near.
import * as THREE from 'three';
import { hAt } from './world.js';
import { SCHOOLS } from './schooldata.js';

const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const inPoly = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) if ((P[i + 1] > z) !== (P[j + 1] > z) && x < (P[j] - P[i]) * (z - P[i + 1]) / (P[j + 1] - P[i + 1]) + P[i]) c = !c; return c; };
const nearEdge = (P, x, z, r) => { for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) { const ax = P[j], az = P[j + 1], dx = P[i] - ax, dz = P[i + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(ax + dx * t - x, az + dz * t - z) < r) return true; } return false; };
// every building: { P: outline (x, z, x, z ...), h, core, box, sc: its school, on: built here }
const ALL = []; for (const sc of SCHOOLS) { sc.B = sc.b.map(a => { const P = a.slice(2); let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, cx = 0, cz = 0; for (let i = 0; i < P.length; i += 2) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); z0 = Math.min(z0, P[i + 1]); z1 = Math.max(z1, P[i + 1]); cx += P[i]; cz += P[i + 1]; } const q = { P, h: a[0], core: a[1], x0, z0, x1, z1, cx: cx / (P.length / 2), cz: cz / (P.length / 2), sc, on: true }; ALL.push(q); return q; }); }
const CELL = 100, GR = new Map(); for (const q of ALL) for (let i = Math.floor((q.x0 - 1) / CELL); i <= Math.floor((q.x1 + 1) / CELL); i++) for (let j = Math.floor((q.z0 - 1) / CELL); j <= Math.floor((q.z1 + 1) / CELL); j++) { const k = i + ',' + j; let l = GR.get(k); if (!l) GR.set(k, l = []); l.push(q); }

// The first map: a building on a school ground is not drawn as a plain block. One that is already something else (a landmark) stays as it is, and is not built here.
export function prepSchools(S) {
  const by = new Map(); for (const q of ALL) if (q.core) { const k = Math.round(q.cx / 4) + ',' + Math.round(q.cz / 4); let l = by.get(k); if (!l) by.set(k, l = []); l.push(q); q.on = false; }
  for (const b of S.buildings) { if (!b.p?.length) continue; let x = 0, z = 0; for (const p of b.p) { x += p[0]; z += p[1]; } x /= b.p.length; z /= b.p.length; const i0 = Math.round(x / 4), j0 = Math.round(z / 4);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of by.get((i0 + i) + ',' + (j0 + j)) || []) if (Math.abs(q.cx - x) < 1.2 && Math.abs(q.cz - z) < 1.2 && !q.on && !b.lm) { b.lm = 1; q.on = true; } }
  S.schools = SCHOOLS;
}
// A suburb pack (packs.js): the triangles of the plain blocks that stand on school grounds are left out. pos: the corners (x, y, z), idx: the triangles. Gives the triangles to keep.
export function schoolCut(box, pos, idx) {
  const L = new Set(); for (let i = Math.floor((box.x0 - 2) / CELL); i <= Math.floor((box.x1 + 2) / CELL); i++) for (let j = Math.floor((box.z0 - 2) / CELL); j <= Math.floor((box.z1 + 2) / CELL); j++) for (const q of GR.get(i + ',' + j) || []) if (!q.core) L.add(q); if (!L.size) return idx;
  const n = pos.length / 3, hit = new Uint8Array(n); let any = false;
  let X0 = 1e9, Z0 = 1e9, X1 = -1e9, Z1 = -1e9; for (const q of L) { X0 = Math.min(X0, q.x0 - 1); Z0 = Math.min(Z0, q.z0 - 1); X1 = Math.max(X1, q.x1 + 1); Z1 = Math.max(Z1, q.z1 + 1); }
  for (let i = 0; i < n; i++) { const x = pos[i * 3], z = pos[i * 3 + 2]; if (x < X0 || x > X1 || z < Z0 || z > Z1) continue; for (const q of L) if (x > q.x0 - 1 && x < q.x1 + 1 && z > q.z0 - 1 && z < q.z1 + 1 && (inPoly(q.P, x, z) || nearEdge(q.P, x, z, 0.9))) { hit[i] = 1; any = true; break; } } if (!any) return idx;
  const out = new idx.constructor(idx.length); let k = 0; for (let i = 0; i < idx.length; i += 3) { const a = idx[i], b = idx[i + 1], c = idx[i + 2]; if (hit[a] && hit[b] && hit[c]) continue; out[k++] = a; out[k++] = b; out[k++] = c; } return k === idx.length ? idx : out.subarray(0, k);
}

// ---- the models
class Buf {
  constructor() { this.p = []; this.n = []; this.c = []; this.f = []; this.flag = 0; this.col = new THREE.Color(); }
  tri(a, b, c, hex, k = 1) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1; this.col.set(hex).multiplyScalar(k); for (const q of [a, b, c]) { this.p.push(q[0], q[1], q[2]); this.n.push(nx / l, ny / l, nz / l); this.c.push(this.col.r, this.col.g, this.col.b); this.f.push(this.flag); } }
  quad(a, b, c, d, hex, k = 1) { this.tri(a, b, c, hex, k); this.tri(a, c, d, hex, k); }
  box(x, y, z, sx, sy, sz, hex, cs = 1, sn = 0) { const P = (a, h, b) => [x + a * cs - b * sn, y + h, z + a * sn + b * cs], x0 = -sx / 2, x1 = sx / 2, z0 = -sz / 2, z1 = sz / 2, A = P(x0, 0, z0), B = P(x1, 0, z0), C = P(x1, 0, z1), D = P(x0, 0, z1), E = P(x0, sy, z0), F = P(x1, sy, z0), G = P(x1, sy, z1), H = P(x0, sy, z1);
    this.quad(E, H, G, F, hex); this.quad(A, E, F, B, hex, 0.9); this.quad(D, C, G, H, hex, 0.9); this.quad(A, D, H, E, hex, 0.82); this.quad(B, F, G, C, hex, 0.82); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('sf', new THREE.Float32BufferAttribute(this.f, 1)); g.computeBoundingSphere(); return g; }
}
// colours: walls, trim, roof, and the school's own colour (sign, doors, verandah posts)
const STATE = [[0xe6dcc0, 0xf4f0e4, 0x5d7a62, 0x1f5a3a], [0xd9dfe0, 0xf2f2ee, 0x8a3d38, 0x7a1f2a], [0xe9e2cf, 0xf6f3ea, 0x6f7c86, 0x1d3f72], [0xd3dccb, 0xf0efe6, 0x7b8a84, 0x245c5a], [0xead7b8, 0xf5efe2, 0x9a4b3a, 0x8a3a12]];
const PRIVATE = [[0xa0563f, 0xd9c9a8, 0x3c4046, 0x1c2a52], [0x8c4a3a, 0xe3d6b8, 0x4a3b36, 0x5a1626], [0xb39270, 0xe9dfc8, 0x3f4a4f, 0x1f4a34], [0x9a5f48, 0xdccdb0, 0x565a60, 0x33254f]];
const GLASS = 0x2a3a48, FRAME = 0xf0eee6;
function building(q, pal, o, seed) {
  let P = q.P, n = P.length / 2, ar = 0; for (let i = 0, j = n - 1; i < n; j = i++) ar += P[j * 2] * P[i * 2 + 1] - P[i * 2] * P[j * 2 + 1];
  { let bi = 0, bl = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n, l = Math.hypot(P[j * 2] - P[i * 2], P[j * 2 + 1] - P[i * 2 + 1]); if (l > bl) { bl = l; bi = i; } } const j = (bi + 1) % n, tx = (P[j * 2] - P[bi * 2]) / bl, tz = (P[j * 2 + 1] - P[bi * 2 + 1]) / bl;
    if (inPoly(P, (P[bi * 2] + P[j * 2]) / 2 + tz * 0.4, (P[bi * 2 + 1] + P[j * 2 + 1]) / 2 - tx * 0.4)) { const R = []; for (let i = n - 1; i >= 0; i--) R.push(P[i * 2], P[i * 2 + 1]); P = R; } }      // (so that (tz, -tx) of each edge points outside)
  let y0 = 1e9, y1 = -1e9; for (let i = 0; i < n; i++) { const y = hAt(P[i * 2], P[i * 2 + 1]); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const base = y1 + 0.05, storeys = Math.max(1, Math.min(6, Math.round(q.h / 3.4))), sh = Math.max(2.9, Math.min(3.6, q.h / storeys));
  const [wall, trim, roof, own] = pal, big = Math.abs(ar) / 2 > 900, wallH = storeys * sh, wc = hash(seed, 3.1) < 0.3 && !big ? trim : wall;
  // the four-cornered ones get a pitched roof, the others a flat one behind a rim
  let rect = null; { let best = null; for (let i = 0; i < n; i++) { const j = (i + 1) % n, l = Math.hypot(P[j * 2] - P[i * 2], P[j * 2 + 1] - P[i * 2 + 1]); if (l < 2) continue; const c = (P[j * 2] - P[i * 2]) / l, s2 = (P[j * 2 + 1] - P[i * 2 + 1]) / l; let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (let k = 0; k < n; k++) { const u = P[k * 2] * c + P[k * 2 + 1] * s2, v = -P[k * 2] * s2 + P[k * 2 + 1] * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); } const A = (u1 - u0) * (v1 - v0); if (!best || A < best.A) best = { A, c, s: s2, u0, u1, v0, v1 }; }
    if (best && Math.abs(ar) / 2 > best.A * 0.86 && Math.min(best.u1 - best.u0, best.v1 - best.v0) < 17) { const { c, s: s2, u0, u1, v0, v1 } = best, C = (u, v) => [u * c - v * s2, u * s2 + v * c], long = u1 - u0 >= v1 - v0; rect = long ? [C(u0, v0), C(u1, v0), C(u1, v1), C(u0, v1)] : [C(u0, v1), C(u0, v0), C(u1, v0), C(u1, v1)]; } }
  // the Queensland state school classroom: painted weatherboards, louvres, a verandah, and often raised on stumps with the playground running under it
  const timber = !q.sc.t && !!rect && storeys <= 2 && hash(seed, 9.3) < (q.sc.l === 0 ? 0.9 : 0.55), high = timber && storeys === 1 && hash(seed, 2.9) < 0.6, floor = high ? base + 2.3 : base, top = floor + wallH;
  if (high) { const [A, B, C] = rect, l = Math.hypot(B[0] - A[0], B[1] - A[1]), w = Math.hypot(C[0] - B[0], C[1] - B[1]), nu = Math.max(2, Math.round(l / 3) + 1), nv = Math.max(2, Math.round(w / 3.5) + 1), ux = (B[0] - A[0]) / l, uz = (B[1] - A[1]) / l, vx = (C[0] - B[0]) / w, vz = (C[1] - B[1]) / w;
    for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) { const u = 0.15 + a / (nu - 1) * (l - 0.3), v = 0.15 + b / (nv - 1) * (w - 0.3), x = A[0] + ux * u + vx * v, z = A[1] + uz * u + vz * v; o.box(x, y0 - 0.3, z, 0.22, floor - y0 + 0.3, 0.22, 0x8a8478, ux, uz); } }
  let longest = 0, li = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n, l = Math.hypot(P[j * 2] - P[i * 2], P[j * 2 + 1] - P[i * 2 + 1]); if (l > longest) { longest = l; li = i; } }
  const ver = !big && longest > 12 && storeys <= 3 && (timber || hash(seed, 7.7) < 0.75) ? li : -1;      // a verandah along the long side
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, ax = P[i * 2], az = P[i * 2 + 1], bx = P[j * 2], bz = P[j * 2 + 1], l = Math.hypot(bx - ax, bz - az); if (l < 0.3) continue; const tx = (bx - ax) / l, tz = (bz - az) / l, nx = tz, nz = -tx, k = 0.82 + 0.18 * Math.abs(nx * 0.5 + nz * 0.8);
    o.flag = timber ? 1 : 0; o.quad([ax, high ? floor - 0.25 : y0 - 0.6, az], [bx, high ? floor - 0.25 : y0 - 0.6, bz], [bx, top, bz], [ax, top, az], wc, k); o.flag = 0;
    if (!timber) o.quad([ax + nx * 0.03, y0 - 0.6, az + nz * 0.03], [bx + nx * 0.03, y0 - 0.6, bz + nz * 0.03], [bx + nx * 0.03, base + 0.5, bz + nz * 0.03], [ax + nx * 0.03, base + 0.5, az + nz * 0.03], pal === q.sc.pal && q.sc.t ? 0x6b6258 : 0x8a8478, k);      // the plinth
    if (l < 3.2) continue; const W = 1.7, step = 2.9, cnt = Math.max(1, Math.floor((l - 1.2) / step)), off = (l - cnt * step) / 2 + (step - W) / 2, e = 0.06;
    for (let s = 0; s < storeys; s++) { const wy = floor + s * sh + 1.0, wh = Math.min(1.5, sh - 1.5);
      for (let c = 0; c < cnt; c++) { const u0 = off + c * step, u1 = u0 + W, door = s === 0 && (c * 7 + i * 3 + Math.floor(seed * 9)) % 6 === 0 && i === ver; const y = door ? floor + s * sh * 0 + 0.08 : wy, hh = door ? 2.15 : wh, p = (u, yy, d) => [ax + tx * u + nx * d, yy, az + tz * u + nz * d];
        o.quad(p(u0 - 0.07, y - 0.07, e), p(u1 + 0.07, y - 0.07, e), p(u1 + 0.07, y + hh + 0.07, e), p(u0 - 0.07, y + hh + 0.07, e), door ? own : FRAME, k);
        if (door) continue; if (timber && (c + i) % 2 === 0) { o.flag = 2; o.quad(p(u0, y - 0.25, e * 2), p(u1, y - 0.25, e * 2), p(u1, y + hh, e * 2), p(u0, y + hh, e * 2), 0x9fb4bc, k); o.flag = 0; continue; }      // a bank of louvres
        const m = (u0 + u1) / 2; o.quad(p(u0, y, e * 2), p(m - 0.03, y, e * 2), p(m - 0.03, y + hh, e * 2), p(u0, y + hh, e * 2), GLASS, k); o.quad(p(m + 0.03, y, e * 2), p(u1, y, e * 2), p(u1, y + hh, e * 2), p(m + 0.03, y + hh, e * 2), GLASS, k); } }
    if (i === ver) for (let s = 0; s < storeys; s++) {      // the verandah: a floor and rail upstairs, a roof over the top one, posts
      const D = 2.3, yy = floor + (s + 1) * sh, p = (u, y, d) => [ax + tx * u + nx * d, y, az + tz * u + nz * d];
      if (s === storeys - 1) o.quad(p(-0.2, yy + 0.25, 0), p(l + 0.2, yy + 0.25, 0), p(l + 0.2, yy - 0.3, D + 0.3), p(-0.2, yy - 0.3, D + 0.3), roof, 0.95); else { o.quad(p(0, yy, 0), p(l, yy, 0), p(l, yy, D), p(0, yy, D), 0x8a8880); o.quad(p(0, yy - 0.2, D), p(l, yy - 0.2, D), p(l, yy, D), p(0, yy, D), trim, 0.9); o.quad(p(0, yy + 0.95, D), p(l, yy + 0.95, D), p(l, yy + 1.02, D), p(0, yy + 1.02, D), own); o.quad(p(0, yy + 0.15, D), p(l, yy + 0.15, D), p(l, yy + 0.85, D), p(0, yy + 0.85, D), trim, 0.8); }
      const np = Math.max(2, Math.round(l / 3.6) + 1); for (let c = 0; c < np; c++) { const u = c / (np - 1) * l, a = p(u - 0.07, s ? floor + s * sh : y0 - 0.3, D), b = p(u + 0.07, s ? floor + s * sh : y0 - 0.3, D); o.quad(a, b, [b[0], yy - 0.3, b[2]], [a[0], yy - 0.3, a[2]], own, 0.9); }
      if (s === 0) { o.quad(p(0, floor + 0.04, 0), p(l, floor + 0.04, 0), p(l, floor + 0.04, D), p(0, floor + 0.04, D), high ? 0x8a8880 : 0x9a968c);
        if (high) { o.quad(p(0, floor - 0.2, D), p(l, floor - 0.2, D), p(l, floor + 0.04, D), p(0, floor + 0.04, D), trim, 0.9); o.quad(p(0, floor + 0.95, D), p(l, floor + 0.95, D), p(l, floor + 1.02, D), p(0, floor + 1.02, D), own); o.quad(p(0, floor + 0.15, D), p(l, floor + 0.15, D), p(l, floor + 0.85, D), p(0, floor + 0.85, D), trim, 0.8);
          for (let st = 0; st < 12; st++) { const hh = (floor - y0) * (1 - (st + 1) / 12); o.quad(p(l + 0.05 + st * 0.28, y0 + hh, 0.3), p(l + 0.33 + st * 0.28, y0 + hh, 0.3), p(l + 0.33 + st * 0.28, y0 + hh, 1.6), p(l + 0.05 + st * 0.28, y0 + hh, 1.6), 0x9a968c, 1 - st * 0.02); } } }
    }
  }
  if (rect !== null) {      // hip roof with eaves
    const [A, B, C] = rect, w = Math.hypot(C[0] - B[0], C[1] - B[1]), l = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / l, uz = (B[1] - A[1]) / l, vx = (C[0] - B[0]) / w, vz = (C[1] - B[1]) / w, ov = 0.55, rh = Math.min(2.6, w * 0.26), ins = Math.min(w / 2, l / 2 - 0.2),
      E = (u, v, y) => [A[0] + ux * u + vx * v, y, A[1] + uz * u + vz * v], e0 = E(-ov, -ov, top - 0.12), e1 = E(l + ov, -ov, top - 0.12), e2 = E(l + ov, w + ov, top - 0.12), e3 = E(-ov, w + ov, top - 0.12), r0 = E(ins, w / 2, top + rh), r1 = E(l - ins, w / 2, top + rh), gable = hash(seed, 5.5) < 0.45;
    if (gable) { const g0 = E(-ov, w / 2, top + rh), g1 = E(l + ov, w / 2, top + rh); o.quad(e0, e1, g1, g0, roof); o.quad(e2, e3, g0, g1, roof, 0.88); o.tri(E(0, 0, top), E(0, w, top), E(0, w / 2, top + rh), wc, 0.9); o.tri(E(l, 0, top), E(l, w / 2, top + rh), E(l, w, top), wc, 0.9); }
    else { o.quad(e0, e1, r1, r0, roof); o.quad(e2, e3, r0, r1, roof, 0.88); o.tri(e3, e0, r0, roof, 0.8); o.tri(e1, e2, r1, roof, 0.94); }
  } else {
    const pts = []; for (let i = 0; i < n; i++) pts.push(new THREE.Vector2(P[i * 2], P[i * 2 + 1])); const T = THREE.ShapeUtils.triangulateShape(pts, []), fr = big ? 0x9aa0a2 : roof;
    for (const [a, b, c] of T) o.tri([pts[a].x, top - 0.02, pts[a].y], [pts[c].x, top - 0.02, pts[c].y], [pts[b].x, top - 0.02, pts[b].y], fr, 0.9);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; o.quad([P[i * 2], top - 0.02, P[i * 2 + 1]], [P[j * 2], top - 0.02, P[j * 2 + 1]], [P[j * 2], top + 0.45, P[j * 2 + 1]], [P[i * 2], top + 0.45, P[i * 2 + 1]], trim, 0.92); }
  }
}
// the name sign by the street (a low wall with the name on both sides) and the flagpole beside it
function sign(sc, o, t, row) {
  const [x, z, yaw, nx, nz] = sc.s, cs = Math.cos(yaw), sn = Math.sin(yaw), y = hAt(x, z), own = sc.pal[3], Wd = 5.2, Ht = 1.5;
  o.box(x, y - 0.3, z, Wd + 0.5, 0.75, 0.7, sc.t ? 0x8c4a3a : 0xb8b2a4, cs, sn); o.box(x, y + 0.45, z, Wd, Ht, 0.3, own, cs, sn); o.box(x, y + 0.45 + Ht, z, Wd + 0.2, 0.1, 0.4, 0xe9e4d6, cs, sn);
  for (const s of [1, -1]) { const d = 0.16 * s, P = (u, h) => [x + u * cs * s - d * sn, y + 0.45 + h, z + u * sn * s + d * cs]; t.p.push(...P(-Wd / 2 + 0.15, 0.2), ...P(Wd / 2 - 0.15, 0.2), ...P(Wd / 2 - 0.15, Ht - 0.15), ...P(-Wd / 2 + 0.15, 0.2), ...P(Wd / 2 - 0.15, Ht - 0.15), ...P(-Wd / 2 + 0.15, Ht - 0.15)); t.uv.push(0, row[0], 1, row[0], 1, row[1], 0, row[0], 1, row[1], 0, row[1]); for (let i = 0; i < 6; i++) t.n.push(-sn * s, 0, cs * s); }
  const fx = x + cs * (Wd / 2 + 1.6) + nx * 0.8, fz = z + sn * (Wd / 2 + 1.6) + nz * 0.8, fy = hAt(fx, fz); o.box(fx, fy, fz, 0.1, 8.5, 0.1, 0xd8dadc); o.quad([fx + 0.05, fy + 7.2, fz], [fx + 1.75, fy + 7.2, fz], [fx + 1.75, fy + 8.3, fz], [fx + 0.05, fy + 8.3, fz], own);
}
const wrap = (g, text, max) => { const out = []; let line = ''; for (const w of text.split(' ')) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > max && line) { out.push(line); line = w; } else line = t; } if (line) out.push(line); return out; };

export function buildSchools(APP) {
  const root = new THREE.Group(); root.name = 'schools'; APP.scene.add(root); const K = APP.schools = { root, count: 0, bad: 0, list: SCHOOLS };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.02, side: THREE.DoubleSide });
  mat.onBeforeCompile = s => {      // weatherboards (mark 1): a shadow line under every plank; louvres (mark 2): glass blades, each tilted
    s.vertexShader = 'attribute float sf; varying float vSf; varying float vSy;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSf = sf; vSy = position.y;');
    s.fragmentShader = 'varying float vSf; varying float vSy;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      if (vSf > 0.5) { float per = vSf > 1.5 ? 0.16 : 0.19, f = fract(vSy / per), w = 1.0 - smoothstep(0.25 * per, 0.8 * per, fwidth(vSy));
        if (vSf > 1.5) diffuseColor.rgb = mix(diffuseColor.rgb * 0.62, mix(vec3(0.10, 0.14, 0.18), diffuseColor.rgb * 1.08, smoothstep(0.0, 0.85, f)) * (1.0 - 0.7 * step(0.9, f)), w);
        else diffuseColor.rgb *= mix(0.95, 0.72 + 0.28 * smoothstep(0.0, 0.16, f) + 0.05 * step(0.6, f), w); }`);
  };
  SCHOOLS.forEach((sc, i) => { const h = hash(sc.g[0], sc.g[1]); sc.pal = (sc.t ? PRIVATE : STATE)[Math.floor(h * (sc.t ? PRIVATE : STATE).length)]; sc.seed = h; let x = 0, z = 0; for (const q of sc.B) { x += q.cx; z += q.cz; } sc.x = x / sc.B.length; sc.z = z / sc.B.length; });
  const SQ = 1500, by = new Map(); for (const sc of SCHOOLS) { const k = Math.floor(sc.x / SQ) + ',' + Math.floor(sc.z / SQ); let g = by.get(k); if (!g) by.set(k, g = { x: (Math.floor(sc.x / SQ) + 0.5) * SQ, z: (Math.floor(sc.z / SQ) + 0.5) * SQ, l: [], o: null }); g.l.push(sc); }
  K.by = by;
  const make = g => {
    const o = new Buf(), t = { p: [], n: [], uv: [] }, withSign = g.l.filter(sc => sc.s), rows = Math.max(1, withSign.length), cv = document.createElement('canvas'); cv.width = 512; cv.height = 128 * rows; const c = cv.getContext('2d');
    withSign.forEach((sc, i) => { const y = i * 128; c.fillStyle = '#' + new THREE.Color(sc.pal[3]).getHexString(); c.fillRect(0, y, 512, 128); c.fillStyle = sc.t ? '#e8d9a0' : '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle'; let size = 46, lines; do { c.font = '600 ' + size + 'px Georgia, serif'; lines = wrap(c, sc.n, 480); size -= 4; } while (lines.length * (size + 10) > 112 && size > 14); lines.forEach((l, k) => c.fillText(l, 256, y + 64 + (k - (lines.length - 1) / 2) * (size + 10)));
      sign(sc, o, t, [1 - (y + 128) / cv.height, 1 - y / cv.height]); });
    for (const sc of g.l) { sc.B.forEach((q, i) => { if (q.on) try { building(q, sc.pal, o, sc.seed + i * 0.37); } catch (e) { if (!K.bad++) console.error('a school building not built', sc.n, e); } }); K.count++; }
    const A = new THREE.Mesh(o.geo(), mat); A.castShadow = A.receiveShadow = true; g.o = new THREE.Group(); g.o.add(A);
    if (t.p.length) { const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(t.p, 3)); tg.setAttribute('normal', new THREE.Float32BufferAttribute(t.n, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(t.uv, 2)); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; g.o.add(new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ map: tx, roughness: 0.8 }))); }
    g.o.traverse(m => { m.matrixAutoUpdate = false; }); root.add(g.o);
  };
  let wait = 0; APP.hooks.tick.push(() => { if (wait-- > 0) return; wait = 5; const p = APP.camera.position; let best = null, bd = 1e9;      // the nearest square that is not made yet, one at a time
    for (const g of by.values()) { const d = Math.hypot(g.x - p.x, g.z - p.z) - SQ * 0.71, near = d < 4200 && p.y < 4500; if (near && !g.o && d < bd) { bd = d; best = g; } if (g.o) g.o.visible = near; }
    if (best) { try { make(best); } catch (e) { console.error('schools of one square not built', e); best.o = new THREE.Group(); } } });
  return K;
}
