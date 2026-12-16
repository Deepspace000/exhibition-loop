// Kerbside: footpaths, kerbs, grass verges, parking strips and parked cars along the streets.
import { onIsland } from './islands.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { boxOf, deckLine, hAt, rng, seedAt, resample, nightGlow, kerbOf, KERB } from './world.js';
import { VT, uberExtras } from './life.js';
import { pick, KEEP } from './device.js';
import { fleet, fleetU, fleetMaterial, swapPatch, swapDepth, modelForKerb, paintOf } from './vehicles.js';

function kerbTexture(style, seed) {       // across = along the street (6 m, repeats); down = from the road edge outwards. Top half: parking allowed; bottom half: no parking.
  const K = KERB[style], c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d'), r = rng(seed), py = 256 / K.w, px = 256 / 6;
  const speck = (y0, y1, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${a * (0.4 + r())})`; g.fillRect(r() * 256, y0 + r() * (y1 - y0), 1 + r() * 2, 1 + r() * 2); } };
  for (const half of [0, 1]) for (const [a, b, kind] of K.bands) {
    const y0 = half * 256 + a * py, y1 = half * 256 + b * py, h = y1 - y0;
    if (kind === 'asph') {
      g.fillStyle = '#47484c'; g.fillRect(0, y0, 256, h); speck(y0, y1, 900, 0.07);
      if (!half) { g.fillStyle = '#e9e6da'; g.fillRect(0, y0 + 2, 5, h * 0.62); g.fillRect(251, y0 + 2, 5, h * 0.62); g.fillRect(0, y0 + 2, 26, 5); g.fillRect(230, y0 + 2, 26, 5); }      // white T marks at the corners of each bay
      else { g.fillStyle = '#e2a11a'; g.fillRect(0, y1 - 7, 256, 4.5); }                                                                                    // yellow no-parking line along the kerb
    }
    else if (kind === 'kerb') {
      g.fillStyle = '#bdb9af'; g.fillRect(0, y0, 256, h); g.fillStyle = '#77756f'; g.fillRect(0, y0, 256, Math.max(2, h * 0.3)); for (let x = 0; x < 256; x += 256 / 5) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, y0, 1, h); }
      if (!K.park) { g.fillStyle = '#e2a11a'; g.fillRect(0, y0, 256, Math.max(3, h * 0.28)); }
    }
    else if (kind === 'grass') {
      g.fillStyle = '#4f7436'; g.fillRect(0, y0, 256, h);
      for (let i = 0; i < 1500; i++) { g.fillStyle = ['#3f6029', '#5d8640', '#476b2f', '#6a914a', '#39572a'][(r() * 5) | 0]; g.fillRect(r() * 256, y0 + r() * h, 1 + r() * 2, 2 + r() * 3); }
      for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(120,105,70,.25)'; g.beginPath(); g.ellipse(r() * 256, y0 + r() * h, 5 + r() * 9, 3 + r() * 4, 0, 0, 7); g.fill(); }
    } else if (kind === 'conc') {
      g.fillStyle = '#b5b1a7'; g.fillRect(0, y0, 256, h); speck(y0, y1, 700, 0.06);
      for (let x = 0; x < 256; x += 1.2 * px) { const v = r() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},.06)`; g.fillRect(x, y0, 1.2 * px, h); g.fillStyle = 'rgba(40,38,34,.55)'; g.fillRect(x, y0, 1.5, h); }
      g.fillStyle = 'rgba(40,38,34,.35)'; g.fillRect(0, y0, 256, 1); g.fillRect(0, y1 - 1.5, 256, 1.5);
    } else {                              // city pavers
      const sz = 0.5 * px, t = 0.5 * py;
      for (let y = y0; y < y1; y += t) for (let x = 0; x < 256; x += sz) { const v = 128 + ((r() * 34) | 0), band = y - y0 < t * 0.9; g.fillStyle = band ? `rgb(${v - 48},${v - 50},${v - 50})` : `rgb(${v + 6},${v},${v - 4})`; g.fillRect(x, y, sz, t); }
      g.fillStyle = 'rgba(30,28,26,.4)'; for (let x = 0; x < 256; x += sz) g.fillRect(x, y0, 1, h); for (let y = y0; y < y1; y += t) g.fillRect(0, y, 256, 1);
      speck(y0, y1, 500, 0.05);
    }
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping; tex.anisotropy = 16; tex.flipY = false; return tex;
}

const PAL = [0xf2f2f2, 0xd9dadb, 0x1c1c1e, 0x8a8d91, 0x2f5f9e, 0xa8261f, 0x4b4f55, 0x7c8a6e, 0xc9b28a, 0x23344f, 0x5e2a2a, 0x2f6f5a, 0xb8bcc0, 0xd8c79a, 0x3d4a6b];
export function buildKerbside(scene, S) {
  let r = rng(4242); const bufs = {}, cars = { car: [], suv: [], ute: [], van: [], uber: [] }, PICK = ['car', 'car', 'car', 'car', 'car', 'suv', 'suv', 'suv', 'ute', 'van'];
  // buildings by grid cell, so nothing is parked inside one
  const grid = new Map(), cell = 40;
  S.buildings.forEach(b => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of b.p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
    for (let gx = Math.floor(x0 / cell); gx <= Math.floor(x1 / cell); gx++) for (let gz = Math.floor(z0 / cell); gz <= Math.floor(z1 / cell); gz++) { const k = gx * 100003 + gz; let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(b.p); } });
  const inBld = (x, z) => { const a = grid.get(Math.floor(x / cell) * 100003 + Math.floor(z / cell)); if (!a) return false;
    for (const p of a) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; if (c) return true; } return false; };
  // every drivable road at ground level, in a grid, so kerbs and parked cars stay clear of side streets and driveways
  const WALKK = { footway: 1, path: 1, steps: 1, cycleway: 1, pedestrian: 1, bridleway: 1 }, segs = new Map(), CELL = 30;
  S.roads.forEach((o, oi) => {
    if (o.br || o.layer || WALKK[o.k]) return;
    for (let i = 0; i < o.p.length - 1; i++) {
      const a = o.p[i], b = o.p[i + 1], sg = [a[0], a[1], b[0], b[1], o.w / 2, oi];
      for (let gx = Math.floor(Math.min(a[0], b[0]) / CELL) - 1; gx <= Math.floor(Math.max(a[0], b[0]) / CELL) + 1; gx++) for (let gz = Math.floor(Math.min(a[1], b[1]) / CELL) - 1; gz <= Math.floor(Math.max(a[1], b[1]) / CELL) + 1; gz++) { const k = gx * 100003 + gz; let l = segs.get(k); if (!l) segs.set(k, l = []); l.push(sg); }
    }
  });
  const onOther = (x, z, self, pad) => {
    for (const g of segs.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL)) || []) {
      if (g[5] === self) continue; const dx = g[2] - g[0], dz = g[3] - g[1], t = Math.max(0, Math.min(1, ((x - g[0]) * dx + (z - g[1]) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(g[0] + dx * t - x, g[1] + dz * t - z) < g[4] + pad) return true;
    }
    return false;
  };
  // rails level with the street: nobody parks on a level crossing
  const RG = new Map(), rk = (x, z) => Math.floor(x / 8) * 100003 + Math.floor(z / 8); for (const w of S.rails) for (let i = 0; i < w.p.length - 1; i++) { const a = w.p[i], b = w.p[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 3)); for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[2] + (b[2] - a[2]) * k / n, q = rk(x, z); let l = RG.get(q); if (!l) RG.set(q, l = []); l.push(x, a[1] + (b[1] - a[1]) * k / n, z); } }
  const onRails = (x, y, z) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = RG.get(rk(x + i * 8, z + j * 8)); if (l) for (let k = 0; k < l.length; k += 3) if (Math.hypot(l[k] - x, l[k + 2] - z) < 6.5 && Math.abs(l[k + 1] - y) < 2.5) return true; } return false; };
  let ri = -1, parked = 0, metres = 0; const stn = (S.railnodes || []).filter(n => n.r === 'station');
  for (const rd of S.roads) {
    ri++; const style = kerbOf(rd, S); if (!style) continue; { const e = rd.p[rd.p.length - 1]; r = rng(seedAt(rd.p[0][0] + e[0] * 0.37, rd.p[0][1] + e[1] * 0.37, 10)); }      // each street draws from its own seed
    const K = KERB[style], B = bufs[style] || (bufs[style] = { p: [], uv: [], idx: [] }), pts = resample(rd.p, 4), n = pts.length, hw = rd.w / 2, lift = 0.12 + (ri % 9) * 0.006, YV = rd.vy && !rd.br && !rd.tn ? deckLine(rd, pts) : null;      // a street above a drop keeps its own height, and has no footpath on the side of the drop
    const T = [], D = [0];
    for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; let tx = b[0] - a[0], tz = b[1] - a[1]; const L = Math.hypot(tx, tz) || 1; T.push([tx / L, tz / L]); if (i) D.push(D[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); }
    metres += D[n - 1] * 2;
    const END = 13, Ltot = D[n - 1], inner = hw - 0.35, v0 = -0.35 / K.w;
    for (const s of [-1, 1]) {
      const blk = [], np = [];                       // blk: this spot lies on another road; np: no parking here (near a junction, side street or driveway)
      for (let i = 0; i < n; i++) { let hit = false; for (const off of [hw + 0.9, hw + K.w * 0.6, hw + K.w]) if (onOther(pts[i][0] - T[i][1] * off * s, pts[i][1] + T[i][0] * off * s, ri, 0.2)) { hit = true; break; } { const o = hw + K.w * 0.7, h = hAt(pts[i][0] - T[i][1] * o * s, pts[i][1] + T[i][0] * o * s); if (h > (YV ? YV[i] : hAt(pts[i][0], pts[i][1])) + 1.5) hit = true; }      // nor does it climb the bank beside a railway bridge
        if (!hit && YV && hAt(pts[i][0] - T[i][1] * (hw + 1) * s, pts[i][1] + T[i][0] * (hw + 1) * s) < YV[i] - 0.6) hit = true; if (!hit && onIsland(pts[i][0] - T[i][1] * (hw + 0.6) * s, pts[i][1] + T[i][0] * (hw + 0.6) * s, 0.4)) hit = true; blk.push(hit); }
      for (let i = 0; i < n - 1; i++) { let near = !K.park || D[i] < END || D[i + 1] > Ltot - END; for (let j = Math.max(0, i - 2); j <= Math.min(n - 1, i + 3) && !near; j++) near = blk[j]; np.push(near); }
      for (let i = 0; i < n - 1; i++) {            // one quad per step, so each can show bays or the no-parking line
        if (blk[i] || blk[i + 1]) continue;
        const nopark = np[i], vo = nopark ? 0.5 : 0, base = B.p.length / 3;
        for (const j of [i, i + 1]) for (const [off, v] of [[inner, v0], [hw + K.w, 1]]) {
          const x = pts[j][0] - T[j][1] * off * s, z = pts[j][1] + T[j][0] * off * s;
          let y = hAt(x, z); if (v > 0) { const c = o => hAt(pts[j][0] - T[j][1] * o * s, pts[j][1] + T[j][0] * o * s), y0 = c(inner); for (const f of [0.3, 0.55, 0.8]) y = Math.max(y, Math.min(y + 0.9, y0 + (c(inner + (hw + K.w - inner) * f) - y0) / f)); }      // beside a bank the path must not dip under the ground
          if (YV) y = Math.max(y, YV[j]); B.p.push(x, y + lift + (v > 0 ? 0.03 : 0), z); B.uv.push(D[j] / 6, vo + Math.max(0.002, v) * 0.498);
        }
        if (s < 0) B.idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3); else B.idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      }
      if (!K.park) continue;
      const occ = style === 'cityP' ? 0.62 : 0.4, gap = 6;
      for (let d = 15; d < D[n - 1] - 15; d += gap) {      // bay centres line up with the painted marks (every 6 m)
        if (r() > occ) continue;
        let i = 0; while (i < n - 2 && D[i + 1] < d) i++; if (np[i] || np[Math.max(0, i - 1)] || np[Math.min(n - 2, i + 1)]) continue; const f = (d - D[i]) / Math.max(1e-6, D[i + 1] - D[i]), tx = T[i][0], tz = T[i][1];
        const cx = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, cz = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f, off = hw + 1.02 + r() * 0.12, x = cx - tz * off * s, z = cz + tx * off * s;
        if (inBld(x, z) || onOther(x, z, ri, 1.4)) continue;
        const fwd = (s < 0 || rd.ow) ? 1 : -1, ub = style === 'cityP' && r() < 0.1, md = !fleet.ok ? null : ub && fleet.models.rideshare || modelForKerb(r()), type = md ? md.type : ub ? 'uber' : PICK[(r() * PICK.length) | 0], hl = (md ? md.len : VT[type].len) / 2;
        const ya = hAt(x + tx * hl * fwd, z + tz * hl * fwd), yb = hAt(x - tx * hl * fwd, z - tz * hl * fwd);
        if (onRails(x, (ya + yb) / 2, z)) { if (md) paintOf(md, r()); r(); continue; }
        cars[type].push({ x, y: (ya + yb) / 2 + lift + 0.02, z, yaw: Math.atan2(tx * fwd, tz * fwd) + (r() - 0.5) * 0.04, pitch: -Math.atan2(ya - yb, hl * 2), md, hex: md ? paintOf(md, r()) : null }); parked++;
      }
    }
  }
  // car parks: bays on both sides of each aisle, white lines between them, and cars in most of them
  const lots = S.areas.filter(a => a.k === 'parking'), LP = [], LI = [], inP = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
  const aisles = lots.length ? S.roads.map((o, i) => [o, i]).filter(([o]) => o.k === 'service' && !o.br && !o.layer) : [];
  for (const a of lots) {
    r = rng(seedAt(a.p[0][0], a.p[0][1], 17)); const st = stn.some(q => Math.hypot(q.x - a.p[0][0], q.z - a.p[0][1]) < 260), occ = (st ? 0.78 : 0.45) * pick(1, 0.8, 0.5), xs = a.p.map(q => q[0]), zs = a.p.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), took = [];
    const line = (x, z, ux, uz) => { const o = LP.length / 3, nx = -uz * 0.05, nz = ux * 0.05; for (const [l, w] of [[-2.4, -1], [-2.4, 1], [2.4, 1], [2.4, -1]]) { const px = x + ux * l + nx * w, pz = z + uz * l + nz * w; LP.push(px, hAt(px, pz) + 0.06, pz); } LI.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    const bay = (x, z, ux, uz, self, pad) => {      // u: into the bay
      if (![[0, 0], [2.1, 1], [2.1, -1], [-2.1, 1], [-2.1, -1]].every(([l, w]) => inP(a.p, x + ux * l - uz * w, z + uz * l + ux * w)) || inBld(x, z) || inBld(x + ux * 2, z + uz * 2) || onOther(x, z, self, pad) || onOther(x + ux * 2.2, z + uz * 2.2, self, 0.5)) return false;
      for (const t of took) if (Math.abs(t[0] - x) < 5 && Math.abs(t[1] - z) < 5 && (Math.hypot(t[0] - x, t[1] - z) < 2.3 || Math.abs(t[2] * ux + t[3] * uz) < 0.9 && Math.hypot(t[0] - x, t[1] - z) < 3.9 || Math.abs((t[0] - x) * -uz + (t[1] - z) * ux) < 2 && Math.hypot(t[0] - x, t[1] - z) < 4.9)) return false;
      took.push([x, z, ux, uz]); for (const w of [-1.3, 1.3]) line(x - uz * w, z + ux * w, ux, uz); if (r() > occ) return true;
      const f = r() < 0.7 ? 1 : -1, md = fleet.ok ? modelForKerb(r()) : null, type = md ? md.type : PICK[(r() * PICK.length) | 0], hl = (md ? md.len : VT[type].len) / 2, ya = hAt(x + ux * hl * f, z + uz * hl * f), yb = hAt(x - ux * hl * f, z - uz * hl * f);
      cars[type].push({ x, y: (ya + yb) / 2 + 0.05, z, yaw: Math.atan2(ux * f, uz * f) + (r() - 0.5) * 0.05, pitch: -Math.atan2(ya - yb, hl * 2), md, hex: md ? paintOf(md, r()) : null }); parked++; return true;
    };
    for (const [o, oi] of aisles) { const ob = boxOf(o.p); if (ob[0] > x1 + 40 || ob[1] < x0 - 40 || ob[2] > z1 + 40 || ob[3] < z0 - 40 || !o.p.some(q => q[0] > x0 - 40 && q[0] < x1 + 40 && q[1] > z0 - 40 && q[1] < z1 + 40)) continue;
      for (let i = 0; i < o.p.length - 1; i++) { const A = o.p[i], B = o.p[i + 1], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < 3) continue; const tx = (B[0] - A[0]) / L, tz = (B[1] - A[1]) / L; for (let d = 1.6; d < L - 1; d += 2.62) for (const s of [-1, 1]) bay(A[0] + tx * d - tz * s * 5.7, A[1] + tz * d + tx * s * 5.7, -tz * s, tx * s, oi, 2.2); } }
    if (!took.length) for (let i = 0; i < a.p.length - 1; i++) { const A = a.p[i], B = a.p[i + 1], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < 6) continue; const tx = (B[0] - A[0]) / L, tz = (B[1] - A[1]) / L, s = inP(a.p, (A[0] + B[0]) / 2 - tz, (A[1] + B[1]) / 2 + tx) ? 1 : -1; for (let d = 1.6; d < L - 1; d += 2.62) bay(A[0] + tx * d - tz * s * 2.7, A[1] + tz * d + tx * s * 2.7, tz * s, -tx * s, -1, 1); }
  }
  // without any bays or footpaths of a kind an empty one is made: the suburb packs use its material
  if (!LP.length) { LP.push(0, 0, 0, 0, 0, 0, 0, 0, 0); LI.push(0, 1, 2); } { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(LP, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(LP.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(LI); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xdfe0dc, roughness: 0.9, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.name = 'parking bays'; m.receiveShadow = true; m.userData.cuttable = true; scene.add(m); }
  grid.clear(); segs.clear();      // only needed to find the places
  const mats = [];
  Object.keys(KERB).forEach((style, k) => {
    const B = bufs[style] || { p: [0, 0, 0, 0, 0, 0, 0, 0, 0], uv: [0, 0, 0, 0, 0, 0], idx: [0, 1, 2] }; bufs[style] = null; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2)); geo.setIndex(B.idx); geo.computeVertexNormals();
    const tex = kerbTexture(style, 31 + k), mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, emissive: new THREE.Color(1, 0.72, 0.42), emissiveMap: tex, emissiveIntensity: 0 });
    nightGlow.push([mat, 0.42]); mats.push(mat);
    const mesh = new THREE.Mesh(geo, mat); mesh.name = 'kerb-path'; mesh.receiveShadow = true; mesh.userData.cuttable = true; scene.add(mesh);
  });
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), one = new THREE.Vector3(1, 1, 1), pos = new THREE.Vector3(), col = new THREE.Color();
  const paintMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.15 }), darkMat = new THREE.MeshStandardMaterial({ color: 0x101214, roughness: 0.2, metalness: 0.6 });
  const NEAR = pick(520, 240, 150), farDepth = fleet.ok ? swapDepth(-NEAR) : null; if (fleet.ok) { swapPatch(paintMat, -NEAR); swapPatch(darkMat, -NEAR); }      // nearer than this a parked car is drawn as its detailed model, farther as the simple shape
  for (const type of Object.keys(cars)) {
    const list = cars[type]; if (!list.length) continue; const V = VT[type];
    const paint = new THREE.InstancedMesh(mergeGeometries(V.paint()), paintMat, list.length), dark = new THREE.InstancedMesh(mergeGeometries(V.dark()), darkMat, list.length);
    list.forEach((c, i) => { r = rng(seedAt(c.x, c.z, 11)); e.set(c.pitch, c.yaw, 0); q.setFromEuler(e); M.compose(pos.set(c.x, c.y, c.z), q, one); paint.setMatrixAt(i, M); dark.setMatrixAt(i, M); col.setHex(c.hex ?? (V.extra || r() < 0.5 ? V.cols[(r() * V.cols.length) | 0] : PAL[(r() * PAL.length) | 0])); paint.setColorAt(i, col); });
    if (farDepth) paint.customDepthMaterial = farDepth;
    if (V.extra && !fleet.ok) for (const [g, m] of uberExtras()) { const x = new THREE.InstancedMesh(g, m, list.length); x.instanceMatrix = paint.instanceMatrix; x.name = 'kerb-uber'; x.userData.cuttable = true; x.frustumCulled = false; scene.add(x); }
    paint.name = 'kerb-paint'; dark.name = 'kerb-dark'; paint.castShadow = true; for (const m of [paint, dark]) { m.userData.cuttable = true; m.frustumCulled = false; scene.add(m); }
  }
  let update = () => {}, add = () => {}, drop = () => {}; const models = {}, packs = new Map();
  if (fleet.ok) {      // the detailed models: only the cars near the eye are put into these meshes, and the list is made again when the eye has moved 30 m
    const cell = 160, grid = new Map(), mat = fleetMaterial(NEAR, false), dm = swapDepth(NEAR), G = {}, cellOf = c => Math.floor(c.x / cell) * 100003 + Math.floor(c.z / cell);
    const enter = L => { const mats = new Float32Array(L.length * 16), cols = new Float32Array(L.length * 3); L.forEach((c, i) => { const k = cellOf(c); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(c); e.set(c.pitch, c.yaw, 0); q.setFromEuler(e); M.compose(pos.set(c.x, c.y, c.z), q, one); M.toArray(mats, i * 16); col.setHex(c.hex); col.toArray(cols, i * 3); c.m = mats.subarray(i * 16, i * 16 + 16); c.c = cols.subarray(i * 3, i * 3 + 3); }); };
    const city = Object.values(cars).flat(); enter(city); for (const c of city) models[c.md.name] = (models[c.md.name] || 0) + 1;
    const design = name => { const md = fleet.models[name], cap = Math.max(models[name] || 0, 500), body = new THREE.InstancedMesh(md.geo, mat, cap); body.setColorAt(0, col); for (const b of [body.instanceMatrix, body.instanceColor]) b.setUsage(THREE.DynamicDrawUsage); body.castShadow = true; body.customDepthMaterial = dm; body.name = 'parked-' + name;
      const more = md.type === 'uber' ? uberExtras(md).map(([g, m]) => { const x = new THREE.InstancedMesh(g, m, cap); x.instanceMatrix = body.instanceMatrix; x.name = 'parked-uber-marks'; return x; }) : [];
      for (const m of [body, ...more]) { m.count = 0; m.visible = false; m.userData.cuttable = true; m.frustumCulled = false; scene.add(m); }
      G[name] = { parts: [body, ...more], m: body.instanceMatrix, c: body.instanceColor, n: 0, cap }; };
    for (const name in models) design(name);
    const last = new THREE.Vector3(1e9, 0, 0), R = NEAR + 45;
    update = cam => { const p = cam.position; fleetU.uEye.value.copy(p); if (p.distanceToSquared(last) < 900) return; last.copy(p);
      for (const n in G) G[n].n = 0;
      for (let cx = Math.floor((p.x - R) / cell); cx <= Math.floor((p.x + R) / cell); cx++) for (let cz = Math.floor((p.z - R) / cell); cz <= Math.floor((p.z + R) / cell); cz++) { const l = grid.get(cx * 100003 + cz); if (!l) continue;
        for (const c of l) { const dx = c.x - p.x, dy = c.y - p.y, dz = c.z - p.z; if (dx * dx + dy * dy + dz * dz > R * R) continue; const g = G[c.md.name]; if (g.n >= g.cap) continue; const j = g.n++; g.m.array.set(c.m, j * 16); g.c.array.set(c.c, j * 3); } }
      for (const n in G) { const g = G[n]; for (const m of g.parts) { m.count = g.n; m.visible = g.n > 0; } for (const b of [g.m, g.c]) { b.clearUpdateRanges(); b.addUpdateRange(0, g.n * b.itemSize); b.needsUpdate = true; } } };
    // the parked cars of a suburb pack (packlife.js): { x, y, z, yaw, pitch, md, hex }; far away they are drawn by the pack itself
    add = (k, L) => { enter(L); for (const c of L) if (!G[c.md.name]) design(c.md.name); packs.set(k, L); last.set(1e9, 0, 0); };
    drop = k => { const L = packs.get(k); if (!L) return; packs.delete(k); const gone = new Set(L); for (const q of new Set(L.map(cellOf))) { const l = grid.get(q).filter(c => !gone.has(c)); if (l.length) grid.set(q, l); else grid.delete(q); } last.set(1e9, 0, 0); };
  }
  const solid = (c, t) => ({ x: c.x, z: c.z, tx: Math.sin(c.yaw), tz: Math.cos(c.yaw), hl: (c.md ? c.md.len : VT[t].len) / 2, hw: (c.md ? c.md.w : VT[t].w) / 2 }), list = Object.entries(cars).flatMap(([t, L]) => L.map(c => solid(c, t)));
  return { list, parked, uber: cars.uber.length, metres: Math.round(metres), update, models, add, drop, solid, ...(KEEP ? { cars } : {}) };
}
