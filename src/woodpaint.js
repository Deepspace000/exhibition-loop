// The forest painted on the ground of a place that has its own ground model (Mount Coot-tha, Bardon), from its tree map in woods/ (the map wildwood.js plants from):
// a dark forest floor under the trees close by, and the tree tops themselves beyond where the trees are drawn. The same colours as on the plain map (litter.js farWild).
import * as THREE from 'three';

export async function woodMask(name) {      // the tree map as a picture for the shader: 1 where forest stands, less between houses and in parks
  const v = '?v=' + (window.BTEL_V || ''), [x, z, a, b, w, h] = (await (await fetch('woods/woods.json' + v)).json())[name];
  const i = await createImageBitmap(await (await fetch('woods/' + name + '.png' + v)).blob(), { colorSpaceConversion: 'none' }), c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0);
  const d = g.getImageData(0, 0, w, h).data, o = new Uint8Array(w * h); for (let k = 0; k < o.length; k++) { const q = d[k * 4]; o[k] = q === 1 || q === 11 || q === 3 || q === 4 ? 255 : q === 6 ? 96 : q === 10 ? 70 : q === 5 ? 120 : 0; }
  const tex = new THREE.DataTexture(o, w, h, THREE.RedFormat); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  return { tex, box: new THREE.Vector4(x, z, 1 / (a * w), 1 / (b * h)) };
}
const GLSL = `
uniform sampler2D uWpM; uniform vec4 uWpB; uniform float uWpFar;
float wpH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wpN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wpH(i), wpH(i + vec2(1, 0)), f.x), mix(wpH(i + vec2(0, 1)), wpH(i + vec2(1, 1)), f.x), f.y); }
vec3 woodPaint(vec2 p, vec3 g, float d) {
  vec2 q = (p - uWpB.xy) * uWpB.zw; if (q.x <= 0.0 || q.y <= 0.0 || q.x >= 1.0 || q.y >= 1.0) return g;
  float m = texture2D(uWpM, q).r; if (m < 0.02) return g;
  float px = length(fwidth(p)), sc = max(24.0, px * 2.6), cl = wpN(p / sc) * 0.62 + wpN(p / (sc * 2.7) + 17.0) * 0.38, amp = 1.0 - smoothstep(90.0, 260.0, px);
  vec3 top = vec3(0.075, 0.105, 0.038), hole = vec3(0.022, 0.036, 0.016), cc = mix(vec3(0.042, 0.068, 0.026), mix(hole, top, smoothstep(0.28, 0.78, cl)), amp);
  vec3 fl = vec3(0.04, 0.058, 0.026) * (0.75 + 0.5 * wpN(p * 0.7)) + vec3(0.02, 0.014, 0.006) * wpN(p * 0.11 + 5.0);      // leaf litter and low growth in the shade
  float thick = smoothstep(0.55, 0.95, m);
  vec3 near = mix(g, fl, thick * 0.9);      // under the forest only: gardens and parks keep their grass
  float on = smoothstep(uWpFar * 0.55, uWpFar * 0.9, d);      // beyond where the trees themselves are drawn
  return mix(near, mix(g, cc, min(1.0, m * 1.15) * 0.92), on);
}
`;
export function woodPaint(mat, mask, far) {
  if (!mat || mat.userData.woodPaint) return; mat.userData.woodPaint = true; const was = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  mat.onBeforeCompile = function (s, r) {
    was?.call(this, s, r); Object.assign(s.uniforms, { uWpM: { value: mask.tex }, uWpB: { value: mask.box }, uWpFar: { value: far } });
    s.vertexShader = 'varying vec3 vWpW;\n' + s.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWpW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = 'varying vec3 vWpW;\n' + GLSL + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = woodPaint(vWpW.xz, diffuseColor.rgb, length(vWpW - cameraPosition));');
  };
  mat.customProgramCacheKey = function () { return key.call(this) + '|wp'; }; mat.needsUpdate = true;
}
