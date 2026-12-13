// Greenery: trees by species, shrubs, flower beds, birds, and where people gather in parks.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { openLawns } from './parkland.js';
import { SQ, sqKey, sqBox } from './squares.js';
import { W, grounds, outside, hAt, rng, seedAt, resample, kerbOf, KERB, onCarriageway } from './world.js';

const inPoly = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const polyArea = p => { let A = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; A += p[i][0] * q[1] - q[0] * p[i][1]; } return Math.abs(A) / 2; };

function blob(seed, detail = 1, sy = 0.85) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, r = rng(seed), memo = new Map();
  for (let i = 0; i < p.count; i++) {   // same bump for coincident corners, so the blob stays closed
    const k = p.getX(i).toFixed(3) + p.getY(i).toFixed(3) + p.getZ(i).toFixed(3); let s = memo.get(k); if (!s) memo.set(k, s = 0.78 + r() * 0.44);
    p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * sy, p.getZ(i) * s);
  }
  g.deleteAttribute('uv'); const nm = g.attributes.normal, v = new THREE.Vector3();      // rounded normals, so a crown shades as one soft mass
  for (let i = 0; i < p.count; i++) { v.set(p.getX(i), p.getY(i) / sy, p.getZ(i)).normalize(); nm.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
function cluster(seed, parts, fine = 1) {   // parts: [x, y, z, scale, sy]; the first lobe is the finest
  return mergeGeometries(parts.map((q, i) => { const g = blob(seed + i * 17, i ? 0 : fine, q[4] || 0.85); g.scale(q[3], q[3], q[3]); g.translate(q[0], q[1], q[2]); return g; }));
}
function leafTexture() {          // red: single leaves (close up); green: overlapping bunches of foliage, light in the middle and dark at the rim
  const N = 512, mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return [c, c.getContext('2d', { willReadFrequently: true })]; }, r = rng(808), [c, g] = mk(), [c2, g2] = mk();
  const wrap = (x, y, rad, fn) => { for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) if (x + ox > -rad && x + ox < N + rad && y + oy > -rad && y + oy < N + rad) fn(x + ox, y + oy); };
  g.fillStyle = '#242424'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 2600; i++) { const x = r() * N, y = r() * N, v = (80 + r() * 175) | 0, a = r() * 3.14, l = 9 + r() * 10, w = 3.5 + r() * 4; g.fillStyle = `rgb(${v},${v},${v})`; wrap(x, y, 22, (px, py) => { g.beginPath(); g.ellipse(px, py, l, w, a, 0, 7); g.fill(); }); }
  g2.fillStyle = '#4a4a4a'; g2.fillRect(0, 0, N, N);
  for (let i = 0; i < 1500; i++) {            // soft tufts: light on the upper left, shade on the lower right, no outline
    const x = r() * N, y = r() * N, rad = 9 + r() * 17, lit = r() < 0.62;
    wrap(x, y, rad, (px, py) => { const gr = g2.createRadialGradient(px, py, 0, px, py, rad), v = lit ? 255 : 0; gr.addColorStop(0, `rgba(${v},${v},${v},${lit ? 0.5 : 0.55})`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`); g2.fillStyle = gr; g2.beginPath(); g2.ellipse(px, py, rad, rad * (0.6 + r() * 0.4), r() * 3.14, 0, 7); g2.fill(); });
  }
  const A = g.getImageData(0, 0, N, N), B = g2.getImageData(0, 0, N, N).data; for (let i = 0; i < N * N * 4; i += 4) A.data[i + 1] = B[i]; g.putImageData(A, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; return t;
}
const leafUni = { uLeaf: { value: null } };
function leaf(cut = true) {       // foliage: bunched, leaf-dappled colour, lighter towards the top, ragged outline
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 }), rag = { value: cut ? 1 : 0 };
  m.onBeforeCompile = sh => {
    sh.uniforms.uLeaf = leafUni.uLeaf; sh.uniforms.uRag = rag;
    sh.vertexShader = 'varying vec3 vLp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLp = position;');
    sh.fragmentShader = 'uniform sampler2D uLeaf; uniform float uRag; varying vec3 vLp;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 lw = pow(abs(normalize(vLp)), vec3(4.0)); lw /= lw.x + lw.y + lw.z;      // blend three square-on views, so there are no seams or stretching
      vec2 lt = texture2D(uLeaf, vLp.zy * 1.5 + 0.13).rg * lw.x + texture2D(uLeaf, vLp.xz * 1.5 + 0.41).rg * lw.y + texture2D(uLeaf, vLp.xy * 1.5 + 0.77).rg * lw.z;
      float fine = (texture2D(uLeaf, vLp.zy * 4.6).r * lw.x + texture2D(uLeaf, vLp.xz * 4.6).r * lw.y + texture2D(uLeaf, vLp.xy * 4.6).r * lw.z) * 0.65 + lt.r * 0.35, clump = lt.g;
      diffuseColor.rgb *= (0.42 + 1.35 * clump) * (0.6 + 0.85 * fine) * (0.72 + 0.42 * smoothstep(-0.7, 0.8, vLp.y));`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (uRag > 0.5 && 1.0 - abs(dot(normal, normalize(vViewPosition))) > 0.34 + 0.35 * clump + 0.5 * fine) discard;`);
  };
  return m;
}
function palmCrown() {
  const pos = [], N = 10;
  for (let k = 0; k < N; k++) {
    const a = k / N * Math.PI * 2 + (k % 2) * 0.2, ca = Math.cos(a), sa = Math.sin(a), tilt = k % 2 ? 0.1 : -0.06;
    const pts = [[0, 0, 0.1], [0.42, 0.24 + tilt, 0.17], [0.8, 0.14 + tilt, 0.14], [1.08, -0.2 + tilt, 0.03]];
    for (let j = 0; j < 3; j++) {
      const p = pts[j], q = pts[j + 1], P = (t, s) => [t[0] * ca - s * t[2] * sa, t[1], t[0] * sa + s * t[2] * ca];
      const a1 = P(p, -1), a2 = P(p, 1), b1 = P(q, -1), b2 = P(q, 1); pos.push(...a1, ...a2, ...b2, ...a1, ...b2, ...b1);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
function birdGeo() {
  const pos = [0, 0, 0.28, 0, 0, -0.2, -1, 1, -0.08, 0, 0, -0.2, 0, 0, 0.28, 1, 1, -0.08,     // wings
    0, 0.05, 0.5, -0.09, 0, -0.1, 0.09, 0, -0.1, 0, 0.05, 0.5, 0.09, 0, -0.1, 0, -0.02, -0.55, 0, 0.05, 0.5, 0, -0.02, -0.55, -0.09, 0, -0.1];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}

let MASK = null, RGRID = null, KIT = null;      // kept after the first build, for building one map square again: the blocked-ground mask, the street grid, and the shared shapes and materials
export function buildGreen(scene, S) {
  let r = rng(2026); const seed = (x, z, k) => { r = rng(seedAt(x, z, k)); }, SZ = 2048, GS = grounds(), GR = GS.map(g => g.meta), D = MASK || new Uint8Array(SZ * SZ * GR.length), m = W.meta;
  const B = SQ.only ? sqBox(SQ.only) : null, far = (x0, z0, x1, z1, pad) => B && (x1 < B.x0 - pad || x0 > B.x1 + pad || z1 < B.z0 - pad || z0 > B.z1 + pad), farP = (p, pad) => { if (!B) return false; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); } return far(x0, z0, x1, z1, pad); };      // when one square is built, things that cannot reach it are skipped
  // ---- mask: red = blocked (building, road, track, water), green = park
  if (!MASK) GR.forEach((m, mi) => {
  const c = document.createElement('canvas'); c.width = c.height = SZ; const g = c.getContext('2d', { willReadFrequently: true });
  const sx = SZ / (m.xmax - m.xmin), sz = SZ / (m.zmax - m.zmin), X = x => (x - m.xmin) * sx, Z = z => (z - m.zmin) * sz;
  const path = (p, close) => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(X(q[0]), Z(q[1])) : g.moveTo(X(q[0]), Z(q[1]))); if (close) g.closePath(); };
  g.fillStyle = '#000'; g.fillRect(0, 0, SZ, SZ); g.globalCompositeOperation = 'lighter'; g.lineCap = g.lineJoin = 'round';
  g.fillStyle = '#00ff00'; for (const a of S.areas) if (a.k === 'park') { path(a.p, true); g.fill(); }
  g.fillStyle = g.strokeStyle = '#ff0000';
  for (const a of S.areas) if (a.k === 'water' || a.k === 'pitch' || a.k === 'pool' || a.k === 'construction' || a.k === 'dry' || a.k === 'railway') { path(a.p, true); g.fill(); }
  g.lineWidth = 3 * sx; for (const b of S.buildings) { path(b.p, true); g.fill(); g.stroke(); }
  for (const pl of S.platforms) { path(pl.p, true); g.fill(); }
  g.strokeStyle = '#0000ff'; for (const rd of S.roads) { if (rd.layer < 0) continue; g.lineWidth = (rd.w + (rd.w > 4 ? 1.6 : 0.8)) * sx; path(rd.p); g.stroke(); }
  g.strokeStyle = '#ff0000'; g.lineWidth = 15 * sx; for (const rl of S.rails) if (rl.kind !== 'tunnel') { g.beginPath(); rl.pts.forEach((q, i) => i ? g.lineTo(X(q.x), Z(q.z)) : g.moveTo(X(q.x), Z(q.z))); g.stroke(); }
  g.fillStyle = '#00ffff'; for (const a of openLawns(S)) { path(a.p); g.fill(); }      // open lawns and flower gardens: no trees
  g.fillStyle = '#ff0000'; for (const p of S.airfield?.bare || []) { path(p, true); g.fill(); } outside(m, g, X, Z);
  { const d = g.getImageData(0, 0, SZ, SZ).data, o = D.subarray(mi * SZ * SZ, (mi + 1) * SZ * SZ); for (let i = 0; i < o.length; i++) o[i] = (d[i * 4] > 60 ? 1 : 0) | (d[i * 4 + 1] > 128 ? 2 : 0) | (d[i * 4 + 2] > 60 ? 4 : 0); c.width = c.height = 1; } }); MASK = D;      // one byte a spot: 1 = blocked, 2 = park, 4 = road
  const at = (x, z) => { for (let k = 0; k < GR.length; k++) { const m = GR[k], o = GS[k].own; if (o && x >= m.xmin && z >= m.zmin && x < m.xmax && z < m.zmax && !o[((z - m.zmin) / m.cell | 0) * m.nx + ((x - m.xmin) / m.cell | 0)]) continue; const i = Math.floor((x - m.xmin) / (m.xmax - m.xmin) * SZ), j = Math.floor((z - m.zmin) / (m.zmax - m.zmin) * SZ); if (i >= 3 && j >= 3 && i < SZ - 3 && j < SZ - 3) return (k * SZ + j) * SZ + i; } return -1; };
  const blocked = (x, z) => { if (Math.hypot(x + 314, z - 1518) < 24) return true; const o = at(x, z); return o < 0 || (D[o] & 5) > 0; };
  const hard = (x, z) => { const o = at(x, z); return o < 0 || (D[o] & 1) > 0; };            // buildings, water, track: not just road
  const inPark = (x, z) => { const o = at(x, z); return o >= 0 && (D[o] & 3) === 2; };

  // ---- placement
  const T = { broad: [], fig: [], gum: [], palm: [], poin: [], shrub: [], flower: [], bed: [] };
  const put = (x, z, sp, k = 1, col) => { if (!blocked(x, z)) T[sp].push([x, z, k, col]); };
  const pick = (w) => { let t = r(); for (const k in w) { t -= w[k]; if (t <= 0) return k; } return 'broad'; };
  const STREET = { broad: 0.42, poin: 0.22, palm: 0.14, gum: 0.1, fig: 0.12 }, PARK = { broad: 0.45, fig: 0.14, palm: 0.12, poin: 0.12, gum: 0.17 }, BUSH = { gum: 0.55, broad: 0.45 }, GARDEN = { broad: 0.4, fig: 0.24, palm: 0.2, poin: 0.12, gum: 0.04 }, tipz = m.edge ?? 1e9;
  for (const t of S.trees) { if (far(t[0], t[1], t[0], t[1], 0)) continue; seed(t[0], t[1], 1); put(t[0], t[1], t[2] || pick(STREET), t[3] || 1); } for (const t of S.wet || []) T[t[2]].push([t[0], t[1], t[3]]);
  const scatter = (a, n, fn) => {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of a.p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
    for (let i = 0, tries = 0; i < n && tries < n * 6; tries++) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0); if (inPoly(a.p, x, z)) { fn(x, z); i++; } }
  };
  const spots = [], flocks = [], FLOWERS = [0xe0312c, 0xf6c21a, 0xd9368b, 0xf4f1e6, 0xf07d1a, 0x7d4fc4, 0xf48fb1, 0xc2185b];
  for (const a of S.areas) {
    if (farP(a.p, 8)) continue; seed(a.p[0][0], a.p[0][1], 2); const A = polyArea(a.p), roma = /Roma Street/.test(a.n || ''), garden = roma || /Botanic|South Bank/.test(a.n || '');
    if (a.k === 'wood') { scatter(a, Math.min(3000, A / 55), (x, z) => put(x, z, pick(z > tipz ? GARDEN : BUSH))); scatter(a, Math.min(1500, A / 90), (x, z) => put(x, z, 'shrub')); }
    else if (a.k === 'scrub') { scatter(a, Math.min(2000, A / 60), (x, z) => put(x, z, 'shrub')); scatter(a, Math.min(600, A / 260), (x, z) => put(x, z, pick(BUSH), 0.75)); }
    else if (a.k === 'grass') scatter(a, Math.min(300, A / 520), (x, z) => put(x, z, pick(PARK)));
    else if (a.k === 'park') {
      scatter(a, Math.min(4200, A / (roma ? 50 : garden ? (a.p[0][1] > tipz ? 125 : 95) : 150)), (x, z) => put(x, z, pick(garden && !roma ? GARDEN : PARK), garden ? 1.1 : 1));
      scatter(a, Math.min(1400, A / (garden ? 160 : 320)), (x, z) => put(x, z, 'shrub'));
      scatter(a, Math.min(roma ? 260 : garden ? 120 : 16, A / (garden ? 600 : 1500)), (x, z) => {         // flower beds
        const n = 12 + (r() * 14 | 0), R = 1.4 + r() * 2.8, c1 = FLOWERS[r() * 8 | 0], c2 = r() < 0.5 ? c1 : FLOWERS[r() * 8 | 0];
        for (let i = 0; i < n; i++) { const q = Math.sqrt(r()) * R, t = r() * 6.283; put(x + Math.cos(t) * q, z + Math.sin(t) * q, 'flower', 1, r() < 0.5 ? c1 : c2); }
      });
      scatter(a, Math.min(roma ? 110 : garden ? 70 : 26, A / (garden ? 700 : 1400)), (x, z) => {              // little groups of people
        if (blocked(x, z)) return; const n = 1 + (r() * 4 | 0); for (let i = 0; i < n; i++) spots.push([x + (r() - 0.5) * 2.2, z + (r() - 0.5) * 2.2]);
      });
      if (A > 14000) scatter(a, Math.min(4, 1 + A / 90000) | 0, (x, z) => flocks.push({ x, z, park: true }));
    }
  }
  // street trees: one species per street
  const LEAFY = { residential: 0.62, tertiary: 0.55, secondary: 0.5, primary: 0.42, unclassified: 0.5, living_street: 0.6, trunk: 0.25 };
  for (const rd of S.roads) {
    const pr = LEAFY[rd.k]; if (!pr || rd.br || rd.layer < 0 || farP(rd.p, 30)) continue; { const e = rd.p[rd.p.length - 1]; seed(rd.p[0][0] + e[0] * 0.37, rd.p[0][1] + e[1] * 0.37, 3); }
    const pts = resample(rd.p, 8), adel = rd.n === 'Adelaide Street', sp = adel ? 'fig' : pick(STREET), st = kerbOf(rd, S), off = rd.w / 2 + (st ? KERB[st].park + 0.25 + (st === 'city' || st === 'cityP' ? 0.75 : 0.65) : 2.6);
    for (let i = 1; i < pts.length - 1; i += 2) {
      const a = pts[i - 1], b = pts[i + 1]; let tx = b[0] - a[0], tz = b[1] - a[1]; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
      for (const s of [-1, 1]) if (r() < (adel ? 0.8 : pr)) { const j = (r() - 0.5) * 5, x = pts[i][0] - tz * off * s + tx * j, z = pts[i][1] + tx * off * s + tz * j; if (!hard(x, z)) T[sp].push([x, z, st === 'city' || st === 'cityP' ? 0.7 : 0.85]); }
    }
  }
  // gardens: Brisbane houses sit among trees, with a planted front yard facing the street
  const rgrid = RGRID || new Map(), fronts = [];
  if (!RGRID) for (const rd of S.roads) {
    if (rd.layer < 0 || rd.br || rd.w <= 4 || !LEAFY[rd.k]) continue; const st = kerbOf(rd, S), edge = rd.w / 2 + (st ? KERB[st].w : 2.5);
    for (const q of resample(rd.p, 6)) { const k = Math.floor(q[0] / 30) + ',' + Math.floor(q[1] / 30); let a = rgrid.get(k); if (!a) rgrid.set(k, a = []); a.push([q[0], q[1], edge]); }
  }
  RGRID = rgrid;
  const YARD = { broad: 0.34, poin: 0.16, palm: 0.2, gum: 0.14, fig: 0.16 };
  for (const b of S.buildings) {
    if (b.h > 10.5 || b.c === 'roof' || b.c === 'industrial' || b.c === 'retail' || b.c === 'commercial' || polyArea(b.p) > 420) continue;
    let cx = 0, cz = 0; b.p.forEach(q => { cx += q[0]; cz += q[1]; }); cx /= b.p.length; cz /= b.p.length; if (far(cx, cz, cx, cz, 70)) continue; seed(cx, cz, 4);
    for (let i = 0; i < 5; i++) { const t = r() * 6.283, q = 7.5 + r() * 9; put(cx + Math.cos(t) * q, cz + Math.sin(t) * q, pick(YARD), 0.7 + r() * 0.45); }
    for (let i = 0; i < 6; i++) { const t = r() * 6.283, q = 6 + r() * 7; put(cx + Math.cos(t) * q, cz + Math.sin(t) * q, 'shrub', 0.8); }
    let best = null, bd = 46; const gx = Math.floor(cx / 30), gz = Math.floor(cz / 30);
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const q of rgrid.get((gx + i) + ',' + (gz + j)) || []) { const d = Math.hypot(q[0] - cx, q[1] - cz); if (d < bd || (d === bd && best && q[2] > best[2])) { bd = d; best = q; } }      // where two streets meet, the wider one wins, whatever the order of the list
    if (!best) continue;
    const dx = (best[0] - cx) / bd, dz = (best[1] - cz) / bd, px = -dz, pz = dx; let f = 0, hwid = 0;
    for (const q of b.p) { f = Math.max(f, (q[0] - cx) * dx + (q[1] - cz) * dz); hwid = Math.max(hwid, Math.abs((q[0] - cx) * px + (q[1] - cz) * pz)); }
    const bound = bd - best[2] - 0.4, depth = bound - f; if (depth < 1.5) continue;
    const at2 = (a, sd) => [cx + dx * a + px * sd, cz + dz * a + pz * sd], c1 = FLOWERS[r() * 8 | 0], c2 = FLOWERS[r() * 8 | 0];
    for (let sd = -hwid + 0.5; sd < hwid - 0.3; sd += 1.25) if (r() < 0.72) { const q = at2(f + 0.75, sd); put(q[0], q[1], 'bed', 0.8 + r() * 0.4, r() < 0.65 ? c1 : c2); }      // beds against the front wall
    if (depth > 2.6) for (let sd = -hwid - 1; sd < hwid + 1; sd += 1.5) if (r() < 0.5) { const q = at2(bound - 0.85, sd); put(q[0], q[1], r() < 0.6 ? 'bed' : 'shrub', 0.75, r() < 0.5 ? c2 : c1); }
    for (let i = 0, n = depth > 5 ? 2 : 1; i < n; i++) if (r() < 0.8) { const q = at2(f + depth * (0.3 + r() * 0.45), (r() - 0.5) * 2 * (hwid + 1.5)); put(q[0], q[1], pick(YARD), 0.55 + r() * 0.3); }
    const kd = r();                                   // hedge or fence along the front boundary, with a gap for the gate and drive
    if (kd < 0.66) { const len = Math.min(15, hwid * 2 + 2.5) - 3.2, sd = (r() < 0.5 ? -1 : 1) * 1.6, q = at2(bound, sd); if (len > 2 && !hard(q[0], q[1])) fronts.push([q[0], q[1], Math.atan2(px, pz), len, kd < 0.3 ? 0 : kd < 0.5 ? 1 : 2]); }
  }

  if (SQ.only) { for (const sp in T) T[sp] = T[sp].filter(q => sqKey(q[0], q[1]) === SQ.only); const f = fronts.filter(q => sqKey(q[0], q[1]) === SQ.only); fronts.length = 0; fronts.push(...f); }      // a thing belongs to the square it stands in
  // ---- meshes
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Sc = new THREE.Vector3(), col = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);
  if (!KIT) leafUni.uLeaf.value = leafTexture();
  const mats = KIT?.mats || {}, GEO = KIT?.GEO || {
    broad: cluster(11, [[0, 0, 0, 0.78], [0.52, -0.2, 0.26, 0.5], [-0.46, -0.05, 0.3, 0.54], [0.04, -0.28, -0.56, 0.5], [0.1, 0.45, 0.04, 0.5], [-0.3, 0.3, -0.3, 0.42]]), fig: cluster(21, [[0, 0, 0, 0.8], [0.55, -0.1, 0.2, 0.6], [-0.5, -0.05, 0.3, 0.62], [0.05, -0.1, -0.6, 0.6], [0, 0.35, 0, 0.55]]),
    gum: cluster(31, [[0, 0.35, 0, 0.62, 1.1], [0.35, -0.25, 0.1, 0.5, 1], [-0.3, -0.4, -0.2, 0.45, 1]]), poin: cluster(41, [[0, 0, 0, 0.85, 0.36], [0.45, -0.06, 0.25, 0.55, 0.34], [-0.45, -0.05, -0.2, 0.58, 0.34]]),
    palm: palmCrown(), shrub: cluster(51, [[0, 0, 0, 0.8, 0.75], [0.5, -0.1, 0.2, 0.5, 0.75], [-0.4, -0.1, -0.3, 0.55, 0.75]], 0), flower: blob(61, 0, 0.6),
    bed: cluster(71, [[0, 0, 0, 0.55, 0.7], [0.55, -0.05, 0.25, 0.42, 0.7], [-0.45, -0.05, -0.3, 0.45, 0.7]], 0),
  };
  const LOW = KIT?.LOW || {       // far away: two or three plain lobes
    'green-broad': cluster(12, [[0.05, 0.12, 0, 0.92], [0.45, -0.22, 0.2, 0.6], [-0.42, -0.15, -0.1, 0.66]], 0), 'green-fig': cluster(22, [[0, 0.1, 0, 0.95], [0.5, -0.1, 0.1, 0.68], [-0.45, -0.1, -0.1, 0.7]], 0), 'green-gum': cluster(32, [[0, 0.3, 0, 0.68, 1.1], [0.1, -0.35, 0, 0.62, 1]], 0),
    'green-poin': cluster(42, [[0.1, 0, 0.05, 0.98, 0.36], [-0.4, -0.05, -0.15, 0.66, 0.34]], 0), 'green-shrub': blob(52, 0, 0.75), 'green-bed': blob(72, 0, 0.5),
  };
  const nTrunk = T.broad.length + T.fig.length + T.gum.length + T.palm.length + T.poin.length;
  const tg = KIT?.tg || new THREE.CylinderGeometry(0.72, 1, 1, 6); if (!KIT) tg.translate(0, 0.5, 0);
  const trunk = new THREE.InstancedMesh(tg, mats.trunk || (mats.trunk = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 })), nTrunk); let ti = 0;
  const counts = {};
  const pad = { broad: 0.5, fig: 0.9, gum: 0.5, palm: 0.4, poin: 0.5, shrub: 0.5, flower: 0.2, bed: 0.2 }; counts.offRoad = 0;
  for (const sp of Object.keys(T)) { const n = T[sp].length; T[sp] = T[sp].filter(q => !onCarriageway(S, q[0], q[1], pad[sp])); counts.offRoad += n - T[sp].length; }      // nothing grows in the road
  for (const sp of Object.keys(T)) {
    const list = T[sp]; counts[sp] = list.length; if (!list.length) continue;
    let mat = mats[sp]; if (!mat) { mat = mats[sp] = sp === 'flower' || sp === 'bed' ? new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }) : leaf(sp !== 'palm'); if (sp === 'palm') mat.side = THREE.DoubleSide; }
    const mesh = new THREE.InstancedMesh(GEO[sp], mat, list.length);
    list.forEach((t, i) => {
      const x = t[0], z = t[1], k = t[2], y = hAt(x, z); seed(x, z, 5); let h, w, th = 0, tr = 0.25, tc = 0x4a3b2e, cy, sy;
      if (sp === 'broad') { h = (7 + r() * 6) * k; w = (5.5 + r() * 3.5) * k; th = h * 0.5; cy = h * 0.66; sy = h * 0.52; col.setHSL(0.28 + r() * 0.07, 0.5 + r() * 0.2, 0.06 + r() * 0.05); }
      else if (sp === 'fig') { h = (12 + r() * 5) * k; w = (12 + r() * 6) * k; th = h * 0.5; tr = 0.75; cy = h * 0.62; sy = h * 0.5; col.setHSL(0.31 + r() * 0.05, 0.55 + r() * 0.15, 0.045 + r() * 0.03); }
      else if (sp === 'gum') { h = (13 + r() * 9) * k; w = (5 + r() * 2.5) * k; th = h * 0.7; tr = 0.24; tc = 0xb9b1a0; cy = h * 0.72; sy = h * 0.3; col.setHSL(0.25 + r() * 0.05, 0.3 + r() * 0.14, 0.08 + r() * 0.05); }
      else if (sp === 'palm') { h = (7 + r() * 8) * k; w = 5.6 + r() * 1.6; th = h; tr = 0.2; tc = 0x7c7265; cy = h; sy = w / 2; col.setHSL(0.27 + r() * 0.05, 0.55, 0.08 + r() * 0.05); }
      else if (sp === 'poin') { h = (6 + r() * 2.5) * k; w = (10 + r() * 4) * k; th = h * 0.75; tr = 0.3; cy = h * 0.86; sy = w / 2; const kf = r(); if (kf < 0.16) col.setHSL(0.015 + r() * 0.02, 0.8, 0.22 + r() * 0.08); else if (kf < 0.4) col.setHSL(0.735 + r() * 0.03, 0.42, 0.3 + r() * 0.1); else col.setHSL(0.29 + r() * 0.05, 0.55, 0.07 + r() * 0.04); }
      else if (sp === 'shrub') { h = (0.9 + r() * 1.1) * k; w = (1.3 + r() * 1.6) * k; cy = h * 0.45; sy = h * 0.6; col.setHSL(0.27 + r() * 0.09, 0.45 + r() * 0.25, 0.055 + r() * 0.05); }
      else if (sp === 'bed') { h = 0.55; w = (1.5 + r() * 0.6) * k; cy = 0.2; sy = 0.42; col.setHex(t[3]); }
      else { h = 0.5; w = 0.7 + r() * 0.5; cy = 0.22; sy = 0.3; col.setHex(t[3]); }
      Q.setFromAxisAngle(UP, r() * 6.283);
      M.compose(P.set(x, y + cy, z), Q, Sc.set(w / 2, sy, w / 2)); mesh.setMatrixAt(i, M); mesh.setColorAt(i, col);
      if (th) { M.compose(P.set(x, y - 0.3, z), Q, Sc.set(tr, th + 0.3, tr)); trunk.setMatrixAt(ti, M); trunk.setColorAt(ti++, col.setHex(tc)); }
    });
    mesh.castShadow = sp !== 'flower' && sp !== 'shrub' && sp !== 'bed'; mesh.receiveShadow = true; mesh.userData.cuttable = true; mesh.name = 'green-' + sp; scene.add(mesh);
  }
  trunk.count = ti; trunk.name = 'green-trunk'; trunk.castShadow = true; trunk.userData.cuttable = true; if (ti) scene.add(trunk);
  // front hedges and fences
  const bx = KIT?.bx || new THREE.BoxGeometry(1, 1, 1), hedges = fronts.filter(f => f[4] === 0), fences = fronts.filter(f => f[4] !== 0);
  const hm = new THREE.InstancedMesh(bx, mats.hedge || (mats.hedge = leaf(false)), hedges.length), fm = new THREE.InstancedMesh(bx, mats.fence || (mats.fence = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 })), fences.length);
  hedges.forEach((f, i) => { seed(f[0], f[1], 6); Q.setFromAxisAngle(UP, f[2]); const hh = 0.8 + r() * 0.6; M.compose(P.set(f[0], hAt(f[0], f[1]) + hh / 2 - 0.05, f[1]), Q, Sc.set(0.75 + r() * 0.3, hh, f[3])); hm.setMatrixAt(i, M); hm.setColorAt(i, col.setHSL(0.28 + r() * 0.06, 0.5, 0.06 + r() * 0.04)); });
  fences.forEach((f, i0) => { const i = Math.abs(Math.round(f[0]) * 7 + Math.round(f[1]) * 13); Q.setFromAxisAngle(UP, f[2]); const hh = f[4] === 1 ? 0.95 : 1.25; M.compose(P.set(f[0], hAt(f[0], f[1]) + hh / 2 - 0.05, f[1]), Q, Sc.set(0.07, hh, f[3])); fm.setMatrixAt(i0, M); fm.setColorAt(i0, col.setHex(f[4] === 1 ? [0xf2efe6, 0xe9e2cf, 0xdfe6e2][i % 3] : [0x8a6a4a, 0x6f5a45, 0x9a8b78][i % 3])); });
  hm.name = 'green-hedge'; fm.name = 'green-fence'; for (const mm of [hm, fm]) { mm.receiveShadow = true; mm.userData.cuttable = true; if (mm.count) scene.add(mm); }
  KIT = { GEO, LOW, tg, bx, mats }; if (SQ.only) return null;      // one square: only its meshes are wanted
  counts.hedges = hedges.length; counts.fences = fences.length;

  // ---- birds: flocks circling over the parks and the river
  r = rng(2027); for (let i = 0; i < 6; i++) flocks.push({ x: m.xmin + 300 + r() * (m.xmax - m.xmin - 600), z: m.zmin + 300 + r() * (m.zmax - m.zmin - 600) });
  const KINDS = [[0xf4f2ea, 1.5, 5, 0.9], [0x2f9d4a, 0.75, 13, 1.7], [0x17181a, 1.05, 7, 1.1], [0xe9e9e4, 0.9, 8, 1.2]];   // ibis, lorikeet, crow, corella: colour, size, flap rate, speed
  const birds = [];
  flocks.forEach((f, fi) => { seed(f.x, f.z, 7);
    const K = KINDS[f.park ? (r() * 4 | 0) : (r() < 0.5 ? 0 : 2)], n = 5 + (r() * 12 | 0); f.R = 25 + r() * 70; f.w = (r() < 0.5 ? -1 : 1) * K[3] * 11 / f.R; f.y = hAt(f.x, f.z) + 16 + r() * 30; f.th = r() * 6.283;
    for (let i = 0; i < n; i++) birds.push({ f, K, ph: (r() - 0.5) * 0.7, dr: (r() - 0.5) * 12, dy: (r() - 0.5) * 6, s: r() * 6.283 });
  });
  const bm = new THREE.InstancedMesh(birdGeo(), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, side: THREE.DoubleSide }), birds.length);
  birds.forEach((b, i) => bm.setColorAt(i, col.setHex(b.K[0]))); bm.frustumCulled = false; scene.add(bm);
  function update(dt, t) {
    for (const f of flocks) { f.th += f.w * dt; }
    birds.forEach((b, i) => {
      const f = b.f, a = f.th + b.ph, R = f.R + b.dr + Math.sin(t * 0.3 + b.s) * 4, s = b.K[1];
      P.set(f.x + Math.cos(a) * R, f.y + b.dy + Math.sin(t * 0.6 + b.s) * 1.8, f.z + Math.sin(a) * R);
      Q.setFromAxisAngle(UP, Math.atan2(-Math.sin(a) * f.w, Math.cos(a) * f.w));
      M.compose(P, Q, Sc.set(s, s * (0.15 + 0.75 * Math.sin(t * b.K[2] + b.s)), s)); bm.setMatrixAt(i, M);
    });
    bm.instanceMatrix.needsUpdate = true;
  }
  update(0, 0);
  counts.birds = birds.length; counts.trees = nTrunk;
  return { update, counts, LOW, inPark, blocked, spots };
}
