// A small standing person for the streets, platforms and escalators: legs, shoes, arms, torso, and a head with hair.
// The instance colour is the colour of the clothes (body) and skin (head); vertex colours darken the legs, shoes and hair.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const paint = (g, r, gr = r, b = r) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([r, gr, b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
const tube = (x, y, z, r0, r1, h, rz = 0, rx = 0) => { const g = new THREE.CylinderGeometry(r1, r0, h, 6); g.rotateZ(rz); g.rotateX(rx); g.translate(x, y, z); return g; };
let body = null, head = null;
// centre of the body at y = 0, feet at about -0.68, shoulders at about 0.66 (the same size as the old capsule)
export function figureBody() {
  if (body) return body; const torso = tube(0, 0.36, 0, 0.15, 0.2, 0.56); torso.scale(1, 1, 0.66);
  const top = new THREE.SphereGeometry(0.2, 7, 4, 0, 6.2832, 0, 1.571); top.scale(1, 0.45, 0.66); top.translate(0, 0.64, 0);
  const parts = [paint(torso, 1), paint(top, 1)];
  for (const s of [-1, 1]) { parts.push(paint(tube(s * 0.085, -0.26, s * 0.035, 0.055, 0.085, 0.8, 0, -s * 0.07), 0.2, 0.23, 0.3), paint(tube(s * 0.235, 0.4, 0, 0.045, 0.055, 0.5, s * 0.1), 0.92), paint(tube(s * 0.262, 0.1, 0.02, 0.035, 0.04, 0.18, s * 0.05), 0.62, 0.5, 0.42)); const sh = new THREE.BoxGeometry(0.1, 0.07, 0.25); sh.translate(s * 0.085, -0.65, 0.04 + s * 0.06); parts.push(paint(sh, 0.09)); }
  return body = mergeGeometries(parts);
}
export function figureHead() {
  if (head) return head; const f = new THREE.SphereGeometry(0.125, 8, 6); f.scale(0.9, 1.12, 1); const h = new THREE.SphereGeometry(0.138, 8, 4, 0, 6.2832, 0, 1.5); h.rotateX(-0.45); h.translate(0, 0.015, -0.012); const n = tube(0, -0.15, -0.01, 0.06, 0.05, 0.12);
  return head = mergeGeometries([paint(f, 1), paint(h, 0.16, 0.13, 0.11), paint(n, 0.95)]);
}
// light from the station lamps after dark: the surfaces under the canopies glow a little in their own colours
export const lampLight = { value: 0 };
export function lampLit(m, k = 0.3) { const old = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { old?.call(m, s, r); s.uniforms.uLamp = lampLight; s.fragmentShader = 'uniform float uLamp;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.93, 0.8) * uLamp * ${k.toFixed(3)};`); }; m.customProgramCacheKey = () => 'lamp' + k + (old ? m.uuid : ''); return m; }
