// The forests of Stradbroke and Bribie Island, planted as thickly as those of Moreton Island: a tree in nearly every 11 metres, of the kinds that grow there. Where they stand comes from woods/ (tools/make_woods.py).
// Near the camera stand the full models (trees.js), then simpler ones, then plain crowns. The land is cut into squares of 1408 m, each into 352 m, each into 176 m; a square is planted when the camera comes near.
import * as THREE from 'three';
import { treeGeo, treeLow, treeMat, KINDS } from './trees.js';
import { rng } from './world.js';
import { landAt } from './region.js';
import { tops } from './canopy.js';
import { floorUni } from './litter.js';
import { pick } from './device.js';

const C = 11, S0 = 176, S1 = 352, S2 = 1408, NEAR = pick(85, 60, 40), MID = pick(330, 230, 150), LOW = pick(1250, 800, 500), FAR = pick(4200, 2600, 1500), BUSH = pick(150, 100, 60);
const NAMES = ['gum', 'bloodwood', 'sheoak', 'banksia', 'paperbark', 'mangrove'], SIZE = [[11, 18], [10, 16], [8, 14], [5, 9], [8, 13], [3.6, 6]];
// which kinds stand where (parts of 1), how many of the places have a tree, and how tall they are there. The order is that of woods/: dry forest, behind a beach, swamp, mangroves, heath, between houses, low bushes.
const MIX = [null, [[0.34, 0.6, 0.78, 1, 1, 1], 0.93, 1], [[0.12, 0.25, 0.65, 1, 1, 1], 0.95, 0.82], [[0.12, 0.17, 0.3, 0.33, 1, 1], 0.97, 1], [[0, 0, 0, 0, 0, 1], 0.96, 1], [[0.1, 0.2, 0.35, 0.95, 1, 1], 0.2, 0.7], [[0.3, 0.5, 0.7, 0.85, 1, 1], 0.42, 0.95], [[0, 0, 0.5, 1, 1, 1], 0.07, 0.5]];
const hash = (i, j, k) => { let h = Math.imul(i + k * 977, 73856093) ^ Math.imul(j - k * 311, 19349663); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const wave = (x, z) => { const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (hash(i, j, 9) * (1 - u) + hash(i + 1, j, 9) * u) * (1 - v) + (hash(i, j + 1, 9) * (1 - u) + hash(i + 1, j + 1, 9) * u) * v; };

export async function buildWildwood(APP) {
  const v = '?v=' + (window.BTEL_V || ''), { scene, camera, hooks } = APP, info = await (await fetch('woods/woods.json' + v)).json(), M = {}, root = new THREE.Group(); root.name = 'wildwood'; root.matrixAutoUpdate = false; scene.add(root);
  const load = async n => { const [x, z, a, b, w, h] = info[n], i = await createImageBitmap(await (await fetch('woods/' + n + '.png' + v)).blob(), { colorSpaceConversion: 'none' }), c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, w, h).data, o = new Uint8Array(w * h); for (let k = 0; k < o.length; k++) o[k] = d[k * 4]; return { x, z, a, b, w, h, d: o, x1: x + a * w, z1: z + b * h }; };
  const gap = (m, x, z) => Math.hypot(Math.max(0, m.x - x, x - m.x1), Math.max(0, m.z - z, z - m.z1));
  const K = APP.wildwood = { root, count: 0, made: 0, get waiting() { return jobs.length; }, at: (x, z) => kindAt(x, z) }, jobs = [], asked = {};
  const kindAt = (x, z) => { for (const n in M) { const m = M[n]; if (!m) continue; const i = Math.floor((x - m.x) / m.a), j = Math.floor((z - m.z) / m.b); if (i >= 0 && j >= 0 && i < m.w && j < m.h) { const k = m.d[j * m.w + i]; if (k) return k; } } return 0; };
  const high = (x, z) => { if (x > 30000) { const y = APP.stradbroke?.bed(x, z); return y ?? null; } return landAt(x, z); };
  // ---- the models
  const mats = {}, G = {}, get = k => G[k] ||= (() => { const [sp, s, l] = k.split(':'); if (l === '0' || l === '1') { const g = treeGeo(sp, +s + 1, l === '0'); return g; } const g = treeLow(get(sp + ':' + s + ':1'), l === '3'); g.computeBoundingSphere(); return g; })(), mat = sp => mats[sp] ||= treeMat(sp);
  // a tuft: thin leaves that arch out from one foot (sedge, grass and young bracken)
  const tuft = (() => { const p = [], c = [], n = [], R = rng(77); for (let i = 0; i < 15; i++) { const a = i * 2.4, h = 0.5 + 0.5 * R(), l = 0.25 + 0.5 * R(), w = 0.025 + 0.02 * R(), C2 = Math.cos(a), S2 = Math.sin(a), q = [[0, 0, w], [l * 0.45, h * 0.75, w], [l, h * (0.9 - 0.3 * R()), 0.003]], g = 0.6 + 0.7 * R(), dry = R() < 0.25; for (let k = 0; k < 2; k++) for (const [m, s] of [[k, -1], [k, 1], [k + 1, 1], [k, -1], [k + 1, 1], [k + 1, -1]]) { const [o, y, b] = q[m]; p.push(C2 * o - S2 * b * s, y, S2 * o + C2 * b * s); n.push(C2 * 0.3, 0.95, S2 * 0.3); const f = g * (0.5 + 0.5 * m); c.push(...(dry ? [1.9 * f, 1.35 * f, 1.1 * f] : [f, f, f])); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return [g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 })]; })();
  const col = new THREE.Color(), X = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  // the trees of one square, always the same ones: [kind, x, y, z, height, turn, shade, warm]
  const plant = (x0, z0, size, step = 1) => { const L = [], n = size / C, i0 = Math.round(x0 / C), j0 = Math.round(z0 / C); let lost = 0;
    for (let j = 0; j < n; j += step) for (let i = 0; i < n; i += step) { const a = i0 + i, b = j0 + j, x = (a + hash(a, b, 1)) * C, z = (b + hash(a, b, 2)) * C, k = kindAt(x, z); if (!k) continue; const q = MIX[k], grove = wave(x / 60, z / 60); if (hash(a, b, 3) > q[1] * (0.62 + 0.75 * grove)) continue;
      const y = high(x, z); if (y === null) { lost++; continue; } if (y < (k === 4 ? -0.6 : 0.7)) continue; const t = hash(a, b, 4); let sp = 0; while (t > q[0][sp]) sp++; const big = hash(a, b, 5), w = SIZE[sp]; L.push([sp, x, y, z, (w[0] + (w[1] - w[0]) * big * (0.5 + 0.5 * grove)) * q[2], hash(a, b, 6) * 6.283, hash(a, b, 7), wave(x / 230, z / 230)]); }
    return lost > 40 ? null : L; };
  const tint = (sp, shade, warm, dark = 1) => { const t = KINDS[sp].tint, k = (0.72 + 0.5 * shade) * dark; return col.setRGB(0.098 * t[0] * k * (0.86 + 0.34 * warm), 0.117 * t[1] * k, 0.048 * t[2] * k, THREE.LinearSRGBColorSpace); };
  const mesh = (g, m, L, wide, sink, cx, cz, r, dark = 1) => { const o = new THREE.InstancedMesh(g, m, L.length); L.forEach((t, i) => { const [sp, x, y, z, h, a, s, w] = t; X.compose(P.set(x, y - sink * h, z), Q.setFromAxisAngle(UP, a), S.set(h * wide, h, h * wide)); o.setMatrixAt(i, X); o.setColorAt(i, tint(NAMES[sp] || 'bush', s, w, dark)); }); let y = 0; for (const t of L) y += t[2]; o.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, y / L.length + 5, cz), r); o.matrixAutoUpdate = false; o.receiveShadow = true; o.userData.dull = true; o.name = 'wild trees'; K.count += L.length; return o; };
  const free = n => { if (!n) return; for (const o of n.all || []) { K.count -= o.count; root.remove(o); o.dispose(); } n.all = null; };
  // a square: size, its corner, the pieces drawn for it
  const cells = new Map(), cell = (s, i, j) => { const k = s + '|' + i + '|' + j; let c = cells.get(k); if (!c) cells.set(k, c = { k, s, i, j, all: null, busy: false, t: 0, any: undefined }); return c; };
  const any = c => { if (c.any !== undefined) return c.any; for (let x = c.i * c.s + 6; x < (c.i + 1) * c.s; x += 22) for (let z = c.j * c.s + 6; z < (c.j + 1) * c.s; z += 22) if (kindAt(x, z)) return c.any = true; return c.any = false; };
  const make = c => {
    const x0 = c.i * c.s, z0 = c.j * c.s, cx = x0 + c.s / 2, cz = z0 + c.s / 2, r = c.s * 0.72 + 22, out = []; c.busy = false; c.no = 0;
    if (c.s === S2) { const L = plant(x0, z0, S2, 2); if (!L) return c.no = K.t + 2; if (L.length) { const o = mesh(get('bloodwood:0:3'), mat('bloodwood'), L, 2.5, 0.16, cx, cz, r, 0.5); o.lod = 2; out.push(o); } }
    else if (c.s === S1) { const L = plant(x0, z0, S1); if (!L) return c.no = K.t + 2; const g = [[], []]; for (const t of L) g[t[5] > 3 ? 1 : 0].push(t); g.forEach((l, i) => { if (!l.length) return; const o = mesh(get((i ? 'gum' : 'bloodwood') + ':' + i + ':2'), mat('bloodwood'), l, 1.55, 0.14, cx, cz, r, 0.55); o.lod = 2; out.push(o); }); }
    else if (c.s === S0) { const L = plant(x0, z0, S0); if (!L) return c.no = K.t + 2; const by = new Map(); for (const t of L) { const k = t[0] + ':' + (t[5] * 100 % 2 | 0); let l = by.get(k); if (!l) by.set(k, l = []); l.push(t); }
      for (const [k, l] of by) { const [sp, i] = k.split(':'), n = NAMES[sp]; for (const d of [0, 1]) { const o = mesh(get(n + ':' + i + ':' + d), mat(n), l, 1.15, 0.01, cx, cz, r); o.lod = d; o.castShadow = true; o.customDepthMaterial = mat(n).userData.depth; out.push(o); } } }
    else { const L = [], R = rng((c.i * 7919 ^ c.j * 104729) >>> 0); for (let n = 0; n < 92; n++) { const x = x0 + R() * c.s, z = z0 + R() * c.s, k = kindAt(x, z), a = R(), b = R(), q = R(); if (!k || k === 4 || a > (k === 6 ? 0.3 : 0.35 + 0.9 * wave(x / 23, z / 23))) continue; const y = high(x, z); if (y === null || y < 1) continue; L.push([9, x, y, z, (0.7 + 1.9 * b * b) * (k === 2 ? 1.2 : 1), q * 6.28, R(), R()]); }
      const g = [[], []]; L.forEach((t, i) => g[i % 2].push(t)); g.forEach((l, i) => { if (l.length) { const o = mesh(get('bush:' + i + ':1'), mat('bush'), l, 1.25, 0.3, cx, cz, r, 0.8); o.lod = 3; out.push(o); } });
      const T = []; for (let n = 0; n < 560; n++) { const x = x0 + R() * c.s, z = z0 + R() * c.s, b = R(), q = R(), w = wave(x / 9, z / 9), k = kindAt(x, z); if (!k || k === 4 || R() > 0.3 + 0.9 * w) continue; const y = high(x, z); if (y === null || y < 1) continue; T.push([9, x, y, z, 0.35 + 0.75 * b * w, q * 6.28, R(), R()]); } if (T.length) { const o = mesh(tuft[0], tuft[1], T, 1.1, 0.02, cx, cz, r, 1.25); o.lod = 4; out.push(o); } }
    c.all = out; K.made++; for (const o of out) { o.visible = false; root.add(o); }
  };
  const want = (c, d) => { c.t = K.t; if (c.all || c.no > K.t) return !!c.all; if (!any(c)) { c.all = []; return true; } c.d = d; if (!c.busy) { c.busy = true; jobs.push(c); } return false; };
  K.t = 0; let wait = 0;
  const gapTo = (s, i, j, p, ground) => Math.hypot(Math.max(0, i * s - p.x, p.x - (i + 1) * s), Math.max(0, j * s - p.z, p.z - (j + 1) * s), Math.max(0, p.y - ground - 12));
  const show = (c, d) => { for (const o of c.all) { o.visible = o.lod === 4 ? d < 75 : o.lod > 1 || (o.lod === 0) === (d < NEAR); if (o.lod < 2) o.castShadow = d < 220; } };
  const sweep = () => {
    const p = camera.position, g = high(p.x, p.z) ?? 0; for (const o of root.children) o.visible = false; const bri = p.x < 30000; let near = 0;
    const far = bri ? Math.min(FAR, 2800) : FAR; if (p.y - g > far) return;
    for (let i = Math.floor((p.x - far) / S2); i <= Math.floor((p.x + far) / S2); i++) for (let j = Math.floor((p.z - far) / S2); j <= Math.floor((p.z + far) / S2); j++) {
      const c = cell(S2, i, j), d = gapTo(S2, i, j, p, g); if (d > far || !any(c)) continue; near++; let ready = d < LOW, kids = [];
      if (d < LOW) for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { const q = cell(S1, i * 4 + a, j * 4 + b), e = gapTo(S1, q.i, q.j, p, g); kids.push([q, e]); if (!want(q, e)) ready = false; }
      if (!ready) { if (want(c, d + 400)) show(c, d); continue; }
      for (const [q, e] of kids) { let ok = e < MID; const sub = []; if (ok) for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { const w = cell(S0, q.i * 2 + a, q.j * 2 + b), f = gapTo(S0, w.i, w.j, p, g); sub.push([w, f]); if (!want(w, f)) ok = false; } if (ok) for (const [w, f] of sub) show(w, f); else show(q, e); }
    }
    if (near && p.y - g < BUSH) for (let i = Math.floor((p.x - BUSH) / 44); i <= Math.floor((p.x + BUSH) / 44); i++) for (let j = Math.floor((p.z - BUSH) / 44); j <= Math.floor((p.z + BUSH) / 44); j++) { const c = cell(44, i, j), d = gapTo(44, i, j, p, g); if (d < BUSH && any(c) && want(c, d + 60)) show(c, d); }
  };
  hooks.tick.push((sdt, dt) => {
    K.t += dt; const p = camera.position; if ((wait -= dt) <= 0) { wait = 0.2;
      for (const n in info) { const bri = n === 'bribie', [x, z, a, b, w, h] = info[n], d = gap({ x, z, x1: x + a * w, z1: z + b * h }, p.x, p.z); if (d < 6000 && !asked[n]) { asked[n] = 1; load(n).then(m => { M[n] = m; for (const c of cells.values()) if (!c.all?.length) { c.any = undefined; c.all = null; } if (bri) tops.value = 1; if (bri || n === 'boondall') { const f = new Uint8Array(m.d.length); for (let k = 0; k < f.length; k++) f[k] = m.d[k] && m.d[k] !== 4 && m.d[k] !== 6 ? 255 : 0; const q = new THREE.DataTexture(f, m.w, m.h, THREE.RedFormat); q.minFilter = q.magFilter = THREE.LinearFilter; q.unpackAlignment = 1; q.needsUpdate = true; m.floor = q; } }, e => { console.error('forest map', e); }); } }
      { let m = null, e = 1e9; for (const n in M) if (M[n]?.floor) { const d = gap(M[n], p.x, p.z); if (d < e) { e = d; m = M[n]; } } if (m && floorUni.uFlM.value !== m.floor) { floorUni.uFlM.value = m.floor; floorUni.uFlR.value.set(m.x, m.z, 1 / (m.x1 - m.x), 1 / (m.z1 - m.z)); } }      // the forest floor of the nearest forest
      if (Object.keys(M).length) { sweep(); for (const [k, c] of cells) if (K.t - c.t > 12 && !c.busy) { free(c); cells.delete(k); } } }
    if (jobs.length) { jobs.sort((a, b) => a.d - b.d); const t0 = performance.now(); let n = 0; while (jobs.length && (n === 0 || performance.now() - t0 < 2.5) && n < 12) { const c = jobs.shift(); if (K.t - c.t > 1.5) { c.busy = false; continue; } make(c); n++; } if (n) wait = Math.min(wait, 0.05); }
  });
  return K;
}
