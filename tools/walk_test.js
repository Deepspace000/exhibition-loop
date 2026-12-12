// helpers for looking round the train interiors from the test page: const W = await import('/tools/walk_test.js')
const A = window.APP, cv = A.renderer.domElement;
export const key = (k, d) => dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { key: k }));
export function look(px, py = 0) { const e = (t, x, y) => cv.dispatchEvent(new PointerEvent(t, { clientX: x, clientY: y, pointerId: 1, bubbles: true })); try { e('pointerdown', 500, 400); } catch { /* no capture for a made-up pointer */ } e('pointermove', 500 + px, 400 + py); e('pointerup', 500 + px, 400 + py); }
export function adv(s, h = 0.1) { for (let i = 0; i < s / h; i++) for (const f of A.hooks.tick) f(h, h); }
export function dwelling(base, left = 26) { const f = () => A.sim.trains.find(T => T.model.base === base && T.state === 'dwell' && T.dwell > left && T.model.cars.every(c => c.obj.visible)); let T = f(), n = 0; while (!T && n++ < 900) { A.sim.step(0.5); T = f(); } return T; }
// frame cost: average milliseconds, draw calls, triangles over n finished frames
export function meas(n = 12) { A.frame(4); const t = performance.now(); A.frame(n); const ms = (performance.now() - t) / n, i = A.renderer.info.render; return [+ms.toFixed(1), i.calls, +(i.triangles / 1e6).toFixed(2)]; }
// every stop of every route: how far the platform edge is from the track centre and how far its surface is from the car floor
export function stops() {
  const V = A.camera.position.constructor, pl = A.stationsDebug.platAt, out = {};
  for (const R of Object.values(A.sim.routes)) for (const s of R.stops) { const e = [], h = []; let none = 0; for (let d = s.d - 142; d <= s.d - 2; d += 4) { const p = R.pos(d, new V()), q = R.pos(d + 0.5, new V()), dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1; let f = null; for (const sd of [-1, 1]) for (let x = 1.2; x < 6 && !(f && x >= f[0]); x += 0.1) { const g = pl(p.x - dz / l * sd * x, p.z + dx / l * sd * x); if (g) f = [x, p.y + 1 - g.top - g.pl.hf(p.x, p.z)]; } if (f) { e.push(f[0]); h.push(f[1]); } else none++; } out[s.st + s.plat] = `edge ${Math.min(...e).toFixed(1)}..${Math.max(...e).toFixed(1)}  floor ${Math.min(...h).toFixed(2)}..${Math.max(...h).toFixed(2)}  without platform ${none}/36`; }
  return Object.entries(out).map(x => x.join(': ')).sort().join('\n');
}
// long run of the signalling without drawing: waits over 100 s, and who blocks whom when it jams
export function waits(ms = 40000, max = 600) {
  const s = A.sim, t0 = performance.now(), worst = {}, ev = s.onEvent; let n = 0, arr = 0, jam = null; s.onEvent = k => { if (k === 'arrive') arr++; };
  const why = T => { const R = T.R, o = []; for (let k = 0; k < 2; k++) { const a = R.sigD(T.A + k), b = R.sigD(T.A + k + 1), m = new Set(); if (a < 1e9) for (const id of R.range(a - 1, b < 1e9 ? b - 1 : R.L)) for (const q of s.blockers(id, T)) m.add(q.run); o.push(Math.round(a) + ': ' + [...m].join(',')); } return o.join(' | '); };
  while (performance.now() - t0 < ms && n < max * 120) { s.step(0.5); n++; for (const T of s.trains) if (T.wait > 100) worst[T.run + T.R.id] = Math.round(T.wait); if (!jam && s.trains.some(T => T.wait > 900)) { jam = s.trains.map(T => [T.run, T.R.id, Math.round(T.d), T.state, 'w' + Math.round(T.wait || 0), T.R.stop(T.si)?.st + T.R.stop(T.si)?.plat, why(T)].join(' ')); break; } }
  s.onEvent = ev; const v = Object.values(worst).sort((a, b) => b - a); return { min: n / 120, arr, over100: v.length, top: v.slice(0, 10), jam };
}
