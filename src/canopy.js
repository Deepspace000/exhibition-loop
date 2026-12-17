// The tops of the big forests (Bribie Island, Beachmere, Burpengary East and others): one bumpy surface of crowns over the inside of each forest, from data/canopy.json (tools/make_canopy.py).
// Real trees stand along the edges and the roads (green.js). Close to the camera the surface fades away, so that you can walk in under the trees.
import * as THREE from 'three';
import { hAt } from './world.js';

const C = 16; let J = null; const G = new Map();
const h2 = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
export async function loadCanopy() { try { J = await (await fetch('data/canopy.json?v=' + (window.BTEL_V || ''))).json(); for (const n in J) { const [i0, j0, w, h, R] = J[n], a = new Uint8Array(w * h); let o = 0; for (let k = 0; k < R.length; k += 2) { if (R[k]) a.fill(R[k], o, o + R[k + 1]); o += R[k + 1]; } G.set(n, { i0, j0, w, h, a }); } } catch (e) { console.warn('no forest tops', e); } }
const cell = (i, j) => { for (const g of G.values()) { const u = i - g.i0, v = j - g.j0; if (u >= 0 && v >= 0 && u < g.w && v < g.h) { const k = g.a[v * g.w + u]; if (k) return k; } } return 0; };
export const canopyNear = (x, z) => { const i = Math.floor(x / C), j = Math.floor(z / C); return cell(i, j) > 0; };
export const deepWood = (x, z) => { const i = Math.floor(x / C), j = Math.floor(z / C); if (!cell(i, j)) return false; for (const [a, b] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) if (!cell(i + a, j + b)) return false; return true; };
const WILD = /^(bribie|woorim|whitepatch)$/; export const tops = { value: 0 };      // 1: real trees stand near the camera there (wildwood.js), so the tops show only far away
export function buildCanopy(scene, only) {
  if (!G.size) return null; const root = new THREE.Group(); root.name = 'forest tops'; root.matrixAutoUpdate = false;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }), on = only && [...only].some(n => WILD.test(n)) ? tops : { value: 0 };
  mat.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    s.uniforms.uWild = on; s.fragmentShader = `uniform float uWild; varying vec3 vW; vec2 hh(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
      vec4 crowns(vec2 p) { vec2 i = floor(p), f = fract(p); float d = 9.0, u = 0.0; vec2 to = vec2(0.0); for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) { vec2 g = vec2(float(a), float(b)), o = hh(i + g), r = g + o - f; float e = dot(r, r) * (0.8 + 0.5 * o.x); if (e < d) { d = e; to = r; u = hh(i + g + 7.0).x; } } return vec4(to, sqrt(d), u); }\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float cd = distance(cameraPosition, vW); if (uWild > 0.5 && cd < 2600.0 && fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) > smoothstep(1900.0, 2600.0, cd)) discard; if (cd < 85.0 && fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) > smoothstep(45.0, 85.0, cd)) discard;
      vec4 cr = crowns(vW.xz / 8.5), c2 = crowns(vW.xz / 3.1 + 5.0); float fade = 1.0 - smoothstep(900.0, 3500.0, cd);
      diffuseColor.rgb *= mix(0.80, (1.22 - 0.85 * cr.z) * (1.12 - 0.42 * c2.z), 0.25 + 0.75 * fade) * (0.78 + 0.44 * cr.w); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.35, 1.12, 0.75), step(0.72, cr.w) * 0.6);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = normalize(normal + (viewMatrix * vec4(-cr.x, 0.0, -cr.y, 0.0)).xyz * 1.15 * fade + (viewMatrix * vec4(-c2.x, 0.0, -c2.y, 0.0)).xyz * 0.5 * fade);`);
  };
  const near = new THREE.Color(), K = 48; let n = 0;
  for (const [name, g] of G) { if (only && !only.has(name)) continue; const at = (u, v) => u < 0 || v < 0 || u >= g.w || v >= g.h ? 0 : g.a[v * g.w + u];
    for (let v0 = 0; v0 < g.h; v0 += K) for (let u0 = 0; u0 < g.w; u0 += K) {
      const P = [], Q = [], I = [], id = new Map(), node = (u, v) => { const k = v * 4096 + u; let o = id.get(k); if (o !== undefined) return o; id.set(k, o = P.length / 3); const c = [at(u - 1, v - 1), at(u, v - 1), at(u - 1, v), at(u, v)], full = c.every(Boolean), low = c.filter(q => q === 2).length / 4, i = g.i0 + u, j = g.j0 + v, a = h2(i, j), b = h2(j + 31, i), x = i * C + (a - 0.5) * (full ? 9 : 5), z = j * C + (b - 0.5) * (full ? 9 : 5);
        P.push(x, hAt(x, z) + (full ? (9.5 + 5 * h2(i + 9, j - 4)) * (1 - low * 0.72) : 0.6 + 2.2 * a), z); near.setHex(0x3f5a2c).lerp(new THREE.Color(0x5d6f3a), h2(i >> 2, j >> 2) * 0.6 + a * 0.4); if (low) near.lerp(new THREE.Color(0x66713f), low * 0.7); Q.push(near.r, near.g, near.b); return o; };
      for (let v = v0; v < Math.min(g.h, v0 + K); v++) for (let u = u0; u < Math.min(g.w, u0 + K); u++) if (at(u, v)) { const a = node(u, v), b = node(u + 1, v), c = node(u, v + 1), d = node(u + 1, v + 1); (u + v) % 2 ? I.push(a, c, b, b, c, d) : I.push(a, c, d, a, d, b); }
      if (!I.length) continue; const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(Q, 3)); q.setIndex(I); q.computeVertexNormals(); const o = new THREE.Mesh(q, mat); o.name = 'forest tops'; o.receiveShadow = true; o.matrixAutoUpdate = false; root.add(o); n += I.length / 3;
    } }
  root.userData.triangles = n; scene.add(root); return root;
}
