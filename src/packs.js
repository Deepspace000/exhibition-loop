// Suburb packs: the houses, streets, trees and street furniture of one map square (800 m), worked out beforehand (tools/bake_packs.py) and kept in data/packs.
// Only the squares near the view are fetched, and they are given back when the view goes away, so the number of suburbs in the game costs no speed, no memory and no time at the start.
// What a pack does not hold is the look: it names the materials and the shapes of the city by their place in a list (kit), so every square shares them.
import * as THREE from 'three';
import { fadeable, hideSquare, fadeSquare, stepFades, heading, aheadPoint } from './sqfade.js';
import { SQSIZE, sqBox, removeSquare } from './squares.js';
import { slim } from './device.js';
import { moreDeck } from './world.js';
import { fuelCut } from './fuel.js';
import { schoolCut } from './schools.js';

export const kit = scene => { const K = {}; for (const o of scene.children) if (o.isMesh && !Array.isArray(o.material)) { const q = K[o.name] || (K[o.name] = { m: new Set(), g: new Map(), low: new Map(), depth: new Map(), shade: o.castShadow }); q.m.add(o.material); if (o.isInstancedMesh) { let g = o._tile?.full || o.geometry; g = g._src || g; q.g.set(g, g); if (o.userData.low) q.low.set(g, o.userData.low); if (o.customDepthMaterial) q.depth.set(g, o.customDepthMaterial); } } for (const n in K) { K[n].m = [...K[n].m].sort((a, b) => a.id - b.id); K[n].g = [...K[n].g.keys()].sort((a, b) => a.id - b.id); } return K; };
export const fileOf = k => 'b' + k.split(',').map(n => Math.floor(n / 3)).join('_') + '.bin';      // nine squares share a file (tools/join_packs.py)
export async function loadPacks(scene, camera, controls, tiles, radius, v = '') {
  const idx = await fetch('data/packs/index.json' + v).then(r => r.ok ? r.json() : null).catch(() => null); if (!idx) return null;
  const K = kit(scene); for (const n in K) for (const m of K[n].m) fadeable(m);      // squares fade in (sqfade.js)
  const all = new Map(), C = camera.position, T = controls.target; for (const k in idx.at) { if (!idx.at[k][1]) continue; const b = sqBox(k); all.set(k, { k, on: 0, x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2 }); }
  for (const n in idx.kit) { const [m, g] = idx.kit[n], q = K[n]; if (!q || q.m.length !== m || q.g.length !== g) console.warn('packs: the materials of ' + n + ' have changed, run tools/bake_packs.py', q ? [q.m.length, m, q.g.length, g] : 'missing'); }
  const W = [0, 1].map(() => new Worker(new URL('./packwork.js' + v, import.meta.url), { type: 'module' })), st = { total: all.size, loaded: 0, builds: 0, removes: 0, worst: 0, bytes: 0, near: 0, failed: 0 }, ready = []; let turn = 0, tick = 0, waiting = 0;
  const abs = u => new URL(u, document.baseURI).href;
  // pictures that belong to a few squares only (shop fronts with their own names)
  const sheets = new Map(), sheet = (n, m, id) => { let q = sheets.get(id); if (!q) { const b = K[n].m[m], mat = b.clone(); mat.onBeforeCompile = b.onBeforeCompile; mat.customProgramCacheKey = b.customProgramCacheKey; q = { n: 0, mat, t: [] }; sheets.set(id, q); for (const [i, at] of [[0, 'map'], [1, 'emissiveMap']]) { const o = b[at]; if (!o || i && !idx.sheets[id]?.[1]) { if (!i || !o) mat[at] = null; continue; } if (i && idx.sheets[id][1] === 2 && q.t[0]) { mat[at] = q.t[0]; continue; } const t = new THREE.TextureLoader().load(`data/packs/${id}${i ? '-night' : ''}.webp${v}`); t.flipY = o.flipY; t.colorSpace = o.colorSpace; t.wrapS = o.wrapS; t.wrapT = o.wrapT; t.anisotropy = o.anisotropy; mat[at] = t; q.t.push(t); } st.onSheet?.(mat, b); } return q; };
  const build = (m, key) => {
    const q = K[m.n]; if (!q) return null; let own = null; if (Array.isArray(m.m)) { own = sheet(m.n, m.m[0], m.m[1]); own.n++; } const mat = own ? own.mat : q.m[m.m]; let o;
    if (m.i) { const g = q.g[m.g]; if (!g) return null; o = new THREE.InstancedMesh(g, mat, 0); o.count = m.c; o.instanceMatrix = new THREE.InstancedBufferAttribute(m.M, 16); if (m.C) o.instanceColor = new THREE.InstancedBufferAttribute(m.C, 3); if (q.low.get(g)) o.userData.low = q.low.get(g); if (q.depth.get(g)) o.customDepthMaterial = q.depth.get(g); }
    else { const g = new THREE.BufferGeometry(); for (const [n, s, a, nz] of m.A) g.setAttribute(n, new THREE.BufferAttribute(a, s, nz)); if (/^buildings-/.test(m.n) && m.A[0][0] === 'position') m.I = schoolCut(sqBox(key), m.A[0][2], fuelCut(sqBox(key), m.A[0][2], m.I));      // (the canopy of a petrol station is built by fuel.js, not as a block)
      g.setIndex(new THREE.BufferAttribute(m.I, 1)); const s = m.s; if (/^roads-(plain|marked)/.test(m.u.kind || '')) moreDeck.add(key, m.A[0][2], m.I, s); g.boundingBox = new THREE.Box3(new THREE.Vector3(s[0], s[1], s[2]), new THREE.Vector3(s[3], s[4], s[5])); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); o = new THREE.Mesh(g, mat); slim(g); }
    o.name = m.n; o.castShadow = !!(m.f & 1); o.receiveShadow = !!(m.f & 2); if (m.r) o.renderOrder = m.r; Object.assign(o.userData, m.u); if (own) o.userData.sheet = m.m[1]; o.userData.sq = 'P' + key; o.userData.still = true; o.matrixAutoUpdate = false;
    if (o.userData.band) { const b = sqBox(key); o.userData.band = { ...m.u.band, c: new THREE.Vector3((b.x0 + b.x1) / 2, 0, (b.z0 + b.z1) / 2), r: SQSIZE * 0.7 }; } if (m.i) tiles.add(o); scene.add(o); return o;
  };
  const drop = q => { for (const o of scene.children) if (o.userData.sq === 'P' + q.k && o.userData.sheet) { const s = sheets.get(o.userData.sheet); if (s && !--s.n) { for (const t of s.t) t.dispose(); s.mat.dispose(); sheets.delete(o.userData.sheet); st.offSheet?.(s.mat); } } removeSquare(scene, 'P' + q.k); moreDeck.drop(q.k); q.on = 0; st.loaded--; st.removes++; for (const f of st.gone) f(q.k); };
  for (const w of W) w.onmessage = e => { const q = all.get(e.data.k); waiting--; if (e.data.err) { console.warn('pack not loaded', e.data.k, e.data.err); st.failed++; q.on = 0; q.again = performance.now() + 8000; return; } if (q.on !== 1) return; ready.push({ q, L: e.data.head.m, at: 0, head: e.data.head }); };
  const A = aheadPoint(), dist = q => Math.min(Math.hypot(q.x - T.x, q.z - T.z), Math.hypot(q.x - C.x, q.z - C.z), Math.hypot(q.x - A.x, q.z - A.z) + 250) - SQSIZE * 0.71, reach = () => radius + Math.max(0, C.y) * 1.5;
  const ask = () => { while (waiting + ready.length < (globalThis.APP?.rush ? 8 : 4)) { let b = null, bd = reach(); const now = performance.now(); for (const q of all.values()) if (!q.on && !(q.again > now)) { const d = dist(q); if (d < bd) { bd = d; b = q; } } st.near = b ? bd : 1e9; if (!b) return; b.on = 1; waiting++; st.bytes += idx.at[b.k][1]; W[turn++ % W.length].postMessage({ k: b.k, url: abs(`data/packs/${fileOf(b.k)}${v}`), at: idx.at[b.k] }); } };
  st.kit = K; st.list = all; st.at = idx.at; st.all = idx.all; st.gone = []; st.came = [];
  let tp = performance.now();
  st.update = () => {
    { const now = performance.now(), dt = Math.min(0.25, (now - tp) / 1000); tp = now; heading(C, dt); stepFades(dt); }
    if (tick++ % 6 === 0 || globalThis.APP?.rush) { ask(); if (tick % 12 === 1) { const far = reach() + 1200; for (const q of all.values()) if (q.on === 2 && dist(q) > far) { drop(q); break; } } }
    if (!ready.length) return; const t = performance.now(), max = globalThis.APP?.rush ? 35 : dist(ready[0].q) < 500 ? 12 : 4; do { const r = ready[0]; if (r.at >= r.L.length) { ready.shift(); r.q.on = 2; fadeSquare(r.q.k); st.loaded++; st.builds++; for (const f of st.came) f(r.q.k, r.head); if (!ready.length) break; continue; } if (!r.at) hideSquare(r.q.k); build(r.L[r.at], r.q.k); r.L[r.at++] = null; } while (performance.now() - t < max);
    st.worst = Math.max(st.worst, performance.now() - t);
  };
  st.left = r => { let n = 0; for (const q of all.values()) if (q.on !== 2 && !(q.again > 0) && Math.hypot(q.x - T.x, q.z - T.z) - SQSIZE * 0.71 < r) n++; return n; };
  st.busy = () => (waiting > 0 || ready.length > 0) && st.near < 900; return st;
}
