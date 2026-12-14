// Sitting in the cars, vans, trucks, buses and motorbikes that drive through the city. The vehicle keeps driving by itself; you look around.
// The ride on a hire scooter (hire.js) uses the same camera lock, bar of buttons and mouse.
import * as THREE from 'three';
import { makeInside, seatOf, drop } from './dash.js';
import { cut } from './extras.js';
import { TOUCH } from './device.js';

const DRIVE = /^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|busway)(_link)?$/;
// the streets within r metres of a place
export function roadFinder(S) {
  const C = 200, grid = new Map(); for (const q of S.roads) if (DRIVE.test(q.k)) { const seen = new Set(), o = { p: q.p, w: q.w, k: q.k, low: q.layer < 0 || !!q.tn, big: /^(motorway|trunk|primary)/.test(q.k) }; for (const e of q.p) { const k = Math.floor(e[0] / C) * 10007 + Math.floor(e[1] / C); if (!seen.has(k)) { seen.add(k); (grid.get(k) || grid.set(k, []).get(k)).push(o); } } }
  return (x, z, r) => { const out = new Set(); for (let i = Math.floor((x - r) / C); i <= Math.floor((x + r) / C); i++) for (let j = Math.floor((z - r) / C); j <= Math.floor((z + r) / C); j++) for (const o of grid.get(i * 10007 + j) || []) out.add(o); return [...out]; };
}
const turnTo = (a, b) => { const d = (b - a) % (Math.PI * 2); return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d; };

export function buildRide(APP) {
  const { scene, camera, controls, env, hooks, world } = APP, canvas = APP.renderer.domElement, traffic = APP.life.traffic, near = APP.roadsNear = roadFinder(world.S), FOV0 = camera.fov;
  const X = APP.ride = { now: null, yaw: 0, pitch: 0, zoom: 1, placeName: () => 'Brisbane' }, QY = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI), E = new THREE.Euler(0, 0, 0, 'YXZ'), Q = new THREE.Quaternion(), v = new THREE.Vector3(); let cutWas = null;
  // ---- the bar of buttons
  const bar = document.createElement('div'); bar.id = 'ridebar'; bar.hidden = true; document.body.appendChild(bar);
  X.buttons = L => { bar.innerHTML = ''; for (const [t, f, title] of L) { if (!f) { const s = document.createElement('span'); s.textContent = t; bar.appendChild(s); continue; } const b = document.createElement('button'); b.textContent = TOUCH ? t.replace(/ \[[^\]]+\]$/, '') : t; if (title) b.title = title; b.onclick = () => { b.blur(); f(); }; bar.appendChild(b); } };
  // ---- the mouse: drag looks around, the wheel zooms, a double click looks straight ahead again
  let drag = null; canvas.addEventListener('pointerdown', e => { if (X.now) { drag = [e.clientX, e.clientY]; canvas.setPointerCapture?.(e.pointerId); } });
  canvas.addEventListener('pointermove', e => { if (!drag || !X.now) return; X.yaw -= (e.clientX - drag[0]) * 0.003 * X.zoom; X.pitch = Math.max(-1.2, Math.min(1.1, X.pitch - (e.clientY - drag[1]) * 0.003 * X.zoom)); drag = [e.clientX, e.clientY]; });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { drag = null; }); canvas.addEventListener('dblclick', () => { X.yaw = X.pitch = 0; X.zoom = 1; });
  canvas.addEventListener('wheel', e => { if (X.now) { X.zoom = Math.max(0.35, Math.min(1.4, X.zoom * (e.deltaY > 0 ? 1.1 : 0.91))); e.preventDefault(); } }, { passive: false });
  // ---- taking and giving back the camera. o = { tick(dt, dtSim), end() }
  X.take = o => {
    X.stop(true); APP.views?.set('orbit'); APP.follow = null; if (APP.planes) APP.planes.chase = null; X.now = o; X.yaw = X.pitch = 0; X.zoom = 1; APP.camLock = true; controls.enabled = false; cutWas = cut.uCut.value; cut.uCut.value = 0; bar.hidden = false; document.body.classList.add('view-on', 'riding');
  };
  X.stop = quiet => {
    const o = X.now; if (!o) return; X.now = null; bar.hidden = true; document.body.classList.remove('view-on', 'riding'); if (cutWas !== null) { cut.uCut.value = cutWas; cutWas = null; } o.end?.(); camera.near = 2; camera.fov = FOV0; camera.up.set(0, 1, 0); camera.updateProjectionMatrix();
    if (APP.views?.mode === 'orbit') { APP.camLock = false; controls.enabled = true; if (!quiet && o.at) { const [x, y, z, a] = o.at(); controls.target.set(x, y + 1, z); camera.position.set(x - Math.sin(a) * 55, y + 38, z - Math.cos(a) * 55); controls.update(); } }
  };
  // puts the eye at a place inside something that stands at g
  X.look = (g, eye, pitch, fov, dt, nearD = 0.06) => {
    g.updateMatrixWorld(); v.set(...eye); g.localToWorld(v); E.set(X.pitch + pitch, X.yaw, 0); Q.copy(g.quaternion).multiply(QY).multiply(new THREE.Quaternion().setFromEuler(E)); camera.position.copy(v); camera.quaternion.copy(Q); camera.up.set(0, 1, 0); const f = fov * X.zoom; if (Math.abs(camera.fov - f) > 0.01 || camera.near !== nearD) { camera.fov = f; camera.near = nearD; camera.updateProjectionMatrix(); }
    camera.getWorldDirection(v); controls.target.copy(camera.position).addScaledVector(v.setY(0).normalize(), 40);
  };
  hooks.tick.push((dtSim, dt) => { const o = X.now; if (!o) return; if (APP.follow || APP.planes?.chase || !APP.camLock || APP.views && APP.views.mode !== 'orbit') { X.stop(); return; } o.tick(dt, dtSim); });

  // ---- in a vehicle
  X.sit = id => {
    const q = seatOf(id); if (!q) return false; const old = X.now?.v, c = X.now?.v || controls.target, c0 = { x: c.x, z: c.z }; if (old) X.stop(true); const w = traffic.seat(id, c0, old); if (!w) { APP.shell?.toast('There is no ' + q[1].toLowerCase() + ' on the roads right now.', 4000); return false; }
    const bus = id.startsWith('bus:'), B = bus ? (id === 'bus:metro' ? [9.5, 2.55, 3.3] : id === 'bus:bendy' ? [10.3, 2.5, 3.12] : [12.5, 2.5, 3.12]) : [w.md.len, w.md.w, w.md.h], col = new THREE.Color(w.cr ?? 1, w.cg ?? 1, w.cb ?? 1); if (id === 'police' || id === 'ambulance') col.set(0xf4f4f2); if (id === 'fire_engine') col.set(0xb3201c);
    const g = makeInside({ kind: q[2], L: B[0], W: B[1], H: B[2], colour: col }), U = g.userData, s = { yaw: null, st: 0, dt: 0, say: 0 }; g.rotation.order = 'YXZ';
    X.take({ v: w, at: () => [w.x, w.pose?.y ?? 0, w.z, Math.atan2(w.tx, w.tz)], end() { traffic.unseat(); drop(g); }, tick(dt, dtSim) {
      const P = w.pose; if (!P) return; const yaw = Math.atan2(P.fx, P.fz), pit = -Math.asin(Math.max(-0.3, Math.min(0.3, P.fy))), k = r => 1 - Math.exp(-r * Math.max(dt, dtSim)); if (s.yaw === null || Math.hypot(P.x - g.position.x, P.z - g.position.z) > 25) { s.yaw = yaw; s.pit = pit; s.ro = P.ro; g.position.set(P.x, P.y, P.z); }
      const was = s.yaw; s.yaw += turnTo(s.yaw, yaw) * k(3.2); s.pit += (pit - s.pit) * k(4); s.ro += (P.ro - s.ro) * k(4); g.position.x += (P.x - g.position.x) * k(8); g.position.z += (P.z - g.position.z) * k(8); g.position.y += (P.y - g.position.y) * k(7); g.rotation.set(s.pit, s.yaw, s.ro);
      const rate = dtSim > 0 ? turnTo(was, s.yaw) / dtSim : 0, want = Math.max(-5, Math.min(5, rate / Math.max(2, w.s) * 2.7 * 15)); s.st += (want - s.st) * Math.min(1, dt * 6); if (U.wheel) U.wheel.rotation.z = -s.st; if (U.bars) U.bars.rotation.y = s.st * 0.08;
      if ((s.dt -= dt) <= 0) { s.dt = 0.2; if ((s.say -= 0.2) <= 0) { s.say = 1; s.roads = near(w.x, w.z, 330).filter(r => !r.low); s.place = X.placeName(w.x, w.z); } const m = Math.floor(env.minutes); U.draw({ kmh: Math.round(w.s * 3.6), clock: `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, '0')}`, temp: APP.weather?.details ? Math.round(APP.weather.details.temp) + '°' : '', x: w.x, z: w.z, yaw: s.yaw, roads: s.roads, place: s.place }); }
      const b = 0.0025 * Math.min(1, w.s / 9); g.position.y += Math.sin(performance.now() * 0.021) * b; X.look(g, U.eye, U.pitch, U.fov, dt);
    } });
    scene.add(g); X.buttons([[q[1]], ['Another one', () => X.sit(id), 'Change to another vehicle of the same kind'], ['Get out', () => X.stop()]]); if (!X.told) { X.told = true; APP.shell?.toast('The vehicle drives by itself. Drag to look around. The wheel zooms.', 6000); } return true;
  };
  return X;
}
