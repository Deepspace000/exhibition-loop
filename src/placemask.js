// The outlines of Astra's places that stand on the plain map (Mount Coot-tha, Bardon): one picture of them all. Where it is white the plain map
// and its roads are not drawn (the cut-out in region.js and regionroads.js). Each place puts its outline in while it shows and takes it out again.
import * as THREE from 'three';
import { uni } from './region.js';
import { LITE } from './device.js';
const W = LITE ? 2048 : 4096, H = W / 2, parts = new Map(); let cv = null, tex = null;
export function setMask(key, rings) {
  if (rings ? parts.get(key) === rings : !parts.has(key)) return; if (rings) parts.set(key, rings); else parts.delete(key);
  if (!parts.size) { uni.uCootOn.value = 0; return; }
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const R of parts.values()) for (const r of R) for (const p of r) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); } x0 -= 20; z0 -= 20; x1 += 20; z1 += 20;
  if (!cv) { cv = document.createElement('canvas'); cv.width = W; cv.height = H; } const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff';
  for (const R of parts.values()) for (const r of R) { g.beginPath(); r.forEach((p, i) => g[i ? 'lineTo' : 'moveTo']((p[0] - x0) / (x1 - x0) * W, (p[1] - z0) / (z1 - z0) * H)); g.closePath(); g.fill(); }
  const px = g.getImageData(0, 0, W, H).data; if (!tex) { tex = new THREE.DataTexture(new Uint8Array(W * H), W, H, THREE.RedFormat); tex.minFilter = tex.magFilter = THREE.LinearFilter; } const d = tex.image.data; for (let i = 0; i < W * H; i++) d[i] = px[i * 4]; tex.needsUpdate = true;
  uni.uCootM.value = tex; uni.uCoot.value.set(x0, z0, 1 / (x1 - x0), 1 / (z1 - z0)); uni.uCootOn.value = 1;
}
