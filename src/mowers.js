// People who mow the lawn behind their house on fine days. They are drawn together with everybody else who walks about (the same figures), and all the mowers are one mesh.
// Where: data/mowers.json (tools/make_mowers.py), four back yards in every 800 m square. They walk up and down the lawn in rows until it is done, and then begin again.
import * as THREE from 'three';
import { hAt } from './world.js';
import { makeLook, POSE } from './people.js';
import { Kit } from './tipkit.js';

const FAR = 320, ROW = 0.55, MAX = 24; let Y = null, looks = [], mesh = null, near = [], T = 0, tick = 0, level = 0; const cells = new Map(), M = new THREE.Matrix4(), P = [0, 0, 0];
const h1 = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
export const mowers = { get near() { return near; }, get level() { return level; }, get yards() { return Y?.length || 0; } };
export async function loadMowers(scene) {
  const q = await (await fetch('data/mowers.json?v=' + (window.BTEL_V || ''))).json(); Y = q.map(([x, z, yaw, w, d], i) => { const n = Math.max(2, Math.floor(w * 2 / ROW)), run = d * 2 + ROW, u = h1(i + 1); return { x, z, yaw, w, d, n, run, L: n * run + w * 2 + d * 2, u, i, v: 0.85 + 0.3 * h1(i + 7), at: h1(i + 3) * n * run }; });
  for (const y of Y) { const k = Math.floor(y.x / 400) + ',' + Math.floor(y.z / 400); let c = cells.get(k); if (!c) cells.set(k, c = []); c.push(y); }
  let s = 99; const r = () => (s = s * 16807 % 2147483647) / 2147483647; looks = Array.from({ length: 40 }, () => { let L; do L = makeLook(r, 'park'); while (/suit|office|dress|blazer|school/.test(L.name)); return L; });
  const K = new Kit(); K.box(0, 0.14, 0, 0.52, 0.14, 0.62, 0, 0xffffff); K.box(0, 0.28, 0.03, 0.26, 0.2, 0.3, 0, 0x24272a); K.box(0, 0.48, 0.03, 0.2, 0.05, 0.22, 0, 0x55595c); K.box(0, 0.16, -0.52, 0.46, 0.34, 0.42, 0, 0x2f3234);
  for (const a of [-0.28, 0.28]) { for (const b of [-0.24, 0.24]) K.box(a, 0, b, 0.06, 0.21, 0.21, 0, 0x17181a); K.tube([[a * 0.8, 0.28, -0.25], [a * 0.8, 0.98, -0.98]], 0.014, 4, 0x2a2d30); } K.tube([[-0.23, 0.98, -0.98], [0.23, 0.98, -0.98]], 0.016, 4, 0x2a2d30);
  const m = K.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), 'lawn mowers', true); mesh = new THREE.InstancedMesh(m.geometry, m.material, MAX); mesh.name = 'lawn mowers'; mesh.castShadow = true; mesh.frustumCulled = false; mesh.count = 0; mesh.matrixAutoUpdate = false; const c = new THREE.Color(); for (let i = 0; i < MAX; i++) mesh.setColorAt(i, c.setHex(0xffffff)); scene.add(mesh);
}
// where somebody is after walking s metres: rows along the depth of the yard, one beside the other, then back round the edge to the start
function place(y, s, o) {
  let a, b, dir; const all = y.n * y.run; if (s < all) { const k = Math.floor(s / y.run), f = s - k * y.run, up = k % 2 === 0, e = Math.min(f, y.d * 2), turn = Math.max(0, f - y.d * 2) / ROW; a = -y.w + (k + turn) * ROW; b = up ? -y.d + e : y.d - e; dir = turn ? (up ? 0 : Math.PI) + (up ? 1 : -1) * Math.PI * turn : up ? 0 : Math.PI; }
  else { const f = (s - all) / (y.w * 2 + y.d * 2), a0 = -y.w + y.n * ROW, b0 = y.n % 2 ? y.d : -y.d; a = a0 + (-y.w - a0) * f; b = b0 + (-y.d - b0) * f; dir = Math.atan2(-y.w - a0, -y.d - b0); }
  const S = Math.sin(y.yaw), C = Math.cos(y.yaw); o[0] = y.x + C * a + S * b; o[1] = y.z - S * a + C * b; o[2] = y.yaw + dir; return o;
}
const HUE = [0xb3271e, 0x2c7a3f, 0xd8732c, 0xd9b92e, 0x3a5f8f]; const col = new THREE.Color();
export function updateMowers(APP, camera, sdt, dt) {
  if (!mesh) return; const c = camera.position, folk = APP.life?.people?.folk; T += sdt;
  if ((tick -= dt) < 0) { tick = 0.6; const h = APP.env.minutes / 60 % 24, N = APP.weather?.now?.() || {}, s = N.s || {}, fine = (s.rain || 0) < 0.05 && (s.storm || 0) < 0.1 && (s.fog || 0) < 0.4; level = fine ? Math.min(1, Math.max(0, (h - 7) / 1.5)) * Math.min(1, Math.max(0, (17.6 - h) / 1)) : 0; near = [];
    if (level > 0 && c.y < 420) { const i = Math.floor(c.x / 400), j = Math.floor(c.z / 400); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const y of cells.get((i + a) + ',' + (j + b)) || []) { const d = Math.hypot(y.x - c.x, y.z - c.z); if (y.u <= level && d < FAR) near.push([d, y]); } near.sort((a, b) => a[0] - b[0]); near.length = Math.min(near.length, MAX); near = near.map(q => q[1]); near.forEach((y, i) => mesh.setColorAt(i, col.setHex(HUE[y.i % HUE.length]))); mesh.instanceColor.needsUpdate = true; } }
  mesh.count = folk ? near.length : 0; mesh.visible = mesh.count > 0; if (!mesh.count) return;
  near.forEach((y, i) => { const [x, z, yaw] = place(y, (y.at + T * y.v) % y.L, P), g = hAt(x, z) + 0.03; folk.add(looks[y.i % looks.length], x, g, z, yaw, POSE.walk, ((T * y.v + y.at) * 4.8 / looks[y.i % looks.length].h) % 6.28319); M.makeRotationY(yaw).setPosition(x + Math.sin(yaw) * 1.3, hAt(x + Math.sin(yaw) * 1.3, z + Math.cos(yaw) * 1.3) + 0.03, z + Math.cos(yaw) * 1.3); mesh.setMatrixAt(i, M); }); mesh.instanceMatrix.needsUpdate = true;
}
