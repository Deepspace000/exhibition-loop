// Railway staff: station staff on the platforms, a driver in the front cab and a guard in the rear cab of every train, the guard on the platform
// while the doors are open, and track workers beside the line.
import * as THREE from 'three';
import { Folk, makeStaff, POSE } from './people.js';
import { cabCrew } from './trains.js';
import { rng, hAt, boxOf } from './world.js';

export function buildStaff(APP) {
  const { scene, renderer } = APP, P = APP.life.people, folk = P.folk, r = rng(1857), S = APP.world.S, hired = { platform: 0, track: 0 };
  // ---- station staff: one for every 60 metres of platform, standing where a passenger would have stood
  const inside = (p, x, z) => { let q = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) q = !q; return q; };
  const free = P.standing.filter(q => q[3] === 'platform');
  for (const pl of S.platforms) {
    const B = boxOf(pl.p), here = free.filter(q => q[0] >= B[0] && q[0] <= B[1] && q[2] >= B[2] && q[2] <= B[3] && q[4] < 1 && inside(pl.p, q[0], q[2])); if (!here.length) continue; const took = [];
    for (let t = 0; t < 60 && took.length < Math.min(3, Math.max(2, Math.round(here.length / 45))); t++) { const q = here[r() * here.length | 0]; if (took.some(o => Math.hypot(o[0] - q[0], o[2] - q[2]) < 22)) continue; q[4] = -1; q[6] = makeStaff(r, took.length === 2 ? 'works' : 'porter'); took.push(q); hired.platform++; }
  }
  // ---- track workers: two or three beside some of the equipment rooms
  for (const [i, h] of (APP.graffiti?.huts || []).entries()) { if (i % 2) continue; const [x, y, z, tx, tz] = h; for (let k = 0; k < 2 + (i % 4 === 0 ? 1 : 0); k++) { const a = 2.6 + k * 1.1, b = (r() - 0.5) * 1.6, X = x + tx * a + tz * b, Z = z + tz * a - tx * b; if (P.onTrack(X, hAt(X, Z), Z, 2.6)) continue; P.standing.push([X, hAt(X, Z) + 0.02, Z, 'city', -1, Math.atan2(x + tx * 3.7 - X, z + tz * 3.7 - Z) + (r() - 0.5) * 0.6, makeStaff(r, 'works')]); hired.track++; } }
  // ---- the picture behind the cab windows: eight different people photographed once, side by side
  const shoot = () => {
    const s = new THREE.Scene(), f = new Folk(s), c = new THREE.PerspectiveCamera(13, 1, 0.1, 20), L = new THREE.DirectionalLight(0xfff1dc, 2.2), rt = new THREE.WebGLRenderTarget(1024, 512, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 4 });
    s.add(new THREE.HemisphereLight(0xcfe4ff, 0x6b6256, 1.6), L); L.position.set(1.5, 3, 4); c.position.set(0, 1.55, 3.2); c.lookAt(0, 1.53, 0); 
    const t0 = renderer.getRenderTarget(), col = renderer.getClearColor(new THREE.Color()), al = renderer.getClearAlpha(), sh = renderer.shadowMap.autoUpdate, mw = s.matrixWorldAutoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.clear(); s.matrixWorldAutoUpdate = mw; f.R = [99, 999]; rt.scissorTest = true; for (let i = 0; i < 8; i++) { const K = makeStaff(r, 'crew'); K.h = 1; f.begin(c, 1); f.add(K, 0, 0, 0, 0, POSE.stand); f.end(); rt.viewport.set(i % 4 * 256, (i >> 2) * 256, 256, 256); rt.scissor.copy(rt.viewport); renderer.setRenderTarget(rt); renderer.render(s, c); } renderer.setRenderTarget(t0); renderer.setClearColor(col, al); renderer.shadowMap.autoUpdate = sh;
    cabCrew.map = rt.texture; cabCrew.visible = true; cabCrew.needsUpdate = true;
  };
  setTimeout(() => { try { shoot(); } catch (e) { console.error('cab picture not made', e); } }, 900);
  // ---- guards step out of the rear cab while the doors are open
  const guards = new WeakMap(), p = new THREE.Vector3(), q = new THREE.Vector3(), cam = APP.camera;
  const update = () => {
    for (const T of APP.sim.trains) {
      if (!(T.door > 0.3) || !T.doorSide) continue; const c = T.model.cars[T.model.cars.length - 1], o = c.obj; if (!o.visible || o.position.distanceToSquared(cam.position) > 160000) continue;
      let L = guards.get(T); if (!L) guards.set(T, L = makeStaff(r, 'crew')); q.set(0, 0, 1).applyQuaternion(o.quaternion); p.set(T.doorSide * 2.25, 1.0, -c.len / 2 + 4.6).applyQuaternion(o.quaternion).add(o.position);      // beside the last door, looking along the train
      const y = platformY(p.x, p.z, o.position.y + 1.05); if (y === null) continue; folk.add(L, p.x, y, p.z, Math.atan2(q.x, q.z) - T.doorSide * 0.35, POSE.stand, 0, Math.sin(performance.now() / 1700 + T.len) * 0.5);
    }
  };
  // the height of the platform at a point: what the people standing nearest to it stand on
  const platformY = (x, z, guess) => { if (!S.platforms.some(b => inside(b.p, x, z))) return null; let b = null, bd = 900; for (const s of P.standing) if (s[3] === 'platform') { const d = (s[0] - x) ** 2 + (s[2] - z) ** 2; if (d < bd && Math.abs(s[1] - guess) < 1.2) { bd = d; b = s[1]; } } return b ?? guess; };
  return { update, hired, guards };
}
