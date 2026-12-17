// App shell: loading screen, title screen, save/load, settings, real-time clock, offline catch-up.
// Storage keys (all prefixed "btel."): btel.settings, btel.slot.1, btel.slot.2, btel.slot.3, btel.slot.auto
const NAME = 'Brisbane Trains (Early Access)', STUDIO = 'Bickering Goat Studios';
const KEY_SET = 'btel.settings', slotKey = n => 'btel.slot.' + n;
const CATCHUP_CAP = 1800;          // at most 30 simulated minutes of train warm-up after being away
const CATCHUP_STEP = 0.5;          // seconds per sim step (same as the start-up pre-run)
import { busy } from './busy.js';
import { LITE, pick, forgetLow, IPAD, TOUCH, PC, setPC } from './device.js';
const most = n => Math.min(devicePixelRatio, n), QUALITY = LITE ? { high: () => most(1.6), medium: () => most(pick(0, 1.2, 0.85)), low: () => 0.75 } : { high: () => most(2), medium: () => 1, low: () => 0.75 };
const $ = id => document.getElementById(id);
const paint = () => new Promise(r => { let done = false; const go = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 60); });
const mb = n => (n / 1048576).toFixed(1);

// ------------------------------------------------------------------ loading screen
function progress(label, frac) {
  const f = Math.max(0, Math.min(1, frac));
  const fill = $('ld-fill'); if (!fill) return;
  fill.style.width = (f * 100).toFixed(1) + '%'; $('ld-pct').textContent = Math.round(f * 100) + '%'; $('ld-text').textContent = label;
}
export const loader = {
  progress,
  async step(label, frac) { progress(label, frac); await paint(); },
};
globalThis.btelPaint = () => { progress('Terrain, roads and buildings', 0.52); return paint(); };                                  // used by world.js after the download
globalThis.btelDownload = (n, total) => {                      // used by world.js while downloading
  progress(total && n <= total ? `Map data ${mb(n)} of ${mb(total)} MB` : `Map data ${mb(n)} MB`, 0.02 + 0.48 * (total && n <= total ? n / total : 0.5));
};

// ------------------------------------------------------------------ helpers
// the three classes of computer in the settings, each with a small drawing
const pcPic = k => `<svg viewBox="0 0 120 84" aria-hidden="true">` + (k === 'high'
  ? `<rect x="34" y="6" width="52" height="72" rx="4" fill="#15181d" stroke="#5a6470" stroke-width="2"/><rect x="39" y="11" width="42" height="62" rx="2" fill="#0b1422" stroke="#2f6fd0"/><circle cx="60" cy="24" r="9" fill="none" stroke="#f04fd0" stroke-width="2.5"/><circle cx="60" cy="24" r="3" fill="#f04fd0"/><rect x="42" y="40" width="36" height="9" rx="1.5" fill="#2a2f37" stroke="#39d98a" stroke-width="1.5"/><circle cx="49" cy="44.5" r="3" fill="#39d98a"/><circle cx="60" cy="44.5" r="3" fill="#39d98a"/><circle cx="71" cy="44.5" r="3" fill="#39d98a"/><rect x="42" y="53" width="36" height="9" rx="1.5" fill="#2a2f37" stroke="#39c6f0" stroke-width="1.5"/><circle cx="49" cy="57.5" r="3" fill="#39c6f0"/><circle cx="60" cy="57.5" r="3" fill="#39c6f0"/><circle cx="71" cy="57.5" r="3" fill="#39c6f0"/><rect x="38" y="78" width="10" height="3" fill="#5a6470"/><rect x="72" y="78" width="10" height="3" fill="#5a6470"/>`
  : k === 'mid'
  ? `<rect x="38" y="12" width="44" height="66" rx="3" fill="#2b3036" stroke="#6b747e" stroke-width="2"/><rect x="43" y="17" width="34" height="5" fill="#15181d"/><rect x="43" y="25" width="34" height="5" fill="#15181d"/><circle cx="60" cy="48" r="10" fill="#1b1f24" stroke="#8a939c" stroke-width="2"/><path d="M60 40v16M52 48h16" stroke="#8a939c" stroke-width="2"/><circle cx="48" cy="70" r="2" fill="#39d98a"/><rect x="54" y="68" width="22" height="4" rx="1" fill="#15181d"/><rect x="41" y="78" width="9" height="3" fill="#6b747e"/><rect x="70" y="78" width="9" height="3" fill="#6b747e"/>`
  : `<rect x="34" y="8" width="52" height="40" rx="4" fill="#d9d2bd" stroke="#8f8a78" stroke-width="2"/><rect x="40" y="13" width="40" height="28" rx="5" fill="#27413a"/><path d="M45 20h18M45 25h26M45 30h12" stroke="#6fd08a" stroke-width="1.6"/><rect x="52" y="48" width="16" height="5" fill="#bdb6a2"/><rect x="18" y="53" width="84" height="22" rx="2" fill="#d9d2bd" stroke="#8f8a78" stroke-width="2"/><rect x="24" y="59" width="30" height="4" fill="#8f8a78"/><rect x="24" y="66" width="30" height="2" fill="#a9a390"/><rect x="62" y="59" width="22" height="9" fill="#bdb6a2" stroke="#8f8a78"/><circle cx="93" cy="64" r="3" fill="#8f8a78"/>`) + '</svg>';
const PCS = [['high', 'High end', 'All detail', 'GeForce RTX 3070, 4060 Ti, 4070 and above, all of the RTX 50 series. Radeon RX 6800, 7700 XT, 9060 XT and above.'],
  ['mid', 'Middle', 'Less detail, smaller drawings', 'GeForce GTX 1660, RTX 2060, 3050, 3060. Radeon RX 580, 5600 XT, 6600. Intel Arc A750. Gaming laptops.'],
  ['low', 'Low', 'Least detail, for old computers', 'GeForce GTX 750, 960, 1050. Radeon R7 and RX 550. Graphics built into the processor (Intel UHD, Iris Xe, Radeon Vega). Office laptops.']];
const DEFRES = { mid: '1080', low: '720' };      // the picture size a class of computer starts with, until another is chosen
const RES = [['4k', '4K', 3840, 2160], ['2k', '2K', 2560, 1440], ['1080', '1080p', 1920, 1080], ['720', '720p', 1280, 720]];
function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e[k] = v; else if (v === true) e.setAttribute(k, ''); else if (v !== false && v != null) e.setAttribute(k, v); }
  for (const c of kids.flat()) if (c != null) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
}
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
// the early pictures behind the loading bar: at the real time of day if the clock is set to live
export function peekClock(env) { const s = read(KEY_SET); if (s && s.clockMode === 'real') env.minutes = brisbaneMinutes(); }
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { console.warn('save failed', e); return false; } };
const hhmm = m => { const x = Math.floor(m) % 1440; return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'); };
const when = t => new Date(t).toLocaleString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
function brisbaneMinutes() { const d = new Date(Date.now() + 10 * 3600e3); return d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60 + d.getUTCMilliseconds() / 60000; }   // UTC+10, no daylight saving
function away(sec) { const m = Math.floor(sec / 60), hr = Math.floor(m / 60); return hr ? `${hr} h ${m % 60} min` : `${m} min`; }

// ------------------------------------------------------------------ the shell
export function initShell(APP) {
  const { camera, controls, env, renderer } = APP;
  const DEF = { minutes: env.minutes, day: env.day, cam: camera.position.toArray(), target: controls.target.toArray() };
  const S = Object.assign({ clockMode: 'manual', weatherMode: null, weather: null, quality: IPAD ? 'low' : LITE ? 'medium' : 'high', offline: false, toggles: {} }, read(KEY_SET) || {});
  let running = false, isOpen = false, view = 'main', note = '', orbit = true, toastT = 0, syncT = 0;
  const saveSettings = () => write(KEY_SET, S);
  if (IPAD && !S.ipad) { S.ipad = 1; S.quality = 'low'; forgetLow('low'); saveSettings(); }      // once on every iPad, also on one that was here before
  const menu = $('menu');
  const inElectron = /Electron/i.test(navigator.userAgent);

  // ---- toggles (the HUD buttons)
  const toggleButtons = () => [...$('buttons').querySelectorAll('button')].filter(b => /^(Cutaway|Tilt-shift|Signal IDs|Run numbers|Station names|Trains on the map|Train info|Bottom readout|Names on the map|Sound)/.test(b.textContent));
  const readToggles = () => Object.fromEntries(toggleButtons().map(b => [b.textContent, b.classList.contains('on')]));
  const writeToggles = t => { for (const b of toggleButtons()) if (t && b.textContent in t && b.classList.contains('on') !== !!t[b.textContent]) b.click(); };

  // ---- clock
  const setRate = r => APP.setRate(r);
  function applyClock() {
    const real = S.clockMode === 'real';
    if (real) { setRate(1); env.minutes = brisbaneMinutes(); }
    $('time').disabled = real;
  }

  // ---- weather (engine may not exist yet)
  let weatherApplied = false;
  function applyWeather() {
    const W = APP.weather; if (!W) return false;
    { W.setMode?.(S.weatherMode || 'live'); if (S.weatherMode === 'manual' && S.weather) W.set?.(S.weather); }
    return true;
  }

  // ---- quality
  function applyQuality() {
    const R = !TOUCH && RES.find(r => r[0] === (S.res || DEFRES[S.pc || PC])), full = screen.height * devicePixelRatio;      // a computer: the picture is drawn as if the full screen had that many lines, never more than the screen has
    const pr = (R ? devicePixelRatio * Math.min(1, R[3] / full) : (QUALITY[S.quality] || QUALITY.high)()) * (APP.autoScale ?? 1);
    renderer.setPixelRatio(pr); APP.composer?.setPixelRatio?.(pr);
    if (APP.resize) APP.resize(); else dispatchEvent(new Event('resize'));
  }

  // ---- snapshot / restore
  function capture(name) {
    const W = APP.weather;
    return { v: 1, name, savedAt: Date.now(), minutes: env.minutes, day: env.day, rate: env.rate, clockMode: S.clockMode,
      weatherMode: W?.mode ?? S.weatherMode, weather: W?.state ? { ...W.state } : S.weather,
      cam: camera.position.toArray(), target: controls.target.toArray(), follow: APP.follow?.R.loop ? 'loop' : null, view: APP.views?.mode, toggles: readToggles() };
  }
  function restore(d) {
    APP.views?.set('orbit'); APP.follow = null;
    if (d.day != null) env.day = d.day; env.minutes = d.minutes; S.clockMode = d.clockMode || 'manual'; setRate(S.clockMode === 'real' ? 1 : d.rate || 1);
    if (d.weatherMode) { S.weatherMode = d.weatherMode; S.weather = d.weather || S.weather; applyWeather(); }
    camera.position.fromArray(d.cam); controls.target.fromArray(d.target); controls.update();
    if (d.follow === 'loop') APP.follow = APP.sim?.trains.find(t => t.R.loop) || null;
    if (APP.follow && d.view) APP.views?.set(d.view);
    writeToggles(d.toggles); applyClock(); S.toggles = readToggles(); saveSettings();
  }
  const FRESH = { clockMode: 'manual', weatherMode: null, weather: null, quality: IPAD ? 'low' : LITE ? 'medium' : 'high', offline: false }, TOG = readToggles();
  // everything back to how it was the first time the app was opened, except the saved sessions
  function resetAll() {
    APP.views?.set('orbit'); APP.follow = null; APP.panel?.show(false); Object.assign(S, FRESH); forgetLow(S.quality); if (APP.traf) { APP.traf.mode = 'day'; APP.crowd?.(true); } APP.control?.show(false); env.minutes = DEF.minutes; env.day = DEF.day; setRate(1);
    applyWeather(); applyQuality(); writeToggles(TOG); applyClock(); APP.sim?.reset(); camera.position.fromArray(DEF.cam); controls.target.fromArray(DEF.target); controls.update();
    S.toggles = readToggles(); saveSettings(); running = true; APP.windows?.reset(); api.close(); showToast('Everything has been reset.', 4000);
  }
  async function catchUp(sec) {
    const sim = APP.sim; if (!sim?.step) return 0;
    const total = Math.min(sec, CATCHUP_CAP), n = Math.ceil(total / CATCHUP_STEP);
    await busy.run(APP, 'Catching up the clock and trains', (function* () { for (let i = 0; i < n; i++) { sim.step(CATCHUP_STEP); yield i / n; } })());
    return total;
  }

  const api = {
    settings: S, saveSettings, applyClock, toggleButtons, saveToggles() { S.toggles = readToggles(); saveSettings(); }, openSettings() { api.open(); view = 'settings'; render(); focusFirst(); },
    setQuality(v) { S.quality = v; APP.autoScale = 1; forgetLow(v); saveSettings(); applyQuality(); },
    openWeather() { api.open(); view = 'settings'; render(); syncWeather(); menu.querySelector('input[id^=wx-]')?.scrollIntoView({ block: 'center' }); },
    open() { isOpen = true; view = 'main'; note = ''; S.toggles = readToggles(); saveSettings(); render(); menu.hidden = false; document.body.classList.add('menu-open'); focusFirst(); },
    close() { running = true; isOpen = false; menu.hidden = true; document.body.classList.remove('menu-open'); saveSettings(); },
    manualClock() { if (S.clockMode === 'real') { S.clockMode = 'manual'; saveSettings(); applyClock(); } },      // the speed buttons also leave real time
    toast: (t, ms) => showToast(t, ms), resetAll, askReset() { api.open(); view = 'reset'; render(); focusFirst(); },
    newSession() {
      APP.views?.set('orbit'); APP.follow = null; env.minutes = DEF.minutes; setRate(1);
      camera.position.fromArray(DEF.cam); controls.target.fromArray(DEF.target); controls.update(); applyClock();
      api.close();
    },
    save(slot) { const old = read(slotKey(slot)), ok = write(slotKey(slot), capture(old?.name || 'Slot ' + slot)); if (view === 'save') { note = ok ? `Saved to slot ${slot}.` : 'Could not save: the browser storage is full or blocked.'; render(); } return ok; },
    async load(slot) {
      const d = read(slotKey(slot)); if (!d) return false;
      restore(d); let msg = '';
      if (slot === 'auto' && S.offline) {
        const sec = (Date.now() - d.savedAt) / 1000;
        if (sec > 5) {
          if (S.clockMode !== 'real') env.minutes = (d.minutes + sec / 60) % 1440;
          api.close();
          await catchUp(sec);
          if (sec >= 60) msg = `You were away ${away(sec)}. The clock and trains have moved on.`;
        }
      }
      api.close(); if (msg) showToast(msg, 9000); else hideToast();
      return true;
    },
  };

  // ---- toast
  function showToast(t, ms) { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(hideToast, ms); }
  function hideToast() { $('toast').hidden = true; }

  // ---- menu rendering
  const focusFirst = () => setTimeout(() => menu.querySelector('button:not(:disabled)')?.focus(), 0);
  const goto = v => { view = v; note = ''; render(); focusFirst(); };
  const back = () => h('button', { onclick: () => goto('main') }, 'Back');
  const credits = () => h('div', { class: 'mn-credits' }, 'Map data © OpenStreetMap contributors (ODbL). Buildings: Overture Maps. Track check: Queensland Government (CC BY 4.0). Roof colours: read from Queensland Government aerial photos (CC BY-NC). Traffic lights and ferry terminal positions: Brisbane City Council (CC BY 4.0). Ground heights: Queensland Government laser surveys, Brisbane 2019 and Ipswich 2023 (CC BY 4.0), and Mapzen terrain tiles. Plane movements: adsb.lol contributors (ODbL). Plane, vehicle, boat, ferry terminal, flower bed, Scarborough harbour, Milton, Auchenflower, Toowong, West End, Bardon, Mount Coot-tha and Nudgee models, the 28 churches and the small planes at Redcliffe: Astra (suburb boundaries, land parcels, coastline and height contours © State of Queensland, CC BY 4.0; Nudgee tidal flats: DEA Intertidal © Geoscience Australia, CC BY 4.0). Thunder recordings: Richard Humphries (CC BY). Not affiliated with Queensland Rail or TransLink. North Stradbroke Island: Astra, from OpenStreetMap (ODbL), State of Queensland maps and heights (CC BY 4.0), ESA WorldCover (CC BY 4.0) and DEA Intertidal © Geoscience Australia (CC BY 4.0). Gold Coast buildings: Astra, from Overture Maps Foundation, OpenStreetMap contributors (ODbL), Esri Community Maps contributors (CC BY 4.0) and State of Queensland (CC BY 4.0). Moreton Island: imagery Sentinel-2 cloudless by EOX (Copernicus data 2016), aerial photos and elevation © State of Queensland.');
  const slotMeta = (d, label) => d
    ? h('div', { class: 'meta' }, h('b', {}, label ? `${label}: ` : '', d.name || ''), h('br'), `Saved ${when(d.savedAt)}`, h('br'), `Time of day ${hhmm(d.minutes)}`)
    : h('div', { class: 'meta empty' }, h('b', {}, label || 'Slot'), h('br'), 'Empty');

  function resetView() {
    const box = h('div', { class: 'mn-box' }); box.append(h('div', { class: 'mn-title' }, 'Reset everything?'),
      h('div', { class: 'mn-note' }, 'This puts the trains, signals, clock, speed, weather, camera, buttons, panels and settings back to how they were at the start. Your saved sessions are kept.'),
      h('div', { class: 'mn-list' }, h('button', { onclick: () => goto('main') }, 'Cancel'), h('button', { class: 'primary', onclick: resetAll }, 'Reset everything')));
    return box;
  }

  // ---- updates (Windows app only): the app checks when it starts; this shows how that went and can ask again
  const UP = window.appUpdate, upText = h('div', { class: 'mn-note', role: 'status' }, ''), upBtn = h('button', {}, 'Check for update');
  const upShow = s => {
    const v = s.version, T = { idle: `Version ${v}.`, checking: 'Checking for update...', latest: `Version ${v}. You have the latest version.`, downloading: `Downloading version ${s.next}: ${s.pct || 0}%. You can keep using the app.`, ready: `Version ${s.next} is ready. Restart to use it, or it starts the next time you open the app.`, newapp: `Version ${s.next} is out. It needs a new download from itch.io.`, error: `Version ${v}. Could not check for an update. Check your internet connection.` };
    upText.textContent = T[s.state] || ''; upBtn.disabled = s.state === 'checking' || s.state === 'downloading'; upBtn.classList.toggle('primary', s.state === 'ready');
    upBtn.textContent = s.state === 'ready' ? 'Restart and update' : s.state === 'newapp' ? 'Open the itch.io page' : s.state === 'checking' ? 'Checking for update...' : 'Check for update';
    upBtn.onclick = s.state === 'ready' ? () => { if (running) autosave(); UP.apply(); } : s.state === 'newapp' ? () => UP.openPage() : () => UP.check();
  };
  if (UP) { UP.onState(upShow); UP.state().then(upShow); UP.started(); }

  function mainView() {
    const auto = read(slotKey('auto')), box = h('div', { class: 'mn-box' });
    box.append(h('div', { class: 'mn-title' }, NAME.replace(' (', '\n(')), h('div', { class: 'mn-sub' }, 'From Gympie to Coolangatta\nCity to Coast Train Simulator'), h('div', { class: 'mn-by' }, STUDIO));
    const list = h('div', { class: 'mn-list' });
    if (running) list.append(h('button', { class: 'primary', onclick: api.close }, 'Back to the diorama'));
    if (auto) list.append(h('button', { class: running ? '' : 'primary', onclick: () => api.load('auto') }, 'Continue'), h('div', { class: 'mn-note' }, `Last session: saved ${when(auto.savedAt)}, time of day ${hhmm(auto.minutes)}.`));
    list.append(
      h('button', { onclick: api.newSession }, 'New'),
      h('button', { onclick: () => goto('load') }, 'Load'),
      h('button', { onclick: () => goto('save') }, 'Save'),
      h('button', { onclick: () => goto('settings') }, 'Settings'),
      h('button', { onclick: () => goto('reset') }, 'Reset everything'),
      h('button', { class: S.offline ? 'on' : '', onclick: () => { S.offline = !S.offline; saveSettings(); render(); focusFirst2('Run offline'); } }, 'Run offline: ' + (S.offline ? 'On' : 'Off')),
      h('div', { class: 'mn-note' }, 'When on, the clock and trains keep going in real time while the app is closed. The next time you continue, the time of day and the trains catch up.'));
    if (UP) list.append(upBtn, upText);
    if (inElectron) list.append(h('button', { onclick: () => { autosave(); window.close(); } }, 'Exit to desktop'));
    box.append(list, credits());
    return box;
  }
  function focusFirst2(startsWith) { setTimeout(() => [...menu.querySelectorAll('button')].find(b => b.textContent.startsWith(startsWith))?.focus(), 0); }
  function loadView() {
    const box = h('div', { class: 'mn-box' }, h('div', { class: 'mn-h' }, 'Load'), h('div', { class: 'mn-note' }, note || 'Choose a saved session.'));
    const list = h('div', { class: 'mn-list', style: 'max-width:520px' });
    for (const s of ['auto', 1, 2, 3]) {
      const d = read(slotKey(s)), row = h('div', { class: 'mn-slot' }, slotMeta(d, s === 'auto' ? 'Last session' : null));
      row.append(h('button', { disabled: !d, onclick: () => api.load(s) }, 'Load')); list.append(row);
    }
    list.append(back()); box.append(list); return box;
  }
  function saveView() {
    const box = h('div', { class: 'mn-box' }, h('div', { class: 'mn-h' }, 'Save'), h('div', { class: 'mn-note' }, note || 'Saves the time of day, clock, weather, camera and display options. The last session is also saved by itself every minute and when you close the page.'));
    const list = h('div', { class: 'mn-list', style: 'max-width:560px' });
    for (const s of [1, 2, 3]) {
      const d = read(slotKey(s)), inp = h('input', { type: 'text', value: d?.name || 'Slot ' + s, maxlength: 24, 'aria-label': 'Name of slot ' + s });
      const meta = h('div', { class: 'meta' + (d ? '' : ' empty') }, inp, h('br'), d ? `Saved ${when(d.savedAt)}, time of day ${hhmm(d.minutes)}` : 'Empty');
      list.append(h('div', { class: 'mn-slot' }, meta, h('button', { onclick: () => { write(slotKey(s), capture(inp.value.trim() || 'Slot ' + s)); note = `Saved to slot ${s}.`; render(); focusFirst(); } }, 'Save')));
    }
    list.append(back()); box.append(list); return box;
  }
  let sliders = {}, wStatus = null;
  function settingsView() {
    const box = h('div', { class: 'mn-box', style: 'width:min(600px,92vw)' }, h('div', { class: 'mn-h' }, 'Settings'));
    const choice = (opts, cur, set) => h('div', { class: 'mn-choice' }, opts.map(([v, t]) => h('button', { class: cur === v ? 'on' : '', onclick: () => { set(v); render(); focusFirst2(t); } }, t)));
    // clock
    box.append(h('div', { class: 'mn-sec' }, 'Clock'),
      choice([['real', 'Real time (Brisbane time now)'], ['manual', 'Set the time yourself']], S.clockMode, v => { S.clockMode = v; saveSettings(); applyClock(); }),
      h('div', { class: 'mn-note' }, S.clockMode === 'real' ? 'The clock follows the current time in Brisbane (UTC+10, no daylight saving). The time slider is locked. Choosing a speed faster than ×1 switches back to setting the time yourself.' : 'Use the time slider and the Speed buttons in the top-left panel.'));
    // weather
    const W = APP.weather, live = W ? (W.mode === 'live') : S.weatherMode !== 'manual';
    box.append(h('div', { class: 'mn-sec' }, 'Weather'),
      choice([['live', 'Live Brisbane weather'], ['manual', 'Set the weather yourself']], live ? 'live' : 'manual', v => { S.weatherMode = v; saveSettings(); APP.weather?.setMode?.(v); if (v === 'manual' && S.weather) APP.weather?.set?.(S.weather); }));
    wStatus = h('div', { class: 'mn-note' }, ''); box.append(wStatus);
    sliders = {};
    for (const [k, t] of [['cloud', 'Cloud cover'], ['rain', 'Rain'], ['storm', 'Storm (thunder and lightning)'], ['fog', 'Fog'], ['wind', 'Wind']]) {
      const val = h('span', { class: 'val' }, '0%'), id = 'wx-' + k;
      const inp = h('input', { type: 'range', min: 0, max: 100, step: 1, value: 0, id, oninput: () => { val.textContent = inp.value + '%'; S.weather = { ...(S.weather || {}), [k]: +inp.value / 100 }; S.weatherMode = S.weatherMode || 'manual'; APP.weather?.set?.({ [k]: +inp.value / 100 }); saveSettings(); } });
      sliders[k] = { inp, val }; box.append(h('div', { class: 'mn-row' }, h('label', { for: id }, t), inp, val));
    }
    syncWeather();
    // sound
    if (APP.audio) {
      box.append(h('div', { class: 'mn-sec' }, 'Sound')); S.vol = S.vol || {};
      for (const [k, t, d] of APP.audio.volumes) { const val = h('span', { class: 'val' }, Math.round((S.vol[k] ?? d) * 100) + '%'), id = 'vol-' + k, inp = h('input', { type: 'range', min: 0, max: 100, step: 1, value: Math.round((S.vol[k] ?? d) * 100), id, oninput: () => { val.textContent = inp.value + '%'; S.vol[k] = +inp.value / 100; APP.audio.setVolume(k, S.vol[k]); saveSettings(); } }); box.append(h('div', { class: 'mn-row' }, h('label', { for: id }, t), inp, val)); }
      box.append(h('div', { class: 'mn-note' }, 'H sounds the horn of the train you are following. Hold it down for a long one.'));
    }
    // display
    box.append(h('div', { class: 'mn-sec' }, 'Display'));
    const tb = h('div', { class: 'mn-choice' });
    for (const b of toggleButtons()) tb.append(h('button', { class: b.classList.contains('on') ? 'on' : '', onclick: () => { b.click(); S.toggles = readToggles(); saveSettings(); render(); focusFirst2(b.textContent); } }, b.textContent));
    box.append(tb);
    if (!TOUCH) {
      const want = S.pc || PC, cards = h('div', { class: 'mn-pcs' }); for (const [k, t, d, ex] of PCS) { const b = h('button', { class: 'mn-pc' + (want === k ? ' on' : ''), 'aria-pressed': want === k ? 'true' : 'false', onclick: () => { S.pc = k; S.res = null; APP.autoScale = 1; setPC(k); saveSettings(); applyQuality(); render(); focusFirst2(t); } }); b.innerHTML = pcPic(k); b.append(h('b', {}, t), h('span', {}, d), h('small', {}, ex)); cards.append(b); }
      box.append(h('div', { class: 'mn-sec' }, 'Detail'), h('div', { class: 'mn-note' }, 'Choose the kind of computer you have. The game then shows as much detail as that computer can draw smoothly.'), cards);
      if (want !== PC) box.append(h('div', { class: 'mn-note' }, 'The new detail is used after the game has loaded again.'), h('div', { class: 'mn-list' }, h('button', { class: 'primary', onclick: () => { try { autosave(); } catch { /* not saved */ } location.reload(); } }, 'Load the game again now')));
      const sw = Math.round(screen.width * devicePixelRatio), sh = Math.round(screen.height * devicePixelRatio), cur = S.res || DEFRES[want] || (RES.find(r => r[3] <= sh) || RES[3])[0];
      box.append(h('div', { class: 'mn-sec' }, 'Resolution'), h('div', { class: 'mn-note' }, `How many dots the picture is drawn with. Fewer dots are smoother on a slow computer and look less sharp. This screen has ${sw} x ${sh}; a larger choice is drawn at the size of the screen.`),
        choice(RES.map(r => [r[0], `${r[1]} (${r[2]} x ${r[3]})`]), cur, v => { S.res = v; APP.autoScale = 1; saveSettings(); applyQuality(); }));
    } else box.append(h('div', { class: 'mn-note' }, IPAD ? 'Picture quality. An iPad starts on Low. If you choose Medium or High, the game also shows more detail the next time it loads, and it may stop if the iPad runs out of memory.' : 'Picture quality (lower is smoother on slow computers)'),
      choice([['high', 'High'], ['medium', 'Medium'], ['low', 'Low']], S.quality, v => { S.quality = v; APP.autoScale = 1; forgetLow(v); saveSettings(); applyQuality(); }));
    if (APP.photo) box.append(h('div', { class: 'mn-note' }, 'Photo size (the Photo button or C). The first two are for an itch.io game page, the last one is for its cover'), choice([['page', '1920 x 1080'], ['big', '3840 x 2160'], ['cover', '630 x 500']], S.photo || 'page', v => { S.photo = APP.photo.size = v; saveSettings(); }));
    box.append(h('div', { class: 'mn-list', style: 'margin-top:16px' }, back()));
    return box;
  }
  function syncWeather() {
    const W = APP.weather; if (!wStatus) return;
    const live = W?.mode === 'live';
    wStatus.textContent = !W ? 'The weather system is not available in this version.' : (W.status || (live ? 'Live weather.' : 'Weather is set by you.'));
    for (const [k, { inp, val }] of Object.entries(sliders)) {
      inp.disabled = !W || live;
      const v = W?.state ? W.state[k] : S.weather?.[k];
      if (v != null && document.activeElement !== inp) { inp.value = Math.round(v * 100); val.textContent = inp.value + '%'; }
    }
  }
  function render() {
    menu.replaceChildren(view === 'reset' ? resetView() : view === 'load' ? loadView() : view === 'save' ? saveView() : view === 'settings' ? settingsView() : mainView());
  }

  // ---- keys, buttons, tick
  addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (isOpen) { e.stopPropagation(); if (view !== 'main') goto('main'); else if (running) api.close(); }
    else if (!APP.follow) api.open();       // while following a train, Esc first stops following (handled in sim.js)
  }, true);
  $('menubtn').onclick = () => api.open();
  // ---- the red Live button: the time, the weather and the train timetable of this moment. Press again to leave it.
  api.isLive = () => S.clockMode === 'real' && APP.weather?.mode === 'live' && env.rate === 1;
  api.live = async on => {
    if (!on) { api.manualClock(); return; }
    S.clockMode = 'real'; S.weatherMode = 'live'; saveSettings(); env.day = new Date(Date.now() + 10 * 3600e3).getUTCDay(); applyClock(); if (APP.weather?.mode !== 'live') APP.weather?.setMode('live');
    if (APP.sim?.table) await APP.sim.syncSoon(); APP.service?.repack(); APP.crowd?.(true);
  };
  { const b = $('livebtn'), sync = () => { const on = api.isLive(); if (b._on !== on) { b._on = on; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } }; b.onclick = () => { api.live(!api.isLive()); sync(); b.blur(); }; setInterval(sync, 250); sync(); }
  { const b = document.createElement('button'); b.textContent = 'Reset everything'; b.onclick = () => api.askReset(); $('buttons').appendChild(b); }
  const autosave = () => { if (running) write(slotKey('auto'), capture('Last session')); };
  addEventListener('pagehide', autosave); addEventListener('beforeunload', autosave);
  document.addEventListener('visibilitychange', () => { if (document.hidden) autosave(); });
  setInterval(autosave, 60000);
  setInterval(() => { if (isOpen && view === 'settings') syncWeather(); }, 400);
  APP.hooks.tick.push((dtSim, dt) => {
    if (S.clockMode === 'real') { env.minutes = brisbaneMinutes(); if (env.rate !== 1) setRate(1); }
    if (!weatherApplied && APP.weather) weatherApplied = applyWeather();
    if (isOpen && !running && orbit) {          // slow turn behind the title screen
      const o = camera.position.clone().sub(controls.target), a = dt * 0.035, c = Math.cos(a), s = Math.sin(a);
      camera.position.set(controls.target.x + o.x * c - o.z * s, camera.position.y, controls.target.z + o.x * s + o.z * c);
    }
  });

  // ---- start
  APP.shell = api; api.applyQuality = applyQuality;
  if (APP.photo && S.photo) APP.photo.size = S.photo;
  for (const k in S.vol || {}) APP.audio?.setVolume(k, S.vol[k]);
  writeToggles(S.toggles); applyQuality(); applyClock();
  $('loading').hidden = true; $('loading').remove(); document.body.classList.remove('peeking');
  if (/[?&]nomenu\b/.test(location.search)) { running = true; menu.hidden = true; } else api.open();
  return api;
}
