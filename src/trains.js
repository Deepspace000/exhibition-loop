// Rolling stock: NGR (700 series) and IMU160 / SMU260, built from code with painted atlases.
import * as THREE from 'three';

const AW = 4096, AH = 1024, ROW_L = 0, ROW_R = 256, ROW_ROOF = 512, ROW_F = 640, SIDE_H = 256, LOFT_W = 1536, LOFT_H = 384, CAP_X = 1600, CAP_SZ = 384, DOOR_X = 2048, DOOR_W = 256;
const Y_SOLE = 0.5, Y_CANT = 3.2, Y_ROOF = 3.87, FRONT_Y0 = 0.5, FRONT_Y1 = 3.9, FRONT_HW = 1.4, HW = 1.373, WIRE = 5.3;

export const SPEC = {
  NGR: { cars: ['dm', 'pan', 'mid', 'mid', 'pan', 'dm'], len: { dm: 25.085, pan: 24, mid: 24 }, nose: 2.62, prefix: [3, 4, 5, 6, 7, 8], vmax: 140 / 3.6, acc: 0.95, brk: 0.95, clearcoat: 0.7 },
  IMU: { cars: ['dm', 'pan', 'dm'], len: { dm: 24.21, pan: 24, mid: 24 }, nose: 0.9, prefix: [5, 7, 8], vmax: 130 / 3.6, acc: 0.85, brk: 0.95, clearcoat: 0.0 },
};
const PROFILE = [[1.30, 0.50], [1.373, 0.85], [1.373, 2.75], [1.33, 3.2], [1.2, 3.5], [0.9, 3.72], [0.45, 3.84], [0, 3.87]];

// Cab shapes. Each station along the nose: [distance ahead of the cab bulkhead, width scale, top, bottom, how far the section has morphed to an ellipse].
const NOSE = {
  NGR: [[0, 1, 3.87, 0.5, 0], [0.35, 0.998, 3.87, 0.5, 0], [0.7, 0.99, 3.84, 0.5, 0.02], [0.95, 0.975, 3.76, 0.5, 0.06], [1.15, 0.955, 3.6, 0.51, 0.1], [1.35, 0.93, 3.2, 0.53, 0.15], [1.55, 0.9, 2.79, 0.56, 0.22],
    [1.75, 0.86, 2.38, 0.6, 0.3], [1.95, 0.8, 2.2, 0.66, 0.4], [2.15, 0.71, 2.04, 0.76, 0.52], [2.35, 0.56, 1.86, 0.92, 0.7], [2.5, 0.36, 1.66, 1.12, 0.85], [2.58, 0.16, 1.5, 1.28, 0.95], [2.62, 0.002, 1.4, 1.39, 1]],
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
function onNose(type, dz, q) {      // a point on the nose skin and its outward normal
  const pt = (d, qq) => {
    const sts = NOSE[type]; let i = 0; while (i < sts.length - 2 && sts[i + 1][0] < d) i++;
    const a = sts[i], b = sts[i + 1], t = Math.min(1, Math.max(0, (d - a[0]) / (b[0] - a[0]))), st = a.map((v, k) => v + (b[k] - v) * t);
    let j = 0; while (j < RING.length - 2 && RING[j + 1][2] < qq) j++; const A = RING[j], B = RING[j + 1], u = (qq - A[2]) / (B[2] - A[2]);
    return new THREE.Vector3(...nosePt(type, st, [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u, qq]));
  };
  const p = pt(dz, q), n = pt(dz + 0.02, q).sub(p).cross(pt(dz, q + 0.01).sub(p)).normalize();
  return { p, n };
}

// ---------------------------------------------------------------- painting (colour / roughness+metal / emissive in one pass)
class Painter {
  constructor() {
    this.c = [0, 1, 2].map(() => { const c = document.createElement('canvas'); c.width = AW; c.height = AH; return c; });
    this.g = this.c.map(c => c.getContext('2d'));
    this.g[0].fillStyle = '#888'; this.g[0].fillRect(0, 0, AW, AH); this.g[1].fillStyle = 'rgb(0,150,0)'; this.g[1].fillRect(0, 0, AW, AH);
    this.g[2].fillStyle = '#000'; this.g[2].fillRect(0, 0, AW, AH);
  }
  set(m) { this.m = m; }
  _styles(m) { return [m.c, `rgb(0,${Math.round((m.r ?? 0.5) * 255)},${Math.round((m.m ?? 0) * 255)})`, m.e || '#000']; }
  rect(x, y, w, h, m) { const s = this._styles(m); this.g.forEach((g, i) => { g.fillStyle = s[i]; g.fillRect(x, y, w, h); }); }
  path(fn, m) { const s = this._styles(m); this.g.forEach((g, i) => { g.fillStyle = s[i]; g.beginPath(); fn(g); g.fill(); }); }
  text(t, x, y, px, col, align = 'center', font = 'Arial') { const g = this.g[0]; g.fillStyle = col; g.font = `bold ${px}px ${font}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, x, y); }
  textures() {
    return this.c.map((c, i) => { const t = new THREE.CanvasTexture(c); t.colorSpace = i === 1 ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 16; return t; });
  }
}
const GLASS = { c: '#15181d', r: 0.06, m: 0.75 }, GLASS_LIT = { c: '#1b2026', r: 0.06, m: 0.75, e: '#ffe9c4' };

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
    box(-L / 2, L / 2, Y_SOLE, Y_CANT, { c: '#e3e5e7', r: 0.32 });
    box(-L / 2, L / 2, Y_SOLE, 1.18, { c: '#a7aaae', r: 0.4 });
    box(-L / 2, L / 2, 1.16, 1.2, { c: '#6f7378', r: 0.4 });
    const bandEnd = cab ? L / 2 - nose - 2.2 : L / 2 - 0.5;
    box(-L / 2 + 0.5, bandEnd, 1.82, 2.8, { c: '#24272c', r: 0.2, m: 0.3 });
    // windows between the door pairs and at the ends
    const spans = [[-L / 2 + 0.75, doorZ[0] - 1.25], [doorZ[0] + 1.25, doorZ[1] - 1.25], [doorZ[1] + 1.25, bandEnd - 0.25]];
    for (const [a, b] of spans) { const n = Math.max(1, Math.round((b - a) / 2.05)), w = (b - a) / n; for (let i = 0; i < n; i++) { box(a + i * w + 0.07, a + (i + 1) * w - 0.07, 1.9, 2.72, GLASS_LIT); people(a + i * w + 0.07, a + (i + 1) * w - 0.07); } }
    for (const dz of doorZ) {
      aperture(dz, 0.78, 3.06);
      for (const sg of [-1, 1]) box(dz + sg * 0.98 - 0.04, dz + sg * 0.98 + 0.04, 1.38, 1.46, { c: '#1f9d4d', r: 0.4, e: '#0c5a26' });
      box(dz - 1.2, dz - 0.86, 1.86, 2.76, { c: '#1d5ea8', r: 0.35 }); box(dz + 0.86, dz + 1.2, 1.86, 2.76, { c: '#d43a4f', r: 0.35 });
      box(dz - 0.82, dz + 0.82, 0.96, 1.02, { c: '#8a8d90', r: 0.3, m: 0.8 });
    }
    box(-L / 2, L / 2, 3.13, 3.2, { c: '#c4c7ca', r: 0.4 });                                       // rain gutter
    box(doorZ[0] + 1.5, doorZ[0] + 2.5, 2.88, 3.04, { c: '#060606', r: 0.2 });                     // side destination display
    for (let z = doorZ[0] + 1.58; z < doorZ[0] + 2.42; z += 0.075) box(z, z + 0.045, 2.93, 2.99, { c: '#3a2a05', r: 0.3, e: '#ff9d10' });
    if (role === 'mid') { const z = doorZ[1] + 1.45; box(z, z + 0.34, 1.3, 1.64, { c: '#1d5ea8', r: 0.35 }); P.path(g => { g.arc(X(z + 0.17), Y(1.42), 0.085 * sy, 0, 7); }, { c: '#ffffff', r: 0.4 }); P.path(g => { g.arc(X(z + 0.17), Y(1.42), 0.05 * sy, 0, 7); }, { c: '#1d5ea8', r: 0.35 }); box(z + 0.14, z + 0.2, 1.42, 1.58, { c: '#ffffff', r: 0.4 }); }
    if (cab) {
      const zc = L / 2 - nose - 1.25;
      box(zc - 0.42, zc + 0.42, 1.0, 3.0, { c: '#eceef0', r: 0.3 }); box(zc - 0.44, zc - 0.41, 1.0, 3.0, { c: '#55585c', r: .4 }); box(zc + 0.41, zc + 0.44, 1.0, 3.0, { c: '#55585c', r: .4 });
      box(zc - 0.3, zc + 0.3, 2.0, 2.8, GLASS);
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
      box(L / 2 - nose - 0.55, L / 2, Y_SOLE + 0.12, Y_CANT, { c: '#f5c400', r: 0.38 });    // yellow front wraps back along the side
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
  if (type === 'NGR') {
    const W = { c: '#e3e5e7', r: 0.3 }, K = { c: '#0c0d0f', r: 0.1, m: 0.2 }, YL = { c: '#f4b01c', r: 0.36 };
    P.rect(0, ROW_F, LOFT_W + 8, LOFT_H, W); band(0.843, 1, 0, NL, { c: '#a7aaae', r: 0.4 }); band(0.836, 0.843, 0, NL, { c: '#6f7378', r: 0.4 });
    band(0, 0.3, 0, 0.8, { c: '#cdd0d2', r: 0.55 });                                               // cab roof
    poly([[0, 0.78], [0.36, 0.78], [0.47, 1.08], [0.47, 1.9], [0, 1.9]], K);                       // black mask round the windscreen
    poly([[0.47, 0.12], [0.66, 0.18], [0.66, 0.95], [0.6, 1.08], [0.47, 1.08]], GLASS);            // cab side window
    poly([[0.47, 1.08], [0.6, 1.08], [0.545, 1.3], [0.545, 1.9], [0.47, 1.9]], YL);                // yellow down the corners
    poly([[0, 1.9], [0.545, 1.9], [0.5, 2.12], [0, 2.12]], YL);                                    // and across below the windscreen
    band(0, 0.43, 1.17, 1.75, { c: '#1a1e24', r: 0.04, m: 0.85 });                                 // windscreen
    band(0, 0.003, 1.3, 1.75, K); band(0.03, 0.3, 1.69, 1.705, { c: '#050505', r: 0.5 });          // centre join, wipers parked along the bottom
    band(0, 0.19, 1.19, 1.31, { c: '#050505', r: 0.2 });                                           // destination panel behind the glass
    band(0, 0.836, 2.3, 2.312, { c: '#5d6165', r: 0.4 });
    for (const sg of [-1, 1]) P.path(g => g.arc(X(sg * 0.035), Y(0.94), 9, 0, 7), { c: '#2c2f33', r: 0.5 });                    // horn grilles                                          // nose cone seam
  } else {
    P.rect(0, ROW_F, LOFT_W + 8, LOFT_H, { c: '#f5c400', r: 0.36 }); band(0.955, 1, 0, NL, { c: '#9a9da0', r: 0.4, m: 0.8 });
    band(0, 0.33, 0, 0.74, { c: '#8d9194', r: 0.45, m: 0.7 }); band(0.33, 0.345, 0, 0.74, { c: '#7a1f2b', r: 0.4 });
    band(0.46, 0.665, 0, 0.52, GLASS);                                                             // cab side window runs on round the corner
  }
}

function paintDoor(P, type) {         // one pair of door leaves, used by the sliding door meshes
  const ngr = type === 'NGR', hw = ngr ? 0.78 : 0.8, y0 = 1.02, y1 = ngr ? 3.06 : 3.02, X = z => DOOR_X + (z + hw) / (2 * hw) * DOOR_W, Y = y => ROW_F + (y1 - y) / (y1 - y0) * LOFT_H;
  const box = (za, zb, ya, yb, m) => P.rect(X(za), Y(yb), X(zb) - X(za), Y(ya) - Y(yb), m), YL = { c: ngr ? '#f4b01c' : '#f2b51d', r: 0.38 }, K = { c: '#141414', r: 0.5 };
  P.rect(DOOR_X - 6, ROW_F, DOOR_W + 12, LOFT_H, YL);
  for (let y = y0; y < y1; y += 0.22) P.path(g => { g.moveTo(X(-0.1), Y(y)); g.lineTo(X(0.1), Y(Math.min(y1, y + 0.11))); g.lineTo(X(0.1), Y(Math.min(y1, y + 0.22))); g.lineTo(X(-0.1), Y(Math.min(y1, y + 0.11))); g.closePath(); }, K);
  box(-0.012, 0.012, y0, y1, K); box(-hw, -hw + 0.025, y0, y1, { c: '#b98a12', r: 0.4 }); box(hw - 0.025, hw, y0, y1, { c: '#b98a12', r: 0.4 });
  for (const s of [-1, 1]) { const a = s > 0 ? 0.15 : -0.63; box(a - 0.02, a + 0.5, 1.93, 2.87, { c: '#0f1012', r: 0.4 }); box(a, a + 0.48, 1.95, 2.85, GLASS_LIT); box(a + 0.1, a + 0.38, 1.5, 1.56, { c: '#c99a16', r: 0.4 }); }
}

function paintCap(P) {                // flat IMU / SMU front, painted square-on
  const s = CAP_SZ / (FRONT_HW * 2), X = x => CAP_X + (x + FRONT_HW) * s, Y = y => ROW_F + (FRONT_Y1 - y) * (CAP_SZ / (FRONT_Y1 - FRONT_Y0));
  const box = (x0, x1, y0, y1, m) => P.rect(X(x0), Y(y1), (x1 - x0) * s, Y(y0) - Y(y1), m);
  box(-1.4, 1.4, 0.5, 3.9, { c: '#f5c400', r: 0.36 });
  box(-1.4, 1.4, 0.5, 0.68, { c: '#9a9da0', r: 0.4, m: 0.8 });
  box(-1.1, 1.1, 3.08, 3.74, { c: '#0b0b0c', r: 0.15 });
  box(-0.93, 0.93, 1.98, 3.0, { c: '#171b20', r: 0.04, m: 0.85 }); box(-0.95, 0.95, 1.95, 1.98, { c: '#0b0b0c', r: 0.3 });
  box(-0.012, 0.012, 1.98, 3.0, { c: '#0b0b0c', r: 0.3 });
  box(0.1, 0.8, 2.02, 2.04, { c: '#050505', r: 0.5 }); box(-0.8, -0.1, 2.02, 2.04, { c: '#050505', r: 0.5 });      // wipers
  box(-0.42, 0.42, 0.68, 1.1, { c: '#0b0b0c', r: 0.5 });
  P.text('QueenslandRail', X(0.1), Y(1.55), 15, '#6d1a26', 'center');
  for (const sgn of [-1, 1]) {
    box(sgn * 1.06 - 0.085, sgn * 1.06 + 0.085, 2.28, 2.64, { c: '#e6e8ea', r: 0.1, m: 0.4 });
    P.path(g => g.arc(X(sgn * 1.04), Y(3.2), 9, 0, 7), { c: '#c97a10', r: 0.2 }); P.path(g => g.arc(X(sgn * 1.06), Y(1.25), 9, 0, 7), { c: '#c97a10', r: 0.2 });
  }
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

function carGeometry(type, role) {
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
    const sts = NOSE[type], n = RING.length;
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
    if (type === 'NGR') { dark.box(0, 0.36, z1 + 0.75, 2.1, 0.3, 1.5); dark.box(0, 0.4, z1 + 1.75, 1.5, 0.22, 0.6); }        // obstacle deflector under the nose
    else {
      const last = sts[sts.length - 1], cy = 2.15, cu = (x, y) => [(CAP_X + (x + FRONT_HW) / (2 * FRONT_HW) * CAP_SZ) / AW, V(ROW_F + (FRONT_Y1 - y) / (FRONT_Y1 - FRONT_Y0) * CAP_SZ)];
      const lv = [1, 0.66, 0.33].map((sc, i) => RING.map(b => { const q = nosePt(type, last, b), x = q[0] * sc, y = cy + (q[1] - cy) * sc, [u, w] = cu(x, y); return body.v(x, y, z1 + faceZ(y) + i * 0.02, u, w); }));
      for (let i = 0; i < 2; i++) for (let k = 0; k < n; k++) body.quad(lv[i][k], lv[i][(k + 1) % n], lv[i + 1][(k + 1) % n], lv[i + 1][k]);
      const [u, w] = cu(0, cy), c = body.v(0, cy, z1 + faceZ(cy) + 0.05, u, w); for (let k = 0; k < n; k++) body.i.push(c, lv[2][k], lv[2][(k + 1) % n]);
      dark.box(0, 0.88, z1 + 1.1, 0.3, 0.26, 0.6); dark.box(0, 0.9, z1 + 1.42, 0.36, 0.34, 0.12);                  // coupler
      dark.box(0, 0.36, z1 + 0.45, 2.3, 0.3, 0.85); mid.cyl(0, 0.9, z1 + 1.5, 0.11, 0.1, 'z', 10);
      for (const sg of [-1, 1]) { mid.bar(sg * 0.3, 0.75, z1 + 0.92, sg * 0.2, 0.7, z1 + 1.36, 0.04); dark.bar(sg * 0.12, 2.0, z1 + faceZ(2.0) + 0.07, sg * 0.82, 2.06, z1 + faceZ(2.06) + 0.07, 0.035); }
      for (const x of [-0.25, 0, 0.25]) dark.cyl(x, 3.94, z1 + 0.42, 0.065, 0.16, 'y');                            // horns
    }
  }
  // underframe: equipment boxes, air tanks, bogies
  for (const [zc, len, h, sd, m] of EQUIP[role]) G[m].box(sd * 0.62, Y_SOLE - h / 2 + 0.02, zc, sd ? 1.02 : 2.3, h, len);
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
function carParts(type, role) {
  const key = type + role; if (cache[key]) return cache[key];
  const P = new Painter(), L = SPEC[type].len[role];
  paintSide(P, ROW_L, type, role, L, false); paintSide(P, ROW_R, type, role, L, true); paintRoof(P, type);
  paintDoor(P, type); if (role === 'dm') { paintNose(P, type); if (type === 'IMU') paintCap(P); }
  const [map, rm, em] = P.textures();
  const mat = new THREE.MeshPhysicalMaterial({ map, roughnessMap: rm, metalnessMap: rm, roughness: 1, metalness: 1, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 0.1,
    clearcoat: SPEC[type].clearcoat, clearcoatRoughness: 0.12, envMapIntensity: 1.5, side: THREE.DoubleSide });
  trainMaterials.push(mat);
  const doors = {}; for (const sd of [-1, 1]) for (const d of [-1, 1]) (doors[sd] ||= {})[d] = doorGeometry(type, role, sd, d);
  return cache[key] = { geo: carGeometry(type, role), mat, doors };
}

function textPlane(w, h, px) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: new THREE.Color(2.2, 2.2, 2.2) }));
  m.userData.draw = (text, fg = '#ffb000', bg = '#050505') => {
    const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = c.height * 0.72; g.font = `bold ${size}px Consolas, monospace`;
    while (g.measureText(text).width > c.width * 0.94 && size > 8) { size -= 2; g.font = `bold ${size}px Consolas, monospace`; }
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
  for (const u of units) {
    sp.cars.forEach((role, ci) => {
      const { geo, mat, doors } = carParts(base, role), o = new THREE.Group(), inner = new THREE.Group(), ngr = base === 'NGR';
      [[geo.body, mat], [geo.dark, DARK], [geo.grey, GREY], [geo.mid, MID], [geo.steel, STEEL]].forEach(([g, m], i) => { const mesh = new THREE.Mesh(g, m); mesh.castShadow = i < 3; mesh.receiveShadow = i === 0; inner.add(mesh); });
      const flip = ci >= sp.cars.length / 2, leaves = {}; if (flip) inner.rotation.y = Math.PI;       // cab (+z of the model) faces outward
      for (const sd of [-1, 1]) for (const d of [-1, 1]) { const m = new THREE.Mesh(doors[sd][d], mat); inner.add(m); (leaves[sd] ||= {})[d] = m; }
      o.add(inner);
      const car = { obj: o, len: sp.len[role], role, set: u.set, flip, leaves }, L = sp.len[role], nm = numberMat(String(sp.prefix[ci] * 1000 + u.set), ngr ? '#3a3d42' : '#16181a');
      for (const s of [-1, 1]) { const m = new THREE.Mesh(numGeo, nm); m.position.set(s * (HW + 0.012), ngr ? 1.5 : 1.42, -L / 2 + 1.7); m.rotation.y = s * Math.PI / 2; inner.add(m); }
      if (role === 'dm') {
        const zb = L / 2 - sp.nose, ex = new THREE.Group(), lamps = [];
        const put = (m, at, lift) => { m.position.copy(at.p).addScaledVector(at.n, lift); m.position.z += zb; m.quaternion.setFromUnitVectors(UP, at.n); ex.add(m); };
        const lamp = (at, kind, r = 1) => { const m = new THREE.Mesh(lampGeo, new THREE.MeshBasicMaterial({ color: 0x111111, toneMapped: false })); m.scale.setScalar(r); m.userData.kind = kind; put(m, at, 0.01); lamps.push(m); };
        const flat = (x, y) => ({ p: new THREE.Vector3(x, y, faceZ(y) + 0.03), n: new THREE.Vector3(0, 0.04, 1).normalize() });
        const dest = textPlane(ngr ? 1.36 : 1.9, ngr ? 0.2 : 0.42, 256), num = textPlane(ngr ? 0.36 : 0.44, ngr ? 0.14 : 0.18, 96);
        num.userData.draw(String(u.set), ngr ? '#ffffff' : '#111111', ngr ? '#0c0d0f' : '#f5c400');
        if (ngr) {
          put(dest, onNose('NGR', 1.25, 0), 0.03); put(num, onNose('NGR', 1.83, 0.2), 0.012);
          for (const s of [-1, 1]) { lamp(onNose('NGR', 1.25, s * 0.25), 'head', 1.2); lamp(onNose('NGR', 1.12, s * 0.3), 'mark', 0.6); lamp(onNose('NGR', 2.2, s * 0.62), 'tail', 0.7); }
        } else {
          put(dest, flat(0, 3.41), 0.01); put(num, flat(0.72, 1.2), 0.012);
          for (const s of [-1, 1]) { lamp(flat(s * 1.06, 2.46), 'head', 1.1); lamp(flat(s * 1.04, 3.2), 'mark', 0.8); lamp(flat(s * 1.06, 1.25), 'tail', 0.8); }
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
        const front = i === 0, back = i === cabs.length - 1;
        for (const l of c.lamps) {
          const k = l.userData.kind;
          if (front && k === 'head') l.material.color.setRGB(9, 9, 8); else if (front && k === 'mark') l.material.color.setRGB(4, 3.6, 3);
          else if (back && (k === 'tail' || k === 'mark')) l.material.color.setRGB(6, 0.25, 0.15); else l.material.color.setRGB(k === 'tail' ? 0.12 : 0.05, 0.03, 0.03);
        }
        c.dest.visible = front || back;
      });
    },
    setDoors(side, a) {          // side: +1 / -1 = the car's local +x / -x side, 0 = none; a: 0 shut .. 1 open
      const e = a * a * (3 - 2 * a), out = Math.min(1, a * 5);
      for (const c of cars) for (const sd of [-1, 1]) { const on = side && sd === (c.flip ? -side : side) ? 1 : 0; for (const d of [-1, 1]) { const m = c.leaves[sd][d]; m.position.z = d * 0.75 * e * on; m.position.x = sd * 0.05 * out * on; } }
    },
    setNight(night) { const b = cabs[0].beam; b.visible = night > 0.05 && cars[0].obj.visible; b.material.opacity = 0.55 * night; } };
  return train;
}
