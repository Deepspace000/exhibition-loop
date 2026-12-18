// Bardon: Astra's model (bardon/, copied by tools/make_bardon.py). Loaded when the camera comes near; its ground takes the place of the plain map
// there, and its height grid (2.5 m) is the ground for walking and riding. The market in Norman Buchan Park stands on Sundays only.
import * as THREE from 'three';
import { spread } from './spread.js';
import { region } from './region.js';
import { setMask } from './placemask.js';
import { LITE } from './device.js';
import { woodMask, woodPaint } from './woodpaint.js';
import { WOODFAR } from './coottha.js';

export const BARDON = [-5009, 498], HALF = [1790, 1370];      // its middle and how far it reaches east-west and north-south
export const bardonGap = (x, z) => Math.hypot(Math.max(0, Math.abs(x - BARDON[0]) - HALF[0]), Math.max(0, Math.abs(z - BARDON[1]) - HALF[1]));

export function buildBardon(APP) {
  const K = APP.bardon = { state: 'off', on: false }, { camera, hooks, scene, env } = APP; let bd = null, J = null, grid = null, H = null, t = 0; const N = 2048, U = new THREE.Vector4(), last = new THREE.Vector3(1e9, 0, 0), lq = new THREE.Quaternion(), far = new THREE.PerspectiveCamera(), small = []; let wasFine = true;
  async function load() {
    K.state = 'loading'; APP.shell?.toast?.('Loading Bardon');
    try {
      const base = new URL('bardon/', document.baseURI).href, v = '?v=' + (window.BTEL_V || ''); J = await (await fetch(base + 'place.json' + v)).json(); { const r = await fetch(base + 'ground.bin' + v); if (!r.ok) throw new Error('no ground.bin'); H = new Int16Array(await r.arrayBuffer()); }
      const { loadBardon } = await import('../bardon/Bardon.js'); bd = await loadBardon({ base, city: LITE >= 1, trees: false, market: true, shadows: false, position: new THREE.Vector3(J.at[0], 0, J.at[1]) }); bd.root.scale.set(J.scale[0], 1, J.scale[1]);
      const done = new Set(); bd.root.traverse(o => { if (o.isMesh) { if (/bloom|bush|flower|hedge|understory|stair|stone|fence|letter|shrub|grass/i.test(o.name)) small.push(o); o.receiveShadow = LITE < 2; if (o.isInstancedMesh) o.frustumCulled = o.instanceMatrix.count < 25; if (!done.has(o.material)) { done.add(o.material); o.material.color.multiplyScalar(0.74); } } });      // the colours a little deeper than in the model, to suit the light here
      // the outline as a grid of its own, to tell quickly whether a spot lies in Bardon
      const b = J.box, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.fillStyle = '#fff';
      for (const r of J.mask) { g.beginPath(); r.forEach((p, i) => g[i ? 'lineTo' : 'moveTo']((p[0] - b[0]) / (b[2] - b[0]) * (N - 8) + 4, (p[1] - b[1]) / (b[3] - b[1]) * (N - 8) + 4)); g.closePath(); g.fill(); }
      const px = g.getImageData(0, 0, N, N).data; grid = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) grid[i] = px[i * 4]; const kx = (N - 8) / N / (b[2] - b[0]), kz = (N - 8) / N / (b[3] - b[1]); U.set(b[0] - 4 / N / kx, b[1] - 4 / N / kz, kx, kz);
      Object.assign(K, { model: bd, state: 'ready', on: true }); scene.add(bd.root); bd.root.updateMatrixWorld(true); K.spread = spread(bd.root); K.spread.update(camera.position); woodMask('bardon').then(m => bd.layers.land?.traverse(o => { if (o.isMesh) woodPaint(o.material, m, WOODFAR); })).catch(e => console.error('Bardon trees not painted', e));      /* its trees are the game's own (wildwood.js, woods/bardon.png) */ setMask('bardon', J.mask); region.addNames?.(J.places);
    } catch (e) { K.state = 'failed'; console.error('Bardon not loaded', e); }
  }
  const inside = (x, z) => { const i = Math.floor((x - U.x) * U.z * N), j = Math.floor((z - U.y) * U.w * N); return i >= 0 && j >= 0 && i < N && j < N && grid[j * N + i] > 128; };
  // the height of Bardon's ground, or null away from it
  K.at = (x, z) => {
    if (!K.on || !inside(x, z)) return null; const G = J.grid, u = Math.max(0, Math.min(G.nx - 1.001, ((x - J.at[0]) / J.scale[0] - G.x0) / G.c)), w = Math.max(0, Math.min(G.nz - 1.001, ((z - J.at[1]) / J.scale[1] - G.z0) / G.c)), i = u | 0, j = w | 0, a = u - i, c = w - j, o = j * G.nx + i;
    const p = H[o], q = H[o + 1], r = H[o + G.nx], s = H[o + G.nx + 1]; if (p < -30000 || q < -30000 || r < -30000 || s < -30000) { const m = Math.max(p, q, r, s); return m < -30000 ? null : m / 10; }
    return ((p * (1 - a) + q * a) * (1 - c) + (r * (1 - a) + s * a) * c) / 10;
  };
  K.go = () => { if (K.state === 'off' || K.state === 'failed') load(); };
  hooks.tick.push((sdt, dt) => {
    if ((t -= dt) > 0) return; t = 0.12; const c = camera.position, d = bardonGap(c.x, c.z); if (d < 3500 && c.y < 6000 && K.state === 'off') load(); if (!bd || K.state !== 'ready') return;
    const v = d < 5000 && c.y < 9000; if (bd.root.visible !== v) { bd.root.visible = v; setMask('bardon', v ? J.mask : null); K.on = v; last.x = 1e9; } if (v) K.spread?.update(c);
    if (!v) return; if (bd.layers.market) bd.layers.market.visible = (env?.day ?? 3) === 0;
    if (c.distanceToSquared(last) > 1 || Math.abs(camera.quaternion.dot(lq)) < 0.9999) { last.copy(c); lq.copy(camera.quaternion); far.copy(camera); far.far = Math.min(camera.far, 4200 + c.y); far.updateProjectionMatrix(); bd.cull(far, 60); const fine = d < 600 && c.y < 900; if (fine !== wasFine) { wasFine = fine; for (const o of small) o.visible = fine; } }      // only the houses, plants and trees in view are drawn
  });
  return K;
}
