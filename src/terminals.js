// The CityCat terminals and the flower beds of Roma Street Parkland, modelled for this game by Astra (packed by tools/make_astra.py).
// data/terminals.bin is loaded with the game. The detailed flower beds (data/gardens.bin) are fetched when the view comes near the parkland and let go again when it leaves.
import * as THREE from 'three';
import { hAt, W } from './world.js';
import { streetLamps } from './extras.js';
import { extra } from './people.js';
import { Kit } from './tipkit.js';

const uLamp = { value: 0 };
const ver = () => '?v=' + (window.BTEL_V || '');
async function read(url) {      // -> name -> { geo, ...what the packer wrote }
  const b = await (await fetch(url + ver())).arrayBuffer(), n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), out = {};
  let o = 4 + n; const I = new Uint32Array(b, o, H.ni); o += H.ni * 4; const C = new Uint8Array(b, o, H.nv * 4); o += H.nv * 4; const P = new Int16Array(b, o, H.nv * 3);
  for (const m of H.models) {
    const [v0, nv] = m.v, [i0, ni] = m.i, pos = new Float32Array(nv * 3); for (let i = 0; i < nv * 3; i++) pos[i] = P[v0 * 3 + i] * m.u;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(C.slice(v0 * 4, (v0 + nv) * 4), 4, true)); geo.setIndex(new THREE.BufferAttribute(I.slice(i0, i0 + ni), 1)); geo.computeBoundingSphere(); geo.computeBoundingBox(); out[m.name] = { ...m, geo };
  }
  return out;
}
// the fourth colour number says what a face is: 0 plain, 1 lamp (lit at night), 2 glass, 3 a glass wall with a lit room behind it
export const material = rough => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, roughness: rough }); m.onBeforeCompile = s => {
  s.uniforms.uTLamp = uLamp; s.fragmentShader = 'uniform float uTLamp;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float kd = vColor.a * 255.0; if (kd > 0.5 && kd < 1.5) totalEmissiveRadiance += vec3(1.0, 0.82, 0.55) * uTLamp * 2.6; else if (kd > 2.5) totalEmissiveRadiance += vec3(1.0, 0.8, 0.52) * uTLamp * 0.42; else if (kd > 1.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.35, 0.46, 0.5), 0.5); else totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.9, 0.72) * uTLamp * 0.10; }'); }; m.customProgramCacheKey = () => 'terminals'; return m; };

// the way on foot from the pontoon to the bank, in the model's own metres [x, height, z] (read off the models)
const WAYS = {
  south_bank: [[17.8, 1.03, -12], [17.8, 1.03, -17], [-11.1, 3.6, -17], [-11.1, 3.6, -31.9]], qut_gardens_point: [[14, 1.03, -9], [18.2, 3.7, -31], [39.4, 3.7, -62.8]], north_quay: [[-13.5, 1.03, -9], [-13.5, 3.7, -32], [-1.8, 3.7, -53.3]],
  riverside: [[0, 1.03, -4], [0, 1.03, -8.3], [28.1, 3.45, -8.3], [28.1, 3.45, -16.6]], howard_smith_wharves: [[-14.7, 1.03, -10], [-14.7, 1.03, -14.8], [12.4, 3.6, -14.8], [12.4, 3.6, -28.7]],
};
// where a terminal has to be moved a little so that its bridge meets the bank on this map: [east, south, turn in degrees]
const MOVE = { south_bank: [7, -4, 0] };

// the roofs the map draws where these terminals stand are left out
const SPOT = [[-461, 2310], [-76, 2603], [-441, 1971], [421, 1337], [1043, 912]];
export const prepTerminals = S => { for (const b of S.buildings) if (b.c === 'roof') { const c = [0, 1].map(i => b.p.reduce((s, q) => s + q[i], 0) / b.p.length); if (SPOT.some(p => Math.hypot(p[0] - c[0], p[1] - c[1]) < 24)) b.lm = 1; } };

let set = null; const swaps = [];
export const terminals = { list: {} };      // name -> { x, z, out, along, berth, way }
export async function loadTerminals(S) {
  try {
    set = await read('data/terminals.bin');
    for (const id in WAYS) {
      const m = set[id], k = Math.PI / 180, mv = MOVE[id] || [0, 0, 0], a = (m.bearing + mv[2]) * k, x = (m.lon - W.meta.lon0) * 111320 * Math.cos(W.meta.lat0 * k) + mv[0], z = -(m.lat - W.meta.lat0) * 110750 + mv[1], out = [Math.sin(a), -Math.cos(a)], along = [out[1], -out[0]];      // the model's +Z points to the river, +X along the pontoon
      const at = (u, v) => [x + along[0] * u + out[0] * v, z + along[1] * u + out[1] * v], [bx, bz] = at(...m.berth);
      terminals.list[m.title] = { id, x, z, yaw: Math.atan2(out[0], out[1]), out, along, at, berth: [bx, bz], way: WAYS[id].map(q => { const p = at(q[0], q[2]); return [p[0], q[1] + 0.25, p[1]]; }) };
      for (const q of S.piers || []) { const c = [0, 1].map(i => q.p.reduce((s, e) => s + e[i], 0) / q.p.length), u = (c[0] - x) * along[0] + (c[1] - z) * along[1], v = (c[0] - x) * out[0] + (c[1] - z) * out[1], bb = m.geo.boundingBox; if (u > bb.min.x - 6 && u < bb.max.x + 6 && v > bb.min.z && v < 10) q.built = true; }      // the plain pontoon of the map is not drawn as well
    }
  } catch (e) { console.warn('The ferry terminals did not load.', e); set = null; terminals.list = {}; }
}
export function buildTerminalModels(scene, waterY) {
  if (!set) return; const mat = material(0.68), ramp = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  for (const n in terminals.list) {
    const T = terminals.list[n], near = new THREE.Mesh(set[T.id].geo, mat), far = new THREE.Mesh(set[T.id + '~'].geo, mat); for (const m of [near, far]) { m.position.set(T.x, waterY, T.z); m.rotation.y = T.yaw; m.name = 'ferry terminal ' + n; m.receiveShadow = true; scene.add(m); } near.castShadow = true; far.castShadow = true; swaps.push({ near, far, x: T.x, z: T.z, at: 260 });
    for (const u of set[T.id].gates) { const p = T.at(u, -3); streetLamps.list.push({ x: p[0], y: 1.28, z: p[1], c: streetLamps.colour(p[0], p[1], 'platform'), h: 4, p: 0.9 }); }
    { const w = T.way, e = w[w.length - 1], b = w[w.length - 2], l = Math.hypot(e[0] - b[0], e[2] - b[2]), tx = (e[0] - b[0]) / l, tz = (e[2] - b[2]) / l; let L = 3, g = 0; for (; L < 24; L += 1) { g = hAt(e[0] + tx * L, e[2] + tz * L); if (e[1] - g < L / 6) break; }      // a ramp from the end of the bridge down to the footpath
      const z = [e[0] + tx * L, g + 0.12, e[2] + tz * L]; w.push(z); if (e[1] - g > 0.2) { const R = new Kit(), at = (p, o, h) => [p[0] - tz * o, p[1] + h, p[2] + tx * o], o = 1.7, E = [e[0] - tx * 0.3, e[1], e[2] - tz * 0.3]; R.quad(at(E, -o, 0), at(E, o, 0), at(z, o, 0), at(z, -o, 0), 0xb9bcb6); R.quad(at(E, -o, -0.35), at(E, o, -0.35), at(z, o, -0.35), at(z, -o, -0.35), 0x6d7478); for (const s of [-o, o]) { R.quad(at(E, s, -0.35), at(E, s, 0.12), at(z, s, 0.12), at(z, s, -0.35), 0x8b9296); for (const h of [0.55, 1.05]) R.tube([at(E, s, h), at(z, s, h)], 0.03, 4, 0x9aa3a8); for (let i = 0; i <= L; i += 2) { const p = [E[0] + (z[0] - E[0]) * i / L, E[1] + (z[1] - E[1]) * i / L, E[2] + (z[2] - E[2]) * i / L]; R.tube([at(p, s, 0), at(p, s, 1.05)], 0.03, 4, 0x9aa3a8); } } scene.add(R.mesh(ramp, 'ferry ramp ' + n)); } }
    for (const q of T.way.slice(1)) streetLamps.list.push({ x: q[0], y: q[1], z: q[2], c: streetLamps.colour(q[0], q[2], 'platform'), h: 4, p: 0.8 });
    for (let i = 0; i < 8; i++) { const p = T.at((i - 3.5) * 3.1 + (i * 37 % 10) * 0.12, -1.3 - (i * 7 % 5) * 0.6); extra.push([p[0], 1.28, p[1], T.yaw + (i % 3 - 1) * 0.7]); }
  }
}

// ---------------------------------------------------------------- the flower beds: [design, east, south, turn]
// the round bed stands in the park's own round path; the others lie beside its winding paths, facing them
export const BEDS = [['colour_wheel', -812.5, 845.5, 0], ['peacock', -763.0, 850.7, 2.36], ['barrel', -759.8, 898.2, -0.32], ['ribbon', -788.8, 859.8, -0.65], ['crescent', -788.1, 831.6, 2.67], ['tropics', -793.3, 894.2, 2.01], ['rosettes', -734.7, 883.0, -1.15], ['rosettes', -827.8, 821.1, 1.48], ['ribbon', -742.9, 898.0, -2.81], ['crescent', -758.5, 916.3, 2.46], ['tropics', -810.2, 830.7, 2.9], ['ribbon', -811.1, 870.6, 0.12], ['rosettes', -778.6, 845.3, -0.69], ['crescent', -772.6, 875.7, 2.68], ['rosettes', -777.3, 898.9, -0.55]];
const beds = []; let near = null, busy = false, bedMat = null;
export function buildBeds(scene) {
  if (!set) return; bedMat = material(0.87);
  for (const [id, x, z, yaw] of BEDS) { const g = set[id + '~']; if (!g) continue; const far = new THREE.Mesh(g.geo, bedMat); far.position.set(x, hAt(x, z) + 0.1, z); far.rotation.y = yaw; far.receiveShadow = true; far.name = 'flower bed ' + id; scene.add(far); beds.push({ id, far, near: null, x, z }); }
}
const CENTRE = [-785, 868];
async function fetchBeds(scene) {
  busy = true; try { near = await read('data/gardens.bin'); for (const b of beds) { const m = b.near = new THREE.Mesh(near[b.id].geo, bedMat); m.position.copy(b.far.position); m.rotation.copy(b.far.rotation); m.receiveShadow = m.castShadow = true; m.visible = false; m.name = b.far.name; scene.add(m); } } catch (e) { console.warn('The detailed flower beds did not load.', e); near = {}; } busy = false;
}
function dropBeds() { for (const b of beds) if (b.near) { b.near.removeFromParent(); b.near = null; b.far.visible = true; } for (const k in near) near[k].geo.dispose(); near = null; }
export function updateTerminals(scene, camera, night) {
  uLamp.value = night; const c = camera.position;
  for (const s of swaps) { const d = Math.hypot(c.x - s.x, c.y, c.z - s.z), k = d < s.at * (s.near.visible ? 1.08 : 1); s.near.visible = k; s.far.visible = !k; }
  if (!beds.length) return; const d = Math.hypot(c.x - CENTRE[0], c.y - 30, c.z - CENTRE[1]);
  if (!near && !busy && d < 420) fetchBeds(scene); else if (near && !busy && d > 900) dropBeds();
  for (const b of beds) if (b.near) { const e = Math.hypot(c.x - b.x, c.y - b.far.position.y, c.z - b.z), k = e < (b.near.visible ? 56 : 50); b.near.visible = k; b.far.visible = !k; }
}
