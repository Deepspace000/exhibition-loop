// Fisherman Islands: the cars in the vehicle holding yards get the shape of cars (the model has plain boxes there),
// and trucks, forklifts, reach stackers and port utes drive about between the yards, sheds and stacks.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const paint = (g, c) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c[0]; a[i * 3 + 1] = c[1]; a[i * 3 + 2] = c[2]; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const box = (w, h, l, x, y, z, c) => paint(new THREE.BoxGeometry(w, h, l).translate(x, y + h / 2, z), c);
const DARK = [0.05, 0.05, 0.06], GLASS = [0.1, 0.13, 0.17];
// a car 4.5 m long, its length along z, the ground at 0: body, glass cabin that narrows to the roof, roof, wheels
function carGeo(body, extra = []) {
  const cab = new THREE.BoxGeometry(1.62, 0.5, 2.5).translate(0, 1.12, -0.25), p = cab.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 1.2) { p.setX(i, p.getX(i) * 0.86); p.setZ(i, (p.getZ(i) + 0.25) * 0.7 - 0.3); }
  return mergeGeometries([box(1.8, 0.62, 4.5, 0, 0.26, 0, body), paint(cab, GLASS), box(1.38, 0.05, 1.72, 0, 1.37, -0.3, body), box(1.86, 0.62, 0.64, 0, 0, 1.42, DARK), box(1.86, 0.62, 0.64, 0, 0, -1.42, DARK), ...extra]);
}
// Astra's own car models (port/models/equipment.glb: auto0, auto2, auto3) take the place of the plain boxes in the holding yards.
// Each yard box keeps its colour: the body paint of the model, its most common colour, is changed to it.
let ASTRA = null;      // the car models, for the port utes too
function recolour(src, body) {
  const g = src.index ? src.toNonIndexed() : src.clone(), c = src.attributes.color, n = g.attributes.position.count, out = new Float32Array(n * 3); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals(); const gc = (src.index ? src.toNonIndexed() : src).attributes.color;
  if (!gc) { for (let i = 0; i < n; i++) out.set(body, i * 3); } else { const cnt = new Map(); for (let i = 0; i < n; i++) { const k = (gc.getX(i) * 31 | 0) + ',' + (gc.getY(i) * 31 | 0) + ',' + (gc.getZ(i) * 31 | 0); cnt.set(k, (cnt.get(k) || 0) + 1); } const top = [...cnt].sort((a, b) => b[1] - a[1])[0][0];
    for (let i = 0; i < n; i++) { const k = (gc.getX(i) * 31 | 0) + ',' + (gc.getY(i) * 31 | 0) + ',' + (gc.getZ(i) * 31 | 0); if (k === top) out.set(body, i * 3); else { out[i * 3] = gc.getX(i); out[i * 3 + 1] = gc.getY(i); out[i * 3 + 2] = gc.getZ(i); } } }
  void c; g.setAttribute('color', new THREE.BufferAttribute(out, 3)); return g;
}
export async function dressPort(root, base) {
  const kit = (await new GLTFLoader().loadAsync(new URL('models/equipment.glb', base).href)).scene, cars = {}; kit.traverse(m => { if (m.isMesh && /^auto\d/.test(m.name)) cars[m.name] = m.geometry; }); const list = Object.values(cars); if (!list.length) return 0; ASTRA = list[0];
  let n = 0, k = 0; root.traverse(o => {
    if (!o.isInstancedMesh || !/^auto\d/.test(o.name)) return; const c = o.geometry.attributes.color, body = c ? [c.getX(0), c.getY(0), c.getZ(0)] : [o.material.color.r, o.material.color.g, o.material.color.b];
    o.geometry = recolour(cars[o.name] || list[k++ % list.length], body); o.material = o.material.clone(); o.material.vertexColors = true; if (!c) o.material.color.setRGB(1, 1, 1); n += o.count;
  }); return n;
}
function forkGeo(c, s = 1) {
  const g = mergeGeometries([box(1.15, 0.95, 1.7, 0, 0.3, -0.25, c), box(1.2, 0.5, 0.5, 0, 0.3, -1.05, [0.2, 0.2, 0.22]), box(1.1, 0.07, 1.25, 0, 2.05, -0.2, DARK), ...[[-0.5, 0.35], [0.5, 0.35], [-0.5, -0.8], [0.5, -0.8]].map(q => box(0.07, 0.85, 0.07, q[0], 1.22, q[1], DARK)),
    box(0.1, 2.7, 0.12, -0.35, 0.1, 0.75, DARK), box(0.1, 2.7, 0.12, 0.35, 0.1, 0.75, DARK), box(0.8, 0.5, 0.06, 0, 0.3, 0.84, DARK), box(0.1, 0.05, 1.1, -0.28, 0.22, 1.4, [0.3, 0.3, 0.32]), box(0.1, 0.05, 1.1, 0.28, 0.22, 1.4, [0.3, 0.3, 0.32]),
    box(1.25, 0.6, 0.6, 0, 0, 0.4, DARK), box(1.1, 0.5, 0.5, 0, 0, -0.85, DARK), box(0.42, 0.55, 0.45, 0, 1.25, -0.2, [0.12, 0.2, 0.5])]); if (s !== 1) g.scale(s, s, s); return g;
}
const KINDS = {      // length, half width, speed, how many, where they like to be
  truck: { len: 15.5, v: 7.5, n: 16 }, fork: { len: 3, v: 2.6, n: 30 }, stack: { len: 8, v: 3.4, n: 6 }, ute: { len: 4.5, v: 9, n: 12 },
};
export function portTraffic(scene, root, J, onLand) {
  root.updateMatrixWorld(true); const b = J.box, C = 4, nx = Math.ceil((b[2] - b[0]) / C), nz = Math.ceil((b[3] - b[1]) / C), G = new Uint8Array(nx * nz), V = new THREE.Vector3(), M = new THREE.Matrix4();
  const mark = (x0, z0, x1, z1) => { const i0 = Math.max(0, Math.floor((x0 - b[0]) / C)), i1 = Math.min(nx - 1, Math.floor((x1 - b[0]) / C)), j0 = Math.max(0, Math.floor((z0 - b[1]) / C)), j1 = Math.min(nz - 1, Math.floor((z1 - b[1]) / C)); for (let j = j0; j <= j1; j++) G.fill(1, j * nx + i0, j * nx + i1 + 1); };
  let truckGeo = null, truckMat = null;
  root.traverse(o => {
    if (!o.isMesh) return; const g = o.geometry, p = g.attributes.position; if (!p) return;
    if (o.isInstancedMesh) { if (!g.boundingBox) g.computeBoundingBox(); const s = g.boundingBox.getSize(new THREE.Vector3()), r = Math.min(7, Math.max(s.x, s.z) / 2) + 1.5; if (o.name === 'tractor') { truckGeo = g; truckMat = o.material; }
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); M.premultiply(o.matrixWorld); V.setFromMatrixPosition(M); mark(V.x - r, V.z - r, V.x + r, V.z + r); } return; }
    if (!/^(warehouses|bulkTerminals|canopies|shipLoaders)$/.test(o.name)) return; const ix = g.index, n = ix ? ix.count : p.count, A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), at = i => ix ? ix.getX(i) : i;
    for (let i = 0; i < n; i += 3) { A.fromBufferAttribute(p, at(i)).applyMatrix4(o.matrixWorld); B.fromBufferAttribute(p, at(i + 1)).applyMatrix4(o.matrixWorld); D.fromBufferAttribute(p, at(i + 2)).applyMatrix4(o.matrixWorld); if (Math.max(A.y, B.y, D.y) < 4.9) continue; mark(Math.min(A.x, B.x, D.x) - 1, Math.min(A.z, B.z, D.z) - 1, Math.max(A.x, B.x, D.x) + 1, Math.max(A.z, B.z, D.z) + 1); }
  });
  const free = (x, z) => { const i = Math.floor((x - b[0]) / C), j = Math.floor((z - b[1]) / C); return i > 0 && j > 0 && i < nx - 1 && j < nz - 1 && !G[j * nx + i] && onLand(x, z); };
  // the four ways of the port's own grid of yards
  const DIRS = [[0.5276, -0.8495], [0.8495, 0.5276], [-0.5276, 0.8495], [-0.8495, -0.5276]];
  const clear = (x, z, d, L, w) => { const [dx, dz] = DIRS[d]; for (let s = 2; s <= L; s += 3) for (const o of [-w, 0, w]) if (!free(x + dx * s - dz * o, z + dz * s + dx * o)) return false; return true; };
  let seed = 9071; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const geos = { truck: truckGeo, fork: forkGeo([0.93, 0.68, 0.1]), stack: forkGeo([0.85, 0.2, 0.12], 2.7), ute: ASTRA ? mergeGeometries([recolour(ASTRA, [0.93, 0.93, 0.91]), box(0.3, 0.14, 0.2, 0, 1.6, 0, [1, 0.55, 0.05])]) : carGeo([0.93, 0.93, 0.91], [box(0.3, 0.14, 0.2, 0, 1.42, -0.3, [1, 0.55, 0.05])]) };
  const own = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), grp = new THREE.Group(); grp.name = 'port traffic'; scene.add(grp);
  const ax = J.at[0], az = J.at[1], cars = [], meshes = {};
  for (const [k, K] of Object.entries(KINDS)) {
    if (!geos[k]) continue; const m = meshes[k] = new THREE.InstancedMesh(geos[k], k === 'truck' ? truckMat : own, K.n); m.frustumCulled = false; m.castShadow = true; m.name = 'port-' + k; grp.add(m);
    for (let i = 0, t = 0; i < K.n && t < 4000; t++) { const x = ax - 1800 + r() * 2000, z = az - 1250 + r() * 3550, d = r() * 4 | 0, w = k === 'truck' ? 2.4 : 1.6; if (!free(x, z) || !clear(x, z, d, K.len + 30, w) || !clear(x, z, (d + 2) % 4, K.len, w)) continue; cars.push({ k, i, x, z, d, yaw: Math.atan2(DIRS[d][0], DIRS[d][1]), v: K.v * (0.75 + r() * 0.5), w, turn: 4 + r() * 20, wait: 0 }); i++; }
    m.count = cars.filter(c => c.k === k).length;
  }
  // a container on the trailer of every truck but each fourth one
  if (meshes.truck) { const L = new THREE.InstancedMesh(new THREE.BoxGeometry(12.2, 2.6, 2.44).translate(-0.1, 2.78, 0), new THREE.MeshStandardMaterial({ roughness: 0.75 }), meshes.truck.count); L.instanceMatrix = meshes.truck.instanceMatrix; L.frustumCulled = false; L.castShadow = true; L.name = 'port-load'; const cc = new THREE.Color(), CO = [0x9c3b2e, 0x1f5f8a, 0x2f7d4f, 0xc9772b, 0x8a8f94, 0x6b2f6b]; for (let i = 0; i < L.count; i++) L.setColorAt(i, cc.set(CO[i % CO.length])); L.count = meshes.truck.count; grp.add(L); meshes.load = L; }
  const Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);
  return {
    group: grp, count: cars.length,
    update(dt) {
      dt = Math.min(dt, 0.1);
      for (const c of cars) {
        const K = KINDS[c.k]; if (c.wait > 0) { c.wait -= dt; } else {
          const ahead = clear(c.x, c.z, c.d, K.len * 0.6 + 7, c.w); c.turn -= dt;
          if (!ahead || c.turn <= 0) {      // the way is shut, or time for a turn: left or right where there is room, else back the way it came (after a pause, as if loading)
            const opts = [(c.d + 1) % 4, (c.d + 3) % 4].filter(d => clear(c.x, c.z, d, K.len + 14, c.w)); if (r() < 0.5) opts.reverse();
            if (opts.length) c.d = opts[0]; else if (!ahead) { c.d = (c.d + 2) % 4; c.wait = c.k === 'fork' || c.k === 'stack' ? 2 + r() * 6 : 1; } c.turn = 6 + r() * 26;
          } else { c.x += DIRS[c.d][0] * c.v * dt; c.z += DIRS[c.d][1] * c.v * dt; }
        }
        const want = Math.atan2(DIRS[c.d][0], DIRS[c.d][1]); let e = (want - c.yaw) % 6.28319; if (e > Math.PI) e -= 6.28319; if (e < -Math.PI) e += 6.28319; c.yaw += e * Math.min(1, dt * (c.k === 'truck' ? 1.6 : 3.5));
        M.compose(V.set(c.x, 3.8, c.z), Q.setFromAxisAngle(UP, c.yaw - (c.k === 'truck' ? Math.PI / 2 : 0)), S); meshes[c.k].setMatrixAt(c.i, M);
      }
      for (const m of Object.values(meshes)) m.instanceMatrix.needsUpdate = true;
    },
  };
}
