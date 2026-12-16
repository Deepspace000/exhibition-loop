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
const SQ = 800, sq = (x, z) => Math.floor(x / SQ) + ',' + Math.floor(z / SQ), MOVING = /^(birds|ibis|buses|boat-|signal-lamps|planes|terrain|green-grove|platforms|water|pools)/;
const pix = new Map(); const look = t => { const im = t?.image; if (!im || !im.width) return ''; let k = pix.get(im); if (k === undefined) { try { const c = document.createElement('canvas'); c.width = c.height = 48; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, 48, 48); k = hash(g.getImageData(0, 0, 48, 48).data.join()); } catch { k = '?'; } pix.set(im, k); } return k; };
const full = new Map(), fullSig = m => { let k = full.get(m); if (k === undefined) full.set(m, k = matSig(m) + '#' + look(m.map) + '#' + look(m.emissiveMap)); return k; };
const geoOf = o => o._tile?.full || o.geometry, stat = o => o.isMesh && !o.isSkinnedMesh && !o.children.length && !Array.isArray(o.material) && !MOVING.test(o.name);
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
// everything the railway-only world already has inside these squares
export function have(scene, squares, later) {
  const S = new Set(squares), R = boxOf(S), K = []; const take = o => { if (stat(o) && inside(o, R)) elements(o, (i, k, x, z) => { if (S.has(sq(x, z))) K.push(k); }); };
  const on = APP.squares.list(); for (const o of scene.children) if (!o.userData.sq || !/,/.test(o.userData.sq) || S.has(o.userData.sq)) take(o);
  for (const k of squares) if (!on.has(k) && later(k)) { for (const o of APP.squares.build(k)) take(o); APP.squares.remove(k); } return new Float64Array(K);
}
// ---- writing numbers
class Out { constructor() { this.p = []; this.n = 0; } add(b) { this.p.push(b); this.n += b.length; }
  u8(v) { const o = new Uint8Array(v.length); let p = 0; for (let i = 0; i < v.length; i++) { o[i] = v[i] - p & 255; p = v[i]; } this.add(o); }
  u16(v) { const n = v.length, o = new Uint8Array(n * 2); let p = 0; for (let i = 0; i < n; i++) { const d = v[i] - p & 65535; o[i] = d & 255; o[n + i] = d >> 8; p = v[i]; } this.add(o); }
  col(v, bits = 16, fine = 0) { let lo = Infinity, hi = -Infinity; for (const x of v) { if (x < lo) lo = x; if (x > hi) hi = x; } if (hi - lo < 1e-7) return [lo, 0, 0]; const top = bits === 8 ? 255 : 65535, st = Math.max((hi - lo) / top, fine), q = new Uint16Array(v.length); for (let i = 0; i < v.length; i++) q[i] = Math.round((v[i] - lo) / st); this['u' + bits](q); return [lo, st, bits]; } }
const deflate = async p => new Uint8Array(await new Response(new Blob(p).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
const KEEPU = ['cuttable', 'kind', 'per', 'reflect', 'fade'];
export function maker(scene, squares, has, cards, later) {
  const S = new Set(squares), R = boxOf(S), H = new Set(has), kitB = kit(scene), buckets = new Map(), own = new Map(), lost = {}, stats = {}, done = new Map();
  const matKey = o => { const s = fullSig(o.material), A = cards[o.name]; if (!A) return null; const B = kitB[o.name].m.filter(m => fullSig(m) === s), L = A.m.map((q, i) => q === s ? i : -1).filter(i => i >= 0); if (!L.length) return null; return L[Math.min(L.length - 1, Math.max(0, B.indexOf(o.material)))]; };
  const take = o => {
    if (!stat(o) || !inside(o, R)) return; let m = done.get(o.material.id + o.name), g = null; const A = cards[o.name];
    if (m === undefined) { m = matKey(o); if (m === null) { if (A && o.material.map?.image?.width > 1) { const id = hash(fullSig(o.material)), base = A.m.findIndex(q => q.split('|')[0] === o.material.type && q.split('#')[0].replace(/\d+,\d+/g, '') === matSig(o.material).replace(/\d+,\d+/g, '')); own.set(id, o.material); m = [Math.max(0, base), id]; } else { lost[o.name + ' ' + matSig(o.material).slice(0, 60)] = (lost[o.name + ' ' + matSig(o.material).slice(0, 60)] || 0) + 1; } } done.set(o.material.id + o.name, m); } if (m === null) return;
    if (o.isInstancedMesh) { g = A.g.indexOf(geoSig(geoOf(o))); if (g < 0) { lost['shape ' + o.name] = 1; return; } }
    const L = new Map(); elements(o, (i, k, x, z) => { const q = sq(x, z); if (!S.has(q) || H.has(k)) return; let l = L.get(q); if (!l) L.set(q, l = []); l.push(i); });
    for (const [q, l] of L) { const u = {}; for (const k of KEEPU) if (o.userData[k] !== undefined) u[k] = o.userData[k]; if (o.userData.band) u.band = { at: o.userData.band.at, far: o.userData.band.far }; const key = [o.name, JSON.stringify(m), g, o.receiveShadow, o.isInstancedMesh ? !!o.instanceColor : Object.entries(o.geometry.attributes).map(([k, a]) => k + a.itemSize).join(), JSON.stringify(u)].join('|'); let B = buckets.get(q); if (!B) buckets.set(q, B = new Map()); let b = B.get(key); if (!b) B.set(key, b = { o, m, g, u, parts: [] }); b.parts.push([o, l]); }
  };
  for (const o of scene.children) if (!/,/.test(o.userData.sq || '') || S.has(o.userData.sq)) take(o);
  const on = new Set(APP.squares.list().keys());
  return {
    squares, lost, stats, get own() { return [...own.keys()]; }, sheetIds: () => [...own.keys()],
    async make(k) {
      let made = null; if (!on.has(k) && later(k)) { made = APP.squares.build(k); const K = kit(scene); for (const n in K) kitB[n] = K[n]; for (const o of made) take(o); }
      const B = buckets.get(k), out = new Out(), M = []; if (B) for (const b of [...B.values()].sort((a, c) => a.o.name < c.o.name ? -1 : a.o.name > c.o.name ? 1 : 0)) { const n0 = out.n, h = b.g !== null ? copies(b, out) : mesh(b, out); if (h) { M.push(h); const s = stats[b.o.name] || (stats[b.o.name] = [0, 0]); s[0] += h.c; s[1] += out.n - n0; } }
      if (made) APP.squares.remove(k); buckets.delete(k); if (!M.length) return null;
      const h = new TextEncoder().encode(JSON.stringify({ k, m: M }, (a, v) => typeof v === 'number' ? +v.toPrecision(9) : v)), n = new Uint8Array(4); new DataView(n.buffer).setUint32(0, h.length, true); const z = await deflate([n, h, ...out.p]); let s = ''; for (let i = 0; i < z.length; i += 32768) s += String.fromCharCode(...z.subarray(i, i + 32768)); return btoa(s);
    },
    async sheet(id) { const m = own.get(id), im = t => { const c = document.createElement('canvas'); c.width = t.image.width; c.height = t.image.height; c.getContext('2d').drawImage(t.image, 0, 0); return c.toDataURL('image/png').split(',')[1]; }; return [im(m.map), m.emissiveMap?.image?.width > 1 ? im(m.emissiveMap) : null]; }
  };
}
const flags = o => (o.castShadow || /^(power-poles|kerb-(paint|dark))/.test(o.name) ? 1 : 0) | (o.receiveShadow ? 2 : 0);
function copies(b, out) {
  const n = b.parts.reduce((a, p) => a + p[1].length, 0), M = new Float32Array(n * 16), C = b.o.instanceColor ? new Float32Array(n * 3) : null; let j = 0;
  const all = []; for (const [o, l] of b.parts) for (const i of l) all.push([o, i]); all.sort((p, q) => { const a = p[0].instanceMatrix.array, c = q[0].instanceMatrix.array, x = p[1] * 16, y = q[1] * 16; return Math.floor(a[x + 12] / 25) - Math.floor(c[y + 12] / 25) || a[x + 14] - c[y + 14]; });
  for (const [o, i] of all) { M.set(o.instanceMatrix.array.subarray(i * 16, i * 16 + 16), j * 16); if (C) C.set(o.instanceColor.array.subarray(i * 3, i * 3 + 3), j * 3); j++; }
  let up = true; for (let i = 0; i < n && up; i++) { const e = i * 16; up = Math.abs(M[e + 1]) + Math.abs(M[e + 4]) + Math.abs(M[e + 6]) + Math.abs(M[e + 9]) < 1e-4 && Math.abs(M[e] * M[e + 8] + M[e + 2] * M[e + 10]) < 1e-3 * Math.hypot(M[e], M[e + 2]) * Math.hypot(M[e + 8], M[e + 10]) + 1e-9; }
  const c = f => { const v = new Float32Array(n); for (let i = 0; i < n; i++) v[i] = f(i * 16); return v; }, rough = /^green-|^island trees/.test(b.o.name) ? 8 : 16, q = [c(e => M[e + 12]), c(e => M[e + 13]), c(e => M[e + 14])].map(v => out.col(v, 16, 0.004));
  if (up) { const A = c(e => Math.atan2(-M[e + 2], M[e])); q.push(out.col(A, rough), out.col(c(e => Math.hypot(M[e], M[e + 2])), rough), out.col(c(e => M[e + 5]), rough)); const s = c(e => { const a = Math.atan2(-M[e + 2], M[e]); return M[e + 8] * Math.sin(a) + M[e + 10] * Math.cos(a); }); q.push(out.col(s, rough)); } else for (let j = 0; j < 9; j++) q.push(out.col(c(e => M[e + (j / 3 | 0) * 4 + j % 3])));
  const h = { n: b.o.name, m: b.m, g: b.g, c: n, i: up ? 'y' : 'm', q, f: flags(b.o), u: b.u }; if (b.o.renderOrder) h.r = b.o.renderOrder; if (C) h.k = [0, 1, 2].map(j => { const v = new Float32Array(n); for (let i = 0; i < n; i++) v[i] = C[i * 3 + j]; return out.col(v, 8); }); return h;
}
function mesh(b, out) {
  const at = Object.entries(b.o.geometry.attributes).map(([k, a]) => [k, a.itemSize]), src = [], I = []; at.sort((a, c) => (c[0] === 'position') - (a[0] === 'position')); let hw = 0;
  for (const [o, l] of b.parts) { const ix = o.geometry.index, use = new Map(), p = o.geometry.attributes.position; for (const t of l) for (let k = 0; k < 3; k++) { const v = ix ? ix.getX(t + k) : t + k; let w = use.get(v); if (w === undefined) { use.set(v, w = src.length); src.push([o, v]); } I.push(w); } }
  // points that are the same in everything become one
  const key = new Map(), re = new Uint32Array(src.length), keep = [], comp = at.map(([k, s]) => { const v = []; for (let j = 0; j < s; j++) { const c = new Float32Array(src.length); for (let i = 0; i < src.length; i++) { const a = src[i][0].geometry.attributes[k]; c[i] = a.getComponent(src[i][1], j); } v.push(c); } return v; });
  for (const p of new Set(b.parts.map(p => p[0]))) if (p.matrixWorld.elements.some((v, i) => v !== (i % 5 ? 0 : 1))) { const P = comp[0], N = comp[at.findIndex(a => a[0] === 'normal')], nm = new THREE.Matrix3().getNormalMatrix(p.matrixWorld); for (let i = 0; i < src.length; i++) if (src[i][0] === p) { V.set(P[0][i], P[1][i], P[2][i]).applyMatrix4(p.matrixWorld); P[0][i] = V.x; P[1][i] = V.y; P[2][i] = V.z; if (N) { V.set(N[0][i], N[1][i], N[2][i]).applyMatrix3(nm).normalize(); N[0][i] = V.x; N[1][i] = V.y; N[2][i] = V.z; } } }
  for (let i = 0; i < src.length; i++) { let s = ''; for (const v of comp) for (const c of v) s += Math.round(c[i] * 1000) + ','; let w = key.get(s); if (w === undefined) { key.set(s, w = keep.length); keep.push(i); } re[i] = w; }
  // numbered in the order the triangles use them
  const ord = new Int32Array(keep.length).fill(-1), seq = [], X = new Uint32Array(I.length); let nx = 0; for (let i = 0; i < I.length; i++) { const w = re[I[i]]; if (ord[w] < 0) { ord[w] = nx++; seq.push(keep[w]); } X[i] = ord[w]; }
  const n = nx, a = at.map(([k, s], j) => { const v = comp[j].slice(0, s); if (k === 'normal') { for (let d = 0; d < 4; d++) { const c = new Uint8Array(n); if (d < 3) for (let i = 0; i < n; i++) c[i] = Math.round(Math.max(-1, Math.min(1, v[d][seq[i]])) * 127) & 255; out.u8(c); } return [k, 4, 'i8']; }
    const A = b.o.geometry.attributes[k]; if (A.normalized && A.array instanceof Uint8Array) { for (let d = 0; d < s; d++) { const c = new Uint8Array(n); for (let i = 0; i < n; i++) c[i] = Math.round(v[d][seq[i]] * 255); out.u8(c); } return [k, s, 'u8']; }
    return [k, s, 'f', v.map(c => { const q = new Float32Array(n); for (let i = 0; i < n; i++) q[i] = c[seq[i]]; return out.col(q, 16, k === 'position' ? 0.004 : 0); })]; });
  const D = new Uint32Array(X.length); let mx = 0; for (let i = 0; i < X.length; i++) { D[i] = hw - X[i]; if (!D[i]) hw++; if (D[i] > mx) mx = D[i]; } const w = mx < 256 ? 1 : mx < 65536 ? 2 : mx < 16777216 ? 3 : 4; for (let k = 0; k < w; k++) { const o = new Uint8Array(X.length); for (let i = 0; i < X.length; i++) o[i] = D[i] >>> 8 * k & 255; out.add(o); }
  const h = { n: b.o.name, m: b.m, c: n, x: X.length, w, a, f: flags(b.o), u: b.u }; if (b.o.renderOrder) h.r = b.o.renderOrder; return h;
}
export const heights = () => APP.grounds().filter(g => g.id).map(g => [g.id, g.H, g.H0]);
