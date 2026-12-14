// The vehicle fleet: cars, utes, vans, trucks, motorbikes and emergency vehicles, modelled for this game (data/fleet.bin, packed by tools/make_fleet.py from art/fleet).
// Each model is one mesh. Every corner carries its colour and four numbers: how rough, how metallic, how glossy, and what it is (fixed colour, body paint, headlight, tail light).
// Body paint takes the colour of the single vehicle; everything else keeps its own colour. The buses are not here: the game draws its own (buses.js).
import * as THREE from 'three';

export const fleet = { ok: false, models: {}, list: [] };
export const fleetU = { uHead: { value: new THREE.Color(0, 0, 0) }, uTail: { value: new THREE.Color(0, 0, 0) }, uEye: { value: new THREE.Vector3() } };
export const fleetNight = night => { fleetU.uHead.value.setRGB(6 * night, 5.6 * night, 4.6 * night); fleetU.uTail.value.setRGB(4 * night, 0.02 * night, 0.02 * night); };

// rough, metal, gloss, kind (0 fixed colour, 64 body paint, 128 headlight, 255 tail light), each out of 255
const SURF = n => n === 'paint' ? [72, 80, 255, 64] : n === 'glass' ? [22, 170, 255, 0] : n === 'headlight' ? [60, 0, 0, 128] : n === 'taillight' ? [90, 0, 0, 255] : n === 'black' ? [215, 0, 0, 0] : n === 'trim' ? [105, 140, 0, 0] : n === 'fixed_grey' ? [150, 50, 0, 0] : [95, 50, 190, 0];

// ---- paint colours. The most common are white, silver, black, red, blue and beige; then the greys, the pastel shades, and a few of everything else.
const table = list => { const tot = list.reduce((s, q) => s + q[1], 0); return u => { let t = u * tot; for (const q of list) if ((t -= q[1]) <= 0) return q[0]; return list[0][0]; }; };
const ANY = [[0xf4f4f2, 17], [0xe9ebee, 4], [0xc3c7cb, 12], [0x121315, 11], [0xb3201c, 7], [0x24509a, 7], [0xcdbb95, 5], [0xd9cdb4, 2],      // white, pearl, silver, black, red, blue, beige, champagne
  [0xa7abae, 5], [0x7d8287, 6], [0x9aa0a0, 3], [0x52575d, 5], [0x34383d, 4], [0x48525e, 3], [0x6c7178, 3],      // greys: light, middle, cement, graphite, charcoal, gunmetal, slate
  [0xa9c4d8, 2.2], [0xa9b8a0, 2.2], [0xb5d6c6, 1.4], [0xe9dfa8, 1.4], [0xe3bfc4, 0.9], [0xbdb5d6, 1], [0xa6d3d3, 1.2], [0xd6c3a1, 1.2], [0xe8c4a6, 0.8],      // pastels: pale blue, sage, mint, cream yellow, powder pink, lavender, pale aqua, sand, peach
  [0x1c2f55, 3], [0x4b8fcf, 1.5], [0x5e1a20, 2], [0x1f4633, 1.5], [0x1f6f73, 1], [0xd9661c, 0.8], [0xe3b81f, 0.6], [0x7a5a3a, 1.2], [0xb99a4e, 0.5], [0x4a2f6e, 0.4], [0x4f9d3a, 0.4], [0x7c1f2e, 1]];      // navy, sky blue, maroon, dark green, teal, orange, yellow, bronze, gold, purple, green, burgundy
const PAL = {
  any: table(ANY),
  work: table([[0xf4f4f2, 110], ...ANY]),      // vans and tray utes: half of them white
  truck: table([[0xf4f4f2, 30], [0xe9e6dc, 8], [0x2c5d9a, 12], [0xbb2a22, 12], [0xf2c200, 8], [0x2f7d4f, 7], [0xd9661c, 6], [0x1c2f55, 6], [0x34383d, 5], [0xc3c7cb, 6]]),
  bright: table([[0xc8201c, 20], [0xe3b81f, 12], [0xd9661c, 10], [0x6fbf2a, 5], [0xf4f4f2, 10], [0x121315, 12], [0x24509a, 10], [0x7d8287, 6], [0xa6d3d3, 3], [0x4a2f6e, 3]]),
  old: table([[0xcdbb95, 14], [0x5e1a20, 10], [0x1f4633, 10], [0xf0eee6, 16], [0x6f8fb0, 9], [0x7a5a3a, 8], [0xa7abae, 10], [0xb3201c, 6], [0xe9dfa8, 6], [0xa9b8a0, 6], [0xb99a4e, 5]]),
  taxi: table([[0xf08a1c, 60], [0xf4f4f2, 30], [0xc3c7cb, 10]]),
  tug: table([[0xf4f4f2, 50], [0xe3b81f, 30], [0x879e90, 20]]),
};
// model: [kind of vehicle for the road rules, share of the moving traffic, share of the parked cars, which paint list, colour of the simple far-away shape when the model has no body paint]
const INFO = {
  sedan: ['car', 12, 12, 'any'], hatch: ['car', 11, 12, 'any'], suv: ['suv', 15, 15, 'any'], wagon4wd: ['suv', 5, 5, 'any'], ute_dualcab: ['ute', 9, 9, 'any'], ute_tray: ['ute', 3, 2.5, 'work'], van: ['van', 4, 3, 'work'], van_small: ['van', 2.5, 2.5, 'work'],
  truck_box: ['truck', 3.5, 0, 'truck'], truck_tipper: ['truck', 1.2, 0, 'truck'], truck_semi: ['truck', 1.4, 0, 'truck'], truck_garbage: ['truck', 0.5, 0, 'truck'], truck_mixer: ['truck', 0.6, 0, 'truck'],
  taxi: ['car', 2.5, 0.6, 'taxi'], police: ['suv', 0.5, 0, null, 0xf4f4f2], ambulance: ['van', 0.3, 0, null, 0xf4f4f2], fire_engine: ['truck', 0.1, 0, null, 0xb3201c], motorbike: ['bike', 1.5, 0, 'bright'], motorbike_courier: ['bike', 0.9, 0, 'bright'],
  rideshare: ['uber', 11, 0, 'any'], ev_fastback: ['car', 3, 3, 'any'], ev_compact: ['car', 2, 2.5, 'any'], ev_crossover: ['suv', 4, 4, 'any'], hybrid_liftback: ['car', 4, 4, 'any'], suv_family: ['suv', 6, 6, 'any'], suv_coupe: ['suv', 2, 2, 'any'],
  '4wd_compact': ['suv', 1.5, 1.5, 'any'], '4wd_touring': ['suv', 1.6, 1.6, 'any'], compact_hybrid: ['car', 5, 5, 'any'], city_hatch: ['car', 5, 6, 'any'], outback_wagon: ['suv', 4, 4, 'any'], sports_coupe: ['car', 0.4, 0.4, 'bright'],
  performance_sedan: ['car', 0.8, 0.8, 'any'], supercar: ['car', 0.12, 0.06, 'bright'], old_sedan: ['car', 1.6, 2.2, 'old'], old_hatch: ['car', 1.8, 2.4, 'old'], tug: ['tug', 0, 0, 'tug'], baggage_cart: ['cart', 0, 0, null, 0x48525e],
};
export const paintOf = (md, u) => md.pal ? PAL[md.pal](u) : md.far; fleet.paintOf = paintOf;
let roadPick = null, parkPick = null;
export const modelForRoad = u => (roadPick ||= table(fleet.list.filter(m => m.share > 0).map(m => [m, m.share])))(u);
export const modelForKerb = u => (parkPick ||= table(fleet.list.filter(m => m.park > 0).map(m => [m, m.park])))(u);

export async function loadFleet() {
  if (new URLSearchParams(location.search).has('simplecars')) return fleet;      // ?simplecars: the old simple shapes only, for comparing
  try {
    const b = await (await fetch('data/fleet.bin?v=' + (window.BTEL_V || ''))).arrayBuffer(), n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
    let o = 4 + n; const P = new Int16Array(b, o, H.nv * 3); o += H.nv * 6; o += o % 4; const NB = new Int8Array(b, o, H.nv * 4), MB = new Uint8Array(b, o, H.nv * 4), IX = new Uint16Array(b, o + H.nv * 4, H.ni), surf = H.mats.map(m => SURF(m[0]));
    for (const m of H.models) {
      const I = INFO[m.name]; if (!I) continue;
      const [v0, nv] = m.v, [i0, ni] = m.i, pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), aS = new Uint8Array(nv * 4);
      for (let i = 0; i < nv; i++) { const s = v0 + i, mt = MB[s * 4 + 3]; for (let k = 0; k < 3; k++) { pos[i * 3 + k] = P[s * 3 + k] / 1000; nor[i * 3 + k] = NB[s * 4 + k] / 127; col[i * 3 + k] = H.mats[mt][1 + k]; } aS.set(surf[mt], i * 4); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('aS', new THREE.BufferAttribute(aS, 4, true)); geo.setIndex(new THREE.BufferAttribute(IX.slice(i0, i0 + ni), 1));
      const md = fleet.models[m.name] = { name: m.name, len: m.len, w: m.w, h: m.h, axles: m.axles, geo, tris: ni / 3, type: I[0], share: I[1], park: I[2], pal: m.paint ? I[3] : null, far: I[4] ?? 0xc3c7cb }; fleet.list.push(md);
    }
    fleet.ok = fleet.list.length > 0;
  } catch (e) { console.warn('The vehicle models did not load; the simple shapes are used.', e); }
  return fleet;
}

// swap: 0 = always drawn; +d = only vehicles nearer than d metres to the eye are drawn; -d = only those farther. (The parked cars use both, so a detailed car and its simple far-away shape change over at exactly the same distance.)
const SWAP = '\n#ifdef USE_INSTANCING\n if (uSwap != 0.0) { float dd = distance(instanceMatrix[3].xyz, uEye); if (uSwap > 0.0 ? dd > uSwap : dd < -uSwap) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }\n#endif\n';
export function swapPatch(mat, swap) {      // adds only the near/far rule to a material
  const uSwap = { value: swap }, prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => { if (prev) prev(sh, r); sh.uniforms.uSwap = uSwap; sh.uniforms.uEye = fleetU.uEye;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uSwap; uniform vec3 uEye;').replace('#include <project_vertex>', '#include <project_vertex>' + SWAP); };
  const key = 'swap|' + (mat.customProgramCacheKey ? mat.customProgramCacheKey() : ''); mat.customProgramCacheKey = () => key; mat.userData.uSwap = uSwap; return mat;
}
export const swapDepth = swap => swapPatch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), swap);      // the same rule for the shadows
export function fleetMaterial(swap = 0, lights = true) {      // lights: false for parked cars, whose lamps stay off; { head } gives the lamp corners another light (boat cabins)
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.5, metalness: 0, clearcoat: 0.9, clearcoatRoughness: 0.12 }), uSwap = { value: swap };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uHead: lights === true ? fleetU.uHead : lights?.head || { value: new THREE.Color(0, 0, 0) }, uTail: lights === true ? fleetU.uTail : { value: new THREE.Color(0, 0, 0) }, uEye: fleetU.uEye, uSwap });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aS; varying vec4 vS; uniform float uSwap; uniform vec3 uEye;')
      .replace('#include <color_vertex>', '#include <color_vertex>\n vS = aS; if (aS.w < 0.125 || aS.w > 0.375) vColor.rgb = color.rgb;')
      .replace('#include <project_vertex>', '#include <project_vertex>' + SWAP);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vS; uniform vec3 uHead; uniform vec3 uTail;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = vS.x;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = vS.y;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat *= vS.z;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n if (vS.w > 0.75) totalEmissiveRadiance += uTail; else if (vS.w > 0.375) totalEmissiveRadiance += uHead;');
  };
  m.customProgramCacheKey = () => 'fleet'; m.userData.uSwap = uSwap; return m;
}
