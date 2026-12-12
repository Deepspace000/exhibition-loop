// Signal panel: live track diagram, train list and departures. Click trains, signals and stations; signals can be held at stop.
import * as THREE from 'three';

const ASPECT = ['Red: stop', 'Yellow: next signal is red', 'Double yellow: next signal is yellow', 'Green: clear'], COL = ['#ff3b30', '#ffcc00', '#ffcc00', '#30d158'];
export function buildPanel(APP) {
  const { sim, camera, controls, hooks, world, env } = APP, S = world.S, el = document.getElementById('panel'), routes = Object.values(sim.routes).filter(R => R.svc), mod = (a, n) => ((a % n) + n) % n;
  el.innerHTML = `<div class="sp-head"><b>Signal panel</b><button data-tab="line">Track diagram</button><button data-tab="trains">Trains</button><button data-tab="deps">Departures</button><span class="sp-gap"></span><button class="stop" data-act="release" hidden></button><button data-act="close" title="Close the panel (P)">Close</button></div><div class="sp-body"><div class="sp-main"></div><div class="sp-side"></div></div>`;
  const main = el.querySelector('.sp-main'), side = el.querySelector('.sp-side'), rel = el.querySelector('[data-act=release]'), cv = document.createElement('canvas'), ctx = cv.getContext('2d');
  let tab = 'line', sel = null, hover = null, hits = [], lastSide = '', lastMain = '';
  const { eta, mins, clock: clk, type, status, departures, stations: stationsList } = APP.service, clock = s => clk(sim.t + s);
  const holder = i => { const p = S.signals[i].prim; if (!p) return null; const a = p.R.sigD(p.j), b = p.R.sigD(p.j + 1); for (const id of p.R.range(a - 1, b === Infinity ? p.R.L : b - 1)) { const o = sim.own.get(id); if (o) return o; } return null; };
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  // ---- moving the camera
  function goTo(x, y, z, dist) { APP.follow = null; APP.views?.set('orbit'); const v = camera.position.clone().sub(controls.target); v.y = Math.max(v.y, v.length() * 0.45); v.setLength(dist); controls.target.set(x, y + 1.5, z); camera.position.copy(controls.target).add(v); controls.update(); }
  function follow(T, view) { APP.follow = T; if (view) APP.views?.set(view); else if (APP.views?.mode !== 'orbit') APP.views.set('orbit'); }
  const select = s => { sel = s; lastSide = ''; lastMain = ''; };
  // ---- track diagram
  function draw() {
    const w = main.clientWidth, h = Math.max(main.clientHeight - 2, routes.length * 46), dpr = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.height = h + 'px'; }
    const g = ctx, top = 14, rh = (h - top) / routes.length, x0 = 132, W = w - x0 - 22; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h); g.textBaseline = 'middle'; hits = [];
    routes.forEach((R, ri) => {
      const y = Math.round(top + rh * (ri + 0.5)), X = d => x0 + (R.loop ? mod(d, R.L) : Math.min(R.L, Math.max(0, d))) / R.L * W, seg = (a, b, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; const p = R.loop && mod(a, R.L) > mod(b, R.L) ? [[a, R.L - 0.01], [0, b]] : [[a, b]]; for (const [m, n] of p) { g.beginPath(); g.moveTo(X(m), y); g.lineTo(X(n), y); g.stroke(); } };
      if (ri % 2) { g.fillStyle = 'rgba(255,255,255,.025)'; g.fillRect(0, top + rh * ri - 8, w, rh); }
      g.textAlign = 'left'; g.fillStyle = '#dfe4ea'; g.font = '600 12px "Segoe UI", Arial'; g.fillText(R.svc.label, 10, y - 6); g.fillStyle = '#7d8f99'; g.font = '10px "Segoe UI", Arial'; g.fillText((R.loop ? 'runs round and round' : `every ${Math.round(R.svc.headway / 60)} min`) + '  →', 10, y + 8);
      let run = null; for (let x = 0; x <= W; x += 4) { const t = !!R.tun[R.idx(x / W * R.L)]; if (t && run == null) run = x; if ((!t || x + 4 > W) && run != null) { g.fillStyle = '#1b2026'; g.fillRect(x0 + run, y - 8, x - run, 16); run = null; } }
      seg(0, R.L - 0.01, '#46555e', 3);
      for (const s of R.stops) { let a = X(s.d0), b = X(s.d1); if (Math.abs(a - b) > W / 2) { a = Math.max(a, b); b = x0 + W; }      // a platform across the start of the loop
        const c = Math.min((a + b) / 2, x0 + W - 24); g.fillStyle = sel?.st === s.st ? '#f2c200' : '#2a6d86'; g.fillRect(Math.min(a, b), y + 6, Math.max(5, Math.abs(b - a)), 6); g.fillStyle = '#9fdcf0'; g.font = '10px "Segoe UI", Arial'; g.textAlign = 'center'; g.fillText((W > 900 ? s.name : s.st) + ' ' + s.plat, c, y + 19); hits.push({ x: c, y: y + 14, rx: 34, ry: 9, st: s.st, name: s.name, tip: `${s.name}, platform ${s.plat}` }); }
      for (const T of sim.trains) if (T.R === R) { const lim = R.sigD(T.A); seg(T.d, lim === Infinity ? R.L : lim, '#e8e8e8', 3); seg(T.d - T.len, T.d, '#ff453a', 7); }
      R.sg.forEach(q => { const a = sim.level[q.s], x = X(q.d), sg = S.signals[q.s], held = sim.held.has(q.s), on = sel?.sig === q.s; g.strokeStyle = '#75858c'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y - 2); g.lineTo(x, y - 8); g.stroke(); g.fillStyle = COL[a]; g.beginPath(); g.arc(x, y - 11, 4, 0, 7); g.fill(); if (a === 2) { g.beginPath(); g.arc(x, y - 19, 3.4, 0, 7); g.fill(); } if (held || on) { g.strokeStyle = held ? '#ff3b30' : '#fff'; g.lineWidth = 2; g.strokeRect(x - 7, y - 18, 14, 14); } hits.push({ x, y: y - 11, rx: 11, ry: 12, sig: q.s, tip: `${sg.name}  ${ASPECT[a]}${held ? ' (held)' : ''}` }); });
      for (const T of sim.trains) if (T.R === R && T.d - T.len < R.L) { const x = X(T.d - Math.min(T.len / 2, T.d / 2)), on = APP.follow === T || sel?.train === T; g.font = 'bold 11px "Segoe UI", Arial'; const tw = g.measureText(T.run).width + 8; g.fillStyle = on ? '#f2c200' : '#3a3208'; g.fillRect(x - tw / 2, y - 38, tw, 15); g.fillStyle = on ? '#111' : '#ffd60a'; g.textAlign = 'center'; g.fillText(T.run, x, y - 30); hits.unshift({ x, y: y - 30, rx: tw / 2 + 3, ry: 9, train: T, tip: `${T.run}  ${T.dest}  ${Math.round(T.v * 3.6)} km/h` }, { x, y, rx: Math.max(8, T.len / R.L * W / 2), ry: 4, train: T, tip: `${T.run}  ${T.dest}` }); }
    });
    if (hover) { const t = find(hover.x, hover.y); cv.style.cursor = t ? 'pointer' : ''; if (t) { g.font = '12px "Segoe UI", Arial'; const tw = g.measureText(t.tip).width + 14, tx = Math.min(w - tw - 4, Math.max(4, hover.x + 12)), ty = Math.min(h - 24, hover.y + 14); g.fillStyle = '#f4f4f4'; g.fillRect(tx, ty, tw, 21); g.fillStyle = '#111'; g.textAlign = 'left'; g.fillText(t.tip, tx + 7, ty + 11); } }
  }
  const find = (x, y) => { let b = null, bd = 1e9; for (const q of hits) if (Math.abs(x - q.x) <= q.rx && Math.abs(y - q.y) <= q.ry) { const d = Math.abs(x - q.x) / q.rx + Math.abs(y - q.y) / q.ry - (q.train ? 1 : 0); if (d < bd) { bd = d; b = q; } } return b; };
  cv.onmousemove = e => { hover = { x: e.offsetX, y: e.offsetY }; }; cv.onmouseleave = () => hover = null;
  cv.onclick = e => { const t = find(e.offsetX, e.offsetY); if (!t) return select(null); if (t.train) APP.trainInfo?.show(t.train); select(t.train ? { train: t.train } : t.sig != null ? { sig: t.sig } : { st: t.st, name: t.name }); };
  // ---- tables
  const trainRows = () => `<table class="sp-list"><tr><th>Run</th><th>To</th><th>Line</th><th>Train</th><th>Speed</th><th>Now</th><th>Next stop</th></tr>` + sim.trains.map(T => { const i = T.si + (T.state === 'dwell' ? 1 : 0), st = T.R.stop(i); return `<tr data-t="${T.id}" class="${sel?.train === T ? 'sel' : ''}"><td><b>${T.run}</b></td><td>${esc(T.dest)}</td><td>${T.R.svc.label}</td><td>${type(T)}</td><td>${Math.round(T.v * 3.6)} km/h</td><td>${esc(status(T))}</td><td>${st && T.R.stopD(i) < Infinity ? `${st.name} P${st.plat}, ${mins(eta(T, i))}` : 'Leaves the map'}</td></tr>`; }).join('') + '</table>';
  const depTable = (st, n) => `<table class="sp-list">` + departures(st, n).map(o => `<tr ${o.T ? `data-t="${o.T.id}"` : ''}><td>${clock(o.t)}</td><td>${esc(o.dest)}</td><td>P${o.plat}</td><td>${o.at ? 'at platform' : mins(o.t)}</td></tr>`).join('') + '</table>';
  // ---- details on the right
  function sideHtml() {
    if (sel?.train && !sim.trains.includes(sel.train)) sel = null;
    const row = (a, b) => `<tr><td>${a}</td><td>${b}</td></tr>`;
    if (sel?.train) { const T = sel.train, nx = T.R.sigS(T.sj), i = T.si + (T.state === 'dwell' ? 1 : 0), st = T.R.stop(i);
      return `<h4>${T.run} to ${esc(T.dest)}</h4><table>${row('Train', type(T))}${row('Line', T.R.svc.label)}${row('Speed', `${Math.round(T.v * 3.6)} km/h (limit ${Math.round(T.R.msAt(T.d) * 3.6)})`)}${row('Now', esc(status(T)))}${row('Next signal', nx >= 0 ? `${S.signals[nx].name}, ${['red', 'yellow', 'double yellow', 'green'][sim.level[nx]]}, ${Math.max(0, Math.round(T.R.sigD(T.sj) - T.d))} m` : 'none')}${row('Next stop', st && T.R.stopD(i) < Infinity ? `${st.name} P${st.plat}, ${mins(eta(T, i))}` : 'Leaves the map')}${row('Length', Math.round(T.len) + ' m')}</table><div class="sp-btns"><button data-act="follow" class="${APP.follow === T ? 'on' : ''}">Follow</button><button data-act="cab">Driver's cab</button><button data-act="pass">Trackside</button><button data-act="cine">Cinematic</button></div>`; }
    if (sel?.sig != null) { const i = sel.sig, sg = S.signals[i], held = sim.held.has(i), o = holder(i), p = sg.prim, nx = p ? p.R.sigS(p.j + 1) : -1;
      return `<h4>Signal ${sg.name}</h4><table>${row('Shows', ASPECT[sim.level[i]])}${row('Type', sg.ctl ? 'Controlled by the signaller' : 'Automatic')}${row('Line', p ? p.R.svc?.label || '' : '')}${row('Track ahead', o ? `${o.d - o.len > (p.R === o.R ? p.R.sigD(p.j) : -1) || o.R !== p.R ? 'In use by' : 'Set for'} ${o.run}` : 'Clear')}${row('Next signal', nx >= 0 ? S.signals[nx].name : 'none')}${row('Position', sg.real ? 'From signal records' : 'Placed by rule, not surveyed')}</table><div class="sp-btns"><button data-act="hold" class="${held ? '' : 'stop'}">${held ? 'Release signal' : 'Hold at red'}</button><button data-act="gosig">Go to signal</button></div><div class="sp-note">${held ? 'Trains stop here until you release it.' : 'Hold at red stops the next train here. A train already let past this signal keeps going.'}</div>`; }
    if (sel?.st) return `<h4>${sel.name}</h4>${depTable(sel.st, 7)}<div class="sp-btns" style="margin-top:8px"><button data-act="gost">Go to station</button></div>`;
    return `<h4>Click something</h4><div>Train: speed, next signal, next stop, and follow it.</div><div>Signal: what it shows, and hold it at red.</div><div>Station: next departures.</div><div class="sp-note"><span style="color:#ff453a">Red line</span>: train on the track.<br><span style="color:#e8e8e8">White line</span>: route set and locked for a train.<br><span style="color:#8fa3ad">Grey line</span>: clear track. Dark band: tunnel.<br><br>${sim.trains.length} trains running, ${sim.trains.filter(T => T.state === 'dwell').length} at platforms.</div>`;
  }
  // ---- clicks
  const byId = id => sim.trains.find(t => t.id === +id);
  el.addEventListener('click', e => {
    const b = e.target.closest('button'), tr = e.target.closest('[data-t]'), hs = e.target.closest('[data-st]');
    if (b?.dataset.tab) { tab = b.dataset.tab; lastMain = ''; layout(); } else if (b) { const a = b.dataset.act, T = sel?.train;
      if (a === 'close') show(false); else if (a === 'release') sim.held.clear(); else if (a === 'follow' && T) follow(T); else if ((a === 'cab' || a === 'pass' || a === 'cine') && T) follow(T, a);
      else if (a === 'hold') sim.held.has(sel.sig) ? sim.held.delete(sel.sig) : sim.held.add(sel.sig); else if (a === 'gosig') { const s = S.signals[sel.sig]; goTo(s.lx, s.ly - 2, s.lz, 45); }
      else if (a === 'gost') { const p = sim.stations.find(s => s.n === sel.name || sel.name.startsWith(s.n)); let q = p?.p; if (!q) for (const R of routes) { const s = R.stops.find(s => s.st === sel.st); if (s) { q = R.pos(s.d - 70, new THREE.Vector3()); break; } } if (q) goTo(q.x, q.y, q.z, 260); }
      b.blur(); lastSide = ''; } else if (tr) { const T = byId(tr.dataset.t); if (T) { select({ train: T }); APP.trainInfo?.show(T); } } else if (hs) select({ st: hs.dataset.st, name: hs.textContent });
    refresh(true);
  });
  for (const n of ['wheel', 'pointerdown', 'dblclick']) el.addEventListener(n, e => e.stopPropagation());
  function layout() { el.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab)); main.innerHTML = ''; if (tab === 'line') main.appendChild(cv); }
  let down = false; addEventListener('pointerdown', e => { down = el.contains(e.target); }, true); addEventListener('pointerup', () => { setTimeout(() => down = false, 0); }, true);
  function refresh() {
    if (el.hidden) return; if (tab === 'line') draw(); if (down) return;      // do not rebuild a button while it is being pressed
    if (tab !== 'line') { const m = tab === 'trains' ? trainRows() : `<div class="sp-deps">${stationsList().map(([s, n]) => `<div><h4 data-st="${s}">${n}</h4>${depTable(s, 6)}</div>`).join('')}</div>`; if (m !== lastMain) { const y = main.scrollTop; main.innerHTML = lastMain = m; main.scrollTop = y; } }
    const s = sideHtml(); if (s !== lastSide) side.innerHTML = lastSide = s; rel.hidden = !sim.held.size; const rt = `Release ${sim.held.size} held signal${sim.held.size > 1 ? 's' : ''}`; if (rel.textContent !== rt) rel.textContent = rt;
  }
  function show(v) { sim.show.panel = v; el.hidden = !v; document.body.classList.toggle('panel-on', v); for (const f of api.onshow) f(v); if (v) { layout(); lastSide = lastMain = ''; refresh(); } }
  const api = APP.panel = { show, toggle: () => show(!sim.show.panel), onshow: [], select, refresh };
  addEventListener('keydown', e => { if (e.key.toLowerCase() === 'p' && !e.repeat && !document.body.classList.contains('menu-open')) api.toggle(); });
  let n = 0; hooks.tick.push(() => { if (!el.hidden && n++ % 8 === 0) refresh(); }); layout(); return api;
}
