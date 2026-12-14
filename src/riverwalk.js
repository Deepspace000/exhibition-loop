// The Bicentennial Bikeway along Coronation Drive, from the Regatta at Toowong to the William Jolly Bridge: a green two-way bicycle lane
// with a grey footpath beside it on the river side, a railing along the water, lamps, red-roofed shelters on lookouts, and where the bank
// is too steep the path stands out over the river on round piers. Modelled by hand from the owner's photographs; the route is data/riverwalk.json
// (tools/make_riverwalk.py). Riders and walkers go up and down it.
import * as THREE from 'three';
import { hAt } from './world.js';
import { Folk, makeLook, POSE } from './people.js';

const GREEN = 0x23915c, PATH = 0x94958f, WHITE = 0xf1f1ec, YELLOW = 0xe7b33c, STEEL = 0xa9b0b3, CONC = 0xc3c1b8, RED = 0x9c3b3b, LANE0 = -2.3, LANE1 = 0.7, FOOT1 = 2.9, RAIL = 3.0;
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

export async function buildRiverwalk(scene, camera) {
  const J = await fetch('data/riverwalk.json').then(r => r.ok ? r.json() : null).catch(() => null); if (!J) return { update() {} };
  const P = J.p, N = P.length, g = P.map(q => hAt(q[0], q[1])); let y = g.map(v => Math.max(v, 2.7)), gm = null;
  for (let k = 0; k < 4; k++) y = y.map((v, i) => { let s = 0, n = 0; for (let j = Math.max(0, i - 4); j <= Math.min(N - 1, i + 4); j++) { s += y[j]; n++; } return s / n; });      // no steps: the path rises and falls gently
  // the way along the path, and across it towards the river (on the right going to the city)
  const T = P.map((q, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(N - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }), R = T.map(t => [-t[1], t[0]]);
  gm = P.map((q, i) => Math.min(g[i] + 1.8, Math.max(...[-2.3, -1, 0.5, 2, 2.9].map(o => hAt(q[0] + R[i][0] * o, q[1] + R[i][1] * o))))); y = y.map((v, i) => Math.max(v, gm[i] + 0.06));      // the ground must not show through
  for (let k = 0; k < 6; k++) y = y.map((v, i) => Math.max(v, (y[Math.max(0, i - 1)] + y[Math.min(N - 1, i + 1)]) / 2));
  const at = (i, o, h = 0) => [P[i][0] + R[i][0] * o, y[i] + h, P[i][1] + R[i][1] * o];
  const over = P.map((q, i) => { const a = at(i, RAIL + 1.5), b = at(i, LANE0 - 1); return y[i] - hAt(a[0], a[2]) > 1.1 && y[i] - Math.min(g[i], hAt(b[0], b[2])) > 0.9; });      // standing over the water
  const pos = [], col = [], c = new THREE.Color();
  const quad = (a, b, d, e, hex) => { c.set(hex); for (const q of [a, b, d, a, d, e]) { pos.push(q[0], q[1], q[2]); col.push(c.r, c.g, c.b); } };
  const strip = (i, o0, o1, h, hex) => quad(at(i, o0, h), at(i, o1, h), at(i + 1, o1, h), at(i + 1, o0, h), hex);
  const wall = (i, o, h0, h1, hex, j = i + 1) => { quad(at(i, o, h0), at(j, o, h0), at(j, o, h1), at(i, o, h1), hex); };
  const bar = (i, o, h, t, hex, j = i + 1) => { wall(i, o - t / 2, h - t / 2, h + t / 2, hex, j); wall(i, o + t / 2, h - t / 2, h + t / 2, hex, j); quad(at(i, o - t / 2, h + t / 2), at(i, o + t / 2, h + t / 2), at(j, o + t / 2, h + t / 2), at(j, o - t / 2, h + t / 2), hex); };
  const post = (i, o, h, t, hex) => { const p = at(i, o), u = [T[i][0] * t / 2, T[i][1] * t / 2], v = [R[i][0] * t / 2, R[i][1] * t / 2], k = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(s => [p[0] + u[0] * s[0] + v[0] * s[1], p[2] + u[1] * s[0] + v[1] * s[1]]); for (let n = 0; n < 4; n++) { const a = k[n], b = k[(n + 1) % 4]; quad([a[0], p[1], a[1]], [b[0], p[1], b[1]], [b[0], p[1] + h, b[1]], [a[0], p[1] + h, a[1]], hex); } };
  const SHELTER = new Set(), SLOW = new Set(); for (let i = 60; i < N - 40; i += 140) SHELTER.add(i); for (let i = 30; i < N - 20; i += 96) SLOW.add(i);
  const nearShelter = i => [...SHELTER].some(s => i >= s - 1 && i <= s);
  const glass = [], gl = (i, o, h0, h1) => { for (const q of [at(i, o, h0), at(i + 1, o, h0), at(i + 1, o, h1), at(i, o, h0), at(i + 1, o, h1), at(i, o, h1)]) glass.push(q[0], q[1], q[2]); };
  for (let i = 0; i < N - 1; i++) {
    strip(i, LANE0, LANE1, 0.07, SLOW.has(i) ? YELLOW : GREEN); strip(i, LANE1 + 0.12, FOOT1, 0.07, PATH);                 // bicycle lane and footpath
    strip(i, LANE0, LANE0 + 0.1, 0.078, WHITE); strip(i, LANE1, LANE1 + 0.12, 0.078, WHITE);                                 // edge lines
    if (i % 3 === 0 && !SLOW.has(i)) { const m = (LANE0 + LANE1) / 2, a = at(i, m - 0.05, 0.078), b = at(i, m + 0.05, 0.078), f = 0.55, mix = (p, q) => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f]; quad(a, b, mix(b, at(i + 1, m + 0.05, 0.078)), mix(a, at(i + 1, m - 0.05, 0.078)), WHITE); }      // broken centre line
    strip(i, LANE0 - 0.25, LANE0, 0.09, CONC); strip(i, FOOT1, FOOT1 + 0.22, 0.09, CONC);                                    // kerbs
    const ov = over[i] || over[i + 1];
    if (ov) { wall(i, FOOT1 + 0.22, -0.45, 0.09, CONC); wall(i, LANE0 - 0.25, -0.45, 0.09, CONC); quad(at(i, LANE0 - 0.25, -0.45), at(i + 1, LANE0 - 0.25, -0.45), at(i + 1, FOOT1 + 0.22, -0.45), at(i, FOOT1 + 0.22, -0.45), 0x8a8880); }      // the deck
    else { wall(i, FOOT1 + 0.22, -0.7, 0.09, CONC); wall(i, LANE0 - 0.25, -0.5, 0.09, CONC); }
    for (const o of ov ? [RAIL + 0.1, LANE0 - 0.14] : [RAIL + 0.1]) {                                                          // railing: posts, top and bottom rail, mesh between
      if (o > 0 && nearShelter(i)) continue;
      post(i, o, 1.25, 0.07, STEEL); bar(i, o, 1.25, 0.06, STEEL); bar(i, o, 0.2, 0.04, STEEL); gl(i, o, 0.22, 1.2);
    }
  }
  // piers under the parts that stand over the water
  const pier = new THREE.CylinderGeometry(0.5, 0.5, 1, 12), piers = []; pier.translate(0, -0.5, 0);
  for (let i = 3; i < N - 1; i += 6) if (over[i]) piers.push(at(i, 0.3, -0.45));
  for (const s of SHELTER) if (over[s]) piers.push(at(s, RAIL + 2.2, -0.45));
  // shelters on lookouts that stand out from the path: a deck, a rail round it, a seat, and a red ridged roof tilted on steel posts
  for (const s of SHELTER) {
    const o0 = FOOT1 + 0.22, o1 = o0 + 3.6; quad(at(s - 1, o0, 0.08), at(s - 1, o1, 0.08), at(s + 1, o1, 0.08), at(s + 1, o0, 0.08), 0xa7a59d);
    for (const [a, b, oa, ob] of [[s - 1, s - 1, o0, o1], [s + 1, s + 1, o1, o0]]) { quad(at(a, oa, -0.4), at(b, ob, -0.4), at(b, ob, 0.08), at(a, oa, 0.08), CONC); for (const h of [1.25, 0.2]) { const p = at(a, oa, h), q = at(b, ob, h); quad([p[0], p[1] - 0.03, p[2]], [q[0], q[1] - 0.03, q[2]], [q[0], q[1] + 0.03, q[2]], [p[0], p[1] + 0.03, p[2]], STEEL); } for (const q of [at(a, oa, 0.22), at(b, ob, 0.22), at(b, ob, 1.2), at(a, oa, 0.22), at(b, ob, 1.2), at(a, oa, 1.2)]) glass.push(q[0], q[1], q[2]); }
    wall(s - 1, o1, -0.4, 0.08, CONC, s + 1); bar(s - 1, o1, 1.25, 0.06, STEEL, s + 1); bar(s - 1, o1, 0.2, 0.04, STEEL, s + 1); for (const q of [at(s - 1, o1, 0.22), at(s + 1, o1, 0.22), at(s + 1, o1, 1.2), at(s - 1, o1, 0.22), at(s + 1, o1, 1.2), at(s - 1, o1, 1.2)]) glass.push(q[0], q[1], q[2]);
    for (const k of [s - 1, s, s + 1]) post(k, o1, 1.25, 0.07, STEEL); post(s - 1, o0 + 1.8, 1.25, 0.07, STEEL); post(s + 1, o0 + 1.8, 1.25, 0.07, STEEL);
    post(s, o0 + 1.5, 3.0, 0.14, 0x7c8589); post(s, o0 + 2.7, 2.5, 0.1, 0x7c8589);
    const r0 = at(s - 1, o0 + 0.2, 3.25), r1 = at(s + 1, o0 + 0.2, 3.25), r2 = at(s + 1, o1 - 0.1, 2.5), r3 = at(s - 1, o1 - 0.1, 2.5); quad(r0, r1, r2, r3, RED); quad(r3, r2, r1, r0, 0x7f3232);
    for (let k = 1; k < 12; k++) { const f = k / 12, a = [r0[0] + (r1[0] - r0[0]) * f, r0[1] + 0.03, r0[2] + (r1[2] - r0[2]) * f], b = [r3[0] + (r2[0] - r3[0]) * f, r3[1] + 0.03, r3[2] + (r2[2] - r3[2]) * f], w = [T[s][0] * 0.05, T[s][1] * 0.05]; quad([a[0] - w[0], a[1], a[2] - w[1]], [a[0] + w[0], a[1], a[2] + w[1]], [b[0] + w[0], b[1], b[2] + w[1]], [b[0] - w[0], b[1], b[2] - w[1]], 0xb65050); }      // the ridges of the roof sheets
    const b0 = at(s, o0 + 2.2, 0.5), u = [T[s][0] * 0.9, T[s][1] * 0.9], v = [R[s][0] * 0.22, R[s][1] * 0.22]; quad([b0[0] - u[0] - v[0], b0[1], b0[2] - u[1] - v[1]], [b0[0] - u[0] + v[0], b0[1], b0[2] - u[1] + v[1]], [b0[0] + u[0] + v[0], b0[1], b0[2] + u[1] + v[1]], [b0[0] + u[0] - v[0], b0[1], b0[2] + u[1] - v[1]], 0x6f4a32);      // seat
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -260 })); mesh.name = 'riverwalk'; mesh.receiveShadow = mesh.castShadow = true; scene.add(mesh);
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(glass, 3)); gg.computeVertexNormals();
  const web = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ color: 0xc4ccd0, roughness: 0.6, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false })); web.name = 'riverwalk-mesh'; scene.add(web);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const pm = new THREE.InstancedMesh(pier, new THREE.MeshStandardMaterial({ color: 0xcfcdc4, roughness: 0.85 }), Math.max(1, piers.length)); piers.forEach((p, i) => { M.compose(V.set(p[0], p[1], p[2]), Q.identity(), S.set(1, p[1] + 5, 1)); pm.setMatrixAt(i, M); }); pm.count = piers.length; pm.castShadow = true; pm.name = 'riverwalk-piers'; if (piers.length) scene.add(pm);
  // lamps on the land side: a dark post with a curved arm over the path
  const lampAt = []; for (let i = 8; i < N - 2; i += 12) lampAt.push(i);
  const pole = new THREE.CylinderGeometry(0.06, 0.09, 4.6, 8); pole.translate(0, 2.3, 0); const arm = new THREE.TorusGeometry(0.9, 0.04, 6, 10, Math.PI / 2); arm.scale(-1, 1, 1); arm.translate(0.9, 4.6, 0); const hd = new THREE.BoxGeometry(0.55, 0.1, 0.24); hd.translate(1.15, 5.47, 0);
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b3033, roughness: 0.6, metalness: 0.4, side: THREE.DoubleSide }), lit = new THREE.MeshStandardMaterial({ color: 0xfff2d2, emissive: 0xffe2a6, emissiveIntensity: 0 });
  const mk = (gm, mt) => { const m = new THREE.InstancedMesh(gm, mt, lampAt.length); lampAt.forEach((i, k) => { const p = at(i, LANE0 - 0.55); M.compose(V.set(p[0], p[1], p[2]), Q.setFromAxisAngle(UP, Math.atan2(-R[i][1], R[i][0])), S.set(1, 1, 1)); m.setMatrixAt(k, M); }); m.name = 'riverwalk-lamps'; scene.add(m); return m; };
  mk(pole, dark).castShadow = true; mk(arm, dark); mk(hd, lit);
  // bicycles: two wheels, a frame, handlebars
  const parts = [], tor = (z) => { const t = new THREE.TorusGeometry(0.33, 0.025, 5, 14); t.rotateY(Math.PI / 2); t.translate(0, 0.35, z); return t; }, tube = (a, b, r = 0.022) => { const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), t = new THREE.CylinderGeometry(r, r, d.length(), 5); t.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize())); t.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return t; };
  parts.push(tor(0.52), tor(-0.52), tube([0, 0.35, -0.52], [0, 0.82, -0.2]), tube([0, 0.82, -0.2], [0, 0.86, 0.36]), tube([0, 0.86, 0.36], [0, 0.35, 0.52]), tube([0, 0.38, 0], [0, 0.82, -0.2]), tube([0, 0.38, 0], [0, 0.8, 0.34]), tube([0, 0.35, -0.52], [0, 0.38, 0]), tube([0, 0.86, 0.36], [0, 1.02, 0.34]), tube([-0.22, 1.02, 0.34], [0.22, 1.02, 0.34]), tube([0, 0.82, -0.2], [0, 0.92, -0.22], 0.05));
  const pg = new THREE.BufferGeometry(), pp = []; for (const t of parts) { const n = t.index ? t.toNonIndexed() : t; pp.push(...n.attributes.position.array); } pg.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); pg.computeVertexNormals();
  const r = rng(4107), NB = 16, NW = 22, bikes = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.3 }), NB); bikes.name = 'riverwalk-bikes'; bikes.frustumCulled = false; bikes.castShadow = true; scene.add(bikes);
  const BC = [0x1d2a3a, 0xb8232b, 0xe9e9e4, 0x1b6b8f, 0x222222, 0xd0a020]; for (let i = 0; i < NB; i++) bikes.setColorAt(i, c.set(BC[i % BC.length]));
  const L = (N - 1) * 3, folk = new Folk(scene, 0.16, [4, 10, 28]), who = [];
  for (let i = 0; i < NB + NW; i++) { const bike = i < NB; who.push({ bike, look: makeLook(r, bike ? 'street' : 'park'), d: r() * L, dir: r() < 0.5 ? 1 : -1, v: bike ? 5 + r() * 3.5 : 1.15 + r() * 0.5 + (r() < 0.25 ? 1.6 : 0), ph: r() * 6 }); }
  let nightWas = -1;
  return {
    pts: P, at,
    update(dt, night) {
      if (Math.abs(night - nightWas) > 0.02) { nightWas = night; lit.emissiveIntensity = night * 2.6; }
      const cp = camera.position; folk.begin(camera, performance.now() / 1000); let nb = 0;
      for (const o of who) {
        o.d += o.v * o.dir * Math.min(dt, 0.1); if (o.d > L - 4) { o.d = L - 4; o.dir = -1; } if (o.d < 4) { o.d = 4; o.dir = 1; }
        const i = Math.min(N - 2, o.d / 3 | 0), f = o.d / 3 - i, off = o.bike ? (o.dir > 0 ? LANE1 - 0.75 : LANE0 + 0.75) : (o.dir > 0 ? FOOT1 - 0.5 : LANE1 + 0.7);
        const x = P[i][0] + (P[i + 1][0] - P[i][0]) * f + R[i][0] * off, z = P[i][1] + (P[i + 1][1] - P[i][1]) * f + R[i][1] * off; if (Math.hypot(x - cp.x, z - cp.z) > 600) continue;
        const yy = y[i] + (y[i + 1] - y[i]) * f + 0.08, yaw = Math.atan2(T[i][0] * o.dir, T[i][1] * o.dir);
        if (o.bike) { M.compose(V.set(x, yy, z), Q.setFromAxisAngle(UP, yaw), S.set(1, 1, 1)); bikes.setMatrixAt(nb++, M); folk.add(o.look, x - Math.sin(yaw) * 0.2, yy + 0.42, z - Math.cos(yaw) * 0.2, yaw, POSE.sit, o.ph); }
        else folk.add(o.look, x, yy, z, yaw, POSE.walk, o.ph);
      }
      bikes.count = nb; bikes.instanceMatrix.needsUpdate = true; folk.end();
    },
  };
}
