// The main panel: a section each for trains, automobiles, planes and roaming, then the big GO TO button.
// The menus that pop out beside the panel show a picture of every vehicle (icons/rides.webp).
import { inMap } from './world.js';
import { extraGround } from './extraground.js';
import { landAt, region } from './region.js';
import { SEATS } from './dash.js';
import { COLS, ROWS, PICS } from './ridepics.js';
import { ISLE } from './moretonride.js';
import { islandGap } from './moreton.js';
import { portGap } from './port.js';
import { cootGap } from './coottha.js';
import { bardonGap } from './bardon.js';
import { daguilarGap, DAGUILAR } from './daguilar.js';
import { CHURCHES } from './churchlist.js';
import { nudgeeGap } from './nudgee.js';
import { sandGap, STRADDIE } from './moreton.js';
import { BENDS } from './riverbends.js';

// places on Moreton Island, measured from its middle: name, x, z, how far away to look from, and from which side
const MORETON = [['Tangalooma Wrecks', -2262, -2174, 420, 250], ['Tangalooma Island Resort', -1744, -540, 700, 250], ['The Desert (sand dunes)', -1556, 1204, 1100, 200], ['Mount Tempest', 1253, -4536, 1300, 200], ['Cape Moreton Lighthouse', 7403, -16768, 420, 60], ['North Point Lighthouse', 6290, -17799, 420, 20], ['Blue Lagoon', 4646, -10508, 900, 90], ['Bulwer Wrecks', -2440, -11947, 380, 250], ['Big Sandhills', 1555, 10824, 1500, 250], ['Champagne Pools', 6601, -17543, 400, 20], ['Mirapool Lagoon', 4753, 16764, 900, 120], ['Blue Hole', 217, 15455, 900, 200], ['Five Hill Lookout', 1687, -15385, 800, 0], ['Moreton Island, the whole island', 0, 0, 30000, 230]];
const PORTS = [['Port of Brisbane, container cranes', -700, 150, 700, 230], ['Port of Brisbane, coal terminal', -1953, 2348, 700, 230], ['Port of Brisbane, grain silos', -1514, 1417, 500, 230], ['Port of Brisbane, freight trains', -876, 1214, 600, 200], ['Fisherman Islands, the whole island', -300, 300, 5200, 220]];
const PLANES = ['B738', 'A320', 'A21N', 'E190', 'DH8D', 'A333', 'B789', 'A359', 'B77W', 'A388'];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const mk = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const KEYS = [['turn', 'Left drag', 'turn around the middle of the picture'], ['look', 'Right drag', 'turn around the place under the pointer'], ['move', 'W A S D', 'move (or drag with the middle button)'], ['zoom', 'Wheel', 'zoom'], ['go', 'Double click', 'fly to that spot'], ['view', 'V or 1 to 9', 'change the camera view'], ['menu', 'Esc', 'open the menu']];

export function buildDock(APP) {
  const $ = id => document.getElementById(id), { controls, sim } = APP, X = APP.ride, V = APP.views, P = APP.places, H = APP.hire, pl = APP.planes, box = $('buttons'), src = `icons/rides.webp?v=${window.BTEL_V || ''}`, toast = (t, ms = 5000) => APP.shell?.toast(t, ms);
  const pic = id => { const m = ISLE.findIndex(k => k[0] === id); if (m >= 0) return `<i class="dk-pic" style="background-image:url(icons/island.webp?v=${window.BTEL_V || ''});background-size:100% ${ISLE.length * 100}%;background-position:0 ${m / (ISLE.length - 1) * 100}%"></i>`; const i = PICS.indexOf(id); return `<i class="dk-pic" style="background-image:url(${src});background-size:${COLS * 100}% ${ROWS * 100}%;background-position:${(i % COLS) / (COLS - 1) * 100}% ${(i / COLS | 0) / (ROWS - 1) * 100}%"></i>`; };
  const take = re => [...box.querySelectorAll('button')].find(b => re.test(b.textContent));
  // ---- every place that GO TO offers: the stations and suburbs of the whole region, and the places people visit
  const J = region.data, lines = J?.lines || [], clean = s => s.replace(/ (railway )?station$/i, ''), isle = (x, z) => islandGap(x, z) === 0, port = (x, z) => portGap(x, z) === 0, xg = extraGround(APP), model = (x, z) => !inMap(x, z, 10) && (cootGap(x, z) === 0 || bardonGap(x, z) === 0 || APP.daguilar?.inside?.(x, z) || nudgeeGap(x, z) === 0 || sandGap(x, z) === 0), built = (x, z) => inMap(x, z, 10) || xg(x, z) !== null, real = new Map(sim.stations.map(s => [clean(s.n), s]));
  const ALL = []; for (const [n, x, z, L] of J?.stations || []) { const s = real.get(clean(n)); ALL.push({ k: 's', n: clean(n), x: s ? s.p.x : x, z: s ? s.p.z : z, y: s ? s.p.y + 2 : null, L, d: s ? 170 : 2200, on: !!s }); real.delete(clean(n)); }
  for (const [n, s] of real) ALL.push({ k: 's', n, x: s.p.x, z: s.p.z, y: s.p.y + 2, L: [], d: 170, on: true });
  for (const [n, x, z, ha, L] of J?.suburbs || P.subs.map(q => [q[0], q[1], q[2], 200, []])) { const on = built(x, z) || model(x, z) || isle(x, z) || n === 'Port of Brisbane'; ALL.push({ k: 'u', n, x, z, L, on, d: built(x, z) ? 480 : on ? 900 : Math.max(2200, Math.min(9000, Math.sqrt(ha * 1e4) * 1.2)) }); }
  for (const q of P.pops) ALL.push({ k: 'p', n: q[0], x: q[1], z: q[2], d: q[3], dir: q[4], L: [], on: true });
  for (const [n, x, z, d, dir] of [['Nudgee Golf Club', 7250, -8650, 420, 10], ['Nudgee Waterhole Reserve', 6636, -8907, 260, 330], ['Nudgee Beach mangrove boardwalk', 6770, -12420, 220, 200], ['Nudgee Beach foreshore', 7450, -12290, 230, 215]]) ALL.push({ k: 'p', n, x, z, d, dir, L: [], on: true });
  { const had = new Set(ALL.map(o => o.n)), twice = n => CHURCHES.filter(c => c[1] === n).length > 1; for (const c of CHURCHES) { const n = /Red Hill|Brisbane City/.test(c[8]) && !twice(c[1]) ? c[1] : `${c[1]}, ${c[8]}`; if (!had.has(n)) ALL.push({ k: 'p', n, x: c[2], z: c[3], d: 120, dir: ((-c[4] * 180 / Math.PI - 25) % 360 + 360) % 360, L: [], on: true }); } }
  for (const [n, x, z, d, dir] of [...BENDS, ...STRADDIE]) if (!ALL.some(o => o.n === n)) ALL.push({ k: 'p', n, x, z, d, dir, L: [], on: true });
  for (const [n, x, z, d, dir, y] of DAGUILAR) if (!ALL.some(o => o.n === n)) ALL.push({ k: 'p', n, x, z, d, dir, y, L: [], on: true });
  for (const [n, x, z, d, dir] of MORETON) ALL.push({ k: 'p', n, x: x + 35968, z: z - 30176, d, dir, L: [], on: true });
  for (const [n, x, z, d, dir] of PORTS) ALL.push({ k: 'p', n, x: x + 15114, z: z - 9414, d, dir, L: [], on: true });
  ALL.sort((a, b) => a.n.localeCompare(b.n)); ALL.forEach((o, i) => { o.i = i; });
  const name0 = X.placeName; X.placeName = (x, z) => region.at?.(x, z) || name0(x, z);

  // ---- how the player travels right now
  const mode = () => {
    const o = X.now; if (o?.kind) return { k: o.kind, id: o.id, n: o.name, p: o.id }; if (o) return { k: 'scooter', n: 'Hire scooter', p: 'scooter', id: 'scooter' };
    if (V.mode === 'free') return { k: 'foot', n: 'On foot', p: 'foot' }; if (APP.follow) return { k: 'train', n: 'Train to ' + APP.follow.dest.replace(/^T\d+ /, ''), p: 'train' }; return { k: 'camera', n: 'Free camera', p: null };
  };
  const spot = (x, z) => { X.stop(true); V.set('orbit'); APP.follow = null; controls.target.set(x, landAt(x, z), z); };
  const foot = (x, z) => { spot(x, z); V.set('free'); }, scooter = (x, z, k = 'scooter') => { spot(x, z); H.ride(H.near(x, z), k); }, ROLL = ['scooter', 'bicycle', 'skateboard'], own = m => ROLL.includes(m.k) || m.k === 'car' && X.hand.car;
  const train = (x, z) => {      // the next train that stops at the station nearest to a place
    let s = null, bd = 1e12; for (const q of sim.stations) { const d = (q.p.x - x) ** 2 + (q.p.z - z) ** 2; if (d < bd) { bd = d; s = q; } } let b = null, left = 1e9;
    for (const T of sim.trains) { if (T.gone) continue; for (let i = T.si; i < T.si + 40; i++) { const q = T.R.stop(i); if (!q) break; if (clean(q.name) !== clean(s.n)) continue; const r = T.R.stopD(i) - T.d; if (r > -5 && r < left) { left = r; b = T; } break; } }
    if (!b) return null; APP.follow = b; if (V.mode === 'orbit' || V.mode === 'free') V.set('side'); return [s, left, b];
  };
  function go(o) {
    const m = mode(), far = !built(o.x, o.z), on = isle(o.x, o.z); if (on && m.k === 'foot') { X.isleWalk(o.x, o.z + (o.k === 'p' ? 45 : 0), 0); return; } if (on && m.k === 'isle') { X.keep = X.mode; X.isle(m.id, { x: o.x, z: o.z }); return; } if (m.k === 'plane') { X.keep = X.mode; X.fly(m.id, { x: o.x, z: o.z, name: o.n }); return; }
    if (on && m.k !== 'camera') { spot(o.x, o.z); P.fly(o.x, o.z, o.d, o.dir ?? 0); toast(`You are at ${o.n} on Moreton Island with the free camera. For its 4WDs, boats and planes, press Choose a vehicle.`, 7000); return; }
    if (m.k === 'isle') { X.stop(); P.fly(o.x, o.z, o.d, 0); return; } if ((port(o.x, o.z) || xg(o.x, o.z) !== null || model(o.x, o.z)) && m.k !== 'camera' && m.k !== 'foot' && !own(m)) { spot(o.x, o.z); P.fly(o.x, o.z, o.d, o.dir ?? 20); toast(`You are at ${o.n} with the free camera. You can walk or ride there, or drive there yourself.`, 6000); return; } if (far && model(o.x, o.z) && (m.k === 'foot' || own(m))) { P.fly(o.x, o.z, o.d, o.dir ?? 20); let n = 0; const w = setInterval(() => { if (xg(o.x, o.z) !== null) { clearInterval(w); go(o); } else if (++n > 60) clearInterval(w); }, 500); return; }      // its ground is fetched first
    if (far && m.k !== 'camera') { P.fly(o.x, o.z, o.d, 0); toast(`${o.n} is only on the map so far, without streets or trains. You are there with the free camera. A plane can fly there.`, 7000); return; }
    if (m.k === 'car') { X.keep = X.mode; if (X.sit(m.id, { x: o.x, z: o.z })) toast(`The ${m.n.toLowerCase()} is now in ${o.n}.`); }
    else if (m.k === 'foot') foot(o.x, o.z); else if (ROLL.includes(m.k)) scooter(o.x, o.z, m.k);
    else if (m.k === 'train') { const r = train(o.x, o.z); if (r) toast(r[1] < 60 ? `This train is at ${clean(r[0].n)}.` : `This is the next train to stop at ${clean(r[0].n)}. It is ${(r[1] / 1000).toFixed(1)} km away.`, 6000); else { P.fly(o.x, o.z, o.d, o.dir ?? 20, o.y ?? null); toast('No train is on its way there at the moment. You are there with the free camera.'); } }
    else P.fly(o.x, o.z, o.d, o.dir ?? (far ? 0 : 20), o.y ?? null);
  }

  // ---- the menu that pops out beside the panel
  const pop = mk('div'); pop.id = 'pop'; pop.hidden = true; document.body.append(pop); let open = null;
  const shut = () => { if (open) open.btn.classList.remove('open'); open = null; pop.hidden = true; };
  function show(key, btn, title, colour, fill) {
    if (open?.key === key) { shut(); return; } if (open) open.btn.classList.remove('open'); open = { key, btn, fill }; btn.classList.add('open'); pop.style.setProperty('--a', colour);
    pop.innerHTML = `<div class="dk-head"><b>${title}</b><button data-x>Close</button></div><div class="dk-body"></div>`; pop.hidden = false; const r = $('hud').getBoundingClientRect(); pop.style.left = (r.width && r.left < innerWidth / 2 ? Math.min(innerWidth - 340, r.right + 8) : Math.max(8, r.left - 340)) + 'px'; fill(pop.lastChild);
  }
  pop.addEventListener('click', e => { if (e.target.closest('[data-x]')) shut(); }); pop.addEventListener('keydown', e => { if (e.key === 'Escape') shut(); e.stopPropagation(); });
  const tile = (id, n, f, on, sub) => { const b = mk('button', 'dk-tile' + (on ? ' on' : ''), `${pic(id)}<b>${esc(n)}</b>${sub ? `<small>${sub}</small>` : ''}`); b.onclick = () => { b.blur(); if (f() !== false) { for (const q of pop.querySelectorAll('.dk-tile.on')) q.classList.remove('on'); b.classList.add('on'); } }; return b; };
  const pickOne = (L, now, f) => { const row = mk('div', 'dk-seg'); for (const [v, t] of L) { const b = mk('button', v === now ? 'on' : '', t); b.onclick = () => { f(v); for (const q of row.children) q.classList.toggle('on', q === b); }; row.append(b); } return row; };
  const cars = el => { const m = mode(); el.append(pickOne([[true, 'You drive'], [false, 'It drives by itself']], X.hand.car, v => { X.hand.car = v; if (X.now?.kind === 'car') { X.keep = X.mode; X.sit(X.now.id, { x: X.now.v.x, z: X.now.v.z }); } })); for (const [n, L] of SEATS) { el.append(mk('h5', '', n)); const g = mk('div', 'dk-tiles'); for (const q of L) g.append(tile(q[0], q[1], () => { V.set('orbit'); return X.sit(q[0]); }, m.id === q[0])); el.append(g); } if (X.isle) { const g = mk('div', 'dk-tiles'); for (const q of ISLE) g.append(tile(q[0], q[1], () => { V.set('orbit'); X.isle(q[0]); }, m.id === q[0], q[2])); el.prepend(mk('h5', '', 'On Moreton Island'), g); if (!isle(controls.target.x, controls.target.z)) el.append(el.children[0], el.children[1]); } };
  let realOnly = false; const planes = el => {
    const m = mode(), g = mk('div', 'dk-tiles'), row = pickOne([['auto', 'Autopilot, around here'], ['real', 'Real landing or take-off'], ['you', 'You fly']], realOnly ? 'real' : X.hand.plane ? 'you' : 'auto', v => { realOnly = v === 'real'; X.hand.plane = v === 'you' ? 'air' : false; });
    for (const t of PLANES) g.append(tile(t, pl.name(t), () => { V.set('orbit'); return X.fly(t, null, realOnly); }, m.id === t)); el.append(row, g);
  };
  const roam = el => {
    const m = mode(), g = mk('div', 'dk-tiles'), t = controls.target, ok = () => { if (built(t.x, t.z)) return true; if (isle(t.x, t.z)) { toast('This is only for the streets. On Moreton Island you can walk, or choose a 4WD, a boat or a plane.'); return false; } toast('There are no streets here yet. Go to a built suburb first.'); return false; };
    g.append(tile('foot', 'On foot', () => isle(t.x, t.z) && X.isleWalk ? void X.isleWalk(t.x, t.z) : ok() && foot(t.x, t.z), m.k === 'foot', 'W A S D to walk'), tile('scooter', 'On a scooter', () => ok() && scooter(t.x, t.z), m.k === 'scooter', 'W A S D to ride'), tile('bicycle', 'On a bicycle', () => ok() && scooter(t.x, t.z, 'bicycle'), m.k === 'bicycle', 'Shift goes faster'), tile('skateboard', 'On a skateboard', () => ok() && scooter(t.x, t.z, 'skateboard'), m.k === 'skateboard', 'Space jumps')); el.append(g);
  };
  const dot = o => o.L.slice(0, 3).map(i => `<i class="dk-dot" style="background:${lines[i][1]}" title="${esc(lines[i][0])}"></i>`).join(''), KIND = { s: 'station', u: 'suburb', p: 'place' };
  const row = o => `<button class="dk-row${o.on ? '' : ' off'}" data-i="${o.i}"><span>${esc(o.n)}</span>${dot(o)}<small>${KIND[o.k]}</small></button>`;
  let tab = 'a', find = ''; const goTo = el => {
    const m = mode(); el.innerHTML = `<div class="dk-how">${m.p ? pic(m.p) : ''}<span>You travel by: <b>${esc(m.n)}</b></span>${m.k !== 'camera' ? '<button data-free>Free camera</button>' : ''}</div><input class="dk-find" type="text" placeholder="Type a name" spellcheck="false"><div class="dk-seg"></div><div class="dk-list"></div><p class="dk-note">Grey names are on the map but not built yet.</p>`;
    const list = el.querySelector('.dk-list'), inp = el.querySelector('input'), seg = el.querySelector('.dk-seg'), fr = el.querySelector('[data-free]');
    const draw = () => { const f = find.trim().toLowerCase(), L = ALL.filter(o => (tab === 'a' || o.k === tab) && (!f || o.n.toLowerCase().includes(f))); if (f) L.sort((a, b) => b.n.toLowerCase().startsWith(f) - a.n.toLowerCase().startsWith(f)); list.innerHTML = L.length ? L.map(row).join('') : '<p class="dk-note">Nothing with that name.</p>'; list.scrollTop = 0; };
    for (const [k, t] of [['a', 'All'], ['u', 'Suburbs'], ['s', 'Stations'], ['p', 'Places']]) { const b = mk('button', k === tab ? 'on' : '', t); b.onclick = () => { tab = k; for (const q of seg.children) q.classList.toggle('on', q === b); draw(); }; seg.append(b); }
    inp.value = find; inp.oninput = () => { find = inp.value; draw(); }; inp.onkeydown = e => { if (e.key === 'Enter') list.querySelector('.dk-row')?.click(); }; list.onclick = e => { const b = e.target.closest('[data-i]'); if (b) { b.blur(); go(ALL[b.dataset.i]); } };
    if (fr) fr.onclick = () => { X.stop(); V.set('orbit'); APP.follow = null; refresh(); }; draw(); if (matchMedia('(pointer: fine)').matches) inp.focus();
  };
  const refresh = () => { if (open) { const b = pop.querySelector('.dk-body'); b.innerHTML = ''; open.fill(b); } };

  // ---- the sections
  const sec = (id, title, p, colour) => { const s = mk('section', 'dk-sec dk-' + id, `${pic(p)}<h4>${title}</h4><div class="dk-btns"></div>`); s.style.setProperty('--a', colour); return s; }, put = (s, ...L) => { const b = s.querySelector('.dk-btns'); for (const q of L) if (q) b.append(q); return s; };
  const btn = (t, f, title, cls) => { const b = mk('button', cls || '', t); if (title) b.title = title; b.onclick = () => { b.blur(); f(b); }; return b; };
  const top = mk('div', 'dk-top'); for (const b of [take(/^Weather/), box.querySelector('.speed')]) if (b) top.append(b);
  const nm = take(/^Stations/); if (nm) nm.textContent = nm.textContent.replace('Stations', 'Station names');
  const stations = mk('div', 'dk-flip'); stations.hidden = true; stations.innerHTML = lines.map((l, i) => { const L = ALL.filter(o => o.k === 's' && o.L.includes(i)); return L.length ? `<details><summary><i class="dk-dot" style="background:${l[1]}"></i>${esc(l[0])}</summary>${L.map(row).join('')}</details>` : ''; }).join('') + `<details><summary>All stations, A to Z</summary>${ALL.filter(o => o.k === 's').map(row).join('')}</details>`;
  stations.onclick = e => { const b = e.target.closest('[data-i]'); if (b) { b.blur(); go(ALL[b.dataset.i]); } };
  const T = sec('train', 'Trains', 'train', '#f2c200'), cab = btn('Ride in a train', () => { X.stop(true); if (!APP.follow) { let b = null, bd = 1e12; for (const t of sim.trains) { const c = t.model.cars[0].obj; if (!c.visible) continue; const d = c.position.distanceToSquared(controls.target); if (d < bd) { bd = d; b = t; } } APP.follow = b; } V.set('cab'); }, 'Sit in the cab of the nearest train', 'main');
  const sb = btn('Stations', b => { stations.hidden = !stations.hidden; b.classList.toggle('open', !stations.hidden); }, 'Show every station. A click takes you there', 'main');
  put(T, cab, sb, btn('Drive a train', () => APP.drive?.open(), 'Choose a job and drive the train yourself', 'main wide'), stations, take(/^Trains on the map/), take(/^Train info/), take(/^Signal IDs/), take(/^Run numbers/), nm, take(/^Cutaway/), take(/^Tilt-shift/), take(/^Level crossing/), take(/^Bottom readout/));
  const C = sec('car', 'Automobiles', 'taxi', '#ff7a5c'); put(C, btn('Drive a car', () => { const m = mode(); X.hand.car = true; if (m.k === 'car') X.keep = X.mode; else V.set('orbit'); shut(); X.sit(m.k === 'car' ? m.id : 'sedan', m.k === 'car' ? { x: X.now.v.x, z: X.now.v.z } : null); }, 'You steer, accelerate, brake and change gears', 'main wide'), btn('Choose a vehicle', b => show('car', b, 'Automobiles', '#ff7a5c', cars), 'Cars, utes, vans, trucks, buses, emergency vehicles and motorbikes', 'main wide'));
  const A = sec('plane', 'Planes', 'B789', '#5cc3ff'), np = take(/^Next plane/); if (np) np.textContent = 'Watch the next plane'; if (pl) put(A, btn('Fly a plane', () => { const m = mode(); X.hand.plane = 'runway'; V.set('orbit'); shut(); X.fly(m.k === 'plane' ? m.id : 'B738', null); }, 'Take off from Brisbane Airport and fly it yourself', 'main wide'), btn('Choose a plane', b => show('plane', b, 'Planes', '#5cc3ff', planes), 'Sit in the cockpit of any kind of plane', 'main wide'), np);
  const R = sec('roam', 'Roam anywhere', 'scooter', '#62d37a'); put(R, btn('Choose a way', b => show('roam', b, 'Roam anywhere', '#62d37a', roam), 'You steer yourself', 'main wide'));
  const big = btn('GO TO', b => show('go', b, 'Go to', '#ffffff', goTo), 'Every suburb, every station and other places [L]', 'dk-go'), how = mk('div', 'dk-now');
  const names = btn('Names on the map', b => { region.names = !region.names; b.classList.toggle('on', region.names); }, 'Show or hide the names of the suburbs and stations', 'on');
  const old = [...box.children], end = mk('div', 'dk-end'); box.append(top, T, C, A, R, how, big, end); end.append(names); for (const q of old) if (q.parentElement === box && ![top, T, C, A, R, big, how, end].includes(q)) { if (/^(Follow|Go to a place)/.test(q.textContent)) q.remove(); else end.append(q); }
  const cr = $('credits'), tx = cr.innerHTML.split('<br>'); cr.innerHTML = `<div class="dk-keys">${KEYS.map(([c, a, b]) => `<span class="k-${c}">${a}</span><span>${b}</span>`).join('')}</div><div class="dk-legal">${tx[tx.length - 1]}</div>`;
  addEventListener('keydown', e => { if (e.key.toLowerCase() === 'l' && !e.repeat && !e.ctrlKey && !e.metaKey && !document.body.classList.contains('menu-open') && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) { e.preventDefault(); big.onclick(); } });
  // ---- which section is in use
  let t = 0, was = ''; APP.hooks.tick.push((_, dt) => {
    if ((t -= dt) > 0) return; t = 0.3; const m = mode(), k = m.k + m.n; if (k === was) return; was = k; for (const [s, q] of [[T, 'train'], [C, 'car isle'], [A, 'plane'], [R, 'foot scooter bicycle skateboard']]) s.classList.toggle('live', q.split(' ').includes(m.k));
    how.textContent = 'You travel by: ' + m.n; if (open?.key === 'go' && document.activeElement !== pop.querySelector('input')) refresh();
  });
  return APP.dock = { go, mode, all: ALL, shut, show: k => ({ car: C, plane: A, roam: R }[k]?.querySelector('.main:last-of-type') || big).click() };
}
