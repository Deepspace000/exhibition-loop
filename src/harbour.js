// Scarborough Boat Harbour with its boats, modelled for this game by Astra (packed by tools/make_harbour.py).
// The ground, roads, cars and water are the game's own. The model is fetched when the view comes within about 2.6 km and let go again when it leaves.
import * as THREE from 'three';
import { hAt, W } from './world.js';
import { material } from './terminals.js';
import { streetLamps } from './extras.js';
import { inPoly } from './tipkit.js';
import { markHull, boatMaterial, hullOf, painted } from './boatkit.js';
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
// ---- boats under way. They leave by the north side of the channel, turn outside, come back on the south side and turn again in the open water of the basin. Metres from the middle of the model.
const INSIDE = [[-250, 0], [-160, -38], [-60, -80], [-10, -78], [14, -92], [8, -118], [-22, -126], [-60, -112], [-160, -70], [-250, -32], [-336, -8]], BAY = {
  near: [[-480, -8], [-620, 25], [-700, 120], [-640, 215], [-520, 205], [-450, 120], [-400, 58], [-336, 24]], far: [[-480, -14], [-800, -70], [-1100, -10], [-1260, 230], [-1120, 470], [-820, 430], [-570, 250], [-440, 100], [-396, 52], [-336, 24]] };
const UNDERWAY = [['sailing', 'far', 2.7, 0], ['sport', 'near', 6.5, 0.3], ['trawler_indigo', 'far', 3.6, 0.36], ['moored_yachtBlue', 'far', 2.5, 0.7], ['tinny', 'near', 5, 0.72], ['motor_yacht', 'far', 4.6, 0.16], ['sports_cruiser', 'near', 5.6, 0.55], ['moored_yacht', 'far', 2.6, 0.52], ['catamaran', 'far', 3.4, 0.86], ['fish', 'near', 5.4, 0.05]];
const AFLOAT = /^(tinny|canopy|fish|sport|motor_yacht|moored|sports_cruiser|houseboat|catamaran|trawler)/; let fleet = [], rocking = [], wakes = null; const M4 = new THREE.Matrix4(), EU = new THREE.Euler(), QU = new THREE.Quaternion(), VE = new THREE.Vector3(), VS = new THREE.Vector3(), T4 = new THREE.Matrix4();
function wakeMesh(n) { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d'), d = g.createImageData(64, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 64; x++) { const v = y / 255, u = Math.abs(x / 31.5 - 1), w = 0.18 + v * 0.75, e = Math.exp(-(((u - w) / 0.09) ** 2)), m = u < w * 0.5 ? 0.35 : 0, i = (y * 64 + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = 255 * Math.max(0, 1 - v) * Math.max(e * 0.8, m * (0.5 + 0.5 * Math.sin(x * 2.1 + y * 0.7))) * Math.min(1, v * 12); } g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.flipY = false; const p = new THREE.PlaneGeometry(1, 1); p.rotateX(-Math.PI / 2); const uv = p.attributes.uv, po = p.attributes.position; for (let i = 0; i < 4; i++) uv.setXY(i, po.getX(i) + 0.5, 0.5 - po.getZ(i)); const m = new THREE.InstancedMesh(p, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.55 }), n); m.frustumCulled = false; m.renderOrder = 3; return m; }
function launch(R, L) {
  fleet = []; rocking = []; const loops = {}; for (const k in BAY) loops[k] = new THREE.CatmullRomCurve3([...INSIDE, ...BAY[k]].map(p => new THREE.Vector3(p[0], 0, p[1])), true, 'centripetal');
  for (const [id, way, v, at] of UNDERWAY) { const p = L.find(q => q.id === id && !q.far); if (!p) continue; const c = loops[way], N = 700, P = c.getSpacedPoints(N), len = c.getLength() / N, T = [0]; for (let i = 1; i <= N; i++) { const x = P[i].x; T.push(T[i - 1] + len / (x > -345 ? Math.min(v, 2.4) : x > -440 ? Math.min(v, 3.2) : v)); }
    p.me.geometry.computeBoundingBox(); const b = p.me.geometry.boundingBox, me = new THREE.Mesh(painted(p.me.geometry, at * 31 + v), mat); me.name = 'under way ' + id; me.castShadow = me.receiveShadow = true; R.add(me); fleet.push({ me, P, T, v, at: at * T[N], len: b.max.z - b.min.z, beam: b.max.x - b.min.x, stern: b.min.z, sail: id === 'sailing', hd: null }); }
  if (wakes) { wakes.geometry.dispose(); wakes.dispose(); } wakes = wakeMesh(fleet.length); R.add(wakes); for (const p of L) if (!p.far && p.me.isInstancedMesh && AFLOAT.test(p.id)) { const a = Float32Array.from(p.me.instanceMatrix.array), on = []; for (let i = 0; i < p.me.count; i++) if (a[i * 16 + 13] < 1.5) on.push(i); rocking.push({ me: p.me, a, on }); }
}
let clock = 0;
function sail(dt, near, night) {
  clock += Math.min(dt, 0.1); const t = clock; fleet.forEach((f, i) => {
    const on = !night || i % 3 === 0; f.me.visible = on; const T = f.T, E = T.at(-1), s = (t + f.at) % E; let a = 0, b = T.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (T[m] <= s) a = m; else b = m; } const k = (s - T[a]) / (T[b] - T[a]), p = f.P[a], q = f.P[b], w = f.P[Math.min(f.P.length - 1, b + 2)], v = (T[b] - T[a]) > 0 ? Math.hypot(q.x - p.x, q.z - p.z) / (T[b] - T[a]) : 0;
    const x = p.x + (q.x - p.x) * k, z = p.z + (q.z - p.z) * k, hd = Math.atan2(w.x - p.x, w.z - p.z); f.hd ??= hd; let e = hd - f.hd; e = Math.atan2(Math.sin(e), Math.cos(e)); f.hd += e * Math.min(1, dt * 1.5); const lift = Math.max(0, v - 4) * 0.012;
    f.me.position.set(x, SEA + Math.sin(t * 1.1 + i * 2) * 0.05, z); f.me.rotation.set(-lift + Math.sin(t * 0.9 + i) * 0.015, f.hd, (f.sail ? 0.1 : 0) + Math.sin(t * 0.8 + i * 3) * 0.025 - e * 0.25, 'YXZ'); f.me.updateMatrix(); f.me.updateMatrixWorld(true);
    const l = on ? Math.min(34, v * 5.5) : 0.001, d = f.stern * 0.6 - l / 2; M4.compose(VE.set(x + Math.sin(f.hd) * d, SEA + 0.07, z + Math.cos(f.hd) * d), QU.setFromEuler(EU.set(0, f.hd + Math.PI, 0)), VS.set(f.beam * 1.2 + l * 0.22, 1, l)); wakes.setMatrixAt(i, M4); }); wakes.instanceMatrix.needsUpdate = true;
  if (near) rocking.forEach((r, j) => { for (const i of r.on) { const h = i * 1.7 + j * 2.3; M4.fromArray(r.a, i * 16).multiply(T4.makeRotationFromEuler(EU.set(Math.sin(t * 0.7 + h) * 0.008, 0, Math.sin(t * 0.95 + h * 1.3) * 0.022))); M4.elements[13] += Math.sin(t * 0.8 + h) * 0.035; r.me.setMatrixAt(i, M4); } r.me.instanceMatrix.needsUpdate = true; });
}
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
      if (AFLOAT.test(id)) markHull(geo);
      if (m.q) { const [a, k] = m.q, boat = AFLOAT.test(id); me = new THREE.InstancedMesh(geo, boat ? boatMaterial() : mt, k); if (boat) for (let i = 0; i < k; i++) me.setColorAt(i, hullOf(Q[(a + i) * 10] * 3.1 + Q[(a + i) * 10 + 2])); for (let i = 0; i < k; i++) { const e = (a + i) * 10, x = Q[e] * AT[2], z = Q[e + 2] * AT[3], y = Q[e + 1]; t.set(x, /^palm/.test(id) ? hAt(AT[0] + x, AT[1] + z) - 0.1 : land && y > 1.5 ? y + UP : y + SEA, z); me.setMatrixAt(i, m4.compose(t, q4.set(Q[e + 3], Q[e + 4], Q[e + 5], Q[e + 6]), s.set(Q[e + 7], Q[e + 8], Q[e + 9]))); } me.computeBoundingSphere(); }
      else { me = new THREE.Mesh(geo, mt); me.position.y = land ? UP : SEA; me.scale.set(AT[2], 1, AT[3]); }
      me.name = 'harbour ' + m.name; me.receiveShadow = true; me.castShadow = !m.s && !far && id !== 'yard'; me.visible = id === 'yard' || far; if (id === 'sailing') { me.visible = false; if (!far) L.push({ me, far: false, id, off: true }); continue; } R.add(me); L.push({ me, far, id });
    }
    launch(R, L); R.position.set(AT[0], 0, AT[1]); R.name = 'scarborough harbour'; scene.add(R); R.updateMatrixWorld(true); R.traverse(q => { q.matrixAutoUpdate = false; }); root = R; parts = L; harbour.detail = false;
  } catch (e) { console.warn('Scarborough harbour did not load.', e); harbour.on = false; } busy = false;
}
export function updateHarbour(scene, camera, dt = 0.016, night = 0) {
  if (!harbour.on || busy) return; const c = camera.position, d = Math.hypot(Math.max(0, Math.abs(c.x - AT[0]) - 240), c.y, Math.max(0, Math.abs(c.z - AT[1] - 20) - 180));
  if (!root) { if (d < NEAR) load(scene); return; }
  if (d > FAR) { root.removeFromParent(); for (const p of parts) { p.me.geometry.dispose(); p.me.dispose?.(); } root = null; parts = []; for (const f of fleet) f.me.geometry.dispose(); fleet = []; rocking = []; return; }
  const k = d < DETAIL * (harbour.detail ? 1.12 : 1); sail(dt, k, night > 0.5); if (k !== harbour.detail) { harbour.detail = k; for (const p of parts) if (p.id !== 'yard' && !p.off) p.me.visible = p.far !== k; }
}
