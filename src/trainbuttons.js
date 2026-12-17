// The buttons inside the trains work: the green one on a door opens the doors, the red one at the help point stops the train, the red handle lets the doors open by hand.
// Click a button, or stand in front of it and press E. From the platform the button outside opens a door that is shut.
import * as THREE from 'three';

export function buildTrainButtons(APP) {
  const { sim, camera, hooks } = APP, V = APP.views, canvas = APP.renderer.domElement, B = APP.trainButtons = { last: null }, v = new THREE.Vector3(), o3 = new THREE.Vector3(), d3 = new THREE.Vector3(), q = new THREE.Quaternion(), toast = (t, ms = 4500) => APP.shell?.toast(t, ms);
  // ---- sounds: a short double beep, or a low buzz when nothing can happen
  const beep = (L, type = 'sine') => { const a = APP.audio?.cabOut?.(); if (!a || a.ctx.state !== 'running') return; const c = a.ctx; for (const [f, t, l] of L) { const s = c.createOscillator(), g = c.createGain(), t0 = c.currentTime + t; s.type = type; s.frequency.value = f; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.14, t0 + 0.008); g.gain.setValueAtTime(0.14, t0 + l); g.gain.linearRampToValueAtTime(0, t0 + l + 0.03); s.connect(g).connect(a.out); s.start(t0); s.stop(t0 + l + 0.05); } };
  const ok = () => beep([[1320, 0, 0.07], [1760, 0.1, 0.1]]), no = () => beep([[196, 0, 0.22]], 'square'), call = () => beep([[880, 0, 0.18], [660, 0.24, 0.3]]);
  // ---- where they are, in the measure of one car: x across, y up, z along
  const spots = (T, ci, out) => { const car = T.model.cars[ci], S = APP.interiors.saloon(T.model.base, car.role), f = car.flip ? -1 : 1, L = []; for (const dz of S.D) for (const s of [-1, 1]) { const add = (k, x, y, z) => L.push({ k, x: x * f, y, z: z * f, side: s * f, T, car }); if (out) { for (const e of [-1, 1]) add('door', s * 1.45, 1.52, dz + e * 0.21); continue; } add('door', s * 1.29, 2.005, dz + s * 0.075); add('door', s * 1.29, 1.93, dz - s * 0.075); add('release', s * 1.07, 2.05, dz + s * 1.015); add('help', s * 1.07, 1.903, dz - s * 1.015); } return L; };
  // what can be reached now: in the train the player is in, or from the platform
  const reach = () => {
    const now = V.mode === 'free' ? 'free' : V.mode !== 'orbit' ? V.now : null, T = APP.follow; if (now === 'walk' || now === 'seat') { if (!T) return []; let ci = 0, bd = 1e9; T.model.cars.forEach((c, i) => { const d = c.obj.position.distanceToSquared(camera.position); if (d < bd) { bd = d; ci = i; } }); return spots(T, ci, false); }
    if (now !== 'free' || APP.ride?.now) return []; for (const T of sim.trains) if (T.state === 'dwell' && T.doorSide && T.model.cars[0].obj.position.distanceToSquared(camera.position) < 90000) for (let i = 0; i < T.model.cars.length; i++) if (T.model.cars[i].obj.position.distanceToSquared(camera.position) < 230) return spots(T, i, true).filter(h => h.side === T.doorSide); return [];
  };
  // ---- what they do
  B.stop = T => { if (T.man) { APP.drive?.notch?.(-5); return true; } if (T.state !== 'run' || T.v < 0.1) return false; T.estop = 14; return true; };
  const ACT = {
    door(T, h) {
      if (T.state !== 'dwell') { no(); toast(T.v > 0.2 ? 'The doors are locked while the train is moving.' : 'The doors stay locked until the train is at a platform.'); return; } if (h.side !== T.doorSide) { no(); toast('The platform is on the other side.'); return; } if (T.man && !T.man.open) { no(); toast('The driver has to unlock the doors first.'); return; }
      if (T.door > 0.9 && T.dwell > 6) { ok(); toast('The doors are open.', 2500); return; } if (!T.man && T.dwell <= 7) { if (T.again === T.si) { no(); toast('The train is leaving now. Stand clear of the doors.'); return; } T.again = T.si; T.dwell = 15; } T.shut = 0; ok(); },
    help(T) { call(); if (B.stop(T)) toast('Emergency button: the train is stopping. The guard checks that everybody is safe, then it goes on.', 7000); else { if (T.state === 'dwell' && !T.man) T.dwell = Math.max(T.dwell, 25); toast('The guard answers: "I will come and help you." The train waits.', 6000); } },
    release(T) { if (T.v > 0.2) { no(); toast('The emergency door release works only when the train stands still. The red button stops the train.', 6000); } else if (T.state === 'dwell') { T.shut = 0; if (!T.man) T.dwell = Math.max(T.dwell, 15); ok(); toast('You slide the doors open by hand.', 4000); } else { no(); toast('There is no platform here. Stay in the train.', 4500); } },
  };
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.0065, 8, 28), new THREE.MeshBasicMaterial({ color: 0x55ff9a, toneMapped: false })); ring.visible = false; ring.name = 'pressed button'; const lit = [0, 1].map(() => { const m = new THREE.Mesh(ring.geometry, new THREE.MeshBasicMaterial({ color: 0x2fe07c, toneMapped: false })); m.name = 'door button light'; m.visible = false; return m; }); let flash = 0;
  const press = h => { B.last = h.k; ring.material.color.setHex(h.k === 'door' ? 0xd8ffe6 : 0xff6a50); h.car.obj.add(ring); ring.position.set(h.x - Math.sign(h.x) * (Math.abs(h.x) > 1.4 ? -0.02 : 0.012), h.y, h.z); ring.rotation.y = Math.PI / 2; ring.scale.setScalar(1.25); ring.visible = true; flash = 0.45; ACT[h.k](h.T, h); }; B.press = press; B.reach = reach;
  // ---- the mouse
  const under = (x, y) => { const L = reach(); if (!L.length) return null; const b = canvas.getBoundingClientRect(); v.set((x - b.left) / b.width * 2 - 1, 1 - (y - b.top) / b.height * 2, 0.5).unproject(camera); o3.copy(camera.position); d3.copy(v).sub(o3).normalize(); const O = L[0].car.obj; O.updateWorldMatrix(true, false); O.worldToLocal(o3); d3.applyQuaternion(O.getWorldQuaternion(q).invert()); let best = null, bd = 1; for (const h of L) { v.set(h.x, h.y, h.z).sub(o3); const t = v.dot(d3); if (t < 0.15 || t > 3.2) continue; const e = Math.sqrt(Math.max(0, v.lengthSq() - t * t)) / (h.k === 'door' ? 0.12 : 0.11); if (e < bd) { bd = e; best = h; } } return best; };
  let dn = null; canvas.addEventListener('pointerdown', e => { dn = e.button ? null : [e.clientX, e.clientY]; }); canvas.addEventListener('pointerup', e => { if (!dn || Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) > 6) return; dn = null; const h = under(e.clientX, e.clientY); if (h) press(h); });
  let mx = null, over = false; canvas.addEventListener('pointermove', e => { mx = [e.clientX, e.clientY]; });
  // ---- E, and the line that tells what it does
  const st = document.createElement('style'); st.textContent = '#trbtn{position:fixed;z-index:41;left:50%;bottom:120px;transform:translateX(-50%);font:600 15px "Segoe UI",Arial,sans-serif;color:#fff;background:#0f7f3ff2;border:1px solid #6fe0a0;border-radius:8px;padding:9px 16px;cursor:pointer}#trbtn.red{background:#a81d15f2;border-color:#ff8a7c}#trbtn[hidden]{display:none}'; document.head.append(st);
  const bt = document.createElement('button'); bt.id = 'trbtn'; bt.hidden = true; document.body.append(bt); let near = null; bt.onclick = () => { bt.blur(); if (near) press(near); };
  const ahead = () => { const L = reach(); if (!L.length) return null; camera.getWorldDirection(d3); let b = null, bs = 0.8; for (const h of L) { if (h.k === 'door' && (h.T.state !== 'dwell' || h.side !== h.T.doorSide || h.T.door > 0.9 && h.T.dwell > 6)) continue; v.set(h.x, h.y, h.z); h.car.obj.localToWorld(v).sub(camera.position); const l = v.length(); if (l > (h.k === 'door' ? 2.3 : 1.35)) continue; const c = v.dot(d3) / l; if (c > bs) { bs = c; b = h; } } return b; };
  addEventListener('keydown', e => { if (e.key.toLowerCase() !== 'e' || e.repeat || bt.hidden || !near || document.body.classList.contains('menu-open') || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName || '')) return; press(near); e.preventDefault(); e.stopImmediatePropagation(); }, true);
  let t = 0, held = null, told = 0; hooks.tick.push((_, dt) => {
    if (flash > 0 && (flash -= dt) <= 0) ring.visible = false;
    // in the train the player rides in, the doors wait for somebody to push the button: the player, or after a few seconds another passenger
    const T = APP.follow, inn = T && V.mode !== 'orbit' && V.mode !== 'free' && (V.now === 'walk' || V.now === 'seat'); if (held && (held !== T || !inn)) { held.shut = 0; held = null; } if (inn && !T.man) { held = T; if (T.state === 'run') T.shut = 6; }
    if ((t -= dt) > 0) return; t = 0.12; const wait = inn && T.state === 'dwell' && T.shut > 0; if (wait && told !== T.si && T.shut < 5.8) { told = T.si; toast('Push the green button on the door to open it.', 5000); }
    { const L = wait ? reach().filter(h => h.k === 'door' && h.side === T.doorSide && h.y > 2) : []; lit.forEach((m, i) => { const h = L[i]; m.visible = !!h; if (h) { if (m.parent !== h.car.obj) h.car.obj.add(m); m.position.set(h.x - Math.sign(h.x) * 0.006, h.y, h.z); m.rotation.y = Math.PI / 2; } }); }
    near = ahead(); bt.hidden = !near; if (near) { const s = { door: 'Push the button to open the door [E]', help: 'Press the emergency button [E]', release: 'Emergency door release [E]' }[near.k]; if (bt.textContent !== s) { bt.textContent = s; bt.className = near.k === 'door' ? '' : 'red'; } }
    const on = !!(mx && under(...mx)); if (on !== over) { over = on; canvas.style.cursor = on ? 'pointer' : ''; }
  });
  return B;
}
