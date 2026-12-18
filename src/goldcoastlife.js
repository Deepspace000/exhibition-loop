// Life on the Gold Coast and further south, outside the suburbs built along the railway: beachgoers, swimmers and surfers on the popular beaches, walkers in the busy centres and cars on the roads.
// Popularity, traffic counts and hours: research/goldcoast-crowds.md. Nothing is stored: the beaches are read from the painted picture of the coast, the streets from the region's roads, and only what is near the camera is made.
import * as THREE from 'three';
import { inMap } from './world.js';
import { landAt, surf, region } from './region.js';
import { pts } from './regionroads.js';
import { Kit } from './tipkit.js';
import { makeLook, makeBather, POSE } from './people.js';
import { fleet, fleetMaterial, paintOf } from './vehicles.js';
import { level } from './crowds.js';

const SOUTH = 26400, PEOPLE_R = 450, BEACH_R = 2200, CAR_R = 1500, CAR_HIGH = 900;
// name, the side the sea is on (E or N), from and to along the coast (z for E, x for N), where to start looking from out at sea, popularity 0..1, surfers in the water at a busy hour
const BEACHES = [
  ['Main Beach', 'E', 57300, 59400, 40500, 0.5, 10], ['Surfers Paradise', 'E', 59400, 61700, 40800, 1, 20], ['Broadbeach', 'E', 62500, 64300, 41100, 0.7, 14],
  ['Mermaid and Nobby', 'E', 64800, 66900, 41700, 0.4, 10], ['Miami', 'E', 67100, 68900, 42100, 0.4, 14], ['North Burleigh', 'E', 69200, 70600, 43000, 0.35, 12],
  ['Burleigh Heads', 'E', 70800, 72000, 43900, 0.85, 60], ['Tallebudgera', 'E', 72300, 73000, 44300, 0.35, 6], ['Palm Beach', 'E', 73100, 74400, 46100, 0.45, 14],
  ['Currumbin', 'E', 74800, 75800, 46800, 0.5, 45], ['Tugun', 'E', 76000, 76900, 47600, 0.3, 8], ['Bilinga', 'N', 47100, 48300, 76000, 0.2, 6], ['North Kirra', 'N', 48300, 49200, 77000, 0.2, 10],
  ['Kirra', 'N', 49200, 49900, 77500, 0.5, 60], ['Coolangatta', 'N', 49900, 50700, 77700, 0.65, 14], ['Rainbow Bay', 'N', 50700, 51100, 77700, 0.5, 30], ['Snapper Rocks', 'N', 51100, 51450, 77600, 0.35, 110],
  ['Duranbah', 'E', 78850, 79350, 52200, 0.2, 40]];
// busy centres: x, z, popularity, radius, busy in the evening
const CENTRES = [
  ['Surfers Paradise', 39820, 60560, 1, 320, 1], ['Broadbeach', 40020, 63550, 0.7, 380, 1], ['Pacific Fair', 39700, 64200, 0.75, 220, 0], ['Burleigh Heads', 43050, 71550, 0.6, 320, 1], ['James Street', 41850, 70400, 0.45, 250, 0],
  ['Robina', 35500, 69000, 0.6, 320, 0], ['Southport', 37900, 56750, 0.55, 380, 0], ['Coolangatta', 50960, 78900, 0.5, 300, 1], ['Palm Beach', 44017, 73739, 0.4, 250, 0]];
const HUES = [0xd8402c, 0x2f7fb0, 0xe8b02a, 0xf4f2ec, 0x2f9c6c, 0xe0702a, 0x7a4f9a, 0x46b0b8];
const cl = v => Math.max(0, Math.min(1, v)), rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; };

export function buildGoldCoastLife(APP) {
  const { scene, camera, env, hooks } = APP, root = new THREE.Group(); root.name = 'gold coast life'; scene.add(root);
  const lev = { sand: 0, swim: 0, surf: 0, walk: 0, ped: 0, eve: 0, road: 0 }, stats = { cars: 0, people: 0, beaches: 0 };
  let LOOKS = null, img = null, t = 0, tl = 0, tn = 0, frame = 0;
  const FR = new THREE.Frustum(), M = new THREE.Matrix4(), T = new THREE.Matrix4(), R = new THREE.Matrix4(), V = new THREE.Vector3();
  const seen = (x, y, z) => { for (let i = 0; i < 4; i++) if (FR.planes[i].distanceToPoint(V.set(x, y, z)) < -3) return false; return true; };
  const looks = () => LOOKS ||= (() => { const r = rng(5150); return { bath: Array.from({ length: 160 }, () => makeBather(r)), walk: Array.from({ length: 200 }, () => { let L; do L = makeLook(r, r() < 0.5 ? 'park' : 'street'); while (/hivis|suit|office|school|scarf/.test(L.name)); return L; }) }; })();

  // ---- the shore, read from the picture of the coast (10 m to a dot: sand is cream, sea is blue)
  const picture = () => { if (img) return img.ok; img = new Image(); img.onload = () => img.ok = true; img.onerror = () => console.warn('no Gold Coast picture: nobody on the beaches'); img.src = 'data/goldcoast.webp?v=' + (window.BTEL_V || ''); return false; };
  function trace([, side, a, b, from]) {
    const E = side === 'E', px = x => Math.floor((x - 16000) / 10), pz = z => Math.floor((z - 28000) / 10), c = document.createElement('canvas'), box = E ? [from - 1500, a, from + 20, b] : [a, from, b, from + 2200];
    const sx = px(box[0]), sz = pz(box[1]), w = px(box[2]) - sx + 1, h = pz(box[3]) - sz + 1; c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, sx, sz, w, h, 0, 0, w, h); const D = g.getImageData(0, 0, w, h).data;
    const kind = (x, z) => { const i = px(x) - sx, j = pz(z) - sz; if (i < 0 || j < 0 || i >= w || j >= h) return 'x'; const k = (j * w + i) * 4, r = D[k], gr = D[k + 1], bl = D[k + 2]; return bl > r + 25 ? 'w' : r > 188 && gr > 182 && bl < gr - 14 ? 's' : 'l'; };
    const raw = []; for (let s = a; s <= b; s += 20) {
      const at = d => E ? [from - d, s] : [s, from + d]; let d = 0; while (d < 2000 && 'wx'.includes(kind(...at(d)))) d += 4; if (d === 0 || d >= 2000) { raw.push(null); continue; }
      let e = d; while (e < d + 40 && kind(...at(e)) !== 's') e += 4; if (kind(...at(e)) !== 's') { raw.push(null); continue; } while (e < d + 110 && kind(...at(e)) === 's') e += 4; const p = at(d); raw.push({ x: p[0], z: p[1], w: e - d });
    }
    const out = []; for (let i = 0; i < raw.length; i++) { const q = raw[i]; if (!q || q.w < 8) continue; const l = raw.slice(Math.max(0, i - 3), i + 4).filter(Boolean), A = l[0], B = l[l.length - 1]; let tx = B.x - A.x, tz = B.z - A.z; const L = Math.hypot(tx, tz); if (L < 1) { tx = E ? 0 : 1; tz = E ? 1 : 0; } else { tx /= L; tz /= L; }
      let nx = -tz, nz = tx; if (E ? nx > 0 : nz < 0) { nx = -nx; nz = -nz; } out.push({ x: q.x, z: q.z, w: Math.min(70, q.w), tx, tz, nx, nz }); }
    return out;
  }
  // ---- one beach: its shore, its flags, everybody who may come, and the towels and umbrellas
  const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), cloth = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  const umb = (() => { const K = new Kit(); K.tube([[0, -0.3, 0], [0, 2.2, 0]], 0.03, 4, 0xe8e6de); for (let k = 0; k < 8; k++) { const a = k * 0.7854, e = a + 0.7854; K.tri([Math.cos(a) * 1.3, 1.9, Math.sin(a) * 1.3], [0, 2.4, 0], [Math.cos(e) * 1.3, 1.9, Math.sin(e) * 1.3], k % 2 ? 0xffffff : 0x9a9a9a); } return K.mesh(solid, '').geometry; })(), towel = new THREE.BoxGeometry(0.85, 0.03, 1.8), board = new THREE.SphereGeometry(1, 8, 5).scale(0.28, 0.05, 1.05);
  const boards = new THREE.InstancedMesh(board, cloth, 400), bc = new THREE.Color(); boards.name = 'surfboards'; boards.frustumCulled = false; boards.count = 0; for (let i = 0; i < 400; i++) boards.setColorAt(i, bc.setHex([0xf4f4ee, 0xf4f4ee, 0xf0d860, 0x7ad0e0, 0xe86a40, 0xa8e070][i % 6])); root.add(boards); let nb = 0;
  const built = new Map();
  function make(q, seed) {
    const S = trace(q), pop = q[5], G = new THREE.Group(), B = { S, G, people: [], things: [], x: 0, z: 0 }; G.name = 'beach ' + q[0]; root.add(G); if (S.length < 3) return B;
    const r = rng(900 + seed), len = S.length * 20, flag = Math.floor(S.length * (q[0] === 'Surfers Paradise' ? 0.5 : q[0] === 'Burleigh Heads' ? 0.55 : 0.5));
    B.x = S[flag].x; B.z = S[flag].z; B.box = [Math.min(...S.map(p => p.x)), Math.max(...S.map(p => p.x)), Math.min(...S.map(p => p.z)), Math.max(...S.map(p => p.z))];
    const near = () => Math.max(0, Math.min(S.length - 1, flag + Math.round((r() + r() - 1) * 10))), any = () => r() * S.length | 0, pick = () => r() < 0.55 ? near() : any();
    const spot = (s, d, e = 0) => { const x = s.x + s.nx * d + s.tx * e, z = s.z + s.nz * d + s.tz * e; return [x, landAt(x, z), z]; }, um = [], tw = [];
    const N = Math.round(len / 100 * 120 * pop * pop ** 0.3);
    for (let i = 0; i < N;) { const s = S[pick()], d = 6 + r() * Math.max(2, s.w - 10), e0 = (r() - 0.5) * 18, u = r(), g = 1 + (r() * 3.4 | 0), sea = Math.atan2(-s.nx, -s.nz);
      if (r() < 0.4) { const p = spot(s, d, e0); um.push([u, p[0], p[1], p[2], r() * 6, HUES[r() * 8 | 0]]); }
      for (let k = 0; k < g; k++, i++) { const [x, y, z] = spot(s, d - 0.8, e0 + (k - (g - 1) / 2) * 1.35), a = sea + (r() - 0.5) * 0.6, kind = r(); if (kind < 0.8) tw.push([u, x, y + 0.04, z, a, HUES[r() * 8 | 0]]);
        B.people.push({ k: kind < 0.3 ? 'lie' : kind < 0.8 ? 'sit' : 'stand', u, x, y: y + 0.05, z, a, i: r() * 160 | 0, L: r() < 0.82 ? 'bath' : 'walk', s: r() < 0.16 ? 0.72 : 1 }); } }
    for (let i = 0; i < N * 0.28; i++) B.people.push({ k: 'wade', u: r(), s: S[near()], e: (r() - 0.5) * 18, d: 1 + r() * 9, t: r() * 9, i: r() * 160 | 0, h: r() < 0.25 ? 0.72 : 1 });
    for (let i = 0; i < N * 0.22; i++) B.people.push({ k: 'swim', u: r(), s: S[Math.max(0, Math.min(S.length - 1, flag + Math.round((r() - 0.5) * 6)))], e: (r() - 0.5) * 18, d: 12 + r() * 28, t: r() * 60, i: r() * 160 | 0 });
    for (let i = 0; i < len / 100 * 7 * (0.4 + pop); i++) B.people.push({ k: 'walk', u: r(), s0: r() * (S.length - 1), v: (1 + r() * 0.4) * (r() < 0.5 ? 1 : -1), d: 1.5 + r() * 4, i: r() * 160 | 0, L: r() < 0.6 ? 'bath' : 'walk' });
    for (let i = 0; i < q[6]; i++) B.people.push({ k: 'surf', u: r(), s: S[q[5] > 0.7 && q[6] < 30 ? (r() < 0.5 ? Math.max(0, flag - 14 - (r() * 12 | 0)) : Math.min(S.length - 1, flag + 14 + (r() * 12 | 0))) : any()], e: (r() - 0.5) * 30, d: 55 + r() * 90, t: r() * 60, i: r() * 160 | 0, ride: r() < 0.3 });
    const inst = (A, geo, name, lift) => { if (!A.length) return; A.sort((a, b) => a[0] - b[0]); const m = new THREE.InstancedMesh(geo, geo === umb ? solid : cloth, A.length), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
      A.forEach((a, i) => { m.setMatrixAt(i, M.compose(V.set(a[1], a[2] + lift, a[3]), Q.setFromAxisAngle(Y, a[4]), one)); if (geo !== umb) m.setColorAt(i, c.setHex(a[5])); else m.setColorAt(i, c.setHex(a[5])); }); m.name = name; m.castShadow = geo === umb; m.receiveShadow = true; m.computeBoundingSphere(); G.add(m); B.things.push([m, A.map(a => a[0])]); };
    inst(um, umb, 'umbrellas', 0); inst(tw, towel, 'towels', 0);
    // the red and yellow flags, the lifeguards' tent and buggy
    const K = new Kit(), s = S[flag], yaw = Math.atan2(s.nx, s.nz);
    for (const e of [-22, 22]) { const p = spot(s, 10, e); K.tube([[p[0], p[1] - 0.4, p[2]], [p[0], p[1] + 2.9, p[2]]], 0.04, 5, 0xf0f0ec); K.box(p[0] + s.tx * 0.5, p[1] + 2.35, p[2] + s.tz * 0.5, 0.05, 0.45, 1, Math.atan2(s.tx, s.tz), 0xd8261c); K.box(p[0] + s.tx * 0.5, p[1] + 1.9, p[2] + s.tz * 0.5, 0.05, 0.45, 1, Math.atan2(s.tx, s.tz), 0xf5c518); }
    const t0 = spot(s, Math.max(8, s.w * 0.6), 4); for (const [a, b] of [[-1.4, -1.4], [1.4, -1.4], [1.4, 1.4], [-1.4, 1.4]]) K.tube([[t0[0] + a, t0[1] - 0.3, t0[2] + b], [t0[0] + a, t0[1] + 2.2, t0[2] + b]], 0.04, 4, 0xe8e8e4); K.cone(t0[0], t0[1] + 2.2, t0[2], 2.25, 0.1, 0.8, 4, 0xf5c518);
    const bu = spot(s, Math.max(7, s.w * 0.55), 10); K.box(bu[0], bu[1] + 0.35, bu[2], 1.4, 0.6, 2.5, yaw, 0xd8261c); K.box(bu[0], bu[1] + 1.65, bu[2], 1.4, 0.08, 1.7, yaw, 0xf4f2ec);
    B.guard = K.mesh(solid, 'lifeguards', true); G.add(B.guard); return B;
  }
  function beaches(folk, cam, hi) {
    nb = 0; stats.beaches = 0;
    BEACHES.forEach((q, qi) => {
      const E = q[1] === 'E', m = E ? [q[4] - 700, (q[2] + q[3]) / 2] : [(q[2] + q[3]) / 2, q[4] + 1000]; let B = built.get(qi);
      const far = Math.hypot(E ? Math.max(0, Math.abs(cam.x - m[0]) - 1000) : Math.max(q[2] - cam.x, 0, cam.x - q[3]), E ? Math.max(q[2] - cam.z, 0, cam.z - q[3]) : Math.max(0, Math.abs(cam.z - m[1]) - 1100));
      if (!B) { if (far > BEACH_R || hi > 1500 || !picture()) return; built.set(qi, B = make(q, qi)); }
      if (!B.box) return; const d = Math.hypot(Math.max(B.box[0] - cam.x, 0, cam.x - B.box[1]), Math.max(B.box[2] - cam.z, 0, cam.z - B.box[3]), hi * 0.6), on = d < BEACH_R; B.G.visible = on; if (!on) return; stats.beaches++;
      B.guard.visible = lev.guard > 0;
      for (const [mesh, u] of B.things) { let k = 0; while (k < u.length && u[k] < lev.sand) k++; mesh.count = k; mesh.visible = k > 0; }
      if (!folk || d > PEOPLE_R) return; const S = B.S, L = looks();
      for (const p of B.people) {
        if (p.u > lev[p.k === 'walk' ? 'walk' : p.k === 'wade' || p.k === 'swim' ? 'swim' : p.k === 'surf' ? 'surf' : 'sand']) continue;
        const a = L[p.L || 'bath'][p.i % L[p.L || 'bath'].length];
        if (p.k === 'sit' || p.k === 'lie' || p.k === 'stand') { if (Math.abs(p.x - cam.x) > PEOPLE_R || Math.abs(p.z - cam.z) > PEOPLE_R || !seen(p.x, p.y, p.z)) continue;
          if (p.k === 'sit') folk.add(a, p.x, p.y, p.z, p.a, POSE.ground, 0, 0.5 * Math.sin(p.i), 0, p.s); else if (p.k === 'stand') folk.add(a, p.x, p.y - 0.03, p.z, p.a + Math.sin(p.i), POSE.stand, 0, 0, 0, p.s);
          else { const h = a.h * p.s, front = p.i % 3 === 0; M.makeRotationY(p.a + (front ? Math.PI : 0)).setPosition(p.x + Math.sin(p.a) * 0.85 * h, p.y + 0.13, p.z + Math.cos(p.a) * 0.85 * h).multiply(R.makeRotationX(front ? Math.PI / 2 : -Math.PI / 2)).multiply(T.makeScale(h, h, h)); folk.addM(a, M, POSE.lie); } }
        else if (p.k === 'walk') { const n = S.length - 1, g = ((p.s0 + t * p.v / 20) % (2 * n) + 2 * n) % (2 * n), back = g > n, f0 = back ? 2 * n - g : g, i = Math.min(n - 1, f0 | 0), f = f0 - i, A = S[i], Z = S[i + 1], x = A.x + A.nx * p.d + (Z.x + Z.nx * p.d - A.x - A.nx * p.d) * f, z = A.z + A.nz * p.d + (Z.z + Z.nz * p.d - A.z - A.nz * p.d) * f;
          if (Math.abs(x - cam.x) > PEOPLE_R || Math.abs(z - cam.z) > PEOPLE_R || Math.hypot(Z.x - A.x, Z.z - A.z) > 60) continue; const y = landAt(x, z); if (!seen(x, y, z)) continue; const v = Math.sign(p.v) * (back ? -1 : 1); folk.add(a, x, y, z, Math.atan2((Z.x - A.x) * v, (Z.z - A.z) * v), POSE.walk, ((t * Math.abs(p.v) + p.s0 * 20) * 4.8 / a.h) % 6.28319); }
        else { const s = p.s, sway = Math.sin(t * 0.13 + p.t); let d = p.d, e = p.e + Math.sin(t * 0.09 + p.t * 2) * 2, riding = false;
          if (p.k === 'surf' && p.ride) { const c = ((t + p.t) % 40) / 40; if (c < 0.22) { riding = true; d = p.d - c / 0.22 * (p.d - 18); e += c * 60; } }
          const x = s.x - s.nx * d + s.tx * e, z = s.z - s.nz * d + s.tz * e; if (Math.abs(x - cam.x) > PEOPLE_R || Math.abs(z - cam.z) > PEOPLE_R) continue; const sea = landAt(x, z); if (!seen(x, sea, z)) continue; const bob = Math.sin(t * 1.2 + p.t) * 0.06, land = Math.atan2(s.nx, s.nz), h = a.h;
          if (p.k === 'wade') folk.add(a, x, sea - (0.25 + Math.min(0.75, p.d / 10)) * p.h + bob * 0.5, z, land + 3.14 + sway * 1.6, Math.abs(Math.cos(t * 0.13 + p.t)) > 0.75 ? POSE.walk : POSE.stand, (t * 2 + p.t) % 6.28319, 0, 0, p.h);
          else if (p.k === 'swim') { if (p.i % 3) folk.add(a, x, sea - 1.36 * h + bob, z, land + 3.14 + sway * 2, POSE.stand, 0); else { const yaw = Math.atan2(s.tx, s.tz) + (sway > 0 ? 0 : Math.PI); M.makeRotationY(yaw).setPosition(x - Math.sin(yaw) * 0.9, sea - 0.02 + bob, z - Math.cos(yaw) * 0.9).multiply(R.makeRotationX(Math.PI / 2 - 0.1)).multiply(T.makeScale(h, h, h)); folk.addM(a, M, POSE.swim, (t * 3.4 + p.t) % 6.28319); } }
          else { const yaw = riding ? land + 0.6 : land + 3.14 + sway * 0.4; if (nb < 400) { M.makeRotationY(yaw).setPosition(x, sea + 0.07 + (riding ? 0.1 : bob), z); boards.setMatrixAt(nb++, M); }
            if (riding) folk.add(a, x, sea + 0.2, z, yaw, POSE.skate, 0); else folk.add(a, x, sea - 0.45 * h + bob, z, yaw, POSE.sit, 0); } }
      }
    });
    boards.count = nb; boards.visible = nb > 0; boards.instanceMatrix.needsUpdate = true;
  }

  // ---- the busy centres: people on the footpaths of the streets round them
  const walks = new Map(); let nearStreets = [];
  const tiles = (p, R0) => { const out = []; for (const q of region.roads?.tiles.values() || []) if (Math.abs(q.x - p.x) < R0 + 1000 && Math.abs(q.z - p.z) < R0 + 1000) out.push(q); return out; };
  function centre(ci) {
    const [, cx, cz, pop, rad, eve] = CENTRES[ci], r = rng(3100 + ci), paths = [], grid = new Map(), cell = (x, z) => Math.floor(x / 25) * 100003 + Math.floor(z / 25);
    for (const q of tiles({ x: cx, z: cz }, rad)) for (const rd of [...q.s, ...q.m]) { const P = pts(rd); for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = Math.hypot((a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cz); if (d > rad + 60 + L / 2) continue;
      const seg = [a[0], a[1], b[0], b[1], rd.w / 2 + 0.4]; for (let k = 0, n = Math.ceil(L / 12) + 1; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const key = cell(x + u * 25, z + v * 25); let l = grid.get(key); if (!l) grid.set(key, l = new Set()); l.add(seg); } }
      if (rd.k >= 1 && rd.k <= 11 && !(rd.f & 2) && L > 4 && d < rad && !inMap(a[0], a[1])) paths.push({ a, b, L, o: rd.w / 2 + 1.7, w: L * (1.4 - d / rad) ** 2 * (rd.k >= 6 ? 1.6 : 1) }); } }
    if (!paths.length) return null;
    // a footpath beside one carriageway can lie on another: nobody walks on a road
    const clear = (p, o) => { const tx = (p.b[0] - p.a[0]) / p.L, tz = (p.b[1] - p.a[1]) / p.L; for (let k = 0, n = Math.ceil(p.L / 6); k <= n; k++) { const x = p.a[0] + tx * p.L * k / n + tz * o, z = p.a[1] + tz * p.L * k / n - tx * o; for (const [ax, az, bx, bz, hw] of grid.get(cell(x, z)) || []) { const dx = bx - ax, dz = bz - az, f = cl(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)); if (Math.hypot(x - ax - dx * f, z - az - dz * f) < hw) return false; } } return true; };
    let tot = 0; const up = paths.map(p => tot += p.w), list = [], n = Math.round(520 * pop);
    for (let i = 0; i < n * 2 && list.length < n; i++) { let u = r() * tot, k = 0; while (k < up.length - 1 && up[k] < u) k++; const p = paths[k], stand = r() < 0.12, side = r() < 0.5 ? 1 : -1, off = p.o + (r() - 0.5) * 1.6; let o = side * off; if (!clear(p, o)) { o = -o; if (!clear(p, o)) continue; }
      list.push({ p, s: r() * p.L, v: stand ? 0 : (0.9 + r() * 0.6) * (r() < 0.5 ? 1 : -1), o, u: r(), i: r() * 200 | 0 }); }
    return { list, eve };
  }
  function streets(folk, cam) {
    if (!folk || !region.roads) return; const L = looks();
    CENTRES.forEach((c, ci) => {
      if (Math.abs(c[1] - cam.x) > c[4] + PEOPLE_R || Math.abs(c[2] - cam.z) > c[4] + PEOPLE_R) return; let w = walks.get(ci); if (w === undefined) walks.set(ci, w = centre(ci)); if (!w) return; const k = w.eve ? Math.max(lev.ped, lev.eve) : lev.ped;
      for (const p of w.list) { if (p.u > k) continue; const s = p.p, g = ((p.s + t * p.v) % (2 * s.L) + 2 * s.L) % (2 * s.L), back = g > s.L, f = (back ? 2 * s.L - g : g) / s.L, tx = (s.b[0] - s.a[0]) / s.L, tz = (s.b[1] - s.a[1]) / s.L, x = s.a[0] + tx * s.L * f + tz * p.o, z = s.a[1] + tz * s.L * f - tx * p.o;
        if (Math.abs(x - cam.x) > PEOPLE_R || Math.abs(z - cam.z) > PEOPLE_R) continue; const y = landAt(x, z) + 0.12; if (!seen(x, y, z)) continue; const a = L.walk[p.i], v = (p.v < 0 ? -1 : 1) * (back ? -1 : 1);
        if (p.v) folk.add(a, x, y, z, Math.atan2(tx * v, tz * v), POSE.walk, ((t * Math.abs(p.v) + p.s) * 4.8 / a.h) % 6.28319); else folk.add(a, x, y, z, p.i * 2.4, p.i % 3 ? POSE.stand : POSE.phone, 0); }
    });
  }

  // ---- cars. Vehicles a day by road (research), 7 % of them in a busy hour, spread over the road at its speed
  let cars = null; const paths = new Map(); let nearRoads = [];
  const daily = r => { const n = r.n || '', z = r.z / 4, k = r.k; let v;
    if (/Pacific (Motorway|Highway)/.test(n) && k >= 12) v = z < 55000 ? 155000 : z < 66000 ? 110000 : 88000; else if (/Smith Street/.test(n)) v = 69000; else if (/Gold Coast Highway/.test(n)) v = 38000; else if (/Southport.*Burleigh|Bermuda/.test(n)) v = 40000;
    else v = k >= 14 ? 50000 : k >= 12 ? 24000 : k >= 10 ? 14000 : k >= 8 ? 8000 : k >= 6 ? 4500 : 700; return v; };
  function path(r) {
    let c = paths.get(r); if (c !== undefined) return c; const P = pts(r), L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const len = L[L.length - 1];
    if (len < 15 || P.every(p => inMap(p[0], p[1]))) { paths.set(r, null); return null; }
    const n = Math.max(2, Math.ceil(len / 15) + 1), h = len / (n - 1), X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n), deck = r.f & 2, y0 = surf(P[0][0], P[0][1]) + P[0][3], e = P[P.length - 1], y1 = surf(e[0], e[1]) + e[3];
    for (let k = 0, i = 1; k < n; k++) { const s = k * h; while (i < P.length - 1 && L[i] < s) i++; const a = P[i - 1], b = P[i], f = Math.max(0, Math.min(1, (s - L[i - 1]) / (L[i] - L[i - 1] || 1))), x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f; X[k] = x; Z[k] = z;
      Y[k] = deck ? Math.max(y0 + (y1 - y0) * s / len + Math.min(1.6, len * 0.008) * Math.sin(Math.PI * s / len) ** 2, Math.min(y0, y1, 3)) : surf(x, z) + a[3] + (b[3] - a[3]) * f; }
    const one = r.f & 1, speed = r.k >= 14 ? 26 : r.k >= 12 ? 17 : r.k >= 8 ? 15 : 12, per = daily(r) * (one && r.k >= 10 ? 0.5 : 1) * 0.07 / (speed * 3.6) / 1000;
    c = { r, X, Y, Z, n, h, len, one, speed, per, lanes: Math.max(1, one ? r.ln || 1 : Math.floor((r.ln || 2) / 2)), seed: Math.abs((r.x * 7 + r.z * 13) % 100000) }; paths.set(r, c); return c;
  }
  function makeCars() {
    if (!fleet.ok) return null; const list = fleet.list.filter(m => m.share > 0 && m.type !== 'bus'), mat = fleetMaterial(0), tot = list.reduce((a, m) => a + m.share, 0), meshes = list.map(m => { const cap = Math.ceil(30 + 900 * m.share / tot), x = new THREE.InstancedMesh(m.geo, mat, cap); x.setColorAt(0, bc.set(0xffffff)); x.instanceMatrix.setUsage(THREE.DynamicDrawUsage); x.instanceColor.setUsage(THREE.DynamicDrawUsage); x.name = 'gc traffic ' + m.name; x.frustumCulled = false; x.castShadow = true; x.count = 0; root.add(x); return { m, x, cap, n: 0 }; });
    let a = 0; const up = list.map(m => a += m.share); return { meshes, up, tot };
  }
  function traffic(cam, hi) {
    if (hi > CAR_HIGH || !region.roads) { if (cars) for (const g of cars.meshes) g.x.count = 0; stats.cars = 0; return; }
    if (!nearRoads.length) return; cars ||= makeCars(); if (!cars) return; for (const g of cars.meshes) g.n = 0; let total = 0; const col = new THREE.Color(), R2 = CAR_R * CAR_R;
    for (const c of nearRoads) {
      const want = c.len * c.per * lev.road, whole = Math.floor(want + (c.seed % 97) / 97); if (!whole) continue; const r = c.r;
      for (let k = 0; k < whole; k++) {
        const h = (c.seed * 31 + k * 7919) % 10007 / 10007, dir = c.one ? 1 : k & 1 ? -1 : 1, lane = (c.one ? k : k >> 1) % c.lanes; let s = ((k + h * 0.55) / whole * c.len + t * c.speed * (1 - lane * 0.06) * dir) % c.len; if (s < 0) s += c.len;
        const f0 = s / c.h, i = Math.min(c.n - 2, f0 | 0), f = f0 - i, px = c.X[i] + (c.X[i + 1] - c.X[i]) * f, pz = c.Z[i] + (c.Z[i + 1] - c.Z[i]) * f, dd = (px - cam.x) ** 2 + (pz - cam.z) ** 2; if (dd > R2 || inMap(px, pz)) continue;
        let tx = (c.X[i + 1] - c.X[i]) * dir, ty = (c.Y[i + 1] - c.Y[i]) * dir, tz = (c.Z[i + 1] - c.Z[i]) * dir; const hl = Math.hypot(tx, tz) || 1, slope = ty / hl; tx /= hl; tz /= hl;
        const off = c.one ? r.w / 2 - r.w / c.lanes * (lane + 0.5) : r.w / 2 / c.lanes * (lane + 0.5), x = px + tz * off, z = pz - tx * off, y = c.Y[i] + (c.Y[i + 1] - c.Y[i]) * f + 0.06 + Math.sqrt(dd + hi * hi) * 0.0016;      // keep left
        if (!seen(x, y, z)) continue; let u = h * 13.37 % 1 * cars.tot, m = 0; while (m < cars.up.length - 1 && cars.up[m] < u) m++; const g = cars.meshes[m]; if (g.n >= g.cap) continue;
        const e = g.x.instanceMatrix.array, o = g.n * 16; e[o] = tz; e[o + 1] = 0; e[o + 2] = -tx; e[o + 3] = 0; e[o + 4] = -slope * tx; e[o + 5] = 1; e[o + 6] = -slope * tz; e[o + 7] = 0; e[o + 8] = tx; e[o + 9] = slope; e[o + 10] = tz; e[o + 11] = 0; e[o + 12] = x; e[o + 13] = y; e[o + 14] = z; e[o + 15] = 1;
        col.setHex(paintOf(g.m, h * 71.7 % 1)); g.x.setColorAt(g.n, col); g.n++; total++;
      }
    }
    for (const g of cars.meshes) { g.x.count = g.n; g.x.visible = g.n > 0; g.x.instanceMatrix.needsUpdate = true; g.x.instanceColor.needsUpdate = true; } stats.cars = total;
  }

  // ---- how many are out: the hour, the day, the weather
  function levels() {
    const h = env.minutes / 60 % 24, day = env.day ?? 3, N = APP.weather?.now?.() || {}, temp = N.temp ?? 24, s = N.s || {}, rain = s.rain || 0, storm = s.storm || 0, dry = cl(1 - rain * 2.2) * cl(1 - storm * 3), grey = 1 - 0.6 * cl(((s.cloud || 0) - 0.6) / 0.35), we = day === 0 || day === 6 ? 1.2 : 1;
    const bell = (a, b, c, d) => cl((h - a) / (b - a)) * cl((d - h) / (d - c)), warm = temp < 23 ? 0.1 + 0.3 * cl((temp - 17) / 6) : 0.4 + 0.6 * cl((temp - 23) / 5);
    lev.sand = cl(bell(7, 10.5, 14, 18.5) * warm * grey * dry * we); lev.swim = cl(bell(6.5, 9.5, 15, 18.5) * cl((warm - 0.1) / 0.7) * grey * dry * we);
    lev.surf = Math.max(bell(4.8, 5.6, 8, 10.5), bell(14.5, 16.2, 17.8, 19), 0.4 * bell(6, 9, 16, 18.5)) * cl(1 - storm * 2) * cl(we * 0.85);
    lev.walk = Math.max(0.03, bell(4.7, 6.2, 17.5, 20.5)) * (0.2 + 0.8 * dry) * (0.5 + 0.5 * cl((temp - 12) / 10));
    lev.ped = Math.max(0.04, bell(6, 10.5, 16, 20) * 0.8) * (0.3 + 0.7 * dry) * we; lev.eve = Math.max(0.04, bell(11, 18, 21, 24.5)) * (0.35 + 0.65 * dry) * (day === 5 || day === 6 ? 1.2 : 1);
    lev.guard = h > 7.5 && h < 18.5 && storm < 0.3 ? 1 : 0; lev.road = APP.traf?.mode === 'own' ? APP.traf.road : level('road', env.minutes, day);
  }

  hooks.tick.push((sdt, dt) => {
    const cam = camera.position, on = cam.z > SOUTH - 2500 && cam.x > 12000; root.visible = on; if (!on) return;
    t = (t + Math.min(sdt, 0.1)) % 36000; frame++; if ((tl -= dt) < 0) { tl = 1; levels(); }
    const hi = cam.y - landAt(cam.x, cam.z);
    if ((tn -= dt) < 0) { tn = 0.6; nearRoads = []; if (hi < CAR_HIGH) for (const q of tiles(cam, CAR_R)) for (const r of [...q.s, ...q.m]) { if (r.k < 3 || r.k === 5 || r.z / 4 < SOUTH) continue; if (Math.abs(r.m[0] - cam.x) > CAR_R + 600 || Math.abs(r.m[1] - cam.z) > CAR_R + 600) continue; const c = path(r); if (c) nearRoads.push(c); } if (paths.size > 9000) paths.clear(); }
    camera.updateMatrixWorld(); FR.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const folk = !APP.highUp?.level ? APP.life?.people?.folk : null, before = folk?.n || 0;      // (the city's own people are only begun when the view is low)
    beaches(folk, cam, hi); if (hi < 700) streets(folk, cam); stats.people = (folk?.n || 0) - before;
    traffic(cam, hi);
  });
  return APP.gcLife = { root, stats, lev, built, BEACHES, CENTRES };
}
