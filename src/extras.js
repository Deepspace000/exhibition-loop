// Cutaway over the tunnels, overhead wiring, platform dressing.
import { poleCheck } from './railclear.js';
import * as THREE from 'three';
import { lampColour } from './lampcolour.js';
import { pick, settle, LITE } from './device.js';
import { W, hAt0, hAt, resample, kerbOf, KERB, onCarriageway } from './world.js';
import { tunnelPlan } from './tunnels.js';

export const cut = { uCut: { value: 1 }, cutMask: { value: null }, cutMin: { value: new THREE.Vector2() }, cutSize: { value: new THREE.Vector2(1, 1) } };

export function applyCut(mat) {
  if (mat.userData.cut) return; mat.userData.cut = true;
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    Object.assign(sh.uniforms, cut);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCutUv; varying float vCutY; uniform vec2 cutMin; uniform vec2 cutSize;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 cw = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
          cw = instanceMatrix * cw;
          #endif
          cw = modelMatrix * cw; vCutUv = (cw.xz - cutMin) / cutSize; vCutY = cw.y; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vCutUv; varying float vCutY; uniform sampler2D cutMask; uniform float uCut;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n{ vec4 cm = texture2D(cutMask, vCutUv); if (uCut > 0.5 && cm.r > 0.5 || cm.g > 0.5 && vCutY < cm.b / cm.g * 80.0 - 20.0) discard; }');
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
  const m = W.meta, SZ = pick(4096, 2048, 1536), c = document.createElement('canvas'); c.width = c.height = SZ; const g = c.getContext('2d');
  const sx = SZ / (m.xmax - m.xmin), sz = SZ / (m.zmax - m.zmin), X = x => (x - m.xmin) * sx, Z = z => (z - m.zmin) * sz;
  g.fillStyle = '#000'; g.fillRect(0, 0, SZ, SZ); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 13 * sx;
  for (const r of S.rails) if (r.kind === 'tunnel') { g.beginPath(); r.pts.forEach((p, i) => i ? g.lineTo(X(p.x), Z(p.z)) : g.moveTo(X(p.x), Z(p.z))); g.stroke(); }
  for (const pl of S.platforms) if (pl.layer < 0) { g.beginPath(); pl.p.forEach((q, i) => i ? g.lineTo(X(q[0]), Z(q[1])) : g.moveTo(X(q[0]), Z(q[1]))); g.closePath(); g.fill(); g.lineWidth = 6 * sx; g.stroke(); g.lineWidth = 13 * sx; }
  // the first 40 m of every tunnel keep their ground, so the mouth is a real opening
  g.strokeStyle = '#000'; g.lineWidth = 20 * sx; g.lineCap = 'butt'; for (const { P } of tunnelPlan(S).lines) for (let i = 0; i < P.length - 1; i++) if (P[i].day > 0 && P[i + 1].day > 0) { const a = P[i], b = P[i + 1]; g.beginPath(); g.moveTo(X(a.x - a.tx), Z(a.z - a.tz)); g.lineTo(X(b.x + b.tx), Z(b.z + b.tz)); g.stroke(); }
  // green: ground, road and walls that hang into a tunnel are always taken out, up to the height in blue
  g.globalCompositeOperation = 'lighter'; g.lineJoin = 'miter'; const done = document.createElement('canvas'); done.width = done.height = SZ; const dg = done.getContext('2d');
  for (const q of S.tunnelLow || []) { dg.fillStyle = `rgb(0,255,${Math.round((q[4] + 20) / 80 * 255)})`; dg.strokeStyle = dg.fillStyle; dg.lineWidth = 1; dg.beginPath(); for (let i = 0; i < 4; i++) i ? dg.lineTo(X(q[i][0]), Z(q[i][2])) : dg.moveTo(X(q[i][0]), Z(q[i][2])); dg.closePath(); dg.fill(); dg.stroke(); }
  g.drawImage(done, 0, 0); done.width = done.height = 1;      // a tablet runs out of memory if drawings this big are kept
  const tex = new THREE.CanvasTexture(c); tex.flipY = false; tex.colorSpace = THREE.NoColorSpace; tex.magFilter = THREE.LinearFilter; if (LITE) { tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; } settle(tex);
  cut.cutMask.value = tex; cut.cutMin.value.set(m.xmin, m.zmin); cut.cutSize.value.set(m.xmax - m.xmin, m.zmax - m.zmin);
  // earth walls from the top of the tunnel lining up to the street, seen when the ground is cut away
  const V = [], I = [], WALL = [0.36, 0.35, 0.33];
  const quad = (a, b, c2, d, col) => { const o = V.length / 6; for (const p of [a, b, c2, d]) V.push(p[0], p[1], p[2], col[0], col[1], col[2]); I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  for (const { P } of tunnelPlan(S).lines) for (let i = 0; i < P.length - 1; i += 2) {
    const a = P[i], b = P[Math.min(P.length - 1, i + 2)], at = (p, off) => [p.x - p.tz * off, 0, p.z + p.tx * off];
    for (const s of [-1, 1]) if (a.side[s].wall && b.side[s].wall && !(a.day && b.day)) { const p = at(a, s * (a.side[s].w + 0.04)), q = at(b, s * (b.side[s].w + 0.04)), ta = hAt(p[0], p[2]), tb = hAt(q[0], q[2]); if (ta > a.y + 6 && tb > b.y + 6) quad([p[0], a.y - 0.7, p[2]], [q[0], b.y - 0.7, q[2]], [q[0], tb, q[2]], [p[0], ta, p[2]], WALL); }
  }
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
  S.rails.forEach(r => r.pts.forEach((p, i) => { const b = r.pts[i + 1] || p, n = Math.max(1, Math.ceil(Math.hypot(b.x - p.x, b.z - p.z) / 1.5)); for (let j = 0; j < n; j++) put(p.x + (b.x - p.x) * j / n, p.z + (b.z - p.z) * j / n, p.y + (b.y - p.y) * j / n); })); for (const rd of S.roads) if (rd.w > 3 && !rd.br && !(rd.layer < 0)) for (const q of resample(rd.p, 2.5)) put(q[0], q[1], { w: rd.w / 2 + 0.5 }); S.rails.forEach(r => { if (r.kind === 'tunnel') for (const p of r.pts) put(p.x, p.z, { w: 9, y: p.y }); });      // and never in a tunnel mouth
  const foul = (x, y0, y1, z, foot) => { const i0 = Math.floor(x / 5), j0 = Math.floor(z / 5); for (let i = i0 - 2; i <= i0 + 2; i++) for (let j = j0 - 2; j <= j0 + 2; j++) for (const q of G.get(i * 100003 + j) || []) { const d = Math.hypot(q[0] - x, q[1] - z); if (typeof q[2] === 'number' ? d < 2.2 && y1 > q[2] + 0.2 && y0 < q[2] + 4.9 : foot && d < q[2].w && (q[2].y === undefined || Math.abs(q[2].y - y0) < 4)) return true; } return false; };
  const across = (x1, y, z1, x2, z2) => { const n = Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 1.2); for (let i = 0; i <= n; i++) if (foul(x1 + (x2 - x1) * i / n, y - 0.2, y + 0.2, z1 + (z2 - z1) * i / n)) return true; return false; };
  S.rails.forEach((r, ri) => {
    if (!r.elec || r.kind === 'tunnel') return; const pts = r.pts; let d = 0, next = SPAN * 0.5; const high = e => { const w = (e / SPAN + 0.5) % 1; return WIRE + 0.35 + 0.95 * (2 * w - 1) ** 2; }; r.cat = new Float32Array(pts.length);      // the upper wire hangs from the masts and is lowest half way between them
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], seg = a.distanceTo(b);
      const ya = high(d), yb = high(d + seg); r.cat[i] = ya; r.cat[i + 1] = yb;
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
  masts.forEach((p, i) => { const g = hAt(p[0], p[2]) - 0.3, b = p[1] - g < 4.5 ? Math.min(p[1] - 0.6, g) : p[1] - 0.6, t = p[1] + p[3]; M.compose(P.set(p[0], (b + t) / 2, p[2]), Q.identity(), Sc.set(1, t - b, 1)); mm.setMatrixAt(i, M); });
  const all = beams.map(b => [...b, 0.3]).concat(arms.map(a => [...a, 0.1]));
  const bm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), steel, all.length);
  all.forEach((b, i) => { dir.set(b[3] - b[0], b[4] - b[1], b[5] - b[2]); const L = dir.length(); Q.setFromUnitVectors(up, dir.normalize()); M.compose(P.set((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2), Q, Sc.set(b[6], L, b[6])); bm.setMatrixAt(i, M); });
  mm.castShadow = bm.castShadow = true; scene.add(mm, bm);
  return { masts: masts.length, portals: beams.length, list: { masts, beams, arms } };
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
export const streetLamps = { list: [], colour: lampColour, mat: new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false }) };
export function buildStreetLights(scene, S, timber = []) {       // timber: power poles, which carry the lights in their streets
  const TG = new Map(); for (const p of timber) { const k = Math.floor(p.x / 40) + ',' + Math.floor(p.z / 40); let l = TG.get(k); if (!l) TG.set(k, l = []); l.push(p); }
  const onTimber = (x, z) => { const a = Math.floor(x / 40), b = Math.floor(z / 40); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of TG.get((a + i) + ',' + (b + j)) || []) if (Math.hypot(p.x - x, p.z - z) < (p.lamp ? 34 : 4)) return true; return false; };
  const OK = { residential: 44, tertiary: 38, secondary: 34, primary: 32, unclassified: 44, trunk: 32, motorway: 36, living_street: 44, busway: 36 }, pos = [], onRail = poleCheck(S);
  // wide divided roads: tall poles in the median with a lamp over each side
  const ONE = new Map(), twin = [], MG = new Map(), mk = (x, z) => Math.floor(x / 30) + ',' + Math.floor(z / 30); S.roads.forEach((rd, ri) => { if (rd.ow && rd.n && !rd.br && !(rd.layer < 0) && rd.w >= 8 && /^(primary|secondary|trunk)/.test(rd.k)) for (const p of resample(rd.p, 6)) { const k = mk(...p); let l = ONE.get(k); if (!l) ONE.set(k, l = []); l.push([p[0], p[1], rd, ri]); } });
  const nearMedian = (x, z, r) => { const a = Math.floor(x / 30), b = Math.floor(z / 30); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of MG.get((a + i) + ',' + (b + j)) || []) if (Math.hypot(q[0] - x, q[1] - z) < r) return true; return false; };
  S.roads.forEach((rd, ri) => {
    if (!rd.ow || !rd.n || rd.br || rd.layer < 0 || rd.w < 8 || !/^(primary|secondary|trunk)/.test(rd.k)) return; const p = resample(rd.p, 6);
    for (let i = 1; i < p.length - 1; i++) {
      let tx = p[i + 1][0] - p[i - 1][0], tz = p[i + 1][1] - p[i - 1][1]; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L; let best = null; const a = Math.floor(p[i][0] / 30), b = Math.floor(p[i][1] / 30);
      for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const q of ONE.get((a + u) + ',' + (b + v)) || []) { if (q[2] === rd || q[2].n !== rd.n) continue; const dx = q[0] - p[i][0], dz = q[1] - p[i][1], o = -dx * tz + dz * tx, al = dx * tx + dz * tz, m = o - rd.w / 2 - q[2].w / 2; if (Math.abs(al) < 4 && m > 0.9 && m < 9 && (!best || o < best[0])) best = [o, m]; }
      if (!best) continue; const o = rd.w / 2 + best[1] / 2, x = p[i][0] - tz * o, z = p[i][1] + tx * o; if (nearMedian(x, z, 37) || onCarriageway(S, x, z, 0.35) || onRail(x, z, hAt(x, z) - 0.5, hAt(x, z) + 11)) continue; const k = mk(x, z); let l = MG.get(k); if (!l) MG.set(k, l = []); l.push([x, z]); twin.push([x, hAt(x, z), z, -tz, tx, rd.k]);
    }
  });
  S.roads.forEach((rd, ri) => {
    const gap = OK[rd.k]; if (!gap || rd.layer < 0 || rd.br) return;
    const pts = resample(rd.p, gap / 2);
    for (let i = 1; i < pts.length - 1; i += 2) {
      const a = pts[i - 1], b = pts[i + 1]; let tx = b[0] - a[0], tz = b[1] - a[1]; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
      const s = ((i >> 1) + ri) % 2 ? 1 : -1, st = kerbOf(rd, S), off = rd.w / 2 + (st ? KERB[st].park + 0.6 : 1.1);
      if (onTimber(pts[i][0], pts[i][1]) || nearMedian(pts[i][0], pts[i][1], 26)) continue;
      for (const q of [s, -s]) { const x = pts[i][0] - tz * off * q, z = pts[i][1] + tx * off * q; if (onCarriageway(S, x, z, 0.2) || onRail(x, z, hAt(x, z) - 0.5, hAt(x, z) + 8.6)) continue; pos.push([x, hAt(x, z), z, -tz * -q, tx * -q, rd.k]); break; }      // try the other side if this one is on a side road
    }
  });
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.1, 8.6, 5), new THREE.MeshStandardMaterial({ color: 0x7b8084, metalness: 0.6, roughness: 0.5 }), pos.length);
  const arm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 0.08, 1.6), pole.material, pos.length);
  const head = new THREE.InstancedMesh(new THREE.BoxGeometry(0.28, 0.1, 0.6), streetLamps.mat, pos.length);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), One = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);
  // side streets: 7.5 m posts with a short arm; main roads: 9.6 m posts with a longer arm
  const big = p => /^(primary|secondary|trunk|motorway|busway)/.test(p[5]), top = p => big(p) ? 9.6 : 7.5, arml = p => big(p) ? 2.4 : 1.5, S1 = new THREE.Vector3();
  pos.forEach((p, i) => {
    const H = top(p), A = arml(p); Q.identity(); M.compose(P.set(p[0], p[1] + H / 2 - 0.1, p[2]), Q, S1.set(1, (H + 0.2) / 8.6, 1)); pole.setMatrixAt(i, M);
    Q.setFromAxisAngle(UP, Math.atan2(p[3], p[4])); M.compose(P.set(p[0] + p[3] * A / 2, p[1] + H - 0.05, p[2] + p[4] * A / 2), Q, S1.set(1, 1, A / 1.6)); arm.setMatrixAt(i, M);
    M.compose(P.set(p[0] + p[3] * A, p[1] + H - 0.12, p[2] + p[4] * A), Q, One); head.setMatrixAt(i, M);
  });
  const tp = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.14, 11, 6), pole.material, twin.length), ta = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 0.08, 4.6), pole.material, twin.length), th = new THREE.InstancedMesh(head.geometry, streetLamps.mat, twin.length * 2);
  twin.forEach((p, i) => { Q.identity(); M.compose(P.set(p[0], p[1] + 5.4, p[2]), Q, One); tp.setMatrixAt(i, M); Q.setFromAxisAngle(UP, Math.atan2(p[3], p[4])); M.compose(P.set(p[0], p[1] + 10.8, p[2]), Q, One); ta.setMatrixAt(i, M); for (const s of [0, 1]) { const o = s ? 2.3 : -2.3; M.compose(P.set(p[0] + p[3] * o, p[1] + 10.73, p[2] + p[4] * o), Q, One); th.setMatrixAt(i * 2 + s, M); } });
  // the colour of each lamp, and its light on the ground
  const tint = (m, i, x, y, z, k, h) => { const c = lampColour(x, z, k); m.setColorAt(i, new THREE.Color(...c)); streetLamps.list.push({ x, y, z, c, h, p: h > 9 ? 1.1 : 0.9 }); };
  pos.forEach((p, i) => tint(head, i, p[0] + p[3] * arml(p), p[1], p[2] + p[4] * arml(p), p[5], top(p))); twin.forEach((p, i) => { for (const s of [0, 1]) { const o = s ? 2.3 : -2.3; tint(th, i * 2 + s, p[0] + p[3] * o, p[1], p[2] + p[4] * o, p[5], 10.7); } });
  [pole, arm, head, tp, ta, th].forEach((m, i) => { m.name = ['lamp-pole', 'lamp-arm', 'lamp-head'][i % 3]; });      // named, so that they are cut into map squares (tiles.js)
  for (const m of [pole, arm, head, tp, ta, th]) { m.userData.cuttable = true; scene.add(m); }
  return pos.length + twin.length;
}
