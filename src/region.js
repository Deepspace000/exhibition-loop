// The rest of the region as a plain map around the suburbs that are built: land, sea and rivers, every suburb's border and name, and every railway line with its stations.
// The data come from OpenStreetMap through tools/make_region.py: data/region.json, data/region.webp, data/region.hgt.
import * as THREE from 'three';
import { hAt, inMap } from './world.js';

const FS = 50, SEA = 0.12; let J = null, G = null;      // FS: the finer step beside the built part
const ss = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const wide = (x, z) => { if (!G) return 0; const u = Math.max(0, Math.min(G.nx - 1.001, (x - G.x0) / G.c)), v = Math.max(0, Math.min(G.nz - 1.001, (z - G.z0) / G.c)), i = u | 0, j = v | 0, a = u - i, b = v - j, H = G.H, o = j * G.nx + i; return ((H[o] * (1 - a) + H[o + 1] * a) * (1 - b) + (H[o + G.nx] * (1 - a) + H[o + G.nx + 1] * a) * b) / 10; };
// the height of the ground anywhere, also outside the built part
export const landAt = (x, z) => region.over?.(x, z) ?? ground0(x, z);
const ground0 = (x, z) => !G || inMap(x, z) ? hAt(x, z) : Math.max(SEA, F ? surf(x, z) : wide(x, z));
// the height of the drawn ground itself: its triangles, coarse ones far out and small ones beside the built part
let F = null; export const fineAt = (x, z) => !!F && F.near.has(Math.floor((z - G.z0) / G.c) * G.nx + Math.floor((x - G.x0) / G.c));
export function surf(x, z) {
  const i = Math.max(0, Math.min(G.nx - 2, Math.floor((x - G.x0) / G.c))), j = Math.max(0, Math.min(G.nz - 2, Math.floor((z - G.z0) / G.c))), k = j * G.nx + i; let a, b, p, s, t, o;
  if (F && F.near.has(k)) { const u = (x - F.X0) / FS, v = (z - F.Z0) / FS, A = Math.floor(u), B = Math.floor(v); a = u - A; b = v - B; p = F.h(A, B); s = F.h(A + 1, B); t = F.h(A, B + 1); o = F.h(A + 1, B + 1); }
  else { a = (x - G.x0) / G.c - i; b = (z - G.z0) / G.c - j; const H = G.H; p = H[k] / 10; s = H[k + 1] / 10; t = H[k + G.nx] / 10; o = H[k + G.nx + 1] / 10; }
  return a + b <= 1 ? p + (s - p) * a + (t - p) * b : o + (t - o) * (1 - a) + (s - o) * (1 - b);
}
export const region = { get box() { return J?.box; }, get data() { return J; }, names: true };
export async function loadRegion(v = '') {
  const [j, h, map] = await Promise.all([fetch('data/region.json' + v).then(r => r.json()), fetch('data/region.hgt' + v).then(r => r.arrayBuffer()), new THREE.TextureLoader().loadAsync('data/region.webp' + v)]);
  const d = new DataView(h); G = { nx: d.getInt32(0, true), nz: d.getInt32(4, true), c: d.getInt32(8, true), H: new Int16Array(h, 16), x0: j.box[0], z0: j.box[1] }; for (let i = 0; i < G.H.length; i++) if (G.H[i] < 0) G.H[i] = SEA * 10; J = j; map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; region.map = map; return j;
}
// ---- the ground: steps of 250 m, and of 50 m beside the built part, where it meets the height of the edge
function ground(S) {
  const b = S.meta.bounds, X0 = Math.floor((b.xmin - 600 - G.x0) / G.c) * G.c + G.x0, Z0 = Math.floor((b.zmin - 600 - G.z0) / G.c) * G.c + G.z0, nx = Math.ceil((b.xmax + 600 - X0) / G.c) * (G.c / FS) + 1, nz = Math.ceil((b.zmax + 600 - Z0) / G.c) * (G.c / FS) + 1;
  const D = new Float32Array(nx * nz).fill(1e9), E = new Float32Array(nx * nz), at = (i, j) => j * nx + i, q = []; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (inMap(X0 + i * FS, Z0 + j * FS)) D[at(i, j)] = 0;
  for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = at(i, j); if (D[k]) continue; if (D[k - 1] && D[k + 1] && D[k - nx] && D[k + nx]) continue; if (D[k - 1] || D[k + 1] || D[k - nx] || D[k + nx]) { E[k] = hAt(X0 + i * FS, Z0 + j * FS); q.push(k); } }
  const dist = new Map(); for (let n = 0; n < q.length; n++) { const k = q[n], d = D[k]; if (d > 400) continue; const i = k % nx, j = (k - i) / nx; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + u, c = j + v; if (a < 0 || c < 0 || a >= nx || c >= nz) continue; const m = at(a, c); if (D[m] > d + FS) { D[m] = d + FS; E[m] = E[k]; q.push(m); } } } void dist;
  const P = [], UV = [], I = [], w = (G.nx - 1) * G.c, h = (G.nz - 1) * G.c, push = (x, y, z) => { P.push(x, y, z); UV.push((x - G.x0) / w, (z - G.z0) / h); return P.length / 3 - 1; }, coarse = new Map(), fine = new Map();
  const cn = (i, j) => { const k = j * G.nx + i; let n = coarse.get(k); if (n === undefined) coarse.set(k, n = push(G.x0 + i * G.c, G.H[k] / 10, G.z0 + j * G.c)); return n; };
  const fh = (i, j) => { const k = at(i, j), x = X0 + i * FS, z = Z0 + j * FS, d = D[k], r = wide(x, z); return d === 0 ? Math.min(E[k] || 1e9, hAt(x, z)) - 1.5 : d > 320 ? r : E[k] < 0.5 && r < 2 ? r : THREE.MathUtils.lerp(Math.max(E[k], SEA) - 0.2, r, ss(0, 300, d)); }, fn = (i, j) => { const k = at(i, j); let n = fine.get(k); if (n === undefined) fine.set(k, n = push(X0 + i * FS, fh(i, j), Z0 + j * FS)); return n; };
  F = { X0, Z0, h: fh, near: new Set() };
  const R = G.c / FS; for (let j = 0; j < G.nz - 1; j++) for (let i = 0; i < G.nx - 1; i++) {
    const a = Math.round((G.x0 + i * G.c - X0) / FS), c = Math.round((G.z0 + j * G.c - Z0) / FS); let near = false; if (a >= 0 && c >= 0 && a + R < nx && c + R < nz) for (let v = 0; v <= R && !near; v++) for (let u = 0; u <= R; u++) if (D[at(a + u, c + v)] <= 320) { near = true; break; }
    if (!near) { const p = cn(i, j), s = cn(i + 1, j), t = cn(i, j + 1), o = cn(i + 1, j + 1); I.push(p, t, s, s, t, o); continue; }
    F.near.add(j * G.nx + i); for (let v = 0; v < R; v++) for (let u = 0; u < R; u++) { const A = a + u, B = c + v, z = (x, y) => D[at(x, y)] === 0 && !(E[at(x, y)]); if (z(A, B) && z(A + 1, B) && z(A, B + 1) && z(A + 1, B + 1)) continue; const p = fn(A, B), s = fn(A + 1, B), t = fn(A, B + 1), o = fn(A + 1, B + 1); I.push(p, t, s, s, t, o); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(new THREE.Uint32BufferAttribute(I, 1)); g.computeVertexNormals(); return g;
}
// ---- strips that keep the same width on the screen. Over the built part they show only from high up.
export const uni = { uMor: { value: new THREE.Vector4() }, uMorOn: { value: 0 }, uPort: { value: new THREE.Vector4() }, uPortM: { value: null }, uPortOn: { value: 0 }, uCoot: { value: new THREE.Vector4() }, uCootM: { value: null }, uCootOn: { value: 0 }, uHigh: { value: 0 }, uNight: { value: 0 } };
function strip(list, k, lo, hi, up, order) {
  const P = [], N = [], C = [], I = [], col = new THREE.Color();
  for (const [pts, hex] of list) {
    const Q = []; for (let i = 0; i < pts.length; i++) { if (i) { const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / 220); for (let s = 1; s < n; s++) Q.push([a[0] + (b[0] - a[0]) * s / n, a[1] + (b[1] - a[1]) * s / n]); } Q.push(pts[i]); }
    col.set(hex).multiplyScalar(1.9); const o = P.length / 3, n = Q.length;
    for (let i = 0; i < n; i++) { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = Q[i][0], z = Q[i][1], y = landAt(x, z) + up, inn = inMap(x, z) ? 1 : 0; for (const s of [-1, 1]) { P.push(x, y, z); N.push(-(b[1] - a[1]) / l * s, (b[0] - a[0]) / l * s, inn); C.push(col.r, col.g, col.b); } if (i) { const q = o + i * 2; I.push(q - 2, q - 1, q, q, q - 1, q + 1); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('side', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(P.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(I, 1) : new THREE.Uint16BufferAttribute(I, 1));
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 - order, polygonOffsetUnits: -40 * order }), w = v => v.toFixed(5);
  m.onBeforeCompile = s => { Object.assign(s.uniforms, uni); s.vertexShader = 'attribute vec3 side; uniform float uHigh; varying float vIn; varying vec2 vMw;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n float dd = distance(cameraPosition, position), ww = clamp(dd * ${w(k)}, ${w(lo)}, ${w(hi)}); transformed.xz += side.xy * ww; transformed.y += dd * 0.002; vIn = mix(1.0, uHigh, side.z); vMw = position.xz;`); s.fragmentShader = 'varying float vIn; varying vec2 vMw; uniform vec4 uMor, uPort; uniform float uMorOn, uPortOn; uniform sampler2D uPortM, uCootM; uniform vec4 uCoot; uniform float uCootOn; uniform float uNight;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n if (vIn < 0.02) discard; if (uPortOn > 0.5) { vec2 pq = (vMw - uPort.xy) * uPort.zw; if (pq.x > 0.0 && pq.y > 0.0 && pq.x < 1.0 && pq.y < 1.0 && texture2D(uPortM, pq).r > 0.5) discard; } if (uCootOn > 0.5) { vec2 cq = (vMw - uCoot.xy) * uCoot.zw; if (cq.x > 0.0 && cq.y > 0.0 && cq.x < 1.0 && cq.y < 1.0 && texture2D(uCootM, cq).r > 0.5) discard; } if (uMorOn > 0.5 && all(lessThan(abs(vMw - uMor.xy), uMor.zw - 1700.0))) discard; diffuseColor.a *= vIn; diffuseColor.rgb *= mix(1.0, ${order === 2 ? '0.14' : '0.5'}, uNight);`); };
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; return o;
}
const WATERS = [['Moreton Bay', 22000, -14000, 1], ['Coral Sea', 49500, -34000, 1], ['Deception Bay', 4200, -32500, 0], ['Bramble Bay', 5200, -15500, 0], ['Waterloo Bay', 17500, -2300, 0]], ISLES = [['Bribie Island', 11500, -51000], ['St Helena Island', 20300, -7500], ['Green Island', 23200, -3300], ['Mud Island', 22300, -13200], ['Peel Island', 32200, 5200]];
export function buildRegion(scene, S, APP) {
  const root = new THREE.Group(); root.name = 'region'; const mat = new THREE.MeshStandardMaterial({ map: region.map, roughness: 1, blending: THREE.CustomBlending, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 });      // (blending: where Moreton Island's own sea begins this ground fades out over it)
  mat.onBeforeCompile = s => { Object.assign(s.uniforms, { uMor: uni.uMor, uMorOn: uni.uMorOn, uPort: uni.uPort, uPortM: uni.uPortM, uPortOn: uni.uPortOn, uCoot: uni.uCoot, uCootM: uni.uCootM, uCootOn: uni.uCootOn }); s.vertexShader = 'varying vec2 vMw;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMw = position.xz;'); s.fragmentShader = 'uniform vec4 uMor, uPort; uniform float uMorOn, uPortOn; uniform sampler2D uPortM, uCootM; uniform vec4 uCoot; uniform float uCootOn; varying vec2 vMw;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n if (uPortOn > 0.5) { vec2 pq = (vMw - uPort.xy) * uPort.zw; if (pq.x > 0.0 && pq.y > 0.0 && pq.x < 1.0 && pq.y < 1.0 && texture2D(uPortM, pq).r > 0.5) discard; } if (uCootOn > 0.5) { vec2 cq = (vMw - uCoot.xy) * uCoot.zw; if (cq.x > 0.0 && cq.y > 0.0 && cq.x < 1.0 && cq.y < 1.0 && texture2D(uCootM, cq).r > 0.5) discard; } if (uMorOn > 0.5) { vec2 mq = uMor.zw - abs(vMw - uMor.xy); float mt = min(1.0, smoothstep(200.0, 3200.0, min(mq.x, mq.y)) / 0.8); mt = mt * mt * (3.0 - 2.0 * mt); if (mt > 0.996) discard; diffuseColor.a = 1.0 - mt; }').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(1.0, 0.5, smoothstep(0.02, 0.09, diffuseColor.b - diffuseColor.r));'); };
  const gr = new THREE.Mesh(ground(S), mat); gr.name = 'region ground'; gr.receiveShadow = false; root.add(gr);
  const edge = strip(J.borders.map(p => [p, 0xf3ead0]), 0.0008, 1.4, 60, 1.5, 2); edge.material.opacity = 0.8; edge.name = 'suburb borders';
  const back = strip(J.lines.flatMap(l => l[2].map(p => [p, 0xffffff])), 0.0078, 9, 800, 2.2, 3), rail = strip(J.lines.flatMap(l => l[2].map(p => [p, l[1]])), 0.0056, 6, 580, 2.6, 4); back.name = 'railway lines edge'; rail.name = 'railway lines'; root.add(edge, back, rail); root.traverse(o => { o.matrixAutoUpdate = false; }); scene.add(root); region.root = root;
  // ---- the names, written over the picture: the largest first, and never one across another
  const cv = document.createElement('canvas'); cv.id = 'names'; document.getElementById('labels').before(cv); const c = cv.getContext('2d'), v = new THREE.Vector3(), last = new THREE.Matrix4(); let W = 0, H = 0, wait = 0, on = null;
  const A = []; for (const [n, x, z, big] of WATERS) A.push({ n, x, z, y: 1, t: big ? 'sea' : 'bay', r: big ? 9000 : 3000, p: big ? 9e9 : 6e7 }); for (const [n, x, z] of ISLES) A.push({ n, x, z, y: 6, t: 'isle', r: 1500, p: 5e7 });
  for (const [n, x, z, ha] of J.suburbs) A.push({ n, x, z, y: landAt(x, z) + 12, t: 'sub', r: Math.sqrt(ha * 1e4) / 2, p: ha * 1e4, inn: inMap(x, z) }); for (const [n, x, z, l] of J.stations) A.push({ n, x, z, y: landAt(x, z) + 6, t: 'stn', r: 420, p: 3e7, inn: inMap(x, z), hex: J.lines[l[0]][1] });
  A.sort((a, b) => b.p - a.p); region.at = (x, z) => { let b = null, bd = 1e12; for (const q of J.suburbs) { const d = Math.hypot(q[1] - x, q[2] - z) - Math.sqrt(q[3] * 1e4) / 2; if (d < bd) { bd = d; b = q[0]; } } return b; };
  region.addNames = L => { for (const [n, x, z] of L) if (!A.some(q => q.n === n)) A.push({ n, x, z, y: landAt(x, z) + 30, t: 'sub', r: 420, p: 4e5 }); for (const q of A) if (region.over?.(q.x, q.z) != null) q.y = landAt(q.x, q.z) + 30; };
  const draw = () => {
    const cam = APP.camera, k = Math.min(2, devicePixelRatio || 1); if (W !== innerWidth || H !== innerHeight) { W = innerWidth; H = innerHeight; cv.width = W * k; cv.height = H * k; } c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, H); if (!on) return;
    const p = cam.position, hi = p.y - landAt(p.x, p.z), f = H / 2 / Math.tan(cam.fov * Math.PI / 360), boxes = [], free = (x0, y0, x1, y1) => { for (const b of boxes) if (x0 < b[2] && x1 > b[0] && y0 < b[3] && y1 > b[1]) return false; boxes.push([x0, y0, x1, y1]); return true; }; let n = 0; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    for (const q of A) {
      if (q.inn && hi < (q.t === 'stn' ? 900 : 450)) continue; const d = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z), px = q.r * f / d; if (px < (q.t === 'stn' ? 7 : 15) || d > 160000 || hi < 700 && d > 7000 + hi * 30) continue; v.set(q.x, q.y, q.z).project(cam); if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) continue; const x = (v.x + 1) * W / 2, y = (1 - v.y) * H / 2;
      if (q.t === 'stn') { const r = Math.max(2.6, Math.min(5.5, px * 0.2)); c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = '#fff'; c.fill(); c.lineWidth = r * 0.55; c.strokeStyle = q.hex; c.stroke(); if (px < 17) continue; c.font = '600 11px system-ui, sans-serif'; const w = c.measureText(q.n).width; if (!free(x + 5, y - 7, x + 13 + w, y + 7)) continue; c.textAlign = 'left'; c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.85)'; c.strokeText(q.n, x + 9, y); c.fillStyle = '#16212b'; c.fillText(q.n, x + 9, y); c.textAlign = 'center'; }
      else { const sea = q.t === 'sea' || q.t === 'bay', sz = q.t === 'sea' ? Math.min(30, 14 + px / 60) : Math.max(10.5, Math.min(sea ? 18 : 17, 8 + px * 0.06)); c.font = `${sea ? 'italic 500' : '600'} ${sz.toFixed(1)}px system-ui, sans-serif`; const w = c.measureText(q.n).width / 2 + 3; if (!free(x - w, y - sz * 0.65, x + w, y + sz * 0.65)) continue; c.lineWidth = 3.4; c.strokeStyle = sea ? 'rgba(20,60,86,.55)' : 'rgba(18,28,22,.72)'; c.strokeText(q.n, x, y); c.fillStyle = sea ? '#cfe6f2' : '#fff'; c.fillText(q.n, x, y); }
      if (++n > 170) break;
    }
    region.roadNames?.(c, cam, hi, W, H, free);
  };
  region.update = night => { const cam = APP.camera, p = cam.position, hi = p.y - landAt(p.x, p.z); uni.uHigh.value = ss(2200, 4200, hi); uni.uNight.value = night; edge.material.opacity = 0.28 + 0.52 * ss(700, 2600, hi); const mode = APP.views?.mode, show = region.names && (!mode || mode === 'orbit') && !APP.ride?.now && !document.body.classList.contains('menu-open'); wait--; if (show === on && wait > 0 && last.equals(cam.matrixWorld)) return; on = show; wait = 40; last.copy(cam.matrixWorld); draw(); };
  return region;
}
