// Driving a car, van, truck, bus or motorbike yourself, and flying a plane yourself.
// ride.js seats the player and draws the inside and the outside views; here are the controls, the engine and gears, the brakes, the steering, the flight, the bar with the speed, and the sounds.
import * as THREE from 'three';
import { extraGround } from './extraground.js';
import { hAt as hAt0, inMap as inMap0 } from './world.js';
import { landAt } from './region.js';

const clamp = THREE.MathUtils.clamp, G = 9.81;
// mass kg, torque Nm, idle and top engine speed, gears, axle ratio, wheel radius m, air drag, braking m/s2, grip sideways m/s2, tightest turn m, engine sound (pulses a turn, roughness)
const CAR = { m: 1500, T: 200, idle: 800, red: 6300, gears: [3.6, 2.05, 1.38, 1.03, 0.82, 0.68], fin: 4.1, r: 0.32, cd: 0.4, br: 8.5, grip: 7.5, turn: 5.2, n: 2, rough: 0.25 };
const SPEC = {
  car: CAR, taxi: CAR, police: { ...CAR, m: 1750, T: 400, red: 6500 }, sport: { ...CAR, m: 1500, T: 450, red: 7200, gears: [3.7, 2.2, 1.52, 1.16, 0.92, 0.74], fin: 3.6, grip: 9, n: 3 },
  old: { ...CAR, m: 1200, T: 140, red: 5400, gears: [3.5, 2.0, 1.35, 1.0], fin: 3.9, br: 6, grip: 6, rough: 0.5 }, ev: { ...CAR, m: 1900, T: 390, idle: 0, red: 15000, gears: [9], fin: 1, ev: true },
  four: { ...CAR, m: 2200, T: 430, idle: 750, red: 4300, gears: [4.0, 2.35, 1.5, 1.14, 0.86, 0.69], fin: 3.6, r: 0.38, cd: 0.62, br: 7.5, grip: 6.3, turn: 6, rough: 0.5 },
  bike: { ...CAR, m: 290, T: 72, idle: 1200, red: 10500, gears: [4.7, 3.4, 2.7, 2.25, 1.95, 1.75], fin: 3.0, r: 0.3, cd: 0.3, br: 8.5, turn: 3.2, n: 1 },
  truck: { ...CAR, m: 11000, T: 1500, idle: 600, red: 2400, gears: [7.6, 4.8, 3.2, 2.2, 1.5, 1.05], fin: 4.3, r: 0.5, cd: 3.4, br: 5.5, grip: 4, turn: 8.5, n: 3, rough: 0.7 },
  bus: { ...CAR, m: 12500, T: 1500, idle: 600, red: 2400, gears: [6.2, 3.7, 2.5, 1.7, 1.2], fin: 4.6, r: 0.5, cd: 3.6, br: 5, grip: 3.6, turn: 9, n: 3, rough: 0.55 },
};
SPEC.work = SPEC.four; SPEC.van = SPEC.ambo = { ...SPEC.four, m: 2300, T: 400, cd: 0.85 }; SPEC.fire = SPEC.truck; SPEC.metro = { ...SPEC.bus, T: 1500, idle: 0, red: 6000, gears: [22], fin: 1, ev: true };
// planes: the speed m/s at which the wings stop carrying it, the top speed low down, the push of the engines m/s2, how quickly it turns, the wheelbase
const FLY = { DH8D: [43, 135, 3.0, 1.15, 14], E190: [48, 155, 3.1, 1.1, 14], B738: [53, 160, 3.0, 1, 16], A320: [52, 160, 3.0, 1, 13], A21N: [54, 160, 2.9, 0.95, 17], A333: [54, 165, 2.6, 0.75, 25], B789: [54, 168, 2.8, 0.8, 25], A359: [54, 168, 2.8, 0.8, 28], B77W: [57, 168, 2.8, 0.72, 31], A388: [55, 165, 2.4, 0.65, 30] };

const CSS = `
#hand{position:fixed;z-index:40;left:50%;top:10px;transform:translateX(-50%);display:none;flex-direction:column;align-items:center;gap:6px;pointer-events:none;max-width:96vw;font:14px/1.35 "Segoe UI",Arial,sans-serif;color:#eef3f5}
#hand.on{display:flex}#hand .row{display:flex;gap:1px;border-radius:8px;overflow:hidden;background:#0b1013;box-shadow:0 2px 12px #0008}#hand .c{background:#141b1fee;padding:6px 14px;min-width:72px;text-align:center}#hand .c b{display:block;font-size:22px;line-height:1.2;white-space:nowrap;font-variant-numeric:tabular-nums}#hand .c span{font-size:12px;color:#a9bac2}
#hand .rev{width:150px;height:9px;margin:9px 0 6px;border-radius:5px;background:linear-gradient(90deg,#2b3a42 0 80%,#7c1f18 80%);overflow:hidden}#hand .rev i{display:block;height:100%;width:0;background:#62d37a}#hand .rev i.hi{background:#f2c200}#hand .rev i.red{background:#ff4b3a}
#hand .keys{background:#141b1fcc;border-radius:8px;padding:4px 12px;font-size:13px;color:#cfdade}#hand .msg{background:#f2c200;color:#15181a;font-weight:600;border-radius:8px;padding:6px 16px;font-size:16px}#hand .msg:empty{display:none}`;

export function buildHand(APP, X) {
  const { world, hooks } = APP, EXT = extraGround(APP), S = world.S, H = { car: false, plane: false, now: null, manual: false };
  try { H.manual = localStorage.getItem('btel.gears') === 'manual'; } catch (e) { /* no storage */ }
  const ground = (x, z) => inMap0(x, z) ? hAt0(x, z) : EXT(x, z) ?? Math.max(0, landAt(x, z)), wet = (x, z) => inMap0(x, z) ? hAt0(x, z) < 0.7 : (EXT(x, z) ?? landAt(x, z)) < 0.3;
  // ---- the bar at the top
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st); const ui = document.createElement('div'); ui.id = 'hand'; ui.innerHTML = '<div class="row"></div><div class="keys"></div><div class="msg"></div>'; document.body.append(ui); const row = ui.children[0], help = ui.children[1], msg = ui.children[2]; let mt = 0, ht = 0;
  const say = (t, s = 3.5) => { msg.textContent = t; mt = s; }, cells = L => { row.innerHTML = L.map(([k, n]) => `<div class="c">${k === 'rev' ? '<div class="rev"><i></i></div>' : `<b data-k="${k}"></b>`}<span>${n}</span></div>`).join(''); }, put = (k, t) => { const e = row.querySelector(`[data-k="${k}"]`); if (e && e.textContent !== t) e.textContent = t; };
  // ---- keys and the game controller
  const keys = new Set(), USE = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'e', 'q', 'm', 'f', 'g', 'h', 'r']);
  const typing = e => document.body.classList.contains('menu-open') || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName || '') && e.target.type !== 'range';
  addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (!H.now || typing(e) || e.ctrlKey || e.metaKey || e.altKey || !USE.has(k) || !H.now.uses.has(k)) return; if (!e.repeat) H.now.press(k); keys.add(k); e.preventDefault(); e.stopImmediatePropagation(); }, true);
  addEventListener('keyup', e => { const k = e.key.toLowerCase(); if (keys.delete(k) && H.now) { H.now.lift?.(k); e.stopImmediatePropagation(); } }, true); addEventListener('blur', () => keys.clear());
  const dn = (...L) => L.some(k => keys.has(k)) ? 1 : 0; let pb = [];
  const pad = () => { const p = [...(navigator.getGamepads?.() || [])].find(q => q?.connected && q.buttons.length > 9); if (!p) return null; const dz = v => Math.abs(v) < 0.12 ? 0 : (v - Math.sign(v) * 0.12) / 0.88, b = p.buttons.map(q => q.value), hit = i => b[i] > 0.5 && !(pb[i] > 0.5), o = { x: dz(p.axes[0]), y: dz(p.axes[1]), gas: b[7], brake: b[6], hand: b[0], up: hit(5), down: hit(4), b, hit }; o.done = () => { pb = b; }; return o; };

  // ---- sounds: the engine is made from its pulses, with the hiss of the tyres and the wind over it
  let snd = null; const noise = ctx => { const n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); let a = 0; for (let i = 0; i < n; i++) { a = a * 0.6 + (Math.random() * 2 - 1) * 0.4; d[i] = a; } return b; };
  const engine = (ctx, sp) => { const sr = ctx.sampleRate, f = 1500 / 60 * sp.n, P = Math.round(sr / f), N = 16, b = ctx.createBuffer(1, P * N, sr), d = b.getChannelData(0); let lp = 0; for (let k = 0; k < N; k++) { const a = 1 + (Math.random() - 0.5) * 0.25 * (1 + sp.rough) + (k % 2 ? -0.12 : 0.12); for (let i = 0; i < P * 2; i++) { const t = i / P, e = Math.exp(-t * 4.2), w = Math.sin(t * 6.2832) * 0.8 + Math.sin(t * 12.5664 + 0.6) * 0.45 + Math.sin(t * 18.85 + 1.1) * 0.25; lp = lp * 0.5 + (Math.random() * 2 - 1) * 0.5; d[(k * P + i) % (P * N)] += a * e * (w * (1 - Math.exp(-t * 40)) + lp * sp.rough * 0.9); } } let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); for (let i = 0; i < d.length; i++) d[i] /= m; return b; };
  function sound(sp) {
    const o = APP.audio?.cabOut?.(); if (!o || o.ctx.state !== 'running') return null; const { ctx, out } = o, mk = (buf, type, f, q) => { const s = ctx.createBufferSource(), l = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = buf; s.loop = true; l.type = type; l.frequency.value = f; l.Q.value = q; g.gain.value = 0; s.connect(l).connect(g).connect(all); s.start(); return { s, l, g }; }, all = ctx.createGain(); all.gain.value = 0.8; all.connect(out); const nb = noise(ctx), L = [];
    const tyre = mk(nb, 'bandpass', 500, 0.5), wind = mk(nb, 'lowpass', 400, 0.3), squeal = mk(nb, 'bandpass', 1150, 14); L.push(tyre, wind, squeal); let en = null, os = null; if (sp.ev) { os = ctx.createOscillator(); const g = ctx.createGain(); os.type = 'triangle'; g.gain.value = 0; os.connect(g).connect(all); os.start(); os.g = g; } else if (sp.T) { en = mk(engine(ctx, sp), 'lowpass', 600, 0.7); L.push(en); }
    const to = (p, v, t = 0.06) => p.setTargetAtTime(v, ctx.currentTime, t); let horn = null;
    return { set(v, rpm, gas, slip) { const f = Math.min(1, v / 30); to(tyre.g.gain, sp.T ? 0.5 * f : sp.roll * Math.min(1, v / 5)); to(tyre.l.frequency, sp.T ? 380 + 500 * f : sp.hz + v * 35); to(wind.g.gain, 0.7 * f * f); to(wind.l.frequency, 250 + 700 * f); to(squeal.g.gain, slip * 1.6, 0.05); if (en) { to(en.s.playbackRate, Math.max(0.2, rpm / 1500), 0.04); to(en.l.frequency, 260 + rpm * 0.22 + gas * 1500); to(en.g.gain, 0.13 + 0.25 * gas + 0.08 * rpm / sp.red); } if (os) { to(os.frequency, 60 + rpm * 0.085); to(os.g.gain, v > 0.3 ? 0.012 + 0.03 * gas : 0); } },
      horn(on) { if (on && !horn) { const g = ctx.createGain(); g.gain.value = 0; const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 2400; horn = [sp.m > 5000 ? 311 : 415, sp.m > 5000 ? 370 : 523].map(f => { const q = ctx.createOscillator(); q.type = 'sawtooth'; q.frequency.value = f; q.connect(fl); q.start(); return q; }); fl.connect(g).connect(all); horn.g = g; to(g.gain, 0.16, 0.01); } else if (!on && horn) { const h = horn; horn = null; to(h.g.gain, 0, 0.03); for (const q of h) q.stop(ctx.currentTime + 0.3); } },
      end() { this.horn(false); to(all.gain, 0, 0.08); for (const q of L) q.s.stop(ctx.currentTime + 0.5); os?.stop(ctx.currentTime + 0.5); setTimeout(() => all.disconnect(), 900); } };
  }
  H.sound = sound;
  const close = () => { if (!H.now) return; H.now = null; keys.clear(); snd?.end(); snd = null; ui.classList.remove('on'); }; H.close = close;
  const open = (o, L, t) => { close(); H.now = o; cells(L); help.textContent = t; help.style.display = ''; ht = 14; msg.textContent = ''; ui.classList.add('on'); return o; };
  hooks.tick.push((_, dt) => { if (!H.now) return; if (mt > 0 && (mt -= dt) <= 0) msg.textContent = ''; if (ht > 0 && (ht -= dt) <= 0) help.style.display = 'none'; });

  // ---- on a road, in the left lane, near a place
  H.street = (x, z) => { let b = null, bd = 1e9; for (const r of [60, 250, 700]) { for (const q of APP.roadsNear(x, z, r)) if (!q.low) for (let i = 1; i < q.p.length; i++) { const a = q.p[i - 1], c = q.p[i], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz); if (l < 4) continue; const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (l * l), 0.1, 0.9), px = a[0] + dx * t, pz = a[1] + dz * t, d = Math.hypot(px - x, pz - z); if (d < bd) { const tx = dx / l, tz = dz / l, o = Math.min(q.w / 4, 3); bd = d; b = { x: px + tz * o, z: pz - tx * o, yaw: Math.atan2(tx, tz) }; } } if (b) break; } const W = APP.views.walker; if (!b) { const s = W.street(x, z); b = s && { x: s.x, z: s.z, yaw: s.tx !== undefined ? Math.atan2(s.tx, s.tz) : 0 }; } if (b) b.y = W.floor(b.x, b.z, ground(b.x, b.z) + 0.5) ?? ground(b.x, b.z) + 0.1; return b; };

  // ---- behind the wheel. w = the vehicle of the traffic; its `man` is where it is now, and life.js draws it there and lets the others stop for it
  H.drive = (w, kind, body, at) => {
    const sp = SPEC[kind] || CAR, W = APP.views.walker, wb = body.len * 0.6, hl = body.len / 2, hw = body.w / 2, smax = Math.atan(wb / sp.turn), N = sp.gears.length, P = w.pose, big = sp.m > 5000;
    const M = w.man = { x: at?.x ?? P?.x ?? w.x, z: at?.z ?? P?.z ?? w.z, y: at?.y ?? P?.y ?? w.y ?? 0, yaw: at?.yaw ?? (P ? Math.atan2(P.fx, P.fz) : Math.atan2(w.tx, w.tz)), dy: 0, ro: 0, v: at ? 0 : w.s, st: 0, len: body.len, wd: body.w };
    let gear = 1, rpm = sp.idle, gas = 0, brk = 0, cut = 0, wait = 0, fall = 0, rev = false, stop0 = 0, acc = 0, slip = 0, hit = 0, t = 0; const perMs = g => Math.abs(g) * sp.fin / sp.r * 9.549, ratio = () => gear > 0 ? sp.gears[gear - 1] : gear < 0 ? sp.gears[0] : 0;
    if (M.v > 2) for (gear = 1; gear < N && M.v * perMs(sp.gears[gear - 1]) > sp.red * 0.5;) gear++;
    const shift = d => { if (sp.ev) { if (M.v < 1 && d < 0) gear = -1; else if (d > 0 && gear < 1) gear = 1; return; } const g = clamp(gear + d, -1, N); if (g === gear) return; if (g < 0 && M.v > 1 || g > 0 && M.v < -1) { say('Stop first'); return; } if (g > 0 && d < 0 && M.v * perMs(sp.gears[g - 1]) > sp.red * 1.08) { say('Too fast for that gear'); return; } gear = g; cut = 0.22; };
    const auto = () => !H.manual || kind === 'taxi' && false;
    const near = () => { const L = []; for (const v of APP.life.traffic.veh) if (v !== w && Math.abs(v.x - M.x) < 24 && Math.abs(v.z - M.z) < 24 && Math.abs((v.y ?? M.y) - M.y) < 3) L.push(v); return L; }; let cars = [];
    const blocked = (x, z, dx, dz) => {      // is a corner or an end of the vehicle inside something? d = the way it moves
      const f = Math.sin(M.yaw), g = Math.cos(M.yaw), s = Math.sign(M.v) || 1; for (const [a, b] of [[hl * s, 0], [hl * s, hw], [hl * s, -hw], [0, hw], [0, -hw]]) { const px = x + f * a + g * b, pz = z + g * a - f * b; if (W.wall(px, M.y, pz) && !W.wall(M.x, M.y, M.z)) return 'wall'; if (APP.hire?.inCar?.(px, pz) && !W.inTunnel(px, M.y, pz)) return 'car'; if (W.train(px, pz)) return 'train'; for (const v of cars) { const ex = px - v.x, ez = pz - v.z; if (Math.abs(ex * v.tx + ez * v.tz) < v.len / 2 + 0.1 && Math.abs(ex * v.tz - ez * v.tx) < v.wd / 2 + 0.1 && (v.x - M.x) * dx + (v.z - M.z) * dz > 0) return 'car'; } }
      return null; };
    const o = open({ uses: new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'e', 'q', 'm', 'h']), press(k) { if (k === 'e') shift(1); else if (k === 'q') shift(-1); else if (k === 'm') o.mode(); else if (k === 'h') snd?.horn(true); }, lift(k) { if (k === 'h') snd?.horn(false); }, shift,
      mode() { if (sp.ev) { say('An electric vehicle has only one gear'); return; } H.manual = !H.manual; try { localStorage.setItem('btel.gears', H.manual ? 'manual' : 'auto'); } catch (e) { /* no storage */ } if (!H.manual && gear === 0) gear = 1; say(H.manual ? 'Manual gears: E changes up, Q changes down' : 'Automatic gears'); X.onhand?.(); },
      get man() { return H.manual && !sp.ev; }, get rpm() { return rpm; }, get gear() { return gear < 0 ? 'R' : gear === 0 ? 'N' : auto() || sp.ev ? 'D' : String(gear); }, get steer() { return M.st / smax; },
      step(dt) {
        dt = Math.min(dt, 0.1); const p = pad(); let up = dn('w', 'arrowup'), down = dn('s', 'arrowdown'), lr = dn('a', 'arrowleft') - dn('d', 'arrowright'), hb = dn(' '); if (p) { up = Math.max(up, p.gas); down = Math.max(down, p.brake); lr = lr || -p.x; hb = hb || (p.hand > 0.5 ? 1 : 0); if (p.up) shift(1); if (p.down) shift(-1); if (p.hit(3)) X.nextView(); p.done(); }
        // automatic: the brake held at a standstill goes backwards. Manual: R is a gear like the others
        if (!o.man) { if (Math.abs(M.v) < 0.4) { stop0 += dt; if (down && !up && stop0 > 0.6) rev = true; if (up && !down) rev = false; } else stop0 = 0; if (rev && gear !== -1 && M.v < 0.5) gear = -1; if (!rev && gear < 1) gear = 1; } else rev = false;
        const gasW = rev ? down : up, brW = rev ? up : down; gas += clamp(gasW - gas, -dt * 5, dt * 2.6); brk += clamp(brW - brk, -dt * 7, dt * 3.5);
        // the engine
        const v = M.v, av = Math.abs(v), q = ratio(), wr = av * perMs(q); cut = Math.max(0, cut - dt); wait = Math.max(0, wait - dt);
        if (!o.man && !sp.ev && gear > 0 && !wait) { if (gear < N && wr > sp.red * (0.36 + 0.56 * gas)) { gear++; cut = 0.18; wait = 0.7; } else if (gear > 1 && wr < sp.red * (0.17 + 0.34 * gas) && av * perMs(sp.gears[gear - 2]) < sp.red * 0.9) { gear--; cut = 0.15; wait = 0.45; } }
        const want = q ? Math.max(wr, sp.ev ? 0 : sp.idle + gas * (sp.red - sp.idle) * (gear <= 1 ? 0.32 : 0.1) * Math.max(0, 1 - wr / (sp.red * 0.35))) : sp.idle + gas * (sp.red - sp.idle); rpm += (Math.min(want, sp.red * 1.03) - rpm) * Math.min(1, dt * (cut ? 9 : 14)); const u = rpm / sp.red;
        let T = sp.ev ? sp.T * Math.min(1, 0.32 / Math.max(u, 0.01)) : sp.T * (0.5 + 1.35 * u - 0.95 * u * u) * (wr < sp.idle * 0.75 && gear > 2 ? 0.35 : 1); if (wr > sp.red) T = 0;
        let F = cut || !q ? 0 : (gas * T - (1 - gas) * sp.T * (sp.ev ? 0.22 : 0.13) * Math.min(1, wr / sp.red * 2)) * q * sp.fin / sp.r * 0.88; if (gear < 0) { F = -F; if (v < -6) F = Math.max(0, F); } if (!gas && q) F = -Math.sign(v) * Math.abs(F);
        if (!o.man && gas < 0.05 && !brk && av < 1.6 && gear && !hb) F += (gear < 0 ? -1 : 1) * sp.m * 0.45 * (1 - av / 1.6);      // an automatic creeps forward
        const tyre = sp.grip * 1.05 * sp.m; F = clamp(F, -tyre, tyre); acc = F / sp.m - sp.cd * v * av / sp.m - G * M.dy; const stop = (brk * sp.br + hb * 5 + 0.12) * dt; let nv = v + acc * dt; nv = Math.abs(nv) <= stop && (brk || hb || Math.abs(acc) < 0.2) ? 0 : nv - Math.sign(nv) * stop; slip = (brk > 0.85 && av > 9 ? 0.07 : 0) + (hb && av > 4 ? 0.1 : 0);
        // the steering: less lock at speed, and the car never turns on the spot
        const lim = Math.min(smax, Math.atan(wb * sp.grip * 0.92 / Math.max(4, av * av))), goal = lr * lim, k = Math.abs(goal) < Math.abs(M.st) || goal * M.st < 0 ? 3.4 : 1.9; M.st += clamp(goal - M.st, -k * smax * dt * (big ? 0.7 : 1), k * smax * dt * (big ? 0.7 : 1)); if (Math.abs(M.st) > lim) M.st += (Math.sign(M.st) * lim - M.st) * Math.min(1, dt * 8); if (Math.abs(M.st) > lim * 0.93 && av > 13) slip += 0.05; if (Math.abs(M.st) > lim * 0.5 && av > 6) nv -= Math.sign(nv) * 0.5 * dt;
        M.v = nv; if ((t -= dt) <= 0) { t = 0.2; cars = near(); } hit = Math.max(0, hit - dt);
        const n = Math.max(1, Math.ceil(Math.abs(nv) * dt / 0.3)), e = nv * dt / n; for (let i = 0; i < n; i++) {
          // the back axle follows, as on a real car: the body turns round a point beside it
          const yaw0 = M.yaw; M.yaw += e * Math.tan(M.st) / wb; const ym = (M.yaw + yaw0) / 2, back = wb / 2, rx = M.x - Math.sin(yaw0) * back + Math.sin(ym) * e, rz = M.z - Math.cos(yaw0) * back + Math.cos(ym) * e, nx = rx + Math.sin(M.yaw) * back, nz = rz + Math.cos(M.yaw) * back, dx = (nx - M.x) * 1, dz = (nz - M.z) * 1;
          const f = W.floor(nx, nz, M.y), b = f === null || f > M.y + W.lim(nx, nz, f, M.x, M.y, M.z) + 0.25 ? (inMap0(nx, nz, 14) || EXT(nx, nz) !== null ? (wet(nx, nz) ? 'water' : 'step') : 'edge') : blocked(nx, nz, dx, dz);
          if (b) { M.yaw = yaw0; if (!hit && Math.abs(M.v) > 1) { say(b === 'water' ? 'Water ahead' : b === 'edge' ? 'The streets end here' : b === 'train' ? 'Watch out for the train' : 'You hit something'); if (Math.abs(M.v) > 3) thud(Math.abs(M.v)); } hit = 0.6; M.v = Math.abs(M.v) > 2 ? -M.v * 0.12 : 0; if (b === 'car' || b === 'train') cars = near(); break; }
          M.x = nx; M.z = nz;
        }
        // the four wheels on the ground
        const s = Math.sin(M.yaw), c = Math.cos(M.yaw), a = wb / 2, h = (x, z) => W.floor(x, z, M.y + 0.15) ?? M.y, h1 = h(M.x + s * a, M.z + c * a), h0 = h(M.x - s * a, M.z - c * a), l = h(M.x + c * hw * 0.8, M.z - s * hw * 0.8), r = h(M.x - c * hw * 0.8, M.z + s * hw * 0.8), y = (Math.max(h1, M.y - 1.2) + Math.max(h0, M.y - 1.2)) / 2, e2 = Math.min(1, dt * 9);
        if (y < M.y - 0.5) { fall += G * dt; M.y = Math.max(y, M.y - fall * dt); } else { fall = 0; M.y += (y - M.y) * Math.min(1, dt * (10 + Math.abs(M.v))); } M.sq = (M.sq || 0) + (clamp((nv - v) / Math.max(dt, 0.001), -8, 5) * (big ? 0.0025 : 0.004) - (M.sq || 0)) * Math.min(1, dt * 5);
        M.g = (M.g || 0) + (clamp((h1 - h0) / wb, -0.45, 0.45) - (M.g || 0)) * e2; M.dy = M.g; M.lean = (M.lean || 0) + ((kind === 'bike' ? -1 : 0.1) * Math.atan(M.v * Math.abs(M.v) * Math.tan(M.st) / wb / G) * (kind === 'bike' ? 1 : 0.6) - (M.lean || 0)) * Math.min(1, dt * 5); M.ro = clamp((l - r) / (hw * 1.6), -0.3, 0.3) * 0.7 + M.lean; M.nose = M.g + M.sq;
        snd ||= sound(sp); snd?.set(Math.abs(M.v), rpm, gas, slip); put('v', String(Math.round(Math.abs(M.v) * 3.6))); put('g', gear > 0 && !o.man && !sp.ev ? 'D' + gear : o.gear); put('m', sp.ev ? 'Electric' : o.man ? 'Manual' : 'Automatic'); const bar = row.querySelector('.rev i'); bar.style.width = clamp(u, 0, 1) * 100 + '%'; bar.className = u > 0.9 ? 'red' : u > 0.75 ? 'hi' : ''; put('b', brk > 0.05 || hb ? (hb ? 'HANDBRAKE' : 'BRAKE') : gas > 0.05 ? 'Power' : 'Rolling');
      } }, [['v', 'km/h'], ['g', 'gear'], ['rev', 'engine speed'], ['b', 'pedals'], ['m', 'gears']], 'W accelerate   S brake, then reverse   A D steer   Space handbrake   M auto or manual   E Q gear up, down   H horn   V view');
    const thud = v => { const a = APP.audio?.cabOut?.(); if (!a || a.ctx.state !== 'running') return; const c = a.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise(c); f.type = 'lowpass'; f.frequency.value = 320; g.gain.value = Math.min(0.9, v * 0.05); g.gain.setTargetAtTime(0, c.currentTime + 0.03, 0.09); s.connect(f).connect(g).connect(a.out); s.start(); s.stop(c.currentTime + 0.6); };
    return o;
  };

  // ---- in the pilot's seat. s = the plane's state (as in planes.js), type = the kind of plane
  H.runway = () => { const L = (APP.airport?.runways || []).map(r => [Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]), r]).sort((a, b) => b[0] - a[0]); if (!L.length) return null; const [l, r] = L[0], u = [(r.b[0] - r.a[0]) / l, (r.b[1] - r.a[1]) / l]; return { x: r.a[0] + u[0] * 130, z: r.a[1] + u[1] * 130, h: Math.atan2(u[0], u[1]) }; };
  H.pilot = (s, type) => {
    const [Vs, Vm, A, agile, wb] = FLY[type] || FLY.B738, W = APP.views.walker, rad = Math.PI / 180, cd = A * 0.55 / (Vm * Vm); let thr = s.Y > 1 ? 0.5 : 0, ga = s.vs ? Math.asin(clamp(s.vs / Math.max(30, s.v), -0.3, 0.3)) : 0, flap = s.Y > 1 ? 0 : 1, gear = s.Y < 300, st = 0, warn = 0, best = 0; s.gear = gear ? 1 : 0; s.vs ||= 0;
    s.on = true; const up = () => { s.Y = Math.max(0, s.y - ground(s.x, s.z) - 0.1); };
    const again = why => { const h = ground(s.x, s.z); s.y = Math.max(h, 0) + 420; s.v = Vm * 0.72; s.pitch = 0.03; s.bank = 0; ga = 0; thr = 0.55; flap = 0; gear = false; up(); say(why + ' You are back in the air.', 5); };
    const o = open({ plane: true, uses: new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'f', 'g', 'r']), press(k) { if (k === 'f') { flap = flap >= 1 ? 0 : flap + 0.5; } else if (k === 'g') { if (s.Y < 2) say('The wheels stay down on the ground'); else gear = !gear; } }, get power() { return thr; },
      step(dt) {
        dt = Math.min(dt, 0.1); const p = pad(); let nose = dn('arrowdown') - dn('arrowup'), roll = dn('arrowright') - dn('arrowleft'), rud = dn('d') - dn('a'), br = dn(' '); thr = clamp(thr + (dn('w') - dn('s')) * dt * 0.4, 0, 1); if (p) { nose = nose || p.y; roll = roll || p.x; thr = clamp(thr + (p.gas - p.brake) * dt * 0.5, 0, 1); br = br || p.b[0]; rud = rud || p.b[5] - p.b[4]; if (p.hit(2)) o.press('g'); if (p.hit(1)) o.press('f'); if (p.hit(3)) X.nextView(); p.done(); }
        const on = s.Y < 0.05, vs = Vs * (1 - 0.2 * s.flap), v = Math.max(0.01, s.v), alpha = (13 * (vs / Math.max(v, 12)) ** 2 - 2.2) * rad / Math.max(0.6, Math.cos(s.bank)); s.flap += clamp(flap - s.flap, -dt * 0.2, dt * 0.2); s.gear += clamp((gear ? 1 : 0) - s.gear, -dt * 0.22, dt * 0.22);
        let a = A * (thr - 0.04 * (v < 20 ? 0 : 1)) * (1 - 0.45 * v / Vm) - cd * v * v * (1 + 0.6 * s.flap + 0.4 * s.gear + Math.max(0, vs / v - 0.75) * 0.8) - G * Math.sin(on ? 0 : ga);
        if (on) {
          const back = thr < 0.02 && dn('s') && s.v < 0.3; a -= (s.v > 0.05 ? 0.12 : 0) + br * 3.4 + (thr < 0.02 && s.v > 15 ? 1.1 : 0); s.v = back ? Math.max(-1.6, s.v - dt) : Math.max(s.v < 0 ? Math.min(0, s.v + dt * 2) : 0, s.v + a * dt); s.spoiler += ((thr < 0.05 && s.v > 18 ? 1 : 0) - s.spoiler) * Math.min(1, dt * 2);
          const turn = -(rud || roll), lim = Math.min(1.1, Math.atan(wb * 1.8 / Math.max(4, s.v * s.v))); st += clamp(turn * lim - st, -dt, dt); s.h += s.v * Math.tan(st) / wb * dt; s.bank += (0 - s.bank) * Math.min(1, dt * 3); const can = s.v > vs * 0.86; s.pitch += clamp((nose > 0 && can ? 0.2 * nose : 0) - s.pitch, -dt * 0.1, dt * 0.075); ga = Math.max(0, s.pitch - alpha); s.vs = 0; if (ga > 0.004 && can) { s.y += 0.2; s.vs = 0.5; best = 0; }
          const g0 = ground(s.x, s.z) + 0.1; if (s.vs === 0) s.y += (g0 - s.y) * Math.min(1, dt * 6);
        } else {
          s.v = Math.max(8, s.v + a * dt); s.spoiler += (0 - s.spoiler) * Math.min(1, dt * 2); const rate = 8.5 * agile * rad, stall = v < vs; s.pitch = clamp(s.pitch + nose * rate * dt, -0.36, 0.42); if (!nose && s.pitch > 0.17) s.pitch -= dt * 0.05; if (stall) s.pitch -= dt * 0.16 * (1 + (vs - v) * 0.05); const lean = roll * 0.72, rr = (roll ? 0.42 : 0.3) * agile, was = s.bank; s.bank += clamp(lean - s.bank, -rr * dt, rr * dt); s.roll = clamp((s.bank - was) / Math.max(dt, 0.001), -0.4, 0.4);
          const want = s.pitch - alpha * (stall ? 1.6 : 1) + (nose ? 0 : 0); ga += (want - ga) * Math.min(1, dt * 1.1); ga = clamp(ga, -0.6, 0.4); s.h -= (G * Math.tan(s.bank) / Math.max(v, 35) + rud * 0.05) * dt; s.vs = Math.sin(ga) * s.v; s.y += s.vs * dt; best = Math.max(best, s.y);
          if ((warn -= dt) <= 0) { warn = 1; if (stall) say('Too slow: push the nose down and add power', 1.6); else if (s.Y < 130 && s.vs < -2 && !gear) say('Put the wheels down [G]', 1.6); else if (s.y > 6000) say('High enough: this is the top of the map', 1.6); } if (s.y > 6000) ga = Math.min(ga, 0);
        }
        const f = Math.cos(on ? 0 : ga) * s.v * dt; s.x += Math.sin(s.h) * f; s.z += Math.cos(s.h) * f; const g0 = ground(s.x, s.z) + 0.1; s.Y = Math.max(0, s.y - g0);
        if (!on && s.y <= g0) { const hard = -s.vs; if (wet(s.x, s.z)) again('You landed in the water.'); else if (s.gear < 0.9) again('The wheels were not down.'); else if (hard > 6.5 || Math.abs(s.bank) > 0.3 || s.pitch < -0.09) again('That was too hard for a landing.'); else { s.y = g0; s.Y = 0; say(hard < 1.6 ? 'A very soft landing. Brake with Space' : hard < 3.5 ? 'A good landing. Brake with Space' : 'A hard landing. Brake with Space', 5); } }
        else if (s.Y < 320 && W?.wall(s.x, s.y + 2, s.z)) again('You flew into a building.'); else if (on && s.v > 12 && wet(s.x, s.z)) again('You rolled into the water.');
        put('v', String(Math.round(Math.max(0, s.v) * 1.944))); put('a', String(Math.round((s.Y < 1 ? 0 : s.y) * 3.281 / 10) * 10)); put('c', (s.vs > 0.1 ? '+' : '') + Math.round(s.vs * 196.9 / 50) * 50); put('p', Math.round(thr * 100) + '%'); put('f', flap ? flap < 1 ? 'Half' : 'Full' : 'Up'); put('g', s.gear > 0.98 ? 'Down' : s.gear < 0.02 ? 'Up' : 'Moving'); put('h', String((Math.round(180 - s.h / rad) % 360 + 360) % 360).padStart(3, '0')); s.pw = 0.12 + 0.85 * thr;
      } }, [['v', 'speed, knots'], ['a', 'height, feet'], ['c', 'climb, feet a minute'], ['h', 'direction'], ['p', 'engines'], ['f', 'flaps'], ['g', 'wheels']], 'W S engines up, down   Arrows down/up: nose up, down   Arrows left/right turn   A D steer on the ground   F flaps   G wheels   Space brakes   V view');
    say(s.Y < 1 ? 'Full power with W. At 130 knots hold the down arrow to lift off' : 'You are flying', 7); return o;
  };
  H.on = k => H.now && (k === 'plane') === !!H.now.plane;
  return H;
}
