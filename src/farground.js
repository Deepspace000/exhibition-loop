// The ground of every line outside the city.
// Each section always has a light stand-in: a coarse shape with one small picture (data/far, made by tools/bake_far.py), so the horizon is never empty.
// The real ground (5 m grid, large picture, rail yards) is made only when the view comes near, a little in every frame, and its memory is given back when the view goes away.
import * as THREE from 'three';
import { W, grounds, hAt, cutSquare, crossRow, paintSteps, loadWild, railMask, groundMaterial, nightGlow } from './world.js';
import { slim, pick } from './device.js';
import { peakUni, PEAKCUT } from './litter.js';
import { aheadPoint } from './sqfade.js';
import { applyCut } from './extras.js';
import { SQ } from './squares.js'; import { buildCanopy } from './canopy.js'; import { cliffsOf, cliffSquare, cliffNormals, buildCliffs } from './cliffs.js';

const CH = 128;      // a piece of ground is at most this many grid squares wide
// which grid points lie inside the section's outline
function insideOf(m) {
  const a = new Uint8Array(m.nx * m.nz); if (!m.poly) return a.fill(1);
  for (let j = 0; j < m.nz; j++) { const X = crossRow(m.poly, m.zmin + j * m.cell - 1e-3); for (let q = 0; q + 1 < X.length; q += 2) for (let i = Math.max(0, Math.ceil((X[q] - m.xmin - 1e-3) / m.cell)); i < m.nx && m.xmin + i * m.cell + 1e-3 < X[q + 1]; i++) a[j * m.nx + i] = 1; }
  return a;
}
// one piece of ground from grid column i0 to i1 and row j0 to j1, in steps of s grid squares
function piece(g, S, gi, inside, i0, i1, j0, j1, s) {
  const m = g.meta, H = g.H, C = m.cell, P = [], N = [], UV = [], I = [], at = new Map(), lx = (m.nx - 1) * C, lz = (m.nz - 1) * C, cl = (v, n) => Math.max(0, Math.min(n - 1, v));
  const cliff = s === 1 && cliffsOf(g), fine = { P, UV, N, I, R: [], at: new Map(), t0: -1 };
  const norm = (i, j) => { const a = (H[j * m.nx + cl(i - s, m.nx)] - H[j * m.nx + cl(i + s, m.nx)]) / (2 * s * C), b = (H[cl(j - s, m.nz) * m.nx + i] - H[cl(j + s, m.nz) * m.nx + i]) / (2 * s * C), l = 127 / Math.hypot(a, b, 1); N.push(Math.round(a * l), Math.round(l), Math.round(b * l), 0); };
  const node = (i, j) => { const k = j * m.nx + i; let v = at.get(k); if (v === undefined) { at.set(k, v = P.length / 3); P.push(m.xmin + i * C, H[k], m.zmin + j * C); UV.push(i / (m.nx - 1), j / (m.nz - 1)); norm(i, j); } return v; };
  for (let j = j0; j < j1; j += s) for (let i = i0; i < i1; i += s) {
    const ie = Math.min(i + s, m.nx - 1), je = Math.min(j + s, m.nz - 1);
    if (inside[j * m.nx + i] + inside[j * m.nx + ie] + inside[je * m.nx + i] + inside[je * m.nx + ie] < 4) {      // on the outline: only the part that lies inside
      const q = cutSquare(m, m.xmin + i * C, m.zmin + j * C, m.xmin + ie * C, m.zmin + je * C); if (q.length < 3) continue; const o = P.length / 3;
      for (const v of q) { P.push(v[0], hAt(v[0], v[1]), v[1]); UV.push((v[0] - m.xmin) / lx, (v[1] - m.zmin) / lz); norm(i, j); }
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(q.map(v => new THREE.Vector2(v[0], v[1])), [])) { const ar = (q[b][0] - q[a][0]) * (q[c][1] - q[a][1]) - (q[b][1] - q[a][1]) * (q[c][0] - q[a][0]); if (ar > 0) I.push(o + a, o + c, o + b); else I.push(o + a, o + b, o + c); } continue;
    }
    if (s === 1 && S.groundHoles?.has(gi * 1e7 + j * m.nx + i)) continue;      // the mouth of a road tunnel
    if (cliff && cliff.at.has(j * m.nx + i)) { cliffSquare(cliff, m, H, j * m.nx + i, fine); continue; }
    const a = node(i, j), b = node(ie, j), c = node(i, je), d = node(ie, je); I.push(a, c, b, b, c, d);
  }
  if (!I.length) return null; const geo = new THREE.BufferGeometry(); if (fine.R.length) { const R = new Uint8Array(P.length / 3 * 2); for (const [i, r, q] of fine.R) { R[i * 2] = r; R[i * 2 + 1] = q; } geo.setAttribute('aRock', new THREE.BufferAttribute(R, 2, true)); cliffNormals(fine); }
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(N), 4, true)); geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(UV), 2));
  geo.setIndex(new THREE.BufferAttribute(P.length / 3 > 65000 ? new Uint32Array(I) : new Uint16Array(I), 1)); geo.computeBoundingSphere(); geo.computeBoundingBox(); return geo;
}
const picture = url => new Promise(done => new THREE.TextureLoader().load(url, t => { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; done(t); }, undefined, () => { console.warn('no far picture', url, 'run tools/bake_far.py'); done(null); }));
const ground = (geo, mat) => { const o = new THREE.Mesh(geo, mat); o.name = 'terrain'; o.receiveShadow = true; o.matrixAutoUpdate = false; return o; };

export async function buildFarGround(scene, S, camera, controls, v = '') {
  const near = SQ.later ? pick(3000, 2200, 1500) : 1e9, keep = near + 1000, T = controls.target, C = camera.position, GI = grounds();
  const L = await Promise.all(W.more.map(async g => {
    const m = g.meta, s = Math.max(1, Math.round(40 / m.cell)), inside = insideOf(m), [map, glow] = await Promise.all([picture(`data/far/${g.id}.webp${v}`), picture(`data/far/${g.id}-night.webp${v}`)]);
    const mat = new THREE.MeshStandardMaterial({ map, roughness: 1, metalness: 0, color: map ? 0xffffff : 0x5f7a41, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 });      // (a little behind the near ground while that fades in over it) if (glow) { mat.emissiveMap = glow; mat.emissive = new THREE.Color(1, 1, 1); mat.emissiveIntensity = 0; nightGlow.push([mat, 0.55]); }
    mat.onBeforeCompile = sh => { Object.assign(sh.uniforms, peakUni); sh.vertexShader = 'varying vec2 vGpW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGpW = position.xz;'); sh.fragmentShader = 'varying vec2 vGpW;\n' + PEAKCUT + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (peakHere(vGpW)) discard;'); };      // (a Glass House peak has ground of its own: src/glasspeaks.js)
    const far = new THREE.Group(), geo = piece(g, S, 0, inside, 0, m.nx - 1, 0, m.nz - 1, s); if (geo) { const o = ground(geo, mat); slim(geo); far.add(o); } far.name = 'far-ground ' + g.id; far.matrixAutoUpdate = false; scene.add(far);
    return { g, id: g.id, far, gi: GI.indexOf(g), on: false, real: null };
  }));
  // how far a place is from the section's outline (0 = inside)
  const away = (m, x, z) => { const P = m.poly; let c = false, d = 1e9; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[j], b = P[i]; if ((b[1] > z) !== (a[1] > z) && x < (a[0] - b[0]) * (z - b[1]) / (a[1] - b[1]) + b[0]) c = !c; const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)); } return c ? 0 : d; };
  const dist = q => Math.min(away(q.g.meta, T.x, T.z), away(q.g.meta, C.x, C.z), away(q.g.meta, A.x, A.z) + 300), A = aheadPoint();      // also where the view is heading
  function* make(q) {
    const m = q.g.meta, root = new THREE.Group(); root.name = 'ground ' + q.id; root.matrixAutoUpdate = false;
    const inside = insideOf(m); yield; const [map, glow] = yield* paintSteps(S, m); yield; const rail = railMask(S, m); yield; const mat = groundMaterial(m, map, glow, rail, !!cliffsOf(q.g)); applyCut(mat); const ch = Math.max(32, Math.round(CH * 5 / m.cell));
    for (let j = 0; j < m.nz - 1; j += ch) for (let i = 0; i < m.nx - 1; i += ch) { const geo = piece(q.g, S, q.gi, inside, i, Math.min(i + ch, m.nx - 1), j, Math.min(j + ch, m.nz - 1), 1); if (geo) { slim(geo); root.add(ground(geo, mat)); } yield; }
    return { root, mat, tex: [map, glow, rail], ready: map.userData.ready };
  }
  buildCliffs(scene, W.more); buildCanopy(scene, new Set(W.more.map(g => g.id))); const st = { near, sections: L, loaded: 0, builds: 0, removes: 0, worst: 0, slow: [0, '', 0] }; let cur = null, tick = 0;
  // the near ground fades in over the far one, which goes only when it is whole (no flick)
  const fading = new Set(); let tf = performance.now();
  const show = (q, r) => { q.real = r; r.glow = [r.mat, 0.55]; nightGlow.push(r.glow); scene.add(r.root); const f = r.mat.userData.fade; if (f && !st.instant) { f.value = 0; fading.add(q); } else q.far.visible = false; st.loaded++; st.builds++; };
  const drop = q => { fading.delete(q); const r = q.real; q.real = null; q.on = false; q.far.visible = true; scene.remove(r.root); for (const o of r.root.children) o.geometry.dispose(); for (const t of r.tex) t.dispose(); r.mat.dispose(); nightGlow.splice(nightGlow.indexOf(r.glow), 1); st.loaded--; st.removes++; };
  const next = () => { let b = null, bd = near; for (const q of L) if (!q.on) { const d = dist(q); if (d < bd) { bd = d; b = q; } } if (b) { b.on = true; cur = { q: b, d: bd, it: make(b) }; } return cur; };
  st.update = () => {
    { const now = performance.now(), dt = Math.min(0.1, (now - tf) / 1000); tf = now; for (const q of fading) { const f = q.real.mat.userData.fade; f.value = Math.min(1, f.value + dt / 0.9); if (f.value >= 1) { q.far.visible = false; fading.delete(q); } } }
    if (!cur && tick++ % 15 === 0) { for (const q of L) if (q.real && dist(q) > keep) { drop(q); break; } next(); }
    if (!cur || cur.wait) return; const t = performance.now(), max = cur.d < 400 ? globalThis.APP?.rush ? 45 : 24 : 6;      // a place right under the view: hurry
    do { const s0 = performance.now(), r = cur.it.next(), ms = performance.now() - s0; cur.n = (cur.n || 0) + 1; if (ms > st.slow[0]) st.slow = [Math.round(ms), cur.q.id, cur.n]; if (!r.done && r.value?.then) { const c = cur, go = () => { c.wait = false; }; c.wait = true; r.value.then(go, go); break; }      // a picture is still on its way
      if (r.done) { const c = cur, v = r.value; c.wait = true; Promise.resolve(v.ready).then(() => { show(c.q, v); cur = null; }); break; } } while (performance.now() - t < max);
    st.worst = Math.max(st.worst, performance.now() - t);
  };
  st.now = async () => { st.instant = true; try { await now0(); } finally { st.instant = false; } };
  const now0 = async () => { while (next()) { const c = cur; let r; do { r = c.it.next(); if (!r.done && r.value?.then) await r.value.catch(() => {}); } while (!r.done); cur = null; await r.value.ready; show(c.q, r.value); } };      // behind the loading screen: everything that is near, at once
  st.busy = () => !!cur && cur.d < 900; st.left = r => L.filter(q => !q.real && dist(q) < r).length;
  st.wild = loadWild; st.bake = id => { const it = paintSteps(S, L.find(q => q.id === id).g.meta, true); let r; do r = it.next(); while (!r.done); return r.value; };      // for tools/bake_far.py: the two drawings themselves
  return st;
}
