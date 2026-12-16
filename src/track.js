// Permanent way: ballast, sleepers, rails, bridges, platforms.
import { poleCheck } from './railclear.js';
import { pick, settle } from './device.js';
import * as THREE from 'three';
import { hAt, rng } from './world.js';

const GAUGE = 1.067;

// Crushed stone and concrete sleepers: 4.6 m across (the sloping shoulders too) by four sleepers along
export function stones(g, w, h, px, r, n, pal) {       // loose angular stones with a lit top edge and a shadow below, wrapping at the edges
  for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, s = px * (0.55 + r() * 0.9), c = pal[(r() * pal.length) | 0], a = r() * 3.2, P = []; const m = 5 + (r() * 3 | 0); for (let k = 0; k < m; k++) { const t = a + k / m * 6.283, q = s * (0.7 + r() * 0.45); P.push([Math.cos(t) * q, Math.sin(t) * q * 0.85]); }
    const v = 0.72 + r() * 0.5, col = f => `rgb(${c.map(q => Math.min(255, q * v * f) | 0)})`;
    for (const ox of x < s * 2 ? [0, w] : x > w - s * 2 ? [0, -w] : [0]) for (const oy of y < s * 2 ? [0, h] : y > h - s * 2 ? [0, -h] : [0]) { const draw = (dx, dy, k, f) => { g.fillStyle = f; g.beginPath(); P.forEach((q, j) => j ? g.lineTo(x + ox + dx + q[0] * k, y + oy + dy + q[1] * k) : g.moveTo(x + ox + dx + q[0] * k, y + oy + dy + q[1] * k)); g.fill(); }; draw(px * 0.18, px * 0.28, 1.08, 'rgba(18,16,14,.6)'); draw(0, 0, 1, col(0.86)); draw(-px * 0.1, -px * 0.14, 0.62, col(1.16)); } }
}
function ballastTexture() {
  const W = pick(1024, 512, 256), H = W * 0.625 | 0, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), r = rng(11), m = W / 4.6, cx = W / 2, per = H / 4;       // m = pixels a metre
  g.fillStyle = '#3d3833'; g.fillRect(0, 0, W, H);
  const GREY = [[168, 162, 153], [144, 137, 128], [186, 180, 170], [124, 115, 105], [158, 142, 123], [176, 163, 145], [110, 105, 100]];
  stones(g, W, H, m * 0.034, r, 10500, GREY);
  g.fillStyle = 'rgba(96,66,42,.2)'; g.fillRect(cx - 0.95 * m, 0, 1.9 * m, H); g.fillStyle = 'rgba(40,30,24,.22)'; g.fillRect(cx - 0.35 * m, 0, 0.7 * m, H);       // rust and oil between the rails
  for (let k = 0; k < 4; k++) { const y = k * per + per * 0.31, h = per * 0.38, w = 2.15 * m, x = cx - w / 2;
    g.fillStyle = 'rgba(15,12,10,.5)'; g.fillRect(x - 2, y + 2, w + 4, h + per * 0.07); const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, '#c2bcb0'); q.addColorStop(0.2, '#aea89c'); q.addColorStop(1, '#8d877c'); g.fillStyle = q; g.fillRect(x, y, w, h);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '40,34,28' : '225,220,210'},${0.05 + r() * 0.13})`; g.fillRect(x + r() * w, y + r() * h, 1 + r() * 4, 1 + r() * 2); } g.fillStyle = 'rgba(110,62,32,.3)'; for (const s of [-1, 1]) g.fillRect(cx + s * 0.533 * m - 0.14 * m, y, 0.28 * m, h);
    g.fillStyle = '#2f2a26'; for (const s of [-1, 1]) for (const e of [-1, 1]) g.fillRect(cx + s * 0.533 * m + e * 0.085 * m - 0.03 * m, y + h * 0.25, 0.06 * m, h * 0.5); }
  stones(g, W, H, m * 0.03, r, 420, GREY);      // a few stones lying on the sleepers
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; return settle(t);
}

export function smoothLine(p, step = 2.5) {
  if (p.length < 3) {
    const a = p[0], b = p[p.length - 1], L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.ceil(L / step)), out = [];
    for (let k = 0; k <= n; k++) out.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, a[2] + (b[2] - a[2]) * k / n));
    return out;
  }
  const curve = new THREE.CatmullRomCurve3(p.map(q => new THREE.Vector3(q[0], q[1], q[2])), false, 'centripetal');
  const L = curve.getLength(); return curve.getSpacedPoints(Math.max(2, Math.ceil(L / step)));
}

class Strip {
  constructor() { this.v = []; this.i = []; }
  // cross-section points [offset, dy, u] swept along pts
  sweep(pts, sect, vScale, colors) {
    const n = pts.length, k = sect.length, base = this.v.length / 11; let d = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      let tx = b.x - a.x, tz = b.z - a.z; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
      if (i) d += pts[i].distanceTo(pts[i - 1]);
      for (let j = 0; j < k; j++) {
        const s = sect[j], c = colors ? colors[j] : [1, 1, 1];
        // normal from neighbouring section points
        const p0 = sect[Math.max(0, j - 1)], p1 = sect[Math.min(k - 1, j + 1)]; let nx = -(p1[1] - p0[1]), ny = p1[0] - p0[0]; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
        this.v.push(pts[i].x - tz * s[0], pts[i].y + s[1], pts[i].z + tx * s[0], -tz * nx, ny, tx * nx, s[2], d * vScale, c[0], c[1], c[2]);
      }
    }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < k - 1; j++) {
      if (sect[j][3]) continue; // break in the section
      const o = base + i * k + j; this.i.push(o, o + k, o + 1, o + 1, o + k, o + k + 1);
    }
  }
  mesh(mat) {
    const ib = new THREE.InterleavedBuffer(new Float32Array(this.v), 11), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0));
    g.setAttribute('normal', new THREE.InterleavedBufferAttribute(ib, 3, 3));
    g.setAttribute('uv', new THREE.InterleavedBufferAttribute(ib, 2, 6));
    g.setAttribute('color', new THREE.InterleavedBufferAttribute(ib, 3, 8));
    g.setIndex(this.i); this.v = []; this.i = []; return new THREE.Mesh(g, mat);
  }
}

export function buildTrack(scene, S) {
  const ballast = new Strip(), rails = new Strip(), deck = new Strip();
  const RT = [.78, .76, .74], RS = [.33, .21, .15];
  const half = GAUGE / 2, hw = 0.035;
  const piers = [];
  for (const r of S.rails) {
    const pts = smoothLine(r.p, 2.5); r.pts = pts;
    ballast.sweep(pts, [[-2.2, -0.62, 0], [-1.5, -0.2, 0.174], [1.5, -0.2, 0.826], [2.2, -0.62, 1]], 1 / 2.74,
      r.kind === 'tunnel' ? [[.5, .5, .5], [.62, .62, .62], [.62, .62, .62], [.5, .5, .5]] : null);
    for (const s of [-1, 1]) {
      const c = s * half;
      rails.sweep(pts, [[c - hw, 0, 0], [c + hw, 0, 0]], 1, [RT, RT]);
      rails.sweep(pts, [[c - hw, -0.17, 0], [c - hw, 0, 0]], 1, [RS, RS]);
      rails.sweep(pts, [[c + hw, 0, 0], [c + hw, -0.17, 0]], 1, [RS, RS]);
    }
    if (r.kind === 'surface') {            // a road runs under the line here: carry the track on a deck
      let a = -1; for (let i = 0; i <= pts.length; i++) { const gap = i < pts.length && pts[i].y - hAt(pts[i].x, pts[i].z) > 1.7; if (gap && a < 0) a = i; if (!gap && a >= 0) { const q = pts.slice(Math.max(0, a - 2), Math.min(pts.length, i + 2)); if (q.length > 1) deck.sweep(q, [[-1.55, -0.55, 0], [-1.55, -1.3, 0], [1.55, -1.3, 0], [1.55, -0.55, 0]], 1, null); a = -1; } }
    }
    if (r.kind === 'bridge') {
      deck.sweep(pts, [[-2.6, -0.6, 0], [-2.6, -1.9, 0], [2.6, -1.9, 0], [2.6, -0.6, 0]], 1, null);
      let d = 0; for (let i = 1; i < pts.length; i++) { d += pts[i].distanceTo(pts[i - 1]); if (d > 22) { d = 0; piers.push(pts[i]); } }
    }
  }
  const bm = ballast.mesh(new THREE.MeshStandardMaterial({ map: ballastTexture(), roughness: 1, vertexColors: true, side: THREE.DoubleSide }));
  bm.receiveShadow = true; bm.name = 'ballast'; scene.add(bm);
  const rm = rails.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.42, envMapIntensity: 0.55, side: THREE.DoubleSide }));
  rm.castShadow = false; rm.receiveShadow = true; rm.userData.far = 3500; rm.userData.dull = true; scene.add(rm);      // rails further off are far thinner than a dot of the picture; the ballast stays
  if (deck.v.length) {
    const dm = deck.mesh(new THREE.MeshStandardMaterial({ color: 0x9c978d, roughness: .9, side: THREE.DoubleSide })); dm.castShadow = dm.receiveShadow = true; scene.add(dm);
    const pm = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 1, 3.6), new THREE.MeshStandardMaterial({ color: 0x8f8a80, roughness: .9 }), piers.length);
    const M = new THREE.Matrix4();
    const onRail = poleCheck(S); pm.name = 'rail-pier'; piers.forEach((p, i) => { if (onRail(p.x, p.z, hAt(p.x, p.z), p.y - 1.9) || [-1.7, 1.7].some(e => onRail(p.x + e, p.z, hAt(p.x, p.z), p.y - 1.9) || onRail(p.x, p.z + e, hAt(p.x, p.z), p.y - 1.9))) { pm.setMatrixAt(i, M.makeScale(0, 0, 0)); return; }        // no pier on another line
      const g = hAt(p.x, p.z), h = Math.max(0.1, p.y - 1.9 - g); M.makeScale(1, h, 1); M.setPosition(p.x, g + h / 2, p.z); pm.setMatrixAt(i, M); });
    pm.castShadow = true; scene.add(pm);
  }
  buildPlatforms(scene, S);
}

function buildPlatforms(scene, S) {
  const V = [], I = [], col = new THREE.Color();
  const push = (x, y, z, nx, ny, nz, c) => { col.setHex(c); V.push(x, y, z, nx, ny, nz, col.r, col.g, col.b); };
  for (const pl of S.platforms) {
    let p = pl.p.slice(); if (p.length > 3 && p[0][0] === p[p.length - 1][0] && p[0][1] === p[p.length - 1][1]) p.pop();
    if (p.length < 3) continue;
    let A = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; A += p[i][0] * q[1] - q[0] * p[i][1]; }
    if (A < 0) p.reverse();
    const top = pl.y + 1.0, bot = pl.y - (pl.layer < 0 ? 4.2 : 0.7);      // underground platforms beside each other can be at different heights
    pl.top = top;
    for (let i = 0; i < p.length; i++) {
      const a = p[i], q = p[(i + 1) % p.length], dx = q[0] - a[0], dz = q[1] - a[1], L = Math.hypot(dx, dz) || 1, nx = dz / L, nz = -dx / L, o = V.length / 9;
      push(a[0], bot, a[1], nx, 0, nz, 0x8b867c); push(q[0], bot, q[1], nx, 0, nz, 0x8b867c); push(q[0], top, q[1], nx, 0, nz, 0xcfcabd); push(a[0], top, a[1], nx, 0, nz, 0xcfcabd);
      I.push(o, o + 2, o + 1, o, o + 3, o + 2);
    }
    const tris = THREE.ShapeUtils.triangulateShape(p.map(q => new THREE.Vector2(q[0], q[1])), []), o = V.length / 9;
    for (const q of p) push(q[0], top, q[1], 0, 1, 0, 0x55575b);
    for (const t of tris) I.push(o + t[0], o + t[2], o + t[1]);
  }
  const ib = new THREE.InterleavedBuffer(new Float32Array(V), 9), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0));
  g.setAttribute('normal', new THREE.InterleavedBufferAttribute(ib, 3, 3));
  g.setAttribute('color', new THREE.InterleavedBufferAttribute(ib, 3, 6));
  g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: THREE.DoubleSide }));
  m.castShadow = m.receiveShadow = true; m.name = 'platforms'; scene.add(m);
}
