// The cliffs of the Redcliffe peninsula: red earth over pale clay in the north (Scarborough, Queens Beach, Redcliffe Point), pale rock in the south (Scotts Point, Woody Point, the Gayundah wreck).
// data/cliffs.json (tools/make_cliffs.py) has the exact heights of the ground there, sixteen small squares in each 5 m one. The ground of the section takes them in: no extra thing to draw.
import * as THREE from 'three';
import { hAt } from './world.js';

let J = null; const un = (s, T) => new T(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer);
export async function loadCliffs() { try { J = await (await fetch('data/cliffs.json?v=' + (window.BTEL_V || ''))).json(); for (const k in J) { const c = J[k]; c.h = un(c.h, Int16Array); c.w = un(c.w, Uint8Array); c.r = un(c.r, Uint8Array); c.t = un(c.t, Uint8Array); c.at = new Map(c.cells.map((a, i) => [a, i])); } } catch (e) { console.warn('no cliffs', e); J = null; } }
export const cliffsOf = g => J?.[g.id] || null;
const h3 = (x, y, z) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); };
const ns = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = v => v * v * (3 - 2 * v), u = s(x - i), v = s(y - j), w = s(z - k), L = (a, b, t) => a + (b - a) * t, q = (a, b) => L(h3(i, j + a, k + b), h3(i + 1, j + a, k + b), u); return L(L(q(0, 0), q(1, 0), v), L(q(0, 1), q(1, 1), v), w); };
// puts one big square in as 4 x 4 small ones. f: the lists of the piece of ground that is being made; f.at: the points already made, shared by neighbours
export function cliffSquare(c, m, H, a, f) {
  const q = c.at.get(a), o = q * 25, i = a % m.nx, j = (a - i) / m.nx, h = [H[a], H[a + 1], H[a + m.nx], H[a + m.nx + 1]], V = [], g = (k, d) => (H[Math.max(0, k - d)] - H[Math.min(H.length - 1, k + d)]) / (2 * m.cell), K = [a, a + 1, a + m.nx, a + m.nx + 1].map(k => [g(k, 1), g(k, m.nx)]);
  for (let v = 0; v < 5; v++) for (let u = 0; u < 5; u++) {
    const key = (j * 4 + v) * (m.nx * 4) + i * 4 + u; let id = f.at.get(key);
    if (id === undefined) {
      const fu = u / 4, fv = v / 4, flat = fu + fv <= 1 ? h[0] + (h[1] - h[0]) * fu + (h[2] - h[0]) * fv : h[3] + (h[2] - h[3]) * (1 - fu) + (h[1] - h[3]) * (1 - fv), k = o + v * 5 + u, w = c.w[k] / 255, r = c.r[k] / 255, top = c.h[k] / 100, x = m.xmin + (i + fu) * m.cell, z = m.zmin + (j + fv) * m.cell;
      const low = Math.max(0, Math.min(1, (top - 0.7) / 1.2)), y = flat + (top - flat) * w * low, e = r * w * 0.9; id = f.P.length / 3;
      f.P.push(x + (ns(x * 0.55, y * 0.8, z * 0.55) - 0.5) * 1.5 * e, y + (ns(x * 0.9, 4, z * 0.9) - 0.5) * 0.5 * e, z + (ns(z * 0.55, y * 0.8, x * 0.55 + 9) - 0.5) * 1.5 * e); f.UV.push((i + fu) / (m.nx - 1), (j + fv) / (m.nz - 1));
      const A = [0, 1].map(n => (K[0][n] * (1 - fu) + K[1][n] * fu) * (1 - fv) + (K[2][n] * (1 - fu) + K[3][n] * fu) * fv), l = 127 / Math.hypot(A[0], 1, A[1]); f.N.push(Math.round(A[0] * l), Math.round(l), Math.round(A[1] * l), 0); f.R.push([id, Math.max(14, r * 255), c.t[q], w * low]); f.at.set(key, id);
    }
    V.push(id);
  }
  f.T ||= []; for (let v = 0; v < 4; v++) for (let u = 0; u < 4; u++) { const p = V[v * 5 + u], b = V[v * 5 + u + 1], d = V[v * 5 + u + 5], e = V[v * 5 + u + 6]; f.T.push(p, d, b, b, d, e); f.I.push(p, d, b, b, d, e); }
}
// which way the small squares face; at their outer edge they keep the light of the big ones beside them
export function cliffNormals(f) {
  const { P, N, T } = f, S = new Map(); for (let i = 0; i < T.length; i += 3) { const [a, b, c] = [T[i] * 3, T[i + 1] * 3, T[i + 2] * 3], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; for (let k = 0; k < 3; k++) { const s = S.get(T[i + k]); if (s) { s[0] += n[0]; s[1] += n[1]; s[2] += n[2]; } else S.set(T[i + k], n.slice()); } }
  for (const [i, , , w] of f.R) { const s = S.get(i), l = Math.hypot(...s) || 1, v = [0, 1, 2].map(k => N[i * 4 + k] / 127 * (1 - Math.min(1, w * 2)) + s[k] / l * Math.min(1, w * 2)), e = 127 / (Math.hypot(...v) || 1); for (let k = 0; k < 3; k++) N[i * 4 + k] = Math.round(v[k] * e); }
}
// the rock in the material of the ground. aRock: how much rock, and its colour (0 red, 1 pale)
export function rockShader(sh) {
  sh.vertexShader = 'attribute vec2 aRock; varying vec2 vRock; varying vec3 vGP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRock = aRock; vGP = position;');
  sh.fragmentShader = `varying vec2 vRock; varying vec3 vGP; float rk1(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
    float rkn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(rk1(i), rk1(i + vec3(1, 0, 0)), f.x), mix(rk1(i + vec3(0, 1, 0)), rk1(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(rk1(i + vec3(0, 0, 1)), rk1(i + vec3(1, 0, 1)), f.x), mix(rk1(i + vec3(0, 1, 1)), rk1(i + vec3(1, 1, 1)), f.x), f.y), f.z); }\n` + sh.fragmentShader.replace('#include <roughnessmap_fragment>', `if (vRock.x > 0.02) {
      float shoreR = smoothstep(2.3, 1.5, vGP.y + (rkn(vGP * 0.8) - 0.5) * 0.9) * smoothstep(0.02, 0.05, vRock.x);
      vec3 p = vec3(vGP.x, vGP.y, vGP.z); float big = rkn(p * vec3(0.09, 0.2, 0.09)), mid = rkn(p * vec3(0.5, 0.75, 0.5) + 7.0), fine = rkn(p * vec3(2.2, 3.2, 2.2)), grit = rkn(p * 9.0);
      float gul = rkn(vec3(p.x * 1.3 + p.z * 0.3, p.y * 0.22, p.z * 1.3 - p.x * 0.3)), bed = rkn(vec3(p.x * 0.12, p.y * 2.4 + big * 2.0, p.z * 0.12));      // gullies washed down the face, and beds of rock across it
      float crack = smoothstep(0.1, 0.0, abs(mid - 0.5)) * smoothstep(0.3, 0.6, fine);
      vec3 red = mix(vec3(0.30, 0.062, 0.022), vec3(0.50, 0.155, 0.055), mid * 0.6 + gul * 0.5), clay = mix(vec3(0.50, 0.34, 0.26), vec3(0.66, 0.55, 0.46), mid), pale = mix(vec3(0.40, 0.34, 0.27), vec3(0.72, 0.66, 0.56), bed * 0.6 + mid * 0.5);
      float down = smoothstep(4.6, 2.2, p.y + (gul - 0.5) * 3.4 + (big - 0.5) * 3.0); vec3 north = mix(red, mix(clay, red, smoothstep(0.52, 0.75, gul) * 0.75), down);
      vec3 south = mix(pale, vec3(0.42, 0.20, 0.095), smoothstep(0.56, 0.8, big * 0.55 + gul * 0.5) * 0.7); vec3 rock = mix(north, south, vRock.y);
      rock *= (0.62 + 0.5 * fine + 0.28 * grit) * (1.0 - 0.6 * crack) * (0.8 + 0.4 * bed); rock *= mix(vec3(0.38, 0.35, 0.32), vec3(1.0), smoothstep(0.5, 1.7, p.y + (fine - 0.5)));      // dark and wet at the foot
      float turf = smoothstep(0.62, 0.8, normalize(vGN).y + (mid - 0.5) * 0.35) * smoothstep(1.8, 3.0, p.y); vec3 sandR = mix(mix(vec3(0.42, 0.30, 0.17), vec3(0.50, 0.42, 0.30), vRock.y), vec3(0.085, 0.07, 0.055), smoothstep(0.5, 0.62, mid * 0.6 + fine * 0.4)) * (0.8 + 0.4 * grit); diffuseColor.rgb = mix(diffuseColor.rgb, sandR, shoreR);      // sand and dark rock at the foot, no grass
      diffuseColor.rgb = mix(diffuseColor.rgb, rock, smoothstep(0.12, 0.45, vRock.x + (fine - 0.5) * 0.25) * (1.0 - turf * 0.8)); }
    #include <roughnessmap_fragment>`);
}
// fallen blocks along the foot
export function buildCliffs(scene, grounds) {
  if (!J) return; const P = [], C = [], I = [], col = new THREE.Color(), g0 = new THREE.IcosahedronGeometry(1, 1), V = new Map(), vp = [], vi = []; { const a = g0.attributes.position; for (let i = 0; i < a.count; i++) { const k = [a.getX(i), a.getY(i), a.getZ(i)], s = k.map(v => v.toFixed(3)).join(); let id = V.get(s); if (id === undefined) { id = vp.length; vp.push(k); V.set(s, id); } vi.push(id); } }
  let n = 0; for (const g of grounds) { const c = cliffsOf(g); if (!c) continue; const m = g.meta; c.cells.forEach((a, q) => { for (let k = 0; k < 25; k++) { const t = c.h[q * 25 + k] / 100; if (t < 0.1 || t > 1.9 || c.w[q * 25 + k] < 40) continue; const u = h3(a, k, 3); if (u > 0.16) continue;
    const x = m.xmin + (a % m.nx + k % 5 / 4) * m.cell, z = m.zmin + (Math.floor(a / m.nx) + (k / 5 | 0) / 4) * m.cell, r = 0.25 + Math.pow(h3(k, a, 5), 3) * 1.25, o = P.length / 3, tone = c.t[q] / 255, d = h3(a, 9, k), y = Math.min(t, hAt(x, z)); n++;
    for (const v of vp) { const e = 0.72 + 0.5 * h3(v[0] * 9 + a, v[1] * 9 + k, v[2] * 9); P.push(x + v[0] * r * e * 1.25, y + r * 0.15 + v[1] * r * e * 0.7, z + v[2] * r * e); d < 0.5 ? col.setRGB(0.075, 0.062, 0.052) : tone > 0.5 ? col.setRGB(0.42, 0.36, 0.29) : col.setRGB(0.30, 0.10, 0.05); col.multiplyScalar(0.7 + 0.6 * h3(v[1] * 5, a, v[0] * 5 + k)); C.push(col.r, col.g, col.b); } for (const i of vi) I.push(o + i); } }); }
  if (!n) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const b = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); b.name = 'cliff rocks'; b.receiveShadow = true; scene.add(b);
}
