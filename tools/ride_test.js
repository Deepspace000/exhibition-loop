// Dev check in the page: gets off and back on a train at several stations, walks the streets. (await import('/tools/ride_test.js?'+Date.now())).run(APP, SH)
export async function run(A, SH, want = 5) {
  const V = A.views, W = V.walker, lg = globalThis.LG = [], c = A.renderer.domElement, nap = () => new Promise(r => setTimeout(r, 5)), hold = (k, on) => dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { key: k })), steps = n => { for (let i = 0; i < n; i++) for (const f of A.hooks.tick) f(0.1, 0.1); };
  const pe = (t, x) => c.dispatchEvent(new PointerEvent(t, { clientX: x, clientY: 400, pointerId: 1, bubbles: true })), turn = r => { pe('pointerdown', 800); pe('pointermove', 800 - r / 0.003); pe('pointerup', 800); }; Object.assign(globalThis, { hold, steps, turn, V, W });
  const seen = new Set(); let idle = 0;
  while (seen.size < want && idle++ < 3000) {
    const T = A.sim.trains.find(t => t.state === 'dwell' && t.door > 0.95 && t.dwell > 18 && !seen.has(t.R.stop(t.si).st)); if (!T) { V.set('orbit'); steps(4); await nap(); continue; }
    const st = T.R.stop(T.si).st; seen.add(st); A.follow = T; V.set('walk'); steps(2); turn(T.doorSide * Math.PI / 2); steps(1); hold('w', 1); let n = 0; while (V.mode === 'walk' && n < 60 && T.door > 0.6) { steps(1); n++; } steps(6); hold('w', 0); steps(3);
    lg.push([T.R.id, st, 'off after', n, V.mode, [W.x, W.y, W.z].map(v => v.toFixed(1)).join(), 'platform', W.onPlatform(), 'under', W.under].join(' ')); await SH.save('off_' + st, 960, 540, 0.85); turn(Math.PI); hold('w', 1); n = 0; while (V.mode === 'free' && n < 60) { steps(1); n++; } hold('w', 0); steps(2);
    lg.push(['  on after', n, V.mode, A.follow === T, document.getElementById('toast').textContent].join(' ')); await SH.save('on_' + st, 960, 540, 0.85); await nap();
  }
  V.set('free'); lg.push('done');
}
