// The railway lines added to the first model, each with its suburbs, in its own file data/lines/<name>.json (made by tools/make_line.py).
// Everything is added at the end of the lists of data/scene.json, so the numbers the rest of the program uses for the older roads, buildings and signals stay the same.
export const LINES = ['doomben', 'toombul', 'airport', 'banyo', 'sandgate', 'geebung', 'carseldine', 'strathpine', 'petrie', 'kallangur', 'mangohill', 'rothwell', 'redcliffe', 'clontarf', 'deception', 'hays', 'brighton', 'bramble', 'milton', 'indro', 'chelmer', 'oxley', 'wacol', 'goodna', 'riverview', 'dinmore', 'booval', 'ipswich', 'boggo', 'coorparoo', 'cannonhill', 'hemmant', 'wynnum', 'lota', 'birkdale', 'cleveland', 'griffin', 'bracken', 'northlakes', 'decwest', 'burpengary', 'beachmere', 'godwin', 'bribie', 'woorim', 'whitepatch'];
// The suburbs of these lines come in packs (src/packs.js): the game starts with their railway only (data/rail, made by tools/make_rail.py, and squeezed into data/packs/rail by tools/join_packs.py), and each map square is fetched ready-made when the view comes near.
// ?packs=0 works out everything at the start as before (for making the packs and for comparing), ?packs=bare shows the railway alone.
export const PACKED = ['doomben', 'toombul', 'airport', 'banyo', 'sandgate', 'geebung', 'carseldine', 'strathpine', 'petrie', 'kallangur', 'mangohill', 'rothwell', 'redcliffe', 'clontarf', 'deception', 'hays', 'brighton', 'bramble', 'milton', 'indro', 'chelmer', 'oxley', 'wacol', 'goodna', 'riverview', 'dinmore', 'booval', 'ipswich', 'boggo', 'coorparoo', 'cannonhill', 'hemmant', 'wynnum', 'lota', 'birkdale', 'cleveland', 'griffin', 'bracken', 'northlakes', 'decwest', 'burpengary', 'beachmere', 'godwin', 'bribie', 'woorim', 'whitepatch'];
export const PACKS = new URLSearchParams(globalThis.location?.search || '').get('packs') || 'on'; export const packed = n => PACKS !== '0' && PACKED.includes(n);
const RAW = new URLSearchParams(globalThis.location?.search || '').has('keep');      // for the tools: read the railway files as they were just made (data/rail)
export const LINE_SIZE = 178.3e6;

export async function fetchLines(v = '') {
  const air = LINES.includes('airport') ? fetch('data/airfield.json' + v).then(r => r.ok ? r.json() : null).catch(() => null) : null;
  const L = await Promise.all(LINES.map(n => { const z = packed(n) && !RAW; return fetch(`data/${z ? 'packs/rail' : packed(n) ? 'rail' : 'lines'}/${n}.${z ? 'bin' : 'json'}${v}`).then(r => { if (!r.ok) throw new Error('The map of the ' + n + ' line is missing'); return z ? new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json() : r.json(); }); })); L.airfield = await air; return L;
}
export function joinLines(S, streets, lines) {
  const at = {}, city = { b: S.buildings.length, t: S.trees.length }; S.lines = []; S.airfield = lines.airfield || null;
  for (const L of lines) {
    if (!L.slim) if (L.base.roads !== S.roads.length || L.base.signals !== S.signals.length) console.warn('line file does not match the city', L.id);
    for (const r of S.rails) for (let i = 0; i < r.n.length; i++) { const y = L.railY[r.n[i]]; if (y !== undefined) r.p[i][1] = y; }      // the ends of the older tracks, now with the right height
    for (const k of ['rails', 'railnodes', 'platforms', 'buildings', 'roads', 'roadnodes', 'areas', 'trees', 'pois', 'signals', 'boards', 'stopmarks']) { at[k] = S[k].length; for (const q of L[k]) S[k].push(q); }
    if (L.routes) S.routes = L.routes; S.meta.outline = L.meta.outline; S.meta.bounds = L.meta.bounds;
    for (const k of ['lanes', 'turn', 'bus', 'power']) streets[k] = Object.assign(streets[k] || {}, L.streets[k]); for (const k of ['shops', 'signals']) streets[k] = (streets[k] || []).concat(L.streets[k]);
    for (const b of L.buildings) if (b.as) b.lm = 1; if (L.model) { const PS = (typeof L.model[0][0] === 'number' ? [L.model] : L.model).map(P => { const xs = P.map(q => q[0]), zs = P.map(q => q[1]); return [P, Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]; }); S.modelled = (x, z) => { for (const [P, x0, x1, z0, z1] of PS) { if (x < x0 || x > x1 || z < z0 || z > z1) continue; let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } if (c) return true; } return false; };
      // Milton reaches into the old city map: the city's own buildings and trees inside the model make way for it
      for (let i = 0; i < city.b; i++) { const b = S.buildings[i], p = b.p; if (b.lm || p.length < 3) continue; let x = 0, z = 0; for (const q of p) { x += q[0]; z += q[1]; } if (S.modelled(x / p.length, z / p.length)) b.lm = 1; }
      for (let i = 0; i < city.t; i++) { const t = S.trees[i]; if (S.modelled(t[0], t[1])) t.gone = 1; } }      // the suburbs that are a finished model (src/west.js): its houses, gardens and tree places are used, the game plants nothing of its own there
    if (L.slim) { L.meta.pic = L.id; const x = S.far ||= { tunnels: [], open: [], cross: [], decks: {}, roads: [], buildings: [], areas: [] }; for (const k in x) if (k === 'decks') Object.assign(x.decks, L.extra?.decks); else x[k].push(...(L.extra?.[k] || [])); }      // road tunnels and station shelters of a packed line, and the streets of its level crossings: built with the city, because they cut the ground or belong to the railway
    S.lines.push({ slim: L.slim, dh: L.dh, id: L.id, title: L.title, meta: L.meta, height: L.height, h0: L.h0, at: { ...at }, tracks: L.tracks, footbridges: L.footbridges, shore: L.shore });
  }
}
