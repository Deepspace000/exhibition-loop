// Roma Street escalator pairs from the platforms up to a raised glass walkway, with moving steps, moving handrails and people riding.
import * as THREE from 'three';
import { figureBody, figureHead, lampLit } from './figure.js';
import { Acc } from './stations.js';
import { rng } from './world.js';

const _c = new THREE.Color(), hex = h => { _c.setHex(h); return [_c.r, _c.g, _c.b]; }, UP = [0, 1, 0];
const ANG = Math.PI / 6, F1 = 1.0, F2 = 1.0, SPD = 0.5, STEP = 0.4, DA = 2.45, DB = 4.05;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function buildEscalators(APP) {
  const { scene, env, camera } = APP, ST = APP.stations, R = rng(9091), plat = APP.stationsDebug && APP.stationsDebug.platAt;
  const sites = ST ? ST.P.filter(q => q.esc) : []; if (!sites.length) return { update() { }, count: 0 };
  const root = new THREE.Group(); root.name = 'escalators'; scene.add(root);
  const solid = new Acc(), glass = new Acc(), glow = new Acc(), exitA = new Acc(), railUp = new Acc(), railDn = new Acc(), esc = [];
  const STEEL = hex(0x9aa1a6), DARK = hex(0x3a4046), PALE = hex(0xb8bdc0), BLACK = hex(0x101112), GL = [0.62, 0.8, 0.9];
  for (const q of sites) {
    const e = q.esc, O = e.O, U = e.U, N = e.N, top = q.top, deckY = q.y + 7.3, H = deckY - top, Sl = H / Math.sin(ANG), Sh = H / Math.tan(ANG), LH = F1 + Sh + F2, P = F1 + Sl + F2;
    const wp = (u, l, y) => [O[0] + U[0] * u + N[0] * l, y, O[1] + U[1] * u + N[1] * l], axU = [U[0], 0, U[1]], axN = [N[0], 0, N[1]];
    const ob = (u, l, y, hu, hy, hl, c) => { const p = wp(u, l, y); solid.ob(p[0], p[1], p[2], axU, UP, axN, hu, hy, hl, c); };
    const bar = (a, b, w, h, c) => solid.bar(wp(a[0], a[1], a[2]), wp(b[0], b[1], b[2]), w, h, c);
    // walkway end: march across the tracks until another platform comes up
    let endL = -22, endPlat = null; for (let l = 3; l > -48; l -= 1) { const p = wp(LH + 1.7, l, 0), o = plat && plat(p[0], p[2]); if (o && o !== q && l < -2) { endL = l - 3.2; endPlat = o; break; } }
    const backL = 5.7, WU = 3.4, mid = (backL + endL) / 2, len = backL - endL;
    // deck, girders, roof, glass, lights
    ob(LH + WU / 2, mid, deckY - 0.22, WU / 2, 0.22, len / 2, hex(0x575c61)); ob(LH + WU / 2, mid, deckY + 0.002, WU / 2 - 0.2, 0.004, len / 2 - 0.2, hex(0x6b7075));
    for (const u of [LH + 0.3, LH + WU - 0.3]) bar([u, backL, deckY - 0.75], [u, endL, deckY - 0.75], 0.25, 0.55, STEEL);
    for (let l = backL - 1; l > endL; l -= 3.5) bar([LH + 0.2, l, deckY - 0.6], [LH + WU - 0.2, l, deckY - 0.6], 0.15, 0.3, STEEL);
    const RH = 2.5; ob(LH + WU / 2, mid, deckY + RH + 0.1, WU / 2 + 0.25, 0.1, len / 2 + 0.2, PALE);
    const gl = (u0, l0, u1, l1, y0, y1) => { const a = wp(u0, l0, y0), b = wp(u1, l1, y0), c = wp(u1, l1, y1), d = wp(u0, l0, y1); glass.quad(a, b, c, d, null, GL); };
    gl(LH + WU, backL, LH + WU, endL, deckY + 0.05, deckY + RH); gl(LH, backL, LH, dB(DB) , deckY + 0.05, deckY + RH); gl(LH, DA - 0.75, LH, endL, deckY + 0.05, deckY + RH); gl(LH, backL, LH + WU, backL, deckY + 0.05, deckY + RH); gl(LH, endL, LH + WU, endL, deckY + 0.05, deckY + RH);
    function dB(d) { return d + 0.75; }
    for (let l = backL; l >= endL - 0.1; l -= 4) for (const u of [LH, LH + WU]) bar([u, l, deckY], [u, l, deckY + RH], 0.08, 0.08, STEEL);
    for (let l = backL - 1.5; l > endL + 1; l -= 3) { const p = wp(LH + WU / 2, l, deckY + RH - 0.02); glow.ob(p[0], p[1], p[2], axU, UP, axN, 0.22, 0.02, 0.5, [1, 1, 1]); }
    // posts: at the landing end on the platform, and on the far platform when there is one; none over the tracks
    for (const u of [LH + 0.3, LH + WU - 0.3]) bar([u, backL - 0.3, top], [u, backL - 0.3, deckY - 0.5], 0.3, 0.3, STEEL);
    if (endPlat) for (const u of [LH + 0.3, LH + WU - 0.3]) { const p = wp(u, endL + 1.3, 0), t2 = endPlat.top; if (plat(p[0], p[2])) solid.bar([p[0], t2, p[2]], [p[0], deckY - 0.5, p[2]], 0.3, 0.3, STEEL); }
    // exit signs hung over the walkway, both faces
    for (const l of [1.5, endL + 6]) { const p = wp(LH + WU / 2, l, deckY + 1.95); for (const sd of [1, -1]) exitA.panel(p[0] + N[0] * sd * 0.03, p[1], p[2] + N[1] * sd * 0.03, N[0] * sd, N[1] * sd, 1.1, 0.4, [0, 0, 1, 1], [1, 1, 1]); const t = wp(LH + WU / 2, l, deckY + RH - 0.1); solid.bar(wp(LH + WU / 2, l, deckY + 1.75), t, 0.04, 0.04, STEEL); }
    // the two escalators
    [[DA, true], [DB, false]].forEach(([dc, up]) => {
      const pts = [[0, top], [F1, top], [F1 + Sh, top + H], [LH, top + H]], cum = [0, F1, F1 + Sl, P];
      for (const sd of [-1, 1]) {
        const l = dc + sd * 0.56, lr = dc + sd * 0.62, A = up ? railUp : railDn;
        for (let i = 0; i < 3; i++) {
          const a = pts[i], b = pts[i + 1]; bar([a[0], l, a[1] - 0.06], [b[0], l, b[1] - 0.06], 0.05, 0.34, STEEL);
          const pa = wp(a[0], lr, a[1] + 1.0), pb = wp(b[0], lr, b[1] + 1.0); solid.bar([pa[0], pa[1] - 0.04, pa[2]], [pb[0], pb[1] - 0.04, pb[2]], 0.08, 0.06, BLACK);
          const w = 0.05, qa = wp(a[0], lr - w, a[1] + 1.0), qb = wp(b[0], lr - w, b[1] + 1.0), qc = wp(b[0], lr + w, b[1] + 1.0), qd = wp(a[0], lr + w, a[1] + 1.0);
          A.quad(qa, qb, qc, qd, [cum[i] / 0.5, 0, cum[i + 1] / 0.5, 1], null, UP);
          gl2(a, b, lr);
        }
      }
      function gl2(a, b, lr) { const p = wp(a[0], lr, a[1] + 0.12), q2 = wp(b[0], lr, b[1] + 0.12), r = wp(b[0], lr, b[1] + 0.98), s = wp(a[0], lr, a[1] + 0.98); glass.quad(p, q2, r, s, null, GL); }
      bar([F1, dc, top - 0.45], [F1 + Sh, dc, top + H - 0.45], 1.25, 0.5, DARK);
      for (const [u, y] of [[0, top], [LH, top + H]]) ob(u + (u ? 0.3 : -0.15), dc, y + 0.0, 0.3, 0.025, 0.5, hex(0xc9ccce));       // comb plates
      ob(-0.8, dc, top + 0.01, 0.4, 0.01, 0.55, STEEL);
    });
    // support legs under the slope, between the pair, and a covering roof over the pair with lights
    for (const f of [0.3, 0.7]) { const u = F1 + Sh * f, y = top + H * f - 0.7; bar([u, (DA + DB) / 2, top], [u, (DA + DB) / 2, y], 0.28, 0.28, STEEL); }
    for (let k = 0.2; k < 1; k += 0.3) for (const dl of [(DA + DB) / 2]) { const u = F1 + Sh * k, y = top + H * k + 1.25, p = wp(u, dl, y); glow.ob(p[0], p[1], p[2], axU, UP, axN, 0.08, 0.03, 0.05, [1, 1, 1]); }   // small lamps on the balustrade between the pair
    esc.push({ q, O, U, N, top, deckY, H, Sl, Sh, LH, P, endL });
  }
  // ---- steps (one instanced mesh for all), with yellow nosings
  const sg = new Acc(); sg.ob(0, -0.11, 0, [1, 0, 0], UP, [0, 0, 1], 0.19, 0.1, 0.5, hex(0x2b2e33)); sg.ob(0.185, -0.012, 0, [1, 0, 0], UP, [0, 0, 1], 0.025, 0.012, 0.5, hex(0xe3b61b)); for (const z of [-0.3, 0, 0.3]) sg.ob(-0.02, -0.003, z, [1, 0, 0], UP, [0, 0, 1], 0.16, 0.004, 0.012, hex(0x6a6f74));
  const NS = Math.round(esc[0].P / STEP), stepsM = new THREE.InstancedMesh(sg.geo(), lampLit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.4 }), 0.4), NS * esc.length * 2);
  stepsM.frustumCulled = false; stepsM.name = 'station-solid steps'; root.add(stepsM);
  const hy = (E, sp, o) => { if (sp < F1) { o[0] = sp; o[1] = 0; } else if (sp < F1 + E.Sl) { const k = sp - F1; o[0] = F1 + k * Math.cos(ANG); o[1] = k * Math.sin(ANG); } else { o[0] = F1 + E.Sh + sp - F1 - E.Sl; o[1] = E.H; } return o; };
  const tmp = [0, 0], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Pv = new THREE.Vector3(), One = new THREE.Vector3(1, 1, 1), Yv = new THREE.Vector3(0, 1, 0), Sv = new THREE.Vector3();
  const mk = (A, mat, nm, shadow) => { const m = new THREE.Mesh(A.geo(), mat); m.name = nm; m.castShadow = shadow; m.receiveShadow = true; root.add(m); return m; };
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false }), glassMat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.26, roughness: 0.1, metalness: 0.2, side: THREE.DoubleSide, depthWrite: false });
  mk(solid, lampLit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.3 }), 0.3), 'station-solid escalators', true); mk(glass, glassMat, 'station-solid glass', false); mk(glow, glowMat, 'escalator lights', false);
  const rc = document.createElement('canvas'); rc.width = 256; rc.height = 32; { const g = rc.getContext('2d'); g.fillStyle = '#141414'; g.fillRect(0, 0, 256, 32); g.fillStyle = '#2c2c2e'; for (let x = 0; x < 256; x += 16) g.fillRect(x, 0, 3, 32); g.fillStyle = '#3a3a3c'; g.fillRect(0, 14, 256, 3); }
  const rtU = new THREE.CanvasTexture(rc), rtD = new THREE.CanvasTexture(rc); for (const t of [rtU, rtD]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; }
  mk(railUp, new THREE.MeshStandardMaterial({ map: rtU, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, side: THREE.DoubleSide }), 'escalator handrails up', false);
  mk(railDn, new THREE.MeshStandardMaterial({ map: rtD, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, side: THREE.DoubleSide }), 'escalator handrails down', false);
  const ec = document.createElement('canvas'); ec.width = 256; ec.height = 94; { const g = ec.getContext('2d'); g.fillStyle = '#0a7d3b'; g.fillRect(0, 0, 256, 94); g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(5, 5, 246, 84); g.fillStyle = '#fff'; g.font = 'bold 62px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('EXIT', 128, 50); }
  const et = new THREE.CanvasTexture(ec); et.colorSpace = THREE.SRGBColorSpace; mk(exitA, new THREE.MeshBasicMaterial({ map: et, toneMapped: false, color: 0xcccccc }), 'escalator exit signs', false);
  // ---- people
  const agents = [], WALK = 1.2, SK = [0xe9c9a8, 0xc99874, 0x8d5a3c, 0xf1d6bd, 0x6a4530], CL = [0x24406e, 0xb3261e, 0xf2f2f2, 0x1d1d1d, 0x3f7d53, 0xf2c200, 0x7b5ea7, 0x8a8d91, 0xe8641b, 0x2b6f8a];
  const escs = [];       // each escalator: E plus direction and lateral centre
  esc.forEach(E => { escs.push({ E, dc: DA, up: true }, { E, dc: DB, up: false }); });
  for (const X of escs) for (let k = 0, n = 4 + ((R() * 5) | 0); k < n; k++) {
    const E = X.E, stand = R() < 0.65, lane = (stand ? -1 : 1) * (X.up ? 1 : -1) * 0.25, v = stand ? SPD : SPD + 0.7;
    const wA = X.up ? [[-6, X.dc + lane, E.top], [0.1, X.dc + lane, E.top]] : [[E.LH + 1.7, -9, E.deckY], [E.LH + 1.7, X.dc + lane, E.deckY], [E.LH, X.dc + lane, E.deckY]];
    const wE = X.up ? [[E.LH, X.dc + lane, E.deckY], [E.LH + 1.7, X.dc + lane, E.deckY], [E.LH + 1.7, -9, E.deckY]] : [[0, X.dc + lane, E.top], [-6.5, X.dc + lane, E.top]];
    const len = w => { let s = 0; for (let i = 1; i < w.length; i++) s += Math.hypot(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1]); return s; };
    const tA = len(wA) / WALK, tR = E.P / v, tE = len(wE) / WALK, cyc = tA + tR + tE + 3 + R() * 6;
    agents.push({ E, up: X.up, lane, v, wA, wE, tA, tR, tE, cyc, t0: R() * cyc, dc: X.dc, c: CL[(R() * CL.length) | 0], s: SK[(R() * SK.length) | 0] });
  }
  const body = new THREE.InstancedMesh(figureBody(), lampLit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), 0.3), agents.length), head = new THREE.InstancedMesh(figureHead(), lampLit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), 0.3), agents.length), col = new THREE.Color();
  agents.forEach((a, i) => { body.setColorAt(i, col.setHex(a.c)); head.setColorAt(i, col.setHex(a.s)); });
  body.castShadow = true; for (const m of [body, head]) { m.frustumCulled = false; m.name = 'escalator people'; root.add(m); }
  const along = (w, d, o) => { for (let i = 1; i < w.length; i++) { const L = Math.hypot(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1]); if (d <= L || i === w.length - 1) { const k = clamp(d / (L || 1), 0, 1); o[0] = w[i - 1][0] + (w[i][0] - w[i - 1][0]) * k; o[1] = w[i - 1][1] + (w[i][1] - w[i - 1][1]) * k; o[2] = w[i - 1][2]; return o; } d -= L; } return o; };
  const Qp = new THREE.Quaternion(), pos = [0, 0, 0], hyo = [0, 0], c0 = esc[0].O; let T = 0;
  const place = (a, i, t) => {
    const E = a.E; let u, l, y, sc = 1, bob = 0;
    if (t < a.tA) { along(a.wA, t * WALK, pos); u = pos[0]; l = pos[1]; y = pos[2]; bob = 1; sc = Math.min(1, t / 0.8); }
    else if (t < a.tA + a.tR) { const sp = (t - a.tA) * a.v, p = a.up ? sp : E.P - sp; hy(E, clamp(p, 0, E.P), hyo); u = hyo[0]; y = E.top + hyo[1]; l = a.dc + a.lane; bob = a.v > SPD + 0.1 ? 1 : 0; }
    else if (t < a.tA + a.tR + a.tE) { const d = t - a.tA - a.tR; along(a.wE, d * WALK, pos); u = pos[0]; l = pos[1]; y = pos[2]; bob = 1; sc = Math.min(1, (a.tE - d) / 0.8); }
    else sc = 0;
    if (sc <= 0.001) { M.makeScale(0, 0, 0); body.setMatrixAt(i, M); head.setMatrixAt(i, M); return; }
    y += bob * Math.abs(Math.sin(T * 7 + i)) * 0.03; const x = E.O[0] + E.U[0] * u + E.N[0] * l, z = E.O[1] + E.U[1] * u + E.N[1] * l;
    if (a.px != null) { const dx = x - a.px, dz = z - a.pz, d = dx * dx + dz * dz; if (d > 1e-6 && d < 1) a.yaw = Math.atan2(dx, dz); } a.px = x; a.pz = z; Qp.setFromAxisAngle(Yv, a.yaw || 0);      // face the way they move
    Sv.set(sc, sc, sc); M.compose(Pv.set(x, y + 0.68 * sc, z), Qp, Sv); body.setMatrixAt(i, M); M.compose(Pv.set(x, y + 1.52 * sc, z), Qp, Sv); head.setMatrixAt(i, M);
  };
  const update = (dtSim, dtReal) => {
    const k = Math.min(dtSim, dtReal * 3); T += k; const near = camera.position.distanceTo(Pv.set(c0[0], esc[0].top + 3, c0[1])) < 700; root.visible = near; if (!near) return;
    const ph = T * SPD / 0.5; rtU.offset.x = -ph; rtD.offset.x = ph;
    glowMat.color.setRGB(0.5 + 2.3 * env.night, 0.52 + 2.4 * env.night, 0.5 + 2.0 * env.night);
    let n = 0;
    for (let j = 0; j < esc.length; j++) {
      const E = esc[j]; Q.setFromAxisAngle(Yv, Math.atan2(-E.U[1], E.U[0])); const sp0 = E.P / NS;
      for (const [dc, up] of [[DA, true], [DB, false]]) for (let i = 0; i < NS; i++) {
        let sp = ((i * sp0 + (up ? T * SPD : -T * SPD)) % E.P + E.P) % E.P, sink = 0; if (sp > E.P - 0.4) sink = (sp - (E.P - 0.4)) / 0.4 * 0.3; else if (sp < 0.4) sink = (0.4 - sp) / 0.4 * 0.3;
        hy(E, sp, hyo); const u = hyo[0], l = dc, x = E.O[0] + E.U[0] * u + E.N[0] * l, z = E.O[1] + E.U[1] * u + E.N[1] * l;
        M.compose(Pv.set(x, E.top + hyo[1] - 0.02 - sink, z), Q, One); stepsM.setMatrixAt(n++, M);
      }
    }
    stepsM.count = n; stepsM.instanceMatrix.needsUpdate = true;
    agents.forEach((a, i) => place(a, i, (T + a.t0) % a.cyc)); body.instanceMatrix.needsUpdate = head.instanceMatrix.needsUpdate = true;
  };
  update(0, 0); stepsM.count = NS * esc.length * 2;
  let tris = 0, draws = 0; root.traverse(o => { if (o.isMesh) { draws++; tris += (o.geometry.index ? o.geometry.index.count : 0) / 3 * (o.isInstancedMesh ? o.count : 1); } });
  return { update, count: esc.length * 2, people: agents.length, root, draws, tris: Math.round(tris) };
}
