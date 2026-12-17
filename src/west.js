// Milton, Auchenflower, Toowong and West End: the houses, shops, hospital, schools and gardens modelled for this game by Astra (packed by tools/make_west.py into data/west.bin).
// The ground, roads, railway, trees, cars and people are the game's own. The model is fetched when the view comes within about 2.6 km and let go again when it leaves.
import * as THREE from 'three';
import { hAt, inMap } from './world.js';
import { landAt } from './region.js';
const gh = (x, z) => inMap(x, z) ? hAt(x, z) : landAt(x, z);      // the ground, also where the built map ends (the south of West End)
import { buildingUniforms } from './buildings.js';

const FW = [[-5995, 3700], [-5851, 3200], [-5640, 3030], [-5504, 2946], [-5358, 2855], [-5071, 2701], [-4833, 2580], [-4700, 2535]];      // the Western Freeway: nothing stands on it, nor on the mountain's side of it
const freeway = (x, z) => { if (x > -4700 || x < -5995) return false; for (let i = 1; i < FW.length; i++) { const a = FW[i - 1], b = FW[i]; if (x >= a[0] && x <= b[0]) return z < a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]) + 62; } return false; };
const BOX = [-5600, -1130, 1070, 4230], NEAR = 2600, FAR = 4000, DETAIL = 260, SMALL = 330, STEP = 30;      // metres
export const west = { on: false, get loaded() { return !!root; }, near: 0, small: 0, saturday: false };      // saturday: the market in Davies Park, West End, stands on Saturdays only
export function buildWest(S) { west.on = (S.lines || []).some(l => l.id === 'milton'); }

// one material for everything: the fourth colour value is the kind (0 plain, 1 lamp, 2 window glass). After dark some windows are lit, most in the evening and few after midnight.
let mat = null;
function material() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, roughness: 0.85 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, buildingUniforms);
    s.vertexShader = 'varying vec3 vWw;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 w = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nw = instanceMatrix * w;\n#endif\nvWw = (modelMatrix * w).xyz; }');
    s.fragmentShader = 'varying vec3 vWw; uniform float uNight, uLate; float wh(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }\n' + s.fragmentShader
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nfloat wk = vColor.a * 255.0; bool wg = wk > 1.5; if (wg) { roughnessFactor = 0.22; }')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (wk > 0.5 && !wg) totalEmissiveRadiance += vec3(1.0, 0.82, 0.55) * uNight * 2.2;
      else if (wg) { vec3 gn = normalize(cross(dFdx(vWw), dFdy(vWw))); float al = abs(gn.x) > abs(gn.z) ? vWw.z : vWw.x; vec3 c = vec3(floor(al / 3.7), floor(vWw.y / 3.1), floor((abs(gn.x) > abs(gn.z) ? vWw.x : vWw.z) / 6.0)); float h = wh(c), k = wh(c + 7.3);
        float lit = step(h, mix(0.42, 0.07, uLate)) * smoothstep(0.02, 0.22, uNight); totalEmissiveRadiance += (k < 0.7 ? vec3(1.0, 0.76, 0.46) : vec3(0.9, 0.94, 1.0)) * lit * (0.35 + 0.55 * k); }`);
  };
  m.customProgramCacheKey = () => 'west'; return m;
}

let root = null, busy = false, kits = [], fine = [], at = null, market = null; const M4 = new THREE.Matrix4(), T3 = new THREE.Vector3(), Q4 = new THREE.Quaternion(), S3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
async function load(scene) {
  busy = true; try {
    const r = await fetch('data/west.bin?v=' + (window.BTEL_V || '')); if (!r.ok) throw new Error('no data/west.bin'); let b = await r.arrayBuffer(); if (new DataView(b).getUint16(0) === 0x1f8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();      // some servers unpack it on the way
    const n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let o = 4 + n;
    const C = new Uint8Array(b, o, H.nv * 4); o += H.nv * 4; const I = new Uint16Array(b, o, H.ni); o += H.ni * 2 + H.ni % 2 * 2; const P = new Int16Array(b, o, H.nv * 3); o += H.nv * 6; const D = new DataView(b, o), G = new THREE.Group(), GS = new THREE.Group(); GS.name = 'west market'; G.add(GS); mat ||= material();
    const geo = m => { const [v0, nv] = m.v, [i0, ni] = m.i, p = new Float32Array(nv * 3); for (let i = 0; i < nv * 3; i++) p[i] = P[v0 * 3 + i] * m.u; if (m.rel) for (let i = 0; i < nv; i++) p[i * 3 + 1] += gh(p[i * 3] + m.o[0], p[i * 3 + 2] + m.o[2]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(C.slice(v0 * 4, (v0 + nv) * 4), 4, true)); let ix = I.slice(i0, i0 + ni); if (!m.q && m.o[0] < -4400) { let w = 0; for (let t = 0; t < ni; t += 3) { let on = false; for (let c = 0; c < 3; c++) if (freeway(p[ix[t + c] * 3] + m.o[0], p[ix[t + c] * 3 + 2] + m.o[2])) on = true; if (!on) { ix[w] = ix[t]; ix[w + 1] = ix[t + 1]; ix[w + 2] = ix[t + 2]; w += 3; } } ix = ix.slice(0, w); } g.setIndex(new THREE.BufferAttribute(ix, 1)); return g; };
    const K = [], F = [], by = new Map(); let t0 = performance.now(); const rest = async () => { if (performance.now() - t0 > 9) { await new Promise(requestAnimationFrame); t0 = performance.now(); } };
    for (const m of H.models) if (m.name.endsWith('~')) by.set(m.name.slice(0, -1), m);
    for (const m of H.models) {
      if (m.name.endsWith('~')) continue; await rest();
      if (!m.q) { const me = new THREE.Mesh(geo(m), mat); me.position.set(...m.o); me.name = 'west'; me.receiveShadow = true; me.castShadow = !m.fine; me.updateMatrix(); if (m.fine) { me.visible = false; F.push({ me, x: m.o[0], z: m.o[2] }); } (m.sat ? GS : G).add(me); continue; }
      const [a, k0] = m.q, far = by.get(m.name), X = new Float32Array(k0 * 2), A = new Float32Array(k0 * 16); let k = 0;
      for (let j = 0; j < k0; j++) { const i = k;
        if (j % 500 === 0) await rest(); const e = (a + j) * 14, x = D.getUint16(e, true) / 16 + H.at[0], z = D.getUint16(e + 2, true) / 16 + H.at[1], y = D.getInt16(e + 4, true) / 100, w = (D.getInt16(e + 6, true) + 32768) / 65535 * 2 * Math.PI - Math.PI; if (freeway(x, z)) continue; k++;      // no houses on the Western Freeway
        X[i * 2] = x; X[i * 2 + 1] = z; M4.compose(T3.set(x, gh(x, z) + y, z), Q4.setFromAxisAngle(UP, w), S3.set(D.getUint16(e + 8, true) / 4000, D.getUint16(e + 10, true) / 4000, D.getUint16(e + 12, true) / 4000)).toArray(A, i * 16);
      }
      const inst = (g, n, cast) => { const q = new THREE.InstancedMesh(g, mat, n); q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.count = 0; q.frustumCulled = false; q.castShadow = cast; q.receiveShadow = true; q.name = 'west ' + m.name; (m.sat ? GS : G).add(q); return q; };
      K.push({ X, A, k, near: inst(geo(m), /cottage/.test(m.name) ? Math.min(k, 200) : Math.min(k, 3000), /cottage|stair|fence|bush/i.test(m.name)), far: far ? inst(geo(far), k, true) : null });
    }
    try {      // the painted walls of West End: flat pieces with a picture on them
      const A = await (await fetch('data/westart.json?v=' + (window.BTEL_V || ''))).json(), g = new THREE.BufferGeometry(), tx = await new THREE.TextureLoader().loadAsync('data/' + A.img + '?v=' + (window.BTEL_V || '')); tx.colorSpace = THREE.SRGBColorSpace; tx.flipY = false; tx.anisotropy = 8;
      if (A.r) for (let i = 0; i < A.r.length; i++) if (A.r[i]) A.p[i * 3 + 1] += gh(A.p[i * 3], A.p[i * 3 + 2]); g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(A.uv, 2)); g.setIndex(A.i); g.computeVertexNormals(); const me = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tx, roughness: 0.9, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 })); me.name = 'west art'; me.receiveShadow = true; G.add(me);
    } catch (e) { console.warn('The painted walls of West End did not load.', e); }
    if (!west.on) return; G.name = 'west'; market = GS; GS.visible = west.saturday; scene.add(G); G.updateMatrixWorld(true); G.traverse(q => { q.matrixAutoUpdate = false; }); root = G; kits = K; fine = F; at = null;
  } catch (e) { console.warn('The buildings of Auchenflower and Toowong did not load.', e); west.on = false; } busy = false;
}
// near the camera the full houses with their stairs, fences and flowers stand; further away each house is its simple version
function sort(c) {
  at = c.clone(); west.near = west.small = 0; const h = Math.max(0, c.y - 12);
  for (const q of kits) {
    const R = q.far ? DETAIL : SMALL, r2 = R * R - h * h, N = q.near.instanceMatrix.array, F = q.far?.instanceMatrix.array, cap = N.length / 16; let a = 0, b = 0;
    for (let i = 0; i < q.k; i++) {
      const dx = q.X[i * 2] - c.x, dz = q.X[i * 2 + 1] - c.z, near = dx * dx + dz * dz < r2 && a < cap; if (!near && !F) continue;
      const T = near ? N : F, t = (near ? a++ : b++) * 16, s = i * 16; for (let j = 0; j < 16; j++) T[t + j] = q.A[s + j];
    }
    const put = (m, n) => { if (!n && !m.count) return; m.count = n; m.visible = n > 0; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = true; }; put(q.near, a); if (q.far) { put(q.far, b); west.near += a; } else west.small += a;
  }
  for (const f of fine) f.me.visible = Math.hypot(Math.max(0, Math.abs(f.x - c.x) - 160), h, Math.max(0, Math.abs(f.z - c.z) - 160)) < SMALL;
}
export function updateWest(scene, camera) {
  if (!west.on || busy) return; const c = camera.position, d = Math.hypot(Math.max(0, BOX[0] - c.x, c.x - BOX[1]), Math.max(0, BOX[2] - c.z, c.z - BOX[3]));
  if (!root) { if (d < NEAR) load(scene); return; }
  if (d > FAR) { root.removeFromParent(); root.traverse(p => { p.geometry?.dispose(); p.material?.map?.dispose(); p.dispose?.(); }); root = null; market = null; kits = []; fine = []; return; }
  if (market && market.visible !== west.saturday) market.visible = west.saturday;
  if (!at || at.distanceToSquared(c) > STEP * STEP) sort(c);
}
