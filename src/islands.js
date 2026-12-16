// Street islands: the raised strip between the two halves of a street, with a kerb, grass, rounded ends and small trees. prepIslands finds them before the kerbs are laid; buildIslands draws them.
import * as THREE from 'three';
import { hAt, resample, roadLine, rng } from './world.js';
import { Kit } from './tipkit.js';
import { slim } from './device.js';
const OK = /^(residential|unclassified|tertiary|secondary|primary|living_street)$/, C = 24; let PLAN = [], G = new Map(); const key = (x, z) => Math.floor(x / C) * 100003 + Math.floor(z / C);
const put = (M, k, v) => { let l = M.get(k); if (!l) M.set(k, l = []); l.push(v); };
// is this place on a street island (or within pad of one)?
export const onIsland = (x, z, pad = 0) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of G.get((Math.floor(x / C) + i) * 100003 + (Math.floor(z / C) + j)) || []) if (Math.hypot(q[0] - x, q[1] - z) < q[2] + pad) return true; return false; };
export function prepIslands(S) {
  PLAN = []; G = new Map(); const E = new Map(), A = new Map(), L = [];
  S.roads.forEach((r, ri) => { if (r.br || r.tn || r.layer || !OK.test(r.k)) return; const p = resample(r.p, 2), n = p.length, pair = r.ow && r.n && r.w > 4; if (n < 2) return;
    const P = p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [q[0], q[1], (b[0] - a[0]) / l, (b[1] - a[1]) / l, r, ri]; }); for (const q of P) { put(A, key(q[0], q[1]), q); if (pair) put(E, key(q[0], q[1]), q); } if (pair) L.push([r, ri, p, P]); });
  const round = (M, x, z, f) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of M.get((Math.floor(x / C) + i) * 100003 + (Math.floor(z / C) + j)) || []) f(q); };
  for (const [r, ri, p, P] of L) {
    const hw = r.w / 2; let run = []; const end = () => { if (run.length > 4) PLAN.push({ r, ri, p, run }); run = []; };
    P.forEach((q, i) => {      // traffic keeps left, so the other half of the street is on the right
      let gap = null; round(E, q[0], q[1], o => { if (o[4].n !== r.n || o[5] === ri || o[2] * q[2] + o[3] * q[3] > -0.8) return; const dx = o[0] - q[0], dz = o[1] - q[1], al = dx * q[2] + dz * q[3], lat = -dx * q[3] + dz * q[2], g = lat - hw - o[4].w / 2; if (Math.abs(al) < 1.6 && g > 0.7 && g < 15 && (gap === null || g < gap)) gap = g; });
      if (gap !== null) { const m = hw + gap / 2, x = q[0] - q[3] * m, z = q[1] + q[2] * m; let hit = false; round(A, x, z, o => { if (hit || o[5] === ri || o[4].n === r.n && Math.abs(o[2] * q[2] + o[3] * q[3]) > 0.7) return; if (Math.hypot(o[0] - x, o[1] - z) < o[4].w / 2 + 1.6) hit = true; }); if (hit) gap = null; }
      if (gap === null) end(); else run.push([i, gap]);
    }); end();
  }
  for (const { p, r, run } of PLAN) { const n = p.length; for (const [i, g] of run) { const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, m = r.w / 2 + g / 2, x = p[i][0] - (b[1] - a[1]) / l * m, z = p[i][1] + (b[0] - a[0]) / l * m; put(G, key(x, z), [x, z, g / 2]); } }
  // trees on the wider ones
  const rnd = rng(4711); for (const { p, r, run } of PLAN) { const n = p.length; for (let k = 5; k < run.length - 4; k += 5 + (rnd() * 3 | 0)) { const [i, g] = run[k]; if (g < 2.6 || rnd() < 0.5) continue; const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, m = r.w / 2 + g / 2; (S.islandBush ||= []).push([p[i][0] - (b[1] - a[1]) / l * m, p[i][1] + (b[0] - a[0]) / l * m, 0.5 + rnd() * 0.7, rnd()]); } }
}
export function buildIslands(scene, S) {
  const K = new Kit(), KERB = 0xb9b5aa, TOP = 0xa8a59b, GRASS = [0x6a7f44];
  for (const { r, ri, p, run } of PLAN) {
    const Y = roadLine(r, ri, p), n = p.length, N = run.length, D = [0]; for (let k = 1; k < N; k++) D.push(D[k - 1] + Math.hypot(p[run[k][0]][0] - p[run[k - 1][0]][0], p[run[k][0]][1] - p[run[k - 1][0]][1])); const end = D[N - 1];
    const row = run.map(([i, g], k) => {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, hw = r.w / 2, mid = hw + g / 2, h = g / 2, R = Math.min(h, 4), e = Math.min(D[k], end - D[k]), w = e < R ? Math.sqrt(Math.max(0, 1 - (1 - e / R) ** 2)) * h : h;
      const at = (o, y) => [p[i][0] + nx * o, y, p[i][1] + nz * o], f = mid - Math.max(0.02, w), mx = at(mid, 0), y0 = Y[i], ym = Math.max(hAt(mx[0], mx[2]) + 0.3, y0 - 0.25);
      return [at(f + 0.0, y0 - 0.25), at(f + 0.02, y0 + 0.14), at(Math.min(mid, f + 0.22), y0 + 0.16), at(mid, Math.max(y0 + 0.16, Math.min(y0 + 0.5, ym)) + (g > 2 ? 0.05 : 0)), g];
    });
    for (let k = 1; k < N; k++) { const a = row[k - 1], b = row[k]; K.quad(a[0], a[1], b[1], b[0], KERB); K.quad(a[1], a[2], b[2], b[1], KERB); K.quad(a[2], a[3], b[3], b[2], a[4] < 1.7 ? TOP : GRASS[0]); }
  }
  if (!K.p.length) return 0; const m = K.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), 'street islands', false); m.receiveShadow = true; m.userData.cuttable = true; slim(m.geometry); scene.add(m);
  const B = S.islandBush || []; if (B.length) {
    const k = new Kit(), g0 = new THREE.IcosahedronGeometry(1, 1), q = g0.attributes.position; k.tube([[0, -0.2, 0], [0.05, 1.5, 0]], [0.09, 0.06], 5, 0x6a5a48); for (const [x, y, z, s] of [[0, 2, 0, 1], [0.6, 1.7, 0.3, 0.7], [-0.5, 1.75, -0.3, 0.75]]) for (let i = 0; i < q.count; i += 3) k.tri(...[0, 1, 2].map(j => [x + q.getX(i + j) * s, y + q.getY(i + j) * s * 0.8, z + q.getZ(i + j) * s]), q.getY(i) > 0 ? 0xffffff : 0xb8c0b0);
    const geo = k.mesh(new THREE.MeshBasicMaterial(), '').geometry, im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), B.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color(); B.forEach((b, i) => { im.setMatrixAt(i, M.compose(new THREE.Vector3(b[0], hAt(b[0], b[1]) + 0.35, b[1]), Q.setFromAxisAngle(up, b[3] * 6.28), new THREE.Vector3(b[2], b[2] * (0.8 + b[3] * 0.5), b[2]))); im.setColorAt(i, c.setHex([0x4c7038, 0x5c7a3c, 0x3f6234, 0x6d8a48][b[3] * 4 | 0])); }); im.name = 'island trees'; im.castShadow = true; scene.add(im);
  }
  return PLAN.length;
}
