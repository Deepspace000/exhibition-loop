// Helpers for looking at the game from the test page: await (await import('/tools/test_setup.js?' + Date.now())).default()
export default async function () {
  const w = window, A = w.A = w.APP, SH = w.SH = await import('/tools/shots.js?v=' + Date.now()); w.WW = await import('/src/world.js'); w.BR = await import('/src/bridges.js');
  const wait = ms => new Promise(r => setTimeout(r, ms)); SH.setTime(11, { cloud: 0.2 }); A.audio.toggle(false);
  w.far = (p, t) => { A.follow = null; A.views.set('orbit'); A.env.tilt = false; SH.cam(p, t, 8); };
  w.pics = async L => { const o = []; for (const [n, p, t] of L) { w.far(p, t); o.push(await SH.save(n + '.jpg', 1600, 900, 0.85)); } return o.join(); };
  w.rideShot = async (T, v, n) => { A.follow = T; A.views.set(v); for (let i = 0; i < 40; i++) await wait(40); return SH.save(n + '.jpg', 1600, 900, 0.85); };
  w.mouth = (i, back = 45, up = 14, side = 8) => { const e = A.tunnels.mouths[i][0], s = e.dx, c = e.dz; return [[e.p.x - s * back + c * side, e.p.y + up, e.p.z - c * back - s * side], [e.p.x + s * 5, e.p.y + 3, e.p.z + c * 5]]; };
  return 'ready';
}
