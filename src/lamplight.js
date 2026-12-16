// The light that street lamps throw on the ground, the cars and the people under them. All lamps are drawn once into one picture of the map seen from above
// (colour = light, alpha = height of the ground there); every lit material looks its own place up in it. One look-up for each pixel, however many lamps there are.
// The map is cut into pages of 64 x 64 places and only pages with lamps are kept. The first rows of the picture say where each page is (red, green = column, row; blue = there is one).
import * as THREE from 'three';
import { pick, KEEP } from './device.js';

const U = { lampMap: { value: null }, lampBox: { value: new THREE.Vector4(0, 0, 1, 1) }, lampDim: { value: new THREE.Vector2(0, 0) }, lampOn: { value: 0 } }, Y0 = -8, Y1 = 92, PG = 64;
export const lampLight = U;
const PARS = 'uniform sampler2D lampMap; uniform vec4 lampBox; uniform vec2 lampDim; uniform float lampOn;\n', CODE = `
if (lampOn > 0.0) { vec3 lw = cameraPosition - vViewPosition * mat3(viewMatrix); vec2 lq = (lw.xz - lampBox.xy) / lampBox.z, lg = floor(lq / ${PG}.0); ivec2 ls = textureSize(lampMap, 0); int li = int(lg.y * lampDim.x + lg.x);
vec4 lp = lg.x >= 0.0 && lg.y >= 0.0 && lg.x < lampDim.x && lg.y < lampDim.y ? texelFetch(lampMap, ivec2(li % ls.x, li / ls.x), 0) : vec4(0.0);
if (lp.b > 0.5) { vec4 lt = textureLod(lampMap, (floor(lp.rg * 255.0 + 0.5) * ${PG + 2}.0 + vec2(1.0, 1.0 + lampBox.w) + lq - lg * ${PG}.0) / vec2(ls), 0.0); float lh = lw.y - (lt.a * ${(Y1 - Y0).toFixed(1)} + ${Y0.toFixed(1)}); vec3 ln = normalize(normal * mat3(viewMatrix));
reflectedLight.directDiffuse += BRDF_Lambert(diffuseColor.rgb) * lt.rgb * lt.rgb * lampOn * smoothstep(9.5, 4.0, lh) * smoothstep(-3.5, -1.5, lh) * (0.45 + 0.55 * max(ln.y, 0.0)); } }
`;
// put into every material that receives light, on top of whatever that material changes itself
{
  const P = THREE.Material.prototype, own = new WeakMap(), wrap = new WeakMap(), base = P.onBeforeCompile;      // one wrapper for each such function
  Object.defineProperty(P, 'onBeforeCompile', { configurable: true, get() { const f = own.get(this) || base; let w = wrap.get(f); if (!w) { w = function (sh, r) { f.call(this, sh, r); if (sh.uniforms.lampMap || !sh.fragmentShader.includes('#include <lights_fragment_end>') || !/vViewPosition/.test(sh.fragmentShader)) return; Object.assign(sh.uniforms, U); sh.fragmentShader = PARS + sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>' + CODE); }; w.toString = () => f.toString(); wrap.set(f, w); } return w; }, set(f) { own.set(this, f); } });
}
// list: [{ x, y (the ground), z, c: [r, g, b] 0..1, p: strength }]; x, z = the place under the lamp head
// spare: room for so many more pages, for the lamps of suburb packs that come and go (add, drop, update)
export function buildLampLight(list, bounds, renderer = null, spare = 0) {
  const C = pick(2, 5, 7), R = 24, Q = PG + 2, nx = Math.ceil((bounds.xmax - bounds.xmin) / C / PG), nz = Math.ceil((bounds.zmax - bounds.zmin) / C / PG), pages = new Map();
  // the light of one lamp on the pages it reaches (only: on this page alone)
  const shine = (l, pages, only = -1) => {
    const H = l.h || 7.5, cx = (l.x - bounds.xmin) / C, cz = (l.z - bounds.zmin) / C, r = R / C, i0 = Math.max(0, Math.floor(cx - r)), i1 = Math.min(nx * PG - 1, Math.floor(cx + r)), j0 = Math.max(0, Math.floor(cz - r)), j1 = Math.min(nz * PG - 1, Math.floor(cz + r));
    for (let pz = Math.max(0, Math.floor((j0 - 1) / PG)); pz <= Math.min(nz - 1, Math.floor((j1 + 1) / PG)); pz++) for (let px = Math.max(0, Math.floor((i0 - 1) / PG)); px <= Math.min(nx - 1, Math.floor((i1 + 1) / PG)); px++) {      // each page has one place more on every side, so light runs on across its edge
      const x0 = px * PG - 1, z0 = pz * PG - 1, key = pz * nx + px; if (only >= 0 && key !== only) continue; let p = pages.get(key);
      for (let j = Math.max(j0, z0); j <= Math.min(j1, z0 + Q - 1); j++) for (let i = Math.max(i0, x0); i <= Math.min(i1, x0 + Q - 1); i++) {
        const ex = (i + 0.5 - cx) * C, ez = (j + 0.5 - cz) * C, d2 = ex * ex + ez * ez; if (d2 > R * R) continue; const d = Math.sqrt(d2), v = 1 + d2 / (H * H); if (!p) { pages.set(key, p = { F: new Float32Array(Q * Q * 3), G: new Float32Array(Q * Q), near: new Float32Array(Q * Q).fill(1e9) }); }
        const k = (j - z0) * Q + i - x0, e = (l.p || 1) * 1 / (v * Math.sqrt(v)) * (1 - d / R); p.F[k * 3] += l.c[0] * e; p.F[k * 3 + 1] += l.c[1] * e; p.F[k * 3 + 2] += l.c[2] * e; if (d < p.near[k]) { p.near[k] = d; p.G[k] = l.y; }
      }
    }
  };
  const dots = (p, D, at) => { for (let k = 0; k < Q * Q; k++) { const o = at(k); for (let q = 0; q < 3; q++) D[o + q] = Math.min(255, Math.sqrt(p.F[k * 3 + q]) * 255); D[o + 3] = p.near[k] < 1e8 ? Math.max(0, Math.min(255, Math.round((p.G[k] - Y0) / (Y1 - Y0) * 255))) : 0; } };
  for (const l of list) shine(l, pages);
  const all = pages.size + spare, cols = Math.max(4, Math.ceil(Math.sqrt(all))), w = cols * Q, head = Math.ceil(nx * nz / w), h = head + Math.ceil(all / cols) * Q, D = new Uint8Array(w * h * 4), slot = new Map(); let n = 0;
  for (const [key, p] of pages) { const c = n % cols, r = n / cols | 0; slot.set(key, n++); D.set([c, r, 255, 255], key * 4); dots(p, D, k => ((head + r * Q + (k / Q | 0)) * w + c * Q + k % Q) * 4); }
  const t = new THREE.DataTexture(D, w, h); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; if (!KEEP) t.onUpdate = () => { t.image = { data: null, width: w, height: h }; t.onUpdate = null; };      // the graphics card has it: the page's copy (over 100 MB) goes
  U.lampMap.value = t; U.lampBox.value.set(bounds.xmin, bounds.zmin, C, head); U.lampDim.value.set(nx, nz);
  const st = { w, h, lamps: list.length, pages: pages.size, add() {}, drop() {}, update() {} }; pages.clear(); if (!spare || !renderer) return st;
  // ---- lamps that come and go: every page they touch is worked out again from all lamps near it, a few pages with each picture
  const own = l => Math.floor((l.z - bounds.zmin) / C / PG) * nx + Math.floor((l.x - bounds.xmin) / C / PG), by = new Map(), packs = new Map(), todo = new Set(), free = Array.from({ length: cols * ((h - head) / Q) - n }, (_, i) => cols * ((h - head) / Q) - 1 - i), B = new Uint8Array(Q * Q * 4), one = new Uint8Array(4);
  const put = l => { const k = own(l); let a = by.get(k); if (!a) by.set(k, a = []); a.push(l); }; for (const l of list) put(l);
  const touched = L => { for (const l of L) for (const a of [-R - C * 2, R + C * 2]) for (const b of [-R - C * 2, R + C * 2]) { const i = Math.floor((l.x + a - bounds.xmin) / C / PG), j = Math.floor((l.z + b - bounds.zmin) / C / PG); if (i >= 0 && j >= 0 && i < nx && j < nz) todo.add(j * nx + i); } };
  st.add = (k, L) => { packs.set(k, L); for (const l of L) put(l); touched(L); st.lamps += L.length; };
  st.drop = k => { const L = packs.get(k); if (!L) return; packs.delete(k); const gone = new Set(L); for (const q of new Set(L.map(own))) { const a = by.get(q).filter(l => !gone.has(l)); if (a.length) by.set(q, a); else by.delete(q); } touched(L); st.lamps -= L.length; };
  st.update = () => {
    if (!todo.size) return; const gl = renderer.getContext(), tex = renderer.properties.get(t).__webglTexture; if (!tex) return;      // not on the card yet
    renderer.state.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    const send = (x, y, a, b, d) => gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, a, b, gl.RGBA, gl.UNSIGNED_BYTE, d); let c = 0;
    for (const key of todo) {
      if (c++ >= 6) break; todo.delete(key); const i = key % nx, j = key / nx | 0, P = new Map(); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (i + a >= 0 && i + a < nx) for (const l of by.get((j + b) * nx + i + a) || []) shine(l, P, key);
      const p = P.get(key); let s = slot.get(key); if (!p) { if (s !== undefined) { slot.delete(key); free.push(s); one.fill(0); send(key % w, key / w | 0, 1, 1, one); } continue; }
      if (s === undefined) { if (!free.length) continue; slot.set(key, s = free.pop()); } dots(p, B, k => k * 4); send(s % cols * Q, head + (s / cols | 0) * Q, Q, Q, B); one.set([s % cols, s / cols | 0, 255, 255]); send(key % w, key / w | 0, 1, 1, one);
    }
  };
  return st;
}
