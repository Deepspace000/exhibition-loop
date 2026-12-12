// Cutaway over the tunnels, overhead wiring, platform dressing.
import { poleCheck } from './railclear.js';
import * as THREE from 'three';
import { W, hAt0, hAt, resample, kerbOf, KERB, onCarriageway } from './world.js';

export const cut = { uCut: { value: 1 }, cutMask: { value: null }, cutMin: { value: new THREE.Vector2() }, cutSize: { value: new THREE.Vector2(1, 1) } };

export function applyCut(mat) {
  if (mat.userData.cut) return; mat.userData.cut = true;
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    Object.assign(sh.uniforms, cut);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCutUv; uniform vec2 cutMin; uniform vec2 cutSize;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 cw = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
          cw = instanceMatrix * cw;
          #endif
          cw = modelMatrix * cw; vCutUv = (cw.xz - cutMin) / cutSize; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vCutUv; uniform sampler2D cutMask; uniform float uCut;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (uCut > 0.5 && texture2D(cutMask, vCutUv).r > 0.5) discard;');
  };
  const key = 'cut|' + (mat.customProgramCacheKey ? mat.customProgramCacheKey() : '') + (prev ? prev.toString() : '');      // without this every wrapped material would share one program
  mat.customProgramCacheKey = () => key;
  mat.needsUpdate = true;
}

class Hash {
  constructor(cell) { this.c = cell; this.m = new Map(); }
  add(x, z, tag) { const k = Math.floor(x / this.c) + ',' + Math.floor(z / this.c); let a = this.m.get(k); if (!a) this.m.set(k, a = []); a.push(x, z, tag); }
  near(x, z, r, notTag) {
    const i0 = Math.floor((x - r) / this.c), i1 = Math.floor((x + r) / this.c), j0 = Math.floor((z - r) / this.c), j1 = Math.floor((z + r) / this.c);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const a = this.m.get(i + ',' + j); if (!a) continue; for (let k = 0; k < a.length; k += 3) if (a[k + 2] !== notTag && Math.hypot(a[k] - x, a[k + 1] - z) < r) return true; }
    return false;
  }
}

export function buildCutaway(scene, S) {
  const m = W.meta, SZ = 2048, c = document.createElement('canvas'); c.width = c.height = SZ; const g = c.getContext('2d');
  const sx = SZ / (m.xmax - m.xmin), sz = SZ / (m.zmax - m.zmin), X = x => (x - m.xmin) * sx, Z = z => (z - m.zmin) * sz;
  g.fillStyle = '#000'; g.fillRect(0, 0, SZ, SZ); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 13 * sx;
  for (const r of S.rails) if (r.kind === 'tunnel') { g.beginPath(); r.pts.forEach((p, i) => i ? g.lineTo(X(p.x), Z(p.z)) : g.moveTo(X(p.x), Z(p.z))); g.stroke(); }
  for (const pl of S.platforms) if (pl.layer < 0) { g.beginPath(); pl.p.forEach((q, i) => i ? g.lineTo(X(q[0]), Z(q[1])) : g.moveTo(X(q[0]), Z(q[1]))); g.closePath(); g.fill(); g.lineWidth = 6 * sx; g.stroke(); g.lineWidth = 13 * sx; }
  const tex = new THREE.CanvasTexture(c); tex.flipY = false; tex.colorSpace = THREE.NoColorSpace; tex.magFilter = THREE.LinearFilter;
  cut.cutMask.value = tex; cut.cutMin.value.set(m.xmin, m.zmin); cut.cutSize.value.set(m.xmax - m.xmin, m.zmax - m.zmin);
  // trench floor and walls under the cut
  const hash = new Hash(8);
  S.rails.forEach((r, ri) => { if (r.kind === 'tunnel') for (const p of r.pts) hash.add(p.x, p.z, ri); });
  const V = [], I = [];
  const quad = (a, b, c2, d, col) => { const o = V.length / 6; for (const p of [a, b, c2, d]) V.push(p[0], p[1], p[2], col[0], col[1], col[2]); I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  const FLOOR = [0.2, 0.2, 0.21], WALL = [0.36, 0.35, 0.33];
  // a floor stops short of a lower track beside it, with a small wall down to that track's floor
  const low = new Map(); S.rails.forEach((r, ri) => { if (r.kind === 'tunnel') for (const p of r.pts) { const k = Math.floor(p.x / 10) + ',' + Math.floor(p.z / 10); let l = low.get(k); if (!l) low.set(k, l = []); l.push([p.x, p.y, p.z, ri]); } });
  const reach = (p, tx, tz, s, ri) => { let w = 6.4, y = null; const i0 = Math.floor(p.x / 10), j0 = Math.floor(p.z / 10); for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) for (const q of low.get(i + ',' + j) || []) { if (q[3] === ri) continue; const dx = q[0] - p.x, dz = q[2] - p.z, lat = (-dx * tz + dz * tx) * s; if (Math.abs(dx * tx + dz * tz) > 2.6 || lat < 1 || lat > 8.8 || q[1] > p.y - 0.12 || q[1] < p.y - 7) continue; const v = Math.max(2.2, lat - 2.3); if (v < w) { w = v; y = q[1]; } } return [w, y]; };
  S.rails.forEach((r, ri) => {
    if (r.kind !== 'tunnel') return; const pts = r.pts;
    for (let i = 0; i < pts.length - 1; i += 2) {
      const a = pts[i], b = pts[Math.min(pts.length - 1, i + 2)]; let tx = b.x - a.x, tz = b.z - a.z; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
      const P = (p, off, y) => [p.x - tz * off, y, p.z + tx * off];
      const al = reach(a, tx, tz, -1, ri), ar = reach(a, tx, tz, 1, ri), bl = reach(b, tx, tz, -1, ri), br = reach(b, tx, tz, 1, ri);
      quad(P(a, -al[0], a.y - 0.66), P(a, ar[0], a.y - 0.66), P(b, br[0], b.y - 0.66), P(b, -bl[0], b.y - 0.66), FLOOR);
      for (const [s, u, w] of [[-1, al, bl], [1, ar, br]]) if (u[1] !== null || w[1] !== null) quad(P(a, s * u[0], a.y - 0.66), P(b, s * w[0], b.y - 0.66), P(b, s * w[0], (w[1] ?? u[1]) - 0.7), P(a, s * u[0], (u[1] ?? w[1]) - 0.7), WALL);
      for (const s of [-1, 1]) {
        const ma = P(a, s * 6.2, 0), mb = P(b, s * 6.2, 0);
        if (hash.near((ma[0] + mb[0]) / 2, (ma[2] + mb[2]) / 2, 5.6, ri)) continue;       // another road beside us: no wall between
        const ta = Math.max(hAt0(ma[0], ma[2]), a.y + 5), tb = Math.max(hAt0(mb[0], mb[2]), b.y + 5);
        quad(P(a, s * 6.2, a.y - 0.66), P(b, s * 6.2, b.y - 0.66), [mb[0], tb, mb[2]], [ma[0], ta, ma[2]], WALL);
      }
    }
  });
  const geo = new THREE.BufferGeometry(), ib = new THREE.InterleavedBuffer(new Float32Array(V), 6);
  geo.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0)); geo.setAttribute('color', new THREE.InterleavedBufferAttribute(ib, 3, 3)); geo.setIndex(I); geo.computeVertexNormals();
  const trench = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide })); trench.receiveShadow = true; trench.name = 'trench'; scene.add(trench);
  scene.traverse(o => {
    if (!o.isMesh || !o.material || o === trench) return;
    if (o.name === 'terrain' || o.name.startsWith('buildings') || o.userData.cuttable) applyCut(o.material);
  });
}

// ---------------------------------------------------------------- overhead line equipment
export function buildOverhead(scene, S) {
  const hash = new Hash(8), lines = [];
  S.rails.forEach((r, ri) => { for (let i = 0; i < r.pts.length; i += 2) hash.add(r.pts[i].x, r.pts[i].z, ri); });
  const masts = [], beams = [], arms = [];
  const WIRE = 5.3, SPAN = 54;
  // steel never stands in, or hangs across, the space a train passes through on any line, and never stands on a road
  const G = new Map(), gk = (x, z) => Math.floor(x / 5) * 100003 + Math.floor(z / 5), put = (x, z, v) => { const k = gk(x, z); let L = G.get(k); if (!L) G.set(k, L = []); L.push([x, z, v]); };
  S.rails.forEach(r => r.pts.forEach((p, i) => { const b = r.pts[i + 1] || p, n = Math.max(1, Math.ceil(Math.hypot(b.x - p.x, b.z - p.z) / 1.5)); for (let j = 0; j < n; j++) put(p.x + (b.x - p.x) * j / n, p.z + (b.z - p.z) * j / n, p.y + (b.y - p.y) * j / n); })); for (const rd of S.roads) if (rd.w > 3 && !rd.br && !(rd.layer < 0)) for (const q of resample(rd.p, 2.5)) put(q[0], q[1], { w: rd.w / 2 + 0.5 });
  const foul = (x, y0, y1, z, foot) => { const i0 = Math.floor(x / 5), j0 = Math.floor(z / 5); for (let i = i0 - 2; i <= i0 + 2; i++) for (let j = j0 - 2; j <= j0 + 2; j++) for (const q of G.get(i * 100003 + j) || []) { const d = Math.hypot(q[0] - x, q[1] - z); if (typeof q[2] === 'number' ? d < 2.2 && y1 > q[2] + 0.2 && y0 < q[2] + 4.9 : foot && d < q[2].w) return true; } return false; };
  const across = (x1, y, z1, x2, z2) => { const n = Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 1.2); for (let i = 0; i <= n; i++) if (foul(x1 + (x2 - x1) * i / n, y - 0.2, y + 0.2, z1 + (z2 - z1) * i / n)) return true; return false; };
  S.rails.forEach((r, ri) => {
    if (!r.elec || r.kind === 'tunnel') return; const pts = r.pts; let d = 0, next = SPAN * 0.5;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], seg = a.distanceTo(b);
      const ya = WIRE + 0.35 + 0.95 * Math.abs(Math.cos(Math.PI * d / SPAN)), yb = WIRE + 0.35 + 0.95 * Math.abs(Math.cos(Math.PI * (d + seg) / SPAN));
      lines.push(a.x, a.y + WIRE, a.z, b.x, b.y + WIRE, b.z, a.x, a.y + ya, a.z, b.x, b.y + yb, b.z);
      if (i % 3 === 0) lines.push(a.x, a.y + WIRE, a.z, a.x, a.y + ya, a.z);       // droppers
      d += seg;
      if (d >= next) {
        next += SPAN; let tx = b.x - a.x, tz = b.z - a.z; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
        const at = (off) => [b.x - tz * off, b.z + tx * off], occupied = off => { const [x, z] = at(off); return hash.near(x, z, 1.7, ri); };
        const side = s => { for (let o = 3; o <= 6.5; o += 0.7) if (occupied(s * o)) return true; return false; };
        const L0 = side(-1), R0 = side(1);
        if (L0 && R0) continue;                         // a middle road: carried by its neighbour's portal
        const s = L0 ? 1 : -1;                          // free side
        if (!(L0 || R0) || r.service) { const [x, z] = at(s * 2.9); if (foul(x, b.y, b.y + 7.2, z, true) || across(x, b.y + 6.5, z, b.x + tz * s * 0.4, b.z - tx * s * 0.4)) { next = d + 6; continue; } masts.push([x, b.y, z, 7.2]); arms.push([x, b.y + 6.5, z, b.x + tz * s * 0.4, b.y + 6.5, b.z - tx * s * 0.4]); continue; }
        // portal across the neighbouring roads
        let far = 0;
        for (let o = 3; o <= 34; o += 0.7) if (occupied(-s * o)) far = o;
        if (far > 30) { const [x, z] = at(s * 2.9); if (foul(x, b.y, b.y + 7.2, z, true) || across(x, b.y + 6.5, z, b.x + tz * s * 0.4, b.z - tx * s * 0.4)) { next = d + 6; continue; } masts.push([x, b.y, z, 7.2]); arms.push([x, b.y + 6.5, z, b.x + tz * s * 0.4, b.y + 6.5, b.z - tx * s * 0.4]); continue; }
        const [x1, z1] = at(s * 2.9), [x2, z2] = at(-s * (far + 2.9));
        if (foul(x1, b.y, b.y + 8.2, z1, true) || foul(x2, b.y, b.y + 8.2, z2, true) || across(x1, b.y + 7.9, z1, x2, z2)) { next = d + 6; continue; }
        masts.push([x1, b.y, z1, 8.2], [x2, b.y, z2, 8.2]); beams.push([x1, b.y + 7.9, z1, x2, b.y + 7.9, z2]);
      }
    }
  });
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  const wires = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x1c1d1f, transparent: true, opacity: 0.85 })); wires.name = 'wires'; scene.add(wires);
  const steel = new THREE.MeshStandardMaterial({ color: 0x8b9095, metalness: 0.75, roughness: 0.45 });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
  const mm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 1, 0.26), steel, masts.length);
  masts.forEach((p, i) => { M.compose(P.set(p[0], p[1] - 0.6 + p[3] / 2, p[2]), Q.identity(), Sc.set(1, p[3] + 0.6, 1)); mm.setMatrixAt(i, M); });
  const all = beams.map(b => [...b, 0.3]).concat(arms.map(a => [...a, 0.1]));
  const bm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), steel, all.length);
  all.forEach((b, i) => { dir.set(b[3] - b[0], b[4] - b[1], b[5] - b[2]); const L = dir.length(); Q.setFromUnitVectors(up, dir.normalize()); M.compose(P.set((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2), Q, Sc.set(b[6], L, b[6])); bm.setMatrixAt(i, M); });
  mm.castShadow = bm.castShadow = true; scene.add(mm, bm);
  return { masts: masts.length, portals: beams.length };
}

// ---------------------------------------------------------------- platforms: tactile edge line, name boards, lamps
function nameTexture(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d');
  g.fillStyle = '#e8641b'; g.fillRect(0, 0, 512, 96); g.fillStyle = '#fff'; g.font = 'italic bold 54px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = 54; while (g.measureText(text).width > 480 && size > 20) { size -= 2; g.font = `italic bold ${size}px Arial`; }
  g.fillText(text, 256, 50); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export const platformLamps = { mat: new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false }) };
export function dressPlatforms(scene, S, stationOf) {
  // Edge strips, name boards, lamps and the rest of the platform dressing now live in stations.js (the old inset line also drew diagonals across irregular platforms).
}

// ---------------------------------------------------------------- street lights
export const streetLamps = { mat: new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false }) };
export function buildStreetLights(scene, S) {
  const OK = { residential: 44, tertiary: 38, secondary: 34, primary: 32, unclassified: 44, trunk: 32, motorway: 36, living_street: 44, busway: 36 }, pos = [], onRail = poleCheck(S);
  S.roads.forEach((rd, ri) => {
    const gap = OK[rd.k]; if (!gap || rd.layer < 0 || rd.br) return;
    const pts = resample(rd.p, gap / 2);
    for (let i = 1; i < pts.length - 1; i += 2) {
      const a = pts[i - 1], b = pts[i + 1]; let tx = b[0] - a[0], tz = b[1] - a[1]; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
      const s = ((i >> 1) + ri) % 2 ? 1 : -1, st = kerbOf(rd, S), off = rd.w / 2 + (st ? KERB[st].park + 0.6 : 1.1);
      for (const q of [s, -s]) { const x = pts[i][0] - tz * off * q, z = pts[i][1] + tx * off * q; if (onCarriageway(S, x, z, 0.2) || onRail(x, z, hAt(x, z) - 0.5, hAt(x, z) + 8.6)) continue; pos.push([x, hAt(x, z), z, -tz * -q, tx * -q]); break; }      // try the other side if this one is on a side road
    }
  });
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.1, 8.6, 5), new THREE.MeshStandardMaterial({ color: 0x7b8084, metalness: 0.6, roughness: 0.5 }), pos.length);
  const arm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 0.08, 1.6), pole.material, pos.length);
  const head = new THREE.InstancedMesh(new THREE.BoxGeometry(0.28, 0.1, 0.6), streetLamps.mat, pos.length);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), One = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);
  pos.forEach((p, i) => {
    Q.identity(); M.compose(P.set(p[0], p[1] + 4.2, p[2]), Q, One); pole.setMatrixAt(i, M);
    Q.setFromAxisAngle(UP, Math.atan2(p[3], p[4])); M.compose(P.set(p[0] + p[3] * 0.8, p[1] + 8.45, p[2] + p[4] * 0.8), Q, One); arm.setMatrixAt(i, M);
    M.compose(P.set(p[0] + p[3] * 1.6, p[1] + 8.38, p[2] + p[4] * 1.6), Q, One); head.setMatrixAt(i, M);
  });
  for (const m of [pole, arm, head]) { m.userData.cuttable = true; scene.add(m); }
  return pos.length;
}
