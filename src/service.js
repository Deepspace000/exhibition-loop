// Timetable, running times, passengers and service messages. Display only: nothing here changes how trains run.

// Published figures (Wikipedia: New Generation Rollingstock, Interurban multiple unit, Suburban multiple unit)
export const SPECS = {
  NGR: { name: 'New Generation Rollingstock', cap: 964, rows: [['Builder', 'Bombardier Transportation, Savli, India'], ['Built', '2015 to 2019, in service from December 2017'], ['Fleet', '75 six-car trains, 701 to 775'], ['Length', '146.17 m (end cars 25.085 m, others 24 m)'], ['Width', '2,746 mm including doors'], ['Top speed', '140 km/h'], ['Traction', 'Bombardier MITRAC, IGBT inverters, variable voltage and frequency'], ['Motors', 'Three-phase AC induction, 16 of 24 axles driven'], ['Wheels', "Bo'Bo'+2'2'+Bo'Bo' +Bo'Bo'+2'2'+Bo'Bo'"], ['Bogies', 'Bombardier FLEXX'], ['Supply', '25 kV 50 Hz AC overhead, two pantographs'], ['Coupler', 'Dellner'], ['Safety', 'Automatic Warning System, European Train Control System'], ['Gauge', '1,067 mm'], ['Capacity', '964 (454 seated, 510 standing)']] },
  IMU: { name: 'Interurban Multiple Unit, 160 series', cap: 230, tare: 128.2, kw: 1440, rows: [['Builder', 'Downer EDI Rail and Bombardier, Maryborough'], ['Built', '2007 to 2011'], ['Fleet', '28 three-car units, 161 to 188'], ['Length', '72.42 m (end cars 24.21 m, middle 24 m)'], ['Width', '2.7 m'], ['Height', '3.9 m'], ['Weight', '128.2 t empty'], ['Top speed', '130 km/h'], ['Traction', 'Bombardier MITRAC, IGBT inverters, variable voltage and frequency'], ['Motors', '8 x 180 kW three-phase AC induction (1.44 MW)'], ['Wheels', "Bo'Bo'+2'2'+Bo'Bo'"], ['Brakes', 'Electro-pneumatic and regenerative'], ['Supply', '25 kV 50 Hz AC overhead, one pantograph'], ['Coupler', 'Scharfenberg Type 10'], ['Gauge', '1,067 mm'], ['Works with', 'SMU 260 series']] },
  SMU: { name: 'Suburban Multiple Unit, 260 series', cap: 236, tare: 128.2, kw: 1440, rows: [['Builder', 'Downer EDI Rail and Bombardier, Maryborough'], ['Built', '2008 to 2011'], ['Fleet', '36 three-car units, 261 to 296'], ['Length', '72.42 m (end cars 24.21 m, middle 24 m)'], ['Weight', '128.2 t empty'], ['Top speed', '130 km/h'], ['Traction', 'Bombardier MITRAC, IGBT inverters, variable voltage and frequency'], ['Motors', '8 x 180 kW three-phase AC induction (1.44 MW)'], ['Wheels', "Bo'Bo'+2'2'+Bo'Bo'"], ['Brakes', 'Regenerative electric and electro-pneumatic'], ['Supply', '25 kV 50 Hz AC overhead, one pantograph'], ['Gauge', '1,067 mm'], ['Capacity', '236 a unit'], ['Works with', 'IMU 160 series']] },
};
const classOf = (T, set) => T.kind === 'NGR' ? 'NGR' : set < 200 ? 'IMU' : 'SMU';

import { trainLoad } from './crowds.js';

const ORDER = ['IP', 'EI', 'BV', 'BU', 'EV', 'DI', 'RV', 'RB', 'GO', 'GA', 'WC', 'RL', 'DA', 'OX', 'CQ', 'SW', 'GV', 'CM', 'ID', 'TA', 'TW', 'AU', 'MI', 'CV', 'OR', 'WP', 'BK', 'TH', 'LO', 'ML', 'WL', 'WY', 'WN', 'LI', 'HE', 'MR', 'CH', 'MO', 'NP', 'CP', 'BN', 'VL', 'RA', 'MC', 'NE', 'HL', 'HI', 'CA', 'PI', 'OM', 'BLS', 'BLE', 'HV', 'EL', 'BT', 'LG', 'KG', 'WR', 'TP', 'KB', 'FT', 'RC', 'AT', 'SK', 'BO', 'CO', 'SA', 'RK', 'MK', 'YP', 'YR', 'FF', 'DP', 'BG', 'SBK', 'SBE', 'RS', 'C', 'FV', 'BH', 'EX', 'WI', 'WIL', 'NM', 'ALD', 'EN', 'GT', 'MT', 'OP', 'GL', 'KE', 'FG', 'AL', 'WO', 'EJ', 'CF', 'HD', 'AS', 'DO', 'TO', 'NU', 'IN', 'DM', 'NG', 'VI', 'SU', 'GE', 'ZI', 'CD', 'BLH', 'ST', 'BR', 'LA', 'PE', 'DK', 'NR', 'BP', 'MF', 'CB', 'EB', 'BB', 'GH', 'BW', 'LB', 'MLH', 'ED', 'PW', 'WB', 'NA', 'YA', 'EM', 'CY', 'PO', 'CN', 'TV', 'GN', 'KA', 'MU', 'MH', 'ME', 'RO', 'KI', 'BD', 'BY', 'ND', 'BL', 'NB', 'DG', 'SG', 'SC'];      // south to north
export function buildService(APP) {
  const { sim, env, hooks, world } = APP, S = world.S, routes = Object.values(sim.routes).filter(R => R.svc), mod = (a, n) => ((a % n) + n) % n;
  let seed = 4711; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // ---- running time along each line at 88% of the line speed
  for (const R of routes) { const n = Math.ceil(R.L / 25), c = R.cum = new Float64Array(n + 1); for (let i = 1; i <= n; i++) c[i] = c[i - 1] + 25 / (Math.max(4, R.msAt(i * 25 - 12)) * 0.88); }
  const cum = (R, d) => { const laps = R.loop ? Math.floor(d / R.L) : 0, x = Math.min(R.cum.length - 1, Math.max(0, (R.loop ? mod(d, R.L) : d) / 25)), i = Math.floor(x), k = x - i; return laps * R.cum[R.cum.length - 1] + R.cum[i] + (R.cum[Math.min(R.cum.length - 1, i + 1)] - R.cum[i]) * k; };
  const dwell = st => sim.DWELL[st] || 30, EXTRA = 14;        // extra seconds to slow down and pull away at each stop
  const eta = (T, i) => { if (T.state === 'dwell' && i === T.si) return 0; let t = Math.max(0, cum(T.R, T.R.stopD(i)) - cum(T.R, T.d)) + (T.state === 'dwell' ? T.dwell : 0); const a = T.si + (T.state === 'dwell' ? 1 : 0); let n = 1; for (let j = a; j < i; j++) if (!T.sch || T.sch[j] != null) { t += dwell(T.R.stop(j).st); n++; } t += n * EXTRA; if (T.sch) for (let j = a; j < i; j++) if (T.sch[j] != null) t = Math.max(t, T.sch[j] - sim.t + cum(T.R, T.R.stopD(i)) - cum(T.R, T.R.stopD(j))); return t; };
  const plan = (T, i) => { if (T.sch?.[i] != null) return T.sch[i]; const P = T.plan; let t = P.t + Math.max(0, cum(T.R, T.R.stopD(i)) - cum(T.R, P.d)); for (let j = P.i; j < i; j++) t += dwell(T.R.stop(j).st); return t + (i - P.i + 1) * EXTRA; };      // booked arrival (simulation seconds). With the real timetable: the time in it
  const late = T => { const i = T.si; if (T.R.stopD(i) === Infinity) return T.lastLate || 0; return T.state === 'dwell' ? (T.log.get(i)?.arr ?? sim.t) - plan(T, i) : sim.t + eta(T, i) - plan(T, i); };
  const clock = t => { const m = mod(Math.floor(env.minutes + (t - sim.t) / 60), 1440); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  const mins = s => s < 30 ? 'now' : Math.max(1, Math.round(s / 60)) + ' min', lateText = s => s >= 60 ? `${Math.round(s / 60)} min late` : 'On time';
  const type = T => T.kind === 'NGR' ? 'NGR ' + T.sets[0] : T.sets.map(s => classOf(T, s) + ' ' + s).join(' + ');
  const nextSig = T => T.R.sigS(T.sj) >= 0 ? S.signals[T.R.sigS(T.sj)].name : '';
  const status = T => T.state === 'dwell' ? `At ${T.R.stop(T.si).name}, leaves in ${Math.ceil(T.dwell)} s` : T.v < 0.1 ? `Waiting at signal ${nextSig(T)}` : 'Running';
  const next = T => { const i = T.si + (T.state === 'dwell' ? 1 : 0), st = T.R.stopD(i) < Infinity ? T.R.stop(i) : null; return st ? { i, st, t: eta(T, i) } : null; };
  // ---- passengers: a simple model of weekday peaks; trains arrive full in the morning and leave full in the afternoon
  const load = (T, out) => Math.min(1, trainLoad(env.minutes, env.day ?? 3, out) * (0.86 + 0.28 * rnd()) * (T.R.loop ? 0.7 : 1));
  const spread = T => { const n = T.model.cars.length, w = T.carW ||= Array.from({ length: n }, (_, i) => 1.25 - Math.abs(i - (n - 1) / 2) / n + rnd() * 0.35), s = w.reduce((a, b) => a + b, 0); let left = T.pax; T.cars = w.map((q, i) => { const k = i === n - 1 ? left : Math.min(left, Math.round(T.pax * q / s)); left -= k; return k; }); };
  function init(T, fresh) {
    if (T.log) return;
    T.cap = T.sets.reduce((a, s) => a + SPECS[classOf(T, s)].cap, 0); T.pax = Math.round(T.cap * load(T, false)); T.log = new Map(); T.start = { t: sim.t, d: T.d }; spread(T);
    T.plan = { t: sim.t - (T.state === 'dwell' ? EXTRA : 0), d: T.d, i: T.si };
    if (!fresh && !T.R.loop) { let t = cum(T.R, T.d); for (let j = 0; j < T.si; j++) t += dwell(T.R.stop(j).st) + EXTRA; if (T.state === 'dwell') t += EXTRA + dwell(T.R.stop(T.si).st) - T.dwell; T.plan = { t: sim.t - t, d: 0, i: 0 }; T.start = { t: sim.t - t, d: 0 }; }
  }
  // ---- events
  const news = [], listeners = [], say = (kind, T, text) => { const e = { kind, T, text, t: sim.t }; news.unshift(e); news.length = Math.min(news.length, 40); if (!sim.quiet) for (const f of listeners) f(e); };
  sim.onEvent = (kind, T, hush) => {
    if (hush) return;
    if (kind === 'turn') { const pax = T.pax; T.log = null; T.carW = null; init(T, true); T.pax = Math.round(pax * 0.25); spread(T); T.log.set(0, { arr: sim.t, off: 0, on: 0, late: 0 }); say(kind, T, `${T.run} goes back from ${T.R.stop(0).name} to ${T.dest}`); return; }
    init(T, kind === 'enter'); const i = T.si, n = next(T);
    if (kind === 'enter') say(kind, T, `${T.run} to ${T.dest} has arrived on the map, ${T.R.svc.label} line${n ? `. Due ${n.st.name} platform ${n.st.plat} at ${clock(sim.t + n.t)}` : ''}`);
    else if (kind === 'arrive' && T.R.stop(i).hid) { T.pax = 0; spread(T); T.log.set(i, { arr: sim.t, off: 0, on: 0, late: 0 }); say(kind, T, `${T.run} is waiting in the ${T.R.stop(i).name}`); }
    else if (kind === 'arrive') {
      const s = T.R.stop(i), k = T.R.loop ? 0.5 : (i + 1) / T.R.stops.length, ends = !T.R.loop && T.R.stops.at(-1).hid && !T.R.stops.slice(i + 1).some((q, j) => !q.hid && (!T.sch || T.sch[i + 1 + j] != null)), off = ends ? T.pax : Math.round(T.pax * Math.min(0.8, (0.15 + 0.3 * k + 0.15 * rnd()) * ((s.st === 'C' ? 1.25 : s.st === 'SBK' && (env.day === 0 || env.day === 6) ? 1.3 : 1)))), want = T.cap * (load(T, false) * (1 - k) + load(T, true) * k);
      const on = ends ? 0 : Math.min(T.cap - T.pax + off, Math.max(Math.round(3 + rnd() * 12), Math.round(want - (T.pax - off)))), l = Math.max(0, sim.t - plan(T, i));
      T.pax += on - off; spread(T); T.log.set(i, { arr: sim.t, off, on, late: l }); T.lastLate = l; if (T.log.size > 24) T.log.delete(T.log.keys().next().value);
      say(kind, T, `${T.run} to ${T.dest} is at ${s.name} platform ${s.plat}. ${lateText(l)}. ${ends ? 'This train ends here. ' : ''}${off} people off, ${on} on`);
    } else if (kind === 'depart') {
      const s = T.R.stop(i - 1); say(kind, T, `${T.run} has left ${s.name}${n ? `. Next stop ${n.st.name}${n.st.plat ? ' platform ' + n.st.plat : ''} at ${clock(sim.t + n.t)}` : ' and is leaving the map'}`);
      if (T.R.loop && mod(i, T.R.stops.length) === 0) T.plan = { t: sim.t, d: T.d, i };                  // the loop is booked one lap at a time
    } else if (kind === 'wait') say(kind, T, `${T.run} is waiting at signal ${nextSig(T)}`);
    else if (kind === 'leave') say(kind, T, `${T.run} to ${T.dest} has left the map`);
  };
  for (const T of sim.trains) init(T, false);
  sim.onSwap = (T, n, off) => { if (!T.log) return; T.log = new Map([...T.log].map(([i, g]) => [i + n, g])); T.plan = { ...T.plan, i: T.plan.i + n, d: T.plan.d + off }; T.start.d += off; };      // the train goes on by its other route
  sim.onSync = () => { news.length = 0; };
  // after a jump to another time, the trains already on the map carry the load of that time
  const repack = () => { for (const T of sim.trains) if (T.cap) { const k = T.R.loop ? 0.5 : Math.min(1, T.d / T.R.L); T.pax = Math.round(T.cap * (load(T, false) * (1 - k) + load(T, true) * k)); spread(T); T.packed = (T.packed || 0) + 1; } };
  // ---- acceleration, for the power reading
  hooks.tick.push(dt => { if (dt > 0) for (const T of sim.trains) { const a = Math.max(-1.3, Math.min(1.3, (T.v - (T.v0 ?? T.v)) / dt)); T.acc = (T.acc || 0) + (a - (T.acc || 0)) * Math.min(1, dt * 1.5); T.v0 = T.v; } });
  function power(T) {                        // at the wheel, from mass, acceleration and rolling and air resistance
    const a = T.acc || 0, mode = T.v < 0.05 ? 'Standing' : a > 0.04 ? 'Motoring' : a < -0.04 ? 'Braking' : 'Holding speed'; if (T.kind === 'NGR') return { mode };
    const t = T.sets.length * SPECS.IMU.tare + T.pax * 0.075, F = t * 1000 * a * 1.08 + t * 9.81 * 2 + 9 * T.v * T.v, P = F * T.v / 1000, max = SPECS.IMU.kw * T.sets.length;
    return { mode, t, kw: T.v < 0.05 ? 0 : Math.max(-max, Math.min(max, P)) };
  }
  // ---- next trains at a station: the ones on the map, then the ones still to come
  function departures(st, max) {
    const out = [];
    for (const R of routes) R.stops.forEach((s, k) => {
      if (s.st !== st) return;
      for (const T of sim.trains) if (T.R === R) for (let i = T.si; i < T.si + R.stops.length; i++) { const q = R.stop(i); if (!q || R.stopD(i) === Infinity) break; if (q === s) { if (T.sch && T.sch[i] == null) break; out.push({ t: eta(T, i), dest: T.dest, plat: s.plat, T, at: T.state === 'dwell' && i === T.si, late: late(T) }); break; } }
      if (sim.queue) { let n = 0; for (const q of sim.queue[R.id] || []) { const a = q.trip.stops[s.st]; if (a == null) continue; out.push({ t: Math.max(0, a - sim.off - sim.t), dest: q.trip.dest, plat: s.plat }); if (++n > 4) break; } }
      else if (!R.loop && R.svc.offset < 1e9) for (let n = 0; n < 3; n++) { const t = Math.max(0, R.lastSpawn + R.svc.headway * (n + 1) - sim.t) + cum(R, s.d) + (k + 1) * EXTRA + R.stops.slice(0, k).reduce((a, q) => a + dwell(q.st), 0), d = R.svc.dests[(R.seq + n) % R.svc.dests.length]; out.push({ t, dest: d[0], plat: s.plat }); }
    });
    if (sim.later) {      // trains that come here after changing to their second route
      for (const T of sim.trains) { const s = sim.later(T.trip, T.R.id).find(q => q.st === st); if (s) out.push({ t: Math.max(0, T.trip.stops[st] - sim.off - sim.t + Math.max(0, late(T))), dest: T.dest, plat: s.plat, T, late: late(T) }); }
      for (const id in sim.queue || {}) { let n = 0; for (const q of sim.queue[id]) { if (q.trip.stops[st] == null) continue; const s = sim.later(q.trip, id.replace('+', '')).find(q => q.st === st); if (s) { out.push({ t: Math.max(0, q.trip.stops[st] - sim.off - sim.t), dest: q.trip.dest, plat: s.plat }); if (++n > 4) break; } } }
    }
    return out.sort((a, b) => a.t - b.t).slice(0, max);
  }
  function timetable(T) {
    const n = T.R.stops.length, i0 = T.R.loop ? Math.max(T.si - 2, 0) : 0, i1 = T.R.loop ? T.si + n + 1 : n, out = [];
    for (let i = i0; i < i1; i++) {
      if (T.sch && T.sch[i] == null && i < T.sch.length) continue; const s = T.R.stop(i), g = T.log.get(i), b = T.R.loop && i < T.plan.i ? (g ? g.arr - g.late : null) : plan(T, i), at = T.state === 'dwell' && i === T.si, done = i < T.si;
      out.push({ s, i, booked: b == null ? '' : clock(b), actual: g ? clock(g.arr) : done ? '' : clock(sim.t + eta(T, i)), done, at, late: g ? g.late : done || b == null ? 0 : Math.max(0, sim.t + eta(T, i) - b) });
    }
    for (const [k, s] of (sim.later?.(T.trip, T.R.id) || []).entries()) { const t = T.trip.stops[s.st] - sim.off; out.push({ s, i: n + k, booked: clock(t), actual: clock(t + Math.max(0, late(T))), done: false, at: false, late: Math.max(0, late(T)) }); }
    return out;
  }
  const stations = () => { const m = new Map(); for (const R of routes) for (const s of R.stops) if (!s.hid) m.set(s.st, s.name); return [...m].sort((a, b) => ORDER.indexOf(a[0]) - ORDER.indexOf(b[0])); };
  return APP.service = { repack, routes, eta, plan, late, lateText, clock, mins, type, status, next, power, departures, timetable, stations, news, listeners, classOf, SPECS };
}
