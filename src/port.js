// Fisherman Islands, the Port of Brisbane: Astra's model (port/, copied by tools/make_port.py). Loaded when the camera comes near; its ground takes the place of the plain map there.
import * as THREE from 'three';
import { uni, region } from './region.js';
import { LITE } from './device.js';
import { dressPort, portTraffic } from './portlife.js';

export const PORT = [14100, -8650], R = 3400;      // its middle and how far it reaches
export const portGap = (x, z) => Math.max(0, Math.hypot(x - PORT[0], z - PORT[1]) - R);
// the port's own directions: along the quay and away from it
const AX = [0.5276, -0.8495], AY = [0.8495, 0.5276], STEP = 96, LIT = [-1900, 2700, -40, 1080];
// at night the yards are lit by high lamps in rows; by day the colours are a little deeper than in the model, to suit the light here
function light(root) {
  const done = new Set(); root.traverse(o => { if (!o.isMesh || done.has(o.material)) return; const m = o.material; done.add(m); const old = m.onBeforeCompile, key = m.customProgramCacheKey?.call(m) || ''; m.color.multiplyScalar(0.7);
    m.onBeforeCompile = function (s, r) {
      old?.call(this, s, r); s.uniforms.uNight = uni.uNight; s.vertexShader = 'varying vec3 vLampP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n { vec4 lp = vec4(position, 1.0);\n#ifdef USE_INSTANCING\n lp = instanceMatrix * lp;\n#endif\n vLampP = (modelMatrix * lp).xyz; }');
      s.fragmentShader = 'varying vec3 vLampP; uniform float uNight;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (uNight > 0.01) { vec2 q = vLampP.xz - vec2(${(15113.7 - 1201 * 0.99836).toFixed(1)}, ${(-9413.7 + 682).toFixed(1)}); vec2 g = vec2(dot(q, vec2(${AX})), dot(q, vec2(${AY}))); vec2 c = (fract(g / ${STEP}.0) - 0.5) * ${STEP}.0;
          float a = smoothstep(${LIT[0]}.0, ${LIT[0] + 60}.0, g.x) * smoothstep(${LIT[1]}.0, ${LIT[1] - 60}.0, g.x) * smoothstep(${LIT[2] - 60}.0, ${LIT[2]}.0, g.y) * smoothstep(${LIT[3]}.0, ${LIT[3] - 60}.0, g.y);
          totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.88, 0.68) * uNight * a * (0.1 + 0.75 * exp(-dot(c, c) / 900.0)) * smoothstep(70.0, 20.0, vLampP.y); }`);
    }; m.customProgramCacheKey = () => key + '|port-lamps'; m.needsUpdate = true; });
}
export function buildPort(APP) {
  const P = APP.port = { state: 'off', on: false }, { camera, hooks, scene } = APP; let port = null, J = null, grid = null, t = 0; const N = 1024;
  async function load() {
    P.state = 'loading'; APP.shell?.toast?.('Loading the Port of Brisbane');
    try {
      const base = new URL('port/', document.baseURI).href; J = await (await fetch(base + 'place.json?v=' + (window.BTEL_V || ''))).json(); const { loadPort } = await import('../port/Port.js');
      port = await loadPort({ base, city: true, shadows: LITE < 2, ribs: LITE < 2, traffic: LITE < 2, position: new THREE.Vector3(J.at[0], 0, J.at[1]) }); port.root.scale.set(J.scale[0], 1, J.scale[1]); try { await dressPort(port.root, base); } catch (e) { console.error('port cars not shaped', e); } light(port.root);
      const b = J.box, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.fillStyle = '#fff'; for (const poly of J.mask) { g.beginPath(); for (const r of poly) { r.forEach((p, i) => g[i ? 'lineTo' : 'moveTo']((p[0] - b[0]) / (b[2] - b[0]) * (N - 8) + 4, (p[1] - b[1]) / (b[3] - b[1]) * (N - 8) + 4)); g.closePath(); } g.fill('evenodd'); }
      const px = g.getImageData(0, 0, N, N).data; grid = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) grid[i] = px[i * 4]; const tx = new THREE.DataTexture(grid, N, N, THREE.RedFormat); tx.minFilter = tx.magFilter = THREE.LinearFilter; tx.needsUpdate = true;
      const kx = (N - 8) / N / (b[2] - b[0]), kz = (N - 8) / N / (b[3] - b[1]); uni.uPortM.value = tx; uni.uPort.value.set(b[0] - 4 / N / kx, b[1] - 4 / N / kz, kx, kz);
      region.addNames?.(J.places.map(([n, x, z]) => [n, x * J.scale[0] + J.at[0], z * J.scale[1] + J.at[1]])); Object.assign(P, { port, state: 'ready', on: true }); lamps(); scene.add(port.root); port.root.updateMatrixWorld(true); uni.uPortOn.value = 1; try { P.traffic = portTraffic(scene, port.root, J, P.at2); } catch (e) { console.error('port vehicles not built', e); }
    } catch (e) { P.state = 'failed'; console.error('Port of Brisbane not loaded', e); }
  }
  let heads = null; function lamps() {      // the lamp posts: a pole with a lamp head that shines at night
    const L = [], ox = J.at[0] - 1201 * J.scale[0], oz = J.at[1] + 682 * J.scale[1]; for (let i = Math.floor(LIT[0] / STEP); i * STEP < LIT[1]; i++) for (let j = 0; j * STEP < LIT[3]; j++) { const a = (i + 0.5) * STEP, b = (j + 0.5) * STEP, x = ox + AX[0] * a + AY[0] * b, z = oz + AX[1] * a + AY[1] * b; if (P.at2(x, z)) L.push([x, z]); }
    const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.4, 30, 6).translate(0, 18.8, 0), new THREE.MeshStandardMaterial({ color: 0x8b9094, roughness: 0.6 }), L.length), head = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.9, 1.5, 0.7, 10).translate(0, 34, 0), heads = new THREE.MeshStandardMaterial({ color: 0xc9ccd0, emissive: 0xffe2b0, emissiveIntensity: 0 }), L.length), m = new THREE.Matrix4();
    L.forEach(([x, z], i) => { m.makeTranslation(x, 0, z); pole.setMatrixAt(i, m); head.setMatrixAt(i, m); }); const g = P.lamps = new THREE.Group(); g.name = 'port lamps'; for (const o of [pole, head]) { o.computeBoundingSphere(); g.add(o); } scene.add(g);
  }
  P.at2 = (x, z) => { const u = uni.uPort.value, i = Math.floor((x - u.x) * u.z * N), j = Math.floor((z - u.y) * u.w * N); return i >= 0 && j >= 0 && i < N && j < N && grid[j * N + i] > 128; };
  P.go = () => { if (P.state === 'off' || P.state === 'failed') load(); };
  // the height of the port's ground, or null away from it
  P.at = (x, z) => { if (!P.on) return null; const u = uni.uPort.value, i = Math.floor((x - u.x) * u.z * N), j = Math.floor((z - u.y) * u.w * N); return i < 0 || j < 0 || i >= N || j >= N || grid[j * N + i] < 128 ? null : 3.8; };
  hooks.tick.push((sdt, dt) => {
    const c = camera.position; if ((t -= dt) <= 0) { t = 0.3; const d = portGap(c.x, c.z); if (d < 6000 && P.state === 'off') load(); if (port && heads && P.lamps) { const v = d < 16000 && c.y < 16000; if (port.root.visible !== v) { port.root.visible = P.lamps.visible = v; if (P.traffic) P.traffic.group.visible = v; } heads.emissiveIntensity = 14 * APP.env.night; uni.uPortOn.value = v ? 1 : 0; } }
    if (port?.root.visible) { port.update(Math.min(sdt, dt * 10)); P.traffic?.update(Math.min(sdt, dt * 10)); }
  });
  return P;
}
