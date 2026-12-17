// Sound: real recordings (see sounds/CREDITS.md). Trains, horns, doors and crossing bells are heard from where they are; traffic, crowds, stations, birds and the city follow the place being looked at.
import * as THREE from 'three';
import { LITE, TOUCH } from './device.js';
const LOOPS = { roll: 8.5, motor: 2.03, squeal: 13.1, inside: 37, bell: 1.725, station: 46, crowd: 39, traffic: 54, motorway: 40, city: 55, birds: 56, rain: 24, rain_heavy: 24 }, PAD = 0.25;
const SHOTS = ['horn_short', 'horn_long', 'doors_open', 'doors_close', 'chime', 'depart', 'arrive'], THUNDER = ['thunder1', 'thunder2', 'thunder3', 'thunder4', 'thunder5'];
export const VOLUMES = [['all', 'All sound', 0.8], ['trains', 'Trains and stations', 0.9], ['horns', 'Train horns', 0.7], ['city', 'City and traffic', 0.7], ['people', 'Crowds', 0.6], ['weather', 'Rain and thunder', 0.8]];

export function buildAudio(APP) {
  const { camera, controls, env, hooks, hAt } = APP, V3 = THREE.Vector3, sim = APP.sim, life = APP.life;
  const A = { on: true, ready: false, vol: Object.fromEntries(VOLUMES.map(v => [v[0], v[2]])), played: {} };
  let ctx = null, bus = {}, buf = {}, out = null, muffle = null, beds = {}, voices = [], bells = [], jets = [];
  const ear = new V3(), fwd = new V3(), tmp = new V3(), tmp2 = new V3(), Q = new THREE.Quaternion(), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const to = (p, v, t = 0.12) => p.setTargetAtTime(v, ctx.currentTime, t);

  // ---- set up at the first click or key: browsers do not allow sound before that
  const load = async n => { const r = await fetch(new URL('../sounds/' + n + '.mp3', import.meta.url)); if (!r.ok) throw new Error(n + ' ' + r.status); buf[n] = await ctx.decodeAudioData(await r.arrayBuffer()); };
  const loopNode = (n, dest) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[n]; s.loop = true; const skip = Math.max(0, (buf[n].duration - LOOPS[n]) / 2 - PAD); s.loopStart = PAD + skip; s.loopEnd = s.loopStart + LOOPS[n]; g.gain.value = 0; s.connect(g).connect(dest); s.start(0, s.loopStart + Math.random() * LOOPS[n] * 0.9); return { s, g: g.gain, r: s.playbackRate }; };
  const place3 = (ref, dest) => { const p = ctx.createPanner(); p.panningModel = LITE ? 'equalpower' : 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = 1; p.connect(dest); return p; };
  const move = (p, v) => { if (p.positionX) { to(p.positionX, v.x, 0.04); to(p.positionY, v.y, 0.04); to(p.positionZ, v.z, 0.04); } else p.setPosition(v.x, v.y, v.z); };
  async function start() {
    if (ctx) { if (ctx.state !== 'running' && !document.hidden) ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { ctx = new C({ sampleRate: LITE ? 24000 : 32000 }); } catch (e) { ctx = new C(); }
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.01; comp.release.value = 0.3; out = ctx.createGain(); out.gain.value = 0; out.connect(comp).connect(ctx.destination);
    muffle = ctx.createBiquadFilter(); muffle.type = 'lowpass'; muffle.frequency.value = 14000; muffle.Q.value = 0.3; muffle.connect(out);      // everything outside, as heard from inside a train
    for (const k of ['trains', 'horns', 'city', 'people', 'weather']) { const g = bus[k] = ctx.createGain(); g.connect(muffle); } bus.own = ctx.createGain(); bus.own.connect(out); volumes();
    if (ctx.state !== 'running') ctx.resume();
    for (const group of [['city', 'traffic', 'motorway', 'birds', 'crowd', 'station'], ['roll', 'motor', 'squeal', 'inside', 'bell'], ['rain', 'rain_heavy'], SHOTS, THUNDER]) {
      await Promise.all(group.map(n => load(n).catch(e => console.warn('sound not loaded', e.message))));
      for (const n of group) if (buf[n]) { if (['city', 'traffic', 'motorway', 'birds'].includes(n)) beds[n] = loopNode(n, bus.city); else if (n.startsWith('rain')) beds[n] = loopNode(n, bus.weather); else if (n === 'crowd') beds[n] = loopNode(n, bus.people); else if (n === 'station') beds[n] = loopNode(n, bus.trains); else if (n === 'inside') beds[n] = loopNode(n, bus.own); }
      if (buf.roll && buf.motor && !voices.length) for (let i = 0; i < (LITE ? 3 : 5); i++) { const p = place3(14, bus.trains), v = { p, T: null, roll: loopNode('roll', p), motor: loopNode('motor', p), squeal: buf.squeal ? loopNode('squeal', p) : null, at: new V3(), d0: 0 }; voices.push(v); }
      if (buf.bell && !bells.length) for (const X of APP.crossings?.list || []) { const p = place3(16, bus.trains), b = { X, p, b: loopNode('bell', p), was: false }; move(p, tmp.set(X.x, X.y + 3, X.z)); bells.push(b); }
    }
    if (APP.planes) {      // jet engines, made from noise: a deep roar and a whine on top
      const sr = ctx.sampleRate, b = ctx.createBuffer(1, sr * 4, sr), d = b.getChannelData(0); let a = 0, c = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; a = a * 0.985 + w * 0.06; c = c * 0.9 + w * 0.1; d[i] = a * 1.6 + c * 0.45; } const F = sr * 0.25 | 0; for (let i = 0; i < F; i++) { const k = i / F; d[i] = d[i] * k + d[d.length - F + i] * (1 - k); }
      for (let i = 0; i < (LITE ? 1 : 2); i++) { const p = place3(95, bus.city), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), w = ctx.createBufferSource(), wf = ctx.createBiquadFilter(), wg = ctx.createGain(); for (const q of [s, w]) { q.buffer = b; q.loop = true; q.loopEnd = 4 - 0.25; } f.type = 'lowpass'; f.frequency.value = 700; g.gain.value = 0; wf.type = 'bandpass'; wf.Q.value = 7; wf.frequency.value = 2300; wg.gain.value = 0; s.connect(f).connect(g).connect(p); w.connect(wf).connect(wg).connect(p); s.start(); w.start(0, 1.7); jets.push({ p, s, f, g, w, wf, wg, m: null, d0: 0 }); }
    }
    A.ready = true;
  }
  for (const n of ['pointerdown', 'keydown', 'touchend']) addEventListener(n, () => { if (A.on) start(); }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : A.on && ctx.resume(); });
  function volumes() { if (!ctx) return; to(out.gain, A.on ? A.vol.all : 0, 0.15); for (const k of ['trains', 'horns', 'city', 'people', 'weather']) to(bus[k].gain, A.vol[k], 0.1); to(bus.own.gain, A.vol.trains, 0.1); }
  A.cabOut = () => ctx ? { ctx, out: bus.own } : null;
  A.setVolume = (k, v) => { A.vol[k] = v; volumes(); };
  A.toggle = v => { A.on = v; if (v) start(); volumes(); };

  // ---- thunder: after every lightning flash, later and duller the further away it was (sound needs 3 seconds for a kilometre)
  let lastClap = '';
  A.thunder = (km = 0.2 + Math.random() ** 1.5 * 3.2) => {
    const L = THUNDER.filter(n => buf[n] && n !== lastClap); if (!ctx || !A.on || ctx.state !== 'running' || !L.length) return null; const near = km < 0.9 ? L.filter(n => n === 'thunder1' || n === 'thunder3' || n === 'thunder4') : L, n = lastClap = (near.length ? near : L)[Math.random() * (near.length || L.length) | 0];
    const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null; s.buffer = buf[n]; s.playbackRate.value = 0.88 + Math.random() * 0.2; f.type = 'lowpass'; f.frequency.value = Math.max(260, 9000 / (1 + km * km * 3)); g.gain.value = 1.25 / (1 + km * 0.75) * (1 - 0.8 * (APP.tunnelDark || 0));
    s.connect(f).connect(g); if (p) { p.pan.value = (Math.random() - 0.5) * 1.1; g.connect(p).connect(bus.weather); } else g.connect(bus.weather); s.start(ctx.currentTime + km * 2.94); A.played.thunder = (A.played.thunder || 0) + 1; return n;
  };
  if (APP.weather) APP.weather.onFlash = () => A.thunder();

  // ---- one sound, once, at a place
  function play(n, at, gain = 1, { to: b = 'trains', ref = 14, rate = 1, own = false } = {}) {
    A.played[n] = (A.played[n] || 0) + 1; if (!ctx || !buf[n] || !A.on) return null; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[n]; s.playbackRate.value = rate; g.gain.value = gain;
    if (own) s.connect(g).connect(b === 'horns' ? (bus.hornIn ||= (() => { const h = ctx.createGain(); h.gain.value = 0.5; h.connect(bus.horns); return h; })()) : bus.own);
    else { if (at.distanceTo(ear) > ref * 80) return null; const p = place3(ref, bus[b]); move(p, at); s.connect(g).connect(p); s.onended = () => p.disconnect(); }
    s.start(); return s;
  }
  const nose = (T, v) => { const c = T.model.cars[0]; return c.obj.localToWorld(v.set(0, 3, c.len / 2)); };
  A.horn = (T, long) => { if (!T) return; const inside = T === APP.follow && ['cab', 'seat', 'walk', 'guard'].includes(APP.views?.now) && APP.views.mode !== 'orbit'; play(long ? 'horn_long' : 'horn_short', nose(T, tmp2), 1, { to: 'horns', ref: 45, rate: T.kind === 'NGR' ? 1.12 : 1, own: inside }); };

  // ---- how much traffic, how many people and how many trees are near
  let slow = 0, park = 0, W = { traffic: 0, motorway: 0, crowd: 0, station: 0, park: 0 }, turn = 0;
  function survey(z) {
    let a = 0, b = 0; for (const v of life.traffic.veh) { const dx = v.x - ear.x, dz = v.z - ear.z, d2 = dx * dx + dz * dz; if (d2 > 48400) continue; const w = (0.35 + v.s / 14) / (1 + d2 / 900); if (v.rd.v > 18) b += w; else a += w; }
    let c = 0, st = 0; const P = life.people, S = P.standing, lev = P.lev; for (let i = turn % 2; i < S.length; i += 2) { const p = S[i], dx = p[0] - ear.x, dz = p[2] - ear.z, d2 = dx * dx + dz * dz; if (d2 > 14400 || p[4] > lev[p[3]]) continue; const w = 2 / (1 + d2 / 120); c += w; if (p[3] === 'platform') st += 2 / (1 + d2 / 900); }
    const L = P.walkers; for (let i = turn++ % 6; i < L.length; i += 6) { const w = L[i], dx = w.x - ear.x, dz = w.zz - ear.z; if (dx > 90 || dx < -90 || dz > 90 || dz < -90 || w.u > lev[w.z]) continue; c += 6 / (1 + (dx * dx + dz * dz) / 120); }
    let g = 0; for (let i = 0; i < 12; i++) { const r = 14 + i * 11, t = i * 2.4; if (APP.green?.inPark(ear.x + Math.cos(t) * r, ear.z + Math.sin(t) * r)) g++; }
    W = { traffic: 1 - Math.exp(-a / 5), motorway: 1 - Math.exp(-b / 5), crowd: 1 - Math.exp(-c / 45), station: 1 - Math.exp(-st / 30), park: g / 12 };
  }

  // ---- each frame
  const seen = new WeakMap(); let last = 0, farHorn = 40;
  function update(dtSim, dt) {
    if (!sim) return; const V = APP.views, now = V && V.mode !== 'orbit' && V.mode !== 'free' ? V.now : null, inside = ['cab', 'seat', 'walk', 'guard'].includes(now), onboard = inside || now === 'front', T0 = onboard ? APP.follow : null, quick = env.rate > 8, still = !env.rate;
    // the listener stands at the camera, but when looking down from high up it is brought close to what is being looked at
    ear.copy(camera.position); let high = 0; if (V?.mode === 'orbit' || !V) { const D = camera.position.distanceTo(controls.target); tmp.copy(controls.target); ear.sub(tmp).multiplyScalar(Math.min(1, 70 / Math.max(1, D))).add(tmp); high = clamp((D - 120) / 1500); }
    else { const y = ear.y - hAt(ear.x, ear.z); high = clamp((y - 25) / 300); }
    // events: doors, chimes, trains stopping and leaving, horns at crossings
    for (const T of sim.trains) {
      let m = seen.get(T); if (!m) { seen.set(T, m = { door: T.door || 0, shut: true, si: -1, st: T.state, arr: -1 }); continue; } if (quick || still) { m.door = T.door || 0; m.st = T.state; continue; }
      const c = T.model.cars, mid = c[c.length >> 1].obj.position, close = mid.distanceToSquared(ear) < 260 * 260, door = T.door || 0;
      if (close && T.doorSide) { if (door > 0 && m.door === 0) door3(T, 'doors_open'); if (door < m.door && m.shut === false) { door3(T, 'doors_close'); m.shut = true; } if (door > 0.95) m.shut = false; }
      m.door = door; if (T.state === 'run' && m.st === 'dwell' && close) { play('depart', mid, 0.5, { ref: 18 }); if (Math.random() < 0.35) A.horn(T, false); } m.st = T.state;
      if (T.state === 'run' && T.R.stop(T.si)) { const sd = T.R.stopD(T.si), left = sd - T.d; if (left < 320 && left > 60 && m.si !== T.si) { m.si = T.si; T.R.pos(sd - T.len / 2, tmp2); tmp2.y += 4; if (tmp2.distanceTo(ear) < 220) play('chime', tmp2, 0.8, { ref: 22 }); } if (left < 150 && left > 30 && m.arr !== T.si && T.v > 4 && T.d > 0) { m.arr = T.si; T.R.pos(sd - 30, tmp2); if (tmp2.distanceTo(ear) < 260) play('arrive', tmp2, 0.45, { ref: 18 }); } }
    }
    if (!quick && !still) {
      for (const b of bells) { const on = b.X.on > 0; if (on && !b.was) b.horn = 2.2; b.was = on; if (b.horn > 0 && (b.horn -= dt) <= 0) { const T = sim.trains.filter(t => t.model.cars[0].obj.visible).sort((p, q) => Math.hypot(p.model.cars[0].obj.position.x - b.X.x, p.model.cars[0].obj.position.z - b.X.z) - Math.hypot(q.model.cars[0].obj.position.x - b.X.x, q.model.cars[0].obj.position.z - b.X.z))[0]; if (T && T.v > 3) A.horn(T, true); } }
      if ((farHorn -= dt) < 0) { farHorn = 45 + Math.random() * 90; const L = (APP.openTrains?.() || []).filter(t => t.v > 8); if (L.length) A.horn(L[(Math.random() * L.length) | 0], Math.random() < 0.6); }
    }
    if (!ctx || !A.on || ctx.state !== 'running') return; last += dt; if (last < 0.05) return; const step = last; last = 0;
    // listener
    camera.getWorldDirection(fwd); const l = ctx.listener; if (l.positionX) { for (const [k, v] of [['X', 'x'], ['Y', 'y'], ['Z', 'z']]) { to(l['position' + k], ear[v], 0.04); to(l['forward' + k], fwd[v], 0.05); } const up = tmp.set(0, 1, 0).applyQuaternion(camera.quaternion); to(l.upX, up.x, 0.05); to(l.upY, up.y, 0.05); to(l.upZ, up.z, 0.05); } else { l.setPosition(ear.x, ear.y, ear.z); const up = tmp.set(0, 1, 0).applyQuaternion(camera.quaternion); l.setOrientation(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z); }
    if ((slow -= step) <= 0) { slow = 0.3; survey(); }
    const open = T0 && T0.door > 0.3 ? 1 : 0, tun = APP.tunnelDark || 0, night = env.night || 0, shut = inside && !open; to(muffle.frequency, shut ? 700 : inside ? 5000 : 14000, 0.25);
    const place = (shut ? 0.4 : 1) * (1 - 0.92 * tun), set = (n, v, t = 0.5) => { if (beds[n]) to(beds[n].g, v, t); };
    set('city', (0.16 + 0.5 * high) * (1 - 0.35 * night) * place); set('traffic', W.traffic * 0.75 * (1 - 0.55 * high) * place); set('motorway', W.motorway * 0.8 * (1 - 0.45 * high) * place);
    set('birds', (0.1 + 0.75 * W.park) * Math.pow(1 - night, 2) * (1 - 0.7 * high) * (1 - 0.5 * W.traffic) * (1 - (env.rain || APP.weather?.state?.rain || 0)) * place);
    set('crowd', W.crowd * 0.75 * (1 - 0.8 * high) * (inside && !open ? 0.5 : 1) * (1 - 0.6 * tun)); set('station', W.station * 0.9 * (1 - 0.7 * high) * (shut ? 0.45 : 1));
    // rain: the soft recording first, the downpour over it as the rain gets heavier or a storm comes; on the roof of a train it is heard inside too
    const ws = APP.weather?.state || {}, wet = clamp(ws.rain || 0), pour = clamp((wet - 0.35) / 0.5 + 0.35 * (ws.storm || 0) * (wet > 0.05 ? 1 : 0)), air = (1 - 0.45 * high) * (1 - 0.95 * tun) * (shut ? 1.3 : 1);
    set('rain', Math.min(1, wet * 2.6) * (1 - 0.6 * pour) * 0.9 * air, 0.9); set('rain_heavy', pour * 0.95 * air, 1.2);
    const v0 = T0 ? T0.v : 0; set('inside', T0 && !still ? (0.1 + 0.75 * clamp(v0 / 22)) * (1 + 0.5 * tun) * (inside ? 1 : 0.6) : 0, 0.2); if (beds.inside) to(beds.inside.r, 0.8 + 0.4 * clamp(v0 / 28), 0.3);
    // the nearest trains
    const L = []; for (const T of sim.trains) { let b = 1e12, bc = null; for (const c of T.model.cars) if (c.obj.visible) { const d = c.obj.position.distanceToSquared(ear); if (d < b) { b = d; bc = c; } } if (bc && b < 640000) L.push([b, T, bc]); } L.sort((a, b) => a[0] - b[0]); L.length = Math.min(L.length, voices.length);
    for (const v of voices) if (v.T && !L.some(q => q[1] === v.T)) { v.T = null; to(v.roll.g, 0, 0.1); to(v.motor.g, 0, 0.1); if (v.squeal) to(v.squeal.g, 0, 0.1); }
    for (const [d2, T, c] of L) {
      let v = voices.find(q => q.T === T); if (!v) { v = voices.find(q => !q.T); if (!v) continue; v.T = T; v.d0 = Math.sqrt(d2); }
      tmp.copy(ear).sub(c.obj.position); Q.copy(c.obj.quaternion).invert(); tmp.applyQuaternion(Q); tmp.set(0, 1, clamp(tmp.z, -c.len / 2, c.len / 2)); c.obj.localToWorld(tmp); move(v.p, tmp);      // the nearest point of the train
      const d = tmp.distanceTo(ear), sp = T.v, f = clamp(sp / 20), dop = clamp(1 + (v.d0 - d) / step / 340, 0.9, 1.1), own = T === T0, run = quick || still ? 0 : 1, fade = 1 - 0.5 * high; v.d0 = d;
      to(v.roll.g, run * fade * Math.pow(f, 1.2) * (own ? 0.35 : 1.1), 0.12); to(v.roll.r, (0.72 + 0.5 * f) * dop, 0.12);
      const pull = T.state === 'run' && sp < 16 ? 0.35 + 0.3 * Math.sin(Math.min(1, sp / 16) * Math.PI) : 0.22; to(v.motor.g, run * fade * pull * (own ? 0.8 : 1), 0.25); to(v.motor.r, (0.85 + sp * 0.055) * dop, 0.2);
      if (v.squeal) { const t1 = bend(T); to(v.squeal.g, run * fade * clamp((t1 - 0.0035) * 160) * clamp((sp - 4) / 6) * 0.4, 0.5); to(v.squeal.r, 0.9 + 0.15 * f, 0.4); }
    }
    if (jets.length) {      // the loudest planes
      const PL = APP.planes, u = PL.when(env.minutes, env.day ?? 3)[1], N = []; if (!quick && !still) for (const s of PL.now) { if (!s.on || s.d > 7000) continue; const d = Math.hypot(s.x - ear.x, s.y - ear.y, s.z - ear.z), w = PL.power(s, u); N.push([w / (1 + d / 95), w, d, s]); } N.sort((a, b) => b[0] - a[0]); N.length = Math.min(N.length, jets.length);
      for (const j of jets) if (j.m && !N.some(q => q[3].p === j.m)) { j.m = null; to(j.g.gain, 0, 0.25); to(j.wg.gain, 0, 0.25); }
      for (const [, w, d, s] of N) { let j = jets.find(q => q.m === s.p); if (!j) { j = jets.find(q => !q.m); if (!j) continue; j.m = s.p; j.d0 = d; } move(j.p, tmp.set(s.x, s.y + 3, s.z)); const dop = clamp(1 + (j.d0 - d) / step / 340, 0.75, 1.3); j.d0 = d; const big = s.p.type === 'DH8D' ? 0.7 : 1, dull = 1 / (1 + d / 1500); to(j.g.gain, 1.5 * w * big * place, 0.3); to(j.f.frequency, (350 + 2600 * w) * dull, 0.3); to(j.s.playbackRate, dop, 0.2); to(j.wg.gain, (0.25 + w) * 0.35 * big * dull * dull * place, 0.3); to(j.wf.frequency, (1500 + 1700 * w) * dop * (s.p.type === 'DH8D' ? 0.3 : 1), 0.3); }
    }
    for (const b of bells) to(b.b.g, !quick && !still && b.X.on > 0 ? 0.6 : 0, 0.03);
  }
  const b1 = new V3(), b2 = new V3(), bend = T => { const c = T.model.cars; if (!c[0].obj.visible || !c[1]?.obj.visible) return 0; b1.set(0, 0, 1).applyQuaternion(c[0].obj.quaternion); b2.set(0, 0, 1).applyQuaternion(c[1].obj.quaternion); if (c[1].flip !== c[0].flip && b1.dot(b2) < 0) b2.negate(); return Math.acos(clamp(b1.dot(b2))) / 23; };      // how tight the curve is: radians a metre
  function door3(T, n) { const c = T.model.cars; let b = null, bd = 1e12; for (const q of c) { const d = q.obj.position.distanceToSquared(ear); if (d < bd) { bd = d; b = q; } } play(n, b.obj.localToWorld(tmp2.set(T.doorSide * 1.4, 1.8, 0)), 0.8, { ref: 9, own: T === APP.follow && ['seat', 'walk', 'cab', 'guard'].includes(APP.views?.now) }); }

  // ---- H sounds the horn of the train being followed: a tap is short, held down is long
  let held = 0, done = false; const target = () => APP.follow || (APP.openTrains?.() || []).sort((a, b) => a.model.cars[0].obj.position.distanceToSquared(ear) - b.model.cars[0].obj.position.distanceToSquared(ear))[0];
  const press = () => { if (held) return; done = false; held = setTimeout(() => { done = true; A.horn(target(), true); }, 260); }, release = () => { if (!held) return; clearTimeout(held); held = 0; if (!done) A.horn(target(), false); };
  addEventListener('keydown', e => { if (e.key.toLowerCase() !== 'h' || e.repeat || e.ctrlKey || e.metaKey || document.body.classList.contains('menu-open') || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') return; press(); }); addEventListener('keyup', e => { if (e.key.toLowerCase() === 'h') release(); });
  const hb = document.createElement('button'); hb.textContent = TOUCH ? 'Horn' : 'Horn [H]'; hb.title = 'Sound the train horn. Hold it down for a long one'; hb.onpointerdown = press; hb.onpointerup = hb.onpointercancel = hb.onpointerleave = release; document.querySelector('#views .sp-open')?.after(hb);
  const tb = document.createElement('button'); tb.textContent = 'Sound'; tb.className = 'on'; tb.title = 'Turn all sound on or off. The volumes are in the settings'; tb.onclick = () => { A.toggle(!A.on); tb.classList.toggle('on', A.on); tb.blur(); }; document.getElementById('buttons').appendChild(tb);
  hooks.tick.push(update); A.start = start; A.volumes = VOLUMES; A.debug = () => ({ state: ctx?.state, rate: ctx?.sampleRate, loaded: Object.keys(buf).length, W, beds: Object.fromEntries(Object.entries(beds).map(([k, b]) => [k, +b.g.value.toFixed(3)])), voices: voices.map(v => v.T ? [v.T.R.id, +v.roll.g.value.toFixed(2), +v.motor.g.value.toFixed(2), v.squeal && +v.squeal.g.value.toFixed(2)].join(':') : '-'), played: A.played, ear: ear.toArray().map(Math.round), ctx, out, buf }); return A;
}
