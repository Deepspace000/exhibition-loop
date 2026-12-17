// Rolling stock: NGR (700 series) and IMU160 / SMU260, built from code with painted atlases.
import * as THREE from 'three'; import { doorSkin } from './doorskin.js'; import { dressTrain } from './livery.js';
import { LITE, pick, settle } from './device.js';

const AW = 4096, AH = 1024, ROW_L = 0, ROW_R = 256, ROW_ROOF = 512, ROW_F = 640, SIDE_H = 256, LOFT_W = 1536, LOFT_H = 384, CAP_X = 2400, CAP_W = 768, CAP_SZ = 384, DOOR_X = 2048, DOOR_W = 256;
const Y_SOLE = 0.5, Y_CANT = 3.2, Y_ROOF = 3.87, FRONT_Y0 = 0.5, FRONT_Y1 = 3.9, FRONT_HW = 1.4, HW = 1.373, WIRE = 5.3;

export const SPEC = {
  NGR: { cars: ['dm', 'pan', 'mid', 'mid', 'pan', 'dm'], len: { dm: 25.085, pan: 24, mid: 24 }, nose: 2.12, prefix: [3, 4, 5, 6, 7, 8], vmax: 140 / 3.6, acc: 0.95, brk: 0.95, clearcoat: 0.7 },
  IMU: { cars: ['dm', 'pan', 'dm'], len: { dm: 24.21, pan: 24, mid: 24 }, nose: 0.9, prefix: [5, 7, 8], vmax: 130 / 3.6, acc: 0.85, brk: 0.95, clearcoat: 0.0 },
};
const PROFILE = [[1.30, 0.50], [1.373, 0.85], [1.373, 2.75], [1.33, 3.2], [1.2, 3.5], [0.9, 3.72], [0.45, 3.84], [0, 3.87]];
// the same outline with the corner of the roof rounded off in small steps
const ROUND = (() => { const P = PROFILE.slice(3), out = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)], e = i === P.length - 2 ? [-b[0], b[1]] : d; for (let k = 0; k < 4; k++) { const t = k / 4, f = j => 0.5 * (2 * b[j] + (c[j] - (i ? a[j] : 2 * b[j] - c[j])) * t + (2 * (i ? a[j] : 2 * b[j] - c[j]) - 5 * b[j] + 4 * c[j] - e[j]) * t * t + (3 * b[j] - (i ? a[j] : 2 * b[j] - c[j]) - 3 * c[j] + e[j]) * t * t * t); out.push([f(0), f(1)]); } } out.push(P[P.length - 1]); return out; })();

// NGR front: every level of the cab is a rounded-off plan curve, as deep as the side view says and as wide as the body.
const NGR_Z = [[0.5, 1.86], [0.7, 2.0], [1.0, 2.09], [1.35, 2.12], [1.65, 2.05], [1.95, 1.87], [2.4, 1.53], [2.9, 1.14], [3.3, 0.82], [3.6, 0.53], [3.75, 0.34], [3.84, 0.15], [3.87, 0]];
const lerpT = (T, y) => { let i = 0; while (i < T.length - 2 && T[i + 1][0] < y) i++; const t = Math.min(1, Math.max(0, (y - T[i][0]) / (T[i + 1][0] - T[i][0]))); return T[i][1] + (T[i + 1][1] - T[i][1]) * t; };
const ngrZ = y => y > 3.7 ? lerpT(NGR_Z, y) : (lerpT(NGR_Z, Math.max(0.5, y - 0.12)) + lerpT(NGR_Z, y) + lerpT(NGR_Z, Math.min(3.7, y + 0.12))) / 3;
const PROF_Y = [...PROFILE.slice(0, 3).map(q => [q[1], q[0]]), ...ROUND.map(q => [q[1], q[0]])], wide = y => lerpT(PROF_Y, y);
// The other fronts: flat with rounded corners, leaning back a little from the middle up, and rounded over into the roof.
const EMU_Z = [[0.5, 0.86], [1.02, 0.9], [1.95, 0.9], [2.05, 0.885], [3.05, 0.835], [3.35, 0.81], [3.5, 0.77], [3.62, 0.7], [3.72, 0.6], [3.8, 0.45], [3.85, 0.26], [3.87, 0]], SMU_Z = [[0.5, 0.82], [0.9, 0.9], [1.9, 0.9], [3.46, 0.8], [3.62, 0.72], [3.74, 0.58], [3.82, 0.4], [3.87, 0]];
const plan = (n, depth) => {          // unit plan curve |x|^n + |z|^n = 1, evenly spaced along its length: s = 0 at the centre, 1 at the body side
  const raw = [], N = 900; let d = 0; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI / 2, x = Math.sin(a) ** (2 / n), z = Math.abs(Math.cos(a)) ** (2 / n); if (i) d += Math.hypot((x - raw[i - 1][1]) * 1.37, (z - raw[i - 1][2]) * depth); raw.push([d, x, z]); }
  return s => { const t = Math.min(1, Math.abs(s)) * d; let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (raw[m][0] < t) lo = m; else hi = m; } const k = (t - raw[lo][0]) / (raw[hi][0] - raw[lo][0] || 1); return [Math.sign(s) * (raw[lo][1] + (raw[hi][1] - raw[lo][1]) * k), raw[lo][2] + (raw[hi][2] - raw[lo][2]) * k]; };
};
const FACE = { NGR: { plan: plan(3.1, 1.8), z: ngrZ }, EMU: { plan: plan(6.5, 0.9), z: y => lerpT(EMU_Z, y) }, SMU: { plan: plan(6.5, 0.9), z: y => lerpT(SMU_Z, y) } };
const ease = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const facePt = (kind, s, y) => { const F = FACE[kind], [a, b] = F.plan(s); let x = a * wide(y), z = b * F.z(y), Y = y;
  if (kind === 'NGR' && y < 1.05) { const k = ease(0.5, 1, b); Y = 1.05 - (1.05 - y) * (1 - k * 0.5 * (1 - ease(0.45, 0.95, Math.abs(x)))); } else if (kind === 'EMU') z += 0.07 * b * (1 - a * a); else if (kind === 'SMU') z += 0.05 * b * (1 - a * a); return [x, Y, z]; };
function onFront(kind, x, y) {            // point and outward normal where the front is seen at (x, y)
  let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (facePt(kind, m, y)[0] < Math.abs(x)) lo = m; else hi = m; }
  const s = lo * (Math.sign(x) || 1), V3 = q => new THREE.Vector3(...q), p = V3(facePt(kind, s, y)), n = V3(facePt(kind, s + 0.01, y)).sub(V3(facePt(kind, s - 0.01, y))).cross(V3(facePt(kind, s, y + 0.02)).sub(V3(facePt(kind, s, y - 0.02)))).normalize();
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

// ---------------------------------------------------------------- geometry
class Geo {
  constructor() { this.p = []; this.uv = []; this.i = []; }
  v(x, y, z, u = 0, w = 0) { this.p.push(x, y, z); this.uv.push(u, w); return this.p.length / 3 - 1; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  add(g, cx, cy, cz) { const p = g.attributes.position, o = this.p.length / 3; for (let k = 0; k < p.count; k++) this.v(p.getX(k) + cx, p.getY(k) + cy, p.getZ(k) + cz); for (const k of g.index.array) this.i.push(o + k); }
  box(cx, cy, cz, sx, sy, sz) { this.add(new THREE.BoxGeometry(sx, sy, sz), cx, cy, cz); }
  cyl(cx, cy, cz, r, w, axis = 'x', seg = Geo.fine ? 32 : 14) { const g = new THREE.CylinderGeometry(r, r, w, seg); if (axis === 'x') g.rotateZ(Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2); this.add(g, cx, cy, cz); }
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

function carGeometry(type, role, kind, fine) {      // fine: the shape for close by, with the front in small steps
  const smu = kind === 'SMU';
  const sp = SPEC[type], L = sp.len[role], cab = role === 'dm', nose = cab ? sp.nose : 0;
  const body = new Geo(), dark = new Geo(), grey = new Geo(), mid = new Geo(), steel = new Geo(), G = { d: dark, m: mid };
  const z0 = -L / 2, z1 = L / 2 - nose, side = PROFILE.slice(0, 4), roof = fine ? ROUND : PROFILE.slice(3);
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
    { const N = fine ? 132 : 44, raw = []; for (let y = 0.5; y < 3.4; y += fine ? 0.05 : 0.16) raw.push(y); for (let k = 0, m = fine ? 22 : 8; k <= m; k++) raw.push(3.42 + 0.4499 * Math.sin(k / m * Math.PI / 2));      // rings closer together where the roof curves over
      const rows = raw.map(y => Array.from({ length: N + 1 }, (_, i) => { const u = i / N * 2 - 1, q = facePt(kind, u, y); return body.v(q[0], q[1], z1 + q[2], 0.2, V(ROW_ROOF + 4)); }));
      for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < N; i++) body.quad(rows[k][i], rows[k][i + 1], rows[k + 1][i + 1], rows[k + 1][i]);
      const c = dark.v(0, 0.52, z1), b = Array.from({ length: N + 1 }, (_, i) => { const q = facePt(kind, i / N * 2 - 1, 0.5), k = kind === 'NGR' ? 0.82 : 0.99; return dark.v(q[0] * 0.99, 0.52, z1 + q[2] * k); }); for (let k = 0; k < N; k++) dark.i.push(c, b[k + 1], b[k]); dark.i.push(c, b[0], b[N]); }
    const zc = z1 - (type === 'NGR' ? 1.25 : 1.2);
    for (const s of [-1, 1]) { mid.box(s * 1.33, 0.4, zc, 0.14, 0.04, 0.62); mid.box(s * 1.39, 2.0, zc - 0.5, 0.03, 1.1, 0.03); mid.box(s * 1.39, 2.0, zc + 0.5, 0.03, 1.1, 0.03); }      // cab step and grab rails
    dark.cyl(0.32, Y_ROOF + 0.2, z1 - 0.5, 0.012, 0.5, 'y', 6); dark.cyl(0.32, Y_ROOF + 0.14, z1 - 1.3, 0.012, 0.38, 'y', 6); grey.cyl(-0.3, Y_ROOF + 0.0, z1 - 0.8, 0.1, 0.07, 'y', 12);      // radio aerials, GPS dome
    for (const sg of [-1, 1]) mid.box(sg * 0.5335, 0.18, 8.5 + 1.85, 0.07, 0.3, 0.05);                              // lifeguards ahead of the leading wheels
    const at = (x, y, l = 0.035) => { const a = onFront(kind, x, y); a.p.addScaledVector(a.n, l); return [a.p.x, a.p.y, z1 + a.p.z]; }, B = (g, p, q, t) => g.bar(...p, ...q, t), ball = (g, p, r, sx = 1, sy = 1, sz = 1) => g.add(new THREE.SphereGeometry(r, fine ? 24 : 10, fine ? 16 : 7).scale(sx, sy, sz), ...p), ring = (g, p, r, t) => g.add(new THREE.TorusGeometry(r, t, fine ? 10 : 5, fine ? 32 : 12), ...p), barrel = (g, p, r, w) => g.cyl(...p, r, w, 'z', fine ? 28 : 12);
    if (type === 'NGR') { dark.box(0, 0.42, z1 + 0.75, 2.2, 0.26, 1.5); dark.box(0, 0.34, z1 + 1.2, 1.4, 0.16, 0.8);
      for (const q of [-1, 1]) { B(dark, at(q * 0.55, 1.93, 0.02), at(q * 0.22, 1.985, 0.05), 0.022); B(dark, at(q * 0.06, 1.975, 0.045), at(q * 0.8, 1.99, 0.045), 0.02); }      // two wipers lying under the screen
      for (const q of [-1, 1]) { const p = at(q * 1.03, 0.8, -0.02); ball(dark, p, 0.15, 1, 1.05, 1); barrel(dark, [p[0], p[1], p[2] + 0.1], 0.095, 0.1); ring(mid, [p[0], p[1], p[2] + 0.15], 0.088, 0.012);      // the lamps on the corners
        grey.add(new THREE.CapsuleGeometry(0.06, 0.16, 6, 14).rotateX(Math.PI / 2), q * 1.36, 3.2, z1 - 0.3); dark.add(new THREE.CapsuleGeometry(0.085, 0.34, 8, 18), q * 1.5, 2.36, z1 + 0.34); dark.bar(q * 1.34, 2.62, z1 + 0.2, q * 1.5, 2.5, z1 + 0.34, 0.035);      // side cameras, mirrors
        for (const [x, y, rr] of [[0.82, 3.3, 0.112], [0.86, 3.53, 0.074]]) { const f = onFront(kind, q * x, y), t = new THREE.TorusGeometry(rr, 0.011, fine ? 8 : 4, fine ? 32 : 12); t.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, f.n)); mid.add(t, f.p.x, f.p.y, z1 + f.p.z); } } }
    else {
      const zf = z1 + 0.96; dark.box(0, 0.36, z1 + 0.45, 2.1, 0.3, 0.8); mid.box(0, 0.36, z1 + 0.86, 2.3, 0.07, 0.04);      // skirt with its light edge
      mid.box(0, 0.84, zf + 0.03, 0.66, 0.34, 0.1); barrel(dark, [-0.13, 0.84, zf + 0.13], 0.12, 0.16); barrel(dark, [0.15, 0.84, zf + 0.1], 0.1, 0.08); ball(dark, [-0.13, 0.84, zf + 0.2], 0.1, 1, 1, 0.7); steel.cyl(0.15, 0.84, zf + 0.13, 0.05, 0.05, 'z', 14); mid.bar(0.02, 0.72, zf + 0.06, 0.34, 0.58, zf + 0.3, 0.035);      // coupler: cone, socket, hook
      for (const q of [-1, 1]) { for (let k = 0; k < 6; k++) { const t = k / 6 * Math.PI, u = (k + 1) / 6 * Math.PI, h = w => [q * (0.3 + 0.07 * Math.cos(w)) , 0.72 - 0.3 * Math.sin(w), zf + 0.06 + 0.06 * Math.sin(w)]; B(dark, h(t), h(u), 0.035); } const hx = -0.78 + q * 0.09; barrel(mid, [hx, 0.56, zf - 0.02], 0.075, 0.1); barrel(dark, [hx, 0.56, zf + 0.035], 0.06, 0.02);      // air hoses, horns
        dark.box(q * 1.5, 2.42, z1 + 0.1, 0.13, 0.4, 0.09); dark.bar(q * 1.36, 2.6, z1 + 0.02, q * 1.5, 2.55, z1 + 0.1, 0.035); dark.bar(q * 1.36, 2.28, z1 + 0.02, q * 1.5, 2.3, z1 + 0.1, 0.03); }
      if (kind === 'EMU') { const p = at(0.15, 1.84, 0.05), q = at(0.52, 2.3, 0.05); B(dark, p, q, 0.03); B(dark, at(0.42, 2.08, 0.045), at(0.5, 2.72, 0.045), 0.028); barrel(dark, at(0.15, 1.84, 0.03), 0.04, 0.06);      // the long wiper
        const T = at(0, 3.62, 0); grey.add(new THREE.CapsuleGeometry(0.135, 0.2, 10, fine ? 28 : 12).rotateZ(Math.PI / 2).scale(1, 1, 0.75), 0, 3.62, T[2] - 0.02); for (const q of [-1, 1]) { barrel(dark, [q * 0.105, 3.62, T[2] + 0.07], 0.094, 0.05); ring(steel, [q * 0.105, 3.62, T[2] + 0.095], 0.088, 0.01); for (const x of [0.915, 1.085]) ring(mid, at(q * x, 3.21, 0.008), 0.06, 0.01); }
        for (const q of [-1, 1]) { mid.cyl(q * 0.3, 3.93, z1 + 0.1, 0.02, 0.14, 'y', 8); } }
      else for (const q of [-1, 1]) { B(dark, at(q * 0.12, 2.02, 0.05), at(q * 0.78, 2.1, 0.05), 0.026); B(mid, at(q * 1.2, 1.7, 0.03), at(q * 1.2, 2.5, 0.03), 0.026); }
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
function carParts(type, role, kind) {
  const key = kind + role; if (cache[key]) return cache[key];
  const P = new Painter(), L = SPEC[type].len[role];
  paintSide(P, ROW_L, type, role, L, false); paintSide(P, ROW_R, type, role, L, true); paintRoof(P, type);
  paintDoor(P, type);
  const [map, rm, em] = P.textures();
  const mat = new THREE.MeshPhysicalMaterial({ map, roughnessMap: rm, metalnessMap: rm, roughness: 1, metalness: 1, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 0.1,
    clearcoat: SPEC[type].clearcoat, clearcoatRoughness: 0.12, envMapIntensity: 1.5, side: THREE.DoubleSide });
  trainMaterials.push(mat);
  const doors = {}; for (const sd of [-1, 1]) for (const d of [-1, 1]) (doors[sd] ||= {})[d] = doorGeometry(type, role, sd, d);
  const cab = role === 'dm', wall = L / 2 - (cab ? SPEC[type].nose : 0), ngr = type === 'NGR', D = cab ? [-L / 2 + 5.6, L / 2 - 8.4] : [-L / 2 + 5.8, L / 2 - 5.8], end = ngr ? (cab ? wall - 2.45 : L / 2 - 0.75) : cab ? wall - 2.3 : L / 2 - 0.6;
  const shape = { half: L / 2, wall, cab, doors: D, pane: ngr ? 1.75 : 2, spans: ngr ? [[-L / 2 + 0.75, D[0] - 1.5], [D[0] + 1.5, D[1] - 1.5], [D[1] + 1.5, end]] : [[-L / 2 + 0.7, D[0] - 1.05], [D[0] + 1.05, D[1] - 1.05], [D[1] + 1.05, end]] }, coat = dressTrain(mat, kind, shape); if (!LITE) { coat.userData = { see: dressTrain(mat, kind, shape, 'SEE'), glass: dressTrain(mat, kind, shape, 'PANE') }; mat.userData = { see: dressTrain(mat, 'DOORS', shape, 'SEE'), glass: dressTrain(mat, 'DOORS', shape, 'PANE') }; trainMaterials.push(coat.userData.see, mat.userData.see); } trainMaterials.push(coat);
  const geo = carGeometry(type, role, kind, false), near = LITE ? null : (Geo.fine = true, carGeometry(type, role, kind, true)); Geo.fine = false; return cache[key] = { geo, near, mat, coat, doors };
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
const beamGeo = new THREE.PlaneGeometry(7.5, 34).rotateX(-Math.PI / 2);

export function makeTrain(type, units) {   // units: [{set: 745}] for NGR, two 3-car sets for IMU/SMU
  const base = type === 'NGR' ? 'NGR' : 'IMU', sp = SPEC[base], group = new THREE.Group(), cars = [], cabs = [];
  const ngrT = base === 'NGR';
  for (const u of units) {
    const kind = ngrT ? 'NGR' : u.set >= 200 ? 'SMU' : 'EMU', smu = kind === 'SMU';
    sp.cars.forEach((role, ci) => {
      const { geo, near, mat, coat, doors } = carParts(base, role, kind), o = new THREE.Group(), inner = new THREE.Group(), ngr = base === 'NGR';
      [[geo.body, coat], [geo.dark, DARK], [geo.grey, GREY], [geo.mid, MID], [geo.steel, STEEL]].forEach(([g, m], i) => { const mesh = new THREE.Mesh(g, m); mesh.castShadow = i < 3; mesh.receiveShadow = i === 0; inner.add(mesh); }); if (near) inner.userData.shapes = [geo, near];
      const flip = ci >= sp.cars.length / 2, leaves = {}; if (flip) inner.rotation.y = Math.PI;       // cab (+z of the model) faces outward
      for (const sd of [-1, 1]) for (const d of [-1, 1]) { const m = new THREE.Mesh(doors[sd][d], mat); inner.add(m); (leaves[sd] ||= {})[d] = m; } doorSkin(base, role, sp.len[role], leaves, inner.children[0]);
      o.add(inner);
      const car = { obj: o, len: sp.len[role], role, set: u.set, flip, leaves }, L = sp.len[role], nm = numberMat(String(sp.prefix[u.rev ? sp.cars.length - 1 - ci : ci] * 1000 + u.set), ngr ? '#3a3d42' : '#16181a');
      for (const s of [-1, 1]) { const m = new THREE.Mesh(numGeo, nm); m.position.set(s * (HW + 0.012), ngr ? 1.5 : 1.42, -L / 2 + 1.7); m.rotation.y = s * Math.PI / 2; inner.add(m); }
      if (role === 'dm') {
        const zb = L / 2 - sp.nose, ex = new THREE.Group(), lamps = [];
        const put = (m, at, lift) => { m.position.copy(at.p).addScaledVector(at.n, lift); m.position.z += zb; m.quaternion.setFromUnitVectors(UP, at.n); ex.add(m); };
        const lamp = (at, what, r = 1) => { const m = new THREE.Mesh(lampGeo, new THREE.MeshBasicMaterial({ color: 0x111111, toneMapped: false })); m.scale.set(r, r, r * 0.45); m.userData.kind = what; put(m, at, 0.004); lamps.push(m); }, F = (x, y) => onFront(kind, x, y);
        const dest = textPlane(ngr ? 1.0 : smu ? 1.5 : 0.9, ngr ? 0.2 : smu ? 0.3 : 0.19, 320), num = new THREE.Mesh(numGeo, numberMat(String(u.set), ngr ? '#f4f5f4' : '#17191b')); num.scale.set(ngr ? 0.62 : 0.85, ngr ? 0.72 : 1.1, 1);
        if (ngr) {
          put(dest, F(0, 3.33), 0.03); put(num, F(0.68, 2.07), 0.012);
          for (const q of [-1, 1]) { lamp(F(q * 0.82, 3.3), 'head', 1.1); lamp(F(q * 0.86, 3.53), 'mark', 0.72); const l = F(q * 1.03, 0.8); l.n.set(0, 0, 1); l.p.z += 0.14; lamp(l, 'low', 0.8); }
        } else if (smu) {
          put(dest, F(0, 3.22), 0.02); put(num, F(1.05, 1.74), 0.012); for (const q of [-1, 1]) { lamp(F(q * 1.04, 1.38), 'head', 0.8); lamp(F(q * 0.88, 1.38), 'tail', 0.5); lamp(F(q * 0.8, 3.54), 'mark', 0.5); }
        } else {
          put(dest, F(0, 3.22), 0.012); put(num, F(1.06, 1.72), 0.012);
          for (const q of [-1, 1]) { const l = F(q * 0.105, 3.62); l.n.set(0, 0, 1); l.p.x = q * 0.105; l.p.z += 0.09; lamp(l, 'head', 0.95); lamp(F(q * 0.915, 3.21), 'mark', 0.55); lamp(F(q * 1.085, 3.21), 'tail', 0.55); lamp(F(q * 0.8, 0.86), 'low', 0.75); }
        }
        const beam = new THREE.Mesh(beamGeo, beamMat()); beam.position.set(0, 0.24, zb + sp.nose + 17.5); beam.visible = false; beam.renderOrder = 3;
        ex.add(beam); inner.add(ex); cabs.push({ dest, lamps, car, beam });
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
        c.dest.visible = (front || back) && !(q.signs === 0 || q.signs === false);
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
