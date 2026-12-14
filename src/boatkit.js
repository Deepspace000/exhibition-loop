// Astra's boats for every marina, jetty and mooring outside Scarborough harbour, and the colours of all the hulls.
import * as THREE from 'three';
import { material } from './terminals.js';
export const HULLS = [0xf4f2ea, 0xeeeade, 0xf7f7f4, 0x1f3f6e, 0x16294a, 0x2f6fa8, 0x7fb4cf, 0x1f6a66, 0x2f7d5a, 0x24503a, 0xa83228, 0x7a2430, 0xd8732c, 0xe2b63a, 0xe8d9a6, 0x3a3f44, 0x8a9299, 0xb9cfd6, 0x5a3f6e, 0x9a5a34];
const isHull = (r, g, b) => Math.abs(r - 195) + Math.abs(g - 191) + Math.abs(b - 179) < 6 || Math.abs(r - 168) + Math.abs(g - 125) + Math.abs(b - 73) < 6 || Math.abs(r - 3) + Math.abs(g - 13) + Math.abs(b - 35) < 5 || Math.abs(r - 202) + Math.abs(g - 202) + Math.abs(b - 202) < 4 || r > 5 && r < 14 && g > 50 && g < 64 && b > 44 && b < 62;
// marks the painted sides of a boat, so that each one can have its own colour
export const markHull = g => { const c = g.attributes.color.array, n = c.length / 4, h = new Float32Array(n); for (let i = 0; i < n; i++) if (isHull(c[i * 4], c[i * 4 + 1], c[i * 4 + 2])) h[i] = 1; g.setAttribute('hull', new THREE.BufferAttribute(h, 1)); return g; };
let mat = null; export const boatMaterial = () => {
  if (mat) return mat; mat = material(0.6); const was = mat.onBeforeCompile; mat.onBeforeCompile = (s, r) => { was.call(mat, s, r); s.vertexShader = 'attribute float hull;\n' + s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\n vColor.rgb = mix(color.rgb, instanceColor.rgb, hull);\n#endif'); }; mat.customProgramCacheKey = () => 'boat'; return mat;
};
const col = new THREE.Color(); export const hullOf = u => col.setHex(HULLS[Math.floor((Math.sin(u * 127.1) * 43758.5 % 1 + 1) % 1 * HULLS.length)]);
// one boat by itself in another colour
export const painted = (g, u) => { const q = g.clone(), c = q.attributes.color.array, h = q.attributes.hull?.array; if (!h) return q; hullOf(u); for (let i = 0; i < h.length; i++) if (h[i]) { c[i * 4] = col.r * 255; c[i * 4 + 1] = col.g * 255; c[i * 4 + 2] = col.b * 255; } return q; };
const geos = new Map(); let wait = null;
export const loadBoats = () => wait ||= (async () => {
  const b = await (await fetch('data/boats.bin?v=' + (window.BTEL_V || ''))).arrayBuffer(), n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let o = 4 + n; const I = new Uint32Array(b, o, H.ni); o += H.ni * 4; const C = new Uint8Array(b, o, H.nv * 4); o += H.nv * 4; const P = new Int16Array(b, o, H.nv * 3);
  for (const m of H.models) { const [v, nv] = m.v, [i, ni] = m.i, p = new Float32Array(nv * 3); for (let k = 0; k < nv * 3; k++) p[k] = P[v * 3 + k] * m.u; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(C.slice(v * 4, (v + nv) * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(Uint16Array.from(I.subarray(i, i + ni)), 1)); geos.set(m.name, markHull(g)); }
  return geos;
})();
const LEN = { moored_yacht: 11.8, sailing: 11.8, motor_yacht: 16.2, sports_cruiser: 15.4, sport: 6, fish: 7, canopy: 4.6, tinny: 4.6, catamaran: 10.9, houseboat: 13.6, trawler_jade: 18, trawler_ochre: 18, trawler_indigo: 18 }, CELL = 400;
// list: [x, y, z, yaw, length, kind]. Detailed boats close by, simple ones further off, nothing from far away.
export function moorings(scene, list) {
  const cells = new Map(); let state = 0; list.forEach((q, i) => {
    const u = (Math.sin(q[0] * 12.9 + q[2] * 78.2) * 43758.5 % 1 + 1) % 1, l = q[4], id = q[5] === 'trawler' ? ['trawler_jade', 'trawler_ochre', 'trawler_indigo'][i % 3] : q[5] === 'yacht' ? (l > 10.5 && u > 0.93 ? 'catamaran' : 'moored_yacht') : l < 7.5 ? (u < 0.4 ? 'sport' : u < 0.8 ? 'fish' : 'canopy') : l < 9.5 ? (u < 0.5 ? 'fish' : 'sport') : u < 0.45 ? 'sports_cruiser' : u < 0.9 ? 'motor_yacht' : 'houseboat', s = Math.min(1.2, Math.max(0.72, l / LEN[id]));
    const k = Math.floor(q[0] / CELL) + ',' + Math.floor(q[2] / CELL); let c = cells.get(k); if (!c) cells.set(k, c = { x: (Math.floor(q[0] / CELL) + 0.5) * CELL, z: (Math.floor(q[2] / CELL) + 0.5) * CELL, by: new Map(), near: [], far: [] }); let a = c.by.get(id); if (!a) c.by.set(id, a = []); a.push([q[0], q[1], q[2], q[3], s, i + u]);
  });
  const root = new THREE.Group(); root.name = 'moored boats'; scene.add(root); const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), Z = new THREE.Vector3();
  const make = () => { for (const c of cells.values()) for (const [id, L] of c.by) for (const far of [0, 1]) { const g = geos.get(id + (far ? '~' : '')); if (!g) continue; const m = new THREE.InstancedMesh(g, boatMaterial(), L.length); L.forEach((q, i) => { m.setMatrixAt(i, M.compose(V.set(q[0], q[1], q[2]), Q.setFromAxisAngle(Y, q[3]), Z.setScalar(q[4]))); m.setColorAt(i, hullOf(q[5])); }); m.castShadow = !far; m.receiveShadow = true; m.visible = false; m.name = 'moored ' + id; m.computeBoundingSphere(); root.add(m); (far ? c.far : c.near).push(m); } state = 2; };
  return { root, cells, update(camera) {
    const p = camera.position; let best = 1e9; for (const c of cells.values()) { c.d = Math.hypot(Math.max(0, Math.abs(p.x - c.x) - CELL / 2), p.y, Math.max(0, Math.abs(p.z - c.z) - CELL / 2)); best = Math.min(best, c.d); }
    if (!state) { if (best < 4500) { state = 1; loadBoats().then(make).catch(e => console.warn('The boats did not load.', e)); } return; } if (state < 2) return;
    for (const c of cells.values()) { const n = c.d < 260, f = !n && c.d < 4200; if (c.n !== n || c.f !== f) { c.n = n; c.f = f; for (const m of c.near) m.visible = n; for (const m of c.far) m.visible = f; } }
  } };
}
