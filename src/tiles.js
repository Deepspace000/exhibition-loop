// Splits the big static meshes into map tiles, so the graphics card only draws what is in view (and only what is near for shadows).
// Trees and bushes also switch to a simpler shape in tiles that are far from the camera.
import * as THREE from 'three';
import { slim } from './device.js';

export function tileWorld(scene, low) {
  let size = 800; const tiles = [], M = new THREE.Matrix4(), col = new THREE.Color(), sph = new THREE.Sphere(), key = (x, z) => Math.floor(x / size) + ',' + Math.floor(z / size);
  // beyond `simple` metres a simpler shape is used, beyond `hide` metres nothing is drawn
  const RULE = n => ({ 'green-trunk': { hide: 1100 }, 'green-flower': { hide: 700 }, 'green-bed': { simple: 260, hide: 900 }, 'green-shrub': { simple: 260, hide: 1500 }, 'green-hedge': { hide: 1300 }, 'green-fence': { hide: 900 }, 'power-poles': { hide: 1500, shade: 420 }, 'kerb-dark': { hide: 900, shade: 0 }, 'kerb-paint': { shade: 350, hide: 1300 } })[n] || (low[n] ? { simple: 420 } : {});
  const take = (from, to) => { to.name = from.name; to.castShadow = from.castShadow; to.receiveShadow = from.receiveShadow; to.renderOrder = from.renderOrder; if (from.customDepthMaterial) to.customDepthMaterial = from.customDepthMaterial; Object.assign(to.userData, from.userData); to.matrixAutoUpdate = false; scene.add(to); };
  // band: trees that have one simple far mesh for the whole list. Near meshes show inside band.at metres, the far mesh outside it; both measure from the same point so they change together.
  const reg = t => { t.computeBoundingSphere(); const b = t.userData.band; if (b) { tiles.push({ t, c: b.c, r: b.r, band: b }); return; } tiles.push({ t, c: t.boundingSphere.center, r: t.boundingSphere.radius, full: t.geometry, low: t.userData.low || low[t.name], ...RULE(t.name) }); };
  for (const o of [...scene.children]) {
    if (o.userData.sq) { if (o.isMesh && !o.isInstancedMesh) { o.matrixAutoUpdate = false; o.updateMatrix(); slim(o.geometry); } continue; }      // already one mesh per map square, with its own data
    if (o.isInstancedMesh && /^(green|kerb|power)-/.test(o.name)) {
      size = o.name.startsWith('kerb') ? 1250 : 800; const own = o.name.startsWith('green-'), by = new Map(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); const k = key(M.elements[12], M.elements[14]); let l = by.get(k); if (!l) by.set(k, l = []); l.push(i); }
      for (const [k, l] of by) { const t = new THREE.InstancedMesh(o.geometry, o.material, l.length), kk = k.split(',').map(Number); l.forEach((i, j) => { o.getMatrixAt(i, M); t.setMatrixAt(j, M); if (o.instanceColor) { o.getColorAt(i, col); t.setColorAt(j, col); } }); take(o, t); if (own) t.userData.sq = k; if (t.userData.band) t.userData.band = { ...t.userData.band, c: new THREE.Vector3((kk[0] + 0.5) * size, 0, (kk[1] + 0.5) * size), r: size * 0.7 }; reg(t); }      // trees can be built again one map square at a time
      scene.remove(o); o.dispose();
    } else if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(o.material) && !o.material.transparent && o.frustumCulled) {
      const g = o.geometry, p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count; if (n < 150000) continue; o.updateMatrixWorld(); size = 800;
      const by = new Map(), v = i => ix ? ix.getX(i) : i, P = new THREE.Vector3();
      for (let i = 0; i < n; i += 3) { const a = v(i), b = v(i + 1), c = v(i + 2), k = key((p.getX(a) + p.getX(b) + p.getX(c)) / 3 + o.position.x, (p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3 + o.position.z); let l = by.get(k); if (!l) by.set(k, l = []); l.push(a, b, c); }
      for (const l of by.values()) { const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(new THREE.BufferAttribute(new Uint32Array(l), 1)); const bx = new THREE.Box3(); for (const i of l) bx.expandByPoint(P.fromBufferAttribute(p, i)); bx.getBoundingSphere(sph); q.boundingSphere = sph.clone(); q.boundingBox = bx;
        const t = new THREE.Mesh(q, o.material); t.position.copy(o.position); t.quaternion.copy(o.quaternion); t.scale.copy(o.scale); t.updateMatrix(); take(o, t); slim(q, /^(bridge-|rail-pier|station-solid)/.test(o.name)); }
      scene.remove(o); o.geometry.dispose();      // if an early picture already sent the whole mesh to the card, that copy goes; the tiles send their own
    }
  }
  const api = { tiles, detail: 1, add(t) { t.matrixAutoUpdate = false; t.updateMatrix(); reg(t); }, drop(key) { for (let i = tiles.length - 1; i >= 0; i--) if (tiles[i].t.userData.sq === key) tiles.splice(i, 1); }, update(cam) { for (const q of tiles) if (q.band) { const d = (cam.position.distanceTo(q.c) - q.r) / api.detail, near = d < q.band.at; q.t.visible = q.band.far ? !near : near; } else if (q.simple || q.hide || q.shade) { const d = (cam.position.distanceTo(q.c) - q.r) / api.detail; if (q.hide) q.t.visible = d < q.hide; if (q.shade) q.t.castShadow = d < q.shade; if (q.simple && q.low) q.t.geometry = d < q.simple ? q.full : q.low; } } };
  return api;
}
