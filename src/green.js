// Greenery: trees by species, shrubs, flower beds, birds, and where people gather in parks.
import { canopyNear, deepWood } from './canopy.js';
import { onIsland } from './islands.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { openLawns } from './parkland.js';
import { more } from './nearby.js';
import { treeGeo, treeLow, treeMat } from './trees.js';
import { BEDS } from './terminals.js';
import { SQ, sqKey, sqBox } from './squares.js';
import { bridgeDecks } from './roadfix.js';
import { nearMap, W, grounds, outside, hAt, rng, seedAt, resample, kerbOf, KERB, onCarriageway } from './world.js';

const inPoly = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const polyArea = p => { let A = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; A += p[i][0] * q[1] - q[0] * p[i][1]; } return Math.abs(A) / 2; };

function blob(seed, detail = 1, sy = 0.85, tint = 0.5) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, r = rng(seed), memo = new Map();
  for (let i = 0; i < p.count; i++) {   // same bump for coincident corners, so the blob stays closed
    const k = p.getX(i).toFixed(3) + p.getY(i).toFixed(3) + p.getZ(i).toFixed(3); let s = memo.get(k); if (!s) memo.set(k, s = 0.78 + r() * 0.44);
    p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * sy, p.getZ(i) * s);
  }
  g.deleteAttribute('uv'); const nm = g.attributes.normal, v = new THREE.Vector3();      // rounded normals, so a crown shades as one soft mass
  for (let i = 0; i < p.count; i++) { v.set(p.getX(i), p.getY(i) / sy, p.getZ(i)).normalize(); nm.setXYZ(i, v.x, v.y, v.z); }
  const pt = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) pt[i * 2 + 1] = tint; g.setAttribute('aPT', new THREE.BufferAttribute(pt, 2));
  return g;
}
function cluster(seed, parts, fine = 1) {   // parts: [x, y, z, scale, sy]; the first lobe is the finest
  return mergeGeometries(parts.map((q, i) => { const g = blob(seed + i * 17, i ? 0 : fine, q[4] || 0.85, 0.35 + ((seed * 31 + i * 57) % 10) / 33); g.scale(q[3], q[3], q[3]); g.translate(q[0], q[1], q[2]); return g; }));
}
// A limb: a bent, tapering tube of wood from the top of the trunk out into a clump of leaves.
function limb(a, b, rad, r) {
  const S = 5, N = 5, pos = [], nrm = [], pt = [], c = [a[0] + (b[0] - a[0]) * (0.2 + r() * 0.2) + (r() - 0.5) * 0.1, a[1] + (b[1] - a[1]) * 0.72, a[2] + (b[2] - a[2]) * (0.2 + r() * 0.2) + (r() - 0.5) * 0.1], ring = [];
  const at = t => [0, 1, 2].map(k => (1 - t) * (1 - t) * a[k] + 2 * t * (1 - t) * c[k] + t * t * b[k]);
  for (let k = 0; k <= N; k++) {
    const t = k / N, P = at(t), P2 = at(Math.min(1, t + 0.02)), P1 = at(Math.max(0, t - 0.02)), T = new THREE.Vector3(P2[0] - P1[0], P2[1] - P1[1], P2[2] - P1[2]).normalize(), U = new THREE.Vector3(1, 0, 0).cross(T); if (U.lengthSq() < 0.01) U.set(0, 0, 1).cross(T); U.normalize(); const V = T.clone().cross(U), R = rad * (1 - 0.68 * t), row = [];
    for (let i = 0; i < S; i++) { const an = i / S * 6.283, cx = Math.cos(an), sx = Math.sin(an), n = [U.x * cx + V.x * sx, U.y * cx + V.y * sx, U.z * cx + V.z * sx]; row.push([[P[0] + n[0] * R, P[1] + n[1] * R, P[2] + n[2] * R], n]); }
    ring.push(row);
  }
  for (let k = 0; k < N; k++) for (let i = 0; i < S; i++) { const j = (i + 1) % S; for (const q of [ring[k][i], ring[k][j], ring[k + 1][i], ring[k][j], ring[k + 1][j], ring[k + 1][i]]) { pos.push(...q[0]); nrm.push(...q[1]); pt.push(1, 0); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('aPT', new THREE.Float32BufferAttribute(pt, 2)); return g;
}
// The crown of a tree seen close: every lobe is a full heart with smaller clumps of leaves standing out all round it, each a little different
// in shade, and a limb runs to it from the top of the trunk (`base`, in the crown's own measure). The outline is the one the lobes give.
function crown(seed, parts, base = -0.3, limbR = 0.07, sub = 4) {
  const r = rng(seed * 13 + 5), gs = [];
  parts.forEach((q, i) => {
    const [x, y, z, s] = q, sy = q[4] || 0.85, core = blob(seed + i * 17, i ? 0 : 1, sy, 0.3 + r() * 0.3); core.scale(s * 0.8, s * 0.8, s * 0.8); core.translate(x, y, z); gs.push(core);
    for (let k = 0; k < sub; k++) {
      const a = (k + r()) / sub * 6.283, el = -0.3 + r() * 1.2, ce = Math.cos(el), ss = s * (0.36 + r() * 0.2), R = s * 0.72, g = blob(seed + i * 17 + k * 5 + 1, 0, sy, r());
      g.scale(ss, ss, ss); g.translate(x + Math.cos(a) * ce * R, y + Math.sin(el) * R * sy, z + Math.sin(a) * ce * R); gs.push(g);
    }
    gs.push(limb([0, base, 0], [x * 0.92, y - s * sy * 0.25, z * 0.92], limbR * (i ? 0.6 : 0.8), r));
  });
  const g = mergeGeometries(gs), p = g.attributes.position, nm = g.attributes.normal, pt = g.attributes.aPT, v = new THREE.Vector3(), w = new THREE.Vector3();      // leaves shade partly as one mass, so the crown holds together
  for (let i = 0; i < p.count; i++) if (pt.getX(i) < 0.5) { v.fromBufferAttribute(nm, i); w.fromBufferAttribute(p, i).normalize(); v.multiplyScalar(0.6).addScaledVector(w, 0.4).normalize(); nm.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
// A trunk: wider at the foot where the roots begin, tapering, and never quite straight.
function trunkGeo() {
  const R = [[0, 1.75, 0, 0], [0.025, 1.3, 0, 0], [0.09, 1.02, 0.12, 0.05], [0.28, 0.93, 0.5, 0.2], [0.52, 0.85, 0.45, -0.3], [0.78, 0.77, 0.12, -0.2], [1, 0.7, 0, 0]], S = 8, pos = [], nrm = [];
  const P = (k, i) => { const a = i / S * 6.283; return [Math.cos(a) * R[k][1] + R[k][2], R[k][0], Math.sin(a) * R[k][1] + R[k][3], Math.cos(a), Math.sin(a)]; };
  for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < S; i++) for (const q of [P(k, i), P(k + 1, i), P(k, i + 1), P(k, i + 1), P(k + 1, i), P(k + 1, i + 1)]) { pos.push(q[0], q[1], q[2]); nrm.push(q[3], 0.12, q[4]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); return g;
}
// Bark: rough dark trunks are furrowed up and down; smooth pale ones (gums) are blotched where the old bark has shed.
function barkMat() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uLeaf = leafUni.uLeaf;
    sh.vertexShader = 'varying vec4 vBk;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vBk = vec4(position, 0.0);
      #ifdef USE_INSTANCING
      vBk.w = (modelMatrix * instanceMatrix * vec4(position, 1.0)).y;
      #endif`);
    sh.fragmentShader = 'uniform sampler2D uLeaf; varying vec4 vBk;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float bu = atan(vBk.z, vBk.x) / 6.2832, b1 = texture2D(uLeaf, vec2(bu * 2.0, vBk.w * 0.1)).g, b2 = texture2D(uLeaf, vec2(bu + 0.3, vBk.w * 0.04)).g, b3 = texture2D(uLeaf, vec2(bu * 4.0, vBk.w * 0.22)).r;
      float pale = smoothstep(0.16, 0.34, dot(diffuseColor.rgb, vec3(0.3333)));
      vec3 rough = diffuseColor.rgb * (0.5 + 1.0 * b1) * (0.7 + 0.6 * b3), smooth_ = diffuseColor.rgb * (0.86 + 0.24 * b1);
      smooth_ = mix(smooth_, smooth_ * vec3(0.66, 0.66, 0.72), smoothstep(0.34, 0.46, b2)); smooth_ = mix(smooth_, smooth_ * vec3(1.12, 1.0, 0.78), smoothstep(0.24, 0.14, b2));
      diffuseColor.rgb = mix(rough, smooth_, pale) * (0.6 + 0.4 * smoothstep(0.0, 0.14, vBk.y));`);
  };
  return m;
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
function leaf(cut = true, por = 0.4, bark = 0x4a3b2e) {       // foliage: clumps of leaves with gaps between, leaf-dappled colour, lighter towards the top, ragged outline; the limbs are wood
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, side: cut ? THREE.DoubleSide : THREE.FrontSide }), rag = { value: cut ? 1 : 0 }, uPor = { value: por }, uBark = { value: new THREE.Color(bark) };
  m.onBeforeCompile = sh => {
    sh.uniforms.uLeaf = leafUni.uLeaf; sh.uniforms.uRag = rag; sh.uniforms.uPor = uPor; sh.uniforms.uBark = uBark;
    sh.vertexShader = 'attribute vec2 aPT; varying vec3 vLp; varying vec2 vPT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLp = position; vPT = aPT;');
    sh.fragmentShader = 'uniform sampler2D uLeaf; uniform float uRag, uPor; uniform vec3 uBark; varying vec3 vLp; varying vec2 vPT;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 lw = pow(abs(normalize(vLp)), vec3(4.0)); lw /= lw.x + lw.y + lw.z;      // blend three square-on views, so there are no seams or stretching
      vec2 lt = texture2D(uLeaf, vLp.zy * 1.5 + 0.13).rg * lw.x + texture2D(uLeaf, vLp.xz * 1.5 + 0.41).rg * lw.y + texture2D(uLeaf, vLp.xy * 1.5 + 0.77).rg * lw.z;
      float fine = (texture2D(uLeaf, vLp.zy * 4.6).r * lw.x + texture2D(uLeaf, vLp.xz * 4.6).r * lw.y + texture2D(uLeaf, vLp.xy * 4.6).r * lw.z) * 0.65 + lt.r * 0.35, clump = lt.g, wood = step(0.5, vPT.x);
      if (wood > 0.5) diffuseColor.rgb = uBark * (0.55 + 0.9 * texture2D(uLeaf, vec2(atan(vLp.z, vLp.x) * 0.6, vLp.y * 0.5)).g);
      else {
        diffuseColor.rgb *= (0.42 + 1.35 * clump) * (0.6 + 0.85 * fine) * (0.72 + 0.42 * smoothstep(-0.7, 0.8, vLp.y));
        diffuseColor.rgb *= mix(vec3(0.8, 0.92, 0.98), vec3(1.26, 1.14, 0.84), vPT.y);          // each clump its own green: some older and darker, some fresh
        if (!gl_FrontFacing) diffuseColor.rgb *= 0.5;                                        // the shaded inside of the crown, seen through the gaps
      }`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (uRag > 0.5 && wood < 0.5) {
        float rim = 1.0 - abs(dot(normal, normalize(vViewPosition))), nearK = 1.0 - smoothstep(160.0, 420.0, length(vViewPosition));
        if (rim > 0.34 + 0.35 * clump + 0.5 * fine) discard;
        if (clump * 0.7 + fine * 0.5 < uPor * nearK * (0.7 + 0.5 * rim)) discard;          // gaps between the sprays of leaves: sky, limbs and the far side show through
      }`);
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

let MASK = null, KIT = null;      // kept after the first build, for building one map square again: the blocked-ground mask, and the shared shapes and materials
export function buildGreen(scene, S) {
  let r = rng(2026); const seed = (x, z, k) => { r = rng(seedAt(x, z, k)); }, SZ = 2048, GS = grounds(), GR = GS.map(g => g.meta), D = MASK || new Uint8Array(SZ * SZ / 2 * GR.length), look = o => D[o >> 1] >> ((o & 1) << 2) & 15, m = W.meta;
  const B = SQ.only ? sqBox(SQ.only) : null, far = (x0, z0, x1, z1, pad) => B && (x1 < B.x0 - pad || x0 > B.x1 + pad || z1 < B.z0 - pad || z0 > B.z1 + pad), farP = (p, pad) => { if (!B) return false; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); } return far(x0, z0, x1, z1, pad); };      // when one square is built, things that cannot reach it are skipped
  // ---- mask: red = blocked (building, road, track, water), green = park
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });      // one canvas for all sections
  if (!MASK) c.width = c.height = SZ; if (!MASK) GR.forEach((m, mi) => {
  const sx = SZ / (m.xmax - m.xmin), sz = SZ / (m.zmax - m.zmin), X = x => (x - m.xmin) * sx, Z = z => (z - m.zmin) * sz;
  const nr = nearMap(m), path = (p, close) => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(X(q[0]), Z(q[1])) : g.moveTo(X(q[0]), Z(q[1]))); if (close) g.closePath(); };
  g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, SZ, SZ); g.globalCompositeOperation = 'lighter'; g.lineCap = g.lineJoin = 'round';
  g.fillStyle = '#00ff00'; for (const a of S.areas) if (a.k === 'park' && nr(a.p)) { path(a.p, true); g.fill(); }
  g.fillStyle = g.strokeStyle = '#ff0000';
  for (const a of S.areas) if ((a.k === 'water' || a.k === 'pitch' || a.k === 'pool' || a.k === 'construction' || a.k === 'dry' || a.k === 'railway' || a.k === 'parking' || a.k === 'sand') && nr(a.p)) { path(a.p, true); g.fill(); }
  g.lineWidth = 3 * sx; for (const b of S.buildings) if (nr(b.p, 1)) { path(b.p, true); g.fill(); g.stroke(); }
  for (const pl of S.platforms) { path(pl.p, true); g.fill(); } for (const p of S.bare || []) { path(p, true); g.fill(); g.stroke(); }      // and what is built by hand: no trees through it
  for (const [id, x, z] of BEDS) { path(Array.from({ length: 10 }, (_, i) => [x + Math.cos(i * 0.628) * (id === 'rosettes' ? 4 : 7), z + Math.sin(i * 0.628) * (id === 'rosettes' ? 4 : 7)]), true); g.fill(); }      // nor through the modelled flower beds
  g.strokeStyle = '#0000ff'; for (const rd of S.roads) { if (rd.layer < 0 || !nr(rd.p)) continue; g.lineWidth = (rd.w + (rd.w > 4 ? 1.6 : 0.8)) * sx; path(rd.p); g.stroke(); }
  g.strokeStyle = '#ff0000'; g.lineWidth = 15 * sx; for (const rl of S.rails) if (rl.kind !== 'tunnel' && nr(rl.pts)) { g.beginPath(); rl.pts.forEach((q, i) => i ? g.lineTo(X(q.x), Z(q.z)) : g.moveTo(X(q.x), Z(q.z))); g.stroke(); }
  g.fillStyle = '#00ffff'; for (const a of openLawns(S)) { path(a.p); g.fill(); }      // open lawns and flower gardens: no trees
  g.fillStyle = '#ff0000'; for (const p of S.airfield?.bare || []) { path(p, true); g.fill(); } outside(m, g, X, Z);
  { const d = new Uint32Array(g.getImageData(0, 0, SZ, SZ).data.buffer), o = D.subarray(mi * SZ * SZ / 2, (mi + 1) * SZ * SZ / 2), bits = v => ((v & 255) > 60 ? 1 : 0) | ((v >>> 8 & 255) > 128 ? 2 : 0) | ((v >>> 16 & 255) > 60 ? 4 : 0); let v0 = 0xff000000, b0 = 0; for (let i = 0, n = SZ * SZ / 2; i < n; i++) { let v = d[i * 2]; if (v !== v0) { v0 = v; b0 = bits(v); } const lo = b0; v = d[i * 2 + 1]; if (v !== v0) { v0 = v; b0 = bits(v); } o[i] = lo | b0 << 4; } } }); c.width = c.height = 1; MASK = D;      // half a byte a spot: 1 = blocked, 2 = park, 4 = road
  const at = (x, z) => { for (let k = 0; k < GR.length; k++) { const m = GR[k], o = GS[k].own; if (o && x >= m.xmin && z >= m.zmin && x < m.xmax && z < m.zmax && !o[((z - m.zmin) / m.cell | 0) * m.nx + ((x - m.xmin) / m.cell | 0)]) continue; const i = Math.floor((x - m.xmin) / (m.xmax - m.xmin) * SZ), j = Math.floor((z - m.zmin) / (m.zmax - m.zmin) * SZ); if (i >= 3 && j >= 3 && i < SZ - 3 && j < SZ - 3) return (k * SZ + j) * SZ + i; } return -1; };
  const blocked = (x, z) => { if (Math.hypot(x + 314, z - 1518) < 24) return true; const o = at(x, z); return o < 0 || (look(o) & 5) > 0; };
  const hard = (x, z) => { const o = at(x, z); return o < 0 || (look(o) & 1) > 0; };            // buildings, water, track: not just road
  const inPark = (x, z) => { const o = at(x, z); return o >= 0 && (look(o) & 3) === 2 || more.park(x, z); };

  // ---- placement
  // the trees: broad-leaf, fig, gum, palm, poinciana, jacaranda, wattle, lemon-scented gum, kauri pine, bottle tree, flame tree, Moreton Bay fig
  const TREES = ['broad', 'fig', 'gum', 'palm', 'poin', 'jac', 'wattle', 'lemon', 'kauri', 'bottle', 'flame', 'mbf'];
  const T = { broad: [], fig: [], gum: [], palm: [], poin: [], jac: [], wattle: [], lemon: [], kauri: [], bottle: [], flame: [], mbf: [], shrub: [], flower: [], bed: [] };
  let given = true; const put = (x, z, sp, k = 1, col) => { if (!given && S.modelled?.(x, z)) return; if (T[sp] && S.coast && /jac|poin|flame|wattle|lemon|gum|kauri|bottle/.test(sp) && S.coast(x, z)) { sp = ['palm', 'broad', 'fig'][(Math.abs(x * 7 + z * 3) | 0) % 3]; k *= 0.75; } if (!blocked(x, z)) T[sp].push([x, z, k, col]); };
  const pick = (w) => { let t = r(); for (const k in w) { t -= w[k]; if (t <= 0) return k; } return 'broad'; };
  const STREET = { broad: 0.36, poin: 0.12, jac: 0.14, palm: 0.12, gum: 0.08, fig: 0.1, flame: 0.03, lemon: 0.03, kauri: 0.02 }, PARK = { broad: 0.36, fig: 0.1, palm: 0.1, poin: 0.07, jac: 0.09, gum: 0.1, lemon: 0.08, wattle: 0.04, kauri: 0.03, flame: 0.03 }, BUSH = { gum: 0.4, broad: 0.33, lemon: 0.15, wattle: 0.12 }, GARDEN = { broad: 0.32, fig: 0.2, palm: 0.18, poin: 0.07, jac: 0.09, gum: 0.03, kauri: 0.06, bottle: 0.02, flame: 0.03 }, tipz = m.edge ?? 1e9;
  for (const t of S.trees) { if (t.gone || far(t[0], t[1], t[0], t[1], 0)) continue; seed(t[0], t[1], 1); put(t[0], t[1], t[2] || pick(STREET), t[3] || 1); } given = false; for (const t of S.wet || []) T[t[2]].push([t[0], t[1], t[3]]);
  const scatter = (a, n, fn) => {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of a.p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
    for (let i = 0, tries = 0; i < n && tries < n * 6; tries++) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0); if (inPoly(a.p, x, z)) { fn(x, z); i++; } }
  };
  const spots = [], flocks = [], FLOWERS = [0xe0312c, 0xf6c21a, 0xd9368b, 0xf4f1e6, 0xf07d1a, 0x7d4fc4, 0xf48fb1, 0xc2185b];
  for (const a of S.areas) {
    if (farP(a.p, 8)) continue; seed(a.p[0][0], a.p[0][1], 2); const A = polyArea(a.p), roma = /Roma Street/.test(a.n || ''), garden = roma || /Botanic|South Bank/.test(a.n || '');
    const big = canopyNear(a.p[0][0], a.p[0][1]) || A > 150000 && a.p.some(q => canopyNear((q[0] + a.p[0][0]) / 2, (q[1] + a.p[0][1]) / 2)), thin = fn => big ? (x, z) => { const v = r(); if (deepWood(x, z) ? v < 0.1 : true) fn(x, z); } : fn;      // inside a big forest stand only a few real trees: canopy.js
    if (a.k === 'wood') { scatter(a, Math.min(big ? 9000 : 3000, A / 55), thin((x, z) => put(x, z, pick(z > tipz ? GARDEN : BUSH)))); scatter(a, Math.min(1500, A / 90), thin((x, z) => put(x, z, 'shrub'))); }
    else if (a.k === 'scrub') { scatter(a, Math.min(big ? 5000 : 2000, A / 60), thin((x, z) => put(x, z, 'shrub'))); scatter(a, Math.min(big ? 2500 : 600, A / 260), thin((x, z) => put(x, z, pick(BUSH), 0.75))); }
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
      if (A > 4000) scatter(a, Math.min(6, 1 + A / 50000) | 0, (x, z) => flocks.push({ x, z, park: true }));
    }
  }
  // ---- trees that stand in known places. The Eagle Street figs and the Marshall Park figs are on the heritage register; the Botanic Gardens has its fig avenue, an 1864 kauri pine and old jacarandas;
  // Anzac Square has its bottle trees; Captain Burke Park and Wilson Outlook are known for jacarandas. The other parks get the big figs and gums that Brisbane's old parks have.
  const placed = []; let spn = 20;
  const special = (re, sp, n, k = 1, gap = 8) => { for (const a of S.areas) { if (!a.n || !re.test(a.n) || (a.k !== 'park' && a.k !== 'grass' && a.k !== 'wood') || farP(a.p, 8)) continue; seed(a.p[0][0], a.p[0][1], spn); let c = 0;
    scatter(a, n * 8, (x, z) => { if (c >= n || hard(x, z) || placed.some(q => Math.hypot(q[0] - x, q[1] - z) < Math.max(gap, q[2]))) return; placed.push([x, z, gap]); T[sp].push([x, z, k * (0.85 + r() * 0.3)]); c++; }); } spn++; };
  for (const [re, n, k] of [[/Botanic Gardens/, 14, 1], [/^Victoria Park/, 12, 1], [/Marshall Park/, 7, 0.65], [/Newstead Park/, 6, 1], [/Roma Street Parkland/, 6, 0.9], [/Wickham Park/, 5, 0.9], [/Centenary Place/, 4, 0.8], [/^Bowen Park/, 4, 0.9], [/South Bank Parklands/, 4, 0.85], [/Captain Burke Park/, 3, 0.9], [/Hardgrave Park/, 3, 0.85],
    [/Observatory Park/, 2, 0.8], [/Queen's Gardens/, 2, 0.7], [/Emma Miller Place/, 2, 0.75], [/King Edward Park/, 2, 0.75], [/Bedford Park/, 2, 0.85], [/Kurilpa Point Park/, 2, 0.85], [/Neal Macrossan Park/, 2, 0.85], [/New Farm Park/, 8, 1]]) special(re, 'mbf', n, k, 24);
  for (const [re, n] of [[/Anzac Square/, 12], [/Roma Street Parkland/, 10], [/Botanic Gardens/, 5]]) special(re, 'bottle', n, 1, 7);
  for (const [re, n] of [[/Botanic Gardens/, 10], [/Roma Street Parkland/, 8], [/^Victoria Park/, 10], [/Queen's Gardens/, 2]]) special(re, 'kauri', n, 1, 9);
  for (const [re, n] of [[/Captain Burke Park/, 30], [/Wilson Outlook/, 14], [/Botanic Gardens/, 25], [/^Victoria Park/, 20], [/Roma Street Parkland/, 15], [/Teneriffe Park/, 10], [/New Farm Park/, 60]]) special(re, 'jac', n, 1, 9);
  for (const [re, n] of [[/^Victoria Park/, 60], [/Kalinga Park/, 30], [/Downey Park/, 20], [/Roma Street Parkland/, 12], [/Finsbury Park/, 12], [/Grey Gums Park/, 10]]) special(re, 'lemon', n, 1, 8);
  for (const [re, n] of [[/Botanic Gardens/, 6], [/Roma Street Parkland/, 6]]) special(re, 'flame', n, 1, 8);
  { // the three old figs where Eagle Street meets Creek Street
    const pts = n => { const m = new Map(); for (const rd of S.roads) if (rd.n === n) for (const q of rd.p) m.set(q[0] + ',' + q[1], q); return m; }, A = pts('Eagle Street'), Bq = pts('Creek Street'); let J = null; for (const [k, q] of A) if (Bq.has(k)) { J = q; break; }
    if (J && !far(J[0], J[1], J[0], J[1], 40)) { seed(J[0], J[1], 19); let c = 0; for (let i = 0; i < 400 && c < 3; i++) { const t = r() * 6.283, d = 7 + r() * 16, x = J[0] + Math.cos(t) * d, z = J[1] + Math.sin(t) * d; if (hard(x, z) || onCarriageway(S, x, z, 1.8) || placed.some(q => Math.hypot(q[0] - x, q[1] - z) < 9)) continue; placed.push([x, z, 9]); T.mbf.push([x, z, 0.62]); c++; } }
  }
  // street trees: one species per street
  const LEAFY = { residential: 0.62, tertiary: 0.55, secondary: 0.5, primary: 0.42, unclassified: 0.5, living_street: 0.6, trunk: 0.25 };
  for (const rd of S.roads) {
    const pr = LEAFY[rd.k]; if (!pr || rd.br || rd.layer < 0 || farP(rd.p, 30) || S.modelled?.(...rd.p[rd.p.length >> 1])) continue; { const e = rd.p[rd.p.length - 1]; seed(rd.p[0][0] + e[0] * 0.37, rd.p[0][1] + e[1] * 0.37, 3); }
    const pts = resample(rd.p, 8), adel = rd.n === 'Adelaide Street', sp = adel ? 'fig' : pick(STREET), st = kerbOf(rd, S), off = rd.w / 2 + (st ? KERB[st].park + 0.25 + (st === 'city' || st === 'cityP' ? 0.75 : 0.65) : 2.6);
    for (let i = 1; i < pts.length - 1; i += 2) {
      const a = pts[i - 1], b = pts[i + 1]; let tx = b[0] - a[0], tz = b[1] - a[1]; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
      for (const s of [-1, 1]) if (r() < (adel ? 0.8 : pr)) { const j = (r() - 0.5) * 5, x = pts[i][0] - tz * off * s + tx * j, z = pts[i][1] + tx * off * s + tz * j; if (!hard(x, z) && !onIsland(x, z, 0.3)) T[sp].push([x, z, st === 'city' || st === 'cityP' ? 0.7 : 0.85]); }
    }
  }
  // gardens: Brisbane houses sit among trees, with a planted front yard facing the street
  const rgrid = new Map(), fronts = [];
  for (const rd of S.roads) {
    if (rd.layer < 0 || rd.br || rd.w <= 4 || !LEAFY[rd.k] || farP(rd.p, 140)) continue; const st = kerbOf(rd, S), edge = rd.w / 2 + (st ? KERB[st].w : 2.5);
    for (const q of resample(rd.p, 6)) { const k = Math.floor(q[0] / 30) * 100003 + Math.floor(q[1] / 30); let a = rgrid.get(k); if (!a) rgrid.set(k, a = []); a.push([q[0], q[1], edge]); }
  }
  const PLAIN = /^(kipparing|redcliffe|margate|woodypoint|clontarf|bongaree|bellara|woorim|whitepatch|beachmere|godwinbeach)$/, POOR = { broad: 0.3, gum: 0.28, palm: 0.28, lemon: 0.06, fig: 0.04, poin: 0.02, jac: 0.02 };
  const YARD = { broad: 0.28, poin: 0.09, jac: 0.1, palm: 0.18, gum: 0.1, fig: 0.1, wattle: 0.08, flame: 0.04, lemon: 0.03 };
  for (const b of S.buildings) {
    if (b.as || b.h > 10.5 || b.c === 'roof' || b.c === 'industrial' || b.c === 'retail' || b.c === 'commercial' || polyArea(b.p) > 420) continue;
    let cx = 0, cz = 0; b.p.forEach(q => { cx += q[0]; cz += q[1]; }); cx /= b.p.length; cz /= b.p.length; if (far(cx, cz, cx, cz, 70)) continue; seed(cx, cz, 4);
    const bare = PLAIN.test(b.sub || '');      // plain yards: mown weeds, a palm or a gum, hardly any garden
    for (let i = 0; i < (bare ? 2 : 5); i++) { const t = r() * 6.283, q = 7.5 + r() * 9; put(cx + Math.cos(t) * q, cz + Math.sin(t) * q, pick(bare ? POOR : YARD), 0.7 + r() * 0.45); }
    for (let i = 0; i < (bare ? 2 : 6); i++) { const t = r() * 6.283, q = 6 + r() * 7; put(cx + Math.cos(t) * q, cz + Math.sin(t) * q, 'shrub', 0.8); }
    let best = null, bd = 46; const gx = Math.floor(cx / 30), gz = Math.floor(cz / 30);
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const q of rgrid.get((gx + i) * 100003 + gz + j) || []) { const d = Math.hypot(q[0] - cx, q[1] - cz); if (d < bd || (d === bd && best && q[2] > best[2])) { bd = d; best = q; } }      // where two streets meet, the wider one wins, whatever the order of the list
    if (!best) continue;
    const dx = (best[0] - cx) / bd, dz = (best[1] - cz) / bd, px = -dz, pz = dx; let f = 0, hwid = 0;
    for (const q of b.p) { f = Math.max(f, (q[0] - cx) * dx + (q[1] - cz) * dz); hwid = Math.max(hwid, Math.abs((q[0] - cx) * px + (q[1] - cz) * pz)); }
    const bound = bd - best[2] - 0.4, depth = bound - f; if (depth < 1.5) continue;
    const at2 = (a, sd) => [cx + dx * a + px * sd, cz + dz * a + pz * sd], c1 = FLOWERS[r() * 8 | 0], c2 = FLOWERS[r() * 8 | 0];
    for (let sd = -hwid + 0.5; sd < hwid - 0.3; sd += 1.25) if (r() < (bare ? 0.1 : 0.72)) { const q = at2(f + 0.75, sd); put(q[0], q[1], 'bed', 0.8 + r() * 0.4, r() < 0.65 ? c1 : c2); }      // beds against the front wall
    if (depth > 2.6) for (let sd = -hwid - 1; sd < hwid + 1; sd += 1.5) if (r() < (bare ? 0.1 : 0.5)) { const q = at2(bound - 0.85, sd); put(q[0], q[1], r() < 0.6 ? 'bed' : 'shrub', 0.75, r() < 0.5 ? c2 : c1); }
    for (let i = 0, n = depth > 5 ? 2 : 1; i < n; i++) if (r() < (bare ? 0.25 : 0.8)) { const q = at2(f + depth * (0.3 + r() * 0.45), (r() - 0.5) * 2 * (hwid + 1.5)); put(q[0], q[1], pick(bare ? POOR : YARD), 0.55 + r() * 0.3); }
    const kd = r();                                   // hedge or fence along the front boundary, with a gap for the gate and drive
    if (kd < (bare ? 0.1 : 0.66)) { const len = Math.min(15, hwid * 2 + 2.5) - 3.2, sd = (r() < 0.5 ? -1 : 1) * 1.6, q = at2(bound, sd); if (len > 2 && !hard(q[0], q[1])) fronts.push([q[0], q[1], Math.atan2(px, pz), len, kd < 0.3 ? 0 : kd < 0.5 ? 1 : 2]); }
  }

  for (const sp of [...TREES, 'shrub']) if (sp !== 'mbf') T[sp] = T[sp].filter(q => !T.mbf.some(f => Math.abs(f[0] - q[0]) < 11 && Math.abs(f[1] - q[1]) < 11 && Math.hypot(f[0] - q[0], f[1] - q[1]) < 10 * f[2] && (q[0] !== f[0] || q[1] !== f[1])));      // a big fig shades out what would grow under it
  if (SQ.only) { for (const sp in T) T[sp] = T[sp].filter(q => sqKey(q[0], q[1]) === SQ.only); const f = fronts.filter(q => sqKey(q[0], q[1]) === SQ.only); fronts.length = 0; fronts.push(...f); } else if (SQ.later) { for (const sp in T) T[sp] = T[sp].filter(q => !SQ.later(sqKey(q[0], q[1]))); const f = fronts.filter(q => !SQ.later(sqKey(q[0], q[1]))); fronts.length = 0; fronts.push(...f); }      // a thing belongs to the square it stands in
  // ---- meshes
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Sc = new THREE.Vector3(), col = new THREE.Color(), col2 = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);
  if (!KIT) leafUni.uLeaf.value = leafTexture();
  const mats = KIT?.mats || {}, GEO = KIT?.GEO || {
    broad: crown(11, [[0, 0, 0, 0.78], [0.52, -0.2, 0.26, 0.5], [-0.46, -0.05, 0.3, 0.54], [0.04, -0.28, -0.56, 0.5], [0.1, 0.45, 0.04, 0.5], [-0.3, 0.3, -0.3, 0.42]], -0.31, 0.07), fig: crown(21, [[0, 0, 0, 0.8], [0.55, -0.1, 0.2, 0.6], [-0.5, -0.05, 0.3, 0.62], [0.05, -0.1, -0.6, 0.6], [0, 0.35, 0, 0.55]], -0.24, 0.12),
    gum: crown(31, [[0, 0.35, 0, 0.62, 1.1], [0.35, -0.25, 0.1, 0.5, 1], [-0.3, -0.4, -0.2, 0.45, 1]], -0.9, 0.07), poin: crown(41, [[0, 0, 0, 0.85, 0.36], [0.45, -0.06, 0.25, 0.55, 0.34], [-0.45, -0.05, -0.2, 0.58, 0.34]], -0.16, 0.05),
    palm: palmCrown(), shrub: cluster(51, [[0, 0, 0, 0.8, 0.75], [0.5, -0.1, 0.2, 0.5, 0.75], [-0.4, -0.1, -0.3, 0.55, 0.75]], 0), flower: blob(61, 0, 0.6),
    bed: cluster(71, [[0, 0, 0, 0.55, 0.7], [0.55, -0.05, 0.25, 0.42, 0.7], [-0.45, -0.05, -0.3, 0.45, 0.7]], 0),
    jac: crown(81, [[0, 0, 0, 0.7, 0.6], [0.5, 0.1, 0.2, 0.5, 0.55], [-0.5, 0.05, -0.15, 0.52, 0.55], [0.05, 0.12, -0.55, 0.46, 0.55], [-0.1, 0.3, 0.4, 0.42, 0.55]], -0.47, 0.06),      // jacaranda: an open, rounded crown
    wattle: crown(91, [[0, 0, 0, 0.8, 0.8], [0.45, -0.15, 0.2, 0.5, 0.8], [-0.4, -0.1, -0.3, 0.52, 0.8]], -0.52, 0.06),
    lemon: crown(101, [[0, 0.3, 0, 0.5, 0.8], [0.55, -0.2, 0.15, 0.4, 0.7], [-0.5, 0, -0.25, 0.42, 0.7], [0.1, -0.5, -0.5, 0.34, 0.7], [-0.2, 0.75, 0.3, 0.32, 0.7]], -0.9, 0.06),      // lemon-scented gum: small clumps of leaves high on a bare pale trunk
    kauri: crown(111, [[0, 0, 0, 0.7, 1.25], [0.2, 0.6, 0.1, 0.5, 1.0], [-0.15, -0.55, -0.1, 0.6, 0.9]], -0.5, 0.09),      // kauri pine: a dense upright crown
    bottle: crown(121, [[0, 0, 0, 0.8, 0.8], [0.45, -0.1, 0.2, 0.5, 0.8], [-0.4, -0.05, -0.3, 0.52, 0.8], [0, 0.3, 0, 0.45, 0.8]], -0.6, 0.07),
    flame: crown(131, [[0, -0.25, 0, 0.8, 0.8], [0, 0.35, 0, 0.55, 0.9], [0, 0.85, 0, 0.3, 0.9]], -0.52, 0.07),      // flame tree: a cone
    mbf: crown(141, [[0, 0.05, 0, 0.72, 0.75], [0.6, -0.12, 0.15, 0.5, 0.7], [-0.55, -0.1, 0.3, 0.52, 0.7], [0.1, -0.12, -0.62, 0.5, 0.7], [-0.35, -0.08, -0.45, 0.46, 0.7], [0.4, -0.1, 0.55, 0.44, 0.7], [0, 0.32, 0, 0.5, 0.7]], -0.48, 0.1),      // Moreton Bay fig: a very wide dome
  };
  const LOW = KIT?.LOW || {       // far away: two or three plain lobes
    'green-broad': cluster(12, [[0.05, 0.12, 0, 0.92], [0.45, -0.22, 0.2, 0.6], [-0.42, -0.15, -0.1, 0.66]], 0), 'green-fig': cluster(22, [[0, 0.1, 0, 0.95], [0.5, -0.1, 0.1, 0.68], [-0.45, -0.1, -0.1, 0.7]], 0), 'green-gum': cluster(32, [[0, 0.3, 0, 0.68, 1.1], [0.1, -0.35, 0, 0.62, 1]], 0),
    'green-poin': cluster(42, [[0.1, 0, 0.05, 0.98, 0.36], [-0.4, -0.05, -0.15, 0.66, 0.34]], 0), 'green-shrub': blob(52, 0, 0.75), 'green-bed': blob(72, 0, 0.5),
    'green-jac': cluster(82, [[0.05, 0.05, 0, 0.95, 0.6], [-0.4, 0.1, -0.2, 0.6, 0.55]], 0), 'green-wattle': blob(92, 0, 0.8), 'green-lemon': cluster(102, [[0, 0.3, 0, 0.6, 0.8], [0.4, -0.3, -0.1, 0.5, 0.7], [-0.4, 0, 0.2, 0.45, 0.7]], 0), 'green-kauri': cluster(112, [[0, 0, 0, 0.75, 1.3], [0.05, 0.65, 0, 0.5, 1]], 0),
    'green-bottle': blob(122, 0, 0.8), 'green-flame': cluster(132, [[0, -0.2, 0, 0.82, 0.85], [0, 0.55, 0, 0.5, 0.95]], 0), 'green-mbf': cluster(142, [[0, 0.08, 0, 0.9, 0.75], [0.5, -0.1, 0.2, 0.6, 0.7], [-0.5, -0.1, -0.2, 0.62, 0.7]], 0),
  };
  const nTrunk = TREES.reduce((a, sp) => a + T[sp].length, 0);
  const tg = KIT?.tg || trunkGeo();
  const trunk = new THREE.InstancedMesh(tg, mats.trunk || (mats.trunk = barkMat()), nTrunk); let ti = 0;
  // a bottle tree's swollen trunk, and the root fins that stand out from the foot of a Moreton Bay fig
  const bellyG = KIT?.bellyG || new THREE.SphereGeometry(1, 10, 8), rootG = KIT?.rootG || (() => { const pos = [], rr = rng(77); for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283 + rr() * 0.5, R = 0.6 + rr() * 0.4, cx = Math.cos(a), sz = Math.sin(a), px = -sz * 0.09, pz = cx * 0.09, A1 = [px, 1, pz], A2 = [-px, 1, -pz], B1 = [px, 0, pz], B2 = [-px, 0, -pz], C1 = [cx * R + px * 0.4, 0, sz * R + pz * 0.4], C2 = [cx * R - px * 0.4, 0, sz * R - pz * 0.4]; pos.push(...A1, ...C1, ...B1, ...A2, ...B2, ...C2, ...A1, ...A2, ...C2, ...A1, ...C2, ...C1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; })();
  const belly = new THREE.InstancedMesh(bellyG, mats.trunk, Math.max(1, T.bottle.length)), roots = new THREE.InstancedMesh(rootG, mats.trunk2 || (mats.trunk2 = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide })), Math.max(1, T.mbf.length)); let bi = 0, ri = 0;
  const TREEKIND = { broad: ['tuckeroo', 'tuckeroo', 'leopard', 'paperbark', 'sheoak', 'bloodwood', 'tuckeroo'], fig: ['fig'], gum: ['gum', 'gum', 'bloodwood'], poin: ['poin'], jac: ['jac'], wattle: ['wattle'], lemon: ['lemon'], kauri: ['hoop'], bottle: ['bottle'], flame: ['flame'], mbf: ['mbf'], palm: ['palm'] };
  const counts = {}, POR = { shrub: 0.25, gum: 0.5, lemon: 0.5, jac: 0.46, poin: 0.44, wattle: 0.42, fig: 0.34, mbf: 0.32, kauri: 0.36 }, BARKC = { gum: 0xb9b1a0, lemon: 0xe6ddd0, jac: 0x4a4038, wattle: 0x3b322a, kauri: 0x8d8477, bottle: 0x857c6f, flame: 0x5a5248, mbf: 0x6b6258 };
  const pad = { broad: 0.5, fig: 0.9, gum: 0.5, palm: 0.4, poin: 0.5, jac: 0.5, wattle: 0.3, lemon: 0.5, kauri: 0.6, bottle: 0.9, flame: 0.4, mbf: 1.6, shrub: 0.5, flower: 0.2, bed: 0.2 }; counts.offRoad = 0;
  const onBridge = bridgeDecks(S), low = { shrub: 1, flower: 1, bed: 1 };      // nor up through a road bridge
  for (const sp of Object.keys(T)) { const n = T[sp].length; T[sp] = T[sp].filter(q => !onCarriageway(S, q[0], q[1], pad[sp]) && (low[sp] || !onBridge(q[0], q[1], 1.6))); counts.offRoad += n - T[sp].length; }      // nothing grows in the road
  for (const sp of Object.keys(T)) {
    const list = T[sp]; counts[sp] = list.length; if (!list.length) continue;
    let mat = mats[sp]; if (!mat) { mat = mats[sp] = sp === 'flower' || sp === 'bed' ? new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }) : leaf(sp !== 'palm', POR[sp] || 0.4, BARKC[sp] || 0x4a3b2e); if (sp === 'palm') mat.side = THREE.DoubleSide; }
    const TK = TREEKIND[sp], groups = {}, far = TK ? { m: [], c: [], box: new THREE.Box3(), L: null } : null, mesh = TK ? null : new THREE.InstancedMesh(GEO[sp], mat, list.length);
    if (far) { const k0 = 't:' + TK[0] + ':0'; let G = GEO[k0]; if (!G) { G = GEO[k0] = treeGeo(TK[0], 1); G.userData.low = treeLow(G); } far.L = G.userData.far || (G.userData.far = treeLow(G, true)); if (!far.L.boundingBox) far.L.computeBoundingBox(); }
    list.forEach((t, i) => {
      const x = t[0], z = t[1], k = t[2], y = hAt(x, z); seed(x, z, 5); let h, w, th = 0, tr = 0.25, tc = 0x4a3b2e, cy, sy;
      if (sp === 'broad') { h = (7 + r() * 6) * k; w = (5.5 + r() * 3.5) * k; th = h * 0.5; cy = h * 0.66; sy = h * 0.52; col.setHSL(0.28 + r() * 0.07, 0.5 + r() * 0.2, 0.06 + r() * 0.05); }
      else if (sp === 'fig') { h = (12 + r() * 5) * k; w = (12 + r() * 6) * k; th = h * 0.5; tr = 0.75; cy = h * 0.62; sy = h * 0.5; col.setHSL(0.31 + r() * 0.05, 0.55 + r() * 0.15, 0.045 + r() * 0.03); }
      else if (sp === 'gum') { h = (13 + r() * 9) * k; w = (5 + r() * 2.5) * k; th = h * 0.7; tr = 0.24; tc = 0xb9b1a0; cy = h * 0.72; sy = h * 0.3; col.setHSL(0.25 + r() * 0.05, 0.3 + r() * 0.14, 0.08 + r() * 0.05); }
      else if (sp === 'palm') { h = (7 + r() * 8) * k; w = 5.6 + r() * 1.6; th = h; tr = 0.2; tc = 0x7c7265; cy = h; sy = w / 2; col.setHSL(0.27 + r() * 0.05, 0.55, 0.08 + r() * 0.05); }
      else if (sp === 'poin') { h = (6 + r() * 2.5) * k; w = (10 + r() * 4) * k; th = h * 0.75; tr = 0.3; cy = h * 0.86; sy = w / 2; const kf = r(); if (kf < 0.3) col.setHSL(0.015 + r() * 0.02, 0.8, 0.22 + r() * 0.08); else col.setHSL(0.29 + r() * 0.05, 0.55, 0.07 + r() * 0.04); }      // poinciana: some in red flower
      else if (sp === 'jac') { h = (9 + r() * 4) * k; w = (9 + r() * 4) * k; th = h * 0.55; tr = 0.3; tc = 0x4a4038; cy = h * 0.72; sy = h * 0.36; if (r() < 0.88) col.setHSL(0.735 + r() * 0.03, 0.45, 0.3 + r() * 0.1); else col.setHSL(0.29 + r() * 0.05, 0.5, 0.08 + r() * 0.04); }      // jacaranda: purple
      else if (sp === 'wattle') { h = (4 + r() * 2.5) * k; w = (3.6 + r() * 1.8) * k; th = h * 0.4; tr = 0.14; tc = 0x3b322a; cy = h * 0.62; sy = h * 0.42; if (r() < 0.75) col.setHSL(0.14 + r() * 0.02, 0.85, 0.36 + r() * 0.08); else col.setHSL(0.2 + r() * 0.04, 0.45, 0.1 + r() * 0.05); }      // wattle: small, golden yellow
      else if (sp === 'lemon') { h = (22 + r() * 10) * k; w = (7 + r() * 3) * k; th = h * 0.78; tr = 0.3; tc = 0xe6ddd0; cy = h * 0.8; sy = h * 0.2; col.setHSL(0.24 + r() * 0.04, 0.28, 0.09 + r() * 0.04); }      // lemon-scented gum: very tall, smooth pale trunk
      else if (sp === 'kauri') { h = (20 + r() * 9) * k; w = (7 + r() * 2.5) * k; th = h * 0.5; tr = 0.42; tc = 0x8d8477; cy = h * 0.68; sy = h * 0.36; col.setHSL(0.33 + r() * 0.03, 0.5, 0.045 + r() * 0.025); }
      else if (sp === 'bottle') { h = (8 + r() * 3) * k; w = (5.5 + r() * 2) * k; th = h * 0.62; tr = 0.24; tc = 0x857c6f; cy = h * 0.78; sy = h * 0.26; col.setHSL(0.27 + r() * 0.04, 0.5, 0.07 + r() * 0.03);
        const br = (0.85 + r() * 0.3) * k, by = h * 0.3; M.compose(P.set(x, y + by * 0.9, z), Q.identity(), Sc.set(br, by, br)); belly.setMatrixAt(bi, M); belly.setColorAt(bi++, col2.setHex(tc)); }
      else if (sp === 'flame') { h = (9 + r() * 5) * k; w = (5 + r() * 2) * k; th = h * 0.45; tr = 0.25; tc = 0x5a5248; cy = h * 0.66; sy = h * 0.4; if (r() < 0.65) col.setHSL(0.0 + r() * 0.015, 0.85, 0.3 + r() * 0.06); else col.setHSL(0.3 + r() * 0.04, 0.5, 0.07 + r() * 0.04); }      // flame tree: bright red
      else if (sp === 'mbf') { h = (15 + r() * 6) * k; w = (24 + r() * 10) * k; th = h * 0.42; tr = 1.25 * k; tc = 0x6b6258; cy = h * 0.62; sy = h * 0.42; col.setHSL(0.32 + r() * 0.03, 0.55, 0.04 + r() * 0.02);
        const rr = w * 0.17; M.compose(P.set(x, y - 0.2, z), Q.setFromAxisAngle(UP, r() * 6.283), Sc.set(rr, h * 0.24, rr)); roots.setMatrixAt(ri, M); roots.setColorAt(ri++, col2.setHex(tc)); }
      else if (sp === 'shrub') { h = (0.9 + r() * 1.1) * k; w = (1.3 + r() * 1.6) * k; cy = h * 0.45; sy = h * 0.6; col.setHSL(0.27 + r() * 0.09, 0.45 + r() * 0.25, 0.055 + r() * 0.05); }
      else if (sp === 'bed') { h = 0.55; w = (1.5 + r() * 0.6) * k; cy = 0.2; sy = 0.42; col.setHex(t[3]); }
      else { h = 0.5; w = 0.7 + r() * 0.5; cy = 0.22; sy = 0.3; col.setHex(t[3]); }
      Q.setFromAxisAngle(UP, r() * 6.283);
      if (TK) {      // a whole tree: trunk, limbs, twigs and clumps of leaves in one model, a few models of each kind
        const pk = Math.abs(Math.round(x * 7.3 + z * 13.1)), kind = TK[pk % TK.length], key = 't:' + kind + ':' + ((pk >> 3) % 3); let G = GEO[key]; if (!G) { G = GEO[key] = treeGeo(kind, (pk >> 3) % 3 + 1); G.userData.low = treeLow(G); }
        const bb = G.boundingBox, s1 = h * 1.08 / bb.max.y, s0 = Math.min(1.3 * s1, Math.max(0.8 * s1, w / Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z)));
        M.compose(P.set(x, y - 0.12, z), Q, Sc.set(s0, s1, s0)); const gr = groups[key] || (groups[key] = { kind, G, m: [], c: [] }); gr.m.push(M.clone()); gr.c.push(col.clone()); far.c.push(col.clone());
        const L0 = far.L, lb = L0.boundingBox, f1 = h * 1.08 / lb.max.y, f0 = Math.min(1.3 * f1, Math.max(0.8 * f1, w / Math.max(lb.max.x - lb.min.x, lb.max.z - lb.min.z))); M.compose(P.set(x, y - 0.12, z), Q, Sc.set(f0, f1, f0)); far.m.push(M.clone()); far.box.expandByPoint(P); return;
      }
      M.compose(P.set(x, y + cy, z), Q, Sc.set(w / 2, sy, w / 2)); mesh.setMatrixAt(i, M); mesh.setColorAt(i, col);
      if (th) { M.compose(P.set(x, y - 0.3, z), Q, Sc.set(tr, th + 0.3, tr)); trunk.setMatrixAt(ti, M); trunk.setColorAt(ti++, col.setHex(tc)); }
    });
    // Far away, all trees of this list are drawn as one mesh of simple shapes instead of one mesh for every kind and model: far fewer draws.
    const band = far && far.m.length ? { c: far.box.getCenter(new THREE.Vector3()), r: far.box.getSize(new THREE.Vector3()).length() / 2, at: 420 } : null;
    if (band) { const tm = mats.tfar || (mats.tfar = new THREE.MeshLambertMaterial({ color: new THREE.Color(1.55, 1.55, 1.55) })), q = new THREE.InstancedMesh(far.L, tm, far.m.length); far.m.forEach((mm, i) => { q.setMatrixAt(i, mm); q.setColorAt(i, far.c[i]); });
      q.receiveShadow = false; q.castShadow = false; q.userData.band = { ...band, far: true }; q.name = 'green-far'; scene.add(q); }
    for (const gr of Object.values(groups)) {
      const tm = mats['t:' + gr.kind] || (mats['t:' + gr.kind] = treeMat(gr.kind)), q = new THREE.InstancedMesh(gr.G, tm, gr.m.length); gr.m.forEach((mm, i) => { q.setMatrixAt(i, mm); q.setColorAt(i, gr.c[i]); });
      q.castShadow = q.receiveShadow = true; q.customDepthMaterial = tm.userData.depth; q.userData.cuttable = true; q.userData.low = gr.G.userData.low; q.userData.band = band; q.name = 'green-' + sp; scene.add(q);
    }
    if (TK) { T[sp] = []; continue; }
    mesh.castShadow = sp !== 'flower' && sp !== 'shrub' && sp !== 'bed'; mesh.receiveShadow = true; mesh.userData.cuttable = true; mesh.name = 'green-' + sp; scene.add(mesh); T[sp] = [];
  }
  trunk.count = ti; trunk.name = 'green-trunk'; trunk.castShadow = true; trunk.userData.cuttable = true; if (ti) scene.add(trunk);
  belly.count = bi; belly.name = 'green-belly'; roots.count = ri; roots.name = 'green-roots'; for (const mm of [belly, roots]) { mm.castShadow = mm.receiveShadow = true; mm.userData.cuttable = true; if (mm.count) scene.add(mm); }
  // front hedges and fences
  const bx = KIT?.bx || new THREE.BoxGeometry(1, 1, 1), hedges = fronts.filter(f => f[4] === 0), fences = fronts.filter(f => f[4] !== 0);
  const hm = new THREE.InstancedMesh(bx, mats.hedge || (mats.hedge = leaf(false)), hedges.length), fm = new THREE.InstancedMesh(bx, mats.fence || (mats.fence = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 })), fences.length);
  hedges.forEach((f, i) => { seed(f[0], f[1], 6); Q.setFromAxisAngle(UP, f[2]); const hh = 0.8 + r() * 0.6; M.compose(P.set(f[0], hAt(f[0], f[1]) + hh / 2 - 0.05, f[1]), Q, Sc.set(0.75 + r() * 0.3, hh, f[3])); hm.setMatrixAt(i, M); hm.setColorAt(i, col.setHSL(0.28 + r() * 0.06, 0.5, 0.06 + r() * 0.04)); });
  fences.forEach((f, i0) => { const i = Math.abs(Math.round(f[0]) * 7 + Math.round(f[1]) * 13); Q.setFromAxisAngle(UP, f[2]); const hh = f[4] === 1 ? 0.95 : 1.25; M.compose(P.set(f[0], hAt(f[0], f[1]) + hh / 2 - 0.05, f[1]), Q, Sc.set(0.07, hh, f[3])); fm.setMatrixAt(i0, M); fm.setColorAt(i0, col.setHex(f[4] === 1 ? [0xf2efe6, 0xe9e2cf, 0xdfe6e2][i % 3] : [0x8a6a4a, 0x6f5a45, 0x9a8b78][i % 3])); });
  hm.name = 'green-hedge'; fm.name = 'green-fence'; for (const mm of [hm, fm]) { mm.receiveShadow = true; mm.userData.cuttable = true; if (mm.count) scene.add(mm); }
  KIT = { GEO, LOW, tg, bx, mats, bellyG, rootG }; if (SQ.only) return null;      // one square: only its meshes are wanted
  counts.hedges = hedges.length; counts.fences = fences.length;

  // ---- birds: flocks circling over the parks, the river and the city. Each kind has its own colours, size, wing beat and habits.
  r = rng(2027); for (let i = 0; i < 16; i++) flocks.push({ x: m.xmin + 300 + r() * (m.xmax - m.xmin - 600), z: m.zmin + 300 + r() * (m.zmax - m.zmin - 600) });
  const KINDS = {      // wings, body, head colour; size; wing beats; speed; birds in a flock: at least, and up to this many more; height above the ground: at least, and up to this much more; glides between beats; flies in a V
    ibis: [0xf4f2ea, 0xf4f2ea, 0x18181a, 1.5, 4.5, 0.9, 5, 9, 18, 30, 1, 1], cockatoo: [0xf6f5ee, 0xf6f5ee, 0xf2d21a, 1.3, 5.5, 1.0, 6, 14, 16, 26, 1, 0], crow: [0x17181a, 0x17181a, 0x17181a, 1.05, 7, 1.1, 2, 5, 10, 22, 0, 0],
    magpie: [0x17181a, 0xf0f0ec, 0x17181a, 0.9, 8, 1.2, 2, 2, 6, 12, 0, 0], rosella: [0x2f62c8, 0xa8cdea, 0xf3e7a2, 0.65, 12, 1.6, 4, 6, 6, 14, 0, 0], lorikeet: [0x2f9d4a, 0xf07a1a, 0x2a4fd0, 0.6, 13, 1.7, 5, 12, 8, 20, 0, 0],
  }, PARKB = ['rosella', 'cockatoo', 'magpie', 'crow', 'ibis', 'lorikeet', 'rosella', 'magpie', 'crow'], OPEN = ['ibis', 'crow', 'cockatoo', 'ibis', 'magpie', 'crow'];
  const birds = [], kindN = {};
  const hatch = (f, birds, kindN = {}) => { seed(f.x, f.z, 7);
    const name = (f.park ? PARKB : OPEN)[r() * (f.park ? PARKB : OPEN).length | 0], K = KINDS[name], n = K[6] + (r() * (K[7] + 1) | 0); f.R = 25 + r() * 70; f.w = (r() < 0.5 ? -1 : 1) * K[5] * 11 / f.R; f.y = hAt(f.x, f.z) + K[8] + r() * K[9]; f.th = r() * 6.283; f.kind = name; kindN[name] = (kindN[name] || 0) + n;
    for (let i = 0; i < n; i++) { const rank = Math.ceil(i / 2), side = i % 2 ? 1 : -1; birds.push(K[11] ? { f, K, ph: -rank * 2.4 / f.R * Math.sign(f.w), dr: side * rank * 1.9, dy: 0, s: r() * 0.6 } : { f, K, ph: (r() - 0.5) * 0.7, dr: (r() - 0.5) * 12, dy: (r() - 0.5) * 6, s: r() * 6.283 }); }
  };
  flocks.forEach(f => hatch(f, birds, kindN));
  // a bird is three parts in three colours: wings, body, head
  const tri = pos => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; };
  const wingG = tri([0, 0, 0.28, 0, 0, -0.2, -1, 1, -0.08, 0, 0, -0.2, 0, 0, 0.28, 1, 1, -0.08]), bodyG = tri([0, 0.05, 0.36, -0.09, 0, -0.1, 0.09, 0, -0.1, 0, 0.05, 0.36, 0.09, 0, -0.1, 0, -0.02, -0.55, 0, 0.05, 0.36, 0, -0.02, -0.55, -0.09, 0, -0.1]), headG = tri([0, 0.09, 0.34, -0.06, 0, 0.34, 0.06, 0, 0.34, 0, 0.09, 0.34, 0.06, 0, 0.34, 0, 0.0, 0.62, 0, 0.09, 0.34, 0, 0.0, 0.62, -0.06, 0, 0.34]);
  const birdMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, side: THREE.DoubleSide }), bm = new THREE.InstancedMesh(wingG, birdMat, Math.max(1, birds.length)), bparts = [bm, new THREE.InstancedMesh(bodyG, birdMat, Math.max(1, birds.length)), new THREE.InstancedMesh(headG, birdMat, Math.max(1, birds.length))];
  // those of the suburb packs (packlife.js): only the flocks within 1500 m are kept in the mesh
  const EXTRA = 400, xm = new THREE.InstancedMesh(wingG, birdMat, EXTRA), xparts = [xm, new THREE.InstancedMesh(bodyG, birdMat, EXTRA), new THREE.InstancedMesh(headG, birdMat, EXTRA)], packs = new Map(), shown = []; let xt = 0; xparts.forEach(p => { p.count = 0; p.visible = false; p.setColorAt(0, col); p.instanceMatrix = xm.instanceMatrix; p.frustumCulled = false; p.name = 'birds'; scene.add(p); });
  const choose = c => { shown.length = 0; for (const q of packs.values()) for (const b of q.birds) if (shown.length < EXTRA && Math.abs(b.f.x - c.x) < 1500 && Math.abs(b.f.z - c.z) < 1500) shown.push(b); xparts.forEach((p, j) => { p.count = shown.length; p.visible = !!shown.length; shown.forEach((b, i) => p.setColorAt(i, col.setHex(b.K[j]))); p.instanceColor.needsUpdate = true; }); };
  const add = (k, fl, ib) => { const q = { birds: [], flocks: fl.map(([x, z]) => ({ x, z, park: true })) }; for (const f of q.flocks) hatch(f, q.birds); packs.set(k, q); xt = 0; q.ibis = new Set(ib.map(([x, z, a], i) => ({ x, z, y: hAt(x, z), a, s: i * 2.4 % 6.283, k: 0.9 + (i * 0.618 % 1) * 0.3, stay: true }))); for (const w of q.ibis) walkers.push(w); };
  const drop = k => { const q = packs.get(k); if (!q) return; packs.delete(k); xt = 0; if (q.ibis.size) { let m = 0; for (const w of walkers) if (!q.ibis.has(w)) walkers[m++] = w; walkers.length = m; } };
  bparts.forEach((p, j) => { p.count = birds.length; birds.forEach((b, i) => p.setColorAt(i, col.setHex(b.K[j]))); p.instanceMatrix = bm.instanceMatrix; p.frustumCulled = false; p.name = 'birds'; scene.add(p); });
  // ibis on the ground: they stand about in the parks and squares and peck at the grass
  const walkers = []; r = rng(2028);
  for (const a of S.areas) { if (a.k !== 'park') continue; const A = polyArea(a.p), city = /Botanic|South Bank|Roma Street|Anzac|Post Office|King George|Emma Miller|Queen's Gardens/.test(a.n || '');
    scatter(a, Math.min(city ? 22 : 8, Math.ceil(A / (city ? 2500 : 9000))), (x, z) => { const n = 1 + (r() * 4 | 0); for (let i = 0; i < n; i++) { const px = x + (r() - 0.5) * 5, pz = z + (r() - 0.5) * 5; if (!hard(px, pz) && !onCarriageway(S, px, pz, 0.6)) walkers.push({ x: px, z: pz, y: hAt(px, pz), a: r() * 6.283, s: r() * 6.283, k: 0.9 + r() * 0.3 }); } }); }
  const cyl = (x0, y0, z0, x1, y1, z1, rad) => { const g = new THREE.CylinderGeometry(rad, rad, Math.hypot(x1 - x0, y1 - y0, z1 - z0), 5); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0).normalize())); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return g.toNonIndexed(); };
  const ibW = (() => { const g = new THREE.SphereGeometry(1, 8, 6).toNonIndexed(); g.scale(0.13, 0.13, 0.24); g.translate(0, 0.42, 0); return g; })();      // the white body; the ground is at 0 and the head points to +z
  const ibB = mergeGeometries([cyl(-0.05, 0, 0, -0.05, 0.36, -0.02, 0.012), cyl(0.05, 0, 0, 0.05, 0.36, -0.02, 0.012), cyl(0, 0.46, 0.2, 0, 0.66, 0.3, 0.03), cyl(0, 0.66, 0.3, 0, 0.64, 0.42, 0.035), cyl(0, 0.64, 0.42, 0, 0.56, 0.55, 0.014), cyl(0, 0.56, 0.55, 0, 0.47, 0.6, 0.009), cyl(0, 0.43, -0.2, 0, 0.4, -0.3, 0.05)]);      // legs, neck, head, the long curved bill, the black tail
  for (const g of [ibW, ibB]) g.deleteAttribute('uv');
  const wm = new THREE.InstancedMesh(ibW, new THREE.MeshStandardMaterial({ color: 0xf2f0e8, roughness: 0.9 }), walkers.length + 400), most = walkers.length + 400, wb = new THREE.InstancedMesh(ibB, new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.8 }), most);
  wb.instanceMatrix = wm.instanceMatrix; for (const p of [wm, wb]) { p.count = walkers.length; p.frustumCulled = false; p.castShadow = true; p.name = 'ibis'; scene.add(p); }
  const E = new THREE.Euler(0, 0, 0, 'YXZ'); let wi = 0;
  function update(dt, t, cam) {
    for (const f of flocks) { f.th += f.w * dt; }
    if (!flocks.sorted) { flocks.sorted = true; birds.forEach((b, i) => (b.f.birds ||= []).push(i)); }
    for (const f of flocks) { if (!f.birds || cam && dt && (Math.abs(f.x - cam.position.x) > 1500 || Math.abs(f.z - cam.position.z) > 1500)) continue; for (const i of f.birds) {      // a flock too far off to be seen is left alone
      fly(bm, i, birds[i], t); } }
    if (packs.size && cam) { if ((xt -= dt) <= 0) { xt = 2; choose(cam.position); } for (const q of packs.values()) for (const f of q.flocks) f.th += f.w * dt; shown.forEach((b, i) => fly(xm, i, b, t)); if (shown.length) xm.instanceMatrix.needsUpdate = true; } else if (shown.length) choose({ x: 1e9, z: 1e9 });
    bm.instanceMatrix.needsUpdate = true; peck(dt, t, cam);
  }
  function fly(bm, i, b, t) {
      const f = b.f, K = b.K, a = f.th + b.ph, R = f.R + b.dr + Math.sin(t * 0.3 + b.s) * (K[11] ? 0.6 : 4), s = K[3], beat = K[10] ? 0.3 + 0.7 * THREE.MathUtils.smoothstep(Math.sin(t * 0.45 + b.s * 0.3 + f.th * 0.2), -0.2, 0.4) : 1;      // big birds beat a few times, then glide
      P.set(f.x + Math.cos(a) * R, f.y + b.dy + Math.sin(t * 0.6 + b.s) * (K[11] ? 0.5 : 1.8), f.z + Math.sin(a) * R);
      Q.setFromAxisAngle(UP, Math.atan2(-Math.sin(a) * f.w, Math.cos(a) * f.w));
      M.compose(P, Q, Sc.set(s, s * (0.15 + 0.75 * beat * Math.sin(t * K[4] + b.s)), s)); bm.setMatrixAt(i, M);
  }
  function peck(dt, t, cam) {
    if (walkers.length || wm.count) {      // each ibis now and then turns a little, steps forward, and bends down to peck
      const cx = cam ? cam.position.x : 0, cz = cam ? cam.position.z : 0, far = cam ? (cam.position.y > 260 ? 0 : 240) : 1e9; let n = 0;      // only the ibis near the camera are moved and drawn
      for (let i = 0; i < walkers.length; i++) { const w = walkers[i]; if (Math.abs(w.x - cx) > far || Math.abs(w.z - cz) > far || n >= most) continue; const c = t * 0.35 + w.s, peck = Math.max(0, Math.sin(c * 2.3)) ** 6, walk = Math.max(0, Math.sin(c * 0.6 + 1)) ** 4;
        if (dt && walk > 0.05 && !w.stay) { const nx = w.x + Math.sin(w.a) * 0.5 * walk * dt, nz = w.z + Math.cos(w.a) * 0.5 * walk * dt; if (hard(nx, nz) || onCarriageway(S, nx, nz, 0.6)) w.a += 2.5; else { w.x = nx; w.z = nz; if (((wi + i) & 31) === 0) w.y = hAt(nx, nz); } w.a += Math.sin(c * 1.7) * 0.4 * dt; }
        E.set(peck * 0.75, w.a, 0); Q.setFromEuler(E); M.compose(P.set(w.x, w.y + 0.03, w.z), Q, Sc.set(w.k * 1.5, w.k * 1.5, w.k * 1.5)); wm.setMatrixAt(n++, M); }
      wm.count = wb.count = n; wm.instanceMatrix.needsUpdate = true; wi++;
    }
  }
  update(0, 0);
  counts.birds = birds.length; counts.birdKinds = kindN; counts.ibisGround = walkers.length; counts.trees = nTrunk;
  return { update, counts, LOW, inPark, blocked, spots, flocks, add, drop, ibis: walkers };
}
