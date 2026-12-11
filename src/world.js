// Static world: terrain, ground paint, roads, buildings, water, trees.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildBuildings, buildingUniforms } from './buildings.js';
export { buildingUniforms };

export const W = { meta: null, H: null, H0: null };

function decodeGrid(b64) {
  const bin = atob(b64), n = bin.length / 2, a = new Float32Array(n);
  for (let i = 0; i < n; i++) { let v = bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8); if (v > 32767) v -= 65536; a[i] = v / 10; }
  return a;
}
function sampleGrid(G, x, z) {
  const m = W.meta;
  let fx = (x - m.xmin) / m.cell, fz = (z - m.zmin) / m.cell;
  fx = Math.min(Math.max(fx, 0), m.nx - 1.001); fz = Math.min(Math.max(fz, 0), m.nz - 1.001);
  const i = fx | 0, j = fz | 0, a = fx - i, b = fz - j, o = j * m.nx + i;
  return G[o] * (1 - a) * (1 - b) + G[o + 1] * a * (1 - b) + G[o + m.nx] * (1 - a) * b + G[o + m.nx + 1] * a * b;
}
export const hAt = (x, z) => sampleGrid(W.H, x, z);
export const hAt0 = (x, z) => sampleGrid(W.H0, x, z);

export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function inPoly(p, x, z) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
  }
  return c;
}

// ------------------------------------------------------------------ ground paint
const AREA_COL = { park: '#4c7238', grass: '#587c3c', pitch: '#4f8a40', wood: '#3e6a34', scrub: '#58764a', water: '#2c5568', pool: '#4fb2d4', railway: '#6b655d', construction: '#a8926f' };
function paintGround(scene, S) {
  const m = W.meta, SZ = 4096, c = document.createElement('canvas'); c.width = c.height = SZ;
  const g = c.getContext('2d'), sx = SZ / (m.xmax - m.xmin), sz = SZ / (m.zmax - m.zmin);
  const X = x => (x - m.xmin) * sx, Z = z => (z - m.zmin) * sz;
  g.fillStyle = '#7d796f'; g.fillRect(0, 0, SZ, SZ);
  const poly = p => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(X(q[0]), Z(q[1])) : g.moveTo(X(q[0]), Z(q[1]))); g.closePath(); };
  const order = ['railway', 'construction', 'grass', 'park', 'scrub', 'wood', 'pitch', 'water', 'pool'];
  for (const k of order) { g.fillStyle = AREA_COL[k]; for (const a of S.areas) if (a.k === k) { poly(a.p); g.fill(); } }
  // house yards: soft green under small buildings so suburbs do not read as bare concrete
  g.fillStyle = 'rgba(96,128,66,.55)';
  for (const b of S.buildings) if (b.h < 9 && (b.c === 'house' || b.c === 'detached' || b.c === 'residential' || b.c === '')) {
    let cx = 0, cz = 0; b.p.forEach(q => { cx += q[0]; cz += q[1]; }); cx /= b.p.length; cz /= b.p.length;
    g.beginPath(); g.arc(X(cx), Z(cz), 17 * sx, 0, 7); g.fill();
  }
  // footpath / kerb casing under roads
  g.lineCap = 'round'; g.lineJoin = 'round';
  const stroke = (r, w, col) => { g.strokeStyle = col; g.lineWidth = w * sx; g.beginPath(); r.p.forEach((q, i) => i ? g.lineTo(X(q[0]), Z(q[1])) : g.moveTo(X(q[0]), Z(q[1]))); g.stroke(); };
  for (const r of S.roads) if (!r.br && r.w > 4 && (r.k === 'residential' || r.k === 'tertiary' || r.k === 'unclassified' || r.k === 'living_street' || r.k === 'secondary')) stroke(r, r.w + 12, '#465f33');
  for (const r of S.roads) if (!r.br && r.w > 4) stroke(r, r.w + 5, '#aaa69d');
  for (const r of S.roads) if (!r.br && r.w > 3) stroke(r, r.w, '#45464a');
  // ballast stain along the railway
  for (const r of S.rails) if (r.kind !== 'tunnel') stroke(r, 6.5, '#6f685f');
  // speckle
  const rnd = rng(7); g.globalAlpha = .05;
  for (let i = 0; i < 160000; i++) { g.fillStyle = rnd() < .5 ? '#000' : '#fff'; g.fillRect(rnd() * SZ, rnd() * SZ, 1 + rnd() * 3, 1 + rnd() * 3); }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.flipY = false;
  // street-light spill for the night view
  const c2 = document.createElement('canvas'); c2.width = c2.height = 1024; const g2 = c2.getContext('2d'), k = 1024 / SZ;
  g2.fillStyle = '#000'; g2.fillRect(0, 0, 1024, 1024); g2.filter = 'blur(3px)'; g2.lineCap = g2.lineJoin = 'round'; g2.strokeStyle = 'rgb(150,105,60)';
  for (const r of S.roads) if (!r.br && r.w > 4.5 && !(r.layer < 0)) { g2.lineWidth = (r.w + 16) * sx * k; g2.beginPath(); r.p.forEach((q, i) => i ? g2.lineTo(X(q[0]) * k, Z(q[1]) * k) : g2.moveTo(X(q[0]) * k, Z(q[1]) * k)); g2.stroke(); }
  paintGround.glow = new THREE.CanvasTexture(c2); paintGround.glow.colorSpace = THREE.SRGBColorSpace; paintGround.glow.flipY = false;
  return t;
}

function lowerWater(S) {
  const m = W.meta;
  for (const a of S.areas) if (a.k === 'water' || a.k === 'pool') {      // rivers sit at sea level, ponds at the level of their lowest bank
    let lo = 1e9, hi = -1e9; for (const q of a.p) { const h = hAt0(q[0], q[1]); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    a.wy = a.k === 'pool' ? hi + 0.1 : lo < 2.5 ? 0.25 : lo - 0.25;      // swimming pools are too small for the terrain grid: lay them on the ground
  }
  for (const a of S.areas) if (a.k === 'water') {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const q of a.p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
    const i0 = Math.max(0, Math.floor((x0 - m.xmin) / m.cell)), i1 = Math.min(m.nx - 1, Math.ceil((x1 - m.xmin) / m.cell));
    const j0 = Math.max(0, Math.floor((z0 - m.zmin) / m.cell)), j1 = Math.min(m.nz - 1, Math.ceil((z1 - m.zmin) / m.cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (inPoly(a.p, m.xmin + i * m.cell, m.zmin + j * m.cell)) W.H[j * m.nx + i] = Math.min(W.H[j * m.nx + i], a.wy - 1.3);
    }
  }
}

function buildTerrain(scene, S) {
  const m = W.meta, n = m.nx * m.nz;
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  for (let j = 0; j < m.nz; j++) for (let i = 0; i < m.nx; i++) {
    const o = j * m.nx + i;
    pos[o * 3] = m.xmin + i * m.cell; pos[o * 3 + 1] = W.H[o]; pos[o * 3 + 2] = m.zmin + j * m.cell;
    uv[o * 2] = i / (m.nx - 1); uv[o * 2 + 1] = j / (m.nz - 1);
  }
  const idx = new Uint32Array((m.nx - 1) * (m.nz - 1) * 6); let k = 0;
  for (let j = 0; j < m.nz - 1; j++) for (let i = 0; i < m.nx - 1; i++) {
    const a = j * m.nx + i, b = a + 1, c = a + m.nx, d = c + 1;
    idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ map: paintGround(scene, S), roughness: 1, metalness: 0 });
  mat.emissiveMap = paintGround.glow; mat.emissive = new THREE.Color(1, 1, 1); mat.emissiveIntensity = 0; nightGlow.push([mat, 0.55]);
  const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; mesh.name = 'terrain';
  scene.add(mesh);
  // skirt so the diorama reads as a cut block of city
  const base = new THREE.Mesh(new THREE.BoxGeometry(m.xmax - m.xmin, 60, m.zmax - m.zmin), new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 1 }));
  base.position.set((m.xmin + m.xmax) / 2, -31.2, (m.zmin + m.zmax) / 2); scene.add(base);
  return mesh;
}

// ------------------------------------------------------------------ water
function buildWater(scene, S) {
  const parts = [];
  for (const a of S.areas) if (a.k === 'water' || a.k === 'pool') {
    const g = new THREE.ShapeGeometry(new THREE.Shape(a.p.map(q => new THREE.Vector2(q[0], -q[1])))); g.rotateX(-Math.PI / 2); g.translate(0, a.wy - 0.25, 0); parts.push(g);
  }
  if (!parts.length) return;
  const geo = mergeGeometries(parts);
  const mat = new THREE.MeshPhysicalMaterial({ color: 0x24505e, roughness: 0.06, metalness: 0.0, ior: 1.33, reflectivity: 1, envMapIntensity: 1.4 });
  const mesh = new THREE.Mesh(geo, mat); mesh.position.y = 0.25; mesh.receiveShadow = true; scene.add(mesh);
}

// ------------------------------------------------------------------ roads
function roadTexture(marked) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#3f4044'; g.fillRect(0, 0, 128, 256);
  const r = rng(marked ? 3 : 5);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${r() < .5 ? '0,0,0' : '255,255,255'},${.03 + r() * .05})`; g.fillRect(r() * 128, r() * 256, 1 + r() * 2, 1 + r() * 3); }
  if (marked) {
    g.fillStyle = '#e6e3d6'; g.fillRect(4, 0, 2, 256); g.fillRect(122, 0, 2, 256);
    g.fillRect(63, 20, 2, 96); // dashed centre line
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
const RANK = { motorway: 9, trunk: 8, primary: 7, secondary: 6, tertiary: 5, busway: 5, residential: 3, unclassified: 3, service: 2 };
export const nightGlow = [];   // [material, emissive strength at night]
export const roadLift = (k, i) => 0.2 + (RANK[k] || 1) * 0.035 + (i % 7) * 0.006;   // each road sits at its own level so crossings do not flicker
export function resample(p, step) {
  const out = [p[0]];
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / step));
    for (let k = 1; k <= n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  }
  return out;
}
function buildRoads(scene, S) {
  const groups = { marked: [], plain: [], path: [] };
  const MARK = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'busway']);
  const PATH = new Set(['footway', 'cycleway', 'path', 'steps', 'pedestrian']);
  let ri = -1;
  for (const r of S.roads) {
    ri++;
    const grp = PATH.has(r.k) ? groups.path : MARK.has(r.k) ? groups.marked : groups.plain;
    const pts = resample(r.p, 5), n = pts.length, hw = r.w / 2, lift = roadLift(r.k, ri);
    let y0 = 0, y1 = 0, total = 0;
    if (r.br) {
      y0 = hAt0(pts[0][0], pts[0][1]); y1 = hAt0(pts[n - 1][0], pts[n - 1][1]);
      for (let i = 1; i < n; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    }
    let d = 0; const base = grp.length / 8; // 8 floats per vertex
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      let tx = b[0] - a[0], tz = b[1] - a[1]; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
      if (i) d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      for (const s of [-1, 1]) {
        const x = pts[i][0] - tz * hw * s, z = pts[i][1] + tx * hw * s;
        let y;
        if (r.br) { const f = total ? d / total : 0; y = Math.max(y0 + (y1 - y0) * f, hAt(x, z)) + 0.5; }
        else y = Math.max(hAt(x, z), hAt(pts[i][0], pts[i][1])) + lift;
        grp.push(x, y, z, 0, 1, 0, s < 0 ? 0 : 1, d / 12);
      }
    }
    grp.idx = grp.idx || [];
    for (let i = 0; i < n - 1; i++) { const o = base + i * 2; grp.idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  }
  const mk = (arr, mat) => {
    if (!arr.length) return;
    const f = new Float32Array(arr), ib = new THREE.InterleavedBuffer(f, 8), geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0));
    geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(ib, 3, 3));
    geo.setAttribute('uv', new THREE.InterleavedBufferAttribute(ib, 2, 6));
    geo.setIndex(arr.idx);
    const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; mesh.userData.cuttable = true; scene.add(mesh);
  };
  const o = { roughness: .93, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, emissive: new THREE.Color(1, 0.7, 0.4), emissiveIntensity: 0 };
  const t1 = roadTexture(false), t2 = roadTexture(true), m1 = new THREE.MeshStandardMaterial({ ...o, map: t1, emissiveMap: t1 }), m2 = new THREE.MeshStandardMaterial({ ...o, map: t2, emissiveMap: t2, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  nightGlow.push([m1, 0.5], [m2, 0.5]);
  mk(groups.plain, m1);
  mk(groups.marked, m2);
  mk(groups.path, new THREE.MeshStandardMaterial({ ...o, color: 0xb9b4a8, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
}

export async function buildWorld(scene) {
  const S = await (await fetch('data/scene.json')).json();
  W.meta = S.meta; W.H = decodeGrid(S.height); W.H0 = decodeGrid(S.height0);
  lowerWater(S);
  const terrain = buildTerrain(scene, S);
  buildWater(scene, S);
  buildRoads(scene, S);
  const b = buildBuildings(scene, S);
  return { S, terrain, buildings: b };
}
