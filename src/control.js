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
      const W = APP.weather, live = () => W.mode === 'live', real = S.clockMode === 'real', st = note('');
      sync.push(() => { st.textContent = live() ? W.status || 'Live weather.' : 'Pick one below, or move the sliders.'; });
      const own = v => { S.weather = { ...W.state, ...v }; S.weatherMode = 'manual'; if (live()) W.setMode('manual'); W.set(S.weather); };
      const is = p => !live() && Object.keys(p).every(k => Math.abs(p[k] - W.state[k]) < 0.015);
      const day = h('select', { title: 'Day of the week', onchange: e => { APP.shell.manualClock(); env.day = +e.target.value; e.target.blur(); } }, ...DAYS.map((d, i) => h('option', { value: i, text: d }))); sync.push(() => { if (document.activeElement !== day) day.value = env.day ?? 3; });
      return [head('Weather'), row(btn('Live Brisbane weather', live(), () => { S.weatherMode = 'live'; W.setMode('live'); save(); }), btn('Set it yourself', !live(), () => { own({}); save(); })), st,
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
  const bar = h('div', { class: 'ti-head' }, h('b', { text: 'Weather / Traffic / Settings' }), h('button', { 'data-act': 'close', title: 'Close (O)', onclick: () => show(false), text: 'Close' })), tabRow = h('div', { class: 'ti-tabs' }), body = h('div', { class: 'ti-body' }); el.append(bar, tabRow, body);
  function render() { sync = []; tabRow.replaceChildren(...Object.keys(tabs).map(k => h('button', { class: k === tab ? 'on' : '', onclick: () => { tab = k; render(); body.scrollTop = 0; }, text: tabs[k][0] }))); const y = body.scrollTop; body.replaceChildren(...tabs[tab][1]()); for (const f of sync) f(); body.scrollTop = y; }
  const open = document.createElement('button'); open.textContent = 'Weather / Traffic / Settings [O]'; open.title = 'Change the weather, the time, the traffic and the settings'; open.className = 'ct-open'; open.onclick = () => { api.toggle(); open.blur(); }; document.getElementById('buttons').prepend(open);
  function show(v, t) { if (t) tab = t; el.hidden = !v; open.classList.toggle('on', v); if (v) render(); }
  const api = APP.control = { show, toggle: () => show(el.hidden) };
  addEventListener('keydown', e => { if (e.key.toLowerCase() === 'o' && !e.repeat && !e.ctrlKey && !e.metaKey && !document.body.classList.contains('menu-open') && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName || '')) api.toggle(); });
  setInterval(() => { if (!el.hidden) for (const f of sync) f(); }, 300); return api;
}
