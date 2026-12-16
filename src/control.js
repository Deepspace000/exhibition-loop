// The "Weather / Traffic / Settings" window: weather and time, how much traffic there is, and the settings used most, without leaving the view.
const PRESET = [
  ['Clear', { cloud: 0.05, rain: 0, storm: 0, fog: 0, wind: 0.15 }], ['Partly cloudy', { cloud: 0.35, rain: 0, storm: 0, fog: 0, wind: 0.25 }], ['Overcast', { cloud: 0.95, rain: 0, storm: 0, fog: 0, wind: 0.3 }],
  ['Light rain', { cloud: 0.85, rain: 0.25, storm: 0, fog: 0.05, wind: 0.3 }], ['Heavy rain', { cloud: 1, rain: 0.8, storm: 0, fog: 0.12, wind: 0.5 }], ['Thunderstorm', { cloud: 1, rain: 0.9, storm: 0.8, fog: 0.08, wind: 0.8 }], ['Fog', { cloud: 0.5, rain: 0, storm: 0, fog: 0.65, wind: 0.03 }],
];
const TIMES = [['Sunrise', 330], ['Morning', 480], ['Midday', 720], ['Afternoon', 930], ['Sunset', 1095], ['Night', 1260], ['Midnight', 0]];
const RATES = [1, 2, 5, 10, 60, 600];

export function buildControl(APP, DAYS) {
  const S = APP.shell.settings, env = APP.env, el = document.createElement('div'); el.id = 'ctl'; el.hidden = true; document.body.appendChild(el);
  for (const n of ['wheel', 'pointerdown', 'dblclick']) el.addEventListener(n, e => e.stopPropagation());
  const T = APP.traf = Object.assign({ mode: 'day', road: 0.6, bus: 0.6, people: 0.6, boats: 1 }, S.traf || {}); S.traf = T;
  const h = (tag, a, ...kids) => { const e = document.createElement(tag); for (const k in a || {}) k.startsWith('on') ? e[k] = a[k] : k === 'text' ? e.textContent = a[k] : e.setAttribute(k, a[k]); e.append(...kids); return e; };
  let tab = 'weather', sync = [];
  const save = () => APP.shell.saveSettings();
  const btn = (text, on, f, title) => h('button', { class: on ? 'on' : '', title: title || '', onclick: e => { f(); e.currentTarget.blur(); render(); }, text });
  const row = (...k) => h('div', { class: 'ct-row' }, ...k), head = t => h('h5', { text: t }), note = t => h('div', { class: 'ct-note', text: t });
  const slide = (label, max, get, set, fmt, off) => {
    const val = h('span', { class: 'ct-v' }), inp = h('input', { type: 'range', min: 0, max, step: 1, 'aria-label': label }); inp.oninput = () => { set(+inp.value); val.textContent = fmt(+inp.value); };
    const s = () => { const v = Math.round(get()); inp.disabled = !!off?.(); if (document.activeElement !== inp || inp.disabled) inp.value = v; val.textContent = fmt(+inp.value); }; inp.onchange = () => { save(); inp.blur(); }; s(); sync.push(s);
    return h('label', { class: 'ct-s' }, h('span', { text: label }), inp, val);
  };
  const pc = v => v + '%', hm = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.floor(m) % 60).padStart(2, '0')}`;

  const tabs = {
    weather: ['Weather', () => {
      const W = APP.weather, live = () => W.mode === 'live', real = S.clockMode === 'real', st = note(''), pic = h('div', { class: 'ct-wx' });
      sync.push(() => { const t = W.big?.(112) || ''; if (pic._t !== t) { pic._t = t; pic.innerHTML = t; } });
      sync.push(() => { st.textContent = live() ? W.status || 'Live weather.' : 'Pick one below, or move the sliders.'; });
      const own = v => { S.weather = { ...W.state, ...v }; S.weatherMode = 'manual'; if (live()) W.setMode('manual'); W.set(S.weather); };
      const is = p => !live() && Object.keys(p).every(k => Math.abs(p[k] - W.state[k]) < 0.015);
      const day = h('select', { title: 'Day of the week', onchange: e => { APP.shell.manualClock(); env.day = +e.target.value; e.target.blur(); } }, ...DAYS.map((d, i) => h('option', { value: i, text: d }))); sync.push(() => { if (document.activeElement !== day) day.value = env.day ?? 3; });
      return [pic, row(btn('Live Brisbane weather', live(), () => { S.weatherMode = 'live'; W.setMode('live'); save(); }), btn('Set it yourself', !live(), () => { own({}); save(); })), st,
        row(...PRESET.map(([n, p]) => btn(n, is(p), () => { own(p); save(); }))),
        ...[['cloud', 'Cloud'], ['rain', 'Rain'], ['storm', 'Storm'], ['fog', 'Fog'], ['wind', 'Wind']].map(([k, t]) => slide(t, 100, () => W.state[k] * 100, v => own({ [k]: v / 100 }), pc)),
        head('Time'), row(btn('Brisbane time now', real, () => { S.clockMode = 'real'; save(); APP.shell.applyClock(); }), btn('Set it yourself', !real, () => { APP.shell.manualClock(); }), day),
        slide('Time', 1439, () => env.minutes, v => { if (S.clockMode === 'real') APP.shell.manualClock(); env.minutes = v; }, hm), row(...TIMES.map(([n, m]) => btn(n, false, () => { APP.shell.manualClock(); env.minutes = m; }))),
        head('Speed of the clock and trains'), row(...RATES.map(r => btn('×' + r, env.rate === r, () => { APP.shell.manualClock(); APP.setRate(r); })))];
    }],
    traffic: ['Traffic', () => {
      const off = () => T.mode === 'day', sl = (k, t) => slide(t, 100, () => (off() ? APP.trafNow?.(k) ?? T[k] : T[k]) * 100, v => { T[k] = v / 100; APP.crowd?.(true); }, pc, off);
      return [head('How much traffic'), row(btn('Follow the time of day', T.mode === 'day', () => { T.mode = 'day'; save(); APP.crowd?.(true); }), btn('Set it yourself', T.mode === 'own', () => { for (const k of ['road', 'bus', 'people', 'boats']) T[k] = APP.trafNow?.(k) ?? T[k]; T.mode = 'own'; save(); APP.crowd?.(true); })),
        note(off() ? 'Busy in the rush hours, quiet at night. Weekends are different from weekdays.' : 'The amounts stay as you set them, whatever the time is.'), sl('road', 'Cars and trucks'), sl('bus', 'Buses'), sl('people', 'People'), sl('boats', 'Boats'),
        row(btn('None', false, () => all(0)), btn('Quiet', false, () => all(0.2)), btn('Steady', false, () => all(0.55)), btn('Busy', false, () => all(1)))];
      function all(v) { T.mode = 'own'; for (const k of ['road', 'bus', 'people', 'boats']) T[k] = v; save(); APP.crowd?.(true); }
    }],
    settings: ['Settings', () => {
      const out = [head('Picture quality'), row(...[['high', 'High'], ['medium', 'Medium'], ['low', 'Low']].map(([v, t]) => btn(t, S.quality === v, () => APP.shell.setQuality(v)))), head('Show'), row(...APP.shell.toggleButtons().filter(b => !/^(Level|Put)/.test(b.textContent)).map(b => btn(b.textContent, b.classList.contains('on'), () => { b.click(); APP.shell.saveToggles(); })))];
      if (APP.audio) { S.vol = S.vol || {}; out.push(head('Sound'), ...APP.audio.volumes.map(([k, t, d]) => slide(t, 100, () => (S.vol[k] ?? d) * 100, v => { S.vol[k] = v / 100; APP.audio.setVolume(k, v / 100); }, pc))); }
      out.push(row(btn('All settings', false, () => APP.shell.openSettings()))); return out;
    }],
  };
  // ---- Stats: what is in the model, counted. The top part changes as you watch; the rest is counted once.
  const num = v => v == null || Number.isNaN(v) ? '–' : Math.round(v).toLocaleString('en-AU'), km = m => (m / 1000).toFixed(m < 100000 ? 1 : 0) + ' km';
  const lengthOf = L => { let t = 0; for (const o of L) { const p = o.p; if (p) for (let i = 1; i < p.length; i++) t += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); } return t; };
  let fixed = null; const pic = { fps: 0, tri: 0, calls: 0, n: 0, t: 0, on: false };
  const meter = () => {      // counts one frame's triangles while the Stats tab is open
    const info = APP.renderer.info; if (el.hidden || tab !== 'stats') { info.autoReset = true; pic.on = false; return; } requestAnimationFrame(meter);
    info.autoReset = false; pic.tri = info.render.triangles; pic.calls = info.render.calls; info.reset(); pic.n++; const now = performance.now(); if (now - pic.t >= 1000) { pic.fps = pic.n * 1000 / (now - pic.t); pic.n = 0; pic.t = now; }
  };
  const statsFixed = APP.statsFixed = () => {
    if (APP.packs?.all?.stats) return APP.packs.all.stats;      // only the suburbs near the view are in memory: the totals of the whole map were counted when the packs were made (tools/bake_life.py)
    const S = APP.world.S, G = APP.green?.counts || {}, R = APP.roadsigns?.counts || {}, P = APP.power || {}, St = APP.stations?.counts || {}, A = APP.airport?.F || {}, K = APP.kerb || {}, gr = Object.values(APP.graffiti?.count || {}).reduce((a, b) => a + b, 0);
    return [
      ['Roads', [['Roads', num(S.roads.length)], ['Length of all roads', km(lengthOf(S.roads))], ['Kerb', km(K.metres)], ['Parked cars', num(K.parked)], ['Parked Uber cars', num(K.uber)], ['Vehicle designs', num(APP.fleet?.list?.filter(m => m.share || m.park).length || 7)], ['Junctions with traffic lights', num(R.junctions)], ['Traffic lights', num(R.heads)], ['Traffic light poles', num(R.signalPoles)], ['Road signs', num(R.plates)],
        ['Stop signs', num(R.stop)], ['Give way signs', num(R.give)], ['Speed signs', num(R.speed)], ['Street name signs', num(R.blade)], ['Street lamps', num(APP.lamps?.lamps)], ['Level crossings', num(APP.crossings?.list?.length)], ['Big bridges', num(APP.bridges?.names?.length)]]],
      ['Railway', [['Track', km(lengthOf(S.rails))], ['Stations', num(St.stations)], ['Platforms', num(St.platforms)], ['Signals', num(S.signals.length)], ['Tunnel mouths', num(APP.tunnels?.count)], ['Platform clocks', num(St.clocks)], ['Platform screens', num(St.monitors)], ['Escalators', num(APP.escalators?.count)], ['Railway staff', num((APP.staff?.hired?.platform || 0) + (APP.staff?.hired?.track || 0))]]],
      ['Plants', [['Trees', num(G.trees)], ['Broad-leaf trees', num(G.broad)], ['Fig trees', num(G.fig)], ['Moreton Bay figs', num(G.mbf)], ['Gum trees', num(G.gum)], ['Lemon-scented gums', num(G.lemon)], ['Palms', num(G.palm)], ['Poincianas', num(G.poin)], ['Jacarandas', num(G.jac)], ['Wattles', num(G.wattle)], ['Kauri pines', num(G.kauri)], ['Bottle trees', num(G.bottle)], ['Flame trees', num(G.flame)], ['Shrubs', num(G.shrub)], ['Flowering plants', num(G.flower)], ['Garden beds', num(G.bed)], ['Hedges', num(G.hedges)], ['Fences', num(G.fences)]]],
      ['City', [['Buildings', num(S.buildings.length)], ['Named places', num(S.pois.length)], ['Power poles', num(P.poles)], ['Power transformers', num(P.transformers)], ['Graffiti pieces', num(gr)], ['Ferry stops', num(APP.boats?.stops?.length)], ['Airport gates', num(A.gates?.length)], ['Plane parking spots', num(A.stands?.length)], ['Airport light masts', num(APP.airport?.masts)], ['Night lights on towers', num(APP.nightfx?.count)]]],
    ];
  };
  const statsLive = () => {
    const T = APP.life?.traffic, P = APP.life?.people, tr = APP.sim?.trains || [], by = {}, md = {}; for (const v of T?.veh || []) { by[v.type] = (by[v.type] || 0) + 1; if (v.md) md[v.md.name] = (md[v.md.name] || 0) + 1; }
    return [['Trains running', num(tr.length)], ['Carriages', num(tr.reduce((a, t) => a + (Array.isArray(t.cars) ? t.cars.length : +t.cars || 0), 0))], ['Passengers on trains', num(tr.reduce((a, t) => a + (t.pax || 0), 0))],
      ['Cars', num(by.car || 0)], ['SUVs', num(by.suv || 0)], ['Utes', num(by.ute || 0)], ['Vans', num(by.van || 0)], ['Trucks', num(by.truck || 0)], ['Uber cars', num(by.uber || 0)], ['Buses', num(by.bus || 0)], ['Motorbikes', num(by.bike || 0)], ['Taxis', num(md.taxi || 0)], ['Police cars', num(md.police || 0)], ['Ambulances', num(md.ambulance || 0)], ['Fire engines', num(md.fire_engine || 0)],
      ['People', num(P?.count)], ['People on platforms', num(P?.platform)], ['Boats', num(APP.boats?.count)], ['Planes', num(APP.planes?.now?.length)], ['Birds flying', num(APP.green?.counts?.birds)], ...Object.entries(APP.green?.counts?.birdKinds || {}).map(([k, v]) => [({ ibis: 'Ibis flying', cockatoo: 'Cockatoos', crow: 'Crows', magpie: 'Magpies', rosella: 'Rosellas', lorikeet: 'Lorikeets' })[k] || k, num(v)]), ['Ibis on the ground', num(APP.green?.counts?.ibisGround)],
      ['Pictures each second', pic.fps ? num(pic.fps) : '…'], ['Triangles drawn each picture', pic.tri ? num(pic.tri) : '…'], ['Things drawn each picture', pic.calls ? num(pic.calls) : '…']];
  };
  tabs.stats = ['Stats', () => {
    if (!pic.on) { pic.on = true; pic.t = performance.now(); pic.n = 0; requestAnimationFrame(meter); }
    const line = ([t, v]) => h('div', { class: 'ct-st' }, h('span', { text: t }), h('b', { text: v })), live = h('div', {}); let lastT = 0;
    sync.push(() => { const now = performance.now(); if (now - lastT < 900 && live.childElementCount) return; lastT = now; live.replaceChildren(...statsLive().map(line)); });
    fixed = fixed || statsFixed();
    return [head('Right now'), live, ...fixed.flatMap(([t, rows]) => [head(t), ...rows.map(line)])];
  }];
  const bar = h('div', { class: 'ti-head' }, h('b', { text: 'Weather / Traffic / Settings' }), h('button', { 'data-act': 'close', title: 'Close (O)', onclick: () => show(false), text: 'Close' })), tabRow = h('div', { class: 'ti-tabs' }), body = h('div', { class: 'ti-body' }); el.append(bar, tabRow, body);
  function render() { sync = []; tabRow.replaceChildren(...Object.keys(tabs).map(k => h('button', { class: k === tab ? 'on' : '', onclick: () => { tab = k; render(); body.scrollTop = 0; }, text: tabs[k][0] }))); const y = body.scrollTop; body.replaceChildren(...tabs[tab][1]()); for (const f of sync) f(); body.scrollTop = y; }
  const open = document.createElement('button'); open.textContent = 'Weather / Traffic / Settings [O]'; open.title = 'Change the weather, the time, the traffic and the settings'; open.className = 'ct-open'; open.onclick = () => { api.toggle(); open.blur(); }; document.getElementById('buttons').prepend(open);
  function show(v, t) { if (t) tab = t; el.hidden = !v; open.classList.toggle('on', v); if (v) render(); }
  const api = APP.control = { show, toggle: () => show(el.hidden) };
  addEventListener('keydown', e => { if (e.key.toLowerCase() === 'o' && !e.repeat && !e.ctrlKey && !e.metaKey && !document.body.classList.contains('menu-open') && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName || '')) api.toggle(); });
  setInterval(() => { if (!el.hidden) for (const f of sync) f(); }, 300); return api;
}
