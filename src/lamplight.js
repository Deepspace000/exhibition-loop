// The light that street lamps throw on the ground, the cars and the people under them. All lamps are drawn once into one picture of the map seen from above
// (colour = light, alpha = height of the ground there); every lit material looks its own place up in it. One look-up for each pixel, however many lamps there are.
import * as THREE from 'three';
import { pick } from './device.js';

const U = { lampMap: { value: null }, lampBox: { value: new THREE.Vector4(0, 0, 1, 1) }, lampOn: { value: 0 } }, Y0 = -8, Y1 = 92;
export const lampLight = U;
const PARS = 'uniform sampler2D lampMap; uniform vec4 lampBox; uniform float lampOn;\n', CODE = `
if (lampOn > 0.0) { vec3 lw = cameraPosition - vViewPosition * mat3(viewMatrix); vec2 lq = (lw.xz - lampBox.xy) / lampBox.zw; if (lq.x > 0.0 && lq.y > 0.0 && lq.x < 1.0 && lq.y < 1.0) { vec4 lt = texture2D(lampMap, lq); float lh = lw.y - (lt.a * ${(Y1 - Y0).toFixed(1)} + ${Y0.toFixed(1)}); vec3 ln = normalize(normal * mat3(viewMatrix));
reflectedLight.directDiffuse += BRDF_Lambert(diffuseColor.rgb) * lt.rgb * lt.rgb * lampOn * smoothstep(9.5, 4.0, lh) * smoothstep(-3.5, -1.5, lh) * (0.45 + 0.55 * max(ln.y, 0.0)); } }
`;
// put into every material that receives light, on top of whatever that material changes itself
{
  const P = THREE.Material.prototype, own = new WeakMap(), wrap = new WeakMap(), base = P.onBeforeCompile;      // one wrapper for each such function
  Object.defineProperty(P, 'onBeforeCompile', { configurable: true, get() { const f = own.get(this) || base; let w = wrap.get(f); if (!w) { w = function (sh, r) { f.call(this, sh, r); if (sh.uniforms.lampMap || !sh.fragmentShader.includes('#include <lights_fragment_end>') || !/vViewPosition/.test(sh.fragmentShader)) return; Object.assign(sh.uniforms, U); sh.fragmentShader = PARS + sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>' + CODE); }; w.toString = () => f.toString(); wrap.set(f, w); } return w; }, set(f) { own.set(this, f); } });
}
// list: [{ x, y (the ground), z, c: [r, g, b] 0..1, p: strength }]; x, z = the place under the lamp head
export function buildLampLight(list, bounds) {
  const C = pick(2, 5, 7), R = 24, w = Math.ceil((bounds.xmax - bounds.xmin) / C), h = Math.ceil((bounds.zmax - bounds.zmin) / C), F = new Float32Array(w * h * 3), G = new Float32Array(w * h), near = new Float32Array(w * h).fill(1e9);
  for (const l of list) {
    const H = l.h || 7.5, cx = (l.x - bounds.xmin) / C, cz = (l.z - bounds.zmin) / C, r = R / C;
    for (let j = Math.max(0, Math.floor(cz - r)); j <= Math.min(h - 1, cz + r); j++) for (let i = Math.max(0, Math.floor(cx - r)); i <= Math.min(w - 1, cx + r); i++) {
      const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cz) * C; if (d > R) continue; const k = j * w + i, e = (l.p || 1) * Math.pow(1 + d * d / (H * H), -1.5) * (1 - d / R); F[k * 3] += l.c[0] * e; F[k * 3 + 1] += l.c[1] * e; F[k * 3 + 2] += l.c[2] * e; if (d < near[k]) { near[k] = d; G[k] = l.y; }
    }
  }
  const D = new Uint8Array(w * h * 4); for (let k = 0; k < w * h; k++) { for (let c = 0; c < 3; c++) D[k * 4 + c] = Math.min(255, Math.sqrt(F[k * 3 + c]) * 255); D[k * 4 + 3] = near[k] < 1e8 ? Math.max(0, Math.min(255, Math.round((G[k] - Y0) / (Y1 - Y0) * 255))) : 0; }
  const t = new THREE.DataTexture(D, w, h); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; U.lampMap.value = t; U.lampBox.value.set(bounds.xmin, bounds.zmin, w * C, h * C); return { w, h, lamps: list.length };
}
