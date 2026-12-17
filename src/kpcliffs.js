// The Kangaroo Point cliffs: the old quarry face of Brisbane tuff above the river, the flat park and path at its foot, and the people there:
// walkers, cyclists, skaters, climbers on ropes, abseilers, and the kayaks of Riverlife on the water.
import * as THREE from 'three';
import { Kit, mix, clamp } from './tipkit.js';
import { hAt, W, rng } from './world.js';
import { buildingUniforms } from './buildings.js';
import { makeLook, POSE } from './people.js';
import { treeGeo, treeMat, treeLow } from './trees.js';
import { river, riverMesh } from './riverboats.js';
import { LITE } from './device.js';

const AX = [[768, 2128], [766, 2250], [769, 2350], [772, 2450], [722, 2548], [692, 2650], [651, 2750], [603, 2858]], STEP = 4, BASE = 3.3, FADE = 26;
const PATHS = /^(cycleway|footway|path|steps|pedestrian)$/;
let L = null;      // the stations along the cliff: place, direction to the land, height of the top, how much of the cliff there is (fades out at the ends)
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const even = (a, n) => a.map((_, i) => { let s = 0, t = 0; for (let j = -n; j <= n; j++) { const k = i + j; if (k < 0 || k >= a.length) continue; const g = n + 1 - Math.abs(j); s += a[k] * g; t += g; } return s / t; });

// where a place is beside the cliff: s metres towards the land (negative: below the cliff)
function side(x, z) {
  let b = null, bd = 70 * 70; for (const q of L) { const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < bd) { bd = d; b = q; } } if (!b) return null;
  const s = (x - b.x) * b.nx + (z - b.z) * b.nz, al = -(x - b.x) * b.nz + (z - b.z) * b.nx; return Math.abs(al) > 9 ? null : { s, w: b.w, top: b.top, q: b };
}
const edge = q => { let s = -8; while (s > -62 && hAt(q.x + q.nx * s, q.z + q.nz * s) > 1.4) s -= 1; return s; };      // the river bank

export function prepKpcliffs(S) {
  if (!W.H) return;
  const P = []; for (let i = 1; i < AX.length; i++) { const a = AX[i - 1], b = AX[i], n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / STEP); for (let k = 0; k < n; k++) P.push([mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)]); } P.push(AX[AX.length - 1]);
  let X = even(P.map(p => p[0]), 8), Z = even(P.map(p => p[1]), 8); const n = P.length;
  const dirs = () => X.map((_, i) => { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), tx = X[b] - X[a], tz = Z[b] - Z[a], l = Math.hypot(tx, tz) || 1; return [tz / l, -tx / l]; });
  let N = dirs(); const mid = X.map((x, i) => { let c = 0, bd = 1e9; for (let s = -26; s <= 26; s++) { const a = hAt(x + N[i][0] * s, Z[i] + N[i][1] * s), b = hAt(x + N[i][0] * (s + 1), Z[i] + N[i][1] * (s + 1)); if (a < 13 && b >= 13 && Math.abs(s) < bd) { bd = Math.abs(s); c = s; } } return c; });
  const m2 = even(mid, 5); X = even(X.map((x, i) => x + N[i][0] * m2[i]), 3); Z = even(Z.map((z, i) => z + N[i][1] * m2[i]), 3); N = dirs();
  const top = even(X.map((x, i) => Math.max(hAt(x + N[i][0] * 12, Z[i] + N[i][1] * 12), hAt(x + N[i][0] * 16, Z[i] + N[i][1] * 16) - 0.5, 14)), 4); let d = 0;
  L = X.map((x, i) => { if (i) d += Math.hypot(x - X[i - 1], Z[i] - Z[i - 1]); return { x, z: Z[i], nx: N[i][0], nz: N[i][1], top: top[i], d, w: 1 }; }); L.len = d; for (const q of L) q.w = smooth(Math.min(q.d, d - q.d) / FADE);
  // the ground itself: flat below, level above, the step between them in one cell (the face is drawn in front of it)
  const m = W.meta;
  for (const H of new Set([W.H, W.H0])) for (let j = Math.floor((2100 - m.zmin) / m.cell); j < Math.ceil((2900 - m.zmin) / m.cell); j++) for (let i = Math.floor((540 - m.xmin) / m.cell); i < Math.ceil((830 - m.xmin) / m.cell); i++) {
    const q = side(m.xmin + i * m.cell, m.zmin + j * m.cell); if (!q || q.w <= 0) continue; const k = j * m.nx + i, h = H[k];
    if (q.s < 0) { if (q.s > -55 && !(h < 0.8 && q.s < -15) && h >= 0.1) H[k] = mix(h, clamp(h, BASE, BASE + 0.25), q.w * smooth((q.s + 55) / 12)); }
    else if (q.s < 24) H[k] = mix(h, Math.max(h, q.top), q.w * (1 - smooth((q.s - 13) / 11)));
  }
  // the paths of the map that ran over the old slope: new ones are built below
  for (const r of S.roads) if (PATHS.test(r.k) && !r.br) {
    let a = 0, b = 0; for (const p of r.p) { const q = p[1] > 2262 && p[1] < 2870 ? side(p[0], p[1]) : null; if (q && q.s > -60 && q.s < 5) a++; if (q && Math.abs(q.s) < 6) b++; }
    if (a > r.p.length * 0.45 && !(r.p[r.p.length - 1][1] > 2930 && r.k === 'cycleway') || b > 2) { r.k = 'none'; r.layer = -3; }
  }
  const foot = [], bank = []; for (const q of L) if (q.z > 2185) { foot.push([q.x - q.nx * 5, q.z - q.nz * 5]); const s = edge(q); bank.push([q.x + q.nx * (s + 2), q.z + q.nz * (s + 2)]); }
  S.areas.push({ k: 'park', n: '', p: foot.concat(bank.reverse()) });
}

// the rock: blocks between upright joints, with ledges, rust, lichen and dark wet streaks
function rockMaps() {
  const n = LITE ? 1024 : 2048, k = n / 2048, r = rng(411), C = document.createElement('canvas'), B = document.createElement('canvas'); C.width = C.height = B.width = B.height = n;
  const g = C.getContext('2d'), b = B.getContext('2d'); g.fillStyle = '#a08c7a'; g.fillRect(0, 0, n, n); b.fillStyle = '#808080'; b.fillRect(0, 0, n, n);
  const COL = ['176,154,134', '150,134,122', '168,140,112', '141,127,118', '183,160,140', '164,128,104', '138,122,108', '190,166,140'];
  // broad changes of colour first: pink-grey, buff and rust, in tall soft patches
  for (let i = 0; i < 260; i++) { const x = r() * n, y = r() * n, a = (60 + r() * 190) * k, e = a * (1.2 + r() * 1.6), c = COL[(r() * COL.length) | 0]; for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { if (x + ox + a < 0 || x + ox - a > n || y + oy + e < 0 || y + oy - e > n) continue; g.save(); g.translate(x + ox, y + oy); g.scale(a, e); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(${c},0.55)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); } }
  for (let x = 0; x < n;) {
    const w = (46 + r() * 130) * k;
    for (let y = 0; y < n;) {
      const h = (60 + r() * 260) * k, c = `rgba(${COL[(r() * COL.length) | 0]},${0.1 + r() * 0.2})`, v = 100 + r() * 56 | 0, j = (r() - 0.5) * 14 * k, Q = [[x + j, y], [x + w + j * 0.4, y + (r() - 0.5) * 10 * k], [x + w - j, y + h], [x - j * 0.5, y + h + (r() - 0.5) * 12 * k]];
      for (const [G, f] of [[g, c], [b, `rgb(${v},${v},${v})`]]) for (const o of [-n, 0, n]) { if (x + o + w < -20 || x + o > n + 20) continue; G.fillStyle = f; G.beginPath(); Q.forEach((q, i) => G[i ? 'lineTo' : 'moveTo'](q[0] + o, q[1])); G.closePath(); G.fill(); } y += h;
    } x += w;
  }
  for (const [G, al, wd] of [[g, 0.5, 2.2], [b, 0.9, 4]]) {
    const q = rng(77); G.lineCap = 'round';
    for (let i = 0; i < 330; i++) {
      let x = q() * n, y = q() * n; const l = (120 + q() * 620) * k, up = q() < 0.74, pts = [[x, y]]; G.strokeStyle = `rgba(${G === g ? '46,38,32' : '20,20,20'},${al * (0.4 + q() * 0.6)})`; G.lineWidth = wd * k * (0.4 + q() * 1.3);
      for (let d = 0; d < l; d += 26 * k) { x += (up ? (q() - 0.5) * 9 : 26) * k; y += (up ? 26 : (q() - 0.5) * 12) * k; pts.push([x, y]); }
      for (const ox of [-n, 0, n]) for (const oy of [-n, 0]) { G.beginPath(); pts.forEach((p, j) => G[j ? 'lineTo' : 'moveTo'](p[0] + ox, p[1] + oy)); G.stroke(); }
    }
  }
  const blot = (c, m, w, h) => {
    for (let i = 0; i < m; i++) {
      const x = r() * n, y = r() * n, a = w * k * (0.4 + r()), e = h * k * (0.4 + r());
      for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { if (x + ox + a < 0 || x + ox - a > n || y + oy + e < 0 || y + oy - e > n) continue; g.save(); g.translate(x + ox, y + oy); g.scale(a, e); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, c); q.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); }
    }
  };
  blot('rgba(168,96,48,0.34)', 60, 110, 190); blot('rgba(206,168,118,0.34)', 60, 120, 150); blot('rgba(52,46,42,0.42)', 46, 40, 330); blot('rgba(94,104,74,0.30)', 60, 90, 70); blot('rgba(214,204,190,0.26)', 46, 70, 110);
  for (const G of [g, b]) { const I = G.getImageData(0, 0, n, n), d = I.data; let s = 99; for (let i = 0; i < d.length; i += 4) { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; const v = ((s >> 12) % 34) - 17; d[i] += v; d[i + 1] += v; d[i + 2] += v; } G.putImageData(I, 0, 0); }
  const T = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }; return [T(C, true), T(B)];
}

export function buildKpcliffs(APP) {
  if (!L) return;
  const { scene, camera } = APP, G = new THREE.Group(), r = rng(905), K = new Kit(), N = new Kit(), uN = buildingUniforms.uNight; G.name = 'kangaroo point cliffs';
  const at = d => { let i = clamp(Math.floor(d / L.len * (L.length - 1)), 0, L.length - 2); while (i < L.length - 2 && L[i + 1].d < d) i++; while (i > 0 && L[i].d > d) i--; const a = L[i], b = L[i + 1], f = clamp((d - a.d) / (b.d - a.d || 1), 0, 1), nx = mix(a.nx, b.nx, f), nz = mix(a.nz, b.nz, f), l = Math.hypot(nx, nz); return { x: mix(a.x, b.x, f), z: mix(a.z, b.z, f), nx: nx / l, nz: nz / l, top: mix(a.top, b.top, f), w: mix(a.w, b.w, f) }; };
  const P = (q, s) => [q.x + q.nx * s, q.z + q.nz * s];
  // ---- the face
  const h3 = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); }, ns = (a, b) => { const i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, x = u * u * (3 - 2 * u), y = v * v * (3 - 2 * v); return mix(mix(h3(i, j), h3(i + 1, j), x), mix(h3(i, j + 1), h3(i + 1, j + 1), x), y); };
  const rough = (d, h) => { const c = Math.floor(d / 3.1 + ns(d * 0.05, 3) * 2), bl = h3(c, Math.floor(h / (3 + 3 * h3(c, 9)))) * 0.75; return ns(d * 0.035, 1.5) * 2.4 + ns(d * 0.16, h * 0.1) * 1.1 + bl + ns(d * 0.8, h * 0.7) * 0.28; };      // how far the rock stands out
  const faceAt = (d, t) => { const q = at(d), y0 = hAt(...P(q, -9)) - 0.3, yt = hAt(...P(q, 7)) + 0.1, y = mix(y0, yt, t), e = Math.sin(Math.min(1, t * 1.02) * Math.PI), s = -5.6 + 1.9 * t + (1 - q.w) * 11 - rough(d, y) * (0.35 + 0.65 * Math.min(1, e * 2.2)) * q.w * (t > 0.97 ? 0.5 : 1); return [q.x + q.nx * s, y, q.z + q.nz * s, q]; };
  const [map, bump] = rockMaps(), mat = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 5, roughness: 0.95, vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = s => {      // lit from below at night
    s.uniforms.uNight = uN; s.vertexShader = 'varying float vHy;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHy = position.y;');
    s.fragmentShader = 'varying float vHy; uniform float uNight;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.82, 0.58) * uNight * 0.55 * exp(-max(0.0, vHy - 3.0) / 9.0);');
  }; mat.customProgramCacheKey = () => 'kpcliff';
  const DU = LITE ? 2 : 1, rows = LITE ? 14 : 24, piece = 96;
  for (let d0 = 0; d0 < L.len; d0 += piece) {
    const d1 = Math.min(L.len, d0 + piece), n = Math.max(1, Math.round((d1 - d0) / DU)), pos = [], uv = [], col = [], idx = [], m = rows + 1, edgeTop = [];
    for (let i = 0; i <= n; i++) {
      const d = mix(d0, d1, i / n);
      for (let j = 0; j < m; j++) {
        let p, v; if (j <= rows) { p = faceAt(d, j / rows); v = p[1]; if (j === rows) edgeTop.push([p[0], p[1], p[2]]); } else break;
        const k = 0.86 + 0.28 * ns(d * 0.06, v * 0.12), w = Math.min(1, 0.55 + (v - 2.5) * 0.12); pos.push(p[0], p[1], p[2]); uv.push(d / 23, v / 23); col.push(k * w * 1.04, k * w, k * w * 0.97);
      }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    for (let i = 0; i < n; i++) { const A = edgeTop[i], B = edgeTop[i + 1], qa = at(mix(d0, d1, i / n)), qb = at(mix(d0, d1, (i + 1) / n)), ya = hAt(...P(qa, 7)), yb = hAt(...P(qb, 7)), f = (q, o, y) => { const e = P(q, o); return [e[0], y, e[1]]; }, oa = -1.2 + (1 - qa.w) * 8, ob = -1.2 + (1 - qb.w) * 8; K.quad(A, B, f(qb, ob, yb + 0.16), f(qa, oa, ya + 0.16), 0x7d7a58); K.quad(f(qa, oa, ya + 0.16), f(qb, ob, yb + 0.16), f(qb, 7, yb + 0.03), f(qa, 7, ya + 0.03), 0x5f7d3a); }
    const me = new THREE.Mesh(g, mat); me.name = 'cliff face'; me.castShadow = me.receiveShadow = true; G.add(me);
  }
  // ---- plants on the ledges and along the top
  {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d');
    for (let i = 0; i < 520; i++) { const a = r() * 6.28, q = r() ** 0.8 * 118; g.save(); g.translate(128 + Math.cos(a) * q, 138 + Math.sin(a) * q * 0.8); g.rotate(r() * 6.28); g.fillStyle = `hsl(${82 + r() * 34},${34 + r() * 24}%,${17 + r() * 22}%)`; g.beginPath(); g.ellipse(0, 0, 13, 2.6, 0, 0, 7); g.fill(); g.restore(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const p = [], u = [], ix = [];
    for (let k = 0; k < 4; k++) { const a = k * 0.785, c = Math.cos(a) / 2, s = Math.sin(a) / 2, b = p.length / 3; p.push(-c, -0.2, -s, c, -0.2, s, c, 0.8, s, -c, 0.8, -s); u.push(0, 0, 1, 0, 1, 1, 0, 1); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); q.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); q.setIndex(ix);
    const n = LITE ? 200 : 520, me = new THREE.InstancedMesh(q, new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 }), n), O = new THREE.Object3D(), c = new THREE.Color();
    for (let i = 0; i < n; i++) { const up = r() < 0.62, d = 14 + r() * (L.len - 28), f = faceAt(d, up ? 0.985 : 0.04 + r() ** 1.6 * 0.9), s = (up ? 0.45 : 0.3) + r() ** 2 * (up ? 1.9 : 1.0); O.position.set(f[0], f[1], f[2]); O.rotation.set(0, r() * 6.28, 0); O.scale.set(s * 1.3, s, s * 1.3); O.updateMatrix(); me.setMatrixAt(i, O.matrix); me.setColorAt(i, c.setScalar(0.75 + r() * 0.5)); }
    me.name = 'cliff plants'; me.castShadow = true; G.add(me);
  }
  // ---- the flat path at the foot of the cliff, with a line down the middle
  const A0 = L.find(q => q.z > 2290).d, A1 = L.find(q => q.z > 2690)?.d ?? L.len, W2 = 2.4, line = [];
  { const T = []; for (let d = A0; d <= A1; d += 3) { const q = at(d); T.push([d, clamp(edge(q) + 6.5, -42, -12.5)]); } const s = even(T.map(t => t[1]), 9); T.forEach(([d], i) => { const p = P(at(d), s[i]); line.push({ x: p[0], z: p[1] }); }); for (let k = 5; k >= 0; k--) line.unshift({ x: mix(747, line[0].x, k / 6), z: mix(2270, line[0].z, k / 6) }); const e = line[line.length - 1]; for (let k = 1; k <= 4; k++) line.push({ x: mix(e.x, 660, k / 4), z: mix(e.z, 2695, k / 4) }); }
  { const X = even(line.map(q => q.x), 3), Z = even(line.map(q => q.z), 3); line.forEach((q, i) => { if (i > 2 && i < line.length - 3) { q.x = X[i]; q.z = Z[i]; } }); }
  let dl = 0; line.forEach((q, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; if (i) dl += Math.hypot(q.x - a.x, q.z - a.z); q.d = dl; q.tx = (b.x - a.x) / l; q.tz = (b.z - a.z) / l; });
  for (const q of line) q.y = Math.max(...[-W2, 0, W2].map(o => hAt(q.x + q.tz * o, q.z - q.tx * o))) + 0.07; { const y = even(line.map(q => q.y), 4); line.forEach((q, i) => { q.y = Math.max(q.y, y[i]); }); }
  const lp = (q, o, h = 0) => [q.x + q.tz * o, q.y + h, q.z - q.tx * o];
  const on = d => { d = clamp(d, 0, dl); let lo = 0, hi = line.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (line[m].d <= d) lo = m; else hi = m; } const a = line[lo], b = line[hi], f = (d - a.d) / (b.d - a.d || 1); return { x: mix(a.x, b.x, f), y: mix(a.y, b.y, f), z: mix(a.z, b.z, f), tx: mix(a.tx, b.tx, f), tz: mix(a.tz, b.tz, f) }; };
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i]; K.quad(lp(a, -W2), lp(b, -W2), lp(b, W2), lp(a, W2), i % 2 ? 0xb9b4a8 : 0xb3aea2); for (const s of [-1, 1]) K.quad(lp(a, s * W2), lp(b, s * W2), lp(b, s * (W2 + 0.25), -0.5), lp(a, s * (W2 + 0.25), -0.5), 0x8f8a7e);
    if (i % 3 === 1) K.quad(lp(a, -0.05, 0.015), lp(b, -0.05, 0.015), lp(b, 0.05, 0.015), lp(a, 0.05, 0.015), 0xe8e4d4);
  }
  // lamps, seats and picnic tables
  for (let d = 14, i = 0; d < dl - 10; d += 27, i++) {
    const q = on(d), p = lp(q, (i % 2 ? 1 : -1) * (W2 + 1.1)); K.tube([[p[0], p[1] - 0.6, p[2]], [p[0], p[1] + 4.4, p[2]]], [0.07, 0.05], 6, 0x3f464a); N.box(p[0], p[1] + 4.4, p[2], 0.36, 0.16, 0.36, 0, 0xfff0cf);
    if (i % 2) { const b = lp(on(d + 9), W2 + 1.6), yaw = Math.atan2(q.tx, q.tz); K.box(b[0], b[1] + 0.32, b[2], 0.45, 0.08, 1.8, yaw, 0x8a6a48); for (const e of [-0.7, 0.7]) K.box(b[0] + q.tx * e, b[1] - 0.4, b[2] + q.tz * e, 0.4, 0.72, 0.1, yaw, 0x6f7a7e); }
  }
  for (const d of [60, 170, 250, 330]) {
    if (d > dl - 12) continue; const q = on(d), p = lp(q, W2 + 6.5), y = hAt(p[0], p[2]), yaw = Math.atan2(q.tx, q.tz); if (Math.abs(y - q.y) > 1) continue;
    for (const [a, b] of [[-2, -1.6], [2, -1.6], [2, 1.6], [-2, 1.6]]) { const c = [p[0] + q.tz * b + q.tx * a, p[2] - q.tx * b + q.tz * a]; K.tube([[c[0], y - 0.3, c[1]], [c[0], y + 2.6, c[1]]], 0.07, 6, 0x56605f); }
    K.box(p[0], y + 2.6, p[2], 4.2, 0.14, 5.2, yaw, 0x5f7f86); K.box(p[0], y + 0.68, p[2], 0.8, 0.08, 1.9, yaw, 0x9a7a55); K.box(p[0], y, p[2], 0.12, 0.7, 1.3, yaw, 0x6a5238); for (const o of [-0.75, 0.75]) K.box(p[0] + q.tz * o, y + 0.42, p[2] - q.tx * o, 0.3, 0.06, 1.9, yaw, 0x9a7a55);
  }
  // ---- the railing along the top, and the steel stairs up the face
  { let a = null; for (let d = 14; d < L.len - 14; d += 2.6) { const q = at(d), p = P(q, 5.4), b = [p[0], hAt(...P(q, 7.5)) + 0.1, p[1]]; K.tube([[b[0], b[1] - 0.3, b[2]], [b[0], b[1] + 1.15, b[2]]], 0.035, 4, 0x4a5357); if (a) for (const h of [0.35, 0.75, 1.15]) K.tube([[a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]]], h > 1 ? 0.035 : 0.018, 4, 0x4a5357); a = b; } }
  const STAIR = L.find(q => q.z > 2480).d;
  {
    const q = at(STAIR), y0 = hAt(...P(q, -10)), y1 = hAt(...P(q, 7)) + 0.15, n = Math.max(2, Math.round((y1 - y0) / 2.9)), al = [-q.nz, q.nx], half = 3.6, S = 0x6f7a7e, T = 0x9aa2a5, s0 = -10.4, s1 = -9, p = (u, s, y) => [q.x + al[0] * u + q.nx * s, y, q.z + al[1] * u + q.nz * s], rail = (a, b) => { for (const h of [0.5, 1.0]) K.tube([[a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]]], 0.03, 4, 0xb9c0c2); };
    for (let i = 0; i < n; i++) {
      const ya = mix(y0, y1, i / n), yb = mix(y0, y1, (i + 1) / n), e = i % 2 ? 1 : -1, steps = 16;
      for (let k = 0; k < steps; k++) { const u0 = mix(e * half, -e * half, k / steps), u1 = mix(e * half, -e * half, (k + 1) / steps), y = mix(ya, yb, (k + 1) / steps); K.quad(p(u0, s0, y), p(u1, s0, y), p(u1, s1, y), p(u0, s1, y), T); }
      for (const s of [s0, s1]) { K.quad(p(e * half, s, ya - 0.25), p(-e * half, s, yb - 0.25), p(-e * half, s, yb + 0.05), p(e * half, s, ya + 0.05), S); rail(p(e * half, s, ya), p(-e * half, s, yb)); }
      K.quad(p(-e * half, s0, yb), p(-e * (half + 1.5), s0, yb), p(-e * (half + 1.5), s1, yb), p(-e * half, s1, yb), T); rail(p(-e * (half + 1.5), s0, yb), p(-e * (half + 1.5), s1, yb)); rail(p(-e * half, s0, yb), p(-e * (half + 1.5), s0, yb));
    }
    for (const u of [-half - 1.5, half + 1.5]) for (const s of [s0, s1]) K.tube([p(u, s, y0 - 0.5), p(u, s, y1 + 1)], 0.09, 5, S);
    const e = n % 2 ? 1 : -1; K.quad(p(e * half, s1, y1), p(e * (half + 1.5), s1, y1), p(e * (half + 1.5), 7, y1), p(e * half, 7, y1), T); rail(p(e * half, s1, y1), p(e * half, 5, y1)); rail(p(e * (half + 1.5), s1, y1), p(e * (half + 1.5), 5, y1));      // the bridge from the last landing to the top
  }
  for (let d = 20; d < L.len - 20; d += 24) { const q = at(d), p = P(q, -12.2), y = hAt(...p), yaw = Math.atan2(q.nx, q.nz); K.box(p[0], y - 0.1, p[1], 0.5, 0.35, 0.35, yaw, 0x33393c); N.box(p[0] + q.nx * 0.1, y + 0.26, p[1] + q.nz * 0.1, 0.4, 0.04, 0.2, yaw, 0xffe2b0); }      // floodlights at the foot
  // ---- trees of the park
  {
    const near = [], kinds = ['fig', 'tuckeroo', 'gum', 'poin'], list = kinds.map(() => []), roads = []; for (const o of APP.world.S.roads) if (/service|residential|cycleway|footway/.test(o.k)) for (let i = 1; i < o.p.length; i++) { const a = o.p[i - 1], b = o.p[i]; if (a[0] < 540 || a[0] > 800 || a[1] < 2170 || a[1] > 2910) continue; const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3) || 1; for (let j = 0; j <= n; j++) roads.push([mix(a[0], b[0], j / n), mix(a[1], b[1], j / n), o.w / 2 + 1.6]); }
    for (let i = 0, t = 0; i < (LITE ? 24 : 52) && t < 900; t++) { const d = 60 + r() * (L.len - 90), q = at(d), p = P(q, mix(edge(q) + 4, -19, r())); if (q.z < 2200 || hAt(...p) < 2.4 || Math.abs(d - STAIR) < 14 || line.some(l => Math.hypot(l.x - p[0], l.z - p[1]) < 4.2) || near.some(l => Math.hypot(l[0] - p[0], l[1] - p[1]) < 11) || roads.some(v => Math.hypot(v[0] - p[0], v[1] - p[1]) < v[2])) continue; near.push(p); list[(r() * 4) | 0].push([p[0], hAt(...p) - 0.15, p[1]]); i++; }
    const O = new THREE.Object3D(); list.forEach((a, k) => {
      if (!a.length) return; const g = treeGeo(kinds[k], 1), tm = treeMat(kinds[k]), m = new THREE.InstancedMesh(LITE ? treeLow(g) : g, tm, a.length); if (!g.boundingBox) g.computeBoundingBox(); const H = g.boundingBox.max.y;
      a.forEach((p, i) => { const h = [7, 6, 11, 5.5][k] * (0.8 + r() * 0.5) / H; O.position.set(...p); O.rotation.set(0, r() * 6.28, 0); O.scale.set(h, h, h); O.updateMatrix(); m.setMatrixAt(i, O.matrix); m.setColorAt(i, new THREE.Color().setHSL(0.27 + r() * 0.05, 0.42, 0.09 + r() * 0.05)); }); m.customDepthMaterial = tm.userData.depth; m.castShadow = m.receiveShadow = true; m.name = 'cliff park trees'; G.add(m);
    });
  }
  const std = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }); G.add(K.mesh(std, 'cliff path and rails')); const gl = N.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), 'cliff lamps', false); G.add(gl);

  // ---- bicycles, skateboards and ropes
  const cyc = new Kit(), F = 0xffffff;
  for (const z of [-0.52, 0.52]) { const R = []; for (let k = 0; k <= 18; k++) { const a = k / 18 * 6.2832; R.push([0, 0.34 + Math.cos(a) * 0.33, z + Math.sin(a) * 0.33]); } cyc.tube(R, 0.022, 5, 0x17181a); for (let k = 0; k < 6; k++) { const a = k * 0.5236, c = Math.cos(a) * 0.32, s = Math.sin(a) * 0.32; cyc.tube([[0.001, 0.34 + c, z + s], [0.001, 0.34 - c, z - s]], 0.004, 3, 0x9aa0a3); } }
  for (const t of [[[0, 0.34, -0.52], [0, 0.82, -0.2]], [[0, 0.82, -0.2], [0, 0.3, -0.02]], [[0, 0.3, -0.02], [0, 0.84, 0.36]], [[0, 0.8, -0.2], [0, 0.86, 0.36]], [[0, 0.34, -0.52], [0, 0.3, -0.02]], [[0, 0.95, 0.34], [0, 0.34, 0.52]]]) cyc.tube(t, 0.02, 5, F);
  cyc.tube([[-0.23, 1.0, 0.4], [0.23, 1.0, 0.4]], 0.016, 5, 0x222426); cyc.tube([[0, 0.8, -0.2], [0, 0.93, -0.22]], 0.015, 5, 0x888888); cyc.box(0, 0.92, -0.24, 0.14, 0.05, 0.26, 0, 0x1a1b1d); cyc.box(0, 0.27, 0, 0.3, 0.03, 0.07, 0, 0x333333);
  const skb = new Kit(); skb.box(0, 0.1, 0, 0.21, 0.025, 0.8, 0, 0x8a5a34); for (const z of [-0.26, 0.26]) for (const x of [-0.08, 0.08]) skb.box(x, 0.02, z, 0.04, 0.07, 0.07, 0, 0xe8e2d0);
  const inst = (g, m, n, name) => { const q = new THREE.InstancedMesh(g, m, n); q.frustumCulled = false; q.count = 0; q.name = name; G.add(q); return q; };
  const rope = inst(new THREE.CylinderGeometry(0.014, 0.014, 1, 4, 1).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ roughness: 0.8 }), 60, 'ropes');
  const look = () => { let o; do o = makeLook(r, 'park'); while (/suit|hivis|school/.test(o.kind || '')); return o; }, many = LITE ? 0.5 : 1, kc = new THREE.Color(), one = a => a[(r() * a.length) | 0];
  const walkers = [], riders = [], boards = [], climbs = [];
  for (let i = 0; i < 46 * many; i++) walkers.push({ L: look(), s: r() * dl, v: (1.05 + r() * 0.5) * (r() < 0.5 ? 1 : -1), o: 1.1 + r() * 0.9 });
  for (let i = 0; i < 18 * many; i++) riders.push({ L: look(), s: r() * dl, v: (4.2 + r() * 2.4) * (i % 2 ? 1 : -1), o: 0.75 + r() * 0.5, c: one([0xc8372c, 0x2460a8, 0x1f8a6a, 0xe0a020, 0x25282c, 0xd8dadb]) });
  for (let i = 0; i < 8 * many; i++) boards.push({ L: look(), s: r() * dl, v: (2.6 + r() * 1.3) * (i % 2 ? 1 : -1), o: 0.7 + r() * 0.6 });
  for (const u of [0.2, 0.22, 0.235, 0.25, 0.3, 0.315, 0.56, 0.575, 0.59, 0.605, 0.66, 0.675, 0.72, 0.735]) if (Math.abs(u * L.len - STAIR) > 13) climbs.push({ L: look(), B: look(), d: u * L.len + (r() - 0.5) * 3, t: r() * 90, v: 0.14 + r() * 0.08, c: one([0xe0372c, 0x2a7ad0, 0xe8b020, 0x3aa858, 0xd85aa0]), hi: 0.55 + r() * 0.38 });
  for (const u of [0.345, 0.36, 0.375, 0.78, 0.795]) if (Math.abs(u * L.len - STAIR) > 13) climbs.push({ L: look(), d: u * L.len, t: r() * 90, v: 0.32 + r() * 0.12, c: one([0xf0f0ea, 0xe86a20, 0x40b0d8]), down: true, hi: 1 });
  const bikes = inst(cyc.mesh(std, '').geometry, std, riders.length, 'park bicycles'), decks = inst(skb.mesh(std, '').geometry, std, boards.length, 'park skateboards'); bikes.castShadow = decks.castShadow = true; riders.forEach((p, i) => bikes.setColorAt(i, kc.setHex(p.c)));
  // ---- the kayaks from Riverlife: out from the pontoon, along the cliffs and back, in two groups
  const RIV = [[704, 2196], [680, 2206], [664, 2260], [668, 2340], [664, 2420], [634, 2500], [606, 2570], [566, 2650], [526, 2730], [498, 2740], [488, 2716], [526, 2650], [566, 2574], [598, 2500], [626, 2420], [632, 2340], [632, 2260], [656, 2206], [690, 2188]], ring = new THREE.CatmullRomCurve3(RIV.map(p => new THREE.Vector3(p[0], 0, p[1])), true), RL = ring.getLength(), kay = [];
  const KM = ['kayak1', 'kayak2', 'sup1'].filter(k => river.models?.[k]);
  if (river.ok && KM.length) {
    const list = []; for (let i = 0; i < 16 * many; i++) list.push({ k: i % 8 === 7 && KM[2] ? KM[2] : i % 3 === 2 && KM[1] ? KM[1] : KM[0], s: (i < 8 ? 0.08 : 0.55) * RL + (i % 8) * 8.5 + r() * 3, o: (i % 2 ? 1 : -1) * (1.5 + r() * 2.5), w: r() * 6 });
    for (const k of KM) { const a = list.filter(q => q.k === k); if (!a.length) continue; const m = riverMesh(scene, river.models[k], a.length, true); a.forEach((q, i) => m.setColorAt(i, kc.setHex(one([0xd8281e, 0xf08a12, 0xf2c81a, 0x1f8fd6, 0x8fce2a])))); kay.push({ m, a }); }
  }

  G.updateMatrixWorld(true); scene.add(G); const O = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(); let T = 0;
  const cord = (a, b, hex) => { if (rope.count >= 60) return; v0.set(...a); v1.set(...b).sub(v0); const l = v1.length() || 0.01; O.position.copy(v0); O.quaternion.setFromUnitVectors(up, v1.multiplyScalar(1 / l)); O.scale.set(1, l, 1); O.updateMatrix(); const i = rope.count++; rope.setMatrixAt(i, O.matrix); rope.setColorAt(i, kc.setHex(hex)); };
  const loop = p => { const d = ((p.s + T * Math.abs(p.v)) % dl + dl) % dl; return p.v > 0 ? d : dl - d; }, along = p => { const q = on(loop(p)), g = Math.sign(p.v); return [q.x + q.tz * p.o * g, q.y, q.z - q.tx * p.o * g, Math.atan2(q.tx * g, q.tz * g)]; };      // everybody keeps left
  const set = (m, i, x, y, z, w) => { O.position.set(x, y, z); O.rotation.set(0, w, 0); O.scale.set(1, 1, 1); O.updateMatrix(); m.setMatrixAt(i, O.matrix); };
  const tick = sdt => {
    T += sdt; const c = camera.position, far = Math.hypot(c.x - 700, c.z - 2480), folk = APP.life?.people?.folk, show = far < 1500 && !!folk && c.y < 900, n = uN.value > 0.5 ? 0.35 : 1;
    gl.material.color.setScalar(uN.value > 0.3 ? 1.7 : 0.8); bikes.visible = decks.visible = rope.visible = show;
    for (const { m, a } of kay) {
      m.visible = far < 2600 && uN.value < 0.5; if (!m.visible) continue;
      a.forEach((q, i) => {
        const u = (((q.s + T * 1.15) / RL) % 1 + 1) % 1, p = ring.getPointAt(u, v0), t = ring.getTangentAt(u, v1), x = p.x + t.z * q.o, z = p.z - t.x * q.o; O.position.set(x, 0.25 + Math.sin(T * 1.3 + q.w) * 0.03, z); O.rotation.set(0, Math.atan2(t.x, t.z) + Math.sin(T * 1.4 + q.w) * 0.05, Math.sin(T * 2.2 + q.w) * 0.04); O.scale.set(1, 1, 1); O.updateMatrix(); m.setMatrixAt(i, O.matrix);
        if (far < 700 && Math.random() < sdt * 0.5) APP.wakes?.ring(x - t.x * 1.6, 0.27, z - t.z * 1.6, 0.5, 0.5, t.x * 1.1, t.z * 1.1);
      }); m.instanceMatrix.needsUpdate = true; m.count = a.length;
    }
    if (!show) return; let k = 0;
    walkers.forEach((p, i) => { if (i >= walkers.length * n) return; const [x, y, z, w] = along(p); if (Math.hypot(x - c.x, z - c.z) < 420) folk.add(p.L, x, y + 0.02, z, w, POSE.walk, (T * Math.abs(p.v) * 4.8 / p.L.h + i) % 6.28319); });
    riders.forEach((p, i) => { if (i >= riders.length * n) return; const [x, y, z, w] = along(p); set(bikes, k++, x, y, z, w); folk.add(p.L, x - Math.sin(w) * 0.2, y + 0.02, z - Math.cos(w) * 0.2, w, POSE.cycle, (T * Math.abs(p.v) * 1.5 + i) % 6.28319); }); bikes.count = k; bikes.instanceMatrix.needsUpdate = true; k = 0;
    boards.forEach((p, i) => { if (i >= boards.length * n) return; const [x, y, z, w] = along(p); set(decks, k++, x, y, z, w); folk.add(p.L, x, y + 0.13, z, w + 1.25, POSE.skate, 0); }); decks.count = k; decks.instanceMatrix.needsUpdate = true;
    rope.count = 0; climbs.forEach((p, i) => {
      // up slowly, lowered quickly, a rest; an abseiler goes from the top to the bottom
      const up1 = p.hi * 20 / p.v, dn = p.hi * 20 / 0.9, t = (T + p.t * 3) % (p.down ? up1 + 14 : up1 + dn + 12), f = p.down ? 1 - clamp(t / up1, 0, 1) : t < up1 ? p.hi * t / up1 : p.hi * (1 - clamp((t - up1) / dn, 0, 1)), hang = p.down || t > up1, a = faceAt(p.d, clamp(f, 0.02, 0.96)), q = a[3]; if (Math.hypot(a[0] - c.x, a[2] - c.z) > 420) return;
      const w = Math.atan2(q.nx, q.nz), o = hang ? 0.62 : 0.34, x = a[0] - q.nx * o, z = a[2] - q.nz * o, top = P(q, -2.2), ty = hAt(...P(q, 7)) + 0.35;
      folk.add(p.L, x, a[1] - 0.2, z, w, hang ? POSE.abseil : POSE.climb, (T * (p.down ? 1.6 : 1.1) + i) % 6.28319); cord([x + q.nx * 0.16, a[1] + 0.85, z + q.nz * 0.16], [top[0], ty, top[1]], p.c);
      if (p.B) { const b = P(q, -11.2), y = hAt(...b); folk.add(p.B, b[0], y + 0.02, b[1], w, POSE.stand, 0); cord([b[0] + q.nx * 0.15, y + 1.0, b[1] + q.nz * 0.15], [top[0] + q.nz * 0.12, ty, top[1] - q.nx * 0.12], p.c); }
    });
    rope.instanceMatrix.needsUpdate = true; if (rope.instanceColor) rope.instanceColor.needsUpdate = true;
  };
  APP.kpcliffs = { G, tick, kay, line, len: L.len, at, climbs };
}
