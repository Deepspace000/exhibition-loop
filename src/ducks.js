// Ducks on the lakes, ponds, lagoons and creeks: Pacific black ducks, Australian wood ducks (he has a brown head, she has stripes by the eye), and ducklings that follow their mother.
// They swim, put their heads under water to feed, sit and walk on the banks, and run into the water when somebody on foot or on a scooter comes too close.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hAt, inMap } from './world.js';
import { pick } from './device.js';

const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
// one duck: +z is forward, y = 0 is the water line (or the feet when it stands, with the legs drawn)
function duck(k) {
  const c = new THREE.Color(), L = [], add = (g, hex, f) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const p = g.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { c.set(f ? f(p.getX(i), p.getY(i), p.getZ(i)) : hex); a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); L.push(g); };
  const ball = (r, sx, sy, sz, x, y, z, rx, hex, f, n = 12) => { const g = new THREE.SphereGeometry(r, n, Math.round(n * 0.75)); g.scale(sx, sy, sz); g.rotateX(rx); g.translate(x, y, z); add(g, hex, f); };
  const C = { black: { body: 0x5a4634, low: 0x6d5843, wing: 0x43352a, head: 0xd8c39a, bill: 0x55606a, leg: 0x8a7a4a }, woodM: { body: 0xb9b4aa, low: 0xe2ddd2, wing: 0x8d8a84, head: 0x5b3420, bill: 0x2d2a28, leg: 0x3a3836 }, woodF: { body: 0xa8977f, low: 0xe9e2d4, wing: 0x8b8072, head: 0x9c7550, bill: 0x3a3633, leg: 0x3a3836 }, chick: { body: 0x8a6d35, low: 0xe2c158, wing: 0x6b5228, head: 0xe0bd50, bill: 0x4d4a44, leg: 0x6b5c30 } }[k];
  const spot = (x, y, z) => { const s = Math.sin(x * 190 + z * 60) * Math.sin(z * 150 - x * 40); return s > 0.35 ? C.low : C.body; };
  ball(0.13, 0.92, 0.72, 1.75, 0, 0.055, 0, -0.06, C.body, k === 'chick' ? null : spot); ball(0.1, 0.95, 0.6, 1.0, 0, 0.035, 0.11, 0, C.low, k === 'woodM' ? (x, y) => y > 0.04 ? 0x4a3a30 : C.low : null);
  for (const s of [-1, 1]) ball(0.1, 0.32, 0.6, 1.6, s * 0.098, 0.085, -0.045, -0.1, C.wing, k === 'black' ? (x, y, z) => z < -0.1 && z > -0.16 ? 0x1f7a5c : C.wing : (x, y) => k === 'woodM' && y > 0.11 ? 0x25201c : C.wing);
  { const g = new THREE.ConeGeometry(0.055, 0.15, 8); g.rotateX(-Math.PI / 2 + 0.25); g.scale(1.1, 0.6, 1); g.translate(0, 0.085, -0.25); add(g, k === 'chick' ? C.body : 0x2b2420); }
  { const g = new THREE.CylinderGeometry(0.036, 0.055, 0.17, 10); g.rotateX(0.28); g.translate(0, 0.165, 0.185); add(g, C.head); }
  ball(0.055, 0.88, 0.95, 1.12, 0, 0.262, 0.215, 0, C.head, k === 'black' ? (x, y) => y > 0.292 || Math.abs(y - 0.268) < 0.009 && Math.abs(x) > 0.02 ? 0x2c211a : C.head : k === 'woodF' ? (x, y) => Math.abs(y - 0.283) < 0.006 || Math.abs(y - 0.248) < 0.006 ? 0xeee4d2 : C.head : k === 'chick' ? (x, y) => y > 0.285 ? 0x5a4524 : C.head : null, 14);
  if (k === 'woodM') ball(0.04, 0.75, 1.5, 0.6, 0, 0.215, 0.165, 0.28, 0x2a1a12);
  { const g = new THREE.BoxGeometry(0.042, 0.018, 0.075); const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) p.setY(i, p.getY(i) * 0.5 - 0.006); g.translate(0, 0.25, 0.3); add(g, C.bill); } for (const s of [-1, 1]) ball(0.0085, 1, 1, 1, s * 0.045, 0.273, 0.235, 0, 0x0a0a0a, null, 6);
  for (const s of [-1, 1]) { const g = new THREE.CylinderGeometry(0.009, 0.009, 0.1, 5); g.translate(s * 0.045, -0.075, -0.01); add(g, C.leg); const f = new THREE.BoxGeometry(0.06, 0.008, 0.075); f.translate(s * 0.045, -0.124, 0.02); add(f, C.leg); }
  return mergeGeometries(L);
}
const inP = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const rim = (p, x, z) => { let b = [1e9, 0, 0]; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[j], dx = p[i][0] - a[0], dz = p[i][1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), X = a[0] + dx * t, Z = a[1] + dz * t, d = Math.hypot(X - x, Z - z); if (d < b[0]) b = [d, X, Z]; } return b; };

export function buildDucks(APP) {
  const { scene, camera, hooks, world } = APP, S = world.S, r = rng(2026), SC = 1.3, mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), KIND = ['black', 'woodM', 'woodF', 'chick'];
  const D = APP.ducks = { all: [], ponds: [] };
  // ---- the waters: every pond and lake, and quiet places along the creeks
  const area = p => { let s = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return Math.abs(s / 2); };
  const home = (a, x, z, R, n) => {
    const P = { a, x, z, R, wy: a.wy, n }; D.ponds.push(P); const wet = (px, pz) => inP(a.p, px, pz) && rim(a.p, px, pz)[0] > 0.7;
    for (let i = 0, mum = null, kids = 0; i < n; i++) { let X = 0, Z = 0, ok = false; for (let t = 0; t < 60 && !ok; t++) { const q = r() * 6.283, d = Math.sqrt(r()) * R; X = x + Math.cos(q) * d; Z = z + Math.sin(q) * d; ok = wet(X, Z); } if (!ok) continue;
      const kid = kids > 0, o = { P, k: kid ? 3 : r() < 0.55 ? 0 : r() < 0.5 ? 1 : 2, x: X, z: Z, y: a.wy, yaw: r() * 6.283, v: 0, go: 0, t: r() * 6, s: 'swim', tip: 0, ph: r() * 6, mum: kid ? mum : null, lag: kids, sz: kid ? 0.48 : 0.94 + r() * 0.14 }; if (kid) { kids--; o.x = mum.x; o.z = mum.z; } else if (r() < 0.14) { mum = o; o.k = o.k === 1 ? 2 : o.k; kids = 3 + (r() * 4 | 0); n += kids; } D.all.push(o); }
  };
  for (const a of S.areas) { if (a.k !== 'water' || /River|Bay/.test(a.n || '')) continue; const s = area(a.p), xs = a.p.map(q => q[0]), zs = a.p.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs); if (s < 90 || !inMap((x0 + x1) / 2, (z0 + z1) / 2, 0)) continue;
    if (/Creek/.test(a.n || '') || s > 60000) { let k = 0; for (let t = 0; t < 400 && k < 8; t++) { const q = a.p[r() * a.p.length | 0], an = r() * 6.283, x = q[0] + Math.cos(an) * 7, z = q[1] + Math.sin(an) * 7; if (inP(a.p, x, z) && inMap(x, z, 20) && D.ponds.every(p => Math.hypot(p.x - x, p.z - z) > 110)) { home(a, x, z, 14, 3 + (r() * 4 | 0)); k++; } } } else home(a, (x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2, Math.round(Math.min(26, Math.max(4, s / 170)))); }
  { const g = S.areas.find(a => /Brisbane River/.test(a.n || '') && a.p.length > 100); if (g) for (const [x, z] of [[330, 2560], [-640, 2250], [1960, -1250], [700, 1130]]) { const e = rim(g.p, x, z), dx = e[1] - x, dz = e[2] - z, l = Math.hypot(dx, dz) || 1, o = inP(g.p, x, z) ? -1 : 1; home(g, e[1] + dx / l * 8 * o, e[2] + dz / l * 8 * o, 12, 5); } }      // and along the river by the parks
  // ---- drawing
  const CAP = pick(150, 90, 40), RANGE = pick(420, 260, 160), geo = KIND.map(duck), M = geo.map(g => { const m = new THREE.InstancedMesh(g, mat, CAP); m.count = 0; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.name = 'ducks'; scene.add(m); return m; });
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(0, 0, 0, 'YXZ'), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(); let near = [], nt = 0;
  const turn = (o, to, k) => { let d = (to - o.yaw) % 6.28319; if (d > Math.PI) d -= 6.28319; if (d < -Math.PI) d += 6.28319; o.yaw += d * Math.min(1, k); };
  function step(o, dt, who) {
    const p = o.P.a.p, land = o.s !== 'swim'; o.t -= dt; o.ph += dt * (land ? 9 * Math.min(1, o.v * 3) : 2);
    if (who && Math.hypot(who.x - o.x, who.z - o.z) < (land ? 4.2 : 2.2)) { o.flee = 1.6; if (land) o.s = 'in'; }
    if (o.flee > 0) o.flee -= dt;
    if (o.mum) { const a = o.mum, b = a.yaw, tx = a.x - Math.sin(b) * (0.35 + o.lag * 0.24) + Math.cos(o.lag * 2.4) * 0.1, tz = a.z - Math.cos(b) * (0.35 + o.lag * 0.24) + Math.sin(o.lag * 2.4) * 0.1, d = Math.hypot(tx - o.x, tz - o.z); if (d > 0.07) turn(o, Math.atan2(tx - o.x, tz - o.z), dt * 5); o.go = Math.min(1.4, d * 1.6); o.s = inP(p, o.x, o.z) ? 'swim' : 'walk'; }
    else if (o.s === 'swim') {
      if (o.t <= 0) { o.t = 2 + Math.random() * 6; const u = Math.random(); o.go = u < 0.3 ? 0 : 0.18 + Math.random() * 0.3; o.want = o.yaw + (Math.random() - 0.5) * 2.4; if (u > 0.82 && o.k !== 3) o.dab = 2.5 + Math.random() * 2; else if (u < 0.08) { o.s = 'out'; const e = rim(p, o.x, o.z); o.bx = e[1] + (e[1] - o.x) / (e[0] || 1) * (1 + Math.random() * 3); o.bz = e[2] + (e[2] - o.z) / (e[0] || 1) * (1 + Math.random() * 3); o.t = 40; } }
      const e = rim(p, o.x, o.z), far = Math.hypot(o.x - o.P.x, o.z - o.P.z) > o.P.R; if (e[0] < 0.9 || far) { o.want = far ? Math.atan2(o.P.x - o.x, o.P.z - o.z) : Math.atan2(o.x - e[1], o.z - e[2]); o.go = Math.max(o.go, 0.25); } if (o.flee > 0 && who) { o.want = Math.atan2(o.x - who.x, o.z - who.z); o.go = 1.2; }
      turn(o, o.want ?? o.yaw, dt * 1.5); if (o.dab > 0) { o.dab -= dt; o.go = 0; }
    } else if (o.s === 'out') { turn(o, Math.atan2(o.bx - o.x, o.bz - o.z), dt * 3); o.go = 0.35; if (Math.hypot(o.bx - o.x, o.bz - o.z) < 0.3 || o.t <= 0) { o.s = 'walk'; o.t = 2; } }
    else if (o.s === 'walk') { if (o.t <= 0) { o.t = 2 + Math.random() * 7; o.go = Math.random() < 0.6 ? 0 : 0.22; o.want = o.yaw + (Math.random() - 0.5) * 3; o.sit = o.go === 0 && Math.random() < 0.4; if (Math.random() < 0.14) o.s = 'in'; } if (rim(p, o.x, o.z)[0] > 6) o.s = 'in'; if (o.go) turn(o, o.want, dt * 2); if (inP(p, o.x, o.z)) o.s = 'swim'; }
    else { const e = rim(p, o.x, o.z), w = inP(p, o.x, o.z); if (w && e[0] > 0.9) { o.s = 'swim'; o.t = 1; o.go = 0.4; } else { if (!w) turn(o, Math.atan2(e[1] - o.x, e[2] - o.z), dt * 6); o.go = o.flee > 0 ? 1.7 : 0.3; } o.sit = false; }
    o.v += (o.go - o.v) * Math.min(1, dt * 2.5); const nx = o.x + Math.sin(o.yaw) * o.v * dt, nz = o.z + Math.cos(o.yaw) * o.v * dt; if (o.s !== 'swim' || o.mum || inP(p, nx, nz)) { if (inMap(nx, nz, 5)) { o.x = nx; o.z = nz; } } else o.want = Math.atan2(o.P.x - o.x, o.P.z - o.z);
    const w = inP(p, o.x, o.z), y = w ? o.P.wy + 0.012 * Math.sin(o.ph) : Math.max(o.P.wy, hAt(o.x, o.z) + 0.03) + (o.sit ? 0.0 : 0.125 * SC * o.sz); o.y += (y - o.y) * Math.min(1, dt * 6); o.wet = w; o.tip += ((o.dab > 0 && w ? 1.25 : 0) - o.tip) * Math.min(1, dt * 4);
  }
  hooks.tick.push((_, dt) => {
    const c = camera.position; if ((nt -= dt) <= 0) { nt = 0.6; near = D.all.filter(o => (o.x - c.x) ** 2 + (o.z - c.z) ** 2 + (o.y - c.y) ** 2 < RANGE * RANGE); } if (!near.length) { for (const m of M) { m.count = 0; m.visible = false; } return; }
    const W = APP.views?.walker, who = W?.on ? W : null, n = [0, 0, 0, 0], d = Math.min(0.1, dt); for (const o of near) { step(o, d, who); if (n[o.k] >= CAP) continue; const s = SC * o.sz; e3.set(o.tip, o.yaw, o.wet ? 0.03 * Math.sin(o.ph * 0.7) : 0.12 * Math.sin(o.ph) * Math.min(1, o.v * 3)); m4.compose(p3.set(o.x, o.y - o.tip * 0.02, o.z), q4.setFromEuler(e3), s3.setScalar(s)); M[o.k].setMatrixAt(n[o.k]++, m4); }
    M.forEach((m, i) => { m.count = n[i]; m.visible = n[i] > 0; m.instanceMatrix.needsUpdate = true; });
  }); return D;
}
