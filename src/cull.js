// Every picture looks only at the part of the world that is in view.
// The pieces of the world that never move (ground, houses, trees, poles ...) are kept in map squares. A square out of the picture is left out in one step,
// instead of asking each of its pieces, for the picture, for the shadows and for the mirror in the water.
import * as THREE from 'three';
import { FAR } from './tiles.js';
import { ball } from './spread.js';

const CELL = 1600, WATER_Y = 0.25, WIDE = 1.22, MIRROR_FAR = 5000, GROVE = 1500, PLOT = 800;
// Many pieces share one shape (every tree of a kind, every pole). The graphics library prepares a shape again each time another piece used it in between, so each piece gets a thin copy of its own: same numbers on the card, but prepared only once.
const shell = g => { if (g._src) return g; const s = new THREE.BufferGeometry(); s._src = g; s.name = g.name; s.index = g.index; s.attributes = { ...g.attributes }; s.groups = g.groups; s.boundingBox = g.boundingBox; s.boundingSphere = g.boundingSphere; s.drawRange = g.drawRange; s.userData = g.userData; return s; };
const unshell = s => { if (!s?._src) return s; const g = s._src; s.index = null; s.attributes = {}; s.dispose(); return g; };      // the numbers stay: others use them
const wrap = o => { const q = o._tile; if (q?.low && q.full) { const f = q.full, l = q.low, now = o.geometry; q.full = shell(f); q.low = l === f ? q.full : shell(l); o.geometry = now === l ? q.low : q.full; } else { o.geometry = shell(o.geometry); if (q?.full) q.full = o.geometry; } };
const bare = o => { const q = o._tile, g = o.geometry; if (q) { const f = q.full, l = q.low; if (f) q.full = unshell(f); if (l?._src) q.low = unshell(l); if (g === f) o.geometry = q.full; else if (g === l) o.geometry = q.low; } o.geometry = unshell(o.geometry); };
// Groups that never move and hold very many pieces: their pieces are looked at one by one here, so that the picture, the shadows and the mirror each get only what they need.
const FLAT = /^(MtCoottha|Bardon|coottha forest|west|west market|region roads|Nudgee.*|ground .*)$/;
// Roads of the region outside the built map: how far off each kind is drawn, and how much further for each metre of height of the camera.
const ROADS = { 'region road kerbs': [2500, 3], 'region street kerbs': [1500, 3], 'region streets': [4000, 25], 'region street bridges': [3000, 25], 'region road bridges': [5000, 30], 'region main roads': [9000, 40] };
export function buildCull(scene, tiles, inMirror = () => true) {
  const cells = new Map(), home = new Map(), loose = new Set(), fresh = new Set(scene.children), parts = new Map(), flats = new Map(), box = new THREE.Box3(), sph = new THREE.Sphere();
  scene.addEventListener('childadded', e => { fresh.add(e.child); });
  scene.addEventListener('childremoved', e => { const o = e.child; fresh.delete(o); if (loose.delete(o)) C.version++; parts.delete(o); flats.delete(o); if (o.isInstancedMesh && (o.geometry?._src || o._tile?.full?._src)) bare(o); const c = home.get(o); if (c) { c.list.delete(o); c.sets = null; const g = o._plot; if (g && g.trees.delete(o)) { g.old = true; o._plot = null; if (!g.trees.size) { c.plots.delete(g.key); g.grove?.dispose(); } } home.delete(o); if (!c.list.size) cells.delete(c.key); } });
  const still = o => o.isMesh && !o.isSkinnedMesh && !o.children.length && !o.matrixAutoUpdate && o.frustumCulled && (o.isInstancedMesh ? o.userData.still : o.userData.still || o.userData.sq);
  const sort = o => {
    o.updateMatrixWorld(true); const s = still(o) && (o.isInstancedMesh ? o.boundingSphere || (o.computeBoundingSphere(), o.boundingSphere) : o.geometry.boundingSphere || (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere));
    if (o.isInstancedMesh && s && o.geometry.attributes && !o.geometry.isInstancedBufferGeometry) wrap(o);
    if (!s || !(s.radius < 1500)) { if (o.isGroup && FLAT.test(o.name)) { flats.set(o, { dirty: true, L: [], move: [] }); return; } loose.add(o); C.version++; const L = []; if (!o._tile) o.traverse(q => { if (FAR[q.name] && q.isMesh && !q._tile) { const b = q.isInstancedMesh ? q.boundingSphere || (q.computeBoundingSphere(), q.boundingSphere) : q.geometry.boundingSphere || (q.geometry.computeBoundingSphere(), q.geometry.boundingSphere); if (b.radius > 0 && b.radius < 3000) { const w = b.clone().applyMatrix4(q.matrixWorld); L.push({ t: q, c: w.center, r: w.radius, hide: FAR[q.name] }); } } }); if (L.length) parts.set(o, L); return; }
    sph.copy(s).applyMatrix4(o.matrixWorld); const i = Math.floor(sph.center.x / CELL), j = Math.floor(sph.center.z / CELL), key = i * 100003 + j; let c = cells.get(key); if (!c) cells.set(key, c = { key, list: new Set(), plots: new Map(), box: new THREE.Box3(), s: new THREE.Sphere(), m: new THREE.Sphere() });
    const fd = o.userData.far || FAR[o.name]; if (!o._tile && fd) o._tile = { t: o, c: sph.center.clone(), r: sph.radius, hide: fd };
    c.list.add(o); c.sets = null; home.set(o, c); if (o.name === 'green-far') { const b = o._tile?.c || sph.center, k = Math.floor(b.x / PLOT) * 100003 + Math.floor(b.z / PLOT); let g = c.plots.get(k); if (!g) c.plots.set(k, g = { key: k, trees: new Set(), old: true, grove: null, s: new THREE.Sphere(b.clone(), 0) }); g.trees.add(o); g.old = true; g.s.radius = Math.max(g.s.radius, g.s.center.distanceTo(sph.center) + sph.radius); o._plot = g; } o.userData.dry = !inMirror(o); sph.getBoundingBox(box); box.max.y += 4; c.box.union(box); c.box.getBoundingSphere(c.s); c.m.copy(c.s); c.m.center.y = 2 * WATER_Y - c.s.center.y;      // m: the same square as the mirror sees it
  };
  // The pieces of a square, in lists by how far they can be seen, the furthest first: as soon as one list is too far, all the rest are.
  const setsOf = c => { const by = new Map(); for (const o of c.list) { if (o._plot) continue; const t = o._tile, h = !t ? Infinity : t.band ? t.band.at + 700 : t.hide || Infinity; let l = by.get(h); if (!l) by.set(h, l = []); l.push(o); } return c.sets = [...by].sort((a, b) => b[0] - a[0]); };
  // Far off, all the trees of a square are drawn in one go as plain round crowns, not once for every kind of tree.
  const grove = c => {
    const A = new THREE.Matrix4(), B = new THREE.Matrix4(), v = new THREE.Vector3(), e = new THREE.Vector3(), q0 = new THREE.Quaternion(), L = []; c.old = false; c.grove?.dispose(); c.grove = null;
    for (const o of c.trees) { const b = o.geometry.boundingBox || (o.geometry.computeBoundingBox(), o.geometry.boundingBox); B.compose(b.getCenter(v), q0, b.getSize(e).multiplyScalar(0.52)); for (let i = 0; i < o.count; i++) L.push([o, i, B.clone()]); }
    if (!L.length) return; let s = 7; for (let i = L.length - 1; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1), t = L[i]; L[i] = L[j]; L[j] = t; }      // in no special order, so that a few can be left out very far away
    const g = new THREE.InstancedMesh(ball(), L[0][0].material, L.length), k = new THREE.Color(); L.forEach(([o, i, b], j) => { o.getMatrixAt(i, A); g.setMatrixAt(j, A.multiply(b)); o.getColorAt(i, k); g.setColorAt(j, k); });
    g.name = 'green-grove'; g.matrixAutoUpdate = false; g.computeBoundingSphere(); g.userData.n = L.length; c.grove = g;
  };
  // the pieces inside a still group, with the place of each and the groups above it
  const look = e => { const f = flats.get(e.target._top); if (f) f.dirty = true; };
  const list = (top, f) => {
    f.dirty = false; f.L.length = 0; f.move = []; top.updateMatrixWorld(true);
    const go = (o, up) => { if (!o._top) { o._top = top; if (!o.isMesh) { o.addEventListener('childadded', look); o.addEventListener('childremoved', look); } } if (o !== top && (o.isMesh || o.isPoints || o.isLine || o.isSprite || o.isLight)) { let s = null; if (o.frustumCulled && o.isMesh && !o.children.length && !o.matrixAutoUpdate && o.instanceMatrix?.usage !== THREE.DynamicDrawUsage) { const b = o.isInstancedMesh ? o.boundingSphere || (o.computeBoundingSphere(), o.boundingSphere) : o.geometry.boundingSphere || (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere); s = b.clone().applyMatrix4(o.matrixWorld); } if (o.isInstancedMesh && !o._tile && !o.geometry._src) o.geometry = shell(o.geometry); f.L.push({ o, s, up, lim: s && ROADS[o.name], dry: !inMirror(o) }); if (o.matrixAutoUpdate) f.move.push(o); return; } const u = o === top ? up : [...up, o]; for (const c of o.children) go(c, u); };
    go(top, []);
  };
  const fr = new THREE.Frustum(), fw = new THREE.Frustum(), fs = new THREE.Frustum(), M = new THREE.Matrix4(), P = new THREE.Matrix4(), view = [], mirror = []; let all = null;
  const C = {
    version: 0, loose, mirror, cells, on: true, seen: 0, get busy() { return !!all; },
    begin(camera, light) {
      if (all || !C.on) return; if (fresh.size) { for (const o of fresh) sort(o); fresh.clear(); }
      camera.updateMatrixWorld(); fr.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); P.copy(camera.projectionMatrix); for (const k of [0, 5, 8, 9]) P.elements[k] /= WIDE; fw.setFromProjectionMatrix(M.multiplyMatrices(P, camera.matrixWorldInverse));
      if (light) { const s = light.shadow.camera; light.updateMatrixWorld(); light.target.updateMatrixWorld(); s.position.setFromMatrixPosition(light.matrixWorld); sph.center.setFromMatrixPosition(light.target.matrixWorld); s.lookAt(sph.center); s.updateMatrixWorld(); fs.setFromProjectionMatrix(M.multiplyMatrices(s.projectionMatrix, s.matrixWorldInverse)); }
      view.length = mirror.length = 0; for (const o of loose) if (o.visible) { view.push(o); mirror.push(o); } C.seen = 0; let built = 0; const cp = camera.position; for (const L of parts.values()) for (const q of L) tiles.rule(q, cp);
      for (const [top, f] of flats) { if (!top.visible) continue; if (f.dirty) list(top, f);
        for (const q of f.L) { const o = q.o; if (!o.visible || q.lim && q.s.center.distanceTo(cp) - q.s.radius > q.lim[0] + cp.y * q.lim[1]) continue; let on = true; for (const u of q.up) if (!u.visible) { on = false; break; } if (!on) continue; if (!q.s || fr.intersectsSphere(q.s) || light && o.castShadow && fs.intersectsSphere(q.s)) view.push(o); if (!q.dry) mirror.push(o); } }
      for (const c of cells.values()) {
        const a = fr.intersectsSphere(c.s) && fr.intersectsBox(c.box), m = fw.intersectsSphere(c.m) && c.s.center.distanceTo(cp) - c.s.radius < MIRROR_FAR; if (!a && !m && !(light && fs.intersectsSphere(c.s))) continue; C.seen++; const away = c.s.center.distanceTo(cp) - c.s.radius; const S = c.sets || setsOf(c);
        for (const g of c.plots.values()) {
          const d = g.s.center.distanceTo(cp) - g.s.radius; if (!fr.intersectsSphere(g.s) && !(light && d < 1500 && fs.intersectsSphere(g.s))) continue;
          if (g.trees.size > 1 && d > GROVE * tiles.detail) { if (g.old && built < 2) { grove(g); built++; } if (!g.old && g.grove) { const one = g.grove; one.layers.mask = g.trees.values().next().value.layers.mask; one.count = Math.ceil(one.userData.n * Math.max(0.5, Math.min(1, 1.6 - d / 15000))); view.push(one); continue; } }
          for (const o of g.trees) { tiles.rule(o._tile, cp); if (o.visible) view.push(o); }
        }
        for (const [h, L] of S) { if (h * tiles.detail < away) break; for (const o of L) { if (o._tile) tiles.rule(o._tile, cp); if (!o.visible) continue; view.push(o); if (m && !o.userData.dry) mirror.push(o); } }
      }
      all = scene.children; scene.children = view;
    },
    // only what can move gets its place worked out again; the rest got its place when it came
    move() { for (const o of loose) if (o.visible) o.updateMatrixWorld(); for (const [top, f] of flats) if (top.visible) for (const o of f.move) o.updateMatrixWorld(); },
    end() { if (all) { scene.children = all; all = null; } }
  };
  scene.updateMatrixWorld(true); scene.matrixAutoUpdate = false; scene.userData.cull = C; return C;
}
