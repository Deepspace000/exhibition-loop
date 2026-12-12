// Dev check in the page: every camera view on many trains and places. Looks at the depth picture (what is right in front of the camera, can the train be seen) and at sudden jumps.
// VT=await import('/tools/view_test.js?'+Date.now()); VT.run(APP, SH, {n: 24}); then read window.VR (results) while it runs.
export const MODES = ['cab', 'front', 'guard', 'seat', 'walk', 'wheels', 'chase', 'side', 'above', 'heli', 'platform', 'pass', 'lead', 'crane'];
export async function run(A, SH, o = {}) {
  const T3 = A.THREE, V = A.views, cam = A.camera, r = A.renderer, W = 96, H = 54, rt = new T3.WebGLRenderTarget(W, H), dm = new T3.MeshDepthMaterial({ depthPacking: T3.RGBADepthPacking, side: T3.DoubleSide }), buf = new Uint8Array(W * H * 4), p = new T3.Vector3(), nap = () => new Promise(k => setTimeout(k, 5));
  const R = window.VR = { rows: [], done: false, stats: {} }, tick = dt => { for (const f of A.hooks.tick) f(dt, dt); };
  const depth = () => { const hide = []; A.scene.traverse(q => { if (q.visible && (q.isPoints || q.isSprite || q.isLine || (q.isMesh && q.material.transparent) || q.material?.blending === T3.AdditiveBlending)) { q.visible = false; hide.push(q); } }); A.scene.overrideMaterial = dm; const bg = A.scene.background, au = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; A.scene.background = null; r.setRenderTarget(rt); r.setClearColor(0xffffff, 1); r.clear(); r.render(A.scene, cam); r.readRenderTargetPixels(rt, 0, 0, W, H, buf); r.setRenderTarget(null); A.scene.overrideMaterial = null; A.scene.background = bg; r.shadowMap.autoUpdate = au; for (const q of hide) q.visible = true;
    const n = cam.near, f = cam.far, d = new Float32Array(W * H); for (let i = 0; i < W * H; i++) { const z = (buf[i * 4] / 255 + buf[i * 4 + 1] / 65025 + buf[i * 4 + 2] / 16581375) * 255 / 256 * 1.0039, zz = Math.min(0.9999999, z); d[i] = n * f / (f - zz * (f - n)); } return d; };
  let shot = 0;
  for (const m of o.modes || MODES) {
    const X = R.stats[m] = { n: 0, bad: 0 };
    for (let k = 0; k < (o.n || 20); k++) {
      for (let i = 0; i < 25; i++) A.sim.step(0.5);
      const L = A.sim.trains.filter(t => t.model.cars[0].obj.visible), T = L[(k * 5 + 1) % L.length]; if (!T) continue; A.follow = T; V.force = m; V.set(m === 'lead' || m === 'crane' ? 'side' : m); for (let i = 0; i < 6; i++) tick(0.05);
      const why = []; let last = null, lq = null, jump = 0, turn = 0; const car = T.model.cars[0].obj;
      for (let i = 0; i < 40; i++) { const c0 = car.position.clone(); tick(0.05); cam.updateMatrixWorld(); if (last) { const mv = cam.position.distanceTo(last), tr = car.position.distanceTo(c0), j = mv - tr; if (j > jump) jump = j; const a = cam.quaternion.angleTo(lq) * 57.3; if (a > turn) turn = a; } last = cam.position.clone(); lq = cam.quaternion.clone(); }
      const P = cam.position, g = A.hAt(P.x, P.z), tun = !!T.R.tun[T.R.idx(T.R.loop ? ((T.d % T.R.L) + T.R.L) % T.R.L : Math.min(T.d, T.R.L))], now = V.now; if (!isFinite(P.x + P.y + P.z + cam.quaternion.x)) why.push('NaN'); if (!tun && P.y < g + 0.2) why.push('under ground ' + (g - P.y).toFixed(1));
      if (jump > 1.3) why.push('jump ' + jump.toFixed(1) + ' m'); if (turn > 12) why.push('turn ' + turn.toFixed(0) + ' deg');
      A.scene.updateMatrixWorld(); const d = depth(), out = !['cab', 'guard', 'seat', 'walk'].includes(now); let nr = 0; for (const z of d) if (z < (out ? 1.6 : 0.25)) nr++; nr = nr / d.length; if (nr > (out ? 0.06 : 0.2)) why.push('something close ' + (nr * 100).toFixed(0) + '%');
      if (out && now !== 'front') { let seen = 0, tot = 0; for (const c of T.model.cars) for (const [x, y, z] of [[0, 2.4, 0], [1.4, 2, 0], [-1.4, 2, 0], [0, 3.8, c.len / 3], [0, 3.8, -c.len / 3]]) { c.obj.localToWorld(p.set(x, y, z)); const ds = p.distanceTo(P), vz = p.clone().applyMatrix4(cam.matrixWorldInverse).z; p.project(cam); if (vz > 0 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1) continue; tot++; const e = d[Math.min(H - 1, (p.y * 0.5 + 0.5) * H | 0) * W + Math.min(W - 1, (p.x * 0.5 + 0.5) * W | 0)]; if (e > -vz - 3.2) seen++; } if (!tot) why.push('train not in picture'); else if (seen / tot < 0.25) why.push('train hidden ' + seen + '/' + tot); }
      X.n++; if (why.length) { X.bad++; const f = 'v' + shot++; R.rows.push([f, m, now, T.R.id, T.kind, 'd' + T.d.toFixed(0), T.state, [P.x, P.y, P.z].map(v => v.toFixed(0)).join(), why.join('; ')].join(' ')); if (o.shots !== false) { await SH.save(f + '.jpg', 640, 360, 0.8); } }
      await nap();
    }
  }
  V.force = null; V.set('orbit'); rt.dispose(); R.done = true;
}
