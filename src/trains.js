// Rolling stock: NGR (700 series) and IMU160 / SMU260, built from code with painted atlases.
import * as THREE from 'three'; import { doorSkin } from './doorskin.js';
import { LITE, pick, settle } from './device.js';

const AW = 4096, AH = 1024, ROW_L = 0, ROW_R = 256, ROW_ROOF = 512, ROW_F = 640, SIDE_H = 256, LOFT_W = 1536, LOFT_H = 384, CAP_X = 2400, CAP_W = 768, CAP_SZ = 384, DOOR_X = 2048, DOOR_W = 256;
const Y_SOLE = 0.5, Y_CANT = 3.2, Y_ROOF = 3.87, FRONT_Y0 = 0.5, FRONT_Y1 = 3.9, FRONT_HW = 1.4, HW = 1.373, WIRE = 5.3;

export const SPEC = {
  NGR: { cars: ['dm', 'pan', 'mid', 'mid', 'pan', 'dm'], len: { dm: 25.085, pan: 24, mid: 24 }, nose: 2.12, prefix: [3, 4, 5, 6, 7, 8], vmax: 140 / 3.6, acc: 0.95, brk: 0.95, clearcoat: 0.7 },
  IMU: { cars: ['dm', 'pan', 'dm'], len: { dm: 24.21, pan: 24, mid: 24 }, nose: 0.9, prefix: [5, 7, 8], vmax: 130 / 3.6, acc: 0.85, brk: 0.95, clearcoat: 0.0 },
};
const PROFILE = [[1.30, 0.50], [1.373, 0.85], [1.373, 2.75], [1.33, 3.2], [1.2, 3.5], [0.9, 3.72], [0.45, 3.84], [0, 3.87]];

// Cab shapes. Each station along the nose: [distance ahead of the cab bulkhead, width scale, top, bottom, how far the section has morphed to an ellipse].
const NOSE = {
  IMU: [[0, 1, 3.87, 0.5, 0], [0.4, 1, 3.87, 0.5, 0], [0.75, 1, 3.87, 0.5, 0], [0.825, 0.985, 3.859, 0.505, 0], [0.88, 0.945, 3.83, 0.52, 0], [0.9, 0.891, 3.79, 0.54, 0]],
};
// body outline from the left sole bar over the roof to the right sole bar: [x, y, q] with q = -1 .. 1 by distance along the skin
const RING = (() => {
  const pts = [...PROFILE.map(q => [-q[0], q[1]]), ...PROFILE.slice(0, -1).reverse().map(q => [q[0], q[1]])], out = [];
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2)); for (let k = 0; k < n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
  out.push(pts[pts.length - 1]);
  let d = 0; const len = [0]; for (let i = 1; i < out.length; i++) len.push(d += Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
  return out.map((q, i) => [q[0], q[1], len[i] / d * 2 - 1]);
})();
const faceZ = y => 0.9 - Math.max(0, y - 1.2) * 0.04;          // IMU front leans back a little
function nosePt(type, st, base) {
  const [dz, ws, top, bot, rnd] = st, yn = (base[1] - Y_SOLE) / (Y_ROOF - Y_SOLE);
  let x = base[0] * ws, y = bot + yn * (top - bot);
  if (rnd > 0) { const th = base[2] * Math.PI * 0.8, ex = HW * ws * Math.sin(th), ey = (top + bot) / 2 + (top - bot) / 2 * Math.cos(th); x += (ex - x) * rnd; y += (ey - y) * rnd; }
  return [x, y, type === 'IMU' ? dz - Math.max(0, y - 1.2) * 0.04 * (dz / 0.9) : dz];
}
// NGR front: every level of the cab is a rounded-off plan curve, as deep as the side view says and as wide as the body.
const NGR_Z = [[0.5, 1.86], [0.7, 2.0], [1.0, 2.09], [1.35, 2.12], [1.65, 2.05], [1.95, 1.87], [2.4, 1.53], [2.9, 1.14], [3.3, 0.82], [3.6, 0.53], [3.75, 0.34], [3.84, 0.15], [3.87, 0]];
const lerpT = (T, y) => { let i = 0; while (i < T.length - 2 && T[i + 1][0] < y) i++; const t = Math.min(1, Math.max(0, (y - T[i][0]) / (T[i + 1][0] - T[i][0]))); return T[i][1] + (T[i + 1][1] - T[i][1]) * t; };
const ngrZ = y => y > 3.7 ? lerpT(NGR_Z, y) : (lerpT(NGR_Z, Math.max(0.5, y - 0.12)) + lerpT(NGR_Z, y) + lerpT(NGR_Z, Math.min(3.7, y + 0.12))) / 3;
const PROF_Y = PROFILE.map(q => [q[1], q[0]]), ngrW = y => lerpT(PROF_Y, y);
const PLAN = (() => {          // unit plan curve |x|^n + |z|^n = 1, evenly spaced along its length: s = 0 at the centre, 1 at the body side
  const raw = [], N = 600, n = 2.9; let d = 0; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI / 2, x = Math.sin(a) ** (2 / n), z = Math.abs(Math.cos(a)) ** (2 / n); if (i) d += Math.hypot((x - raw[i - 1][1]) * 1.37, (z - raw[i - 1][2]) * 1.8); raw.push([d, x, z]); }
  return s => { const t = Math.min(1, Math.abs(s)) * d; let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (raw[m][0] < t) lo = m; else hi = m; } const k = (t - raw[lo][0]) / (raw[hi][0] - raw[lo][0] || 1); return [Math.sign(s) * (raw[lo][1] + (raw[hi][1] - raw[lo][1]) * k), raw[lo][2] + (raw[hi][2] - raw[lo][2]) * k]; };
})();
const ngrPt = (s, y) => { const [a, b] = PLAN(s); return [a * ngrW(y), y, b * ngrZ(y)]; };
function onFront(x, y) {            // point and outward normal where the front is seen at (x, y)
  let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (ngrPt(m, y)[0] < Math.abs(x)) lo = m; else hi = m; }
  const s = lo * (Math.sign(x) || 1), V3 = q => new THREE.Vector3(...q), p = V3(ngrPt(s, y)), n = V3(ngrPt(s + 0.01, y)).sub(V3(ngrPt(s - 0.01, y))).cross(V3(ngrPt(s, y + 0.02)).sub(V3(ngrPt(s, y - 0.02)))).normalize();
  return { p, n };
}

// ---------------------------------------------------------------- painting (colour / roughness+metal / emissive in one pass)
const FINE = pick(1, 0.5, 0.375);      // smaller pictures on tablets
const PART = [1, 0.5, 0.5];      // the shine and glow sheets are flat patches: half the size of the colour sheet shows no difference and saves 200 MB
class Painter {
  constructor() {
    this.c = [0, 1, 2].map(i => { const c = document.createElement('canvas'); c.width = AW * FINE * PART[i]; c.height = AH * FINE * PART[i]; return c; });
    this.g = this.c.map((c, i) => { const g = c.getContext('2d'); g.scale(FINE * PART[i], FINE * PART[i]); return g; });
    this.g[0].fillStyle = '#888'; this.g[0].fillRect(0, 0, AW, AH); this.g[1].fillStyle = 'rgb(0,150,0)'; this.g[1].fillRect(0, 0, AW, AH);
    this.g[2].fillStyle = '#000'; this.g[2].fillRect(0, 0, AW, AH);
  }
  set(m) { this.m = m; }
  _styles(m) { return [m.c, `rgb(0,${Math.round((m.r ?? 0.5) * 255)},${Math.round((m.m ?? 0) * 255)})`, m.e || '#000']; }
  rect(x, y, w, h, m) { const s = this._styles(m); this.g.forEach((g, i) => { g.fillStyle = s[i]; g.fillRect(x, y, w, h); }); }
  path(fn, m) { const s = this._styles(m); this.g.forEach((g, i) => { g.fillStyle = s[i]; g.beginPath(); fn(g); g.fill(); }); }
  text(t, x, y, px, col, align = 'center', font = 'Arial') { const g = this.g[0]; g.fillStyle = col; g.font = `bold ${px}px ${font}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, x, y); }
  side(draw, x, y, sx, sy, size, col) { const g = this.g[0]; g.save(); g.translate(x, y); g.scale(sx / 100, sy / 100); g.fillStyle = col; g.font = `italic bold ${size * 100}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; draw(g); g.restore(); }
  textures() {
    return this.c.map((c, i) => { const t = new THREE.CanvasTexture(c); t.colorSpace = i === 1 ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 16; return settle(t); });
  }
}
const GLASS = { c: '#15181d', r: 0.06, m: 0.75 }, GLASS_LIT = { c: '#1b2026', r: 0.06, m: 0.75, e: '#ffe9c4' };

const SEAM = { c: '#3c3f43', r: 0.5 }, NGR_SILVER = { c: '#ccd0d4', r: 0.3, m: 0.45 }, NGR_LOW = { c: '#b2b6ba', r: 0.36, m: 0.45 };
function paintSide(P, row, type, role, L, mirror) {
  const sx = AW / L, sy = SIDE_H / (Y_CANT - Y_SOLE);
  const X = z => { const t = (z + L / 2) / L; return (mirror ? 1 - t : t) * AW; };          // z along the car, cab at +z
  const Y = y => row + (Y_CANT - y) * sy;
  const box = (z0, z1, y0, y1, m) => { const a = X(z0), b = X(z1); P.rect(Math.min(a, b), Y(y1), Math.abs(b - a), (y1 - y0) * sy, m); };
  const cab = role === 'dm', nose = SPEC[type].nose;
  let seed = type.length * 7 + L * 13 + (mirror ? 5 : 0); const rnd = () => (seed = (seed * 16807 + 11) % 2147483647) / 2147483647;
  const people = (za, zb) => {             // seat backs and a few heads behind the glass (they show against the lit interior at night)
    for (let z = za + 0.2; z < zb - 0.3; z += 0.52) {
      box(z, z + 0.4, 1.9, 2.13, { c: '#262b31', r: 0.2, m: 0.5 });
      if (rnd() < 0.42) P.path(g => { g.arc(X(z + 0.2), Y(2.3), 0.115 * sy, 0, 7); g.rect(Math.min(X(z + 0.04), X(z + 0.36)), Y(2.2), Math.abs(X(z + 0.36) - X(z + 0.04)), 0.09 * sy); }, { c: '#15171a', r: 0.3, m: 0.4 });
    }
  };
  const aperture = (dz, hw, y1) => {       // doorway behind the sliding leaves
    box(dz - hw, dz + hw, 1.02, y1, { c: '#2a2c2f', r: 0.6, e: '#4a4234' }); box(dz - hw, dz + hw, 1.02, 1.14, { c: '#55585c', r: 0.6, e: '#2a251c' });
    for (const o of [-0.34, 0, 0.34]) box(dz + o - 0.022, dz + o + 0.022, 1.14, y1 - 0.25, { c: '#e9b019', r: 0.35, e: '#5a430a' });
    box(dz - hw, dz + hw, y1 - 0.22, y1, { c: '#1b1c1e', r: 0.6, e: '#6a6048' });
  };
  const hazard = (za, zb, y0, y1) => {       // yellow and black chevrons on the door meeting edges
    box(za, zb, y0, y1, { c: '#f4b01c', r: 0.38 });
    for (let y = y0; y < y1; y += 0.22) P.path(g => { g.moveTo(X(za), Y(y)); g.lineTo(X(zb), Y(Math.min(y1, y + 0.11))); g.lineTo(X(zb), Y(Math.min(y1, y + 0.22))); g.lineTo(X(za), Y(Math.min(y1, y + 0.11))); g.closePath(); }, { c: '#141414', r: 0.5 });
  };
  const doorZ = cab ? [-L / 2 + 5.6, L / 2 - 8.4] : [-L / 2 + 5.8, L / 2 - 5.8];
  if (type === 'NGR') {
    box(-L / 2, L / 2, Y_SOLE, Y_CANT, NGR_SILVER);
    box(-L / 2, L / 2, Y_SOLE, 0.98, NGR_LOW);
    box(-L / 2, L / 2, 0.97, 0.99, { c: '#6f7378', r: 0.4 }); for (let z = -L / 2 + 3; z < L / 2 - 3; z += 3) box(z - 0.006, z + 0.006, Y_SOLE, 1.8, { c: '#9b9fa3', r: 0.4, m: 0.3 });
    const bandEnd = cab ? L / 2 - nose - 2.2 : L / 2 - 0.5;
    box(-L / 2 + 0.5, bandEnd, 1.78, 2.84, { c: '#17191d', r: 0.16, m: 0.4 });
    // windows between the door pairs and at the ends
    const spans = [[-L / 2 + 0.75, doorZ[0] - 1.25], [doorZ[0] + 1.5, doorZ[1] - 1.5], [doorZ[1] + 1.5, bandEnd - 0.25]]; spans[0][1] -= 0.25;
    for (const [a, b] of spans) { const n = Math.max(1, Math.round((b - a) / 1.75)), w = (b - a) / n; for (let i = 0; i < n; i++) { box(a + i * w + 0.07, a + (i + 1) * w - 0.07, 1.9, 2.72, GLASS_LIT); people(a + i * w + 0.07, a + (i + 1) * w - 0.07); } }
    for (const dz of doorZ) {
      box(dz - 0.92, dz + 0.92, 0.7, 3.13, { c: '#f4b01c', r: 0.36 }); box(dz - 0.94, dz - 0.92, 0.7, 3.13, SEAM); box(dz + 0.92, dz + 0.94, 0.7, 3.13, SEAM);   // yellow door surround down to the sill
      aperture(dz, 0.78, 3.06);
      for (const sg of [-1, 1]) box(dz + sg * 0.98 - 0.04, dz + sg * 0.98 + 0.04, 1.38, 1.46, { c: '#1f9d4d', r: 0.4, e: '#0c5a26' });
      box(dz - 1.46, dz - 0.92, 1.78, 2.84, { c: '#1a5fae', r: 0.3 }); box(dz + 0.92, dz + 1.46, 1.78, 2.84, { c: '#d2203c', r: 0.3 });
      for (const [k, w] of [[0, 0.3], [1, 0.36], [2, 0.22]]) { box(dz - 1.38, dz - 1.38 + w, 2.56 - k * 0.09, 2.6 - k * 0.09, { c: '#dfe8f4', r: 0.4 }); box(dz + 1.0, dz + 1.0 + w, 2.3 - k * 0.09, 2.34 - k * 0.09, { c: '#f7dde2', r: 0.4 }); }   // small print on the panels
      box(dz + 1.62, dz + 1.8, 2.22, 2.5, { c: '#e9eef3', r: 0.3 }); box(dz + 1.64, dz + 1.78, 2.38, 2.48, { c: '#1a5fae', r: 0.3 });                     // window sticker
      box(dz + 1.02, dz + 1.3, 1.22, 1.36, { c: '#e8efe9', r: 0.4 }); box(dz + 1.04, dz + 1.28, 1.24, 1.34, { c: '#1d8a48', r: 0.4 });
      box(dz - 0.82, dz + 0.82, 0.94, 1.02, { c: '#8a8d90', r: 0.3, m: 0.8 });
    }
    box(-L / 2, L / 2, 3.13, 3.2, { c: '#c4c7ca', r: 0.4 });                                       // rain gutter
    box(doorZ[0] + 1.5, doorZ[0] + 2.5, 2.88, 3.04, { c: '#060606', r: 0.2 });                     // side destination display
    for (let z = doorZ[0] + 1.58; z < doorZ[0] + 2.42; z += 0.075) box(z, z + 0.045, 2.93, 2.99, { c: '#3a2a05', r: 0.3, e: '#ff9d10' });
    if (role === 'mid') { const z = doorZ[1] + 1.45; box(z, z + 0.34, 1.3, 1.64, { c: '#1d5ea8', r: 0.35 }); P.path(g => { g.arc(X(z + 0.17), Y(1.42), 0.085 * sy, 0, 7); }, { c: '#ffffff', r: 0.4 }); P.path(g => { g.arc(X(z + 0.17), Y(1.42), 0.05 * sy, 0, 7); }, { c: '#1d5ea8', r: 0.35 }); box(z + 0.14, z + 0.2, 1.42, 1.58, { c: '#ffffff', r: 0.4 }); }
    if (cab) {
      const zc = L / 2 - nose - 1.25;
      box(zc - 0.42, zc + 0.42, 1.0, 3.0, NGR_SILVER); box(zc + 0.2, zc + 0.3, 1.7, 1.76, { c: '#2a2c2f', r: 0.3 }); box(zc - 0.44, zc - 0.41, 1.0, 3.0, { c: '#55585c', r: .4 }); box(zc + 0.41, zc + 0.44, 1.0, 3.0, { c: '#55585c', r: .4 });
      box(zc - 0.29, zc + 0.29, 1.86, 2.86, GLASS); box(L / 2 - nose - 0.75, L / 2 - nose + 0.1, 1.98, 2.9, { c: '#0c0d0f', r: 0.1, m: 0.3 });      // cab door glass, cab side window
      box(zc - 1.6, zc - 0.62, 1.3, 1.5, NGR_SILVER); P.side(g => g.fillText('QueenslandRail', 0, 0), X(zc - 2.4), Y(1.5), AW / L, sy, 0.22, '#c4202c');
    }
  } else {
    box(-L / 2, L / 2, Y_SOLE, Y_CANT, { c: '#b9bdc0', r: 0.34, m: 1 });
    for (let y = Y_SOLE + 0.08; y < 1.78; y += 0.075) box(-L / 2, L / 2, y, y + 0.022, { c: '#8e9295', r: 0.5, m: 1 });   // fluting
    for (let y = 2.86; y < 3.02; y += 0.075) box(-L / 2, L / 2, y, y + 0.022, { c: '#8e9295', r: 0.5, m: 1 });
    box(-L / 2, L / 2, 3.04, 3.14, { c: '#7a1f2b', r: 0.4 }); box(-L / 2, L / 2, 0.6, 0.66, { c: '#7a1f2b', r: 0.4 });
    const end = cab ? L / 2 - nose - 2.3 : L / 2 - 0.6;
    const spans = [[-L / 2 + 0.7, doorZ[0] - 1.05], [doorZ[0] + 1.05, doorZ[1] - 1.05], [doorZ[1] + 1.05, end]];
    for (const [a, b] of spans) { const n = Math.max(1, Math.round((b - a) / 2.0)), w = (b - a) / n; for (let i = 0; i < n; i++) { box(a + i * w + 0.14, a + (i + 1) * w - 0.14, 1.86, 2.8, { c: '#0d0e10', r: 0.3 }); box(a + i * w + 0.2, a + (i + 1) * w - 0.2, 1.92, 2.74, GLASS_LIT); people(a + i * w + 0.2, a + (i + 1) * w - 0.2); } }
    for (const dz of doorZ) {
      aperture(dz, 0.8, 3.02); box(dz - 1.0, dz - 0.92, 1.38, 1.46, { c: '#1f9d4d', r: 0.4, e: '#0c5a26' });
      box(dz - 0.86, dz - 0.8, 1.0, 3.04, { c: '#0f1012', r: 0.4 }); box(dz + 0.8, dz + 0.86, 1.0, 3.04, { c: '#0f1012', r: 0.4 });
      box(dz + 0.95, dz + 1.25, 2.25, 2.55, { c: '#c8202f', r: 0.4 });
    }
    if (cab) {
      const zc = L / 2 - nose - 1.2;
      box(zc - 0.42, zc + 0.42, 1.0, 3.0, { c: '#b9bdc0', r: 0.34, m: 1 }); box(zc - 0.45, zc - 0.41, 1.0, 3.0, { c: '#101010', r: .4 }); box(zc + 0.41, zc + 0.45, 1.0, 3.0, { c: '#101010', r: .4 });
      box(zc - 0.3, zc + 0.3, 2.0, 2.8, GLASS);
      box(L / 2 - nose - 0.55, L / 2, Y_SOLE + 0.12, Y_CANT, { c: '#f7b512', r: 0.34 });    // yellow front wraps back along the side
      box(L / 2 - nose - 0.4, L / 2 - 0.2, 1.95, 2.85, GLASS);
    }
  }
}

function paintRoof(P, type) {
  P.rect(0, ROW_ROOF, AW, ROW_F - ROW_ROOF, type === 'NGR' ? { c: '#cdd0d2', r: 0.55 } : { c: '#8d9194', r: 0.45, m: 0.7 });
  for (let y = ROW_ROOF; y < ROW_F; y += 8) P.rect(0, y, AW, 2, type === 'NGR' ? { c: '#bcbfc2', r: 0.55 } : { c: '#74787b', r: 0.5, m: 0.7 });
  for (let x = 0; x < AW; x += 170) P.rect(x, ROW_ROOF, 3, ROW_F - ROW_ROOF, type === 'NGR' ? { c: '#b3b6b9', r: 0.55 } : { c: '#6c7073', r: 0.5, m: 0.7 });   // panel joints
}

function paintNose(P, type) {        // the nose is painted "unwrapped": across = round the body, down = distance ahead of the cab bulkhead
  const NL = SPEC[type].nose, X = q => (q + 1) / 2 * LOFT_W, Y = d => ROW_F + d / NL * LOFT_H;
  const band = (qa, qb, d0, d1, m) => { for (const s of [-1, 1]) { const a = X(s * qa), b = X(s * qb); P.rect(Math.min(a, b), Y(d0), Math.abs(b - a), Y(d1) - Y(d0), m); } };
  const poly = (pts, m) => { for (const s of [-1, 1]) P.path(g => pts.forEach(([q, d], i) => i ? g.lineTo(X(s * q), Y(d)) : g.moveTo(X(s * q), Y(d))), m); };
  if (type === 'NGR') {          // painted point by point from the real position on the front, so shapes line up from straight ahead and from the side
    const col = (h, r, m) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), r * 255, m * 255];
    const SIL = col('#ccd0d4', 0.3, 0.45), LOW = col('#b2b6ba', 0.36, 0.45), YEL = col('#f6b21a', 0.34, 0.05), BLK = col('#0b0c0e', 0.1, 0.25), SCR = col('#3b4c5a', 0.05, 0.6), SEAT = col('#14181c', 0.2, 0.4), LIN = col('#55595d', 0.4, 0.3), DRK = col('#050505', 0.5, 0), ROOF = col('#b9bdc0', 0.5, 0.3), LET = col('#f2f2f2', 0.4, 0);
    const im = [0, 1].map(() => new ImageData(LOFT_W, LOFT_H)), px = new Array(5);
    const rbox = (x, y, cx, cy, hx, hy, r) => { const a = Math.abs(x - cx) - hx + r, b = Math.abs(y - cy) - hy + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r; };
    const over = (c, d) => { const k = Math.min(1, Math.max(0, 0.5 - d / 0.012)); if (k > 0) for (let i = 0; i < 5; i++) px[i] += (c[i] - px[i]) * k; };
    const maskW = y => lerpT([[1.6, 0.98], [2.0, 1.09], [2.6, 1.13], [3.1, 1.05], [3.5, 0.88], [3.78, 0.66]], y);
    for (let j = 0; j < LOFT_H; j++) {
      const y = Y_ROOF - (j + 0.5) / LOFT_H * (Y_ROOF - Y_SOLE);
      for (let i = 0; i < LOFT_W; i++) {
        const [x, , z] = ngrPt((i + 0.5) / LOFT_W * 2 - 1, y), ax = Math.abs(x), c0 = y > 3.45 ? ROOF : y < 0.98 && z < 1.2 ? LOW : SIL; for (let k = 0; k < 5; k++) px[k] = c0[k];
        const mw = maskW(y), mask = Math.max(ax - mw, 1.66 + (ax > 0.75 ? (ax - 0.75) ** 2 * 0.9 : 0) - y, z < 0.14 ? 1 : -1);         // black front, yellow arch round it
        over(YEL, Math.max(ax - mw - 0.13, 1.5 - y, 0.04 - z));
        over(YEL, rbox(x, y, 0, 1.49, 1.07, 0.22, 0.2)); over(LIN, Math.abs(rbox(x, y, 0, 1.49, 1.07, 0.22, 0.2)) - 0.006);
        over(BLK, mask);
        over(SCR, rbox(x, y, 0, 2.47, 0.94 - (y - 2.47) * 0.1, 0.54, 0.12));
        if (y < 3.0 && ax < 0.95) { over(SEAT, rbox(x, y, 0, 1.99, 0.9, 0.11, 0.06)); over(SEAT, rbox(x, y, -0.12, 2.2, 0.21, 0.28, 0.12)); over(SEAT, Math.hypot(x + 0.12, y - 2.57) - 0.12); over(SEAT, rbox(x, y, 0.5, 2.1, 0.16, 0.12, 0.05)); over(SEAT, Math.max(Math.abs(y - 2.99) - 0.07, ax - 0.9)); }       // desk, driver, sun blind
        over(DRK, rbox(x, y, 0, 3.22, 0.52, 0.12, 0.03));                                                                 // destination display
        for (const sx of [-0.2, 0.2]) over(LIN, (Math.hypot((x - sx) / 1.6, y - 3.52) - 0.065));                            // horn openings
        for (const sx of [-0.2, 0.2]) over(DRK, (Math.hypot((x - sx) / 1.6, y - 3.52) - 0.052));
        if (z < 1.0) { const t = (z - 0.1) / 0.75; over(BLK, Math.max(0.0 - z, z - 0.86, y - 2.92 + Math.max(0, t) * 0.18, 1.98 - y + Math.max(0, t) * -0.12, mw + 0.15 - ax)); }        // cab side window
        over(LIN, Math.max(Math.abs(y - 1.18) - 0.005, ax - 1.2)); over(LIN, Math.max(Math.abs(ax - 0.42) - 0.005, y - 1.18));          // coupler hatch
        over(DRK, rbox(ax, y, 1.0, 0.74, 0.13, 0.12, 0.06));                                                              // low lamp housings
        const k = (j * LOFT_W + i) * 4; for (let c = 0; c < 3; c++) im[0].data[k + c] = px[c]; im[1].data[k] = 0; im[1].data[k + 1] = px[3]; im[1].data[k + 2] = px[4]; im[0].data[k + 3] = im[1].data[k + 3] = 255;
      }
    }
    for (const i of [0, 1]) { const c = document.createElement('canvas'); c.width = LOFT_W; c.height = LOFT_H; c.getContext('2d').putImageData(im[i], 0, 0); P.g[i].drawImage(c, 0, ROW_F); c.width = c.height = 0; }      // drawn through the sheet's own scale, so it lands right on a sheet of any size
  } else {
    P.rect(0, ROW_F, LOFT_W + 8, LOFT_H, { c: '#f7b512', r: 0.34 }); band(0.955, 1, 0, NL, { c: '#9a9da0', r: 0.4, m: 0.8 });
    band(0.836, 0.955, 0, NL, { c: '#f7b512', r: 0.34 }); band(0, 0.33, 0, 0.74, { c: '#8d9194', r: 0.45, m: 0.7 }); band(0.33, 0.345, 0, 0.74, { c: '#7a1f2b', r: 0.4 });
    band(0.46, 0.665, 0, 0.52, GLASS);                                                             // cab side window runs on round the corner
  }
}

function paintDoor(P, type) {         // one pair of door leaves, used by the sliding door meshes
  const ngr = type === 'NGR', hw = ngr ? 0.78 : 0.8, y0 = 1.02, y1 = ngr ? 3.06 : 3.02, X = z => DOOR_X + (z + hw) / (2 * hw) * DOOR_W, Y = y => ROW_F + (y1 - y) / (y1 - y0) * LOFT_H;
  const box = (za, zb, ya, yb, m) => P.rect(X(za), Y(yb), X(zb) - X(za), Y(ya) - Y(yb), m), YL = { c: ngr ? '#f4b01c' : '#f2b51d', r: 0.38 }, K = { c: '#141414', r: 0.5 };
  P.rect(DOOR_X - 6, ROW_F, DOOR_W + 12, LOFT_H, YL);
  for (let y = y0 + 0.03; y < y1 - 0.16; y += 0.145) P.path(g => { [[-0.115, 0], [0, 0.075], [0.115, 0], [0.115, 0.07], [0, 0.145], [-0.115, 0.07]].forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](X(a), Y(y + b))); g.closePath(); }, K);      // arrow chevrons up the door edges
  box(-0.012, 0.012, y0, y1, K); box(-hw, -hw + 0.025, y0, y1, { c: '#b98a12', r: 0.4 }); box(hw - 0.025, hw, y0, y1, { c: '#b98a12', r: 0.4 });
  const rr = (x0, x1, ya, yb, rd, m) => P.path(g => { const a = X(x0), b = X(x1), t = Y(yb), u = Y(ya), rx = rd * DOOR_W / (2 * hw), ry = rd * LOFT_H / (y1 - y0); g.moveTo(a + rx, t); g.lineTo(b - rx, t); g.quadraticCurveTo(b, t, b, t + ry); g.lineTo(b, u - ry); g.quadraticCurveTo(b, u, b - rx, u); g.lineTo(a + rx, u); g.quadraticCurveTo(a, u, a, u - ry); g.lineTo(a, t + ry); g.quadraticCurveTo(a, t, a + rx, t); }, m);
  for (const s of [-1, 1]) { const c = s * (ngr ? 0.43 : 0.42), w = ngr ? 0.2 : 0.22; rr(c - w - 0.03, c + w + 0.03, 1.72, 2.86, 0.11, { c: '#0f1012', r: 0.4 }); rr(c - w, c + w, 1.75, 2.83, 0.09, GLASS_LIT); box(c - 0.08, c + 0.08, 1.46, 1.58, { c: '#e8e8e6', r: 0.4 }); box(c - 0.06, c + 0.06, 1.48, 1.56, { c: '#c4202c', r: 0.4 }); }
  box(0.17, 0.2, 1.3, 1.5, K); box(-0.2, -0.17, 1.3, 1.5, K);                                        // finger grips
}

function paintCap(P, smu) {           // flat front, painted square-on in metres: IMU160 has one big rounded black panel, SMU260 a squarer one with a grille above
  const kx = CAP_W / (FRONT_HW * 2), ky = CAP_SZ / (FRONT_Y1 - FRONT_Y0), X = x => CAP_X + (x + FRONT_HW) * kx, Y = y => ROW_F + (FRONT_Y1 - y) * ky;
  const box = (x0, x1, y0, y1, m) => P.rect(X(x0), Y(y1), (x1 - x0) * kx, (y1 - y0) * ky, m);
  const rr = (x0, x1, y0, y1, r, m, rt = r) => P.path(g => { const a = X(x0), b = X(x1), t = Y(y1), u = Y(y0), rx = r * kx, ry = r * ky, qx = rt * kx, qy = rt * ky; g.moveTo(a + qx, t); g.lineTo(b - qx, t); g.quadraticCurveTo(b, t, b, t + qy); g.lineTo(b, u - ry); g.quadraticCurveTo(b, u, b - rx, u); g.lineTo(a + rx, u); g.quadraticCurveTo(a, u, a, u - ry); g.lineTo(a, t + qy); g.quadraticCurveTo(a, t, a + qx, t); }, m);
  const dot = (x, y, r, m) => P.path(g => g.ellipse(X(x), Y(y), r * kx, r * ky, 0, 0, 7), m);
  const YL = { c: '#f7b512', r: 0.34 }, YD = { c: '#c98d08', r: 0.4 }, BK = { c: '#0a0b0c', r: 0.12 }, SC = { c: '#3b4c5a', r: 0.05, m: 0.6 }, ST = { c: '#14181c', r: 0.2, m: 0.4 }, GR = { c: '#a4a8ab', r: 0.35, m: 0.8 }, RD = '#b81f2c';
  box(-1.4, 1.4, 0.5, 3.9, YL); box(-1.4, 1.4, 0.5, 0.7, GR);
  if (smu) {
    rr(-0.36, 0.36, 3.6, 3.74, 0.03, { c: '#1c1d1f', r: 0.5 }); for (let x = -0.32; x < 0.33; x += 0.08) box(x - 0.012, x + 0.012, 3.61, 3.73, YD);          // roof-edge grille
    rr(-0.99, 0.99, 1.98, 3.46, 0.1, BK); for (const q of [-1, 1]) rr(q > 0 ? 0.03 : -0.92, q > 0 ? 0.92 : -0.03, 2.08, 2.98, 0.05, SC);
    P.side(g => g.fillText('QueenslandRail', 0, 0), X(0.08), Y(1.82), kx, ky, 0.19, RD); rr(-0.76, -0.6, 1.76, 1.88, 0.04, { c: RD, r: 0.4 }); box(-0.73, -0.63, 1.81, 1.83, { c: '#ffffff', r: 0.4 });
    rr(-0.62, 0.62, 0.74, 1.5, 0.08, { c: '#101113', r: 0.6 }); for (const q of [-1, 1]) { rr(q * 0.98 - 0.17, q * 0.98 + 0.17, 1.28, 1.48, 0.06, { c: '#17181a', r: 0.3 }); box(q * 0.98 - 0.2, q * 0.98 + 0.2, 0.96, 0.975, YD); }
  } else {
    rr(-1.05, 1.05, 1.86, 3.68, 0.2, BK, 0.42); rr(-0.95, 0.95, 1.96, 3.0, 0.12, SC); box(-0.95, 0.95, 3.02, 3.04, { c: '#26292c', r: 0.3 });
    P.side(g => g.fillText('QueenslandRail', 0, 0), X(0.1), Y(1.68), kx, ky, 0.2, RD); rr(-0.79, -0.61, 1.62, 1.75, 0.05, { c: RD, r: 0.4 }); box(-0.76, -0.64, 1.675, 1.695, { c: '#ffffff', r: 0.4 });
    rr(-0.68, 0.68, 0.74, 1.4, 0.12, { c: '#101113', r: 0.6 }); for (const q of [-1, 1]) rr(q * 1.0 - 0.16, q * 1.0 + 0.16, 1.2, 1.4, 0.08, { c: '#17181a', r: 0.3 });
  }
  rr(-0.88, 0.88, smu ? 2.1 : 1.98, smu ? 2.2 : 2.1, 0.03, ST); rr(-0.66, -0.26, 2.1, 2.5, 0.1, ST); dot(-0.46, 2.62, 0.115, ST); rr(0.3, 0.62, 2.1, 2.3, 0.05, ST); box(-0.9, 0.9, 2.86, 2.94, ST);      // desk, driver, sun blind
  box(-0.4, 0.4, 0.78, 0.8, { c: '#3b3d40', r: 0.5 }); for (const q of [-1, 1]) { box(q * 0.5 - 0.06, q * 0.5 + 0.06, 0.85, 1.05, { c: '#3b3d40', r: 0.5 }); dot(q * 0.5, 1.2, 0.035, { c: '#b02a22', r: 0.4 }); }       // recess: jumper sockets
  box(-1.3, 1.3, 0.7, 0.715, { c: '#55595d', r: 0.4 });
}

// ---------------------------------------------------------------- geometry
class Geo {
  constructor() { this.p = []; this.uv = []; this.i = []; }
  v(x, y, z, u = 0, w = 0) { this.p.push(x, y, z); this.uv.push(u, w); return this.p.length / 3 - 1; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  add(g, cx, cy, cz) { const p = g.attributes.position, o = this.p.length / 3; for (let k = 0; k < p.count; k++) this.v(p.getX(k) + cx, p.getY(k) + cy, p.getZ(k) + cz); for (const k of g.index.array) this.i.push(o + k); }
  box(cx, cy, cz, sx, sy, sz) { this.add(new THREE.BoxGeometry(sx, sy, sz), cx, cy, cz); }
  cyl(cx, cy, cz, r, w, axis = 'x', seg = 14) { const g = new THREE.CylinderGeometry(r, r, w, seg); if (axis === 'x') g.rotateZ(Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2); this.add(g, cx, cy, cz); }
  bar(ax, ay, az, bx, by, bz, t) {
    const d = new THREE.Vector3(bx - ax, by - ay, bz - az), g = new THREE.BoxGeometry(t, t, d.length());
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize())); this.add(g, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  }
  build() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.i); g.computeVertexNormals(); return g;
  }
}
const V = py => 1 - py / AH;
// boxes slung under the floor between the bogies: [centre, length, depth, side (0 = full width), material]
const EQUIP = {
  dm: [[-4.7, 2.3, 0.5, 0, 'd'], [-2.0, 2.4, 0.42, -1, 'm'], [-1.7, 1.7, 0.36, 1, 'd'], [1.3, 2.2, 0.5, 1, 'm'], [1.7, 2.9, 0.4, -1, 'd'], [4.8, 1.7, 0.46, 0, 'm']],
  pan: [[-3.9, 3.6, 0.54, 0, 'm'], [0.1, 2.1, 0.4, -1, 'd'], [0.4, 1.5, 0.46, 1, 'd'], [3.9, 2.7, 0.44, 0, 'd']],
  mid: [[-4.5, 2.6, 0.48, 0, 'd'], [-1.3, 2.6, 0.44, 1, 'm'], [-1.0, 1.9, 0.38, -1, 'd'], [2.2, 2.4, 0.5, -1, 'm'], [2.0, 1.6, 0.36, 1, 'd'], [4.9, 1.8, 0.42, 0, 'm']],
};

function carGeometry(type, role, smu) {
  const sp = SPEC[type], L = sp.len[role], cab = role === 'dm', nose = cab ? sp.nose : 0;
  const body = new Geo(), dark = new Geo(), grey = new Geo(), mid = new Geo(), steel = new Geo(), G = { d: dark, m: mid };
  const z0 = -L / 2, z1 = L / 2 - nose, side = PROFILE.slice(0, 4), roof = PROFILE.slice(3);
  for (const s of [-1, 1]) {                    // sides
    const row = s < 0 ? ROW_L : ROW_R, ids = [];
    for (const z of [z0, z1]) for (const q of side) {
      const t = (z + L / 2) / L, u = s < 0 ? t : 1 - t;
      ids.push(body.v(s * q[0], q[1], z, u, V(row + (Y_CANT - q[1]) / (Y_CANT - Y_SOLE) * SIDE_H)));
    }
    for (let k = 0; k < side.length - 1; k++) body.quad(ids[k], ids[k + 1], ids[side.length + k + 1], ids[side.length + k]);
  }
  const ring = [...roof.map(q => [-q[0], q[1]]), ...roof.slice(0, -1).reverse().map(q => [q[0], q[1]])], rid = [];      // roof
  for (const z of [z0, z1]) ring.forEach((q, k) => rid.push(body.v(q[0], q[1], z, (z + L / 2) / L, V(ROW_ROOF + 4 + k / (ring.length - 1) * (ROW_F - ROW_ROOF - 8)))));
  for (let k = 0; k < ring.length - 1; k++) body.quad(rid[k], rid[k + 1], rid[ring.length + k + 1], rid[ring.length + k]);
  const f = [dark.v(-1.3, Y_SOLE, z0), dark.v(1.3, Y_SOLE, z0), dark.v(1.3, Y_SOLE, z1), dark.v(-1.3, Y_SOLE, z1)]; dark.quad(f[0], f[1], f[2], f[3]);   // floor
  const full = [...PROFILE.map(q => [-q[0], q[1]]), ...PROFILE.slice(0, -1).reverse().map(q => [q[0], q[1]])];
  const endCap = (z, g) => { const c = g.v(0, 2.2, z), ids = full.map(q => g.v(q[0], q[1], z)); for (let k = 0; k < ids.length - 1; k++) g.i.push(c, ids[k], ids[k + 1]); g.i.push(c, ids[ids.length - 1], ids[0]); };
  endCap(z0, dark); dark.box(0, 2.0, z0 - 0.18, 1.9, 2.5, 0.36);          // gangway bellows
  if (!cab) { endCap(z1, dark); dark.box(0, 2.0, z1 + 0.18, 1.9, 2.5, 0.36); }
  else {
    if (type === 'NGR') {
      const ys = [0.5, 0.6, 0.72, 0.85, 1.0, 1.15, 1.3, 1.45, 1.6, 1.75, 1.9, 2.05, 2.2, 2.35, 2.5, 2.65, 2.75, 2.9, 3.05, 3.2, 3.3, 3.4, 3.5, 3.57, 3.65, 3.72, 3.77, 3.81, 3.84, 3.86, 3.8699], N = 56;
      const rows = ys.map(y => Array.from({ length: N + 1 }, (_, i) => { const s = i / N * 2 - 1, q = ngrPt(s, y); return body.v(q[0], q[1], z1 + q[2], (s + 1) / 2 * LOFT_W / AW, V(ROW_F + (Y_ROOF - y) / (Y_ROOF - Y_SOLE) * LOFT_H)); }));
      for (let r = 0; r < rows.length - 1; r++) for (let k = 0; k < N; k++) body.quad(rows[r][k], rows[r][k + 1], rows[r + 1][k + 1], rows[r + 1][k]);
      const c = dark.v(0, 0.5, z1 + 0.9), b = Array.from({ length: N + 1 }, (_, i) => { const q = ngrPt(i / N * 2 - 1, 0.5); return dark.v(q[0], 0.5, z1 + q[2]); }); for (let k = 0; k < N; k++) dark.i.push(c, b[k + 1], b[k]); dark.i.push(c, b[0], b[N]);
    }
    const sts = type === 'NGR' ? [] : NOSE[type], n = RING.length;
    const rings = sts.map(st => RING.map(b => { const q = nosePt(type, st, b); return body.v(q[0], q[1], z1 + q[2], (b[2] + 1) / 2 * LOFT_W / AW, V(ROW_F + st[0] / nose * LOFT_H)); }));
    for (let r = 0; r < rings.length - 1; r++) {
      for (let k = 0; k < n - 1; k++) body.quad(rings[r][k], rings[r][k + 1], rings[r + 1][k + 1], rings[r + 1][k]);
      const a = nosePt(type, sts[r], RING[0]), b = nosePt(type, sts[r], RING[n - 1]), c = nosePt(type, sts[r + 1], RING[n - 1]), d = nosePt(type, sts[r + 1], RING[0]);      // underside
      const uu = 0.99 * LOFT_W / AW, v0 = V(ROW_F + sts[r][0] / nose * LOFT_H), v1 = V(ROW_F + sts[r + 1][0] / nose * LOFT_H);
      body.quad(body.v(a[0], a[1], z1 + a[2], uu, v0), body.v(b[0], b[1], z1 + b[2], uu, v0), body.v(c[0], c[1], z1 + c[2], uu, v1), body.v(d[0], d[1], z1 + d[2], uu, v1));
    }
    const zc = z1 - (type === 'NGR' ? 1.25 : 1.2);
    for (const s of [-1, 1]) { mid.box(s * 1.33, 0.4, zc, 0.14, 0.04, 0.62); mid.box(s * 1.39, 2.0, zc - 0.5, 0.03, 1.1, 0.03); mid.box(s * 1.39, 2.0, zc + 0.5, 0.03, 1.1, 0.03); }      // cab step and grab rails
    dark.cyl(0.32, Y_ROOF + 0.2, z1 - 0.5, 0.012, 0.5, 'y', 6); dark.cyl(0.32, Y_ROOF + 0.14, z1 - 1.3, 0.012, 0.38, 'y', 6); grey.cyl(-0.3, Y_ROOF + 0.0, z1 - 0.8, 0.1, 0.07, 'y', 12);      // radio aerials, GPS dome
    for (const sg of [-1, 1]) mid.box(sg * 0.5335, 0.18, 8.5 + 1.85, 0.07, 0.3, 0.05);                              // lifeguards ahead of the leading wheels
    if (type === 'NGR') { dark.box(0, 0.4, z1 + 0.6, 2.2, 0.22, 1.4); dark.box(0, 0.4, z1 + 1.45, 1.6, 0.22, 0.4);
      const W = (x0, y0, x1, y1, t) => { const a = onFront(x0, y0), b = onFront(x1, y1); a.p.addScaledVector(a.n, 0.035); b.p.addScaledVector(b.n, 0.035); dark.bar(a.p.x, a.p.y, z1 + a.p.z, b.p.x, b.p.y, z1 + b.p.z, t); };
      W(0.04, 1.88, 0.34, 2.12, 0.028); W(0.2, 1.96, 0.74, 2.02, 0.03);                                                             // wiper arm and blade
      for (const s of [-1, 1]) { mid.box(s * 1.42, 2.95, z1 - 0.35, 0.12, 0.1, 0.2); const a = onFront(s * 1.0, 0.74); dark.cyl(a.p.x, 0.74, z1 + a.p.z + 0.03, 0.11, 0.14, 'z', 18); }   // side cameras, low lamp barrels
      dark.box(0, 0.3, z1 + 1.3, 0.4, 0.2, 0.5); }        // obstacle deflector under the nose
    else {
      const last = sts[sts.length - 1], cy = 2.15, cu = (x, y) => [(CAP_X + (x + FRONT_HW) / (2 * FRONT_HW) * CAP_W) / AW, V(ROW_F + (FRONT_Y1 - y) / (FRONT_Y1 - FRONT_Y0) * CAP_SZ)];
      const lv = [1, 0.66, 0.33].map((sc, i) => RING.map(b => { const q = nosePt(type, last, b), x = q[0] * sc, y = cy + (q[1] - cy) * sc, [u, w] = cu(x, y); return body.v(x, y, z1 + faceZ(y) + i * 0.02, u, w); }));
      for (let i = 0; i < 2; i++) for (let k = 0; k < n; k++) body.quad(lv[i][k], lv[i][(k + 1) % n], lv[i + 1][(k + 1) % n], lv[i + 1][k]);
      const [u, w] = cu(0, cy), c = body.v(0, cy, z1 + faceZ(cy) + 0.05, u, w); for (let k = 0; k < n; k++) body.i.push(c, lv[2][k], lv[2][(k + 1) % n]);
      dark.box(0, 0.88, z1 + 1.1, 0.3, 0.26, 0.6); dark.box(0, 0.9, z1 + 1.42, 0.36, 0.34, 0.12);                  // coupler
      dark.box(0, 0.4, z1 + 0.4, 2.2, 0.22, 0.8); mid.cyl(0, 0.9, z1 + 1.5, 0.11, 0.1, 'z', 10);
      for (const sg of [-1, 1]) { mid.bar(sg * 0.3, 0.75, z1 + 0.92, sg * 0.2, 0.7, z1 + 1.36, 0.04); dark.bar(sg * 0.12, 2.0, z1 + faceZ(2.0) + 0.07, sg * 0.82, 2.06, z1 + faceZ(2.06) + 0.07, 0.035); }
      if (!smu) for (const x of [-0.25, 0, 0.25]) dark.cyl(x, 3.94, z1 + 0.42, 0.065, 0.16, 'y');
      for (const sg of [-1, 1]) { dark.box(sg * 1.47, 2.55, z1 + 0.2, 0.14, 0.34, 0.07); mid.cyl(sg * 0.98, smu ? 1.38 : 1.3, z1 + faceZ(1.3) + 0.03, 0.075, 0.05, 'z', 14); mid.bar(sg * 1.16, 1.7, z1 + faceZ(2) + 0.02, sg * 1.16, 2.5, z1 + faceZ(2.5) + 0.02, 0.028); }      // mirrors, lamp rims, hand rails
      for (const x of [-0.35, 0.35]) dark.bar(x, 0.95, z1 + 0.9, x, 0.6, z1 + 1.05, 0.035);      //                           // horns
    }
  }
  // underframe: equipment boxes, air tanks, bogies
  for (const [zc, len, h, sd, m] of EQUIP[role]) {
    G[m].box(sd * 0.62, Y_SOLE - h / 2 + 0.02, zc, sd ? 1.02 : 2.3, h, len);
    for (const s of sd ? [sd] : [-1, 1]) { const x = s * (sd ? 1.14 : 1.16), n = Math.max(2, Math.round(len / 0.8)), O = G[m === 'd' ? 'm' : 'd']; for (let i = 0; i < n; i++) { O.box(x, Y_SOLE - h / 2 + 0.03, zc - len / 2 + (i + 0.5) * len / n, 0.03, h * 0.72, len / n - 0.1); steel.box(x + s * 0.02, Y_SOLE - h * 0.3, zc - len / 2 + (i + 0.5) * len / n, 0.02, 0.03, 0.12); } }       // access covers and latches
  }
  for (const s of [-1, 1]) { mid.box(s * 1.27, 0.47, 0, 0.06, 0.1, L - (cab ? nose * 2 + 1 : 0.6)); for (const dz of cab ? [-L / 2 + 5.6, L / 2 - 8.4] : [-L / 2 + 5.8, L / 2 - 5.8]) steel.box(s * 1.4, 0.97, dz, 0.09, 0.05, 1.6); }       // sole bar, door steps
  dark.cyl(0.55, 0.3, -6.2, 0.14, 1.3, 'z'); dark.cyl(-0.55, 0.3, 6.2, 0.14, 1.3, 'z');
  for (const x of [-0.22, 0.2, 0.3]) dark.cyl(x, 0.46, 0, 0.03, Math.min(12.6, L - 11), 'z', 6);                     // brake and air pipes
  for (const sg of [-1, 1]) { dark.bar(sg * 0.45, 0.82, z0, sg * 0.5, 0.62, z0 - 0.19, 0.05); mid.bar(sg * 0.95, 0.66, z0 + 0.1, sg * 0.95, 0.66, z0 - 0.2, 0.07); }    // jumper cables, inter-car dampers
  for (const zb of [-8.5, 8.5]) {
    dark.box(0, 0.42, zb, 1.4, 0.34, 1.5); dark.box(0, 0.52, zb, 2.0, 0.16, 0.5);
    for (const s of [-1, 1]) {
      dark.box(s * 0.98, 0.5, zb, 0.14, 0.2, 3.3); mid.cyl(s * 0.84, 0.72, zb, 0.2, 0.2, 'y'); mid.bar(s * 1.09, 0.6, zb - 1.0, s * 1.09, 0.52, zb + 0.35, 0.07); steel.cyl(s * 1.11, 0.43, zb - 1.25, 0.07, 0.03); steel.cyl(s * 1.11, 0.43, zb + 1.25, 0.07, 0.03);
      for (const zw of [-1.25, 1.25]) { mid.box(s * 1.0, 0.43, zb + zw, 0.2, 0.26, 0.42); dark.cyl(s * 0.5335, 0.42, zb + zw, 0.42, 0.12); steel.cyl(s * 0.5335, 0.42, zb + zw, 0.424, 0.05); }
    }
    for (const zw of [-1.25, 1.25]) dark.cyl(0, 0.42, zb + zw, 0.085, 1.2);
  }
  // roof: air-conditioning pods with fan grilles
  for (const zc of type === 'NGR' ? [0] : [-4.5, 4.5]) {
    const len = type === 'NGR' ? 4.8 : 3.2;
    grey.box(0, Y_ROOF + 0.06, zc, 1.84, 0.44, len); for (const s of [-1, 1]) { grey.box(0, Y_ROOF, zc + s * (len / 2 + 0.24), 1.6, 0.28, 0.5); dark.cyl(0, Y_ROOF + 0.285, zc + s * len * 0.25, 0.5, 0.02, 'y', 20); }
  }
  if (role === 'pan') {                  // single-arm pantograph, insulators and breaker
    const zp = -L / 2 + 4.2, yb = Y_ROOF + 0.3, yk = 4.74, yh = WIRE - 0.04;
    for (const sx of [-0.5, 0.5]) for (const sz of [-0.75, 0.75]) mid.cyl(sx, Y_ROOF + 0.12, zp + sz, 0.07, 0.3, 'y', 10);
    dark.box(0, yb, zp, 1.2, 0.06, 1.8); dark.box(0, yb, zp - 0.75, 1.2, 0.08, 0.1);
    dark.bar(0, yb, zp - 0.72, 0, yk, zp + 0.82, 0.09); dark.bar(0.28, yb, zp + 0.2, 0, yk - 0.3, zp + 0.6, 0.04);
    for (const s of [-1, 1]) dark.bar(s * 0.04, yk, zp + 0.82, s * 0.3, yh - 0.05, zp - 0.12, 0.05);
    dark.box(0, yh - 0.05, zp - 0.12, 0.7, 0.04, 0.5);
    for (const sz of [-0.17, 0.17]) { dark.box(0, yh, zp - 0.12 + sz, 1.5, 0.05, 0.06); for (const s of [-1, 1]) dark.bar(s * 0.75, yh, zp - 0.12 + sz, s * 0.97, yh - 0.2, zp - 0.12 + sz, 0.04); }
    grey.box(0, Y_ROOF + 0.14, zp + 2.6, 0.55, 0.36, 1.0);
    for (const x of [-0.4, 0, 0.4]) mid.cyl(x, Y_ROOF + 0.2, zp + 1.6, 0.06, 0.42, 'y', 10);
    dark.box(0.45, Y_ROOF - 0.02, zp + 5.5, 0.07, 0.07, 6);
  }
  return { body: body.build(), dark: dark.build(), grey: grey.build(), mid: mid.build(), steel: steel.build() };
}

function doorGeometry(type, role, s, d) {   // the two leaves on side s that slide towards d
  const L = SPEC[type].len[role], ngr = type === 'NGR', hw = ngr ? 0.78 : 0.8, y0 = 1.02, y1 = ngr ? 3.06 : 3.02, g = new Geo();
  const xAt = y => (y <= 2.75 ? HW : HW - (y - 2.75) / 0.45 * 0.043) + 0.016;
  for (const dz of role === 'dm' ? [-L / 2 + 5.6, L / 2 - 8.4] : [-L / 2 + 5.8, L / 2 - 5.8]) {
    const za = d < 0 ? dz - hw : dz, ids = [];
    for (const z of [za, za + hw]) for (const y of [y0, 2.75, y1]) { const t = (z - dz + hw) / (2 * hw); ids.push(g.v(s * xAt(y), y, z, (DOOR_X + (s < 0 ? t : 1 - t) * DOOR_W) / AW, V(ROW_F + (y1 - y) / (y1 - y0) * LOFT_H))); }
    g.quad(ids[0], ids[1], ids[4], ids[3]); g.quad(ids[1], ids[2], ids[5], ids[4]);
  }
  return g.build();
}

const cache = {};
const DARK = new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.7, metalness: 0.3, side: THREE.DoubleSide });
const GREY = new THREE.MeshStandardMaterial({ color: 0xa4a7aa, roughness: 0.6, metalness: 0.2 });
const MID = new THREE.MeshStandardMaterial({ color: 0x4c4f54, roughness: 0.7, metalness: 0.3 });
const STEEL = new THREE.MeshStandardMaterial({ color: 0xa2a5a8, roughness: 0.32, metalness: 0.9 });
export const trainMaterials = [];
function carParts(type, role, smu) {
  const key = type + role + (smu && role === 'dm' ? 's' : ''); if (cache[key]) return cache[key];
  const P = new Painter(), L = SPEC[type].len[role];
  paintSide(P, ROW_L, type, role, L, false); paintSide(P, ROW_R, type, role, L, true); paintRoof(P, type);
  paintDoor(P, type); if (role === 'dm') { paintNose(P, type); if (type === 'IMU') paintCap(P, smu); }
  const [map, rm, em] = P.textures();
  const mat = new THREE.MeshPhysicalMaterial({ map, roughnessMap: rm, metalnessMap: rm, roughness: 1, metalness: 1, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 0.1,
    clearcoat: SPEC[type].clearcoat, clearcoatRoughness: 0.12, envMapIntensity: 1.5, side: THREE.DoubleSide });
  trainMaterials.push(mat);
  const doors = {}; for (const sd of [-1, 1]) for (const d of [-1, 1]) (doors[sd] ||= {})[d] = doorGeometry(type, role, sd, d);
  return cache[key] = { geo: carGeometry(type, role, smu), mat, doors };
}

function textPlane(w, h, px) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: new THREE.Color(2.2, 2.2, 2.2) }));
  m.userData.draw = (text, fg = '#ffb000', bg = '#050505', font = 'Consolas, monospace') => {
    const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = c.height * 0.72; g.font = `bold ${size}px ${font}`;
    while (g.measureText(text).width > c.width * 0.94 && size > 8) { size -= 2; g.font = `bold ${size}px ${font}`; }
    g.fillText(text, c.width / 2, c.height / 2 + 1); tex.needsUpdate = true;
  };
  return m;
}
const lampGeo = new THREE.SphereGeometry(0.085, 10, 8), UP = new THREE.Vector3(0, 0, 1);
const numCache = {}, numGeo = new THREE.PlaneGeometry(0.62, 0.2);
function numberMat(text, col) {            // car number painted on the side
  const key = text + col; if (numCache[key]) return numCache[key];
  const c = document.createElement('canvas'); c.width = 160; c.height = 52; const g = c.getContext('2d');
  g.fillStyle = col; g.font = 'bold 40px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 80, 28);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return numCache[key] = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
}
let beamTex = null;
function beamMat() {                        // pool of headlight on the track ahead
  if (!beamTex) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d'), im = g.createImageData(64, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 64; x++) { const t = y / 255, u = Math.abs(x - 31.5) / 31.5, w = 0.25 + 0.75 * t, a = Math.max(0, 1 - u / w) ** 2 * (1 - t) ** 1.6 * Math.min(1, t * 14); const k = (y * 64 + x) * 4; im.data[k] = 255 * a; im.data[k + 1] = 244 * a; im.data[k + 2] = 214 * a; im.data[k + 3] = 255; }
    g.putImageData(im, 0, 0); beamTex = new THREE.CanvasTexture(c); beamTex.colorSpace = THREE.SRGBColorSpace;
  }
  return new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, toneMapped: false });
}
// the driver or guard seen through the cab window (the picture is made in src/staff.js)
export const cabCrew = new THREE.MeshStandardMaterial({ transparent: true, roughness: 1, envMapIntensity: 0.4, color: 0xa8b4bc, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); cabCrew.visible = false;
const crewGeo = Array.from({ length: 8 }, (_, i) => { const g = new THREE.PlaneGeometry(0.74, 0.74), u = g.attributes.uv; for (let k = 0; k < 4; k++) u.setXY(k, (i % 4 + u.getX(k)) / 4, ((i >> 2) + u.getY(k)) / 2); return g; }); let crewN = 0;      // eight different people
const beamGeo = new THREE.PlaneGeometry(7.5, 34).rotateX(-Math.PI / 2);

export function makeTrain(type, units) {   // units: [{set: 745}] for NGR, two 3-car sets for IMU/SMU
  const base = type === 'NGR' ? 'NGR' : 'IMU', sp = SPEC[base], group = new THREE.Group(), cars = [], cabs = [];
  const ngrT = base === 'NGR';
  for (const u of units) {
    const smu = !ngrT && u.set >= 200;
    sp.cars.forEach((role, ci) => {
      const { geo, mat, doors } = carParts(base, role, !ngrT && u.set >= 200), o = new THREE.Group(), inner = new THREE.Group(), ngr = base === 'NGR';
      [[geo.body, mat], [geo.dark, DARK], [geo.grey, GREY], [geo.mid, MID], [geo.steel, STEEL]].forEach(([g, m], i) => { const mesh = new THREE.Mesh(g, m); mesh.castShadow = i < 3; mesh.receiveShadow = i === 0; inner.add(mesh); });
      const flip = ci >= sp.cars.length / 2, leaves = {}; if (flip) inner.rotation.y = Math.PI;       // cab (+z of the model) faces outward
      for (const sd of [-1, 1]) for (const d of [-1, 1]) { const m = new THREE.Mesh(doors[sd][d], mat); inner.add(m); (leaves[sd] ||= {})[d] = m; } doorSkin(base, role, sp.len[role], leaves, inner.children[0]);
      o.add(inner);
      const car = { obj: o, len: sp.len[role], role, set: u.set, flip, leaves }, L = sp.len[role], nm = numberMat(String(sp.prefix[u.rev ? sp.cars.length - 1 - ci : ci] * 1000 + u.set), ngr ? '#3a3d42' : '#16181a');
      for (const s of [-1, 1]) { const m = new THREE.Mesh(numGeo, nm); m.position.set(s * (HW + 0.012), ngr ? 1.5 : 1.42, -L / 2 + 1.7); m.rotation.y = s * Math.PI / 2; inner.add(m); }
      if (role === 'dm') {
        const zb = L / 2 - sp.nose, ex = new THREE.Group(), lamps = [];
        const put = (m, at, lift) => { m.position.copy(at.p).addScaledVector(at.n, lift); m.position.z += zb; m.quaternion.setFromUnitVectors(UP, at.n); ex.add(m); };
        const lamp = (at, kind, r = 1) => { const m = new THREE.Mesh(lampGeo, new THREE.MeshBasicMaterial({ color: 0x111111, toneMapped: false })); m.scale.setScalar(r); m.userData.kind = kind; put(m, at, 0.01); lamps.push(m); };
        const flat = (x, y) => ({ p: new THREE.Vector3(x, y, faceZ(y) + 0.03), n: new THREE.Vector3(0, 0.04, 1).normalize() });
        const dest = textPlane(ngr ? 0.98 : smu ? 1.5 : 1.36, ngr ? 0.2 : 0.3, 320), num = textPlane(0.4, 0.16, 128);
        num.userData.draw(String(u.set), ngr ? '#ffffff' : '#141414', ngr ? '#0b0c0e' : '#f7b512', 'Arial'); num.material.color.setScalar(ngr ? 0.75 : 0.55);
        if (ngr) {
          put(dest, onFront(0, 3.22), 0.035); put(num, onFront(0.68, 1.79), 0.012);
          for (const s of [-1, 1]) { lamp(onFront(s * 0.75, 3.36), 'head', 1.15); lamp(onFront(s * 0.83, 3.14), 'mark', 0.8); lamp(onFront(s * 1.0, 0.74), 'low', 0.85); }
          const brand = textPlane(0.8, 0.13, 256); brand.userData.draw('TRANSLINK', '#ffffff', '#0b0c0e', 'Arial'); brand.material.color.setScalar(0.75); put(brand, onFront(-0.02, 1.79), 0.012);
        } else {
          put(dest, flat(0, smu ? 3.22 : 3.27), 0.02); put(num, flat(0.78, smu ? 1.62 : 1.5), 0.012);
          const yl = smu ? 1.38 : 1.3; for (const s of [-1, 1]) { lamp(flat(s * 0.98, yl), 'head', 0.8); lamp(flat(s * 0.83, yl), 'tail', 0.45); lamp(flat(s * 0.8, smu ? 3.38 : 3.44), 'mark', 0.5); }
        }
        const crew = new THREE.Mesh(crewGeo[crewN++ % 8], cabCrew); put(crew, ngr ? onFront(-0.12, 2.44) : flat(-0.46, 2.47), 0.022);
        const beam = new THREE.Mesh(beamGeo, beamMat()); beam.position.set(0, 0.24, zb + sp.nose + 17.5); beam.visible = false; beam.renderOrder = 3;
        ex.add(beam); inner.add(ex); cabs.push({ dest, lamps, car, beam, crew });
      }
      group.add(o); cars.push(car);
    });
  }
  let length = cars.reduce((a, c) => a + c.len, 0) + (cars.length - 1) * 0.35;
  const train = { type, base, spec: sp, group, cars, cabs, length,
    setDest(text) { for (const c of cabs) c.dest.userData.draw(text); },
    setLights() {
      cabs.forEach((c, i) => {
        const front = i === 0, back = i === cabs.length - 1, q = train.lit || {}, off = (k, b) => k === 'head' ? q.head === 0 || q.head === false : b ? q.tail === 0 || q.tail === false : q.mark === 0 || q.mark === false;
        for (const l of c.lamps) {
          const k = l.userData.kind;
          if ((front || back) && off(k, !front)) l.material.color.setRGB(0.05, 0.05, 0.05); else if (front && k === 'head') l.material.color.setRGB(9, 9, 8).multiplyScalar(q.dim ? 0.35 : 1); else if (front && (k === 'mark' || k === 'low')) l.material.color.setRGB(4, 3.8, 3.4);
          else if (back && (k === 'tail' || k === 'mark' || k === 'low')) l.material.color.setRGB(6, 0.25, 0.15); else l.material.color.setRGB(k === 'tail' ? 0.12 : 0.05, 0.03, 0.03);
        }
        c.crew.visible = front || back; c.dest.visible = (front || back) && !(q.signs === 0 || q.signs === false);
      });
    },
    setDoors(side, a) {          // side: +1 / -1 = the car's local +x / -x side, 0 = none; a: 0 shut .. 1 open
      const e = a * a * (3 - 2 * a), out = Math.min(1, a * 5);
      for (const c of cars) for (const sd of [-1, 1]) { const on = side && sd === (c.flip ? -side : side) ? 1 : 0; for (const d of [-1, 1]) { const m = c.leaves[sd][d]; m.position.z = d * 0.75 * e * on; m.position.x = sd * 0.05 * out * on; m.updateMatrix(); } }
    },
    setNight(night) { const b = cabs[0].beam; const q = train.lit; b.visible = night > 0.05 && cars[0].obj.visible && !(q && !q.head); b.material.opacity = (q?.dim ? 0.22 : 0.55) * night; } };
  for (const c of cars) c.obj.traverse(q => { if (q !== c.obj) { q.updateMatrix(); q.matrixAutoUpdate = false; } });      // the parts of a car do not move in it (the doors are updated by hand): nothing to work out every frame
  return train;
}
