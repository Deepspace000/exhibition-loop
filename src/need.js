// The few streets, houses and areas of the packed suburbs that a hand-made place has to know about (a pine does not stand in a street, the raceway follows the tracks on the map).
// While the packs are made, need() notes each one that decides something; tools/find_need.py saves the list (tools/need.json) and tools/make_rail.py keeps those in the railway files (S.far).
import { KEEP } from './device.js';
export const need = KEEP ? (S, kind, o) => { if (o) ((S.need ||= {})[kind] ||= new Set()).add(o); return o; } : (S, kind, o) => o;
const all = k => { const was = {}; return S => { const more = S.far?.[k]; if (!more?.length) return S[k]; if (was.of !== S[k] || was.n !== S[k].length) { was.of = S[k]; was.n = S[k].length; was.L = [...S[k], ...more]; } return was.L; }; };
export const roadsOf = all('roads'), housesOf = all('buildings'), areasOf = all('areas');
