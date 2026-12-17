// The Western Freeway from the Mount Coot-tha roundabout to Taringa, with the western mouth of the Legacy Way tunnel, its gantries and cameras and the bicycle bridge
// (data/westfwy.json, made by tools/make_westfwy.py from OpenStreetMap). The mountain's model (coottha.js) has this road only as paint on its ground, so it is built here once that model is loaded.
import * as THREE from 'three';
import { Kit, mix, clamp } from './tipkit.js';
import { hAt, inMap } from './world.js';
import { landAt, region } from './region.js';
import { pts as roadPts } from './regionroads.js';
import { treeGeo, treeLow, treeMat } from './trees.js';
import { buildingUniforms } from './buildings.js';

const LANE = 3.5, DEEP = 8.2, RAMP = 190, MID = [-5180, 3040], CELL = 12;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

export function buildWestfwy(APP) {
  const { scene, hooks, camera } = APP, F = APP.westfwy = { ready: false }; let J = null, root = null, busy = false, over = null;
  const plain = (x, z) => inMap(x, z) ? hAt(x, z) : landAt(x, z);
  fetch('data/westfwy.json?v=' + (window.BTEL_V || '')).then(r => r.json()).then(q => { J = q; }).catch(e => console.warn('The Western Freeway did not load.', e));

  function build(K) {
    const at0 = K.at, g0 = (x, z) => at0(x, z) ?? plain(x, z), G = new THREE.Group(); G.name = 'western freeway';
    // ---- the lines: a point every 5 m at most (corners of the map kept), and the height: the ground, evened out along the road
    const line = (p, w, n, k) => {
      const P = [], ends = []; p.forEach((q, i) => { if (i) { const a = p[i - 1], l = Math.hypot(q[0] - a[0], q[1] - a[1]), c = Math.ceil(l / 5); for (let j = 1; j < c; j++) P.push({ x: mix(a[0], q[0], j / c), z: mix(a[1], q[1], j / c), w: w[i - 1] }); } ends.push(P.length); P.push({ x: q[0], z: q[1], w: w[Math.min(i, w.length - 1)] }); });
      let d = 0; P.forEach((q, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; if (i) d += Math.hypot(q.x - a.x, q.z - a.z); q.d = d; q.nx = (b.z - a.z) / l; q.nz = -(b.x - a.x) / l; });      // n points to the left
      return { P, ends, L: d, n, k, legacy: n === 'Legacy Way', link: /link/.test(k) || !n };
    };
    const R = J.roads.map(r => line(r.p, r.w, r.n, r.k)); R.sort((a, b) => (a.legacy || a.link ? 1 : 0) - (b.legacy || b.link ? 1 : 0));
    const grid = new Map(), key = (x, z) => Math.floor(x / CELL) * 100003 + Math.floor(z / CELL), put = r => r.P.forEach((q, i) => { q.r = r; q.i = i; const k = key(q.x, q.z); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(q); });
    const nearest = (x, z, not, f) => { let b = null, bd = 1e9; const a = Math.floor(x / CELL), c = Math.floor(z / CELL); for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const q of grid.get((a + i) * 100003 + c + j) || []) { if (q.r === not || f && !f(q)) continue; const d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; b = q; } } return b && [b, bd]; };
    const half = q => q.hw ?? (q.w * LANE / 2);
    for (const r of R) {
      const P = r.P, n = P.length, raw = P.map(q => { const a = half(q) * 0.8; const y = [g0(q.x, q.z), g0(q.x + q.nx * a, q.z + q.nz * a), g0(q.x - q.nx * a, q.z - q.nz * a)]; q.out = at0(q.x, q.z) === null; return Math.max(...y) * 0.5 + (y[0] + y[1] + y[2]) / 6; });
      P.forEach((q, i) => { let s = 0, t = 0; for (let j = i; j >= 0 && q.d - P[j].d < 70; j--) { const g = Math.exp(-(((q.d - P[j].d) / 32) ** 2)); s += raw[j] * g; t += g; } for (let j = i + 1; j < n && P[j].d - q.d < 70; j++) { const g = Math.exp(-(((q.d - P[j].d) / 32) ** 2)); s += raw[j] * g; t += g; } q.y = s / t + 0.16; });
      for (const [e, s] of [[0, 1], [n - 1, -1]]) if (P[e].out) { const dy = plain(P[e].x, P[e].z) + 0.06 - P[e].y; for (let i = e; i >= 0 && i < n && Math.abs(P[i].d - P[e].d) < 60; i += s) P[i].y += dy * (1 - smooth(Math.abs(P[i].d - P[e].d) / 60)); }
      { const w = P.map(q => q.w); P.forEach((q, i) => { let s = 0, t = 0; for (let j = Math.max(0, i - 4); j <= Math.min(n - 1, i + 4); j++) { s += w[j]; t++; } q.hw = s / t * LANE / 2; }); }      // the width changes over 40 m
      if (r.legacy || r.link) for (const q of P) { const b = nearest(q.x, q.z, r); if (b) q.y = mix(b[0].y, q.y, smooth((b[1] - half(b[0]) - 3) / 9)); }      // a ramp has the height of the road it joins
      for (const q of P) { q.top = q.y; if (r.legacy) { const left = P[0].x > P[n - 1].x ? q.d : r.L - q.d; q.cut = DEEP * (1 - smooth(left / RAMP)); q.y -= q.cut; } else q.cut = 0; }
      put(r);
    }
    const SL = 2.3, SR = 1.1;      // shoulders: left and right
    const onto = (x, z, r, pad) => { const b = nearest(x, z, r); if (!b) return null; const q = b[0], s = (x - q.x) * q.nx + (z - q.z) * q.nz; return s < q.hw + SL + pad && s > -q.hw - SR - pad && b[1] < q.hw + SL + pad + 3 ? q : null; };
    // ---- the road, its shoulders, lines and verges
    const A = new Kit(), M = new Kit(), V = new Kit(), C = new Kit(), N = new Kit(), TAR = 0x47494d, EDGE = 0x55565a, W = 0xe9e9e4, GR = 0x5f7d3a, CON = 0xb9b6ac, DARK = 0x23252a;
    const pt = (q, o, h = 0) => [q.x + q.nx * o, q.y + h, q.z + q.nz * o];
    for (const r of R) {
      const P = r.P, lift = r.link ? -0.03 : r.legacy ? -0.015 : 0, hid = q => { if (!r.link && !r.legacy) return null; return onto(q.x, q.z, r, -1.5); };
      for (let i = 1; i < P.length; i++) {
        const a = P[i - 1], b = P[i], strip = (K, o0, o1, p0, p1, h, c) => K.quad(pt(a, o0, h), pt(b, p0, h), pt(b, p1, h), pt(a, o1, h), c);
        strip(A, -a.hw, a.hw, -b.hw, b.hw, lift, TAR); strip(A, a.hw, a.hw + SL, b.hw, b.hw + SL, lift, EDGE); strip(A, -a.hw - SR, -a.hw, -b.hw - SR, -b.hw, lift, EDGE);
        if (!hid(a) && !hid(b)) {
          const ln = (o, p, w) => strip(M, o - w, o + w, p - w, p + w, lift + 0.012, W), clear = (q, o) => !r.link && !r.legacy || !onto(q.x + q.nx * o, q.z + q.nz * o, r, 0);
          if (clear(a, a.hw)) ln(a.hw, b.hw, 0.075); if (clear(a, -a.hw)) ln(-a.hw, -b.hw, 0.075);
          const L = Math.min(a.w, b.w); if (L > 1 && a.w === b.w && (a.d % 12) < 4.6) for (let k = 1; k < L; k++) { const o = a.hw - k * 2 * a.hw / L; ln(o, b.hw - k * 2 * b.hw / L, 0.065); }
        }
        // the verge: from the shoulder down or up to the ground, stopping at another road
        for (const s of [1, -1]) {
          const e0 = s > 0 ? a.hw + SL : a.hw + SR, e1 = s > 0 ? b.hw + SL : b.hw + SR, deep = Math.max(a.cut, b.cut) > 0.35;
          if (deep) {      // in the cutting: concrete walls up to the level of the roads beside it
            const t0 = a.cut + 0.85, t1 = b.cut + 0.85, u0 = s * (e0 + 0.35), u1 = s * (e1 + 0.35);
            C.quad(pt(a, s * e0, -0.2), pt(b, s * e1, -0.2), pt(b, s * e1, t1), pt(a, s * e0, t0), CON); C.quad(pt(a, s * e0, t0), pt(b, s * e1, t1), pt(b, u1, t1), pt(a, u0, t0), 0xcfccc2); C.quad(pt(a, u0, a.cut - 0.3), pt(b, u1, b.cut - 0.3), pt(b, u1, t1), pt(a, u0, t0), CON);
          }
          const rim = (q, e) => { const y0 = q.y + q.cut - 0.02, o = [[e + (deep ? 0.35 : 0), y0]]; for (const k of [1.2, 2.6, 4.4, 6.5]) { const x = q.x + q.nx * s * (e + k), z = q.z + q.nz * s * (e + k); const hit = onto(x, z, r, 0.2); if (hit) { o.push([e + k, hit.top - 0.04]); break; } o.push([e + k, mix(y0 - 0.08, g0(x, z) - (k > 6 ? 0.25 : 0), smooth(k / 5.5))]); } return o; };
          const E = rim(a, e0), H = rim(b, e1), m = Math.max(E.length, H.length), g = (o, j, q) => { const v = o[Math.min(j, o.length - 1)]; return [q.x + q.nx * s * v[0], v[1], q.z + q.nz * s * v[0]]; };
          for (let j = 1; j < m; j++) V.quad(g(E, j - 1, a), g(H, j - 1, b), g(H, j, b), g(E, j, a), j === 1 ? 0x77805a : GR);
        }
      }
      if (r.link && r.L > 40 && Math.hypot(P[0].x - P[P.length - 1].x, P[0].z - P[P.length - 1].z) < 0.5) { const c = P.reduce((a, q) => [a[0] + q.x / P.length, a[1] + q.z / P.length], [0, 0]), y = P[0].top; void y; F.round = c; }
    }
    // ---- the mouths of the tunnel: a concrete face, the dark tube behind it with its lamps, and the signs above
    const face = (P, s) => {      // P[0] is at the mouth, the rest goes under the hill
      for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], w = 2 * LANE / 2 + 2, hh = 5.9, c = i < 4 ? 0x8d8b84 : 0x4c4b48;
        A.quad(pt(a, -w), pt(b, -w), pt(b, w), pt(a, w), 0x3a3b3e); for (const o of [-w, w]) C.quad(pt(a, o), pt(b, o), pt(b, o, hh), pt(a, o, hh), c); C.quad(pt(a, -w, hh), pt(b, -w, hh), pt(b, w, hh), pt(a, w, hh), 0x2e2e30);
        for (const o of [-3, 3]) N.quad(pt(a, o - 0.12, hh - 0.06), pt(b, o - 0.12, hh - 0.06), pt(b, o + 0.12, hh - 0.06), pt(a, o + 0.12, hh - 0.06), 0xfff1cf); M.quad(pt(a, -0.07, 0.02), pt(b, -0.07, 0.02), pt(b, 0.07, 0.02), pt(a, 0.07, 0.02), i % 3 ? 0x3a3b3e : W); }
      const z = P[P.length - 1], w = 5.5; C.quad(pt(z, -w), pt(z, w), pt(z, w, 6), pt(z, -w, 6), 0x020202);
      const q = P[0], W2 = 10, t = DEEP + 1.2; C.quad(pt(q, -W2, 5.9), pt(q, W2, 5.9), pt(q, W2, t), pt(q, -W2, t), CON); for (const o of [-1, 1]) C.quad(pt(q, o * 5.5, -0.2), pt(q, o * W2, -0.2), pt(q, o * W2, 5.9), pt(q, o * 5.5, 5.9), CON);
      for (let k = -1; k <= 1; k += 2) C.box(...pt(q, k * 3.2, 6.15).map((v, i) => i === 1 ? v : v + (i ? -s[1] : -s[0]) * 0.2), 1.2, 1.0, 0.25, Math.atan2(s[0], s[1]), 0x101214);
    };
    const tubes = J.tubes.map((p, i) => { const r = line(p, [2], 'Legacy Way', 'motorway'), P = i ? r.P.slice().reverse() : r.P, m = R.filter(q => q.legacy).flatMap(q => [q.P[0], q.P[q.P.length - 1]]).sort((a, b) => Math.hypot(a.x - P[0].x, a.z - P[0].z) - Math.hypot(b.x - P[0].x, b.z - P[0].z))[0]; P.forEach((q, k) => { q.hw = LANE; const d = Math.abs(q.d - P[0].d); q.y = d < 400 ? m.y - d * 0.045 : mix(m.y - 18, -22, smooth((d - 400) / 1500)); }); { const c = plain(-1850, 390), d1 = r.L; P.forEach(q => { const d = Math.abs(q.d - P[0].d); if (d > d1 - 500) q.y = mix(-22, c - 12, smooth((d - d1 + 500) / 500)); }); } return { r, P }; });
    for (const { P } of tubes) { const k = P.findIndex(q => Math.hypot(q.x - P[0].x, q.z - P[0].z) > 95), Q = P.slice(0, k), l = Math.hypot(Q[0].x - Q[3].x, Q[0].z - Q[3].z); face(Q, [(Q[3].x - Q[0].x) / l, (Q[3].z - Q[0].z) / l]); }
    // ---- the bridge for bicycles over the freeway
    { const r = line(J.bike, [1], 'bike', 'cycleway'), P = r.P, L = r.L, y0 = g0(P[0].x, P[0].z) + 0.1, y1 = g0(P[P.length - 1].x, P[P.length - 1].z) + 0.1; let top = -99; for (const q of P) { const b = nearest(q.x, q.z, null); if (b && b[1] < 20) top = Math.max(top, b[0].top); } top += 7.2;
      for (const q of P) q.y = Math.min(top, mix(y0, top, smooth(q.d / 55)), mix(y1, top, smooth((L - q.d) / 45)));
      for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], w = 1.9, f = (o0, h0, o1, h1, c, K = C) => K.quad(pt(a, o0, h0), pt(b, o0, h0), pt(b, o1, h1), pt(a, o1, h1), c);
        f(-w, 0, w, 0, 0x8f8e88); f(-w, -0.95, w, -0.95, 0x3d4347); for (const s of [-1, 1]) {      // dark steel beams, a grey edge, and tall leaning frames with red hand rails (the Canon Garland Overpass)
          f(s * w, -0.95, s * w, -0.12, 0x4a5156); f(s * (w + 0.06), -0.12, s * (w + 0.06), 0.16, 0xc4c8c8); const o = h => s * (w + 0.02 + Math.max(0, h - 1.1) * 0.16);
          for (const [h, t] of [[0.35, 0.02], [0.62, 0.02], [1.45, 0.02], [1.85, 0.02]]) C.tube([pt(a, o(h), h), pt(b, o(h), h)], t, 4, 0x9aa2a5); for (const h of [0.9, 1.2]) C.tube([pt(a, o(h) - s * 0.1, h), pt(b, o(h) - s * 0.1, h)], 0.035, 5, 0xa8402c); C.tube([pt(a, o(2.35), 2.35), pt(b, o(2.35), 2.35)], 0.07, 4, 0xb9bfc0);
          const l = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.round(l / 2.6)); for (let k = 0; k < n; k++) { const at = (off, h) => { const p = pt(a, off, h), q = pt(b, off, h); return p.map((v, c) => mix(v, q[c], k / n)); }; C.tube([at(o(0), 0), at(o(1.1), 1.1), at(o(2.35), 2.35)], 0.06, 4, 0xaab1b3); } }
        f(-0.05, 0.015, 0.05, 0.015, 0xe8c84a, M); }
      for (let d = 12; d < L - 8; d += L / 15) { const q = P.reduce((a, b) => Math.abs(b.d - d) < Math.abs(a.d - d) ? b : a), g = g0(q.x, q.z); if (q.y - g < 1.6 || onto(q.x, q.z, null, 0.5)) continue; const yw = Math.atan2(-q.nz, q.nx); C.box(q.x, g - 1, q.z, 1.9, q.y - g - 0.6, 0.8, yw, CON); C.box(q.x, q.y - 1.65, q.z, 3.0, 0.75, 0.95, yw, CON); for (let h = g + 0.8; h < q.y - 2; h += 0.5) for (const e of [-1, 1]) C.box(q.x + q.nx * e * 0.35, h, q.z + q.nz * e * 0.35, 0.9, 0.06, 0.84, yw, 0x8f8b80); }
      F.bike = P; F.plates = (board, tex) => {      // the plates on both sides of the beam, over each carriageway
        const pl = (T, w, h) => tex(w, h, g => { g.fillStyle = '#eceee9'; g.fillRect(0, 0, w, h); g.strokeStyle = '#222'; g.lineWidth = 4; g.strokeRect(5, 5, w - 10, h - 10); g.fillStyle = '#1b1c1d'; g.textAlign = 'center'; g.textBaseline = 'middle'; T.forEach((t, i) => { g.font = `700 ${T.length > 1 ? 46 : 52}px Arial`; g.fillText(t, w / 2, h * (i + 0.5) / T.length + 3); }); }), cl = pl(['CLEARANCE', '6.4 m'], 384, 128), nm = pl(['CANON GARLAND OVERPASS'], 840, 84);
        for (const r of [inb, outb]) { let b = null; for (const q of P) for (const c of r.P) { const d = Math.hypot(q.x - c.x, q.z - c.z); if (!b || d < b[0]) b = [d, q]; } if (!b || b[0] > 8) continue; for (const s of [-1, 1]) for (const [o, w, h, m] of [[-5.4, 2.3, 0.78, cl], [0, 4.4, 0.46, nm], [5.4, 2.3, 0.78, cl]]) { const d = b[1].d + o, q = P.reduce((a, c) => Math.abs(c.d - d) < Math.abs(a.d - d) ? c : a), t = d - q.d, ux = -q.nz, uz = q.nx, yw = Math.atan2(q.nx * s, q.nz * s); board([q.x + q.nx * s * (w > 4 ? 1.98 : 1.97) - ux * t * -1, q.y - 0.42, q.z + q.nz * s * 1.98 - uz * t * -1], yw, w, h, m); } } }; }
    // ---- gantries: two posts, a lattice beam, lamps for the lanes, and the cameras
    const sign = new THREE.Group(), tex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.22 }); };
    const board = (p, yaw, w, h, m) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); q.position.set(...p); q.rotation.y = yaw; q.name = 'western freeway signs'; sign.add(q); };
    const lanes = tex(128, 128, g => { g.fillStyle = '#0b0c0d'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#e33'; g.lineWidth = 9; g.beginPath(); g.arc(64, 64, 48, 0, 7); g.stroke(); g.fillStyle = '#fff'; g.font = '700 54px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('90', 64, 67); });
    const green = L => tex(1024, 384, (g, w, h) => { g.fillStyle = '#0c6b43'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(12, 12, w - 24, h - 24); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; L.forEach((t, i) => { g.font = `600 ${i ? 80 : 92}px Arial`; const tw = g.measureText(t).width; if (tw > w - 90) g.font = `600 ${Math.floor((i ? 80 : 92) * (w - 90) / tw)}px Arial`; g.fillText(t, w / 2, h * (i + 0.5) / L.length + 6); }); });
    const inb = R.find(r => r.n === 'Western Freeway' && r.P[0].z > 3000), outb = R.find(r => r.n === 'Western Freeway' && r !== inb);
    F.plates(board, tex);
    // a steel guard rail on the left from the roundabout to just past the overpass, with red and white marker posts
    { const r = outb, P = r.P.filter(q => q.d < 340); for (let i = 1, n = 0; i < P.length; i++) { const p = P[i - 1], q = P[i], o = e => e.hw + SL + 0.45; if (onto(q.x + q.nx * o(q), q.z + q.nz * o(q), r, 0.3) || onto(p.x + p.nx * o(p), p.z + p.nz * o(p), r, 0.3)) continue; for (const [h0, h1, d0, d1, c] of [[0.42, 0.5, 0, -0.06, 0x9ca3a5], [0.5, 0.56, -0.06, 0, 0x8a9194], [0.56, 0.62, 0, 0, 0xa4abad], [0.62, 0.68, 0, -0.06, 0x9ca3a5], [0.68, 0.76, -0.06, 0, 0xb0b7b8]]) C.quad(pt(p, o(p) + d0, h0), pt(q, o(q) + d0, h0), pt(q, o(q) + d1, h1), pt(p, o(p) + d1, h1), c); const y = Math.atan2(q.nx, q.nz); C.box(...pt(q, o(q) + 0.16, -0.4), 0.14, 1.16, 0.2, y, 0x8f9698); if (n++ % 8 === 0) { C.box(...pt(q, o(q) + 0.5, -0.2), 0.11, 1.35, 0.04, y + Math.PI / 2, 0xe9e9e4); C.box(...pt(q, o(q) + 0.5, 0.92), 0.12, 0.2, 0.05, y + Math.PI / 2, 0xc0271d); } } }
    const gantry = (x, z, cam, text) => {
      const near = r => r.P.reduce((a, q) => Math.hypot(q.x - x, q.z - z) < Math.hypot(a.x - x, a.z - z) ? q : a), q = near(outb), p = near(inb), v = [p.x - q.x, p.z - q.z], l = Math.hypot(...v), u = [v[0] / l, v[1] / l], a = [q.x - u[0] * (q.hw + 4), q.z - u[1] * (q.hw + 4)], b = [p.x + u[0] * (p.hw + 4), p.z + u[1] * (p.hw + 4)], y = Math.max(q.top, p.top) + 6.2, S = 0x8f979b, yaw = Math.atan2(u[0], u[1]);
      const B = [a, b]; if (l > 46) B.splice(1, 0, [q.x + u[0] * (q.hw + 3), q.z + u[1] * (q.hw + 3)], [p.x - u[0] * (p.hw + 3), p.z - u[1] * (p.hw + 3)]);
      for (const c of B) { C.box(c[0], g0(...c) - 0.5, c[1], 0.45, y + 1.5 - g0(...c) + 0.5, 0.45, yaw, S); C.box(c[0], g0(...c) - 0.6, c[1], 1.5, 1.4, 1.5, yaw, CON); }
      for (let i = 1; i < B.length; i += 2) { const s = B[i - 1], e = B[i], L = Math.hypot(e[0] - s[0], e[1] - s[1]), n = Math.round(L / 1.6), f = (k, h, o) => [mix(s[0], e[0], k / n) - u[1] * o, y + h, mix(s[1], e[1], k / n) + u[0] * o]; for (const o of [-0.5, 0.5]) { for (const h of [0, 1.3]) C.tube([f(0, h, o), f(n, h, o)], 0.09, 5, S); for (let k = 0; k < n; k++) C.tube([f(k, k % 2 ? 0 : 1.3, o), f(k + 1, k % 2 ? 1.3 : 0, o)], 0.045, 4, S); } for (let k = 0; k <= n; k += 2) for (const h of [0, 1.3]) C.tube([f(k, h, -0.5), f(k, h, 0.5)], 0.04, 4, S); C.quad(f(0, 0.02, -0.4), f(n, 0.02, -0.4), f(n, 0.02, 0.4), f(0, 0.02, 0.4), 0x6f7578); }
      for (const [c, r] of [[q, outb], [p, inb]]) {      // facing the traffic that comes
        const i = c.i, d = r.P[Math.min(r.P.length - 1, i + 1)], e = r.P[Math.max(0, i - 1)], m = Math.hypot(d.x - e.x, d.z - e.z), t = [(d.x - e.x) / m, (d.z - e.z) / m], to = Math.atan2(-t[0], -t[1]), n = c.w;
        for (let k = 0; k < n; k++) { const o = c.hw - (k + 0.5) * 2 * c.hw / n, X = c.x + c.nx * o, Z = c.z + c.nz * o;
          if (!cam) { C.box(X - t[0] * 0.75, y + 0.1, Z - t[1] * 0.75, 1.15, 1.15, 0.22, to, 0x15171a); board([X - t[0] * 0.88, y + 0.68, Z - t[1] * 0.88], to, 1.0, 1.0, lanes); }
          else { C.box(X - t[0] * 0.8, y - 0.35, Z - t[1] * 0.8, 0.42, 0.42, 0.75, to, 0xd9dcdd); C.box(X - t[0] * 1.2, y - 0.28, Z - t[1] * 1.2, 0.3, 0.28, 0.06, to, DARK); C.box(X - t[0] * 0.8 + c.nx * 0.75, y - 0.2, Z - t[1] * 0.8 + c.nz * 0.75, 0.5, 0.22, 0.3, to, DARK); } }      // a camera over each lane, its lamp beside it
        const tx = text[r === inb ? 1 : 0]; if (tx) { const w = 8.4, h = 3.15; C.box(c.x - t[0] * 0.62, y + 1.35, c.z - t[1] * 0.62, w + 0.1, h + 0.1, 0.12, to, 0x767d80); board([c.x - t[0] * 0.7, y + 1.4 + h / 2, c.z - t[1] * 0.7], to, w, h, green(tx)); }
      }
    };
    gantry(-5989, 3640, false, [null, ['Legacy Way', 'Toowong  City']]); gantry(-5352, 2873, false, [['Western Freeway  M5', 'Ipswich'], null]); gantry(-5281, 2830, true, []); gantry(-4960, 2660, false, [null, ['Milton Rd  City', 'Mt Coot-tha']]);
    // lamp posts down the outer side of both carriageways
    for (const r of [inb, outb]) for (let d = 25, i = 0; d < r.L; d += 46) { while (i < r.P.length - 1 && r.P[i].d < d) i++; const q = r.P[i], o = q.hw + SL + 1.6; if (onto(q.x + q.nx * o, q.z + q.nz * o, r, 0.4)) continue; const b = pt(q, o), t = pt(q, o - 3.2, 10.4); C.tube([[b[0], q.y - 1, b[2]], [b[0], q.y + 9.8, b[2]], t], [0.12, 0.08, 0.05], 5, 0x6f777b); N.box(t[0], t[1] - 0.12, t[2], 0.3, 0.1, 0.7, Math.atan2(q.nx, q.nz), 0xfff1d6); }

    // ---- between the mountain's model and the suburbs lies a strip that belongs to neither (Crag Road): land from edge to edge, with trees
    function fill(g, bx, mat) {
      const X0 = -6110, Z0 = 3450, X1 = -5470, Z1 = 3664, E = 4, nx = (X1 - X0) / E + 1, nz = (Z1 - Z0) / E + 1, H = new Float32Array(nx * nz), fix = new Uint8Array(nx * nz), gap = new Uint8Array(nx * nz), roads = [];
      for (const t of region.roads?.tiles.values() || []) if (Math.abs(t.x + 5790) < 2600 && Math.abs(t.z - 3550) < 2600) for (const r of [...t.s, ...t.m]) { const P = roadPts(r); for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3) || 1; for (let j = 0; j <= n; j++) { const x = mix(a[0], b[0], j / n), z = mix(a[1], b[1], j / n); if (x > X0 && x < X1 && z > Z0 && z < Z1 && !(nearest(x, z, null)?.[1] < 14)) roads.push([x, z]); } } }
      const toRoad = (x, z) => { let d = 1e9; for (const q of roads) d = Math.min(d, Math.hypot(q[0] - x, q[1] - z)); return d; };
      const none = (x, z) => !inMap(x, z) && at0(x, z) === null;
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const k = j * nx + i, x = X0 + i * E, z = Z0 + j * E, m = inMap(x, z), y = m ? hAt(x, z) : at0(x, z), w = nearest(x, z, null), on = w && w[1] < w[0].hw + SL + 1.5; H[k] = landAt(x, z);
        if (on) { H[k] = w[0].y - 0.5; fix[k] = 1; gap[k] = y === null ? 1 : 0; } else if (y !== null) { H[k] = y - (m ? 0.4 : 0.05); fix[k] = 1; } else { gap[k] = 1; if (toRoad(x, z) < 8) { H[k] -= 0.12; fix[k] = 1; } }
      }
      for (let n = 0; n < 260; n++) for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; if (!fix[k]) H[k] = (H[k - 1] + H[k + 1] + H[k - nx] + H[k + nx]) / 4; }
      const P = [], C = [], I = [], id = new Int32Array(nx * nz).fill(-1), v = k => { if (id[k] < 0) { id[k] = P.length / 3; const i = k % nx, j = (k / nx) | 0, t = 0.85 + 0.3 * Math.abs(Math.sin(i * 1.7 + j * 0.6) * Math.sin(j * 1.3 - i * 0.4)); P.push(X0 + i * E, H[k], Z0 + j * E); C.push(0.15 * t, 0.235 * t, 0.06 * t); } return id[k]; };
      for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const k = j * nx + i; if (!(gap[k] || gap[k + 1] || gap[k + nx] || gap[k + nx + 1])) continue; const a = v(k), b = v(k + 1), c = v(k + nx), d = v(k + nx + 1); I.push(a, c, b, b, c, d); }
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); q.setIndex(I); q.computeVertexNormals(); const M = new THREE.Mesh(q, mat); M.name = 'western freeway land'; M.receiveShadow = true; G.add(M);
      for (let z = Z0; z < Z1; z += 2) for (let x = X0; x < X1; x += 2) if (none(x + 1, z + 1)) { if (toRoad(x + 1, z + 1) > 6) g.fillRect(x - bx[0], z - bx[1], 2, 2); }
      let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, kinds = ['gum', 'bloodwood', 'wattle'], T = kinds.map(() => []), have = [], yAt = (x, z) => { const i = Math.floor((x - X0) / E), j = Math.floor((z - Z0) / E), k = j * nx + i, u = (x - X0) / E - i, w = (z - Z0) / E - j; return mix(mix(H[k], H[k + 1], u), mix(H[k + nx], H[k + nx + 1], u), w); };
      for (let n = 0; n < 5200 && have.length < 560; n++) { const x = mix(X0 + 3, X1 - 5, rnd()), z = mix(Z0 + 3, Z1 - 5, rnd()); if (!none(x, z) || toRoad(x, z) < 9) continue; const w = nearest(x, z, null); if (w && w[1] < w[0].hw + 9 || have.some(q => Math.hypot(q[0] - x, q[1] - z) < 6.5)) continue; have.push([x, z]); T[(rnd() * 2.5) | 0].push([x, yAt(x, z) - 0.2, z]); }
      const O = new THREE.Object3D(), col = new THREE.Color(); T.forEach((a, k) => { if (!a.length) return; const t = treeGeo(kinds[k], k + 1), tm = treeMat(kinds[k]), low = treeLow(t); if (!t.boundingBox) t.computeBoundingBox(); const top = t.boundingBox.max.y, m = new THREE.InstancedMesh(low, tm, a.length); a.forEach((p, i) => { const h = [15, 13, 6][k] * (0.7 + rnd() * 0.55) / top; O.position.set(...p); O.rotation.set(0, rnd() * 6.28, 0); O.scale.setScalar(h); O.updateMatrix(); m.setMatrixAt(i, O.matrix); m.setColorAt(i, col.setHSL(0.24 + rnd() * 0.06, 0.4, 0.09 + rnd() * 0.05)); }); m.customDepthMaterial = tm.userData.depth; m.castShadow = m.receiveShadow = true; m.name = 'western freeway trees'; m.computeBoundingSphere(); G.add(m); });
      F.land = { tris: I.length / 3, trees: have.length, roads: roads.length };
    }
    const std = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, side: THREE.DoubleSide, ...o }), up = m => { m.geometry.computeVertexNormals(); return m; };
    // the tar has a fine grain, worked out from the place on the map
    const grain = (m, s, k) => { m.onBeforeCompile = q => { q.vertexShader = 'varying vec3 vFw;\n' + q.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvFw = (modelMatrix * vec4(transformed, 1.0)).xyz;'); q.fragmentShader = 'varying vec3 vFw; float fh(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float fn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(fh(i), fh(i + vec2(1, 0)), f.x), mix(fh(i + vec2(0, 1)), fh(i + vec2(1, 1)), f.x), f.y); }\n' + q.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n{ float e = 1.0 - smoothstep(0.0, ${s}, length(fwidth(vFw.xz)) * 8.0); diffuseColor.rgb *= 1.0 + ${k} * ((fn(vFw.xz * 0.13) - 0.5) + (fn(vFw.xz * 1.1) - 0.5) * 0.6 + (fn(vFw.xz * 9.0) - 0.5) * 0.8 * e); }`); }; m.customProgramCacheKey = () => 'wf' + s + k; return m; };
    const a = up(A.mesh(grain(std(), '3.0', '0.34'), 'western freeway road', false)); a.receiveShadow = true; const v = V.mesh(grain(std({ roughness: 1 }), '3.0', '0.6'), 'western freeway verge', false); v.receiveShadow = true;
    const m = M.mesh(std({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 }), 'western freeway lines', false); m.receiveShadow = true; const c = C.mesh(std(), 'western freeway works'), nl = N.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'western freeway lamps', false); G.add(a, v, m, c, nl, sign); F.lamps = nl.material;
    // the mountain's own ground is left out under the road (a picture of the roads, a pixel for every metre)
    const bx = [-6120, 2390, -4350, 3770], cw = bx[2] - bx[0], ch = bx[3] - bx[1], cv = document.createElement('canvas'); cv.width = cw; cv.height = ch; const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, cw, ch); g.fillStyle = '#fff';
    for (const r of R) for (let i = 1; i < r.P.length; i++) { const p = r.P[i - 1], q = r.P[i]; g.beginPath(); [[p, p.hw + SL + 0.7], [q, q.hw + SL + 0.7], [q, -q.hw - SR - 0.7], [p, -p.hw - SR - 0.7]].forEach(([e, o], j) => g[j ? 'lineTo' : 'moveTo'](e.x + e.nx * o - bx[0], e.z + e.nz * o - bx[1])); g.closePath(); g.fill(); }
    fill(g, bx, grain(std({ roughness: 1 }), '3.0', '0.9'));
    const px = g.getImageData(0, 0, cw, ch).data, D = new Uint8Array(cw * ch); for (let i = 0; i < D.length; i++) D[i] = px[i * 4];
    // second channel, for the wide land only: everywhere the ground along the railway lies, for the wide land is rough and comes through it
    const D2 = new Uint8Array(cw * ch * 2), Q = 5, qw = Math.floor(cw / Q) + 1, qh = Math.floor(ch / Q) + 1, inn = new Uint8Array(qw * qh); for (let j = 0; j < qh; j++) for (let i = 0; i < qw; i++) inn[j * qw + i] = inMap(bx[0] + i * Q, bx[1] + j * Q) ? 1 : 0;
    for (let j = 0, k = 0; j < ch; j++) for (let i = 0; i < cw; i++, k++) { const a = Math.min(qh - 2, (j / Q) | 0) * qw + Math.min(qw - 2, (i / Q) | 0); D2[k * 2] = D[k]; D2[k * 2 + 1] = D[k] || (inn[a] & inn[a + 1] & inn[a + qw] & inn[a + qw + 1] ? 255 : 0); }
    const tx = new THREE.DataTexture(D2, cw, ch, THREE.RGFormat); tx.minFilter = tx.magFilter = THREE.LinearFilter; tx.unpackAlignment = 1; tx.needsUpdate = true;
    const seen = new Set(), cutOut = o => { if (!o.isMesh || !/^(terrain|earth|road|path|paint|region (ground|main|road|street))/i.test(o.name) || seen.has(o.material)) return; seen.add(o.material); const wide = o.name === 'region ground', mm = o.material, was = mm.onBeforeCompile, ck = mm.customProgramCacheKey?.bind(mm); mm.onBeforeCompile = (s, r) => { was?.call(mm, s, r); s.uniforms.uWf = { value: tx }; s.vertexShader = 'varying vec3 vWf;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWf = (modelMatrix * vec4(transformed, 1.0)).xyz;'); s.fragmentShader = 'varying vec3 vWf; uniform sampler2D uWf;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n{ vec2 q = (vWf.xz - vec2(${bx[0].toFixed(1)}, ${bx[1].toFixed(1)})) / vec2(${cw.toFixed(1)}, ${ch.toFixed(1)}); if (q.x > 0.0 && q.y > 0.0 && q.x < 1.0 && q.y < 1.0 && texture2D(uWf, q).${wide ? 'g' : 'r'} > 0.5) discard; }`); }; mm.customProgramCacheKey = () => 'wfcut' + (wide ? 'w' : '') + (ck ? ck() : ''); mm.needsUpdate = true; };
    K.mt.root.traverse(cutOut); for (const n of ['region ground', 'ground milton', 'ground indro']) scene.getObjectByName(n)?.traverse(cutOut); scene.getObjectByName('region roads')?.traverse(o => { if (/^region (main roads|road kerbs)/.test(o.name)) cutOut(o); }); F.again = () => { for (const n of ['ground milton', 'ground indro']) { const o = scene.getObjectByName(n); if (o && o !== F[n]) { F[n] = o; o.traverse(cutOut); } } };      // and so is the wide land and the ground along the railway
    F.cut = seen.size; F.gone = 0;      // the model has the gantry over the road as a building with windows: those triangles go
    K.mt.root.traverse(o => { if (!o.isMesh || o.isInstancedMesh || !/Pavilion|Studio|Building/i.test(o.name) || !o.geometry.attributes.position) return; const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count, v = new THREE.Vector3(), keep = []; let cut = 0;
      for (let t = 0; t < n; t += 3) { const T = [0, 1, 2].map(c => ix ? ix.getX(t + c) : t + c); let x = 0, z = 0; for (const c of T) { v.fromBufferAttribute(p, c).applyMatrix4(o.matrixWorld); x += v.x / 3; z += v.z / 3; } if (Math.hypot(x + 5352, z - 2868) < 55 && nearest(x, z, null)?.[1] < 20) cut++; else keep.push(...T); } if (cut) { o.geometry = o.geometry.clone(); o.geometry.setIndex(keep); F.gone += cut; } });
    // whoever walks here stands on the road
    K.at = (x, z) => { const y = at0(x, z); if (y === null || x < bx[0] || x > bx[2] || z < bx[1] || z > bx[3]) return y; const i = Math.floor(x - bx[0]), j = Math.floor(z - bx[1]); if (!(D[j * cw + i] > 128)) return y; const b = nearest(x, z, null); return b && b[1] < 14 ? b[0].y : y; };
    // ---- the cars
    const street = (r, P, w, tn, ends) => { const pts = P.map(q => [q.x, q.z]), d0 = P[0].d, Dd = [0]; for (let i = 1; i < pts.length; i++) Dd.push(Dd[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); void d0; const L = Dd[Dd.length - 1], ns = Math.max(2, Math.ceil(L / 3) + 1), h = new Float32Array(ns * 5); let i = 0; for (let s = 0; s < ns; s++) { const at = s * L / (ns - 1); while (i < P.length - 2 && Dd[i + 1] < at) i++; const y = mix(P[i].y, P[i + 1].y, clamp((at - Dd[i]) / (Dd[i + 1] - Dd[i] || 1), 0, 1)) + 0.02; for (let c = 0; c < 5; c++) h[s * 5 + c] = y; } const loop = Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 0.5; return { k: r.k, w: w * LANE, ow: true, loop, tn, low: false, br: false, kerb: false, acc: 0, ln: w > 1 ? [w, 0, 0] : null, pts, D: Dd, ends, ns, h, sg: [], st: [] }; };
    F.streets = []; for (const r of R) { let s = 0; for (let i = 1; i < r.P.length; i++) if (i === r.P.length - 1 || r.P[i].w !== r.P[s].w) { const P = r.P.slice(s, i + 1), e = new Set([0, P.length - 1]); for (const q of r.ends) if (q > s && q < i) e.add(q - s); if (P.length > 2) { F.streets.push(street(r, P, P[0].w, false, [...e].sort((a, b) => a - b))); s = i; } } }
    tubes.forEach(({ r }) => F.streets.push(street(r, r.P, 2, true, [0, r.P.length - 1])));
    G.updateMatrixWorld(true); G.traverse(q => { q.matrixAutoUpdate = false; }); scene.add(G); root = G; F.root = G; F.roads = R; F.ready = true;
  }
  let t = 0;
  hooks.tick.push((sdt, dt) => {
    if ((t -= dt) > 0 || busy) return; t = 0.5; const K = APP.coottha; if (!J || !K || K.state !== 'ready') return;
    if (!root) { busy = true; try { build(K); } catch (e) { console.error('Western Freeway not built', e); J = null; } busy = false; return; }
    F.again?.();      // the ground along the railway is made anew each time the camera comes back
    const d = Math.hypot(camera.position.x - MID[0], camera.position.z - MID[1]), on = K.on && d < 9000; if (root.visible !== on) root.visible = on;
    const T = APP.life?.traffic, go = on && d < 2600; if (T && go !== !!over) { if (go) T.add('westfwy', F.streets); else T.drop('westfwy'); over = go; }
    if (F.lamps) { const n = buildingUniforms.uNight.value; F.lamps.color.setScalar(n > 0.3 ? 1.6 : 0.75); }
  });
  return F;
}
