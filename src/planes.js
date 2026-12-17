// The planes of Brisbane Airport: one real weekday and one real weekend day, recorded from the signals the planes send out (adsb.lol, ODbL), made by tools/make_planes.py.
// Where every plane is depends only on the clock, so the time can jump or run fast and they are always right. The models are in src/fleet.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildFor, pose } from './fleet.js';
import { hAt } from './world.js';
import { LITE, settle } from './device.js';

const PAINT = [      // colour schemes, no names or badges
  { tail: 0xc4122a, accent: 0xc4122a }, { tail: 0xb3101f, accent: 0xd9283a, engine: 0xf2f2f2 }, { body: 0xd9dde0, belly: 0xb8bec4, tail: 0xf05a1a, engine: 0xf05a1a, accent: 0xf05a1a }, { tail: 0x14161a, accent: 0x14161a, engine: 0x1b1d21 }, { tail: 0x14284f, accent: 0xd8a23a, engine: 0x14284f }, { tail: 0xb01c26, accent: 0x1c7a45 }, { body: 0xd8d9d8, tail: 0x5d1230, accent: 0x5d1230 }, { tail: 0x0b5e5c, accent: 0x0b5e5c }, { tail: 0x6d5238, accent: 0x3a2c20 }, { tail: 0xe8d21e, body: 0xf6f4ea, accent: 0x2a2a6a }, { tail: 0x1c3a86, accent: 0xb8202c }, { tail: 0x1f7a4a, accent: 0xe0b020 }, { tail: 0x1f3f8c, accent: 0xc02030 }, { tail: 0x1464a8, accent: 0xc02030 }, { tail: 0x0f6a45, accent: 0xe06a1c }, { tail: 0x6a4a9a, accent: 0xd06a9a }, { body: 0xa9cfe0, tail: 0x4d9cc4, accent: 0x1c3a6a }, { tail: 0x1a1c20, accent: 0xc02028, engine: 0x1a1c20 }, { tail: 0x17357c, accent: 0x2f6ad0, engine: 0x17357c }, { body: 0xd4d8dc, tail: 0x5d7fae, accent: 0xb02a34 }, { tail: 0x16305f, accent: 0xb01c30 }, { body: 0xf4f4f2, tail: 0xc4122a, accent: 0x60656a }, { body: 0x9aa1a8, belly: 0x8a9198, tail: 0x7a828a, engine: 0x8a9198, accent: 0x5a6068 }, { tail: 0xc8141e, body: 0xf3f0ee, accent: 0xc8141e }, { tail: 0xf0b81c, accent: 0x1c64b0 }, { tail: 0x1c7a8c, accent: 0x1c7a8c }, { tail: 0xc83020, accent: 0xf0c020 }, { tail: 0x1c6ab8, accent: 0xd04a2a }], PLAIN = { tail: 0x5a6a7a, accent: 0x8a98a6 };
const KB = 16, ss = THREE.MathUtils.smoothstep, NEAR = LITE ? 3 : 9, rad = Math.PI / 180;

export async function loadPlanes(v = '') { const r = await fetch('data/planes.json' + v); if (!r.ok) throw new Error('The plane times are missing'); return r.json(); }

export function buildPlanes(scene, J, airport) {
  const bin = atob(J.keys), N = bin.length / KB, raw = new Uint8Array(bin.length); for (let i = 0; i < raw.length; i++) raw[i] = bin.charCodeAt(i); J.keys = null;
  const dv = new DataView(raw.buffer), G = new THREE.Group(); G.name = 'planes'; scene.add(G);
  const days = J.days.map(d => ({ start: d.start, list: d.planes.map(([type, k, col, park, moves]) => ({ type, k, col, park, moves: moves.map(m => ({ w: m[0], rw: m[1], i: m[2], n: m[3], touch: m[4], lift: m[5], out: m[6], push: m[7], t0: dv.getUint32(m[2] * KB, true) / 10, t1: dv.getUint32((m[2] + m[3] - 1) * KB, true) / 10 })) })) }));
  // ---------------------------------------------------------------- where a plane is
  const slopes = (t, v, n) => { const d = new Float32Array(n); for (let i = 1; i < n - 1; i++) { const a = t[i] - t[i - 1], b = t[i + 1] - t[i], p = (v[i] - v[i - 1]) / a, q = (v[i + 1] - v[i]) / b; if (p * q > 0) { const w1 = 2 * b + a, w2 = b + 2 * a; d[i] = (w1 + w2) / (w1 / p + w2 / q); } } d[0] = (v[1] - v[0]) / (t[1] - t[0]); d[n - 1] = (v[n - 1] - v[n - 2]) / (t[n - 1] - t[n - 2]); return d; };
  const open = m => { const n = m.n, t = new Float64Array(n), V = [0, 1, 2, 3].map(() => new Float64Array(n)); for (let i = 0; i < n; i++) { const o = (m.i + i) * KB; t[i] = dv.getUint32(o, true) / 10; V[0][i] = dv.getInt32(o + 4, true) / 100; V[1][i] = dv.getInt32(o + 8, true) / 100; V[2][i] = dv.getUint16(o + 12, true) / 10; let h = dv.getUint16(o + 14, true) / 65535 * 2 * Math.PI; if (i) { const p = V[3][i - 1]; h = p + THREE.MathUtils.euclideanModulo(h - p + Math.PI, 2 * Math.PI) - Math.PI; } V[3][i] = h; } return m.c = { t, V, D: V.map(v => slopes(t, v, n)), at: 0 }; };
  const A = [0, 0, 0, 0], B = [0, 0, 0, 0], C = [0, 0, 0, 0];
  const at = (m, u, o) => { const c = m.c || open(m), t = c.t, n = t.length; u = Math.min(Math.max(u, t[0]), t[n - 1]); let i = c.at; if (u < t[i] || u > t[i + 1]) { let a = 0, b = n - 1; while (b - a > 1) { const q = (a + b) >> 1; if (t[q] <= u) a = q; else b = q; } i = c.at = a; } const h = t[i + 1] - t[i], s = (u - t[i]) / h, s2 = s * s, s3 = s2 * s; for (let k = 0; k < 4; k++) o[k] = (2 * s3 - 3 * s2 + 1) * c.V[k][i] + (s3 - 2 * s2 + s) * h * c.D[k][i] + (3 * s2 - 2 * s3) * c.V[k][i + 1] + (s3 - s2) * h * c.D[k][i + 1]; return o; };
  // ---------------------------------------------------------------- models: one set of shapes for each kind and colour scheme
  const looks = new Map(), geoOf = new Map(), glass = []; const CAP = 40;
  const flat = (root) => { const by = new Map(); root.updateMatrixWorld(true); root.traverse(o => { if (!o.isMesh) return; for (let p = o; p; p = p.parent) if (!p.visible) return; const g = o.geometry.clone().applyMatrix4(o.matrixWorld), k = o.material.name; if (!by.has(k)) by.set(k, [o.material, []]); by.get(k)[1].push(g); }); return [...by.values()].map(([m, g]) => [m, mergeGeometries(g)]); };
  const look = (type, col) => {
    const key = type + col; let L = looks.get(key); if (L) return L; const opt = PAINT[col] || PLAIN, full = buildFor(type, { ...opt, lod: 0 }), far = buildFor(type, { ...opt, lod: 1 }); { let map = null; full.traverse(o => { if (o.material?.map) map = o.material.map; }); if (map) { far.traverse(o => { const m = o.material; if (m?.map && m.map !== map) { const c = m.map.image; m.map.dispose(); m.map = map; if (c?.getContext) c.width = c.height = 1; } }); if (LITE) { const c = map.image, h = document.createElement('canvas'); h.width = c.width / 2; h.height = c.height / 2; h.getContext('2d').drawImage(c, 0, 0, h.width, h.height); c.width = c.height = 1; map.image = h; map.needsUpdate = true; } settle(map); } } L = { type, full, pool: [], used: 0, sets: {} };
    for (const [name, src, gear] of [['near0', full, 1], ['near1', full, 0], ['far0', far, 1], ['far1', far, 0]]) { if (name === 'near1' && LITE) continue; pose(src, { gear }); L.sets[name] = flat(src).map(([m, g], i) => { const k = type + name + i, b = geoOf.get(k); if (b) for (const a of ['position', 'normal', 'uv']) g.setAttribute(a, b.attributes[a]), g.index && g.setIndex(b.index); else geoOf.set(k, g); const q = new THREE.InstancedMesh(g, m, CAP); q.frustumCulled = false; q.castShadow = name[0] === 'n'; q.receiveShadow = true; q.count = 0; q.visible = false; G.add(q); return q; }); }
    full.traverse(o => { if (o.material?.name === 'windows' && !glass.includes(o.material)) glass.push(o.material); }); pose(full, { gear: 1 });
    L.mark = {}; full.updateMatrixWorld(true); for (const n of ['navLeft', 'navRight', 'navTail', 'strobeL', 'strobeR', 'beaconTop', 'beaconBottom', 'landingL', 'landingR', 'doorFrontLeft']) { const o = full.getObjectByName(n); if (o) L.mark[n] = o.getWorldPosition(new THREE.Vector3()); }
    looks.set(key, L); return L;
  };
  // ---------------------------------------------------------------- lights on the planes
  const ML = 900, lp = new Float32Array(ML * 3), lc = new Float32Array(ML * 3), lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3).setUsage(THREE.DynamicDrawUsage)); lg.setAttribute('color', new THREE.BufferAttribute(lc, 3).setUsage(THREE.DynamicDrawUsage));
  const lm = airport.lightMat.clone(); lm.uniforms = { uN: { value: 1 }, uPx: airport.lightMat.uniforms.uPx }; lm.vertexShader = lm.vertexShader.replace('0.9 * uPx', '1.6 * uPx'); const pts = new THREE.Points(lg, lm); pts.frustumCulled = false; G.add(pts);
  const q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), M = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(), w = new THREE.Vector3(), out = { group: G, now: [], days, model: (type, col) => look(type, col).full.clone(true), tour: null };
  // the state of one plane at a moment, or null when it is somewhere else in the world
  const state = out.state = (p, u) => {
    for (const k of p.park) if (u >= k[0] && u < k[1]) { if (k[6] === undefined) k[6] = hAt(k[3], k[4]) + 0.1; return { p, park: k, x: k[3], y: k[6], z: k[4], h: k[5], pitch: 0, bank: 0, gear: 1, flap: 0, spoiler: 0, v: 0, Y: 0, on: k[1] - u < 240 && k[1] < 86390, door: Math.min(ss(u, k[0] + 60, k[0] + 120), 1 - ss(u, k[1] - 110, k[1] - 50)), m: null }; }
    for (const m of p.moves) if (u >= m.t0 && u < m.t1) {
      at(m, u, A); at(m, u - 1, B); at(m, u + 1, C); const Y = A[2], v = Math.hypot(C[0] - B[0], C[1] - B[1]) / Math.max(0.5, Math.min(u + 1, m.t1) - Math.max(u - 1, m.t0)), gy = Y > 300 ? 4 : hAt(A[0], A[1]) + 0.1, up = Y > 1, r = { p, m, x: A[0], z: A[1], y: gy + Y, Y, h: A[3], v, pitch: 0, bank: up ? THREE.MathUtils.clamp(Math.atan((C[3] - B[3]) / 2 * v / 9.8), -0.5, 0.5) * ss(Y, 20, 120) : 0, gear: 1, flap: 0, spoiler: 0, on: true, door: 0 };
      if (m.w === 'a') { r.pitch = u < m.touch ? (2.5 + 2 * (1 - ss(Y, 4, 25))) * rad : 4.5 * rad * (1 - ss(u, m.touch + 1.5, m.touch + 7)); if (Y > 1200) r.pitch = (2.5 - 3 * ss(Y, 1200, 2200)) * rad; r.gear = 1 - ss(Y, 520, 640); r.flap = Math.min(1 - ss(Y, 500, 1000), 1 - ss(u, m.touch + 45, m.touch + 70)); r.spoiler = ss(u, m.touch + 0.6, m.touch + 1.6) * (1 - ss(u, m.touch + 28, m.touch + 31)); }
      if (m.w === 'd') { r.pitch = ss(u, m.lift - 3, m.lift + 4) * (13 - 5 * ss(Y, 500, 1500) - 4 * ss(Y, 2500, 4500)) * rad; r.gear = 1 - ss(u, m.lift + 4, m.lift + 11); r.flap = 0.45 * ss(u, Math.max(m.push, m.t0) + 50, Math.max(m.push, m.t0) + 75) * (1 - ss(Y, 350, 800)); }
      return r;
    }
    return null;
  };
  const when = out.when = (minutes, day) => { const d = day === 0 || day === 6 ? days[1] : days[0]; return [d, (minutes * 60 - d.start + 86400) % 86400]; };
  // ---------------------------------------------------------------- follow a plane that is about to land or take off; the view can still be turned and zoomed
  const NAME = { B738: 'Boeing 737', A320: 'Airbus A320', A21N: 'Airbus A321', E190: 'Embraer 190', DH8D: 'Dash 8', A333: 'Airbus A330', B789: 'Boeing 787', A359: 'Airbus A350', B77W: 'Boeing 777', A388: 'Airbus A380' }; let cur = null;
  out.chase = null; const was = new THREE.Vector3(), step = new THREE.Vector3();
  out.next = (minutes, day, controls, cam) => {      // returns what to tell the person watching
    const [D, u] = when(minutes, day); let L = []; for (const p of D.list) if (!(p.k < 0.8)) for (const m of p.moves) { const ev = m.w === 'a' ? m.touch : m.w === 'd' ? m.lift : 0; if (ev > u + 8 && u >= (m.w === 'a' ? Math.max(m.t0, ev - 170) : m.t0)) L.push([ev - u, p, m]); } L.sort((a, b) => a[0] - b[0]);
    if (!L.length) { let n = null; for (const p of D.list) for (const m of p.moves) if (m.t0 > u && m.w !== 't' && (!n || m.t0 < n)) n = m.t0; if (n == null) return 'No plane is moving at the moment.'; const t = Math.floor((n + D.start) / 60) % 1440; return `No plane is moving at the moment. The next one is at ${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}.`; }
    let i = L.findIndex(q => q[2] === cur); i = (i + 1) % L.length; const [left, p, m] = L[i]; cur = m; const s = state(p, u); if (!s) return ''; out.chase = { p, m }; const len = p.type[0] === 'A' && p.type[1] === '3' && p.type !== 'A320' || p.type[0] === 'B' && p.type !== 'B738' ? 95 : 62;
    was.set(s.x, s.y + 4, s.z); controls.target.copy(was); cam.position.set(s.x - Math.sin(s.h) * len + Math.cos(s.h) * len * 0.75, s.y + len * 0.32, s.z - Math.cos(s.h) * len - Math.sin(s.h) * len * 0.75);
    return `${NAME[p.type]} ${m.w === 'a' ? 'landing on' : 'leaving from'} runway ${m.rw || ''}, ${left < 90 ? `${Math.round(left)} seconds` : `${Math.round(left / 60)} minutes`} to go`;
  };
  // the next landing or take-off of one kind of plane, for sitting in the cockpit: { p, m, left } or { next: seconds until one starts }
  out.name = t => NAME[t]; out.find = (type, minutes, day, not) => {
    const [D, u] = when(minutes, day); let b = null, n = null; for (const p of D.list) if (p.type === type) for (const m of p.moves) { const ev = m.w === 'a' ? m.touch : m.w === 'd' ? m.lift : 0; if (!ev || m === not) continue; if (u >= m.t0 && u < ev + 5 && state(p, u)) { if (!b || ev - u < b.left) b = { p, m, left: ev - u }; } else if (m.t0 > u && (n === null || m.t0 - u < n)) n = m.t0 - u; } return b || { next: n };
  };
  out.hold = (minutes, day, controls, cam) => { const c = out.chase; if (!c) return; const [, u] = when(minutes, day), s = state(c.p, u); if (!s || s.Y > 2600 && s.m?.w === 'd' || s.park && s.d > 0 && u > c.m.t1 + 40 || Math.hypot(s.x - was.x, s.z - was.z) > 4000) { out.chase = null; return; } step.set(s.x, s.y + 4, s.z).sub(was); was.add(step); controls.target.add(step); cam.position.add(step); const g = hAt(cam.position.x, cam.position.z) + 1.6; if (cam.position.y < g) cam.position.y = g; };
  // how loud the engines are, for the sound
  out.power = (s, u) => { const m = s.m; if (s.tour) return s.pw ?? 0.45; if (!m) return s.on ? 0.05 : 0; if (m.w === 'a') return u < m.touch ? 0.42 : 0.16 + 0.7 * ss(u, m.touch + 2, m.touch + 5) * (1 - ss(u, m.touch + 14, m.touch + 22)); if (m.w === 'd') return m.push > 0 && u < m.push ? 0.03 : 0.16 + 0.84 * ss(u, m.lift - 40, m.lift - 34) * (1 - 0.35 * ss(s.Y, 400, 1500)); return 0.16; };
  let lastDay = null; const cf = new THREE.Frustum(), cm = new THREE.Matrix4(), cm2 = new THREE.Matrix4(), cs = new THREE.Sphere();
  out.update = (minutes, day, night, cam, clock) => {
    const [D, u] = when(minutes, day), now = out.now; now.length = 0; if (D !== lastDay) { lastDay = D; for (const b of airport.bridges.list) if (b.stand >= 0) airport.bridges.dock(b.stand, null, 0, 0); }
    for (const p of D.list) { const s = state(p, u); if (s) { s.d = Math.hypot(s.x - cam.position.x, s.y - cam.position.y, s.z - cam.position.z); now.push(s); } }
    if (out.tour) { const s = out.tour; s.d = Math.hypot(s.x - cam.position.x, s.y - cam.position.y, s.z - cam.position.z); now.push(s); }      // the flight around the region that a visitor sits in
    for (const L of looks.values()) { L.used = 0; for (const k in L.sets) for (const m of L.sets[k]) { m.visible = m.count > 0; m.count = 0; } }      // a shape no plane used in the last picture is not sent to the card
    now.sort((a, b) => a.d - b.d); let nl = 0, near = 0; const light = (L, n, r, g, b) => { const o = L.mark[n]; if (!o || nl >= ML) return; w.copy(o).applyMatrix4(M); w.toArray(lp, nl * 3); lc[nl * 3] = r; lc[nl * 3 + 1] = g; lc[nl * 3 + 2] = b; nl++; };
    const docked = new Set();
    for (const s of now) {
      const L = look(s.p.type, s.p.col), k = s.p.k; q.setFromEuler(e.set(-s.pitch, s.h, -s.bank)); M.compose(P.set(s.x, s.y, s.z), q, S.set(k, k, k)); s.L = L;
      if (s.d < 900 && near < NEAR) { near++; let c = L.pool[L.used++]; if (!c) { c = L.full.clone(true); L.pool.push(c); G.add(c); } c.visible = true; c.position.copy(P); c.quaternion.copy(q); c.scale.copy(S); pose(c, { gear: s.gear, flap: s.flap, spoiler: s.spoiler, spin: s.on ? clock * 9 % 6.2832 : 0.4, elevator: s.m && s.Y < 30 && s.pitch > 0.08 ? -0.4 : 0, night }); }
      else { const set = L.sets[(s.d < (LITE ? 900 : 2600) ? 'near' : 'far') + (s.gear > 0.5 ? 0 : 1)] || L.sets.far1; for (const m of set) if (m.count < CAP) { m.setMatrixAt(m.count++, M); m.instanceMatrix.needsUpdate = true; } }
      if (s.on && s.d < 16000) {
        const n = 0.12 + 0.88 * night, f = clock % 1.1, b = (clock + s.x * 0.013) % 1.05 < 0.12 ? 1 : 0, st = f < 0.06 || f > 0.14 && f < 0.2 ? 3 : 0, moving = s.m && (s.m.out < 0 || u > s.m.push);
        light(L, 'navLeft', n * 1.2, 0.03 * n, 0.02 * n); light(L, 'navRight', 0.02 * n, 1.1 * n, 0.25 * n); light(L, 'navTail', n, n, n); if (b) { light(L, 'beaconTop', 2.4, 0.06, 0.04); light(L, 'beaconBottom', 2.4, 0.06, 0.04); }
        if (st && (s.Y > 1 || s.v > 30)) { light(L, 'strobeL', st, st, st * 1.1); light(L, 'strobeR', st, st, st * 1.1); }
        if (moving && s.Y < 3200) { const face = (Math.sin(s.h) * (cam.position.x - s.x) + Math.cos(s.h) * (cam.position.z - s.z)) / (s.d || 1), a = (s.Y > 1 || s.v > 25 ? 4.5 : 1.4) * ss(face, 0.1, 0.9) * (0.25 + 0.75 * night); if (a > 0.01) { light(L, 'landingL', a, a * 0.96, a * 0.85); light(L, 'landingR', a, a * 0.96, a * 0.85); } }
      }
      if (s.park && s.park[2] >= 0 && s.d < 6000) { const o = airport.bridges.at.get(s.park[2]); if (o && s.p.type !== 'DH8D') { docked.add(s.park[2]); w.copy(L.mark.doorFrontLeft).applyMatrix4(M); airport.bridges.dock(s.park[2], w, s.h - Math.PI / 2, s.door); } }
    }
    for (const b of airport.bridges.list) if (b.stand >= 0 && b.door && !docked.has(b.stand)) airport.bridges.dock(b.stand, null, 0, 0);
    for (const L of looks.values()) { for (let i = L.used; i < L.pool.length; i++) L.pool[i].visible = false; for (const k in L.sets) for (const m of L.sets[k]) m.visible = m.count > 0; }
    // planes outside the picture are not sent to the card, except beside the camera, where their shadow may be seen
    cm.multiplyMatrices(cam.projectionMatrix, cm2.copy(cam.matrixWorld).invert()); cf.setFromProjectionMatrix(cm); const seen = new Set(); for (const s of now) if (s.d < 700 || s.d < 22000 && cf.intersectsSphere(cs.set(w.set(s.x, s.y, s.z), 45))) seen.add(s.L); for (const L of looks.values()) if (!seen.has(L)) for (const k in L.sets) for (const m of L.sets[k]) m.visible = false;
    for (const g of glass) { g.emissive.setHex(0xffce8e); g.emissiveIntensity = night * 1.55; }
    lg.setDrawRange(0, nl); lg.attributes.position.needsUpdate = lg.attributes.color.needsUpdate = true; pts.visible = nl > 0;
  };
  return out;
}
