// Scarborough Boat Harbour with its boats, modelled for this game by Astra (packed by tools/make_harbour.py).
// The ground, roads, cars and water are the game's own. The model is fetched when the view comes within about 2.6 km and let go again when it leaves.
import * as THREE from 'three';
import { hAt, W } from './world.js';
import { material } from './terminals.js';
import { streetLamps } from './extras.js';
import { inPoly } from './tipkit.js';
import { AT, YARD, PAVE, WET, FEET, FOLK, LAMPS } from './harbourmap.js';

const SEA = 0.25, LAND = 2.1, UP = LAND - 2.05, NEAR = 2600, FAR = 4000, DETAIL = 330;      // the model's hard ground is at 2.05
export const has = S => S.lines?.some(l => (l.id || l) === 'redcliffe');
export const inHarbour = (x, z) => x > 7555 && x < 8225 && z > -29245 && z < -28700;      // the piers and boats of the map are not drawn here
const box = p => [Math.min(...p.map(q => q[0])), Math.max(...p.map(q => q[0])), Math.min(...p.map(q => q[1])), Math.max(...p.map(q => q[1]))];
const edge = (p, x, z) => { let d = 1e9; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[j], b = p[i], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)); } return d; };
// before the ground is drawn: level yards and building plots, concrete on the yards, and no map buildings where the model has its own
export function prepHarbour(S) {
  if (!has(S)) return; const g = W.more.find(q => (q.id || q.meta.id) === 'redcliffe') || W.more.find(q => AT[0] > q.meta.xmin && AT[0] < q.meta.xmax && AT[1] > q.meta.zmin && AT[1] < q.meta.zmax && q.H.length > 1e6); S.bare ||= [];
  for (const p of [...YARD, ...PAVE]) S.areas.push({ k: 'yard', n: '', p, rim: 0.4 }); S.bare.push(...YARD, ...FEET);
  for (const b of S.buildings) { const q = b.p[0]; if (Math.abs(q[0] - AT[0]) > 480 || Math.abs(q[1] - AT[1]) > 420) continue; const x = b.p.reduce((s, p) => s + p[0], 0) / b.p.length, z = b.p.reduce((s, p) => s + p[1], 0) / b.p.length; if (FEET.some(p => inPoly(p, x, z) || p.some(e => inPoly(b.p, e[0], e[1]))) || YARD.some(p => inPoly(p, x, z))) b.lm = 1; else if (!b.c && x < AT[0] + 250 && (Math.max(...b.p.map(q => q[0])) - Math.min(...b.p.map(q => q[0]))) < 11) { b.c = 'shelter'; } }
  if (!g) return; const m = g.meta, flat = (p, r) => { const [x0, x1, z0, z1] = box(p); for (let j = Math.ceil((z0 - r - m.zmin) / m.cell); j <= (z1 + r - m.zmin) / m.cell; j++) for (let i = Math.ceil((x0 - r - m.xmin) / m.cell); i <= (x1 + r - m.xmin) / m.cell; i++) { const x = m.xmin + i * m.cell, z = m.zmin + j * m.cell, o = j * m.nx + i; if (inPoly(p, x, z) || g.H[o] > 0.5 && edge(p, x, z) < r) g.H[o] = LAND; } };
  for (const p of YARD) flat(p, 2); for (const p of FEET) { const c = p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length], [0, 0]); if (hAt(...c) > 0.8) flat(p, 4); } for (const [i, j] of WET) g.H[j * m.nx + i] = -1;
}
export const harbourFolk = () => FOLK.map(([x, z, y, yaw]) => [x, y < 1.7 ? y + SEA : y + UP, z, yaw]);
let mat = null, floor = null, root = null, busy = false, parts = [];
export const harbour = { get loaded() { return !!root; } };
export function buildHarbour(S) { if (!has(S)) return; harbour.on = true; for (const [x, z, yaw] of LAMPS) streetLamps.list.push({ x: x + Math.sin(yaw), y: Math.max(LAND, hAt(x, z)), z: z + Math.cos(yaw), c: streetLamps.colour(x, z, 'platform'), h: 6, p: 1 }); }
async function load(scene) {
  busy = true; try {
    const b = await (await fetch('data/harbour.bin?v=' + (window.BTEL_V || ''))).arrayBuffer(), n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let o = 4 + n;
    const I = new Uint32Array(b, o, H.ni); o += H.ni * 4; const Q = new Float32Array(b, o, H.nq * 10); o += H.nq * 40; const C = new Uint8Array(b, o, H.nv * 4); o += H.nv * 4; const P = new Int16Array(b, o, H.nv * 3), R = new THREE.Group(), L = [];
    mat ||= material(0.75); floor ||= new THREE.MeshStandardMaterial({ color: 0x9a978e, flatShading: true, side: THREE.DoubleSide, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 8 });
    const m4 = new THREE.Matrix4(), t = new THREE.Vector3(), q4 = new THREE.Quaternion(), s = new THREE.Vector3();
    for (const m of H.models) {
      const [v0, nv] = m.v, [i0, ni] = m.i, pos = new Float32Array(nv * 3), far = m.name.endsWith('~'), id = m.name.replace('~', ''), land = !/pontoon|finger|warps|power|buoy|pile|starboard|port$|granite/.test(id); for (let i = 0; i < nv * 3; i++) pos[i] = P[v0 * 3 + i] * m.u;
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(C.slice(v0 * 4, (v0 + nv) * 4), 4, true)); geo.setIndex(new THREE.BufferAttribute(nv < 65536 ? Uint16Array.from(I.subarray(i0, i0 + ni)) : I.slice(i0, i0 + ni), 1));
      let me; const mt = id === 'yard' ? floor : mat;
      if (m.q) { const [a, k] = m.q; me = new THREE.InstancedMesh(geo, mt, k); for (let i = 0; i < k; i++) { const e = (a + i) * 10, x = Q[e] * AT[2], z = Q[e + 2] * AT[3], y = Q[e + 1]; t.set(x, /^palm/.test(id) ? hAt(AT[0] + x, AT[1] + z) - 0.1 : land && y > 1.5 ? y + UP : y + SEA, z); me.setMatrixAt(i, m4.compose(t, q4.set(Q[e + 3], Q[e + 4], Q[e + 5], Q[e + 6]), s.set(Q[e + 7], Q[e + 8], Q[e + 9]))); } me.computeBoundingSphere(); }
      else { me = new THREE.Mesh(geo, mt); me.position.y = land ? UP : SEA; me.scale.set(AT[2], 1, AT[3]); }
      me.name = 'harbour ' + m.name; me.receiveShadow = true; me.castShadow = !m.s && !far && id !== 'yard'; me.visible = id === 'yard' || far; R.add(me); L.push({ me, far, id });
    }
    R.position.set(AT[0], 0, AT[1]); R.name = 'scarborough harbour'; scene.add(R); R.updateMatrixWorld(true); R.traverse(q => { q.matrixAutoUpdate = false; }); root = R; parts = L; harbour.detail = false;
  } catch (e) { console.warn('Scarborough harbour did not load.', e); harbour.on = false; } busy = false;
}
export function updateHarbour(scene, camera) {
  if (!harbour.on || busy) return; const c = camera.position, d = Math.hypot(Math.max(0, Math.abs(c.x - AT[0]) - 240), c.y, Math.max(0, Math.abs(c.z - AT[1] - 20) - 180));
  if (!root) { if (d < NEAR) load(scene); return; }
  if (d > FAR) { root.removeFromParent(); for (const p of parts) { p.me.geometry.dispose(); p.me.dispose?.(); } root = null; parts = []; return; }
  const k = d < DETAIL * (harbour.detail ? 1.12 : 1); if (k !== harbour.detail) { harbour.detail = k; for (const p of parts) if (p.id !== 'yard') p.me.visible = p.far !== k; }
}
