// Street life: name signs on buildings, road vehicles, pedestrians and waiting passengers.
import * as THREE from 'three';
import { figureBody, figureHead, lampLit } from './figure.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { W, hAt, hAt0, rng, resample, roadLift, kerbOf, KERB } from './world.js';

// ---------------------------------------------------------------- signs (real names, original lettering)
const SIGN_STYLES = [
  ['#12355b', '#ffffff', 'bold {s}px Arial'], ['#ffffff', '#b3261e', 'bold {s}px Georgia'], ['#1d1d1d', '#f2c200', 'bold {s}px Impact'], ['#0f6b4f', '#f4f1e6', 'italic bold {s}px Georgia'],
  ['#b3261e', '#ffffff', 'bold {s}px Verdana'], ['#f4f1e6', '#1d1d1d', 'bold {s}px "Trebuchet MS"'], ['#5b2a86', '#ffffff', 'bold {s}px Arial'], ['#e8641b', '#ffffff', 'italic bold {s}px Arial'],
  ['#0b7285', '#ffffff', 'bold {s}px "Trebuchet MS"'], ['#2b2b2b', '#ffffff', '{s}px Georgia'], ['#f2c200', '#1d1d1d', 'bold {s}px Arial'], ['#ffffff', '#12355b', 'bold {s}px Verdana'],
];
export const signMats = [];
export function buildSigns(scene, S, railPts) {
  const items = [], r = rng(4242);
  const nearestRail = (x, z) => { let b = null, bd = 1e9; for (const p of railPts) { const d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < bd) { bd = d; b = p; } } return b; };
  const seen = new Set();
  S.buildings.forEach(b => {
    if (!b.n || b.p.length < 3 || seen.has(b.n)) return; seen.add(b.n);
    let cx = 0, cz = 0; b.p.forEach(q => { cx += q[0]; cz += q[1]; }); cx /= b.p.length; cz /= b.p.length;
    const rp = nearestRail(cx, cz); let best = null;
    for (let i = 0; i < b.p.length; i++) {
      const a = b.p[i], q = b.p[(i + 1) % b.p.length], L = Math.hypot(q[0] - a[0], q[1] - a[1]); if (L < 3) continue;
      const mx = (a[0] + q[0]) / 2, mz = (a[1] + q[1]) / 2; let nx = (q[1] - a[1]) / L, nz = -(q[0] - a[0]) / L; if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
      const facing = ((rp[0] - mx) * nx + (rp[1] - mz) * nz) / (Math.hypot(rp[0] - mx, rp[1] - mz) || 1), score = L * (1.2 + facing);
      if (!best || score > best.score) best = { score, mx, mz, nx, nz, L };
    }
    if (!best) return;
    const tall = b.h > 30, w = Math.min(best.L * 0.8, tall ? 14 : 8, 1.2 + b.n.length * (tall ? 0.75 : 0.45));
    items.push({ text: b.n, x: best.mx + best.nx * 0.2, z: best.mz + best.nz * 0.2, nx: best.nx, nz: best.nz, w, h: w / 5, y: hAt(cx, cz) + (tall ? b.h - 2.2 - w / 10 : Math.min(b.h - 0.9, 4.2)) });
  });
  // shop and venue names: hang the sign on the nearest wall
  for (const poi of S.pois) {
    if (seen.has(poi.n)) continue; seen.add(poi.n);
    let best = null;
    for (const b of S.buildings) {
      const q0 = b.p[0]; if (Math.abs(q0[0] - poi.x) > 90 || Math.abs(q0[1] - poi.z) > 90) continue;
      for (let i = 0; i < b.p.length; i++) {
        const a = b.p[i], q = b.p[(i + 1) % b.p.length], dx = q[0] - a[0], dz = q[1] - a[1], L2 = dx * dx + dz * dz; if (L2 < 9) continue;
        const t = Math.min(0.85, Math.max(0.15, ((poi.x - a[0]) * dx + (poi.z - a[1]) * dz) / L2)), px = a[0] + dx * t, pz = a[1] + dz * t, d = Math.hypot(px - poi.x, pz - poi.z);
        if (d < 22 && (!best || d < best.d)) { const L = Math.sqrt(L2); let nx = dz / L, nz = -dx / L; if ((poi.x - px) * nx + (poi.z - pz) * nz < 0) { nx = -nx; nz = -nz; } best = { d, px, pz, nx, nz, L, h: b.h }; }
      }
    }
    if (!best) continue;
    const w = Math.min(best.L * 0.7, 5.5, 1 + poi.n.length * 0.32);
    items.push({ text: poi.n, x: best.px + best.nx * 0.22, z: best.pz + best.nz * 0.22, nx: best.nx, nz: best.nz, w, h: w / 5, y: hAt(best.px, best.pz) + Math.min(4.35, Math.max(2.2, best.h - 0.8)) });
  }
  // paint into atlases, 8 x 32 cells of 256 x 64
  const PER = 256, COLS = 8, ROWS = 32;
  for (let a = 0; a * PER < items.length; a++) {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 2048; const g = c.getContext('2d'), V = [], I = [];
    items.slice(a * PER, (a + 1) * PER).forEach((it, k) => {
      const cx = (k % COLS) * 256, cy = Math.floor(k / COLS) * 64, st = SIGN_STYLES[(r() * SIGN_STYLES.length) | 0];
      g.fillStyle = st[0]; g.fillRect(cx, cy, 256, 64); if (r() < 0.4) { g.fillStyle = st[1]; g.fillRect(cx, cy + 56, 256, 4); }
      let s = 40; g.font = st[2].replace('{s}', s); while (g.measureText(it.text).width > 236 && s > 10) { s -= 2; g.font = st[2].replace('{s}', s); }
      g.fillStyle = st[1]; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(it.text, cx + 128, cy + 30);
      const tx = -it.nz, tz = it.nx, hw = it.w / 2, o = V.length / 8, u0 = cx / 2048, u1 = (cx + 256) / 2048, v0 = 1 - (cy + 64) / 2048, v1 = 1 - cy / 2048;
      const pt = (sx, sy, u, v) => V.push(it.x + tx * sx * hw, it.y + sy * it.h / 2, it.z + tz * sx * hw, it.nx, 0, it.nz, u, v);
      pt(-1, -1, u1, v0); pt(1, -1, u0, v0); pt(1, 1, u0, v1); pt(-1, 1, u1, v1); I.push(o, o + 2, o + 1, o, o + 3, o + 2);
    });
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const ib = new THREE.InterleavedBuffer(new Float32Array(V), 8), geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0)); geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(ib, 3, 3)); geo.setAttribute('uv', new THREE.InterleavedBufferAttribute(ib, 2, 6)); geo.setIndex(I);
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.6 });
    const mesh = new THREE.Mesh(geo, mat); mesh.name = 'buildings-signs'; scene.add(mesh); signMats.push(mat);
  }
  return items.length;
}

// ---------------------------------------------------------------- vehicles
const strip = g => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; };
const box = (cx, cy, cz, sx, sy, sz) => { const g = new THREE.BoxGeometry(sx, sy, sz); g.translate(cx, cy, cz); return strip(g); };
function prof(pts, width) {   // side profile [[z, y], ...] (front = +z), extruded across the width
  const sh = new THREE.Shape(); pts.forEach((q, i) => i ? sh.lineTo(-q[0], q[1]) : sh.moveTo(-q[0], q[1]));
  const g = new THREE.ExtrudeGeometry(sh, { depth: width, bevelEnabled: false }); g.rotateY(Math.PI / 2); g.translate(-width / 2, 0, 0); return strip(g);
}
function wheelSet(zs, w, rad) {
  const out = []; for (const z of zs) for (const s of [-1, 1]) { const g = new THREE.CylinderGeometry(rad, rad, 0.24, 10); g.rotateZ(Math.PI / 2); g.translate(s * w / 2, rad, z); out.push(strip(g)); } return out;
}
export const VT = {
  car: { len: 4.4, w: 1.78,
    paint: () => [prof([[2.2, 0.32], [2.2, 0.72], [1.5, 0.9], [0.85, 0.97], [-1.5, 1.0], [-2.2, 0.95], [-2.2, 0.32]], 1.78), box(0, 1.43, -0.42, 1.36, 0.06, 1.5)],
    dark: () => [prof([[0.85, 0.95], [0.3, 1.41], [-1.12, 1.41], [-1.72, 0.97]], 1.6), ...wheelSet([1.38, -1.35], 1.62, 0.32)],
    cols: [0xf2f2f2, 0xd9dadb, 0x1c1c1e, 0x8a8d91, 0x2f5f9e, 0xa8261f, 0x4b4f55, 0xf2f2f2, 0x7c8a6e, 0xc9b28a, 0x23344f] },
  suv: { len: 4.7, w: 1.88,
    paint: () => [prof([[2.35, 0.4], [2.35, 0.95], [1.5, 1.1], [0.95, 1.14], [-2.3, 1.16], [-2.35, 0.4]], 1.88), box(0, 1.73, -0.62, 1.5, 0.07, 2.5)],
    dark: () => [prof([[0.95, 1.12], [0.5, 1.7], [-2.05, 1.7], [-2.28, 1.14]], 1.72), ...wheelSet([1.5, -1.45], 1.72, 0.37)],
    cols: [0xf2f2f2, 0x1c1c1e, 0x8a8d91, 0x4b4f55, 0x2f4f6e, 0x7a1f1c, 0xd9dadb] },
  ute: { len: 5.3, w: 1.86,
    paint: () => [prof([[2.65, 0.42], [2.65, 0.98], [1.75, 1.12], [1.2, 1.15], [-2.65, 1.15], [-2.65, 0.42]], 1.86), box(0, 1.76, 0.25, 1.5, 0.07, 1.35)],
    dark: () => [prof([[1.2, 1.13], [0.8, 1.73], [-0.45, 1.73], [-0.5, 1.15]], 1.7), box(0, 1.17, -1.55, 1.56, 0.04, 2.0), ...wheelSet([1.7, -1.6], 1.7, 0.39)],
    cols: [0xf2f2f2, 0xf2f2f2, 0x3a3d42, 0xb8bcc0, 0x24457a, 0x8a1f1c] },
  van: { len: 5.4, w: 1.95,
    paint: () => [prof([[2.7, 0.4], [2.7, 1.05], [2.2, 1.35], [1.7, 2.2], [-2.7, 2.25], [-2.7, 0.4]], 1.95)],
    dark: () => [prof([[2.22, 1.36], [1.74, 2.12], [0.9, 2.12], [0.9, 1.36]], 1.97), ...wheelSet([1.75, -1.7], 1.8, 0.37)],
    cols: [0xf4f4f2, 0xf4f4f2, 0xf4f4f2, 0xd9dadb, 0x2c5d9a, 0xf2c200] },
  truck: { len: 9.4, w: 2.45,
    paint: () => [box(0, 2.3, -1.2, 2.45, 2.7, 6.8), prof([[4.7, 0.6], [4.7, 1.5], [4.5, 2.6], [2.6, 2.6], [2.6, 0.6]], 2.35)],
    dark: () => [prof([[4.72, 1.55], [4.54, 2.42], [3.3, 2.42], [3.3, 1.55]], 2.37), box(0, 0.72, -0.6, 2.2, 0.36, 8.0), ...wheelSet([3.55, -2.2, -3.4], 2.2, 0.5)],
    cols: [0xf4f4f2, 0xe9e6dc, 0x2c5d9a, 0xbb2a22, 0xf2c200, 0x2f7d4f] },
  bus: { len: 12.4, w: 2.5,
    paint: () => [prof([[6.2, 0.4], [6.2, 2.5], [5.9, 3.0], [-6.1, 3.0], [-6.2, 2.7], [-6.2, 0.4]], 2.5), box(0, 3.12, -2.2, 1.8, 0.24, 3.4)],
    dark: () => [prof([[6.22, 1.25], [6.22, 2.45], [5.98, 2.72], [-5.6, 2.72], [-5.6, 1.5], [4.6, 1.5], [4.6, 1.25]], 2.52), ...wheelSet([3.9, -3.3], 2.3, 0.5)],
    cols: [0xf4f4f2, 0xe8eef4, 0x2a6fb4, 0xf4f4f2, 0xf0c419] },
};
export const lifeMats = { head: new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false }), tail: new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false }) };

export function buildTraffic(scene, S, count = 900, rs = null) {
  const r = rng(77), CLS = { motorway: 22, motorway_link: 14, trunk: 16, trunk_link: 12, primary: 14, primary_link: 11, secondary: 13, secondary_link: 11, tertiary: 12, tertiary_link: 10, residential: 9, unclassified: 9, living_street: 5, busway: 14 };
  const roads = [], joins = new Map(), key = q => Math.round(q[0] * 2) + ',' + Math.round(q[1] * 2);
  let ri = -1;
  for (const rd of S.roads) {
    ri++; const v = CLS[rd.k]; if (!v || rd.layer < 0) continue;
    const pts = resample(rd.p, 6), n = pts.length; if (n < 3) continue;
    const D = [0]; for (let i = 1; i < n; i++) D.push(D[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    let y0 = 0, y1 = 0; if (rd.br) { y0 = hAt0(pts[0][0], pts[0][1]); y1 = hAt0(pts[n - 1][0], pts[n - 1][1]); }
    const Y = pts.map((p, i) => rd.br ? Math.max(y0 + (y1 - y0) * D[i] / D[n - 1], hAt(p[0], p[1])) + 0.52 : hAt(p[0], p[1]) + roadLift(rd.k, ri) + 0.02);
    const loop = Math.hypot(rd.p[0][0] - rd.p[rd.p.length - 1][0], rd.p[0][1] - rd.p[rd.p.length - 1][1]) < 0.5;
    const R = { pts, D, Y, L: D[n - 1], v: loop ? Math.min(v, 7) : v, w: rd.w, k: rd.k, ow: rd.ow || loop, loop, x: [], sg: [], id: roads.length, ri, wgt: D[n - 1] * (rd.k === 'residential' || rd.k === 'unclassified' ? 0.3 : rd.k.startsWith('motorway') || rd.k === 'trunk' ? 1.8 : 1) };
    roads.push(R);
    let d = 0; rd.p.forEach((q, i) => { if (i) d += Math.hypot(q[0] - rd.p[i - 1][0], q[1] - rd.p[i - 1][1]); const k = key(q); let a = joins.get(k); if (!a) joins.set(k, a = []); const end = loop ? -1 : i === 0 ? 0 : i === rd.p.length - 1 ? 1 : -1; a.push({ R, d: Math.min(d, R.L), end }); if (end < 0 && !(loop && i === rd.p.length - 1)) R.x.push({ d: Math.min(d, R.L), k }); });
  }
  if (rs) { const byRi = new Map(roads.map(R => [R.ri, R])); for (const a of rs.approaches) { const R = byRi.get(a.ri); if (R && !R.loop && (a.dir > 0 || !R.ow)) R.sg.push(a); } }
  const tot = roads.reduce((a, b) => a + b.wgt, 0), pickRoad = () => { let t = r() * tot; for (const rd of roads) { t -= rd.wgt; if (t <= 0) return rd; } return roads[0]; };
  const lane = (R) => R.ow ? (r() - 0.5) * Math.max(0, R.w - 3) : Math.min(R.w / 4, 3.4) * (R.w > 12 && r() < 0.5 ? 0.6 : 1);
  const types = ['car', 'car', 'car', 'car', 'suv', 'suv', 'suv', 'ute', 'ute', 'van', 'truck', 'bus'], veh = [], per = {};
  const DYN = { car: 2.2, suv: 2.0, ute: 1.9, van: 1.8, truck: 1.2, bus: 1.3 };
  const clear = (v) => { for (const o of veh) if (o.rd === v.rd && o.dir === v.dir && Math.abs(o.d - v.d) < 14 && Math.abs(o.lane - v.lane) < 2.4) return false; return true; };
  for (let i = 0; i < count; i++) {
    let v;
    for (let tries = 0; tries < 30; tries++) {
      const rd = pickRoad(); let type = types[(r() * types.length) | 0]; if (rd.k === 'busway') type = 'bus'; if ((rd.k === 'residential' || rd.k === 'living_street') && (type === 'truck' || type === 'bus')) type = 'car';
      v = { rd, type, d: r() * rd.L, dir: rd.ow ? 1 : (r() < 0.5 ? 1 : -1), f: 0.82 + r() * 0.3, lane: lane(rd) }; if (clear(v)) break;
    }
    v.k = (per[v.type] = (per[v.type] || 0) + 1) - 1; v.len = VT[v.type].len; v.wd = VT[v.type].w; v.a = DYN[v.type]; v.s = v.rd.v * v.f * 0.7; v.stopT = 0; v.commit = null; v.x = v.z = v.tx = v.tz = 0;
    veh.push(v);
  }
  const meshes = {}, c = new THREE.Color();
  for (const t of Object.keys(VT)) {
    const n = per[t] || 0; if (!n) continue; const T = VT[t], L = T.len / 2, hw = T.w / 2 - 0.3, hy = t === 'truck' ? 1.0 : t === 'bus' ? 0.75 : t === 'car' ? 0.66 : 0.82;
    const paint = new THREE.InstancedMesh(mergeGeometries(T.paint()), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.28, metalness: 0.4, clearcoat: 0.9, clearcoatRoughness: 0.12 }), n);
    const dark = new THREE.InstancedMesh(mergeGeometries(T.dark()), new THREE.MeshStandardMaterial({ color: 0x101214, roughness: 0.2, metalness: 0.6 }), n);
    const head = new THREE.InstancedMesh(mergeGeometries([box(-hw, hy, L, 0.34, 0.16, 0.05), box(hw, hy, L, 0.34, 0.16, 0.05)]), lifeMats.head, n);
    const tail = new THREE.InstancedMesh(mergeGeometries([box(-hw, hy + 0.12, -L, 0.3, 0.14, 0.05), box(hw, hy + 0.12, -L, 0.3, 0.14, 0.05)]), lifeMats.tail, n);
    for (let i = 0; i < n; i++) { c.setHex(T.cols[(r() * T.cols.length) | 0]); paint.setColorAt(i, c); }
    paint.castShadow = true; for (const m of [paint, dark, head, tail]) { m.userData.cuttable = true; m.frustumCulled = false; scene.add(m); }
    meshes[t] = [paint, dark, head, tail];
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), One = new THREE.Vector3(1, 1, 1), F = new THREE.Vector3(), Zp = new THREE.Vector3(0, 0, 1);
  const room = (v, o) => {   // is there space to join road o.R at o.d (no vehicle within a car length, either way)?
    const dir = o.end === 0 ? 1 : o.end === 1 ? -1 : 0;
    for (const q of veh) if (q !== v && q.rd === o.R && Math.abs(q.d - o.d) < (q.len + v.len) / 2 + 1.0 && (dir === 0 || q.dir === dir || o.R.ow || true)) return false;
    return true;
  };
  function turn(v) {     // at the end of a road, carry on along a road that joins here
    const rd = v.rd, end = v.dir > 0 ? rd.pts[rd.pts.length - 1] : rd.pts[0], opts = (joins.get(key(end)) || []).filter(o => o.R !== rd && !(o.R.ow && o.end === 1) && !((v.type === 'bus' || v.type === 'truck') && o.R.k === 'residential'));
    v.commit = null;
    if (opts.length) { const fr = opts.filter(o => room(v, o)); if (!fr.length) { if ((v.wait = (v.wait || 0) + curDt) > 4) { v.wait = 0; respawn(v); return; } v.d = v.dir > 0 ? rd.L + 0.001 : -0.001; v.s = 0; return; } v.wait = 0; opts.length = 0; opts.push(...fr); }
    if (!opts.length) { if (rd.ow) { const n = pickRoad(); v.rd = n; v.dir = n.ow ? 1 : 1; v.d = 0; } else { v.dir = -v.dir; v.d = Math.min(Math.max(v.d, 0), rd.L); } v.lane = lane(v.rd); return; }
    enter(v, opts[(r() * opts.length) | 0]);
  }
  const enter = (v, o) => { v.rd = o.R; v.d = o.d; v.dir = o.end === 0 ? 1 : o.end === 1 ? -1 : (o.R.ow || r() < 0.5 ? 1 : -1); v.lane = lane(o.R); v.commit = null; };
  // ---- car following (IDM) with signals acting as a stopped vehicle at the stop line
  const n = veh.length, ord = Array.from({ length: n }, (_, i) => i), keys = new Float64Array(n), grp = new Int32Array(n);
  const stats = { maxStop: 0, respawns: 0 };
  const respawn = (v) => { stats.respawns++; for (let t = 0; t < 12; t++) { const rd = pickRoad(); v.rd = rd; v.d = r() * rd.L; v.dir = rd.ow ? 1 : (r() < 0.5 ? 1 : -1); v.lane = lane(rd); if (clear(v)) break; } v.s = 0; v.stopT = 0; v.commit = null; };
  let curDt = 0.1;
  function step(dt) {
    curDt = dt;
    for (let i = 0; i < n; i++) { const v = veh[i], g = v.rd.id * 2 + (v.dir > 0 ? 1 : 0); grp[i] = g; keys[i] = g * 1e5 + Math.min(Math.max(v.d, 0), 99999); }
    for (let i = 1; i < n; i++) { const o = ord[i], k = keys[o]; let j = i - 1; while (j >= 0 && keys[ord[j]] > k) { ord[j + 1] = ord[j]; j--; } ord[j + 1] = o; }
    for (let p = 0; p < n; p++) {     // pass 1: decide new speed from positions at the start of the step
      const i = ord[p], v = veh[i], R = v.rd, s = v.s, v0 = Math.max(0.5, R.v * v.f), a = v.a, b = 3.0, sq = 2 * Math.sqrt(a * b);
      let lead = null;
      if (v.dir > 0) { for (let q = p + 1, c = 0; q < n && c < 5; q++, c++) { const j = ord[q]; if (grp[j] !== grp[i]) break; if (Math.abs(veh[j].lane - v.lane) < (veh[j].wd + v.wd) * 0.52) { lead = veh[j]; break; } } }
      else { for (let q = p - 1, c = 0; q >= 0 && c < 5; q--, c++) { const j = ord[q]; if (grp[j] !== grp[i]) break; if (Math.abs(veh[j].lane - v.lane) < (veh[j].wd + v.wd) * 0.52) { lead = veh[j]; break; } } }
      let acc = a * (1 - Math.pow(s / v0, 4)), maxMove = 1e9;
      if (lead) {
        const gap = (lead.d - v.d) * v.dir - (v.len + lead.len) / 2;
        if (gap < 80) { const ss = 2.0 + Math.max(0, s * 1.2 + s * (s - lead.s) / sq); acc = Math.min(acc, a * (1 - Math.pow(s / v0, 4) - (ss / Math.max(gap, 0.1)) ** 2)); maxMove = Math.max(0, gap - 0.5); }
      }
      for (const e of R.sg) {
        if (e.dir !== v.dir) continue; const dist = (e.d - v.d) * v.dir - v.len / 2;
        if (dist < -0.3) { if (v.commit === e) v.commit = null; continue; } if (dist > 90 || v.commit === e) continue;
        const st = e.j.st[e.g]; if (st === 0) continue;
        const need = s * s / (2 * Math.max(dist, 0.5));
        if ((st === 1 && need > 4.5) || (st === 2 && need > 9)) { v.commit = e; continue; }
        const ss = 2.0 + Math.max(0, s * 1.2 + s * s / sq); acc = Math.min(acc, a * (1 - Math.pow(s / v0, 4) - (ss / Math.max(dist + 1.0, 0.1)) ** 2));
        maxMove = Math.min(maxMove, Math.max(0, dist - 0.3 + 0.3));
      }
      let ns = Math.max(0, s + Math.max(acc, -9) * dt); ns = Math.min(ns, v0 * 1.15); let ds = ns * dt; if (ds > maxMove) { ds = maxMove; ns = ds / dt; }
      v.ns = ns; v.ds = ds;
    }
    for (const v of veh) {   // pass 2: move, then road logic
      v.s = v.ns; if (v.s < 0.3) { v.stopT += dt; if (v.stopT > stats.maxStop) stats.maxStop = v.stopT; } else v.stopT = 0;
      if (v.stopT > 110) { respawn(v); continue; }
      const d0 = v.d, R0 = v.rd; v.d += v.ds * v.dir;
      let moved = false;
      for (const x of R0.x) if ((x.d - d0) * (x.d - v.d) <= 0 && x.d !== d0 && r() < (R0.loop ? 0.45 : 0.3)) {     // side road here: maybe take it
        const opts = joins.get(x.k).filter(o => o.R !== R0 && !(o.R.ow && o.end === 1) && !(o.R.loop && R0.loop) && !((v.type === 'bus' || v.type === 'truck') && o.R.k === 'residential'));
        const fr = opts.filter(o => room(v, o)); if (fr.length) { enter(v, fr[(r() * fr.length) | 0]); moved = true; break; }
      }
      if (!moved && (v.d > v.rd.L || v.d < 0)) { if (v.rd.loop) v.d -= v.rd.L; else turn(v); }
    }
  }
  function write() {
    for (const v of veh) {
      const rd = v.rd; let lo = 0, hi = rd.D.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (rd.D[m] <= v.d) lo = m; else hi = m; }
      const a = rd.pts[lo], b = rd.pts[hi], f = (v.d - rd.D[lo]) / Math.max(1e-6, rd.D[hi] - rd.D[lo]);
      let tx = (b[0] - a[0]) * v.dir, tz = (b[1] - a[1]) * v.dir; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
      const y = rd.Y[lo] + (rd.Y[hi] - rd.Y[lo]) * f, dy = (rd.Y[hi] - rd.Y[lo]) * v.dir / L;
      v.x = a[0] + (b[0] - a[0]) * f + tz * v.lane; v.z = a[1] + (b[1] - a[1]) * f - tx * v.lane; v.tx = tx; v.tz = tz;
      P.set(v.x, y, v.z);      // keep left
      Q.setFromUnitVectors(Zp, F.set(tx, dy, tz).normalize()); M.compose(P, Q, One);
      for (const m of meshes[v.type]) m.setMatrixAt(v.k, M);
    }
    for (const t in meshes) for (const m of meshes[t]) m.instanceMatrix.needsUpdate = true;
  }
  function update(dt) {
    if (dt > 0) { const k = Math.ceil(dt / 0.4), h = dt / k; for (let i = 0; i < k; i++) step(h); }
    write();
  }
  update(0); return { update, count: veh.length, veh, stats };
}

// ---------------------------------------------------------------- people
export function buildPeople(scene, S, stationOf, green) {
  const r = rng(555), walkers = [], standing = [];
  const paths = S.roads.filter(rd => (rd.k === 'footway' || rd.k === 'pedestrian' || rd.k === 'path') && !rd.br && !(rd.layer < 0)).map(rd => {
    const pts = resample(rd.p, 5), D = [0]; for (let i = 1; i < pts.length; i++) D.push(D[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const mid = pts[pts.length >> 1], L = D[D.length - 1]; return { pts, D, L, wgt: L * (green && green.inPark(mid[0], mid[1]) ? 5 : 1) };
  }).filter(p => p.L > 25);
  for (const rd of S.roads) {          // street footpaths: walkers keep to the path on either side of the road
    const st = kerbOf(rd, S); if (!st) continue;
    const pts = resample(rd.p, 5), D = [0]; for (let i = 1; i < pts.length; i++) D.push(D[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const L = D[D.length - 1]; if (L > 40) paths.push({ pts, D, L, wgt: L * (st === 'city' || st === 'cityP' ? 2.2 : 0.45), side: rd.w / 2 + KERB[st].walk });
  }
  const tot = paths.reduce((a, b) => a + b.wgt, 0);
  for (let i = 0; i < 3000; i++) { let t = r() * tot, p = paths[0]; for (const q of paths) { t -= q.wgt; if (t <= 0) { p = q; break; } } walkers.push({ p, d: r() * p.L, dir: r() < 0.5 ? 1 : -1, v: 1.1 + r() * 0.5, off: p.side ? (r() < 0.5 ? -1 : 1) * (p.side + (r() - 0.5) * 0.8) : (r() - 0.5) * 1.2 }); }
  const inPoly = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
  for (const pl of S.platforms) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, cx = 0, cz = 0; for (const q of pl.p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); cx += q[0]; cz += q[1]; }
    if (!stationOf(cx / pl.p.length, cz / pl.p.length)) continue;
    for (let i = 0, tries = 0; i < 42 && tries < 900; tries++) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0); if (inPoly(pl.p, x, z)) { standing.push([x, pl.y + 1.0, z]); i++; } }
  }
  if (green) for (const q of green.spots) standing.push([q[0], hAt(q[0], q[1]) + 0.02, q[1]]);
  const n = walkers.length + standing.length, body = new THREE.InstancedMesh(figureBody(), lampLit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), 0.16), n);
  const head = new THREE.InstancedMesh(figureHead(), lampLit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), 0.16), n);
  const c = new THREE.Color(), M = new THREE.Matrix4(), SK = [0xe9c9a8, 0xc99874, 0x8d5a3c, 0xf1d6bd, 0x6a4530];
  const CL = [0x24406e, 0xb3261e, 0xf2f2f2, 0x1d1d1d, 0x3f7d53, 0xf2c200, 0x7b5ea7, 0x8a8d91, 0xe8641b, 0x2b6f8a];
  for (let i = 0; i < n; i++) { c.setHex(CL[(r() * CL.length) | 0]); body.setColorAt(i, c); c.setHex(SK[(r() * SK.length) | 0]); head.setColorAt(i, c); }
  standing.forEach((p, i) => { const k = walkers.length + i; M.makeRotationY(i * 2.39996); M.setPosition(p[0], p[1] + 0.68, p[2]); body.setMatrixAt(k, M); M.setPosition(p[0], p[1] + 1.52, p[2]); head.setMatrixAt(k, M); });
  body.castShadow = true; for (const m of [body, head]) { m.frustumCulled = false; scene.add(m); }
  function update(dt, t) {
    walkers.forEach((w, i) => {
      w.d += w.v * w.dir * dt; if (w.d > w.p.L || w.d < 0) { w.dir = -w.dir; w.d = Math.min(Math.max(w.d, 0), w.p.L); }
      let lo = 0, hi = w.p.D.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (w.p.D[m] <= w.d) lo = m; else hi = m; }
      const a = w.p.pts[lo], b = w.p.pts[hi], f = (w.d - w.p.D[lo]) / Math.max(1e-6, w.p.D[hi] - w.p.D[lo]);
      const tx = b[0] - a[0], tz = b[1] - a[1], L = Math.hypot(tx, tz) || 1, x = a[0] + tx * f + tz / L * w.off, z = a[1] + tz * f - tx / L * w.off, y = hAt(x, z) + 0.28 + Math.abs(Math.sin(t * 7 + i)) * 0.035;
      M.makeRotationY(Math.atan2(tx * w.dir, tz * w.dir)); M.setPosition(x, y + 0.68, z); body.setMatrixAt(i, M); M.setPosition(x, y + 1.52, z); head.setMatrixAt(i, M);
    });
    body.instanceMatrix.needsUpdate = head.instanceMatrix.needsUpdate = true;
  }
  update(0, 0); const shift = f => { standing.forEach((p, i) => { const h = f(p[0], p[1], p[2]), k = walkers.length + i; if (h) for (const m of [body, head]) { m.getMatrixAt(k, M); M.elements[13] += h; m.setMatrixAt(k, M); } }); };
  return { update, shift, count: n, platform: standing.length - (green ? green.spots.length : 0) };
}
