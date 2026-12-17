// The Brisbane Tramway Museum at Ferny Grove, beside the railway: the tracks as they lie in the map, the wire above them, trams standing at the sheds and one that takes visitors round the grounds.
// Brisbane's trams ran until 1969: the silver and blue ones with four motors from 1938 on, and the older brown and cream ones with an open middle. Built only while the camera is near.
import * as THREE from 'three';
import { hAt } from './world.js';
import { Kit } from './tipkit.js';

const AT = [-8800, -5285], NEAR = 900, TRACKS = [
  [[-8741.2, -5339.3], [-8764.8, -5345.1], [-8772.5, -5347], [-8784.8, -5350], [-8820.4, -5358.7]], [[-8799.9, -5275.9], [-8790.1, -5272.1], [-8785.1, -5270.8], [-8781.6, -5270.5], [-8778.5, -5270.7], [-8772.4, -5270.1]],
  [[-8769.1, -5268.6], [-8749.6, -5260.4], [-8746.1, -5257.9], [-8743.4, -5253.2], [-8741.1, -5246.5]], [[-8746.6, -5285.4], [-8740.5, -5240.3], [-8743.3, -5230.3], [-8751.4, -5223], [-8762.3, -5219.7], [-8777.2, -5219.3], [-8807.4, -5222.8], [-8819.5, -5224.6], [-8831.1, -5225.4]],
  [[-8832.3, -5218.4], [-8828.8, -5218.1], [-8825.1, -5218.7], [-8819.1, -5221.1], [-8815.4, -5222.4], [-8807.4, -5222.8]], [[-8764.8, -5345.1], [-8756.4, -5339.1], [-8746.6, -5285.4], [-8748.5, -5274.5], [-8752.6, -5270.1], [-8756, -5268.1], [-8762.9, -5267.1], [-8772.4, -5270.1], [-8798, -5280.4]],
  [[-8740.5, -5342.1], [-8766.7, -5348.4], [-8819.1, -5360.9]]];
const RIDE = [[-8822, -5224.9], [-8807.4, -5222.8], [-8777.2, -5219.3], [-8762.3, -5219.7], [-8751.4, -5223], [-8743.3, -5230.3], [-8740.5, -5240.3], [-8746.6, -5285.4], [-8756.4, -5339.1], [-8764.8, -5345.1], [-8784.8, -5350], [-8812, -5356.6]];
const STAND = [[[-8799.9, -5275.9], [-8785.1, -5270.8], 0], [[-8819.1, -5360.9], [-8790, -5353.96], 1], [[-8749.6, -5260.4], [-8769.1, -5268.6], 1]];

// a smooth line through the points, one point every metre and a half
function smooth(p) { const c = new THREE.CatmullRomCurve3(p.map(q => new THREE.Vector3(q[0], 0, q[1])), false, 'centripetal'), n = Math.max(2, Math.round(c.getLength() / 1.5)); return c.getSpacedPoints(n).map(v => [v.x, v.z]); }
// one tram, 13.6 m long, along z, wheels on y = 0
function tram(K, G, old) {
  const L = 6.8, W = 1.14, low = old ? 0x5b2a1c : 0xb9c0c4, band = old ? 0xe9dcb4 : 0x2d5f9a, roof = old ? 0xd8d2c0 : 0x9aa3a8;
  for (const z of [-2.9, 2.9]) { K.box(0, 0.18, z, 1.7, 0.34, 2.7, 0, 0x26292c); for (const a of [-0.9, 0.9]) for (const s of [-0.72, 0.72]) K.tube([[s - 0.06, 0.34, z + a], [s + 0.06, 0.34, z + a]], 0.34, 12, 0x45494c); }
  K.box(0, 0.52, 0, W * 2, 0.2, L * 2 - 0.5, 0, 0x2f3336); K.box(0, 0.7, 0, W * 2, 0.68, L * 2 - 0.9, 0, low); K.box(0, 1.38, 0, W * 2 + 0.04, 0.12, L * 2 - 0.86, 0, band);
  for (const e of [-1, 1]) { K.box(0, 0.6, e * (L - 0.28), W * 1.75, 0.8, 0.5, 0, low); K.box(0, 1.38, e * (L - 0.28), W * 1.78, 0.12, 0.54, 0, band); K.box(0, 0.42, e * (L + 0.02), W * 1.5, 0.22, 0.16, 0, 0x26292c); K.tube([[0, 1.12, e * (L - 0.06)], [0, 1.12, e * (L + 0.04)]], 0.13, 14, 0xfff3c8);
    for (const x of [-W * 0.86, 0, W * 0.86]) K.box(x, 1.5, e * (L - 0.3), 0.09, 0.9, 0.46, 0, band); G.box(0, 1.5, e * (L - 0.3), W * 1.7, 0.88, 0.4, 0, 0x31424c); K.box(0, 2.4, e * (L - 0.3), W * 1.76, 0.3, 0.5, 0, band); K.box(0, 2.45, e * (L - 0.02), 0.9, 0.2, 0.06, 0, 0x101214); }
  const open = old ? 1.9 : 0.75; G.box(0, 1.5, 0, W * 2 - 0.1, 0.9, L * 2 - 1.1, 0, 0x31424c);
  for (let z = -L + 0.55; z < L - 0.4; z += 0.92) for (const s of [-1, 1]) K.box(s * (W - 0.02), 1.5, z, 0.08, 0.92, Math.abs(z) < open ? 0.07 : 0.12, 0, old ? band : low);
  for (const s of [-1, 1]) K.box(s * (W + 0.005), 0.72, 0, 0.05, old ? 0.62 : 1.66, open * 2, 0, old ? 0x1d2226 : 0x2d5f9a);
  K.box(0, 2.4, 0, W * 2, 0.28, L * 2 - 0.9, 0, low); K.box(0, 2.68, 0, W * 2 - 0.2, 0.16, L * 2 - 0.5, 0, roof); K.box(0, 2.84, 0, W * 1.2, 0.2, L * 2 - 2.6, 0, roof);
  for (const e of [-1, 1]) K.box(0, 3.04, e * 1.1, 0.34, 0.12, 1.1, 0, 0x55595c); K.tube([[0, 3.12, -0.9], [0, 5.42, -5.1]], 0.03, 5, 0x3a3e41);
}

export function buildTramway(APP) {
  const { scene, camera, hooks } = APP, M = APP.tramway = { on: false, d: 0 }; let g = null, car = null, path = null, sum = 0, t = 1, s = 0, dir = 1, wait = 20;
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), glass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.3, transparent: true, opacity: 0.62 }), probe = () => TRACKS.reduce((a, l) => a + l.reduce((b, p) => b + hAt(p[0], p[1]), 0), 0);
  const pair = old => { const K = new Kit(), G = new Kit(); tram(K, G, old); const o = new THREE.Group(); o.add(K.mesh(paint, 'museum tram'), G.mesh(glass, 'museum tram glass', false)); return o; };
  function make() {
    if (g) { scene.remove(g); g.traverse(o => o.geometry?.dispose()); } g = new THREE.Group(); g.name = 'tramway museum'; const K = new Kit();
    const road = [...TRACKS.map(smooth)]; for (const l of road) {
      const h = l.map(p => hAt(p[0], p[1]) + 0.1);
      for (let i = 0; i < l.length - 1; i++) { const a = l[i], b = l[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L, ya = h[i], yb = h[i + 1], q = (p, o, y) => [p[0] + nx * o, y, p[1] + nz * o];
        K.quad(q(a, 1.35, ya - 0.04), q(b, 1.35, yb - 0.04), q(b, -1.35, yb - 0.04), q(a, -1.35, ya - 0.04), 0x8d8676);
        for (const r of [-0.7175, 0.7175]) { K.quad(q(a, r + 0.035, ya + 0.06), q(b, r + 0.035, yb + 0.06), q(b, r - 0.035, yb + 0.06), q(a, r - 0.035, ya + 0.06), 0xa7a29a); for (const e of [-1, 1]) { const A = [q(a, r + e * 0.035, ya + 0.06), q(a, r + e * 0.035, ya - 0.05), q(b, r + e * 0.035, yb - 0.05), q(b, r + e * 0.035, yb + 0.06)]; if (e > 0) A.reverse(); K.quad(...A, 0x6d4a3a); } }
        K.box((a[0] + b[0]) / 2, (ya + yb) / 2 - 0.08, (a[1] + b[1]) / 2, 2.1, 0.07, 0.22, Math.atan2(b[0] - a[0], b[1] - a[1]), 0x6b5a48); }
      K.tube(l.filter((p, i) => i % 5 === 0 || i === l.length - 1).map(p => [p[0], hAt(p[0], p[1]) + 5.5, p[1]]), 0.012, 3, 0x2b2f34);
    }
    const main = smooth(RIDE); for (let i = 6; i < main.length - 4; i += 18) { const a = main[i], b = main[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L, x = a[0] + nx * 2.5, z = a[1] + nz * 2.5, y = hAt(x, z); K.tube([[x, y - 0.3, z], [x, y + 6.3, z]], 0.09, 8, 0x4d6a58); K.tube([[x, y + 6, z], [a[0], y + 5.75, a[1]]], 0.035, 5, 0x4d6a58); }
    g.add(K.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), 'tram tracks and wire'));
    for (const [a, b, old] of STAND) { const o = pair(old), L = Math.hypot(b[0] - a[0], b[1] - a[1]), f = 8 / L, x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f; o.position.set(x, hAt(x, z) + 0.16, z); o.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]); g.add(o); }
    path = main.map((p, i) => [p[0], hAt(p[0], p[1]) + 0.16, p[1]]); let d = 0; path.forEach((p, i) => { if (i) d += Math.hypot(p[0] - path[i - 1][0], p[2] - path[i - 1][2]); p.push(d); }); M.len = d; car = pair(0); g.add(car); scene.add(g);
  }
  const P = d => { d = Math.min(M.len, Math.max(0, d)); let i = 0; while (i < path.length - 2 && path[i + 1][3] < d) i++; const a = path[i], b = path[i + 1], f = (d - a[3]) / (b[3] - a[3] || 1); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; };
  hooks.tick.push((sdt, dt) => {
    if ((t -= dt) < 0) { t = 1.5; const c = camera.position, on = Math.hypot(c.x - AT[0], c.z - AT[1]) < NEAR && c.y < 1200; if (on) { const q = probe(); if (!g || Math.abs(q - sum) > 0.5) { sum = q; make(); } } if (g) g.visible = on; M.on = on; }
    if (!M.on || !car) return; const h = APP.env.minutes / 60 % 24, run = h > 9 && h < 17; if (wait > 0) { if (run) wait -= sdt; return; }      // the ride runs from nine to five
    const left = dir > 0 ? M.len - 7 - s : s - 7, v = Math.min(5, Math.sqrt(Math.max(0.04, 0.9 * left))); s += dir * v * Math.min(0.5, sdt); if (left < 0.1) { dir = -dir; wait = 40; s = Math.min(M.len - 7, Math.max(7, s)); }
    const a = P(s - 2.9), b = P(s + 2.9); car.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); car.rotation.set(-Math.atan2(b[1] - a[1], 5.8), Math.atan2(b[0] - a[0], b[2] - a[2]), 0, 'YXZ'); M.d = s;
  });
  s = 7;
  return M;
}
