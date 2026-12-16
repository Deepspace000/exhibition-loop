// Brisbane river bridges: structures built on top of the decks that world.js (roads) and track.js (rails) already draw.
//
// Real dimensions used (Queensland Heritage Register, Wikipedia, Structurae, Brisbane City Council, Austroads / WSP papers,
// Arup, SOFiSTiK, Dezeen; round figures where sources differ):
//  Story Bridge (1940): steel cantilever through-truss. Main bridge 446 m = 82.1 anchor arm + 3 x 93.9 (cantilever, suspended, cantilever)
//    + 82.1 anchor arm. Main span 281.7 m. Truss 47.3 m deep over the main piers (74 m above the river), clearance 30.4 m.
//    Four traffic lanes between the trusses, footways cantilevered outside. Grey steel.
//  Merivale Bridge (1978): double-track rail, two steel box tied arches, main span 133 m (132-133), total 877 m, concrete piers,
//    deck hung from the ribs by inclined wire-rope hangers (32 x 94.5 mm). White ribs. Arch rise ~22 m is a guess from photos.
//  Kurilpa Bridge (2009): pedestrian/cycle tensegrity mast-and-spar bridge, ~470 m long, 6.5 m wide, main span 120-128 m,
//    masts up to about 30 m, white steel. Only the horizontal spars are true tensegrity (floating compression struts).
//  Neville Bonner Bridge (2022): 320 m, 138 m tied arch span + 145 m cable-stay span, 75-77 m mast, crowning arch ~30 m above the river.
//    NOT BUILT: there is no deck for it in the map data (it lies on the southern edge, approx lat -27.4735, lon 153.0237).
//  Captain Cook Bridge (1972): 555 m precast post-tensioned concrete box girder, longest span 183 m. OUTSIDE the map (about lat -27.480).
//  William Jolly Bridge (1932): 3 arches over the river, ~72 m spans, concrete-encased steel, ~498 m long, two river piers + two bank pylons.
//  Go Between Bridge (2010): twin concrete box girders, 3 spans, 117 m main span (piers ~80 m from the banks), ~274-300 m.
//  Victoria Bridge (1969): precast prestressed concrete box girder, anchor-cantilevers + suspended span, main span 146.3 m, 313 m long;
//    now buses / pedestrians / cyclists only.
//  Goodwill Bridge (2001): lies south of the map edge, not built.
//
// Decks: a road bridge ribbon is at y = max(y0 + (y1-y0)*f, hAt) + 0.5 with y0, y1 = hAt0 at the ends of that road entry.
// roadFn() repeats that formula so everything here sits exactly on those ribbons.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hAt, resample, deckLine } from './world.js';

const UP = new THREE.Vector3(0, 1, 0);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
const BOX = new THREE.BoxGeometry(1, 1, 1);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ------------------------------------------------------------------ geometry bag
export class Bag {
  constructor() { this.g = []; }
  box(cx, cy, cz, sx, sy, sz, yaw = 0) {
    const g = BOX.clone(); _m.compose(_p.set(cx, cy, cz), _q.setFromAxisAngle(UP, yaw), _s.set(sx, sy, sz)); g.applyMatrix4(_m); this.g.push(g);
  }
  // box member from a to b: w = size sideways (horizontal), h = size in the other axis, ext = extra length
  beam(a, b, w, h, ext = 0) {
    _z.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = _z.length(); if (L < 1e-4) return; _z.divideScalar(L);
    _x.crossVectors(UP, _z); if (_x.lengthSq() < 1e-6) _x.set(1, 0, 0); else _x.normalize();
    _y.crossVectors(_z, _x);
    _m.makeBasis(_x, _y, _z); _q.setFromRotationMatrix(_m);
    const g = BOX.clone(); _m.compose(_p.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), _q, _s.set(w, h, L + ext)); g.applyMatrix4(_m); this.g.push(g);
  }
  cyl(a, b, rBot, rTop = rBot, seg = 5) {
    _z.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = _z.length(); if (L < 1e-4) return; _z.divideScalar(L);
    const g = new THREE.CylinderGeometry(rTop, rBot, L, seg, 1); _q.setFromUnitVectors(UP, _z);
    _m.compose(_p.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), _q, _s.set(1, 1, 1)); g.applyMatrix4(_m); this.g.push(g);
  }
  // square tapered pier: top w x l, bottom (w x l) * k, axis-aligned to yaw
  taper(cx, cz, y0, y1, w, l, k, yaw) {
    const g = new THREE.CylinderGeometry(0.70711, 0.70711 * k, y1 - y0, 4, 1); g.rotateY(Math.PI / 4);
    _m.compose(_p.set(cx, (y0 + y1) / 2, cz), _q.setFromAxisAngle(UP, yaw), _s.set(w, 1, l)); g.applyMatrix4(_m); this.g.push(g);
  }
  add(g) { this.g.push(g); }
  mesh(mat) {
    if (!this.g.length) return null;
    const m = new THREE.Mesh(mergeGeometries(this.g, false), mat); this.g = []; m.castShadow = m.receiveShadow = true; return m;
  }
}

// ------------------------------------------------------------------ a centre line with a height at every point
export function lineFn(P, w = 2) {     // P = [[x,y,z],...]
  const n = P.length, D = [0]; for (let i = 1; i < n; i++) D.push(D[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2]));
  const L = D[n - 1];
  const pos = d => {
    d = clamp(d, 0, L); let lo = 0, hi = n - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (D[mid] <= d) lo = mid; else hi = mid; }
    const f = D[hi] > D[lo] ? (d - D[lo]) / (D[hi] - D[lo]) : 0, a = P[lo], b = P[hi];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  };
  const at = d => {
    const c = pos(d), a = pos(d - 2), b = pos(d + 2); let tx = b[0] - a[0], tz = b[2] - a[2]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    return { x: c[0], y: c[1], z: c[2], tx, tz, nx: -tz, nz: tx };
  };
  return { L, at, w };
}
export const bridged = new Set();       // roads that get a bridge of their own here
const mine = (S, i) => { bridged.add(i); return roadFn(S, i); };
export function roadFn(S, idx) {       // same formula as world.js buildRoads / life.js
  const r = S.roads[idx], pts = resample(r.p, 5), n = pts.length, D = [0];
  for (let i = 1; i < n; i++) D.push(D[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const Y = deckLine(r, pts);
  return lineFn(pts.map((p, i) => [p[0], Math.max(Y[i], hAt(p[0], p[1])) + 0.5, p[1]]), r.w);
}
export function waterExt(rf) {         // first and last distance where the terrain is river bed
  let a = -1, b = -1; for (let d = 0; d <= rf.L; d += 2) { const p = rf.at(d); if (hAt(p.x, p.z) < 0.6) { if (a < 0) a = d; b = d; } }
  return [a, b];
}
function makeGroup(S, ids) {
  const rfs = ids.map(i => mine(S, i));
  const samples = rfs.map(rf => { const a = []; for (let d = 0; d <= rf.L; d += 2) { const p = rf.at(d); a.push([p.x, p.z, p.y, rf.w / 2]); } return a; });
  const cache = new Map();
  const lat = d => {          // lateral extent (relative to the first road) of everything in the group at station d
    const k = Math.round(d); if (cache.has(k)) return cache.get(k);
    const p = rfs[0].at(d); let lo = 1e9, hi = -1e9, ymin = 1e9;
    for (const arr of samples) for (const q of arr) {
      const dx = q[0] - p.x, dz = q[1] - p.z; if (Math.abs(dx * p.tx + dz * p.tz) > 3) continue;
      const off = dx * p.nx + dz * p.nz; lo = Math.min(lo, off - q[3]); hi = Math.max(hi, off + q[3]); ymin = Math.min(ymin, q[2]);
    }
    if (lo > hi) { lo = -rfs[0].w / 2; hi = rfs[0].w / 2; ymin = p.y; }
    const r = { lo, hi, ymin }; cache.set(k, r); return r;
  };
  return { rf: rfs[0], rfs, lat };
}

// things on the ground that a pier must not land on (streets and railways beneath a viaduct)
export function makeBlocker(S) {
  const cell = 8, m = new Map(), add = (x, z) => { const k = Math.floor(x / cell) * 100003 + Math.floor(z / cell); (m.get(k) || m.set(k, []).get(k)).push([x, z]); };
  for (const r of S.roads) { if (r.br || (r.layer || 0) < 0 || r.w < 4) continue; for (const q of resample(r.p, 6)) add(q[0], q[1]); }
  for (const r of S.rails) { if (r.kind === 'bridge' || r.kind === 'tunnel') continue; for (let i = 0; i < r.p.length; i++) add(r.p[i][0], r.p[i][2]); }
  return (x, z, rad) => { const gx = Math.floor(x / cell), gz = Math.floor(z / cell); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of m.get((gx + i) * 100003 + (gz + j)) || []) if (Math.hypot(q[0] - x, q[1] - z) < rad) return true; return false; };
}

// ------------------------------------------------------------------ sweeping a box section along a line
// lo/hi = lateral offsets, yTop/yBot = heights (numbers or fn(d, p)). skip(d0, d1) true leaves a gap.
export function sweepBox(bag, rf, d0, d1, lo, hi, yTop, yBot, step = 4, skip = null) {
  const f = v => typeof v === 'function' ? v : () => v; lo = f(lo); hi = f(hi); yTop = f(yTop); yBot = f(yBot);
  const n = Math.max(1, Math.ceil((d1 - d0) / step)), R = [];
  for (let i = 0; i <= n; i++) {
    const d = d0 + (d1 - d0) * i / n, p = rf.at(d), l = lo(d, p), h = hi(d, p);
    R.push({ d, a: [p.x + p.nx * l, p.z + p.nz * l], b: [p.x + p.nx * h, p.z + p.nz * h], yt: yTop(d, p), yb: yBot(d, p) });
  }
  const pos = [], idx = [];
  const quad = (v0, v1, v2, v3) => { const o = pos.length / 3; for (const v of [v0, v1, v2, v3]) pos.push(v[0], v[1], v[2]); idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  const V = (c, y) => [c[0], y, c[1]];
  const cap = (r, rev) => { const q = [V(r.a, r.yb), V(r.b, r.yb), V(r.b, r.yt), V(r.a, r.yt)]; if (rev) q.reverse(); quad(...q); };
  let open = false;
  for (let i = 0; i < n; i++) {
    const A = R[i], B = R[i + 1];
    if (skip && skip(A.d, B.d)) { if (open) cap(A, false); open = false; continue; }
    if (!open) { cap(A, true); open = true; }
    quad(V(A.a, A.yt), V(A.b, A.yt), V(B.b, B.yt), V(B.a, B.yt));
    quad(V(A.b, A.yb), V(A.a, A.yb), V(B.a, B.yb), V(B.b, B.yb));
    quad(V(A.a, A.yb), V(A.a, A.yt), V(B.a, B.yt), V(B.a, B.yb));
    quad(V(A.b, A.yt), V(A.b, A.yb), V(B.b, B.yb), V(B.b, B.yt));
  }
  if (open) cap(R[n], false);
  if (!pos.length) return;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); bag.add(g);
}
const yaw = p => Math.atan2(p.tx, p.tz);
const gone = (x, z) => hAt(x, z) - 1.5;                // pier foundations: below the ground / river bed
const WORLD = (p, off, y) => [p.x + p.nx * off, y, p.z + p.nz * off];

// ------------------------------------------------------------------ Story Bridge
function storyBridge(S, K) {
  const a = mine(S, 4585), b = mine(S, 4141), L = a.L;
  const C = s => { const p = a.at(s), q = b.at(L - s); return { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2, y: (p.y + q.y) / 2, ymin: Math.min(p.y, q.y) }; };
  const c0 = C(0), c1 = C(L), Lc = Math.hypot(c1.x - c0.x, c1.z - c0.z), t = [(c1.x - c0.x) / Lc, (c1.z - c0.z) / Lc], n = [-t[1], t[0]];
  const kk = L / 446, s1 = 82.1 * kk, J1 = s1 + 93.9 * kk, J2 = J1 + 93.9 * kk, s2 = J2 + 93.9 * kk;
  const P = (s, off, y) => [c0.x + t[0] * s + n[0] * off, y, c0.z + t[1] * s + n[1] * off];
  const cen = { at: s => ({ x: c0.x + t[0] * s, z: c0.z + t[1] * s, y: C(s * L / Lc).y, tx: t[0], tz: t[1], nx: n[0], nz: n[1] }), L: Lc };
  const yD = s => C(s * L / Lc).y, yMin = s => C(s * L / Lc).ymin;
  const HP = 47, HJ = 10, HE = 8, TO = 10.7;
  const hOf = s => {
    if (s <= s1) return HE + (HP - HE) * Math.pow(1 - (s1 - s) / s1, 1.6);
    if (s <= J1) return HJ + (HP - HJ) * Math.pow(1 - (s - s1) / (J1 - s1), 1.7);
    if (s <= J2) { const u = (s - J1) / (J2 - J1); return HJ - 2 * (1 - Math.pow(Math.abs(2 * u - 1), 2)); }
    if (s <= s2) return HJ + (HP - HJ) * Math.pow(1 - (s2 - s) / (s2 - J2), 1.7);
    return HE + (HP - HE) * Math.pow(1 - (s - s2) / (L - s2), 1.6);
  };
  const nodes = [], seg = (from, to, np) => { for (let i = (nodes.length ? 1 : 0); i <= np; i++) nodes.push(from + (to - from) * i / np); };
  seg(0, s1, 7); seg(s1, J1, 8); seg(J1, J2, 8); seg(J2, s2, 8); seg(s2, Lc, 7);
  const steel = new Bag(), conc = new Bag(), light = new Bag();
  for (const sd of [-1, 1]) {
    const off = sd * TO, B = nodes.map(s => P(s, off, yD(s) - 0.4)), T = nodes.map((s, i) => P(s, off, yD(s) + hOf(s)));
    for (let i = 0; i < nodes.length; i++) {
      steel.beam(B[i], T[i], 0.8, 0.9);
      if (i === nodes.length - 1) break;
      steel.beam(T[i], T[i + 1], 1.1, 1.5, 0.3); steel.beam(B[i], B[i + 1], 1.1, 1.3, 0.3);
      const hAvg = (hOf(nodes[i]) + hOf(nodes[i + 1])) / 2;
      if (hAvg >= 22) {                                            // K bracing
        const fromI = i % 2 === 0, A = fromI ? i : i + 1, O = fromI ? i + 1 : i;
        const M = [B[A][0] + (T[A][0] - B[A][0]) * 0.5, B[A][1] + (T[A][1] - B[A][1]) * 0.5, B[A][2] + (T[A][2] - B[A][2]) * 0.5];
        steel.beam(M, T[O], 0.6, 0.7); steel.beam(M, B[O], 0.6, 0.7);
      } else { steel.beam(B[i], T[i + 1], 0.5, 0.55); steel.beam(T[i], B[i + 1], 0.5, 0.55); }
      // light strips on the top chord, along the bottom chord edge
      light.beam([T[i][0], T[i][1] + 0.85, T[i][2]], [T[i + 1][0], T[i + 1][1] + 0.85, T[i + 1][2]], 0.35, 0.22);
      light.beam([B[i][0] + n[0] * sd * 0.62, B[i][1] - 0.25, B[i][2] + n[1] * sd * 0.62], [B[i + 1][0] + n[0] * sd * 0.62, B[i + 1][1] - 0.25, B[i + 1][2] + n[1] * sd * 0.62], 0.2, 0.25);
    }
  }
  // portal frames over the roadway and plan bracing between the two top chords
  nodes.forEach((s, i) => {
    const h = hOf(s), tl = P(s, -TO, yD(s) + h), tr = P(s, TO, yD(s) + h);
    steel.beam(tl, tr, 0.8, 1.0);
    if (h >= 22 && i % 2 === 0) { const ym = yD(s) + Math.max(11, h * 0.6); steel.beam(P(s, -TO, ym), P(s, TO, ym), 0.7, 0.9); }
    if (i < nodes.length - 1) { const h2 = hOf(nodes[i + 1]), s2n = nodes[i + 1]; steel.beam(tl, P(s2n, TO, yD(s2n) + h2), 0.4, 0.4); steel.beam(tr, P(s2n, -TO, yD(s2n) + h2), 0.4, 0.4); }
  });
  // deck (between the trusses) and the cantilevered footways
  sweepBox(steel, cen, 0, Lc, -TO, TO, s => yMin(s) - 0.25, s => yMin(s) - 2.0, 5);
  for (const id of [4066, 4067]) {
    const rf = mine(S, id), end = Math.min(rf.L, Lc + 6);
    sweepBox(steel, rf, 0, end, -1.9, 1.9, (d, p) => p.y - 0.25, (d, p) => p.y - 1.1, 5);
  }
  // piers: main piers carry the trusses, lighter piers under the anchor arms where there is a gap to the ground
  const blocked = makeBlocker(S);
  const col = (s, w, l, k) => {
    for (const sd of [-1, 1]) {
      const q = P(s, sd * TO, 0), top = yMin(s) - 2.0, bot = gone(q[0], q[2]); if (top - bot < 0.6) continue;
      conc.taper(q[0], q[2], bot, top, w, l, k, Math.atan2(t[0], t[1]));
    }
  };
  for (const s of [s1, s2]) {
    col(s, 5.2, 9, 1.35);
    const top = yMin(s) - 2.0, bot = Math.max(gone(...[P(s, 0, 0)[0], P(s, 0, 0)[2]]), top - 14);
    if (top - bot > 2) { const q = P(s, 0, 0); conc.box(q[0], top - 3.0, q[2], 2 * TO - 3, 5, 3.4, Math.atan2(t[0], t[1])); }
  }
  for (const s of [0, s1 / 2, s2 + (Lc - s2) / 2, Lc]) { const q = P(s, 0, 0); if (!blocked(q[0], q[2], 4)) col(s, 3.2, 4.5, 1.2); }
  // approach viaduct (Kangaroo Point side), on piers wherever the deck stands clear of the ground
  viaduct(S, [3955, 3957], steel, conc, blocked, { width: d => 1, step: 5, spacing: 28, slab: 1.5 });
  // lamp beads along the chords in two colours; the colour pair changes every 40 seconds
  const lights = light.mesh(new THREE.ShaderMaterial({ uniforms: storyU, toneMapped: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uA, uB; uniform float uN; varying vec3 vP;
      void main(){ float bead = 0.35 + 2.6 * smoothstep(0.32, 0.12, abs(fract(vP.z / 5.0) - 0.5)), m = 0.5 + 0.5 * sin(vP.z * 0.042);
        gl_FragColor = vec4(mix(uA, uB, smoothstep(0.3, 0.7, m)) * bead * uN + vec3(0.03), 1.0); }` }));
  return { steel, conc, light: lights, lightKind: 'story' };
}

// a concrete viaduct under one or more parallel road entries: slab under each ribbon + a pier cross-head every `spacing` m
function viaduct(S, ids, steel, conc, blocked, o) {
  const g = makeGroup(S, ids), rf = g.rf;
  for (const rff of g.rfs) sweepBox(conc, rff, 0, rff.L, -rff.w / 2 - 0.4, rff.w / 2 + 0.4, (d, p) => p.y - 0.2, (d, p) => p.y - 0.2 - (o.slab || 1.4), 5, (d0, d1) => rff.at(d0).y - hAt(rff.at(d0).x, rff.at(d0).z) < 1.0 && rff.at(d1).y - hAt(rff.at(d1).x, rff.at(d1).z) < 1.0);
  for (let d = o.spacing / 2; d < rf.L; d += o.spacing) {
    let dd = d, p = rf.at(dd), ok = false;
    for (const sh of [0, 5, -5, 9, -9]) { dd = d + sh; p = rf.at(dd); const e = g.lat(dd); if (!blocked(p.x + p.nx * e.lo, p.z + p.nz * e.lo, 3.5) && !blocked(p.x + p.nx * e.hi, p.z + p.nz * e.hi, 3.5) && !blocked(p.x, p.z, 3.5)) { ok = true; break; } }
    if (!ok) continue;
    const e = g.lat(dd), top = e.ymin - 0.2 - (o.slab || 1.4), bot = gone(p.x, p.z);
    if (top - bot < 2.5) continue;
    const w = e.hi - e.lo - 1.2, cx = p.x + p.nx * (e.lo + e.hi) / 2, cz = p.z + p.nz * (e.lo + e.hi) / 2, yw = yaw(p);
    conc.box(cx, top - 0.7, cz, w + 2.4, 1.4, 3.0, yw);                                                     // cross head
    for (const f of [0.22, 0.78]) { const off = e.lo + (e.hi - e.lo) * f, qx = p.x + p.nx * off, qz = p.z + p.nz * off; conc.taper(qx, qz, bot, top - 1.4, 2.2, 3.0, 1.0, yw); }
  }
}

// ------------------------------------------------------------------ Merivale Bridge (rail, tied arch)
function merivale(S) {
  const r68 = S.rails[68].p, r69 = S.rails[69].p;
  const A = [(r68[0][0] + r69[1][0]) / 2, (r68[0][1] + r69[1][1]) / 2, (r68[0][2] + r69[1][2]) / 2], E = [(r68[1][0] + r69[0][0]) / 2, (r68[1][1] + r69[0][1]) / 2, (r68[1][2] + r69[0][2]) / 2];
  const rf = lineFn([A, E]), L = rf.L, white = new Bag(), steel = new Bag(), conc = new Bag(), light = new Bag();
  const P = (s, off, dy) => { const p = rf.at(s); return [p.x + p.nx * off, p.y + dy, p.z + p.nz * off]; };
  const s0 = 3.5, s1 = L - 3.5, H = 22, RO = 7.0, NSEG = 24;
  const offAt = h => RO - 5.3 * Math.pow(h / H, 2), hAtU = u => H * (1 - Math.pow(2 * u - 1, 2));
  const ribPt = (u, sd, extra = 0) => { const s = s0 + (s1 - s0) * u, h = hAtU(u); return P(s, sd * offAt(h), 0.0 + h + extra); };
  for (const sd of [-1, 1]) {
    const R = []; for (let i = 0; i <= NSEG; i++) R.push(ribPt(i / NSEG, sd));
    for (let i = 0; i < NSEG; i++) {
      white.beam(R[i], R[i + 1], 1.3, 1.7, 0.35);
      const I0 = ribPt(i / NSEG, sd, 0), I1 = ribPt((i + 1) / NSEG, sd, 0), inn = -sd * 0.78, out = sd * 0.78;
      for (const o of [inn, out]) { const a = [I0[0] + rf.at(s0).nx * o, I0[1] + 0.1, I0[2] + rf.at(s0).nz * o], b = [I1[0] + rf.at(s0).nx * o, I1[1] + 0.1, I1[2] + rf.at(s0).nz * o]; light.beam(a, b, 0.18, 0.22); }
    }
    // tie girder at deck level, hangers crossing in both directions
    steel.beam(P(s0, sd * RO, -0.9), P(s1, sd * RO, -0.9), 1.0, 1.5);
    const HN = 22, hang = (u0, u1) => { const a = ribPt(u0, sd), s = s0 + (s1 - s0) * u1, b = P(s, sd * RO, -0.9); white.cyl(a, b, 0.07, 0.07, 4); };
    for (let i = 0; i <= HN; i++) { const u = i / HN; for (const du of [-4, 4]) { const u1 = u + du / HN; if (u1 < 0 || u1 > 1 || (i === 0 || i === HN)) continue; hang(u, u1); } }
  }
  // bracing between the ribs near the crown, floor beams and deck
  for (const u of [0.28, 0.36, 0.44, 0.5, 0.56, 0.64, 0.72]) { white.beam(ribPt(u, -1), ribPt(u, 1), 0.7, 0.8); }
  for (let s = s0; s <= s1; s += 6) steel.beam(P(s, -RO, -1.0), P(s, RO, -1.0), 0.6, 1.2);
  sweepBox(steel, rf, 0, L, -4.5, 4.5, (d, p) => p.y - 0.62, (d, p) => p.y - 1.9, 5);
  // main piers
  for (const s of [s0, s1]) { const p = rf.at(s), bot = gone(p.x, p.z), top = p.y - 1.9; conc.taper(p.x, p.z, bot, top, 13, 5.6, 1.45, yaw(p)); conc.box(p.x, top - 0.6, p.z, 15.5, 1.2, 6.4, yaw(p)); }
  // approach viaducts on the other rail entries: girder + hammerhead piers where the deck is clear of the ground
  const blocked = makeBlocker(S);
  for (const id of [40, 70, 62, 65]) {
    const r = S.rails[id], pts = r.pts || r.p.map(q => new THREE.Vector3(q[0], q[1], q[2])), lf = lineFn(pts.map(v => [v.x, v.y, v.z]));
    sweepBox(steel, lf, 0, lf.L, -2.9, 2.9, (d, p) => p.y - 0.62, (d, p) => p.y - 2.2, 5, (d0, d1) => lf.at(d0).y - hAt(lf.at(d0).x, lf.at(d0).z) < 2.2 && lf.at(d1).y - hAt(lf.at(d1).x, lf.at(d1).z) < 2.2);
    for (let d = 18; d < lf.L - 8; d += 38) {
      const p = lf.at(d), bot = gone(p.x, p.z), top = p.y - 2.2; if (top - bot < 3 || blocked(p.x, p.z, 3.2)) continue;
      (S.pillars ??= []).push([p.x, p.z, hAt(p.x, p.z), top - 1.5, yaw(p), bot]);
      conc.taper(p.x, p.z, bot, top - 1.5, 2.4, 3.4, 1.1, yaw(p)); conc.box(p.x, top - 0.75, p.z, 7.6, 1.5, 3.0, yaw(p));
    }
  }
  return { white, steel, conc, light: light.mesh(new THREE.MeshBasicMaterial({ color: 0, toneMapped: false })), lightKind: 'cool' };
}

// ------------------------------------------------------------------ Kurilpa Bridge
function kurilpa(S) {
  const rf = mine(S, 587), [w0, w1] = waterExt(rf), white = new Bag(), deck = new Bag(), conc = new Bag(), light = new Bag(), wire = new Bag();      // wire: the cables, which are lit at night
  let seed = 90210; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  sweepBox(deck, rf, 0, rf.L, -2.5, 2.5, (d, p) => p.y - 0.2, (d, p) => p.y - 0.75, 3, (d0, d1) => rf.at(d0).y - hAt(rf.at(d0).x, rf.at(d0).z) < 1.0 && rf.at(d1).y - hAt(rf.at(d1).x, rf.at(d1).z) < 1.0);
  for (const sd of [-1, 1]) sweepBox(light, rf, 0, rf.L, sd * 2.4 - 0.07, sd * 2.4 + 0.07, (d, p) => p.y + 0.05, (d, p) => p.y - 0.12, 4, (d0, d1) => rf.at(d0).y - hAt(rf.at(d0).x, rf.at(d0).z) < 1.0 && rf.at(d1).y - hAt(rf.at(d1).x, rf.at(d1).z) < 1.0);
  // piers
  const mid = (w0 + w1) / 2, ps = [mid - 64, mid + 64];
  for (let d = 30; d < rf.L - 10; d += 38) ps.push(d);
  for (const d of ps) { const p = rf.at(d), bot = gone(p.x, p.z), top = p.y - 0.75; if (top - bot < 2.5) continue; conc.taper(p.x, p.z, bot, top, 2.6, 2.0, 1.0, yaw(p)); conc.box(p.x, top - 0.4, p.z, 5.4, 0.8, 1.6, yaw(p)); }
  // masts: two staggered rows over the river, leaning at different angles
  const masts = [];
  const n = 10; for (let i = 0; i < n; i++) for (const sd of [-1, 1]) {
    if (rnd() < 0.12) continue;
    const d = w0 - 4 + (w1 - w0 + 8) * (i + 0.25 + 0.5 * rnd() * (sd > 0 ? 1 : 0.8)) / n, p = rf.at(d), h = 16 + rnd() * 14, lean = (rnd() - 0.3) * 0.42, along = (rnd() - 0.5) * 0.38;
    const base = [p.x + p.nx * sd * 2.7, p.y - 0.3, p.z + p.nz * sd * 2.7];
    const top = [base[0] + p.nx * sd * lean * h + p.tx * along * h, base[1] + h, base[2] + p.nz * sd * lean * h + p.tz * along * h];
    masts.push({ base, top, d, sd, p });
    const rad = k => 0.5 - 0.28 * k;
    white.cyl(base, top, rad(0), rad(1), 7);
    const f = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    light.cyl(f(base, top, 0.3), f(base, top, 0.97), rad(0.3) + 0.03, rad(0.97) + 0.03, 6);
    for (const dd of [-34, -16, 16, 34]) { const q = rf.at(clamp(d + dd, 0, rf.L)); wire.cyl(top, [q.x + q.nx * sd * 2.3, q.y - 0.1, q.z + q.nz * sd * 2.3], 0.04, 0.04, 4); }
    const q2 = rf.at(d); wire.cyl(top, [q2.x - q2.nx * sd * 2.3, q2.y - 0.1, q2.z - q2.nz * sd * 2.3], 0.035, 0.035, 4);
  }
  // floating spars between neighbouring masts, held by cables
  masts.sort((a, b) => a.d - b.d);
  for (let i = 0; i + 1 < masts.length; i++) {
    const A = masts[i], B = masts[i + 1], pa = [A.base[0] + (A.top[0] - A.base[0]) * 0.58, A.base[1] + (A.top[1] - A.base[1]) * 0.58, A.base[2] + (A.top[2] - A.base[2]) * 0.58], pb = [B.base[0] + (B.top[0] - B.base[0]) * 0.52, B.base[1] + (B.top[1] - B.base[1]) * 0.52, B.base[2] + (B.top[2] - B.base[2]) * 0.52];
    const lerp = (k) => [pa[0] + (pb[0] - pa[0]) * k, pa[1] + (pb[1] - pa[1]) * k, pa[2] + (pb[2] - pa[2]) * k], s0 = lerp(0.14), s1 = lerp(0.86);
    white.cyl(s0, s1, 0.1, 0.1, 6);
    for (const [a, b] of [[s0, pa], [s1, pb], [s0, A.top], [s1, B.top], [s0, B.top], [s1, A.top]]) wire.cyl(a, b, 0.03, 0.03, 4);
    if (i + 2 < masts.length) { const C = masts[i + 2]; wire.cyl(A.top, C.top, 0.03, 0.03, 4); }
  }
  return { white, deck, conc, wire, light: light.mesh(new THREE.MeshBasicMaterial({ color: 0, toneMapped: false })), lightKind: 'kurilpa' };
}

// ------------------------------------------------------------------ plain river bridges: slab, parapet, piers, lights (+ optional arches)
function slabBridge(S, ids, o) {
  const g = makeGroup(S, ids), rf = g.rf, deck = new Bag(), conc = new Bag(), arch = new Bag(), light = new Bag(), blocked = makeBlocker(S);
  const [w0, w1] = waterExt(rf), W = w1 - w0;
  const stations = o.stations(w0, w1, rf.L);                       // river piers / bank pylons
  const depth = d => { let v = o.depth; for (const s of stations) v += o.haunch * Math.exp(-Math.pow((d - s) / o.haunchLen, 2)); return v; };
  const over = (d0, d1) => { const a = rf.at(d0), b = rf.at(d1); return a.y - hAt(a.x, a.z) < 1.2 && b.y - hAt(b.x, b.z) < 1.2; };
  const E = d => g.lat(d);
  sweepBox(deck, rf, 0, rf.L, d => E(d).lo - 0.5, d => E(d).hi + 0.5, d => E(d).ymin - 0.2, d => E(d).ymin - 0.2 - depth(d), 4, over);
  if (o.parapet) for (const sd of [0, 1]) {
    const wallOff = (d0, d1) => over(d0, d1) || !!o.gap && [d0, d1].some(d => { const p = rf.at(d), q = sd ? E(d).hi + 0.4 : E(d).lo - 0.6; return o.gap(S, p.x + p.nx * q, p.z + p.nz * q); });
    sweepBox(deck, rf, 0, rf.L, d => sd ? E(d).hi + 0.25 : E(d).lo - 0.75, d => sd ? E(d).hi + 0.5 : E(d).lo - 0.5, d => E(d).ymin + 1.0, d => E(d).ymin - 0.2, 2, wallOff);
    sweepBox(light, rf, 0, rf.L, d => sd ? E(d).hi + 0.12 : E(d).lo - 0.62, d => sd ? E(d).hi + 0.2 : E(d).lo - 0.54, d => E(d).ymin + 1.06, d => E(d).ymin + 0.99, 2, wallOff);
  }
  const pier = (d, wide, len, extraTop = 0) => {
    const p = rf.at(d), e = E(d), top = e.ymin - 0.2 - depth(d), bot = gone(p.x, p.z); if (top - bot < 1) return;
    const cx = p.x + p.nx * (e.lo + e.hi) / 2, cz = p.z + p.nz * (e.lo + e.hi) / 2, w = e.hi - e.lo + 1;
    if (o.twin) { for (const q of [0.25, 0.75]) { const off = e.lo + (e.hi - e.lo) * q; conc.taper(p.x + p.nx * off, p.z + p.nz * off, bot, top, wide, len, 1.0, yaw(p)); } }
    else { conc.taper(cx, cz, bot, top, w * 0.8, len, 1.5, yaw(p)); conc.box(cx, top - 0.5, cz, w, 1, len + 1.6, yaw(p)); }
  };
  for (const s of stations) pier(s, o.pierW || 3.4, o.pierL || 4.2);
  // approach spans: lighter piers wherever the deck stands clear of the ground
  for (let d = 16; d < rf.L - 6; d += o.spacing || 30) {
    if (stations.some(s => Math.abs(s - d) < 12)) continue;
    const p = rf.at(d), e = E(d); if (blocked(p.x + p.nx * e.lo, p.z + p.nz * e.lo, 3) || blocked(p.x + p.nx * e.hi, p.z + p.nz * e.hi, 3) || blocked(p.x, p.z, 3)) continue;
    pier(d, 2.4, 3.0);
  }
  if (o.arches) o.arches({ rf, E, stations, arch, deck, conc, light });
  return { deck, conc, arch, light: light.mesh(new THREE.MeshBasicMaterial({ color: 0, toneMapped: false })), lightKind: o.lightKind };
}

function williamJolly(S) {
  return slabBridge(S, [811, 1176, 1178], {
    depth: 1.5, haunch: 0.6, haunchLen: 8, parapet: true, spacing: 32, lightKind: 'warm', pierW: 5, pierL: 7,
    stations: (w0, w1) => { const sp = (w1 - w0) / 3; return [w0, w0 + sp, w0 + 2 * sp, w1]; },
    arches: ({ rf, E, stations, arch, light }) => {
      const H = 13.5, N = 16;
      for (let k = 0; k < 3; k++) for (const sd of [0, 1]) {
        const R = [], H2 = [];
        for (let i = 0; i <= N; i++) {
          const u = i / N, d = stations[k] + (stations[k + 1] - stations[k]) * u, p = rf.at(d), e = E(d), off = sd ? e.hi + 1.2 : e.lo - 1.2, h = H * 4 * u * (1 - u);
          R.push([p.x + p.nx * off, p.y + h, p.z + p.nz * off]); H2.push([p.x + p.nx * off, p.y - 0.4, p.z + p.nz * off]);
        }
        for (let i = 0; i < N; i++) { arch.beam(R[i], R[i + 1], 1.5, 1.9, 0.3); light.beam([R[i][0], R[i][1] + 1.05, R[i][2]], [R[i + 1][0], R[i + 1][1] + 1.05, R[i + 1][2]], 0.3, 0.22); }
        for (let i = 1; i < N; i++) arch.beam(H2[i], R[i], 0.5, 0.5);
        for (const i of [0, N]) arch.beam(H2[i], R[i], 1.5, 1.5);
      }
      for (let k = 0; k < 3; k++) for (const u of [0.25, 0.4, 0.5, 0.6, 0.75]) {
        const d = stations[k] + (stations[k + 1] - stations[k]) * u, p = rf.at(d), e = E(d), h = H * 4 * u * (1 - u);
        arch.beam([p.x + p.nx * (e.lo - 1.2), p.y + h - 0.6, p.z + p.nz * (e.lo - 1.2)], [p.x + p.nx * (e.hi + 1.2), p.y + h - 0.6, p.z + p.nz * (e.hi + 1.2)], 0.7, 0.8);
      }
    },
  });
}
const goBetween = S => slabBridge(S, [602, 485, 595, 689], {
  depth: 1.6, haunch: 2.4, haunchLen: 26, parapet: true, spacing: 38, twin: true, pierW: 3.0, pierL: 5.5, lightKind: 'warm',
  stations: (w0, w1) => { const c = (w0 + w1) / 2; return [c - 58.5, c + 58.5]; },
});
const victoria = S => slabBridge(S, [773, 783, 887, 769, 1684, 3360, 3362, 400, 908], {
  depth: 1.8, haunch: 2.6, haunchLen: 30, parapet: true, gap: (S, x, z) => [3361, 886, 3280].some(i => { const r = S.roads[i]; return r.p.some((q, k) => { const n = r.p[k + 1]; if (!n) return false; const l = Math.hypot(n[0] - q[0], n[1] - q[1]) || 1, t = Math.max(0, Math.min(1, ((x - q[0]) * (n[0] - q[0]) + (z - q[1]) * (n[1] - q[1])) / l / l)); return Math.hypot(q[0] + (n[0] - q[0]) * t - x, q[1] + (n[1] - q[1]) * t - z) < r.w / 2 + 0.6; }); }), spacing: 36, twin: false, pierL: 6, lightKind: 'warm',
  stations: (w0, w1) => { const c = (w0 + w1) / 2; return [c - 73, c + 73]; },
});
// what lies on the deck of Victoria Bridge beside the bus lanes: a footpath on each side, the two-way cycle path with its lines, and a kerb with a rail
function victoriaPaths(S) {
  const walk = new Bag(), ride = new Bag(), line = new Bag(), rail = new Bag(), top = (_, p) => p.y + 0.1, bot = (_, p) => p.y - 0.4, dry = l => (d0, d1) => { const a = l.at(d0); return a.y - hAt(a.x, a.z) < 0.7; };
  for (const [i, half] of [[773, 1.25], [769, 1.3]]) { const l = roadFn(S, i); sweepBox(walk, l, 0, l.L, -half, half, top, bot, 4, dry(l)); }
  const l = roadFn(S, 1684), sk = dry(l); sweepBox(ride, l, 0, l.L, -1.35, 1.35, (_, p) => p.y + 0.07, bot, 4, sk);
  for (const o of [-1.28, 1.2]) sweepBox(line, l, 0, l.L, o, o + 0.08, (_, p) => p.y + 0.085, (_, p) => p.y, 4, sk);
  for (let d = 2; d < l.L - 3; d += 4) sweepBox(line, l, d, d + 1.6, -0.05, 0.05, (_, p) => p.y + 0.085, (_, p) => p.y, 2, sk);
  const a = S.roads[783].p, b = S.roads[887].p, R = roadFn(S, 783), R2 = roadFn(S, 887), side = Math.sign((S.roads[1684].p[20][0] - a[10][0]) * R.at(90).nx + (S.roads[1684].p[20][1] - a[10][1]) * R.at(90).nz) || 1;
  for (const q of [R, R2]) for (const k of [side, -side]) {      // a raised kerb along the bus lanes; the rail stands between the buses and the bicycles
    const o = k * 5.45; sweepBox(walk, q, 0, q.L, Math.min(o, o + k * 0.3), Math.max(o, o + k * 0.3), (_, p) => p.y + 0.18, bot, 4);
    for (const h of [0.6, 1.1]) sweepBox(rail, q, 0, q.L, o + k * 0.15 - 0.04, o + k * 0.15 + 0.04, (_, p) => p.y + h + 0.06, (_, p) => p.y + h, 4);
    for (let d = 1; d < q.L; d += 3) { const p = q.at(d); rail.box(p.x + p.nx * (o + k * 0.15), p.y + 0.6, p.z + p.nz * (o + k * 0.15), 0.07, 1.1, 0.07, 0); }
  }
  return { walk, ride, line, rail };
}

// ------------------------------------------------------------------ assembly
const storyU = { uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uN: { value: 0 } };
const KURILPA = [0x2a4cff, 0x5a3cff, 0x2a4cff, 0xc030ff, 0x18b8e8, 0x2a4cff, 0x20d070, 0xff3aa0, 0xffa030, 0xe8f0ff];
const STORY = [[0x1a35ff, 0x1a35ff], [0x1a35ff, 0xff3a1c], [0x18c8d8, 0xd8f4ff], [0x3a2cff, 0x18d060], [0x9a28ff, 0xff2fa0], [0xffa030, 0xff6a18], [0x18c060, 0x18c8d8]];
export function buildBridges(scene, S) {
  const mats = {
    steel: new THREE.MeshStandardMaterial({ color: 0x9aa1a5, metalness: 0.45, roughness: 0.6, side: THREE.DoubleSide }),
    conc: new THREE.MeshStandardMaterial({ color: 0xb9b3a7, roughness: 0.92, side: THREE.DoubleSide }),
    white: new THREE.MeshStandardMaterial({ color: 0xf2f2ee, metalness: 0.2, roughness: 0.5, side: THREE.DoubleSide }),
    deckGrey: new THREE.MeshStandardMaterial({ color: 0xa4a39d, roughness: 0.85, side: THREE.DoubleSide }),
    cream: new THREE.MeshStandardMaterial({ color: 0xe6dcc0, roughness: 0.9, side: THREE.DoubleSide }),
    kdeck: new THREE.MeshStandardMaterial({ color: 0xd6d8da, roughness: 0.6, metalness: 0.2, side: THREE.DoubleSide }),
  };
  const items = [], names = [], lights = []; let storyConc = null, storySteel = null, kuWhite = null, kuWire = null;
  const put = (name, mesh, mat) => { if (!mesh) return; mesh.name = 'bridge-' + name; if (/light$/.test(name)) mesh.castShadow = mesh.receiveShadow = false; mesh.material = mat || mesh.material; scene.add(mesh); items.push(mesh); };
  const attempt = (name, fn) => {
    try { const r = fn(); names.push(name); return r; } catch (e) { console.warn('bridge failed: ' + name, e); return null; }
  };
  const st = attempt('Story Bridge', () => storyBridge(S));
  if (st) { put('story-steel', st.steel.mesh(mats.steel)); put('story-conc', st.conc.mesh(storyConc = mats.conc.clone())); storySteel = mats.steel; put('story-light', st.light); lights.push([st.light, 'story']); }
  const mv = attempt('Merivale Bridge', () => merivale(S));
  if (mv) { put('merivale-white', mv.white.mesh(mats.white)); put('merivale-steel', mv.steel.mesh(mats.deckGrey)); put('merivale-conc', mv.conc.mesh(mats.conc)); put('merivale-light', mv.light); lights.push([mv.light, 'cool']); }
  const ku = attempt('Kurilpa Bridge', () => kurilpa(S));
  if (ku) { kuWhite = mats.white.clone(); kuWire = new THREE.MeshStandardMaterial({ color: 0xe6eaee, roughness: 0.45, metalness: 0.3 }); put('kurilpa-wire', ku.wire.mesh(kuWire)); put('kurilpa-white', ku.white.mesh(kuWhite)); put('kurilpa-deck', ku.deck.mesh(mats.kdeck)); put('kurilpa-conc', ku.conc.mesh(new THREE.MeshStandardMaterial({ color: 0xdedcd6, roughness: 0.85, side: THREE.DoubleSide }))); put('kurilpa-light', ku.light); lights.push([ku.light, 'kurilpa']); }
  for (const [name, fn, key] of [['William Jolly Bridge', williamJolly, 'wj'], ['Go Between Bridge', goBetween, 'gb'], ['Victoria Bridge', victoria, 'vb']]) {
    const b = attempt(name, () => fn(S)); if (!b) continue;
    put(key + '-deck', b.deck.mesh(mats.conc)); put(key + '-conc', b.conc.mesh(mats.conc)); if (b.arch) put(key + '-arch', b.arch.mesh(mats.cream)); put(key + '-light', b.light);
    if (key === 'vb') attempt('Victoria Bridge paths', () => { const v = victoriaPaths(S), m = (c, r = 0.9) => new THREE.MeshStandardMaterial({ color: c, roughness: r, side: THREE.DoubleSide }); put('vb-walk', v.walk.mesh(m(0x8b877d))); put('vb-ride', v.ride.mesh(m(0x4a4d4f))); put('vb-line', v.line.mesh(m(0xe8e8e4))); put('vb-rail', v.rail.mesh(m(0x9aa1a5, 0.5))); });
    lights.push([b.light, key === 'vb' ? 'victoria' : key === 'gb' ? 'gb' : 'warm']);
  }
  const col = new THREE.Color(), col2 = new THREE.Color();
  return {
    names,
    update(night, minutes) {
      for (const [mesh, kind] of lights) {
        if (!mesh) continue; mesh.visible = night > 0.02; if (!mesh.visible) { if (kind === 'kurilpa' && kuWire) kuWire.emissiveIntensity = kuWhite.emissiveIntensity = 0; continue; }
        if (kind === 'story') { 
          const t = performance.now() / 40000, i = Math.floor(t), f = THREE.MathUtils.smoothstep(t - i, 0.8, 1), P = STORY[i % STORY.length], Q = STORY[(i + 1) % STORY.length];
          storyU.uA.value.setHex(P[0]).lerp(col.setHex(Q[0]), f); storyU.uB.value.setHex(P[1]).lerp(col.setHex(Q[1]), f); storyU.uN.value = 3.4 * night;
          if (storyConc) { storyConc.emissive.copy(storyU.uA.value); storyConc.emissiveIntensity = 0.16 * night; } if (storySteel) { storySteel.emissive.copy(storyU.uB.value); storySteel.emissiveIntensity = 0.07 * night; }
          continue;
        }
        else if (kind === 'cool') col.setRGB(1.0, 1.05, 1.25).multiplyScalar(2.6 * night);
        else if (kind === 'kurilpa') {      // the bridge's lamps are programmable: mostly blue, and every 30 seconds they fade to the next colour. The cables and masts are washed in the same colour
          const t = performance.now() / 30000 + 0.4, i = Math.floor(t), f = THREE.MathUtils.smoothstep(t - i, 0.75, 1); col.setHex(KURILPA[i % KURILPA.length]).lerp(col2.setHex(KURILPA[(i + 1) % KURILPA.length]), f);
          if (kuWire) { kuWire.emissive.copy(col); kuWire.emissiveIntensity = 2.6 * night; kuWhite.emissive.copy(col); kuWhite.emissiveIntensity = 0.55 * night; }
          col.multiplyScalar(3.0 * night);
        }
        else if (kind === 'victoria') col.setRGB(1.0, 0.78, 0.45).multiplyScalar(2.4 * night);
        else if (kind === 'gb') col.setRGB(0.55, 0.8, 1.3).multiplyScalar(2.4 * night);
        else col.setRGB(1.0, 0.82, 0.55).multiplyScalar(2.6 * night);
        mesh.material.color.copy(col);
      }
    },
  };
}
