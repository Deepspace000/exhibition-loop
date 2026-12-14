// The river fleet: ferries and boats modelled for this game (data/river.bin, packed by tools/make_fleet.py river).
// Every boat has a detailed model for near and a simple one for far away; they change over at NEAR metres from the eye.
import * as THREE from 'three';
import { fleetMaterial, swapDepth } from './vehicles.js';
import { pick } from './device.js';

export const river = { ok: false, models: {} }, NEAR = pick(320, 170, 110);
const glow = { value: new THREE.Color(0, 0, 0) }; let night = 0;
export const riverNight = n => { night = n; glow.value.setRGB(0.3 * n, 0.25 * n, 0.17 * n); };      // cabin lights
export const riverDark = () => night;
// each corner: roughness, metal, gloss, kind (64 = body paint, takes the boat's own colour; 128 = cabin glass, lit at night)
const SURF = n => n === 'paint' ? [70, 40, 230, 64] : n === 'glass' ? [22, 170, 255, 128] : n === 'black' || /skin|sand/.test(n) ? [215, 0, 0, 0] : n === 'trim' ? [105, 140, 0, 0] : [110, 20, 150, 0];

export async function loadRiver() {
  try {
    const b = await (await fetch('data/river.bin?v=' + (window.BTEL_V || ''))).arrayBuffer(), n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
    let o = 4 + n; const P = new Int16Array(b, o, H.nv * 3); o += H.nv * 6; o += o % 4; const NB = new Int8Array(b, o, H.nv * 4), MB = new Uint8Array(b, o, H.nv * 4), IX = new Uint16Array(b, o + H.nv * 4, H.ni), surf = H.mats.map(m => SURF(m[0])), G = {};
    for (const m of H.models) {
      const [v0, nv] = m.v, [i0, ni] = m.i, pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), aS = new Uint8Array(nv * 4), u = m.unit || 1000;
      for (let i = 0; i < nv; i++) { const s = v0 + i, mt = MB[s * 4 + 3]; for (let k = 0; k < 3; k++) { pos[i * 3 + k] = P[s * 3 + k] / u; nor[i * 3 + k] = NB[s * 4 + k] / 127; col[i * 3 + k] = H.mats[mt][1 + k]; } aS.set(surf[mt], i * 4); }
      const geo = G[m.name] = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('aS', new THREE.BufferAttribute(aS, 4, true)); geo.setIndex(new THREE.BufferAttribute(IX.slice(i0, i0 + ni), 1));
    }
    for (const m of H.models) if (!m.name.endsWith('~')) river.models[m.name] = { name: m.name, len: m.len, w: m.w, h: m.h, people: m.people || [], geo: G[m.name], far: G[m.name + '~'] };
    river.ok = Object.keys(river.models).length > 0;
  } catch (e) { console.warn('The river boats did not load.', e); }
  return river;
}

// count boats of one model: returns the near mesh; the far mesh shares its places and colours. lit: cabin windows glow at night.
export function riverMesh(scene, md, count, lit) {
  const mk = (geo, swap) => { const m = fleetMaterial(swap, lit ? { head: glow } : false); m.side = THREE.DoubleSide; const im = new THREE.InstancedMesh(geo, m, count); im.frustumCulled = false; im.name = 'boat-' + md.name; scene.add(im); return im; };
  const near = mk(md.geo, NEAR), far = mk(md.far, -NEAR); near.castShadow = true; near.customDepthMaterial = swapDepth(NEAR);
  far.instanceMatrix = near.instanceMatrix; near.instanceColor = far.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3);
  return near;
}
