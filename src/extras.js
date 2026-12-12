// Cutaway over the tunnels, overhead wiring, platform dressing.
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
  S.rails.forEach((r, ri) => {
    if (r.kind !== 'tunnel') return; const pts = r.pts;
    for (let i = 0; i < pts.length - 1; i += 2) {
      const a = pts[i], b = pts[Math.min(pts.length - 1, i + 2)]; let tx = b.x - a.x, tz = b.z - a.z; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
      const P = (p, off, y) => [p.x - tz * off, y, p.z + tx * off];
      quad(P(a, -6.4, a.y - 0.66), P(a, 6.4, a.y - 0.66), P(b, 6.4, b.y - 0.66), P(b, -6.4, b.y - 0.66), FLOOR);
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
        if (!(L0 || R0) || r.service) { const [x, z] = at(s * 2.9); masts.push([x, b.y, z, 7.2]); arms.push([x, b.y + 6.5, z, b.x + tz * s * 0.4, b.y + 6.5, b.z - tx * s * 0.4]); continue; }
        // portal across the neighbouring roads
        let far = 0;
        for (let o = 3; o <= 34; o += 0.7) if (occupied(-s * o)) far = o;
        if (far > 30) { const [x, z] = at(s * 2.9); masts.push([x, b.y, z, 7.2]); arms.push([x, b.y + 6.5, z, b.x + tz * s * 0.4, b.y + 6.5, b.z - tx * s * 0.4]); continue; }
        const [x1, z1] = at(s * 2.9), [x2, z2] = at(-s * (far + 2.9));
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
  const V = [], I = [], boards = {}, lampPos = [];
  for (const pl of S.platforms) {
    let p = pl.p.slice(); if (p.length > 3 && p[0][0] === p[p.length - 1][0] && p[0][1] === p[p.length - 1][1]) p.pop();
    const n = p.length; if (n < 3) continue;
    let A = 0; for (let i = 0; i < n; i++) { const q = p[(i + 1) % n]; A += p[i][0] * q[1] - q[0] * p[i][1]; }
    if (A < 0) p.reverse();
    const top = pl.y + 1.0 + 0.025, inset = (d) => p.map((q, i) => {
      const a = p[(i + n - 1) % n], b = p[(i + 1) % n]; let nx = (b[1] - a[1]), nz = -(b[0] - a[0]); const L = Math.hypot(nx, nz) || 1; return [q[0] - nx / L * d, q[1] - nz / L * d];
    });
    const r1 = inset(0.55), r2 = inset(0.75), o = V.length / 3;
    for (let i = 0; i < n; i++) { V.push(r1[i][0], top, r1[i][1], r2[i][0], top, r2[i][1]); }
    for (let i = 0; i < n; i++) { const a = o + i * 2, b = o + ((i + 1) % n) * 2; I.push(a, b, a + 1, a + 1, b, b + 1); }
    // name boards and lamp posts down the centre line
    let cx = 0, cz = 0; p.forEach(q => { cx += q[0]; cz += q[1]; }); cx /= n; cz /= n;
    let far = p[0], fd = 0; for (const q of p) { const d = Math.hypot(q[0] - cx, q[1] - cz); if (d > fd) { fd = d; far = q; } }
    const ux = (far[0] - cx) / fd, uz = (far[1] - cz) / fd, name = stationOf(cx, cz); if (!name) continue;
    const mat = boards[name] || (boards[name] = new THREE.MeshStandardMaterial({ map: nameTexture(name), roughness: 0.6, side: THREE.DoubleSide }));
    for (let t = -fd + 18; t <= fd - 18; t += 36) {
      const x = cx + ux * t, z = cz + uz * t, grp = new THREE.Group();
      const b = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.5), mat); b.position.y = 2.7; grp.add(b);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.4, 6), new THREE.MeshStandardMaterial({ color: 0x6f7377, metalness: 0.6, roughness: 0.5 })); post.position.y = 2.2; grp.add(post);
      grp.position.set(x, top, z); grp.rotation.y = Math.atan2(ux, uz) + Math.PI / 2; scene.add(grp);
      lampPos.push([x, top + 4.4, z]);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(I); g.computeVertexNormals();
  const line = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xf2c200, roughness: 0.7, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); scene.add(line);
  const lm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 8, 6), platformLamps.mat, lampPos.length), M = new THREE.Matrix4();
  lampPos.forEach((p, i) => { M.makeTranslation(p[0], p[1], p[2]); lm.setMatrixAt(i, M); }); scene.add(lm);
}

// ---------------------------------------------------------------- street lights
export const streetLamps = { mat: new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false }) };
export function buildStreetLights(scene, S) {
  const OK = { residential: 44, tertiary: 38, secondary: 34, primary: 32, unclassified: 44, trunk: 32, motorway: 36, living_street: 44, busway: 36 }, pos = [];
  S.roads.forEach((rd, ri) => {
    const gap = OK[rd.k]; if (!gap || rd.layer < 0 || rd.br) return;
    const pts = resample(rd.p, gap / 2);
    for (let i = 1; i < pts.length - 1; i += 2) {
      const a = pts[i - 1], b = pts[i + 1]; let tx = b[0] - a[0], tz = b[1] - a[1]; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
      const s = ((i >> 1) + ri) % 2 ? 1 : -1, st = kerbOf(rd, S), off = rd.w / 2 + (st ? KERB[st].park + 0.6 : 1.1);
      for (const q of [s, -s]) { const x = pts[i][0] - tz * off * q, z = pts[i][1] + tx * off * q; if (onCarriageway(S, x, z, 0.2)) continue; pos.push([x, hAt(x, z), z, -tz * -q, tx * -q]); break; }      // try the other side if this one is on a side road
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
