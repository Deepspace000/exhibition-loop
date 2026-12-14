// The railway lines added to the first model, each with its suburbs, in its own file data/lines/<name>.json (made by tools/make_line.py).
// Everything is added at the end of the lists of data/scene.json, so the numbers the rest of the program uses for the older roads, buildings and signals stay the same.
export const LINES = ['doomben', 'toombul', 'airport', 'banyo', 'sandgate', 'geebung', 'carseldine', 'strathpine', 'petrie', 'kallangur', 'mangohill', 'rothwell', 'redcliffe', 'clontarf', 'deception', 'hays', 'brighton', 'bramble'];
export const LINE_SIZE = 54.0e6;

export async function fetchLines(v = '') {
  const air = LINES.includes('airport') ? fetch('data/airfield.json' + v).then(r => r.ok ? r.json() : null).catch(() => null) : null;
  const L = await Promise.all(LINES.map(n => fetch(`data/lines/${n}.json${v}`).then(r => { if (!r.ok) throw new Error('The map of the ' + n + ' line is missing'); return r.json(); }))); L.airfield = await air; return L;
}
export function joinLines(S, streets, lines) {
  const at = {}; S.lines = []; S.airfield = lines.airfield || null;
  for (const L of lines) {
    if (L.base.roads !== S.roads.length || L.base.signals !== S.signals.length) console.warn('line file does not match the city', L.id);
    for (const r of S.rails) for (let i = 0; i < r.n.length; i++) { const y = L.railY[r.n[i]]; if (y !== undefined) r.p[i][1] = y; }      // the ends of the older tracks, now with the right height
    for (const k of ['rails', 'railnodes', 'platforms', 'buildings', 'roads', 'roadnodes', 'areas', 'trees', 'pois', 'signals', 'boards', 'stopmarks']) { at[k] = S[k].length; for (const q of L[k]) S[k].push(q); }
    if (L.routes) S.routes = L.routes; S.meta.outline = L.meta.outline; S.meta.bounds = L.meta.bounds;
    for (const k of ['lanes', 'turn', 'bus', 'power']) streets[k] = Object.assign(streets[k] || {}, L.streets[k]); for (const k of ['shops', 'signals']) streets[k] = (streets[k] || []).concat(L.streets[k]);
    S.lines.push({ id: L.id, title: L.title, meta: L.meta, height: L.height, h0: L.h0, at: { ...at }, tracks: L.tracks, footbridges: L.footbridges, shore: L.shore });
  }
}
