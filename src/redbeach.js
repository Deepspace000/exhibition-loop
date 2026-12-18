// Red Beach, the southern shore of Bribie Island: a quiet beach where dogs may run. Driftwood lies all along the sand, people walk the waterline, and many have a dog with them.
// The waterline is read from the ground of the map itself, so nothing here needs data of its own.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hAt } from './world.js';

const X0 = 12950, X1 = 16400, STEP = 12, SEA = 0.3, hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

// a bough: a tapered round stick from a to b
function stick(a, b, r0, r1) {
  const d = new THREE.Vector3().subVectors(b, a), l = d.length(), g = new THREE.CylinderGeometry(r1, r0, l, 6, 1); g.translate(0, l / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(a.x, a.y, a.z); return g;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function woods() {
  const log = mergeGeometries([stick(V(-1.6, 0.14, 0), V(1.7, 0.1, 0.1), 0.17, 0.11), stick(V(0.4, 0.14, 0.02), V(0.9, 0.5, 0.35), 0.06, 0.03)]);
  const bough = mergeGeometries([stick(V(-1.2, 0.07, 0), V(0.3, 0.1, 0), 0.08, 0.06), stick(V(0.3, 0.1, 0), V(1.3, 0.34, 0.5), 0.06, 0.025), stick(V(0.3, 0.1, 0), V(1.2, 0.2, -0.55), 0.055, 0.02), stick(V(0.85, 0.24, 0.27), V(1.25, 0.62, 0.1), 0.03, 0.012), stick(V(-0.4, 0.08, 0), V(-0.1, 0.4, -0.3), 0.035, 0.014)]);
  const stump = mergeGeometries([stick(V(0, 0.2, 0), V(1.5, 0.26, 0), 0.24, 0.16), ...[0, 1, 2, 3, 4].map(i => { const a = i * 1.26 + 0.4; return stick(V(0, 0.2, 0), V(-0.55 - 0.2 * (i % 2), 0.2 + 0.5 * Math.cos(a), 0.6 * Math.sin(a)), 0.07, 0.02); })]);
  const twig = mergeGeometries([stick(V(-0.5, 0.03, 0), V(0.5, 0.04, 0.06), 0.03, 0.02), stick(V(0.1, 0.035, 0), V(0.4, 0.05, -0.25), 0.018, 0.008)]);
  return [log, bough, stump, twig];
}
function dogShape() {
  const P = [], leg = [], box = (w, h, d, x, y, z, k = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); P.push(g); for (let i = 0; i < g.attributes.position.count; i++) leg.push(k); };
  box(0.2, 0.2, 0.56, 0, 0.38, 0); box(0.17, 0.17, 0.2, 0, 0.5, 0.36); box(0.1, 0.09, 0.14, 0, 0.46, 0.5); box(0.04, 0.09, 0.05, 0.07, 0.61, 0.32); box(0.04, 0.09, 0.05, -0.07, 0.61, 0.32); box(0.045, 0.045, 0.26, 0, 0.5, -0.38);      // body, head, snout, ears, tail (z = forwards)
  box(0.06, 0.3, 0.06, 0.07, 0.15, 0.2, 1); box(0.06, 0.3, 0.06, -0.07, 0.15, 0.2, -1); box(0.06, 0.3, 0.06, 0.07, 0.15, -0.2, -1); box(0.06, 0.3, 0.06, -0.07, 0.15, -0.2, 1);
  const g = mergeGeometries(P); g.setAttribute('aLeg', new THREE.Float32BufferAttribute(leg, 1)); return g;
}

export function buildRedBeach(APP) {
  const { scene, camera, hooks } = APP, K = APP.redBeach = { state: 'off', wood: 0, walkers: 0, dogs: 0 }, MX = (X0 + X1) / 2, MZ = -39300; let root = null, dogs = null, W = [], t = 0, wait = 0; const uT = { value: 0 };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), col = new THREE.Color();
  function make() {
    // the waterline: going south from the land, the first place where the ground is under the sea
    const line = []; for (let x = X0; x <= X1; x += STEP) { let zw = null; for (let z = -39900; z < -38950; z += 3) { if (hAt(x, z) < SEA) { zw = z; break; } } if (zw !== null && zw > -39880 && hAt(x, zw - 6) > SEA) line.push([x, zw]); else if (line.length > 40) break; else line.length = 0; }
    if (line.length < 30) { K.state = 'none'; return; }
    for (let k = 0; k < 3; k++) for (let i = 1; i < line.length - 1; i++) line[i][1] = (line[i - 1][1] + line[i][1] * 2 + line[i + 1][1]) / 4;
    root = new THREE.Group(); root.name = 'red beach'; scene.add(root);
    // ---- driftwood: bleached by sun and salt, thickest along the high-tide line, some of it half in the water
    const G = woods(), L = G.map(() => []); for (let i = 0; i < line.length - 1; i++) { const [x, zw] = line[i], n = 7 + Math.floor(hash(i, 1) * 9); for (let j = 0; j < n; j++) { const back = j < 3 ? -1.5 + hash(i, j + 7) * 3 : 3 + hash(i, j + 9) * hash(i, j + 3) * 24, px = x + hash(i, j + 11) * STEP, pz = zw - back, y = hAt(px, pz); if (y < 0.05 || y > 3.5) continue;
      const kind = hash(i, j + 5), k = kind < 0.2 ? 0 : kind < 0.5 ? 1 : kind < 0.58 ? 2 : 3; L[k].push([px, y - 0.03, pz, hash(i, j + 13) * 6.283, 0.8 + hash(i, j + 17) * (k === 3 ? 1.6 : 1.3), hash(i, j + 19)]); } }
    const mat = new THREE.MeshStandardMaterial({ color: 0x86796a, roughness: 0.95, metalness: 0 });
    G.forEach((g, k) => { const A = L[k]; if (!A.length) return; const im = new THREE.InstancedMesh(g, mat, A.length); A.forEach(([x, y, z, a, s, c], i) => { E.set((c - 0.5) * 0.16, a, (hash(i, k) - 0.5) * 0.12); M.compose(P.set(x, y, z), Q.setFromEuler(E), S.set(s, s, s)); im.setMatrixAt(i, M); im.setColorAt(i, col.setHSL(0.08, 0.1, 0.45 + 0.45 * c)); }); im.castShadow = k < 3; im.receiveShadow = true; im.name = 'red beach driftwood'; im.matrixAutoUpdate = false; im.instanceColor.needsUpdate = true; im.computeBoundingSphere(); root.add(im); K.wood += A.length; });
    // ---- the people: each keeps to a stretch of the firm sand by the water, and turns back at its end (life.js draws them with the others)
    const people = APP.life?.people; if (people?.add) {
      const paths = []; for (let a = 0; a + 12 < line.length; a += 24) { const pts = [], D = [0]; for (let i = a; i < Math.min(line.length, a + 34); i++) { pts.push([line[i][0], line[i][1] - 3.2]); const j = pts.length - 1; if (j) D.push(D[j - 1] + Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1])); } paths.push({ pts, D, L: D[D.length - 1], side: 0, sgn: 1, mall: 0, X0: [], low: true }); }
      paths.forEach((p, i) => { const n = 3 + Math.floor(hash(i, 31) * 4); for (let j = 0; j < n; j++) W.push({ p, z: 'park', u: hash(i, j + 37) * 0.5, d: hash(i, j + 41) * p.L, dir: hash(i, j + 43) < 0.5 ? 1 : -1, v: 0.95 + hash(i, j + 47) * 0.6, off: (hash(i, j + 53) - 0.5) * 5, dog: hash(i, j + 59) < 0.6 ? 1 + Math.floor(hash(i, j + 61) * 1.4) : 0, k: i * 9 + j }); });
      people.add('redbeach', W, []); K.walkers = W.length;
      // ---- the dogs: one or two trot beside their owner, a little ahead or behind, and wander off to the side now and then
      const D2 = []; for (const w of W) for (let d = 0; d < w.dog; d++) D2.push({ w, s: hash(w.k, d + 71), px: 0, pz: 0, yaw: 0 }); K.dogs = D2.length;
      const dm = new THREE.MeshStandardMaterial({ roughness: 0.9 }); dm.onBeforeCompile = s => { s.uniforms.uDogT = uT; s.vertexShader = 'attribute float aLeg; uniform float uDogT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.53; transformed.z += aLeg * sin(uDogT * 11.0 + ph) * 0.42 * max(0.0, 0.3 - position.y); transformed.y += abs(sin(uDogT * 11.0 + ph)) * 0.015;'); };
      dogs = new THREE.InstancedMesh(dogShape(), dm, Math.max(1, D2.length)); dogs.name = 'red beach dogs'; dogs.castShadow = true; dogs.frustumCulled = false; dogs.instanceMatrix.setUsage(THREE.DynamicDrawUsage); dogs.userData.list = D2;
      const COAT = [0xc8a165, 0x2a2622, 0xe8e0d0, 0x7a5232, 0x9a9690, 0xd8b98a, 0x3b2a20]; D2.forEach((d, i) => dogs.setColorAt(i, col.setHex(COAT[Math.floor(d.s * 7) % 7]))); root.add(dogs);
    }
    K.state = 'on';
  }
  hooks.tick.push((sdt, dt) => {
    t += dt; uT.value = t; const p = camera.position, d = Math.hypot(p.x - MX, p.z - MZ) - 1800;
    if (!root) { if ((wait -= dt) > 0) return; wait = 0.5; if (K.state === 'off' && d < 4000 && p.y < 5000 && APP.life?.people) { try { make(); } catch (e) { K.state = 'failed'; console.error('Red Beach not built', e); } } return; }
    root.visible = d < 3500 && p.y < 4000; if (!root.visible || !dogs) return;
    const L = dogs.userData.list; for (let i = 0; i < L.length; i++) { const q = L[i], w = q.w; if (!w.x || w.hid || !w.on) { M.makeScale(0, 0, 0); dogs.setMatrixAt(i, M); q.px = 0; continue; }
      const side = (q.s < 0.5 ? -1 : 1) * (0.7 + 0.5 * q.s) + Math.sin(t * 0.23 + q.s * 40) * 1.4, lead = (q.s - 0.3) * 2.2 + Math.sin(t * 0.31 + q.s * 90) * 1.1, a = w.p.pts[Math.min(w.p.pts.length - 2, w.i | 0)], b = w.p.pts[Math.min(w.p.pts.length - 1, (w.i | 0) + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, fx = (b[0] - a[0]) / l * w.dir, fz = (b[1] - a[1]) / l * w.dir;
      const x = w.x + fx * lead + fz * side, z = w.zz + fz * lead - fx * side, y = Math.max(hAt(x, z), 0.12) + 0.02; let yaw = Math.atan2(fx, fz); if (q.px) { const mx = x - q.px, mz = z - q.pz; if (mx * mx + mz * mz > 1e-5) yaw = Math.atan2(mx, mz); } const dy = ((yaw - q.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; q.yaw += dy * Math.min(1, dt * 6); q.px = x; q.pz = z;
      const s = 0.75 + 0.5 * ((q.s * 7) % 1); E.set(0, q.yaw, 0); M.compose(P.set(x, y, z), Q.setFromEuler(E), S.set(s, s, s)); dogs.setMatrixAt(i, M); }
    dogs.instanceMatrix.needsUpdate = true;
  });
  return K;
}
