// Petrol stations in the built suburbs: a canopy on columns over pump islands, pumps, bollards, a price sign by the road, an air and water point, and a small shop where no building stands there.
// Where they are comes from OpenStreetMap (src/fueldata.js). Where the map has the canopy as a roof-only building, the canopy is built here in its place, on its outline.
import * as THREE from 'three';
import { FUEL } from './fueldata.js';
import { hAt } from './world.js';

const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
// every station as { x, z, yaw (of the long side), L, W, side (which side of the long axis the street is on), rd (metres to the street), mapped, shop }
export const STATIONS = FUEL.map(([x, z, yaw, L, W, side, rd, f]) => ({ x, z, yaw, L, W, side, rd, mapped: !!(f & 1), shop: !!(f & 2), k: hash(x, z), c: Math.cos(yaw), s: Math.sin(yaw) }));
const within = (q, x, z, pad) => { const dx = x - q.x, dz = z - q.z; return Math.abs(dx * q.c + dz * q.s) < q.L / 2 + pad && Math.abs(-dx * q.s + dz * q.c) < q.W / 2 + pad; };
const G = new Map(), CELL = 200; for (const q of STATIONS) { const k = Math.floor(q.x / CELL) + ',' + Math.floor(q.z / CELL); let l = G.get(k); if (!l) G.set(k, l = []); l.push(q); }
const nearSt = (x, z) => { const o = [], i0 = Math.floor(x / CELL), j0 = Math.floor(z / CELL); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = G.get((i0 + i) + ',' + (j0 + j)); if (l) o.push(...l); } return o; };
// Before the houses are drawn: a roof-only building where a station's canopy stands is not drawn as a block (the canopy is built here), and no tree stands on the forecourt.
export function prepFuel(S) {
  for (const b of S.buildings) { if (b.c !== 'roof' || b.lm || !b.p?.length) continue; let x = 0, z = 0; for (const p of b.p) { x += p[0]; z += p[1]; } x /= b.p.length; z /= b.p.length; if (nearSt(x, z).some(q => q.mapped && within(q, x, z, 1.5))) b.lm = 1; }
  if (S.trees?.length) S.trees = S.trees.filter(t => !nearSt(t[0], t[1]).some(q => within(q, t[0], t[1], 3)));
  S.fuel = STATIONS;
}
// In a suburb pack (packs.js) the houses are worked out beforehand: the triangles of the roof-only block where a canopy stands are left out. pos: the corners (x, y, z), idx: the triangles. Gives the triangles to keep.
export function fuelCut(box, pos, idx) {
  const L = STATIONS.filter(q => q.mapped && q.x > box.x0 - 60 && q.x < box.x1 + 60 && q.z > box.z0 - 60 && q.z < box.z1 + 60); if (!L.length) return idx;
  const n = pos.length / 3, hit = new Uint8Array(n); let any = false; for (let i = 0; i < n; i++) { const x = pos[i * 3], z = pos[i * 3 + 2]; for (const q of L) if (within(q, x, z, 0.9)) { hit[i] = 1; any = true; break; } } if (!any) return idx;
  const out = new idx.constructor(idx.length); let k = 0; for (let i = 0; i < idx.length; i += 3) { const a = idx[i], b = idx[i + 1], c = idx[i + 2]; if (hit[a] && hit[b] && hit[c]) continue; out[k++] = a; out[k++] = b; out[k++] = c; } return k === idx.length ? idx : out.subarray(0, k);
}

// ---- the model
const SCHEMES = [[0xd23b2e, 0xf2f0ea], [0x1f6fb5, 0xf2f0ea], [0x2f9a55, 0xf4f2e8], [0xe08a1c, 0xf2f0ea], [0x2a3f8f, 0xf6d23a], [0x7a2f8f, 0xf2f0ea], [0xc7242c, 0xf6d23a], [0x1c8c8a, 0xf2f0ea]];
class Buf {
  constructor() { this.p = []; this.n = []; this.c = []; this.col = new THREE.Color(); }
  quad(a, b, c, d, hex, k = 1) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; this.col.set(hex).multiplyScalar(k); for (const q of [a, b, c, a, c, d]) { this.p.push(...q); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.c.push(this.col.r, this.col.g, this.col.b); } }
  // a box in the station's own frame: middle of its foot (u along, v across), size, colour; turn about its own middle
  box(T, u, y, v, su, sy, sv, hex, turn = 0, sides = 63) { const c = Math.cos(turn), s = Math.sin(turn), P = (a, h, b) => T(u + a * c - b * s, y + h, v + a * s + b * c), x0 = -su / 2, x1 = su / 2, z0 = -sv / 2, z1 = sv / 2;
    const A = P(x0, 0, z0), B = P(x1, 0, z0), C2 = P(x1, 0, z1), D = P(x0, 0, z1), E = P(x0, sy, z0), F = P(x1, sy, z0), G = P(x1, sy, z1), H = P(x0, sy, z1);
    if (sides & 1) this.quad(E, H, G, F, hex); if (sides & 2) this.quad(A, B, C2, D, hex, 0.75); if (sides & 4) this.quad(A, E, F, B, hex, 0.9); if (sides & 8) this.quad(D, C2, G, H, hex, 0.9); if (sides & 16) this.quad(A, D, H, E, hex, 0.82); if (sides & 32) this.quad(B, F, G, C2, hex, 0.82); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeBoundingSphere(); return g; }
}
function station(q, solid, lamp) {
  const cs = q.c, sn = q.s, y0 = hAt(q.x, q.z) + 0.06, T = (u, y, v) => [q.x + u * cs - v * sn, y0 + y, q.z + u * sn + v * cs], [tint, pale] = SCHEMES[Math.floor(q.k * SCHEMES.length) % SCHEMES.length], L = q.L, W = q.W, H = 4.9, side = q.side;
  // the forecourt: a slab that reaches down into the ground where it falls away
  solid.box(T, 0, -1.6, 0, L + 5, 1.6, W + 5, 0x8f8f8a, 0, 61);
  // the canopy: a flat roof with a deep edge, a band in the station's colour, lights underneath
  solid.box(T, 0, H, 0, L, 0.95, W, pale); solid.box(T, 0, H + 0.2, W / 2 + 0.03, L + 0.06, 0.4, 0.06, tint); solid.box(T, 0, H + 0.2, -W / 2 - 0.03, L + 0.06, 0.4, 0.06, tint); solid.box(T, L / 2 + 0.03, H + 0.2, 0, 0.06, 0.4, W + 0.06, tint); solid.box(T, -L / 2 - 0.03, H + 0.2, 0, 0.06, 0.4, W + 0.06, tint);
  // the pump islands, in one row or two
  const rows = W >= 12.5 ? 2 : 1, n = Math.max(1, Math.round(L / 10.5)), gap = L / n;
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
    const u = -L / 2 + gap * (i + 0.5), v = rows === 1 ? 0 : (r - 0.5) * W * 0.5;
    solid.box(T, u, 0, v, 5.2, 0.16, 1.15, 0xc9c7bf);      // the kerbed island
    solid.box(T, u, 0.16, v, 0.34, H - 0.16, 0.34, pale); solid.box(T, u, 0.16, v, 0.5, 1.1, 0.5, tint);      // the column, with a guard in the station's colour
    for (const e of [-1.45, 1.45]) { solid.box(T, u + e, 0.16, v, 0.95, 1.55, 0.5, 0x2b2e33); solid.box(T, u + e, 1.71, v, 1.0, 0.32, 0.56, tint); for (const f of [-1, 1]) { lamp.box(T, u + e, 1.02, v + f * 0.262, 0.6, 0.42, 0.02, 0xdfe9f2); solid.box(T, u + e + 0.36, 0.5, v + f * 0.3, 0.07, 0.75, 0.07, 0x15171a); } }      // two pumps: dark body, coloured top, a screen and a nozzle on each face
    for (const e of [-2.75, 2.75]) solid.box(T, u + e, 0, v, 0.14, 0.95, 0.14, 0xe6c21a);      // bollards
    solid.box(T, u, 0.16, v + 0.0, 0.42, 0.85, 0.42, 0x3a4a3c, 0.78);      // a bin and paper towels by the column
    for (const f of [-1, 1]) lamp.box(T, u, H - 0.03, v + f * Math.min(2.2, W * 0.24), 2.6, 0.03, 0.55, 0xfff6e0, 0, 2);      // lights under the roof
  }
  // the price sign by the street: a tall slab, the colour on top, four rows of prices
  { const u = L / 2 + 2.2, v = side * (W / 2 + Math.max(1.2, Math.min(q.rd - 1.2, 4.5))), turn = Math.PI / 2; solid.box(T, u, 0, v, 1.7, 6.6, 0.36, 0xe9e7e0, turn); solid.box(T, u, 5.2, v, 1.76, 1.4, 0.42, tint, turn);
    for (let k = 0; k < 4; k++) { solid.box(T, u, 0.9 + k * 1.02, v, 1.5, 0.82, 0.4, 0x16181c, turn); for (const f of [-1, 1]) for (let d = 0; d < 4; d++) lamp.box(T, u + f * 0.205, 1.08 + k * 1.02, v - 0.5 + d * 0.3 + (d === 3 ? 0.06 : 0), 0.01, 0.46 * (d === 3 ? 0.6 : 1), 0.2, k === 3 ? 0x8fe0ff : 0xfff1c9, 0, 48); } }
  // air and water: a post with a reel, and a tap, at the far end
  { const u = -L / 2 - 1.6, v = -side * (W / 2 - 1); solid.box(T, u, 0, v, 0.45, 1.45, 0.35, 0x2f6fb0); solid.box(T, u, 1.45, v, 0.5, 0.12, 0.4, 0xd9d9d4); solid.box(T, u, 0, v + 0.9, 0.12, 0.9, 0.12, 0x9a9a96); }
  // a shop behind, away from the street: glass front under an awning in the station's colour
  if (q.shop) { const v = -side * (W / 2 + 7.5), f = side; solid.box(T, 0, 0, v, 13, 3.5, 7, 0xe4e1d8); solid.box(T, 0, 3.5, v, 13.4, 0.3, 7.4, 0x8d9094); solid.box(T, 0, 2.75, v + f * 3.9, 13.2, 0.5, 1.0, tint); solid.box(T, 0, 0.45, v + f * 3.52, 10.5, 2.2, 0.06, 0x243340); lamp.box(T, 0, 2.3, v + f * 3.56, 10.2, 0.3, 0.02, 0xfff3d6); solid.box(T, 5.0, 0, v + f * 4.2, 1.9, 1.2, 0.8, 0xf2f2ee); solid.box(T, 5.0, 1.2, v + f * 4.2, 1.9, 0.5, 0.8, 0x2f7fd0); }
  return y0;
}

export function buildFuel(APP) {
  const L = APP.S?.fuel || APP.world?.S?.fuel || APP.scene.userData.S?.fuel || []; const root = new THREE.Group(); root.name = 'petrol stations'; APP.scene.add(root); const K = APP.fuel = { root, count: 0, list: L };
  if (!L.length) return K;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05, side: THREE.DoubleSide }), glow = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.25, side: THREE.DoubleSide });
  glow.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= diffuseColor.rgb;'); };      // each light glows in its own colour
  // one mesh for the stations of each square of 1.5 km, built when the view first comes near and shown from near only
  const SQ = 1500, by = new Map(); for (const q of L) { const k = Math.floor(q.x / SQ) + ',' + Math.floor(q.z / SQ); let g = by.get(k); if (!g) by.set(k, g = { x: (Math.floor(q.x / SQ) + 0.5) * SQ, z: (Math.floor(q.z / SQ) + 0.5) * SQ, l: [], o: null }); g.l.push(q); }
  const make = g => { const a = new Buf(), b = new Buf(); for (const q of g.l) { station(q, a, b); K.count++; } const A = new THREE.Mesh(a.geo(), mat), B = new THREE.Mesh(b.geo(), glow); A.castShadow = A.receiveShadow = true; g.o = new THREE.Group(); g.o.add(A, B); g.o.traverse(o => { o.matrixAutoUpdate = false; }); root.add(g.o); };
  let wait = 0; APP.hooks.tick.push(() => { if (wait-- > 0) return; wait = 20; const p = APP.camera.position; glow.emissiveIntensity = 0.25 + 2.4 * (APP.env?.night || 0); let made = false;
    for (const g of by.values()) { const d = Math.hypot(g.x - p.x, g.z - p.z), near = d - SQ * 0.71 < 4200 && p.y < 4500;      /* as far as the houses of the suburbs (packs.js) */ if (near && !g.o && !made) { make(g); made = true; } if (g.o) g.o.visible = near; } });
  return K;
}
