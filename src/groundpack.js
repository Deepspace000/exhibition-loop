// The ground pictures are the largest pictures in the game (one per map section, up to 4096 x 5120).
// On a computer they are packed 8 to 1 into the graphics card's own format while the rest of the game loads (bc1.js, one background worker each).
// Tablets, cards without that format, and ?rawground in the address keep the plain picture.
import * as THREE from 'three';
import { gpu, settle, KEEP, LITE } from './device.js';

const jobs = []; let busy = 0;
export const groundBusy = () => busy > 0;      // an early picture waits for this: until then the ground is black
export const groundPacked = () => Promise.all(jobs);      // the load waits for this before the first picture
export const canPack = () => !KEEP && !LITE && gpu.renderer && gpu.renderer.extensions.has('WEBGL_compressed_texture_s3tc_srgb') && !/[?&]rawground/.test(location.search);
let proven = false;      // a worker has worked before: the next picture is handed over instead of copied
export function groundTexture(c, px) {
  if (!canPack()) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.flipY = false; return settle(t); }
  const w = c.width, h = c.height; px ||= c.getContext('2d').getImageData(0, 0, w, h).data; c.width = c.height = 1;
  const t = new THREE.CompressedTexture([{ data: new Uint8Array(8), width: 4, height: 4 }], 4, 4, THREE.RGB_S3TC_DXT1_Format);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  const done = r => { px = null; t.dispose(); t.mipmaps = r.mips; t.image = { width: w, height: h }; t.needsUpdate = true; t.userData.psnr = r.psnr; gpu.renderer.initTexture(t); for (const m of r.mips) m.data = null; };      // sent to the card at once, then the page's copy is let go
  busy++; jobs.push(t.userData.ready = new Promise(res0 => { const res = () => { busy--; res0(); };
    const here = () => import('./bc1.js').then(m => done(m.packBC1(px, w, h))).catch(e => console.error('ground picture not packed', e)).then(res);      // no worker: do it in the page
    try {
      const wk = new Worker(new URL('./bc1.js' + new URL(import.meta.url).search, import.meta.url), { type: 'module' });
      wk.onmessage = e => { wk.terminate(); proven = true; done(e.data); res(); }; wk.onerror = () => { wk.terminate(); here(); };
      wk.postMessage({ px, w, h }, proven ? [px.buffer] : []);
    } catch (e) { here(); }
  }));
  return t;
}
