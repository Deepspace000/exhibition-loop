// Timber power poles, wires and house connections along the streets that have overhead power (the city centre has none: its cables are underground).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hAt, rng, kerbOf, KERB, onCarriageway, inMap } from './world.js';
import { poleCheck } from './railclear.js';
import { buildingGrid, nearestWall } from './nearby.js';
import { streetLamps } from './extras.js';
import { pick, settle, slim, KEEP } from './device.js';

function timber() { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d'), r = rng(8); g.fillStyle = '#7d7367'; g.fillRect(0, 0, 64, 256); for (let i = 0; i < 420; i++) { const v = r() < 0.5 ? 40 : 175; g.fillStyle = `rgba(${v},${v * 0.94},${v * 0.86},${0.05 + r() * 0.14})`; g.fillRect(r() * 64, r() * 256, 1, 20 + r() * 110); } for (let i = 0; i < 7; i++) { g.fillStyle = 'rgba(25,20,15,.55)'; g.fillRect(r() * 64, r() * 200, 1.4, 30 + r() * 60); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return settle(t); }
export function buildPower(scene, S, signalPoles = []) {
  const D = S.streets.power || {}, onRail = poleCheck(S), B = buildingGrid(S), r = rng(515), poles = [], ends = [], links = [];
  // points sorted into squares, so a search looks only at what is near
  const cells = C => { const m = new Map(); return { add(q) { const k = Math.floor(q.x / C) * 100003 + Math.floor(q.z / C); let l = m.get(k); if (!l) m.set(k, l = []); l.push(q); }, near(x, z, f) { const i = Math.floor(x / C), j = Math.floor(z / C); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = m.get((i + a) * 100003 + j + b); if (l) for (const q of l) if (f(q)) return true; } return false; } }; };
  const SP = cells(16), PG = cells(16); for (const q of signalPoles) SP.add(q); const taken = (x, z) => SP.near(x, z, q => Math.abs(q.x - x) < 1.6 && Math.abs(q.z - z) < 1.6);
  const spot = (rd, s, sd, st) => {       // a clear place behind the kerb near this distance along the road
    for (const sh of [0, 3, -3, 6, -6, 10, -10]) { let d = s + sh, i = 1, a, b, L = 0; if (d < 0) continue; for (; i < rd.p.length; i++) { a = rd.p[i - 1]; b = rd.p[i]; L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6; if (d <= L || i === rd.p.length - 1) break; d -= L; } if (d > L + 0.5) continue; const tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L;
      for (const o of [0.75, 1.3, 2.1]) { const k = rd.w / 2 + (st ? KERB[st].park + 0.25 : 0.3) + o, x = a[0] + tx * d - tz * k * sd, z = a[1] + tz * d + tx * k * sd; if (!inMap(x, z, 4) || onCarriageway(S, x, z, 0.35) || B.at(x, z) || onRail(x, z, hAt(x, z) - 0.5, hAt(x, z) + 11.5) || taken(x, z)) continue; return { x, z, y: hAt(x, z), tx, tz, sd }; } }
    return null;
  };
  for (const ri in D) {
    const rd = S.roads[ri]; if (!rd) continue; const st = kerbOf(rd, S);
    for (const [s0, s1, sd, hv] of D[ri]) {
      const n = Math.max(1, Math.round((s1 - s0) / 37)), row = [], first = Math.abs(Math.round(rd.p[0][0] * 7 + rd.p[0][1] * 13 + s0)) % 8;      // which poles carry a light or a transformer goes by the street, not by a count over the whole map: the same with and without other suburbs
      for (let i = 0; i <= n; i++) { const s = s1 - s0 < 14 ? (s0 + s1) / 2 : s0 + (s1 - s0) * (n === 1 ? i : (i + 0.2) / (n + 0.4)); if (s1 - s0 < 14 && i) break; const q = spot(rd, s, sd, st); if (!q) continue; if (PG.near(q.x, q.z, p => Math.abs(p.x - q.x) < 15 && Math.abs(p.z - q.z) < 15)) continue; q.hv = hv; q.k = rd.k; q.id = poles.length; q.n = 0; q.at = row.length + first; poles.push(q); PG.add(q); row.push(q); }
      for (let i = 1; i < row.length; i++) if (Math.hypot(row[i].x - row[i - 1].x, row[i].z - row[i - 1].z) < 75) { links.push([row[i - 1], row[i]]); row[i].n++; row[i - 1].n++; }
      if (row.length) { ends.push(row[0]); if (row.length > 1) ends.push(row.at(-1)); else ends.push(row[0]); }
    }
  }
  // join one stretch to the next
  const clear = (a, b) => { for (const f of [0.25, 0.4, 0.5, 0.6, 0.75]) { const h = B.at(a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f); if (h && h.h > 6.8) return false; } return true; }, cand = [], used = new Set(links.map(l => l[0].id * 1e5 + l[1].id));
  const EG = cells(62); ends.forEach((b, j) => { EG.near(b.x, b.z, q => { const d = Math.hypot(q.a.x - b.x, q.a.z - b.z); if (q.a !== b && d > 9 && d < 62) cand.push([d, q.a, b, q.i * 1e6 + j]); return false; }); EG.add({ x: b.x, z: b.z, a: b, i: j }); }); cand.sort((a, b) => a[3] - b[3]);
  cand.sort((a, b) => a[0] - b[0]); for (const [, a, b] of cand) { const k = Math.min(a.id, b.id) * 1e5 + Math.max(a.id, b.id); if (a.n > 2 || b.n > 2 || a.n > 1 && b.n > 1 || used.has(k) || !clear(a, b)) continue; used.add(k); a.n++; b.n++; links.push([a, b]); }
  const live = poles.filter(p => p.n > 0);
  // ---- the poles
  const M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(), H = 10.4, put = (m, i, p, y = 0, s = 1) => { X.set(-p.tz, 0, p.tx); Z.set(-X.z, 0, X.x); M.makeBasis(X, Y, Z); M.scale(new THREE.Vector3(1, s, 1)); M.setPosition(p.x, p.y + y, p.z); m.setMatrixAt(i, M); };
  const wood = new THREE.MeshStandardMaterial({ map: timber(), roughness: 0.95 }), grey = new THREE.MeshStandardMaterial({ color: 0x9aa0a2, roughness: 0.6, metalness: 0.25 }), pot = new THREE.MeshStandardMaterial({ color: 0x8a5a3c, roughness: 0.35 });
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), shaft = new THREE.CylinderGeometry(0.115, 0.17, H + 0.6, 9, 1); shaft.translate(0, H / 2 - 0.3, 0);
  const add = (list, geo, mat, y) => { if (!list.length) return; const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((p, i) => put(m, i, p, y)); m.name = 'power-poles'; m.castShadow = true; m.userData.cuttable = true; m.computeBoundingSphere(); scene.add(m); };
  const hv = live.filter(p => p.hv), LV = [-0.95, -0.35, 0.35, 0.95], HV = [-1.1, 0.35, 1.1], pin = (x, y) => new THREE.CylinderGeometry(0.035, 0.05, 0.17, 6).translate(x, y, 0.1);
  add(live, shaft, wood, 0); add(live, mergeGeometries([box(2.2, 0.1, 0.1, 0, 8.3, 0.17)]), wood, 0); add(live, mergeGeometries(LV.map(x => pin(x, 8.43))), pot, 0);
  add(hv, mergeGeometries([box(2.5, 0.12, 0.1, 0, 9.95, 0.17)]), wood, 0); add(hv, mergeGeometries(HV.map(x => pin(x, 10.1))), pot, 0);
  const trans = hv.filter(p => p.at % 8 === 3); add(trans, mergeGeometries([new THREE.CylinderGeometry(0.34, 0.34, 0.95, 12).translate(-0.02, 6.7, -0.5), box(0.1, 0.25, 0.5, 0, 7.1, -0.3), ...[-0.18, 0.18].map(x => new THREE.CylinderGeometry(0.03, 0.04, 0.26, 6).translate(x, 7.28, -0.5))]), grey, 0);
  const lit = live.filter(p => p.at % 2 === 0); for (const p of lit) p.lamp = true;
  // a street light on an arm over the road, on every second pole
  if (lit.length) { const arm = new THREE.InstancedMesh(box(2.2, 0.07, 0.07, 1.1, 7.55, 0).rotateZ(0), grey, lit.length), head = new THREE.InstancedMesh(box(0.62, 0.11, 0.26, 2.35, 7.53, 0), streetLamps.mat, lit.length); lit.forEach((p, i) => { const q = { ...p, tx: -p.tx * p.sd * -1, tz: -p.tz * p.sd * -1 }; q.tx = -p.tx * p.sd; q.tz = -p.tz * p.sd; put(arm, i, q); put(head, i, q); const e = head.instanceMatrix.array, x = e[i * 16] * 2.35 + e[i * 16 + 12], z = e[i * 16 + 2] * 2.35 + e[i * 16 + 14], c = streetLamps.colour(x, z, p.k); head.setColorAt(i, new THREE.Color(...c)); streetLamps.list.push({ x, y: p.y, z, c, h: 7.5, p: p.hv ? 0.95 : 0.8 }); }); for (const m of [arm, head]) { m.name = 'power-poles'; m.userData.cuttable = true; m.computeBoundingSphere(); scene.add(m); } }
  // ---- wires, hanging in a curve, and a line down to the houses
  const seg = pick(7, 5, 3), TS = 500, tiles = new Map(), span = (a, b, sag) => { const k = Math.floor(a[0] / TS) + ',' + Math.floor(a[2] / TS); let t = tiles.get(k); if (!t) tiles.set(k, t = { x: (Math.floor(a[0] / TS) + 0.5) * TS, z: (Math.floor(a[2] / TS) + 0.5) * TS, W: [], m: null, r: TS * 0.71 }); t.W.push(...a, ...b, sag); };      // only the two ends of every wire are kept; the curves are drawn for the streets near the view
  const curves = W => { const V = new Float32Array(W.length / 7 * seg * 6); let o = 0; for (let w = 0; w < W.length; w += 7) { let x = W[w], y = W[w + 1], z = W[w + 2]; const dx = W[w + 3] - x, dy = W[w + 4] - y, dz = W[w + 5] - z, x0 = x, y0 = y, z0 = z; for (let i = 1; i <= seg; i++) { const f = i / seg; V[o++] = x; V[o++] = y; V[o++] = z; V[o++] = x = x0 + dx * f; V[o++] = y = y0 + dy * f - W[w + 6] * 4 * f * (1 - f); V[o++] = z = z0 + dz * f; } } return V; };
  const tip = (p, x, y) => [p.x - p.tz * x - p.tx * 0.1, p.y + y, p.z + p.tx * x - p.tz * 0.1];
  for (const [a, b] of links) { const f = a.tx * b.tx + a.tz * b.tz < 0 ? -1 : 1, d = Math.hypot(a.x - b.x, a.z - b.z), sag = 0.35 + d * 0.013; for (const x of LV) span(tip(a, x, 8.52), tip(b, x * f, 8.52), sag); if (a.hv && b.hv) for (const x of HV) span(tip(a, x, 10.18), tip(b, x * f, 10.18), sag * 0.8); }
  let drops = 0; for (const p of live) { const L = B.near(p.x, p.z, 27).filter(b => b.h < 12 && !b.lm && b.c !== 'roof' && b.c !== 'carport' && b.c !== 'garage').map(b => ({ b, w: nearestWall(b, p.x, p.z) })).filter(q => q.w.d < 26 && q.w.d > 2).sort((a, b) => a.w.d - b.w.d).slice(0, 3);
    for (const { b, w } of L) { if (b.fed) continue; b.fed = true; drops++; span([p.x, p.y + 8.1, p.z], [w.x, hAt(w.x, w.z) + Math.min(5.6, Math.max(2.7, b.h * 0.72)), w.z], 0.35 + w.d * 0.02); } }
  for (const t of tiles.values()) t.W = new Float32Array(t.W); const lm = new THREE.LineBasicMaterial({ color: 0x17181a, transparent: true, opacity: 0.9, depthWrite: false });
  lm.onBeforeCompile = sh => { sh.vertexShader = 'varying float vFar;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvFar = -mvPosition.z;'); sh.fragmentShader = 'varying float vFar;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a *= min(1.0, 70.0 / max(vFar, 1.0)); if (vFar > 1100.0) discard;'); };      // one thin line each: fade them with distance
  // wires further than 1100 m are not drawn at all, so their curves need not exist
  let first = true; const update = cam => { const t0 = performance.now(), C = cam.position; for (const t of tiles.values()) { const d = Math.hypot(t.x - C.x, t.z - C.z) - t.r; if (t.m) { if (d > 1500) { scene.remove(t.m); t.m.geometry.dispose(); t.m = null; } } else if (d < 1200 && C.y < 1300 && (first || performance.now() - t0 < 4)) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(curves(t.W), 3)); t.m = new THREE.LineSegments(g, lm); t.m.name = 'street-wires'; t.m.matrixAutoUpdate = false; g.computeBoundingSphere(); slim(g); scene.add(t.m); } } first = false; };
  const come = (k, W, x, z, r) => { if (W.length) tiles.set('pack ' + k, { x, z, r, W, m: null }); }, drop = k => { const t = tiles.get('pack ' + k); if (!t) return; if (t.m) { scene.remove(t.m); t.m.geometry.dispose(); } tiles.delete('pack ' + k); };
  return { update, add: come, drop, ...(KEEP ? { tiles } : {}), poles: live.length, list: live, hv: hv.length, links: links.length, drops, transformers: trans.length };
}
