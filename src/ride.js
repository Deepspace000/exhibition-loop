// Sitting in the cars, vans, trucks, buses and motorbikes that drive through the city. The vehicle keeps driving by itself; you look around.
// The ride on a hire scooter (hire.js) uses the same camera lock, bar of buttons and mouse.
import * as THREE from 'three';
import { makeInside, seatOf, drop } from './dash.js';
import { cut } from './extras.js';
import { TOUCH } from './device.js';
import { seatCams, CAR, AIR } from './seatcams.js';
import { makeCockpit, makeWindow } from './cockpit.js';
import { body as planeBody } from './fleet.js';
import { landAt, region } from './region.js';
import { more } from './nearby.js';
import { buildHand } from './selfdrive.js';

const DRIVE = /^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|busway)(_link)?$/;
// the streets within r metres of a place
export function roadFinder(S) {
  const C = 200, grid = new Map(); for (const q of S.roads) if (DRIVE.test(q.k)) { const seen = new Set(), o = { p: q.p, w: q.w, k: q.k, low: q.layer < 0 || !!q.tn, big: /^(motorway|trunk|primary)/.test(q.k) }; for (const e of q.p) { const k = Math.floor(e[0] / C) * 10007 + Math.floor(e[1] / C); if (!seen.has(k)) { seen.add(k); (grid.get(k) || grid.set(k, []).get(k)).push(o); } } }
  return (x, z, r) => { const out = new Set(); for (let i = Math.floor((x - r) / C); i <= Math.floor((x + r) / C); i++) for (let j = Math.floor((z - r) / C); j <= Math.floor((z + r) / C); j++) for (const o of grid.get(i * 10007 + j) || []) out.add(o); return [...out, ...more.roads(x, z, r)]; };
}
const turnTo = (a, b) => { const d = (b - a) % (Math.PI * 2); return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d; };

export function buildRide(APP) {
  const { scene, camera, controls, env, hooks, world } = APP, canvas = APP.renderer.domElement, traffic = APP.life.traffic, near = APP.roadsNear = roadFinder(world.S), FOV0 = camera.fov;
  const X = APP.ride = { now: null, yaw: 0, pitch: 0, zoom: 1, placeName: () => 'Brisbane' }, QY = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI), E = new THREE.Euler(0, 0, 0, 'YXZ'), Q = new THREE.Quaternion(), v = new THREE.Vector3(); let cutWas = null;
  // ---- the bar of buttons
  const bar = document.createElement('div'); bar.id = 'ridebar'; bar.hidden = true; document.body.appendChild(bar);
  // On Moreton Island the options stand in a box of their own at the bottom, above the Camera box: it can be moved, resized and minimised like the other boxes.
  const ibar = document.createElement('div'); ibar.id = 'islebar'; ibar.hidden = true; document.body.appendChild(ibar); let boxed = false, iwin = null;
  X.buttons = (L, box) => { boxed = !!box; if (boxed && !iwin && APP.windows) iwin = APP.windows.add(ibar, { title: 'Vehicle', body: 'ib-body', minW: 200, minH: 60, shrink: true });
    const bar0 = bar; bar0.innerHTML = ''; (ibar.querySelector('.win-body') || ibar).innerHTML = ''; if (X.now) { bar0.hidden = boxed; ibar.hidden = !boxed; } { const bar = boxed ? ibar.querySelector('.win-body') || ibar : bar0; for (const [t, f, title] of L) { if (!f) { const s = document.createElement('span'); s.textContent = t; bar.appendChild(s); continue; } const b = document.createElement('button'); b.textContent = TOUCH ? t.replace(/ \[[^\]]+\]$/, '') : t; if (title) b.title = title; b.onclick = () => { b.blur(); f(); }; bar.appendChild(b); } } };
  // ---- the camera views: 'seat' is the eye inside, the others look at the vehicle from outside
  X.fov0 = FOV0; const cams = X.cams = seatCams(APP, X); X.mode = null; X.onview = [];
  X.setView = id => { const o = X.now; if (!o?.views || !o.views.some(v => v[0] === id)) return; X.mode = id; X.yaw = X.pitch = 0; X.zoom = 1; cams.fresh(); const free = id === 'orbit'; APP.camLock = !free; controls.enabled = free; for (const f of X.onview) f(); };
  X.nextView = () => { const L = X.now?.views; if (L) X.setView(L[(L.findIndex(v => v[0] === X.mode) + 1) % L.length][0]); };
  // ---- the mouse: drag looks around, the wheel zooms, a double click looks straight ahead again
  let drag = null; canvas.addEventListener('pointerdown', e => { if (X.now) { drag = [e.clientX, e.clientY]; canvas.setPointerCapture?.(e.pointerId); } });
  canvas.addEventListener('pointermove', e => { if (!drag || !X.now) return; X.yaw -= (e.clientX - drag[0]) * 0.003 * X.zoom; X.pitch = Math.max(-1.2, Math.min(1.1, X.pitch - (e.clientY - drag[1]) * 0.003 * X.zoom)); drag = [e.clientX, e.clientY]; });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { drag = null; }); canvas.addEventListener('dblclick', () => { X.yaw = X.pitch = 0; X.zoom = 1; });
  canvas.addEventListener('wheel', e => { if (X.now) { X.zoom = Math.max(0.35, Math.min(1.4, X.zoom * (e.deltaY > 0 ? 1.1 : 0.91))); e.preventDefault(); } }, { passive: false });
  // ---- taking and giving back the camera. o = { tick(dt, dtSim), end() }
  X.take = o => {
    X.stop(true); APP.views?.set('orbit'); APP.follow = null; if (APP.planes) APP.planes.chase = null; X.now = o; X.yaw = X.pitch = 0; X.zoom = 1; APP.camLock = true; controls.enabled = false; cutWas = cut.uCut.value; cut.uCut.value = 0; bar.hidden = boxed; ibar.hidden = !boxed; document.body.classList.add('view-on', 'riding'); document.body.classList.toggle('seated', !!o.views); X.mode = o.views ? 'seat' : null; cams.fresh(); for (const f of X.onview) f();
  };
  X.stop = quiet => {
    const o = X.now; if (!o) return; X.now = null; X.mode = null; bar.hidden = true; ibar.hidden = true; document.body.classList.remove('view-on', 'riding', 'seated'); for (const f of X.onview) f(); if (cutWas !== null) { cut.uCut.value = cutWas; cutWas = null; } o.end?.(); camera.near = 2; camera.fov = FOV0; camera.up.set(0, 1, 0); camera.updateProjectionMatrix();
    if (APP.views?.mode === 'orbit') { APP.camLock = false; controls.enabled = true; if (!quiet && o.at) { const [x, y, z, a] = o.at(); controls.target.set(x, y + 1, z); camera.position.set(x - Math.sin(a) * 55, y + 38, z - Math.cos(a) * 55); controls.update(); } }
  };
  // puts the eye at a place inside something that stands at g
  // big: in a plane the ground is kilometres away, and with a near limit of a few centimetres the far ground flickers. So the flight deck is drawn
  // `big` times its size, measured from the eye: it looks exactly the same, but the near limit can lie `big` times further out. It is drawn
  // into the front slice of the depth range, so that it always stands in front of everything outside.
  X.look = (g, eye, pitch, fov, dt, nearD = 0.06, big = 1) => {
    g.scale.setScalar(1); g.updateMatrixWorld(); v.set(...eye); g.localToWorld(v);
    if (big > 1) { g.position.sub(v).multiplyScalar(big).add(v); g.scale.setScalar(big); g.updateMatrixWorld(); nearD *= big; if (!g.userData.front) { g.userData.front = true; g.traverse(o => { if (!o.isMesh) return; o.onBeforeRender = r => r.getContext().depthRange(0, 0.02); o.onAfterRender = r => r.getContext().depthRange(0, 1); }); } } E.set(X.pitch + pitch, X.yaw, 0); Q.copy(g.quaternion).multiply(QY).multiply(new THREE.Quaternion().setFromEuler(E)); camera.position.copy(v); camera.quaternion.copy(Q); camera.up.set(0, 1, 0); const f = fov * X.zoom; if (Math.abs(camera.fov - f) > 0.01 || camera.near !== nearD) { camera.fov = f; camera.near = nearD; camera.updateProjectionMatrix(); }
    camera.getWorldDirection(v); controls.target.copy(camera.position).addScaledVector(v.setY(0).normalize(), 40);
  };
  hooks.tick.push((dtSim, dt) => { const o = X.now; if (!o) return; if (APP.follow || APP.planes?.chase || !APP.camLock && X.mode !== 'orbit' || APP.views && APP.views.mode !== 'orbit') { X.stop(); return; } o.tick(dt, dtSim); });

  // ---- in a vehicle
  const hand = X.hand = buildHand(APP, X);
  X.sit = (id, to) => {
    const q = seatOf(id); if (!q) return false; const old = X.now?.v, c = X.now?.v || controls.target, c0 = { x: c.x, z: c.z }; if (old) X.stop(true); const w = traffic.seat(id, to || c0, to ? null : old, !!to && !hand.car), keep = X.keep; X.keep = null; if (!w) { APP.shell?.toast('There is no ' + q[1].toLowerCase() + ' on the roads right now.', 4000); return false; }
    const bus = id.startsWith('bus:'), B = bus ? (id === 'bus:metro' ? [9.5, 2.55, 3.3] : id === 'bus:bendy' ? [10.3, 2.5, 3.12] : [12.5, 2.5, 3.12]) : [w.md.len, w.md.w, w.md.h], col = new THREE.Color(w.cr ?? 1, w.cg ?? 1, w.cb ?? 1); if (id === 'police' || id === 'ambulance') col.set(0xf4f4f2); if (id === 'fire_engine') col.set(0xb3201c);
    const g = makeInside({ kind: q[2], L: B[0], W: B[1], H: B[2], colour: col }), U = g.userData, s = { yaw: null, st: 0, dt: 0, say: 0 }; g.rotation.order = 'YXZ';
    const body = { len: bus ? B[0] : w.md.len, w: B[1], h: B[2] };
    X.take({ v: w, id, kind: 'car', name: q[1], views: CAR, at: () => [w.x, w.pose?.y ?? 0, w.z, Math.atan2(w.tx, w.tz)], end() { hand.close(); traffic.unseat(); drop(g); }, tick(dt, dtSim) {
      const D = w.man && hand.now; if (D) D.step(dt); const P = w.pose; if (!P) return; const yaw = Math.atan2(P.fx, P.fz), pit = -Math.asin(Math.max(-0.3, Math.min(0.3, P.fy))), k = r => 1 - Math.exp(-r * Math.max(dt, dtSim)); if (s.yaw === null || Math.hypot(P.x - g.position.x, P.z - g.position.z) > 25) { s.yaw = yaw; s.pit = pit; s.ro = P.ro; g.position.set(P.x, P.y, P.z); }
      const was = s.yaw; if (D) { s.yaw = yaw; s.pit = pit; s.ro = P.ro; g.position.set(P.x, P.y, P.z); } s.yaw += turnTo(s.yaw, yaw) * k(3.2); s.pit += (pit - s.pit) * k(4); s.ro += (P.ro - s.ro) * k(4); g.position.x += (P.x - g.position.x) * k(8); g.position.z += (P.z - g.position.z) * k(8); g.position.y += (P.y - g.position.y) * k(7); g.rotation.set(s.pit, s.yaw, s.ro);
      const rate = dtSim > 0 ? turnTo(was, s.yaw) / dtSim : 0, want = D ? D.steer * 5 : Math.max(-5, Math.min(5, rate / Math.max(2, w.s) * 2.7 * 15)); s.st += (want - s.st) * Math.min(1, dt * 6); if (U.wheel) U.wheel.rotation.z = -s.st; if (U.bars) U.bars.rotation.y = s.st * 0.08;
      if ((s.dt -= dt) <= 0) { s.dt = 0.2; if ((s.say -= 0.2) <= 0) { s.say = 1; s.roads = near(w.x, w.z, 330).filter(r => !r.low); s.place = X.placeName(w.x, w.z); } const m = Math.floor(env.minutes); U.draw({ kmh: Math.round(w.s * 3.6), rpm: D?.rpm, gear: D?.gear, clock: `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, '0')}`, temp: APP.weather?.details ? Math.round(APP.weather.details.temp) + '°' : '', x: w.x, z: w.z, yaw: s.yaw, roads: s.roads, place: s.place }); }
      const b = 0.0025 * Math.min(1, w.s / 9); g.position.y += Math.sin(performance.now() * 0.021) * b; const n = cams.pick(X.mode, dt), seat = n === 'seat'; g.visible = seat; traffic.outside(!seat); if (seat) X.look(g, U.eye, U.pitch, U.fov, dt); else cams.show(n, Object.assign(body, { x: g.position.x, y: g.position.y, z: g.position.z, yaw: s.yaw, pit: -s.pit, ro: -s.ro, v: w.s }), dt);
    } }); if (keep && keep !== 'seat') X.setView(keep);
    scene.add(g); const B2 = () => { const D = hand.now; X.buttons([[q[1]], ...(D ? [...(U.ev ? [] : [[D.man ? 'Manual gears [M]' : 'Automatic gears [M]', () => D.mode(), 'Change between automatic and manual gears']]), ...(D.man ? [['Gear up [E]', () => D.shift(1)], ['Gear down [Q]', () => D.shift(-1)]] : []), ['Let it drive itself', () => { hand.car = false; X.keep = X.mode; X.sit(id, { x: w.x, z: w.z }); }, 'The vehicle goes on by itself']] : [['Drive it yourself', () => { hand.car = true; start(); }, 'You steer, accelerate, brake and change gears']]), ['Another one', () => { X.keep = X.mode; X.sit(id); }, 'Change to another vehicle of the same kind'], ['Get out', () => X.stop()]]); };
    const start = at => { hand.drive(w, q[2], body, at); B2(); }; U.ev = /^(ev|metro)$/.test(q[2]); X.onhand = B2; if (hand.car) { const t = to || c0; start(hand.street(t.x, t.z)); X.told = true; } else B2(); if (!X.told) { X.told = true; APP.shell?.toast('The vehicle drives by itself. Press Drive it yourself to take the wheel. Drag to look around. The wheel zooms. The camera buttons are at the bottom.', 7000); } return true;
  };

  // ---- in a plane: a real flight from the timetable, or a flight around the region that goes to any place
  const decks = new Map(), PL = () => APP.planes, KM = 1000; let win = null;
  X.fly = (type, to, real) => {
    const pl = PL(); if (!pl) return false; const keep = X.keep; X.keep = null; const o0 = X.now?.plane ? X.now : null; let f = null, s = null;
    if (real) { f = pl.find(type, env.minutes, env.day ?? 3, o0?.type === type ? o0.f?.m : null); if (!f.p) { APP.shell?.toast(f.next != null ? `The next ${pl.name(type)} is in ${Math.max(1, Math.round(f.next / 60))} minutes.` : `No more ${pl.name(type)} flights today.`, 5000); return false; } }
    const c = to || (o0 ? { x: o0.s.x, z: o0.s.z, name: X.placeName(o0.s.x, o0.s.z) } : { x: controls.target.x, z: controls.target.z, name: X.placeName(controls.target.x, controls.target.z) }); X.stop(true);
    const B = planeBody(type), E2 = new THREE.Euler(0, 0, 0, 'YXZ'); let g = decks.get(type); if (!g) { decks.set(type, g = makeCockpit(type, type === 'A388' ? 4 : 2)); g.rotation.order = 'YXZ'; } const U = g.userData; win ||= makeWindow(); win.rotation.order = 'YXZ';
    const cruise = type === 'DH8D' ? 88 : 108, RR = cruise * cruise / (9.8 * 0.36);
    if (!real) { const a = Math.atan2(controls.target.x - camera.position.x, controls.target.z - camera.position.z) || 0, col = COLOUR[type] ?? 0, x = c.x - Math.sin(a) * 5 * KM, z = c.z - Math.cos(a) * 5 * KM; s = { tour: true, p: { type, col, k: 1 }, m: null, x, z, y: 0, Y: 600, h: a, v: cruise, pitch: 0.04, bank: 0, gear: 0, flap: 0, spoiler: 0, on: true, door: 0 }; const rw = hand.plane === 'runway' && !to && hand.runway(); if (rw) { s.x = rw.x; s.z = rw.z; s.h = rw.h; s.v = 0; s.pitch = 0; s.gear = 1; s.flap = 1; } s.alt = s.y = Math.max(0, landAt(x, z)) + 560; if (rw) { s.y = landAt(s.x, s.z); s.Y = 0; } s.vs = 0; pl.tour = s; }
    const now = { plane: true, kind: 'plane', id: type, type, name: pl.name(type), views: AIR, f, s, to: real ? null : c, at: () => [s.x, s.y, s.z, s.h], end() { hand.close(); pl.tour = null; g.removeFromParent(); win.removeFromParent(); },
      // the plane is moved before its body is drawn (main.js calls this ahead of the planes), so the body and the camera are at the same place in every frame: no shudder
      move(dt, dtSim) { if (real || now.moved) return; now.moved = true; if (now.hand) { now.hand.step(dt); now.power = 0.2 + now.hand.power * 0.8; return; } const D = Math.min(dtSim, 3), k = Math.max(1, Math.ceil(D / 0.1)), e = D / k; for (let i = 0; i < k; i++) {      // the autopilot: straight to the place, then round and round it
        const dx = now.to.x - s.x, dz = now.to.z - s.z, d = Math.hypot(dx, dz), to = Math.atan2(dx, dz); let want = to; if (d < RR * 1.5) want = to - (Math.PI / 2 + THREE.MathUtils.clamp((RR - d) / RR, -1, 1) * 1.1); const er = turnTo(s.h, want), wb = THREE.MathUtils.clamp(er * 1.3, -0.38, 0.38); s.roll = THREE.MathUtils.clamp((wb - s.bank) * 0.6, -0.12, 0.12); s.bank += s.roll * e; s.h += 9.8 * Math.tan(s.bank) / s.v * e; s.x += Math.sin(s.h) * s.v * e; s.z += Math.cos(s.h) * s.v * e; }
        if ((now.hk = (now.hk ?? 0) - dt) <= 0) { now.hk = 0.3; let h = 0; for (const a of [0, 600, 1300, 2200, 3200]) h = Math.max(h, landAt(s.x + Math.sin(s.h) * a, s.z + Math.cos(s.h) * a)); s.alt = h + 560; }
        const vs = THREE.MathUtils.clamp((s.alt - s.y) * 0.12, -9, 14); s.vs += (vs - s.vs) * Math.min(1, D * 0.6); s.y += s.vs * D; s.Y = s.y - landAt(s.x, s.z); s.pitch = 0.035 + s.vs / s.v * 0.9; now.power = 0.55 + s.vs * 0.02; },
      tick(dt, dtSim) {
      if (real) { const [, u] = pl.when(env.minutes, env.day ?? 3), n = pl.state(f.p, u); if (!n || n.park && u > f.m.t1 + 20 || n.Y > 2900 && f.m.w === 'd') { APP.shell?.toast('This flight is over. The next one starts now.', 4000); X.keep = X.mode; if (!X.fly(type, null, true)) X.fly(type, { x: 8300, z: -8300, name: 'Brisbane Airport' }); return; } n.vs = s ? (s.Y !== undefined && dtSim > 0 ? s.vs + ((n.Y - s.Y) / dtSim - s.vs) * Math.min(1, dt * 2) : s.vs) : 0; n.hold = s?.hold ?? 0; s = now.s = n; now.power = pl.power(s, u); }
      else { now.move(dt, dtSim); now.moved = false; }
      const k = s.p.k, n = cams.pick(X.mode, dt), G = n === 'seat' ? g : n === 'cabin' ? win : null; for (const o of [g, win]) if (o !== G) o.removeFromParent(); else if (o.parent !== scene) scene.add(o);
      if (G) {
        E2.set(-s.pitch, s.h, -s.bank); const inn = n === 'seat' ? v.set(0, B.C + B.V * (B.jumbo ? 0.12 : 0.5), B.nose - B.R * (type === 'DH8D' ? 1.45 : 1.3)) : v.set(B.R - 0.16, B.C + (type === 'DH8D' ? 0.4 : 0.45), B.nose * 0.12 - B.L * 0.13); inn.multiplyScalar(k).applyEuler(E2); G.position.set(s.x, s.y, s.z).add(inn); G.rotation.copy(E2);
        if (n === 'seat') { if ((now.t = (now.t ?? 0) - dt) <= 0) { now.t = 0.15; const m = Math.floor(env.minutes); if ((now.pt = (now.pt ?? 0) - 1) <= 0) { now.pt = 8; now.place = X.placeName(s.x, s.z); } U.draw({ v: s.v, alt: s.Y < 2 ? 0 : s.y, yaw: s.h, pitch: s.pitch, bank: s.bank, roll: s.roll ?? s.bank * 0.3, pull: s.pitch, vs: s.vs || 0, power: now.power ?? 0.4, flap: s.flap, gear: s.gear, x: s.x, z: s.z, to: now.to, place: now.place, real: f ? (f.m.w === 'a' ? 'LANDING RWY ' : 'TAKE-OFF RWY ') + (f.m.rw || '') : '', temp: APP.weather?.details ? Math.round(APP.weather.details.temp - s.y * 0.0065) + '°' : '', clock: `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, '0')}`, lines: region.data?.lines }); }
          X.look(g, [U.eye[0], 0, -0.05], -0.17, 78, dt, 0.08, 16); }
        else { if (!now.side) { now.side = true; X.yaw = 0; } X.yaw = THREE.MathUtils.clamp(X.yaw, -1.2, 1.2); const y0 = X.yaw; X.yaw = y0 + Math.PI / 2 + 0.12; X.look(win, [-0.42, 0.06, -0.06], -0.08, 66, dt, 0.05, 20); X.yaw = y0; }
      } else cams.show(n, { x: s.x, y: s.y, z: s.z, yaw: s.h, pit: s.pitch, ro: s.bank, len: B.L, w: B.span * 0.16, h: B.C + B.V, v: s.v, air: true, nose: B.nose, eye: B.C + B.V * 0.3 }, dt);
    } };
    now.s = s || (s = pl.state(f.p, pl.when(env.minutes, env.day ?? 3)[1])); now.s.vs ??= 0; X.take(now); if (keep && keep !== 'seat') X.setView(keep);
    const B2 = () => X.buttons([[pl.name(type)], ...(real ? [] : now.hand ? [['Start on the runway', () => { hand.plane = 'runway'; X.keep = X.mode; X.fly(type, null); }, 'Take off from Brisbane Airport'], ['Autopilot', () => { now.hand = null; hand.plane = false; hand.close(); s.gear = s.flap = s.spoiler = 0; s.v = cruise; s.alt = Math.max(s.y, landAt(s.x, s.z) + 300); now.to = { x: s.x + Math.sin(s.h) * 3000, z: s.z + Math.cos(s.h) * 3000, name: X.placeName(s.x, s.z) }; B2(); }, 'The plane flies by itself']] : [['Fly it yourself', () => { hand.plane = 'air'; take(); }, 'You steer, with engines, flaps, wheels and brakes']]), [real ? 'Next landing or take-off' : 'Real landing or take-off', () => { X.keep = X.mode; const p = X.now?.to; if (!X.fly(type, null, true) && !X.now) X.fly(type, p); }, 'Sit in a real flight from the airport timetable'], ['Fly around here', () => { X.keep = X.mode; X.fly(type, null); }, 'A flight that goes round this place'], ['Get out', () => X.stop()]]); const take = () => { now.hand = hand.pilot(s, type); B2(); }; if (hand.plane && !real) take(); else B2();
    const what = real ? `${f.m.w === 'a' ? 'Landing on' : 'Taking off from'} runway ${f.m.rw || ''}.` : `Flying to ${c.name}. GO TO takes the plane to another place.`; if (!now.hand) APP.shell?.toast(what + (X.told2 ? '' : ' The plane flies by itself. Drag to look around.'), 6000); X.told2 = true; return true;
  };
  return X;
}
const COLOUR = { B738: 1, A320: 2, A21N: 2, E190: 0, DH8D: 0, A333: 0, B789: 2, A359: 4, B77W: 18, A388: 5 };
