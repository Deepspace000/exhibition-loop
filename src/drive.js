// Driving a train yourself. Jobs are real trains of the timetable: take over at a station, keep to the booked times, obey the signals and speed boards, stop at the mark and work the doors.
// The safety system of the train is always on: it brakes by itself well above the speed limit and stops the train at a red signal.
import * as THREE from 'three';

const KEY = 'btel.driver', CSS = `
#drv,#drvjobs{position:fixed;z-index:40;font:14px/1.35 "Segoe UI",Arial,sans-serif;color:#eef3f5}
#drv{left:50%;top:10px;transform:translateX(-50%);display:none;flex-direction:column;align-items:center;gap:6px;pointer-events:none;max-width:96vw}
#drv .row{display:flex;gap:1px;border-radius:8px;overflow:hidden;background:#0b1013;box-shadow:0 2px 12px #0008}#drv .c{background:#141b1fee;padding:6px 14px;min-width:86px}#drv .c b{display:block;font-size:20px;line-height:1.2;white-space:nowrap}#drv .c span{font-size:12px;color:#a9bac2}
#drv .msg{background:#f2c200;color:#15181a;font-weight:600;border-radius:8px;padding:6px 16px;font-size:16px}#drv .msg.bad{background:#d3261c;color:#fff}#drv .msg.good{background:#1f9a48;color:#fff}#drv .msg:empty{display:none}
#drvb{position:fixed;right:12px;bottom:12px;z-index:40;display:none;grid-template-columns:repeat(2,118px);gap:6px}#drvb button,#drvjobs button{font:600 14px "Segoe UI",Arial,sans-serif;color:#eef3f5;background:#1b262cf2;border:1px solid #3c4c54;border-radius:8px;padding:10px 8px;cursor:pointer}#drvb button:hover,#drvjobs button:hover{background:#2a3a43}#drvb button small{display:block;font-weight:400;font-size:12px;color:#a9bac2}#drvb .em{background:#a81d15;border-color:#e0574c}#drvb .go{background:#1b7a3c;border-color:#48b56d}#drvb button:focus-visible,#drvjobs button:focus-visible{outline:2px solid #f2c200}
body.driving #drv{display:flex}body.driving #drvb{display:grid}body.driving #views,body.driving #hud,body.driving #tcard,body.driving #tlist,body.driving #readout{display:none!important}
#drvjobs{inset:0;display:none;align-items:center;justify-content:center;background:#05090bb0}#drvjobs.on{display:flex}#drvjobs .w{background:#10171b;border:1px solid #33434b;border-radius:12px;padding:18px 20px;width:min(720px,94vw);max-height:88vh;overflow:auto}#drvjobs h2{margin:0 0 4px;font-size:22px}#drvjobs p{margin:0 0 12px;color:#b8c7ce}#drvjobs .j{display:grid;grid-template-columns:1fr auto;gap:2px 14px;align-items:center;width:100%;text-align:left;margin:0 0 8px;padding:10px 14px}#drvjobs .j b{font-size:16px}#drvjobs .j span{font-weight:400;color:#b8c7ce}#drvjobs .j i{font-style:normal;grid-row:1/3;grid-column:2;font-size:20px}#drvjobs .ft{display:flex;gap:8px;justify-content:flex-end;margin-top:10px}#drvjobs table{border-collapse:collapse;width:100%;margin:8px 0 12px}#drvjobs td,#drvjobs th{text-align:left;padding:5px 8px;border-bottom:1px solid #26343b}#drvjobs .st{font-size:34px;color:#f2c200;letter-spacing:4px}`;

export function buildDrive(APP) {
  const { sim, camera, env, hooks } = APP, canvas = APP.renderer.domElement, mk = (t, p, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h) e.innerHTML = h; p?.appendChild(e); return e; };
  const hm = s => { const m = Math.floor((((s / 60) % 1440) + 1440) % 1440); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }, now = () => sim.t + sim.off, name = s => s.name || s.st, safe = s => String(s).replace(/[<&]/g, '');
  mk('style', document.head).textContent = CSS; const box = mk('div', document.body); box.id = 'drv'; const row = mk('div', box, 'row'), msg = mk('div', box, 'msg'), cell = l => { const c = mk('div', row, 'c', `<span>${l}</span><b></b>`); return { b: c.lastChild, s: c.firstChild }; };
  const cSpeed = cell('Speed, limit'), cNext = cell('Next stop'), cDist = cell('Distance to the mark'), cTime = cell('Booked to arrive'), cSig = cell('Signal ahead'), cNotch = cell('Handles');
  const bar = mk('div', document.body); bar.id = 'drvb'; const btn = (h, f, c) => { const b = mk('button', bar, c, h); b.onclick = () => { f(); b.blur(); }; return b; };
  const save = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  let D = null;      // { T, to, job, log, phase }
  const tell = (t, k = '', s = 4) => { if (!D) return; D.say = [t, k, performance.now() + s * 1000]; };
  // ---- the handles: -5 emergency, -4..-1 brake, 0 coasting, 1..5 power
  const notch = n => { const m = D?.T.man; if (!m) return; n = Math.max(-5, Math.min(5, n)); if (n > 0 && m.open) { tell('Close the doors first', 'bad'); n = 0; } if (n > 0 && m.trip) { if (D.T.v > 0) return; m.trip = false; } m.notch = n; m.hold = null; };
  const doors = () => { const T = D?.T, m = T?.man; if (!m) return; if (m.open) { m.open = false; tell('Doors closing. Leave when the signal is clear', ''); return; } if (T.state !== 'dwell') return tell(T.v > 0.1 ? 'Stop the train first' : 'Not at a platform mark yet', 'bad'); m.open = true; m.notch = Math.min(m.notch, -3); };
  btn('More power<small>W or ↑</small>', () => notch(D.T.man.notch + 1), 'go'); const dB = btn('Doors<small>Enter</small>', doors); btn('Less, then brake<small>S or ↓</small>', () => notch(D.T.man.notch - 1)); btn('Coast<small>Space</small>', () => notch(0)); btn('Horn<small>H</small>', () => APP.audio?.horn?.(D.T)); btn('Emergency brake<small>E</small>', () => notch(-5), 'em'); btn('Change view<small>V</small>', () => dispatchEvent(new KeyboardEvent('keydown', { key: 'v' }))); btn('Stop driving<small>Esc</small>', () => stop());
  addEventListener('keydown', e => {
    if (jobs.classList.contains('on')) { if (e.key === 'Escape') { shut(); e.stopImmediatePropagation(); } return; } if (!D || document.body.classList.contains('menu-open') || e.ctrlKey || e.altKey || e.metaKey) return; const m = D.T.man, k = e.key.toLowerCase();
    if (k === 'escape') stop(); else if (!m) return; else if (k === 'w' || k === 'arrowup') notch(m.notch + 1); else if (k === 's' || k === 'arrowdown') { if (!e.repeat || m.notch > -4) notch(Math.max(m.notch === -5 ? -5 : -4, m.notch - 1)); } else if (k === ' ') notch(0); else if (k === 'enter') { if (!e.repeat) doors(); } else if (k === 'e') notch(-5); else return; e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  // ---- the handles can be pulled with the mouse, and the red button pressed
  const v = new THREE.Vector3(); let grab = null;
  const where = o => { o.getWorldPosition(v).project(camera); return v.z > 1 ? null : [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };
  addEventListener('pointerdown', e => { if (e.target !== canvas || e.button || D && !D.T.man || APP.views.now !== 'cab' || APP.views.mode === 'cine' || APP.views.peeping) return; const L = APP.views.cab?.()?.userData.U.live; if (!L) return; for (const k of ['power', 'brake']) { const p = where(L[k].children[1]); if (p && Math.hypot(p[0] - e.clientX, p[1] - e.clientY) < 46) { if (!D && !grabTrain(APP.follow)) return; grab = { k, y: e.clientY, n: D.T.man.notch, id: e.pointerId }; if (k === 'power' && grab.n < 0 || k === 'brake' && grab.n > 0) grab.n = 0; e.stopImmediatePropagation(); return; } } }, true);
  addEventListener('pointermove', e => { if (!grab || e.pointerId !== grab.id) return; const n = Math.round(grab.n + (grab.y - e.clientY) / 22); notch(grab.k === 'power' ? Math.max(0, n) : Math.min(0, n)); e.stopImmediatePropagation(); }, true);
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (grab && e.pointerId === grab.id) grab = null; }, true);

  // ---- the train under the player's hands, one step of the simulation
  sim.drive = (T, dt, stopD, sigD, stay) => {
    const m = T.man, sp = T.model.spec, lim = T.R.msAt(T.d), over = (T.v - lim) * 3.6; if (over > 10) m.atp = true; if (over <= 0) m.atp = false; m.over = Math.max(m.over, over);
    const can = Math.sqrt(2 * 0.85 * Math.max(0, sigD - 4)); m.warn = m.atp || m.trip || over > 3 || T.v > can + 1; m.vigil = sigD < 450; if (T.v > can + 4 && sigD < 900) m.atp2 = true; if (T.v < 0.5 || T.v < can - 2) m.atp2 = false;      // too fast for the red signal ahead: the train brakes by itself
    const n = m.trip ? -5 : m.atp || m.atp2 ? Math.min(m.notch, -4) : m.cut && m.notch > 0 ? 0 : m.notch, a = (m.sand > 0 ? 1.15 : 1) * (n > 0 ? sp.acc * (n / 5) * (1 - 0.55 * T.v / sp.vmax) : n <= -5 ? -1.35 : n * 0.235); m.real = n;
    T.v = Math.max(0, Math.min(sp.vmax, T.v + (a - (T.v > 0.05 ? 0.018 + T.v * T.v * 0.00003 : 0)) * dt)); let go = T.v * dt; if (go > sigD - 1.5) { go = Math.max(0, sigD - 1.5); if (T.v > 0.3 && !m.trip) { m.trip = true; D && (D.red++, tell('Red signal. The train stopped you', 'bad', 6)); } T.v = 0; } T.d += go; stopD -= go;
    if (T.v === 0 && n <= 0 && (Math.abs(stopD) <= 12 || stopD > 0 && stopD < 45 && sigD - 4 < stopD)) { const R = T.R, s = R.stop(T.si), late = T.sch?.[T.si] != null ? sim.t + 30 - T.sch[T.si] : 0; T.state = 'dwell'; T.dwell = stay(T); T.doorSide = sim.platformSide(T); m.served = m.open = false; m.trip = false; m.notch = Math.min(m.notch, -3); sim.onEvent?.('arrive', T); if (D?.T === T) arrived(s, Math.abs(stopD) <= 12 ? stopD : 0, late); }
    else if (stopD < -14) { const s = T.R.stop(T.si); if (D?.T === T) { D.log.push({ st: name(s), miss: 1, p: 0 }); tell('You missed ' + name(s), 'bad', 6); if (s.st === D.to) D.over = 1; } T.si++; sim.hop(T); if (T.si >= T.R.stops.length) D && (D.over = 1); }
  };
  function arrived(s, off, late) {
    const m = D.T.man, p1 = Math.max(0, 100 - Math.max(0, Math.abs(off) - 1) * 9), p2 = Math.max(0, 100 - Math.max(0, late - 45) * 0.7), p3 = Math.max(0, 100 - Math.max(0, m.over - 2) * 10), p = Math.round(p1 * 0.4 + p2 * 0.35 + p3 * 0.25);
    D.log.push({ st: name(s), off, late, over: m.over, p }); m.over = 0; const d = Math.abs(off); tell(`${d < 1.5 ? 'Perfect stop' : d < 5 ? 'Good stop' : 'Stopped'}, ${d.toFixed(1)} m ${off >= 0 ? 'before' : 'past'} the mark. Open the doors`, d < 5 ? 'good' : '', 6); if (s.st === D.to) D.last = 1;
  }
  // ---- jobs
  const jobs = mk('div', document.body); jobs.id = 'drvjobs'; const shut = () => jobs.classList.remove('on');
  function list() {
    const L = [], seen = {}; for (const T of sim.trains) {
      const R = T.R; if (R.loop || !T.sch || !T.model.cars[0].obj.visible || T.state === 'run' && T.d < T.len + 5) continue; const at = T.si, left = []; for (let i = at; i < R.stops.length; i++) if (T.sch[i] != null) left.push(i); if (left.length < 3) continue;
      const eta = T.state === 'dwell' ? 0 : R.runTo(R.stopD(at)) - R.runTo(Math.max(0, T.d)); if (eta > 200 || T.state === 'dwell' && T.dwell < 14) continue; if ((seen[R.id] = (seen[R.id] || 0) + 1) > 2) continue;
      const n = Math.min(left.length - 1, 3 + (T.id % 4)), to = R.stop(left[n]); L.push({ T, eta, n, from: R.stop(at), to, at: T.sch[left[n]] + sim.off - 30, km: (R.stopD(left[n]) - R.stopD(at)) / 1000 }); }
    return L.sort((a, b) => a.eta - b.eta).slice(0, 8);
  }
  const kindName = T => T.kind === 'NGR' ? 'NGR, 6 cars' : 'IMU and SMU, 6 cars';
  function open() {
    if (D) return; const L = list(), S = save(); jobs.innerHTML = ''; const w = mk('div', jobs, 'w', `<h2>Drive a train</h2><p>Choose a job. The train drives itself to the first station, then you take over.${S.stars ? ` You have done ${S.jobs} jobs and earned ${S.stars} stars.` : ''}</p>`);
    for (const j of L) { const b = mk('button', w, 'j', `<b>${safe(name(j.from))} to ${safe(name(j.to))}</b><i>${hm(j.at)}</i><span>${safe(j.T.dest.slice(3))} train, ${kindName(j.T)}. ${j.n} stops, ${j.km.toFixed(1)} km. ${j.eta > 5 ? 'Starts in ' + Math.ceil(j.eta / 60) + ' min' : 'Starts now'}</span>`); b.title = 'Be at ' + name(j.to) + ' by ' + hm(j.at); b.onclick = () => take(j); }
    if (!L.length) mk('p', w, '', 'No train is near the start of a job right now. Wait a minute and open this again.'); const f = mk('div', w, 'ft'); mk('button', f, '', 'New list').onclick = open; mk('button', f, '', 'Close').onclick = shut; jobs.classList.add('on'); w.querySelector('button')?.focus({ preventScroll: true });
  }
  function take(j) { if (!sim.trains.includes(j.T)) return open(); shut(); APP.setRate(1); D = { T: j.T, to: j.to.st, toName: name(j.to), by: j.at, from: name(j.from), log: [], red: 0, phase: 'wait', trip: j.T.trip?.id }; APP.follow = j.T; APP.views.set('cab'); document.body.classList.add('driving'); APP.trainInfo?.hide?.(); if (j.T.state === 'dwell') mine(); }
  function mine() { const T = D.T; D.phase = 'drive'; APP.setRate(1); T.man = { notch: -3, open: T.dwell > 6, served: true, trip: false, over: 0, warn: false, vigil: 0 }; tell(`Your train. Drive to ${D.toName}, be there by ${hm(D.by)}`, 'good', 7); }
  // taking over the train being ridden, without a job: from where it is now to the end of its line
  function grabTrain(T) {
    if (D) return !!D.T.man; if (!T || !sim.trains.includes(T) || !T.model.cars[0].obj.visible) return false; const R = T.R, i = R.loop ? T.si + 5 : R.stops.length - 1, s = R.stop(i), at = T.sch?.[i]; if (!s) return false; APP.setRate(1);
    D = { T, to: s.st, toName: name(s), by: at != null ? at + sim.off - 30 : sim.t + 60 * 5 * Math.max(1, i - T.si), from: name(R.stop(T.si)), log: [], red: 0, phase: 'drive', trip: T.trip?.id }; APP.follow = T; document.body.classList.add('driving'); APP.trainInfo?.hide?.(); if (T.state === 'dwell') { mine(); return true; }
    T.man = { notch: 0, open: false, served: false, trip: false, over: 0, warn: false, vigil: 0 }; tell(`You are driving. Next stop ${name(R.stop(T.si))}`, 'good', 6); return true;
  }
  function stop() { if (!D) return; const T = D.T; delete T.man; D = null; grab = null; document.body.classList.remove('driving'); }
  function finish() {
    const L = D.log, red = D.red, p = L.length ? Math.max(0, Math.round(L.reduce((a, q) => a + q.p, 0) / L.length) - red * 20) : 0, stars = p >= 85 ? 3 : p >= 65 ? 2 : p >= 35 ? 1 : 0, S = save(), best = Math.max(S.best || 0, p); try { localStorage.setItem(KEY, JSON.stringify({ jobs: (S.jobs || 0) + 1, stars: (S.stars || 0) + stars, best })); } catch { /* private window */ }
    const a = D.from, b = D.toName; stop(); jobs.innerHTML = ''; const w = mk('div', jobs, 'w', `<h2>${safe(a)} to ${safe(b)}</h2><div class="st">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div><p>${p} points out of 100${red ? `, with ${red} red signal${red > 1 ? 's' : ''} passed too fast` : ''}. Best so far: ${best}.</p>`), t = mk('table', w, '', '<tr><th>Station</th><th>Stopped</th><th>Time</th><th>Speed</th><th>Points</th></tr>');
    for (const q of L) mk('tr', t, '', q.miss ? `<td>${safe(q.st)}</td><td colspan="3">Missed</td><td>0</td>` : `<td>${safe(q.st)}</td><td>${Math.abs(q.off).toFixed(1)} m ${q.off >= 0 ? 'before' : 'past'}</td><td>${q.late > 45 ? Math.round(q.late / 60 * 10) / 10 + ' min late' : 'On time'}</td><td>${q.over > 2 ? Math.round(q.over) + ' km/h over' : 'Kept the limit'}</td><td>${q.p}</td>`);
    const f = mk('div', w, 'ft'); mk('button', f, '', 'Next job').onclick = open; mk('button', f, '', 'Close').onclick = shut; jobs.classList.add('on');
  }
  const put = (e, s) => { if (e.textContent !== s) e.textContent = s; };
  hooks.tick.push(() => {
    if (!D) return; let T = D.T; if (!sim.trains.includes(T)) { const q = sim.trains.find(x => D.trip && x.trip?.id === D.trip); if (!q) { APP.shell?.toast?.('The train is no longer running', 4000); stop(); return; } q.man = T.man; T = D.T = q; APP.follow = q; }
    if (APP.follow !== T) { stop(); return; } if (env.rate > 10) APP.setRate(10); if (D.phase === 'wait' && T.state === 'dwell') mine();
    const R = T.R, m = T.man, st = R.stop(T.si), d = R.stopD(T.si) - T.d, nx = R.sigS(T.sj), lv = nx >= 0 ? sim.level[nx] : 3, sd = R.sigD(T.sj) - T.d, lim = Math.round(R.msAt(T.d) * 3.6);
    if (D.over || m && D.last && T.state === 'dwell' && m.served && m.open && T.dwell <= 7) { finish(); return; }
    put(cSpeed.b, Math.round(T.v * 3.6) + ' / ' + lim); cSpeed.b.style.color = T.v * 3.6 > lim + 3 ? '#ff6a5c' : ''; put(cNext.b, st ? name(st) : '–'); put(cDist.b, T.state === 'dwell' ? 'At the platform' : d > 995 ? (d / 1000).toFixed(1) + ' km' : d > 30 ? Math.round(d / 5) * 5 + ' m' : d.toFixed(0) + ' m'); const b = T.sch?.[T.si]; put(cTime.s, T.state === 'dwell' ? 'Booked to leave' : 'Booked to arrive'); put(cTime.b, b == null ? '–' : hm(b + sim.off - (T.state === 'dwell' ? 0 : 30)));
    put(cSig.b, (['Red, stop', 'Yellow', 'Double yellow', 'Green'][lv]) + (sd < 5000 ? ' ' + Math.max(0, Math.round(sd / 10) * 10) + ' m' : '')); cSig.b.style.color = ['#ff6a5c', '#ffd23c', '#ffd23c', '#4fe08a'][lv]; put(cNotch.b, !m ? 'Automatic' : m.notch > 0 ? 'Power ' + m.notch : m.notch === 0 ? 'Coasting' : m.notch === -5 ? 'Emergency' : 'Brake ' + -m.notch);
    let t = '', k = ''; if (D.phase === 'wait') t = `You take over at ${D.from}`; else if (D.say && performance.now() < D.say[2]) [t, k] = D.say; else if (m.atp) { t = 'Too fast. The train is braking by itself'; k = 'bad'; } else if (m.atp2) { t = 'Red signal ahead. The train is braking by itself'; k = 'bad'; } else if (T.state === 'dwell') t = !m.served && !m.open ? 'Open the doors' : m.open ? T.dwell > 7 ? `Passengers are getting on, ${Math.ceil(T.dwell - 6.5)} s` : 'Close the doors' : lv === 0 && sd < 400 ? 'Wait for the signal' : 'Get ready to leave'; else if (T.v < 0.1 && m.notch <= 0 && d > 12) t = sd < 60 && lv === 0 ? 'Wait for the signal' : 'Push the power handle'; else if (d < T.v * T.v / 1.3 + 60 && m.notch >= 0 && d < 1500 && T.v > 6) t = `Brake now for ${name(st)}`;
    put(msg, t); msg.className = 'msg ' + k; put(dB.firstChild, m?.open ? 'Close doors' : 'Open doors');
  });
  return APP.drive = { grab: grabTrain, open, list, take, stop, notch, doors, get now() { return D; } };
}
