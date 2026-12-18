// Street fittings where the game has only the streets (every suburb off the built railway sections): power poles and wires, street lights,
// street name signs, traffic lights and give way signs. Nothing is stored: each 400 m square near the view is worked out from the streets the
// game already has (data/regionroads.bin, src/regionroads.js) and given back when the view goes away.
// Inside the built sections only the street name signs that are missing there are added (the sign sheet ran full when those squares were packed).
// Traffic light places: Brisbane City Council open data (src/signalsites.js); outside the city they are put where two main roads cross.
// Which side of a street the poles stand on is not surveyed here.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { inMap, hAt } from './world.js';
import { region, landAt, uni } from './region.js';
import { pts } from './regionroads.js';
import { more, inOutline } from './nearby.js';
import { streetLamps } from './extras.js';
import { pick, settle } from './device.js';
import { SITES } from './signalsites.js';

const SQ = 400, NEAR = pick(850, 650, 450), BURIED = [[39200, 57500, 41500, 66500]];      // Surfers Paradise to Broadbeach: cables under the ground, lamps on their own columns
const ABBR = [[/\bStreet\b/g, 'St'], [/\bRoad\b/g, 'Rd'], [/\bAvenue\b/g, 'Ave'], [/\bDrive\b/g, 'Dr'], [/\bTerrace\b/g, 'Tce'], [/\bPlace\b/g, 'Pl'], [/\bLane\b/g, 'La'], [/\bParade\b/g, 'Pde'], [/\bBoulevard\b/g, 'Bvd'], [/\bCrescent\b/g, 'Cres'], [/\bHighway\b/g, 'Hwy'], [/\bCourt\b/g, 'Ct']];
const short = n => ABBR.reduce((s, [a, b]) => s.replace(a, b), n);
const sites = new Map(), sk = (x, z) => Math.floor(x / 500) * 100003 + Math.floor(z / 500);
for (let i = 0; i < SITES.length; i += 2) { const k = sk(SITES[i], SITES[i + 1]); if (!sites.has(k)) sites.set(k, []); sites.get(k).push([SITES[i], SITES[i + 1]]); }
const sitesNear = (x, z, r) => { const R = []; for (let a = Math.floor((x - r) / 500); a <= Math.floor((x + r) / 500); a++) for (let b = Math.floor((z - r) / 500); b <= Math.floor((z + r) / 500); b++) for (const q of sites.get(a * 100003 + b) || []) if (Math.hypot(q[0] - x, q[1] - z) < r) R.push(q); return R; };

export function buildFittings(APP) {
  const { scene, camera, controls, hooks, env } = APP, H = () => region.roads;
  const shapes = () => {
    const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), cyl = (a, b, h, y, n = 6) => new THREE.CylinderGeometry(a, b, h, n).translate(0, y, 0);
    return {
      shaft: cyl(0.115, 0.17, 11, 4.9, 7), cross: mergeGeometries([box(2.2, 0.1, 0.1, 0, 8.3, 0.17), ...[-0.95, -0.35, 0.35, 0.95].map(x => box(0.07, 0.16, 0.07, x, 8.43, 0.17))]), top: mergeGeometries([box(2.5, 0.12, 0.1, 0, 9.95, 0.17), ...[-1.1, 0.35, 1.1].map(x => box(0.07, 0.16, 0.07, x, 10.1, 0.17))]),
      arm: box(2.2, 0.07, 0.07, 1.1, 7.55, 0), head: box(0.62, 0.11, 0.26, 2.35, 7.53, 0), column: cyl(0.08, 0.14, 9.8, 4.8),
      sigPole: cyl(0.075, 0.095, 3.6, 1.7), sigBox: box(0.34, 0.95, 0.24, 0, 3.55, 0), lamp: new THREE.CircleGeometry(0.11, 10), post: cyl(0.04, 0.04, 3.3, 1.55, 5), shortPost: cyl(0.035, 0.035, 2.75, 1.3, 5), tri: new THREE.PlaneGeometry(0.9, 0.9).translate(0, 2.35, 0)
    };
  };
  const G = shapes(), giveTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.beginPath(); g.moveTo(4, 10); g.lineTo(124, 10); g.lineTo(64, 118); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 11; g.lineJoin = 'round'; g.strokeStyle = '#c9201c'; g.stroke(); g.fillStyle = '#111'; g.font = 'bold 19px Arial'; g.textAlign = 'center'; g.fillText('GIVE', 64, 42); g.fillText('WAY', 64, 63); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return settle(t); })();
  const M = {
    wood: new THREE.MeshStandardMaterial({ color: 0x766a5c, roughness: 0.95 }), grey: new THREE.MeshStandardMaterial({ color: 0x8b9194, roughness: 0.55, metalness: 0.35 }), black: new THREE.MeshStandardMaterial({ color: 0x17191b, roughness: 0.6 }),
    lamp: new THREE.MeshBasicMaterial({ toneMapped: false }), give: new THREE.MeshStandardMaterial({ map: giveTex, alphaTest: 0.5, roughness: 0.6, emissive: 0xffffff, emissiveMap: giveTex, emissiveIntensity: 0.22 }), back: new THREE.MeshStandardMaterial({ map: giveTex, alphaTest: 0.5, color: 0x777777, roughness: 0.6 }),
    wire: new THREE.LineBasicMaterial({ color: 0x17181a, transparent: true, opacity: 0.85, depthWrite: false })
  };
  M.wire.onBeforeCompile = sh => { sh.vertexShader = 'varying float vFar;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvFar = -mvPosition.z;'); sh.fragmentShader = 'varying float vFar;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a *= min(1.0, 70.0 / max(vFar, 1.0));'); };

  // the streets as this module sees them, read once each
  const road = r => r.fit ||= (() => { const P = pts(r); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const D = [0]; P.forEach((p, i) => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); if (i) D.push(D[i - 1] + Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1])); }); return { P, D, L: D[D.length - 1], x0, x1, z0, z1 }; })();
  const along = (F, d) => { let i = 1; while (i < F.D.length - 1 && F.D[i] < d) i++; const a = F.P[i - 1], b = F.P[i], l = F.D[i] - F.D[i - 1] || 1e-6, t = (d - F.D[i - 1]) / l, tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l; return [a[0] + tx * l * t, a[1] + tz * l * t, tx, tz]; };
  const gather = (x0, z0, x1, z1) => { const R = []; for (const t of H().tiles.values()) { if (t.x < x0 - 2000 || t.x > x1 + 2000 || t.z < z0 - 2000 || t.z > z1 + 2000) continue; for (const list of [t.m, t.s]) for (const r of list) { const F = road(r); if (F.x1 > x0 && F.x0 < x1 && F.z1 > z0 && F.z0 < z1) R.push(r); } } return R; };

  function make(i, j, key, built) {
    const x0 = i * SQ, z0 = j * SQ, R = gather(x0 - 60, z0 - 60, x0 + SQ + 60, z0 + SQ + 60), here = (x, z) => x >= x0 && x < x0 + SQ && z >= z0 && z < z0 + SQ;
    // is this spot on the road? (every street's pieces in 30 m cells)
    const C = new Map(), ck = (a, b) => a * 100003 + b; for (const r of R) { const { P } = road(r), hw = r.w / 2; for (let n = 1; n < P.length; n++) { const a = P[n - 1], b = P[n]; if (Math.max(a[0], b[0]) < x0 - 80 || Math.min(a[0], b[0]) > x0 + SQ + 80 || Math.max(a[1], b[1]) < z0 - 80 || Math.min(a[1], b[1]) > z0 + SQ + 80) continue; for (let u = Math.floor((Math.min(a[0], b[0]) - hw - 1) / 30); u <= Math.floor((Math.max(a[0], b[0]) + hw + 1) / 30); u++) for (let v = Math.floor((Math.min(a[1], b[1]) - hw - 1) / 30); v <= Math.floor((Math.max(a[1], b[1]) + hw + 1) / 30); v++) { const k = ck(u, v); let l = C.get(k); if (!l) C.set(k, l = []); l.push([a[0], a[1], b[0], b[1], hw]); } } }
    const onRoad = (x, z, pad) => { for (const s of C.get(ck(Math.floor(x / 30), Math.floor(z / 30))) || []) { const dx = s[2] - s[0], dz = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(s[0] + dx * t - x, s[1] + dz * t - z) < s[4] + pad) return true; } return false; };
    const Y = (x, z) => built ? hAt(x, z) : landAt(x, z), P = uni.uPort.value, inPort = (x, z) => uni.uPortOn.value > 0.5 && x > P.x && z > P.y && x < P.x + 1 / P.z && z < P.y + 1 / P.w;
    const free = (x, z, pad = 0.35) => !onRoad(x, z, pad) && !inPort(x, z) && landAt(x, z) > 0.25 && (built || !inMap(x, z, 6));
    const poles = [], columns = [], wires = [], lamps = [], sig = [], signs = [], gives = [];
    const taken = [], clearOf = (x, z, d) => !taken.some(q => Math.abs(q[0] - x) < d && Math.abs(q[1] - z) < d);
    // ---- junctions
    const J = new Map(); for (const r of R) { if (r.k === 0 || r.k === 5 || r.f & 2) continue; const F = road(r); F.P.forEach((p, n) => { if (!p[2] || p[0] < x0 - 45 || p[0] > x0 + SQ + 45 || p[1] < z0 - 45 || p[1] > z0 + SQ + 45) return; const k = Math.round(p[0] * 4) + ':' + Math.round(p[1] * 4); let q = J.get(k); if (!q) J.set(k, q = { x: p[0], z: p[1], arms: [] }); for (const step of [-1, 1]) { if (!F.P[n + step]) continue; const d = F.D[n], e = Math.max(0, Math.min(F.L, d + step * Math.min(12, Math.abs(F.D[n + step] - d)))), at = along(F, e), ux = at[0] - p[0], uz = at[1] - p[1], l = Math.hypot(ux, uz); if (l < 0.5) continue; q.arms.push({ r, F, d, step, ux: ux / l, uz: uz / l, hw: r.w / 2, into: step < 0 || !(r.f & 1) }); } }); }
    const nodes = [...J.values()].filter(q => q.arms.length > 2);
    if (!built) {
      // ---- traffic lights
      const done = new Set(), signalled = new Set();
      const clusterAt = (x, z, rad) => nodes.filter(q => !done.has(q) && Math.hypot(q.x - x, q.z - z) < rad);
      const lights = (cx, cz, group) => {
        if (!group.length) return; for (const q of group) { done.add(q); signalled.add(q); } if (!here(cx, cz)) return; const used = [];
        for (const q of group) for (const a of q.arms) {
          if (!a.into || a.r.k < 1) continue; const e = along(a.F, Math.max(0, Math.min(a.F.L, a.d + a.step * 20)));
          if (group.some(o => o !== q && Math.hypot(o.x - e[0], o.z - e[1]) < 20) || Math.hypot(e[0] - cx, e[1] - cz) < Math.hypot(q.x - cx, q.z - cz) + 4) continue;      // a piece inside the crossing
          if (used.some(u => u[0] * a.ux + u[1] * a.uz > 0.86)) continue; used.push([a.ux, a.uz]);
          const cross = Math.max(...q.arms.filter(o => Math.abs(o.ux * a.ux + o.uz * a.uz) < 0.8).map(o => o.hw), 3.5);
          for (const more_ of [3, 6, 10]) { const at = along(a.F, Math.max(0, Math.min(a.F.L, a.d + a.step * (cross + more_)))), tx = -a.ux, tz = -a.uz, x = at[0] + tz * (a.hw + 0.8), z = at[1] - tx * (a.hw + 0.8); if (!free(x, z, 0.2)) continue; const g = Math.abs(a.ux * used[0][0] + a.uz * used[0][1]) > 0.7 ? 0 : 1; sig.push({ x, y: Y(x, z), z, nx: a.ux, nz: a.uz, g, off: (Math.abs(Math.round(cx * 7 + cz * 3)) % 40) }); taken.push([x, z]); break; }
        }
      };
      for (const [x, z] of sitesNear(x0 + SQ / 2, z0 + SQ / 2, SQ * 0.75)) { const n = clusterAt(x, z, 45).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0]; if (n) lights(n.x, n.z, clusterAt(n.x, n.z, 28)); }
      for (const n of nodes) { if (done.has(n) || sitesNear(n.x, n.z, 2500).length || n.arms.some(a => a.r.f & 8 || a.r.k >= 14)) continue; const g = clusterAt(n.x, n.z, 28), names = new Set(g.flatMap(q => q.arms.filter(a => a.r.k >= 8 && a.r.n).map(a => a.r.n))); if (names.size >= 2) lights(n.x, n.z, g); }
      // ---- give way: a side street joining a bigger road, and every way into a roundabout
      for (const n of nodes) {
        if (signalled.has(n) || !here(n.x, n.z)) continue; const round = n.arms.some(a => a.r.f & 8), top = Math.max(...n.arms.map(a => a.r.k)), big = Math.max(...n.arms.map(a => a.hw));
        for (const a of n.arms) {
          if (!a.into || a.r.k < 1 || a.r.k > 8 || a.r.f & 8) continue; const ends = a.d < 0.5 || a.d > a.F.L - 0.5; if (!round && !(ends && top >= 6 && a.r.k < 6)) continue;
          const at = along(a.F, Math.max(0, Math.min(a.F.L, a.d + a.step * (big + 4)))), tx = -a.ux, tz = -a.uz, x = at[0] + tz * (a.hw + 0.8), z = at[1] - tx * (a.hw + 0.8); if (free(x, z, 0.2) && clearOf(x, z, 4)) { gives.push({ x, y: Y(x, z), z, nx: a.ux, nz: a.uz }); taken.push([x, z]); }
        }
      }
    }
    // ---- street names at the corners
    const got = [], old = []; if (built) for (const o of scene.children) if (o.name === 'street-name-faces') { const a = o.instanceMatrix.array; for (let n = 0; n < o.count; n++) { const x = a[n * 16 + 12], z = a[n * 16 + 14]; if (x > x0 - 60 && x < x0 + SQ + 60 && z > z0 - 60 && z < z0 + SQ + 60) old.push([x, z]); } }
    for (const n of nodes) {
      if (!here(n.x, n.z) || (built ? !inMap(n.x, n.z, 2) : inMap(n.x, n.z, 2))) continue; const named = n.arms.filter(a => a.r.n && a.r.k < 14 && !(a.r.f & 8)); let A = null, B = null, best = 9;
      for (const a of named) for (const b of named) { if (a.r.n === b.r.n) continue; const gap = Math.acos(Math.max(-1, Math.min(1, a.ux * b.ux + a.uz * b.uz))); if (gap > 0.35 && Math.abs(gap - 1.57) < best) { best = Math.abs(gap - 1.57); A = a; B = b; } }
      if (!A || got.some(q => q.key === [A.r.n, B.r.n].sort().join('|') && Math.hypot(q.x - n.x, q.z - n.z) < 90) || old.some(q => Math.hypot(q[0] - n.x, q[1] - n.z) < 38)) continue;
      let bx = A.ux + B.ux, bz = A.uz + B.uz; const bl = Math.hypot(bx, bz) || 1; bx /= bl; bz /= bl; const gap = Math.acos(Math.max(-1, Math.min(1, A.ux * B.ux + A.uz * B.uz))), d0 = Math.min(16, (Math.max(...n.arms.map(a => a.hw)) + 1.4) / Math.sin(Math.max(0.3, gap) / 2));
      for (const more_ of [0, 1.5, 3, 5, 7]) { const x = n.x + bx * (d0 + more_), z = n.z + bz * (d0 + more_); if (!free(x, z, built ? 0.8 : 0.35) || !clearOf(x, z, 1.5) || built && more.buildings(x, z).some(b => inOutline(b.p, x, z))) continue; signs.push({ x, y: Y(x, z), z, a: A, b: B }); got.push({ key: [A.r.n, B.r.n].sort().join('|'), x: n.x, z: n.z }); taken.push([x, z]); break; }
    }
    if (!built) {
      // ---- poles with wires and lights along the streets; columns along the highways and where the cables are under the ground
      for (const r of R) {
        if (r.k < 1 || r.k === 4 || r.k === 5 || r.f & 2 || r.f & 4 || r.w < 4.5 || /Freeway|Motorway/.test(r.n) && r.k > 11) continue; const F = road(r), mid = F.P[F.P.length >> 1], hw = r.w / 2;
        const tall = r.k >= 12, buried = BURIED.some(q => mid[0] > q[0] && mid[1] > q[1] && mid[0] < q[2] && mid[1] < q[3]), col = tall || buried, gap = tall ? r.k > 13 ? 65 : 48 : buried ? 34 : 38;
        const sd = r.f & 1 ? 1 : Math.abs(Math.round(mid[0] * 7 + mid[1] * 13)) % 2 ? 1 : -1; let last = null, k = 0;
        for (let d = Math.min(14, F.L / 2); d < F.L - 4; d += gap, k++) {
          let at = along(F, d); if (at[0] < x0 - 80 || at[0] >= x0 + SQ + 80 || at[1] < z0 - 80 || at[1] >= z0 + SQ + 80) { last = null; continue; }
          let q = null; for (const [sh, o] of [[0, 1.3], [0, 2.4], [4, 1.3], [-4, 1.3]]) { const p = sh ? along(F, d + sh) : at, x = p[0] + p[3] * (hw + o) * sd, z = p[1] - p[2] * (hw + o) * sd; if (free(x, z, 0.3) && clearOf(x, z, col ? 3 : 13)) { q = { x, z, y: Y(x, z), tx: p[2], tz: p[3], sd, k: r.k, hv: r.k >= 8, at: k }; break; } }
          if (!q) { last = null; continue; }
          const own = here(q.x, q.z); if (col) { if (own) columns.push(q); taken.push([q.x, q.z]); continue; }
          if (own) { poles.push(q); if (last) wires.push([last, q]); } taken.push([q.x, q.z]); last = q;
        }
      }
    }
    return draw(key, { poles, columns, wires, sig, signs, gives });
  }

  const Mx = new THREE.Matrix4(), X = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(), col = new THREE.Color();
  // a copy that stands at p and looks (its +z) along (nx, nz)
  const set = (m, i, p, nx, nz, out = 0, up = 0) => { Z.set(nx, 0, nz); X.set(nz, 0, -nx); Mx.makeBasis(X, UP, Z); Mx.setPosition(p.x + nx * out, p.y + up, p.z + nz * out); m.setMatrixAt(i, Mx); };
  function draw(key, q) {
    const S = { key, meshes: [], own: [], sig: null, lit: false, counts: { poles: q.poles.length, columns: q.columns.length, wires: q.wires.length, lights: q.sig.length, names: q.signs.length, give: q.gives.length } };
    const add = (name, geo, mat, list, place, shadow) => { if (!list.length) return null; const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((p, i) => place(m, i, p)); m.name = name; m.castShadow = !!shadow; m.matrixAutoUpdate = false; m.userData.cuttable = true; m.computeBoundingSphere(); scene.add(m); S.meshes.push(m); return m; };
    // the pole's cross arm lies across the street
    const across = (m, i, p) => set(m, i, p, p.tx, p.tz);
    add('fit-poles', G.shaft, M.wood, q.poles, across, true); add('fit-cross', G.cross, M.wood, q.poles, across); add('fit-cross', G.top, M.wood, q.poles.filter(p => p.hv), across);
    // lamps: the arm's +x reaches over the road, the road is on the side -sd of the pole (to the right of travel when sd = 1)
    const inward = (p) => [-p.tz * p.sd, p.tx * p.sd], armTo = (m, i, p) => { const [ix, iz] = inward(p); set(m, i, p, -iz, ix); };
    const lit = q.poles.filter(p => p.at % 2 === 0), lamps = [...lit, ...q.columns];
    add('fit-columns', G.column, M.grey, q.columns, across, true); add('fit-arms', G.arm, M.grey, lamps.map(p => p), (m, i, p) => armTo(m, i, p.k >= 12 ? { ...p, y: p.y + 2 } : p));
    const bounds = APP.world.S.meta.bounds, light = [];
    const heads = add('fit-lampheads', G.head, streetLamps.mat, lamps, (m, i, p) => { const tall = p.k >= 12, [ix, iz] = inward(p); armTo(m, i, tall ? { ...p, y: p.y + 2 } : p); const x = p.x + ix * 2.35, z = p.z + iz * 2.35, c = streetLamps.colour(x, z, p.k >= 8 ? 'primary' : 'residential'); m.setColorAt(i, col.setRGB(...c)); if (x > bounds.xmin && x < bounds.xmax && z > bounds.zmin && z < bounds.zmax) light.push({ x, y: p.y, z, c, h: tall ? 9.5 : 7.5, p: 0.85 }); });
    if (light.length) { APP.lamps.add('fit ' + key, light); S.lit = true; }
    if (q.wires.length) {
      const N = 5, V = [], tip = (p, x, y) => [p.x + p.tz * x, p.y + y, p.z - p.tx * x];
      const span = (a, b, sag) => { let [px, py, pz] = a; for (let i = 1; i <= N; i++) { const f = i / N, x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f - sag * 4 * f * (1 - f), z = a[2] + (b[2] - a[2]) * f; V.push(px, py, pz, x, y, z); px = x; py = y; pz = z; } };
      for (const [a, b] of q.wires) { if (Math.hypot(a.x - b.x, a.z - b.z) > 80) continue; const f = a.tx * b.tx + a.tz * b.tz < 0 ? -1 : 1, sag = 0.35 + Math.hypot(a.x - b.x, a.z - b.z) * 0.013; for (const x of [-0.95, 0, 0.95]) span(tip(a, x, 8.52), tip(b, x * f, 8.52), sag); if (a.hv && b.hv) for (const x of [-1.1, 1.1]) span(tip(a, x, 10.18), tip(b, x * f, 10.18), sag * 0.8); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.computeBoundingSphere(); const m = new THREE.LineSegments(g, M.wire); m.name = 'fit-wires'; m.matrixAutoUpdate = false; scene.add(m); S.meshes.push(m); S.own.push(g);
    }
    const face = (m, i, p) => set(m, i, p, p.nx, p.nz);
    add('fit-signal-poles', G.sigPole, M.grey, q.sig, face, true); add('fit-signal-boxes', G.sigBox, M.black, q.sig, face);
    if (q.sig.length) { const three = q.sig.flatMap(p => [0, 1, 2].map(k => ({ ...p, k }))); S.sig = add('fit-signal-lamps', G.lamp, M.lamp, three, (m, i, p) => { set(m, i, p, p.nx, p.nz, 0.125, 3.85 - p.k * 0.3); m.setColorAt(i, col.setHex(0x222222)); }); S.heads = three; }
    add('fit-posts', G.post, M.grey, q.signs, (m, i, p) => set(m, i, p, 0, 1), true); add('fit-posts', G.shortPost, M.grey, q.gives, face, true);
    add('fit-giveway', G.tri, M.give, q.gives, (m, i, p) => set(m, i, p, p.nx, p.nz, 0.06)); add('fit-giveway', G.tri, M.back, q.gives, (m, i, p) => set(m, i, p, -p.nx, -p.nz, -0.05));
    if (q.signs.length) {      // the names of this square on a sheet of its own, both faces of every blade
      const names = [...new Set(q.signs.flatMap(s => [short(s.a.r.n), short(s.b.r.n)]))], BW = 288, BH = 52, cols = 3, rows = Math.ceil(names.length / cols), c = document.createElement('canvas'); c.width = cols * BW; c.height = rows * BH; const g = c.getContext('2d');
      names.forEach((n, i) => { g.save(); g.translate(i % cols * BW, (i / cols | 0) * BH); g.fillStyle = '#0b4a97'; g.fillRect(0, 0, BW, BH); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(4, 4, BW - 8, BH - 8); let z = 34; do g.font = 'bold ' + z-- + 'px Arial, Helvetica, sans-serif'; while (g.measureText(n).width > BW - 26 && z > 9); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, BW / 2, BH / 2 + 1); g.restore(); });
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.25 }), P = [], N = [], UV = [], I = [];
      for (const s of q.signs) for (const [a, y] of [[s.a, 3.02], [s.b, 2.7]]) {
        const n = names.indexOf(short(a.r.n)), u0 = n % cols / cols, u1 = u0 + 1 / cols, v1 = 1 - (n / cols | 0) / rows, v0 = v1 - 1 / rows;
        for (const f of [1, -1]) { const nx = -a.uz * f, nz = a.ux * f, o = P.length / 3, rx = nz, rz = -nx, cx = s.x + nx * 0.05, cz = s.z + nz * 0.05; for (const [w, h, u, v] of [[-0.75, -0.135, u0, v0], [0.75, -0.135, u1, v0], [0.75, 0.135, u1, v1], [-0.75, 0.135, u0, v1]]) { P.push(cx + rx * w, s.y + y + h, cz + rz * w); N.push(nx, 0, nz); UV.push(u, v); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); geo.setIndex(I); geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, mat); m.name = 'fit-street-names'; m.matrixAutoUpdate = false; scene.add(m); S.meshes.push(m); S.own.push(geo, mat, tex); S.names = names;
    }
    return S;
  }
  const drop = S => { for (const m of S.meshes) { scene.remove(m); m.dispose?.(); } for (const o of S.own) o.dispose(); if (S.lit) APP.lamps.drop('fit ' + S.key); };

  const on = new Map(), st = APP.fittings = { on, built: 0, ms: 0, worst: 0, total: () => { const T = {}; for (const S of on.values()) for (const k in S.counts) T[k] = (T[k] || 0) + S.counts[k]; return T; } };
  let tick = 0, clock = 0, phase = -1;
  const paint = () => { for (const S of on.values()) { if (!S.sig) continue; S.heads.forEach((h, i) => { const t = (clock + h.off + h.g * 20) % 40, now = t < 14 ? 2 : t < 18 ? 1 : 0; S.sig.setColorAt(i, col.setHex(h.k === now ? [0xff2a1f, 0xffb000, 0x2bff7a][h.k] : 0x1c1d1e)); }); S.sig.instanceColor.needsUpdate = true; } };
  // is the suburb pack of this spot (800 m) all in? Its own signs must be there before the missing ones are worked out
  const packIn = (x, z) => { const P = APP.packs; const q = P?.list.get(Math.floor(x / 800) + ',' + Math.floor(z / 800)); return q?.on === 2; };      // (no pack: the city centre, which has all its signs)
  hooks.tick.push(sdt => {
    clock += sdt; const p = Math.floor(clock * 2); if (p !== phase) { phase = p; paint(); }
    if (tick++ % 3 || !H() || APP.highUp?.level > 1) return; const C = camera.position, T = controls.target, high = C.y - landAt(C.x, C.z);
    let fx = C.x, fz = C.z; const d = Math.hypot(T.x - C.x, T.z - C.z); if (d > 1) { const k = Math.min(d, NEAR * 0.6) / d; fx += (T.x - C.x) * k; fz += (T.z - C.z) * k; }
    const dist = (i, j) => Math.hypot((i + 0.5) * SQ - fx, (j + 0.5) * SQ - fz);
    for (const [k, S] of on) if (high > 900 || dist(S.i, S.j) > NEAR + 450) { drop(S); on.delete(k); break; }
    if (high > 600) return; let best = null, bd = NEAR;
    for (let i = Math.floor((fx - NEAR) / SQ); i <= Math.floor((fx + NEAR) / SQ); i++) for (let j = Math.floor((fz - NEAR) / SQ); j <= Math.floor((fz + NEAR) / SQ); j++) {
      const v = dist(i, j); if (v >= bd) continue; const cx = (i + 0.5) * SQ, cz = (j + 0.5) * SQ, corners = [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5]].map(([a, b]) => inMap((i + a) * SQ, (j + b) * SQ)), any = corners.some(Boolean), all = corners.every(Boolean);
      for (const built of [false, true]) { if (built ? !any : all) continue; const key = i + ',' + j + (built ? ' b' : ''); if (on.has(key) || built && !packIn(cx, cz)) continue; bd = v; best = [i, j, key, built]; }
    }
    if (!best) return; const t = performance.now(), S = make(...best); S.i = best[0]; S.j = best[1]; on.set(best[2], S); phase = -1; const ms = performance.now() - t; st.built++; st.ms += ms; st.worst = Math.max(st.worst, ms);
  });
  return st;
}
