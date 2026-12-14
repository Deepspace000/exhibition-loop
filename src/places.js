// "Go to a place": every train on the map, the stations, vehicles to sit in, a scooter to ride, the suburbs, and the places people go to.
import * as THREE from 'three';
import { hAt, inMap } from './world.js';
import { SEATS } from './dash.js';

const at = (lat, lon) => [(lon - 153.027) * 98782.386, -(lat + 27.455) * 110750];
export const SUBURBS = [['Albion', -27.432, 153.0435], ['Ascot', -27.43, 153.0625], ['Banyo', -27.374, 153.0765], ['Boondall', -27.347, 153.0605], ['Bowen Hills', -27.4445, 153.0345], ['Brisbane Airport', -27.396, 153.109], ['Brisbane City', -27.4685, 153.0255], ['Clayfield', -27.419, 153.0555], ['Deagon', -27.327, 153.0605], ['Fortitude Valley', -27.4565, 153.0345], ['Hamilton', -27.437, 153.0655], ['Herston', -27.4465, 153.0185], ['Kelvin Grove', -27.449, 153.0135], ['Milton', -27.4685, 153.0095], ['New Farm', -27.466, 153.0455], ['Newstead', -27.4495, 153.0435], ['Northgate', -27.3945, 153.069], ['Nudgee', -27.3685, 153.0815], ['Nundah', -27.401, 153.0595], ['Paddington', -27.462, 153.0085], ['Petrie Terrace', -27.463, 153.0145], ['Red Hill', -27.453, 153.0095], ['Sandgate', -27.321, 153.0675], ['Shorncliffe', -27.326, 153.081], ['Spring Hill', -27.4605, 153.0245], ['Virginia', -27.381, 153.0615], ['Wooloowin', -27.4205, 153.0425]].map(([n, a, b]) => [n, ...at(a, b)]).concat([['Eagle Farm', 4950, -2900], ['Hendra', 3900, -4250], ['Kalinga', 2750, -4700], ['Kangaroo Point', 800, 1400], ['South Brisbane', -760, 2080], ['Teneriffe', 1780, 300], ['Wilston', -1150, -1650], ['Windsor', 350, -1900]]).sort((a, b) => a[0].localeCompare(b[0]));
// [name, x, z, how far away the camera stands, the direction it looks in (0 = north, 90 = east)]
export const POPULAR = [
  ['Roma Street Parkland', -850, 850, 190, 340], ['Victoria Park', -420, -60, 260, 30], ['City Botanic Gardens', 250, 2400, 260, 330], ['South Bank Parklands', -520, 2360, 230, 60], ['Kurilpa Point Park', -1144, 1640, 170, 60], ["Queen's Gardens", -290, 1925, 110, 20], ['King George Square and City Hall', -345, 1535, 150, 200], ['Queen Street Mall', -165, 1615, 100, 49], ['Cultural Centre', -770, 1990, 200, 200], ['Story Bridge', 870, 1010, 330, 60], ['Captain Burke Park', 859, 1163, 170, 330], ['Howard Smith Wharves', 800, 800, 190, 330], ['Wickham Park', -545, 1135, 140, 20], ['Emma Miller Place', -522, 1317, 110, 330], ['Suncorp Stadium', -1717, 1088, 330, 330], ['Brisbane Showgrounds', 520, -540, 260, 20], ['Brunswick Street Mall', 735, 334, 100, 131], ['Newstead Park', 1892, -1368, 190, 60], ['Teneriffe Park', 1989, 313, 170, 60], ['Centenary Place', 488, 652, 110, 20], ['Bowen Park', 243, -672, 130, 20], ['Downey Park', -259, -1536, 260, 20], ['Ballymore', -922, -1447, 230, 20], ['Breakfast Creek', 1554, -1800, 260, 60], ['Kalinga Park', 2879, -4962, 220, 20], ['Oriel Park', 3042, -2818, 150, 20],
  ['Doomben Racecourse', 4500, -2950, 420, 160], ['Eagle Farm Racecourse', 3720, -2960, 420, 20], ['Toombul Terrace Park', 2787, -5244, 190, 20], ['Domestic Airport', 9180, -7640, 380, 60], ['International Airport', 8180, -5740, 400, 60], ['Kedron Brook Floodway Park', 8250, -9000, 300, 330], ['Nudgee Cemetery', 6100, -9581, 220, 20], ['Nudgee Recreation Reserve', 5454, -10027, 240, 20], ['Boondall Wetlands', 4450, -11700, 300, 330], ['Brisbane Entertainment Centre', 4265, -12405, 320, 30], ['Curlew Park', 4499, -14302, 320, 30], ['Einbunpin Lagoon', 4045, -15000, 150, 20], ['Dowse Lagoon', 3685, -15170, 190, 60], ['Sandgate Town Hall', 4290, -14875, 95, 30], ['Moora Park and the sand', 5725, -14500, 170, 330], ['Shorncliffe Pier', 5760, -14715, 260, 20]];

export function buildPlaces(APP) {
  const { controls, camera, sim, world } = APP, S = world.S, X = APP.ride;
  // places whose middle is in the map's own data take their position from there
  const mid = n => { let b = null, ba = 0; for (const a of S.areas) if (a.n === n) { let s = 0; for (let i = 0, j = a.p.length - 1; i < a.p.length; j = i++) s += a.p[j][0] * a.p[i][1] - a.p[i][0] * a.p[j][1]; s = Math.abs(s); if (s > ba) { ba = s; const X0 = a.p.map(q => q[0]), Z0 = a.p.map(q => q[1]); b = [(Math.min(...X0) + Math.max(...X0)) / 2, (Math.min(...Z0) + Math.max(...Z0)) / 2]; } } return b; };
  for (const p of POPULAR) { const m = p[0] === 'Doomben Racecourse' ? mid(p[0]) : null; if (m) { p[1] = m[0]; p[2] = m[1]; } }
  const subs = SUBURBS.filter(q => inMap(q[1], q[2], 10)), pops = POPULAR.filter(q => inMap(q[1], q[2], 0)).sort((a, b) => a[0].localeCompare(b[0]));
  if (X) X.placeName = (x, z) => { let b = 'Brisbane', bd = 1e12; for (const q of subs) { const d = (q[1] - x) ** 2 + (q[2] - z) ** 2; if (d < bd) { bd = d; b = q[0]; } } return b; };
  const fly = (x, z, dist = 260, dir = 20, y = null) => { X?.stop(true); APP.views?.set('orbit'); APP.follow = null; if (APP.planes) APP.planes.chase = null; const h = y ?? hAt(x, z) + 2, a = dir * Math.PI / 180, dx = Math.sin(a), dz = -Math.cos(a); controls.target.set(x, h, z); camera.position.set(x - dx * dist * 0.82, h + dist * 0.57, z - dz * dist * 0.82); controls.update(); };
  const P = { fly, subs, pops }; APP.places = P;
  // ---- the panel
  const box = document.createElement('div'); box.id = 'places'; box.hidden = true; box.innerHTML = '<div class="ti-head"><b>Go to a place</b><button data-x title="Close">Close</button></div><div class="pl-body"></div>'; document.body.appendChild(box); const body = box.lastChild;
  const btn = document.createElement('button'); btn.textContent = 'Go to a place [L]'; btn.className = 'pl-open'; document.getElementById('buttons').appendChild(btn);
  const act = new Map(); let id = 0; const row = (t, sub, f) => { const k = String(++id); act.set(k, f); return `<button class="pl-row" data-k="${k}"><span>${t}</span>${sub ? `<small>${sub}</small>` : ''}</button>`; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), sec = (k, t, h) => `<details data-s="${k}"><summary>${t}</summary><div class="pl-list">${h}</div></details>`;
  const follow = T => { if (!sim.trains.includes(T)) return; X?.stop(true); if (APP.planes) APP.planes.chase = null; APP.follow = T; APP.views?.set('orbit'); };
  let trainKeys = []; const trains = () => {
    for (const k of trainKeys) act.delete(k); const id0 = id, G = new Map(); for (const T of sim.trains) { if (T.gone) continue; const n = T.R.loop ? 'Exhibition loop' : T.R.svc.label; (G.get(n) || G.set(n, []).get(n)).push(T); }
    const h = [...G].sort((a, b) => a[0].localeCompare(b[0])).map(([n, L]) => `<h5>${esc(n)}</h5>` + L.sort((a, b) => b.d - a.d).map(T => { const s = T.R.stop(T.si); return row(esc((T.R.loop ? '' : 'To ') + T.dest.replace(/^T\d+ /, '')), esc((T.run ? T.run + ', ' : '') + (s ? (T.state === 'dwell' ? 'at ' : 'next stop ') + s.name : 'leaving the map')), () => follow(T)); }).join('')).join(''); trainKeys = []; for (let i = id0 + 1; i <= id; i++) trainKeys.push(String(i)); return h;
  };
  const stops = [...sim.stations].sort((a, b) => a.n.localeCompare(b.n));
  body.innerHTML = sec('t', 'Trains', '') + sec('s', 'Train stations', stops.map(q => row(esc(q.n), '', () => fly(q.p.x, q.p.z, 170, 30, q.p.y + 2))).join(''))
    + sec('v', 'Cars, trucks and buses', SEATS.map(([n, L]) => `<h5>${n}</h5>` + L.map(q => row(q[1], 'sit inside', () => X?.sit(q[0]))).join('')).join(''))
    + sec('h', 'Hire scooter', row('Ride a hire scooter', 'you steer', () => APP.hire?.ride()))
    + sec('p', 'Parks and popular places', pops.map(q => row(esc(q[0]), '', () => fly(q[1], q[2], q[3], q[4]))).join(''))
    + sec('u', 'Suburbs', subs.map(q => row(esc(q[0]), '', () => fly(q[1], q[2], 420, 20))).join(''));
  const T = body.querySelector('[data-s=t] .pl-list'), dT = body.querySelector('[data-s=t]'); let last = 0; const fresh = () => { last = performance.now(); T.innerHTML = trains(); };
  dT.addEventListener('toggle', () => { if (dT.open) fresh(); });
  body.addEventListener('toggle', e => { if (e.target.open) for (const d of body.children) if (d !== e.target) d.open = false; }, true);
  box.addEventListener('click', e => { if (e.target.closest('[data-x]')) return show(false); const b = e.target.closest('[data-k]'); if (!b) return; b.blur(); for (const q of body.querySelectorAll('.on')) q.classList.remove('on'); b.classList.add('on'); act.get(b.dataset.k)?.(); if (innerWidth < 760 || innerWidth < 1400 && APP.ride?.now) show(false); });
  box.addEventListener('keydown', e => e.stopPropagation());
  const show = v => { box.hidden = !v; btn.classList.toggle('on', v); if (v) { const r = document.getElementById('hud').getBoundingClientRect(); box.style.left = r.width && r.left < 40 ? Math.min(innerWidth - 300, r.right + 8) + 'px' : '12px'; if (dT.open) fresh(); } }; P.show = show;
  btn.onclick = () => { btn.blur(); show(box.hidden); };
  addEventListener('keydown', e => { if (e.key.toLowerCase() === 'l' && !e.repeat && !e.ctrlKey && !e.metaKey && !document.body.classList.contains('menu-open') && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) btn.onclick(); });
  APP.hooks.tick.push(() => { if (!box.hidden && dT.open && performance.now() - last > 3000 && !box.matches(':hover')) fresh(); });
  return P;
}
