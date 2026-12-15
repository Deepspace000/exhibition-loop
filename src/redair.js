// Redcliffe airfield: its runway 07/25 and taxiways (data/redair.json, made by tools/make_redair.py), and Astra's small planes (redair/fleet.js):
// some stand on the grass by the aero club, three fly circuits with a touch-and-go on each round, and a tug tows a glider past high up.
import * as THREE from 'three';
import { hAt } from './world.js';
import { LITE } from './device.js';

const MID = [4115, -27620], PAINT = [[0x008e99, 0x184578], [0xa12f38, 0xe8a749], [0xdc4d31, 0x263b50], [0x20494e, 0xce9c43], [0x20417c, 0x989ec0], [0x852545, 0xd89942], [0x2f7d3b, 0xe6e2d4], [0xf2b632, 0x1d2b44], [0x5b3f8a, 0xd8d8de]];
const STAND = ['C172', 'PA28', 'C172', 'C150', 'PA28', 'C182', 'P28R', 'C310', 'C172', 'PA28', 'P68', 'C150', 'G103', 'L13'], FLY = [['C172', 0, 0], ['PA28', 1, 0.34], ['C150', 2, 0.67]];

export function buildRedAir(APP) {
  const { scene, camera, hooks, env } = APP, K = APP.redair = { state: 'off', planes: [] }; let J = null, strip = null, G = null, F = null, tow = null, lap = null, t0 = 0, tk = 0;
  const yOf = (x, z) => hAt(x, z);
  // ---- the paving: runway, taxiways and helicopter pads as flat bands lying on the ground, with their painted lines
  function pave() {
    const P = [], C = [], I = [], col = new THREE.Color(), band = (pts, w, hex, lift) => { col.setHex(hex); for (let i = 0; i < pts.length; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, o = P.length / 3; for (const s of [-1, 1]) { const x = pts[i][0] + nx * w / 2 * s, z = pts[i][1] + nz * w / 2 * s; P.push(x, yOf(x, z) + lift, z); C.push(col.r, col.g, col.b); } if (i) I.push(o - 2, o, o - 1, o - 1, o, o + 1); } };
    const dense = (p, st) => { const o = []; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / st)); for (let k = i > 1 ? 1 : 0; k <= n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } return o; };
    for (const t of J.taxi) if (t.s !== 'g') band(dense(t.p, 6), t.w, t.s === 'c' ? 0x9a978e : 0x4a4b4e, 0.16); for (const t of J.taxi) if (t.s === 'a' && t.w > 6) band(dense(t.p, 6), 0.18, 0xd8b420, 0.2);
    const [a, b] = J.runway, L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, at = (u, v) => [a[0] + dx * u - dz * v, a[1] + dz * u + dx * v], seg = (u0, u1, v, w, hex, lift) => band(dense([at(u0, v), at(u1, v)], 12), w, hex, lift);
    seg(-4, L + 4, 0, J.w, 0x38393c, 0.2); for (const v of [-J.w / 2 + 0.6, J.w / 2 - 0.6]) seg(0, L, v, 0.3, 0xe8e8e4, 0.24); for (let u = 60; u < L - 60; u += 60) seg(u, u + 30, 0, 0.3, 0xe8e8e4, 0.24);
    for (const u0 of [6, L - 36]) for (let k = 0; k < 8; k++) seg(u0, u0 + 30, (k - 3.5) * 1.9, 0.9, 0xe8e8e4, 0.24);      // the bars at each end
    for (const p of J.pads) { const c = p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length], [0, 0]); band([[c[0] - 6, c[1]], [c[0] + 6, c[1]]], 12, 0x8f8d86, 0.17); band([[c[0] - 3, c[1]], [c[0] + 3, c[1]]], 0.5, 0xe8e8e4, 0.2); for (const s of [-3, 3]) band([[c[0] + s, c[1] - 4], [c[0] + s, c[1] + 4]], 0.5, 0xe8e8e4, 0.2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
    strip = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); strip.name = 'redcliffe airfield paving'; strip.receiveShadow = true; scene.add(strip);
    // ---- the round the planes fly: along the runway from the west end, up and left (north) round the field at 300 m, and down again to the same end
    const W = [[110, 0, 0], [330, 0, 0], [520, 0, 0], [900, 0, 34], [1500, 0, 96], [2050, 60, 160], [2380, 380, 215], [2330, 800, 270], [1900, 1000, 300], [800, 1010, 300], [-500, 1000, 300], [-1050, 880, 262], [-1400, 520, 190], [-1330, 150, 122], [-1000, 0, 72], [-400, 0, 34], [20, 0, 4]];
    const cv = new THREE.CatmullRomCurve3(W.map(([u, v, h]) => { const q = at(u, v); return new THREE.Vector3(q[0], h, q[1]); }), true, 'centripetal'); lap = { cv, len: cv.getLength(), base: yOf(...at(L / 2, 0)) + 0.2, at };
  }
  const col = (i, id) => { const p = PAINT[i % PAINT.length]; return /G103|L13|H205/.test(id) ? {} : { accent: p[0], tail: p[1] }; };
  async function load() {
    K.state = 'loading';
    try {
      J = await (await fetch('data/redair.json?v=' + (window.BTEL_V || ''))).json(); pave(); F = await import('../redair/fleet.js'); const lod = LITE ? 1 : 0; G = new THREE.Group(); G.name = 'redcliffe planes'; scene.add(G);
      const shade = o => o.traverse(q => { if (q.isMesh) { q.castShadow = true; q.receiveShadow = false; } });
      J.spots.forEach((s, i) => { const id = STAND[i % STAND.length], m = F.buildFor(id, { ...col(i + 3, id), lod }), h = new THREE.Group(); if (m.userData.glider) F.parkSailplane(m, i % 2 ? 1 : -1); F.pose(m, {}); h.add(m); h.position.set(s[0], yOf(s[0], s[1]) + 0.06, s[1]); h.rotation.y = J.yaw + Math.PI / 2 + (i % 3 - 1) * 0.12 + (i % 2 ? Math.PI : 0); shade(h); h.updateMatrixWorld(true); G.add(h); });
      for (const [id, pi, ph] of FLY) { const m = F.buildFor(id, { ...col(pi, id), lod }), h = new THREE.Group(); h.rotation.order = 'YXZ'; h.add(m); shade(h); G.add(h); K.planes.push({ id, m, h, ph, v: 0 }); }
      const { makeAerotow } = await import('../redair/aerotow.js'); tow = makeAerotow({ glider: 'G103', ropeLength: 36, lod }); tow.root.rotation.order = 'YXZ'; shade(tow.root); G.add(tow.root);
      K.state = 'ready';
    } catch (e) { K.state = 'failed'; console.error('Redcliffe airfield planes not loaded', e); }
  }
  const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), p2 = new THREE.Vector3();
  hooks.tick.push((sdt, dt) => {
    const c = camera.position; if ((tk -= dt) <= 0) { tk = 0.5; const d = Math.hypot(c.x - MID[0], c.z - MID[1]); if (K.state === 'off' && d < 6000 && c.y < 5000) load(); if (K.state === 'ready') { const v = d < 9000 && c.y < 9000; strip.visible = G.visible = v; } }
    if (K.state !== 'ready' || !G.visible) return; t0 += dt; const night = env?.night || 0, LAP = lap.len / 29;      // about 29 m/s round the circuit
    for (const p of K.planes) {
      const u = ((t0 / LAP + p.ph) % 1 + 1) % 1; lap.cv.getPointAt(u, p0); lap.cv.getPointAt((u + 0.004) % 1, p1); lap.cv.getPointAt((u + 0.008) % 1, p2); const h = Math.max(0, p0.y), air = Math.min(1, h / 6);
      const yaw = Math.atan2(p1.x - p0.x, p1.z - p0.z), yaw2 = Math.atan2(p2.x - p1.x, p2.z - p1.z); let turn = yaw2 - yaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); const rate = turn / (0.004 * LAP);
      p.h.position.set(p0.x, lap.base + h, p0.z); p.h.rotation.set(-Math.atan2(p1.y - p0.y, Math.hypot(p1.x - p0.x, p1.z - p0.z)) * air - (h < 12 && p1.y < p0.y ? 0.07 * air : 0), yaw, -Math.max(-0.5, Math.min(0.5, Math.atan(rate * 29 / 9.8))) * air);
      F.pose(p.m, { spin: t0 * 38, gear: 1, flap: h < 90 && p1.y <= p0.y ? 0.6 : h < 40 ? 0.25 : 0, night });
    }
    if (tow) { const a = t0 / 150 * 6.28319, R = 1500, cx = MID[0] - 1300, cz = MID[1] - 1900; tow.root.position.set(cx + Math.cos(a) * R, lap.base + 520 + Math.sin(a * 3) * 25, cz + Math.sin(a) * R); tow.root.rotation.set(0, Math.atan2(-Math.sin(a), Math.cos(a)), -0.16); tow.update(t0); }
  });
  return K;
}
