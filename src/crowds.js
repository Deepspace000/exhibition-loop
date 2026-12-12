// How busy Brisbane is at each hour of each day: roads, footpaths, parks, platforms and trains. 1 = the busiest it gets.
// These are estimates of the usual pattern (weekday peaks, lunch, Friday and Saturday nights), not counted figures.
const pick = (d, wk, fri, sat, sun) => d === 0 ? sun : d === 6 ? sat : d === 5 && fri ? fri : wk;
const eve = (base, from, tail) => base.slice(0, from).concat(tail);
const T = {};
{
  const road = [.06, .04, .03, .03, .06, .2, .55, .92, 1, .75, .6, .6, .62, .62, .66, .82, .97, 1, .8, .52, .4, .34, .24, .12];
  T.road = [road, eve(road, 15, [.9, 1, 1, .94, .84, .78, .76, .74, .62]),
    [.46, .36, .26, .18, .1, .1, .16, .28, .42, .58, .7, .76, .78, .76, .72, .7, .7, .72, .76, .76, .72, .7, .7, .62], [.46, .36, .26, .16, .1, .08, .12, .2, .34, .48, .6, .66, .68, .66, .64, .62, .6, .54, .44, .36, .28, .2, .14, .09]];
  const bus = [.12, .08, .05, .05, .12, .4, .75, 1, 1, .8, .68, .66, .66, .68, .76, .9, 1, 1, .85, .6, .46, .4, .32, .2], busWe = [.3, .26, .2, .16, .12, .2, .34, .46, .55, .6, .62, .62, .62, .62, .62, .62, .6, .58, .54, .48, .42, .36, .28, .18];      // the CityGliders and the Metro run all night on Friday and Saturday
  T.bus = [bus, eve(bus, 19, [.62, .54, .5, .44, .36]), busWe, eve(busWe, 20, [.34, .28, .2, .12])];
  const city = [.03, .02, .01, .01, .02, .06, .22, .66, .9, .6, .5, .62, .92, .82, .55, .58, .8, .97, .6, .4, .34, .26, .14, .07];      // offices and shops in the CBD
  T.city = [city, eve(city, 16, [.86, 1, .97, .94, .92, .88, .8, .62]),
    [.4, .26, .14, .06, .03, .04, .08, .16, .3, .5, .66, .76, .8, .78, .72, .68, .66, .68, .78, .88, .9, .86, .78, .62], [.4, .24, .12, .05, .02, .03, .06, .12, .24, .4, .54, .62, .64, .62, .58, .52, .46, .42, .36, .28, .2, .14, .08, .05]];
  const bars = [.08, .04, .02, .02, .02, .05, .14, .32, .42, .36, .36, .44, .6, .5, .4, .4, .46, .58, .6, .55, .45, .35, .24, .14];       // Fortitude Valley, Caxton Street, Howard Smith Wharves
  T.bars = [bars, eve(bars, 16, [.52, .72, .88, .96, 1, 1, 1, 1]),
    [.97, .88, .68, .36, .12, .06, .1, .2, .32, .45, .55, .6, .62, .6, .56, .55, .6, .7, .86, .96, 1, 1, 1, 1], [.95, .84, .62, .3, .1, .05, .08, .16, .28, .4, .5, .54, .55, .52, .48, .46, .45, .44, .4, .34, .26, .2, .14, .1]];
  const street = [.02, .01, .01, .01, .02, .1, .3, .55, .6, .4, .35, .38, .45, .42, .42, .52, .58, .62, .5, .3, .2, .14, .08, .04], stWe = [.1, .07, .04, .02, .02, .05, .12, .25, .4, .5, .55, .58, .58, .55, .52, .52, .55, .55, .5, .42, .34, .26, .2, .15];
  T.street = [street, eve(street, 17, [.66, .6, .5, .42, .36, .28, .2]), stWe, eve(stWe, 18, [.4, .28, .18, .12, .07, .03])];
  const park = [0, 0, 0, 0, .02, .15, .35, .4, .3, .25, .28, .34, .45, .42, .35, .4, .5, .55, .4, .2, .1, .05, .02, .01], pkWe = [.02, .01, 0, 0, .02, .15, .35, .55, .7, .8, .85, .85, .85, .85, .9, 1, 1, .85, .6, .3, .18, .1, .05, .03];
  T.park = [park, null, pkWe, pkWe];
  const plat = [.03, .02, .01, .01, .04, .15, .45, .9, 1, .55, .35, .33, .38, .38, .42, .6, .88, 1, .75, .4, .28, .24, .18, .1];
  T.platform = [plat, eve(plat, 18, [.88, .7, .62, .66, .7, .66]),
    [.55, .42, .26, .12, .05, .05, .1, .18, .28, .36, .42, .45, .45, .45, .45, .46, .5, .55, .58, .55, .5, .56, .64, .64], [.52, .36, .2, .08, .03, .04, .08, .14, .22, .3, .35, .38, .38, .38, .38, .38, .38, .34, .28, .22, .18, .14, .1, .05]];
}
export function level(kind, min, day) {
  const h = ((min / 60) % 24 + 24) % 24, i = Math.floor(h), f = h - i, d = day ?? 3, row = q => pick(q, ...T[kind]), a = row(d)[i], b = i === 23 ? row((d + 1) % 7)[0] : row(d)[i + 1];
  return a + (b - a) * f;
}
const bump = (m, c, w) => Math.exp(-((m - c) ** 2) / (2 * w * w));
// share of a train's full load (seats and standing room): out = away from the city
export function trainLoad(min, day, out) {
  const we = day === 0 || day === 6, am = we ? 0 : bump(min, 475, 48), pm = we ? 0 : bump(min, 1035, 68), mid = (we ? 0.3 : 0.24) * bump(min, 790, 260);
  let nt = 0; if (day === 5 || day === 6) nt = out ? 0.72 * bump(min, 1400, 110) : 0.5 * bump(min, 1130, 95); if ((day === 6 || day === 0) && min < 300) nt = Math.max(nt, (out ? 0.72 : 0.12) * Math.exp(-min / 110));
  return Math.min(1, 0.04 + Math.max(mid, am * (out ? 0.2 : 0.97), pm * (out ? 0.97 : 0.3), nt));
}
// one line for the clock panel
const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export function describe(min, day) {
  const w = v => v < 0.12 ? 'very quiet' : v < 0.35 ? 'quiet' : v < 0.65 ? 'steady' : v < 0.88 ? 'busy' : 'very busy', foot = Math.max(level('city', min, day), level('bars', min, day)), tr = Math.max(trainLoad(min, day, false), trainLoad(min, day, true));
  return `Roads ${w(level('road', min, day))}, footpaths ${w(foot)}, trains ${tr > 0.85 ? 'packed' : w(tr * 1.1)}`;
}
export const MOMENTS = [['Weekday morning peak', 2, 475], ['Weekday lunchtime', 3, 750], ['Weekday afternoon peak', 4, 1035], ['Friday night', 5, 1275], ['Saturday midday', 6, 735], ['Saturday night', 6, 1350], ['Sunday morning', 0, 540], ['Weekday 3 am', 3, 180]];
export { NAMES };
