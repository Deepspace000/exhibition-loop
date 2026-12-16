// Working traffic lights and road signs. Brisbane drives on the LEFT; world frame x = east, z = south.
// Signals: clustered from OSM traffic_signals nodes, two-phase cycle per junction, read by buildTraffic (life.js).
// Signs: one canvas atlas, InstancedMesh plates facing oncoming drivers (never mirrored), poles on the left kerb.
import * as THREE from 'three';
import { settle, LITE, KEEP } from './device.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { poleCheck } from './railclear.js';
import { nearMap, W, grounds, outside, hAt, rng, kerbOf, KERB, onCarriageway, roadLift } from './world.js';

export const roadSignMats = [];
const RANK = { motorway: 0, motorway_link: 0.5, trunk: 1, trunk_link: 1.5, primary: 2, primary_link: 2.5, secondary: 3, secondary_link: 3.5, tertiary: 4, tertiary_link: 4.5, unclassified: 5, residential: 6, living_street: 7 };
const ABBR = [[/\bStreet\b/g, 'St'], [/\bRoad\b/g, 'Rd'], [/\bAvenue\b/g, 'Ave'], [/\bDrive\b/g, 'Dr'], [/\bTerrace\b/g, 'Tce'], [/\bPlace\b/g, 'Pl'], [/\bLane\b/g, 'La'], [/\bParade\b/g, 'Pde'], [/\bBoulevard\b/g, 'Bvd'], [/\bCrescent\b/g, 'Cres'], [/\bHighway\b/g, 'Hwy'], [/\bCourt\b/g, 'Ct']];
const A = 4, RED = 2;      // amber and all-red seconds

export function buildRoadSigns(scene, S, green) {
  const onRail = poleCheck(S);
  const r = rng(913), V3 = THREE.Vector3, M4 = new THREE.Matrix4(), X = new V3(), Y = new V3(), Z = new V3();
  const key = q => Math.round(q[0] * 2) * 100003 + Math.round(q[1] * 2);
  const counts = {};
  const bump = k => counts[k] = (counts[k] || 0) + 1;

  // ---- hazard mask: buildings, water, rail, platforms (roads are not hazards here; poles sit just off them)
  const SZ = 2048, GR = grounds().map(g => g.meta), HZ = [new Uint8Array(SZ * SZ * GR.length)], hc = document.createElement('canvas'), hg = hc.getContext('2d', { willReadFrequently: true }); hc.width = hc.height = SZ; GR.forEach((m, mi) => {
  const sx = SZ / (m.xmax - m.xmin), sz = SZ / (m.zmax - m.zmin);
  const nr = nearMap(m), path = (p, close) => { hg.beginPath(); p.forEach((q, i) => i ? hg.lineTo((q[0] - m.xmin) * sx, (q[1] - m.zmin) * sz) : hg.moveTo((q[0] - m.xmin) * sx, (q[1] - m.zmin) * sz)); if (close) hg.closePath(); };
  hg.fillStyle = '#000'; hg.fillRect(0, 0, SZ, SZ); hg.fillStyle = hg.strokeStyle = '#fff'; hg.lineJoin = 'round';
  for (const a of S.areas) if ((a.k === 'water' || a.k === 'pool' || a.k === 'railway') && nr(a.p)) { path(a.p, true); hg.fill(); }
  hg.lineWidth = 1.4 * sx; for (const b of S.buildings) if (nr(b.p, 1)) { path(b.p, true); hg.fill(); hg.stroke(); }
  for (const pl of S.platforms) { path(pl.p, true); hg.fill(); }
  hg.lineWidth = 9 * sx; for (const rl of S.rails) if (rl.kind !== 'tunnel' && nr(rl.pts)) { hg.beginPath(); rl.pts.forEach((q, i) => i ? hg.lineTo((q.x - m.xmin) * sx, (q.z - m.zmin) * sz) : hg.moveTo((q.x - m.xmin) * sx, (q.z - m.zmin) * sz)); hg.stroke(); }
  outside(m, hg, x => (x - m.xmin) * sx, z => (z - m.zmin) * sz);
  { const d = new Uint32Array(hg.getImageData(0, 0, SZ, SZ).data.buffer), o = HZ[0].subarray(mi * SZ * SZ, (mi + 1) * SZ * SZ), n = d.length; for (let i = 0; i < n; i++) o[i] = d[i]; } }); hc.width = hc.height = 1;
  const hazard = (x, z) => { for (let k = 0; k < GR.length; k++) { const m = GR[k], i = Math.floor((x - m.xmin) / (m.xmax - m.xmin) * SZ), j = Math.floor((z - m.zmin) / (m.zmax - m.zmin) * SZ); if (i >= 2 && j >= 2 && i < SZ - 2 && j < SZ - 2) return HZ[0][(k * SZ + j) * SZ + i] > 100; } return true; };

  // ---- road info and vertex index
  const RI = new Map(), vmap = new Map(), grid = new Map(), CELL = 25;
  const gk = (x, z) => Math.floor(x / CELL) * 100003 + Math.floor(z / CELL);
  S.roads.forEach((rd, ri) => {
    const rk = RANK[rd.k]; if (rk === undefined || rd.layer < 0 || rd.br || rd.p.length < 2) return;
    const p = rd.p, D = [0]; for (let i = 1; i < p.length; i++) D.push(D[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const loop = Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 0.5;
    const info = { ri, rd, p, D, L: D[D.length - 1], hw: rd.w / 2, rk, loop, ow: !!rd.ow, name: rd.n || '', ms: rd.ms, mot: rd.k.startsWith('motorway'), n: p.length };
    RI.set(ri, info);
    p.forEach((q, i) => {
      const k = key(q); let a = vmap.get(k); if (!a) vmap.set(k, a = []); a.push({ info, i });
      if (!info.mot) { const g = gk(q[0], q[1]); let b = grid.get(g); if (!b) grid.set(g, b = []); b.push({ info, i }); }
    });
  });
  const nearVerts = (x, z, rad) => { const out = []; const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), n = Math.ceil(rad / CELL); for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) { const l = grid.get((cx + a) * 100003 + (cz + b)); if (l) for (const e of l) { const q = e.info.p[e.i], d = Math.hypot(q[0] - x, q[1] - z); if (d <= rad) out.push({ e, d }); } } return out.sort((p, q) => p.d - q.d); };
  const pointAt = (info, d) => {
    d = Math.min(Math.max(d, 0), info.L); let lo = 0, hi = info.n - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (info.D[mid] <= d) lo = mid; else hi = mid; }
    const a = info.p[lo], b = info.p[hi], L = Math.max(1e-6, info.D[hi] - info.D[lo]), f = (d - info.D[lo]) / L;
    return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, tx: (b[0] - a[0]) / L, tz: (b[1] - a[1]) / L };
  };
  // occupancy of poles (2 m)
  const occ = new Map(), ok2 = (x, z) => { const cx = Math.floor(x / 2), cz = Math.floor(z / 2); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = occ.get((cx + a) * 100003 + (cz + b)); if (l) for (const q of l) if (Math.hypot(q[0] - x, q[1] - z) < 1.6) return false; } return true; };
  const occAdd = (x, z) => { const k = Math.floor(x / 2) * 100003 + Math.floor(z / 2); let l = occ.get(k); if (!l) occ.set(k, l = []); l.push([x, z]); };
  const onRoad = (x, z) => onCarriageway(S, x, z, 0.3);
  // kerb position: left of travel direction (dir) at road distance d; tries a few offsets to avoid hazards
  const kerb = (info, d, dir, offs = [1.3, 2.1, 3.0]) => {
    const P = pointAt(info, d), tx = P.tx * dir, tz = P.tz * dir, lx = tz, lz = -tx, st = kerbOf(info.rd, S), pk = st ? KERB[st].park : 0;      // stand behind the kerb, past any parking strip
    offs = offs.map(o => o + pk - (pk ? 0.75 : 0));
    for (const o of offs) { const x = P.x + lx * (info.hw + o), z = P.z + lz * (info.hw + o); if (!hazard(x, z) && ok2(x, z) && !onRoad(x, z)) return { x, z, tx, tz, lx, lz, P }; }
    return null;
  };
  // raised concrete island on the centre line of a two-way road: the only place a pole may stand inside the carriageway
  const islands = [];
  const island = (info, d, dir) => {
    if (info.ow || info.rd.w < 8 || info.rd.br) return null;
    for (const back of [2.6, 4, 6, 8, 11]) {
      const dd = d - dir * back; if (dd < 3 || dd > info.L - 3) continue; const P = pointAt(info, dd), tx = P.tx * dir, tz = P.tz * dir;
      let free = true; for (const u of [-3.6, -1.8, 0, 1.8, 3.2]) if (onCarriageway(S, P.x + tx * u, P.z + tz * u, 0.8, info.ri) || hazard(P.x + tx * u, P.z + tz * u)) free = false;
      const A = pointAt(info, dd - 2.6), B = pointAt(info, dd + 2.6); if (A.tx * B.tx + A.tz * B.tz < 0.995) free = false;      // straight stretch only
      const near = islands.find(q => Math.hypot(q.x - P.x, q.z - P.z) < 9); if (near && near.info !== info) free = false;
      if (near && near.info === info) return { ...near.k, tx, tz, lx: tz, lz: -tx };
      if (!free) continue;
      const k = { x: P.x, z: P.z, tx, tz, lx: tz, lz: -tx, P, isl: true }; islands.push({ x: P.x, z: P.z, tx, tz, info, k, y: roadLift(info.rd.k, 6) }); return k;
    }
    return null;
  };
  // signal pole: search along and out from the left kerb, then the right kerb on one-way roads, then an island
  // wide: second search for approaches with no room at the stop line: further back, further from the kerb, either side, or just past the junction
  const signalSpot = (info, d, dir, wide = false) => {
    const st = kerbOf(info.rd, S), pk = st ? KERB[st].park : 0;
    for (const sd of info.ow || wide ? [1, -1] : [1]) for (const back of wide ? [0, 2, 4, 7, 10, 14, 18, 23, -12, -16, -20, -25] : [0, 1.5, 3, 5, 7, 9.5, 12]) {
      const dd = d - dir * back; if (dd < 0 || dd > info.L) continue; const P = pointAt(info, dd), tx = P.tx * dir, tz = P.tz * dir, lx = tz * sd, lz = -tx * sd;
      for (const o of wide ? [0.5, 0.9, 1.5, 2.3, 3.2, 4.4, 5.8] : [0.7, 1.3, 2.1, 3.1, 4.4]) { const x = P.x + lx * (info.hw + pk + o), z = P.z + lz * (info.hw + pk + o); if (!hazard(x, z) && ok2(x, z) && !onRoad(x, z)) return { x, z, tx, tz, lx, lz, P, lat: info.hw + pk + o }; }
    }
    return wide ? null : island(info, d, dir);
  };

  // ================================================================= traffic signals
  const sigNodes = S.roadnodes.filter(n => n.k === 'traffic_signals');
  const sn = [];
  for (const n of sigNodes) { const nv = nearVerts(n.x, n.z, 14).filter(o => !o.e.info.loop); if (nv.length) sn.push({ n, v: nv[0].e, near: nv }); }
  const par = sn.map((_, i) => i), find = i => par[i] === i ? i : (par[i] = find(par[i]));
  for (let i = 0; i < sn.length; i++) for (let j = i + 1; j < sn.length; j++) if (Math.hypot(sn[i].n.x - sn[j].n.x, sn[i].n.z - sn[j].n.z) < 35) par[find(i)] = find(j);
  const clusters = new Map(); sn.forEach((s, i) => { const k = find(i); if (!clusters.has(k)) clusters.set(k, []); clusters.get(k).push(s); });
  const WALKN = S.roadnodes.filter(n => n.k === 'crossing' && n.c === 'traffic_signals');
  const junctions = [], approaches = [], sigPoint = [];
  const poleI = [], armI = [], headI = [], pedI = [];   // poleI {x,y,z,h,r}; armI {x,y,z,rx,rz,len}; headI {x,y,z,tx,tz,j,g}
  for (const list of clusters.values()) {
    let cx = 0, cz = 0; for (const s of list) { cx += s.n.x; cz += s.n.z; } cx /= list.length; cz /= list.length;
    const appr = new Map(), add = (info, i, dir, join, others) => {
      if (info.loop || info.mot || (info.ow && dir < 0)) return; const k = info.ri + ':' + dir; if (appr.has(k)) return;
      if (dir > 0 && i === 0) return; if (dir < 0 && i === info.n - 1) return;
      let ow = 0; for (const o of others) ow = Math.max(ow, o.info.rd.w); const off = join ? Math.min(11, Math.max(5, 3.5 + 0.5 * ow)) : 1.5;
      const dS = Math.min(Math.max(info.D[i] - dir * off, 0.5), info.L - 0.5);
      appr.set(k, { info, dir, d: dS, ri: info.ri });
    };
    const vertex = (e, tag) => {
      const info = e.info, i = e.i, others = (vmap.get(key(info.p[i])) || []).filter(o => o.info !== info && !o.info.mot);
      const join = others.length > 0 || i === 0 || i === info.n - 1;
      if (join) {
        for (const o of [{ info, i }, ...others]) { const oth = [{ info, i }, ...others].filter(q => q.info !== o.info); add(o.info, o.i, 1, true, oth); add(o.info, o.i, -1, true, oth); }
      } else { if (tag !== 'backward') add(info, i, 1, false, []); if (tag !== 'forward') add(info, i, -1, false, []); }
    };
    for (const s of list) vertex(s.v, s.n.dir);
    for (const o of nearVerts(cx, cz, 24)) { const e = o.e; if ((vmap.get(key(e.info.p[e.i])) || []).length >= 2 || e.i === 0 || e.i === e.info.n - 1) vertex(e); }
    let arr = [...appr.values()]; if (arr.length < 2) continue;
    const WN = WALKN.filter(n => Math.abs(n.x - cx) <= 60 && Math.abs(n.z - cz) <= 60);
    for (const a of arr) {      // cars stop just short of the walking crossing where the map shows one
      let b = null; for (const n of WN) { const v = (vmap.get(key([n.x, n.z])) || []).find(q => q.info === a.info); if (!v) continue; const d = a.info.D[v.i], e = Math.abs(d - a.d); if (e < 13 && (!b || e < b.e)) b = { d, e }; }
      if (b) a.d = Math.min(Math.max(b.d - a.dir * 3.0, 0.5), a.info.L - 0.5);
    }
    for (const a of arr) { const q = S.lines2?.stopAt.get(a.ri + ':' + a.dir), I = q && RI.get(q.ri); if (!I) continue; a.info = I; a.ri = q.ri; a.dir = q.dir; a.d = Math.min(Math.max(q.d - 0, 0.5), I.L - 0.5); a.planned = true; }      // the stop line painted there
    if (arr.filter(a => a.planned).length > 1) { const had = new Set(); arr = arr.filter(a => { const k = a.ri + ':' + a.dir; return a.planned && !had.has(k) && had.add(k); }); if (arr.length < 2) continue; }      // no stop lines or lights in the middle of the crossing
    const ref = arr.reduce((a, b) => b.info.hw > a.info.hw ? b : a), hdg = a => { const P = pointAt(a.info, a.d); return Math.atan2(P.tz * a.dir, P.tx * a.dir); };
    const th0 = hdg(ref);
    const hash = (a, b) => { const s = Math.sin(cx * a + cz * b) * 43758.5453; return s - Math.floor(s); };
    const j = { x: cx, z: cz, peds: [[], []], st: [2, 2], shown: [-1, -1], G: [18 + 12 * hash(12.9898, 78.233), 0], heads: [[], []], n: arr.length };
    let n1 = 0;
    for (const a of arr) { let df = Math.abs(((hdg(a) - th0) % Math.PI + Math.PI) % Math.PI); df = Math.min(df, Math.PI - df); a.g = df < Math.PI / 4 ? 0 : 1; if (a.g) n1++; }
    j.G[1] = n1 ? 18 + 12 * hash(39.346, 11.135) : 8; j.cyc = j.G[0] + j.G[1] + 2 * (A + RED); j.off = hash(73.156, 52.235) * j.cyc;
    junctions.push(j);
    const missed = [], lit = [0, 0];
    const stand = (a, k) => {
      if (onRail(k.x, k.z, hAt(k.x, k.z), hAt(k.x, k.z) + 7)) return;      // never in the way of trains
      lit[a.g]++;
      const mast = !k.isl && a.info.rd.w >= 11, ph = mast ? 6.8 : 4.0, y0 = hAt(k.x, k.z);
      occAdd(k.x, k.z);
      poleI.push({ x: k.x, y: y0 - 0.1, z: k.z, h: (mast ? 5.1 : ph) + 0.1, r: mast ? 0.11 : 0.075 }); if (!k.isl) pedI.push({ x: k.x, y: y0 + 2.35, z: k.z, tx: k.lx, tz: k.lz, ax: k.tx, az: k.tz, j, g: a.g });
      headI.push({ x: k.x - k.tx * 0.15, y: y0 + (mast ? 3.3 : 3.15), z: k.z - k.tz * 0.15, tx: k.tx, tz: k.tz, j, g: a.g });
      if (mast) {   // arm across the road to the middle of the travel lanes, with a second head hanging at its end
        const rx = -k.lx, rz = -k.lz, lat = a.info.ow ? 0 : a.info.hw * 0.5, len = k.lat - lat;
        armI.push({ x: k.x, y: y0 + 6.3, z: k.z, rx, rz, len });
        headI.push({ x: k.x + rx * len - k.tx * 0.1, y: y0 + 5.35, z: k.z + rz * len - k.tz * 0.1, tx: k.tx, tz: k.tz, j, g: a.g });
      }
    };
    for (const a of arr) { a.j = j; approaches.push(a); const k = signalSpot(a.info, a.d, a.dir); if (k) stand(a, k); else missed.push(a); }
    for (const a of missed) { const k = signalSpot(a.info, a.d, a.dir, true); if (k) { stand(a, k); continue; } bump('signalNoSpot');
      if (!lit[a.g]) { const P = pointAt(a.info, a.d), tx = P.tx * a.dir, tz = P.tz * a.dir, lat = a.info.hw + 0.35; stand(a, { x: P.x + tz * lat, z: P.z - tx * lat, tx, tz, lx: tz, lz: -tx, P, lat }); bump('signalForced'); } }      // no room anywhere: right on the kerb line
    for (const g of [0, 1]) if (arr.some(a => a.g === g) && !lit[g]) bump('signalDark');
  }
  // meshes for signals
  const grey = new THREE.MeshStandardMaterial({ color: 0x8d9296, roughness: 0.55, metalness: 0.6 });
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 8, 1); cyl.translate(0, 0.5, 0);
  const cylZ = new THREE.CylinderGeometry(1, 1, 1, 8, 1); cylZ.rotateX(Math.PI / 2); cylZ.translate(0, 0, 0.5);
  const setM = (px, py, pz, zx, zz, sx, sy, sz) => { Z.set(zx, 0, zz); X.set(zz, 0, -zx); Y.set(0, 1, 0); M4.makeBasis(X.multiplyScalar(sx), Y.multiplyScalar(sy), Z.multiplyScalar(sz)); M4.setPosition(px, py, pz); return M4; };
  const nPoles = () => poleI.length;
  const signPoleI = [];   // sign posts reuse the pole mesh (filled later)
  // heads
  const bw = new THREE.BoxGeometry(0.54, 1.34, 0.03); bw.translate(0, 0, -0.015);
  const bb = new THREE.BoxGeometry(0.5, 1.3, 0.06);
  const col = (g, c) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = a[i * 3 + 1] = a[i * 3 + 2] = c; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const headGeo = mergeGeometries([col(bw, 0.95), col(bb, 0.02)]);
  const headMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
  const nHead = headI.length;
  const headMesh = new THREE.InstancedMesh(headGeo, headMat, Math.max(1, nHead)); headMesh.count = nHead;
  const lampGeo = new THREE.CircleGeometry(0.15, 14), lampMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const lampMesh = new THREE.InstancedMesh(lampGeo, lampMat, Math.max(1, nHead * 3)); lampMesh.count = nHead * 3;
  const C0 = [[0.1, 0.008, 0.006], [0.1, 0.07, 0.0], [0.0, 0.07, 0.03]], C1 = [[2.0, 0.0, 0.12], [4.2, 3.0, 0.0], [0.05, 3.8, 1.5]];
  const lc = new THREE.Color();
  headI.forEach((h, i) => {
    headMesh.setMatrixAt(i, setM(h.x, h.y, h.z, -h.tx, -h.tz, 1, 1, 1));
    for (let k = 0; k < 3; k++) { const o = 0.4 - 0.4 * k; lampMesh.setMatrixAt(i * 3 + k, setM(h.x - h.tx * 0.04, h.y + o, h.z - h.tz * 0.04, -h.tx, -h.tz, 1, 1, 1)); lampMesh.setColorAt(i * 3 + k, lc.setRGB(...C0[k])); }
    h.j.heads[h.g].push(i);
  });
  const setLamps = (j, g, st) => {
    for (const i of j.heads[g]) for (let k = 0; k < 3; k++) { const on = st === 0 ? 2 : st === 1 ? 1 : 0; lampMesh.setColorAt(i * 3 + k, lc.setRGB(...(k === on ? C1[k] : C0[k]))); }
    lampMesh.instanceColor.needsUpdate = true;
  };
  for (const m of [headMesh, lampMesh]) { m.frustumCulled = true; m.instanceMatrix.needsUpdate = true; }
  headMesh.name = 'signal-heads'; lampMesh.name = 'signal-lamps';
  scene.add(headMesh, lampMesh); headMesh.computeBoundingSphere(); lampMesh.computeBoundingSphere();
  const armMesh = new THREE.InstancedMesh(cylZ, grey, Math.max(1, armI.length)); armMesh.count = armI.length; armMesh.name = 'signal-arms';
  // Brisbane's overhead arms bend out of the pole in a curve
  const R0 = 1.2, bend = new THREE.TorusGeometry(R0, 0.085, 6, 8, Math.PI / 2); bend.rotateY(Math.PI / 2); bend.translate(0, 0, R0);       // quarter circle from straight up to level
  const bendMesh = new THREE.InstancedMesh(bend, grey, Math.max(1, armI.length)); bendMesh.count = armI.length; bendMesh.name = 'signal-arms'; scene.add(bendMesh);
  armI.forEach((a, i) => { bendMesh.setMatrixAt(i, setM(a.x, a.y - R0, a.z, a.rx, a.rz, 1, 1, 1)); armMesh.setMatrixAt(i, setM(a.x + a.rx * R0, a.y, a.z + a.rz * R0, a.rx, a.rz, 0.07, 0.07, Math.max(0.2, a.len - R0))); }); if (armI.length) bendMesh.computeBoundingSphere();
  // walkers' lights and push buttons on the kerbside posts
  const pb = mergeGeometries([col(new THREE.BoxGeometry(0.3, 0.6, 0.16), 0.03)]), pedBox = new THREE.InstancedMesh(pb, headMat, Math.max(1, pedI.length)), pedLamp = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.2, 0.2), lampMat, Math.max(1, pedI.length * 2)), btn = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.28, 0.12), new THREE.MeshStandardMaterial({ color: 0xe0b21c, roughness: 0.6 }), Math.max(1, pedI.length));
  pedI.forEach((p, i) => { const x = p.x + p.ax * 0.26, z = p.z + p.az * 0.26; pedBox.setMatrixAt(i, setM(x, p.y, z, -p.tx, -p.tz, 1, 1, 1)); btn.setMatrixAt(i, setM(p.x - p.tx * 0.12, p.y - 1.3, p.z - p.tz * 0.12, -p.tx, -p.tz, 1, 1, 1)); for (const k of [0, 1]) { pedLamp.setMatrixAt(i * 2 + k, setM(x - p.tx * 0.085, p.y + (k ? -0.14 : 0.14), z - p.tz * 0.085, -p.tx, -p.tz, 1, 1, 1)); pedLamp.setColorAt(i * 2 + k, lc.setRGB(...(k ? C0[2] : C1[0]))); } p.j.peds[p.g].push(i); });
  for (const m of [pedBox, pedLamp, btn]) { m.count = pedI.length * (m === pedLamp ? 2 : 1); m.name = m === pedLamp ? 'signal-pedlamps' : 'signal-peds'; scene.add(m); if (pedI.length) m.computeBoundingSphere(); }
  const setPeds = (j, g, st) => { for (const i of j.peds[g]) { const go = st === 2; pedLamp.setColorAt(i * 2, lc.setRGB(...(go ? C0[0] : C1[0]))); pedLamp.setColorAt(i * 2 + 1, lc.setRGB(...(go ? C1[2] : C0[2]))); } if (pedLamp.instanceColor) pedLamp.instanceColor.needsUpdate = true; };
  scene.add(armMesh); if (armI.length) armMesh.computeBoundingSphere();
  counts.junctions = junctions.length; counts.heads = nHead; counts.signalPoles = poleI.length; counts.mastArms = armI.length; counts.approaches = approaches.length;
  const sigPos = junctions.map(j => [j.x, j.z]);
  const nearSignal = (x, z, rad = 40) => { for (const q of sigPos) if (Math.abs(q[0] - x) < rad && Math.abs(q[1] - z) < rad && Math.hypot(q[0] - x, q[1] - z) < rad) return true; return false; };

  // ================================================================= atlas
  const AT = 2048, ac = document.createElement('canvas'); ac.width = ac.height = AT;
  const g = ac.getContext('2d'); g.clearRect(0, 0, AT, AT);
  let curX = 0, curY = 0, rowH = 0;
  // street names have a sheet of their own, so each name gets big letters: 288 x 52 dots for a plate 1.5 m long (bigger than a real one, so it can be read from the air)
  const BT = LITE ? 2048 : 4096, BW = LITE ? 256 : 288, BH = LITE ? 48 : 52, bc = document.createElement('canvas'); bc.width = bc.height = BT; const bg = bc.getContext('2d'), bCols = Math.floor(BT / BW), bRows = Math.floor(BT / BH); let bN = 0;
  const faces = new Map();
  const cellAlloc = (cw, chh) => { if (curX + cw > AT) { curX = 0; curY += rowH; rowH = 0; } if (curY + chh > AT) return null; const c = { x: curX, y: curY }; curX += cw; rowH = Math.max(rowH, chh); return c; };
  const newFace = (id, cw, chh, w, h, back, draw) => {
    if (faces.has(id)) return faces.get(id); const c = cellAlloc(cw, chh); if (!c) { faces.set(id, null); return null; }
    g.save(); g.translate(c.x, c.y); g.beginPath(); g.rect(0, 0, cw, chh); g.clip(); draw(g, cw, chh); g.restore();
    const f = { u0: c.x / AT, v0: 1 - (c.y + chh) / AT, du: cw / AT, dv: chh / AT, w, h, back }; faces.set(id, f); return f;
  };
  const rrect = (x, y, w, h, rad) => { g.beginPath(); g.moveTo(x + rad, y); g.arcTo(x + w, y, x + w, y + h, rad); g.arcTo(x + w, y + h, x, y + h, rad); g.arcTo(x, y + h, x, y, rad); g.arcTo(x, y, x + w, y, rad); g.closePath(); };
  const fSpeed = n => newFace('speed' + n, 128, 160, 0.6, 0.75, 'box', (g, w, h) => {
    g.fillStyle = '#f4f4f0'; rrect(2, 2, w - 4, h - 4, 10); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 3; g.stroke();
    g.strokeStyle = '#c8102e'; g.lineWidth = 11; g.beginPath(); g.arc(w / 2, h / 2, 48, 0, 7); g.stroke();
    g.fillStyle = '#111'; g.font = 'bold ' + (n >= 100 ? 40 : 56) + 'px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('' + n, w / 2, h / 2 + 3);
  });
  const fStop = () => newFace('stop', 128, 128, 0.75, 0.75, 0.92, (g, w, h) => {
    const oct = (rad) => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; g[i ? 'lineTo' : 'moveTo'](w / 2 + Math.cos(a) * rad, h / 2 + Math.sin(a) * rad); } g.closePath(); };
    g.fillStyle = '#fff'; oct(66); g.fill(); g.fillStyle = '#c8102e'; oct(59); g.fill();
    g.fillStyle = '#fff'; g.font = 'bold 40px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('STOP', w / 2, h / 2 + 2);
  });
  const fGive = () => newFace('give', 128, 128, 0.75, 0.75, 0.4, (g, w, h) => {
    g.lineJoin = 'round'; g.fillStyle = '#c8102e'; g.beginPath(); g.moveTo(4, 14); g.lineTo(124, 14); g.lineTo(64, 120); g.closePath(); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(21, 24); g.lineTo(107, 24); g.lineTo(64, 99); g.closePath(); g.fill();
    g.fillStyle = '#111'; g.font = 'bold 19px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('GIVE', 64, 41); g.fillText('WAY', 64, 60);
  });
  const fNoEntry = () => newFace('noentry', 128, 128, 0.6, 0.6, 0.92, (g, w, h) => {
    g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); g.fillStyle = '#c8102e'; g.beginPath(); g.arc(64, 64, 56, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(18, 52, 92, 24);
  });
  const fOneWay = () => newFace('oneway', 128, 160, 0.45, 0.62, 'box', (g, w, h) => {
    g.fillStyle = '#111'; rrect(2, 2, w - 4, h - 4, 8); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(64, 14); g.lineTo(104, 70); g.lineTo(76, 70); g.lineTo(76, 112); g.lineTo(52, 112); g.lineTo(52, 70); g.lineTo(24, 70); g.closePath(); g.fill();
    g.font = 'bold 22px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ONE WAY', 64, 134);
  });
  const fBus = () => newFace('bus', 128, 160, 0.5, 0.625, 'box', (g, w, h) => {
    g.fillStyle = '#f4f4f0'; rrect(2, 2, w - 4, h - 4, 10); g.fill(); g.strokeStyle = '#1b4f9c'; g.lineWidth = 6; g.stroke();
    g.fillStyle = '#1b4f9c'; rrect(18, 30, 92, 54, 9); g.fill(); g.fillStyle = '#f4f4f0'; for (let i = 0; i < 4; i++) g.fillRect(25 + i * 21, 38, 15, 18); g.fillRect(25, 62, 78, 5);
    g.fillStyle = '#1b4f9c'; g.beginPath(); g.arc(40, 88, 9, 0, 7); g.arc(88, 88, 9, 0, 7); g.fill(); g.fillStyle = '#f4f4f0'; g.beginPath(); g.arc(40, 88, 4, 0, 7); g.arc(88, 88, 4, 0, 7); g.fill();
    g.fillStyle = '#1b4f9c'; g.font = 'bold 34px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BUS', 64, 128);
  });
  const fPed = () => newFace('ped', 128, 128, 0.7, 0.7, 0.68, (g, w, h) => {
    g.lineJoin = 'round'; g.fillStyle = '#111'; g.beginPath(); g.moveTo(64, 2); g.lineTo(126, 64); g.lineTo(64, 126); g.lineTo(2, 64); g.closePath(); g.fill();
    g.fillStyle = '#d4e600'; g.beginPath(); g.moveTo(64, 10); g.lineTo(118, 64); g.lineTo(64, 118); g.lineTo(10, 64); g.closePath(); g.fill();
    g.strokeStyle = '#111'; g.fillStyle = '#111'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(64, 34, 7, 0, 7); g.fill();
    g.beginPath(); g.moveTo(64, 44); g.lineTo(64, 70); g.moveTo(64, 70); g.lineTo(52, 92); g.moveTo(64, 70); g.lineTo(76, 92); g.moveTo(64, 50); g.lineTo(48, 62); g.moveTo(64, 50); g.lineTo(80, 60); g.stroke();
    g.lineWidth = 3; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(34 + i * 20, 102); g.lineTo(44 + i * 20, 102); g.stroke(); }
  });
  const fBlade = name => {
    const id = 'blade:' + name; if (faces.has(id)) return faces.get(id); if (bN >= bCols * bRows) { faces.set(id, null); return null; }
    const x = (bN % bCols) * BW, y = Math.floor(bN / bCols) * BH, w = BW, h = BH; bN++; bg.save(); bg.translate(x, y);
    bg.fillStyle = '#0b4a97'; bg.fillRect(0, 0, w, h); bg.strokeStyle = '#fff'; bg.lineWidth = h / 18; bg.strokeRect(h / 12, h / 12, w - h / 6, h - h / 6);
    let z = Math.round(h * 0.66); const ft = n => 'bold ' + n + 'px Arial, Helvetica, sans-serif'; bg.font = ft(z); while (bg.measureText(name).width > w - h * 0.5 && z > 9) { z--; bg.font = ft(z); }
    bg.fillStyle = '#fff'; bg.textAlign = 'center'; bg.textBaseline = 'middle'; bg.fillText(name, w / 2, h / 2 + 1); bg.restore();
    const f = { u0: x / BT, v0: 1 - (y + h) / BT, du: w / BT, dv: h / BT, w: 1.5, h: 0.27, back: 'box', sheet: 1 }; faces.set(id, f); return f;
  };

  // ================================================================= sign posts
  const plates = [];    // {f, x, y, z, nx, nz, w, h}
  const post = (x, z, ytop) => { if (onRail(x, z, hAt(x, z), hAt(x, z) + ytop)) return; occAdd(x, z); signPoleI.push({ x, y: hAt(x, z) - 0.1, z, h: ytop + 0.1, r: 0.04 }); };
  const place = (f, k, yc, extra = 0) => {   // k = kerb result; plate faces the driver (normal = -travel)
    if (!f || !k) return false; const y0 = hAt(k.x, k.z); post(k.x, k.z, yc + f.h / 2 + 0.2);
    plates.push({ f, x: k.x - k.tx * 0.045, y: y0 + yc, z: k.z - k.tz * 0.045, nx: -k.tx, nz: -k.tz, w: f.w, h: f.h }); return true;
  };
  const caps = { speed: 360, stop: 120, give: 240, blade: LITE ? 400 : 2500, bus: 200, ped: 140, oneway: 70, noentry: 70 };
  const sparse = (store, x, z, rad) => { const k = Math.floor(x / rad) * 100003 + Math.floor(z / rad); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = store.get((Math.floor(x / rad) + a) * 100003 + (Math.floor(z / rad) + b)); if (l) for (const q of l) if (Math.hypot(q[0] - x, q[1] - z) < rad) return false; } let l = store.get(k); if (!l) store.set(k, l = []); l.push([x, z]); return true; };
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const isJoinV = (info, i) => i === 0 || i === info.n - 1 || (vmap.get(key(info.p[i])) || []).length >= 2;

  // ---- STOP and GIVE WAY from OSM
  const used = new Set();
  const legsEnd = (info, i, dir) => { };
  const ctlAt = (x, z, kind, tagDir) => {
    const nv = nearVerts(x, z, 6); if (!nv.length) return;
    const e0 = nv[0].e, vs = (vmap.get(key(e0.info.p[e0.i])) || []).filter(o => !o.info.mot && !o.info.loop);
    let cand = [];
    for (const o of vs) { if (o.i === o.info.n - 1) cand.push({ info: o.info, i: o.i, dir: 1 }); else if (o.i === 0 && !o.info.ow) cand.push({ info: o.info, i: o.i, dir: -1 }); }
    if (cand.length) {
      const mx = Math.max(...cand.map(c => c.info.rk)); cand = cand.filter(c => c.info.rk === mx);
      if (cand.length === vs.length) cand = cand.slice(0, 1);       // all roads end here: sign on one
    } else if (tagDir) { const o = vs.find(q => q.info === e0.info) || e0; if (!(o.info.ow && tagDir === 'backward')) cand.push({ info: o.info, i: o.i, dir: tagDir === 'forward' ? 1 : -1 }); }
    for (const c of cand) {
      const kk = c.info.ri + ':' + c.dir; if (used.has(kk)) continue; if (nearSignal(c.info.p[c.i][0], c.info.p[c.i][1], 30)) continue;
      let ow = 0; for (const o of vs) if (o.info !== c.info) ow = Math.max(ow, o.info.rd.w);
      const dS = Math.min(Math.max(c.info.D[c.i] - c.dir * (2.5 + 0.5 * ow), 0.5), c.info.L - 0.5), k = kerb(c.info, dS, c.dir) || kerb(c.info, dS - c.dir * 4, c.dir) || island(c.info, dS, c.dir);
      if (kind === 'stop' ? place(fStop(), k, 2.4) : place(fGive(), k, 2.4)) { used.add(kk); bump(kind); }
    }
  };
  for (const n of S.roadnodes) if (n.k === 'stop') ctlAt(n.x, n.z, 'stop', n.dir);
  for (const n of S.roadnodes) if (n.k === 'give_way' && (counts.give || 0) < caps.give) ctlAt(n.x, n.z, 'give', n.dir);
  // inferred give-way: a minor road ending on a bigger road
  for (const [k, list] of vmap) {
    if ((counts.give || 0) >= caps.give) break;
    for (const o of list) {
      const info = o.info; if (info.mot || info.loop || info.rk < 5 || o.i !== info.n - 1 || info.L < 25) continue;
      const big = list.find(q => q.info !== info && !q.info.mot && q.info.rk <= info.rk - 1.5); if (!big || used.has(info.ri + ':1')) continue;
      const q = info.p[o.i]; if (nearSignal(q[0], q[1], 35)) continue;
      const dk = Math.max(0.5, info.L - (3 + 0.5 * big.info.rd.w)), kb = kerb(info, dk, 1) || kerb(info, dk - 4, 1) || island(info, dk, 1);
      if (place(fGive(), kb, 2.4)) { used.add(info.ri + ':1'); bump('give'); }
    }
  }

  // ---- speed limit signs
  const speedStore = new Map(), cands = [];
  for (const info of RI.values()) {
    if (info.mot || info.loop || info.rk > 6 || info.rk === 1.5 || info.rk === 2.5 || info.rk === 3.5 || info.rk === 4.5 || info.L < 60) continue;
    const v = info.ms || (info.rk <= 3 ? 60 : 50); if (v < 20 || v > 100) continue;
    for (let i = 0; i < info.n; i++) if (isJoinV(info, i)) {
      if (!nearSignal(info.p[i][0], info.p[i][1], 1) || true) {
        if (info.D[i] + 28 < info.L) cands.push({ info, d: info.D[i] + 16, dir: 1, v, t: info.ms ? 0 : 1 });
        if (!info.ow && info.D[i] - 28 > 0) cands.push({ info, d: info.D[i] - 16, dir: -1, v, t: info.ms ? 0 : 1 });
      }
    }
  }
  shuffle(cands); cands.sort((a, b) => a.t - b.t);
  for (const c of cands) {
    if ((counts.speed || 0) >= caps.speed) break; if (c.t && r() > 0.35) continue;
    const P = pointAt(c.info, c.d); if (!sparse(speedStore, P.x, P.z, 90)) continue;
    if (place(fSpeed(c.v), kerb(c.info, c.d, c.dir), 2.3)) bump('speed');
  }

  // ---- ONE WAY and NO ENTRY
  for (const info of shuffle([...RI.values()])) {
    if (!info.ow || info.mot || info.loop || info.rk > 6 || info.rk % 1 || info.L < 50) continue;
    if ((counts.oneway || 0) < caps.oneway && isJoinV(info, 0) && place(fOneWay(), kerb(info, 12, 1), 2.3)) bump('oneway');
    if ((counts.noentry || 0) < caps.noentry && isJoinV(info, info.n - 1) && place(fNoEntry(), kerb(info, info.L - Math.max(5, 3.5 + 0.5 * Math.max(0, ...(vmap.get(key(info.p[info.n - 1])) || []).filter(q => q.info !== info).map(q => q.info.rd.w))), -1), 2.3)) bump('noentry');
  }

  // ---- bus stops and pedestrian crossings
  const nearestRoad = (x, z, rad) => {
    let best = null; const seen = new Set();
    for (const o of nearVerts(x, z, rad + 30)) { const info = o.e.info; if (seen.has(info.ri)) continue; seen.add(info.ri);
      for (let i = 1; i < info.n; i++) { const a = info.p[i - 1], b = info.p[i], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1, t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / L2)), px = a[0] + dx * t, pz = a[1] + dz * t, d = Math.hypot(px - x, pz - z);
        if (d < rad && (!best || d < best.d)) { const L = Math.sqrt(L2); best = { info, d, ds: info.D[i - 1] + t * L, lat: ((x - px) * dz - (z - pz) * dx) / L * -1 * -1, tx: dx / L, tz: dz / L, px, pz }; } } }
    return best;
  };
  const busStore = new Map(), pedStore = new Map();
  for (const n of shuffle(S.roadnodes.filter(n => n.k === 'bus_stop'))) {
    if ((counts.bus || 0) >= caps.bus) break; const b = nearestRoad(n.x, n.z, 16); if (!b || b.info.mot || b.info.loop || b.info.rk > 6) continue;
    // left of travel (+) is (tz,-tx); side of the node relative to the road
    const side = (n.x - b.px) * b.tz + (n.z - b.pz) * -b.tx; let dir = side >= 0 ? 1 : -1; if (b.info.ow) dir = 1;
    if (!sparse(busStore, b.px, b.pz, 30)) continue;
    if (place(fBus(), kerb(b.info, b.ds, dir), 2.3)) bump('bus');
  }
  for (const n of shuffle(S.roadnodes.filter(n => n.k === 'crossing' && n.c !== 'traffic_signals'))) {
    if ((counts.ped || 0) >= caps.ped) break; const b = nearestRoad(n.x, n.z, 3); if (!b || b.info.mot || b.info.loop || b.info.rk > 6 || b.info.rk % 1) continue;
    if (nearSignal(b.px, b.pz, 35) || !sparse(pedStore, b.px, b.pz, 45)) continue;
    let okp = 0; for (const dir of b.info.ow ? [1] : [1, -1]) if (place(fPed(), kerb(b.info, b.ds - dir * 6, dir), 2.2)) okp++;
    if (okp) bump('ped');
  }

  // ---- street name blades at corners
  const nameOf = s => { let t = s; for (const [re, a] of ABBR) t = t.replace(re, a); return t; };
  const bladeStore = new Map();
  for (const [k, list] of shuffle([...vmap.entries()])) {
    if ((counts.blade || 0) >= caps.blade) break;
    const legs = []; const q0 = list[0].info.p[list[0].i];
    for (const o of list) { const info = o.info; if (info.mot || info.loop || !info.name || info.rk > 6.5 || info.rk % 1) continue;
      if (o.i < info.n - 1) { const b = info.p[o.i + 1], a = info.p[o.i], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; legs.push({ ux: (b[0] - a[0]) / L, uz: (b[1] - a[1]) / L, info }); }
      if (o.i > 0) { const b = info.p[o.i - 1], a = info.p[o.i], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; legs.push({ ux: (b[0] - a[0]) / L, uz: (b[1] - a[1]) / L, info }); } }
    if (legs.length < 3 || new Set(legs.map(l => l.info.name)).size < 2) continue;
    if (!sparse(bladeStore, q0[0], q0[1], 25)) continue;
    legs.forEach(l => l.a = Math.atan2(l.uz, l.ux)); legs.sort((p, q) => p.a - q.a);
    const corners = [];
    for (let i = 0; i < legs.length; i++) {
      const a = legs[i], b = legs[(i + 1) % legs.length]; if (a.info.name === b.info.name) continue;
      let gap = b.a - a.a; if (gap <= 0) gap += Math.PI * 2; if (gap < 1.0 || gap > 2.2) continue;
      let bx = a.ux + b.ux, bz = a.uz + b.uz; const bl = Math.hypot(bx, bz) || 1; bx /= bl; bz /= bl;
      corners.push({ a, b, bx, bz, gap });
    }
    if (!corners.length) continue;
    const opp = corners.find(c => c.bx * corners[0].bx + c.bz * corners[0].bz < -0.3), pick = [corners[0], ...(opp ? [opp] : []), ...corners.filter(c => c !== corners[0] && c !== opp)];      // one corner, the one across from it, then the rest
    let placed = 0;
    for (const c of pick) {
      if (placed >= 2) break;
      const d0 = Math.min(14, (Math.max(c.a.info.hw, c.b.info.hw) + 1.4) / Math.sin(c.gap / 2)); let x = 0, z = 0, good = false;
      for (const more of [0, 1.5, 3, 4.5, 6]) { x = q0[0] + c.bx * (d0 + more); z = q0[1] + c.bz * (d0 + more); if (!hazard(x, z) && ok2(x, z) && !onRoad(x, z)) { good = true; break; } }      // step back from the corner until the post is off the road
      if (!good) continue;
      const fa = fBlade(nameOf(c.a.info.name)), fb = fBlade(nameOf(c.b.info.name)); if (!fa || !fb) continue;
      const y0 = hAt(x, z); post(x, z, 3.25);
      // blade for street A faces drivers on street B (they read the name of the street they reach), and vice versa
      // each name can be read from both sides: a second face on the back of the plate
      for (const [f, u, yy] of [[fa, c.b, 3.02], [fb, c.a, 2.7]]) {
        plates.push({ f, x: x + u.ux * 0.04, y: y0 + yy, z: z + u.uz * 0.04, nx: u.ux, nz: u.uz, w: f.w, h: f.h });
        plates.push({ f, x: x + u.ux * 0.016, y: y0 + yy, z: z + u.uz * 0.016, nx: -u.ux, nz: -u.uz, w: f.w, h: f.h, bare: true });
      }
      bump('blade'); placed++;
    }
  }
  // ---- keep-left signs on the ends of the islands, and the islands themselves
  const fKeep = () => newFace('keepleft', 128, 160, 0.5, 0.62, 'box', (g, w, h) => {
    g.fillStyle = '#f4f4f0'; rrect(2, 2, w - 4, h - 4, 10); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#111'; g.font = 'bold 26px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('KEEP', w / 2, 24); g.fillText('LEFT', w / 2, 50);
    g.lineWidth = 13; g.strokeStyle = '#111'; g.beginPath(); g.moveTo(92, 74); g.lineTo(52, 122); g.stroke(); g.beginPath(); g.moveTo(34, 144); g.lineTo(36, 100); g.lineTo(74, 132); g.closePath(); g.fill();
  });
  const ip = [], ic = [], ii = [];
  for (const q of islands) {
    for (const e of [-1, 1]) { const x = q.x + q.tx * 1.9 * e, z = q.z + q.tz * 1.9 * e; place(fKeep(), { x, z, tx: -q.tx * e, tz: -q.tz * e }, 1.35); }
    const N = 20, ring = (w, l, dy, c) => { const o = ip.length / 3; for (let i = 0; i < N; i++) { const a = i / N * 6.28319, u = Math.cos(a) * w + Math.sign(Math.cos(a)) * (l - w), v = Math.sin(a) * w, x = q.x + q.tx * u + q.tz * v, z = q.z + q.tz * u - q.tx * v; ip.push(x, hAt(x, z) + q.y + dy, z); ic.push(c, c, c); } return o; };
    const a = ring(0.6, 2.7, -0.4, 0.75), b = ring(0.58, 2.68, 0.15, 0.85), c = ring(0.45, 2.5, 0.17, 0.85), d = ring(0.45, 2.5, 0.172, 0.5); for (const [m0, m1] of [[a, b], [b, c]]) for (let i = 0; i < N; i++) { const j = (i + 1) % N; ii.push(m0 + i, m0 + j, m1 + i, m0 + j, m1 + j, m1 + i); }
    for (let i = 1; i < N - 1; i++) ii.push(d, d + i, d + i + 1);
  }
  if (islands.length) {
    const ig = new THREE.BufferGeometry(); ig.setAttribute('position', new THREE.Float32BufferAttribute(ip, 3)); ig.setAttribute('color', new THREE.Float32BufferAttribute(ic, 3)); ig.setIndex(ii); ig.computeVertexNormals();
    const im = new THREE.Mesh(ig, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide })); im.name = 'street-islands'; im.receiveShadow = true; scene.add(im);
  }
  counts.islands = islands.length;
  counts.polesOnRoad = [...poleI, ...signPoleI].filter(p => onCarriageway(S, p.x, p.z) && !islands.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 3)).length;      // must be 0
  counts.plates = plates.filter(p => !p.bare).length;

  // ================================================================= build meshes for signs
  const poles = new THREE.InstancedMesh(cyl, grey, Math.max(1, poleI.length + signPoleI.length)); poles.count = poleI.length + signPoleI.length; poles.name = 'road-poles';
  [...poleI, ...signPoleI].forEach((p, i) => poles.setMatrixAt(i, setM(p.x, p.y, p.z, 0, 1, p.r, p.h, p.r)));
  scene.add(poles); poles.computeBoundingSphere();
  const np = plates.length;
  if (np) {
    const sheetMat = canvas => {
      const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; settle(tex);
      const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.5, alphaTest: 0.5 });
      mat.onBeforeCompile = sh => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 uvRect;')
          .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = vMapUv * uvRect.zw + uvRect.xy;\n#endif\n#ifdef USE_EMISSIVEMAP\nvEmissiveMapUv = vEmissiveMapUv * uvRect.zw + uvRect.xy;\n#endif');
      };
      roadSignMats.push(mat); return mat;
    };
    const bkBox = new THREE.BoxGeometry(1, 1, 0.02); bkBox.translate(0, 0, -0.012);
    const bkDisc = new THREE.CylinderGeometry(0.5, 0.5, 0.02, 16); bkDisc.rotateX(Math.PI / 2); bkDisc.translate(0, 0, -0.012);
    const bkMat = new THREE.MeshStandardMaterial({ color: 0x9a9fa3, roughness: 0.6, metalness: 0.5 });
    const nBox = plates.filter(p => p.f.back === 'box' && !p.bare).length, nDisc = plates.filter(p => p.f.back !== 'box').length;
    const backBox = new THREE.InstancedMesh(bkBox, bkMat, Math.max(1, nBox)); backBox.count = nBox;
    const backDisc = new THREE.InstancedMesh(bkDisc, bkMat, Math.max(1, nDisc)); backDisc.count = nDisc;
    let ib = 0, id = 0; const all = [backBox, backDisc];
    for (const [sheet, canvas, name] of [[0, ac, 'road-sign-faces'], [1, bc, 'street-name-faces']]) {
      const L = plates.filter(p => (p.f.sheet || 0) === sheet); if (!L.length) continue;
      const pg = new THREE.PlaneGeometry(1, 1), uvr = new Float32Array(L.length * 4); pg.setAttribute('uvRect', new THREE.InstancedBufferAttribute(uvr, 4));
      const face = new THREE.InstancedMesh(pg, sheetMat(canvas), L.length); face.name = name; all.push(face);
      L.forEach((p, i) => {
        const f = p.f; uvr[i * 4] = f.u0; uvr[i * 4 + 1] = f.v0; uvr[i * 4 + 2] = f.du; uvr[i * 4 + 3] = f.dv;
        face.setMatrixAt(i, setM(p.x, p.y, p.z, p.nx, p.nz, p.w, p.h, 1)); if (p.bare) return;
        if (f.back === 'box') backBox.setMatrixAt(ib++, setM(p.x, p.y, p.z, p.nx, p.nz, p.w, p.h, 1));
        else backDisc.setMatrixAt(id++, setM(p.x, p.y, p.z, p.nx, p.nz, p.w * f.back, p.h * f.back, 1));
      });
    }
    for (const mm of all) { mm.instanceMatrix.needsUpdate = true; scene.add(mm); if (mm.count) mm.computeBoundingSphere(); }
  }
  counts.signPoles = signPoleI.length;

  // ================================================================= signal clock
  let t = 0; const packs = new Map();
  const stateAt = (j, T) => {
    T = (T + j.off) % j.cyc; const g0 = j.G[0], g1 = j.G[1], e1 = g0 + A, e2 = e1 + RED, e3 = e2 + g1, e4 = e3 + A;
    if (T < g0) return [0, 2]; if (T < e1) return [1, 2]; if (T < e2) return [2, 2]; if (T < e3) return [2, 0]; if (T < e4) return [2, 1]; return [2, 2];
  };
  function update(sdt, night = 0) {
    t += sdt;
    for (const j of junctions) { const s = stateAt(j, t); for (let gi = 0; gi < 2; gi++) { j.st[gi] = s[gi]; if (j.shown[gi] !== s[gi]) { j.shown[gi] = s[gi]; setLamps(j, gi, s[gi]); setPeds(j, gi, s[gi]); } } }
    for (const q of packs.values()) for (const j of q.J) { const s = stateAt(j, t); for (let gi = 0; gi < 2; gi++) { j.st[gi] = s[gi]; if (j.shown[gi] !== s[gi]) { j.shown[gi] = s[gi]; for (const i of j.heads[gi]) for (let k = 0; k < 3; k++) q.lamps.setColorAt(i * 3 + k, lc.setRGB(...(k === (s[gi] === 0 ? 2 : s[gi] === 1 ? 1 : 0) ? C1[k] : C0[k]))); if (j.heads[gi].length) q.lamps.instanceColor.needsUpdate = true;
      const go = s[gi] === 2; for (const i of j.peds[gi]) { q.walk.setColorAt(i * 2, lc.setRGB(...(go ? C0[0] : C1[0]))); q.walk.setColorAt(i * 2 + 1, lc.setRGB(...(go ? C1[2] : C0[2]))); } if (j.peds[gi].length) q.walk.instanceColor.needsUpdate = true; } } }
    for (const mm of roadSignMats) mm.emissiveIntensity = 0.5 * night;
  }
  // ---- the lights of a suburb pack (packlife.js). J: the junctions [seconds of green for each direction, where in their round they start]; heads and peds: [x, y, z, direction x, z, junction, which of the two directions]
  const lightsOf = (geo, L, per, at) => { if (!L.length) return null; const m = new THREE.InstancedMesh(geo, lampMat, L.length * per); L.forEach((h, i) => { for (let k = 0; k < per; k++) { m.setMatrixAt(i * per + k, at(h, k)); m.setColorAt(i * per + k, lc.setRGB(...C0[0])); } }); m.name = per === 3 ? 'signal-lamps' : 'signal-pedlamps'; m.matrixAutoUpdate = false; m.computeBoundingSphere(); scene.add(m); return m; };
  function add(k, J, heads, peds) {
    const q = { J: J.map(([a, b, off]) => ({ G: [a, b], cyc: a + b + 2 * (A + RED), off, st: [2, 2], shown: [-1, -1], heads: [[], []], peds: [[], []] })) };
    heads.forEach((h, i) => q.J[h[5]].heads[h[6]].push(i)); peds.forEach((p, i) => q.J[p[5]].peds[p[6]].push(i));
    q.lamps = lightsOf(lampGeo, heads, 3, (h, c) => setM(h[0] - h[3] * 0.04, h[1] + 0.4 - 0.4 * c, h[2] - h[4] * 0.04, -h[3], -h[4], 1, 1, 1)); q.walk = lightsOf(pedLamp.geometry, peds, 2, (p, c) => setM(p[0], p[1] + (c ? -0.14 : 0.14), p[2], -p[3], -p[4], 1, 1, 1));
    packs.set(k, q); return q.J;
  }
  function drop(k) { const q = packs.get(k); if (!q) return; packs.delete(k); for (const m of [q.lamps, q.walk]) if (m) { scene.remove(m); m.dispose(); } }
  update(0, 0); HZ.length = 0; vmap.clear(); grid.clear();      // only needed to choose the places
  return { update, approaches, junctions, counts, islands, poles: poleI, plates, faces, add, drop, ...(KEEP ? { headI, pedI } : {}), mats: roadSignMats, time: () => t, stateAt };
}
