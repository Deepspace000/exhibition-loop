// Rolling stock: NGR (700 series) and IMU160 / SMU260, built from code with painted atlases.
import * as THREE from 'three';

const AW = 2048, AH = 1024, ROW_L = 0, ROW_R = 256, ROW_ROOF = 512, ROW_F = 640, SIDE_H = 256, F_SZ = 384;
const Y_SOLE = 0.5, Y_CANT = 3.2, Y_ROOF = 3.87, FRONT_Y0 = 0.5, FRONT_Y1 = 3.9, FRONT_HW = 1.4;

export const SPEC = {
  NGR: { cars: ['dm', 'pan', 'mid', 'mid', 'pan', 'dm'], len: { dm: 25.085, pan: 24, mid: 24 }, nose: 2.6, vmax: 140 / 3.6, acc: 0.95, brk: 0.95, clearcoat: 0.7 },
  IMU: { cars: ['dm', 'pan', 'dm'], len: { dm: 24.21, pan: 24, mid: 24 }, nose: 0.9, vmax: 130 / 3.6, acc: 0.85, brk: 0.95, clearcoat: 0.0 },
};
const PROFILE = [[1.30, 0.50], [1.373, 0.85], [1.373, 2.75], [1.33, 3.2], [1.2, 3.5], [0.9, 3.72], [0.45, 3.84], [0, 3.87]];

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
  const doorZ = cab ? [-L / 2 + 5.6, L / 2 - 8.4] : [-L / 2 + 5.8, L / 2 - 5.8];
  if (type === 'NGR') {
    box(-L / 2, L / 2, Y_SOLE, Y_CANT, { c: '#e3e5e7', r: 0.32 });
    box(-L / 2, L / 2, Y_SOLE, 1.18, { c: '#a7aaae', r: 0.4 });
    box(-L / 2, L / 2, 1.16, 1.2, { c: '#6f7378', r: 0.4 });
    const bandEnd = cab ? L / 2 - nose - 2.2 : L / 2 - 0.5;
    box(-L / 2 + 0.5, bandEnd, 1.82, 2.8, { c: '#24272c', r: 0.2, m: 0.3 });
    // windows between the door pairs and at the ends
    const spans = [[-L / 2 + 0.75, doorZ[0] - 1.25], [doorZ[0] + 1.25, doorZ[1] - 1.25], [doorZ[1] + 1.25, bandEnd - 0.25]];
    for (const [a, b] of spans) { const n = Math.max(1, Math.round((b - a) / 2.05)), w = (b - a) / n; for (let i = 0; i < n; i++) box(a + i * w + 0.07, a + (i + 1) * w - 0.07, 1.9, 2.72, GLASS_LIT); }
    for (const dz of doorZ) {
      box(dz - 0.78, dz + 0.78, 1.02, 3.06, { c: '#f4b01c', r: 0.38 });
      box(dz - 0.045, dz + 0.045, 1.02, 3.06, { c: '#141414', r: 0.5 });
      for (const s of [-1, 1]) box(dz + s * 0.14, dz + s * 0.62, 1.95, 2.85, GLASS_LIT);
      box(dz - 1.2, dz - 0.86, 1.86, 2.76, { c: '#1d5ea8', r: 0.35 }); box(dz + 0.86, dz + 1.2, 1.86, 2.76, { c: '#d43a4f', r: 0.35 });
      box(dz - 0.82, dz + 0.82, 0.96, 1.02, { c: '#8a8d90', r: 0.3, m: 0.8 });
    }
    if (cab) {
      const zc = L / 2 - nose - 1.25;
      box(zc - 0.42, zc + 0.42, 1.0, 3.0, { c: '#eceef0', r: 0.3 }); box(zc - 0.44, zc - 0.41, 1.0, 3.0, { c: '#55585c', r: .4 }); box(zc + 0.41, zc + 0.44, 1.0, 3.0, { c: '#55585c', r: .4 });
      box(zc - 0.3, zc + 0.3, 2.0, 2.8, GLASS);
      box(L / 2 - nose - 0.7, L / 2, 1.9, Y_CANT, { c: '#101113', r: 0.12, m: 0.2 });     // black mask wraps the corner
      box(L / 2 - nose - 0.62, L / 2 - nose - 0.3, 1.05, 3.1, { c: '#f4b01c', r: 0.38 });
    }
  } else {
    box(-L / 2, L / 2, Y_SOLE, Y_CANT, { c: '#b9bdc0', r: 0.34, m: 1 });
    for (let y = Y_SOLE + 0.08; y < 1.78; y += 0.075) box(-L / 2, L / 2, y, y + 0.022, { c: '#8e9295', r: 0.5, m: 1 });   // fluting
    for (let y = 2.86; y < 3.02; y += 0.075) box(-L / 2, L / 2, y, y + 0.022, { c: '#8e9295', r: 0.5, m: 1 });
    box(-L / 2, L / 2, 3.04, 3.14, { c: '#7a1f2b', r: 0.4 }); box(-L / 2, L / 2, 0.6, 0.66, { c: '#7a1f2b', r: 0.4 });
    const end = cab ? L / 2 - nose - 2.3 : L / 2 - 0.6;
    const spans = [[-L / 2 + 0.7, doorZ[0] - 1.05], [doorZ[0] + 1.05, doorZ[1] - 1.05], [doorZ[1] + 1.05, end]];
    for (const [a, b] of spans) { const n = Math.max(1, Math.round((b - a) / 2.0)), w = (b - a) / n; for (let i = 0; i < n; i++) { box(a + i * w + 0.14, a + (i + 1) * w - 0.14, 1.86, 2.8, { c: '#0d0e10', r: 0.3 }); box(a + i * w + 0.2, a + (i + 1) * w - 0.2, 1.92, 2.74, GLASS_LIT); } }
    for (const dz of doorZ) {
      box(dz - 0.8, dz + 0.8, 1.02, 3.02, { c: '#f2b51d', r: 0.4 });
      box(dz - 0.09, dz + 0.09, 1.02, 3.02, { c: '#151515', r: 0.5 });
      for (const s of [-1, 1]) box(dz + s * 0.17, dz + s * 0.64, 1.95, 2.8, GLASS_LIT);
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

function paintRoofAndFront(P, type) {
  P.rect(0, ROW_ROOF, AW, ROW_F - ROW_ROOF, type === 'NGR' ? { c: '#cdd0d2', r: 0.55 } : { c: '#8d9194', r: 0.45, m: 0.7 });
  if (type !== 'NGR') for (let y = ROW_ROOF; y < ROW_F; y += 8) P.rect(0, y, AW, 2, { c: '#74787b', r: 0.5, m: 0.7 });
  const s = F_SZ / (FRONT_HW * 2), X = x => (x + FRONT_HW) * s, Y = y => ROW_F + (FRONT_Y1 - y) * (F_SZ / (FRONT_Y1 - FRONT_Y0));
  const box = (x0, x1, y0, y1, m) => P.rect(X(x0), Y(y1), (x1 - x0) * s, Y(y0) - Y(y1), m);
  if (type === 'NGR') {
    box(-1.4, 1.4, 0.5, 3.9, { c: '#e3e5e7', r: 0.3 });
    box(-1.4, 1.4, 0.5, 1.15, { c: '#a7aaae', r: 0.4 });
    box(-1.4, 1.4, 2.25, 3.9, { c: '#0c0d0f', r: 0.1, m: 0.2 });                         // black mask
    P.path(g => { g.moveTo(X(-1.4), Y(2.5)); g.quadraticCurveTo(X(0), Y(1.7), X(1.4), Y(2.5)); g.lineTo(X(1.4), Y(2.05)); g.quadraticCurveTo(X(0), Y(1.3), X(-1.4), Y(2.05)); g.closePath(); }, { c: '#f4b01c', r: 0.36 });
    box(-1.4, -1.2, 2.2, 3.55, { c: '#f4b01c', r: 0.36 }); box(1.2, 1.4, 2.2, 3.55, { c: '#f4b01c', r: 0.36 });
    box(-1.1, 1.1, 2.62, 3.33, { c: '#1a1e24', r: 0.04, m: 0.85 });                      // windscreen
    box(-0.005, 0.005, 2.62, 3.33, { c: '#0c0d0f', r: 0.3 });
    box(-0.8, 0.8, 3.42, 3.68, { c: '#050505', r: 0.2 });                                // destination panel (text is a separate plane)
    P.text('TransLink', X(0), Y(2.44), 17, '#ffffff'); P.path(g => g.arc(X(-0.5), Y(2.44), 6, 0, 7), { c: '#ffffff', r: .4 });
    for (const sgn of [-1, 1]) { P.path(g => g.arc(X(sgn * 1.0), Y(3.55), 10, 0, 7), { c: '#d9dde0', r: 0.1, m: 0.5 }); P.path(g => g.arc(X(sgn * 0.98), Y(1.0), 6, 0, 7), { c: '#5a1010', r: 0.2 }); }
  } else {
    box(-1.4, 1.4, 0.5, 3.9, { c: '#f5c400', r: 0.36 });
    box(-1.4, 1.4, 0.5, 0.66, { c: '#9a9da0', r: 0.4, m: 0.8 });
    box(-1.25, 1.25, 3.08, 3.72, { c: '#0b0b0c', r: 0.15 });
    box(-1.12, 1.12, 1.98, 3.0, { c: '#171b20', r: 0.04, m: 0.85 });
    box(-0.02, 0.02, 1.98, 3.0, { c: '#0b0b0c', r: 0.3 });
    box(-0.42, 0.42, 0.66, 1.08, { c: '#0b0b0c', r: 0.5 });
    P.text('QueenslandRail', X(0.25), Y(1.55), 15, '#6d1a26', 'center');
    for (const sgn of [-1, 1]) {
      P.path(g => g.arc(X(sgn * 1.18), Y(3.2), 6, 0, 7), { c: '#c97a10', r: 0.2 }); P.path(g => g.arc(X(sgn * 1.2), Y(1.25), 6, 0, 7), { c: '#c97a10', r: 0.2 });
      box(sgn * 1.2 - 0.09, sgn * 1.2 + 0.09, 2.3, 2.62, { c: '#e6e8ea', r: 0.1, m: 0.4 });
    }
  }
}

// ---------------------------------------------------------------- geometry
class Geo {
  constructor() { this.p = []; this.uv = []; this.i = []; }
  v(x, y, z, u = 0, w = 0) { this.p.push(x, y, z); this.uv.push(u, w); return this.p.length / 3 - 1; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  box(cx, cy, cz, sx, sy, sz) {
    const g = new THREE.BoxGeometry(sx, sy, sz), p = g.attributes.position, o = this.p.length / 3;
    for (let k = 0; k < p.count; k++) this.v(p.getX(k) + cx, p.getY(k) + cy, p.getZ(k) + cz);
    for (const k of g.index.array) this.i.push(o + k);
  }
  cyl(cx, cy, cz, r, w) {
    const g = new THREE.CylinderGeometry(r, r, w, 14); g.rotateZ(Math.PI / 2); const p = g.attributes.position, o = this.p.length / 3;
    for (let k = 0; k < p.count; k++) this.v(p.getX(k) + cx, p.getY(k) + cy, p.getZ(k) + cz);
    for (const k of g.index.array) this.i.push(o + k);
  }
  build() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.i); g.computeVertexNormals(); return g;
  }
}
const V = py => 1 - py / AH;

function carGeometry(type, role) {
  const sp = SPEC[type], L = sp.len[role], cab = role === 'dm', nose = cab ? sp.nose : 0;
  const body = new Geo(), dark = new Geo(), grey = new Geo();
  const z0 = -L / 2, z1 = L / 2 - nose, side = PROFILE.slice(0, 4), roof = PROFILE.slice(3);
  // sides
  for (const s of [-1, 1]) {
    const row = s < 0 ? ROW_L : ROW_R, ids = [];
    for (const z of [z0, z1]) for (const q of side) {
      const t = (z + L / 2) / L, u = s < 0 ? t : 1 - t;
      ids.push(body.v(s * q[0], q[1], z, u, V(row + (Y_CANT - q[1]) / (Y_CANT - Y_SOLE) * SIDE_H)));
    }
    for (let k = 0; k < side.length - 1; k++) body.quad(ids[k], ids[k + 1], ids[side.length + k + 1], ids[side.length + k]);
  }
  // roof
  const ring = [...roof.map(q => [-q[0], q[1]]), ...roof.slice(0, -1).reverse().map(q => [q[0], q[1]])], rid = [];
  for (const z of [z0, z1]) ring.forEach((q, k) => rid.push(body.v(q[0], q[1], z, (z + L / 2) / L, V(ROW_ROOF + 4 + k / (ring.length - 1) * (ROW_F - ROW_ROOF - 8)))));
  for (let k = 0; k < ring.length - 1; k++) body.quad(rid[k], rid[k + 1], rid[ring.length + k + 1], rid[ring.length + k]);
  // floor
  const f = [dark.v(-1.3, Y_SOLE, z0), dark.v(1.3, Y_SOLE, z0), dark.v(1.3, Y_SOLE, z1), dark.v(-1.3, Y_SOLE, z1)]; dark.quad(f[0], f[1], f[2], f[3]);
  // full outline for ends and nose
  const full = [...PROFILE.map(q => [-q[0], q[1]]), ...PROFILE.slice(0, -1).reverse().map(q => [q[0], q[1]])];
  const fu = (x, y) => [(x + FRONT_HW) / (FRONT_HW * 2) * F_SZ / AW, V(ROW_F + (FRONT_Y1 - y) / (FRONT_Y1 - FRONT_Y0) * F_SZ)];
  const endCap = (z, g) => { const c = g.v(0, 2.2, z), ids = full.map(q => g.v(q[0], q[1], z)); for (let k = 0; k < ids.length - 1; k++) g.i.push(c, ids[k], ids[k + 1]); g.i.push(c, ids[ids.length - 1], ids[0]); };
  endCap(z0, dark); dark.box(0, 2.0, z0 - 0.18, 1.9, 2.5, 0.36);          // gangway bellows
  if (!cab) { endCap(z1, dark); dark.box(0, 2.0, z1 + 0.18, 1.9, 2.5, 0.36); }
  else {
    const st = type === 'NGR' ? [[0, 1, 0, 0], [0.7, 0.985, -0.1, 0], [1.4, 0.94, -0.42, 0.03], [2.0, 0.86, -0.85, 0.1], [2.45, 0.72, -1.22, 0.22]] : [[0, 1, 0, 0], [0.5, 0.99, -0.04, 0], [0.82, 0.955, -0.14, 0.02]];
    const rings = st.map(([dz, ws, top, bot]) => full.map(q => { const yy = Y_SOLE + bot + (q[1] - Y_SOLE) / (Y_ROOF - Y_SOLE) * (Y_ROOF + top - Y_SOLE - bot); const [u, w] = fu(q[0] * ws, yy); return body.v(q[0] * ws, yy, z1 + dz, u, w); }));
    for (let r = 0; r < rings.length - 1; r++) for (let k = 0; k < full.length - 1; k++) body.quad(rings[r][k], rings[r][k + 1], rings[r + 1][k + 1], rings[r + 1][k]);
    const last = st[st.length - 1], tipY = type === 'NGR' ? 1.55 : 2.1, tipZ = z1 + last[0] + (type === 'NGR' ? 0.28 : 0.08);
    // cap: fan through an inner ring so the nose bulges
    const lr = rings[rings.length - 1], inner = full.map(q => { const x = q[0] * last[1] * 0.55, yy = tipY + ((Y_SOLE + last[3] + (q[1] - Y_SOLE) / (Y_ROOF - Y_SOLE) * (Y_ROOF + last[2] - Y_SOLE - last[3])) - tipY) * 0.55; const [u, w] = fu(x, yy); return body.v(x, yy, z1 + last[0] + (type === 'NGR' ? 0.2 : 0.06), u, w); });
    for (let k = 0; k < full.length - 1; k++) body.quad(lr[k], lr[k + 1], inner[k + 1], inner[k]);
    const [cu, cw] = fu(0, tipY), c = body.v(0, tipY, tipZ, cu, cw);
    for (let k = 0; k < full.length - 1; k++) body.i.push(c, inner[k], inner[k + 1]);
    if (type !== 'NGR') { dark.box(0, 0.86, z1 + 1.15, 0.3, 0.26, 0.55); for (const x of [-0.25, 0, 0.25]) dark.cyl(x, 3.98, z1 + 0.55, 0.07, 0.12); }
  }
  // underframe and bogies
  dark.box(0, 0.33, 0, 2.3, 0.36, Math.min(9.5, L - 9));
  for (const zb of [-8.5, 8.5]) {
    dark.box(0, 0.42, zb, 2.0, 0.3, 3.1);
    for (const zw of [-1.25, 1.25]) for (const x of [-0.5335, 0.5335]) dark.cyl(x, 0.42, zb + zw, 0.42, 0.13);
  }
  // roof gear
  if (type === 'NGR') grey.box(0, Y_ROOF + 0.12, 0, 1.9, 0.3, 5.2); else { grey.box(0, Y_ROOF + 0.12, -4.5, 1.8, 0.3, 3.4); grey.box(0, Y_ROOF + 0.12, 4.5, 1.8, 0.3, 3.4); }
  if (role === 'pan') {
    const zp = -L / 2 + 4.2;
    dark.box(0, Y_ROOF + 0.1, zp, 1.3, 0.12, 1.9);
    const arm = (za, ya, zb, yb) => { const g = new THREE.BoxGeometry(0.07, 0.07, Math.hypot(zb - za, yb - ya)); g.rotateX(-Math.atan2(yb - ya, zb - za)); const p = g.attributes.position, o = dark.p.length / 3; for (let k = 0; k < p.count; k++) dark.v(p.getX(k), p.getY(k) + (ya + yb) / 2, p.getZ(k) + (za + zb) / 2); for (const k of g.index.array) dark.i.push(o + k); };
    arm(zp - 0.7, Y_ROOF + 0.2, zp + 0.75, 4.65); arm(zp + 0.75, 4.65, zp - 0.1, 5.24);
    dark.box(0, 5.26, zp - 0.1, 1.7, 0.05, 0.28);
  }
  return { body: body.build(), dark: dark.build(), grey: grey.build() };
}

const cache = {};
const DARK = new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.7, metalness: 0.3, side: THREE.DoubleSide });
const GREY = new THREE.MeshStandardMaterial({ color: 0xa4a7aa, roughness: 0.6, metalness: 0.2 });
export const trainMaterials = [];
function carParts(type, role) {
  const key = type + role; if (cache[key]) return cache[key];
  const P = new Painter(), L = SPEC[type].len[role];
  paintSide(P, ROW_L, type, role, L, false); paintSide(P, ROW_R, type, role, L, true); paintRoofAndFront(P, type);
  const [map, rm, em] = P.textures();
  const mat = new THREE.MeshPhysicalMaterial({ map, roughnessMap: rm, metalnessMap: rm, roughness: 1, metalness: 1, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 0.1,
    clearcoat: SPEC[type].clearcoat, clearcoatRoughness: 0.12, envMapIntensity: 1.5, side: THREE.DoubleSide });
  trainMaterials.push(mat);
  return cache[key] = { geo: carGeometry(type, role), mat };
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
const lampGeo = new THREE.SphereGeometry(0.085, 10, 8);

export function makeTrain(type, units) {   // units: [{set: 745}] for NGR, two 3-car sets for IMU/SMU
  const base = type === 'NGR' ? 'NGR' : 'IMU', sp = SPEC[base], group = new THREE.Group(), cars = [], cabs = [];
  for (const u of units) {
    sp.cars.forEach((role, ci) => {
      const { geo, mat } = carParts(base, role), o = new THREE.Group();
      const b = new THREE.Mesh(geo.body, mat), d = new THREE.Mesh(geo.dark, DARK), r = new THREE.Mesh(geo.grey, GREY);
      b.castShadow = d.castShadow = r.castShadow = true; b.receiveShadow = true; o.add(b, d, r);
      const flip = ci >= sp.cars.length / 2;
      const inner = new THREE.Group(); inner.add(...o.children); if (flip) inner.rotation.y = Math.PI; o.add(inner);   // cab (+z of the model) faces outward
      const car = { obj: o, len: sp.len[role], role, set: u.set };
      if (role === 'dm') {
        const L = sp.len.dm, zb = L / 2 - sp.nose, ex = new THREE.Group(), ngr = base === 'NGR';
        const dest = textPlane(ngr ? 1.55 : 2.3, ngr ? 0.24 : 0.5, 256); dest.position.set(0, ngr ? 3.55 : 3.4, zb + (ngr ? 1.02 : 0.9)); dest.rotation.x = ngr ? -0.42 : -0.1;
        const num = textPlane(0.5, 0.2, 96); num.position.set(ngr ? 0.85 : 0.95, ngr ? 2.42 : 1.2, zb + (ngr ? 2.35 : 0.93)); num.rotation.x = ngr ? -0.3 : 0;
        num.userData.draw(String(u.set), ngr ? '#ffffff' : '#111111', ngr ? '#0c0d0f' : '#f5c400');
        const lamps = [];
        const lamp = (x, y, z, kind) => { const m = new THREE.Mesh(lampGeo, new THREE.MeshBasicMaterial({ color: 0x111111, toneMapped: false })); m.position.set(x, y, z); m.userData.kind = kind; ex.add(m); lamps.push(m); };
        for (const s of [-1, 1]) {
          if (ngr) { lamp(s * 1.0, 3.55, zb + 1.08, 'head'); lamp(s * 0.9, 1.0, zb + 2.42, 'tail'); }
          else { lamp(s * 1.2, 2.46, zb + 0.9, 'head'); lamp(s * 1.18, 3.2, zb + 0.82, 'mark'); lamp(s * 1.2, 1.25, zb + 0.9, 'tail'); }
        }
        ex.add(dest, num); inner.add(ex); cabs.push({ dest, lamps, car });
      }
      group.add(o); cars.push(car);
    });
  }
  let length = cars.reduce((a, c) => a + c.len, 0) + (cars.length - 1) * 0.35;
  const train = { type, base, spec: sp, group, cars, cabs, length,
    setDest(text) { for (const c of cabs) c.dest.userData.draw(text); },
    setLights(night) {
      cabs.forEach((c, i) => {
        const front = i === 0, back = i === cabs.length - 1;
        for (const l of c.lamps) {
          const k = l.userData.kind;           if (front && k === 'head') l.material.color.setRGB(9, 9, 8); else if (front && k === 'mark') l.material.color.setRGB(4, 2, 0.3);
          else if (back && k === 'tail') l.material.color.setRGB(6, 0.25, 0.15); else l.material.color.setRGB(0.02, 0.02, 0.02);
        }
        c.dest.visible = front || back;
      });
    } };
  return train;
}
