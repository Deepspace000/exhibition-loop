// Red aviation lights on the tall towers: steady on the corners, a slow flash on the tallest.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hAt, inMap } from './world.js';

export function buildNightFx(scene, S) {
  const steady = [], flash = [], masts = [];
  for (const b of S.buildings) {
    if (b.h < 70) continue; let cx = 0, cz = 0, base = 0; for (const q of b.p) { cx += q[0]; cz += q[1]; base += hAt(q[0], q[1]); } cx /= b.p.length; cz /= b.p.length; base /= b.p.length;
    const top = base + b.h, tall = b.h > 130, mh = tall ? 9 : 4, lamp = (x, y, z, list, s = 0.9) => { const g = new THREE.BoxGeometry(s, s, s); g.translate(x, y, z); list.push(g); };
    const m = new THREE.CylinderGeometry(0.12, 0.2, mh, 5); m.translate(cx, top + mh / 2, cz); masts.push(m);
    lamp(cx, top + mh + 0.4, cz, tall ? flash : steady, tall ? 1.3 : 0.9);
    if (b.h > 100) for (let i = 0; i < b.p.length; i += Math.max(1, Math.round(b.p.length / 4))) lamp(cx + (b.p[i][0] - cx) * 0.9, top + 0.8, cz + (b.p[i][1] - cz) * 0.9, steady, 0.7);
  }
  const mk = list => { const mat = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false }), mesh = new THREE.Mesh(mergeGeometries(list), mat); scene.add(mesh); return mat; };
  const ms = steady.length ? mk(steady) : null, mf = flash.length ? mk(flash) : null;
  if (masts.length) scene.add(new THREE.Mesh(mergeGeometries(masts), new THREE.MeshStandardMaterial({ color: 0x8d9092, roughness: 0.6, metalness: 0.5 })));
  // lamps along the riverbank: warm, with a few coloured, every 16 m or so
  const bank = [[], [], []], posts = []; let k = 0; const walk = S.roads.filter(r => r.k === 'cycleway' && r.p[0][0] < -100 && r.p[0][1] > 900 && r.p[0][1] < 2500).flatMap(r => r.p), onWalk = (x, z) => x < -1160 && walk.some(q => Math.abs(q[0] - x) < 16 && Math.abs(q[1] - z) < 16);      // the Coronation Drive riverwalk has its own lamps (riverwalk.js)

  for (const a of S.areas) if (a.k === 'water' && /River/.test(a.n || '') && !/Pine River/.test(a.n)) for (let i = 0; i < a.p.length; i++) {
    const p = a.p[i], q = a.p[(i + 1) % a.p.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L > 400 || !inMap(p[0], p[1], 12) || !inMap(q[0], q[1], 12)) continue;
    for (let d = (k % 3) * 4; d < L; d += 13) {
      const x = p[0] + (q[0] - p[0]) * d / L, z = p[1] + (q[1] - p[1]) * d / L, nx = -(q[1] - p[1]) / L, nz = (q[0] - p[0]) / L;
      const s = hAt(x + nx * 7, z + nz * 7) > hAt(x - nx * 7, z - nz * 7) ? 1 : -1, lx = x + nx * 6 * s, lz = z + nz * 6 * s, y = hAt(lx, lz); if (y < 0.6 || y > 16 || onWalk(lx, lz)) continue;
      const g = new THREE.BoxGeometry(0.6, 0.8, 0.6); g.translate(lx, y + 4.2, lz); const pole = new THREE.CylinderGeometry(0.06, 0.09, 4.2, 6); pole.translate(lx, y + 1.9, lz); posts.push(pole); bank[k % 11 === 0 ? 1 : k % 17 === 0 ? 2 : 0].push(g); k++;
    }
  }
  if (posts.length) { const pm = new THREE.Mesh(mergeGeometries(posts), new THREE.MeshStandardMaterial({ color: 0x3a3f44, roughness: 0.6, metalness: 0.5 })); pm.name = 'river-lamp-posts'; scene.add(pm); }
  const mb = bank.map(l => l.length ? mk(l) : null);
  let t = 0;
  return { count: steady.length + flash.length, update(dt, night) {
    if (mb[0]) mb[0].color.setRGB(14 * night + 0.6, 7.2 * night + 0.58, 2.4 * night + 0.5); if (mb[1]) mb[1].color.setRGB(12 * night + 0.6, 1.2 * night + 0.56, 0.6 * night + 0.5); if (mb[2]) mb[2].color.setRGB(0.9 * night + 0.5, 3 * night + 0.55, 12 * night + 0.6);
    t += dt; const k = 0.35 + night * 3.2, on = (t % 1.8) < 0.9 ? 1 : 0.12;
    if (ms) ms.color.setRGB(k, k * 0.04, k * 0.03); if (mf) mf.color.setRGB(k * 1.4 * on, k * 0.05 * on, k * 0.03 * on);
  } };
}
