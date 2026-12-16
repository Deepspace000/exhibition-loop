// The trees, shrubs and stones of the detailed hills (Mount Coot-tha, Bardon) come as one long list for the whole hill.
// Here each list is cut into squares: near the camera the full models, further off a simple round shape for a tree, and nothing for a shrub or a stone.
import * as THREE from 'three';

const SIZE = 300, AT = 420, SMALL = { Understory: 700, Bloom: 450, Basalt: 900 };
let BALL = null;
export const ball = () => { if (BALL) return BALL; BALL = new THREE.IcosahedronGeometry(1, 0); BALL.deleteAttribute('uv'); const p = BALL.attributes.position, n = BALL.attributes.normal, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.set(p.getX(i) * 0.45, p.getY(i) * 0.45 + 1, p.getZ(i) * 0.45).normalize(); n.setXYZ(i, v.x, v.y, v.z); } return BALL; };      // 20 triangles, lit like a crown of leaves from above
// the mean colour of a tree's leaves
export function leafColour(o) {
  const g = o.geometry, p = g.attributes.position, c = g.attributes.color, uv = g.attributes.uv, m = o.material, s = [0, 0, 0], b = [0, 0, 0]; let n = 0, nb = 0, px = null, W = 0, H = 0; const im = m.map?.image;
  if (im && uv) try { const cv = document.createElement('canvas'); W = cv.width = 64; H = cv.height = 64; const q = cv.getContext('2d', { willReadFrequently: true }); q.drawImage(im, 0, 0, W, H); px = q.getImageData(0, 0, W, H).data; } catch (e) { px = null; }
  const lin = v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; g.computeBoundingBox(); const y0 = g.boundingBox.max.y * 0.4;
  for (let i = 0; i < p.count; i += 3) { if (p.getY(i) < y0) continue; const a = c ? [c.getX(i), c.getY(i), c.getZ(i)] : [1, 1, 1]; if (px) { const u = ((uv.getX(i) % 1) + 1) % 1, w = ((uv.getY(i) % 1) + 1) % 1, k = (Math.min(H - 1, w * H | 0) * W + Math.min(W - 1, u * W | 0)) * 4; if (px[k + 3] > 100) for (let j = 0; j < 3; j++) a[j] *= lin(px[k + j]); else continue; } if (a[0] > a[1] && a[0] > a[2] * 0.9 && a[1] > a[2]) continue;      // brown: a branch, not a leaf
    if (a[2] > a[1] * 1.1) { for (let j = 0; j < 3; j++) b[j] += a[j]; nb++; } else { for (let j = 0; j < 3; j++) s[j] += a[j]; n++; } }
  if (nb > n * 0.35) return new THREE.Color(b[0] / nb, b[1] / nb, b[2] / nb).multiply(m.color).multiplyScalar(1.3);      // in flower: a jacaranda
  return n ? new THREE.Color(s[0] / n * 1.5, s[1] / n * 2.6, s[2] / n * 9).multiply(m.color) : new THREE.Color(0.05, 0.1, 0.03);
}
export function spread(root) {
  const all = new Map(), L = [], pieces = [], M = new THREE.Matrix4(), T = new THREE.Matrix4(), C = new THREE.Color(), box = new THREE.Box3(), far = new THREE.MeshLambertMaterial(); root.updateMatrixWorld(true);
  root.traverse(o => { if (o.isInstancedMesh && o.count > 40 && (/^tree\d/.test(o.name) || Object.keys(SMALL).some(k => o.name.startsWith(k)))) L.push(o); });
  for (const o of L) {
    const tree = /^tree\d/.test(o.name), by = new Map(), at = o.parent; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); const k = Math.floor(M.elements[12] / SIZE) * 100003 + Math.floor(M.elements[14] / SIZE); let l = by.get(k); if (!l) by.set(k, l = []); l.push(i); }
    let col = null; if (tree) { col = leafColour(o); const p = o.geometry.attributes.position, v = new THREE.Vector3(), top = o.geometry.boundingBox.max.y; box.makeEmpty(); for (let i = 0; i < p.count; i++) if (p.getY(i) > top * 0.3) box.expandByPoint(v.fromBufferAttribute(p, i)); const c = box.getCenter(new THREE.Vector3()), e = box.getSize(v).multiplyScalar(0.37); T.compose(c, new THREE.Quaternion(), e); }
    const make = (geo, mat, l, f) => { const t = new THREE.InstancedMesh(geo, mat, l.length); l.forEach((i, j) => { o.getMatrixAt(i, M); f(t, j, M, i); }); t.name = o.name; t.position.copy(o.position); t.quaternion.copy(o.quaternion); t.scale.copy(o.scale); t.receiveShadow = o.receiveShadow; t.castShadow = false; t.computeBoundingSphere(); at.add(t); t.updateMatrixWorld(true); t.matrixAutoUpdate = false; return t; };
    for (const [key, l] of by) {
      const full = make(o.geometry, o.material, l, (t, j, m, i) => { t.setMatrixAt(j, m); if (o.instanceColor) { o.getColorAt(i, C); t.setColorAt(j, C); } }); full.castShadow = o.castShadow; const s = full.boundingSphere.clone().applyMatrix4(full.matrixWorld), q = { full, far: null, c: s.center, r: s.radius, hide: tree ? AT : SMALL[Object.keys(SMALL).find(k => o.name.startsWith(k))] };
      if (tree) { q.far = make(ball(), far, l, (t, j, m, i) => { t.setMatrixAt(j, m.multiply(T)); C.copy(col); if (o.instanceColor) { const c2 = new THREE.Color(); o.getColorAt(i, c2); C.multiply(c2); } t.setColorAt(j, C); }); q.far.name = 'far ' + o.name; const F = q.far, a = all.get(key) || { F: [], Q: [] }; all.set(key, a); a.F.push(F); a.Q.push(q); }
      pieces.push(q);
    }
    at.remove(o); o.dispose();
  }
  const I = new THREE.Matrix4(), c3 = new THREE.Color(); for (const { F, Q } of all.values()) {
    const t = new THREE.InstancedMesh(ball(), far, F.reduce((s, f) => s + f.count, 0)); let j = 0; I.copy(root.matrixWorld).invert(); for (const f of F) { for (let i = 0; i < f.count; i++) { f.getMatrixAt(i, M); t.setMatrixAt(j, M.premultiply(f.matrixWorld).premultiply(I)); f.getColorAt(i, c3); t.setColorAt(j++, c3); } f.parent.remove(f); f.dispose(); }
    t.name = 'far trees'; t.receiveShadow = F[0].receiveShadow; t.computeBoundingSphere(); root.add(t); t.updateMatrixWorld(true); t.matrixAutoUpdate = false; const s = t.boundingSphere.clone().applyMatrix4(t.matrixWorld); Q.forEach((q, i) => { q.far = i ? null : t; q.c = s.center; q.r = s.radius; });      // all the trees of a square change at the same distance
  }
  root.traverse(o => { if (o.matrixAutoUpdate) { o.updateMatrix(); o.matrixAutoUpdate = false; } });      // nothing on the hill moves
  return { pieces, update(p) { for (const q of pieces) { const near = p.distanceTo(q.c) - q.r < q.hide; q.full.visible = near; if (q.far) q.far.visible = !near; } } };
}
