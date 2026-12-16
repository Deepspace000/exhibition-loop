// The 28 churches of Brisbane that Astra modelled (churches/, put there by tools/make_churches.py). The plain block the map has in each place is not
// drawn (prepChurches, before the houses are built). Far off a light model stands there, near by the detailed one; the stained glass shines at night.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CHURCHES } from './churchlist.js';
import { landAt } from './region.js';
import { inPoly } from './tipkit.js';
import { LITE } from './device.js';

const NEAR = LITE ? 130 : 260, SHOW = 3800;
export function prepChurches(S) { const L = CHURCHES.map(c => ({ c, x0: Math.min(...c[5].map(p => p[0])) - 1, x1: Math.max(...c[5].map(p => p[0])) + 1 })); for (const b of S.buildings) { const q = b.p[0]; for (const { c, x0, x1 } of L) if (q[0] > x0 && q[0] < x1 && Math.abs(q[1] - c[3]) < 60) { const x = b.p.reduce((s, p) => s + p[0], 0) / b.p.length, z = b.p.reduce((s, p) => s + p[1], 0) / b.p.length; if (Math.hypot(x - c[2], z - c[3]) < 9 && inPoly(c[5], x, z)) b.lm = b.ch = 1; } } }
export function buildChurches(APP) {
  if (/[?&]keep\b/.test(location.search)) return null;      // while the suburb packs are made
  const { scene, camera, hooks, env } = APP, v = window.BTEL_V ? '?v=' + window.BTEL_V : '', loader = new GLTFLoader(), L = []; let t = 0, dusk = -1;
  for (const [id, n, x, z, yaw, ring, col, half] of CHURCHES) {
    // it stands level: the floor at the ground before the main door, or a little lower than the highest ground beside it; a stone foot reaches down to the lowest
    const G = []; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.ceil(l / 3); for (let s = 0; s < k; s++) G.push(landAt(p[0] + (q[0] - p[0]) * s / k, p[1] + (q[1] - p[1]) * s / k)); });
    const lo = Math.min(...G), hi = Math.max(...G), door = landAt(x + Math.sin(yaw) * (half + 1.5), z + Math.cos(yaw) * (half + 1.5)), y = Math.max(door, hi - 1.2) + 0.05;
    const C = { id, n, x, z, y, half, lo, hi, door, yaw, root: new THREE.Group(), far: null, near: null, want: 0 }; C.root.name = n; C.root.position.set(x, y, z); C.root.visible = false;
    if (y - lo > 0.15) { const s = new THREE.Shape(ring.map(p => new THREE.Vector2(p[0] - x, -(p[1] - z)))), g = new THREE.ExtrudeGeometry(s, { depth: y - lo + 0.5, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, lo - 0.5 - y + 0.02, 0); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: new THREE.Color(col).multiplyScalar(0.62), roughness: 0.95 })); m.castShadow = m.receiveShadow = true; C.root.add(m); }
    const up = y - landAt(x + Math.sin(yaw) * (half + 1), z + Math.cos(yaw) * (half + 1)); if (up > 0.45) {      // steps down to the ground before the door
      const P = [], box = (a, b, t) => { const g = new THREE.BoxGeometry(6, t + 3, b - a); g.translate(0, (t - 3) / 2, (a + b) / 2); P.push(g); }; box(half - 2, half + 1.6, 0); let s = half + 1.6, h = 0;
      for (let i = 0; i < 60; i++) { h -= 0.17; if (y + h < landAt(x + Math.sin(yaw) * (s + 0.16), z + Math.cos(yaw) * (s + 0.16)) + 0.04) break; box(s, s += 0.32, h); }
      const m = new THREE.Mesh(mergeGeometries(P), new THREE.MeshStandardMaterial({ color: 0x9b958a, roughness: 0.95 })); m.rotation.y = yaw; m.castShadow = m.receiveShadow = true; m.updateMatrix(); C.root.add(m); }
    C.root.updateMatrixWorld(true); C.root.traverse(o => { o.matrixAutoUpdate = false; }); scene.add(C.root); L.push(C);
  }
  async function get(C, k) {
    C[k] = 'loading'; try { const o = (await loader.loadAsync(`churches/${C.id}${k === 'far' ? '-city' : ''}.glb${v}`)).scene; o.name = C.n + ' ' + k; o.rotation.y = C.yaw; o.traverse(m => { if (!m.isMesh) return; m.castShadow = m.receiveShadow = LITE < 2; if (m.material.map) m.material.map.anisotropy = 4; m.material.color.multiplyScalar(0.8); m.material.side = THREE.FrontSide; m.material.shadowSide = THREE.DoubleSide; }); C.root.add(o); o.updateMatrixWorld(true); o.traverse(m => { m.updateMatrix(); m.matrixAutoUpdate = false; }); C[k] = o; glow(o); pick(C); }
    catch (e) { C[k] = 'failed'; console.error(C.n + ' not loaded', e); }
  }
  const drop = C => { const o = C.near; C.near = null; o.removeFromParent(); o.traverse(m => { if (!m.isMesh) return; m.geometry.dispose(); for (const k of ['map', 'emissiveMap']) if (m.material[k]) { m.material[k].source.data?.close?.(); m.material[k].dispose(); } m.material.dispose(); }); };
  const pick = C => { const n = C.near?.isObject3D, f = C.far?.isObject3D; if (n) C.near.visible = C.want === 2 || !f; if (f) C.far.visible = !(n && C.want === 2); };
  const glow = o => o.traverse(m => { if (m.isMesh && m.material.emissiveMap) m.material.emissive.setScalar(0.06 + 1.0 * dusk); });
  hooks.tick.push((sdt, dt) => {
    if ((t -= dt) > 0) return; t = 0.25; const c = camera.position, d = Math.round((env.night || 0) * 20) / 20; if (d !== dusk) { dusk = d; for (const C of L) for (const k of ['far', 'near']) if (C[k]?.isObject3D) glow(C[k]); }
    for (const C of L) { const a = Math.hypot(c.x - C.x, c.y - C.y, c.z - C.z), w = a < NEAR ? 2 : a < SHOW ? 1 : 0; C.root.visible = w > 0; if (!w) { C.want = 0; if (C.near?.isObject3D && a > SHOW + 500) drop(C); continue; } if (!C.far) get(C, 'far'); if (w === 2 && !C.near) get(C, 'near'); if (C.want !== w && !(C.want === 2 && a < NEAR * 1.25)) C.want = w; pick(C); if (C.near?.isObject3D && a > NEAR * 6) drop(C); }
  });
  return APP.churches = L;
}
