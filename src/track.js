// Permanent way: ballast, sleepers, rails, bridges, platforms.
import { poleCheck } from './railclear.js';
import * as THREE from 'three';
import { hAt, rng } from './world.js';

const GAUGE = 1.067;

function ballastTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'), r = rng(11);
  g.fillStyle = '#6a635b'; g.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 5000; i++) { const v = 70 + r() * 80; g.fillStyle = `rgb(${v},${v * .95},${v * .88})`; g.fillRect(r() * 256, r() * 64, 2, 2); }
  // concrete sleeper across the middle (ribbon is 3.0 m wide, sleeper 2.15 m)
  g.fillStyle = '#b3aea4'; g.fillRect(128 - 92, 20, 184, 24);
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(128 - 92, 42, 184, 3);
  g.fillStyle = '#3b3632'; g.fillRect(128 - 50, 18, 9, 28); g.fillRect(128 + 41, 18, 9, 28); // fastenings / rail shadow
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; return t;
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
    g.setIndex(this.i); return new THREE.Mesh(g, mat);
  }
}

export function buildTrack(scene, S) {
  const ballast = new Strip(), rails = new Strip(), deck = new Strip();
  const RT = [.78, .76, .74], RS = [.33, .21, .15];
  const half = GAUGE / 2, hw = 0.035;
  const piers = [];
  for (const r of S.rails) {
    const pts = smoothLine(r.p, 2.5); r.pts = pts;
    ballast.sweep(pts, [[-2.2, -0.62, 0], [-1.5, -0.2, 0.02], [1.5, -0.2, 0.98], [2.2, -0.62, 1]], 1 / 0.685,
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
  rm.castShadow = false; rm.receiveShadow = true; scene.add(rm);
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
