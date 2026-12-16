// Mount Coot-tha: Astra's model (coottha/, copied by tools/make_coottha.py). Loaded when the camera comes near; its ground takes the place of the
// plain map there. Astra's own trees leave broad openings; the forest between them is planted here with the game's detailed trees (trees.js):
// full models close by, lighter ones further off, and a 20-triangle shape for the far slopes.
import * as THREE from 'three';
import { spread } from './spread.js';
import { region } from './region.js';
import { setMask } from './placemask.js';
import { LITE } from './device.js';
import { treeGeo, treeLow, treeMat } from './trees.js';

export const COOT = [-7717, 2342], HALF = [3320, 2020];      // its middle and how far it reaches east-west and north-south
export const cootGap = (x, z) => Math.hypot(Math.max(0, Math.abs(x - COOT[0]) - HALF[0]), Math.max(0, Math.abs(z - COOT[1]) - HALF[1]));
const TILE = 200, FULL = 150, LOW = 460;      // the forest in squares of 200 m: full models within 150 m of a square, lighter ones to 460 m, the far shape beyond
// leaf colours of the forest kinds: hue, saturation, lightness, each with its spread
const LEAF = { gum: [0.25, 0.05, 0.3, 0.14, 0.08, 0.05], bloodwood: [0.27, 0.05, 0.38, 0.14, 0.07, 0.04], lemon: [0.24, 0.04, 0.28, 0.1, 0.09, 0.04], sheoak: [0.22, 0.04, 0.25, 0.1, 0.06, 0.03], wattle: [0.2, 0.04, 0.45, 0.1, 0.1, 0.05], tuckeroo: [0.29, 0.06, 0.5, 0.2, 0.06, 0.04], fig: [0.31, 0.05, 0.55, 0.15, 0.045, 0.03], hoop: [0.33, 0.03, 0.5, 0.1, 0.045, 0.025] };
const WIDE = { gum: 0.42, bloodwood: 0.5, lemon: 0.3, sheoak: 0.36, wattle: 0.7, tuckeroo: 0.75, fig: 0.9, hoop: 0.3 };      // crown width as a share of the height

export function buildCoottha(APP) {
  const K = APP.coottha = { state: 'off', on: false }, { camera, hooks, scene } = APP; let mt = null, J = null, grid = null, H = null, forest = null, t = 0; const N = 2048;
  async function load() {
    K.state = 'loading'; APP.shell?.toast?.('Loading Mount Coot-tha');
    try {
      const base = new URL('coottha/', document.baseURI).href, v = '?v=' + (window.BTEL_V || ''), bin = async f => { const r = await fetch(base + f + v); if (!r.ok) throw new Error('no ' + f); return r.arrayBuffer(); };
      J = await (await fetch(base + 'place.json' + v)).json(); H = new Int16Array(await bin('ground.bin')); const TB = await bin('trees.bin'), { loadMtCoottha } = await import('../coottha/MtCoottha.js');
      mt = await loadMtCoottha({ base, city: LITE >= 1, trees: true, shadows: false, position: new THREE.Vector3(J.at[0], 0, J.at[1]) }); mt.root.scale.set(J.scale[0], 1, J.scale[1]);
      const done = new Set(); mt.root.traverse(o => { if (o.isMesh) { o.receiveShadow = LITE < 2; if (o.isInstancedMesh) o.frustumCulled = false; if (!done.has(o.material)) { done.add(o.material); o.material.color.multiplyScalar(0.74); } } });      // the colours a little deeper than in the model, to suit the light here
      // the outline as a picture: where it is white the plain map is not drawn, and the mountain's own height counts
      const b = J.box, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.fillStyle = '#fff';
      for (const r of J.mask) { g.beginPath(); r.forEach((p, i) => g[i ? 'lineTo' : 'moveTo']((p[0] - b[0]) / (b[2] - b[0]) * (N - 8) + 4, (p[1] - b[1]) / (b[3] - b[1]) * (N - 8) + 4)); g.closePath(); g.fill(); }
      const px = g.getImageData(0, 0, N, N).data; grid = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) grid[i] = px[i * 4]; const tx = new THREE.DataTexture(grid, N, N, THREE.RedFormat); tx.minFilter = tx.magFilter = THREE.LinearFilter; tx.needsUpdate = true;
      const kx = (N - 8) / N / (b[2] - b[0]), kz = (N - 8) / N / (b[3] - b[1]); U.set(b[0] - 4 / N / kx, b[1] - 4 / N / kz, kx, kz);
      Object.assign(K, { mt, state: 'ready', on: true }); scene.add(mt.root); mt.root.updateMatrixWorld(true); K.spread = spread(mt.root); K.spread.update(camera.position); setMask('coottha', J.mask); region.addNames?.(J.places);
      try { forest = plant(new DataView(TB)); } catch (e) { console.error('Mount Coot-tha forest not planted', e); }
    } catch (e) { K.state = 'failed'; console.error('Mount Coot-tha not loaded', e); }
  }
  const U = new THREE.Vector4(), inside = (x, z) => { const u = U, i = Math.floor((x - u.x) * u.z * N), j = Math.floor((z - u.y) * u.w * N); return i >= 0 && j >= 0 && i < N && j < N && grid[j * N + i] > 128; };
  // the height of the mountain's ground, or null away from it
  K.at = (x, z) => {
    if (!K.on || !inside(x, z)) return null; const G = J.grid, u = Math.max(0, Math.min(G.nx - 1.001, ((x - J.at[0]) / J.scale[0] - G.x0) / G.c)), w = Math.max(0, Math.min(G.nz - 1.001, ((z - J.at[1]) / J.scale[1] - G.z0) / G.c)), i = u | 0, j = w | 0, a = u - i, c = w - j, o = j * G.nx + i;
    const p = H[o], q = H[o + 1], r = H[o + G.nx], s = H[o + G.nx + 1]; if (p < -30000 || q < -30000 || r < -30000 || s < -30000) { const m = Math.max(p, q, r, s); return m < -30000 ? null : m / 10; }
    return ((p * (1 - a) + q * a) * (1 - c) + (r * (1 - a) + s * a) * c) / 10;
  };
  // ---- the forest
  function plant(D) {
    const n = D.byteLength / 6, step = LITE >= 2 ? 4 : LITE >= 1 ? 2 : 1, tiles = new Map(), GEO = {}, mats = {}, group = new THREE.Group(); group.name = 'coottha forest';
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
    const geo = (kind, f) => { const k = kind + f; let G = GEO[k]; if (!G) { G = GEO[k] = treeGeo(kind, f + 1); if (!G.boundingBox) G.computeBoundingBox(); G.userData.low = treeLow(G); } return G; };
    const FAR = treeLow(geo('gum', 0), true); if (!FAR.boundingBox) FAR.computeBoundingBox(); const farMat = new THREE.MeshLambertMaterial({ color: new THREE.Color(1.55, 1.55, 1.55) });
    for (let i = 0; i < n; i += step) {
      const o = i * 6, x = J.at[0] + D.getInt16(o, true) / 4 * J.scale[0], z = J.at[1] + D.getInt16(o + 2, true) / 4 * J.scale[1], y = K.at(x, z); if (y == null) continue;
      const key = Math.floor(x / TILE) + ',' + Math.floor(z / TILE); let T = tiles.get(key); if (!T) tiles.set(key, T = { list: [], lo: 1e9, hi: -1e9, near: null, mode: '' }); T.list.push([x, y, z, D.getUint8(o + 4), D.getUint8(o + 5) / 4, i]); T.lo = Math.min(T.lo, y); T.hi = Math.max(T.hi, y + 30);
    }
    const rnd = i => { let s = (i * 2654435761) >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
    const place = (T, want) => {      // the matrices and colours of one square's trees for the far shape (want = null) or for one kind and form
      const out = []; for (const [x, y, z, k, h, i] of T.list) { const kind = J.kinds[k], f = i % 2; if (want && want !== kind + f) continue; const r = rnd(i), G = want ? geo(kind, f) : FAR, bb = G.boundingBox, s1 = h * 1.08 / bb.max.y, w = h * WIDE[kind] * (0.85 + r() * 0.3), s0 = Math.min(1.3 * s1, Math.max(0.8 * s1, w / Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z)));
        const L = LEAF[kind]; M.compose(P.set(x, y - 0.12, z), Q.setFromAxisAngle(UP, r() * 6.283), S.set(s0, s1, s0)); out.push([M.clone(), new THREE.Color().setHSL(L[0] + r() * L[1], L[2] + r() * L[3], L[4] + r() * L[5])]); }
      return out;
    };
    const mesh = (G, mat, L) => { const q = new THREE.InstancedMesh(G, mat, L.length); L.forEach(([m, c], i) => { q.setMatrixAt(i, m); q.setColorAt(i, c); }); q.instanceMatrix.needsUpdate = true; q.computeBoundingSphere(); q.matrixAutoUpdate = false; return q; };
    for (const [key, T] of tiles) { const [a, b] = key.split(',').map(Number); T.c = new THREE.Vector3((a + 0.5) * TILE, (T.lo + T.hi) / 2, (b + 0.5) * TILE); T.r = Math.hypot(TILE * 0.71, (T.hi - T.lo) / 2); T.far = mesh(FAR, farMat, place(T, null)); T.far.name = 'coottha far trees'; group.add(T.far); }
    const near = T => { const g = new THREE.Group(), keys = new Set(T.list.map(q => J.kinds[q[3]] + q[5] % 2)); for (const k of keys) { const kind = k.slice(0, -1), G = geo(kind, +k.slice(-1)), tm = mats[kind] || (mats[kind] = treeMat(kind)), q = mesh(G, tm, place(T, k)); q.castShadow = q.receiveShadow = true; q.customDepthMaterial = tm.userData.depth; q.userData.full = G; q.name = 'coottha trees'; g.add(q); } group.add(g); return g; };
    scene.add(group);
    return { group, count: [...tiles.values()].reduce((a, T) => a + T.list.length, 0), update(c) {
      for (const T of tiles.values()) { const d = c.distanceTo(T.c) - T.r, mode = d < FULL ? 'full' : d < LOW ? 'low' : 'far'; if (mode === T.mode) continue; T.mode = mode;
        if (mode === 'far') { T.far.visible = true; if (T.near) { for (const q of T.near.children) q.dispose(); group.remove(T.near); T.near = null; } continue; }
        if (!T.near) T.near = near(T); T.far.visible = false; for (const q of T.near.children) q.geometry = mode === 'full' ? q.userData.full : q.userData.full.userData.low; }
    } };
  }
  K.go = () => { if (K.state === 'off' || K.state === 'failed') load(); };
  hooks.tick.push((sdt, dt) => {
    if ((t -= dt) > 0) return; t = 0.25; const c = camera.position, d = cootGap(c.x, c.z); if (d < 3500 && c.y < 6000 && K.state === 'off') load(); if (!mt || K.state !== 'ready') return;
    const v = d < 14000 && c.y < 14000; if (mt.root.visible !== v) { mt.root.visible = v; if (forest) forest.group.visible = v; setMask('coottha', v ? J.mask : null); K.on = v; }
    if (v) K.spread?.update(c);
    if (v && forest) forest.update(c);
  });
  return K;
}
