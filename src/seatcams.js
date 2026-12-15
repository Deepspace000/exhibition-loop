// The camera views around a vehicle or a plane someone sits in: the same views as for trains.
import * as THREE from 'three';
import { landAt } from './region.js';

export const CAR = [['orbit', 'Free'], ['seat', "Driver's seat"], ['front', 'Front, outside'], ['wheels', 'Wheels'], ['chase', 'Behind'], ['side', 'Alongside'], ['above', 'Above'], ['heli', 'Helicopter'], ['pass', 'Roadside'], ['cine', 'Cinematic']];
export const AIR = [['orbit', 'Free'], ['seat', 'Cockpit'], ['cabin', 'Passenger window'], ['front', 'Front, outside'], ['wheels', 'Under the wing'], ['chase', 'Behind'], ['side', 'Alongside'], ['above', 'Above'], ['heli', 'Helicopter'], ['pass', 'From the ground'], ['cine', 'Cinematic']];
const SHOW = [['side', 9], ['pass', 12], ['chase', 8], ['heli', 12], ['front', 7], ['wheels', 6], ['pass', 12], ['above', 7], ['seat', 8]];

// X = APP.ride. b = where the vehicle is: { x, y, z, yaw, pit, ro, len, h, w, v, air }
export function seatCams(APP, X) {
  const { camera, controls } = APP, V3 = THREE.Vector3, pos = new V3(), look = new V3(), q = new V3(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'); let st = {}, cur = null, ci = 0, cT = 0;
  const wall = (x, y, z) => APP.views?.walker?.wall(x, y, z), clear = (a, b) => { for (let i = 1; i < 6; i++) { const f = i / 6, x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f, z = a.z + (b.z - a.z) * f; if (wall(x, y, z)) return false; } return !wall(a.x, a.y, a.z); };
  const at = (b, a, s, h, o) => { const f = Math.sin(b.yaw), g = Math.cos(b.yaw); return o.set(b.x + f * a + g * s, b.y + h, b.z + g * a - f * s); };
  // From a plane the ground is far off: with the near limit of a road vehicle the far ground would flicker. So in the air the near limit is
  // set as far out as the view allows: a fifth of the room to the plane (free) and to the ground, whichever is less.
  const lens = (fov, near, b, free) => { const f = fov * X.zoom; if (b?.air) { const want = THREE.MathUtils.clamp(0.2 * Math.min(free ?? 1e9, camera.position.y - landAt(camera.position.x, camera.position.z) + 3), near, 120); near = Math.abs(want - camera.near) > camera.near * 0.15 ? want : camera.near; } if (Math.abs(camera.fov - f) > 0.01 || camera.near !== near) { camera.fov = f; camera.near = near; camera.updateProjectionMatrix(); } };
  const room = b => Math.max(0, Math.hypot(camera.position.x - b.x, camera.position.y - b.y, camera.position.z - b.z) - b.len * 0.62);
  // a place beside the vehicle that can be turned with the mouse
  const around = (b, a, s, h, tx, fov, near = 0.5) => { at(b, tx, 0, b.h * 0.55, look); const t = b.yaw + X.yaw, f = Math.sin(t), g = Math.cos(t), up = h + Math.max(-h * 0.9, -X.pitch * Math.hypot(a, s)); pos.set(b.x + f * a + g * s, b.y + up, b.z + g * a - f * s); if (b.air ? b.y - landAt(b.x, b.z) < 30 : b.y > landAt(b.x, b.z) - 2.5) pos.y = Math.max(pos.y, landAt(pos.x, pos.z) + 1.1); camera.position.copy(pos); camera.up.set(0, 1, 0); camera.lookAt(look); lens(fov, near, b, room(b)); };
  return {
    fresh() { st = {}; cT = 0; ci = 0; },
    // returns the view that is really shown ('seat' and 'cabin' are drawn by the vehicle itself)
    pick(mode, dt) { if (mode !== 'cine') return mode; cT -= dt; if (cT <= 0 || !cur) { cur = SHOW[ci % SHOW.length][0]; cT = SHOW[ci % SHOW.length][1]; ci++; st = {}; } return cur; },
    show(n, b, dt) {
      const low = !b.air && b.y < landAt(b.x, b.z) - 2.5; if (low && /^(heli|above|side|pass)$/.test(n)) n = 'chase';      // in a tunnel or under a building: stay close behind
      const L = b.len, S = b.air ? L / 5.2 : Math.max(1, L / 6);
      if (n === 'orbit') { if (st.x !== undefined) { q.set(b.x - st.x, b.y - st.y, b.z - st.z); if (q.lengthSq() < 4e6) { controls.target.add(q); camera.position.add(q); } else st.x = undefined; } if (st.x === undefined) { at(b, -L * 0.5 - 9 * S, 5 * S, 4.5 * S, camera.position); at(b, 0, 0, b.h * 0.5, controls.target); camera.near = 0.5; camera.fov = X.fov0; camera.up.set(0, 1, 0); camera.updateProjectionMatrix(); } st.x = b.x; st.y = b.y; st.z = b.z; return; }
      if (n === 'front') { E.set(-b.pit, b.yaw, -b.ro); Q.setFromEuler(E); pos.set(0, b.air ? b.eye * 0.82 : b.h * 0.42, L / 2 + (b.air ? b.nose - L / 2 + 0.6 : 0.25)).applyQuaternion(Q); camera.position.set(b.x, b.y, b.z).add(pos); camera.quaternion.copy(Q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(X.pitch - 0.03, X.yaw + Math.PI, 0, 'YXZ'))); camera.up.set(0, 1, 0); lens(66, 0.3, b); }
      else if (n === 'wheels') { E.set(-b.pit, b.yaw, -b.ro); Q.setFromEuler(E); if (b.air) { pos.set(b.w * 0.95, 1.7, -L * 0.2); look.set(b.w * 0.5, 1.9, L * 0.2); } else { pos.set(b.w / 2 + 0.85, 0.5, -L * 0.42); look.set(b.w / 2 - 0.1, 0.42, L * 0.4); } for (const o of [pos, look]) { o.applyQuaternion(Q); o.x += b.x; o.y += b.y; o.z += b.z; } camera.position.copy(pos); camera.up.set(0, 1, 0); camera.lookAt(look); Q.copy(camera.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(X.pitch, X.yaw, 0, 'YXZ'))); camera.quaternion.copy(Q); lens(58, b.air ? 0.5 : 0.15); }
      else if (n === 'chase') around(b, -(L * 0.5 + 6.5 * S), 0, b.h + 1.6 * S, L * 0.3, 50);
      else if (n === 'above') around(b, -L * 0.4 - 4 * S, 0, 24 * S, L * 0.2, 50);
      else if (n === 'side') { st.k = (st.k ?? 0) - dt; if (st.k <= 0) { st.k = 0.5; at(b, 0, 0, b.h * 0.6, look); const D = L * 0.4 + 5 * S; st.to = null; for (const [s, d, h] of [[st.s || 1, D, b.h * 0.8], [-(st.s || 1), D, b.h * 0.8], [st.s || 1, D * 0.6, b.h], [-(st.s || 1), D * 0.6, b.h], [1, D * 0.6, b.h * 4]]) { at(b, 0, s * d, h, q); if (clear(q, look)) { st.s = s; st.to = [s * d, h]; break; } } st.to ||= [D * 0.5, b.h * 5]; } const e = st.d === undefined ? 1 : Math.min(1, dt * 2); st.d = (st.d ?? 0) + (st.to[0] - (st.d ?? 0)) * e; st.h = (st.h ?? 0) + (st.to[1] - (st.h ?? 0)) * e; around(b, L * 0.1, st.d, st.h, L * 0.1, 46); }
      else if (n === 'heli') { st.a = (st.a ?? 0.7) + dt * 0.12; st.k = (st.k ?? 0) - dt; const R = 20 * S; if (st.k <= 0) { st.k = 0.5; at(b, 0, 0, b.h, look); let h = 10 * S; if (!b.air) while (h < 110) { q.set(b.x + Math.sin(st.a + 0.1) * R, b.y + h, b.z + Math.cos(st.a + 0.1) * R); if (clear(q, look)) break; h += 8; } st.t = h; } st.h = (st.h ?? st.t) + (st.t - (st.h ?? st.t)) * Math.min(1, dt * 1.6); const t = st.a + X.yaw; camera.position.set(b.x + Math.sin(t) * R, b.y + st.h, b.z + Math.cos(t) * R); if (b.air) camera.position.y = Math.max(camera.position.y, landAt(camera.position.x, camera.position.z) + 2); camera.up.set(0, 1, 0); camera.lookAt(at(b, 0, 0, b.h * 0.5, look)); lens(50, 0.5, b, room(b)); }
      else if (n === 'pass') {      // stands still beside the way while the vehicle goes by
        const D = st.p ? Math.hypot(b.x - st.p.x, b.z - st.p.z) : 1e9, far = b.air ? 900 + b.v * 9 : 55 + b.v * 4; if (st.p) { const ahead = (st.p.x - b.x) * Math.sin(b.yaw) + (st.p.z - b.z) * Math.cos(b.yaw); if (D > far || ahead < -(b.air ? 350 + b.v * 5 : 32 + b.v * 1.5)) st.p = null; }
        if (!st.p) { const A = b.air ? Math.max(120, b.v * 7) : Math.max(14, b.v * 3); st.s = -(st.s || 1); for (const s of [st.s, -st.s]) { at(b, A, s * (b.air ? 60 + b.v * 1.6 : 5.5), 0, q); q.y = landAt(q.x, q.z) + 1.7; st.p = q.clone(); if (b.air || !wall(q.x, q.y, q.z)) break; } if (!b.air && b.y - st.p.y > 4) st.p.y = b.y + 1.7; }
        camera.position.copy(st.p); at(b, 0, 0, b.h * 0.5, look); camera.up.set(0, 1, 0); camera.lookAt(look); camera.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(X.pitch, X.yaw, 0, 'YXZ'))); lens(Math.max(6, Math.min(62, Math.atan(L * 1.5 / Math.max(4, camera.position.distanceTo(look))) * 114)), 0.4, b, room(b)); }
      controls.target.set(b.x, b.y, b.z);
    },
  };
}
