// Camera views for a followed train: driver's cab, guard's cab, passenger window, outside front, wheels, behind, beside, above, helicopter, platform, trackside, cinematic.
// Keys: V = next view, 1-9 and 0 = pick a view. Drag looks around, the wheel zooms.
import * as THREE from 'three';
import { TOUCH } from './device.js';
import { hAt } from './world.js';
import { buildWalk } from './walkfree.js';
import { cut } from './extras.js';

export const VIEWS = [['orbit', 'Free'], ['cab', "Driver's cab"], ['front', 'Front, outside'], ['guard', "Guard's cab"], ['seat', 'Passenger window'], ['wheels', 'Wheels'], ['chase', 'Behind'], ['side', 'Alongside'],
  ['above', 'Above'], ['heli', 'Helicopter'], ['platform', 'Platform'], ['pass', 'Trackside'], ['cine', 'Cinematic'], ['walk', 'Walk inside'], ['free', 'Walk freely']];
const INSIDE = new Set(['cab', 'guard', 'seat', 'walk']), V3 = THREE.Vector3;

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
export function buildViews(APP) {
  const { scene, camera, controls, env, hooks, world } = APP, S = world.S, sim = APP.sim, FOV0 = camera.fov, canvas = APP.renderer.domElement;
  const mod = (a, b) => ((a % b) + b) % b, a = new V3(), b = new V3(), q = new V3(), look = new V3(), pos = new V3(), want = new V3(), Q = new THREE.Quaternion(), QY = new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), Math.PI), E = new THREE.Euler(0, 0, 0, 'YXZ');
  const V = APP.views = { mode: 'orbit', list: VIEWS, set };
  // ---- what blocks a sight line: buildings (footprint and height) and the ground
  const grid = new Map(), C = 40; S.buildings.forEach(o => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of o.p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); } const e = { p: o.p, top: hAt((x0 + x1) / 2, (z0 + z1) / 2) + o.h + 1, y0: o.y0 ?? -1e9 };
    for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let j = Math.floor(z0 / C); j <= Math.floor(z1 / C); j++) { const k = i + ',' + j; let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(e); } });
  const solid = (x, y, z) => { if (y < hAt(x, z) + 0.8) return true; for (const o of grid.get(Math.floor(x / C) + ',' + Math.floor(z / C)) || []) { if (y > o.top || y < o.y0) continue; let c = false; const p = o.p; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; if (c) return true; } return false; };
  // bridges, their piers, flyovers and station canopies, as 1 m blocks (made the first time a view needs them)
  let vox = null; const vk = (x, y, z) => (Math.floor(x) + 4096) * 67108864 + (Math.floor(z) + 4096) * 4096 + Math.floor(y) + 512;
  function voxels() {
    vox = new Set(); const A = new V3(), B = new V3(), Cc = new V3(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4(); scene.updateMatrixWorld();
    scene.traverse(o => { if (!o.isMesh || !/^(bridge-|rail-pier|station-solid|trench$)/.test(o.name) || /light$/.test(o.name)) return; const g = o.geometry, p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count;
      for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) { M.copy(o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(k, M2); M.multiply(M2); }
        for (let i = 0; i < n; i += 3) { const v = j => ix ? ix.getX(j) : j; A.fromBufferAttribute(p, v(i)).applyMatrix4(M); B.fromBufferAttribute(p, v(i + 1)).applyMatrix4(M); Cc.fromBufferAttribute(p, v(i + 2)).applyMatrix4(M);
          const n1 = Math.min(400, Math.ceil(Math.max(A.distanceTo(B), A.distanceTo(Cc), B.distanceTo(Cc)) / 0.8)) || 1;
          for (let u = 0; u <= n1; u++) for (let w = 0; w <= n1 - u; w++) { const a1 = u / n1, a2 = w / n1, a0 = 1 - a1 - a2; vox.add(vk(A.x * a0 + B.x * a1 + Cc.x * a2, A.y * a0 + B.y * a1 + Cc.y * a2, A.z * a0 + B.z * a1 + Cc.z * a2)); } } } });
  }
  const near = p => { if (!vox) voxels(); for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) for (let y = -1; y <= 1; y++) if (vox.has(vk(p.x + x, p.y + y, p.z + z))) return true; return false; };      // no pier or girder right beside the camera
  const bars = (f, t) => { if (!vox) voxels(); const L = f.distanceTo(t), n = Math.ceil(L / 0.7), e = Math.max(0, L - 2.5) / L; for (let i = 0; i <= n; i++) { const k = i / n * e; if (vox.has(vk(f.x + (t.x - f.x) * k, f.y + (t.y - f.y) * k, f.z + (t.z - f.z) * k))) return true; } return false; };
  V.blocked = (f, t) => !clear(f, t);
  const clear = (f, t) => { if (bars(f, t)) return false; const n = Math.max(2, Math.ceil(f.distanceTo(t) / 3)); for (let i = 0; i <= n * 0.93; i++) { const k = i / n; if (solid(f.x + (t.x - f.x) * k, f.y + (t.y - f.y) * k, f.z + (t.z - f.z) * k)) return false; } return true; };
  // ---- places relative to the line
  const at = (R, d, lat, h, out) => { R.pos(d + 2, a); R.pos(d - 2, b); R.pos(d, out); const tx = a.x - b.x, tz = a.z - b.z, l = Math.hypot(tx, tz) || 1; out.x += tz / l * lat; out.z -= tx / l * lat; out.y += h; return out; };      // lat > 0 = left of travel
  const inTun = (R, d) => !!R.tun[R.idx(R.loop ? mod(d, R.L) : Math.min(Math.max(d, 0), R.L))];
  const D = T => T.ds ?? T.d;
  // ---- other trains: would the camera be inside one (or hit by one within `ahead` metres), or does one hide the train?
  const tp = new V3(), tq = new THREE.Quaternion(), tb = new V3();
  const inTrain = (p, T, m = 0.6, ahead = 0) => sim.trains.some(o => o !== T && o.model.cars.some(c => { if (!c.obj.visible) return false; tp.copy(p).sub(c.obj.position); if (tp.lengthSq() > (c.len / 2 + ahead + 6) ** 2) return false; tp.applyQuaternion(tq.copy(c.obj.quaternion).invert()); return Math.abs(tp.x) < 1.5 + m && tp.y < 4.4 + m && tp.y > -2 && Math.abs(tp.z) < c.len / 2 + ahead + m; }));
  const hidden1 = (f, t, T) => { const n = Math.ceil(f.distanceTo(t) / 1.5); for (let i = 1; i < n; i++) if (inTrain(tb.lerpVectors(f, t, i / n), T, 0)) return true; return false; };
  const sees = (f, t, T) => clear(f, t) && !inTrain(f, T, 0.8, 25) && !hidden1(f, t, T);
  // a value that moves smoothly to where it should be, with a soft start
  const ease = (k, to, dt, w = 2) => { const e = (st.e ||= {})[k] ||= { x: to, v: 0 }, a = e.x - to, b = (e.v + w * a) * dt, x = Math.exp(-w * dt); e.x = to + (a + b) * x; e.v = (e.v - w * b) * x; return e.x; };
  const hid = h => { st.hid = h ? (st.hid || 0) + 1 : 0; if (st.hid > 2) { st.hid = 0; blind = 4; } }; let blind = 0;      // no place outside sees the train: ride at the front for a few seconds
  // the first place in a list that sees the train; a better one is taken only after it has stayed good for a while
  const choose = (list, ok, dt) => { st.ck = (st.ck ?? 0) - dt; if (st.ck <= 0) { st.ck = 0.3; let i = list.findIndex(ok); hid(i < 0); if (i < 0) i = list.length - 1; if (st.ch === undefined || i > st.ch) { st.ch = i; st.up = 0; } else if (i < st.ch) { if ((st.up = (st.up || 0) + 1) > 7 || !ok(list[st.ch])) { st.ch = i; st.up = 0; } } else st.up = 0; } return list[st.ch]; };
  const spot = (T, o, list, l, dt) => { const ok = c => sees(at(T.R, o + c[0], c[1], c[2], q), l, T), c = choose(list, ok, dt); at(T.R, o + ease('a', c[0], dt), ease('l', c[1], dt), ease('h', c[2], dt), pos); pos.y = Math.max(pos.y, hAtTun(T, o, pos)); };
  const hAtTun = (T, d, p) => inTun(T.R, d) ? -1e9 : hAt(p.x, p.z) + 1.3;
  // when a train runs off the edge of the map, the view moves to another train
  const nextRide = T => { const L = sim.trains.filter(o => o !== T && (o.R.loop || (o.d > o.len + 10 && o.d < o.R.L * 0.75))); return L.filter(o => o.R === T.R).sort((a, b) => a.d - b.d)[0] || L.filter(o => !o.R.loop).sort((a, b) => a.d / a.R.L - b.d / b.R.L)[0] || L[0] || null; };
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
  let cab = null, hidden = [], inside = null;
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
  let yaw = 0, yaw0 = 0, pitch = 0, zoom = 1, drag = null;
  const fingers = new Map(); let pinch = 0; const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; };      // two fingers zoom
  canvas.addEventListener('pointerdown', e => { if (V.mode !== 'orbit') { drag = [e.clientX, e.clientY]; canvas.setPointerCapture?.(e.pointerId); fingers.set(e.pointerId, drag); pinch = fingers.size === 2 ? spread() : 0; } });
  canvas.addEventListener('pointermove', e => { if (!drag) return; if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size > 1) { if (pinch && fingers.size === 2) { const d = spread(); zoom = Math.max(0.3, Math.min(1.5, zoom * pinch / d)); pinch = d; } return; } yaw -= (e.clientX - drag[0]) * 0.003 * zoom; pitch = Math.max(-1.2, Math.min(1.2, pitch + (e.clientY - drag[1]) * -0.003 * zoom)); drag = [e.clientX, e.clientY]; });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { fingers.delete(e.pointerId); pinch = 0; drag = fingers.size === 1 ? [...fingers.values()][0] : null; });
  canvas.addEventListener('dblclick', () => { yaw = pitch = 0; zoom = 1; });
  canvas.addEventListener('wheel', e => { if (V.mode !== 'orbit') { zoom = Math.max(0.3, Math.min(1.5, zoom * (e.deltaY > 0 ? 1.1 : 0.91))); e.preventDefault(); } }, { passive: false });
  // ---- one function per view: sets pos, look and returns the field of view
  const keys = new Set(); addEventListener('keydown', e => { if (document.body.classList.contains('menu-open')) return; keys.add(e.key.toLowerCase()); }); addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
  let st = {}, t = 0, curT = null, shown = null;
  const V_cab = (T, car, back) => {
    if (inside !== cab || !cab || cab.parent !== car.obj) { restore(); cab ||= makeCab(); enter(car, cab); cab.position.set(0, 0, (back ? -1 : 1) * (car.len / 2 - (T.kind === 'NGR' ? 2.1 : 1.75))); cab.rotation.y = back ? Math.PI : 0; }
    drawScreen(T); pos.set(0.32, 2.42 + 0.004 * Math.sin(t * 9) * Math.min(1, T.v / 10), 0.05).applyQuaternion(cab.quaternion).add(cab.position); car.obj.localToWorld(pos); Q.copy(car.obj.quaternion).multiply(cab.quaternion).multiply(QY); pitch0 = -0.13; return 58;
  };
  let pitch0 = 0;
  const F = {
    cab: T => V_cab(T, T.model.cars[0], false), guard: T => V_cab(T, T.model.cars[T.model.cars.length - 1], true),
    seat(T) {                  // in a window seat, that seat's passenger is left out
      const ci = 1, car = T.model.cars[ci], S = APP.interiors.saloon(T.model.base, car.role), fl = car.flip ? -1 : 1; restore();
      if (st.seat == null) { let b = 1e9; S.seats.forEach((q, i) => { if (Math.abs(q.x) > 0.8 && !q.prio) { const e = Math.abs(q.z) + (q.f * fl > 0 ? 0 : 3) + (q.x * fl > 0 ? 0 : 1); if (e < b) { b = e; st.seat = i; } } }); }
      const q = S.seats[st.seat]; APP.interiors.ride(T, ci, st.seat); pos.set(q.x * 0.94 * fl, 2.24, (q.z + q.f * 0.12) * fl); car.obj.localToWorld(pos); E.set(0, Math.atan2(Math.sign(q.x) * 0.62 * fl, q.f * 0.78 * fl) + Math.PI, 0); Q.copy(car.obj.quaternion).multiply(new THREE.Quaternion().setFromEuler(E)); pitch0 = -0.04; return 64;
    },
    walk(T, dt) {              // on foot through the train: W A S D or arrows, drag to look round
      const I = APP.interiors, cars = T.model.cars; restore();
      if (st.ci == null) { st.ci = Math.min(1, cars.length - 1); const S = I.saloon(T.model.base, cars[st.ci].role); st.x = 0; st.z = (cars[st.ci].flip ? -1 : 1) * S.D[0]; st.bob = 0; }
      let car = cars[st.ci], S = I.saloon(T.model.base, car.role), fl = car.flip ? -1 : 1; const kx = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0) + (stick?.x || 0), kz = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0) + (stick?.y || 0);
      const free = (x, z) => { const zi = z * fl, ax = Math.abs(x); if (zi > S.end - 0.32 && S.cab) return false; if (Math.abs(zi) > S.L / 2 - 0.5) return ax < 0.26; if (S.D.some(d => Math.abs(d - zi) < 0.82)) return ax < 1.06; return ax < 0.25; };
      if (V.mode === 'walk') { const open = T.state === 'dwell' && T.doorSide && T.door > 0.55; if (open && st.told !== T.si) { st.told = T.si; APP.shell?.toast('The doors are open. Walk out through a door to get off the train.', 6000); }
        if (open && W.doorOpen(T, car, st.x, st.z) && Math.abs(st.x) > 0.8 && (Math.sin(yaw) * kz - Math.cos(yaw) * kx) * Math.sign(st.x) > 0.3) { pos.set(Math.sign(st.x) * 2.25, 1.1, st.z); car.obj.localToWorld(pos); getOff(pos, car); return 68; } }
      const sp = ((keys.has('shift') || stick?.run) ? 2.6 : 1.35) / (Math.hypot(kx, kz) || 1), sy = Math.sin(yaw), cy = Math.cos(yaw); st.vx = (st.vx || 0) + ((sy * kz - cy * kx) * sp - (st.vx || 0)) * Math.min(1, dt * 10); st.vz = (st.vz || 0) + ((cy * kz + sy * kx) * sp - (st.vz || 0)) * Math.min(1, dt * 10);
      const nx = st.x + st.vx * dt, nz = st.z + st.vz * dt; if (free(nx, st.z)) st.x = nx; else if (Math.abs(nx) < Math.abs(st.x)) st.x = nx; if (free(st.x, nz)) st.z = nz; else if (Math.abs(st.vz) > 0.2) { if (free(0, nz)) st.x -= Math.sign(st.x) * Math.min(Math.abs(st.x), dt * 1.2); }      // steered into the aisle
      const half = car.len / 2 + 0.17; if (Math.abs(st.z) > half) { const d = Math.sign(st.z), nb = st.ci - d; if (I.joined(T, st.ci, nb)) { st.z -= d * half; st.ci = nb; car = cars[nb]; st.z -= d * (car.len / 2 + 0.17); } else st.z = d * (half - 0.01); }
      st.bob += Math.hypot(st.vx, st.vz) * dt * 5; I.ride(T, st.ci); pos.set(st.x, 2.64 + Math.sin(st.bob) * 0.012 + 0.003 * Math.sin(t * 9) * Math.min(1, T.v / 10), st.z); car.obj.localToWorld(pos); Q.copy(car.obj.quaternion).multiply(QY); pitch0 = -0.06; return 68;
    },
    front(T) { const o = T.model.cars[0]; pos.set(0, 1.55, o.len / 2 + 0.5); o.obj.localToWorld(pos); Q.copy(o.obj.quaternion).multiply(QY); pitch0 = -0.02; return 62; },
    wheels(T) {
      const o = T.model.cars[1].obj; if (!(st.sw > 0)) { st.sw = 0.5; const pl = s => { q.set(s * 2.3, 0, 0); o.localToWorld(q); return sim.onPlatform(q.x, q.z); }; if (st.s == null || pl(st.s)) st.s = pl(1) && !pl(-1) ? -1 : pl(-1) ? 1 : st.s ?? 1; }
      pos.set(st.s * 2.75, 0.85, -3); o.localToWorld(pos); look.set(st.s * 1.0, 0.5, 5.5); o.localToWorld(look); return 50;
    },
    chase(T, dt) { const d = D(T) - T.len; at(T.R, d + 14, 0, 2.5, look); spot(T, d, [[-26, 0, 8.2], [-26, 0, 13], [-18, 0, 5.2], [-12, 0, 4.2], [-22, 6, 6], [-22, -6, 6], [-28, 0, 21], [-24, 0, 36], [-18, 0, 62]], look, dt); return 48; },
    above(T) { const d = D(T) - T.len / 2; at(T.R, d - 26, 0, 88, pos); at(T.R, d, 0, 0, look); return 52; },
    heli(T, dt) { st.an = (st.an ?? 0.6) + dt * 0.11; st.h ??= 40; const d = D(T) - T.len * 0.3; at(T.R, d, 0, 2, look); pos.set(look.x + Math.cos(st.an) * 78, 0, look.z + Math.sin(st.an) * 78); st.hk = (st.hk ?? 0) - dt; if (st.hk <= 0) { st.hk = 0.25; let h = 34; while (h < 130) { pos.y = look.y + h; if (clear(pos, look)) break; h += 10; } if (h >= (st.ht ?? 0)) { st.ht = h; st.hw = 3; } else if ((st.hw -= 0.25) <= 0) st.ht = Math.max(h, st.ht - 10); } pos.y = look.y + ease('h', st.ht, dt, 1.1); return 42; },      // goes up over a tall building at once, comes down slowly
    side(T, dt) {
      const d = D(T) - T.len * 0.3; at(T.R, d + 5, 0, 1.9, look);
      st.k = (st.k ?? 0) - dt; if (st.k <= 0) { st.k = 0.4; const s0 = st.s, tries = [[st.s || 1, 15, 3.2], [st.s || 1, 10, 4.5], [-(st.s || 1), 15, 3.2], [-(st.s || 1), 10, 4.5], [st.s || 1, 17, 13], [-(st.s || 1), 17, 13], [st.s || 1, 24, 34], [st.s || 1, 20, 80]]; const good = c => sees(at(T.R, d, c[0] * c[1], c[2], q), look, T), i = tries.findIndex(good), b = (hid(i < 0), tries[i < 0 ? 7 : i]); if (!st.to || !good(st.to) || (st.up = b[1] === st.to[1] && b[2] === st.to[2] && b[0] === st.to[0] ? 0 : (st.up || 0) + 1) > 5) { st.to = b; st.up = 0; st.s = b[0]; } else st.s = s0; }
      st.lat = ease('l', st.to[0] * st.to[1], dt, 2); st.h = ease('h', st.to[2] + (Math.abs(st.lat) < 8 ? 6 : 0), dt, 2.4); at(T.R, d, st.lat, st.h, pos); pos.y = Math.max(pos.y, hAt(pos.x, pos.z) + 1.2); return 44;
    },
    lead(T, dt) { st.s ??= 1; const s = st.s; at(T.R, D(T) - 4, 0, 2.2, look); spot(T, D(T), [[24, s * 6.5, 3.4], [24, -s * 6.5, 3.4], [20, 0, 6.5], [16, 0, 4.2], [24, 0, 12], [20, s * 12, 9], [20, -s * 12, 9], [26, 0, 30], [20, 0, 60]], look, dt); return 38; },      // just ahead, looking back at the front of the train
    crane(T, dt) { st.y = Math.min(30, (st.y ?? 3) + dt * 2.6); st.s ??= 1; const s = st.s, y = st.y, o = D(T) - T.len * 0.5; at(T.R, D(T) - 14, 0, 2.4, look); spot(T, o, [[-20, s * 14, y], [-20, -s * 14, y], [-12, s * 9, Math.max(y, 14)], [-12, -s * 9, Math.max(y, 14)], [-10, s * 16, Math.max(y, 34)], [-10, -s * 16, Math.max(y, 34)], [0, s * 8, 60]], look, dt); return 42; },
    platform(T, dt) {
      if (st.d !== undefined && D(T) - T.len > st.d + 70) st = { cut: true };
      if (st.d === undefined && T.state !== 'dwell' && T.R.stopD(T.si) - T.d > 350) return F.side(T, dt);      // ride beside the train until the next station is close
      if (st.d === undefined) { st = {}; const s = T.R.stop(T.si); if (!s) return F.side(T, dt); st.d = T.R.stopD(T.si); st.s = 1; for (const s2 of [1, -1]) { let n = 0; for (const o of [10, 40, 70, 100]) { at(T.R, st.d - o, s2 * 3, 0, q); if (sim.onPlatform(q.x, q.z)) n++; } if (n >= 2) { st.s = s2; break; } } st.cut = true; }
      at(T.R, st.d - 14, st.s * 3.6, 2.95, pos); const dn = Math.min(D(T) - 3, Math.max(st.d - 32, D(T) - T.len)); at(T.R, dn, 0, 2.2, look); if (look.distanceTo(pos) < 6) at(T.R, st.d - 40, 0, 2.2, look); return 46;
    },
    pass(T, dt) {
      if (st.skip > 0) { st.skip -= dt; return F.lead(T, dt); }
      if (st.d === undefined || D(T) - T.len > st.d + 75 || D(T) < st.d - 460) {
        let best = null; for (const ah of [150, 120, 190, 95, 230, 280, 70]) { for (const s of [1, -1]) for (const [l, h] of [[7, 1.9], [10, 2.6], [5, 1.5], [14, 5], [18, 12]]) { const d0 = D(T) + ah; if (!T.R.loop && d0 > T.R.L - 20 || inTun(T.R, d0)) continue; at(T.R, d0, s * l, h, pos); pos.y = Math.max(pos.y, hAt(pos.x, pos.z) + 1.6); if (Math.abs(pos.x) > 1860 || Math.abs(pos.z) > 2090 || solid(pos.x, pos.y, pos.z) || near(pos) || h < 7 && APP.life?.people.onTrack(pos.x, pos.y - 1.5, pos.z, 2.8)) continue; let sc = 0; for (const o of [-110, -80, -52, -30, -14, 12, 30, 55]) if (!inTun(T.R, d0 + o) && clear(pos, at(T.R, d0 + o, 0, 2, q))) sc++; if (h < 4) sc += 0.6; if (!best || sc > best.sc) best = { sc, d: d0, p: pos.clone() }; } if (best && best.sc >= 7.6) break; }
        if (!best || best.sc < 4) { st = { skip: 5, cut: true }; return F.lead(T, 0); } st.d = best.d; st.p = best.p; st.cut = true; st.ax = null;
      }
      const dn = Math.min(D(T) - 2, Math.max(st.d, D(T) - T.len + 4)); at(T.R, dn, 0, 2.1, look); pos.copy(st.p); st.ck = (st.ck ?? 0.4) - dt; if (st.ck <= 0) { st.ck = 0.4; st.no = sees(pos, look, T) ? 0 : (st.no || 0) + 1; if (st.no > 3) { st.no = 0; st.d = undefined; } } const dist = pos.distanceTo(look); return Math.max(9, Math.min(58, 2 * Math.atan(8.5 / dist) * 57.3));
    },
  };
  const SHOTS = [['pass', 16], ['side', 10], ['walk', 9], ['lead', 8], ['heli', 12], ['wheels', 7], ['pass', 16], ['crane', 10], ['front', 8], ['above', 8], ['platform', 14], ['chase', 8], ['cab', 9]];
  let ci = -1, cT = 0, cur = 'pass', fov = FOV0;
  function cine(T, dt) {
    cT -= dt; const tun = inTun(T.R, D(T)) || inTun(T.R, D(T) - T.len * 0.6), ok = n => (tun ? n === 'cab' || n === 'front' || n === 'wheels' || n === 'walk' : true) && (n !== 'platform' || (T.R.stop(T.si) && (T.state === 'dwell' || T.R.stopD(T.si) - T.d < 260)));
    if (cT <= 0 || (tun && !ok(cur))) { for (let k = 0; k < SHOTS.length; k++) { ci = (ci + 1) % SHOTS.length; if (ok(SHOTS[ci][0])) break; } cur = SHOTS[ci][0]; cT = SHOTS[ci][1]; st = { s: ci % 2 ? 1 : -1, cut: true }; if (cur === 'platform') st.s = undefined; if (!INSIDE.has(cur)) restore(); }
    return cur;
  }
  // ---- on foot outside
  const W = buildWalk(APP); V.walker = W; V.cutWas = null; const dirv = new V3();
  const bar2 = document.createElement('div'); bar2.id = 'walkbar'; bar2.hidden = true; document.body.appendChild(bar2);
  const eb = document.createElement('button'); eb.textContent = 'Street or platform [E]'; eb.title = 'On a platform: go to the nearest street. On a street: go to the nearest platform'; bar2.appendChild(eb);
  eb.onclick = () => { eb.blur(); if (V.mode !== 'free') return; const p = W.swap(); st.cut = true; APP.shell?.toast(p === 'street' ? 'You are on the nearest street.' : 'You are on the nearest platform: ' + p.replace(/ station/, '') + '.', 4000); };
  const stick = TOUCH ? buildStick() : null;
  addEventListener('keydown', e => { if (V.mode === 'free' && e.key.toLowerCase() === 'e' && !e.repeat && !document.body.classList.contains('menu-open')) eb.onclick(); });
  function getOff(p, car) { dirv.set(Math.sin(yaw), 0, Math.cos(yaw)).applyQuaternion(car.obj.quaternion); const y0 = Math.atan2(dirv.x, dirv.z), pt = pitch; W.place(p.x, p.y, p.z); set('free', true); yaw = y0; pitch = pt; APP.shell?.toast('You are off the train. Walk anywhere. Walk into any open train door to get back on.', 7000); }
  function getOn(h) {
    const o = h.c.obj; dirv.set(Math.sin(yaw), 0, Math.cos(yaw)).applyQuaternion(o.quaternion.clone().invert()); const y0 = Math.atan2(dirv.x, dirv.z), pt = pitch, zs = APP.interiors.saloon(h.T.model.base, h.c.role).D.map(d => d * (h.c.flip ? -1 : 1)), z = zs.reduce((a, b) => Math.abs(b - h.z) < Math.abs(a - h.z) ? b : a);
    APP.follow = h.T; set('walk', true); curT = h.T; shown = 'walk'; yaw = y0; pitch = pt; st = { ci: h.i, x: Math.sign(h.x) * 0.7, z: z + Math.max(-0.6, Math.min(0.6, h.z - z)), bob: 0, told: h.T.si, cut: true }; APP.shell?.toast('You are on the train to ' + h.T.dest.replace(/^\S+ /, '') + '.', 5000);
  }
  function freeWalk(dt) {
    const kx = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0) + (stick?.x || 0), kz = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0) + (stick?.y || 0);
    const r = W.step(dt, kx, kz, (keys.has('shift') || stick?.run), yaw); if (r?.board) { getOn(r.board); return; }
    cut.uCut.value = W.under ? 1 : 0; tunnel(W.line, W.under, dt); APP.tunnelDark *= 0.7; W.eye(pos); E.set(pitch - 0.03, yaw, 0); camera.position.copy(pos); camera.up.set(0, 1, 0); camera.quaternion.copy(QY).multiply(new THREE.Quaternion().setFromEuler(E));
    const fw = 68 * zoom; fov = fov === fw || st.cut ? fw : fov + (fw - fov) * Math.min(1, dt * 6); st.cut = false; if (Math.abs(camera.fov - fov) > 0.001 || camera.near !== 0.1) { camera.fov = fov; camera.near = 0.1; camera.updateProjectionMatrix(); }
    camera.getWorldDirection(dirv); controls.target.copy(pos).addScaledVector(dirv.setY(0).normalize(), 40); controls.target.y = W.y;
  }
  function update(dtSim, dt) {
    if (V.mode === 'free') { t += dt; freeWalk(dt); return; }
    let T = APP.follow;
    if (!T) { if (V.mode !== 'orbit') set('orbit'); return; }
    if (V.mode === 'orbit') { if (roof) tunnel(null, false, dt); return; }
    const leaving = V.mode === 'cine' || V.mode === 'platform' || V.mode === 'pass' || INSIDE.has(V.mode) || V.mode === 'front' || V.mode === 'lead' ? T.R.L - 40 : T.R.L + T.len * 0.5;
    if (!T.R.loop && D(T) > leaving) { const N = nextRide(T); if (N) { T = APP.follow = N; APP.shell?.toast('That train has left the map. You are now with the train to ' + N.dest.replace(/^\S+ /, '') + '.', 5000); } }
    t += dt; if (T !== curT) { curT = T; st = {}; restore(); }
    let n = V.mode === 'cine' ? cine(T, dt) : V.force || V.mode;
    if (n !== 'cab' && n !== 'front' && n !== 'guard' && n !== 'seat' && n !== 'walk' && n !== 'wheels' && n !== 'above' && !(n === 'platform' && st.d !== undefined) && inTun(T.R, D(T) - (n === 'chase' ? T.len : 0))) { n = 'front'; }      // outside views ride at the front while the train is underground
    else if (n === 'lead' && inTun(T.R, D(T) + 26)) n = 'front';
    if ((blind -= dt) > 0 && (n === 'chase' || n === 'side' || n === 'lead' || n === 'crane')) n = 'front';
    const cs = T.model.cars, need = n === 'guard' ? cs[cs.length - 1] : n === 'seat' || n === 'wheels' ? cs[1] : n === 'walk' ? cs[st.ci ?? 1] || cs[1] : null; if (need && !need.obj.visible) n = 'front'; else if (n === 'chase' && !T.R.loop && D(T) - T.len < 30) n = 'side';      // part of the train is not on the map yet
    V.now = n; if (n !== shown) { if (!INSIDE.has(n)) restore(); const cineNew = V.mode === 'cine' && n === cur && st.cut; shown = n; if (!cineNew) st = {}; st.cut = true; }
    if (st.sw > 0) st.sw -= dt; pitch0 = 0; const f = F[n](T, dt); if (V.mode === 'free') { freeWalk(0); return; } const riding = INSIDE.has(n) || n === 'front';
    tunnel(T, riding || n === 'wheels', dt);
    if (!riding) { camera.position.copy(pos); camera.up.set(0, 1, 0); camera.lookAt(look); Q.copy(camera.quaternion); }
    E.set(pitch + pitch0, yaw, 0); camera.position.copy(pos); camera.quaternion.copy(Q).multiply(new THREE.Quaternion().setFromEuler(E));
    const fw = f * zoom; fov = st.cut ? fw : fov + (fw - fov) * Math.min(1, dt * 3); st.cut = false;
    const near = n === 'seat' || n === 'walk' ? 0.06 : INSIDE.has(n) ? 0.22 : 0.5; if (camera.fov !== fov || camera.near !== near) { camera.fov = fov; camera.near = near; camera.updateProjectionMatrix(); }
    for (const k in mats) mats[k].emissiveIntensity = INSIDE.has(n) ? 0.05 * env.night : 0;
    at(T.R, D(T) - Math.min(30, T.len / 2), 0, 2, controls.target);
    if (riding || n === 'pass' || n === 'platform') { q.copy(controls.target).sub(camera.position); if (q.length() > 120) controls.target.copy(camera.position).addScaledVector(q.normalize(), 60); }      // keeps the sharp shadow area near the camera
  }
  function set(mode, keep) {
    if (!VIEWS.some(v => v[0] === mode)) return; const free = mode === 'free', from = V.mode; W.on = free;
    if (free && !keep) { const T = from === 'orbit' ? null : APP.follow || curT; if (from !== 'free') { const tx = T ? T.model.cars[1].obj.position : controls.target; const k = W.start(tx.x, tx.z); yaw0 = k.tx !== undefined ? Math.atan2(k.tx, k.tz) : Math.atan2(tx.x - k.x, tx.z - k.z); } }
    if (free && V.cutWas === null) V.cutWas = cut.uCut.value; if (!free && V.cutWas !== null) { cut.uCut.value = V.cutWas; V.cutWas = null; } bar2.hidden = !free; if (free) APP.follow = null;
    if (mode !== 'orbit' && !free && !APP.follow) APP.follow = sim.trains.find(x => x.R.loop) || sim.trains[0] || null;
    const was = V.mode, yaw1 = yaw; V.mode = mode; yaw = pitch = 0; zoom = 1; st = {}; shown = null; cT = 0; restore(); controls.enabled = mode === 'orbit'; APP.camLock = mode !== 'orbit';
    if (free && !keep) { yaw = yaw0; APP.shell?.toast(TOUCH ? 'Push the round stick to walk, to its edge to run. Drag anywhere else to look around. The button below goes between the street and the nearest platform.' : 'Walk with W A S D or the arrow keys. Drag to look around. Shift runs. E goes between the street and the nearest platform.', 8000); }
    if (mode === 'orbit' && was === 'free') { camera.fov = FOV0; camera.near = 2; controls.target.set(W.x, W.y + 1, W.z); camera.position.set(W.x - Math.sin(yaw1) * 60, W.y + 42, W.z - Math.cos(yaw1) * 60); camera.updateProjectionMatrix(); controls.update(); }
    else if (mode === 'orbit' && was !== 'orbit') { camera.fov = FOV0; camera.near = 2; camera.up.set(0, 1, 0); const T = APP.follow || curT; if (T) { at(T.R, T.d - Math.min(40, T.len / 2), 0, 2, controls.target); at(T.R, T.d + 40, 70, 48, camera.position); } camera.updateProjectionMatrix(); controls.update(); }
    document.body.classList.toggle('view-on', mode !== 'orbit'); document.body.classList.toggle('view-cine', mode === 'cine'); document.body.classList.toggle('on-foot', mode === 'walk' || free); sync(); if (mode === 'walk' && !keep) APP.shell?.toast((TOUCH ? 'Push the round stick to walk. Drag anywhere else to look around.' : 'Walk with W A S D or the arrow keys. Drag to look around. Shift walks faster.') + ' When the doors open at a station you can get off.', 7000);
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

// A thumb stick for walking on a touch screen. Push it to the edge to run.
function buildStick() {
  const s = { x: 0, y: 0, run: false, el: document.createElement('div') }, k = document.createElement('i'); s.el.id = 'stick'; s.el.append(k); document.body.append(s.el);
  const move = e => { const r = s.el.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const d = Math.hypot(x, y); s.run = d > 0.92; if (d > 1) { x /= d; y /= d; } k.style.transform = `translate(${x * R * 0.7}px, ${y * R * 0.7}px)`; const on = d > 0.18; s.x = on ? x : 0; s.y = on ? -y : 0; s.el.classList.toggle('run', s.run); };
  const end = () => { s.x = s.y = 0; s.run = false; k.style.transform = ''; s.el.classList.remove('run'); };
  s.el.addEventListener('pointerdown', e => { e.preventDefault(); s.el.setPointerCapture(e.pointerId); move(e); }); s.el.addEventListener('pointermove', e => { if (s.el.hasPointerCapture(e.pointerId)) move(e); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) s.el.addEventListener(n, end); return s;
}
