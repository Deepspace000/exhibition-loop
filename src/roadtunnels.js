// Road, busway and bicycle tunnels: a tiled lining with lamps, and the portal where the road goes under the ground. Heights come from tools/road_levels.py.
import * as THREE from 'three';
import { hAt, W, grounds, resample, deckLine } from './world.js';
import { slim } from './device.js';
import { Kit, clamp } from './tipkit.js';
const FT = new Set(['footway', 'cycleway', 'path', 'steps', 'pedestrian']), high = r => FT.has(r.k) ? 3.1 : 5, key = q => Math.round(q[0] * 2) + ',' + Math.round(q[1] * 2);

// Finds the portals and marks the ground squares that would hang in their openings. Call before the ground is built.
export function planRoadTunnels(S) {
  const GR = grounds(), open = new Set(), ends = [], lines = []; S.roads.forEach(r => { if (!r.tn) { open.add(key(r.p[0])); open.add(key(r.p[r.p.length - 1])); } });
  for (const q of S.far?.open || []) open.add(key(q));
  [...S.roads, ...(S.far?.tunnels || [])].forEach((r, ri) => {
    if (!r.tn || !r.vy) return; const pts = resample(r.p, 5), Y = deckLine(r, pts), P = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { x: p[0], z: p[1], y: Y[i] + 0.4, tx: (b[0] - a[0]) / L, tz: (b[1] - a[1]) / L }; });
    let d = 0; P.forEach((p, i) => { if (i) d += Math.hypot(p.x - P[i - 1].x, p.z - P[i - 1].z); p.d = d; }); lines.push({ r, ri, P, w: r.w / 2 + (FT.has(r.k) ? 0.25 : 0.9), h: high(r) });
    for (const e of [0, 1]) { const p = P[e ? P.length - 1 : 0]; if (!open.has(key([p.x, p.z]))) continue; const k = e ? -1 : 1, o = P[e ? 0 : P.length - 1]; ends.push({ far: open.has(key([o.x, o.z])) ? d / 2 + 1.5 : 99, p, dx: p.tx * k, dz: p.tz * k, w: r.w / 2 + (FT.has(r.k) ? 0.25 : 0.9), h: high(r), n: FT.has(r.k) ? '' : r.n || '' }); }
  });
  const portals = []; S.groundHoles = new Set();
  for (const e of ends) {
    if (e.g) continue; const g = [e]; e.g = g; for (let n = 0; n < g.length; n++) for (const o of ends) if (!o.g && o.h === e.h && o.dx * g[n].dx + o.dz * g[n].dz > 0.9) { const dx = o.p.x - g[n].p.x, dz = o.p.z - g[n].p.z; if (Math.abs(dx * e.dx + dz * e.dz) < 9 && Math.abs(-dx * e.dz + dz * e.dx) < o.w + g[n].w + 5 && Math.abs(o.p.y - g[n].p.y) < 2.5) { o.g = g; g.push(o); } }
    let D = [g.reduce((s, q) => s + q.dx, 0), g.reduce((s, q) => s + q.dz, 0)]; const l = Math.hypot(...D); D = [D[0] / l, D[1] / l]; const U = [-D[1], D[0]], T = g.map(q => ({ al: (q.p.x - e.p.x) * D[0] + (q.p.z - e.p.z) * D[1], lat: (q.p.x - e.p.x) * U[0] + (q.p.z - e.p.z) * U[1], y: q.p.y, w: q.w })).sort((a, b) => a.lat - b.lat);
    const at = (u, v) => [e.p.x + U[0] * u + D[0] * v, e.p.z + U[1] * u + D[1] * v], x0 = T[0].lat - T[0].w - 0.7, x1 = T[T.length - 1].lat + T[T.length - 1].w + 0.7, front = Math.min(...T.map(t => t.al)), back = Math.max(...T.map(t => t.al)), base = Math.min(...T.map(t => t.y)), roof = Math.max(...T.map(t => t.y)) + e.h;
    // how far in the ground is above the roof again
    let deep = back + 4; const lim = back + Math.min(46, ...g.map(q => q.far)); for (; deep < lim; deep += 2) { let ok = true; for (let u = x0; u <= x1; u += 3) { const q = at(u, deep); if (hAt(...q) < roof + 0.5) ok = false; } if (ok) break; } deep = Math.min(deep + 3, lim + 1);
    const gnd = []; for (let u = x0; u <= x1; u += 2) { const q = at(u, deep); gnd.push(hAt(...q)); } gnd.sort((a, b) => a - b); const top = clamp(gnd[gnd.length >> 1] + 0.5, roof + 0.6, roof + 3);
    GR.forEach((gr, gi) => { const m = gr.meta, H = gr.H;
    const i0 = p => Math.floor((p[0] - m.xmin) / m.cell), j0 = p => Math.floor((p[1] - m.zmin) / m.cell), C = [at(x0, front), at(x1, front), at(x1, deep), at(x0, deep)];
    for (let i = Math.min(...C.map(i0)) - 1; i <= Math.max(...C.map(i0)) + 1; i++) for (let j = Math.min(...C.map(j0)) - 1; j <= Math.max(...C.map(j0)) + 1; j++) {
      const x = m.xmin + (i + 0.5) * m.cell - e.p.x, z = m.zmin + (j + 0.5) * m.cell - e.p.z, al = x * D[0] + z * D[1], lat = x * U[0] + z * U[1]; if (al < front - 2 || al > deep - 1 || lat < x0 - 0.5 || lat > x1 + 0.5) continue;
      if (i < 0 || j < 0 || i > m.nx - 2 || j > m.nz - 2) continue; const h = [[0, 0], [1, 0], [0, 1], [1, 1]].map(q => H[(j + q[1]) * m.nx + i + q[0]]); if (Math.max(...h) > base + 0.3 && Math.min(...h) < roof + 0.6) S.groundHoles.add(gi * 1e7 + j * m.nx + i);
    } });
    portals.push({ name: (g.find(q => q.n) || {}).n || '', T, x0, x1, front, deep, base, roof, top, at, D, U, h: e.h });
  }
  return S.roadTunnels = { lines, portals };
}

export function buildRoadTunnels(scene, S) {
  const { lines, portals } = S.roadTunnels, K = new Kit(), glow = new Kit(), b = { p: [], c: [], i: [] }, CON = 0x8f8a7f, CAP = 0xa8a398, DK = 0x3f3d39;
  const G = new Map(), C = 12, gk = (x, z) => Math.floor(x / C) * 100003 + Math.floor(z / C); lines.forEach((l, n) => l.P.forEach(p => { const k = gk(p.x, p.z); let a = G.get(k); if (!a) G.set(k, a = []); a.push([p.x, p.y, p.z, l.w, n]); }));
  const inside = (x, y, z, n) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of G.get(gk(x + i * C, z + j * C)) || []) if (q[4] !== n && Math.abs(q[1] - y) < 3 && Math.hypot(q[0] - x, q[2] - z) < q[3] - 0.3) return true; return false; };
  // lining: kerb, tiled wall, dark band, ceiling. It only faces inwards.
  lines.forEach((l, n) => {
    const { P, w, h } = l, SEC = [[w, 0], [w, 0.5], [w, 0.5], [w, h * 0.62], [w, h * 0.62], [w, h], [0, h]], COL = [[0.3, 0.3, 0.3], [0.34, 0.34, 0.33], [0.82, 0.84, 0.82], [0.9, 0.92, 0.9], [0.22, 0.24, 0.26], [0.16, 0.17, 0.18], [0.13, 0.13, 0.14]];
    for (const s of [-1, 1]) {
      let last = -1; P.forEach((p, i) => {
        const o = b.p.length / 3, end = Math.max(0, 1 - Math.min(p.d, P[P.length - 1].d - p.d) / 30), lamp = 0.62 + 0.2 * Math.cos(p.d / 10 * Math.PI * 2); SEC.forEach((q, k) => { b.p.push(p.x - p.tz * q[0] * s, p.y + q[1], p.z + p.tx * q[0] * s); const v = Math.min(1, lamp + end * 0.3); b.c.push(COL[k][0] * v, COL[k][1] * v, COL[k][2] * v * 0.94); });
        const x = p.x - p.tz * w * s, z = p.z + p.tx * w * s, wall = !inside(x, p.y, z, n); if (last >= 0) for (let k = 0; k < 6; k++) { if (k < 5 && !(wall && p.was)) { if (!wall || !P[i - 1]['w' + s]) continue; } const a = last + k, c = o + k; s < 0 ? b.i.push(a, a + 1, c, c, a + 1, c + 1) : b.i.push(a, c, a + 1, c, c + 1, a + 1); } last = o; p['w' + s] = wall;
      });
    }
    for (let d = 5, i = 0; d < P[P.length - 1].d; d += 10) { while (i < P.length - 2 && P[i + 1].d < d) i++; const p = P[i]; for (const s of h > 4 ? [-0.55, 0.55] : [0]) glow.box(p.x - p.tz * w * s, p.y + h - 0.12, p.z + p.tx * w * s, 0.3, 0.08, 1.8, Math.atan2(p.tx, p.tz), 0xffedc8); }
  });
  for (const q of portals) {
    const { T, x0, x1, front, deep, base, roof, top, at, D, U } = q, P = (u, y, v) => { const a = at(u, v); return [a[0], y, a[1]]; }, yaw = Math.atan2(D[0], D[1]), f = front - 0.3;
    const slab = (u0, u1, y0, y1, v0, v1, hex) => { const c = at((u0 + u1) / 2, (v0 + v1) / 2); K.box(c[0], y0, c[1], u1 - u0, y1 - y0, v1 - v0, yaw, hex); };
    const side = [], under = []; slab(x0 - 1, x1 + 1, roof, top, f, f + 0.7, CON);
    for (let v = f + 0.7; v < deep; v += 2.5) { let lo = 99; for (let u = x0; u <= x1; u += 2.5) for (const e of [0, 1.25, 2.5]) lo = Math.min(lo, hAt(...at(u, v + e))); let rv = -99; const c = at((x0 + x1) / 2, v + 1.25); for (const l of lines) for (const p of l.P) if (Math.abs((p.x - c[0]) * D[0] + (p.z - c[1]) * D[1]) < 4 && Math.abs((p.x - c[0]) * U[0] + (p.z - c[1]) * U[1]) < (x1 - x0) / 2) rv = Math.max(rv, p.y + q.h); rv = Math.min(rv < -90 ? roof : rv, roof); const y = clamp(lo - 0.15, rv + 0.15, Math.max(top, rv + 0.2)); slab(x0 - 0.95, x1 + 0.95, rv, y, v, Math.min(deep, v + 2.5), CON); under.push([v, Math.min(deep, v + 2.5), Math.min(rv, y)]); slab(x0 - 0.9, x1 + 0.9, y, y + 0.05, v, Math.min(deep, v + 2.5), 0x5d6a48); } slab(x0 - 1.2, x1 + 1.2, top, top + 0.3, f - 0.15, f + 0.6, CAP);                 // the beam over the road and its roof
    for (const [u0, u1] of [[x0 - 1, x0 + 0.65], [x1 - 0.65, x1 + 1]]) { slab(u0, u1, base - 2, roof, f, f + 0.7, CON); side.push([u0, u1]); }
    for (let i = 1; i < T.length; i++) { const a = T[i - 1].lat + T[i - 1].w, c = T[i].lat - T[i].w; if (c - a > 0.25) { slab(a, c, base - 2, roof, f, f + 0.7, CON); side.push([a, c]); } }       // piers between the openings
    for (const [u0, u1] of side) for (const [a, b, y] of under) if (a < f + 9) slab(u0, u1, base - 2, y, a, b, CON);
    slab(x0 - 0.5, x1 + 0.5, roof - 0.75, roof - 0.02, f - 0.06, f, DK); if (q.h > 4) for (const t of T) { const c = at(t.lat, f - 0.12); for (const o of [-0.25, 0.25]) glow.box(c[0] + U[0] * t.w * o * 2, roof - 0.62, c[1] + U[1] * t.w * o * 2, 0.5, 0.5, 0.06, yaw, 0x2fe07a); }       // lane lights over the opening
    for (let u = x0 - 1; u <= x1 + 1; u += 2) slab(u, u + 0.07, top + 0.3, top + 1.3, f, f + 0.07, 0x7b8286); for (const h of [0.8, 1.24]) slab(x0 - 1, x1 + 1, top + h, top + h + 0.06, f, f + 0.07, 0x7b8286);
    for (const s of [-1, 1]) {         // walls that hold back the ground along the cutting
      const u = s < 0 ? x0 - 0.35 : x1 + 0.35, H = v => { let g = -99; for (const o of [2, 5]) { const a = at(u + o * s, v); g = Math.max(g, hAt(...a)); } return g + 0.35; }; let h0 = Math.min(top + 0.3, Math.max(H(f), roof - 1));
      for (let v = f; v > f - 60; v -= 3) { const a = at(u - s * 2, v), c = at(u + s * 0.6, v - 3); if (S.onRoadway?.(...c)) break; const yr = hAt(...a), h1 = Math.min(h0 + 0.4, H(v - 3)), t = 0.45 * s; if (h1 < yr + 0.7) { K.quad(P(u, yr - 2, v), P(u, h0, v), P(u, yr, v - 3), P(u, yr - 2, v - 3), CON); break; } for (const o of [0, t]) K.quad(P(u + o, yr - 2, v), P(u + o, h0, v), P(u + o, h1, v - 3), P(u + o, yr - 2, v - 3), CON); K.quad(P(u - s * 0.1, h0, v), P(u + t * 1.2, h0, v), P(u + t * 1.2, h1, v - 3), P(u - s * 0.1, h1, v - 3), CAP); h0 = h1; }
    }
  }
  // jet fans under the roof of the long tunnels
  for (const l of lines) if (l.h > 4 && l.P[l.P.length - 1].d > 160) for (let d = 40, i = 0; d < l.P[l.P.length - 1].d - 20; d += 80) { while (i < l.P.length - 2 && l.P[i + 1].d < d) i++; const p = l.P[i]; for (const s of [-1.4, 1.4]) { const x = p.x - p.tz * s, z = p.z + p.tx * s, y = p.y + l.h - 0.75; K.tube([[x - p.tx * 1.6, y, z - p.tz * 1.6], [x - p.tx * 1.2, y, z - p.tz * 1.2], [x + p.tx * 1.2, y, z + p.tz * 1.2], [x + p.tx * 1.6, y, z + p.tz * 1.6]], [0.36, 0.48, 0.48, 0.36], 8, 0xb9bfc2); } }
  const root = new THREE.Group(); root.name = 'road-tunnels'; names(root, portals); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setIndex(b.i); slim(g);
  const lin = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true })); lin.name = 'road-tunnel-lining'; root.add(lin);
  const c = K.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }), 'road-tunnel-portals'); if (c) { slim(c.geometry); root.add(c); } const gm = glow.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2.2, 2.2, 2.2) }), 'road-tunnel-lamps', false); if (gm) { slim(gm.geometry); root.add(gm); }
  scene.add(root); return { portals: portals.length, lines: lines.length, holes: S.groundHoles.size };
}
// the name of the tunnel on the beam over the road
function names(root, portals) {
  const L = portals.filter(q => q.h > 4 && q.name), all = [...new Set(L.map(q => q.name))]; if (!L.length) return; const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const g = c.getContext('2d'), RH = 1024 / 20 | 0; g.textAlign = 'center'; g.textBaseline = 'middle';
  all.slice(0, 20).forEach((n, k) => { const y = k * RH; g.fillStyle = '#0f5a36'; g.fillRect(0, y, 512, RH); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(5, y + 4, 502, RH - 8); g.fillStyle = '#fff'; g.font = 'bold 30px Arial'; g.fillText(n, 256, y + RH / 2 + 2, 480); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const P = [], U = [], I = [], N = [];
  for (const q of L) { const k = all.indexOf(q.name); if (k > 19) continue; const m = (q.x0 + q.x1) / 2, w = Math.min(4, (q.x1 - q.x0) / 2 - 0.5), y = q.roof + 0.1, h = w / 5, v0 = 1 - (k + 1) * RH / 1024, v1 = 1 - k * RH / 1024, o = P.length / 3, f = q.front - 0.42; for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { const a = q.at(m + u * w, f); P.push(a[0], y + v * h * 1.0, a[1]); N.push(-q.D[0], 0, -q.D[1]); U.push((u + 1) / 2, v ? v1 : v0); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); b.setIndex(I); const m = new THREE.Mesh(b, new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 })); m.name = 'road-tunnel-names'; root.add(m);
}
