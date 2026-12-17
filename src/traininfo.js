// On-screen train information: the list of trains on the map, the card for the chosen train, and the readout along the bottom.
const ROLE = { dm: 'Driving motor car', pan: 'Trailer with pantograph', mid: 'Motor car' };

export function buildTrainInfo(APP) {
  const { sim, hooks, world } = APP, SV = APP.service, S = world.S, esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const mk = (id, html) => { const d = document.createElement('div'); d.id = id; d.innerHTML = html; document.body.appendChild(d); for (const n of ['wheel', 'pointerdown', 'dblclick']) d.addEventListener(n, e => e.stopPropagation()); return d; };
  const byId = id => sim.trains.find(t => t.id === +id), kv = r => `<table class="ti-kv">${r.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>`;
  let down = false; addEventListener('pointerdown', e => { down = !!e.target.closest?.('#tcard, #tlist'); }, true); addEventListener('pointerup', () => setTimeout(() => down = false, 0), true);
  const put = (el, html) => { if (down || el._h === html) return; el._h = html; const y = el.scrollTop; el.innerHTML = html; el.scrollTop = y; };      // nothing is rebuilt while the mouse button is down
  // ---- list of trains on the map, newest first
  const list = mk('tlist', '<div class="ti-head"><b></b><button data-a="x">Close</button></div><div class="ti-scroll"></div>'), lh = list.querySelector('b'), lb = list.querySelector('.ti-scroll'); list.hidden = true;
  const btn = document.createElement('button'); btn.textContent = 'Trains on the map [F]'; btn.onclick = () => { list.hidden = !list.hidden; btn.classList.toggle('on', !list.hidden); tick(true); btn.blur(); };
  function drawList() {
    const t = `Trains on the map: ${sim.trains.length}`; if (lh.textContent !== t) lh.textContent = t;
    put(lb, [...sim.trains].sort((a, b) => b.id - a.id).map(T => { const n = SV.next(T), l = SV.late(T); return `<div class="ti-row ${APP.follow === T ? 'on' : ''}" data-t="${T.id}"><b>${T.run}</b><span>${esc(T.dest)}</span><span class="r">${n ? `${n.st.name} P${n.st.plat}, ${SV.mins(n.t)}` : 'Leaving the map'}</span><small>${T.R.svc.label}, ${SV.type(T)}<br>${SV.status(T)}</small><small class="r ${l >= 60 ? 'ti-late' : ''}">${SV.lateText(l)}<br>Arrived ${SV.clock(T.start.t)}</small></div>`; }).join(''));
  }
  list.addEventListener('click', e => { if (e.target.closest('[data-a=x]')) return btn.onclick(); const r = e.target.closest('[data-t]'), T = r && byId(r.dataset.t); if (T) { down = false; APP.follow = T; show(T); } });
  // ---- card for the chosen train
  const card = mk('tcard', '<div class="ti-head"><b></b><button data-a="x" title="Press I to open it again">Close</button></div><div class="ti-tabs"></div><div class="ti-body"></div>'), ch = card.querySelector('b'), ct = card.querySelector('.ti-tabs'), cb = card.querySelector('.ti-body'); card.hidden = true;
  const TABS = [['now', 'Now'], ['time', 'Timetable'], ['pax', 'Passengers'], ['tech', 'Technical']];
  let cur = null, tab = 'now', shut = false, seen = null;
  function show(T, t) { cur = T; shut = false; if (t) tab = t; tick(true); }
  const body = {
    now(T) {
      const nx = T.R.sigS(T.sj), n = SV.next(T), l = SV.late(T);
      return kv([['Going to', esc(T.dest)], ['Train', SV.type(T)], ['Line', T.R.svc.label], ['Now', SV.status(T)], ['Speed', `${Math.round(T.v * 3.6)} km/h, limit ${Math.round(T.R.msAt(T.d) * 3.6)}`], ['Next signal', nx >= 0 ? `${S.signals[nx].name}, ${['red', 'yellow', 'double yellow', 'green'][sim.level[nx]]}, ${Math.max(0, Math.round(T.R.sigD(T.sj) - T.d))} m ahead` : 'none'], ['Next stop', n ? `${n.st.name} platform ${n.st.plat}, ${SV.clock(sim.t + n.t)}` : 'Leaves the map'], ['Running', `<span class="${l >= 60 ? 'ti-late' : ''}">${SV.lateText(l)}</span>`], ['Passengers', `${T.pax} of ${T.cap}`]])
        + `<div class="ti-btns"><button data-a="follow" class="${APP.follow === T ? 'on' : ''}">${APP.follow === T ? 'Following' : 'Follow'}</button><button data-a="cab">Driver's cab</button><button data-a="pass">Trackside</button><button data-a="cine">Cinematic</button></div>`;
    },
    time(T) {
      return `<table><tr><th>Station</th><th>Plat</th><th>Booked</th><th>Arrives</th><th></th></tr>` + SV.timetable(T).map(r => `<tr class="${r.at ? 'ti-at' : r.done ? 'ti-done' : ''}"><td>${r.s.name}</td><td>${r.s.plat}</td><td>${r.booked}</td><td>${r.actual}</td><td class="${r.late >= 60 ? 'ti-late' : ''}">${r.at ? 'Here' : r.late >= 60 ? Math.round(r.late / 60) + ' late' : r.done ? 'Left' : ''}</td></tr>`).join('')
        + `</table><div class="ti-note">${T.R.loop ? 'This train goes round the loop all day. The times show the current lap.' : `Came onto the map at ${SV.clock(T.start.t)}. These are the stations on this map. The train carries on to ${esc(T.dest.replace(/^T\d+ /, ''))}.`} The timetable is made by the simulation. It is not Queensland Rail's published timetable.</div>`;
    },
    pax(T) {
      const max = T.cap / T.cars.length, g = [...T.log.entries()].slice(-5).reverse();
      return kv([['On board', `${T.pax} of ${T.cap} (${Math.round(T.pax / T.cap * 100)}% full)`], ...(T.kind === 'NGR' ? [['Seats', `454, ${T.pax <= 454 ? 'enough for everyone' : T.pax - 454 + ' people standing'}`]] : []), ['Weight of people', `about ${Math.round(T.pax * 0.075)} t`]])
        + `<div class="ti-cars">${T.cars.map((n, i) => `<div title="Car ${i + 1}"><i style="height:${Math.min(100, Math.round(n / max * 100))}%;background:${n / max > 0.8 ? '#b5382f' : n / max > 0.5 ? '#b98a1c' : '#2f7f86'}"></i><span>${n}</span></div>`).join('')}</div><div class="ti-note" style="margin:0">People in each car, front car on the left</div>`
        + (g.length ? `<h5>At the last stops</h5><table><tr><th>Station</th><th>Off</th><th>On</th></tr>${g.map(([i, q]) => `<tr><td>${T.R.stop(i).name}</td><td>${q.off}</td><td>${q.on}</td></tr>`).join('')}</table>` : '') + `<div class="ti-note">Passenger numbers are simulated from the time and day of the week.${T.kind === 'NGR' ? '' : ' Capacity of the IMU 160 is an estimate.'}</div>`;
    },
    tech(T) {
      const p = SV.power(T), live = [['Traction', p.mode], ['Acceleration', `${(T.acc || 0).toFixed(2)} m/s²`], ...(p.kw != null ? [['Power at wheels', p.kw < -5 ? `${Math.round(-p.kw)} kW braking` : `${Math.max(0, Math.round(p.kw))} kW of ${1440 * T.sets.length}`], ['Overhead current', `about ${Math.max(0, Math.round(p.kw / 0.88 / 25))} A at 25 kV`], ['Total weight', `${p.t.toFixed(0)} t with passengers`]] : []), ['Doors', T.door > 0.02 ? (T.doorSide > 0 ? 'Open, left side' : 'Open, right side') : 'Closed and locked'], ['Distance covered', ((T.d - T.start.d) / 1000).toFixed(2) + ' km']];
      const cls = [...new Set(T.sets.map(s => SV.classOf(T, s)))];
      return '<h5>Right now</h5>' + kv(live) + cls.map(c => `<h5>${SV.SPECS[c].name}</h5>` + kv(SV.SPECS[c].rows)).join('') + '<h5>Cars, front to back</h5>' + `<table>${T.formation().map(c => `<tr><td>${c.num}</td><td>${ROLE[c.role]}</td></tr>`).join('')}</table><div class="ti-note">Class figures: Wikipedia. "Right now" is worked out by the simulation.</div>`;
    },
  };
  ct.innerHTML = TABS.map(([a, b]) => `<button data-tab="${a}">${b}</button>`).join('');
  function drawCard() {
    if (cur && !sim.trains.includes(cur)) cur = null;
    if (APP.follow !== seen) { if (APP.follow && APP.follow !== cur) { cur = APP.follow; shut = false; } seen = APP.follow; }
    const on = !!cur && !shut; card.hidden = !on; ib.classList.toggle('on', on); if (!on) return;
    const t = `${cur.run} to ${cur.dest}`; if (ch.textContent !== t) ch.textContent = t; ct.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab)); put(cb, body[tab](cur));
  }
  card.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !cur) return; down = false; const a = b.dataset.a;
    if (b.dataset.tab) { tab = b.dataset.tab; cb.scrollTop = 0; } else if (a === 'x') shut = true; else { APP.follow = seen = cur; APP.views?.set(a === 'follow' ? 'orbit' : a); }
    b.blur(); tick(true);
  });
  const ib = document.createElement('button'); ib.textContent = 'Train info [I]'; ib.onclick = () => { if (cur && !shut) shut = true; else { cur = cur || APP.follow || sim.trains.find(t => t.R.loop) || sim.trains[0]; shut = false; } tick(true); ib.blur(); };
  // ---- readout along the bottom: latest event on the left, then what is due where
  const ro = mk('readout', '<div class="ro-now"></div><div class="ro-run"><div class="ro-text"></div></div>'), now = ro.querySelector('.ro-now'), run = ro.querySelector('.ro-text'); let lastE = null, roOn = true, hold = 0; const queue = [];
  SV.listeners.push(e => { queue.push(e); if (queue.length > 4) queue.shift(); });
  function fill() {
    const out = [], item = (T, s) => `<span ${T ? `data-t="${T.id}"` : ''}>${s}</span>`, bad = s => `<b class="bad">${s}</b>`, W = APP.weather?.details;
    for (const [st, name] of SV.stations()) { const d = SV.departures(st, 3); if (d.length) out.push(`<span class="ro-st">${name}</span>` + d.map(o => item(o.T, `${o.at ? 'Now' : SV.clock(sim.t + o.t)} ${esc(o.dest)}, platform ${o.plat}${o.T ? (o.late >= 60 ? ', ' + bad(SV.lateText(o.late).toLowerCase()) : ', on time') : ''}`)).join('')); }
    for (const T of sim.trains) if (T.state === 'run' && T.v < 0.1) out.push(item(T, bad(`${T.run} to ${esc(T.dest)} is waiting at a signal`)));
    if (sim.held.size) out.push(item(null, bad(`Signals held at red: ${[...sim.held].map(i => S.signals[i].name).join(', ')}`)));
    out.push(`<span class="ro-st">On the map</span><span>${sim.trains.length} trains, about ${sim.trains.reduce((a, T) => a + (T.pax || 0), 0).toLocaleString('en-AU')} passengers</span>`);
    if (W) out.push(`<span class="ro-st">Weather</span><span>${Math.round(W.temp)} °C, ${W.text.toLowerCase()}, wind ${W.windDir} ${Math.round(W.wind)} km/h</span>`);
    run.innerHTML = out.join(''); run.style.animation = 'none'; void run.offsetWidth; run.style.animation = ''; pace();
  }
  // always the same reading speed, 70 pixels a second. A minimised readout has no width, so it is measured again when it is opened or resized.
  function pace() { const len = run.offsetWidth; if (len) run.style.animationDuration = Math.max(30, len / 70) + 's'; }
  new ResizeObserver(pace).observe(run);
  run.addEventListener('animationiteration', fill);
  ro.addEventListener('click', e => { const s = e.target.closest('[data-t]'), T = s ? byId(s.dataset.t) : e.target.closest('.ro-now') && lastE?.T; if (T && sim.trains.includes(T)) { APP.follow = T; show(T); } });
  const rb = document.createElement('button'); rb.textContent = 'Bottom readout [B]'; rb.classList.add('on'); rb.onclick = () => { roOn = !roOn; ro.hidden = !roOn; rb.classList.toggle('on', roOn); if (roOn) fill(); rb.blur(); };
  document.getElementById('buttons').append(btn, ib, rb);
  addEventListener('keydown', e => { if (e.repeat || document.body.classList.contains('menu-open')) return; const k = e.key.toLowerCase(); if (k === 'f') btn.onclick(); else if (k === 'i') ib.onclick(); else if (k === 'b') rb.onclick(); });
  let n = 0; function tick(force) { if (!force && n++ % 10) return; if (!list.hidden) drawList(); drawCard(); }
  hooks.tick.push((a, dt) => { tick(); hold -= dt; if (hold <= 0 && queue.length) { const e = queue.shift(); lastE = e; now.textContent = now.title = e.text; now.classList.remove('new'); void now.offsetWidth; now.classList.add('new'); hold = queue.length > 2 ? 2.5 : 5; } });
  now.textContent = `${sim.trains.length} trains running`; fill(); return APP.trainInfo = { show, fill, list: btn };
}
