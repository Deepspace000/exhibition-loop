// The buttons, switches, circuit breakers and handles in the driver's cab: what each one does when it is clicked, and the parts they move
// (wiper, sun blind, lamps, water on the windscreen). The places of the controls come from src/cabdesk.js (U.hot).
import * as THREE from 'three';

const V3 = THREE.Vector3, M4 = THREE.Matrix4, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const LITC = { litR: 0xff3a2a, litY: 0xffc423, litG: 0x3df07a, litB: 0x55a6ff, litW: 0xf4f8ff, red: 0xff3a2a, yellow: 0xffc423, green: 0x3df07a, cream: 0xf4f0dc, dark: 0xb9c4cc };

export function buildCabKeys(APP) {
  const { sim, env, camera, hooks } = APP, canvas = document.getElementById('view'), states = new WeakMap(), v = new V3(), v2 = new V3(), K = {};
  const fresh = () => ({ wiper: 0, ang: -1.2, wash: 0, blind: 0, blindY: 0, demist: 1, mist: 0, cab: null, desk: 0, saloon: 1, head: 1, dim: 0, tail: 1, mark: 1, signs: 1, panto: 1, trip: 0, park: 0, neutral: 0, fan: 1, air: 1, heat: 0, alarm: 0, seat: 0, test: 0, sand: 0, mr: 840, pump: 0, radio: '', radioT: 0, dial: '', br: {} });
  const state = K.state = T => { let s = states.get(T); if (!s) states.set(T, s = fresh()); return s; };
  // ---- a line of plain text about what was just pressed, and the name under the mouse
  const say = document.createElement('div'), tip = document.createElement('div'); say.id = 'cabsay'; tip.id = 'cabtip'; say.hidden = tip.hidden = true; document.body.append(say, tip); let sayT = 0;
  const tell = t => { say.textContent = t; say.hidden = false; sayT = 3.5; };
  const radio = (s, t, n = 7) => { s.radio = t; s.radioT = n; };

  // ---- small sounds made here: clicks, bells, buzzers, air, the hum of the fans
  const au = () => { const q = APP.audio?.cabOut?.(); return q && q.ctx.state === 'running' && APP.audio.on ? q : null; };
  const tone = (f, d = 0.15, g = 0.12, type = 'sine', t0 = 0, end = 0.0005) => { const q = au(); if (!q) return; const t = q.ctx.currentTime + t0, o = q.ctx.createOscillator(), a = q.ctx.createGain(); o.type = type; o.frequency.value = f; a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(g, t + 0.004); a.gain.exponentialRampToValueAtTime(end, t + d); o.connect(a).connect(q.out); o.start(t); o.stop(t + d + 0.05); };
  let nb = null; const noise = ctx => { if (nb) return nb; nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return nb; };
  const hiss = (d, g, f, t0 = 0, Q = 0.7) => { const q = au(); if (!q) return; const t = q.ctx.currentTime + t0, s = q.ctx.createBufferSource(), b = q.ctx.createBiquadFilter(), a = q.ctx.createGain(); s.buffer = noise(q.ctx); s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = Q; a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(g, t + 0.02); a.gain.exponentialRampToValueAtTime(0.0004, t + d); s.connect(b).connect(a).connect(q.out); s.start(t, Math.random()); s.stop(t + d + 0.05); };
  const click = () => { hiss(0.03, 0.22, 2600); tone(190, 0.03, 0.06, 'triangle'); };
  const bell = (n = 1, t0 = 0) => { for (let i = 0; i < n; i++) for (const [f, g] of [[1480, 0.12], [2960, 0.05], [4100, 0.025]]) tone(f, 0.55, g, 'sine', t0 + i * 0.32); };
  let hum = null, buzz = null; const humTo = (g, f) => { const q = au(); if (!q) return; if (!hum) { const s = q.ctx.createBufferSource(), b = q.ctx.createBiquadFilter(), a = q.ctx.createGain(); s.buffer = noise(q.ctx); s.loop = true; b.type = 'lowpass'; a.gain.value = 0; s.connect(b).connect(a).connect(q.out); s.start(); hum = { a, b }; } hum.a.gain.setTargetAtTime(g, q.ctx.currentTime, 0.4); hum.b.frequency.setTargetAtTime(f, q.ctx.currentTime, 0.4); };
  const speak = t => { const A = APP.audio, S = window.speechSynthesis; if (!S || !A?.on || A.vol.all * A.vol.trains < 0.02) return; S.cancel(); const u = new SpeechSynthesisUtterance(t), L = S.getVoices(); u.voice = L.find(x => /en.AU/i.test(x.lang)) || L.find(x => /^en/i.test(x.lang)) || null; u.volume = Math.min(1, A.vol.all * A.vol.trains * 1.2); u.rate = 0.95; S.speak(u); };

  // ---- what every control does. [what the mouse shows, what happens, is its lamp lit, the circuit breaker it needs]
  const man = C => APP.drive?.now?.T === C.T ? C.T.man : null, sw = (k, a, b) => C => { C.s[k] = C.s[k] ? 0 : 1; C.lights?.(); return C.s[k] ? a : b; };
  const doorSide = side => C => { const m = man(C), T = C.T; if (!m) return T.state === 'dwell' ? 'The train opens its doors by itself. Press START to take the controls' : 'The doors stay shut while the train moves'; if (T.state === 'dwell' && !m.open && T.doorSide && T.doorSide !== side) return 'The platform is on the other side'; APP.drive.doors(); return m.open ? 'Doors open' : T.state === 'dwell' ? 'Doors closing' : 'Stop at a platform first'; };
  const start = C => C.back ? 'This is the guard’s cab. Drive from the front cab' : man(C) ? (C.s.neutral ? 'Set DIRECTION to forward first' : 'You are driving. Push the power handle') : APP.drive?.grab?.(C.T) ? 'You have the controls' : 'The train drives itself to the next station first';
  const call = who => C => { bell(2); radio(C.s, who === 'guard' ? 'CALLING GUARD' : 'CALLING CONTROL', 2.2); C.s.later = [1.9, () => { if (who === 'guard') { bell(2); radio(C.s, 'GUARD: ALL OK'); } else { hiss(0.25, 0.12, 1800); tone(880, 0.12, 0.08); const l = C.q?.late > 90 ? Math.round(C.q.late / 60) + ' MIN LATE' : 'ON TIME'; radio(C.s, 'RUN ' + C.T.run + ' ' + l); } }]; return who === 'guard' ? 'You rang the guard' : 'You called train control'; };
  const dial = n => C => { tone(600 + n * 55, 0.12, 0.08); C.s.dial = (C.s.dial + n).slice(-6); radio(C.s, 'DIAL ' + C.s.dial, 12); return 'Radio number ' + C.s.dial; };
  const look = y => C => { APP.views.lookTo(y); return y > 0 ? 'Looking out on the left' : 'Looking out on the right'; };
  const test = [ 'Light every lamp for three seconds', C => { C.s.test = 3; tone(1200, 0.4, 0.07, 'square'); return 'Lamp test'; }, C => C.s.test > 0];
  const reset = ['Clear a fault after the train has stopped', C => { const m = man(C); if (m?.trip && C.T.v > 0) return 'Stop the train first'; if (m) { m.trip = false; } C.s.trip = C.s.alarm = 0; return 'Faults cleared'; }, C => C.s.trip > 0];
  const F = {
    'CAB LIGHT': ['Cab light on or off', C => { C.s.cab = C.s.cab == null ? (env.night > 0.4 ? 0 : 1) : C.s.cab ? 0 : 1; return C.s.cab ? 'Cab light on' : 'Cab light off'; }, C => C.s.cab ?? env.night > 0.4, 'LIGHTS'],
    'DESK LIGHT': ['Reading lamp on or off', sw('desk', 'Reading lamp on', 'Reading lamp off'), C => C.s.desk, 'LIGHTS'],
    LIGHTS: ['Lights in the passenger area', sw('saloon', 'Passenger lights on', 'Passenger lights off'), C => C.s.saloon, 'LIGHTS'],
    'AIR CON': ['Air conditioning on or off', sw('air', 'Air conditioning on', 'Air conditioning off'), C => C.s.air, 'AIR CON'],
    FAN: ['Cab fan on or off', sw('fan', 'Fan on', 'Fan off'), C => C.s.fan, 'FANS'], HEATER: ['Cab heater on or off', sw('heat', 'Heater on', 'Heater off'), C => C.s.heat, 'FANS'],
    DEMIST: ['Warm air that keeps the windscreen clear', sw('demist', 'Demister on', 'Demister off. The glass will mist up'), C => C.s.demist, 'DEMIST'],
    WIPER: ['Wiper: off, slow, fast', C => { C.s.wiper = (C.s.wiper + 1) % 3; return ['Wiper off', 'Wiper slow', 'Wiper fast'][C.s.wiper]; }, C => C.s.wiper, 'WIPER'], WASHER: ['Spray water on the windscreen and wipe it', C => { C.s.wash = 3.4; hiss(0.7, 0.12, 4200); C.U.glass.spray(); return 'Washing the windscreen'; }, C => C.s.wash > 0, 'WIPER'],
    BLIND: ['Sun blind: up, half, down', C => { C.s.blind = (C.s.blind + 1) % 3; return ['Blind up', 'Blind half down', 'Blind down'][C.s.blind]; }, C => C.s.blind],
    HEADLIGHT: ['Headlights on or off', sw('head', 'Headlights on', 'Headlights off'), C => C.s.head, 'HEADLTS'], DIM: ['Headlights bright or dim', sw('dim', 'Headlights dim', 'Headlights bright'), C => C.s.dim, 'HEADLTS'], TAIL: ['Red lights at the back of the train', sw('tail', 'Tail lights on', 'Tail lights off'), C => C.s.tail, 'TAIL'], MARKER: ['Small white lights at the front', sw('mark', 'Marker lights on', 'Marker lights off'), C => C.s.mark, 'MARKER'], SIGNS: ['Destination signs on or off', sw('signs', 'Signs on', 'Signs off'), C => C.s.signs, 'SIGNS'],
    HORN: ['Sound the horn', C => { APP.audio?.horn?.(C.T, false); return 'Horn'; }, C => C.hold, 'HORN'], BELL: ['Ring the bell in the guard’s cab', () => { bell(1); return 'Bell'; }, () => 0],
    'SIDE L': ['Look out of the left window', look(1.15), () => 0], 'SIDE R': ['Look out of the right window', look(-1.15), () => 0], SEAT: ['Seat: low, middle, high', C => { C.s.seat = C.s.seat === 0 ? 1 : C.s.seat === 1 ? -1 : 0; hiss(0.4, 0.08, 900); return ['Seat low', 'Seat in the middle', 'Seat high'][C.s.seat + 1]; }, () => 0],
    TEST: test, 'LAMP TEST': test, LAMPS: test, RESET: reset, START: ['Take the controls of this train', start, C => !!man(C)], READY: ['Take the controls of this train', start, C => !!man(C)], STOP: ['Give the controls back to the computer', C => { if (!man(C)) return 'The train is driving itself'; APP.drive.stop(); return 'The train drives itself again'; }, C => !man(C)],
    'DOORS L': ['Doors on the left side', doorSide(1), C => C.T.doorSide === 1 && C.T.door > 0.02, 'DOORS L'], 'DOORS R': ['Doors on the right side', doorSide(-1), C => C.T.doorSide === -1 && C.T.door > 0.02, 'DOORS R'], CLOSE: ['Close the doors', C => { const m = man(C); if (!m) return 'The train closes its doors by itself'; if (!m.open) return 'The doors are shut'; APP.drive.doors(); return 'Doors closing'; }, C => !(C.T.door > 0.02)],
    RADIO: ['Call train control', call('control'), C => C.s.radioT > 0, 'RADIO'], HELP: ['Call train control', call('control'), () => 0, 'RADIO'], CALL: ['Call the guard', call('guard'), () => 0, 'RADIO'], GUARD: ['Call the guard', call('guard'), () => 0, 'RADIO'], CLEAR: ['Clear the radio screen', C => { C.s.radioT = 0; C.s.dial = ''; return 'Radio cleared'; }, () => 0, 'RADIO'],
    PA: ['Tell the passengers the next stop', C => { const st = C.T.R.stop(C.T.si), n = st?.name || C.T.dest.slice(3); tone(784, 0.35, 0.09); tone(587, 0.5, 0.09, 'sine', 0.28); setTimeout(() => speak((C.T.state === 'dwell' ? 'This is ' : 'The next stop is ') + n), 700); return (C.T.state === 'dwell' ? 'To the passengers: this is ' : 'To the passengers: the next stop is ') + n; }, () => 0, 'PA'],
    ALARM: ['Alarm buzzer on or off', sw('alarm', 'Alarm on', 'Alarm off'), C => C.s.alarm],
    PANTO: ['Raise or lower the arm on the roof that takes power from the wire', C => { C.s.panto = C.s.panto ? 0 : 1; tone(90, 0.3, 0.2, 'triangle', 0.5); hiss(0.6, 0.1, 700); return C.s.panto ? 'Arm up. The train has power' : 'Arm down. No power for the motors'; }, C => C.s.panto, 'PANTO'], 'PANTO UP': ['Raise the arm on the roof', C => { C.s.panto = 1; hiss(0.6, 0.1, 700); return 'Arm up. The train has power'; }, C => C.s.panto, 'PANTO'], DOWN: ['Lower the arm on the roof', C => { C.s.panto = 0; hiss(0.6, 0.1, 700); return 'Arm down. No power for the motors'; }, C => !C.s.panto, 'PANTO'],
    TRIP: ['Switch the motors off', C => { C.s.trip = 1; tone(70, 0.25, 0.25, 'square'); return 'Motors off. Press RESET to switch them on again'; }, C => C.s.trip], ISOLATE: ['Switch the motors off or on', C => { C.s.trip = C.s.trip ? 0 : 1; tone(70, 0.25, 0.25, 'square'); return C.s.trip ? 'Motors off' : 'Motors on'; }, C => C.s.trip], FAULT: ['Show what is wrong', C => faults(C) || 'No faults', C => !!faults(C)],
    SAND: ['Blow sand on the rails for more grip', C => { C.s.sand = 5; hiss(1.6, 0.2, 5200); return 'Sand on the rails: stronger grip for five seconds'; }, C => C.s.sand > 0, 'SAND'], PUMP: ['Pump air for the brakes', C => { C.s.pump = 6; return 'Air pump running'; }, C => C.s.pump > 0, 'PUMP'], AIR: ['Pump air for the brakes', C => { C.s.pump = 6; return 'Air pump running'; }, C => C.s.pump > 0, 'PUMP'],
    PARK: ['Parking brake on or off', C => { if (C.T.v > 0.3 && !C.s.park) return 'Stop the train first'; C.s.park = C.s.park ? 0 : 1; hiss(0.9, 0.2, 3000); return C.s.park ? 'Parking brake on' : 'Parking brake off'; }, C => C.s.park],
    DIRECTION: ['Forward or neutral', C => { if (C.T.v > 0.3 && !C.s.neutral) return 'Stop the train first'; C.s.neutral = C.s.neutral ? 0 : 1; return C.s.neutral ? 'Neutral: the power handle does nothing' : 'Forward'; }, C => !C.s.neutral],
    'SPEED SET': ['Keep the speed you have now', C => { const m = man(C); if (!m) return 'Press START to take the controls first'; m.hold = m.hold == null ? C.T.v : null; return m.hold == null ? 'Speed set off' : 'Keeping ' + Math.round(m.hold * 3.6) + ' km/h. Move a handle to end it'; }, C => man(C)?.hold != null],
    CAMERA: ['Look at the passenger area', C => { APP.views.peep(); return 'The passenger area'; }, () => 0, 'CAMERAS'], 'EMERGENCY STOP': ['Emergency brake', C => { if (C.back) return 'This works in the front cab'; if (!man(C) && !APP.drive?.grab?.(C.T)) return 'The train drives itself to the next station first'; APP.drive.notch(-5); hiss(1.8, 0.3, 2400); return 'Emergency brake'; }, () => 0],
    OK: ['Call the number you typed', C => { if (!C.s.dial) return 'Type a number first'; const n = C.s.dial; C.s.dial = ''; bell(2); radio(C.s, 'CALLING ' + n, 3); C.s.later = [2.8, () => { tone(440, 0.5, 0.07); radio(C.s, 'NO ANSWER', 4); }]; return 'Calling ' + n; }, () => 0, 'RADIO'],
    C: ['Clear the number', C => { C.s.dial = ''; C.s.radioT = 0; return 'Number cleared'; }, () => 0, 'RADIO'], SPARE: ['Not connected', () => 'This one is not connected to anything', () => 0],
    DOOR: ['Go into the passenger area', C => { APP.views.set('walk'); return 'Walk with W A S D'; }, () => 0], PEEPHOLE: ['Look through the peephole', () => { APP.views.peep(); return ''; }, () => 0],
  };
  F['PARK BRK'] = F.PARK; F.RELEASE = ['Release the brakes', C => { C.s.park = 0; const m = man(C); if (m && m.notch < 0 && !m.trip) APP.drive.notch(0); hiss(0.8, 0.2, 3000); return 'Brakes released'; }, () => 0]; F.HOLD = ['Hold the train with the brake', C => { const m = man(C); if (!m) return 'Press START to take the controls first'; APP.drive.notch(Math.min(m.notch, -2)); return 'Brake 2'; }, C => (C.q?.notch || 0) < 0 && C.T.v < 0.2]; F.DESK = F['DESK LIGHT']; F.SALOON = F.LIGHTS; F.HEADLT = F.HEADLIGHT; F.CAMERAS = F.CAMERA;
  for (let i = 0; i < 10; i++) F[i] = ['Radio number ' + i, dial(i), () => 0, 'RADIO'];
  const faults = C => { const m = man(C), L = []; if (C.s.trip) L.push('motors switched off'); if (!C.s.panto) L.push('arm on the roof is down'); if (C.s.park) L.push('parking brake on'); if (C.s.neutral) L.push('in neutral'); if (m?.trip) L.push('stopped at a red signal'); const b = Object.keys(C.s.br).filter(k => C.s.br[k]); if (b.length) L.push('breaker off: ' + b.join(', ').toLowerCase()); return L.length ? 'Faults: ' + L.join('; ') : ''; };
  const BR = { 'BRAKE 1': 0, 'BRAKE 2': 0, 'POWER 1': 1, 'POWER 2': 1 };

  // ---- pressing
  let cur = null, hot = null, down = null;      // cur: { T, c, U, s, back, q }
  const ok = e => cur && (APP.views.now === 'cab' || APP.views.now === 'guard') && APP.views.mode !== 'cine' && !APP.views.peeping && e.target === canvas && !document.body.classList.contains('menu-open');
  // The train and the eye move one after the other within a frame. The mouse is compared with the last finished picture, where both belong together: kept here as it is drawn
  const toScreen = new M4(), eyeIn = new V3(); let drawn = null;
  const old = APP.scene.onBeforeRender; APP.scene.onBeforeRender = function (r, s, cam, t) { old?.call(this, r, s, cam, t); if (cam !== camera || !cur) return; const W = cur.c.matrixWorld; toScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(W); eyeIn.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(m6.copy(W).invert()); drawn = cur.c; };
  const pick = (x, y) => {
    if (drawn !== cur.c) return null; const R = canvas.getBoundingClientRect(); let b = null, bd = 1e9; const px = R.height / 2 / Math.tan(camera.fov * Math.PI / 360);
    for (const h of cur.U.hot) { const d = v2.copy(h.p).sub(eyeIn), L = d.length(); if (h.n.dot(d) > 0) continue; v.copy(h.p).applyMatrix4(toScreen); if (v.z > 1) continue; const e = Math.hypot((v.x + 1) / 2 * R.width + R.left - x, (1 - v.y) / 2 * R.height + R.top - y), r = Math.max(9, h.size * px / L * 1.25) * (h === hot ? 1.2 : 1);      // (the one already under the mouse holds on a little)
      if (e < r && e / r * L < bd) { bd = e / r * L; b = h; } }
    return b;
  };
  const m6 = new M4();
  const press = h => {
    const C = cur, s = C.s; click(); h.push = 0.16;
    if (h.kind === 'breaker') { const on = s.br[h.name]; if (h.name === 'SPARE') return tell('This one is not connected to anything'); s.br[h.name] = !on; if (BR[h.name] != null) { if (BR[h.name]) s.trip = on ? 0 : 1; } C.lights(); return tell(`${on ? 'On' : 'Off'}: ${h.name.toLowerCase()}`); }
    const f = F[h.name]; if (!f) return tell('This one is not connected to anything'); if (f[3] && s.br[f[3]]) return tell('No power. Its breaker is off, on the wall behind you'); const t = f[1](C); if (t) tell(t); else say.hidden = true; h.step = (h.step || 0) + 1;
  };
  K.press = n => { const h = cur?.U.hot.find(q => q.name === n && q.kind !== 'breaker'); if (h) press(h); return say.textContent; };
  let hornT = 0;
  addEventListener('pointerdown', e => { if (e.button || !ok(e)) return; const h = pick(e.clientX, e.clientY); if (!h) return; e.stopImmediatePropagation(); e.preventDefault(); down = h; if (h.name === 'HORN' && h.kind !== 'breaker' && !cur.s.br.HORN) { cur.hold = 1; click(); h.push = 9; const T = cur.T; hornT = setTimeout(() => { hornT = 0; APP.audio?.horn?.(T, true); tell('Horn'); }, 260); } else press(h); }, true);
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { if (down?.name === 'HORN' && cur) { down.push = 0.05; cur.hold = 0; if (hornT) { clearTimeout(hornT); hornT = 0; APP.audio?.horn?.(cur.T, false); tell('Horn'); } } down = null; }, true);
  let mv = null; addEventListener('pointermove', e => { mv = e.pointerType === 'mouse' && !e.buttons ? e : null; }, true);

  // ---- every frame in the cab (called by src/views.js)
  const m4 = new M4(), m5 = new M4(), q0 = new THREE.Quaternion(), ax = new V3(0, 0, 1), col = new THREE.Color(), sc = new V3(), ps = new V3();
  const paintCaps = (C, dt) => {
    const { U, s } = C, day = 1 - 0.72 * Math.max(env.night, APP.tunnelDark || 0); for (const h of U.hot) {
      if (!h.mesh) continue; h.push = Math.max(0, (h.push || 0) - dt); const f = F[h.name], dead = h.kind !== 'breaker' && f?.[3] && s.br[f[3]], on = h.kind === 'breaker' ? !s.br[h.name] : s.test > 0 || f && !dead && !!f[2](C), dn = h.push > 0 ? 1 : 0, key = (on ? 1 : 0) + dn * 2 + (h.step || 0) * 4 + Math.round(day * 12) * 1e5; if (h.was === key) continue; h.was = key;
      if (h.kind === 'knob') { q0.setFromAxisAngle(ax, h.turn + ((h.step || 0) % 2 ? 1.15 : 0)); m4.compose(ps.set(0, 0, 0), q0, sc.set(h.r, h.r, h.r)).premultiply(h.M); h.mesh.setMatrixAt(h.i, m4); h.mesh2.setMatrixAt(h.i, m4); h.mesh2.setColorAt(h.i, col.set(on && f?.[2] ? 0xffffff : 0xb4bcc2).multiplyScalar(day)); h.mesh2.instanceMatrix.needsUpdate = h.mesh2.instanceColor.needsUpdate = true; }
      else if (h.kind === 'breaker') { m4.makeScale(h.w, h.h, h.d).setPosition(0, on ? 0.008 : -0.008, 0).premultiply(h.M); h.mesh.setMatrixAt(h.i, m4); h.mesh.setColorAt(h.i, col.set(on ? 0xe8ecee : 0xd0281f).multiplyScalar(day)); }
      else { m4.makeScale(h.w, h.h, h.d).setPosition(0, 0, dn ? -0.004 : 0).premultiply(h.M); h.mesh.setMatrixAt(h.i, m4); col.set(LITC[h.col] ?? 0xf4f0dc); if (on) col.multiplyScalar(1.15); else col.multiplyScalar(0.3 * day).lerp(new THREE.Color(0x3a3f43).multiplyScalar(day), 0.35); h.mesh.setColorAt(h.i, col); }
      h.mesh.instanceMatrix.needsUpdate = true; if (h.mesh.instanceColor) h.mesh.instanceColor.needsUpdate = true;
    }
  };
  K.eye = T => (states.get(T)?.seat || 0) * 0.11;
  K.frame = (c, T, q, dt, back) => {
    const U = c.userData.U, s = state(T); if (!cur || cur.c !== c || cur.T !== T) { cur = { T, c, U, s, back }; for (const h of U.hot) h.was = null; cur.lights = () => { T.model.lit = { head: s.head && !s.br.HEADLTS, dim: s.dim, tail: s.tail && !s.br.TAIL, mark: s.mark && !s.br.MARKER, signs: s.signs && !s.br.SIGNS }; T.model.setLights(); T.noLights = !s.saloon || s.br.LIGHTS; }; U.glass.clear(); }
    cur.back = back; cur.q = q; cur.seen = performance.now(); q.cab = s; const m = man(cur), dk = Math.max(env.night, APP.tunnelDark || 0);
    for (const k of ['wash', 'test', 'sand', 'pump', 'radioT']) if (s[k] > 0) s[k] = Math.max(0, s[k] - dt); if (s.later && (s.later[0] -= dt) <= 0) { const f = s.later[1]; s.later = null; f(); }
    // air for the brakes: used by braking, filled again by the pump
    s.mr = clamp(s.mr - (q.notch < 0 ? 2.2 : 0.35) * dt, 480, 900); if (s.mr < 720 && !s.br.PUMP) s.pump = Math.max(s.pump, 5); if (s.pump > 0 && !s.br.PUMP) { s.mr = Math.min(900, s.mr + 26 * dt); if ((s.pk = (s.pk || 0) - dt) < 0) { s.pk = 0.11; tone(62, 0.09, 0.07, 'triangle'); } }
    if (m) { m.cut = !s.panto || s.trip || s.park || s.neutral || s.br.PANTO; m.sand = s.sand; if (s.park && T.v > 0) T.v = 0; if (m.cut && m.notch > 0 && (s.cutT = (s.cutT || 0) - dt) < 0) { s.cutT = 4; tell('No power. ' + (faults(cur) || 'Check the breakers on the wall behind you')); } if (m.hold != null && T.state === 'run') { const n = clamp(Math.round((m.hold - T.v) * 3 + 0.4), -3, 5); if (n !== m.notch) m.notch = n; } }
    // sounds that go on
    const fan = (s.fan && !s.br.FANS ? 0.012 : 0) + (s.air && !s.br['AIR CON'] ? 0.02 : 0) + (s.heat && !s.br.FANS ? 0.014 : 0); if (fan !== s.fg) { s.fg = fan; s.fgT = 0; } if ((s.fgT = (s.fgT || 0) - dt) < 0) { s.fgT = 1; humTo(fan, 260 + fan * 9000); } if (s.alarm && (s.bz = (s.bz || 0) - dt) < 0) { s.bz = 0.5; tone(920, 0.24, 0.06, 'square'); } if (q.warn && (s.bw = (s.bw || 0) - dt) < 0) { s.bw = 1.1; tone(1250, 0.16, 0.05, 'square'); }
    // lamps and lights
    const test = s.test > 0, bl = q.t % 0.8 < 0.45; for (const [k, x] of [['doors', q.doors], ['vigil', q.vigil && bl], ['warn', (q.warn || s.alarm) && bl]]) { const l = U.lamps[k]; if (l) { const on = test || !!x; if (l.on !== on) { l.on = on; l.m.color.copy(on ? l.c : l.off); } } }
    const cabOn = !s.br.LIGHTS && (s.cab ?? (dk > 0.4 ? 1 : 0)), base = 0.02 + (cabOn ? 0.06 + 0.1 * dk : 0.02 * dk); for (const x of c.userData.mats) x.emissiveIntensity = base + (s.desk && !s.br.LIGHTS && x.userData.desk ? 0.1 + 0.12 * dk : 0); if (U.glow) U.glow.emissiveIntensity = cabOn ? 0.5 + 0.5 * dk : 0.02; if (U.bulb) U.bulb.emissiveIntensity = s.desk && !s.br.LIGHTS ? 1.4 : 0.02;
    for (const x of U.screens) { const on = !s.br.SCREENS; if (x.on !== on) { x.on = on; x.m.color.setScalar(on ? 1 : 0.02); } }
    // wiper, blind, the water on the glass
    const run = !s.br.WIPER && (s.wash > 0 ? 2 : s.wiper); if (run) { s.ph = (s.ph || 0) + dt * (run === 2 ? 5.4 : 3.1); } else if (s.ph) { const e = Math.ceil(s.ph / (2 * Math.PI)) * 2 * Math.PI; s.ph = Math.min(e, s.ph + dt * 4); if (s.ph >= e - 1e-4) s.ph = 0; } const a = 1.32 - 2.1 * (0.5 - 0.5 * Math.cos(s.ph || 0)); U.wiper.rotation.z = a; s.blindY += (s.blind - s.blindY) * Math.min(1, dt * 4); U.blind(s.blindY);
    s.mist = clamp(s.mist + ((s.demist && !s.br.DEMIST ? -0.16 : (APP.weather?.state.rain > 0.05 || APP.weather?.state.fog > 0.15 || dk > 0.5) ? 0.03 : 0.012) * dt), 0, 0.75); U.glass.frame(dt, APP.tunnelDark > 0.5 || back ? 0 : APP.weather?.state.rain || 0, T.v, a, s.ph ? 1 : 0, s.mist);
    paintCaps(cur, dt);
  };
  hooks.tick.push((a, dt) => {
    if (sayT > 0 && (sayT -= dt) <= 0) say.hidden = true; const live = cur && performance.now() - cur.seen < 300 && APP.views.mode !== 'orbit'; if (!live) { if (cur) { cur = null; tip.hidden = say.hidden = true; canvas.style.cursor = ''; if (hum && au()) hum.a.gain.setTargetAtTime(0, au().ctx.currentTime, 0.2); } return; }
    if (!mv) { if (!tip.hidden) tip.hidden = true; return; } const h = ok(mv) ? pick(mv.clientX, mv.clientY) : null; if (h !== hot) { hot = h; canvas.style.cursor = h ? 'pointer' : ''; } if (tip.hidden === !!h) tip.hidden = !h;
    if (h) { const f = F[h.name], t = (h.kind === 'breaker' ? 'Breaker: ' + h.name.toLowerCase() : f ? f[0] : 'Not connected'); if (tip.textContent !== t) tip.textContent = t; tip.style.transform = `translate(${Math.min(innerWidth - 240, mv.clientX + 14)}px, ${mv.clientY + 18}px)`; }
  });
  K.names = () => cur?.U.hot.map(h => [h.kind, h.name, !!F[h.name]]); return K;
}
