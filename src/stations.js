// Station detail: textured canopies, platform surfaces, furniture, signs, adverts, live departure monitors, Roma Street concourse and escalators.
import { centralPlan, SITES } from './central.js';
import { buildLineStations, LOOK } from './linestations.js';
import * as THREE from 'three';
import { pick, settle } from './device.js';
import { lampLight, lampLit } from './figure.js';
import { need, housesOf } from './need.js';
import { hAt, rng } from './world.js';
import { squareFixer } from './squares.js';

const UP = [0, 1, 0], Z4 = [0, 0, 1, 1];
const _c = new THREE.Color(), hex = h => { _c.setHex(h); return [_c.r, _c.g, _c.b]; };       // linear colour for vertex colours
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const ctex = (c, srgb = true, rep = false) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
const inPoly = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ---------------------------------------------------------------- geometry accumulator: vertex colours, optional atlas uvs
export class Acc {
  constructor(defUV) { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.defUV = defUV; }
  get count() { return this.i.length / 3; }
  quad(a, b, c, d, uv, col, face) {      // face = wanted normal direction (flips winding if needed)
    for (const p of [a, b, c, d]) if (!(isFinite(p[0]) && isFinite(p[1]) && isFinite(p[2]))) { Acc.bad = (Acc.bad || 0) + 1; if (Acc.bad < 4) console.warn('stations: bad quad', new Error().stack.split('\n').slice(2, 5).join(' | ')); return; }
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    let fl = false; if (face && nx * face[0] + ny * face[1] + nz * face[2] < 0) { fl = true; nx = -nx; ny = -ny; nz = -nz; }
    const o = this.p.length / 3, [u0, v0, u1, v1] = uv || this.defUV || Z4, cc = col || [1, 1, 1];
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    for (let k = 0; k < 4; k++) { this.n.push(nx, ny, nz); this.c.push(cc[0], cc[1], cc[2]); }
    this.u.push(u0, v0, u1, v0, u1, v1, u0, v1); if (fl) this.i.push(o, o + 2, o + 1, o, o + 3, o + 2); else this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  panel(cx, cy, cz, nx, nz, w, h, uv, col) {      // quad facing the horizontal direction (nx,nz); text reads left to right for a viewer in front
    const rx = nz * w / 2, rz = -nx * w / 2, hh = h / 2;
    this.quad([cx - rx, cy - hh, cz - rz], [cx + rx, cy - hh, cz + rz], [cx + rx, cy + hh, cz + rz], [cx - rx, cy + hh, cz - rz], uv, col);
  }
  // oriented box: centre, unit axes ax (x) ay (y) az (z) with ax x ay = az, half sizes
  ob(cx, cy, cz, ax, ay, az, hx, hy, hz, col) {
    const A = [ax, ay, az], H = [hx, hy, hz];
    for (let k = 0; k < 3; k++) for (const s of [1, -1]) {
      const a = A[k], b = A[(k + 1) % 3], c = A[(k + 2) % 3], hb = H[(k + 1) % 3], hc = H[(k + 2) % 3], ha = H[k];
      const px = cx + a[0] * ha * s, py = cy + a[1] * ha * s, pz = cz + a[2] * ha * s;
      const B = [b[0] * hb, b[1] * hb, b[2] * hb], C = [c[0] * hc, c[1] * hc, c[2] * hc], P = [px, py, pz];
      const pt = (sb, sc) => [P[0] + B[0] * sb + C[0] * sc, P[1] + B[1] * sb + C[1] * sc, P[2] + B[2] * sb + C[2] * sc];
      if (s > 0) this.quad(pt(-1, -1), pt(1, -1), pt(1, 1), pt(-1, 1), null, col); else this.quad(pt(-1, -1), pt(-1, 1), pt(1, 1), pt(1, -1), null, col);
    }
  }
  box(cx, cy, cz, sx, sy, sz, yaw, col) { const c = Math.cos(yaw), s = Math.sin(yaw); this.ob(cx, cy, cz, [c, 0, -s], UP, [s, 0, c], sx / 2, sy / 2, sz / 2, col); }
  bar(a, b, w, h, col) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz); if (L < 1e-6) return; const d = [dx / L, dy / L, dz / L];
    let s = Math.abs(d[1]) > 0.98 ? [1, 0, 0] : [d[2], 0, -d[0]]; const sl = Math.hypot(s[0], s[1], s[2]); s = [s[0] / sl, s[1] / sl, s[2] / sl];
    const y = [s[1] * d[2] - s[2] * d[1], s[2] * d[0] - s[0] * d[2], s[0] * d[1] - s[1] * d[0]];
    this.ob((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, d, y, s, L / 2, h / 2, w / 2, col);
  }
  cyl(cx, cy, cz, r, h, col, seg = 7) {
    if (!isFinite(cx + cy + cz + r + h)) return;
    for (let k = 0; k < seg; k++) {
      const a0 = k / seg * 6.2832, a1 = (k + 1) / seg * 6.2832, x0 = cx + Math.cos(a0) * r, z0 = cz + Math.sin(a0) * r, x1 = cx + Math.cos(a1) * r, z1 = cz + Math.sin(a1) * r;
      this.quad([x1, cy, z1], [x0, cy, z0], [x0, cy + h, z0], [x1, cy + h, z1], null, col);
    }
    const o = this.p.length / 3; this.p.push(cx, cy + h, cz); this.n.push(0, 1, 0); this.c.push(col[0], col[1], col[2]); this.u.push(0, 0);
    for (let k = 0; k < seg; k++) { const a = k / seg * 6.2832; this.p.push(cx + Math.cos(a) * r, cy + h, cz + Math.sin(a) * r); this.n.push(0, 1, 0); this.c.push(col[0], col[1], col[2]); this.u.push(0, 0); }
    for (let k = 0; k < seg; k++) this.i.push(o, o + 1 + (k + 1) % seg, o + 1 + k);
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i); g.computeBoundingSphere(); this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; return g;      // the lists are copied into the mesh: let them go
  }
}

// ---------------------------------------------------------------- the file's main entry point
export function buildStations(APP) {
  const { scene, env, camera, sim } = APP, S = APP.world.S, R = rng(20251);
  const root = new THREE.Group(); root.name = 'stations'; scene.add(root);
  const counts = { platforms: 0 }, upd = [], out = {};

  // ---- rails in a hash, with direction and level
  const RK = 8, rh = new Map();
  for (const r of S.rails) if (r.pts) {
    const pts = r.pts;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; let tx = b.x - a.x, tz = b.z - a.z; const L = Math.hypot(tx, tz) || 1;
      const k = Math.floor(pts[i].x / RK) + ',' + Math.floor(pts[i].z / RK); let l = rh.get(k); if (!l) rh.set(k, l = []);
      l.push(pts[i].x, pts[i].z, pts[i].y, tx / L, tz / L);
    }
  }
  const nearRail = (x, z, y, out) => {     // nearest rail point on the same level: out = [dist, tx, tz, rx, rz]
    let bd = 1e9; const ci = Math.floor(x / RK), cj = Math.floor(z / RK);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) { const l = rh.get(i + ',' + j); if (!l) continue; for (let k = 0; k < l.length; k += 5) { if (Math.abs(l[k + 2] - y) > 2.2) continue; const d = Math.hypot(l[k] - x, l[k + 1] - z); if (d < bd) { bd = d; if (out) { out[1] = l[k + 3]; out[2] = l[k + 4]; out[3] = l[k]; out[4] = l[k + 1]; } } } }
    if (out) out[0] = bd; return bd;
  };

  // ---- stations by name
  const stn = S.railnodes.filter(n => n.r === 'station' && n.name), tmp = [0, 0, 0, 0, 0];
  const stationOf = (x, z) => { let best = null, bd = 330; for (const n of stn) { const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; best = n.name; } } return best; };
  const CODE = { 'Boggo Road': 'BG', 'Dutton Park': 'DP', 'Buranda': 'BN', 'Coorparoo': 'CP', 'Norman Park': 'NP', 'Morningside': 'MO', 'Cannon Hill': 'CH', 'Murarrie': 'MR', 'Hemmant': 'HE', 'Lindum': 'LI', 'Wynnum North': 'WN', 'Wynnum': 'WY', 'Wynnum Central': 'WL', 'Manly': 'ML', 'Lota': 'LO', 'Thorneside': 'TH', 'Birkdale': 'BK', 'Wellington Point': 'WP', 'Ormiston': 'OR', 'Cleveland': 'CV', 'Ipswich': 'IP', 'East Ipswich': 'EI', 'Booval': 'BV', 'Bundamba': 'BU', 'Ebbw Vale': 'EV', 'Dinmore': 'DI', 'Riverview': 'RV', 'Redbank': 'RB', 'Goodna': 'GO', 'Gailes': 'GA', 'Wacol': 'WC', 'Richlands': 'RL', 'Oxley': 'OX', 'Darra': 'DA', 'Chelmer': 'CM', 'Graceville': 'GV', 'Sherwood': 'SW', 'Corinda': 'CQ', 'Taringa': 'TA', 'Indooroopilly': 'ID', 'Milton': 'MI', 'Auchenflower': 'AU', 'Toowong': 'TW', 'Roma Street': 'RS', 'Central': 'C', 'Fortitude Valley': 'FV', 'Bowen Hills': 'BH', 'Exhibition': 'EX', 'Wilston': 'WL', 'South Brisbane': 'SBE', 'South Bank': 'SBK', 'Albion': 'AL', 'Wooloowin': 'WO', 'Eagle Junction': 'EJ', 'Clayfield': 'CF', 'Hendra': 'HD', 'Ascot': 'AS', 'Doomben': 'DO', 'Toombul': 'TO', 'Nundah': 'NU', 'International Airport': 'IN', 'Domestic Airport': 'DM', 'Northgate': 'NG', 'Virginia': 'VI', 'Sunshine': 'SU', 'Geebung': 'GE', 'Zillmere': 'ZI', 'Carseldine': 'CD', 'Bald Hills': 'BLH', 'Strathpine': 'ST', 'Bray Park': 'BR', 'Lawnton': 'LA', 'Petrie': 'PE', 'Kallangur': 'KA', 'Murrumba Downs': 'MU', 'Mango Hill': 'MH', 'Mango Hill East': 'ME', 'Rothwell': 'RO', 'Kippa-Ring': 'KI', 'Bindha': 'BD', 'Banyo': 'BY', 'Nudgee': 'ND', 'Boondall': 'BL', 'North Boondall': 'NB', 'Deagon': 'DG', 'Sandgate': 'SG', 'Shorncliffe': 'SC' };

  // ---- platform analysis: polygon, track-side runs (smoothed edge curve with inward normals and widths)
  const P = [], seen = new Set();
  for (const pl of S.platforms) {
    let p = pl.p.filter((q, i, a) => !i || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > 0.05); if (p.length > 3 && Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 0.05) p.pop();
    if (p.length < 3) continue; let A = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; A += p[i][0] * q[1] - q[0] * p[i][1]; } if (A < 0) p.reverse();
    let cx = 0, cz = 0, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of p) { cx += q[0]; cz += q[1]; x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); } cx /= p.length; cz /= p.length;
    const key = Math.round(cx) + ',' + Math.round(cz) + ',' + pl.ref; if (seen.has(key)) continue; seen.add(key);
    const name = stationOf(cx, cz); if (!name) continue;
    P.push({ pl, p, cx, cz, x0, x1, z0, z1, name, st: CODE[name], ref: String(pl.ref), top: pl.top, y: pl.y, under: pl.layer < 0, runs: [], occ: [] });
  }
  const platAt = (x, z) => { for (const q of P) if (x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1 && inPoly(q.p, x, z)) return q; return null; };
  for (const q of P) {
    const p = q.p, n = p.length, smp = [];
    for (let i = 0; i < n; i++) {
      const a = p[i], b = p[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < 0.01) continue; const tx = dx / L, tz = dz / L;
      let nx = -tz, nz = tx; const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; if (!inPoly(p, mx + nx * 0.5, mz + nz * 0.5)) { nx = -nx; nz = -nz; if (!inPoly(p, mx + nx * 0.5, mz + nz * 0.5)) continue; }
      const m = Math.max(1, Math.round(L)); for (let j = 0; j < m; j++) {
        const t = (j + 0.5) / m, x = a[0] + dx * t, z = a[1] + dz * t, d = nearRail(x, z, q.y, tmp);
        const track = d < 3.9 && Math.abs(tmp[1] * tx + tmp[2] * tz) > 0.85 && (tmp[3] - x) * nx + (tmp[4] - z) * nz < 0.3;
        smp.push({ x, z, nx, nz, track });
      }
    }
    const m = smp.length; let st = smp.findIndex(s => !s.track); if (st < 0) st = 0;
    let cur = null, runs = [];
    for (let k = 0; k <= m; k++) { const s = k < m ? smp[(st + k) % m] : null; if (s && s.track) (cur || (cur = [])).push(s); else if (cur) { runs.push(cur); cur = null; } }
    for (let k = 0; k < runs.length - 1;) { const a = runs[k], b = runs[k + 1]; if (Math.hypot(a[a.length - 1].x - b[0].x, a[a.length - 1].z - b[0].z) < 6) { runs.splice(k, 2, a.concat(b)); } else k++; }
    for (const r of runs) {
      if (r.length < 10) continue;
      const W = 3, N = r.length, pts = r.map((s, i) => { let x = 0, z = 0, nx = 0, nz = 0, c = 0; for (let k = Math.max(0, i - W); k <= Math.min(N - 1, i + W); k++) { x += r[k].x; z += r[k].z; nx += r[k].nx; nz += r[k].nz; c++; } const l = Math.hypot(nx, nz) || 1; return { x: x / c, z: z / c, nx: nx / l, nz: nz / l, w: 0 }; });
      // resample every 1 m along the smoothed polyline
      const out = [pts[0]]; let acc = 0;
      for (let i = 1; i < N; i++) { const d = Math.hypot(pts[i].x - out[out.length - 1].x, pts[i].z - out[out.length - 1].z); if (d >= 1) out.push(pts[i]); }
      if (out.length < 10) continue;
      for (const s of out) { let w = 0.2; while (w < 14 && inPoly(p, s.x + s.nx * w, s.z + s.nz * w)) w += 0.25; s.w = w - 0.2; }
      let L = 0; out[0].s = 0; for (let i = 1; i < out.length; i++) { L += Math.hypot(out[i].x - out[i - 1].x, out[i].z - out[i - 1].z); out[i].s = L; }
      q.runs.push({ pts: out, L });
    }
    q.runs.sort((a, b) => b.L - a.L); q.main = q.runs[0] || null;
    if (q.main) { const w = q.main.pts.map(s => s.w).sort((a, b) => a - b); q.w = w[w.length >> 1]; }
  }
  counts.platforms = P.length;
  const dbg = APP.stationsDebug = { P, platAt, nearRail };

  // ---------------------------------------------------------------- textures
  const rr = rng(77), TILE_W = 2.28, TILE_H = 2.4;
  const [rtex, rnorm] = (() => {          // corrugated iron: 3 sheets across, 10 ribs a sheet, end lap, screws, laps, streaks
    const [c, g] = cv(512, 512), [nc, ng] = cv(512, 512), im = g.createImageData(512, 512), nm = ng.createImageData(512, 512), SH = 512 / 3, RB = SH / 10;
    for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
      const ph = ((x % SH) / RB) * 6.2832, lap = (x % SH) < 7, endlap = y < 20, k = 0.55;
      let b = 0.8 + 0.14 * Math.cos(ph - 0.6), nx = -k * Math.sin(ph) * 0.9, ny = 0;
      if (lap) { b *= 0.78; nx += 0.5; } else if ((x % SH) > SH - 7) { b *= 1.07; nx -= 0.4; }
      if (endlap) { b *= 0.82 + 0.18 * (y / 20); ny = (1 - y / 20) * -0.5; } else if (y < 28) b *= 0.9 + 0.1 * ((y - 20) / 8);
      const n = 1 / Math.hypot(nx, ny, 1), o = (y * 512 + x) * 4, v = clamp(b * 255, 0, 255);
      im.data[o] = im.data[o + 1] = im.data[o + 2] = v; im.data[o + 3] = 255; nm.data[o] = (nx * n * 0.5 + 0.5) * 255; nm.data[o + 1] = (ny * n * 0.5 + 0.5) * 255; nm.data[o + 2] = n * 0.5 * 255 + 127; nm.data[o + 3] = 255;
    }
    g.putImageData(im, 0, 0); ng.putImageData(nm, 0, 0);
    for (let sh = 0; sh < 3; sh++) for (const rb of [1.5, 4.5, 7.5]) for (const y of [34, 480]) { const x = sh * SH + rb * RB + RB * 0.5; g.fillStyle = 'rgba(30,30,30,.65)'; g.beginPath(); g.arc(x, y, 3.2, 0, 6.3); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(x - 1, y - 1, 1.2, 0, 6.3); g.fill(); }
    for (let i = 0; i < 46; i++) {       // dirt and rust streaks running down the ribs
      const x = rr() * 512, w = 2 + rr() * 9, y0 = rr() * 300, h = 80 + rr() * 260, rust = rr() < 0.3, gr = g.createLinearGradient(0, y0, 0, y0 + h);
      gr.addColorStop(0, rust ? 'rgba(110,60,30,.0)' : 'rgba(40,40,36,0)'); gr.addColorStop(0.15, rust ? 'rgba(110,60,30,.20)' : 'rgba(40,40,36,.14)'); gr.addColorStop(1, 'rgba(40,40,36,0)'); g.fillStyle = gr; g.fillRect(x, y0, w, h);
    }
    for (let i = 0; i < 24; i++) { const x = rr() * 512, y = rr() * 512, r = 4 + rr() * 16, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(95,60,35,.18)'); gr.addColorStop(1, 'rgba(95,60,35,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    return [ctex(c, true, true), ctex(nc, false, true)];
  })();
  const ptex = (() => {            // platform surface: concrete pavers, joints, stains, gum, oil
    const S2 = 1024, [c, g] = cv(S2, S2); g.fillStyle = '#8f8b84'; g.fillRect(0, 0, S2, S2); const PV = 128;
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const v = 150 + ((rr() * 26) | 0) - 8; g.fillStyle = `rgb(${v + 4},${v},${v - 8})`; g.fillRect(i * PV, j * PV, PV, PV); }
    for (let i = 0; i < 14000; i++) { const v = rr() < 0.5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${0.03 + rr() * 0.05})`; g.fillRect(rr() * S2, rr() * S2, 1 + rr() * 2, 1 + rr() * 2); }
    g.fillStyle = 'rgba(40,40,40,.55)'; for (let i = 0; i <= 8; i++) { g.fillRect(i * PV - 1, 0, 3, S2); g.fillRect(0, i * PV - 1, S2, 3); }
    g.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i < 8; i++) { g.fillRect(i * PV + 2, 0, 1, S2); g.fillRect(0, i * PV + 2, S2, 1); }
    for (let i = 0; i < 30; i++) { const x = 30 + rr() * 960, y = 30 + rr() * 960, r = 20 + rr() * 70, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(30,30,28,${0.1 + rr() * 0.12})`); gr.addColorStop(1, 'rgba(30,30,28,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    for (let i = 0; i < 7; i++) { const x = 40 + rr() * 940, y = 40 + rr() * 940, r = 8 + rr() * 14, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(20,16,10,.5)'); gr.addColorStop(1, 'rgba(20,16,10,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    for (let i = 0; i < 220; i++) { g.fillStyle = `rgba(${rr() < 0.5 ? '70,66,62' : '205,200,190'},.55)`; g.beginPath(); g.arc(rr() * S2, rr() * S2, 1.5 + rr() * 2.5, 0, 6.3); g.fill(); }
    g.fillStyle = 'rgba(70,68,66,.55)'; g.fillRect(PV * 5 + 6, PV * 2 + 6, PV * 1 - 12, PV * 2 - 12); for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${rr() < 0.5 ? 255 : 0},${rr() < 0.5 ? 255 : 0},0,.05)`; g.fillRect(PV * 5 + 6 + rr() * (PV - 12), PV * 2 + 6 + rr() * (PV * 2 - 12), 2, 2); }
    g.fillStyle = '#948f87'; g.fillRect(PV * 0 + 20, PV * 0 + 20, 88, 88);       // a clean patch for the side walls
    return ctex(c, true, true);
  })();
  const ttex = (() => {          // coping with white line, then yellow tactile domes: v 0..0.33 coping, 0.33..1 tactile; u = 0.9 m
    const [c, g] = cv(256, 256); g.fillStyle = '#aeada6'; g.fillRect(0, 171, 256, 85);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rr() < 0.5 ? 255 : 30},${rr() < 0.5 ? 255 : 30},${rr() < 0.5 ? 255 : 30},.07)`; g.fillRect(rr() * 256, 171 + rr() * 85, 2, 2); }
    g.fillStyle = '#e9e9e4'; g.fillRect(0, 215, 256, 12); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(0, 171, 256, 2);
    g.fillStyle = '#efc21b'; g.fillRect(0, 0, 256, 171);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 12; x++) { const cx = x * 21.33 + 10.7, cy = y * 21.3 + 10.7, gr = g.createRadialGradient(cx - 2.5, cy - 2.5, 1, cx, cy, 8); gr.addColorStop(0, '#fff2a0'); gr.addColorStop(0.55, '#f2c516'); gr.addColorStop(1, '#a87c00'); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, 8, 0, 6.3); g.fill(); }
    return ctex(c, true, true);
  })();
  const roofMat = [0xa8403a, 0xdadddf].map(col => new THREE.MeshStandardMaterial({ map: rtex, normalMap: rnorm, normalScale: new THREE.Vector2(0.6, 0.6), color: col, roughness: 0.55, metalness: 0.25, side: THREE.DoubleSide })); roofMat.forEach(m => lampLit(m, 0.16));
  const furnMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.15 }); lampLit(furnMat, 0.3);
  const tactMat = new THREE.MeshStandardMaterial({ map: ttex, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); lampLit(tactMat, 0.3); ttex.anisotropy = 16; ptex.anisotropy = 16;

  // ---- sign atlas, painted once; cells are cached by key
  const AW = 2048, AH = 16384, fine = pick(1, 0.6, 0.4), [ac, ag] = cv(Math.round(AW * fine), Math.round(AH * fine)); ag.scale(ac.width / AW, ac.height / AH); ag.fillStyle = '#ffffff'; ag.fillRect(0, 0, AW, AH);
  let ax0 = 0, ay0 = 0, arow = 0; const cells = new Map();
  const cell = (key, w, h, paint) => {
    if (cells.has(key)) return cells.get(key); if (ax0 + w > AW) { ax0 = 0; ay0 += arow; arow = 0; } if (ay0 + h > AH) { console.warn('stations: atlas full', key); return [0, 0, 0.01, 0.01]; }
    ag.save(); ag.translate(ax0, ay0); ag.beginPath(); ag.rect(0, 0, w, h); ag.clip(); paint(ag, w, h); ag.restore();
    const uv = [(ax0 + 1.5) / AW, 1 - (ay0 + h - 1.5) / AH, (ax0 + w - 1.5) / AW, 1 - (ay0 + 1.5) / AH]; ax0 += w + 2; arow = Math.max(arow, h + 2); cells.set(key, uv); cells.used = ay0 + arow; return uv;
  };
  const text = (g, t, x, y, size, col, font = 'Arial', weight = 'bold', align = 'center', maxW = 0) => { let s = size; g.font = `${weight} ${s}px ${font}`; if (maxW) while (g.measureText(t).width > maxW && s > 8) { s -= 1; g.font = `${weight} ${s}px ${font}`; } g.fillStyle = col; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, x, y); };
  const rrect = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const arrow = (g, x, y, s, dir, col) => { g.fillStyle = col; g.beginPath(); if (dir > 0) { g.moveTo(x - s, y - s * 0.28); g.lineTo(x, y - s * 0.28); g.lineTo(x, y - s * 0.7); g.lineTo(x + s, y); g.lineTo(x, y + s * 0.7); g.lineTo(x, y + s * 0.28); g.lineTo(x - s, y + s * 0.28); } else { g.moveTo(x + s, y - s * 0.28); g.lineTo(x, y - s * 0.28); g.lineTo(x, y - s * 0.7); g.lineTo(x - s, y); g.lineTo(x, y + s * 0.7); g.lineTo(x, y + s * 0.28); g.lineTo(x + s, y + s * 0.28); } g.closePath(); g.fill(); };
  const BLUE = '#0e3b7a', ORANGE = '#e8641b';
  const nameCell = n => cell('name:' + n, 512, 96, (g, w, h) => { g.fillStyle = ORANGE; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(0, h - 6, w, 3); text(g, n, w / 2, h / 2 - 2, 54, '#fff', 'Arial', 'italic bold', 'center', 470); });
  const numCell = n => cell('num:' + n, 128, 128, (g, w, h) => { g.fillStyle = BLUE; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(5, 5, w - 10, h - 10); text(g, 'PLATFORM', w / 2, 20, 16, '#fff'); text(g, String(n), w / 2, 76, n > 9 ? 70 : 88, '#fff'); });
  const dirCell = (t, dir) => cell('dir:' + t + dir, 256, 64, (g, w, h) => { g.fillStyle = BLUE; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(3, 3, w - 6, h - 6); const ax = dir > 0 ? w - 36 : 36; arrow(g, ax, h / 2, 20, dir, '#fff'); text(g, t, dir > 0 ? w / 2 - 22 : w / 2 + 22, h / 2, 28, '#fff', 'Arial', 'bold', 'center', 170); });
  const sgn = (key, w, h, bg, fg, lines, border) => cell(key, w, h, (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); if (border) { g.strokeStyle = border; g.lineWidth = 3; g.strokeRect(4, 4, W - 8, H - 8); } const n = lines.length; lines.forEach((l, i) => text(g, l[0], W / 2, H * (i + 0.5) / n, l[1], l[2] || fg, 'Arial', 'bold', 'center', W - 16)); });
  const UVc = {
    gap: sgn('gap', 384, 64, '#f2c200', '#111', [['BEHIND THE LINE IS FINE', 29]]), yline: sgn('yline', 320, 96, '#f2c200', '#111', [['STAND BEHIND', 30], ['THE YELLOW LINE', 30]]),
    noent: sgn('noent', 256, 128, '#c62828', '#fff', [['NO ENTRY', 40], ['PAST THIS POINT', 26]], '#fff'), help: cell('help', 128, 128, (g, w, h) => { g.fillStyle = '#0a7d3b'; g.fillRect(0, 0, w, h); text(g, 'HELP', w / 2, 30, 34, '#fff'); text(g, '?', w / 2, 82, 70, '#fff'); }),
    out: [dirCell('WAY OUT', 1), dirCell('WAY OUT', -1)], lift: sgn('lift', 128, 128, BLUE, '#fff', [['LIFT', 40], ['to street', 22]], '#fff'),
    tt: cell('tt', 256, 320, (g, w, h) => { g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, w, h); g.fillStyle = BLUE; g.fillRect(0, 0, w, 44); text(g, 'TIMETABLE', w / 2, 23, 28, '#fff'); for (let i = 0; i < 17; i++) { g.fillStyle = i % 2 ? '#d9d6cb' : '#e8e5da'; g.fillRect(10, 54 + i * 15.5, w - 20, 14); for (let k = 0; k < 6; k++) { g.fillStyle = '#555'; g.fillRect(16 + k * 38, 58 + i * 15.5, 18 + (i * k) % 12, 5); } } text(g, 'Trains run every 6 to 12 minutes.', w / 2, h - 14, 13, '#222', 'Arial', 'normal', 'center', w - 20); }),
    ticket: cell('ticket', 128, 160, (g, w, h) => { g.fillStyle = '#0d2748'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8641b'; g.fillRect(0, 0, w, 24); text(g, 'TICKETS', w / 2, 13, 17, '#fff'); for (let i = 0; i < 4; i++) { g.fillStyle = '#1e5aa8'; rrect(g, 10, 34 + i * 29, w - 20, 24, 4); g.fill(); text(g, ['Single', 'Return', 'Day pass', 'Top up card'][i], w / 2, 46 + i * 29, 15, '#fff', 'Arial', 'bold', 'center', w - 30); } text(g, 'Touch to start', w / 2, h - 10, 12, '#9fd0ff', 'Arial', 'normal'); }),
    reader: cell('reader', 96, 96, (g, w, h) => { g.fillStyle = '#12356b'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); for (let i = 1; i < 4; i++) g.arc(w / 2, h * 0.7, i * 14, -2.4, -0.74); g.stroke(); text(g, 'TOUCH', w / 2, 14, 15, '#fff'); text(g, 'CARD HERE', w / 2, h - 10, 13, '#fff'); }),
    fire: cell('fire', 128, 64, (g, w, h) => { g.fillStyle = '#b3211b'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(0, 0, w, 6); text(g, 'FIRE HOSE', w / 2, 30, 20, '#fff'); text(g, 'REEL', w / 2, 50, 16, '#fff'); }),
    vend: cell('vend', 160, 256, (g, w, h) => { g.fillStyle = '#1b6fb5'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(8, 8, w - 16, 34); text(g, 'COLD DRINKS', w / 2, 26, 19, '#1b6fb5'); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { g.fillStyle = ['#e8641b', '#2f9e4f', '#f2c200', '#c62828'][(r + c) % 4]; g.fillRect(14 + c * 34, 52 + r * 38, 24, 32); } g.fillStyle = '#10151d'; g.fillRect(14, h - 44, w - 28, 30); text(g, 'Coins and cards', w / 2, h - 29, 14, '#fff', 'Arial', 'normal'); }),
    clock: cell('clock', 256, 256, (g, w, h) => { g.fillStyle = '#f6f6f2'; g.beginPath(); g.arc(128, 128, 126, 0, 6.3); g.fill(); g.strokeStyle = '#1a1a1a'; g.lineWidth = 6; g.stroke(); for (let i = 0; i < 60; i++) { const a = i / 60 * 6.2832, r0 = i % 5 ? 112 : 100; g.lineWidth = i % 5 ? 2 : 5; g.beginPath(); g.moveTo(128 + Math.sin(a) * r0, 128 - Math.cos(a) * r0); g.lineTo(128 + Math.sin(a) * 118, 128 - Math.cos(a) * 118); g.stroke(); } for (let i = 1; i <= 12; i++) { const a = i / 12 * 6.2832; text(g, String(i), 128 + Math.sin(a) * 82, 128 - Math.cos(a) * 82, 26, '#111'); } }),
    qlock: cell('qlock', 256, 256, (g, w, h) => { g.fillStyle = '#111'; g.fillRect(0, 0, w, h); }),
  };
  const ALBUM = ["It's Alright I Guess", 'The new album by\nGraeme Stoddart', '#c8472b', '#fff6e0', '#f5c542', 'record', 'Out now'];
  const CUP = ['In a Cup', 'The new album by\nUncle Albert', '#1f5c57', '#fff6e0', '#f0b445', 'teacup', 'Out now'];
  const adSpecs = [
    ALBUM, CUP,
    ['Bickering Goat Studios', 'Cartoons made by goats.\nThe goats argue about every frame.', '#7a3fa0', '#fff', '#f2c200', 'goat', 'Studio tours on Saturdays'],
    ["Gus's Pies", 'Hot pies since 1974.\nMince, cheese, or mince and cheese.', '#b8571f', '#fff', '#ffd54a', 'pie', 'Open from 6 am'],
    ['Tidy Tooth Dental', 'Open on Saturdays.\nPlease bring your own toothbrush.', '#1b8ea6', '#fff', '#ffffff', 'tooth', 'Walk-ins welcome'],
    ['Brolly Repairs', 'We fix umbrellas.\nIf we cannot fix it, we say so.', '#223a5e', '#fff', '#f2c200', 'umb', 'Shop 4, Albert Lane'],
    ['Soggy Biscuit Cafe', 'Good coffee and toast.\nBiscuits dunked on request.', '#6b4226', '#fff', '#f1d9a8', 'cup', 'Breakfast all day'],
    ["Mango Mike's", 'Fresh mangoes from November to February.\nMike has plenty.', '#e8a21b', '#1a1a1a', '#2f7d32', 'mango', 'Stall at the markets'],
    ['Lost Sock Laundromat', 'Wash. Dry. Find your sock.\nOpen late.', '#2f6f9e', '#fff', '#ffffff', 'sock', 'Self service'],
    ['Wobbly Table Repairs', 'We level your wobbly table.\nTwenty dollars a table.', '#3d7a4a', '#fff', '#f4e2b8', 'table', 'Call or drop in'],
    ['Pelican Parking', 'Early bird parking, nine dollars.\nWe watch your car.', '#18457a', '#fff', '#ffffff', 'car', 'Two minutes from the station'],
    ['Crumb and Co Bakery', 'Sourdough baked fresh at 6 am.\nGet there before the pigeons.', '#c4883a', '#1a1a1a', '#fff3d6', 'bread', 'Every day'],
    ["Dr Fenwick's Lollies", 'Cough lollies since 1951.\nTastes better than the cough.', '#a3213a', '#fff', '#fff', 'lolly', 'From your chemist'],
    ['Sunny Side Real Estate', 'Own a home.\nOr a very nice shed.', '#e2b81d', '#1a1a1a', '#1a1a1a', 'house', 'Open homes Saturday'],
    ['Riverbend Community Choir', 'Sing with us on Tuesdays.\nNo experience needed. Earplugs optional.', '#6e2a5c', '#fff', '#f2c200', 'note', 'Church hall, 7 pm'],
  ];
  const glyph = (g, kind, cx, cy, s, c) => {
    g.fillStyle = c; g.strokeStyle = c; g.lineWidth = s * 0.07; g.lineCap = 'round';
    if (kind === 'record') { g.fillStyle='#101014';g.beginPath();g.arc(cx,cy,s*0.5,0,6.3);g.fill();g.lineWidth=1.2;g.strokeStyle='rgba(255,255,255,.22)';for(let i=0;i<7;i++){g.beginPath();g.arc(cx,cy,s*(0.23+i*0.037),0,6.3);g.stroke();}g.fillStyle='rgba(255,255,255,.16)';for(const a of [0.5,3.64]){g.beginPath();g.moveTo(cx,cy);g.arc(cx,cy,s*0.48,a,a+0.5);g.fill();}g.fillStyle=c;g.beginPath();g.arc(cx,cy,s*0.18,0,6.3);g.fill();g.fillStyle='#101014';g.beginPath();g.arc(cx,cy,s*0.03,0,6.3);g.fill(); }
    else if (kind === 'teacup') { g.save();g.translate(cx,cy);g.scale(s/100,s/100);g.lineCap='round';g.strokeStyle='rgba(255,255,255,.75)';g.lineWidth=4;for(const x of [-16,0,16]){g.beginPath();g.moveTo(x,-34);g.bezierCurveTo(x-9,-44,x+9,-50,x,-62);g.stroke();}g.fillStyle='#e9dfcb';g.beginPath();g.ellipse(0,42,50,9,0,0,7);g.fill();g.strokeStyle='#f8f1e2';g.lineWidth=9;g.beginPath();g.arc(38,0,16,-1.5,1.7);g.stroke();g.fillStyle='#f8f1e2';g.beginPath();g.moveTo(-38,-24);g.bezierCurveTo(-36,22,-24,40,0,40);g.bezierCurveTo(24,40,36,22,38,-24);g.fill();g.fillStyle='#101014';g.beginPath();g.ellipse(0,-24,38,10,0,0,7);g.fill();g.strokeStyle='rgba(255,255,255,.3)';g.lineWidth=1;for(const k of [.85,.7,.55]){g.beginPath();g.ellipse(0,-24,38*k,10*k,0,0,7);g.stroke();}g.fillStyle='#e8a13a';g.beginPath();g.ellipse(0,-24,14,3.8,0,0,7);g.fill();g.restore(); }
    else if (kind === 'goat') { g.beginPath(); g.ellipse(cx, cy + s * 0.1, s * 0.34, s * 0.4, 0, 0, 6.3); g.fill(); g.lineWidth = s * 0.09; g.beginPath(); g.arc(cx - s * 0.42, cy - s * 0.2, s * 0.3, 0.2, 2.4); g.stroke(); g.beginPath(); g.arc(cx + s * 0.42, cy - s * 0.2, s * 0.3, 0.74, 2.95, true); g.stroke(); g.fillStyle = '#222'; g.beginPath(); g.arc(cx - s * 0.14, cy, s * 0.05, 0, 6.3); g.arc(cx + s * 0.14, cy, s * 0.05, 0, 6.3); g.fill(); g.fillRect(cx - s * 0.04, cy + s * 0.3, s * 0.08, s * 0.1); }
    else if (kind === 'pie') { g.beginPath(); g.ellipse(cx, cy, s * 0.46, s * 0.32, 0, 0, 6.3); g.fill(); g.strokeStyle = '#8a4a14'; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(cx + i * s * 0.14, cy - s * 0.2); g.lineTo(cx + i * s * 0.1, cy + s * 0.2); g.stroke(); } }
    else if (kind === 'tooth') { g.beginPath(); g.moveTo(cx - s * 0.3, cy - s * 0.3); g.quadraticCurveTo(cx, cy - s * 0.5, cx + s * 0.3, cy - s * 0.3); g.lineTo(cx + s * 0.22, cy + s * 0.1); g.lineTo(cx + s * 0.14, cy + s * 0.45); g.lineTo(cx, cy + s * 0.15); g.lineTo(cx - s * 0.14, cy + s * 0.45); g.lineTo(cx - s * 0.22, cy + s * 0.1); g.closePath(); g.fill(); }
    else if (kind === 'umb') { g.beginPath(); g.arc(cx, cy, s * 0.45, Math.PI, 0); g.fill(); g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, cy + s * 0.45); g.arc(cx - s * 0.06, cy + s * 0.45, s * 0.06, 0, Math.PI); g.stroke(); }
    else if (kind === 'cup') { g.beginPath(); g.moveTo(cx - s * 0.3, cy - s * 0.2); g.lineTo(cx + s * 0.3, cy - s * 0.2); g.lineTo(cx + s * 0.2, cy + s * 0.3); g.lineTo(cx - s * 0.2, cy + s * 0.3); g.closePath(); g.fill(); g.beginPath(); g.arc(cx + s * 0.34, cy, s * 0.12, -1.5, 1.5); g.stroke(); }
    else if (kind === 'mango') { g.beginPath(); g.ellipse(cx, cy, s * 0.36, s * 0.26, -0.5, 0, 6.3); g.fill(); g.fillStyle = '#2f7d32'; g.beginPath(); g.ellipse(cx + s * 0.18, cy - s * 0.3, s * 0.18, s * 0.07, -0.6, 0, 6.3); g.fill(); }
    else if (kind === 'sock') { g.beginPath(); g.moveTo(cx - s * 0.18, cy - s * 0.42); g.lineTo(cx + s * 0.16, cy - s * 0.42); g.lineTo(cx + s * 0.16, cy + s * 0.08); g.lineTo(cx + s * 0.44, cy + s * 0.22); g.lineTo(cx + s * 0.36, cy + s * 0.42); g.lineTo(cx - s * 0.18, cy + s * 0.34); g.closePath(); g.fill(); }
    else if (kind === 'table') { g.fillRect(cx - s * 0.42, cy - s * 0.12, s * 0.84, s * 0.1); g.beginPath(); g.moveTo(cx - s * 0.34, cy - s * 0.02); g.lineTo(cx - s * 0.4, cy + s * 0.4); g.moveTo(cx + s * 0.34, cy - s * 0.02); g.lineTo(cx + s * 0.3, cy + s * 0.4); g.stroke(); }
    else if (kind === 'car') { g.beginPath(); g.moveTo(cx - s * 0.46, cy + s * 0.1); g.lineTo(cx - s * 0.4, cy - s * 0.06); g.lineTo(cx - s * 0.2, cy - s * 0.3); g.lineTo(cx + s * 0.2, cy - s * 0.3); g.lineTo(cx + s * 0.4, cy - s * 0.06); g.lineTo(cx + s * 0.46, cy + s * 0.1); g.closePath(); g.fill(); g.fillStyle = '#111'; for (const k of [-1, 1]) { g.beginPath(); g.arc(cx + k * s * 0.26, cy + s * 0.12, s * 0.1, 0, 6.3); g.fill(); } }
    else if (kind === 'bread') { g.beginPath(); g.ellipse(cx, cy, s * 0.46, s * 0.26, 0, 0, 6.3); g.fill(); g.strokeStyle = '#a86a22'; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(cx + i * s * 0.2 - s * 0.05, cy - s * 0.16); g.lineTo(cx + i * s * 0.2 + s * 0.05, cy + s * 0.16); g.stroke(); } }
    else if (kind === 'lolly') { g.beginPath(); g.arc(cx, cy - s * 0.1, s * 0.3, 0, 6.3); g.fill(); g.strokeStyle = '#a3213a'; g.beginPath(); g.arc(cx, cy - s * 0.1, s * 0.16, 0, 5); g.stroke(); g.strokeStyle = c; g.beginPath(); g.moveTo(cx, cy + s * 0.2); g.lineTo(cx, cy + s * 0.5); g.stroke(); }
    else if (kind === 'house') { g.beginPath(); g.moveTo(cx - s * 0.42, cy + s * 0.05); g.lineTo(cx, cy - s * 0.4); g.lineTo(cx + s * 0.42, cy + s * 0.05); g.lineTo(cx + s * 0.3, cy + s * 0.05); g.lineTo(cx + s * 0.3, cy + s * 0.4); g.lineTo(cx - s * 0.3, cy + s * 0.4); g.lineTo(cx - s * 0.3, cy + s * 0.05); g.closePath(); g.fill(); }
    else { g.beginPath(); g.ellipse(cx - s * 0.15, cy + s * 0.28, s * 0.13, s * 0.1, -0.4, 0, 6.3); g.fill(); g.beginPath(); g.moveTo(cx - s * 0.04, cy + s * 0.25); g.lineTo(cx - s * 0.04, cy - s * 0.4); g.lineTo(cx + s * 0.3, cy - s * 0.3); g.stroke(); }
  };
  const wrapT = (g, t, x, y, maxW, lh, size, col) => { g.font = `${size}px Arial`; g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const para of t.split('\n')) { let line = ''; for (const w of para.split(' ')) { const tt = line ? line + ' ' + w : w; if (g.measureText(tt).width > maxW && line) { g.fillText(line, x, y); y += lh; line = w; } else line = tt; } g.fillText(line, x, y); y += lh; } };
  const adUV = adSpecs.map((a, i) => cell('ad' + i, 256, 384, (g, w, h) => {
    g.fillStyle = a[2]; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, h * 0.62, w, h * 0.38); g.strokeStyle = a[4]; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 16);
    if (a === ALBUM || a === CUP) { text(g, a === CUP ? 'Uncle Albert' : 'Graeme Stoddart', w / 2, 34, 27, a[3], 'Georgia', 'bold', 'center', w - 30); glyph(g, a[5], w / 2, a === CUP ? 146 : 132, a === CUP ? 136 : 158, a[4]); text(g, 'New album', w / 2, 236, 20, a[4], 'Arial', 'bold'); text(g, a[0], w / 2, 268, 34, a[3], 'Georgia', 'bold', 'center', w - 30); g.fillStyle = a[4]; g.fillRect(8, h - 66, w - 16, 58); text(g, 'OUT NOW', w / 2, h - 36, 34, '#1a1410'); return; }
    glyph(g, a[5], w / 2, 118, 120, a[4]); text(g, a[0], w / 2, 226, 29, a[3], 'Georgia', 'bold', 'center', w - 30);
    g.fillStyle = a[4]; g.fillRect(w / 2 - 36, 244, 72, 3); wrapT(g, a[1], w / 2, 272, w - 36, 19, 15, a[3]); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(8, h - 52, w - 16, 44); text(g, a[6], w / 2, h - 30, 16, '#fff', 'Arial', 'bold', 'center', w - 30);
  }));
  const bbUV = [0, 1, 2, 3, 6, 13].map((k, i) => { const a = adSpecs[k], line = ['New album by Graeme Stoddart', 'New album by Uncle Albert', 'Now showing: The Great Hay Dispute', 'Four pies for ten dollars', 'Fresh this week. Ask for Mike', 'Find the right home, or the right shed'][i]; return cell('bb' + i, 640, 224, (g, w, h) => { g.fillStyle = a[2]; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, h * 0.7, w, h * 0.3); glyph(g, a[5], 100, h / 2 - 8, 150, a[4]); text(g, a[0], 390, 70, 56, a[3], 'Georgia', 'bold', 'center', 440); text(g, line, 390, 134, 30, a[3], 'Arial', 'normal', 'center', 440); g.fillStyle = a[4]; g.fillRect(190, 98, 400, 3); text(g, a[6], w / 2, h - 22, 22, a[3], 'Arial', 'bold', 'center', w - 40); }); });
  const lineMap = n => cell('map:' + n, 512, 160, (g, w, h) => {
    g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, w, h); g.fillStyle = BLUE; g.fillRect(0, 0, w, 32); text(g, 'STATIONS ON THIS LINE', w / 2, 17, 20, '#fff');
    const DB = ['Bowen Hills', 'Albion', 'Wooloowin', 'Eagle Junction', 'Clayfield', 'Hendra', 'Ascot', 'Doomben'], AP = ['Wooloowin', 'Eagle Junction', 'International Airport', 'Domestic Airport'], SH = ['Toombul', 'Nundah', 'Northgate', 'Bindha', 'Banyo', 'Nudgee', 'Boondall', 'North Boondall', 'Deagon', 'Sandgate', 'Shorncliffe'], CB = ['Northgate', 'Virginia', 'Sunshine', 'Geebung', 'Zillmere', 'Carseldine', 'Bald Hills', 'Strathpine', 'Bray Park', 'Lawnton', 'Petrie'], KR = ['Petrie', 'Kallangur', 'Murrumba Downs', 'Mango Hill', 'Mango Hill East', 'Rothwell', 'Kippa-Ring'], WE = ['Indooroopilly', 'Taringa', 'Toowong', 'Auchenflower', 'Milton', 'Roma Street', 'Central', 'Fortitude Valley', 'Bowen Hills'], names = WE.indexOf(n) >= 0 && WE.indexOf(n) < 3 ? WE : DB.indexOf(n) > 0 ? DB : AP.indexOf(n) > 1 ? AP : CB.indexOf(n) > 0 ? CB : KR.indexOf(n) > 0 ? KR : SH.includes(n) ? SH : ['South Bank', 'South Brisbane', 'Roma Street', 'Central', 'Fortitude Valley', 'Bowen Hills', 'Exhibition'], E = names.length - 1, sx = i => 44 + i * ((w - 88) / E);
    g.strokeStyle = ORANGE; g.lineWidth = 8; g.beginPath(); g.moveTo(sx(0), 86); g.lineTo(sx(E), 86); g.stroke();
    names.forEach((s, i) => { const here = s === n; g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 4; g.beginPath(); g.arc(sx(i), 86, here ? 11 : 7, 0, 6.3); g.fill(); g.stroke(); text(g, s, sx(i), i % 2 ? 118 : 56, 14, here ? '#c0392b' : '#111', 'Arial', here ? 'bold' : 'normal', 'center', i % E ? Math.min(122, 2 * (w - 88) / E - 6) : 84); });
    text(g, n === 'Wilston' ? 'Wilston is not in the timetable' : 'You are at ' + n, w / 2, h - 12, 16, '#111', 'Arial', 'bold');
  });
  const flagCell = (num, n) => cell('flag:' + num + n, 94, 134, (g, w, h) => { g.fillStyle = ORANGE; g.fillRect(0, 0, w, h); text(g, 'Platform', w / 2, 13, 15, '#fff'); text(g, String(num || ''), w / 2, 58, 70, '#fff'); g.fillStyle = '#2b2f34'; g.fillRect(0, h - 36, w, 36); const a = n.split(' '); a.length > 1 ? a.forEach((t, i) => text(g, t, w / 2, h - 26 + i * 16, 15, '#fff', 'Arial', 'bold', 'center', w - 6)) : text(g, n, w / 2, h - 18, 17, '#fff', 'Arial', 'bold', 'center', w - 6); });
  const noteCell = k => { const q = [['#f2c200', '#111', ['Behind', 'the line', 'is fine'], 'Wait behind the yellow line'], ['#b3211b', '#fff', ['No', 'smoking'], 'anywhere in the station'], ['#0e3b7a', '#fff', ['Cameras', 'operate', 'here'], 'day and night'], ['#0a7d3b', '#fff', ['Need', 'help?'], 'Ask staff or press Help']][k % 4]; return cell('note' + k % 4, 94, 134, (g, w, h) => { g.fillStyle = q[0]; g.fillRect(0, 0, w, h); g.strokeStyle = q[1]; g.lineWidth = 2; g.strokeRect(3, 3, w - 6, h - 6); q[2].forEach((t, i) => text(g, t, w / 2, 46 + (i - (q[2].length - 1) / 2) * 24, 21, q[1], 'Arial', 'bold', 'center', w - 12)); text(g, q[3], w / 2, h - 18, 11, q[1], 'Arial', 'normal', 'center', w - 10); }); };
  // the timetable poster of a station: where the trains go, from which platform, how often
  const ttOf = (st, n) => { const R = Object.values(sim.routes).filter(r => r.svc && r.stops.some(q => q.st === st)); if (!R.length) return UVc.tt; return cell('tt:' + st, 256, 320, (g, w, h) => {
    g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, w, h); g.fillStyle = BLUE; g.fillRect(0, 0, w, 44); text(g, n, w / 2, 16, 21, '#fff', 'Arial', 'bold', 'center', w - 16); text(g, 'Train timetable', w / 2, 35, 13, '#fff', 'Arial', 'normal'); text(g, 'Trains to', 8, 55, 11, '#555', 'Arial', 'bold', 'left'); text(g, 'Platform', 196, 55, 11, '#555', 'Arial', 'bold', 'right'); text(g, 'Every', w - 8, 55, 11, '#555', 'Arial', 'bold', 'right');
    let y = 64; const rows = R.reduce((a, r) => a + r.svc.dests.length, 0), rh = Math.min(19, 232 / rows); let k = 0; for (const r of R) { const p = r.stops.find(q => q.st === st).plat; for (const d of r.svc.dests) { if (k++ % 2) { g.fillStyle = '#e4e0d4'; g.fillRect(4, y, w - 8, rh); } text(g, d[0], 8, y + rh / 2, Math.min(13, rh - 2), '#111', 'Arial', 'bold', 'left', 150); text(g, String(p), 188, y + rh / 2, Math.min(13, rh - 2), '#111', 'Arial', 'bold', 'right'); text(g, Math.round(r.svc.headway * (r.loop ? 1 : r.svc.dests.length) / 60) + ' min', w - 8, y + rh / 2, Math.min(12, rh - 2), '#111', 'Arial', 'normal', 'right'); y += rh; } }
    text(g, 'See the screens for the next trains.', w / 2, h - 12, 12, '#222', 'Arial', 'normal', 'center', w - 20); }); };
  for (const n in CODE) ttOf(CODE[n], n); for (const n in CODE) lineMap(n);      // side by side on the sheet, so no room is wasted
  // ---------------------------------------------------------------- platform surface: paver texture, coping, white line and tactile strip along track edges only
  const pm = scene.getObjectByName('platforms');
  if (pm) {
    const g = pm.geometry, pos = g.attributes.position, nor = g.attributes.normal, col = g.attributes.color, uv = new Float32Array(pos.count * 2);
    if (!g.userData.col0) { g.userData.col0 = new Float32Array(pos.count * 3); for (let i = 0; i < pos.count; i++) g.userData.col0.set([col.getX(i), col.getY(i), col.getZ(i)], i * 3); }
    const c0 = g.userData.col0;
    for (let i = 0; i < pos.count; i++) {
      if (nor.getY(i) > 0.5) { uv[i * 2] = pos.getX(i) / 4; uv[i * 2 + 1] = pos.getZ(i) / 4; col.setXYZ(i, 1.25, 1.25, 1.25); }
      else { uv[i * 2] = 0.0625; uv[i * 2 + 1] = 0.9375; col.setXYZ(i, c0[i * 3] * 1.5, c0[i * 3 + 1] * 1.5, c0[i * 3 + 2] * 1.5); }
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); col.data.needsUpdate = true; pm.material.map = ptex; lampLit(pm.material, 0.3); pm.material.needsUpdate = true;
  }
  const tact = new Acc();
  for (const q of P) for (const r of q.runs) {
    if (r.L < 6) continue; const y = q.top + 0.014;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const a = r.pts[i], b = r.pts[i + 1], d1 = Math.min(0.9, a.w * 0.5, b.w * 0.5 || 0.9); if (d1 < 0.3) continue;
      tact.quad([a.x, y, a.z], [b.x, y, b.z], [b.x + b.nx * 0.9, y, b.z + b.nz * 0.9], [a.x + a.nx * 0.9, y, a.z + a.nz * 0.9], [a.s / 0.9, 0, b.s / 0.9, 1], null, UP);
    }
  }
  const tactMesh = new THREE.Mesh(tact.geo(), tactMat); tactMesh.receiveShadow = true; tactMesh.name = 'tactile'; root.add(tactMesh);

  // ---------------------------------------------------------------- roofs
  const lamps = [];                                             // [x, y, z, yaw] fluorescent battens
  const skin = [new Acc(), new Acc()], under = new Acc();
  const expand = (p, d) => { const n = p.length, out = []; for (let i = 0; i < n; i++) { const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n]; let e1x = b[1] - a[1], e1z = -(b[0] - a[0]), e2x = c[1] - b[1], e2z = -(c[0] - b[0]); const l1 = Math.hypot(e1x, e1z) || 1, l2 = Math.hypot(e2x, e2z) || 1; e1x /= l1; e1z /= l1; e2x /= l2; e2z /= l2; let mx = e1x + e2x, mz = e1z + e2z; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml; const k = d / Math.max(0.5, mx * e1x + mz * e1z); out.push([b[0] + mx * k, b[1] + mz * k]); } return out; };
  const polyArea = p => { let A = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; A += p[i][0] * q[1] - q[0] * p[i][1]; } return A; };
  const dseg = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1, t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / L2, 0, 1); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
  const dpoly = (p, x, z) => { if (inPoly(p, x, z)) return 0; let d = 1e9; for (let i = 0; i < p.length; i++) d = Math.min(d, dseg(x, z, p[i], p[(i + 1) % p.length])); return d; };
  const cenPlan = centralPlan(P), ejPlan = centralPlan(P, SITES.junction), LS = buildLineStations(P, Acc, (x, z, y) => nearRail(x, z, y)), noRoom = (x, z) => cenPlan.taken(x, z) || ejPlan.taken(x, z) || LS.taken(x, z);
  const openP = P.filter(q => !q.under && q.main);
  const ER = [];       // existing roof slabs over open-air platforms
  housesOf(S).forEach((b, bi) => {
    if (b.lm || !(b.c === 'roof' || b.c === 'shelter' || b.c === 'carport') || b.p.length < 3 || b.mh) return;
    let p = b.p.slice(); if (polyArea(p) < 0) p.reverse(); let cx = 0, cz = 0, base = 0; for (const q of p) { cx += q[0]; cz += q[1]; base += hAt(q[0], q[1]); } cx /= p.length; cz /= p.length; base /= p.length;
    let near = false; for (const q of openP) if (cx > q.x0 - 40 && cx < q.x1 + 40 && cz > q.z0 - 40 && cz < q.z1 + 40 && dpoly(q.p, cx, cz) < 30) { near = true; break; } if (!near) return;
    let near2 = null, nd = 1e9; for (const q of openP) { const d = dpoly(q.p, cx, cz); if (d < nd) { nd = d; near2 = q; } }
    need(S, 'buildings', b); ER.push({ p, yt: base + Math.max(2.6, b.h), grey: Math.hypot(cx + 800, cz - 1130) >= 330, cx, cz, bi, pl: near2 });
  });
  // The map's canopy slabs sit only about 2.4 m over the platform floor, so trains and people would touch them. Lift each slab (and its posts) to 3.9 m over the platform, still under the 5.3 m wire.
  // The building meshes come one per map square, so each is looked at in turn; a square that is built again later gets the same changes (squareFixer below).
  const isB = o => o.isMesh && (o.name === 'buildings-main' || o.name === 'buildings-over'), boxOf = bm => { const g = bm.geometry; if (!g.boundingBox) g.computeBoundingBox(); return g.boundingBox; };
  for (const e of ER) {
    let want = e.pl ? e.pl.y + 4.9 : e.yt; { const bb = [0, 1].map(k => [Math.min(...e.p.map(q => q[k])), Math.max(...e.p.map(q => q[k]))]); for (const r of S.rails) if (r.kind !== 'tunnel') for (const p of r.pts) if (p.x > bb[0][0] - 3 && p.x < bb[0][1] + 3 && p.z > bb[1][0] - 3 && p.z < bb[1][1] + 3 && Math.abs(p.y + 4.5 - want) < 2.5 && (inPoly(e.p, p.x, p.z) || dpoly(e.p, p.x, p.z) < 1.7)) want = Math.max(want, p.y + 4.9); } e.dy = Math.max(0, want - e.yt); e.yt0 = e.yt;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of e.p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); } e.bb = [x0 - 0.6, x1 + 0.6, z0 - 0.6, z1 + 0.6]; e.pe = expand(e.p, 0.35);
  }
  const lift = bm => {
    const dat = bm.geometry.attributes.position.data; if (!dat || !dat.array) return; const arr = dat.array, stv = dat.stride, cnt = dat.count, done = bm.geometry.userData.stRaised || (bm.geometry.userData.stRaised = {}), B = boxOf(bm);
    for (const e of ER) {
      if (e.dy < 0.05) continue; if (done[e.bi] !== undefined) { e.moved = true; continue; } const [x0, x1, z0, z1] = e.bb; if (x1 < B.min.x || x0 > B.max.x || z1 < B.min.z || z0 > B.max.z) continue;
      let moved = 0; for (let i = 0; i < cnt; i++) { const o = i * stv, x = arr[o], z = arr[o + 2], y = arr[o + 1]; if (x < x0 || x > x1 || z < z0 || z > z1 || y < e.yt0 - 0.45 || y > e.yt0 + 0.02 || !inPoly(e.pe, x, z)) continue; arr[o + 1] = y + e.dy; moved++; }
      if (moved) { done[e.bi] = e.dy; dat.needsUpdate = true; e.moved = true; }
    }
  };
  for (const bm of scene.children) if (isB(bm)) lift(bm);
  for (const e of ER) e.yt += e.moved ? e.dy : 0;
  const inRoof = (x, z, pad = 0) => { for (const e of ER) if (inPoly(e.p, x, z) || (pad && dpoly(e.p, x, z) < pad)) return e; return null; };
  // ---- Roma Street: reserve a straight stretch of platform for an escalator pair (built in escalators.js); the roof slab there gets a hole
  const LHZ = 11.3;
  for (const q of openP) if (q.name === 'Roma Street' && (q.w || 0) >= 5.4 && ['4', '6', '8', '10'].includes(q.ref)) {
    const r = q.main, n = r.pts.length, cand = []; for (let s0 = 8; s0 < n - 20; s0 += 2) cand.push(s0); const cover = s => { const p = r.pts[s + 5]; return inRoof(p.x + p.nx * 3.3, p.z + p.nz * 3.3, 1) ? 0.6 * n : 0; }; cand.sort((x, y) => Math.abs(x - 0.5 * n) + cover(x) - Math.abs(y - 0.5 * n) - cover(y));      // open-air part of the platform first
    for (const s0 of cand) {
      const a = r.pts[s0], b = r.pts[s0 + 13], L = Math.hypot(b.x - a.x, b.z - a.z); if (L < 12) continue; const ux = (b.x - a.x) / L, uz = (b.z - a.z) / L;
      if (a.nx * b.nx + a.nz * b.nz < 0.995 || Math.abs((r.pts[s0 + 6].x - a.x) * uz - (r.pts[s0 + 6].z - a.z) * ux) > 0.35) continue;
      let ok = true, e0 = undefined; for (let u = -5; u <= LHZ + 3 && ok; u += 1.5) for (const l of [1.6, 3.3, 5.0, 5.4]) {
        const x = a.x + ux * u + a.nx * l, z = a.z + uz * u + a.nz * l; if (!inPoly(q.p, x, z) || (sim && sim.onPlatform && !sim.onPlatform(x, z))) { ok = false; break; }
        if (u > -1.5 && u < LHZ + 1.5) { const e = inRoof(x, z); if (e0 === undefined) e0 = e; else if (e !== e0) { ok = false; break; } }
      }
      if (!ok) continue; const c = (u, l) => [a.x + ux * u + a.nx * l, a.z + uz * u + a.nz * l];
      q.esc = { s0, O: [a.x, a.z], U: [ux, uz], N: [a.nx, a.nz], LH: LHZ, roof: null }; break;
    }
  }
  const hole = bm => {       // remove the old slab top (and posts) where a hole is cut; the new skin replaces it
    const g = bm.geometry; if (!g.index || !g.index.array || !g.attributes.position.data?.array) return; const pa = g.attributes.position.data.array, ps = g.attributes.position.data.stride, ix = g.index.array, B = boxOf(bm); let hit = 0;
    for (const q of openP) if (q.esc && q.esc.roof) {
      const e = q.esc.roof, H = q.esc.hole; if (e.bb[1] < B.min.x || e.bb[0] > B.max.x || e.bb[3] < B.min.z || e.bb[2] > B.max.z) continue; const hx0 = Math.min(...H.map(p => p[0])) - 0.3, hx1 = Math.max(...H.map(p => p[0])) + 0.3, hz0 = Math.min(...H.map(p => p[1])) - 0.3, hz1 = Math.max(...H.map(p => p[1])) + 0.3, pe = expand(e.p, 0.35);
      for (let t = 0; t < ix.length; t += 3) {
        const i0 = ix[t], i1 = ix[t + 1], i2 = ix[t + 2]; if (i0 === i1) continue; let top = true, inH = true;
        for (const i of [i0, i1, i2]) { const o = i * ps, x = pa[o], y = pa[o + 1], z = pa[o + 2]; if (Math.abs(y - e.yt) > 0.03 || !inPoly(pe, x, z)) top = false; if (x < hx0 || x > hx1 || z < hz0 || z > hz1 || y > e.yt + 0.03 || y < e.yt - 8) inH = false; if (!top && !inH) break; }
        if (top || inH) { ix[t + 1] = i0; ix[t + 2] = i0; hit++; }
      }
    }
    if (hit) g.index.needsUpdate = true;
  };
  for (const bm of scene.children) if (isB(bm)) hole(bm);
  squareFixer(bm => { if (isB(bm)) { lift(bm); hole(bm); } });
  for (const e of ER) {
    const p = e.p, ep0 = expand(p, 0.12), holes = openP.filter(q => q.esc && q.esc.roof === e).map(q => q.esc.hole), ep = ep0.concat(...holes), tri = THREE.ShapeUtils.triangulateShape(ep0.map(q => new THREE.Vector2(q[0], q[1])), holes.map(h => h.map(q => new THREE.Vector2(q[0], q[1])))), A = skin[e.grey ? 1 : 0];
    let bl = 0, ax = 1, az = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > bl) { bl = L; ax = (b[0] - a[0]) / L; az = (b[1] - a[1]) / L; } }
    e.ax = ax; e.az = az; const y = e.yt + 0.05;
    for (const t of tri) { const o = A.p.length / 3; for (const k of [t[0], t[2], t[1]]) { const q = ep[k]; A.p.push(q[0], y, q[1]); A.n.push(0, 1, 0); A.c.push(1, 1, 1); A.u.push((q[0] * ax + q[1] * az) / TILE_W, (-q[0] * az + q[1] * ax) / TILE_H); } A.i.push(o, o + 1, o + 2); }
    const gcol = hex(0x9aa0a4);
    for (let i = 0; i < p.length; i++) { const a = ep0[i], b = ep0[(i + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 2) continue; under.bar([a[0], e.yt - 0.12, a[1]], [b[0], e.yt - 0.12, b[1]], 0.16, 0.11, gcol); }
    // rafters across and purlins along, only over the platform itself
    const bx = -az, bz = ax; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const q of p) { const u = q[0] * ax + q[1] * az, v = q[0] * bx + q[1] * bz; a0 = Math.min(a0, u); a1 = Math.max(a1, u); b0 = Math.min(b0, v); b1 = Math.max(b1, v); }
    const at = (u, v) => [u * ax + v * bx, u * az + v * bz], scol = hex(0x6f757a), pcol = hex(0x858b8f), cl = Math.min(e.yt - 0.36 - 0.2, e.yt - 0.5);
    const runs = (u0, v0, u1, v1) => { const L = Math.hypot(u1 - u0, v1 - v0), n = Math.max(2, Math.ceil(L / 0.5)); let st = -1; const out = []; for (let k = 0; k <= n; k++) { const t = k / n, [x, z] = at(u0 + (u1 - u0) * t, v0 + (v1 - v0) * t), ok = k < n + 1 && inPoly(p, x, z) && platAt(x, z) && nearRail(x, z, platAt(x, z).y) > 2.5; if (ok && st < 0) st = k; if ((!ok || k === n) && st >= 0) { const e1 = ok ? k : k - 1; if (e1 - st >= 3) out.push([st / n, e1 / n]); st = -1; } } return out; };
    for (let u = a0 + 2; u < a1 - 1; u += 4.5) for (const [t0, t1] of runs(u, b0, u, b1)) { const [x0, z0] = at(u, b0 + (b1 - b0) * t0), [x1, z1] = at(u, b0 + (b1 - b0) * t1); under.bar([x0, cl, z0], [x1, cl, z1], 0.1, 0.24, scol); }
    for (let v = b0 + 1; v < b1; v += 1.7) for (const [t0, t1] of runs(a0, v, a1, v)) { const [x0, z0] = at(a0 + (a1 - a0) * t0, v), [x1, z1] = at(a0 + (a1 - a0) * t1, v); under.bar([x0, e.yt - 0.4, z0], [x1, e.yt - 0.4, z1], 0.05, 0.08, pcol); if (((v - b0) / 1.7 | 0) % 3 === 1) for (let t = t0 + 0.04; t < t1; t += 6 / (a1 - a0)) { const [lx, lz] = at(a0 + (a1 - a0) * t, v + 0.85); const pl = platAt(lx, lz); if (pl && inPoly(p, lx, lz) && nearRail(lx, lz, pl.y) > 2.8) lamps.push([lx, e.yt - 0.5, lz, Math.atan2(-az, ax)]); } }
    // downpipes where the gutter corners fall on the platform
    for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 5) continue; for (const t of [0.1, 0.9]) { const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, pl = platAt(x, z); if (pl && nearRail(x, z, pl.y) > 3.0 && pl.w && e.yt - pl.top > 2.5) under.cyl(x, pl.top, z, 0.045, e.yt - 0.2 - pl.top, hex(0x8f9599), 6); } }
  }
  counts.roofs = ER.length;

  // ---- own canopies over the stretches of open-air platform the map data leaves bare
  const COV = { 'Roma Street': 0.62, 'Bowen Hills': 0.5, 'Exhibition': 0.75, 'Wilston': 0.35 };
  const pillar0 = hex(0x7e868c), beam0 = hex(0x6b7378), fas0 = hex(0xd5d8da), gutC = hex(0x8d9498);
  for (const q of openP) {
    const r = q.main, n = r.pts.length, LK = LOOK[q.name] || {}, f = LK.cov ?? COV[q.name] ?? 0.4; if (!f || r.L < 30 || (q.w || 0) < 3.6) continue;
    const i0 = Math.floor(n * (0.5 - f / 2)), i1 = Math.floor(n * (0.5 + f / 2)), d0 = 1.5, wall = q.w, skinA = skin[LK.skin ?? (q.name === 'Roma Street' ? 0 : 1)], pillar = LK.pillar ? hex(LK.pillar) : pillar0, beamC = LK.beam ? hex(LK.beam) : beam0, fasC = LK.fas ? hex(LK.fas) : fas0;
    const sec = q.runs.length > 1 && q.runs[1].L > 40, d1 = Math.min(wall + 0.1, 9) - (sec ? 1.2 : 0), dp = clamp(wall * 0.6, 2.7, Math.max(2.7, d1 - 0.6));
    if (d1 - d0 < 2.2) continue;
    let st = -1; const segs = [];
    for (let i = i0; i <= i1; i++) { const s = r.pts[i], ok = i < i1 && !inRoof(s.x + s.nx * (d0 + d1) / 2, s.z + s.nz * (d0 + d1) / 2, 4) && s.w > d0 + 2 && ![d0, (d0 + d1) / 2, d1].some(d => noRoom(s.x + s.nx * d, s.z + s.nz * d)) && !(q.esc && i > q.esc.s0 - 5 && i < q.esc.s0 + 18); if (ok && st < 0) st = i; if (!ok && st >= 0) { if (i - st >= 14) segs.push([st, i - 1]); st = -1; } }
    q.canopy = []; q.cols = [];
    for (const [a, b] of segs) {
      q.canopy.push([a, b]);
      const yF = q.top + 3.95, yB = q.top + 3.55, yAt = d => yF + (yB - yF) * (d - d0) / (d1 - d0), P3 = (s, d, y) => [s.x + s.nx * d, y, s.z + s.nz * d];
      for (let i = a; i < b; i++) {
        const s = r.pts[i], t = r.pts[i + 1], u0 = s.s / TILE_W, u1 = t.s / TILE_W;
        skinA.quad(P3(s, d0, yF), P3(t, d0, yF), P3(t, d1, yB), P3(s, d1, yB), [u0, 0, u1, (d1 - d0) / TILE_H], null, UP);
        if ((i - a) % 3 === 0) { const e = r.pts[Math.min(b, i + 3)]; under.bar(P3(s, d1, yB - 0.18), P3(e, d1, yB - 0.18), 0.17, 0.12, gutC); under.bar(P3(s, d0, yF - 0.14), P3(e, d0, yF - 0.14), 0.05, 0.26, fasC); under.bar(P3(s, d1, yB - 0.1), P3(e, d1, yB - 0.1), 0.05, 0.22, fasC); }
      }
      for (let k = 0; ; k++) {          // columns, rafters, brackets every 9 m
        const i = a + 3 + k * 9; if (i > b - 3) break; const s = r.pts[i], pp = P3(s, dp, q.top), top = yAt(dp) - 0.3;
        under.box(pp[0], q.top + (top - q.top) / 2 + 0.05, pp[2], 0.24, top - q.top - 0.1, 0.24, 0, pillar); under.box(pp[0], q.top + 0.04, pp[2], 0.4, 0.08, 0.4, 0, hex(0x5d6469));
        under.bar(P3(s, d0 + 0.05, yF - 0.32), P3(s, d1 - 0.05, yB - 0.32), 0.12, 0.3, beamC);
        const pa = r.pts[Math.max(a, i - 2)], pb = r.pts[Math.min(b, i + 2)]; for (const o of [pa, pb]) under.bar(P3(s, dp, top - 1.4), P3(o, dp, top - 0.12), 0.08, 0.08, beamC);
        under.bar(P3(s, dp - 0.17, q.top + 0.1), P3(s, dp - 0.17, top), 0.06, 0.06, gutC); q.occ.push([i - 0.5, i + 0.5, dp - 0.35, dp + 0.35]); q.cols.push([i, dp]);       // cable conduit up the column
        if (i + 9 <= b - 3) { const s2 = r.pts[i + 9], p2 = P3(s2, dp, top - 0.12); under.bar(P3(s, dp, top - 0.12), p2, 0.14, 0.34, beamC); }
        if (Math.abs(k) % 2 === 0) { const bp = P3(s, d1 - 0.25, q.top); under.cyl(bp[0], q.top, bp[2], 0.05, yB - 0.25 - q.top, gutC, 6); }
      }
      for (let i = a; i <= b; i += 3) {     // purlins
        const s = r.pts[i], e = r.pts[Math.min(b, i + 3)]; for (let d = d0 + 0.5; d < d1 - 0.2; d += 1.7) under.bar(P3(s, d, yAt(d) - 0.16), P3(e, d, yAt(d) - 0.16), 0.05, 0.08, hex(0x858b8f));
      }
      for (let i = a + 4; i < b - 2; i += 6) for (const d of d1 - d0 > 5 ? [d0 + 1.0, d1 - 1.0] : [(d0 + d1) / 2]) { const s = r.pts[i], pp = P3(s, d, yAt(d) - 0.42); lamps.push([pp[0], pp[1], pp[2], Math.atan2(-s.nx, -s.nz)]); }
    }
  }
  { const m = new THREE.Mesh(LS.A.geo(), lampLit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05, side: THREE.DoubleSide }), 0.25)); m.name = 'station-solid line stations'; m.castShadow = m.receiveShadow = true; root.add(m); const gl = new THREE.Mesh(LS.G.geo(), new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.22, roughness: 0.1, metalness: 0.2, side: THREE.DoubleSide, depthWrite: false })); gl.name = 'line station glass'; root.add(gl); }
  const mkMesh = (A, mat, name) => { if (!A.i.length) return null; const m = new THREE.Mesh(A.geo(), mat); m.castShadow = true; m.receiveShadow = true; m.name = 'station-solid ' + name; root.add(m); return m; };
  mkMesh(skin[0], roofMat[0], 'roofsA'); mkMesh(skin[1], roofMat[1], 'roofsB');
  // ---------------------------------------------------------------- furniture, signs, adverts and monitors, platform by platform
  const C = { steel: hex(0x8d949a), dark: hex(0x2c3036), yellow: hex(0xe3b61b), red: hex(0xb3261e), blue: hex(0x1f4e8c), white: hex(0xe6e8e8), glass: hex(0x8fb4c4), grey: hex(0x6f767d), timber: hex(0xa27b4c), green: hex(0x2f5d3f) };
  const stations = new Map(), clocks = [], monitors = [];
  const stOf = name => { let s = stations.get(name); if (!s) { const ps = P.filter(q => q.name === name); let cx = 0, cz = 0; ps.forEach(q => { cx += q.cx; cz += q.cz; }); s = { name, group: new THREE.Group(), furn: new Acc(), sign: new Acc(), cx: cx / ps.length, cz: cz / ps.length }; s.group.name = 'station:' + name; root.add(s.group); stations.set(name, s); } return s; };
  const frame = (r, s, d, top) => {
    const i = clamp(Math.floor(s), 0, r.pts.length - 2), t = clamp(s - i, 0, 1), a = r.pts[i], b = r.pts[i + 1]; let nx = a.nx + (b.nx - a.nx) * t, nz = a.nz + (b.nz - a.nz) * t; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    return { x: a.x + (b.x - a.x) * t + nx * d, z: a.z + (b.z - a.z) * t + nz * d, y: top, nx, nz, ax: [-nz, nx], az: [-nx, -nz], s };
  };
  const Wd = (f, lx, lz) => [f.x + f.ax[0] * lx + f.az[0] * lz, f.z + f.ax[1] * lx + f.az[1] * lz];
  const lb = (A, f, lx, ly, lz, sx, sy, sz, c) => { const [x, z] = Wd(f, lx, lz); A.ob(x, f.y + ly, z, [f.ax[0], 0, f.ax[1]], UP, [f.az[0], 0, f.az[1]], sx / 2, sy / 2, sz / 2, c); };
  const lc = (A, f, lx, lz, y0, h, r, c) => { const [x, z] = Wd(f, lx, lz); A.cyl(x, f.y + y0, z, r, h, c, 7); };
  const lpan = (A, f, lx, ly, lz, nlx, nlz, w, h, uv, c) => { const [x, z] = Wd(f, lx, lz); A.panel(x, f.y + ly, z, f.ax[0] * nlx + f.az[0] * nlz, f.ax[1] * nlx + f.az[1] * nlz, w, h, uv, c); };
  const dpan = (st, f, lx, ly, lz, nlx, nlz, w, h, uvF, uvB, framed = true) => {     // double-sided sign: two quads back to back with a thin dark frame
    lpan(st.sign, f, lx + nlx * 0.03, ly, lz + nlz * 0.03, nlx, nlz, w, h, uvF); lpan(st.sign, f, lx - nlx * 0.03, ly, lz - nlz * 0.03, -nlx, -nlz, w, h, uvB || uvF);
    if (framed) lb(st.furn, f, lx, ly, lz, nlx ? 0.05 : w + 0.06, h + 0.06, nlz ? 0.05 : w + 0.06, C.dark);
  };
  const cov = (q, s) => q.canopy && q.canopy.some(c => s > c[0] + 1 && s < c[1] - 1);
  const claim = (q, s, d, hs, hd, gap = 0.25) => { for (const o of q.occ) if (s + hs + gap > o[0] && s - hs - gap < o[1] && d + hd + gap > o[2] && d - hd - gap < o[3]) return false; q.occ.push([s - hs, s + hs, d - hd, d + hd]); return true; };
  const onSite = (q, f, hs, hd) => { for (const cx of [-hs, hs]) for (const cz of [-hd, hd]) { const [x, z] = Wd(f, cx, cz); if (!inPoly(q.p, x, z) || noRoom(x, z) || (sim && sim.onPlatform && !sim.onPlatform(x, z))) return false; } return true; };
  for (const q of LS.signs) { const st = stOf(q.name); st.sign.panel(q.x, q.y, q.z, q.nx, q.nz, q.w, q.w * 0.1875, nameCell(q.name)); }
  let adN = 0, bbN = 0;
  for (const q of P) {
    const r = q.main; if (!r || r.pts.length < 14) continue; const st = stOf(q.name), n = r.pts.length, FA = st.furn, top = q.top, num = parseInt(q.ref) || 0, w = q.w || 4;
    const fr = (s, d) => frame(r, s, d, top), mid = fr(n / 2, w - 0.3), island = w > 6 && nearRail(mid.x, mid.z, q.y) < 3.9, dLim = island ? w - 2.5 : w - 0.2, dMin = 2.3, room = dLim - dMin, dBack = dLim;
    const put = (s, d, hs, hd, fn, gap) => { if (s < 1.5 || s > n - 2.5) return false; const f = fr(s, d); if (!onSite(q, f, hs, hd) || !claim(q, s, d, hs, hd, gap)) return false; fn(f); return true; };
    const dc = d => clamp(d, 1.9, Math.max(1.9, w - 0.6));
    if (q.esc) q.occ.push([q.esc.s0 - 6, q.esc.s0 + 16, 0.5, 14]);
    const hang = (s, d, fn) => { const f = fr(s, dc(d)); if (!onSite(q, f, 0.1, 0.1) || !claim(q, s, dc(d), 0.3, 0.25, 0.4)) return false; fn(f); return true; };
    const rf = f => { if (cov(q, f.s)) return 3.62; const e = inRoof(f.x, f.z); return e ? e.yt - top - 0.5 : 0; };      // height of the roof underside over this spot, 0 when open sky
    const support = (f, yBot, yTop, span, alongX) => {
      const rh = rf(f); if (rh) for (const k of [-1, 1]) lb(FA, f, alongX ? k * span * 0.4 : 0, (yTop + rh) / 2, alongX ? 0 : k * span * 0.4, 0.04, Math.max(0.05, rh - yTop), 0.04, C.steel);
      else { lc(FA, f, 0, 0, 0, yBot, 0.055, C.steel); lb(FA, f, 0, 0.05, 0, 0.26, 0.1, 0.26, C.grey); }
    };
    // ---- platform end barriers and no-entry signs, where the platform really ends
    [[0, 1], [n - 1, -1]].forEach(([i, dir]) => {
      const e = r.pts[i], o = r.pts[i + dir], bx = e.x - o.x, bz = e.z - o.z, bl = Math.hypot(bx, bz) || 1; if (inPoly(q.p, e.x + bx / bl * 3 + e.nx * w * 0.5, e.z + bz / bl * 3 + e.nz * w * 0.5)) return;
      const s = i + dir * 1.2, d0 = 1.2, d1 = Math.min(dLim, w - 0.2); if (d1 - d0 < 1.5) return; const a = fr(s, d0), b = fr(s, d1), steps = Math.max(2, Math.ceil((d1 - d0) / 1.3));
      for (let k = 0; k <= steps; k++) { const ff = fr(s, d0 + (d1 - d0) * k / steps); if (onSite(q, ff, 0.05, 0.05)) lb(FA, ff, 0, 0.55, 0, 0.07, 1.1, 0.07, C.yellow); }
      for (const y of [1.0, 0.6, 0.25]) FA.bar([a.x, top + y, a.z], [b.x, top + y, b.z], 0.04, 0.05, C.yellow);
      const m = fr(s, (d0 + d1) / 2); if (onSite(q, m, 0.4, 0.1)) dpan(st, m, 0, 0.78, 0, 1, 0, 0.7, 0.35, UVc.noent); q.occ.push([s - 1.2, s + 1.2, 0, 30]);
    });
    // ---- floor stickers beside the tactile strip
    for (let s = 14; s < n - 8; s += 26) { const f = fr(s, 1.3); if (!onSite(q, f, 1.1, 0.25)) continue; const c = Wd(f, 0, 0), y = top + 0.024, ru = [-f.ax[0], -f.ax[1]], up = f.az, hw = 1.08, hh = 0.18; st.sign.quad([c[0] - ru[0] * hw - up[0] * hh, y, c[1] - ru[1] * hw - up[1] * hh], [c[0] + ru[0] * hw - up[0] * hh, y, c[1] + ru[1] * hw - up[1] * hh], [c[0] + ru[0] * hw + up[0] * hh, y, c[1] + ru[1] * hw + up[1] * hh], [c[0] - ru[0] * hw + up[0] * hh, y, c[1] - ru[1] * hw + up[1] * hh], UVc.gap, null, UP); }
    // ---- name boards, platform numbers, clock
    for (const s of [0.06 * n, 0.24 * n, 0.46 * n, 0.64 * n, 0.82 * n, 0.95 * n]) hang(s, 3.1, f => { support(f, 2.4, 3.0, 2.6, false); dpan(st, f, 0, 2.75, 0, 1, 0, 2.7, 0.51, nameCell(q.name)); });
    for (const s of [0.16 * n, 0.35 * n, 0.55 * n, 0.74 * n, 0.9 * n]) hang(s, 2.9, f => { support(f, 2.2, 3.18, 0.95, false); dpan(st, f, 0, 2.7, 0, 1, 0, 0.95, 0.95, numCell(num)); });
    hang(0.5 * n, 2.9, f => { support(f, 2.5, 3.25, 0.7, false); lb(FA, f, 0, 2.9, 0, 0.04, 0.78, 0.78, C.dark); dpan(st, f, 0, 2.9, 0, 1, 0, 0.7, 0.7, UVc.clock, UVc.clock, false); for (const sd of [1, -1]) { const nxv = f.ax[0] * sd, nzv = f.ax[1] * sd; clocks.push([f.x + nxv * 0.07, top + 2.9, f.z + nzv * 0.07, nzv, -nxv, nxv, nzv]); } });
    // the station name along the platform, so it can be read from inside a train
    for (let s = 9; s < n - 6; s += 17) { const d = dc(island ? w / 2 : Math.min(3.6, w - 0.7)), f = fr(s, d); if (!onSite(q, f, 1.0, 0.12) || !claim(q, s, d, 1.05, 0.12, 0.12)) continue; const h = rf(f) ? 2.62 : 2.45; support(f, h - 0.2, h + 0.2, 2.1, true); if (!rf(f)) for (const k of [-0.8, 0.8]) lc(FA, f, k, 0, 0, h, 0.045, C.steel); dpan(st, f, 0, h, 0, 0, 1, 2.1, 0.4, nameCell(q.name)); }
    // a flag on the columns with the platform number and the name, and a notice at eye height on every other column
    (q.cols || []).forEach(([i, d], k) => { const f = fr(i, d), off = 0.43; lb(FA, f, 0, 2.86, off - 0.15, 0.04, 0.04, 0.4, C.steel); lb(FA, f, 0, 2.5, off, 0.045, 0.7, 0.5, C.dark); for (const e of [-1, 1]) lpan(st.sign, f, e * 0.03, 2.5, off, e, 0, 0.47, 0.67, flagCell(num, q.name)); if (k % 2) { const z = -0.135; lb(FA, f, 0, 1.62, z, 0.3, 0.42, 0.02, C.dark); lpan(st.sign, f, 0, 1.62, z - 0.014, 0, -1, 0.27, 0.39, noteCell(k >> 1)); } });
    // ---- way out and other-platform signs, parallel to the track, arrow toward the stairs end (low index end first, high index end second)
    [[0.2 * n, 1], [0.8 * n, -1]].forEach(([s, sd]) => hang(s, 2.8, f => {
      const e = [f.ax[0] * sd, f.ax[1] * sd]; support(f, 2.3, 2.96, 1.3, true); lb(FA, f, 0, 2.78, 0, 1.34, 0.36, 0.05, C.dark);
      const others = P.filter(o => o !== q && o.name === q.name && parseInt(o.ref)), lo = others.filter(o => parseInt(o.ref) < num).map(o => parseInt(o.ref)), hi = others.filter(o => parseInt(o.ref) > num).map(o => parseInt(o.ref));
      const lab = a => a.length ? (a.length === 1 ? 'Platform ' + a[0] : 'Platforms ' + Math.min(...a) + ' to ' + Math.max(...a)) : null, t = lab(sd > 0 ? hi : lo) || lab(sd > 0 ? lo : hi);
      for (const face of [1, -1]) { const nvx = f.az[0] * face, nvz = f.az[1] * face, dir = (nvz * e[0] - nvx * e[1]) > 0 ? 1 : -1; lpan(st.sign, f, 0, 2.78, face * 0.03, 0, face, 1.28, 0.32, UVc.out[dir > 0 ? 0 : 1]); if (t) lpan(st.sign, f, 0, 2.42, face * 0.03, 0, face, 1.28, 0.32, dirCell(t, dir)); }
      if (t) lb(FA, f, 0, 2.42, 0, 1.34, 0.36, 0.05, C.dark);
    }));
    // ---- departure monitors: two a platform, hung from the canopy or on poles, facing along the platform
    const MA = new Acc([0.002, 0.002, 0.004, 0.004]); let nm = 0;
    const big = /^(RS|C|FV)$/.test(q.st); (big ? [0.1, 0.22, 0.31, 0.41, 0.53, 0.62, 0.72, 0.85] : [0.2, 0.41, 0.6, 0.79]).forEach(k => hang(k * n, 3.3, f => {
      nm++; support(f, 2.28, 2.92, 1.0, false);
      for (const sd of [1, -1]) MA.panel(f.x + f.ax[0] * sd * 0.05, top + 2.6, f.z + f.ax[1] * sd * 0.05, f.ax[0] * sd, f.ax[1] * sd, 1.0, 0.56, [0, 0, 1, 1], [1, 1, 1]);
      MA.ob(f.x, top + 2.6, f.z, [f.ax[0], 0, f.ax[1]], UP, [f.az[0], 0, f.az[1]], 0.045, 0.34, 0.54, [0.45, 0.47, 0.5]);
    }));
    if (nm) monitors.push({ q, st, A: MA });
    if (room < 0.7) continue;
    // ---- equipment cluster near the low index end: ticket machines, go card readers, help point; vending, fire hose, lift, info stand
    const dB = hd => dBack - hd - 0.1;
    const tm = s => put(s, dB(0.3), 0.5, 0.32, f => {
      lb(FA, f, 0, 0.75, 0, 0.7, 1.5, 0.45, hex(0x2b3a52)); lb(FA, f, 0, 1.55, 0.04, 0.8, 0.06, 0.58, C.dark); lpan(st.sign, f, 0, 1.14, 0.228, 0, 1, 0.56, 0.7, UVc.ticket);
      lb(FA, f, -0.2, 0.72, 0.232, 0.22, 0.05, 0.03, C.steel); lb(FA, f, 0.2, 0.72, 0.232, 0.14, 0.1, 0.03, C.dark); lb(FA, f, 0.2, 0.5, 0.232, 0.2, 0.12, 0.03, hex(0xc8cdd0)); lb(FA, f, -0.2, 0.5, 0.232, 0.18, 0.1, 0.03, C.dark);
    });
    const gr = (s, d) => put(s, d, 0.2, 0.22, f => { lb(FA, f, 0, 0.55, 0, 0.12, 1.1, 0.12, C.grey); lb(FA, f, 0, 1.14, 0, 0.26, 0.1, 0.22, C.blue); lb(FA, f, 0, 1.2, 0, 0.22, 0.02, 0.18, C.yellow); lpan(st.sign, f, 0, 1.12, 0.112, 0, 1, 0.22, 0.2, UVc.reader); lb(FA, f, 0, 0.04, 0, 0.3, 0.08, 0.3, C.dark); });
    const s0 = Math.max(6, 0.2 * n);
    tm(s0); tm(s0 + 1.3); gr(s0 - 1.7, Math.max(dMin + 0.2, dBack - 1.8)); gr(s0 + 3.0, Math.max(dMin + 0.2, dBack - 1.8));
    put(0.3 * n + 3, dB(0.3), 0.35, 0.3, f => { lb(FA, f, 0, 1.1, 0, 0.2, 2.2, 0.2, hex(0x1f6f3a)); lb(FA, f, 0, 1.55, 0.1, 0.34, 0.34, 0.03, C.white); lpan(st.sign, f, 0, 1.55, 0.118, 0, 1, 0.3, 0.3, UVc.help); lb(FA, f, 0, 2.28, 0, 0.14, 0.1, 0.14, hex(0x3da5ff)); });
    put(0.74 * n, dB(0.4), 0.55, 0.42, f => { lb(FA, f, 0, 0.95, 0, 0.95, 1.9, 0.78, hex(0x1c5ea0)); lpan(st.sign, f, 0, 1.1, 0.392, 0, 1, 0.85, 1.4, UVc.vend); lb(FA, f, 0, 0.12, 0.38, 0.8, 0.22, 0.04, C.dark); });
    put(0.45 * n, dB(0.2), 0.4, 0.2, f => { lc(FA, f, 0, 0, 0, 0.95, 0.04, C.grey); lb(FA, f, 0, 1.35, 0, 0.55, 0.75, 0.26, C.red); lpan(st.sign, f, 0, 1.4, 0.133, 0, 1, 0.45, 0.22, UVc.fire); });
    if (w >= 5.5) put(0.07 * n + 4, dBack - 1.3, 1.2, 1.2, f => { lb(FA, f, 0, 1.6, 0, 2.2, 3.2, 2.2, hex(0x8ea1ab)); lb(FA, f, 0, 3.28, 0, 2.5, 0.16, 2.5, C.dark); lb(FA, f, 0, 1.0, 1.11, 1.3, 2.0, 0.04, C.glass); lpan(st.sign, f, 0, 2.7, 1.12, 0, 1, 0.6, 0.6, UVc.lift); for (const k of [-0.65, 0.65]) lb(FA, f, k, 1.0, 1.12, 0.08, 2.0, 0.06, C.steel); });
    put(0.34 * n, dB(0.1), 1.3, 0.12, f => { for (const k of [-1.25, 1.25]) lb(FA, f, k, 0.9, 0, 0.1, 1.8, 0.1, C.steel); lb(FA, f, 0, 1.3, 0, 2.6, 1.1, 0.04, C.dark); dpan(st, f, 0.8, 1.3, 0, 0, 1, 0.8, 1.0, ttOf(q.st, q.name), null, false); dpan(st, f, -0.5, 1.3, 0, 0, 1, 1.3, 0.4, lineMap(q.name), null, false); });
    // ---- adverts and benches along the back edge
    [0.27, 0.58, 0.9, 0.42, 0.66, 0.13, 0.5, 0.82].forEach((k, j) => { const a = j === 1 ? adUV[0] : adUV[(adN++) % adUV.length], b = j === 1 ? adUV[1] : adUV[(adN + 6) % adUV.length]; if (island && j > 3) return; put(k * n, dB(0.07), 0.62, 0.1, f => { for (const m of [-0.5, 0.5]) lb(FA, f, m, 0.27, 0, 0.07, 0.54, 0.07, C.steel); lb(FA, f, 0, 1.25, 0, 1.12, 1.62, 0.1, C.dark); lpan(st.sign, f, 0, 1.25, 0.056, 0, 1, 1.0, 1.5, a); lpan(st.sign, f, 0, 1.25, -0.056, 0, -1, 1.0, 1.5, b); }); });
    if (!island && w >= 4.6) put(0.8 * n, dBack - 0.2, 1.4, 0.2, f => { for (const m of [-1.15, 1.15]) lb(FA, f, m, 1.3, 0, 0.1, 2.6, 0.1, C.steel); lb(FA, f, 0, 2.55, 0, 2.5, 0.9, 0.12, C.dark); const a = bbUV[(bbN++) % 6], b = bbUV[(bbN + 1) % 6]; lpan(st.sign, f, 0, 2.55, 0.066, 0, 1, 2.4, 0.84, a); lpan(st.sign, f, 0, 2.55, -0.066, 0, -1, 2.4, 0.84, b); });
    for (let s = 0.1 * n, k = 0; s < n - 6; s += 12 + (k % 2) * 3, k++) {
      if (k % 3 === 2) put(s, dB(0.3), 0.6, 0.3, f => { for (const m of [-0.2, 0.2]) { lb(FA, f, m, 0.45, 0, 0.4, 0.9, 0.4, m < 0 ? C.green : hex(0x2a4f7a)); lb(FA, f, m, 0.93, 0, 0.44, 0.06, 0.44, m < 0 ? hex(0x1f3d2a) : C.yellow); lb(FA, f, m, 0.7, 0.205, 0.18, 0.05, 0.02, C.dark); } }, 0.15);
      else put(s, dB(0.3), 1.0, 0.3, f => { lb(FA, f, 0, 0.45, 0.05, 1.8, 0.06, 0.48, C.timber); lb(FA, f, 0, 0.78, -0.2, 1.8, 0.4, 0.06, C.timber); for (const m of [-0.8, 0.8]) { lb(FA, f, m, 0.22, 0.05, 0.06, 0.44, 0.42, C.dark); lb(FA, f, m, 0.62, -0.22, 0.06, 0.6, 0.06, C.dark); lb(FA, f, m, 0.5, -0.2, 0.06, 0.04, 0.3, C.dark); } });
    }
    // ---- CCTV and speakers, on poles or hanging from the canopy
    for (let s = 0.16 * n; s < n - 8; s += 24) hang(s, 2.6, f => {
      const rh = rf(f), yc = rh ? rh - 0.28 : 3.45;
      if (!rh) { lc(FA, f, 0, 0, 0, 3.6, 0.05, C.steel); lb(FA, f, 0, 0.05, 0, 0.24, 0.1, 0.24, C.grey); lpan(st.sign, f, 0, 1.6, 0.07, 1, 0, 0.6, 0.18, UVc.yline); lpan(st.sign, f, 0, 1.6, -0.07, -1, 0, 0.6, 0.18, UVc.yline); } else lb(FA, f, 0, yc + 0.14, 0, 0.05, 0.2, 0.05, C.steel);
      lb(FA, f, 0.25, yc, 0, 0.4, 0.14, 0.14, hex(0xd9dcde)); lb(FA, f, 0.46, yc, 0, 0.06, 0.1, 0.1, C.dark); lb(FA, f, -0.28, yc, 0, 0.3, 0.2, 0.2, hex(0xcfd2d4)); lb(FA, f, -0.28, yc, 0, 0.06, 0.12, 0.12, C.dark);
    });
  }
  // ---------------------------------------------------------------- live departure monitors
  const MW = 384, MH = 216, svc = APP.service, monList = [];
  const drawMon = (o, force) => {
    const q = o.q, g = o.g, dep = svc ? svc.departures(q.st, 80).filter(d => d.plat === q.ref).slice(0, 3) : [], clk = svc ? svc.clock(sim.t) : '--:--';
    const key = clk + '|' + dep.map(d => d.dest + (d.at || d.t < 25 ? 'N' : Math.max(1, Math.round(d.t / 60)))).join(','); if (!force && key === o.key) return; o.key = key;
    g.fillStyle = '#060e26'; g.fillRect(0, 0, MW, MH); g.fillStyle = '#12285a'; g.fillRect(0, 0, MW, 40); g.fillRect(0, MH - 22, MW, 22);
    text(g, 'Platform ' + q.ref, 12, 21, 26, '#ff9d2e', 'Arial', 'bold', 'left'); text(g, clk, MW - 12, 21, 28, '#ffffff', 'Arial', 'bold', 'right');
    if (!dep.length) { text(g, 'No trains at this platform', MW / 2, 100, 24, '#ffffff', 'Arial', 'bold', 'center', MW - 30); text(g, 'Please check another platform', MW / 2, 134, 16, '#9bb4de', 'Arial', 'normal'); }
    dep.forEach((d, i) => {
      const y = 46 + i * 52, now = d.at || d.t < 25;
      text(g, String(i + 1), 14, y + 16, 24, '#ff9d2e', 'Arial', 'bold', 'left'); text(g, d.dest, 42, y + 16, 24, '#ffffff', 'Arial', 'bold', 'left', 222); text(g, now ? 'Now' : Math.max(1, Math.round(d.t / 60)) + ' min', MW - 12, y + 16, 26, '#ff9d2e', 'Arial', 'bold', 'right');
      text(g, d.T ? svc.lateText(d.late) : 'Scheduled', 42, y + 39, 15, d.T && d.late >= 60 ? '#ff7a6b' : '#9bd4a8', 'Arial', 'normal', 'left'); text(g, now ? 'At platform' : 'Due ' + svc.clock(sim.t + d.t), MW - 12, y + 39, 15, '#9bb4de', 'Arial', 'normal', 'right');
      g.fillStyle = '#1b3270'; g.fillRect(10, y + 49, MW - 20, 1);
    });
    text(g, 'Next trains', 12, MH - 11, 14, '#9bb4de', 'Arial', 'normal', 'left'); text(g, q.name, MW - 12, MH - 11, 14, '#9bb4de', 'Arial', 'normal', 'right', 220); o.tex.needsUpdate = true;
  };
  for (const m of monitors) {
    const [c, g] = cv(MW, MH), tex = ctex(c); tex.generateMipmaps = true;
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.85, roughness: 0.4, vertexColors: true }), mesh = new THREE.Mesh(m.A.geo(), mat);
    mesh.name = 'monitor:' + m.q.name + ':' + m.q.ref; m.st.group.add(mesh); const o = { q: m.q, st: m.st, c, g, tex, key: '', last: -9, mesh }; monList.push(o); drawMon(o, true);
  }
  let monI = 0;
  upd.push(() => {
    if (!monList.length) return; const now = performance.now() / 1000, cp = camera.position;
    for (let k = 0; k < monList.length; k++) {
      const j = (monI + k) % monList.length, o = monList[j]; if (now - o.last < 2 || !o.st.group.visible) continue;
      if (Math.hypot(cp.x - o.q.cx, cp.z - o.q.cz) > 400) continue; o.last = now; drawMon(o, false); monI = (j + 1) % monList.length; break;
    }
  });

  // ---------------------------------------------------------------- finish: meshes, batten lights, clock hands
  const atex = ctex(ac); atex.needsUpdate = true; settle(atex);
  const sigMat = new THREE.MeshStandardMaterial({ map: atex, emissiveMap: atex, emissive: 0xffffff, emissiveIntensity: 0.1, roughness: 0.55, vertexColors: true });
  for (const s of stations.values()) {
    for (const [A, mat, nm] of [[s.furn, furnMat, 'furniture'], [s.sign, sigMat, 'signs']]) if (A.i.length) { const m = new THREE.Mesh(A.geo(), mat); m.castShadow = nm === 'furniture'; m.receiveShadow = true; m.name = nm === 'furniture' ? 'station-solid furniture' : 'signs'; s.group.add(m); }
    s.pos = new THREE.Vector3(s.cx, hAt(s.cx, s.cz) + 5, s.cz);
  }
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false });
  if (lamps.length) {
    const lm = new THREE.InstancedMesh(new THREE.BoxGeometry(1.2, 0.035, 0.08), glowMat, lamps.length), M = new THREE.Matrix4(), Qt = new THREE.Quaternion(), Pt = new THREE.Vector3(), One = new THREE.Vector3(1, 1, 1), Yv = new THREE.Vector3(0, 1, 0);
    lamps.forEach((l, i) => { M.compose(Pt.set(l[0], l[1] - 0.045, l[2]), Qt.setFromAxisAngle(Yv, l[3]), One); lm.setMatrixAt(i, M); const c = Math.cos(l[3]), s = Math.sin(l[3]); under.ob(l[0], l[1], l[2], [c, 0, -s], UP, [s, 0, c], 0.65, 0.025, 0.08, hex(0xbfc4c7)); });
    lm.frustumCulled = false; lm.name = 'battens'; root.add(lm);
  }
  mkMesh(under, furnMat, 'roofsteel');
  const hands = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.5 }), Math.max(1, clocks.length * 2));
  hands.frustumCulled = false; hands.name = 'clock hands'; root.add(hands);
  { const M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Zv = new THREE.Vector3(); let lastT = -1;
    const setHands = () => {
      const mins = env.minutes, hA = (mins / 60 % 12) / 12 * 6.2832, mA = (mins % 60) / 60 * 6.2832;
      clocks.forEach((c, i) => [[hA, 0.17, 0.03], [mA, 0.26, 0.018]].forEach(([a, len, wd], k) => {
        const sa = Math.sin(a), ca = Math.cos(a); Y.set(c[3] * sa, ca, c[4] * sa); X.set(c[3] * ca, -sa, c[4] * ca); Zv.set(c[5], 0, c[6]);
        M.makeBasis(X, Y, Zv); M.elements[0] *= wd; M.elements[1] *= wd; M.elements[2] *= wd; M.elements[4] *= len; M.elements[5] *= len; M.elements[6] *= len; M.elements[8] *= 0.012; M.elements[9] *= 0.012; M.elements[10] *= 0.012;
        M.setPosition(c[0] + Y.x * len / 2, c[1] + Y.y * len / 2, c[2] + Y.z * len / 2); hands.setMatrixAt(i * 2 + k, M);
      })); hands.instanceMatrix.needsUpdate = true;
    };
    upd.push(() => { const t = Math.floor(env.minutes * 2); if (t !== lastT) { lastT = t; setHands(); } }); setHands(); out.shiftClocks = f => { for (const c of clocks) c[1] += f(c[0], c[1], c[2]); setHands(); };
  }
  upd.push(() => {
    const n = env.night, cp = camera.position; lampLight.value = Math.max(n, APP.tunnelDark || 0);
    glowMat.color.setRGB(0.5 + 2.4 * n, 0.52 + 2.5 * n, 0.5 + 2.1 * n); sigMat.emissiveIntensity = 0.1 + 0.5 * n;
    for (const s of stations.values()) s.group.visible = cp.distanceTo(s.pos) < 700;
  });
  counts.stations = stations.size; counts.monitors = monList.length; counts.lamps = lamps.length; counts.clocks = clocks.length;
  { let tri = 0, calls = 0; root.traverse(o => { if (o.isMesh) { calls++; tri += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); } }); counts.tris = Math.round(tri); counts.draws = calls; }

  function update(dtSim, dtReal) { for (const f of upd) f(dtSim, dtReal); }
  return { update, counts, root, P, people: [], lineTaken: LS.taken, ...out };
}
