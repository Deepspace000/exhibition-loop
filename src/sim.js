// Train simulation: routes, timetable, driving, 4-aspect signalling with route locking, labels and panel.
import * as THREE from 'three';
import { makeTrain, trainMaterials } from './trains.js';
import { rng } from './world.js';

const TRAIN_GAP = 0.35, STOP_SHORT = 8, LOOKAHEAD = 1100, TAIL_MARGIN = 25;
const SERVICES = {
  SUB_DN: { headway: 360, offset: 20, label: 'Down Suburban', dests: [['T4 Shorncliffe', 'A', ['NGR', 'IMU']], ['T5 Brisbane Airport', 'P', ['NGR', 'IMU']], ['T3 Doomben', 'B', ['IMU']]] },
  SUB_UP: { headway: 360, offset: 200, label: 'Up Suburban', dests: [['T4 Cleveland', '8', ['NGR', 'IMU']], ['T5 Varsity Lakes', 'G', ['NGR']], ['T6 Beenleigh', '7', ['IMU', 'NGR']]] },
  MAIN_DN: { headway: 400, offset: 110, label: 'Down Main', dests: [['T1 Caboolture', '1', ['NGR', 'IMU']], ['T2 Kippa-Ring', 'Y', ['NGR']], ['T1 Nambour', 'L', ['IMU']]] },
  MAIN_UP: { headway: 400, offset: 290, label: 'Up Main', dests: [['T1 Ipswich', '5', ['NGR', 'IMU']], ['T2 Springfield Central', 'K', ['NGR']], ['T1 Rosewood', '6', ['IMU']]] },
  FG_DN: { headway: 720, offset: 500, label: 'Ferny Grove Down', dests: [['T6 Ferny Grove', 'E', ['IMU']]] },
  FG_UP: { headway: 720, offset: 640, label: 'Ferny Grove Up', dests: [['T6 Beenleigh', '7', ['IMU']]] },
  LOOP: { headway: 420, offset: 0, max: 2, label: 'Exhibition loop', dests: [['EX Exhibition', 'N', ['NGR', 'IMU']]] },
};
const DWELL = { RS: 45, C: 45, FV: 30, BH: 30, EX: 40 };
const ASPECT = ['R', 'Y', 'YY', 'G'];

export async function initSim(APP) {
  const { scene, camera, controls, env, hooks, world } = APP, S = world.S, sim = APP.sim = { trains: [], t: 0, routes: {}, signals: S.signals, show: { sig: false, trn: true, stn: true, panel: false } };
  const mod = (a, n) => ((a % n) + n) % n;

  // ------------------------------------------------------------ routes
  for (const r of S.routes) {
    const N = r.pts.length, D = new Float64Array(N);
    for (let i = 1; i < N; i++) D[i] = D[i - 1] + Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][2] - r.pts[i - 1][2]);
    const L = D[N - 1], osm = []; r.nid.forEach((id, i) => { if (!id.includes('_')) osm.push(i); });
    const curve = new THREE.CatmullRomCurve3(osm.map(i => new THREE.Vector3(...r.pts[i])), false, 'centripetal'), oD = osm.map(i => D[i]);
    const R = sim.routes[r.id] = { ...r, N, D, L, curve, oD, svc: SERVICES[r.id], lastSpawn: -1e9, count: 0, seq: 0 };
    R.idx = d => { let lo = 0, hi = N - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (D[m] <= d) lo = m; else hi = m; } return lo; };
    R.pos = (d, out) => {
      d = r.loop ? mod(d, L) : Math.min(Math.max(d, 0), L);
      let lo = 0, hi = oD.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (oD[m] <= d) lo = m; else hi = m; }
      return curve.getPoint((lo + (d - oD[lo]) / Math.max(1e-6, oD[hi] - oD[lo])) / (oD.length - 1), out);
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
    R.msAt = d => r.ms[Math.min(r.ms.length - 1, R.idx(r.loop ? mod(d, L) : Math.min(Math.max(d, 0), L)))] / 3.6;
    R.sg.forEach((g, j) => { const sg = S.signals[g.s]; if (!sg.prim) { sg.prim = { R, j }; } });
  }
  const own = new Map();   // node id -> train holding it (occupied or locked in its route)
  const level = new Int8Array(S.signals.length);

  // ------------------------------------------------------------ lineside equipment
  let lampMesh;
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
      const off = sg.tun ? 1.8 : 2.15, hgt = sg.tun ? 3.0 : 4.3, [x, z] = left(sg, off), ang = Math.atan2(-sg.hx, -sg.hz);
      Q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, ang);
      const ph = sg.tun ? 0.01 : hgt + 0.2; M.compose(P.set(x, sg.y - 0.5 + ph / 2, z), Q, new THREE.Vector3(1, ph, 1)); post.setMatrixAt(i, M);
      M.compose(P.set(x, sg.y + hgt, z), Q, One); head.setMatrixAt(i, M);
      M.compose(P.set(x - sg.hx * 0.14, sg.y + hgt - 1.0, z - sg.hz * 0.14), Q, One); plate.setMatrixAt(i, M);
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
    const place = (b, text, round, off, hgt) => {
      const key = text + round, m = tex[key] || (tex[key] = mk(text, round)), [x, z] = left(b, off), grp = new THREE.Group();
      const face = new THREE.Mesh(round ? disc : new THREE.PlaneGeometry(0.5, 0.5), m); face.position.y = hgt; grp.add(face);
      if (!b.tun) { const p = new THREE.Mesh(postG, pm); p.scale.y = hgt / 2.4; p.position.set(0, hgt / 2 - 0.3, -0.03); grp.add(p); }
      grp.position.set(x, b.y - 0.2, z); grp.rotation.y = Math.atan2(-b.hx, -b.hz); scene.add(grp);
    };
    for (const b of S.boards) place(b, String(b.v), true, b.tun ? 1.85 : 2.5, b.tun ? 2.3 : 2.6);
    for (const b of S.stopmarks) place(b, b.t, false, 2.0, 2.9);
  }

  // ------------------------------------------------------------ trains
  const rnd = rng(20261212), pick = a => a[(rnd() * a.length) | 0];
  let serial = 0;
  function spawn(R, d0 = 2) {
    const svc = R.svc, dest = svc.dests[R.seq % svc.dests.length], kind = pick(dest[2]);
    let model, c1, sets;
    if (kind === 'NGR') { sets = [701 + ((rnd() * 75) | 0)]; model = makeTrain('NGR', [{ set: sets[0] }]); c1 = 'D'; }
    else { const a = rnd() < 0.5 ? 161 + ((rnd() * 28) | 0) : 261 + ((rnd() * 36) | 0), b = rnd() < 0.5 ? 161 + ((rnd() * 28) | 0) : 261 + ((rnd() * 36) | 0); sets = [a, b]; model = makeTrain('IMU', [{ set: a }, { set: b }]); c1 = a < 200 ? 'T' : '1'; }
    const n2 = (R.seq * 2 + (R.dir === 'Down' ? 1 : 2)) % 100, run = c1 + dest[1] + String(n2).padStart(2, '0');
    R.seq++; R.count++;
    const T = { id: ++serial, R, d: d0, v: 0, A: 0, sj: 0, si: 0, state: 'run', dwell: 0, model, len: model.length, run, dest: dest[0], sets, kind, wait: 0 };
    while (R.sigD(T.sj) < T.d) T.sj++; T.A = T.sj; while (R.stopD(T.si) < T.d - 1) T.si++;
    T.v = Math.min(R.msAt(T.d), 11);
    model.setDest(dest[0]); model.setLights(); scene.add(model.group); sim.trains.push(T); place(T); return T;
  }
  const p1 = new THREE.Vector3(), p2 = new THREE.Vector3();
  const PLAT = S.platforms.map(pl => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of pl.p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); } return { p: pl.p, x0, x1, z0, z1 }; });
  const onPlatform = (x, z) => { for (const pl of PLAT) { if (x < pl.x0 || x > pl.x1 || z < pl.z0 || z > pl.z1) continue; let c = false; const p = pl.p; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; if (c) return true; } return false; };
  function platformSide(T) {        // which side of the stopped train has a platform: +1 / -1 in the cars' own frame, 0 = none
    let a = 0, b = 0;
    for (const car of T.model.cars) if (car.obj.visible) for (const sd of [-1, 1]) { p2.set(sd * 2.7, 0, 0).applyQuaternion(car.obj.quaternion).add(car.obj.position); if (onPlatform(p2.x, p2.z)) sd > 0 ? a++ : b++; }
    return a + b < 2 ? 0 : a >= b ? 1 : -1;
  }
  function place(T) {
    let off = 0;
    for (const car of T.model.cars) {
      const c = T.d - off - car.len / 2; off += car.len + TRAIN_GAP;
      const vis = T.R.loop || (c + 8.5 > 0 && c - 8.5 < T.R.L); car.obj.visible = vis; if (!vis) continue;
      T.R.pos(c + 8.5, p1); T.R.pos(c - 8.5, p2);
      car.obj.position.copy(p1).add(p2).multiplyScalar(0.5); car.obj.lookAt(p1);
    }
  }
  function entryFree(R, upTo) { for (const id of R.range(0, upTo)) if (own.has(id)) return false; return true; }
  function rebuildOwn() {
    own.clear();
    for (const T of sim.trains) { const lim = Math.min(T.R.sigD(T.A) - 1, T.d + 3000); for (const id of T.R.range(T.d - T.len - TAIL_MARGIN, Math.max(T.d + 4, lim))) if (!own.has(id)) own.set(id, T); }
  }
  function step(dt) {
    sim.t += dt;
    // timetable
    for (const R of Object.values(sim.routes)) {
      const svc = R.svc; if (!svc) continue;
      if (sim.t - R.lastSpawn < svc.headway || sim.t < svc.offset) continue;
      if (svc.max && sim.trains.filter(t => t.R === R).length >= svc.max) continue;
      if (R.loop) { const d0 = R.stopD(0); if ([...R.range(d0 - 200, d0 + 60)].some(id => own.has(id))) continue; spawn(R, d0); R.lastSpawn = sim.t; rebuildOwn(); }
      else if (entryFree(R, R.sigD(0) + 60)) { spawn(R); R.lastSpawn = sim.t; rebuildOwn(); }
    }
    rebuildOwn();
    // route setting: extend each train's movement authority signal by signal
    for (const T of sim.trains) {
      const R = T.R;
      while (R.sigD(T.sj) < T.d) T.sj++;
      if (T.A < T.sj) T.A = T.sj;
      for (let guard = 0; guard < 4 && T.A < T.sj + 4; guard++) {
        const sd = R.sigD(T.A); if (sd === Infinity || sd - T.d > LOOKAHEAD) break;
        const st = R.stopD(T.si);
        if (st < sd && !(T.state === 'dwell' && T.dwell < 12)) break;            // starter stays at stop until nearly ready to depart
        const nxt = R.sigD(T.A + 1), blk = R.range(sd - 1, nxt === Infinity ? R.L + 50 : nxt - 1);
        if (blk.some(id => { const o = own.get(id); return o && o !== T; })) break;
        for (const id of blk) own.set(id, T); T.A++;
      }
    }
    // aspects
    for (let i = 0; i < S.signals.length; i++) {
      const sg = S.signals[i]; level[i] = 0;
      if (!sg.ctl && sg.prim) { const { R, j } = sg.prim, a = R.sigD(j), b = R.sigD(j + 1), blk = R.range(a - 1, b === Infinity ? R.L : b - 1); level[i] = blk.some(id => own.has(id)) ? 0 : 3; }
    }
    for (const T of sim.trains) for (let j = T.sj; j < T.A; j++) { const s = T.R.sigS(j); if (s >= 0) level[s] = T.R.sigD(T.A) === Infinity ? 3 : Math.min(3, T.A - j); }
    for (let pass = 0; pass < 3; pass++) for (let i = 0; i < S.signals.length; i++) {
      const sg = S.signals[i]; if (sg.ctl || !sg.prim || level[i] === 0) continue;
      const nx = sg.prim.R.sigS(sg.prim.j + 1); if (nx >= 0) level[i] = Math.min(level[i], level[nx] + 1);
    }
    // driving
    for (const T of sim.trains) {
      const R = T.R, sp = T.model.spec, brk = 0.72;
      if (T.state === 'dwell') { T.dwell -= dt; if (T.dwell <= 0) { T.state = 'run'; T.si++; } else continue; }
      let vmax = Math.min(R.msAt(T.d), sp.vmax);
      const lim = (dist, vt) => { vmax = Math.min(vmax, Math.sqrt(vt * vt + 2 * brk * Math.max(0, dist))); };
      for (let a = 40; a <= 420; a += 40) lim(a - 10, R.msAt(T.d + a));          // lower speed boards ahead
      const stopDist = R.stopD(T.si) - T.d, sigDist = R.sigD(T.A) - STOP_SHORT - T.d;
      if (stopDist < 2000) lim(stopDist - 0.2, 0); if (sigDist < 3000) lim(sigDist, 0);
      if (!R.loop && T.A >= R.sg.length) { /* clear to the edge of the map */ }
      if (vmax > 0 && vmax < 0.7 && Math.min(stopDist, sigDist) > 0.4) vmax = 0.7;       // creep up to the mark
      if (T.v < vmax) T.v = Math.min(vmax, T.v + sp.acc * (1 - 0.55 * T.v / sp.vmax) * dt); else T.v = Math.max(vmax, T.v - sp.brk * dt);
      T.d += T.v * dt;
      if (stopDist <= 0.45 && T.v < 0.75) { T.v = 0; T.state = 'dwell'; T.dwell = DWELL[R.stop(T.si).st] || 30; T.doorSide = platformSide(T); }
      T.wait = T.v < 0.1 && T.state === 'run' ? T.wait + dt : 0;
      if (T.wait > 3 && stopDist > 0 && stopDist < 45 && sigDist < stopDist) { T.state = 'dwell'; T.dwell = DWELL[R.stop(T.si).st] || 30; T.doorSide = platformSide(T); }   // held short of the mark by the starter
    }
    // leave the map
    for (let i = sim.trains.length - 1; i >= 0; i--) { const T = sim.trains[i]; if (!T.R.loop && T.d - T.len > T.R.L + 5) { scene.remove(T.model.group); sim.trains.splice(i, 1); T.R.count--; if (APP.follow === T) APP.follow = null; } }
  }
  sim.step = step; sim.level = level; sim.own = own;
  for (let i = 0; i < 1500; i++) step(0.5);     // pre-run 12.5 minutes so the network is already busy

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
  const stations = [['Roma Street', 'RS9'], ['Central', 'C3'], ['Fortitude Valley', 'FV2'], ['Bowen Hills', 'BH2'], ['Exhibition', 'EX1']].map(([n, k]) => {
    for (const R of Object.values(sim.routes)) { const s = R.stops.find(s => s.st + s.plat === k); if (s) { const p = R.pos(s.d - 70, new THREE.Vector3()); return { n, p }; } }
  }).filter(Boolean);
  sim.stations = stations;
  function drawLabels() {
    used = 0;
    if (sim.show.stn) for (const s of stations) label('stn', s.n, s.p.x, s.p.y + 22, s.p.z);
    if (sim.show.sig) for (let i = 0; i < S.signals.length; i++) { const sg = S.signals[i]; if (camera.position.distanceToSquared(v3.set(sg.lx, sg.ly, sg.lz)) < 700 * 700) label('sig', sg.name + (sg.real ? '' : '*'), sg.lx, sg.ly + 1.3, sg.lz); }
    if (sim.show.trn) for (const T of sim.trains) { const c = T.model.cars[0].obj; if (c.visible) label('trn', `${T.run} ${T.dest}`, c.position.x, c.position.y + 6.5, c.position.z, () => { APP.follow = T; }); }
    for (let i = used; i < pool.length; i++) pool[i].style.display = 'none';
  }

  // ------------------------------------------------------------ signaller's panel (one row per running line)
  const panel = document.getElementById('panel'), pc = document.createElement('canvas'); pc.width = 1440; pc.height = 520; panel.appendChild(pc);
  const COL = ['#ff3b30', '#ffcc00', '#ffcc00', '#30d158'];
  function drawPanel() {
    const g = pc.getContext('2d'), rows = Object.values(sim.routes), rh = pc.height / rows.length, x0 = 170, w = pc.width - x0 - 20;
    g.fillStyle = '#05080a'; g.fillRect(0, 0, pc.width, pc.height); g.font = '15px Consolas, monospace'; g.textBaseline = 'middle';
    rows.forEach((R, ri) => {
      const y = rh * (ri + 0.55), X = d => x0 + (R.loop ? mod(d, R.L) : d) / R.L * w;
      g.fillStyle = '#8fa3ad'; g.textAlign = 'left'; g.fillText(R.svc ? R.svc.label : R.id, 8, y);
      g.strokeStyle = '#3d4b52'; g.lineWidth = 4; g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + w, y); g.stroke();
      for (const s of R.stops) { g.fillStyle = '#17323d'; g.fillRect(X(s.d0), y + 6, X(s.d1) - X(s.d0), 9); g.fillStyle = '#7fd0e8'; g.textAlign = 'center'; g.font = '12px Consolas, monospace'; g.fillText(s.st + s.plat, (X(s.d0) + X(s.d1)) / 2, y + 24); }
      // locked route sections and occupied sections
      for (const T of sim.trains) if (T.R === R) {
        const seg = (a, b, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; const parts = R.loop && mod(a, R.L) > mod(b, R.L) ? [[mod(a, R.L), R.L], [0, mod(b, R.L)]] : [[R.loop ? mod(a, R.L) : Math.max(0, a), R.loop ? mod(b, R.L) : Math.min(R.L, b)]]; for (const [p, q] of parts) { g.beginPath(); g.moveTo(X(p), y); g.lineTo(X(q), y); g.stroke(); } };
        const lim = R.sigD(T.A); seg(T.d, lim === Infinity ? R.L : lim, '#e8e8e8', 4); seg(T.d - T.len, T.d, '#ff453a', 7);
        g.fillStyle = '#ffd60a'; g.textAlign = 'center'; g.font = 'bold 13px Consolas, monospace'; g.fillText(T.run, X(T.d - T.len / 2), y - 26);
      }
      R.sg.forEach(sgn => { const a = level[sgn.s]; g.fillStyle = COL[a]; g.beginPath(); g.arc(X(sgn.d), y - 10, 4.5, 0, 7); g.fill(); if (a === 2) { g.beginPath(); g.arc(X(sgn.d), y - 20, 4.5, 0, 7); g.fill(); } g.strokeStyle = '#75858c'; g.lineWidth = 1; g.beginPath(); g.moveTo(X(sgn.d), y - 5); g.lineTo(X(sgn.d), y); g.stroke(); });
    });
  }

  // ------------------------------------------------------------ HUD
  const mkBtn = (label, key, get, set) => { const b = document.createElement('button'); b.textContent = `${label} [${key.toUpperCase()}]`; const sync = () => b.classList.toggle('on', !!get()); b.onclick = () => { set(!get()); sync(); }; sync(); document.getElementById('buttons').appendChild(b); addEventListener('keydown', e => { if (e.key.toLowerCase() === key && !e.repeat) b.onclick(); }); };
  mkBtn('Signal IDs', 's', () => sim.show.sig, v => sim.show.sig = v);
  mkBtn('Run numbers', 'r', () => sim.show.trn, v => sim.show.trn = v);
  mkBtn('Stations', 'n', () => sim.show.stn, v => sim.show.stn = v);
  mkBtn('Panel', 'p', () => sim.show.panel, v => { sim.show.panel = v; panel.hidden = !v; });
  const fb = document.createElement('button'); fb.textContent = 'Follow next train [F]'; document.getElementById('buttons').appendChild(fb);
  fb.onclick = () => { const i = sim.trains.indexOf(APP.follow); APP.follow = sim.trains[(i + 1) % sim.trains.length] || null; };
  const lb = document.createElement('button'); lb.textContent = 'Follow loop train [L]'; document.getElementById('buttons').appendChild(lb);
  lb.onclick = () => { APP.follow = sim.trains.find(t => t.R.loop && t !== APP.follow) || sim.trains.find(t => t.R.loop) || null; };
  addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (k === 'f') fb.onclick(); if (k === 'l') lb.onclick(); if (k === 'escape') APP.follow = null; });
  const info = document.getElementById('info'), fpos = new THREE.Vector3();
  let acc = 0, frame = 0;
  hooks.tick.push((dtSim, dtReal) => {
    acc += Math.min(dtSim, 2); while (acc > 0.05) { const h = Math.min(acc, 0.25); step(h); acc -= h; }
    for (const T of sim.trains) place(T);
    paintLamps();
    for (const m of trainMaterials) m.emissiveIntensity = 0.06 + 1.5 * env.night;
    for (const T of sim.trains) {
      T.model.setNight(env.night);
      const want = T.state === 'dwell' && T.doorSide && T.dwell > 6 ? 1 : 0, was = T.door || 0;      // doors open on the platform side, shut 6 s before departure
      T.door = was + Math.max(-dtSim * 0.45, Math.min(dtSim * 0.45, want - was)); if (T.door !== was) T.model.setDoors(T.doorSide, T.door);
    }
    const T = APP.follow;
    if (T) {
      T.R.pos(T.d - Math.min(40, T.len / 2), fpos); controls.target.lerp(fpos.setY(fpos.y + 2), 0.12);
      const nx = T.R.sigS(T.sj), st = T.R.stop(T.si);
      info.textContent = `${T.run}  ${T.dest}\n${T.kind === 'NGR' ? 'NGR ' + T.sets[0] : T.sets.map(s => (s < 200 ? 'IMU' : 'SMU') + s).join(' + ')}\n${Math.round(T.v * 3.6)} km/h  (line ${Math.round(T.R.msAt(T.d) * 3.6)})\nNext signal: ${nx >= 0 ? S.signals[nx].name + '  ' + ASPECT[level[nx]] : 'none'}\n${T.state === 'dwell' ? 'Standing at ' + st.name + ' P' + st.plat + '  ' + Math.ceil(T.dwell) + ' s' : st ? 'Next stop: ' + st.name + ' P' + st.plat : 'Leaving the map'}\n[Esc] stop following`;
    } else info.textContent = `${sim.trains.length} trains running\nClick a yellow tag to follow a train.\n* = signal ID placed by rule, not surveyed`;
    drawLabels(); if (sim.show.panel && frame++ % 6 === 0) drawPanel();
  });
}
