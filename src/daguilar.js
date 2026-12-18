// The D'Aguilar Range: Astra's model (daguilar/, copied by tools/make_daguilar.py): Mount Nebo, Mount Glorious, Samford and the forest between.
// Attached when the view comes within about 3.9 km of its outline, let go beyond 4.9 km. Its ground takes the place of the plain map inside
// the outline (placemask), and its height grid is the ground for walking and riding. Far off, its hills get painted tree tops (as the far
// hills elsewhere do), fading out where its own trees stand.
import * as THREE from 'three';
const TREE_TONE = 1.9, TREE_LIFT = 0.55;      // the Range's trees: how much lighter they are drawn, and how much light their shaded sides get (by day)
import { setMask } from './placemask.js';
import { region } from './region.js';

export const DAG = { box: [-37784, -17769, -9476, 663] };
export const daguilarGap = (x, z) => { const b = DAG.box; return Math.hypot(Math.max(0, b[0] - x, x - b[2]), Math.max(0, b[1] - z, z - b[3])); };
// for Go To: [name, x, z, distance, direction, y] (filled from place.json)
export const DAGUILAR = [];

// painted canopy for the distant ridges: dark clumps and lit tops on green slopes, beyond where the real trees reach
const CANOPY = `
float dgH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float dgN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(dgH(i), dgH(i + vec2(1, 0)), f.x), mix(dgH(i + vec2(0, 1)), dgH(i + vec2(1, 1)), f.x), f.y); }
vec3 dgCanopy(vec2 p, vec3 g, float d) {
  float on = smoothstep(1100.0, 2000.0, d), gk = smoothstep(0.0, 0.035, g.g - max(g.r, g.b)); if (on * gk < 0.001) return g;
  float px = d * 0.0012, sc = max(24.0, px * 2.6), cl = dgN(p / sc) * 0.62 + dgN(p / (sc * 2.7) + 17.0) * 0.38, amp = 1.0 - smoothstep(90.0, 260.0, px);
  vec3 top = vec3(0.075, 0.105, 0.038), hole = vec3(0.022, 0.036, 0.016), cc = mix(hole, top, smoothstep(0.28, 0.78, cl)), avg = mix(hole, top, 0.5);
  return mix(g, mix(avg, cc, amp), on * gk * 0.85);
}
`;
function canopy(m) {
  if (!m || m.userData.dgCanopy) return; m.userData.dgCanopy = true; const was = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = function (s, r) {
    was?.call(this, s, r);
    s.vertexShader = 'varying vec3 vDgW;\n' + s.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vDgW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = 'varying vec3 vDgW;\n' + CANOPY + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = dgCanopy(vDgW.xz, diffuseColor.rgb, length(vDgW - cameraPosition));');
  };
  m.customProgramCacheKey = function () { return key.call(this) + '|dg'; }; m.needsUpdate = true;
}

export function buildDaguilar(APP) {
  const K = APP.daguilar = { state: 'off', on: false }, { camera, hooks, scene, env } = APP; let ridge = null, J = null, grid = null, t = 0, vt = 0, pend = null, wx = -1, wy = -1;
  const N = 2048, U = new THREE.Vector4(), base = new URL('daguilar/', document.baseURI).href, v = '?v=' + (window.BTEL_V || '');
  fetch(base + 'place.json' + v).then(r => r.json()).then(j => { J = j; DAG.box = j.box; for (const p of j.places) { const [n, tx, ty, tz, cx, cy, cz] = p, ox = cx - tx, oz = cz - tz; DAGUILAR.push([n, tx, tz, Math.max(60, Math.hypot(ox, cy - ty, oz)), Math.atan2(-ox, oz) * 180 / Math.PI, ty]); } makeGrid(); }).catch(e => console.error('D\'Aguilar outline not loaded', e));
  function makeGrid() {
    const b = J.box, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.fillStyle = '#fff';
    for (const r of J.mask) { g.beginPath(); r.forEach((p, i) => g[i ? 'lineTo' : 'moveTo']((p[0] - b[0]) / (b[2] - b[0]) * (N - 8) + 4, (p[1] - b[1]) / (b[3] - b[1]) * (N - 8) + 4)); g.closePath(); g.fill(); }
    const px = g.getImageData(0, 0, N, N).data; grid = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) grid[i] = px[i * 4]; const kx = (N - 8) / N / (b[2] - b[0]), kz = (N - 8) / N / (b[3] - b[1]); U.set(b[0] - 4 / N / kx, b[1] - 4 / N / kz, kx, kz);
  }
  const inside = (x, z) => { if (!grid) return false; const i = Math.floor((x - U.x) * U.z * N), j = Math.floor((z - U.y) * U.w * N); return i >= 0 && j >= 0 && i < N && j < N && grid[j * N + i] > 128; };
  K.inside = inside;
  // the height of the range's ground, or null away from it (or where its cells are not in yet)
  K.at = (x, z) => { if (!K.on || !inside(x, z)) return null; const h = ridge.hAt(x, z); return Number.isFinite(h) ? h : null; };
  async function attach() {
    K.state = 'loading'; const my = pend = {};
    try {
      const { attachRange } = await import('../daguilar/Range.js'); const r = await attachRange({ scene, base: base + 'tiles/', layers: { trees: false },      /* its forest is the game's own (wildwood.js, woods/daguilar.png), the same trees as everywhere else */ onError: e => console.warn('D\'Aguilar:', e?.message || e) });
      if (pend !== my) { r.dispose(); return; }      // left before it came
      ridge = r; K.model = r; r.root.traverse(o => { if (o.isMesh && o.material) { o.frustumCulled = true; if (o.userData.layer === 'ground' || /Ground/.test(o.material.name)) canopy(o.material); } });
      const c = camera.position; r.update(c.x, c.y, c.z, true); setMask('daguilar', J.mask); K.on = true; K.state = 'ready'; wx = wy = -1;
    } catch (e) { K.state = 'failed'; console.error('D\'Aguilar not loaded', e); }
  }
  function detach() { pend = null; if (ridge) { ridge.dispose(); ridge = null; K.model = null; } setMask('daguilar', null); K.on = false; K.state = 'off'; }
  // the far limit of each piece (userData.far), worked out from where it stands
  const sp = new THREE.Sphere();
  function farPass(c) { ridge.root.traverse(o => { if (o.isMesh && o.material?.name === 'Range Woodland' && !o.material.userData.toned) { const m = o.material, was = m.onBeforeCompile; m.color.setScalar(TREE_TONE); m.userData.toned = true; m.customProgramCacheKey = () => 'Woodland lifted';
      m.onBeforeCompile = (sh, r) => { was.call(m, sh, r); sh.fragmentShader = sh.fragmentShader.replace('totalEmissiveRadiance+=diffuseColor.rgb*(.032+.12*(1.-moon));', 'totalEmissiveRadiance+=diffuseColor.rgb*(.032+.12*(1.-moon)+' + TREE_LIFT.toFixed(2) + '*(1.-moon));'); }; m.needsUpdate = true; }      // its trees are much darker than the game's own under the game's light
    if (!o.isMesh || !o.userData.far) return; const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); sp.copy(g.boundingSphere).applyMatrix4(o.matrixWorld); o.visible = c.distanceTo(sp.center) - sp.radius < o.userData.far; }); }
  hooks.tick.push((sdt, dt) => {
    if ((t -= dt) > 0) return; t = 0.12; if (!J || !grid) return; const c = camera.position, d = daguilarGap(c.x, c.z);
    if (K.state === 'off' && d < 3900 && c.y < 6000) attach();
    else if ((K.state === 'ready' || K.state === 'loading') && (d > 4900 || c.y > 9000)) detach();
    if (K.state !== 'ready') return; ridge.update(c.x, c.y, c.z);
    if ((vt -= 0.12) <= 0) { vt = 0.5; farPass(c); }
    const n = Math.round((env?.night ?? 0) * 20) / 20, w = Math.round((APP.weather?.state?.rain ?? 0) * 20) / 20; if (n !== wx || w !== wy) { wx = n; wy = w; ridge.weather(n, w); }
  });
  K.busy = () => K.state === 'loading' || (ridge?.busy || 0) > 0;
  return K;
}
