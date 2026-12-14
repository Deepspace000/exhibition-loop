// The centre of Redcliffe: the shops of Redcliffe Parade and Sutton Street, the arcades, the gate of the jetty and the civic buildings, modelled for this game by Astra (packed by tools/make_cbd.py).
// The ground, roads, trees, cars and people are the game's own. The model is fetched when the view comes within about 2 km and let go again when it leaves.
import * as THREE from 'three';
import { hAt, grounds } from './world.js';
import { material } from './terminals.js';
import { inPoly } from './tipkit.js';
import { AT, ANCHOR, UNITS, GONE, REST, BLUE, PLOTS, PAVE, GATE } from './cbdmap.js';

const FLOOR = 2.17, NEAR = 2000, FAR = 3200, DETAIL = 300;      // the shops of the model stand at 2.17
const has = S => S.lines?.some(l => (l.id || l) === 'redcliffe');
const corners = u => { const s = Math.sin(u[3]), c = Math.cos(u[3]), w = u[4] / 2; return [[w, 0], [-w, 0], [-w, u[5]], [w, u[5]]].map(([a, b]) => [u[1] + c * a - s * b, u[2] - s * a - c * b]); };
let Y = null;
// before the ground is drawn: the buildings of the map give way, the plots are level, the footpaths are paved
export function prepCBD(S) {
  if (!has(S)) return; S.bare ||= [];
  for (const b of S.buildings) { if (Math.abs(b.p[0][0] - AT[0]) < 600 && Math.abs(b.p[0][1] - AT[1]) < 620 && GONE.some(q => Math.abs(q[0] - b.p[0][0]) < 200 && inPoly(b.p, q[0], q[1]))) b.lm = 1; }
  for (const [h, p] of REST) S.buildings.push({ n: '', c: 'warehouse', s: 'o', h, p, bm: 'metal', wc: ['#d8d2c4', '#c9c6bd', '#dcd9d0', '#b9b4a8'][S.buildings.length % 4], rc: '#d9dbdb' });
  S.buildings.push({ n: 'Bluewater Square', c: 'warehouse', s: 'o', h: 10.5, p: BLUE, bm: 'metal', wc: '#e4e2da', rc: '#e3e5e6' });
  const flat = (p, y) => { const x0 = Math.min(...p.map(q => q[0])), x1 = Math.max(...p.map(q => q[0])), z0 = Math.min(...p.map(q => q[1])), z1 = Math.max(...p.map(q => q[1])); for (const g of grounds()) { const m = g.meta; if (x1 < m.xmin || x0 > m.xmax || z1 < m.zmin || z0 > m.zmax) continue; for (let j = Math.max(0, Math.ceil((z0 - m.zmin) / m.cell)); j <= Math.min(m.nz - 1, (z1 - m.zmin) / m.cell); j++) for (let i = Math.max(0, Math.ceil((x0 - m.xmin) / m.cell)); i <= Math.min(m.nx - 1, (x1 - m.xmin) / m.cell); i++) if (inPoly(p, m.xmin + i * m.cell, m.zmin + j * m.cell)) { g.H[j * m.nx + i] = y; if (g.H0 && g.H0 !== g.H) g.H0[j * m.nx + i] = y; } } };
  Y = ANCHOR.map(([x, z]) => hAt(x, z)); const R = UNITS.map(corners);
  UNITS.forEach((u, i) => { if (!u[6]) flat(R[i], Y[i] - 0.05); }); UNITS.forEach((u, i) => { if (u[6]) Y[i] = hAt(u[1], u[2]); }); for (const [a, p] of PLOTS) { const y = p.reduce((s, q) => s + hAt(...q), 0) / p.length; flat(p, y - 0.05); Y[a] = y; }
  for (let i = UNITS.length; i < GATE; i++) Y[i] = hAt(...ANCHOR[i]);
  for (const p of PAVE) S.areas.push({ k: 'yard', n: '', p, rim: 0.2 }); S.bare.push(...R, ...PAVE, ...PLOTS.map(p => p[1])); const [gx, gz] = ANCHOR[GATE]; S.bare.push([[gx - 8, gz - 14], [gx + 16, gz - 14], [gx + 16, gz + 14], [gx - 8, gz + 14]]);
  for (const r of S.roads) if (/^(Redcliffe Parade|Sutton Street)$/.test(r.n || '') && Math.abs(r.p[0][1] - AT[1]) < 700) r.kerb = 'cityP'; else if (r.n === 'Baker Street' && Math.abs(r.p[0][0] - AT[0]) < 300) r.kerb = 'city';
}
let mat = null, root = null, busy = false, parts = []; export const cbd = { on: false, get loaded() { return !!root; } };
export function buildCBD(S) { cbd.on = has(S); }
async function load(scene) {
  busy = true; try {
    const b = await (await fetch('data/cbd.bin?v=' + (window.BTEL_V || ''))).arrayBuffer(), n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let o = 4 + n;
    const I = new Uint32Array(b, o, H.ni); o += H.ni * 4; const Q = new Float32Array(b, o, H.nq * 10); o += H.nq * 40; const C = new Uint8Array(b, o, H.nv * 4); o += H.nv * 4; const P = new Int16Array(b, o, H.nv * 3), G = new THREE.Group(), L = []; mat ||= material(0.75);
    const m4 = new THREE.Matrix4(), t = new THREE.Vector3(), q4 = new THREE.Quaternion(), s = new THREE.Vector3();
    for (const m of H.models) {
      const [v0, nv] = m.v, [i0, ni] = m.i, pos = new Float32Array(nv * 3); for (let i = 0; i < nv * 3; i++) pos[i] = P[v0 * 3 + i] * m.u; if (m.g) m.g.forEach(([a, k], i) => { const e = m.g[i + 1]?.[0] ?? nv, d = Y[k] + 0.12 - FLOOR; for (let v = a; v < e; v++) pos[v * 3 + 1] += d; });
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(C.slice(v0 * 4, (v0 + nv) * 4), 4, true)); geo.setIndex(new THREE.BufferAttribute(nv < 65536 ? Uint16Array.from(I.subarray(i0, i0 + ni)) : I.slice(i0, i0 + ni), 1)); let me; const near = !m.g || m.name.endsWith('+');
      if (m.q) { const [a, k] = m.q; me = new THREE.InstancedMesh(geo, mat, k); for (let i = 0; i < k; i++) { const e = (a + i) * 10, x = Q[e] * AT[2], z = Q[e + 2] * AT[3]; t.set(x, Q[e + 1] - FLOOR + hAt(AT[0] + x, AT[1] + z) + 0.16, z); me.setMatrixAt(i, m4.compose(t, q4.fromArray(Q, e + 3), s.fromArray(Q, e + 7))); } me.computeBoundingSphere(); }
      else { me = new THREE.Mesh(geo, mat); me.scale.set(AT[2], 1, AT[3]); }
      me.name = 'redcliffe ' + m.name; me.receiveShadow = true; me.castShadow = !near; me.visible = !near; G.add(me); if (near) L.push(me);
    }
    G.position.set(AT[0], 0, AT[1]); G.name = 'redcliffe centre'; scene.add(G); G.updateMatrixWorld(true); G.traverse(q => { q.matrixAutoUpdate = false; }); root = G; parts = L; cbd.detail = false;
  } catch (e) { console.warn('The centre of Redcliffe did not load.', e); cbd.on = false; } busy = false;
}
export function updateCBD(scene, camera) {
  if (!cbd.on || busy) return; const c = camera.position, d = Math.hypot(Math.max(0, Math.abs(c.x - AT[0] + 40) - 130), Math.max(0, c.y - 15), Math.max(0, Math.abs(c.z - AT[1] + 60) - 300));
  if (!root) { if (d < NEAR) load(scene); return; }
  if (d > FAR) { root.removeFromParent(); root.traverse(p => { p.geometry?.dispose(); p.dispose?.(); }); root = null; parts = []; return; }
  const k = d < DETAIL * (cbd.detail ? 1.12 : 1); if (k !== cbd.detail) { cbd.detail = k; for (const p of parts) p.visible = k; }
}
