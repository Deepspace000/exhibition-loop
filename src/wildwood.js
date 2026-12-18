// The forests of Stradbroke and Bribie Island, planted as thickly as those of Moreton Island: a tree in nearly every 11 metres, of the kinds that grow there. Where they stand comes from woods/ (tools/make_woods.py).
// Near the camera stand the full models (trees.js), then simpler ones, then plain crowns. The land is cut into squares of 1408 m, each into 352 m, each into 176 m; a square is planted when the camera comes near.
import * as THREE from 'three';
import { treeGeo, treeLow, treeMat, KINDS } from './trees.js';
import { rng, inMap } from './world.js';
import { landAt, region } from './region.js';
import { cootGap } from './coottha.js';
import { bardonGap } from './bardon.js';
import { nudgeeGap } from './nudgee.js';
import { pts } from './regionroads.js';
import { tops } from './canopy.js';
import { floorUni, farUni } from './litter.js';
import { pick, LITE } from './device.js';

const C = 11, S0 = 176, S1 = 352, S2 = 1408, NEAR = pick(85, 60, 40), MID = pick(330, 230, 150), LOW = pick(1250, 800, 500), FAR = pick(4200, 2600, 1500), BUSH = pick(150, 100, 60);
const NAMES = ['gum', 'bloodwood', 'sheoak', 'banksia', 'paperbark', 'mangrove', 'tuckeroo', 'palm', 'norfolk', 'jac', 'poin', 'flame', 'wattle', 'fig', 'leopard'], SIZE = [[11, 18], [10, 16], [8, 14], [5, 9], [8, 13], [3.6, 6], [5, 8], [6, 12], [14, 26], [8, 12], [6, 9], [8, 13], [4, 7], [11, 16], [9, 14]];
// the Gold Coast suburbs away from the railway: street and garden trees among the bush ones, as in the suburbs beside the line (green.js)
const FANCY = [9, 9, 9, 10, 10, 11, 12, 13, 14, 14, 6, 6, 6], GARDEN = { 5: 1, 6: 1, 8: 1, 9: 1, 10: 1 }, EXTRA = { 5: 0.35, 8: 0.7, 9: 0.45, 10: 0.45 }, gc = (x, z) => z > 28000 && x > 20000;
// [hue, saturation, lightness] of the flowers, and of the different greens
const FLOWER = { 9: [[0.735, 0.45, 0.33], [0.74, 0.45, 0.4]], 10: [[0.02, 0.8, 0.25], [0.04, 0.85, 0.3]], 11: [[0.0, 0.85, 0.3], [0.015, 0.85, 0.34]], 12: [[0.14, 0.85, 0.36], [0.15, 0.85, 0.42]] }, GREENS = [[0.25, 0.55, 0.11], [0.2, 0.5, 0.12], [0.3, 0.55, 0.07], [0.34, 0.45, 0.08], [0.17, 0.5, 0.13], [0.28, 0.6, 0.09]];
// which kinds stand where (parts of 1), how many of the places have a tree, and how tall they are there. The order is that of woods/: dry forest, behind a beach, swamp, mangroves, heath, between houses, low bushes, gardens of the Gold Coast, its beach front, parks and golf courses, its thick forest.
const MIX = [null, [[0.34, 0.6, 0.78, 1, 1, 1], 0.93, 1], [[0.12, 0.25, 0.65, 1, 1, 1], 0.95, 0.82], [[0.12, 0.17, 0.3, 0.33, 1, 1], 0.97, 1], [[0, 0, 0, 0, 0, 1], 0.96, 1], [[0.1, 0.2, 0.35, 0.95, 1, 1], 0.2, 0.7], [[0.3, 0.5, 0.7, 0.85, 1, 1], 0.42, 0.95], [[0, 0, 0.5, 1, 1, 1], 0.07, 0.5],
  [[0.2, 0.24, 0.28, 0.36, 0.5, 0.5, 0.76, 0.99, 1], 0.62, 0.78], [[0, 0, 0.1, 0.2, 0.2, 0.2, 0.3, 0.6, 1], 0.6, 0.85], [[0.4, 0.55, 0.6, 0.65, 0.8, 0.8, 0.92, 0.99, 1], 0.22, 1],
  [[0.42, 0.6, 0.66, 0.7, 0.76, 0.76, 0.99, 1, 1], 1.7, 1.2]];
const hash = (i, j, k) => { let h = Math.imul(i + k * 977, 73856093) ^ Math.imul(j - k * 311, 19349663); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const wave = (x, z) => { const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (hash(i, j, 9) * (1 - u) + hash(i + 1, j, 9) * u) * (1 - v) + (hash(i, j + 1, 9) * (1 - u) + hash(i + 1, j + 1, 9) * u) * v; };

// a palm and a Norfolk Island pine, one metre tall. Their colours are parts of the green of tint().
function plain(tris) { const p = [], c = [], n = []; for (const [a, b, d, col, up] of tris) { const o = new THREE.Vector3(...a), m = new THREE.Vector3(...b).sub(o).cross(new THREE.Vector3(...d).sub(o)).normalize(); if (up) m.set(m.x * 0.4, 1, m.z * 0.4).normalize(); for (const q of [a, b, d]) { p.push(...q); n.push(m.x, m.y, m.z); c.push(...col(q)); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeBoundingSphere(); return g; }
const trunk = (T, at, r0, r1, y1, col, N = 6, n = 4) => { for (let k = 0; k < n; k++) for (let i = 0; i < N; i++) { const f = (k2, a) => { const h = k2 / n, r = r0 + (r1 - r0) * h, [ox, oz] = at(h); return [ox + Math.cos(a) * r, h * y1, oz + Math.sin(a) * r]; }, a = i / N * 6.2832, b = (i + 1) / N * 6.2832, A = f(k, a), B = f(k, b), C2 = f(k + 1, b), D = f(k + 1, a); T.push([A, D, C2, col], [A, C2, B, col]); } };
function palmGeo(s, fine) {
  const T = [], R = rng(901 + s), lean = s ? 0.1 : 0.03, at = h => [lean * h * h, 0], grey = () => [2.7, 1.45, 2.8]; trunk(T, at, 0.019, 0.011, 0.8, grey, fine ? 7 : 4, fine ? 5 : 2); const [cx, cz] = at(1), n = fine ? 17 : 11, m = fine ? 5 : 3;
  for (let i = 0; i < n; i++) { const a = i * 2.4, rise = 0.95 - 1.5 * i / n, L = 0.25 + 0.06 * R(), C2 = Math.cos(a), S2 = Math.sin(a), sh = 0.75 + 0.5 * R(), dry = i > n - 3 ? 1.7 : 1; const P = k => { const t = k / m; return [L * t * Math.cos(rise * (1 - t * 0.4)) , 0.8 + L * (Math.sin(rise) * t - 0.75 * t * t), 0.052 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.86))]; };
    if (fine) { const q = (l, y, w) => [cx + C2 * l - S2 * w, y, cz + S2 * l + C2 * w], col = () => [1.05 * sh * dry, 1.25 * sh, 0.65 * sh], N = 13, at2 = t => [L * t * Math.cos(rise * (1 - t * 0.4)), 0.8 + L * (Math.sin(rise) * t - 0.75 * t * t)]; for (let k = 1; k < N; k++) { const [l0, y0] = at2(k / N), [l1, y1] = at2((k + 0.8) / N), w = 0.075 * Math.sin(Math.PI * (0.15 + 0.8 * k / N)) + 0.012; for (const e of [-1, 1]) T.push([q(l0, y0, 0), q(l1, y1, 0), q(l1 + w * 0.5, y1 - w * 0.75, e * w), col, 1]); } const [a0, b0] = at2(0), [a1, b1] = at2(0.5), [a2, b2] = at2(1); T.push([q(a0, b0, -0.004), q(a0, b0, 0.004), q(a1, b1, 0), col, 1], [q(a1, b1, -0.003), q(a1, b1, 0.003), q(a2, b2, 0), col, 1]); continue; }
    for (let k = 0; k < m; k++) { const [l0, y0, w0] = P(k), [l1, y1, w1] = P(k + 1), q = (l, y, w) => [cx + C2 * l - S2 * w, y, cz + S2 * l + C2 * w], col = () => [1.1 * sh * dry, 1.25 * sh, 0.7 * sh], A = q(l0, y0, 0), B = q(l1, y1, 0); for (const e of [-1, 1]) { const D = q(l0, y0 - w0 * 0.55, e * w0), E = q(l1, y1 - w1 * 0.55, e * w1); T.push([A, B, E, col, 1], [A, E, D, col, 1]); } } }
  return plain(T);
}
function pineGeo(s, fine) {
  const T = [], R = rng(77 + s); trunk(T, () => [0, 0], 0.016, 0.002, 1, () => [1.5, 1.05, 1.9], fine ? 6 : 4, 2); const tiers = fine ? 15 : 9, arms = fine ? 7 : 5;
  for (let k = 0; k < tiers; k++) { const h = 0.1 + 0.88 * k / tiers, L = 0.19 * (1 - h) ** 0.75 + 0.012, o = R() * 6; for (let i = 0; i < arms; i++) { const a = o + i / arms * 6.2832 + R() * 0.2, C2 = Math.cos(a), S2 = Math.sin(a), w = L * (fine ? 0.2 : 0.32), sh = 0.6 + 0.4 * R(), col = q => { const f = sh * (0.55 + 0.6 * Math.min(1, Math.hypot(q[0], q[2]) / L)); return [0.75 * f, f, 0.8 * f]; }; const q = (l, y, e) => [C2 * l - S2 * e, h + y, S2 * l + C2 * e], A = q(0.004, 0, 0); if (fine) { for (let j = 1; j < 7; j++) { const l = L * j / 7, t = L * 0.26 * (1 - j / 9), y = L * 0.16 * (j / 7) ** 2; for (const e of [-1, 1]) T.push([q(l, y, 0), q(l + L * 0.15, y + 0.003, 0), q(l + t * 0.8, y + t * 0.25, e * t), col, 1]); } T.push([q(0, 0, -0.004), q(0, 0, 0.004), q(L, L * 0.16, 0), col, 1]); continue; } const M1 = q(L * 0.6, L * 0.02, w), M2 = q(L * 0.6, L * 0.02, -w), E = q(L, L * 0.16, 0), U = q(L * 0.6, L * 0.14, 0); T.push([A, M1, U, col, 1], [A, U, M2, col, 1], [U, M1, E, col, 1], [U, E, M2, col, 1]); } }
  return plain(T);
}

export async function buildWildwood(APP) {
  const v = '?v=' + (window.BTEL_V || ''), { scene, camera, hooks } = APP, info = await (await fetch('woods/woods.json' + v)).json(), M = {}, root = new THREE.Group(); root.name = 'wildwood'; root.matrixAutoUpdate = false; scene.add(root);
  const load = async n => { if (n.startsWith('gh_')) await APP.glasspeaks?.ready; const [x, z, a, b, w, h] = info[n], i = await createImageBitmap(await (await fetch('woods/' + n + '.png' + v)).blob(), { colorSpaceConversion: 'none' }), c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, w, h).data, o = new Uint8Array(w * h); for (let k = 0; k < o.length; k++) o[k] = d[k * 4]; return { x, z, a, b, w, h, d: o, x1: x + a * w, z1: z + b * h }; };
  const gap = (m, x, z) => Math.hypot(Math.max(0, m.x - x, x - m.x1), Math.max(0, m.z - z, z - m.z1));
  const K = APP.wildwood = { root, count: 0, made: 0, get waiting() { return jobs.length; }, at: (x, z) => kindAt(x, z) }, jobs = [], asked = {};
  // ---- the rest of the map: forest wherever the plain map is painted as forest (its dark green), outside the places with a tree map of their own and outside every built place
  const base = { S: null, N: null }; let viaBase = false, viaMap = '';
  const baseRead = async () => { const B = region.box, E = region.edge; for (const [key, tex, z0, z1] of [['S', region.map, E, B[3]], ['N', region.northMap, B[1], E]]) { const img = tex.image, w = img.width, h = img.height, d = new Uint8Array(w * h), cv = new OffscreenCanvas(w, 256), g = cv.getContext('2d', { willReadFrequently: true });
    for (let y = 0; y < h; y += 256) { const n = Math.min(256, h - y); g.drawImage(img, 0, -y); const q = g.getImageData(0, 0, w, n).data; for (let k = 0, o = y * w; k < w * n; k++) { const r = q[k * 4], gr = q[k * 4 + 1]; if (gr - r > 18 && r < 112 && q[k * 4 + 2] < gr) d[o + k] = 1; } await new Promise(r => setTimeout(r)); }
    base[key] = { d, w, h, x: B[0], z: z0, a: (B[2] - B[0]) / w, b: (z1 - z0) / h }; } for (const c of cells.values()) if (!c.all?.length) { c.any = undefined; c.all = null; } };
  const DG = info.daguilar ? [info.daguilar[0], info.daguilar[1], info.daguilar[0] + info.daguilar[2] * info.daguilar[4], info.daguilar[1] + info.daguilar[3] * info.daguilar[5]] : [0, 0, 0, 0];
  const own = Object.values(info).map(([x, z, a, b, w, h]) => [x, z, x + a * w, z + b * h]);
  const baseAt = (x, z) => { const m = z < region.edge ? base.N : base.S; if (!m) return 0; const i = Math.floor((x - m.x) / m.a), j = Math.floor((z - m.z) / m.b); if (i < 0 || j < 0 || i >= m.w || j >= m.h || !m.d[j * m.w + i]) return 0;
    for (const q of own) if (x > q[0] && z > q[1] && x < q[2] && z < q[3]) return 0; if (inMap(x, z) || APP.sandLand?.(x, z) || region.over?.(x, z) != null) return 0; return landAt(x, z) > 280 ? 11 : 1; };
  // no tree on a road or a railway line there: the roads of the plain map (regionroads.js) and its lines, drawn into squares of 2 km in steps of 5.5 m
  const RT = 2000, RC = 5.5, RN = Math.ceil(RT / RC), roadSq = new Map();
  const roadMask = (ti, tj) => { const key = ti + ',' + tj; let g = roadSq.get(key); if (g !== undefined) return g; const H = region.roads, x0 = ti * RT, z0 = tj * RT; g = null;
    const stamp = (P, hw) => { for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i]; if (Math.max(a[0], b[0]) < x0 - hw || Math.min(a[0], b[0]) > x0 + RT + hw || Math.max(a[1], b[1]) < z0 - hw || Math.min(a[1], b[1]) > z0 + RT + hw) continue; const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / (RC * 0.5))), r = Math.ceil(hw / RC);
      for (let s = 0; s <= n; s++) { const x = a[0] + (b[0] - a[0]) * s / n, z = a[1] + (b[1] - a[1]) * s / n, ci = Math.floor((x - x0) / RC), cj = Math.floor((z - z0) / RC); if (ci < -r || cj < -r || ci >= RN + r || cj >= RN + r) continue; for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) { const I = ci + u, J = cj + v; if (I < 0 || J < 0 || I >= RN || J >= RN || Math.hypot((I + 0.5) * RC + x0 - x, (J + 0.5) * RC + z0 - z) > hw) continue; (g ||= new Uint8Array(RN * RN))[J * RN + I] = 1; } } } };
    if (H) for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) for (const T of [H.tiles, H.north]) { const t = T.get((ti + u) + ',' + (tj + v)); if (t) for (const l of [t.s, t.m]) for (const r of l) stamp(r.P ||= pts(r), r.w / 2 + 3.5); }
    for (const l of region.data?.lines || []) for (const P of l[2]) stamp(P, 9);
    if (roadSq.size > 80) roadSq.delete(roadSq.keys().next().value); roadSq.set(key, g); return g; };
  const onRoad = (x, z) => { const ti = Math.floor(x / RT), tj = Math.floor(z / RT), g = roadMask(ti, tj); return !!g && g[Math.floor((z - tj * RT) / RC) * RN + Math.floor((x - ti * RT) / RC)] === 1; };
  const kindAt = (x, z) => { viaBase = false; viaMap = ''; for (const n in M) if (n.charCodeAt(0) === 103 && n.charCodeAt(1) === 104) { const m = M[n]; if (!m) continue; const i = Math.floor((x - m.x) / m.a), j = Math.floor((z - m.z) / m.b); if (i >= 0 && j >= 0 && i < m.w && j < m.h) { viaMap = n; return m.d[j * m.w + i]; } }      /* a Glass House peak (gh_): its map says it all, bare rock too */
    for (const n in M) { const m = M[n]; if (!m) continue; const i = Math.floor((x - m.x) / m.a), j = Math.floor((z - m.z) / m.b); if (i >= 0 && j >= 0 && i < m.w && j < m.h) { const k = m.d[j * m.w + i]; if (k) { viaMap = n; return k; } } } const k = baseAt(x, z); viaBase = k > 0; return k; };
  await APP.sandReady;      // the sand islands made like Moreton (src/moreton.js) have their own bush: none of these trees there
  const coast = (x, z) => z > 28000 && !APP.sandLand?.(x, z); // the mainland of the Gold Coast
  const unready = q => q && q.state !== 'ready' && q.state !== 'failed';      // (Mount Coot-tha and Bardon have their own ground too)
  const high = (x, z) => APP.sandLand?.(x, z) ? null : cootGap(x, z) === 0 && unready(APP.coottha) || bardonGap(x, z) === 0 && unready(APP.bardon) || nudgeeGap(x, z) === 0 && unready(APP.nudgee) ? null : APP.daguilar?.inside?.(x, z) && APP.daguilar.state !== 'ready' && APP.daguilar.state !== 'failed' ? null : landAt(x, z);      // the D'Aguilar Range has its own ground: wait for it
  // ---- the models
  const mats = {}, G = {}, get = k => G[k] ||= (() => { const [sp, s, l] = k.split(':'); if (sp === 'palm' || sp === 'norfolk') return (sp === 'palm' ? palmGeo : pineGeo)(+s, l === '0'); if (l === '0' || l === '1') { const g = treeGeo(sp, +s + 1, l === '0'); return g; } const g = treeLow(get(sp + ':' + s + ':1'), l === '3'); g.computeBoundingSphere(); return g; })(), mat = sp => mats[sp] ||= sp === 'palm' || sp === 'norfolk' ? new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 }) : treeMat(sp);
  // a tuft: thin leaves that arch out from one foot (sedge, grass and young bracken)
  const tuft = (() => { const p = [], c = [], n = [], R = rng(77); for (let i = 0; i < 15; i++) { const a = i * 2.4, h = 0.5 + 0.5 * R(), l = 0.25 + 0.5 * R(), w = 0.025 + 0.02 * R(), C2 = Math.cos(a), S2 = Math.sin(a), q = [[0, 0, w], [l * 0.45, h * 0.75, w], [l, h * (0.9 - 0.3 * R()), 0.003]], g = 0.6 + 0.7 * R(), dry = R() < 0.25; for (let k = 0; k < 2; k++) for (const [m, s] of [[k, -1], [k, 1], [k + 1, 1], [k, -1], [k + 1, 1], [k + 1, -1]]) { const [o, y, b] = q[m]; p.push(C2 * o - S2 * b * s, y, S2 * o + C2 * b * s); n.push(C2 * 0.3, 0.95, S2 * 0.3); const f = g * (0.5 + 0.5 * m); c.push(...(dry ? [1.9 * f, 1.35 * f, 1.1 * f] : [f, f, f])); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return [g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 })]; })();
  const col = new THREE.Color(), X = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  // the trees of one square, always the same ones: [kind, x, y, z, height, turn, shade, warm]
  const plant = (x0, z0, size, step = 1) => { if (base.S && !region.roads && K.t < 40) return null;      // (the roads first: no tree stands on one)
    const L = [], n = size / C, i0 = Math.round(x0 / C), j0 = Math.round(z0 / C); let lost = 0;
    for (let j = 0; j < n; j += step) for (let i = 0; i < n; i += step) for (let e = 0; e < (step > 1 ? 1 : 2); e++) { const a = i0 + i, b = j0 + j, o = e * 40, x = (a + hash(a, b, 1 + o)) * C, z = (b + hash(a, b, 2 + o)) * C, k = kindAt(x, z); if (!k) continue; if (viaBase && onRoad(x, z)) continue; const town = gc(x, z) && GARDEN[k], thick = (k === 1 || k === 11) && (viaBase || viaMap === 'coottha' || viaMap === 'bardon' || x > DG[0] && z > DG[1] && x < DG[2] && z < DG[3]);      // thick: the forest of the mainland's hills, a closed canopy as on Moreton Island: a second tree in most places
      if (e && !(town ? hash(a, b, 3 + o) < (EXTRA[k] || 0) : thick && hash(a, b, 3 + o) < 0.8)) continue; const q = MIX[k], grove = wave(x / 60, z / 60); if (!e && hash(a, b, 3) > q[1] * (0.62 + 0.75 * grove) * (town ? 1.45 : 1)) continue;
      const y = high(x, z); if (y === null) { lost++; continue; } if (y < (k === 4 ? -0.6 : 0.7)) continue; const t = hash(a, b, 4 + o); let sp = 0; while (t > q[0][sp]) sp++; if (town && sp < 7 && hash(a, b, 8 + o) < 0.55) sp = FANCY[hash(a, b, 9 + o) * FANCY.length | 0]; const big = hash(a, b, 5 + o), w = SIZE[sp]; L.push([sp, x, y, z, (w[0] + (w[1] - w[0]) * big * (0.5 + 0.5 * grove)) * q[2], hash(a, b, 6 + o) * 6.283, hash(a, b, 7 + o), wave(x / 230, z / 230), town ? hash(a, b, 10 + o) : -1]); }
    return lost > 40 ? null : L; };
  const tint = (sp, shade, warm, dark = 1) => { const t = KINDS[sp]?.tint || [0.95, 1.05, 0.8], k = (0.72 + 0.5 * shade) * dark; return col.setRGB(0.098 * t[0] * k * (0.86 + 0.34 * warm), 0.117 * t[1] * k, 0.048 * t[2] * k, THREE.LinearSRGBColorSpace); };
  const hue = (sp, pick, shade, dark) => { const f = FLOWER[sp]; if (f && pick % 0.25 < 0.19) { const c = f[shade > 0.5 ? 1 : 0]; return col.setHSL(c[0], c[1], c[2] * (0.6 + 0.4 * dark)); }
    const c = GREENS[pick * GREENS.length | 0]; return col.setHSL(c[0] + (shade - 0.5) * 0.04, c[1], c[2] * (0.75 + 0.6 * shade) * (0.45 + 0.55 * dark)); };
  const mesh = (g, m, L, wide, sink, cx, cz, r, dark = 1) => { const o = new THREE.InstancedMesh(g, m, L.length); L.forEach((t, i) => { const [sp, x, y, z, h, a, s, w, v = -1] = t; X.compose(P.set(x, y - sink * h, z), Q.setFromAxisAngle(UP, a), S.set(h * wide, h, h * wide)); o.setMatrixAt(i, X); o.setColorAt(i, v < 0 ? tint(NAMES[sp] || 'bush', s, w, dark) : hue(sp, v, s, dark)); }); let y = 0; for (const t of L) y += t[2]; o.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, y / L.length + 5, cz), r); o.matrixAutoUpdate = false; o.receiveShadow = true; o.userData.dull = true; o.name = 'wild trees'; K.count += L.length; return o; };
  const free = n => { if (!n) return; for (const o of n.all || []) { K.count -= o.count; root.remove(o); o.dispose(); } n.all = null; };
  // a square: size, its corner, the pieces drawn for it
  const cells = new Map(), cell = (s, i, j) => { const k = s + '|' + i + '|' + j; let c = cells.get(k); if (!c) cells.set(k, c = { k, s, i, j, all: null, busy: false, t: 0, any: undefined }); return c; };
  const any = c => { if (c.any !== undefined) return c.any; for (let x = c.i * c.s + 6; x < (c.i + 1) * c.s; x += 22) for (let z = c.j * c.s + 6; z < (c.j + 1) * c.s; z += 22) if (kindAt(x, z)) return c.any = true; return c.any = false; };
  const make = c => {
    const x0 = c.i * c.s, z0 = c.j * c.s, cx = x0 + c.s / 2, cz = z0 + c.s / 2, r = c.s * 0.72 + 22, out = []; c.busy = false; c.no = 0;
    if (c.s === S2) { const L = plant(x0, z0, S2, 2); if (!L) return c.no = K.t + 2; if (L.length) { const o = mesh(get('bloodwood:0:3'), mat('bloodwood'), L, 2.5, 0.16, cx, cz, r, 0.62); o.lod = 2; out.push(o); } }
    else if (c.s === S1) { const L = plant(x0, z0, S1); if (!L) return c.no = K.t + 2; const by = new Map(); for (const t of L) { const i = t[5] > 3 ? 1 : 0, n = t[8] >= 0 ? NAMES[t[0]] : i ? 'gum' : 'bloodwood', k = n + ':' + i; let l = by.get(k); if (!l) by.set(k, l = []); l.push(t); }
      for (const [k, l] of by) { const [n, i] = k.split(':'), tall = n === 'palm' || n === 'norfolk', o = mesh(get(n + ':' + i + (tall ? ':1' : ':2')), tall ? mat(n) : mat('bloodwood'), l, tall ? 1.3 : 1.55, tall ? 0.01 : 0.14, cx, cz, r, tall ? 1 : 0.68); o.lod = 2; out.push(o); } }
    else if (c.s === S0) { const L = plant(x0, z0, S0); if (!L) return c.no = K.t + 2; const by = new Map(); for (const t of L) { const k = t[0] + ':' + (t[5] * 100 % 2 | 0); let l = by.get(k); if (!l) by.set(k, l = []); l.push(t); }
      for (const [k, l] of by) { const [sp, i] = k.split(':'), n = NAMES[sp]; for (const d of [0, 1]) { const o = mesh(get(n + ':' + i + ':' + d), mat(n), l, gc(cx, cz) ? 1.4 : 1.15, 0.01, cx, cz, r); o.lod = d; o.castShadow = true; if (mat(n).userData.depth) o.customDepthMaterial = mat(n).userData.depth; out.push(o); } } }
    else { const L = [], R = rng((c.i * 7919 ^ c.j * 104729) >>> 0); for (let n = 0; n < 92; n++) { const x = x0 + R() * c.s, z = z0 + R() * c.s, k = kindAt(x, z), a = R(), b = R(), q = R(); if (!k || k === 4 || k > 7 && k < 11 || a > (k === 6 ? 0.3 : 0.35 + 0.9 * wave(x / 23, z / 23))) continue; const y = high(x, z); if (y === null || y < 1) continue; L.push([9, x, y, z, (0.7 + 1.9 * b * b) * (k === 2 ? 1.2 : 1), q * 6.28, R(), R()]); }
      const g = [[], []]; L.forEach((t, i) => g[i % 2].push(t)); g.forEach((l, i) => { if (l.length) { const o = mesh(get('bush:' + i + ':1'), mat('bush'), l, 1.25, 0.3, cx, cz, r, 0.8); o.lod = 3; out.push(o); } });
      const T = []; for (let n = 0; n < 560; n++) { const x = x0 + R() * c.s, z = z0 + R() * c.s, b = R(), q = R(), w = wave(x / 9, z / 9), k = kindAt(x, z); if (!k || k === 4 || k > 7 && k < 11 || R() > 0.3 + 0.9 * w) continue; const y = high(x, z); if (y === null || y < 1) continue; T.push([9, x, y, z, 0.35 + 0.75 * b * w, q * 6.28, R(), R()]); } if (T.length) { const o = mesh(tuft[0], tuft[1], T, 1.1, 0.02, cx, cz, r, 1.25); o.lod = 4; out.push(o); } }
    c.all = out; K.made++; for (const o of out) { o.visible = false; root.add(o); }
  };
  const want = (c, d) => { c.t = K.t; if (c.all || c.no > K.t) return !!c.all; if (!any(c)) { c.all = []; return true; } c.d = d; if (!c.busy) { c.busy = true; jobs.push(c); } return false; };
  // ---- the trees painted on the far ground (litter.js FARWOOD), for the Gold Coast maps: the same places, kinds and sizes as plant() gives the far squares
  const FU = K.far = farUni; let sunL = null; FU.uFwP.value.x = FAR * 0.55; FU.uFwP.value.y = FAR * 0.8;
  for (let k = 1; k < MIX.length; k++) { const q = MIX[k]; FU.uFwQ.value[k].set(q[1], q[2], GARDEN[k] ? 1 : 0); for (let i = 0; i < 9; i++) FU.uFwC.value[k * 9 + i] = q[0][i] ?? 2; }
  SIZE.forEach((w, i) => FU.uFwW.value[i].set(w[0], w[1]));
  { const g = get('bloodwood:0:3'); g.computeBoundingBox(); const b = g.boundingBox; FU.uFwF.value = 2.5 * 0.8 * Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2 / Math.max(0.1, b.max.y); }
  const farMaps = {}, farMap = (n, m) => {
    if (!n.startsWith('gc')) return; farMaps[n] = m; const A = farMaps.gcnorth, B = farMaps.gcsouth; if (!A || !B) return;      // the two lie one under the other, the same width
    // how much of the ground the crowns cover: one place in 22 m, the share of them with a tree, the crown of their mean height
    const r2 = k => { const q = MIX[k]; let h = 0, p0 = 0; q[0].forEach((c, i) => { const w = SIZE[i]; h += (c - p0) * (w[0] + (w[1] - w[0]) * 0.375); p0 = c; }); const r = h * q[2] * FU.uFwF.value; return Math.PI * r * r / 484; };
    const CV = MIX.map((q, k) => k ? Math.min(1, q[1] * 0.995) * r2(k) : 0), w = A.w, h = A.h + B.h, o = new Uint8Array(w * h * 2);
    for (const [m, j0] of [[A, 0], [B, A.h]]) for (let j = 0; j < m.h; j++) for (let i = 0; i < w; i++) { const k = m.d[j * m.w + i], at = ((j0 + j) * w + i) * 2; o[at] = k; if (k) o[at + 1] = Math.min(255, CV[k] * (GARDEN[k] && gc(m.x + i * m.a, m.z + j * m.b) ? 1.45 : 1) * 255); }
    const T = new THREE.DataTexture(o, w, h, THREE.RGFormat); T.magFilter = THREE.NearestFilter; T.minFilter = THREE.LinearMipmapLinearFilter; T.generateMipmaps = true; T.unpackAlignment = 1; T.needsUpdate = true;      // (rows of 9100 bytes)
    FU.uFwT.value = T; FU.uFwR.value.set(A.x, A.z, A.a, A.b); FU.uFwS.value.set(w, h); FU.uFwOn.value = LITE > 1 ? 0 : 1;      // (not on the weakest machines)
  };
  hooks.tick.push(() => { if (!FU.uFwOn.value) return; if (!sunL) scene.traverse(o => { if (o.isDirectionalLight && !sunL) sunL = o; }); if (sunL) { const x = sunL.position.x - sunL.target.position.x, z = sunL.position.z - sunL.target.position.z, l = Math.hypot(x, z) || 1; FU.uFwP.value.z = x / l; FU.uFwP.value.w = z / l; } });
  K.t = 0; let wait = 0;
  const gapTo = (s, i, j, p, ground) => Math.hypot(Math.max(0, i * s - p.x, p.x - (i + 1) * s), Math.max(0, j * s - p.z, p.z - (j + 1) * s), Math.max(0, p.y - ground - 12));
  const show = (c, d) => { for (const o of c.all) { o.visible = o.lod === 4 ? d < 75 : o.lod > 1 || (o.lod === 0) === (d < NEAR); if (o.lod < 2) o.castShadow = d < 220; } };
  const sweep = () => {
    const p = camera.position, g = high(p.x, p.z) ?? 0; for (const o of root.children) o.visible = false; const bri = p.x < 30000 && p.z < 20000; let near = 0;
    const far = FAR;      // the same distance everywhere, and the same as the houses and street trees of the suburbs (packs.js) if (p.y - g > far) return;
    for (let i = Math.floor((p.x - far) / S2); i <= Math.floor((p.x + far) / S2); i++) for (let j = Math.floor((p.z - far) / S2); j <= Math.floor((p.z + far) / S2); j++) {
      const c = cell(S2, i, j), d = gapTo(S2, i, j, p, g); if (d > far || !any(c)) continue; near++; let ready = d < LOW, kids = [];
      if (d < LOW) for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { const q = cell(S1, i * 4 + a, j * 4 + b), e = gapTo(S1, q.i, q.j, p, g); kids.push([q, e]); if (!want(q, e)) ready = false; }
      if (!ready) { if (want(c, d + 400)) show(c, d); continue; }
      for (const [q, e] of kids) { let ok = e < MID; const sub = []; if (ok) for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { const w = cell(S0, q.i * 2 + a, q.j * 2 + b), f = gapTo(S0, w.i, w.j, p, g); sub.push([w, f]); if (!want(w, f)) ok = false; } if (ok) for (const [w, f] of sub) show(w, f); else show(q, e); }
    }
    if (near && p.y - g < BUSH) for (let i = Math.floor((p.x - BUSH) / 44); i <= Math.floor((p.x + BUSH) / 44); i++) for (let j = Math.floor((p.z - BUSH) / 44); j <= Math.floor((p.z + BUSH) / 44); j++) { const c = cell(44, i, j), d = gapTo(44, i, j, p, g); if (d < BUSH && any(c) && want(c, d + 60)) show(c, d); }
  };
  if (region.map?.image && region.northMap?.image) baseRead().catch(e => console.warn('forest of the plain map', e));
  hooks.tick.push((sdt, dt) => {
    K.t += dt; const p = camera.position; if ((wait -= dt) <= 0) { wait = 0.2;
      for (const n in info) { const bri = n === 'bribie', [x, z, a, b, w, h] = info[n], d = gap({ x, z, x1: x + a * w, z1: z + b * h }, p.x, p.z); if (d < (n.startsWith('gc') ? 16000 : 6000) && !asked[n]) { asked[n] = 1; load(n).then(m => { M[n] = m; farMap(n, m); if (n.startsWith('gh_')) for (const c of cells.values()) if (!c.busy && c.i * c.s < m.x1 && (c.i + 1) * c.s > m.x && c.j * c.s < m.z1 && (c.j + 1) * c.s > m.z) { free(c); c.any = undefined; }      /* trees planted there before the peak's own map came: again, by that map */
        for (const c of cells.values()) if (!c.all?.length) { c.any = undefined; c.all = null; } if (bri) tops.value = 1; const gc = n.startsWith('gc'); if (bri || gc || n === 'boondall') { const f = new Uint8Array(m.d.length); for (let k = 0; k < f.length; k++) f[k] = m.d[k] && (!gc || m.d[k] < 5 || m.d[k] === 11) && (!bri || m.d[k] !== 4 && m.d[k] !== 6) ? 255 : 0; const q = new THREE.DataTexture(f, m.w, m.h, THREE.RedFormat); q.minFilter = q.magFilter = THREE.LinearFilter; q.unpackAlignment = 1; q.needsUpdate = true; m.floor = q; } }, e => { console.error('forest map', e); }); } }
      { let m = null, e = 1e9; for (const n in M) if (M[n]?.floor) { const d = gap(M[n], p.x, p.z); if (d < e) { e = d; m = M[n]; } } if (m && floorUni.uFlM.value !== m.floor) { floorUni.uFlM.value = m.floor; floorUni.uFlR.value.set(m.x, m.z, 1 / (m.x1 - m.x), 1 / (m.z1 - m.z)); } }      // the forest floor of the nearest forest
      if (Object.keys(M).length || base.S) { sweep(); for (const [k, c] of cells) if (K.t - c.t > 12 && !c.busy) { free(c); cells.delete(k); } } }
    if (jobs.length) { jobs.sort((a, b) => a.d - b.d); const t0 = performance.now(); let n = 0; while (jobs.length && (n === 0 || performance.now() - t0 < 2.5) && n < 12) { const c = jobs.shift(); if (K.t - c.t > 1.5) { c.busy = false; continue; } make(c); n++; } if (n) wait = Math.min(wait, 0.05); }
  });
  return K;
}
