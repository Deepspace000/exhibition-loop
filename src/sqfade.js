// Squares and grounds that come in fade in, instead of flicking on: a stipple that fills in over a second (each dot of the screen shows when its own
// threshold is passed). FADE: the shader part, keyed on gl_FragCoord so it does not crawl over the ground. For the squares made from packs (packs.js),
// whose materials are shared, a small picture holds how far each 800 m square has come; for a ground with its own material, one number (uFade).
import * as THREE from 'three';
import { SQSIZE } from './squares.js';
export const FADE = `float sqDither() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); }\n`;
const I0 = -96, J0 = -224, NI = 192, NJ = 352;      // squares from x -76.8 km and z -179 km (up to Gympie)
const data = new Uint8Array(NI * NJ).fill(255), tex = new THREE.DataTexture(data, NI, NJ, THREE.RedFormat); tex.unpackAlignment = 1; tex.needsUpdate = true;
export const sqUni = { uSqF: { value: tex }, uSqR: { value: new THREE.Vector4(I0, J0, NI, NJ) } };
const going = new Map(); const SECS = 0.9;
const at = key => { const [i, j] = key.replace(/^P/, '').split(',').map(Number), a = i - I0, b = j - J0; return a >= 0 && b >= 0 && a < NI && b < NJ ? b * NI + a : -1; };
export function hideSquare(key) { const k = at(key); if (k < 0) return; going.delete(k); if (data[k] !== 0) { data[k] = 0; tex.needsUpdate = true; } }
export function fadeSquare(key) { const k = at(key); if (k >= 0) going.set(k, 0); }
export function stepFades(dt) { if (!going.size) return; for (const [k, t] of going) { const n = Math.min(1, t + dt / SECS); data[k] = Math.round(n * 255); if (n >= 1) going.delete(k); else going.set(k, n); } tex.needsUpdate = true; }
// a shared material of the squares learns to fade by its square
export function fadeable(m) {
  if (!m || m.userData.sqFade) return; m.userData.sqFade = true; const was = m.onBeforeCompile, k0 = m.customProgramCacheKey, base = k0 === THREE.Material.prototype.customProgramCacheKey ? String(was) : null;
  m.onBeforeCompile = function (s, r) {
    was?.call(this, s, r); if (!s.vertexShader.includes('#include <project_vertex>') || !s.fragmentShader.includes('#include <clipping_planes_fragment>') || s.fragmentShader.includes('sqDither(')) return;      // (a ground with its own fade) Object.assign(s.uniforms, sqUni);
    s.vertexShader = 'varying vec2 vSqW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n { vec4 sqp = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n sqp = instanceMatrix * sqp;\n#endif\n vSqW = (modelMatrix * sqp).xz; }');
    s.fragmentShader = 'varying vec2 vSqW; uniform sampler2D uSqF; uniform vec4 uSqR;\n' + FADE + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n { vec2 sq = floor(vSqW / ${SQSIZE.toFixed(1)}) - uSqR.xy; if (sq.x >= 0.0 && sq.y >= 0.0 && sq.x < uSqR.z && sq.y < uSqR.w) { float f = texelFetch(uSqF, ivec2(sq), 0).r; if (f < 0.999 && sqDither() >= f) discard; } }`);
  };
  m.customProgramCacheKey = function () { return (base ?? k0.call(this)) + '|sqf'; }; m.needsUpdate = true;
}
// where the view is heading: the camera's way over the last seconds, some seconds on (to load ahead of it)
const last = new THREE.Vector3(), vel = new THREE.Vector3(), ahead = new THREE.Vector3(); let has = false;
export function heading(cam, dt) { if (!has) { last.copy(cam); has = true; } if (dt > 0 && dt < 0.5) { const k = Math.min(1, dt * 1.5); vel.multiplyScalar(1 - k).addScaledVector(cam.clone().sub(last).divideScalar(dt), k); } last.copy(cam); ahead.copy(cam).addScaledVector(vel, 7); const d = ahead.distanceTo(cam); if (d > 2500) ahead.sub(cam).multiplyScalar(2500 / d).add(cam); return ahead; }
export const aheadPoint = () => ahead;
