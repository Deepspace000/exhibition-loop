// The real Queensland Rail timetable (data/timetable.json, made by tools/make_timetable.py from Translink's open data): which train is where at any minute.
let D = null;
export async function loadTimetable() {
  const ok = async u => { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status); return r.json(); };
  try { D = await ok('data/timetable.json?v=' + (window.BTEL_V || '')); D.masks = D.sets.map(h => BigInt('0x' + h)); D.t0 = Date.parse(D.from + 'T00:00:00Z'); } catch (e) { console.warn('timetable not loaded', e); D = null; } return !!D;
}
export const ready = () => !!D;
const now10 = () => Math.floor((Date.now() + 10 * 3600e3) / 864e5);
// the date a weekday stands for: today if it is today, else the next one to come (the timetable covers about two months; later the same weekday of its last week)
export function dateOf(day) { const t = now10(), d = t + ((day - new Date(t * 864e5).getUTCDay()) % 7 + 7) % 7; let i = d - D.t0 / 864e5; while (i >= D.days) i -= 7; while (i < 0) i += 7; return i; }
export const dateText = i => new Date(D.t0 + i * 864e5).toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
// legs: a train to or from Cleveland uses two routes, one after the other
// every trip between two times: route -> [{ dest, stops: { station: seconds after midnight } , t: first }], in order
export function tripsFor(day) {
  const i = dateOf(day), out = {}; if (D.memo?.i === i) return D.memo.out;
  for (const [k, add] of [[i, 0], [i - 1 < 0 ? i + 6 : i - 1, -1440], [i + 1 >= D.days ? i - 6 : i + 1, 1440]]) D.trips.forEach(([R, d, s, m, L], id) => { if (!(D.masks[s] >> BigInt(k) & 1n)) return; const stops = {}; for (const q of L.split(' ')) { const n = q.match(/\d+$/); stops[q.slice(0, n.index)] = (m + add + +n[0]) * 60; } const legs = R.split('/'); (out[legs[0]] ||= []).push({ id: id + ':' + add, dest: D.dest[d], stops, legs, t: (m + add) * 60 }); });
  for (const R in out) out[R].sort((a, b) => a.t - b.t); D.memo = { i, out }; return out;
}
