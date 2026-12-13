// Roma Street Parkland: the Spectacle Garden's patterned flower beds, the lake fountain, the garden pond with floating flower pots, pavilions.
import * as THREE from 'three';
import { settle } from './device.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hAt, rng } from './world.js';

const centre = p => [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length];
// areas of the parkland that stay open (no trees)
export const openLawns = S => S.areas.filter(a => /^(Celebration Lawn|Sunset Glade|Banyan Lawn|Frangipani Lawn|Spectacle Garden|Open ground)$/.test(a.n || '') || (a.k === 'grass' && /^(East Lawn|Kidney Lawn|Lady Bowen Lawn|Rainforest Hideaway)$/.test(a.n || '')) || /P Block Lawn/.test(a.n || '') || (a.k === 'grass' && (([x, z]) => x > 200 && x < 340 && z > 2500 && z < 2640)(centre(a.p))) || (a.k === 'grass' && !a.n && (([x, z]) => Math.hypot(x + 945, z - 883) < 12)(centre(a.p))));

function gardenTexture(poly, x0, z0, w, h) {
  const px = 12, c = document.createElement('canvas'); c.width = Math.ceil(w * px); c.height = Math.ceil(h * px); const g = c.getContext('2d'), r = rng(1234), W = c.width, H = c.height;
  g.beginPath(); poly.forEach((q, i) => g[i ? 'lineTo' : 'moveTo']((q[0] - x0) * px, (q[1] - z0) * px)); g.closePath(); g.save(); g.clip();
  const PINK = '#d9257e', YEL = '#f0c21a', VIO = '#6a35c0', WHT = '#efe9f2', RED = '#d42a22', LIL = '#b79ae0', ORG = '#f07a1c', HEDGE = '#1f4a1c', LAWN = '#5c9a35', PATH = '#d8b9a4';
  const blooms = (col, n, test) => { g.fillStyle = col; for (let i = 0; i < n; i++) { const x = r() * W, y = r() * H; if (test(x, y)) g.fillRect(x, y, 2 + r() * 3, 2 + r() * 3); } };
  g.fillStyle = LAWN; g.fillRect(0, 0, W, H); blooms('#4c862c', 9000, () => true);
  const band = (pts, width, col) => { g.strokeStyle = col; g.lineWidth = width * px; g.lineJoin = 'miter'; g.lineCap = 'butt'; g.beginPath(); pts.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0] * W, q[1] * H)); g.stroke(); };
  const curve = (y, amp, ph, n = 40) => Array.from({ length: n + 1 }, (_, i) => [i / n, y + amp * Math.sin(i / n * 6.283 + ph)]);
  // sweeping beds in strips of colour, hedged edges, paths between
  [[0.16, [VIO, YEL, VIO]], [0.36, [PINK, WHT, LIL]], [0.62, [RED, ORG, YEL]], [0.84, [LIL, PINK, VIO]]].forEach(([y, cs], k) => { cs.forEach((col, j) => band(curve(y + (j - 1) * 2.6 / h, 0.035, k), 2.4, col)); band(curve(y - 4.4 / h, 0.035, k), 0.7, HEDGE); band(curve(y + 4.4 / h, 0.035, k), 0.7, HEDGE); });
  [0.26, 0.5, 0.74].forEach((y, k) => band(curve(y, 0.035, k + 0.5), 3, PATH));
  // zigzag hedge over gold and white diamonds
  const zz = Array.from({ length: 13 }, (_, i) => [0.5 + i * 0.037, 0.43 + (i % 2 ? 0.05 : -0.02)]); band(zz.map(q => [q[0], q[1] + 0.03]), 3, YEL); band(zz, 1.1, '#7d9a1e');
  // swirls in violet on gold
  g.lineCap = 'round'; for (let i = 0; i < 26; i++) { const x = (0.08 + r() * 0.36) * W, y = (0.56 + r() * 0.12) * H, rad = (0.6 + r() * 1.1) * px; g.strokeStyle = i % 2 ? VIO : YEL; g.lineWidth = 0.55 * px; g.beginPath(); g.arc(x, y, rad, r() * 6, r() * 6 + 4); g.stroke(); }
  // the round bed: ring path, lilac ring, pink and gold star
  const cx = 0.3 * W, cy = 0.36 * H, R = Math.min(11, h * 0.16) * px, disc = (rad, col) => { g.fillStyle = col; g.beginPath(); g.arc(cx, cy, rad, 0, 7); g.fill(); };
  const star = (n, a, b, col, rot = 0) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < n * 2; i++) { const t = rot + i * Math.PI / n, q = i % 2 ? b : a; g.lineTo(cx + Math.cos(t) * q, cy + Math.sin(t) * q); } g.fill(); };
  disc(R, '#cfc9c2'); disc(R * 0.8, LAWN); disc(R * 0.74, LIL); star(6, R * 0.74, R * 0.42, PINK); star(6, R * 0.5, R * 0.28, VIO, 0.52); disc(R * 0.3, YEL); star(8, R * 0.26, R * 0.12, RED); disc(R * 0.08, WHT);
  // speckle so the beds read as flowers
  const img = g.getImageData(0, 0, W, H), d = img.data; for (let i = 0; i < d.length; i += 4) { const k = 0.5 + r() * 0.42, m = (d[i] * 0.3 + d[i + 1] * 0.5 + d[i + 2] * 0.2), leaf = r() < 0.3 ? 0.55 : 0.22; d[i] = (d[i] * 0.78 + m * 0.22) * k * (1 - leaf) + 52 * leaf; d[i + 1] = (d[i + 1] * 0.78 + m * 0.22) * k * (1 - leaf) + 84 * leaf; d[i + 2] = (d[i + 2] * 0.78 + m * 0.22) * k * (1 - leaf) + 34 * leaf; } g.putImageData(img, 0, 0); g.restore();
  // keep only the garden outline
  g.globalCompositeOperation = 'destination-in'; g.beginPath(); poly.forEach((q, i) => g[i ? 'lineTo' : 'moveTo']((q[0] - x0) * px, (q[1] - z0) * px)); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 16; return settle(t);
}

export function buildParkland(scene, S) {
  const add = (o, name) => { o.name = 'parkland-' + name; o.receiveShadow = true; scene.add(o); return o; };
  const gd = S.areas.find(a => a.n === 'Spectacle Garden');
  if (gd) {
    const xs = gd.p.map(q => q[0]), zs = gd.p.map(q => q[1]), x0 = Math.min(...xs), z0 = Math.min(...zs), w = Math.max(...xs) - x0, h = Math.max(...zs) - z0, nx = Math.ceil(w / 2), nz = Math.ceil(h / 2), pos = [], uv = [], idx = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + w * i / nx, z = z0 + h * j / nz; pos.push(x, hAt(x, z) + 0.14, z); uv.push(i / nx, j / nz); if (i < nx && j < nz) { const a = j * (nx + 1) + i; idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: gardenTexture(gd.p, x0, z0, w, h), alphaTest: 0.5, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })), 'garden');
  }
  const ponds = S.areas.filter(a => a.k === 'water').map(a => [a, centre(a.p)]), lake = ponds.find(([, c]) => Math.hypot(c[0] + 902, c[1] - 848) < 25), pond = ponds.find(([, c]) => Math.hypot(c[0] + 814, c[1] - 867) < 12);
  if (pond) { const r = rng(9), list = []; for (let i = 0; i < 9; i++) { const q = pond[0].p[(r() * pond[0].p.length) | 0], f = 0.15 + r() * 0.5, b = new THREE.IcosahedronGeometry(0.75, 1); b.scale(1, 0.7, 1); b.translate(pond[1][0] + (q[0] - pond[1][0]) * f, (pond[0].wy || 0) + 0.35, pond[1][1] + (q[1] - pond[1][1]) * f); list.push(b); } add(new THREE.Mesh(mergeGeometries(list), new THREE.MeshStandardMaterial({ color: 0xc4201c, roughness: 0.8, flatShading: true })), 'pots'); }
  let jet = null;
  if (lake) {                                        // fountain: 900 drops on ballistic paths, 9 m high
    const N = 900, p = new Float32Array(N * 3); for (let i = 0; i < N; i++) p.set([Math.random(), Math.random(), Math.random()], i * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    jet = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uB: { value: 1 } },
      vertexShader: 'uniform float uT; varying float vA; void main(){ float t = fract(position.x + uT * 0.36), a = position.y * 6.283, s = 0.25 + 4.2 * position.z * position.z; vec3 q = vec3(cos(a) * s * t, 36.0 * t * (1.0 - t), sin(a) * s * t); vA = 1.0 - 0.5 * t; vec4 m = modelViewMatrix * vec4(q, 1.0); gl_Position = projectionMatrix * m; gl_PointSize = clamp(900.0 / -m.z, 2.0, 22.0); }',
      fragmentShader: 'uniform float uB; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(vec3(uB), vA * 0.75 * (1.0 - 2.0 * d)); }' }));
    jet.frustumCulled = false; jet.position.set(lake[1][0], (lake[0].wy || 0) + 0.2, lake[1][1]); add(jet, 'fountain');
  }
  return { garden: !!gd, lake: lake && lake[1], update(dt, night) { if (jet) { jet.material.uniforms.uT.value += dt; jet.material.uniforms.uB.value = 1.6 - 1.1 * night; } } };
}
