// Camera views for a followed train: driver's cab, guard's cab, passenger window, outside front, wheels, behind, beside, above, helicopter, platform, trackside, cinematic.
// Keys: V = next view, 1-9 and 0 = pick a view. Drag looks around, the wheel zooms.
import * as THREE from 'three';
import { hAt } from './world.js';

export const VIEWS = [['orbit', 'Free'], ['cab', "Driver's cab"], ['front', 'Front, outside'], ['guard', "Guard's cab"], ['seat', 'Passenger window'], ['wheels', 'Wheels'], ['chase', 'Behind'], ['side', 'Alongside'],
  ['above', 'Above'], ['heli', 'Helicopter'], ['platform', 'Platform'], ['pass', 'Trackside'], ['cine', 'Cinematic']];
const INSIDE = new Set(['cab', 'guard', 'seat']), V3 = THREE.Vector3;

// ---------------------------------------------------------------- interiors (car frame: +z forward, +x left, floor at y = 1)
const box = (g, m, w, h, d, x, y, z, rx = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.x = rx; g.add(o); return o; };
const bar = (g, m, a, b, t) => { const A = new V3(...a), B = new V3(...b), o = new THREE.Mesh(new THREE.BoxGeometry(t, t, A.distanceTo(B)), m); o.position.copy(A).add(B).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new V3(0, 0, 1), B.sub(A).normalize()); g.add(o); return o; };
const mats = {}; const mat = (n, c, r = 0.8, m = 0) => mats[n] ||= new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: c, emissiveIntensity: 0 });
function makeCab() {               // origin at the driver's eye line above the floor: z = 0 is the seat
  const g = new THREE.Group(), D = mat('desk', 0x2b2f34), K = mat('black', 0x0d0f11, 0.5), L = mat('lining', 0xb9bdc0), Y = mat('yell', 0xf2b01a, 0.5), R = mat('red', 0xb3201c, 0.5);
  box(g, D, 2.5, 0.1, 0.62, 0, 1.74, 0.95, 0.16); box(g, K, 2.5, 0.06, 0.16, 0, 1.8, 1.34, -0.5); box(g, D, 2.5, 0.8, 0.1, 0, 1.3, 1.25); box(g, L, 2.7, 0.04, 2.6, 0, 1.0, 0.1);
  for (const s of [-1, 1]) { bar(g, K, [s * 1.2, 1.72, 1.5], [s * 0.98, 3.02, 0.78], 0.11); box(g, L, 0.06, 0.8, 2.6, s * 1.32, 1.38, 0.1); box(g, L, 0.06, 0.4, 2.6, s * 1.3, 2.98, 0.1); box(g, K, 0.08, 1.1, 0.12, s * 1.31, 2.3, 0.5); box(g, L, 0.08, 1.2, 0.7, s * 1.31, 2.3, -0.9); }
  box(g, K, 2.4, 0.16, 0.22, 0, 3.06, 0.78); box(g, L, 2.7, 0.06, 2.0, 0, 3.16, -0.15); box(g, L, 2.7, 2.2, 0.06, 0, 2.1, -1.2); box(g, D, 0.8, 2.0, 0.05, 0.5, 2.0, -1.16);
  bar(g, K, [0.1, 1.78, 1.62], [-0.55, 2.02, 1.5], 0.025);                                                                            // wiper
  box(g, K, 0.1, 0.22, 0.1, 0.85, 1.9, 0.86); box(g, R, 0.14, 0.06, 0.1, 0.85, 2.03, 0.86); box(g, K, 0.1, 0.2, 0.1, -0.15, 1.88, 0.84); box(g, Y, 0.12, 0.05, 0.1, -0.15, 2.0, 0.84);        // controllers
  for (let i = 0; i < 6; i++) box(g, i % 3 ? mat('w', 0xdfe3e6) : i ? R : Y, 0.045, 0.03, 0.045, -0.75 + i * 0.075, 1.8, 0.88);
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.29), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); scr.position.set(0.35, 1.97, 1.16); scr.rotation.set(-0.5, Math.PI, 0, 'YXZ'); g.add(scr); box(g, K, 0.98, 0.34, 0.04, 0.35, 1.965, 1.185, 0.5);
  g.userData.screen = { c, t, last: '' }; g.traverse(o => { if (o.isMesh) o.frustumCulled = false; }); return g;
}
function makeSaloon(L) {
  const g = new THREE.Group(), W = mat('wall', 0xe4e6e7), F = mat('floor', 0x4b5157), S = mat('seat', 0x1d4f86), S2 = mat('seat2', 0x2f7f86), Y = mat('yell', 0xf2b01a, 0.5), K = mat('black', 0x0d0f11, 0.5), P = [mat('p1', 0x7a3b2e), mat('p2', 0x2f4a3a), mat('p3', 0x3a3f58)], H = mat('skin', 0xc08a66);
  const H2 = L / 2 - 0.4; box(g, F, 2.6, 0.05, H2 * 2, 0, 1.0, 0); box(g, W, 2.6, 0.06, H2 * 2, 0, 3.15, 0);
  for (const s of [-1, 1]) {
    box(g, W, 0.07, 0.82, H2 * 2, s * 1.3, 1.4, 0); box(g, W, 0.09, 0.38, H2 * 2, s * 1.28, 2.97, 0); box(g, mat('lamp', 0xfff3dc), 0.16, 0.03, H2 * 2, s * 0.6, 3.1, 0);
    for (let z = -H2; z <= H2; z += 1.75) box(g, K, 0.07, 1.0, 0.09, s * 1.31, 2.3, z);
    for (const dz of [-L / 2 + 5.8, L / 2 - 5.8]) { for (const q of [-0.82, 0.82]) { box(g, Y, 0.1, 2.1, 0.1, s * 1.29, 2.05, dz + q); bar(g, Y, [s * 1.0, 1.05, dz + q * 1.15], [s * 1.0, 3.1, dz + q * 1.15], 0.035); } box(g, K, 0.06, 1.0, 0.1, s * 1.3, 2.3, dz); }
  }
  let k = 0; for (let z = -H2 + 0.8; z < H2 - 0.5; z += 0.88) { if (Math.abs(Math.abs(z) - (L / 2 - 5.8)) < 1.35) continue;
    for (const s of [-1, 1]) for (const x of [0.45, 0.95]) { const m = (k + (x > 0.5)) % 5 ? S : S2; box(g, m, 0.46, 0.1, 0.44, s * x, 1.45, z); box(g, m, 0.46, 0.72, 0.09, s * x, 1.8, z - 0.24, -0.12); if ((k * 7 + (s > 0 ? 3 : 0) + (x > 0.5 ? 1 : 0)) % 4 === 0 && Math.abs(z) > 0.9) { const o = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.42, 3, 8), P[k % 3]); o.position.set(s * x, 1.82, z - 0.04); g.add(o); const h = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), H); h.position.set(s * x, 2.34, z - 0.04); g.add(h); } k++; } }
  box(g, W, 2.6, 2.1, 0.06, 0, 2.1, -H2); box(g, W, 2.6, 2.1, 0.06, 0, 2.1, H2); box(g, K, 0.8, 1.9, 0.08, 0, 2.0, H2); box(g, K, 0.8, 1.9, 0.08, 0, 2.0, -H2);
  return g;
}

export function buildViews(APP) {
  const { scene, camera, controls, env, hooks, world } = APP, S = world.S, sim = APP.sim, FOV0 = camera.fov, canvas = APP.renderer.domElement;
  const mod = (a, b) => ((a % b) + b) % b, a = new V3(), b = new V3(), q = new V3(), look = new V3(), pos = new V3(), want = new V3(), Q = new THREE.Quaternion(), QY = new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), Math.PI), E = new THREE.Euler(0, 0, 0, 'YXZ');
  const V = APP.views = { mode: 'orbit', list: VIEWS, set };
  // ---- what blocks a sight line: buildings (footprint and height) and the ground
  const grid = new Map(), C = 40; S.buildings.forEach(o => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of o.p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); } const e = { p: o.p, top: hAt((x0 + x1) / 2, (z0 + z1) / 2) + o.h + 1 };
    for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let j = Math.floor(z0 / C); j <= Math.floor(z1 / C); j++) { const k = i + ',' + j; let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(e); } });
  const solid = (x, y, z) => { if (y < hAt(x, z) + 0.8) return true; for (const o of grid.get(Math.floor(x / C) + ',' + Math.floor(z / C)) || []) { if (y > o.top) continue; let c = false; const p = o.p; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; if (c) return true; } return false; };
  const clear = (f, t) => { const n = Math.max(2, Math.ceil(f.distanceTo(t) / 3)); for (let i = 0; i <= n * 0.93; i++) { const k = i / n; if (solid(f.x + (t.x - f.x) * k, f.y + (t.y - f.y) * k, f.z + (t.z - f.z) * k)) return false; } return true; };
  // ---- places relative to the line
  const at = (R, d, lat, h, out) => { R.pos(d + 2, a); R.pos(d - 2, b); R.pos(d, out); const tx = a.x - b.x, tz = a.z - b.z, l = Math.hypot(tx, tz) || 1; out.x += tz / l * lat; out.z -= tx / l * lat; out.y += h; return out; };      // lat > 0 = left of travel
  const inTun = (R, d) => !!R.tun[R.idx(R.loop ? mod(d, R.L) : Math.min(Math.max(d, 0), R.L))];
  const D = T => T.ds ?? T.d;
  // ---- tunnel roof and lamps for the line being ridden: the city is shown with the roof cut away, so this is only visible on board
  const roofs = new Map(); let roof = null, dark = 0;
  const roofM = new THREE.MeshStandardMaterial({ color: 0x8d8a84, roughness: 0.95, side: THREE.DoubleSide }), lampM = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.4, 3.4), toneMapped: true });
  function roofFor(R) {
    let g = roofs.get(R); if (g) return g; g = new THREE.Group(); const P = [], I = [], l = new V3(), r = new V3(), lamps = []; let prev = -1;
    for (let d = 0; d < R.L; d += 5) { if (!inTun(R, d)) { prev = -1; continue; } const b0 = P.length / 3; for (const [x, y] of [[13, 4.6], [5, 5.9], [-5, 5.9], [-13, 4.6]]) { at(R, d, x, y, l); P.push(l.x, l.y, l.z); } if (prev >= 0) for (let k = 0; k < 3; k++) I.push(prev + k, b0 + k, prev + k + 1, prev + k + 1, b0 + k, b0 + k + 1); prev = b0; if (d % 25 < 5) for (const x of [2.6, -2.6]) { at(R, d, x, 5.7, r); at(R, d + 1, x, 5.7, l); lamps.push([r.clone(), Math.atan2(l.x - r.x, l.z - r.z)]); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setIndex(I); geo.computeVertexNormals(); g.add(new THREE.Mesh(geo, roofM));
    const lm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.06, 1.3), lampM, Math.max(1, lamps.length)), M = new THREE.Matrix4(); lamps.forEach(([p, a], i) => lm.setMatrixAt(i, M.makeRotationY(a).setPosition(p))); lm.count = lamps.length; lm.frustumCulled = false; g.add(lm); g.visible = false; scene.add(g); roofs.set(R, g); return g;
  }
  function tunnel(T, riding, dt) { const g = T && riding ? roofFor(T.R) : null; if (g !== roof) { if (roof) roof.visible = false; roof = g; if (g) g.visible = true; } const n = g && inTun(T.R, D(T) - 6) && inTun(T.R, D(T) + 6) ? 1 : 0; dark = g ? dark + (n - dark) * Math.min(1, dt * 1.6) : 0; APP.tunnelDark = dark; }
  // ---- interiors are attached to the car and the car's own shell is hidden while the camera is inside
  let cab = null, saloon = {}, hidden = [], inside = null;
  const restore = () => { for (const o of hidden) o.visible = true; hidden = []; if (inside) { inside.removeFromParent(); inside = null; } };
  const enter = (car, model) => { car.obj.children[0].traverse(o => { if (o.isMesh && o.visible && !T_isBeam(o)) { o.visible = false; hidden.push(o); } }); inside = model; car.obj.add(model); };
  const T_isBeam = o => o.material.blending === THREE.AdditiveBlending;
  const drawScreen = (T) => {
    const u = cab.userData.screen, nx = T.R.sigS(T.sj), st = T.R.stop(T.si), lv = nx >= 0 ? sim.level[nx] : 3, txt = [Math.round(T.v * 3.6), Math.round(T.R.msAt(T.d) * 3.6), nx, lv, st?.name, T.state, Math.ceil(T.dwell)].join(); if (txt === u.last) return; u.last = txt;
    const g = u.c.getContext('2d'); g.fillStyle = '#04080b'; g.fillRect(0, 0, 512, 160); g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = '#eef4f8'; g.font = 'bold 74px Arial'; g.fillText(Math.round(T.v * 3.6), 76, 66); g.font = '20px Arial'; g.fillStyle = '#9fb3bf'; g.fillText('km/h', 76, 116); g.fillText('limit ' + Math.round(T.R.msAt(T.d) * 3.6), 76, 142);
    g.textAlign = 'left'; g.font = '20px Arial'; g.fillStyle = '#9fb3bf'; g.fillText('Next signal', 170, 28); g.fillText(T.state === 'dwell' ? 'Standing at' : 'Next stop', 170, 88); g.font = 'bold 26px Arial'; g.fillStyle = '#fff'; g.fillText(nx >= 0 ? S.signals[nx].name : 'none', 206, 57); g.fillText(st ? st.name + ' P' + st.plat : 'Leaving the map', 170, 118);
    g.fillStyle = ['#ff3b30', '#ffcc00', '#ffcc00', '#30d158'][lv]; g.beginPath(); g.arc(184, 56, 11, 0, 7); g.fill(); if (T.state === 'dwell') { g.fillStyle = '#ffcc00'; g.font = 'bold 26px Arial'; g.textAlign = 'right'; g.fillText(Math.max(0, Math.ceil(T.dwell)) + ' s', 500, 118); } u.t.needsUpdate = true;
  };
  // ---- looking around and zooming with the mouse
  let yaw = 0, pitch = 0, zoom = 1, drag = null;
  canvas.addEventListener('pointerdown', e => { if (V.mode !== 'orbit') { drag = [e.clientX, e.clientY]; canvas.setPointerCapture?.(e.pointerId); } });
  canvas.addEventListener('pointermove', e => { if (!drag) return; yaw -= (e.clientX - drag[0]) * 0.003 * zoom; pitch = Math.max(-1.2, Math.min(1.2, pitch + (e.clientY - drag[1]) * -0.003 * zoom)); drag = [e.clientX, e.clientY]; });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => drag = null);
  canvas.addEventListener('dblclick', () => { yaw = pitch = 0; zoom = 1; });
  canvas.addEventListener('wheel', e => { if (V.mode !== 'orbit') { zoom = Math.max(0.3, Math.min(1.5, zoom * (e.deltaY > 0 ? 1.1 : 0.91))); e.preventDefault(); } }, { passive: false });
  // ---- one function per view: sets pos, look and returns the field of view
  let st = {}, t = 0, curT = null, shown = null;
  const V_cab = (T, car, back) => {
    if (inside !== cab || !cab || cab.parent !== car.obj) { restore(); cab ||= makeCab(); enter(car, cab); cab.position.set(0, 0, (back ? -1 : 1) * (car.len / 2 - (T.kind === 'NGR' ? 2.1 : 1.75))); cab.rotation.y = back ? Math.PI : 0; }
    drawScreen(T); pos.set(0.32, 2.42 + 0.004 * Math.sin(t * 9) * Math.min(1, T.v / 10), 0.05).applyQuaternion(cab.quaternion).add(cab.position); car.obj.localToWorld(pos); Q.copy(car.obj.quaternion).multiply(cab.quaternion).multiply(QY); pitch0 = -0.13; return 58;
  };
  let pitch0 = 0;
  const F = {
    cab: T => V_cab(T, T.model.cars[0], false), guard: T => V_cab(T, T.model.cars[T.model.cars.length - 1], true),
    seat(T) {
      const car = T.model.cars[1], L = car.len, m = saloon[L] ||= makeSaloon(L); if (inside !== m || m.parent !== car.obj) { restore(); enter(car, m); m.position.set(0, 0, 0); }
      pos.set(0.66, 2.42, -(L / 2 - 0.4) + 1.75 * Math.floor((L / 2 - 0.4) / 1.75) + 0.35); car.obj.localToWorld(pos); E.set(0, Math.PI + 0.78, 0); Q.copy(car.obj.quaternion).multiply(new THREE.Quaternion().setFromEuler(E)); pitch0 = -0.03; return 62;
    },
    front(T) { const o = T.model.cars[0]; pos.set(0, 1.55, o.len / 2 + 0.5); o.obj.localToWorld(pos); Q.copy(o.obj.quaternion).multiply(QY); pitch0 = -0.02; return 62; },
    wheels(T) {
      const o = T.model.cars[1].obj; if (!(st.sw > 0)) { st.sw = 0.5; const pl = s => { q.set(s * 2.3, 0, 0); o.localToWorld(q); return sim.onPlatform(q.x, q.z); }; if (st.s == null || pl(st.s)) st.s = pl(1) && !pl(-1) ? -1 : pl(-1) ? 1 : st.s ?? 1; }
      pos.set(st.s * 2.75, 0.85, -3); o.localToWorld(pos); look.set(st.s * 1.0, 0.5, 5.5); o.localToWorld(look); return 50;
    },
    chase(T) { at(T.R, D(T) - T.len - 26, 0, 8.2, pos); at(T.R, D(T) - T.len + 14, 0, 2.5, look); return 48; },
    above(T) { const d = D(T) - T.len / 2; at(T.R, d - 26, 0, 88, pos); at(T.R, d, 0, 0, look); return 52; },
    heli(T, dt) { st.an = (st.an ?? 0.6) + dt * 0.11; st.h ??= 40; const d = D(T) - T.len * 0.3; at(T.R, d, 0, 2, look); pos.set(look.x + Math.cos(st.an) * 78, 0, look.z + Math.sin(st.an) * 78); let h = 34; while (h < 130) { pos.y = look.y + h; if (clear(pos, look)) break; h += 10; } st.h += (h - st.h) * Math.min(1, dt * 1.5); pos.y = look.y + st.h; return 42; },
    side(T, dt) {
      const d = D(T) - T.len * 0.3; at(T.R, d + 5, 0, 1.9, look);
      st.k = (st.k ?? 0) - dt; if (st.k <= 0) { st.k = 0.4; const tries = [[st.s || 1, 15, 3.2], [st.s || 1, 10, 4.5], [-(st.s || 1), 15, 3.2], [-(st.s || 1), 10, 4.5], [st.s || 1, 17, 13], [-(st.s || 1), 17, 13], [st.s || 1, 24, 34], [st.s || 1, 20, 80]]; st.to = tries.find(c => clear(at(T.R, d, c[0] * c[1], c[2], q), look)) || tries[7]; st.s = st.to[0]; }
      const k = st.lat === undefined ? 1 : Math.min(1, dt * 1.6); st.lat = (st.lat ?? 0) + (st.to[0] * st.to[1] - (st.lat ?? 0)) * k; st.h = (st.h ?? 0) + (st.to[2] + (Math.abs(st.lat) < 8 ? 6 : 0) - (st.h ?? 0)) * k; at(T.R, d, st.lat, st.h, pos); pos.y = Math.max(pos.y, hAt(pos.x, pos.z) + 1.2); return 44;
    },
    lead(T, dt) { st.s ??= 1; at(T.R, D(T) + 24, st.s * 6.5, 3.4, pos); at(T.R, D(T) - 8, 0, 2.2, look); if (!clear(pos, look)) { at(T.R, D(T) + 20, 0, 6.5, pos); } return 38; },      // just ahead, looking back at the front of the train
    crane(T, dt) { st.y = Math.min(30, (st.y ?? 3) + dt * 2.6); st.s ??= 1; at(T.R, D(T) - T.len * 0.5 - 20, st.s * 14, st.y, pos); at(T.R, D(T) - 6, 0, 2, look); pos.y = Math.max(pos.y, hAt(pos.x, pos.z) + 1.5); return 42; },
    platform(T, dt) {
      if (st.d !== undefined && D(T) - T.len > st.d + 70) st = { cut: true };
      if (st.d === undefined && T.state !== 'dwell' && T.R.stopD(T.si) - T.d > 350) return F.side(T, dt);      // ride beside the train until the next station is close
      if (st.d === undefined) { st = {}; const s = T.R.stop(T.si); if (!s) return F.side(T, dt); st.d = T.R.stopD(T.si); st.s = 1; for (const s2 of [1, -1]) { let n = 0; for (const o of [10, 40, 70, 100]) { at(T.R, st.d - o, s2 * 3, 0, q); if (sim.onPlatform(q.x, q.z)) n++; } if (n >= 2) { st.s = s2; break; } } st.cut = true; }
      at(T.R, st.d - 14, st.s * 3.6, 2.75, pos); const dn = Math.min(D(T) - 3, Math.max(st.d - 32, D(T) - T.len)); at(T.R, dn, 0, 2.2, look); if (look.distanceTo(pos) < 6) at(T.R, st.d - 40, 0, 2.2, look); return 46;
    },
    pass(T) {
      if (st.d === undefined || D(T) - T.len > st.d + 75 || D(T) < st.d - 460) {
        let best = null; for (const ah of [150, 120, 190, 95, 230, 280, 70]) { for (const s of [1, -1]) for (const [l, h] of [[7, 1.9], [10, 2.6], [5, 1.5], [14, 5], [18, 12]]) { const d0 = D(T) + ah; if (!T.R.loop && d0 > T.R.L - 20 || inTun(T.R, d0)) continue; at(T.R, d0, s * l, h, pos); pos.y = Math.max(pos.y, hAt(pos.x, pos.z) + 1.6); if (solid(pos.x, pos.y, pos.z)) continue; let sc = 0; for (const o of [-110, -70, -35, 35, 70]) if (!inTun(T.R, d0 + o) && clear(pos, at(T.R, d0 + o, 0, 2, q))) sc++; if (h < 4) sc += 0.6; if (!best || sc > best.sc) best = { sc, d: d0, p: pos.clone() }; } if (best && best.sc >= 4.6) break; }
        if (!best || best.sc < 2) { st = { skip: 2 }; return F.lead(T, 0); } st.d = best.d; st.p = best.p; st.cut = true; st.ax = null;
      }
      const dn = Math.min(D(T) - 2, Math.max(st.d, D(T) - T.len + 4)); at(T.R, dn, 0, 2.1, look); pos.copy(st.p); const dist = pos.distanceTo(look); return Math.max(9, Math.min(58, 2 * Math.atan(8.5 / dist) * 57.3));
    },
  };
  const SHOTS = [['pass', 16], ['side', 10], ['lead', 8], ['heli', 12], ['wheels', 7], ['pass', 16], ['crane', 10], ['front', 8], ['above', 8], ['platform', 14], ['chase', 8], ['cab', 9]];
  let ci = -1, cT = 0, cur = 'pass', fov = FOV0;
  function cine(T, dt) {
    cT -= dt; const tun = inTun(T.R, D(T)) || inTun(T.R, D(T) - T.len * 0.6), ok = n => (tun ? n === 'cab' || n === 'front' || n === 'wheels' : true) && (n !== 'platform' || (T.R.stop(T.si) && (T.state === 'dwell' || T.R.stopD(T.si) - T.d < 260)));
    if (cT <= 0 || (tun && !ok(cur))) { for (let k = 0; k < SHOTS.length; k++) { ci = (ci + 1) % SHOTS.length; if (ok(SHOTS[ci][0])) break; } cur = SHOTS[ci][0]; cT = SHOTS[ci][1]; st = { s: ci % 2 ? 1 : -1, cut: true }; if (cur === 'platform') st.s = undefined; if (!INSIDE.has(cur)) restore(); }
    return cur;
  }
  function update(dtSim, dt) {
    let T = APP.follow;
    if (!T) { if (V.mode !== 'orbit') set('orbit'); return; }
    if (V.mode === 'orbit') { if (roof) tunnel(null, false, dt); return; }
    t += dt; if (T !== curT) { curT = T; st = {}; restore(); }
    let n = V.mode === 'cine' ? cine(T, dt) : V.mode;
    if (n !== 'cab' && n !== 'front' && n !== 'guard' && n !== 'seat' && n !== 'wheels' && n !== 'above' && !(n === 'platform' && st.d !== undefined) && inTun(T.R, D(T) - (n === 'chase' ? T.len : 0))) { n = 'front'; }      // outside views ride at the front while the train is underground
    V.now = n; if (n !== shown) { if (!INSIDE.has(n)) restore(); const cineNew = V.mode === 'cine' && n === cur && st.cut; shown = n; if (!cineNew) st = {}; st.cut = true; }
    if (st.sw > 0) st.sw -= dt; pitch0 = 0; const f = F[n](T, dt), riding = INSIDE.has(n) || n === 'front';
    tunnel(T, riding || n === 'wheels', dt);
    if (!riding) { camera.position.copy(pos); camera.up.set(0, 1, 0); camera.lookAt(look); Q.copy(camera.quaternion); }
    E.set(pitch + pitch0, yaw, 0); camera.position.copy(pos); camera.quaternion.copy(Q).multiply(new THREE.Quaternion().setFromEuler(E));
    const fw = f * zoom; fov = st.cut ? fw : fov + (fw - fov) * Math.min(1, dt * 3); st.cut = false;
    const near = INSIDE.has(n) ? 0.22 : 0.5; if (camera.fov !== fov || camera.near !== near) { camera.fov = fov; camera.near = near; camera.updateProjectionMatrix(); }
    for (const k in mats) mats[k].emissiveIntensity = INSIDE.has(n) ? (n === 'seat' ? 0.12 + 0.3 * Math.max(env.night, dark) : 0.05 * env.night) : 0; if (mats.lamp) mats.lamp.emissiveIntensity = 1.2;
    at(T.R, D(T) - Math.min(30, T.len / 2), 0, 2, controls.target);
    if (riding || n === 'pass' || n === 'platform') { q.copy(controls.target).sub(camera.position); if (q.length() > 120) controls.target.copy(camera.position).addScaledVector(q.normalize(), 60); }      // keeps the sharp shadow area near the camera
  }
  function set(mode) {
    if (!VIEWS.some(v => v[0] === mode)) return; if (mode !== 'orbit' && !APP.follow) APP.follow = sim.trains.find(x => x.R.loop) || sim.trains[0] || null;
    const was = V.mode; V.mode = mode; yaw = pitch = 0; zoom = 1; st = {}; shown = null; cT = 0; restore(); controls.enabled = mode === 'orbit'; APP.camLock = mode !== 'orbit';
    if (mode === 'orbit' && was !== 'orbit') { camera.fov = FOV0; camera.near = 2; camera.up.set(0, 1, 0); const T = APP.follow || curT; if (T) { at(T.R, T.d - Math.min(40, T.len / 2), 0, 2, controls.target); at(T.R, T.d + 40, 70, 48, camera.position); } camera.updateProjectionMatrix(); controls.update(); }
    document.body.classList.toggle('view-on', mode !== 'orbit'); document.body.classList.toggle('view-cine', mode === 'cine'); sync();
  }
  // ---- buttons
  const el = document.createElement('div'); el.id = 'views'; document.body.appendChild(el); new ResizeObserver(() => document.documentElement.style.setProperty('--vb', el.offsetHeight + 44 + 'px')).observe(el);      // the signal panel sits above this bar
  const btns = VIEWS.map(([id, name], i) => { const o = document.createElement('button'); o.textContent = name; o.title = i && i <= 10 ? `Key ${i % 10}` : i ? 'Key V steps through the views' : 'Back to the free camera'; o.onclick = () => { set(id); o.blur(); }; el.appendChild(o); return o; });
  const pb = document.createElement('button'); pb.textContent = 'Signal panel [P]'; pb.className = 'sp-open'; pb.onclick = () => { APP.panel?.toggle(); pb.blur(); }; APP.panel?.onshow.push(v => pb.classList.toggle('on', v)); el.prepend(pb);
  const cl = document.createElement('span'); cl.textContent = 'Camera:'; pb.after(cl);
  const hint = document.createElement('span'); hint.textContent = 'V: next view'; el.appendChild(hint);
  function sync() { btns.forEach((o, i) => o.classList.toggle('on', VIEWS[i][0] === V.mode)); }
  const vb = document.createElement('button'); vb.textContent = 'Follow: next view [V]'; vb.onclick = () => set(VIEWS[(VIEWS.findIndex(v => v[0] === V.mode) + 1) % VIEWS.length][0]); document.getElementById('buttons').appendChild(vb);
  addEventListener('keydown', e => { if (e.repeat || document.body.classList.contains('menu-open') || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') return; if (e.key.toLowerCase() === 'v') vb.onclick(); else if (/^[0-9]$/.test(e.key)) set(VIEWS[e.key === '0' ? 10 : +e.key][0]); });
  hooks.tick.push((a1, b1) => { update(a1, b1);  }); sync(); return V;
}
