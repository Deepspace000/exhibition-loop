// Every picture looks only at the part of the world that is in view.
// The pieces of the world that never move (ground, houses, trees, poles ...) are kept in map squares. A square out of the picture is left out in one step,
// instead of asking each of its pieces, for the picture, for the shadows and for the mirror in the water.
import * as THREE from 'three';
import { FAR } from './tiles.js';
import { ball } from './spread.js';

const CELL = 1600, WATER_Y = 0.25, WIDE = 1.22, MIRROR_FAR = 5000, GROVE = 4500;
export function buildCull(scene, tiles, inMirror = () => true) {
  const cells = new Map(), home = new Map(), loose = new Set(), fresh = new Set(scene.children), parts = new Map(), box = new THREE.Box3(), sph = new THREE.Sphere();
  scene.addEventListener('childadded', e => { fresh.add(e.child); });
  scene.addEventListener('childremoved', e => { const o = e.child; fresh.delete(o); if (loose.delete(o)) C.version++; parts.delete(o); const c = home.get(o); if (c) { c.list.delete(o); c.sets = null; if (c.trees.delete(o)) c.old = true; home.delete(o); if (!c.list.size) { cells.delete(c.key); c.grove?.dispose(); } } });
  const still = o => o.isMesh && !o.isSkinnedMesh && !o.children.length && !o.matrixAutoUpdate && o.frustumCulled && (o.isInstancedMesh ? o.userData.still : o.userData.still || o.userData.sq);
  const sort = o => {
    o.updateMatrixWorld(true); const s = still(o) && (o.isInstancedMesh ? o.boundingSphere || (o.computeBoundingSphere(), o.boundingSphere) : o.geometry.boundingSphere || (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere));
    if (!s || !(s.radius < 1500)) { loose.add(o); C.version++; const L = []; if (!o._tile) o.traverse(q => { if (FAR[q.name] && q.isMesh && !q._tile) { const b = q.isInstancedMesh ? q.boundingSphere || (q.computeBoundingSphere(), q.boundingSphere) : q.geometry.boundingSphere || (q.geometry.computeBoundingSphere(), q.geometry.boundingSphere); if (b.radius > 0 && b.radius < 3000) { const w = b.clone().applyMatrix4(q.matrixWorld); L.push({ t: q, c: w.center, r: w.radius, hide: FAR[q.name] }); } } }); if (L.length) parts.set(o, L); return; }
    sph.copy(s).applyMatrix4(o.matrixWorld); const i = Math.floor(sph.center.x / CELL), j = Math.floor(sph.center.z / CELL), key = i * 100003 + j; let c = cells.get(key); if (!c) cells.set(key, c = { key, list: new Set(), trees: new Set(), old: true, grove: null, box: new THREE.Box3(), s: new THREE.Sphere(), m: new THREE.Sphere() });
    if (!o._tile && FAR[o.name]) o._tile = { t: o, c: sph.center.clone(), r: sph.radius, hide: FAR[o.name] };
    c.list.add(o); c.sets = null; home.set(o, c); if (o.name === 'green-far') { c.trees.add(o); c.old = true; } o.userData.dry = !inMirror(o); sph.getBoundingBox(box); box.max.y += 4; c.box.union(box); c.box.getBoundingSphere(c.s); c.m.copy(c.s); c.m.center.y = 2 * WATER_Y - c.s.center.y;      // m: the same square as the mirror sees it
  };
  // The pieces of a square, in lists by how far they can be seen, the furthest first: as soon as one list is too far, all the rest are.
  const setsOf = c => { const by = new Map(); for (const o of c.list) { const t = o._tile, h = o.name === 'green-far' ? -1 : !t ? Infinity : t.band ? t.band.at + 700 : t.hide || Infinity; let l = by.get(h); if (!l) by.set(h, l = []); l.push(o); } c.far = by.get(-1) || []; by.delete(-1); return c.sets = [...by].sort((a, b) => b[0] - a[0]); };
  // Far off, all the trees of a square are drawn in one go as plain round crowns, not once for every kind of tree.
  const grove = c => {
    const A = new THREE.Matrix4(), B = new THREE.Matrix4(), v = new THREE.Vector3(), e = new THREE.Vector3(), q0 = new THREE.Quaternion(), L = []; c.old = false; c.grove?.dispose(); c.grove = null;
    for (const o of c.trees) { const b = o.geometry.boundingBox || (o.geometry.computeBoundingBox(), o.geometry.boundingBox); B.compose(b.getCenter(v), q0, b.getSize(e).multiplyScalar(0.52)); for (let i = 0; i < o.count; i++) L.push([o, i, B.clone()]); }
    if (!L.length) return; let s = 7; for (let i = L.length - 1; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1), t = L[i]; L[i] = L[j]; L[j] = t; }      // in no special order, so that a few can be left out very far away
    const g = new THREE.InstancedMesh(ball(), L[0][0].material, L.length), k = new THREE.Color(); L.forEach(([o, i, b], j) => { o.getMatrixAt(i, A); g.setMatrixAt(j, A.multiply(b)); o.getColorAt(i, k); g.setColorAt(j, k); });
    g.name = 'green-grove'; g.matrixAutoUpdate = false; g.computeBoundingSphere(); g.userData.n = L.length; c.grove = g;
  };
  const fr = new THREE.Frustum(), fw = new THREE.Frustum(), fs = new THREE.Frustum(), M = new THREE.Matrix4(), P = new THREE.Matrix4(), view = [], mirror = []; let all = null;
  const C = {
    version: 0, loose, mirror, cells, on: true, seen: 0, get busy() { return !!all; },
    begin(camera, light) {
      if (all || !C.on) return; if (fresh.size) { for (const o of fresh) sort(o); fresh.clear(); }
      camera.updateMatrixWorld(); fr.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); P.copy(camera.projectionMatrix); for (const k of [0, 5, 8, 9]) P.elements[k] /= WIDE; fw.setFromProjectionMatrix(M.multiplyMatrices(P, camera.matrixWorldInverse));
      if (light) { const s = light.shadow.camera; light.updateMatrixWorld(); light.target.updateMatrixWorld(); s.position.setFromMatrixPosition(light.matrixWorld); sph.center.setFromMatrixPosition(light.target.matrixWorld); s.lookAt(sph.center); s.updateMatrixWorld(); fs.setFromProjectionMatrix(M.multiplyMatrices(s.projectionMatrix, s.matrixWorldInverse)); }
      view.length = mirror.length = 0; for (const o of loose) if (o.visible) { view.push(o); mirror.push(o); } C.seen = 0; let built = 0; const cp = camera.position; for (const L of parts.values()) for (const q of L) tiles.rule(q, cp);
      for (const c of cells.values()) {
        const a = fr.intersectsSphere(c.s) && fr.intersectsBox(c.box), m = fw.intersectsSphere(c.m) && c.s.center.distanceTo(cp) - c.s.radius < MIRROR_FAR; if (!a && !m && !(light && fs.intersectsSphere(c.s))) continue; C.seen++; const away = c.s.center.distanceTo(cp) - c.s.radius; let one = null;
        if (c.trees.size > 1 && away > GROVE * tiles.detail) { if (c.old && !built) { grove(c); built = 1; } if (!c.old && c.grove) { one = c.grove; one.layers.mask = c.trees.values().next().value.layers.mask; one.count = Math.ceil(one.userData.n * Math.max(0.5, Math.min(1, 1.6 - away / 15000))); view.push(one); } }
        const S = c.sets || setsOf(c); if (!one) for (const o of c.far) { tiles.rule(o._tile, cp); if (o.visible) view.push(o); }
        for (const [h, L] of S) { if (h * tiles.detail < away) break; for (const o of L) { if (o._tile) tiles.rule(o._tile, cp); if (!o.visible) continue; view.push(o); if (m && !o.userData.dry) mirror.push(o); } }
      }
      all = scene.children; scene.children = view;
    },
    end() { if (all) { scene.children = all; all = null; } }
  };
  scene.updateMatrixWorld(true); scene.matrixAutoUpdate = false; scene.userData.cull = C; return C;
}
