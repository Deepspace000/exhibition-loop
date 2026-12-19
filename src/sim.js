// Train simulation: routes, timetable, driving, 4-aspect signalling with route locking, labels and panel.
import { besideTrack } from './railclear.js';
import { busy } from './busy.js';
import * as THREE from 'three';
import { makeTrain, trainMaterials } from './trains.js';
import { rng } from './world.js';

const TRAIN_GAP = 0.35, STOP_SHORT = 8, LOOKAHEAD = 1100, TAIL_MARGIN = 25, FOUL = 3.2, MAX_TRAINS = 20;      // MAX_TRAINS: only without the timetable
// Trains from the Merivale Bridge take the suburban pair (platforms 1 and 2 at Bowen Hills), trains from Milton the main pair (3 and 4). Trains carry the names of the places each way really leads to.
// The Doomben line is a single track from Eagle Junction: one train at a time, and it turns back at Doomben.
const SERVICES = {
  SUB_DN: { headway: 900, offset: 20, label: 'Down Suburban', dests: [['T4 Northgate', 'C', ['NGR', 'IMU']]], turns: 'SUB_UP' },
  SUB_UP: { headway: 450, offset: 1e12, label: 'Up Suburban', dests: [['T4 Cleveland', '8', ['NGR', 'IMU']], ['T5 Varsity Lakes', 'G', ['NGR']], ['T6 Beenleigh', '7', ['IMU', 'NGR']]] },
  MAIN_DN: { headway: 360, offset: 110, label: 'Down Main', dests: [['T1 Caboolture', '1', ['NGR', 'IMU']]], turns: 'MAIN_UP' },
  MAIN_UP: { headway: 360, offset: 290, label: 'Up Main', dests: [['T1 Ipswich', '5', ['NGR', 'IMU']], ['T1 Rosewood', '6', ['IMU']]] },
  // the Ferny Grove line. FG: by platform 1 of Ferny Grove, F2: by platform 2
  FG_DN: { headway: 1800, offset: 500, label: 'Ferny Grove', dests: [['T6 Ferny Grove', 'E', ['NGR', 'IMU']]], turns: 'FG_UP' },
  F2_DN: { headway: 1800, offset: 1400, label: 'Ferny Grove', dests: [['T6 Ferny Grove', 'E', ['NGR', 'IMU']]], turns: 'F2_UP' },
  FG_UP: { headway: 1800, offset: 1e12, label: 'Ferny Grove', dests: [['T6 Beenleigh', '7', ['NGR', 'IMU']]] },
  F2_UP: { headway: 1800, offset: 1e12, label: 'Ferny Grove', dests: [['T6 Beenleigh', '7', ['NGR', 'IMU']]] },
  DB_DN: { headway: 1800, offset: 0, label: 'Doomben', dests: [['T3 Doomben', 'B', ['IMU']]], first: ['EJ', 1150], turns: 'DB_UP' },
  DB_UP: { headway: 1800, offset: 1e12, label: 'Doomben', dests: [['T3 Boggo Road', '9', ['IMU']]] },
  AIR_DN: { headway: 1800, offset: 300, label: 'Airport', dests: [['T5 Brisbane Airport', 'P', ['NGR', 'IMU']]], turns: 'AIR_UP' },
  AIR_UP: { headway: 1800, offset: 1e12, label: 'Airport', dests: [['T5 Varsity Lakes', 'G', ['NGR']]] },
  SH_DN: { headway: 900, offset: 150, label: 'Shorncliffe', dests: [['T4 Shorncliffe', 'A', ['NGR', 'IMU']]], turns: 'SH_UP' },
  SH_UP: { headway: 900, offset: 1e12, label: 'Shorncliffe', dests: [['T4 Cleveland', '8', ['NGR', 'IMU']], ['T5 Varsity Lakes', 'G', ['NGR']]] },
  // north of Northgate there are three tracks. Express trains to the city use the middle one in the morning (MX); in the afternoon the stopping trains use it north of Geebung (KM) and the expresses pass them
  KR_DN: { headway: 1800, offset: 700, label: 'Kippa-Ring', dests: [['T2 Kippa-Ring', 'Y', ['NGR', 'IMU']]], turns: 'KR_UP' },
  KR_UP: { headway: 1800, offset: 1e12, label: 'Kippa-Ring', dests: [['T2 Springfield Central', 'K', ['NGR', 'IMU']]] },
  KM_DN: { headway: 1800, offset: 1e12, label: 'Kippa-Ring, middle track', dests: [['T2 Kippa-Ring', 'Y', ['NGR', 'IMU']]], turns: 'KR_UP' },
  // the same trains by platform 1 of Kippa-Ring. meets: a train coming in there runs against the ones leaving platform 2 for the last 450 m
  KS_DN: { headway: 1800, offset: 1600, label: 'Kippa-Ring', dests: [['T2 Kippa-Ring', 'Y', ['NGR', 'IMU']]], turns: 'KS_UP', meets: 'KR_UP' },
  KN_DN: { headway: 1800, offset: 1e12, label: 'Kippa-Ring, middle track', dests: [['T2 Kippa-Ring', 'Y', ['NGR', 'IMU']]], turns: 'KS_UP', meets: 'KR_UP' },
  KS_UP: { headway: 1800, offset: 1e12, label: 'Kippa-Ring', dests: [['T2 Springfield Central', 'K', ['NGR', 'IMU']]] },
  MX_UP: { headway: 1800, offset: 1e12, label: 'Express, middle track', dests: [['T1 Ipswich', '5', ['NGR', 'IMU']]] },
  // trains between the north side and Springfield: as MAIN, but by the Springfield branch from Darra
  MS_DN: { headway: 1800, offset: 1e12, label: 'Down Main', dests: [['T2 Caboolture', '1', ['NGR', 'IMU']]], turns: 'MS_UP' },
  MS_UP: { headway: 1800, offset: 1e12, label: 'Up Main', dests: [['T2 Springfield Central', 'K', ['NGR', 'IMU']]] },
  // north of Caboolture. NA: the trains of Nambour, which turn back in its bay platform 2. GY: the few that go on to Gympie North. One track from Beerburrum: up trains take the loop track at the stations, down trains the platform track
  NA_DN: { headway: 3600, offset: 1e12, label: 'Nambour', dests: [['T1 Nambour', 'L', ['IMU']]], turns: 'NA_UP', grp: 'NC', short: true },
  NA_UP: { headway: 3600, offset: 1e12, label: 'Nambour', dests: [['T1 Ipswich', '5', ['IMU']]], grp: 'NC' },
  GY_DN: { headway: 3600, offset: 1e12, label: 'Gympie North', dests: [['T1 Gympie North', 'M', ['IMU']]], turns: 'GY_UP', grp: 'NC', short: true },
  GY_UP: { headway: 3600, offset: 1e12, label: 'Gympie North', dests: [['T1 Ipswich', '5', ['IMU']]], grp: 'NC' },
  // the Cleveland line, from Roma Street. Trains from Shorncliffe, the airport and Northgate change over to it at South Bank (changeLeg below). CL1, CL2: by the platform at Cleveland. short: some trains end or start on the way
  CL1_UP: { headway: 1800, offset: 1e12, label: 'Cleveland', dests: [['T4 Cleveland', '8', ['NGR', 'IMU']]], turns: 'CL1_DN', grp: 'CL', short: true },
  CL2_UP: { headway: 1800, offset: 1e12, label: 'Cleveland', dests: [['T4 Cleveland', '8', ['NGR', 'IMU']]], turns: 'CL2_DN', grp: 'CL', short: true },
  CL1_DN: { headway: 1800, offset: 1e12, label: 'Cleveland', dests: [['T4 Shorncliffe', 'A', ['NGR', 'IMU']]], grp: 'CL', short: true },
  CL2_DN: { headway: 1800, offset: 1e12, label: 'Cleveland', dests: [['T4 Shorncliffe', 'A', ['NGR', 'IMU']]], grp: 'CL', short: true },
  // the line to Beenleigh (BL: by platform 1, BM: by the middle track from Salisbury to Kuraby; they turn back in the siding past Beenleigh) and to the Gold Coast (G1, G2: by the platform at Varsity Lakes), from Roma Street like the Cleveland trains
  BL_UP: { headway: 1800, offset: 1e12, label: 'Beenleigh', dests: [['T6 Beenleigh', '7', ['NGR', 'IMU']]], turns: 'BL_DN', grp: 'BL', short: true },
  BM_UP: { headway: 1800, offset: 1e12, label: 'Beenleigh, middle track', dests: [['T6 Beenleigh', '7', ['NGR', 'IMU']]], turns: 'BM_DN', grp: 'BL', short: true },
  BL_DN: { headway: 1800, offset: 1e12, label: 'Beenleigh', dests: [['T6 Ferny Grove', 'E', ['NGR', 'IMU']]], grp: 'BL', short: true },
  BM_DN: { headway: 1800, offset: 1e12, label: 'Beenleigh, middle track', dests: [['T6 Ferny Grove', 'E', ['NGR', 'IMU']]], grp: 'BL', short: true },
  G1_UP: { headway: 1800, offset: 1e12, label: 'Gold Coast', dests: [['T5 Varsity Lakes', 'G', ['NGR']]], turns: 'G1_DN', grp: 'GC', short: true },
  G2_UP: { headway: 1800, offset: 1e12, label: 'Gold Coast', dests: [['T5 Varsity Lakes', 'G', ['NGR']]], turns: 'G2_DN', grp: 'GC', short: true },
  G1_DN: { headway: 1800, offset: 1e12, label: 'Gold Coast', dests: [['T5 Brisbane Airport', 'P', ['NGR']]], grp: 'GC', short: true },
  G2_DN: { headway: 1800, offset: 1e12, label: 'Gold Coast', dests: [['T5 Brisbane Airport', 'P', ['NGR']]], grp: 'GC', short: true },
  LOOP: { headway: 420, offset: 0, max: 2, label: 'Exhibition loop', dests: [['EX Exhibition', 'N', ['NGR', 'IMU']]] },
};
const DWELL = { WI: 26, WIL: 25, NM: 25, ALD: 26, EN: 30, GT: 25, MT: 30, OP: 25, GL: 26, KE: 25, FG: 240, VL: 240, RA: 30, MC: 25, NE: 30, HL: 30, HI: 25, CA: 30, PI: 25, OM: 25, BLS: 60, BLE: 30, HV: 25, EL: 25, BT: 25, LG: 30, KG: 25, WR: 25, TP: 25, KB: 25, FT: 25, RC: 25, AT: 30, SK: 25, BO: 25, CO: 25, SA: 25, RK: 25, MK: 25, YP: 25, YR: 25, FF: 25, BG: 34, DP: 26, BN: 26, CP: 28, NP: 25, MO: 26, CH: 28, MR: 25, HE: 24, LI: 24, WN: 24, WY: 25, WL: 28, ML: 28, LO: 25, TH: 25, BK: 28, WP: 25, OR: 25, CV: 240, TA: 26, ID: 34, MI: 28, AU: 26, TW: 32, RS: 45, C: 45, FV: 30, BH: 30, EX: 40, SBE: 35, SBK: 35, AL: 28, WO: 28, EJ: 35, CF: 25, HD: 25, AS: 25, DO: 150, TO: 28, NU: 28, IN: 35, DM: 240, NG: 30, NGS: 60, VI: 26, SU: 25, GE: 26, ZI: 28, CD: 28, BLH: 26, ST: 30, BR: 26, LA: 26, PE: 40, DK: 25, NR: 28, BP: 28, MF: 28, CB: 60, EB: 25, BB: 25, GH: 28, BW: 28, LB: 30, MLH: 25, ED: 25, PW: 28, WB: 25, NA: 120, YA: 25, EM: 25, CY: 28, PO: 25, CN: 25, TV: 25, GN: 240, KA: 28, MU: 28, MH: 28, ME: 28, RO: 28, KI: 240, BD: 25, BY: 28, ND: 25, BL: 28, NB: 25, DG: 25, SG: 35, SC: 240 };
const ASPECT = ['R', 'Y', 'YY', 'G'];

export async function initSim(APP) {
  const { scene, camera, controls, env, hooks, world } = APP, S = world.S, sim = APP.sim = { trains: [], t: 0, routes: {}, held: new Set(), DWELL, signals: S.signals, show: { sig: false, trn: true, stn: true, panel: false } };
  const qe = new THREE.Vector3(), mod = (a, n) => ((a % n) + n) % n;

  // ------------------------------------------------------------ routes
  for (const r of S.routes) {
    const N = r.pts.length, D = new Float64Array(N);
    for (let i = 1; i < N; i++) D[i] = D[i - 1] + Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][2] - r.pts[i - 1][2]);
    const L = D[N - 1], osm = []; r.nid.forEach((id, i) => { if (!id.includes('_')) osm.push(i); });
    const curve = new THREE.CatmullRomCurve3(osm.map(i => new THREE.Vector3(...r.pts[i])), false, 'centripetal'), oD = osm.map(i => D[i]);
    const R = sim.routes[r.id] = { ...r, N, D, L, curve, oD, svc: SERVICES[r.id], lastSpawn: -1e9, count: 0, seq: 0 };
    // true distance along the curve: without this a steady step in distance is uneven on the ground and cars of one train slide into each other
    const arcU = [], arcD = [], q0 = new THREE.Vector3(), q1 = new THREE.Vector3();
    for (let k = 0; k < osm.length - 1; k++) {
      const span = oD[k + 1] - oD[k], n = Math.max(2, Math.ceil(span / 0.8)), acc = [0]; curve.getPoint(k / (osm.length - 1), q0);
      for (let i = 1; i <= n; i++) { curve.getPoint((k + i / n) / (osm.length - 1), q1); acc.push(acc[i - 1] + Math.hypot(q1.x - q0.x, q1.z - q0.z)); q0.copy(q1); }
      for (let i = 0; i < n; i++) { arcU.push((k + i / n) / (osm.length - 1)); arcD.push(oD[k] + span * acc[i] / (acc[n] || 1)); }
    }
    arcU.push(1); arcD.push(oD[oD.length - 1]);
    R.idx = d => { let lo = 0, hi = N - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (D[m] <= d) lo = m; else hi = m; } return lo; };
    R.pos = (d, out) => {
      if (!r.loop && (d < 0 || d > L)) { const e = d < 0 ? 0 : L; curve.getPoint(e ? 1 : 0, out); R.pos(e ? L - 4 : 4, qe); const k = (e ? d - L : -d) / 4; return out.set(out.x + (out.x - qe.x) * k, out.y, out.z + (out.z - qe.z) * k); }      // past the edge of the map: straight on
      d = r.loop ? mod(d, L) : d;
      let lo = 0, hi = arcD.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (arcD[m] <= d) lo = m; else hi = m; }
      curve.getPoint(arcU[lo] + (arcU[hi] - arcU[lo]) * Math.min(1, (d - arcD[lo]) / Math.max(1e-6, arcD[hi] - arcD[lo])), out);
      const yi = Math.min(N - 2, R.idx(d)); out.y = r.pts[yi][1] + (r.pts[yi + 1][1] - r.pts[yi][1]) * Math.min(1, Math.max(0, (d - D[yi]) / Math.max(1e-6, D[yi + 1] - D[yi]))); return out;      // the height of the drawn track
    };
    R.range = (a, b) => {   // node ids touched between two distances
      const out = [], add = (x, y) => { const i0 = R.idx(x), i1 = Math.min(N - 1, R.idx(y) + 1); for (let i = i0; i <= i1; i++) out.push(r.nid[i]); };
      if (!r.loop) { if (b < 0 || a > L) return out; add(Math.max(0, a), Math.min(L, b)); return out; }
      const span = Math.min(b - a, L - 1), s = mod(a, L);
      if (s + span <= L) add(s, s + span); else { add(s, L); add(0, s + span - L); }
      return out;
    };
    R.sg = r.sigs.map(([k, s]) => ({ k, s, d: D[k] }));
    const nS = R.sg.length, nP = r.stops.length;
    R.sigD = j => r.loop ? R.sg[mod(j, nS)].d + Math.floor(j / nS) * L : (j < nS ? R.sg[j].d : Infinity);
    R.sigS = j => r.loop ? R.sg[mod(j, nS)].s : (j < nS ? R.sg[j].s : -1);
    R.stopD = i => r.loop ? r.stops[mod(i, nP)].d + Math.floor(i / nP) * L : (i < nP ? r.stops[i].d : Infinity);
    R.stop = i => r.loop ? r.stops[mod(i, nP)] : r.stops[i];
    // the crossings at both ends of Roma Street are the busiest place on the map: no lower than 40 km/h, so that each train is soon out of the way
    const busy = (x, z) => x > -1520 && x < -560 && z > 900 && z < 1420; if (!r.eased) { r.eased = true; r.ms = r.ms.map((v, i) => r.pts[i] && busy(r.pts[i][0], r.pts[i][2]) ? Math.max(40, v) : v); } for (const b of S.boards) if (b.v < 40 && busy(b.x, b.z)) b.v = 40;
    /* north of Nambour the map gives no speed for long stretches of the main line (they come as 40 km/h): 80 km/h there, as the timetable needs. The short loops keep their 40. */
    if (SERVICES[r.id]?.grp === 'NC' && !r.sped) { r.sped = true; for (let i = 0; i < r.ms.length;) { let j = i; while (j < r.ms.length && r.ms[j] === r.ms[i]) j++; if (r.ms[i] === 40 && D[Math.min(j, D.length - 1)] - D[i] > 1500) for (let k = i; k < j; k++) r.ms[k] = 80; i = j; } }
    R.msAt = d => r.ms[Math.min(r.ms.length - 1, R.idx(r.loop ? mod(d, L) : Math.min(Math.max(d, 0), L)))] / 3.6;
    R.sg.forEach((g, j) => { const sg = S.signals[g.s]; if (!sg.prim) { sg.prim = { R, j }; } });
  }
  // places where two lines come too close for two trains without sharing a point of track (crossings, converging tracks): locking one locks the other
  const foul = new Map();
  {
    const RR = Object.values(sim.routes), G = new Map(), v = new THREE.Vector3(), near = (R, d) => [r_n(R, d), R.nid[Math.min(R.N - 1, R.idx(d) + 1)]];
    function r_n(R, d) { return R.nid[R.idx(d)]; }
    const w = new THREE.Vector3(), dir = o => { o.R.pos(Math.min(o.R.L, o.d + 6), v); o.R.pos(Math.max(0, o.d - 6), w); return Math.atan2(v.z - w.z, v.x - w.x); }, sideBySide = (a, b) => Math.abs(Math.sin(dir(a) - dir(b))) < 0.03;
    // two tracks that stay next to each other for 90 m each way, never closer than 1.7 m, do not meet: trains may pass there
    const pa = new THREE.Vector3(), pb = new THREE.Vector3(), alongside = (a, b) => { const s = Math.cos(dir(a) - dir(b)) < 0 ? -1 : 1; let sg = 0; for (let k = -90; k <= 90; k += 10) { if (!a.R.loop && (a.d + k < 0 || a.d + k > a.R.L) || !b.R.loop && (b.d + s * k < 0 || b.d + s * k > b.R.L)) continue;      // past the edge of the map
        const t = dir({ R: a.R, d: a.d + k }); a.R.pos(a.d + k, pa); b.R.pos(b.d + s * k, pb); const l = Math.cos(t) * (pb.z - pa.z) - Math.sin(t) * (pb.x - pa.x); if (Math.abs(l) < 1.7 || sg && Math.sign(l) !== sg) return false; sg = Math.sign(l); } return true; };
    for (const R of RR) for (let d = 0; d < R.L; d += 2) { R.pos(d, v); const k = Math.floor(v.x / 4) + ',' + Math.floor(v.z / 4); let l = G.get(k); if (!l) G.set(k, l = []); l.push({ R, d, x: v.x, y: v.y, z: v.z }); }
    for (const l of [...G.values()]) for (const a of l) { const cx = Math.floor(a.x / 4), cz = Math.floor(a.z / 4);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const b of G.get((cx + i) + ',' + (cz + j)) || []) {
        if (b.R === a.R || Math.abs(a.y - b.y) > 3.6 || Math.hypot(a.x - b.x, a.z - b.z) > FOUL) continue;
        if (a.z > 2138 && Math.hypot(a.x - b.x, a.z - b.z) > 2.9 && sideBySide(a, b)) continue;      // the close tracks beside Grey Street
        const A = near(a.R, a.d), B = near(b.R, b.d); if (A.some(x => B.includes(x)) || alongside(a, b)) continue;
        for (const x of A) { let f = foul.get(x); if (!f) foul.set(x, f = new Set()); for (const y of B) f.add(y); }
      } }
  }
  const via = new Map(); for (const R of Object.values(sim.routes)) for (const id of R.nid) { let v = via.get(id); if (!v) via.set(id, v = new Set()); v.add(R.id); }
  // single track worked in both directions: from where a line and its return line first share a point, to where they part
  for (const R of Object.values(sim.routes)) { if (!sim.routes[R.svc?.turns]) continue; R.back = sim.routes[R.svc.turns]; R.back.isBack = true; R.singles = []; if (R.svc.grp) continue; for (const B of [R.back, sim.routes[R.svc.meets]]) { if (!B) continue; const a = new Map(B.nid.map((n, k) => [n, k])); B.singles ||= []; for (let i = 0; i < R.N; i++) { if (!a.has(R.nid[i])) continue; let j = i; while (j + 1 < R.N && a.has(R.nid[j + 1])) j++; const p = a.get(R.nid[i]), q = a.get(R.nid[j]); if (R.D[j] - R.D[i] > 100) { const key = B.id + Math.min(p, q) + '-' + Math.max(p, q); R.singles.push({ key, a: R.D[i], b: j === R.N - 1 ? R.L : R.D[j] }); if (!B.singles.some(s => s.key === key)) B.singles.push({ key, a: Math.min(B.D[p], B.D[q]), b: Math.max(B.D[p], B.D[q]) }); } i = j; } } }
  // the Cleveland line: single track from Lota, with places to pass. Every piece that is used both ways and by the same lines is one token
  /* NC: the line north of Caboolture, single from Beerburrum with a loop at most stations. It is worked out apart from the others, and only north of Petrie, so that tracks its trains share with other lines in the city never count */
  for (const G of [Object.values(sim.routes).filter(R => R.svc?.grp && R.svc.grp !== 'NC'), Object.values(sim.routes).filter(R => R.svc?.grp === 'NC')]) { const up = new Set(), dn = new Set(), nc = G[0]?.svc.grp === 'NC'; for (const R of G) R.nid.forEach((n, i) => { if (!nc || R.pts[i][2] < -21500) (R.dir === 'Up' ? up : dn).add(n); });
    for (const R of G) { R.singles = []; const key = n => up.has(n) && dn.has(n) ? [...via.get(n)].sort().join() : ''; for (let i = 0; i < R.N; i++) { const k = key(R.nid[i]); if (!k) continue; let j = i; while (j + 1 < R.N && key(R.nid[j + 1]) === k) j++; if (R.D[j] - R.D[i] > 100) R.singles.push({ key: [R.nid[i], R.nid[j]].sort().join('-'), a: R.D[i], b: j === R.N - 1 ? R.L : R.D[j], flow: R.svc.grp === 'BL' && R.D[j] - R.D[i] > 2500 })      /* flow: the long middle track from Salisbury to Kuraby, used both ways and with signals on the way: trains in the same direction follow each other */; i = j; } } }
  const alone = (R, a, b) => (R.singles || []).filter(s => b > s.a && a < s.b);      // the pieces of single track between two places
  const junction = (R, j) => {      // does the block after signal j meet another line?
    const n = R.sg.length, k = R.loop ? mod(j, n) : j, c = R.jn ||= []; if (c[k] !== undefined) return c[k];
    const a = R.sigD(j), b = R.sigD(j + 1), ids = R.range(a - 1, b === Infinity ? R.L : b - 1), key = id => [...via.get(id)].sort().join(), k0 = key(ids[0]);
    return c[k] = ids.some(id => foul.has(id) || key(id) !== k0);
  };
  /* north of Caboolture: a train that comes off the single track into a loop is not held by the train that stands still on the other track of that loop, near the points (each would wait for the other for ever) */
  const takenIn = (id, T) => { let o = own.get(id); if (o && o !== T) return true; const f = foul.get(id); if (f) for (const y of f) { o = own.get(y); if (o && o !== T && !(o.R.svc?.grp === 'NC' && o.v < 0.1 && o.R.dir !== T.R.dir)) return true; } return false; };
  const taken = (id, T) => { let o = own.get(id); if (o && o !== T) return true; const f = foul.get(id); if (f) for (const y of f) { o = own.get(y); if (o && o !== T) return true; } return false; };
  const own = new Map();   // node id -> train holding it (occupied or locked in its route)
  const level = new Int8Array(S.signals.length);

  // ------------------------------------------------------------ lineside equipment
  const beside = besideTrack(S); let lampMesh;
  const LIT = [new THREE.Color(9, 5.2, 0.25), new THREE.Color(0.3, 8, 2.2), new THREE.Color(9, 5.2, 0.25), new THREE.Color(10, 0.35, 0.25)], OFF = new THREE.Color(0.025, 0.025, 0.025);
  buildSignals(); buildBoards();
  function left(o, dist) { return [o.x + o.hz * dist, o.z - o.hx * dist]; }
  function buildSignals() {
    const n = S.signals.length, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), One = new THREE.Vector3(1, 1, 1);
    const post = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 8), new THREE.MeshStandardMaterial({ color: 0x9a9da0, metalness: 0.7, roughness: 0.5 }), n);
    const head = new THREE.InstancedMesh(new THREE.BoxGeometry(0.44, 1.56, 0.3), new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.7 }), n);
    const plate = new THREE.InstancedMesh(new THREE.BoxGeometry(0.46, 0.2, 0.04), new THREE.MeshStandardMaterial({ color: 0xf2f2f0, roughness: 0.6 }), n);
    const aws = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.09, 0.7), new THREE.MeshStandardMaterial({ color: 0xe8c400, roughness: 0.6 }), n);
    lampMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.105, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), n * 4);
    S.signals.forEach((sg, i) => {
      const off = beside(sg, sg.tun ? 1.8 : 2.15, 0.22, true), hgt = sg.tun ? 3.0 : 4.3, [x, z] = left(sg, off), ang = Math.atan2(-sg.hx, -sg.hz);
      Q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, ang);
      const ph = sg.tun ? 0.01 : hgt + 0.2; M.compose(P.set(x, sg.y - 0.5 + ph / 2, z), Q, new THREE.Vector3(1, ph, 1)); post.setMatrixAt(i, M);
      const thin = beside(sg, sg.tun ? 1.8 : 2.15, 0.22) === null ? new THREE.Vector3(0.55, 1, 1) : One;      // between two close tracks
      M.compose(P.set(x, sg.y + hgt, z), Q, thin); head.setMatrixAt(i, M);
      M.compose(P.set(x - sg.hx * 0.14, sg.y + hgt - 1.0, z - sg.hz * 0.14), Q, thin); plate.setMatrixAt(i, M);
      M.compose(P.set(sg.ax, sg.ay - 0.1, sg.az), new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, Math.atan2(sg.hx, sg.hz)), One); aws.setMatrixAt(i, M);
      sg.lx = x; sg.lz = z; sg.ly = sg.y + hgt;
      [0.54, 0.18, -0.18, -0.54].forEach((dy, k) => { M.compose(P.set(x - sg.hx * 0.17, sg.y + hgt + dy, z - sg.hz * 0.17), Q, One); lampMesh.setMatrixAt(i * 4 + k, M); lampMesh.setColorAt(i * 4 + k, new THREE.Color(0.02, 0.02, 0.02)); });
    });
    post.castShadow = head.castShadow = true; scene.add(post, head, plate, aws, lampMesh);
  }
  function paintLamps() {
    for (let i = 0; i < S.signals.length; i++) {
      const a = level[i], on = [a === 2, a === 3, a === 1 || a === 2, a === 0];
      for (let k = 0; k < 4; k++) lampMesh.setColorAt(i * 4 + k, on[k] ? LIT[k] : OFF);
    }
    lampMesh.instanceColor.needsUpdate = true;
  }
  function buildBoards() {
    const tex = {}, disc = new THREE.CircleGeometry(0.4, 24), postG = new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6), pm = new THREE.MeshStandardMaterial({ color: 0x8d9093, metalness: .6, roughness: .5 });
    const mk = (text, round) => {
      const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
      g.fillStyle = round ? '#f6cf00' : '#ffffff'; if (round) { g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); g.lineWidth = 5; g.strokeStyle = '#111'; g.stroke(); } else { g.fillRect(0, 0, 128, 128); g.lineWidth = 8; g.strokeStyle = '#111'; g.strokeRect(4, 4, 120, 120); }
      g.fillStyle = '#111'; g.font = 'bold 66px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 64, 68);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 });
    };
    const place = (b, text, round, off0, hgt) => {
      const off = beside(b, off0, round ? 0.4 : 0.26); if (off === null) return;        // no room between the tracks here
      const key = text + round, m = tex[key] || (tex[key] = mk(text, round)), [x, z] = left(b, off), ry = Math.atan2(-b.hx, -b.hz), y = b.y - 0.2;
      (faces[key] ||= { m, round, at: [] }).at.push([x, y + hgt, z, ry, 1]);
      if (!b.tun) posts.push([x - 0.03 * Math.sin(ry), y + hgt / 2 - 0.3, z - 0.03 * Math.cos(ry), ry, hgt / 2.4]);
    };
    const faces = {}, posts = [], sq = new THREE.PlaneGeometry(0.5, 0.5), M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), UPY = new THREE.Vector3(0, 1, 0), P4 = new THREE.Vector3(), S4 = new THREE.Vector3();
    const many = (geo, mat, at) => { if (!at.length) return; const im = new THREE.InstancedMesh(geo, mat, at.length); at.forEach(([x, y, z, ry, sy], i) => im.setMatrixAt(i, M4.compose(P4.set(x, y, z), Q4.setFromAxisAngle(UPY, ry), S4.set(1, sy, 1)))); im.name = 'rail-boards'; im.matrixAutoUpdate = false; im.frustumCulled = false; scene.add(im); };
    for (const b of S.boards) place(b, String(b.v), true, b.tun ? 1.85 : 2.5, b.tun ? 2.3 : 2.6);
    for (const b of S.stopmarks) place(b, b.t, false, 2.0, 2.9);
    for (const k in faces) many(faces[k].round ? disc : sq, faces[k].m, faces[k].at); many(postG, pm, posts);
  }

  // ------------------------------------------------------------ trains
  const rnd = rng(20261212), pick = a => a[(rnd() * a.length) | 0];
  let serial = 0;
  // how a train to this place is signed, numbered and made up
  const LETTER = { Shorncliffe: 'A', Northgate: 'C', 'Brisbane Airport': 'P', Cleveland: '8', 'Varsity Lakes': 'G', Beenleigh: '7', Caboolture: '1', 'Kippa-Ring': 'Y', Nambour: 'L', 'Gympie North': 'M', Ipswich: '5', 'Springfield Central': 'K', Rosewood: '6', 'Ferny Grove': 'E', Doomben: 'B' };
  const destOf = name => [name, LETTER[name.slice(3)] || '9', name[1] === '2' || name[1] === '5' ? ['NGR'] : name[1] === '3' || name[1] === '6' ? ['IMU'] : ['NGR', 'IMU']];
  // which stops a timetabled train calls at, and when it leaves them (in simulation seconds)
  function book(T, trip) { T.trip = trip; T.sch = T.R.stops.map(s => trip.stops[s.st] == null ? null : trip.stops[s.st] - sim.off); hop(T); }
  const hop = T => { if (T.sch) while (T.si < T.R.stops.length && T.sch[T.si] == null && !(T.R.back && T.si === T.R.stops.length - 1)) T.si++; };
  // a train to or from Cleveland goes over to its other route at South Bank: the tracks there are the same, only the numbers along them change
  const SWAP = 'SBK', legAt = (T, R) => T.trip.legs.indexOf(R.id);
  function changeLeg(T) {
    const A = T.R, B = sim.routes[T.trip.legs[legAt(T, A) + 1]]; if (!B || legAt(T, A) < 0) return; const ia = A.stops.findIndex(s => s.st === SWAP), ib = B.stops.findIndex(s => s.st === SWAP); if (T.d < A.stopD(ia) - 1) return;
    const off = B.stopD(ib) - A.stopD(ia), ds = ib - ia, had = []; for (let j = T.sj; j < T.A; j++) had.push(A.sigS(j));
    A.count--; B.count++; B.seq++; T.R = B; T.d += off; T.si += ds; T.sch = B.stops.map(s => T.trip.stops[s.st] == null ? null : T.trip.stops[s.st] - sim.off); if (T.state === 'run') hop(T);
    T.sj = 0; while (B.sigD(T.sj) < T.d) T.sj++; T.A = T.sj; while (had.length && had[T.A - T.sj] === B.sigS(T.A) && B.sigS(T.A) >= 0) T.A++; T.tok = null; sim.onSwap?.(T, ds, off);
  }
  // the stops a train still makes after it has changed over
  sim.later = (trip, id) => { const l = trip?.legs, B = l && sim.routes[l[l.indexOf(id) + 1]]; return B && l.includes(id) ? B.stops.slice(B.stops.findIndex(s => s.st === SWAP) + 1).filter(s => trip.stops[s.st] != null) : []; };
  function spawn(R, d0 = 2, trip = null) {
    const svc = R.svc, dest = trip ? destOf(trip.dest) : svc.dests[R.seq % svc.dests.length], kind = pick(dest[2]);
    let model, c1, sets;
    if (kind === 'NGR') { sets = [701 + ((rnd() * 75) | 0)]; model = makeTrain('NGR', [{ set: sets[0] }]); c1 = 'D'; }
    else { const a = rnd() < 0.5 ? 1 + ((rnd() * 88) | 0) : 261 + ((rnd() * 36) | 0), b = rnd() < 0.5 ? 1 + ((rnd() * 88) | 0) : 261 + ((rnd() * 36) | 0); sets = [a, b]; model = makeTrain('IMU', [{ set: a }, { set: b }]); c1 = a < 200 ? 'T' : '1'; }
    const n2 = (R.seq * 2 + (R.dir === 'Down' ? 1 : 2)) % 100, run = c1 + dest[1] + String(n2).padStart(2, '0');
    R.seq++; R.count++;
    const T = { id: ++serial, R, d: d0, v: 0, A: 0, sj: 0, si: 0, state: 'run', dwell: 0, model, len: model.length, run, dest: dest[0], sets, kind, wait: 0 };
    while (R.sigD(T.sj) < T.d) T.sj++; T.A = T.sj; while (R.stopD(T.si) < T.d - 1) T.si++; if (trip) book(T, trip);
    T.v = Math.min(R.msAt(T.d), 11);
    T.formation = () => { const B = model.spec, n = B.cars.length; return model.cars.map((c, k) => ({ num: String(B.prefix[k % n]) + sets[Math.floor(k / n)], role: B.cars[k % n] })); };
    model.setDest(dest[0]); model.setLights(); scene.add(model.group); sim.trains.push(T); place(T); sim.onEvent?.('enter', T); return T;
  }
  // at the end of the line the driver walks to the other end and the same train goes back
  function turn(T) {
    const R = T.R.back, svc = R.svc, trip = sim.table ? T.next || null : null, dest = trip ? destOf(trip.dest) : svc.dests[R.seq % svc.dests.length], sets = T.sets.slice().reverse(), old = T.model; T.rev = !T.rev;
    const model = makeTrain(T.kind, sets.map(set => ({ set, rev: T.rev }))); T.R.count--; R.count++; R.seq++; Object.assign(T, { id: ++serial, R, d: R.stopD(0), v: 0, A: 0, sj: 0, si: 0, state: 'dwell', dwell: DWELL[R.stop(0).st], model, sets, dest: dest[0], run: T.run[0] + dest[1] + T.run.slice(2), wait: 0, sch: null, trip: null, next: null }); if (trip) { book(T, trip); T.dwell = 20; } while (R.sigD(T.sj) < T.d) T.sj++; T.A = T.sj;
    T.formation = () => { const B = model.spec, n = B.cars.length; return model.cars.map((c, k) => ({ num: String(B.prefix[T.rev ? n - 1 - k % n : k % n]) + sets[Math.floor(k / n)], role: B.cars[k % n] })); };
    model.setDest(dest[0]); model.setLights(); scene.remove(old.group); scene.add(model.group); T.doorSide = platformSide(T); model.setDoors(T.doorSide, T.door || 0); R.lastSpawn = sim.t; rebuildOwn(); sim.onEvent?.('turn', T);
  }
  const p1 = new THREE.Vector3(), p2 = new THREE.Vector3(), p3 = new THREE.Vector3(), dirv = new THREE.Vector3(), tailv = new THREE.Vector3(), lastv = new THREE.Vector3();
  const PLAT = S.platforms.map(pl => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of pl.p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); } return { p: pl.p, x0, x1, z0, z1 }; });
  const onPlatform = (x, z) => { for (const pl of PLAT) { if (x < pl.x0 || x > pl.x1 || z < pl.z0 || z > pl.z1) continue; let c = false; const p = pl.p; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; if (c) return true; } return false; };
  function platformSide(T) { place(T);        // which side of the stopped train has a platform: +1 / -1 in the cars' own frame, 0 = none
    let a = 0, b = 0;
    for (const car of T.model.cars) if (car.obj.visible) for (const sd of [-1, 1]) { p2.set(sd * 2.7, 0, 0).applyQuaternion(car.obj.quaternion).add(car.obj.position); if (onPlatform(p2.x, p2.z)) sd > 0 ? a++ : b++; }
    return a + b < 2 ? 0 : a >= b ? 1 : -1;
  }
  function place(T, lead = 0) {
    let off = 0; T.ds = T.d + (T.state === 'run' ? T.v * lead : 0);      // drawn position, smooth between simulation steps
    let tail = null;
    for (const car of T.model.cars) {
      const o = car.obj, put = c => { T.R.pos(c + 8.5, p1); T.R.pos(c - 8.5, p2); o.position.copy(p1).add(p2).multiplyScalar(0.5); o.lookAt(p1); dirv.copy(p1).sub(p2).normalize(); };
      let c = T.ds - off - car.len / 2; put(c);
      if (tail) { const bend = Math.abs(dirv.x * lastv.z - dirv.z * lastv.x), e = dirv.dot(p3.copy(tail).sub(o.position)) - car.len / 2 - TRAIN_GAP - Math.max(0, 2.9 * bend - TRAIN_GAP * 0.8); if (Math.abs(e) > 0.01) { const k = Math.max(-1, Math.min(1, e)); c += k; off -= k; put(c); } }      // same gap between cars on straight track and curves, wider only where the inside corners would touch
      off += car.len + TRAIN_GAP; lastv.copy(dirv); tail = tailv.copy(o.position).addScaledVector(dirv, -car.len / 2);
      o.visible = T.R.loop || (c - car.len / 2 > -1 && c + car.len / 2 < T.R.L + 1);      // a car appears once all of it is on the map
    }
  }
  function entryFree(R, upTo) { for (const id of R.range(0, upTo)) if (taken(id, null)) return false; return true; }
  function rebuildOwn() {
    own.clear();
    for (const T of sim.trains) { const lim = Math.min(T.R.sigD(T.A) - 1, T.d + 3000); for (const id of T.R.range(T.d - T.len - TAIL_MARGIN, Math.max(T.d + 4, lim))) if (!own.has(id)) own.set(id, T); }
  }
  // a followed train that leaves the map hands over to the newest train on the same line, else the next one anywhere
  function nextFollow(T) { const on = sim.trains.filter(t => t.R === T.R); return on.length ? on.reduce((a, b) => b.d < a.d ? b : a) : sim.trains.find(t => !t.R.loop && t.d < t.R.L * 0.5) || sim.trains[0] || null; }
  // ---- the timetable: each trip comes onto the map so that it reaches its first stop on time
  // where two lines come together, the train that is booked first at their next shared platform goes first
  const giveWay = (T, blk) => {
    const R = T.R; let ids = null;
    for (const q of sim.trains) {
      if (q.R === R || !q.sch || q.R.loop || q.R.dir !== R.dir || q.wait > 60) continue; let t = 0;
      for (let i = T.si; i < R.stops.length && !t; i++) if (T.sch[i] != null) { const j = q.R.stops.findIndex(s => s.st === R.stops[i].st && s.plat === R.stops[i].plat); if (j >= q.si && q.sch[j] != null && j >= 0) t = q.sch[j] < T.sch[i] - 20 ? 1 : 2; }
      if (t !== 1) continue; ids ||= new Set(blk); const a = q.R.idx(q.d), top = q.d + 650; for (let i = a + 1; i < q.R.N && q.R.D[i] < top; i++) if (ids.has(q.R.nid[i])) return q.state !== 'dwell' || q.dwell < 45;
    }
    return false;
  };
  const stay = T => { const d = DWELL[T.R.stop(T.si).st] || 30, late = T.sch?.[T.si] != null ? sim.t + d - T.sch[T.si] : 0; return late > 20 ? Math.max(20, d - late * 0.3) : d; };      // a late train stops for less time
  const PAD = 25, HOLD = 240, spawnAt = (R, trip) => { const i = R.stops.findIndex(s => trip.stops[s.st] != null); if (i < 0) return null; const here = /^(SUB|DB|AIR|SH)_DN$/.test(R.id) && R.stops[i].st === 'RS', t = trip.stops[R.stops[i].st] - sim.off; return { trip, i, here, t: here ? t - 100 : t - (DWELL[R.stops[i].st] || 30) - PAD - R.runTo(R.stopD(i)) }; };      // here: starts from the platform at Roma Street
  function queueUp() { const all = sim.table(); sim.queue = {}; for (const R of Object.values(sim.routes)) if (R.svc && !R.loop) { sim.queue[R.id] = []; if (R.svc.short) sim.queue[R.id + '+'] = []; }
    for (const id in all) for (const q of all[id]) if (q.t > sim.t + sim.off - 7200 && q.t < sim.t + sim.off + 90000) for (const l of q.legs) { const R = sim.routes[l], s = R && spawnAt(R, q); if (!s || s.t < sim.t - 1) continue;      // already past its first route: it starts on the second
      const short = R.svc.short && s.i > 0 && (R.dir === 'Down' || q.legs.length === 1); if (short) { s.here = true; s.t = s.trip.stops[R.stops[s.i].st] - sim.off - 60; } sim.queue[R.id + (short ? '+' : '')].push(s); break; }
    for (const k in sim.queue) sim.queue[k].sort((a, b) => a.t - b.t); }
  function bringIn() {
    for (const id in sim.queue) { const R = sim.routes[id.replace('+', '')], Q = sim.queue[id]; if (R.isBack && !id.endsWith('+')) { startBack(R, Q); continue; }
      while (Q.length && sim.t - Q[0].t > 900) Q.shift();      // could not get in for a quarter of an hour: cancelled
      const q = Q[0]; if (!q || q.t > sim.t) continue; const d = q.here ? R.stopD(q.i) : 2;
      if (q.here ? [...R.range(d - 170, d + 40)].some(id => taken(id, null)) : !entryFree(R, R.sigD(1) + 60)) continue; Q.shift();
      const T = spawn(R, d, q.trip); if (q.here) { T.si = q.i; T.v = 0; T.state = 'dwell'; T.dwell = 60; T.doorSide = platformSide(T); } R.lastSpawn = sim.t; rebuildOwn(); }
  }
  // a train that starts at the end of the line when none has come in that could take the trip
  function startBack(R, Q) {
    const q = Q[0], dep = q && q.trip.stops[R.stops[0].st] - sim.off; if (!q || !(dep - sim.t < 20)) return; if (sim.t - dep > 900) { Q.shift(); return; }
    if (sim.trains.some(T => T.R.back === R && (T.si >= T.R.stops.length - 1 || T.d > T.R.L - 3500))) return; const d = R.stopD(0); if ([...R.range(0, d + 40)].some(id => taken(id, null))) return; if (alone(R, d - 150, d).some(z => sim.trains.some(T => T.tok?.has(z.key)))) return;      // a train is coming on the single track: it can take the trip
    Q.shift();
    const T = spawn(R, d, q.trip); T.v = 0; T.si = 0; T.state = 'dwell'; T.dwell = 20; T.doorSide = platformSide(T); for (const s of alone(R, d - T.len, d)) (T.tok ||= new Set()).add(s.key); R.lastSpawn = sim.t; rebuildOwn();
  }
  // the trip a train takes back from the end of the line
  const takeBack = T => { const Q = sim.queue[T.R.back.id] || [], want = sim.t - 890; while (Q.length && Q[0].trip.stops[T.R.back.stops[0].st] - sim.off < want) Q.shift(); if (!(Q.length && Q[0].trip.stops[T.R.back.stops[0].st] - sim.off - sim.t < (T.R.id === 'SUB_DN' ? 420 : 1080))) T.store = true;      // not needed again soon: it goes out of service instead of standing in the way of the next one
    T.next = T.store ? { stops: {} } : Q.length ? Q.shift().trip : { dest: 'T3 Roma Street', stops: Object.fromEntries(T.R.back.stops.map(s => [s.st, 1e7])) }; };
  const heldTo = T => { const R = T.R; if (!T.sch) return 0; if (R.back && T.si === R.stops.length - 1) { if (!T.next) takeBack(T);
    // a very late train that the next one is already waiting behind goes out of service, so that the line gets back to its booked times
    if (!T.store && T.next.stops[R.back.stops[0].st] < 1e7 && T.next.stops[R.back.stops[0].st] - sim.off - sim.t > 120 && R.singles.length && sim.trains.some(q => q !== T && q.R === R && q.wait > 30 && R.singles.at(-1).a - q.d < 900 && q.d < T.d)) { (sim.queue[R.back.id] ||= []).unshift({ trip: T.next }); T.store = true; T.next = { stops: {} }; }
    if (T.store) return APP.follow === T || T.model.cars[0].obj.position.distanceTo(APP.camera.position) < 300 && sim.t - (T.storeT ||= sim.t) < 600 ? 5 : 0; return Math.min(3600, T.next.stops[R.back.stops[0].st] - sim.off - sim.t); } const t = T.sch[T.si]; return t == null ? 0 : Math.min(HOLD, t - sim.t); };
  function step(dt) {
    sim.t += dt; if (sim.table) bringIn();
    // timetable
    for (const R of Object.values(sim.routes)) {
      const svc = R.svc; if (!svc || sim.table && !R.loop) continue;
      if (sim.t - R.lastSpawn < svc.headway || sim.t < svc.offset || !sim.table && sim.trains.length >= MAX_TRAINS) continue;
      if (svc.max && sim.trains.filter(t => t.R === R).length >= (sim.table ? 1 : svc.max)) continue;
      if (R.loop) { const d0 = R.stopD(0); if ([...R.range(d0 - 200, d0 + 60)].some(id => taken(id, null))) continue; spawn(R, d0); R.lastSpawn = sim.t; rebuildOwn(); }
      else if (svc.first && !R.seq) { const i = R.stops.findIndex(q => q.st === svc.first[0]); spawn(R, R.stopD(i)); R.lastSpawn = sim.t - svc.first[1]; rebuildOwn(); }      // the first one is already on its way
      else if (entryFree(R, R.sigD(1) + 60)) { spawn(R); R.lastSpawn = sim.t; rebuildOwn(); }
    }
    rebuildOwn();
    // fairness: a train held for more than 75 s books the next blocks, so later trains cannot keep taking the junction ahead of it.
    // Trains already on those blocks may carry on, and the booking lapses now and then in case it is in somebody's way.
    const HELD = 110, booked = new Map(), order = sim.trains.slice().sort((a, b) => (b.wait || 0) - (a.wait || 0));
    for (const T of order) {
      if (!(T.wait > HELD) || T.state !== 'run' || (T.wait - HELD) % 900 > 885 || sim.held.has(T.R.sigS(T.A))) continue;
      const R = T.R, a = R.sigD(T.A); if (a === Infinity || a - T.d > 60) continue; let b = R.sigD(T.A + 1); if (b !== Infinity && junction(R, T.A)) b = R.sigD(T.A + 2);
      const ids = R.range(a - 1, b === Infinity ? R.L + 50 : b - 1), free = new Set([T]); for (const id of ids) for (const q of sim.blockers(id, T)) free.add(q);
      if ([...free].some(q => q !== T && (T.wait > 180 ? q.state === 'dwell' && q.dwell > 60 || q.wait > T.wait : q.state === 'dwell' && q.dwell > 15 || q.wait > 20))) continue;      // its way is shut by a train that is standing: others may use the junction meanwhile
      const not = id => booked.has(id) && !booked.get(id).has(T); if (ids.some(id => not(id) || [...foul.get(id) || []].some(not))) continue;      // one booking at a time for each junction
      for (const id of ids) booked.set(id, free);
    }
    sim.booked = booked; const isBooked = (id, T) => { if (!booked.size || T.tok?.size) return false;      // a train on single track must always be let out
      const f = booked.get(id); if (f && !f.has(T)) return true; for (const y of foul.get(id) || []) { const g = booked.get(y); if (g && !g.has(T)) return true; } return false; };
    const waiting = order.filter(q => q.wait > 15 && q.state === 'run' && q.R.sigD(q.A) - q.d < 60 && junction(q.R, q.A)).map(q => { const R = q.R, a = R.sigD(q.A), b = R.sigD(q.A + 1), s = new Set(); for (const id of R.range(a - 1, b === Infinity ? R.L + 50 : b - 1)) { s.add(id); for (const y of foul.get(id) || []) s.add(y); } return [q, s]; });
    const wantedBy = (T, R, a, b) => waiting.length && waiting.some(([q, s]) => q !== T && q.R.dir + q.R.id !== R.dir + R.id && R.range(a - 1, b === Infinity ? R.L + 50 : b - 1).some(id => s.has(id)));
    // route setting: extend each train's movement authority signal by signal
    for (const T of order) {
      const R = T.R;
      while (R.sigD(T.sj) < T.d) T.sj++;
      if (T.A < T.sj) T.A = T.sj;
      for (let guard = 0; guard < 4 && T.A < T.sj + 4; guard++) {
        if (sim.held.has(R.sigS(T.A))) break;            // held at red from the signal panel
        const sd = R.sigD(T.A); if (sd === Infinity || sd - T.d > LOOKAHEAD) break;
        const off = T.state === 'dwell' && T.dwell < 12 && R.stopD(T.si) < sd; let ns = T.si; if (off) { ns++; if (T.sch) while (ns < R.stops.length && T.sch[ns] == null) ns++; }      // about to leave: the next stop counts, so the signal past that one stays at stop
        const st = R.stopD(ns);
        if (sd - T.d > 60 + T.v * T.v / 1.1 && T.state === 'run' && junction(R, T.A)) { const need = wantedBy(T, R, sd, R.sigD(T.A + 1)); if (need) break; }      // another train stands waiting for this crossing: do not claim it from far away
        if (st < sd && T.state === 'dwell' && junction(R, T.A) && wantedBy(T, R, sd, R.sigD(T.A + 1))) break;      // plain block signalling: a signal clears as soon as the block ahead is free, station or not. Only a train standing at a platform does not claim a junction another train is waiting for
        const nxt = R.sigD(T.A + 1), blk = R.range(sd - 1, nxt === Infinity ? R.L + 50 : nxt - 1);
        if (R.back && T.si === R.stops.length - 1 && R.stopD(T.si) < sd) break;      // the end of the line: the train goes back from here
        const far = nxt !== Infinity && st > nxt && junction(R, T.A) ? R.sigD(T.A + 2) : nxt, one = alone(R, sd, far === Infinity ? R.L : far); if (one.some(s => { if (T.tok?.has(s.key)) return false; const on = R.singles.find(q => q.a > s.b && (R.svc.grp !== 'BL' && R.svc.grp !== 'GC' || q.a - s.b < 1500)); /* on the Beenleigh and Gold Coast line only a short stretch counts as a passing place */ return sim.trains.some(q => q !== T && (q.tok?.has(s.key) && !(s.flow && q.R.dir === R.dir) || on && (q.R === R || R.svc.grp && q.R.svc.grp === R.svc.grp && q.R.dir === R.dir) && q.d > s.b && q.d - q.len < on.a + 400 || on && R.svc.grp && on.a - s.b < 80 && q.tok?.has(on.key) && !(on.flow && q.R.dir === R.dir))); })) break;      // also wait while the passing place beyond is still full
        const tk = T.tok?.size && R.svc.grp === 'NC' ? takenIn : taken; if (blk.some(id => tk(id, T) || isBooked(id, T)) || T.sch && T.wait < 45 && giveWay(T, blk)) break;
        for (const s of one) (T.tok ||= new Set()).add(s.key);      // has the single track to itself
        // a signal in front of a junction only clears if the train can also get off the junction on the far side, so queues never block each other for good
        if (nxt !== Infinity && st > nxt && junction(R, T.A)) {
          if (sim.held.has(R.sigS(T.A + 1))) break;
          const n2 = R.sigD(T.A + 2), b2 = R.range(nxt - 1, n2 === Infinity ? R.L + 50 : n2 - 1); if (b2.some(id => tk(id, T) || isBooked(id, T))) break;
          for (const id of b2) own.set(id, T); T.A++;
        }
        for (const id of blk) own.set(id, T); T.A++;
      }
    }
    // aspects
    for (let i = 0; i < S.signals.length; i++) {
      const sg = S.signals[i]; level[i] = 0;
      if (!sg.ctl && sg.prim) { const { R, j } = sg.prim, a = R.sigD(j), b = R.sigD(j + 1), blk = R.range(a - 1, b === Infinity ? R.L : b - 1); level[i] = blk.some(id => own.has(id)) ? 0 : 3; }
    }
    for (const T of sim.trains) for (let j = T.sj; j < T.A; j++) { const s = T.R.sigS(j); if (s >= 0) level[s] = T.R.sigD(T.A) === Infinity ? 3 : Math.min(3, T.A - j); }
    for (const i of sim.held) if (!sim.trains.some(T => { for (let j = T.sj; j < T.A; j++) if (T.R.sigS(j) === i) return true; return false; })) level[i] = 0;
    for (let pass = 0; pass < 3; pass++) for (let i = 0; i < S.signals.length; i++) {
      const sg = S.signals[i]; if (sg.ctl || !sg.prim || level[i] === 0) continue;
      const nx = sg.prim.R.sigS(sg.prim.j + 1); if (nx >= 0) level[i] = Math.min(level[i], level[nx] + 1);
    }
    // driving
    for (const T of sim.trains) {
      if (T.trip?.legs?.length > 1) changeLeg(T);
      const R = T.R, sp = T.model.spec, brk = 0.72;
      if (T.man && T.state === 'run') { sim.drive(T, dt, R.stopD(T.si) - T.d, R.sigD(T.A) - T.d, stay); if (T.tok?.size) for (const s of R.singles || []) if (T.tok.has(s.key) && T.d - T.len > s.b + 5) T.tok.delete(s.key); T.wait = T.v < 0.1 && T.state === 'run' ? T.wait + dt : 0; continue; }      // the player is driving (drive.js)
      if (T.state === 'dwell') { const m = T.man; if (!m) T.dwell -= dt; else if (m.open) { m.served = true; T.dwell = Math.max(6.5, T.dwell - dt); } else if (m.served) T.dwell = Math.min(T.dwell, 6) - dt; else T.dwell = Math.max(T.dwell, 6.5); if (T.sch) T.dwell = Math.max(T.dwell, heldTo(T)); if (T.dwell <= 0 && R.back && T.si === R.stops.length - 1) { if (T.store) T.gone = true; else turn(T); continue; }      // a train that is not needed again soon goes out of service in the siding
      if (T.dwell <= 0 && R.svc.short && (R.dir === 'Up' || T.trip?.legs?.length === 1) && T.sch && T.si < R.stops.length - 1 && !T.sch.slice(T.si + 1).some(v => v != null)) { if ((T.endT = (T.endT || 0) + 1) < 9 && (APP.follow === T || T.model.cars[0].obj.position.distanceTo(APP.camera.position) < 300)) T.dwell = 10; else T.gone = true; continue; }      // ends on the way (Cannon Hill, Manly): out of service there
      if (T.dwell <= 0) { T.state = 'run'; T.si++; hop(T); sim.onEvent?.('depart', T); } else continue; }
      let vmax = Math.min(R.msAt(T.d), sp.vmax);
      const lim = (dist, vt) => { vmax = Math.min(vmax, Math.sqrt(vt * vt + 2 * brk * Math.max(0, dist))); };
      for (let a = 40; a <= 420; a += 40) lim(a - 10, R.msAt(T.d + a));          // lower speed boards ahead
      const stopDist = R.stopD(T.si) - T.d, sigDist = R.sigD(T.A) - STOP_SHORT - T.d;
      if (stopDist < 2000) lim(stopDist - 0.2, 0); if (sigDist < 3000) lim(sigDist, 0);
      if (!R.loop && T.A >= R.sg.length) { /* clear to the edge of the map */ }
      if (vmax > 0 && vmax < 0.7 && Math.min(stopDist, sigDist) > 0.4) vmax = 0.7;       // creep up to the mark
      if (T.estop > 0) { T.v = Math.max(0, T.v - 1.4 * dt); T.d += T.v * dt; if (T.v === 0) T.estop -= dt; continue; }      // somebody pressed the emergency button: stop, stand for a while, go on
      if (T.v < vmax) T.v = Math.min(vmax, T.v + sp.acc * (1 - 0.55 * T.v / sp.vmax) * dt); else T.v = Math.max(vmax, T.v - sp.brk * dt);
      T.d += T.v * dt;
      if (stopDist <= 0.45 && T.v < 0.75) { T.v = 0; T.state = 'dwell'; T.dwell = stay(T); T.doorSide = platformSide(T); sim.onEvent?.('arrive', T); }
      if (T.tok?.size) for (const s of R.singles || []) if (T.tok.has(s.key) && T.d - T.len > s.b + 5) T.tok.delete(s.key);
      const w0 = T.wait; T.wait = T.v < 0.1 && T.state === 'run' ? T.wait + dt : 0; if (w0 < 12 && T.wait >= 12) sim.onEvent?.('wait', T);
      if (T.wait > 3 && stopDist > 0 && stopDist < 45 && sigDist < stopDist) { T.state = 'dwell'; T.dwell = stay(T); T.doorSide = platformSide(T); sim.onEvent?.('arrive', T); }   // held short of the mark by the starter
    }
    // leave the map
    for (let i = sim.trains.length - 1; i >= 0; i--) { const T = sim.trains[i]; if (T.gone || !T.R.loop && T.d - T.len > T.R.L + 5) { scene.remove(T.model.group); sim.trains.splice(i, 1); T.R.count--; sim.onEvent?.('leave', T); if (APP.follow === T) APP.follow = nextFollow(T); } }
  }
  sim.blockers = (id, T) => { const r = new Set(), o = own.get(id); if (o && o !== T) r.add(o); for (const y of foul.get(id) || []) { const q = own.get(y); if (q && q !== T) r.add(q); } return [...r]; };      // dev: who holds this piece of track
  sim.placeAll = () => { for (const T of sim.trains) place(T); };
  sim.platformSide = platformSide; sim.hop = hop; sim.onPlatform = onPlatform; sim.step = step; sim.level = level; sim.own = own; sim.foul = foul;
  const preRun = () => { for (let i = 0; i < 2000; i++) step(0.5); };     // 17 minutes, so the network is already busy
  // ---- keep to the clock: after a jump to another time or day everything is worked out again, with the trains where they should be
  for (const R of Object.values(sim.routes)) { const n = Math.ceil(R.L / 25), c = new Float64Array(n + 1); for (let i = 1; i <= n; i++) c[i] = c[i - 1] + 25 / (Math.max(4, R.msAt(i * 25 - 12)) * 0.88); R.runTo = d => c[Math.min(n, Math.max(0, Math.round(d / 25)))] + 14; }
  const AHEAD = 2700, clockSec = () => env.minutes * 60; sim.off = 0;
  function* syncing() {
    const f = APP.follow, fr = f && sim.trains.includes(f) ? f.R : null, ft = f?.trip?.id; APP.follow = null;
    for (const T of sim.trains) { scene.remove(T.model.group); sim.onEvent?.('leave', T, true); } sim.trains.length = 0; for (const R of Object.values(sim.routes)) { R.lastSpawn = -1e9; R.count = R.seq = 0; } own.clear();
    sim.off = clockSec() - AHEAD - sim.t; sim.day = env.day ?? 3; queueUp(); sim.quiet = true; const all = AHEAD + 300; for (let t = 0; t < AHEAD - 300; t++) { step(1); yield t / all; } for (let t = 0; t < 300; t += 0.5) { step(0.5); yield (AHEAD - 300 + t * 2) / all; } sim.quiet = false; for (const T of sim.trains) place(T);
    if (f) APP.follow = sim.trains.find(T => ft && T.trip?.id === ft) || sim.trains.filter(T => T.R === fr)[0] || sim.trains[0] || null; sim.onSync?.();
  };
  sim.sync = () => { for (const _ of syncing()) void _; };
  // the same behind the loading screen. Only one at a time: a second wish made meanwhile is done straight after it
  let now_ = null, again = false; sim.syncSoon = () => { if (now_) { again = true; return now_; } return now_ = (async () => { try { do { again = false; const m = Math.floor(env.minutes), t = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); await busy.run(APP, 'Loading area', syncing()); } while (again); } finally { now_ = null; } })(); };
  const drift = () => { const d = mod(clockSec() - (sim.t + sim.off), 86400); return d > 43200 ? d - 86400 : d; }; let wait = 0, free = false, was = 0;
  const keepTime = (dtSim, dtReal) => {      // returns extra seconds to run, so the trains never fall behind the clock
    if (!sim.table) return 0; if (env.rate > 60) { free = true; return 0; }
    const d = drift(), off = Math.abs(d) > 45 || free || sim.day !== (env.day ?? 3) && clockSec() > 60 && clockSec() < 86340; if (!off) { wait = 0; return d > 0.5 ? Math.min(d * 0.05, 0.2) : 0; }
    if (sim.day !== (env.day ?? 3) && Math.abs(d) < 45 && (sim.t + sim.off) >= 86400) { sim.off -= 86400; sim.day = env.day ?? 3; queueUp(); return 0; }      // past midnight
    wait = Math.abs(d - was) > 20 ? 0 : wait + dtReal; was = d; if (wait > 0.3) { wait = 0; free = false; sim.syncSoon(); } return 0;
  };
  if (APP.timetable) { sim.table = () => APP.timetable(env.day ?? 3); sim.sync(); } else preRun();
  sim.reset = () => {
    if (sim.table) { sim.held.clear(); return sim.syncSoon(); }
    APP.follow = null; for (const T of sim.trains) { scene.remove(T.model.group); sim.onEvent?.('leave', T); } sim.trains.length = 0; sim.held.clear(); sim.t = 0;
    for (const R of Object.values(sim.routes)) { R.lastSpawn = -1e9; R.count = R.seq = 0; } rebuildOwn(); preRun();
  };

  APP.lookT = (t, along = 26, side = 13, up = 6) => {   // dev helper: frame a train
    const c = t.model.cars[0].obj, p = c.position, f = new THREE.Vector3(0, 0, 1).applyQuaternion(c.quaternion); APP.follow = null;
    controls.target.set(p.x - f.x * 8, p.y + 2, p.z - f.z * 8); camera.position.set(p.x + f.x * along + f.z * side, p.y + up, p.z + f.z * along - f.x * side);
    return `${t.run} ${t.R.id} d${Math.round(t.d)}`;
  };
  APP.openTrains = () => sim.trains.filter(t => t.model.cars[0].obj.visible && !t.R.tun[t.R.idx(t.R.loop ? mod(t.d, t.R.L) : Math.min(t.d, t.R.L))]);
  // ------------------------------------------------------------ labels
  const layer = document.getElementById('labels'), pool = []; let used = 0;
  const v3 = new THREE.Vector3();
  function label(cls, text, x, y, z, onclick) {
    v3.set(x, y, z).project(camera); if (v3.z > 1 || v3.z < -1 || Math.abs(v3.x) > 1.05 || Math.abs(v3.y) > 1.05) return;
    let el = pool[used]; if (!el) { el = document.createElement('div'); layer.appendChild(el); pool.push(el); }
    used++; el.className = 'lbl ' + cls; if (el.textContent !== text) el.textContent = text; el.style.display = '';
    el.style.left = ((v3.x + 1) / 2 * innerWidth) + 'px'; el.style.top = ((1 - v3.y) / 2 * innerHeight) + 'px';
    el.style.pointerEvents = onclick ? 'auto' : 'none'; el.style.cursor = onclick ? 'pointer' : ''; el.onclick = onclick || null;
  }
  const stations = [['Varsity Lakes', 'VL1'], ['Robina', 'RA1'], ['Merrimac', 'MC1'], ['Nerang', 'NE1'], ['Helensvale', 'HL1'], ['Hope Island', 'HI1'], ['Coomera', 'CA1'], ['Pimpama', 'PI1'], ['Ormeau', 'OM1'], ['Beenleigh', 'BLE1'], ['Holmview', 'HV1'], ['Edens Landing', 'EL1'], ['Bethania', 'BT1'], ['Loganlea', 'LG1'], ['Kingston', 'KG1'], ['Woodridge', 'WR1'], ['Trinder Park', 'TP1'], ['Kuraby', 'KB1'], ['Fruitgrove', 'FT1'], ['Runcorn', 'RC1'], ['Altandi', 'AT1'], ['Sunnybank', 'SK1'], ['Banoon', 'BO1'], ['Coopers Plains', 'CO1'], ['Salisbury', 'SA1'], ['Rocklea', 'RK1'], ['Yeerongpilly', 'YP2'], ['Yeronga', 'YR1'], ['Fairfield', 'FF1'], ['Cleveland', 'CV2'], ['Ormiston', 'OR1'], ['Wellington Point', 'WP1'], ['Birkdale', 'BK1'], ['Thorneside', 'TH1'], ['Lota', 'LO1'], ['Manly', 'ML1'], ['Wynnum Central', 'WL1'], ['Wynnum', 'WY1'], ['Wynnum North', 'WN1'], ['Lindum', 'LI1'], ['Hemmant', 'HE1'], ['Murarrie', 'MR1'], ['Cannon Hill', 'CH1'], ['Morningside', 'MO1'], ['Norman Park', 'NP1'], ['Coorparoo', 'CP1'], ['Buranda', 'BN1'], ['Dutton Park', 'DP2'], ['Boggo Road', 'BG7'], ['Ipswich', 'IP3'], ['East Ipswich', 'EI2'], ['Booval', 'BV2'], ['Bundamba', 'BU2'], ['Ebbw Vale', 'EV2'], ['Dinmore', 'DI2'], ['Riverview', 'RV2'], ['Redbank', 'RB2'], ['Goodna', 'GO2'], ['Gailes', 'GA2'], ['Wacol', 'WC2'], ['Richlands', 'RL2'], ['Darra', 'DA4'], ['Oxley', 'OX3'], ['Corinda', 'CQ4'], ['Sherwood', 'SW2'], ['Graceville', 'GV2'], ['Chelmer', 'CM2'], ['Indooroopilly', 'ID2'], ['Taringa', 'TA2'], ['Toowong', 'TW2'], ['Auchenflower', 'AU2'], ['Milton', 'MI2'], ['Roma Street', 'RS9'], ['Central', 'C3'], ['Fortitude Valley', 'FV2'], ['Bowen Hills', 'BH2'], ['Exhibition', 'EX1'], ['Windsor', 'WI2'], ['Wilston', 'WIL2'], ['Newmarket', 'NM2'], ['Alderley', 'ALD2'], ['Enoggera', 'EN2'], ['Gaythorne', 'GT2'], ['Mitchelton', 'MT2'], ['Oxford Park', 'OP2'], ['Grovely', 'GL2'], ['Keperra', 'KE2'], ['Ferny Grove', 'FG2'], ['South Brisbane', 'SBE2'], ['South Bank', 'SBK2'], ['Albion', 'AL2'], ['Wooloowin', 'WO2'], ['Eagle Junction', 'EJ2'], ['Clayfield', 'CF1'], ['Hendra', 'HD1'], ['Ascot', 'AS1'], ['Doomben', 'DO1'], ['Toombul', 'TO2'], ['Nundah', 'NU2'], ['International Airport', 'IN2'], ['Domestic Airport', 'DM2'], ['Northgate', 'NG2'], ['Virginia', 'VI3'], ['Sunshine', 'SU3'], ['Geebung', 'GE3'], ['Zillmere', 'ZI3'], ['Carseldine', 'CD3'], ['Bald Hills', 'BLH3'], ['Strathpine', 'ST3'], ['Bray Park', 'BR3'], ['Lawnton', 'LA3'], ['Petrie', 'PE2'], ['Dakabin', 'DK2'], ['Narangba', 'NR3'], ['Burpengary', 'BP2'], ['Morayfield', 'MF2'], ['Caboolture', 'CB1'], ['Elimbah', 'EB2'], ['Beerburrum', 'BB2'], ['Glass House Mountains', 'GH2'], ['Beerwah', 'BW1'], ['Landsborough', 'LB1'], ['Mooloolah', 'MLH1'], ['Eudlo', 'ED1'], ['Palmwoods', 'PW1'], ['Woombye', 'WB1'], ['Nambour', 'NA1'], ['Yandina', 'YA1'], ['Eumundi', 'EM1'], ['Cooroy', 'CY1'], ['Pomona', 'PO1'], ['Cooran', 'CN1'], ['Traveston', 'TV1'], ['Gympie North', 'GN1'], ['Kallangur', 'KA2'], ['Murrumba Downs', 'MU2'], ['Mango Hill', 'MH2'], ['Mango Hill East', 'ME2'], ['Rothwell', 'RO2'], ['Kippa-Ring', 'KI2'], ['Bindha', 'BD2'], ['Banyo', 'BY2'], ['Nudgee', 'ND2'], ['Boondall', 'BL2'], ['North Boondall', 'NB2'], ['Deagon', 'DG2'], ['Sandgate', 'SG1'], ['Shorncliffe', 'SC1']].map(([n, k]) => {
    for (const R of Object.values(sim.routes)) { const s = R.stops.find(s => s.st + s.plat === k); if (s) { const p = R.pos(s.d - 70, new THREE.Vector3()); return { n, p }; } }
  }).filter(Boolean);
  sim.stations = stations;
  function drawLabels() {
    used = 0; if (camera.position.y > 7000) { for (const e of pool) e.style.display = 'none'; return; }      // from very high up the map of the whole region has its own names
    if (sim.show.stn) for (const s of stations) label('stn', s.n, s.p.x, s.p.y + 22, s.p.z);
    if (sim.show.sig) for (let i = 0; i < S.signals.length; i++) { const sg = S.signals[i]; if (camera.position.distanceToSquared(v3.set(sg.lx, sg.ly, sg.lz)) < 700 * 700) label('sig', sg.name + (sg.real ? '' : '*'), sg.lx, sg.ly + 1.3, sg.lz); }
    if (sim.show.trn) for (const T of sim.trains) { const c = T.model.cars[0].obj; if (c.visible) label('trn', `${T.run} ${T.dest}`, c.position.x, c.position.y + 6.5, c.position.z, () => { APP.follow = T; APP.trainInfo?.show(T); }); }
    for (let i = used; i < pool.length; i++) pool[i].style.display = 'none';
  }

  // ------------------------------------------------------------ HUD
  const mkBtn = (label, key, get, set) => { const b = document.createElement('button'); b.textContent = `${label} [${key.toUpperCase()}]`; const sync = () => b.classList.toggle('on', !!get()); b.onclick = () => { set(!get()); sync(); }; sync(); document.getElementById('buttons').appendChild(b); addEventListener('keydown', e => { if (e.key.toLowerCase() === key && !e.repeat) b.onclick(); }); };
  mkBtn('Signal IDs', 'g', () => sim.show.sig, v => sim.show.sig = v);
  mkBtn('Run numbers', 'r', () => sim.show.trn, v => sim.show.trn = v);
  mkBtn('Stations', 'n', () => sim.show.stn, v => sim.show.stn = v);
  addEventListener('keydown', e => { if (e.key === 'Escape') APP.follow = null; });
  const info = document.getElementById('info'), fpos = new THREE.Vector3(), fold = new THREE.Vector3(), fvec = new THREE.Vector3(); let fT = null, fk = 1;
  let acc = 0;
  hooks.tick.push((dtSim, dtReal) => {
    acc += Math.min(dtSim, 2) + keepTime(dtSim, dtReal); while (acc > 0.05) { const h = Math.min(acc, 0.25); step(h); acc -= h; }
    for (const T of sim.trains) place(T, Math.max(0, acc));
    paintLamps();
    for (const m of trainMaterials) m.emissiveIntensity = 0.06 + 0.75 * env.night;
    for (const T of sim.trains) {
      T.model.setNight(env.night);
      const want = T.man ? (T.man.open ? 1 : 0) : T.state === 'dwell' && T.doorSide && T.dwell > 6 && !(T.shut > 0) ? 1 : 0, was = T.door || 0; if (T.shut > 0 && T.state === 'dwell') T.shut -= dtSim;      // doors open on the platform side, shut 6 s before departure
      T.door = was + Math.max(-dtSim * 0.45, Math.min(dtSim * 0.45, want - was)); if (T.door !== was) T.model.setDoors(T.doorSide, T.door);
    }
    const T = APP.follow;
    info.hidden = !!T;
    if (T) { const free = !APP.camLock;
      // the camera travels with the train: the view angle and distance stay as the user left them
      T.R.pos(T.ds - Math.min(40, T.len / 2), fpos); fpos.y += 2;
      if (!free) { fT = T; fk = 1; } else if (fT !== T) { fT = T; fk = 0; }
      fold.copy(controls.target); fvec.copy(camera.position).sub(fold);
      if (fk < 1) { fk = Math.min(1, fk + dtReal / 1.6); const len = fvec.length(); if (len > 170) fvec.multiplyScalar(1 + (170 / len - 1) * Math.min(1, fk * fk * 1.1)); fold.lerp(fpos, fk * fk * (3 - 2 * fk)); } else fold.copy(fpos);      // glide over and move in close, then stay locked
      if (free) { controls.target.copy(fold); camera.position.copy(fold).add(fvec); }
    } else { fT = null; info.textContent = `${sim.trains.length} trains running\nClick a yellow tag, or open the list of trains, to follow one.\n* = signal ID placed by rule, not surveyed`; }
    drawLabels();
  });
}
