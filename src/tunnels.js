// Railway tunnels: the concrete lining with lamps, walkway and cables, the tiled station halls, and the mouths with their headwalls.
// The lining only faces inwards, so from above (Cutaway on) you still look down onto the trains.
import * as THREE from 'three';
import { hAt, rng } from './world.js';
import { slim } from './device.js';
import { Kit, clamp, mix, inPoly } from './tipkit.js';

const STEP = 2, ROOF = 6.1, LOW = -0.64, WALL = 4.4, TOP = 6.5;      // metres from the rails
const bb = p => { let a = [1e9, 1e9, -1e9, -1e9]; for (const q of p) a = [Math.min(a[0], q[0]), Math.min(a[1], q[1]), Math.max(a[2], q[0]), Math.max(a[3], q[1])]; return a; };

// For every tunnel track: points 2 m apart with, on each side, how far the tunnel reaches (w) and what is there: a wall, or a neighbouring track (open)
export function tunnelPlan(S) {
  if (S.tunnelPlan) return S.tunnelPlan;
  const C = 8, G = new Map(), put = (x, y, z, ri, tun) => { const k = Math.floor(x / C) + ',' + Math.floor(z / C); let a = G.get(k); if (!a) G.set(k, a = []); a.push([x, y, z, ri, tun]); };
  const lines = []; S.rails.forEach((r, ri) => {
    const P = [], Q = r.pts; let d = 0, next = 0; for (let i = 0; i < Q.length; i++) { if (i) { const a = Q[i - 1], b = Q[i], L = Math.hypot(b.x - a.x, b.z - a.z); while (next < d + L) { const f = (next - d) / L; P.push({ x: mix(a.x, b.x, f), y: mix(a.y, b.y, f), z: mix(a.z, b.z, f), d: next }); next += STEP; } d += L; } }
    const e = Q[Q.length - 1]; if (P.length && d - P[P.length - 1].d > 0.3) P.push({ x: e.x, y: e.y, z: e.z, d });
    for (const p of P) put(p.x, p.y, p.z, ri, r.kind === 'tunnel'); if (r.kind === 'tunnel' && P.length > 1) lines.push({ r, ri, P });
  });
  // a track that goes into the tunnel a little later than its neighbour counts as inside for those last metres
  for (const l of lines) for (const e of [l.P[0], l.P[l.P.length - 1]]) { const i0 = Math.floor(e.x / C), j0 = Math.floor(e.z / C); for (let i = i0 - 2; i <= i0 + 2; i++) for (let j = j0 - 2; j <= j0 + 2; j++) for (const q of G.get(i + ',' + j) || []) if (!q[4] && Math.hypot(q[0] - e.x, q[2] - e.z) < 12 && Math.abs(q[1] - e.y) < 2) q[4] = 2; }
  const plats = S.platforms.map(pl => ({ p: pl.p, y: pl.y, b: bb(pl.p) }));
  for (const l of lines) l.P.forEach((p, i) => {
    const a = l.P[Math.max(0, i - 1)], b = l.P[Math.min(l.P.length - 1, i + 1)], L = Math.hypot(b.x - a.x, b.z - a.z) || 1; p.tx = (b.x - a.x) / L; p.tz = (b.z - a.z) / L; p.side = {};
    const ps = plats.filter(q => p.x > q.b[0] - 16 && p.x < q.b[2] + 16 && p.z > q.b[1] - 16 && p.z < q.b[3] + 16 && Math.abs(q.y - p.y) < 3);
    for (const s of [-1, 1]) {
      let far = 0; if (ps.length) for (let o = 1.6; o < 16; o += 0.4) { const x = p.x - p.tz * o * s, z = p.z + p.tx * o * s; if (ps.some(q => inPoly(q.p, x, z))) far = o; else if (far && o > far + 1.5) break; else if (!far && o > 4) break; }
      const max = far ? far + 4.5 : 9.5; let nb = null, other = 99; const i0 = Math.floor(p.x / C), j0 = Math.floor(p.z / C);
      for (let u = i0 - 3; u <= i0 + 3; u++) for (let v = j0 - 3; v <= j0 + 3; v++) for (const q of G.get(u + ',' + v) || []) {
        if (q[3] === l.ri) continue; const dx = q[0] - p.x, dz = q[2] - p.z, lat = (-dx * p.tz + dz * p.tx) * s; if (Math.abs(dx * p.tx + dz * p.tz) > 1.3 || lat < 0.5) continue;
        if (q[4] && lat < max && Math.abs(q[1] - p.y) < 1.6) { if (!nb || lat < nb[0]) nb = [lat, q[1] - p.y]; } else if (Math.abs(q[1] - p.y) < 5.5 && lat < 12) other = Math.min(other, lat);
      }
      p.side[s] = nb ? { w: nb[0] / 2, dy: nb[1] / 2, wall: false, hall: !!far } : { w: far ? far + 0.5 : Math.max(1.9, Math.min(WALL, other - 2.2)), dy: 0, wall: true, hall: !!far };
    }
    p.hall = p.side[1].hall || p.side[-1].hall;
  });
  // no wall may stand on another track: there the two tunnels run into each other
  const onTrack = (x, y, z, ri) => { const i0 = Math.floor(x / C), j0 = Math.floor(z / C); for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) for (const q of G.get(i + ',' + j) || []) if (q[3] !== ri && q[4] && Math.abs(q[1] - y) < 4 && Math.hypot(q[0] - x, q[2] - z) < 1.9) return true; return false; };
  for (const l of lines) for (const p of l.P) for (const s of [-1, 1]) { const q = p.side[s]; if (q.wall && !q.hall && onTrack(p.x - p.tz * q.w * s, p.y, p.z + p.tx * q.w * s, l.ri)) q.wall = false; }
  // tunnel mouths: where a tunnel track meets a track in the open
  const open = new Map(); S.rails.forEach(r => { if (r.kind !== 'tunnel') for (const q of [r.pts[0], r.pts[r.pts.length - 1]]) open.set(Math.round(q.x) + ',' + Math.round(q.z), 1); });
  const isOpen = p => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (open.has((Math.round(p.x) + i) + ',' + (Math.round(p.z) + j))) return true; return false; };
  const ends = []; for (const l of lines) for (const e of [0, 1]) { const p = l.P[e ? l.P.length - 1 : 0]; if (!isOpen(p)) continue; const k = e ? -1 : 1; ends.push({ l, e, p, dx: p.tx * k, dz: p.tz * k }); }
  const mouths = []; for (const e of ends) { if (e.g) continue; const g = [e]; e.g = g; for (let n = 0; n < g.length; n++) for (const o of ends) if (!o.g && o.dx * g[n].dx + o.dz * g[n].dz > 0.85) { const dx = o.p.x - g[n].p.x, dz = o.p.z - g[n].p.z, al = dx * e.dx + dz * e.dz, lat = Math.abs(-dx * e.dz + dz * e.dx); if (Math.abs(al) < 12 && lat < 14 && Math.abs(o.p.y - g[n].p.y) < 3) { o.g = g; g.push(o); } } mouths.push(g); }
  for (const e of ends) { let left = 40; for (const p of e.e ? e.l.P.slice().reverse() : e.l.P) { p.day = Math.max(p.day || 0, left / 40); if ((left -= STEP) <= 0) break; } }
  return S.tunnelPlan = { lines, mouths, near: G, C };
}

// cross-section of one side: [distance from the track, height, light], from the floor up to the middle of the roof
function section(c, s) {
  const q = c.side[s], w = q.w, d = q.dy;
  if (!q.wall) return [[w, LOW + d, 0], [w, LOW + d, 0], [w, LOW + d, 0], [w, LOW + d, 0], [w, ROOF + d, 2], [w, ROOF + d, 2], [w, ROOF + d, 2], [w * 0.5, ROOF + d * 0.5, 2], [0, ROOF, 2]];
  return [[w, LOW, 0], [w, 1.2, 1], [w, 2.6, 1], [w, 3.7, 1], [w - 0.18, 4.5, 1], [w - 0.6, 5.2, 1.5], [w - 1.25, 5.75, 2], [Math.min(w - 1.25, Math.max(0.4, w - 2.3)), ROOF - 0.04, 2], [0, ROOF, 2]];
}

function liningTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d'), r = rng(77); g.fillStyle = '#b9b4aa'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) { const v = 150 + r() * 60 | 0; g.fillStyle = `rgba(${v},${v - 3},${v - 10},.25)`; g.fillRect(r() * 512, r() * 512, 2 + r() * 14, 1 + r() * 5); }
  for (let i = 0; i < 26; i++) { const x = r() * 512, h = 60 + r() * 260, gr = g.createLinearGradient(0, 512 - h, 0, 512); gr.addColorStop(0, 'rgba(60,52,44,0)'); gr.addColorStop(1, `rgba(60,52,44,${0.1 + r() * 0.16})`); g.fillStyle = gr; g.fillRect(x, 512 - h, 4 + r() * 22, h); }
  g.strokeStyle = 'rgba(50,48,45,.75)'; g.lineWidth = 5; for (const x of [0, 256, 512]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); } g.lineWidth = 3; g.strokeStyle = 'rgba(60,58,54,.5)'; for (const y of [170, 340]) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
  g.fillStyle = 'rgba(40,38,36,.7)'; for (const x of [40, 216, 296, 472]) for (const y of [60, 255, 450]) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function tileTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = rng(5); g.fillStyle = '#8f9496'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) { const v = 222 + r() * 22 | 0; g.fillStyle = `rgb(${v},${v},${v - 4})`; g.fillRect(i * 64 + 1.5 + (j % 2) * 32, j * 32 + 1.5, 61, 29); if (j % 2) g.fillRect(i * 64 - 32 + 1.5, j * 32 + 1.5, 61, 29); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function buildTunnels(scene, S) {
  const plan = tunnelPlan(S), root = new THREE.Group(); root.name = 'tunnels';
  const mk = () => ({ p: [], c: [], t: [], i: [] }), plain = new THREE.MeshBasicMaterial({ vertexColors: true, map: liningTexture() }), tiled = new THREE.MeshBasicMaterial({ vertexColors: true, map: tileTexture() });
  const thin = new Kit(), glow = new Kit();      // cables, rail and lamps
  const mesh = (b, mat, name) => { if (!b.i.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.t, 2)); g.setIndex(b.i); const m = new THREE.Mesh(g, mat); m.name = name; slim(g); root.add(m); };
  const at = (c, s, o, h) => [c.x - c.tz * o * s, c.y + h, c.z + c.tx * o * s];
  const lum = (c, h) => c.hall ? 0.62 + 0.12 * clamp(h / 5, 0, 1) : 0.1 + 0.62 * Math.exp(-Math.pow(((c.d % 16) - 8) / 3.6, 2)) * (h > 5.5 ? 0.6 : h < 0 ? 0.45 : 0.6 + 0.4 * Math.exp(-Math.pow((h - 3.6) / 1.6, 2))) + 0.3 * Math.pow(c.day || 0, 2);
  for (const { P, r } of plan.lines) {
    const A = mk(), B = mk();
    for (const s of [-1, 1]) {
      const row = (b, c) => {
        const sec = section(c, s), o = b.p.length / 3; let len = 0;
        sec.forEach((q, k) => { if (k) len += Math.hypot(q[0] - sec[k - 1][0], q[1] - sec[k - 1][1]); const v = at(c, s, q[0], q[1]), l = lum(c, q[1]), ceil = k > 5, hall = b === B && !ceil; b.p.push(...v); b.c.push(l * (hall ? 1 : 1.0), l * (hall ? 1 : 0.96), l * (hall ? 0.98 : 0.86)); b.t.push(c.d / (hall || b === B ? 2 : 4), len / (b === B ? 2 : 4)); });
        for (const f of [c.side[s].w, 0]) { const v = at(c, s, f, LOW + 0.02 + (f ? c.side[s].dy : 0)), l = lum(c, -0.6) * 0.5; b.p.push(...v); b.c.push(l, l * 0.96, l * 0.88); b.t.push(c.d / 4, f / 4); } return o;
      };
      for (let i = 0; i < P.length - 1; i++) {
        const a = P[i], c = P[i + 1], b = a.hall && c.hall ? B : A, sa = a.side[s], sc = c.side[s], gap = !sa.wall && !sc.wall, o = row(b, a), q = row(b, c), T = (u, v, w) => s < 0 ? b.i.push(u, v, w) : b.i.push(u, w, v);
        for (let k = gap ? 6 : 0; k < 8; k++) { T(o + k, q + k, q + k + 1); T(o + k, q + k + 1, o + k + 1); } T(o + 10, q + 10, q + 9); T(o + 10, q + 9, o + 9);
        if (!sa.wall || !sc.wall || a.hall || c.hall) continue;
        // cables on brackets, a walkway with a hand rail, and the lamps
        const bar = (off, h, t, hex) => { const u = at(a, s, sa.w - off, h), v = at(c, s, sc.w - off, h); thin.quad([u[0], u[1] - t, u[2]], [u[0], u[1] + t, u[2]], [v[0], v[1] + t, v[2]], [v[0], v[1] - t, v[2]], hex); };
        const k = 0.5 + 0.35 * lum(a, 2.6), g = v => { const e = clamp(v * k, 0, 255) | 0; return e << 16 | e << 8 | e; };
        for (const h of [2.35, 2.6, 2.85]) bar(0.12, h, 0.05, g(70)); if (sa.w > 3.6 && sc.w > 3.6) { const u0 = at(a, s, sa.w, 0.35), u1 = at(a, s, sa.w - 0.95, 0.35), v0 = at(c, s, sc.w, 0.35), v1 = at(c, s, sc.w - 0.95, 0.35), dn = q2 => [q2[0], q2[1] - 1, q2[2]]; thin.quad(u0, u1, v1, v0, g(205)); thin.quad(u1, dn(u1), dn(v1), v1, g(150)); bar(0.2, 1.4, 0.03, g(225)); }
        if (i % 4 === 0) { const u = at(a, s, sa.w - 0.1, 2.15); thin.box(u[0], u[1], u[2], 0.12, 0.85, 0.12, 0, g(110)); }
        if (Math.floor(a.d / 16) !== Math.floor((a.d + STEP) / 16) || i === 0 && false) continue;
        if (Math.abs((a.d % 16) - 8) < STEP / 2) { const u = at(a, s, sa.w - 0.16, 3.75); glow.box(u[0], u[1], u[2], 0.16, 0.16, 1.3, Math.atan2(a.tx, a.tz), 0xffe2ae); if (Math.floor(a.d / 16) % 4 === 1) { const e = P[Math.max(0, i - 2)], v = at(e, s, sa.w - 0.14, 1.95); glow.box(v[0], v[1], v[2], 0.07, 0.32, 0.8, Math.atan2(a.tx, a.tz), 0x1f9a4c); } }
      }
      for (let i = 4; i < P.length; i += 4) if (P[i].hall) { const c = P[i], q = c.side[s], u = at(c, s, q.hall ? Math.min(q.w - 1.5, 4) : 1.6, 5.85); glow.box(u[0], u[1], u[2], 0.22, 0.1, 3, Math.atan2(c.tx, c.tz), 0xfff4e0); }      // station lights
    }
    if (r.elec) for (let i = 0; i < P.length - 1; i++) { const a = at(P[i], 1, 0.05, 5.32), b = at(P[i + 1], 1, 0.05, 5.32), c = at(P[i + 1], 1, -0.05, 5.32), d = at(P[i], 1, -0.05, 5.32); thin.quad(a, b, c, d, 0x4a3426); thin.quad(a, [a[0], a[1] + 0.14, a[2]], [b[0], b[1] + 0.14, b[2]], b, 0x5a5f62); }      // the overhead power rail
    mesh(A, plain, 'tunnel-lining'); mesh(B, tiled, 'tunnel-hall');
  }
  const tm = thin.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'tunnel-fittings', false), gm = glow.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2.4, 2.4, 2.4) }), 'tunnel-lamps', false); slim(tm.geometry); slim(gm.geometry); root.add(tm, gm);

  // ---- mouths
  const K = new Kit(), CON = 0xb7b1a4, CAP = 0xcfcabd, DK = 0x8f8a7f; let n = 0;
  const railAt = (x, z, y, rad) => { const C = plan.C, i0 = Math.floor(x / C), j0 = Math.floor(z / C); for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) for (const q of plan.near.get(i + ',' + j) || []) if (Math.hypot(q[0] - x, q[2] - z) < rad && Math.abs(q[1] - y) < 5) return true; return false; };
  for (const g of plan.mouths) {
    n++; const e0 = g[0], D = [g.reduce((s, e) => s + e.dx, 0), g.reduce((s, e) => s + e.dz, 0)], L = Math.hypot(...D); D[0] /= L; D[1] /= L; const U = [-D[1], D[0]];
    const T = g.map(e => { const k = e.e ? -1 : 1, al = (e.p.x - e0.p.x) * D[0] + (e.p.z - e0.p.z) * D[1], lat = (e.p.x - e0.p.x) * U[0] + (e.p.z - e0.p.z) * U[1]; return { lat, al, y: e.p.y, lo: e.p.side[-k], hi: e.p.side[k] }; }).sort((a, b) => a.lat - b.lat);
    const front = Math.min(...T.map(t => t.al)) - 0.7, deep = Math.max(...T.map(t => t.al)) + 0.5 - front, base = Math.min(...T.map(t => t.y)), P = (u, h, v) => [e0.p.x + U[0] * u + D[0] * (front + v), h, e0.p.z + U[1] * u + D[1] * (front + v)];
    // openings: neighbouring tracks share one
    const O = []; for (const t of T) { const o = O[O.length - 1], a = t.lat - (t.lo.wall ? t.lo.w : Math.min(t.lo.w, WALL)), b = t.lat + (t.hi.wall ? t.hi.w : Math.min(t.hi.w, WALL)); if (o && a < o.b + 0.9) { o.b = Math.max(o.b, b); o.y0 = Math.min(o.y0, t.y); o.y1 = Math.max(o.y1, t.y); } else O.push({ a, b, y0: t.y, y1: t.y }); }
    // an open track right beside the mouth passes through it too, so no leg ever stands on rails
    const beside = (u, s) => { let w = null; for (const r of S.rails) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i]; if (Math.abs(a.x - e0.p.x) > 130 || Math.abs(a.z - e0.p.z) > 130) continue; const m = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z))); for (let k = 0; k <= m; k++) { const f = k / m, dx = a.x + (b.x - a.x) * f - e0.p.x, dz = a.z + (b.z - a.z) * f - e0.p.z, al = dx * D[0] + dz * D[1] - front, la = dx * U[0] + dz * U[1]; if (al > -0.8 && al < deep + 0.8 && Math.abs(a.y + (b.y - a.y) * f - base) < 5 && (la - u) * s > -1.9 && (la - u) * s < 3) w = w === null ? la : s > 0 ? Math.max(w, la) : Math.min(w, la); } } return w; };
    for (let k = 0; k < 3; k++) { const o = O[O.length - 1], w = beside(o.b, 1), f = O[0], v = beside(f.a, -1); if (w !== null && w + 2.3 > o.b) o.b = w + 2.3; if (v !== null && v - 2.3 < f.a) f.a = v - 2.3; }
    let x0 = O[0].a, x1 = O[O.length - 1].b; const free = (u, v) => { const q = P(u, 0, v); return !railAt(q[0], q[2], base, 2.3); }; let e1 = 0.9, e2 = 0.9; while (e1 < 5 && free(x0 - e1 - 0.8, 0)) e1 += 0.5; while (e2 < 5 && free(x1 + e2 + 0.8, 0)) e2 += 0.5; x0 -= e1; x1 += e2;
    const gnd = []; for (let u = x0; u <= x1; u += 2) for (const v of [2, 5]) { const q = P(u, 0, v); gnd.push(hAt(q[0], q[2])); } gnd.sort((a, b) => a - b); const y1 = Math.max(...T.map(t => t.y)), top = clamp(gnd[gnd.length * 0.8 | 0] + 1, y1 + 7.5, y1 + 9.5);
    g.box = { P, x0, x1, deep, y: y1 + TOP };
    const sh = new THREE.Shape(); sh.moveTo(x0, base - 1.6); for (const o of O) { const s = Math.min(1.25, (o.b - o.a) * 0.2), q = [[o.a, base - 1.6], [o.a, o.y1 + 3.7], [o.a + 0.18, o.y1 + 4.5], [o.a + 0.6, o.y1 + 5.2], [o.a + s, o.y1 + 5.75], [o.a + s * 1.85, o.y1 + ROOF - 0.04], [o.b - s * 1.85, o.y1 + ROOF - 0.04], [o.b - s, o.y1 + 5.75], [o.b - 0.6, o.y1 + 5.2], [o.b - 0.18, o.y1 + 4.5], [o.b, o.y1 + 3.7], [o.b, base - 1.6]]; for (const p of q) sh.lineTo(p[0], p[1]); o.q = q; } sh.lineTo(x1, base - 1.6); sh.lineTo(x1, top); sh.lineTo(x0, top);
    const pts = sh.getPoints(), F = THREE.ShapeUtils.triangulateShape(pts, []); for (const f of F) K.tri(...f.map(i => P(pts[i].x, pts[i].y, 0)), CON); for (const f of F) K.tri(...f.map(i => P(pts[i].x, pts[i].y, deep)), CON);
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; K.quad(P(a.x, a.y, 0), P(b.x, b.y, 0), P(b.x, b.y, deep), P(a.x, a.y, deep), CON); }
    for (const o of O) for (let i = 0; i < o.q.length - 1; i++) { const a = o.q[i], b = o.q[i + 1], m = (o.a + o.b) / 2, out = q => [q[0] + (q[1] > o.y1 + 5.5 ? 0 : Math.sign(q[0] - m) * 0.55) + (q[1] > o.y1 + 4 && q[1] < o.y1 + 5.9 ? Math.sign(q[0] - m) * 0.2 : 0), q[1] + (q[1] > o.y1 + 4 ? 0.5 : 0)], A = out(a), B = out(b); K.quad(P(a[0], a[1], -0.18), P(b[0], b[1], -0.18), P(B[0], B[1], -0.18), P(A[0], A[1], -0.18), CAP); K.quad(P(A[0], A[1], -0.18), P(B[0], B[1], -0.18), P(B[0], B[1], 0), P(A[0], A[1], 0), DK); K.quad(P(a[0], a[1], -0.18), P(b[0], b[1], -0.18), P(b[0], b[1], 0), P(a[0], a[1], 0), DK); }      // raised edge round the opening
    for (const o of O) { const q = P((o.a + o.b) / 2, 0, (deep - 2.4) / 2 + 0.6); K.box(q[0], base - 2, q[2], o.b - o.a, 1.34, deep + 3.6, Math.atan2(D[0], D[1]), 0x4d4a45); const f = P((o.a + o.b) / 2, 0, -4.2); K.box(f[0], base - 2.4, f[2], o.b - o.a + 1.1, 1.5, 7, Math.atan2(D[0], D[1]), 0x4d4a45); }      // track bed through the mouth
    const yaw = Math.atan2(D[0], D[1]), slab = (u0, u1, h0, h1, v0, v1, hex) => { const q = P((u0 + u1) / 2, 0, (v0 + v1) / 2); K.box(q[0], h0, q[2], u1 - u0, h1 - h0, v1 - v0, yaw, hex); }; slab(x0 - 0.2, x1 + 0.2, top, top + 0.35, -0.3, deep + 0.3, CAP); for (let u = x0 + 0.3; u <= x1 - 0.2; u += 2) slab(u, u + 0.08, top + 0.35, top + 1.4, 0.2, 0.28, 0x6b7378); for (const h of [0.85, 1.35]) slab(x0 + 0.2, x1 - 0.1, top + h, top + h + 0.06, 0.2, 0.28, 0x6b7378);      // capping and safety rail
    for (const [x, s] of [[O[0].a - 0.55, -1], [O[O.length - 1].b + 0.55, 1]]) { let len = 0; while (len < 14 && free(x + s * (0.35 + len * 0.12), -len - 1)) len++; if (len < 2) continue; const W = v => x + s * v * 0.12, H = v => mix(top, base + 1.6, Math.pow(v / 14, 0.9)); for (let v = 0; v < len; v++) { const a = [W(v), W(v + 1)], h = [H(v), H(v + 1)]; for (const o of [0, 0.6 * s]) K.quad(P(a[0] + o, base - 1.6, -v), P(a[0] + o, h[0], -v), P(a[1] + o, h[1], -v - 1), P(a[1] + o, base - 1.6, -v - 1), CON); K.quad(P(a[0] - 0.1 * s, h[0], -v), P(a[0] + 0.7 * s, h[0], -v), P(a[1] + 0.7 * s, h[1], -v - 1), P(a[1] - 0.1 * s, h[1], -v - 1), CAP); } const v = -len, h = H(len), u = W(len); K.quad(P(u, base - 1.6, v), P(u, h, v), P(u + 0.6 * s, h, v), P(u + 0.6 * s, base - 1.6, v), CON); }      // wing walls
  }
  // ---- a roof behind each headwall, over the wedge of earth between tunnels that run apart
  for (const g of plan.mouths) { if (!g.box) continue; const { P, x0, x1, deep, y } = g.box; const n = Math.ceil((x1 - x0 - 1) / 3), w = (x1 - x0 - 1) / n, at = (u, v) => { const q = P(u, 0, v), h = hAt(q[0], q[2]); q[1] = Math.max(y - 0.9, Math.min(y, h - 0.15)); q.h = h; return q; }; for (let v = deep; v < deep + 24; v += 3) for (let i = 0; i < n; i++) { const u = x0 + 0.5 + i * w, c = [at(u, v), at(u + w, v), at(u + w, v + 3), at(u, v + 3)]; if (c.some(q => q.h < y - 1)) continue; K.quad(...c, 0x6f6b62); } }
  // ---- where the ground is lower than the tunnel roof, the tunnel stands out of it as a concrete box
  const low = []; for (const { P } of plan.lines) for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], c = P[i + 1], A = at(a, -1, a.side[-1].w + 0.5, TOP), B = at(a, 1, a.side[1].w + 0.5, TOP), C = at(c, 1, c.side[1].w + 0.5, TOP), E = at(c, -1, c.side[-1].w + 0.5, TOP), g = q => hAt(q[0], q[2]) - q[1]; if (Math.min(g(A), g(B), g(C), g(E), g(at(a, 1, 0, TOP))) > 0.6) continue; low.push([A, B, C, E, (a.y + c.y) / 2 + TOP - 0.2]);
    K.quad(A, E, C, B, 0x9a958a); for (const [s, p, q] of [[-1, A, E], [1, B, C]]) if (a.side[s].wall && c.side[s].wall && !railAt(p[0], p[2], a.y, 2.6) && !railAt(q[0], q[2], c.y, 2.6)) K.quad(p, q, [q[0], q[1] - 7.5, q[2]], [p[0], p[1] - 7.5, p[2]], CON);
  }
  S.tunnelLow = low;
  const km = K.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }), 'tunnel-mouths'); root.add(km); scene.add(root);
  return { root, mouths: plan.mouths, count: n, low: low.length };
}
