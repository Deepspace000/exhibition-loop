// Runs inside the game page while the suburb packs are made (tools/bake_packs.py). It names every piece of the world so two versions of the world can be compared.
import * as THREE from 'three';
const n3 = v => Math.round(v * 10) / 10, texs = new Map(), mats = new Map(), geos = new Map();
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
const tex = t => { if (!t) return ''; let k = texs.get(t); if (k === undefined) texs.set(t, k = [t.name, t.image?.width, t.image?.height, t.repeat?.x, t.repeat?.y, t.wrapS, t.image?.src?.split('/').pop()?.split('?')[0]].join(',')); return k; };
export function matSig(m) {
  if (Array.isArray(m)) return '[' + m.map(matSig).join('+') + ']'; let k = mats.get(m); if (k !== undefined) return k; const c = x => x?.getHexString?.() || '';
  k = [m.type, m.name, c(m.color), m.vertexColors ? 'v' : '', m.roughness, m.metalness, c(m.emissive), m.side, m.transparent ? 't' + m.opacity : '', m.depthWrite ? '' : 'nw', m.alphaTest, m.polygonOffset ? 'p' + m.polygonOffsetFactor + '/' + m.polygonOffsetUnits : '', tex(m.map), tex(m.emissiveMap), tex(m.normalMap), tex(m.bumpMap), tex(m.alphaMap), tex(m.roughnessMap), hash(String(m.onBeforeCompile)), hash(m.customProgramCacheKey?.() || ''), Object.keys(m.defines || {}).join()].join('|');
  mats.set(m, k); return k;
}
export function geoSig(g) { let k = geos.get(g); if (k !== undefined) return k; const p = g.attributes.position; let s = 0; if (p?.array) for (let i = 0; i < p.array.length; i++) s = (s * 31 + Math.round(p.array[i] * 1000)) | 0; k = [p?.count, g.index?.count || 0, s].join('/'); geos.set(g, k); return k; }
export const pieces = scene => {      // [object, where it stands, its name card]
  const out = []; const S = new THREE.Sphere();
  for (const o of scene.children) {
    if (!o.isMesh || o.isSkinnedMesh || o.children.length) { out.push([o, null, 'group ' + (o.name || o.type)]); continue; }
    const b = o.isInstancedMesh ? (o.boundingSphere || (o.computeBoundingSphere(), o.boundingSphere)) : o.geometry.boundingSphere || (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere); o.updateMatrixWorld(); S.copy(b).applyMatrix4(o.matrixWorld);
    out.push([o, S.center.clone(), [o.name, o.isInstancedMesh ? 'I' + o.count : 'M' + (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count), n3(S.center.x), n3(S.center.y), n3(S.center.z), n3(S.radius), hash(matSig(o.material))].join(' ')]);
  } return out;
};
export function cards(scene) { return pieces(scene).map(([o, c, s]) => [s, c ? [Math.round(c.x), Math.round(c.z)] : null, o.userData.sq || '', o.userData.still ? 1 : 0]); }

// ---------------------------------------------------------------- making the packs
const SQ = 800, sq = (x, z) => Math.floor(x / SQ) + ',' + Math.floor(z / SQ), MOVING = /^(birds|ibis|buses|boat-|signal-lamps|signal-pedlamps|planes|terrain|green-grove|platforms|water|pools)/;
const pix = new Map(); const look = t => { const im = t?.image; if (!im || !im.width) return ''; let k = pix.get(im); if (k === undefined) { try { const c = document.createElement('canvas'); c.width = c.height = 48; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, 48, 48); k = hash(g.getImageData(0, 0, 48, 48).data.join()); } catch { k = '?'; } pix.set(im, k); } return k; };
const full = new Map(), fullSig = m => { let k = full.get(m); if (k === undefined) full.set(m, k = matSig(m) + '#' + look(m.map) + '#' + look(m.emissiveMap)); return k; };
const geoOf = o => { const g = o._tile?.full || o.geometry; return g._src || g; }, stat = o => o.isMesh && !o.isSkinnedMesh && !o.children.length && !Array.isArray(o.material) && !MOVING.test(o.name);
// for every name of mesh: its materials and its shapes, in the order they were made
export function kit(scene) { const K = {}; for (const o of scene.children) if (o.isMesh && !Array.isArray(o.material)) { const q = K[o.name] || (K[o.name] = { m: new Set(), g: new Set() }); q.m.add(o.material); if (o.isInstancedMesh) q.g.add(geoOf(o)); } const R = {}; for (const n in K) R[n] = { m: [...K[n].m].sort((a, b) => a.id - b.id), g: [...K[n].g].sort((a, b) => a.id - b.id) }; return R; }
export const kitCards = scene => { const K = kit(scene), R = {}; for (const n in K) R[n] = { m: K[n].m.map(fullSig), g: K[n].g.map(geoSig) }; return R; };
const h2 = (a, b, c, d) => { let h = Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791) ^ d, g = Math.imul(a ^ 0x5bd1e995, 2654435761) + Math.imul(b ^ d, 1597334677) ^ Math.imul(c + 77, 3812015801); h = Math.imul(h ^ h >>> 15, 2246822519); g = Math.imul(g ^ g >>> 13, 3266489909); return (h >>> 0) * 2097152 + ((g ^ g >>> 16) >>> 11); };
const names = new Map(), nh = n => { let h = names.get(n); if (h === undefined) { h = 7; for (let i = 0; i < n.length; i++) h = Math.imul(h, 31) + n.charCodeAt(i) | 0; names.set(n, h); } return h; };
const R20 = v => Math.round(v * 20), V = new THREE.Vector3();
// fn(element, its key, x, z) for every copy or triangle of a mesh
export function elements(o, fn) {
  const n = nh(o.name); o.updateMatrixWorld(); const W = o.matrixWorld.elements, flat = W[0] === 1 && W[5] === 1 && W[10] === 1 && !W[12] && !W[13] && !W[14];
  if (o.isInstancedMesh) { const a = o.instanceMatrix.array; for (let i = 0; i < o.count; i++) { const e = i * 16, x = a[e + 12] + W[12], y = a[e + 13] + W[13], z = a[e + 14] + W[14]; fn(i, h2(R20(x), R20(y), R20(z), n ^ Math.round(a[e] * 50) ^ Math.round(a[e + 5] * 50) * 911), x, z); } return; }
  const p = o.geometry.attributes.position, ix = o.geometry.index, c = ix ? ix.count : p.count, v = i => ix ? ix.getX(i) : i;
  for (let i = 0; i + 2 < c; i += 3) { let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { V.fromBufferAttribute(p, v(i + k)); if (!flat) V.applyMatrix4(o.matrixWorld); x += V.x; y += V.y; z += V.z; } fn(i, h2(R20(x / 3), R20(y / 3), R20(z / 3), n), x / 3, z / 3); }
}
const inside = (o, R) => { const s = o.isInstancedMesh ? (o.boundingSphere || (o.computeBoundingSphere(), o.boundingSphere)) : (o.geometry.boundingSphere || (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere)), c = s.center.clone().applyMatrix4(o.matrixWorld); return c.x + s.radius > R.x0 && c.x - s.radius < R.x1 && c.z + s.radius > R.z0 && c.z - s.radius < R.z1; };
const boxOf = S => { const a = [...S].map(k => k.split(',').map(Number)); return { x0: Math.min(...a.map(q => q[0])) * SQ, x1: (Math.max(...a.map(q => q[0])) + 1) * SQ, z0: Math.min(...a.map(q => q[1])) * SQ, z1: (Math.max(...a.map(q => q[1])) + 1) * SQ }; };
// A mesh that was built for one square belongs to that square whole, also where it reaches over the edge; anything else is sorted by its own place.
const home = o => /,/.test(o.userData.sq || '') ? o.userData.sq : null;
// everything the railway-only world already has inside these squares
export function have(scene, squares, later) {
  const S = new Set(squares), R = boxOf(S), K = []; const take = o => { const own = home(o); if (stat(o) && (own || inside(o, R))) elements(o, (i, k, x, z) => { if (own || S.has(sq(x, z))) K.push(k); }); };
  const on = APP.squares.list(); for (const o of scene.children) if (!o.userData.sq || !/,/.test(o.userData.sq) || S.has(o.userData.sq)) take(o);
  for (const k of squares) if (!on.has(k) && later(k)) { for (const o of APP.squares.build(k)) take(o); APP.squares.remove(k); } return new Float64Array(K);
}
// ---- writing numbers (src/packwork.js reads them back)
const zig = v => v << 1 ^ v >> 31, cost = a => { const n = new Uint32Array(256); for (const v of a) n[v]++; let s = 0; for (const v of n) if (v) s -= v * Math.log2(v / a.length); return s; };
export class Out { constructor() { this.p = []; this.n = 0; } add(b) { this.p.push(b); this.n += b.length; }
  // whole numbers 0 to 255 or 65535, as the difference from the one before (lag 1) or from four before (lag 4), whichever packs smaller
  ints(q, bits) { let best = null; for (const lag of [1, 4]) { const n = q.length, o = [new Uint8Array(n)]; if (bits === 16) o.push(new Uint8Array(n)); for (let i = 0; i < n; i++) { let d = q[i] - (i < lag ? 0 : q[i - lag]); if (bits === 16) { d = zig(d << 16 >> 16) & 65535; o[1][i] = d >> 8; } o[0][i] = d & 255; } const c = o.reduce((s, a) => s + cost(a), 0); if (!best || c < best[0] * 0.97) best = [c, lag, o]; } { const n = q.length, K = new Uint8Array(n), D = []; for (let i = 0; i < n; i++) { for (let k = 1; k <= 8 && k <= i; k++) if (q[i] === q[i - k]) { K[i] = k; break; } if (!K[i]) D.push(zig(q[i] - (i ? q[i - 1] : 0) << 16 >> 16) & 65535); } const o = [K, Uint8Array.from(D, v => v & 255), Uint8Array.from(D, v => v >> 8)], c = o.reduce((s, a) => s + cost(a), 0); if (c < best[0] * 0.97) best = [c, -D.length, o]; } for (const o of best[2]) this.add(o); return best[1]; }
  wide(v) { let mx = 0; for (const x of v) if (x > mx) mx = x; const w = mx < 256 ? 1 : mx < 65536 ? 2 : 3; for (let k = 0; k < w; k++) { const o = new Uint8Array(v.length); for (let i = 0; i < v.length; i++) o[i] = v[i] >>> 8 * k & 255; this.add(o); } return w; }
  refs(r) { const d = new Uint32Array(r.length); let hw = 0; for (let i = 0; i < r.length; i++) { d[i] = hw - r[i]; if (!d[i]) hw++; } return this.wide(d); }
  put(Q) { if (!Q.st) return [Q.lo, 0]; return [Q.lo, Q.st, Q.bits, this.ints(Q.q, Q.bits)]; } }
// to whole numbers: levels = how many steps between the smallest and the largest, or a fixed step in metres (the same grid everywhere, so layers keep their distance)
const quant = (v, levels, step = 0) => { let lo = Infinity, hi = -Infinity; for (const x of v) { if (x < lo) lo = x; if (x > hi) hi = x; } if (hi - lo < 1e-7) return { lo, st: 0 }; if (!step) { const l = lo - (hi - lo) * 1e-3; lo = +l.toPrecision(5); if (lo > l + (hi - lo) * 1e-3) lo = l; } let st = +((hi - lo) / levels * 1.00005).toPrecision(5); if (step) { while ((hi - lo) / step > 65500) step *= 2; st = step; lo = Math.floor(lo / st) * st; } const q = new Uint16Array(v.length); let mx = 0; for (let i = 0; i < v.length; i++) { q[i] = Math.max(0, Math.round((v[i] - lo) / st)); if (q[i] > mx) mx = q[i]; } return { lo, st, q, bits: mx < 256 ? 8 : 16 }; };
// values that must stay exactly as they are: numbered, with a list of the values themselves
const exact = (v, step) => { const m = new Map(), T = [], q = new Uint32Array(v.length); for (let i = 0; i < v.length; i++) { const x = Math.fround(step && Math.abs(v[i]) < 1e5 ? Math.round(v[i] / step) * step : v[i]); let w = m.get(x); if (w === undefined) { m.set(x, w = T.length); T.push(x); } q[i] = w; } return T.length < 2 ? { lo: T[0], st: 0 } : { lo: 0, st: 1, T, q }; };
const deflate = async p => new Uint8Array(await new Response(new Blob(p).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
const KEEPU = ['cuttable', 'kind', 'per', 'reflect', 'fade'];
export function maker(scene, squares, has, cards, later) {
  const S = new Set(squares), R = boxOf(S), H = new Set(has), kitB = kit(scene), buckets = new Map(), own = new Map(), lost = {}, stats = {}, done = new Map();
  const matKey = o => { const s = fullSig(o.material), A = cards[o.name]; if (!A) return null; const B = kitB[o.name].m.filter(m => fullSig(m) === s), L = A.m.map((q, i) => q === s ? i : -1).filter(i => i >= 0); if (!L.length && /^(kerb-path|ballast)$/.test(o.name) && A.m.length === kitB[o.name].m.length) return kitB[o.name].m.indexOf(o.material);      // always made in the same order; their speckles come out a little different each time
    if (!L.length) return null; return L[Math.min(L.length - 1, Math.max(0, B.indexOf(o.material)))]; };
  const take = o => {
    const at = home(o); if (!stat(o) || !at && !inside(o, R)) return; let m = done.get(o.material.id + o.name), g = null; const A = cards[o.name];
    if (m === undefined) { m = matKey(o); if (m === null) { if (A && o.material.map?.image?.width > 1) { const id = hash(fullSig(o.material)), base = A.m.findIndex(q => q.split('|')[0] === o.material.type && q.split('#')[0].replace(/\d+,\d+/g, '') === matSig(o.material).replace(/\d+,\d+/g, '')); own.set(id, o.material); m = [Math.max(0, base), id]; } else { lost[o.name + ' ' + matSig(o.material).slice(0, 60)] = (lost[o.name + ' ' + matSig(o.material).slice(0, 60)] || 0) + 1; } } done.set(o.material.id + o.name, m); } if (m === null) return;
    if (o.isInstancedMesh) { g = A.g.indexOf(geoSig(geoOf(o))); if (g < 0) { lost['shape ' + o.name] = 1; return; } }
    const L = new Map(); elements(o, (i, k, x, z) => { const q = at || sq(x, z); if (!S.has(q) || H.has(k)) return; let l = L.get(q); if (!l) L.set(q, l = []); l.push(i); });
    for (const [q, l] of L) { const u = {}; for (const k of KEEPU) if (o.userData[k] !== undefined) u[k] = o.userData[k]; if (o.userData.band) u.band = { at: o.userData.band.at, far: o.userData.band.far }; const key = [o.name, JSON.stringify(m), g, o.receiveShadow, o.isInstancedMesh ? !!o.instanceColor : Object.entries(o.geometry.attributes).map(([k, a]) => k + a.itemSize).join(), JSON.stringify(u)].join('|'); let B = buckets.get(q); if (!B) buckets.set(q, B = new Map()); let b = B.get(key); if (!b) B.set(key, b = { o, m, g, u, parts: [] }); b.parts.push([o, l]); }
  };
  // a square of these that the view had started on may be only half built (balconies, no houses): take it out, so make() builds it whole
  for (const k of squares) if (later(k) && APP.squares.list().has(k)) APP.squares.remove(k);
  for (const o of scene.children) if (!/,/.test(o.userData.sq || '') || S.has(o.userData.sq)) take(o);
  const on = new Set(APP.squares.list().keys());
  return {
    squares, lost, stats, get own() { return [...own.keys()]; }, sheetIds: () => [...own.keys()],
    async make(k) {
      let made = null; if (!on.has(k) && later(k)) { made = APP.squares.build(k); const K = kit(scene); for (const n in K) kitB[n] = K[n]; for (const o of made) take(o); }
      const B = buckets.get(k), out = new Out(), M = [], M0 = []; if (B) for (const b of [...B.values()].sort((a, c) => a.o.name < c.o.name ? -1 : a.o.name > c.o.name ? 1 : 0)) { const n0 = out.n; b.at = M.length; const h = b.g !== null ? copies(b, out, M0) : mesh(b, out); if (h) { M.push(h); const s = stats[b.o.name] || (stats[b.o.name] = [0, 0]); s[0] += h.c; s[1] += out.n - n0; } }
      if (made) APP.squares.remove(k); buckets.delete(k); if (!M.length) return null;
      const h = new TextEncoder().encode(JSON.stringify({ k, m: M }, (a, v) => typeof v === 'number' ? +v.toPrecision(8) : v)), n = new Uint8Array(4); new DataView(n.buffer).setUint32(0, h.length, true); const z = await deflate([n, h, ...out.p]); let s = ''; for (let i = 0; i < z.length; i += 32768) s += String.fromCharCode(...z.subarray(i, i + 32768)); return btoa(s);
    },
    async sheet(id) { const m = own.get(id), im = t => { const c = document.createElement('canvas'); c.width = t.image.width; c.height = t.image.height; c.getContext('2d').drawImage(t.image, 0, 0); return c.toDataURL('image/png').split(',')[1]; }; return [im(m.map), m.emissiveMap?.image?.width > 1 ? im(m.emissiveMap) : null]; }
  };
}
const flags = o => (o.castShadow || /^(power-poles|kerb-(paint|dark))/.test(o.name) ? 1 : 0) | (o.receiveShadow ? 2 : 0);
const TREE = /^green-|^island trees/;
export function copies(b, out, M0) {
  const n = b.parts.reduce((a, p) => a + p[1].length, 0), M = new Float32Array(n * 16), C = b.o.instanceColor ? new Float32Array(n * 3) : null, tree = TREE.test(b.o.name); let j = 0;
  const all = [], W = tree ? 12 : 25; for (const [o, l] of b.parts) for (const i of l) all.push([o, i]); all.sort((p, q) => { const a = p[0].instanceMatrix.array, c = q[0].instanceMatrix.array, x = p[1] * 16, y = q[1] * 16; return Math.floor(a[x + 12] / W) - Math.floor(c[y + 12] / W) || a[x + 14] - c[y + 14]; });
  for (const [o, i] of all) { M.set(o.instanceMatrix.array.subarray(i * 16, i * 16 + 16), j * 16); if (C) C.set(o.instanceColor.array.subarray(i * 3, i * 3 + 3), j * 3); j++; }
  let up = true; for (let i = 0; i < n && up; i++) { const e = i * 16; up = Math.abs(M[e + 1]) + Math.abs(M[e + 4]) + Math.abs(M[e + 6]) + Math.abs(M[e + 9]) < 1e-4 && Math.abs(M[e] * M[e + 8] + M[e + 2] * M[e + 10]) < 1e-3 * Math.hypot(M[e], M[e + 2]) * Math.hypot(M[e + 8], M[e + 10]) + 1e-9; }
  const h = { n: b.o.name, m: b.m, g: b.g, c: n, i: up ? 'y' : 'm', f: flags(b.o), u: b.u }; if (b.o.renderOrder) h.r = b.o.renderOrder;
  const same = M0.find(q => q.M.length === M.length && q.M.every((v, i) => v === M[i])); if (same) h.l = same.at; else {
    const c = f => { const v = new Float32Array(n); for (let i = 0; i < n; i++) v[i] = f(i * 16); return v; }, st = tree ? [0.1, 0.05, 0.1] : [0.0125, 0.005, 0.0125], put = (v, l, s) => out.put(quant(v, l, s)); h.q = [12, 13, 14].map((k, i) => put(c(e => M[e + k]), 0, st[i]));
    const lv = tree ? 31 : 1023; if (up) { h.q.push(put(c(e => Math.atan2(-M[e + 2], M[e])), tree ? 31 : 8191), put(c(e => Math.hypot(M[e], M[e + 2])), lv), put(c(e => M[e + 5]), lv), put(c(e => { const a = Math.atan2(-M[e + 2], M[e]); return M[e + 8] * Math.sin(a) + M[e + 10] * Math.cos(a); }), lv)); } else for (let k = 0; k < 9; k++) h.q.push(put(c(e => M[e + (k / 3 | 0) * 4 + k % 3]), 4095));
    M0.push({ M, at: b.at });
  }
  if (C) h.k = [0, 1, 2].map(j => { const v = new Float32Array(n); for (let i = 0; i < n; i++) v[i] = C[i * 3 + j]; return out.put(quant(v, tree ? 23 : 255)); }); return h;
}
const wideUv = v => { let lo = 1e9, hi = -1e9; for (const x of v) { if (x < lo) lo = x; if (x > hi) hi = x; } return hi - lo > 7; };
export function mesh(b, out) {
  const at = Object.entries(b.o.geometry.attributes).map(([k, a]) => [k, a.itemSize]), src = [], I = []; at.sort((a, c) => (c[0] === 'position') - (a[0] === 'position'));
  for (const [o, l] of b.parts) { const ix = o.geometry.index, use = new Map(); for (const t of l) for (let k = 0; k < 3; k++) { const v = ix ? ix.getX(t + k) : t + k; let w = use.get(v); if (w === undefined) { use.set(v, w = src.length); src.push([o, v]); } I.push(w); } }
  const N0 = src.length, comp = at.map(([k, s]) => { const v = []; for (let j = 0; j < s; j++) { const c = new Float32Array(N0); for (let i = 0; i < N0; i++) c[i] = src[i][0].geometry.attributes[k].getComponent(src[i][1], j); v.push(c); } return v; }), ni = at.findIndex(a => a[0] === 'normal'), house = b.o.name === 'buildings-main';
  for (const p of new Set(b.parts.map(p => p[0]))) if (p.matrixWorld.elements.some((v, i) => v !== (i % 5 ? 0 : 1))) { const P = comp[0], N = comp[ni], nm = new THREE.Matrix3().getNormalMatrix(p.matrixWorld); for (let i = 0; i < N0; i++) if (src[i][0] === p) { V.set(P[0][i], P[1][i], P[2][i]).applyMatrix4(p.matrixWorld); P[0][i] = V.x; P[1][i] = V.y; P[2][i] = V.z; if (N) { V.set(N[0][i], N[1][i], N[2][i]).applyMatrix3(nm).normalize(); N[0][i] = V.x; N[1][i] = V.y; N[2][i] = V.z; } } }
  // everything to whole numbers; points that are then the same in everything become one
  const A = at.map(([k, s], j) => { const a = b.o.geometry.attributes[k], u8 = a.normalized && a.array instanceof Uint8Array; return comp[j].map((v, d) => k === 'normal' ? { lo: 0, st: 1, bits: 8, q: Int16Array.from(v, x => Math.round(Math.max(-1, Math.min(1, x)) * 127)) } : u8 ? { lo: 0, st: 1, bits: 8, q: Uint8Array.from(v, x => Math.round(x * 255)) } : k === 'position' ? quant(v, 0, d === 1 ? house ? 0.01 : 0.005 : 0.0125) : k === 'color' ? quant(v, 4095) : k === 'info' || k === 'bh' ? exact(v, [0.02, 0.02, 0, 0][d] || 0) : /^uv/.test(k) ? quant(v, 0, wideUv(v) ? 1 / 256 : 1 / 8192) : quant(v, 65535)); });
  const key = new Map(), re = new Uint32Array(N0), keep = [], Q = A.flat().filter(q => q.st).map(q => q.q); for (let i = 0; i < N0; i++) { let s = ''; for (const q of Q) s += String.fromCharCode(q[i] & 65535, q[i] >>> 16 & 255); let w = key.get(s); if (w === undefined) { key.set(s, w = keep.length); keep.push(i); } re[i] = w; }
  const tri = []; for (let i = 0; i < I.length; i += 3) { const x = re[I[i]], y = re[I[i + 1]], z = re[I[i + 2]]; if (x !== y && y !== z && x !== z) tri.push(x, y, z); } if (!tri.length) return null;
  const ord = new Int32Array(keep.length).fill(-1), seq = [], X = new Uint32Array(tri.length); let n = 0; for (let i = 0; i < tri.length; i++) { const w = tri[i]; if (ord[w] < 0) { ord[w] = n++; seq.push(keep[w]); } X[i] = ord[w]; }      // numbered in the order the triangles use them
  const pick = q => q.st ? { ...q, q: q.q.constructor.from(seq, i => q.q[i]) } : q, zero = { q: new Uint16Array(n), lo: 0, st: 0 }, [px, py, pz] = A[0].map(pick), st = px.st || pz.st || 0.0125; if (px.st && pz.st && px.st !== pz.st) { for (const p of [px, pz]) if (p.st < st * 1.5 && Math.max(px.st, pz.st) > p.st) { const f = Math.max(px.st, pz.st) / p.st; p.q = p.q.map(v => Math.round(v / f)); p.st *= f; } }
  // the corners of the map
  const s0 = px.st || pz.st || 0.0125, qx = px.st ? px.q : zero.q, qz = pz.st ? pz.q : zero.q, cm = new Map(), CX = [], CZ = [], R = new Uint32Array(n); for (let i = 0; i < n; i++) { const k = qx[i] * 65536 + qz[i]; let w = cm.get(k); if (w === undefined) { cm.set(k, w = CX.length); CX.push(qx[i]); CZ.push(qz[i]); } R[i] = w; }
  const m = CX.length, G = new Uint8Array(m), rx = new Uint16Array(m), rz = new Uint16Array(m); for (let i = 0; i < m; i++) { let bc = Infinity, bx = 0, bz = 0; const t = (g, x, z) => { const dx = CX[i] - x << 16 >> 16, dz = CZ[i] - z << 16 >> 16, c = Math.abs(dx) + Math.abs(dz) + (g ? 2 : 0); if (c < bc) { bc = c; bx = dx; bz = dz; G[i] = g; } }; if (!i) t(0, 0, 0); else { t(0, CX[i - 1], CZ[i - 1]); if (i > 2) t(1, CX[i - 1] + CX[i - 3] - CX[i - 2], CZ[i - 1] + CZ[i - 3] - CZ[i - 2]); if (i > 4) t(2, CX[i - 1] + CX[i - 4] - CX[i - 5], CZ[i - 1] + CZ[i - 4] - CZ[i - 5]); } rx[i] = zig(bx); rz[i] = zig(bz); }
  out.add(G); for (const r of [rx, rz]) { out.add(Uint8Array.from(r, v => v & 255)); out.add(Uint8Array.from(r, v => v >> 8)); }
  const h = { n: b.o.name, m: b.m, c: n, x: X.length, f: flags(b.o), u: b.u, p: { n: m, x: px.lo, z: pz.lo, s: s0, w: out.refs(R) } }; if (b.o.renderOrder) h.r = b.o.renderOrder; h.p.y = out.put(py);
  // flat faces need no directions
  let ex = null; if (ni > 0) { const NN = A[ni].map(pick), P = i => [px.lo + qx[i] * s0, py.st ? py.lo + py.q[i] * py.st : py.lo, pz.lo + qz[i] * s0], got = new Float32Array(n * 3); for (let i = 0; i < X.length; i += 3) { const a = P(X[i]), c = P(X[i + 1]), d = P(X[i + 2]), u = c.map((v, k) => v - a[k]), v = d.map((w, k) => w - a[k]), r = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...r); if (l < 1e-5) continue; for (let k = 0; k < 3; k++) got.set(r.map(q => q / l), X[i + k] * 3); }
    ex = []; for (let i = 0; i < n; i++) { const g = (got[i * 3] * NN[0].q[i] + got[i * 3 + 1] * NN[1].q[i] + got[i * 3 + 2] * NN[2].q[i]) / 127; if (!(g > 0.994)) ex.push(i); } if (ex.length > n * 0.12) ex = null; else ex.N = NN; }
  h.a = []; at.forEach(([k, s], j) => {
    if (k === 'position' || k === 'normal' && ex) return; const L = [], C = A[j].map(pick), type = k === 'normal' ? 'i8' : b.o.geometry.attributes[k].normalized && b.o.geometry.attributes[k].array instanceof Uint8Array ? 'u8' : 'f', sets = C[0].T || k === 'info' ? C.map((q, i) => [i]) : [C.map((q, i) => i)];
    for (const js of sets) { const on = js.filter(d => C[d].st); if (!on.length) { L.push([js, 0, 0, js.map(d => [C[d].lo, 0])]); continue; }
      if (C[js[0]].T) { const { q, T } = C[js[0]], mp = new Map(), V = [], r = Uint32Array.from(q, v => { let w = mp.get(v); if (w === undefined) { mp.set(v, w = V.length); V.push(T[v]); } return w; }), w = out.refs(r), F = new Uint8Array(new Float32Array(V).buffer); for (let k = 0; k < 4; k++) out.add(Uint8Array.from(V, (v, i) => F[i * 4 + k])); L.push([js, V.length, w, 0]); continue; } const mp = new Map(), r = new Uint32Array(n), T = []; for (let i = 0; i < n; i++) { let q = ''; for (const d of on) q += String.fromCharCode(C[d].q[i] & 65535); let w = mp.get(q); if (w === undefined) { mp.set(q, w = T.length); T.push(i); } r[i] = w; }
      const dict = T.length < n * 0.5, w = dict ? out.refs(r) : 0; L.push([js, dict ? T.length : 0, w, js.map(d => out.put(dict && C[d].st ? { ...C[d], q: Uint16Array.from(T, i => C[d].q[i] & (C[d].bits === 8 ? 255 : 65535)) } : C[d].st ? { ...C[d], q: Uint16Array.from(C[d].q, v => v & (C[d].bits === 8 ? 255 : 65535)) } : C[d]))]); }
    h.a.push([k, k === 'normal' ? 4 : s, type, L]);
  });
  h.w = out.refs(X); if (ex) { h.fn = ex.length; let p = 0; const d = ex.map(i => { const v = i - p; p = i; return v; }); for (let k = 0; k < 3; k++) out.add(Uint8Array.from(d, v => v >>> 8 * k & 255)); for (let k = 0; k < 3; k++) out.add(Uint8Array.from(ex, i => ex.N[k].q[i] & 255)); }
  return h;
}
export const heights = () => APP.grounds().filter(g => g.id).map(g => [g.id, g.H, g.H0]);
