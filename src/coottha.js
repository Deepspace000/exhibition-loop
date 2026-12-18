// Mount Coot-tha: Astra's model (coottha/, copied by tools/make_coottha.py). Loaded when the camera comes near; its ground takes the place of the
// plain map there. Its forest is the game's own (wildwood.js plants it from woods/coottha.png); beyond where those trees are drawn it is painted on the ground (woodpaint.js).
import * as THREE from 'three';
import { spread } from './spread.js';
import { region } from './region.js';
import { setMask } from './placemask.js';
import { LITE } from './device.js';
import { woodMask, woodPaint } from './woodpaint.js';

export const COOT = [-7717, 2342], HALF = [3320, 2020];      // its middle and how far it reaches east-west and north-south
export const cootGap = (x, z) => Math.hypot(Math.max(0, Math.abs(x - COOT[0]) - HALF[0]), Math.max(0, Math.abs(z - COOT[1]) - HALF[1]));
export const WOODFAR = LITE >= 2 ? 1500 : LITE >= 1 ? 2600 : 4200;      // how far the trees themselves are drawn here (wildwood.js); beyond it the forest is painted on the ground

export function buildCoottha(APP) {
  const K = APP.coottha = { state: 'off', on: false }, { camera, hooks, scene } = APP; let mt = null, J = null, grid = null, H = null, t = 0; const N = 2048;
  async function load() {
    K.state = 'loading'; APP.shell?.toast?.('Loading Mount Coot-tha');
    try {
      const base = new URL('coottha/', document.baseURI).href, v = '?v=' + (window.BTEL_V || ''), bin = async f => { const r = await fetch(base + f + v); if (!r.ok) throw new Error('no ' + f); return r.arrayBuffer(); };
      J = await (await fetch(base + 'place.json' + v)).json(); H = new Int16Array(await bin('ground.bin')); const { loadMtCoottha } = await import('../coottha/MtCoottha.js');
      mt = await loadMtCoottha({ base, city: LITE >= 1, trees: false,      /* its forest is the game's own (wildwood.js, woods/coottha.png), the same trees as everywhere else */ shadows: false, position: new THREE.Vector3(J.at[0], 0, J.at[1]) }); mt.root.scale.set(J.scale[0], 1, J.scale[1]);
      const done = new Set(); mt.root.traverse(o => { if (o.isMesh) { o.receiveShadow = LITE < 2; if (o.isInstancedMesh) o.frustumCulled = false; if (!done.has(o.material)) { done.add(o.material); o.material.color.multiplyScalar(0.74); } } });      // the colours a little deeper than in the model, to suit the light here
      // the outline as a picture: where it is white the plain map is not drawn, and the mountain's own height counts
      const b = J.box, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.fillStyle = '#fff';
      for (const r of J.mask) { g.beginPath(); r.forEach((p, i) => g[i ? 'lineTo' : 'moveTo']((p[0] - b[0]) / (b[2] - b[0]) * (N - 8) + 4, (p[1] - b[1]) / (b[3] - b[1]) * (N - 8) + 4)); g.closePath(); g.fill(); }
      const px = g.getImageData(0, 0, N, N).data; grid = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) grid[i] = px[i * 4]; const tx = new THREE.DataTexture(grid, N, N, THREE.RedFormat); tx.minFilter = tx.magFilter = THREE.LinearFilter; tx.needsUpdate = true;
      const kx = (N - 8) / N / (b[2] - b[0]), kz = (N - 8) / N / (b[3] - b[1]); U.set(b[0] - 4 / N / kx, b[1] - 4 / N / kz, kx, kz);
      Object.assign(K, { mt, state: 'ready', on: true }); scene.add(mt.root); mt.root.updateMatrixWorld(true); K.spread = spread(mt.root); K.spread.update(camera.position); setMask('coottha', J.mask); region.addNames?.(J.places);
      woodMask('coottha').then(m => mt.layers.land?.traverse(o => { if (o.isMesh) woodPaint(o.material, m, WOODFAR); })).catch(e => console.error('Mount Coot-tha forest not painted', e));
    } catch (e) { K.state = 'failed'; console.error('Mount Coot-tha not loaded', e); }
  }
  const U = new THREE.Vector4(), inside = (x, z) => { const u = U, i = Math.floor((x - u.x) * u.z * N), j = Math.floor((z - u.y) * u.w * N); return i >= 0 && j >= 0 && i < N && j < N && grid[j * N + i] > 128; };
  // the height of the mountain's ground, or null away from it
  K.at = (x, z) => {
    if (!K.on || !inside(x, z)) return null; const G = J.grid, u = Math.max(0, Math.min(G.nx - 1.001, ((x - J.at[0]) / J.scale[0] - G.x0) / G.c)), w = Math.max(0, Math.min(G.nz - 1.001, ((z - J.at[1]) / J.scale[1] - G.z0) / G.c)), i = u | 0, j = w | 0, a = u - i, c = w - j, o = j * G.nx + i;
    const p = H[o], q = H[o + 1], r = H[o + G.nx], s = H[o + G.nx + 1]; if (p < -30000 || q < -30000 || r < -30000 || s < -30000) { const m = Math.max(p, q, r, s); return m < -30000 ? null : m / 10; }
    return ((p * (1 - a) + q * a) * (1 - c) + (r * (1 - a) + s * a) * c) / 10;
  };
  K.go = () => { if (K.state === 'off' || K.state === 'failed') load(); };
  hooks.tick.push((sdt, dt) => {
    if ((t -= dt) > 0) return; t = 0.25; const c = camera.position, d = cootGap(c.x, c.z); if (d < 3500 && c.y < 6000 && K.state === 'off') load(); if (!mt || K.state !== 'ready') return;
    const v = d < 14000 && c.y < 14000; if (mt.root.visible !== v) { mt.root.visible = v; setMask('coottha', v ? J.mask : null); K.on = v; }
    if (v) K.spread?.update(c);
  });
  return K;
}
