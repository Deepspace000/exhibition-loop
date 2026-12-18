// Nudgee and Nudgee Beach: Astra's model (nudgee/, made ready by tools/make_nudgee.py). Loaded when the camera comes near; its ground takes the place
// of the plain map there. The streets round Nudgee station are the game's own. The tide comes in and goes out over the sand flats twice a day.
import * as THREE from 'three';
import { woodMask, woodPaint } from './woodpaint.js';
import { WOODFAR } from './coottha.js';
import { region, uni, landAt, BAY } from './region.js';
import { inMap } from './world.js';
import { setMask } from './placemask.js';
import { leafColour, ball } from './spread.js';
import { LITE } from './device.js';

export const NUDGEE = [6871, -10944], HALF = [1762, 3240];      // its middle and how far it reaches east-west and north-south
export const nudgeeGap = (x, z) => Math.hypot(Math.max(0, Math.abs(x - NUDGEE[0]) - HALF[0]), Math.max(0, Math.abs(z - NUDGEE[1]) - HALF[1]));
const SIZE = 300, TREE = LITE ? 380 : 1250, SMALL = LITE ? [[/^bush/, 380], [/^flowerBorder/, 260], [/^stone/, 650], [/^fence/, 400]] : [[/^bush/, 900], [/^flowerBorder/, 600], [/^stone/, 1300], [/^fence/, 1000]];      // how far off the full trees and the small things show (metres)
const keyOf = e => Math.floor(e[12] / SIZE) * 100003 + Math.floor(e[14] / SIZE);

// many copies of small models, drawn in squares: the list of the copies in every square
function bySquare(o) { const by = new Map(), M = new THREE.Matrix4(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); const k = keyOf(M.elements); let l = by.get(k); if (!l) by.set(k, l = []); l.push(M.clone()); } return by; }
function copies(geo, mat, L, name) { const t = new THREE.InstancedMesh(geo, mat, L.length); L.forEach((m, i) => t.setMatrixAt(i, m)); t.name = name; t.computeBoundingSphere(); t.receiveShadow = LITE < 2; t.matrixAutoUpdate = false; return t; }
// all houses of a square with their stairs and posts as one shape (one thing to draw). The fourth colour number is a chance of its own for every house, for the lights at night.
function fuse(list) {
  let nv = 0, ni = 0; for (const [g, ms] of list) { nv += g.attributes.position.count * ms.length; ni += (g.index?.count ?? g.attributes.position.count) * ms.length; }
  const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), C = new Uint8Array(nv * 4), I = new Uint32Array(ni), v = new THREE.Vector3(), nm = new THREE.Matrix3(); let a = 0, b = 0;
  for (const [g, ms] of list) { const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, ix = g.index;
    for (const m of ms) { nm.getNormalMatrix(m); const e = m.elements, chance = 1 + Math.floor(Math.abs(Math.sin(Math.round(e[12]) * 12.9898 + Math.round(e[14]) * 78.233) * 43758.5453) % 1 * 253), a0 = a;
      for (let i = 0; i < p.count; i++, a++) { v.fromBufferAttribute(p, i).applyMatrix4(m); P[a * 3] = v.x; P[a * 3 + 1] = v.y; P[a * 3 + 2] = v.z; v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N[a * 4] = v.x * 127; N[a * 4 + 1] = v.y * 127; N[a * 4 + 2] = v.z * 127; C[a * 4] = c.getX(i) * 255 + 0.5; C[a * 4 + 1] = c.getY(i) * 255 + 0.5; C[a * 4 + 2] = c.getZ(i) * 255 + 0.5; C[a * 4 + 3] = chance; }
      if (ix) for (let i = 0; i < ix.count; i++) I[b++] = a0 + ix.getX(i); else for (let i = 0; i < p.count; i++) I[b++] = a0 + i; } }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); G.setAttribute('color', new THREE.BufferAttribute(C, 4, true)); G.setIndex(new THREE.BufferAttribute(I, 1)); G.computeBoundingSphere(); for (const k in G.attributes) G.attributes[k].onUpload(function () { this.array = new this.array.constructor(0); }); G.index.onUpload(function () { this.array = new Uint32Array(0); }); return G;
}

// the model's own water, out from the beach, in the colour of the bay beside it (region.js)
const baySea = m => { const was = m.onBeforeCompile; m.onBeforeCompile = sh => { was?.call(m, sh); Object.assign(sh.uniforms, { uBay: uni.uBay, uBayOn: uni.uBayOn, uRipB: uni.uRipB, uTB: uni.uTB }); sh.vertexShader = 'varying vec2 vBw;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBw = (modelMatrix * vec4(position, 1.0)).xz;'); sh.fragmentShader = BAY + 'varying vec2 vBw;\n' + sh.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n { vec4 bc = bayAt(vBw); if (bc.a > 0.002) { diffuseColor.rgb = mix(diffuseColor.rgb, bc.rgb * (1.0 + 0.5 * bayRip(vBw, length(vViewPosition)).z), bc.a); roughnessFactor = mix(roughnessFactor, 0.5, bc.a); } }'); }; m.customProgramCacheKey = () => 'estuary bay'; };
export function buildNudgee(APP) {
  const K = APP.nudgee = { state: 'off', on: false }, { camera, hooks, scene, env } = APP; let nd = null, J = null, ring = null, grid = null, H = null, t = 0; const N = 2048, U = new THREE.Vector4(), pieces = [];
  let since = 0; const rest = async (max = 6) => { if (performance.now() - since < max) return; await new Promise(r => setTimeout(r, 12)); since = performance.now(); };      // the work is done in small parts with pictures in between
  // the land between the Floodway and the airport has its own thick forest (wildwood.js): no trees of this model there
  const GAP = [[8275, -11640], [8020, -11430], [7900, -11190], [7855, -10980], [7750, -10680], [7645, -10350], [7735, -9900], [7810, -9540], [7900, -9210], [7990, -8910], [8200, -9150], [9310, -11100], [9070, -11400], [8440, -11625]], gapWood = (x, z) => { let c = false; for (let i = 0, j = GAP.length - 1; i < GAP.length; j = i++) { const a = GAP[i], b = GAP[j]; if (a[1] > z !== b[1] > z && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  async function arrange() {      // trees, houses and small things into squares
    since = performance.now();
    const M = new THREE.Matrix4(), S = new THREE.Matrix4(), box = new THREE.Box3(), v = new THREE.Vector3(), trees = new Map(), small = [], homes = new Map(), low = new Map(), g = new THREE.Group(); g.name = 'Nudgee squares'; let houseMat = null;
    const take = (o, out) => { for (const [k, l] of bySquare(o)) { let q = out.get(k); if (!q) out.set(k, q = []); q.push([o.geometry, l]); } };
    for (const [layer, root] of Object.entries(nd.layers)) for (const o of [...root.children]) { if (!o.isInstancedMesh) continue; await rest();
      if (layer === 'trees') { root.remove(o); o.dispose(); continue; }      // its trees are the game's own (wildwood.js, woods/nudgee.png, made from the places of these), the same trees as everywhere else
      if (layer === 'trees') { const col = leafColour(o), p = o.geometry.attributes.position, top = o.geometry.boundingBox.max.y; box.makeEmpty(); for (let i = 0; i < p.count; i++) if (p.getY(i) > top * 0.3) box.expandByPoint(v.fromBufferAttribute(p, i)); S.compose(box.getCenter(new THREE.Vector3()), new THREE.Quaternion(), box.getSize(v).multiplyScalar(0.4)); const T = S.clone();
        const by = bySquare(o); for (const [k, l] of more(o.name)) { const a = by.get(k); if (a) a.push(...l); else by.set(k, l); }
        for (const [k, l0] of by) { const l = l0.filter(m => !gapWood(m.elements[12], m.elements[14])); if (!l.length) continue; let q = trees.get(k); if (!q) trees.set(k, q = { full: [], far: [] }); q.full.push(copies(o.geometry, o.material, l, o.name)); for (const m of l) q.far.push([M.clone().multiplyMatrices(m, T), col]); } }
      else if (/^(cottage|stair|piers)/.test(o.name)) { houseMat = o.material; take(o, homes); }
      else { const far = SMALL.find(q => q[0].test(o.name))?.[1] ?? (LITE ? 400 : 1000); for (const l of bySquare(o).values()) small.push([copies(o.geometry, o.material, l, o.name), far]); }
      root.remove(o); o.dispose(); }
    if (nd.low) for (const o of nd.low.children) if (/^(cottage|stair|piers)/.test(o.name)) take(o, low);
    const add = (near, far, hide) => { const s = (near[0] || far).boundingSphere || (near[0] || far).geometry.boundingSphere; for (const o of near) { o.visible = false; g.add(o); } if (far) g.add(far); pieces.push({ near, far, hide, c: s.center.clone().applyMatrix4(nd.root.matrixWorld), r: s.radius, on: false }); };
    const fm = new THREE.MeshLambertMaterial(), C = new THREE.Color(); for (const q of trees.values()) { await rest(); const far = copies(ball(), fm, q.far.map(a => a[0]), 'far trees'); q.far.forEach((a, i) => { C.copy(a[1]).multiplyScalar(1.5 + 0.7 * ((i * 0.618034) % 1)); C.multiplyScalar(Math.min(1, 0.17 / Math.max(C.r, C.g, C.b))); far.setColorAt(i, C); }); add(q.full, far, TREE); } for (const [o, far] of small) add([o], null, far);
    if (houseMat) { const hm = houseMat.clone(); hm.onBeforeCompile = s => { s.uniforms.uNight = uni.uNight; s.fragmentShader = 'uniform float uNight;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n if (uNight > 0.01 && distance(vColor.rgb, vec3(0.0353, 0.0941, 0.1333)) < 0.012 && fract(vColor.a * 7.3) < 0.62) totalEmissiveRadiance += vec3(1.0, 0.74, 0.42) * uNight * (0.35 + 0.75 * fract(vColor.a * 31.7));'); }; hm.customProgramCacheKey = () => 'nudgee-houses'; const mk = (l, n) => { const o = new THREE.Mesh(fuse(l), hm); o.name = n; o.receiveShadow = LITE < 2; o.castShadow = LITE < 1; o.matrixAutoUpdate = false; return o; }; for (const [k, l] of homes) { await rest(); add([mk(l, 'houses')], low.has(k) ? mk(low.get(k), 'far houses') : null, low.has(k) ? (LITE ? 520 : 1400) : 1e9); } }
    nd.root.add(g); nd.root.updateMatrixWorld(true); nd.root.traverse(o => { o.updateMatrix(); o.matrixAutoUpdate = false; });
  }
  // the forests round the model: their places come from more.bin, and they stand on the plain ground of the region
  let W = null; function more(name) {
    const out = new Map(), want = (name[0] === 'M' ? 0 : 8) + +name.slice(-1); if (!W) return out; const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3();
    for (let o = LITE ? 6 : 0; o < W.byteLength; o += LITE ? 12 : 6) { if (W.getUint8(o + 4) !== want) continue; const x = 6600 + W.getInt16(o, true) / 10, z = -10900 + W.getInt16(o + 2, true) / 8, s = W.getUint8(o + 5) / 100, m = new THREE.Matrix4().compose(P.set((x - J.at[0]) / J.scale[0], landAt(x, z) - 0.1, (z - J.at[1]) / J.scale[1]), q.setFromAxisAngle(up, (o * 2.399963) % 6.283), S.setScalar(s)), k = keyOf(m.elements); let l = out.get(k); if (!l) out.set(k, l = []); l.push(m); }
    return out;
  }
  // a sloping bank along the outline: from the plain ground outside down to the ground of the model, or to the bed of a creek
  function bank() {
    const P = [], I = [], hold = K.on; for (const r of ring) {
      let a2 = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a2 += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]); const sg = a2 > 0 ? 1 : -1, Q = []; for (let i = 0; i + 1 < r.length; i++) { const a = r[i], b = r[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 8)); for (let s = 0; s < n; s++) Q.push([a[0] + (b[0] - a[0]) * s / n, a[1] + (b[1] - a[1]) * s / n]); }
      const n = Q.length, R = Q.map((p, i) => { const a = Q[(i + n - 1) % n], b = Q[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l * sg, nz = -(b[0] - a[0]) / l * sg, x = p[0] + nx * 5, z = p[1] + nz * 5; if (inside(x, z) || inMap(x, z)) return null; const X = p[0] - nx * 5, Z = p[1] - nz * 5; K.on = false; const top = landAt(x, z) - 0.03; K.on = true; const y = K.at(X, Z); K.on = false; return y == null ? null : [x, top, z, X, y - 0.06, Z]; });
      for (let i = 0; i < n; i++) { const a = R[i], b = R[(i + 1) % n]; if (!a || !b || Math.hypot(a[0] - b[0], a[2] - b[2]) > 30) continue; const o = P.length / 3; P.push(...a, ...b); I.push(o, o + 2, o + 1, o + 2, o + 3, o + 1); } }
    K.on = hold; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((v, i) => i % 3 === 1 ? 1 : 0), 3)); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x868a6a, side: THREE.DoubleSide })); m.name = 'Nudgee banks'; m.matrixAutoUpdate = false; return m;
  }
  async function load() {
    K.state = 'loading'; APP.shell?.toast?.('Loading Nudgee Beach');
    try {
      const base = new URL('nudgee/', document.baseURI).href, v = '?v=' + (window.BTEL_V || ''); J = await (await fetch(base + 'place.json' + v)).json(); { const r = await fetch(base + 'ground.bin' + v); if (!r.ok) throw new Error('no ground.bin'); H = new Int16Array(await r.arrayBuffer()); const w = await fetch(base + 'more.bin' + v); if (w.ok) W = new DataView(await w.arrayBuffer()); }
      const { loadNudgee } = await import('../nudgee/Nudgee.js'); nd = await loadNudgee({ base, city: LITE >= 1, position: new THREE.Vector3(J.at[0], 0, J.at[1]) }); nd.root.scale.set(J.scale[0], 1, J.scale[1]); nd.root.updateMatrixWorld(true); woodMask('nudgee').then(m => nd.layers.land?.traverse(o => { if (o.isMesh) woodPaint(o.material, m, WOODFAR); })).catch(e => console.error('Nudgee forest not painted', e));
      if (LITE < 1) { const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'); nd.low = (await new GLTFLoader().loadAsync(base + 'models/homes-city.glb' + v)).scene; }
      const done = new Set(); nd.root.traverse(o => { if (o.isMesh) { o.receiveShadow = LITE < 2; if (!done.has(o.material)) { done.add(o.material); if (o.name !== 'Estuary') o.material.color.multiplyScalar(0.74); else baySea(o.material); } } }); await arrange(); await rest(0);      // the colours a little deeper than in the model, to suit the light here
      // the outline as a grid of its own, to tell quickly whether a spot lies in it
      ring = J.mask.map(p => p[0]); const b = J.box, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.fillStyle = '#fff';
      for (const r of ring) { g.beginPath(); r.forEach((p, i) => g[i ? 'lineTo' : 'moveTo']((p[0] - b[0]) / (b[2] - b[0]) * (N - 8) + 4, (p[1] - b[1]) / (b[3] - b[1]) * (N - 8) + 4)); g.closePath(); g.fill(); }
      await rest(0); const px = g.getImageData(0, 0, N, N).data; grid = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) grid[i] = px[i * 4]; const kx = (N - 8) / N / (b[2] - b[0]), kz = (N - 8) / N / (b[3] - b[1]); U.set(b[0] - 4 / N / kx, b[1] - 4 / N / kz, kx, kz);
      await rest(0); const bk = bank(); await rest(0); Object.assign(K, { model: nd, pieces, bank: bk, state: 'ready', on: true }); scene.add(nd.root, bk); setMask('nudgee', ring); region.addNames?.(J.places);
    } catch (e) { K.state = 'failed'; console.error('Nudgee not loaded', e); }
  }
  const inside = (x, z) => { const i = Math.floor((x - U.x) * U.z * N), j = Math.floor((z - U.y) * U.w * N); return i >= 0 && j >= 0 && i < N && j < N && grid[j * N + i] > 128; };
  // the height of the ground, or null away from it. The water is deep enough to wade at most: never lower than half a metre under the tide.
  const raw = (x, z) => {
    if (!K.on || !inside(x, z)) return null; const G = J.grid, u = Math.max(0, Math.min(G.nx - 1.001, ((x - J.at[0]) / J.scale[0] - G.x0) / G.c)), w = Math.max(0, Math.min(G.nz - 1.001, ((z - J.at[1]) / J.scale[1] - G.z0) / G.c)), i = u | 0, j = w | 0, a = u - i, c = w - j, o = j * G.nx + i;
    const p = H[o], q = H[o + 1], r = H[o + G.nx], s = H[o + G.nx + 1]; if (p < -30000 || q < -30000 || r < -30000 || s < -30000) { const m = Math.max(p, q, r, s); return m < -30000 ? null : m / 10; }
    return ((p * (1 - a) + q * a) * (1 - c) + (r * (1 - a) + s * a) * c) / 10;
  };
  K.at = (x, z) => { const h = raw(x, z); return h === null ? null : Math.max(K.tide - 0.5, h); }; K.wade = (x, z) => { const h = raw(x, z); return h !== null && h > K.tide - 0.9; };      // out on the sand flats you can walk, and wade where the water is not too deep
  K.tide = -0.2; const tide = () => { K.tide = 0.1 + 0.58 * Math.sin(((env.day ?? 0) * 1440 + env.minutes) / 745 * 2 * Math.PI - 2.6); const w = nd.layers.water; if (!w || Math.abs(w.position.y - K.tide) < 0.004) return; w.position.y = K.tide; w.updateMatrix(); w.updateMatrixWorld(true); };      // high water about every 12 hours 25 minutes
  K.go = () => { if (K.state === 'off' || K.state === 'failed') load(); };
  hooks.tick.push((sdt, dt) => {
    if ((t -= dt) > 0) return; t = 0.2; const c = camera.position, d = nudgeeGap(c.x, c.z); if (d < 3500 && c.y < 6000 && K.state === 'off') load(); if (!nd || K.state !== 'ready') return;
    const v = d < 9000 && c.y < 12000; if (nd.root.visible !== v) { nd.root.visible = K.bank.visible = v; setMask('nudgee', v ? ring : null); K.on = v; } if (!v) return; tide();
    for (const q of pieces) { const near = c.distanceTo(q.c) - q.r < q.hide * (q.on ? 1.2 : 1); if (near === q.on) continue; q.on = near; for (const o of q.near) o.visible = near; if (q.far) q.far.visible = !near; }
  });
  return K;
}
