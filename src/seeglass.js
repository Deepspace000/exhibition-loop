// Trains near the camera have real windows: the glass is dark but can be looked through. Behind it are the seats, the passengers and, in the cab, the driver.
// Further away the windows are painted on, which costs nothing.
import * as THREE from 'three';
import { makeStaff, POSE } from './people.js';

const uOut = { value: 0.2 }, uCab = { value: 0.1 }, cabGeo = {}, crew = new WeakMap(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), v = new THREE.Vector3(), f = new THREE.Vector3(), FLOOR = 1.0;
let solid = null, cabMat = null, glow = null, seed = 4711; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

// the cab as seen from outside, measured from the same point as the cab the player drives in (src/views.js)
function cabShape(kind, Bag) {
  if (cabGeo[kind]) return cabGeo[kind]; const g = new Bag(), ngr = kind === 'NGR', ex = ngr ? 0 : 0.28, WALL = ngr ? 0x7f8384 : 0x7d7a70, DK = 0x202428, zd = ngr ? 1.25 : 0.95;
  g.box(0, 2.1, -1.2, 2.6, 2.2, 0.04, WALL); g.box(0, 2.0, -1.175, 0.8, 1.95, 0.02, 0x6c7072); g.box(0, FLOOR - 0.02, 0, 2.6, 0.04, 2.4, 0x3a3f44); g.box(0, 3.14, -0.3, 2.5, 0.04, 1.8, WALL); g.box(0.88, 2.5, -1.17, 0.6, 1.1, 0.04, 0x5b6166); g.box(-0.88, 1.75, -1.15, 0.46, 0.6, 0.07, 0x25313f);
  g.box(0, 1.34, (0.5 + zd) / 2, 2.45, 0.68, zd - 0.5, 0x4a5056); g.box(0, 1.72, (0.45 + zd) / 2, 2.5, 0.06, zd - 0.45, DK); g.box(ex, 1.8, zd - 0.1, 1.5, 0.2, 0.12, DK, -0.35); for (const x of [-0.45, 0, 0.45]) g.box(ex + x, 1.81, zd - 0.17, 0.32, 0.15, 0.012, 0x9fd8e8, -0.35);      // the desk with its screens
  g.rod([ex, FLOOR, -0.08], [ex, 1.56, -0.08], 0.07, DK); g.box(ex, 1.58, -0.04, 0.48, 0.1, 0.48, 0x2b3f63); g.box(ex, 1.97, -0.32, 0.46, 0.66, 0.09, 0x2b3f63, -0.1); g.box(ex, 2.42, -0.37, 0.27, 0.17, 0.07, 0x22324f, -0.1); for (const s of [-1, 1]) g.box(ex + s * 0.3, 1.84, -0.04, 0.06, 0.04, 0.34, DK);      // the seat
  for (const s of [-1, 1]) g.rod([ex + s * 0.3, 1.74, 0.58], [ex + s * 0.3, 1.86, 0.55], 0.022, 0x15181b);      // the two handles
  return cabGeo[kind] = g.build();
}
// what the crew of a train looks like stays the same for as long as the train runs
const crewOf = T => { let L = crew.get(T); if (!L) crew.set(T, L = [makeStaff(rnd, 'crew'), makeStaff(rnd, 'crew')]); return L; };

export function buildSeeGlass(APP, { saloon, mats, Bag, litWith }) {
  const { camera, env, sim } = APP, on = new Map();
  const setup = () => { if (solid) return; const A = mats(); solid = litWith(A.solid.clone(), uOut); cabMat = litWith(A.solid.clone(), uCab); glow = A.glow; };
  const add = C => {
    setup(); const inner = C.car.obj.children[0], body = inner.children[0], S = C.S, G = new THREE.Group(), K = C.see = { G, body, old: body.material, leaves: [] }, one = (geo, m, o = G) => { const q = new THREE.Mesh(geo, m); o.add(q); return q; };
    body.material = K.old.userData.see; K.glass = one(body.geometry, K.old.userData.glass); K.glass.renderOrder = 3; K.full = one(S.solid, solid); K.lite = one(S.outer, solid); K.full.receiveShadow = K.lite.receiveShadow = true; one(S.glow, glow);
    for (const sd of [-1, 1]) for (const d of [-1, 1]) { const m = C.car.leaves[sd][d], old = m.material; m.material = old.userData.see; const q = one(m.geometry, old.userData.glass, m); q.renderOrder = 3; q.updateWorldMatrix(false, false); K.leaves.push([m, old, q]); }
    if (C.car.role === 'dm') { const kind = C.T.kind === 'NGR' ? 'NGR' : 'IMU', q = one(cabShape(kind, Bag), cabMat); q.receiveShadow = true; q.position.z = C.car.len / 2 - (kind === 'NGR' ? 2.1 : 1.75); K.cab = q.position.z; }
    C.holder.add(G);
  };
  const drop = C => { const K = C.see; if (!K) return; K.body.material = K.old; for (const [m, old, q] of K.leaves) { m.material = old; m.remove(q); } K.G.removeFromParent(); C.see = null; };
  // which cars are close enough: [train, car, distance], the nearest first
  let list = [], n = 0;
  const pick = () => { if (api.off) return [];
    if (n++ % 6) return list; const far = 190 * Math.max(0.6, Math.min(2.2, 45 / (camera.fov || 45))), L = []; camera.getWorldDirection(f);
    for (const T of sim.trains) { const cs = T.model.cars; if (cs[0].obj.position.distanceTo(camera.position) > far + T.model.length) continue; cs.forEach((c, i) => { if (!c.obj.visible || !c.obj.children[0].children[0].visible) return; v.copy(c.obj.position).sub(camera.position); const d = v.length(); if (d < far * (on.has(c) ? 1.12 : 1) && v.dot(f) > -14) L.push([T, i, d, c]); }); }
    L.sort((a, b) => a[2] - b[2]); L.length = Math.min(L.length, 24); on.clear(); for (const q of L) on.set(q[3], 1); return list = L.filter(q => sim.trains.includes(q[0]));
  };
  const api = {
    pick, add, drop, uOut,
    light() { uOut.value = 0.14 + 0.62 * Math.max(env.night, APP.tunnelDark || 0); uCab.value = 0.12 + 0.06 * env.night; },
    frame(C, d, folk) {      // every picture: the right amount of detail, and who sits in the cab
      const K = C.see; K.glass.geometry = K.body.geometry; K.full.visible = d < 22; K.lite.visible = d >= 22; if (K.cab == null) return;
      const { T, ci } = C, last = ci === T.model.cars.length - 1; if (ci && !last || last && T.door > 0.3 && T.doorSide) return;      // the guard is on the platform while the doors are open
      const L = crewOf(T)[last ? 1 : 0], ex = T.kind === 'NGR' ? 0 : 0.28; C.holder.updateWorldMatrix(true, false); M.makeScale(L.h, L.h, L.h).setPosition(ex, FLOOR + 0.2, K.cab - 0.06).premultiply(C.holder.matrixWorld); folk.addM(L, M, POSE.drive, 0, Math.sin(performance.now() / 2300 + T.id) * 0.35, 0.12 + 0.06 * env.night);
    },
  };
  return api;
}
