// Roma Street escalator pairs from the subway under the station up to the open-air platforms, with moving steps, moving handrails and people riding.
import * as THREE from 'three';
import { figureBody, figureHead, lampLit } from './figure.js';
import { Acc } from './stations.js';
import { rng } from './world.js';
import { level } from './crowds.js';

const _c = new THREE.Color(), hex = h => { _c.setHex(h); return [_c.r, _c.g, _c.b]; }, UP = [0, 1, 0];
const ANG = Math.PI / 6, F1 = 1.0, F2 = 1.0, SPD = 0.5, STEP = 0.4, DA = 2.45, DB = 4.05;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const DEPTH = 5.0, L0 = 1.66, L1 = 4.84;       // subway floor below the platform; opening from L0 to L1 in from the platform edge
// cut the ground and the platform surface away over each opening
const pits = { pitO: { value: [] }, pitU: { value: [] } };
function cutPit(mat) {
  if (mat.userData.pit) return; mat.userData.pit = true; const prev = mat.onBeforeCompile, pk = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '', n = pits.pitO.value.length;
  mat.onBeforeCompile = (sh, r) => { if (prev) prev(sh, r); Object.assign(sh.uniforms, pits);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPit;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 pw = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\npw = instanceMatrix * pw;\n#endif\nvPit = (modelMatrix * pw).xyz; }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vPit; uniform vec4 pitO[${n}]; uniform vec4 pitU[${n}];`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nfor (int i = 0; i < ${n}; i++) { vec2 q = vPit.xz - pitO[i].xy; float u = dot(q, pitU[i].xy), l = dot(q, pitU[i].zw); if (u > 0.0 && u < pitO[i].w && l > ${L0.toFixed(2)} && l < ${L1.toFixed(2)} && vPit.y < pitO[i].z + 0.3) discard; }`); };
  const key = 'pit|' + pk + (prev ? prev.toString().length : ''); mat.customProgramCacheKey = () => key; mat.needsUpdate = true;
}

export function buildEscalators(APP) {
  const { scene, env, camera } = APP, ST = APP.stations, R = rng(9091);
  const sites = ST ? ST.P.filter(q => q.esc) : []; if (!sites.length) return { update() { }, count: 0, blocked: () => false };
  const root = new THREE.Group(); root.name = 'escalators'; scene.add(root);
  const solid = new Acc(), glass = new Acc(), glow = new Acc(), exitA = new Acc(), platA = new Acc(), railUp = new Acc(), railDn = new Acc(), esc = [];
  const STEEL = hex(0x9aa1a6), DARK = hex(0x3a4046), BLACK = hex(0x101112), TILE = hex(0xd9d6cc), BAND = hex(0x8a1f2d), FLOOR = hex(0x8b8a86), GL = [0.62, 0.8, 0.9];
  for (const q of sites) {
    const e = q.esc, O = e.O, U = e.U, N = e.N, top = q.top, H = DEPTH, fl = top - H, Sl = H / Math.sin(ANG), Sh = H / Math.tan(ANG), LH = F1 + Sh + F2, P = F1 + Sl + F2, UE = LH + 0.6;
    const wp = (u, l, y) => [O[0] + U[0] * u + N[0] * l, y, O[1] + U[1] * u + N[1] * l], axU = [U[0], 0, U[1]], axN = [N[0], 0, N[1]], nU = [-U[0], 0, -U[1]], nN = [-N[0], 0, -N[1]];
    const ob = (u, l, y, hu, hy, hl, c) => { const p = wp(u, l, y); solid.ob(p[0], p[1], p[2], axU, UP, axN, hu, hy, hl, c); };
    const bar = (a, b, w, h, c) => solid.bar(wp(a[0], a[1], a[2]), wp(b[0], b[1], b[2]), w, h, c);
    const wall = (u0, l0, u1, l1, y0, y1, f, c) => solid.quad(wp(u0, l0, y0), wp(u1, l1, y0), wp(u1, l1, y1), wp(u0, l0, y1), null, c, f);
    const tiled = (u0, l0, u1, l1, y0, y1, f) => { const b = fl + 1.15, c = b + 0.22; if (y0 < b) { wall(u0, l0, u1, l1, y0, b, f, TILE); wall(u0, l0, u1, l1, b, c, f, BAND); y0 = c; } wall(u0, l0, u1, l1, y0, y1, f, TILE); };
    pits.pitO.value.push(new THREE.Vector4(O[0], O[1], top, UE)); pits.pitU.value.push(new THREE.Vector4(U[0], U[1], N[0], N[1]));
    // the stairwell: side walls, back wall, coping
    tiled(0, L0, UE, L0, fl, top, axN); tiled(0, L1, UE, L1, fl, top, nN); tiled(0, L0, 0, L1, fl, top, axU);
    // the subway: a tiled passage running across under the tracks, open to the foot of the escalators
    const CE = fl + 2.65, W0 = LH, W1 = LH + 4.6, A0 = -9, A1 = 15;
    solid.quad(wp(0, L0, fl), wp(W0, L0, fl), wp(W0, L1, fl), wp(0, L1, fl), null, FLOOR, UP); solid.quad(wp(W0, A0, fl), wp(W1, A0, fl), wp(W1, A1, fl), wp(W0, A1, fl), null, FLOOR, UP);
    for (let l = A0 + 1.5; l < A1; l += 1.5) ob((W0 + W1) / 2, l, fl + 0.003, (W1 - W0) / 2, 0.003, 0.012, hex(0x6f6e6a));
    tiled(W1, A0, W1, A1, fl, CE, nU); tiled(W0, A0, W0, L0, fl, CE, axU); tiled(W0, L1, W0, A1, fl, CE, axU);
    const ceil = (u0, u1, l0, l1) => solid.quad(wp(u0, l0, CE), wp(u1, l0, CE), wp(u1, l1, CE), wp(u0, l1, CE), null, hex(0xc9ccce), [0, -1, 0]); ceil(UE, W1, A0, A1); ceil(W0, UE, A0, L0); ceil(W0, UE, L1, A1); wall(UE, L0, UE, L1, CE, top, nU, TILE);
    for (let l = A0 + 2; l < A1; l += 3) { const p = wp(LH + 2.6, l, CE - 0.03); glow.ob(p[0], p[1], p[2], axU, UP, axN, 0.12, 0.03, 0.9, [1, 1, 1]); }
    for (const l of [L0 + 0.04, L1 - 0.04]) for (let u = 2; u < LH; u += 2.2) { const p = wp(u, l, Math.min(top - 0.35, top - Math.max(0, u - F1) * Math.tan(ANG) + 2.1)); glow.ob(p[0], p[1], p[2], axU, UP, axN, 0.55, 0.05, 0.03, [1, 1, 1]); }
    // balustrade round the opening, with a steel kerb
    for (const l of [L0, L1]) { bar([0, l, top + 0.05], [UE, l, top + 0.05], 0.12, 0.12, STEEL); bar([0, l, top + 1.1], [UE, l, top + 1.1], 0.07, 0.05, STEEL); for (let u = 0; u <= UE + 0.01; u += UE / 7) bar([u, l, top], [u, l, top + 1.1], 0.05, 0.05, STEEL); glass.quad(wp(0, l, top + 0.12), wp(UE, l, top + 0.12), wp(UE, l, top + 1.05), wp(0, l, top + 1.05), null, GL); }
    bar([UE, L0, top + 0.05], [UE, L1, top + 0.05], 0.12, 0.12, STEEL); bar([UE, L0, top + 1.1], [UE, L1, top + 1.1], 0.07, 0.05, STEEL); glass.quad(wp(UE, L0, top + 0.12), wp(UE, L1, top + 0.12), wp(UE, L1, top + 1.05), wp(UE, L0, top + 1.05), null, GL);
    // sign frame over the top landing: EXIT for people on the platform, the platform number for people coming up
    for (const l of [L0, L1]) bar([-0.05, l, top], [-0.05, l, top + 2.95], 0.1, 0.1, DARK); bar([-0.05, L0 - 0.05, top + 2.95], [-0.05, L1 + 0.05, top + 2.95], 0.12, 0.1, DARK); ob(-0.05, (L0 + L1) / 2, top + 2.6, 0.03, 0.27, 0.95, DARK);
    { const p = wp(-0.1, (L0 + L1) / 2, top + 2.6); exitA.panel(p[0], p[1], p[2], -U[0], -U[1], 1.8, 0.48, [0, 0, 1, 1], [1, 1, 1]); const r = wp(0, (L0 + L1) / 2, top + 2.6), k = sites.indexOf(q) / sites.length; platA.panel(r[0], r[1], r[2], U[0], U[1], 1.8, 0.48, [0, 1 - k - 1 / sites.length, 1, 1 - k], [1, 1, 1]); }
    { const p = wp(W1 - 0.03, (L0 + L1) / 2, fl + 2.0); exitA.panel(p[0], p[1], p[2], -U[0], -U[1], 1.8, 0.48, [0, 0, 1, 1], [1, 1, 1]); }
    // the two escalators
    [[DA, true], [DB, false]].forEach(([dc, up]) => {
      const pts = [[0, top], [F1, top], [F1 + Sh, fl], [LH, fl]], cum = [0, F1, F1 + Sl, P];
      for (const sd of [-1, 1]) {
        const l = dc + sd * 0.56, lr = dc + sd * 0.62, A = up ? railUp : railDn;
        for (let i = 0; i < 3; i++) {
          const a = pts[i], b = pts[i + 1]; bar([a[0], l, a[1] - 0.06], [b[0], l, b[1] - 0.06], 0.05, 0.34, STEEL);
          const pa = wp(a[0], lr, a[1] + 1.0), pb = wp(b[0], lr, b[1] + 1.0); solid.bar([pa[0], pa[1] - 0.04, pa[2]], [pb[0], pb[1] - 0.04, pb[2]], 0.08, 0.06, BLACK);
          const w = 0.05, qa = wp(a[0], lr - w, a[1] + 1.0), qb = wp(b[0], lr - w, b[1] + 1.0), qc = wp(b[0], lr + w, b[1] + 1.0), qd = wp(a[0], lr + w, a[1] + 1.0);
          A.quad(qa, qb, qc, qd, [cum[i] / 0.5, 0, cum[i + 1] / 0.5, 1], null, UP);
          glass.quad(wp(a[0], lr, a[1] + 0.12), wp(b[0], lr, b[1] + 0.12), wp(b[0], lr, b[1] + 0.98), wp(a[0], lr, a[1] + 0.98), null, GL);
        }
      }
      bar([F1, dc, top - 0.45], [F1 + Sh, dc, fl - 0.45], 1.25, 0.5, DARK); ob(F1 / 2, dc, top - 0.45, F1 / 2, 0.2, 0.6, DARK);
      ob(-0.15, dc, top + 0.004, 0.3, 0.02, 0.5, hex(0x9b9fa2)); ob(LH + 0.3, dc, fl + 0.004, 0.3, 0.02, 0.5, hex(0x9b9fa2));       // comb plates
    });
    // fill between and beside the pair, sloping with them
    for (const [l, w] of [[(DA + DB) / 2, 0.3], [(L0 + DA - 0.6) / 2, 0.24], [(L1 + DB + 0.6) / 2, 0.24]]) { bar([0, l, top - 0.05], [F1, l, top - 0.05], w, 0.12, STEEL); bar([F1, l, top - 0.05], [F1 + Sh, l, fl - 0.05], w, 0.12, STEEL); }
    esc.push({ q, O, U, N, top, fl, H, Sl, Sh, LH, P });
  }
  scene.traverse(o => { if (o.isMesh && !o.isInstancedMesh && /^(terrain|platforms|ballast|track)/.test(o.name)) for (const m of [].concat(o.material)) cutPit(m); });
  // ---- steps (one instanced mesh for all), with yellow nosings
  const sg = new Acc(); sg.ob(0, -0.11, 0, [1, 0, 0], UP, [0, 0, 1], 0.19, 0.1, 0.5, hex(0x2b2e33)); sg.ob(0.185, -0.012, 0, [1, 0, 0], UP, [0, 0, 1], 0.025, 0.012, 0.5, hex(0xe3b61b)); for (const z of [-0.3, 0, 0.3]) sg.ob(-0.02, -0.003, z, [1, 0, 0], UP, [0, 0, 1], 0.16, 0.004, 0.012, hex(0x6a6f74));
  const NS = Math.round(esc[0].P / STEP), stepsM = new THREE.InstancedMesh(sg.geo(), lampLit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.4 }), 0.4), NS * esc.length * 2);
  stepsM.frustumCulled = false; stepsM.name = 'station-solid steps'; root.add(stepsM);
  const hy = (E, sp, o) => { if (sp < F1) { o[0] = sp; o[1] = 0; } else if (sp < F1 + E.Sl) { const k = sp - F1; o[0] = F1 + k * Math.cos(ANG); o[1] = -k * Math.sin(ANG); } else { o[0] = F1 + E.Sh + sp - F1 - E.Sl; o[1] = -E.H; } return o; };
  const tmp = [0, 0], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Pv = new THREE.Vector3(), One = new THREE.Vector3(1, 1, 1), Yv = new THREE.Vector3(0, 1, 0), Sv = new THREE.Vector3();
  const mk = (A, mat, nm, shadow) => { const m = new THREE.Mesh(A.geo(), mat); m.name = nm; m.castShadow = shadow; m.receiveShadow = true; root.add(m); return m; };
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false }), glassMat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.26, roughness: 0.1, metalness: 0.2, side: THREE.DoubleSide, depthWrite: false });
  mk(solid, lampLit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.3 }), 0.3), 'station-solid escalators', true); mk(glass, glassMat, 'station-solid glass', false); mk(glow, glowMat, 'escalator lights', false);
  const rc = document.createElement('canvas'); rc.width = 256; rc.height = 32; { const g = rc.getContext('2d'); g.fillStyle = '#141414'; g.fillRect(0, 0, 256, 32); g.fillStyle = '#2c2c2e'; for (let x = 0; x < 256; x += 16) g.fillRect(x, 0, 3, 32); g.fillStyle = '#3a3a3c'; g.fillRect(0, 14, 256, 3); }
  const rtU = new THREE.CanvasTexture(rc), rtD = new THREE.CanvasTexture(rc); for (const t of [rtU, rtD]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; }
  mk(railUp, new THREE.MeshStandardMaterial({ map: rtU, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, side: THREE.DoubleSide }), 'escalator handrails up', false);
  mk(railDn, new THREE.MeshStandardMaterial({ map: rtD, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, side: THREE.DoubleSide }), 'escalator handrails down', false);
  const ec = document.createElement('canvas'); ec.width = 256; ec.height = 94; { const g = ec.getContext('2d'); g.fillStyle = '#0a7d3b'; g.fillRect(0, 0, 256, 94); g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(5, 5, 246, 84); g.fillStyle = '#fff'; g.font = 'bold 62px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('EXIT', 128, 50); }
  const pc = document.createElement('canvas'); pc.width = 384; pc.height = 102 * sites.length; { const g = pc.getContext('2d'); sites.forEach((q, i) => { const y = i * 102; g.fillStyle = '#16243f'; g.fillRect(0, y, 384, 102); g.fillStyle = '#fff'; g.font = 'bold 54px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Platform ' + q.ref, 192, y + 54); }); }
  const pt = new THREE.CanvasTexture(pc); pt.colorSpace = THREE.SRGBColorSpace; pt.anisotropy = 8; mk(platA, new THREE.MeshBasicMaterial({ map: pt, toneMapped: false, color: 0xcccccc }), 'escalator platform signs', false);
  const et = new THREE.CanvasTexture(ec); et.colorSpace = THREE.SRGBColorSpace; mk(exitA, new THREE.MeshBasicMaterial({ map: et, toneMapped: false, color: 0xcccccc }), 'escalator exit signs', false);
  // ---- people
  const agents = [], WALK = 1.2, SK = [0xe9c9a8, 0xc99874, 0x8d5a3c, 0xf1d6bd, 0x6a4530], CL = [0x24406e, 0xb3261e, 0xf2f2f2, 0x1d1d1d, 0x3f7d53, 0xf2c200, 0x7b5ea7, 0x8a8d91, 0xe8641b, 0x2b6f8a];
  const len = w => { let s = 0; for (let i = 1; i < w.length; i++) s += Math.hypot(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1]); return s; };
  // each escalator has a standing lane and a walking lane. People are evenly spaced along a lane so nobody overlaps; how many places are filled follows the time of day.
  esc.forEach(E => { for (const [dc, up] of [[DA, true], [DB, false]]) for (const stand of [true, false]) for (let k = 0, n = stand ? 26 : 10; k < n; k++) {
    const lane = (stand ? -1 : 1) * (up ? 1 : -1) * 0.25, v = stand ? SPD : SPD + 0.7, l = dc + lane, um = E.LH + (stand ? 2.2 : 3.2), end = k % 2 ? -5 : 11.6, side = [[um, end, E.fl], [um, l, E.fl], [E.LH, l, E.fl]], plat = [[0, l, E.top], [-6.2, l, E.top]];
    const wA = up ? side : plat.slice().reverse(), wE = up ? plat : side.slice().reverse(), tA = len(wA) / WALK, tR = E.P / v, tE = len(wE) / WALK, C = 14 / WALK + E.P / v + 6.2 / WALK;
    agents.push({ E, up, lane, v, wA, wE, tA, tR, tE, cyc: C, t0: k / n * C + tA, dc, u: ((k * 0.618) % 1) * 0.94 + 0.03, on: true, c: CL[(R() * CL.length) | 0], s: SK[(R() * SK.length) | 0] });
  } });
  const body = new THREE.InstancedMesh(figureBody(), lampLit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), 0.3), agents.length), head = new THREE.InstancedMesh(figureHead(), lampLit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), 0.3), agents.length), col = new THREE.Color();
  agents.forEach((a, i) => { body.setColorAt(i, col.setHex(a.c)); head.setColorAt(i, col.setHex(a.s)); });
  body.castShadow = true; for (const m of [body, head]) { m.frustumCulled = false; m.name = 'escalator people'; root.add(m); }
  const along = (w, d, o) => { for (let i = 1; i < w.length; i++) { const L = Math.hypot(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1]); if (d <= L || i === w.length - 1) { const k = clamp(d / (L || 1), 0, 1); o[0] = w[i - 1][0] + (w[i][0] - w[i - 1][0]) * k; o[1] = w[i - 1][1] + (w[i][1] - w[i - 1][1]) * k; o[2] = w[i - 1][2]; return o; } d -= L; } return o; };
  const Qp = new THREE.Quaternion(), pos = [0, 0, 0], hyo = [0, 0], c0 = esc[0].O; let T = 0, busy = 0.5, seen = null;
  const place = (a, i, t) => {
    const E = a.E; let u, l, y, sc = 1, bob = 0;
    if (t < a.tA) { if (t < 0.3) a.on = a.u < busy; along(a.wA, t * WALK, pos); u = pos[0]; l = pos[1]; y = pos[2]; bob = 1; sc = Math.min(1, t / 0.8); }
    else if (t < a.tA + a.tR) { const sp = (t - a.tA) * a.v, p = a.up ? E.P - sp : sp; hy(E, clamp(p, 0, E.P), hyo); u = hyo[0]; y = E.top + hyo[1]; l = a.dc + a.lane; bob = a.v > SPD + 0.1 ? 1 : 0; }
    else if (t < a.tA + a.tR + a.tE) { const d = t - a.tA - a.tR; along(a.wE, d * WALK, pos); u = pos[0]; l = pos[1]; y = pos[2]; bob = 1; sc = Math.min(1, (a.tE - d) / 0.8); }
    else { sc = 0; a.on = a.u < busy; }
    if (!a.on) sc = 0;
    if (sc <= 0.001) { M.makeScale(0, 0, 0); body.setMatrixAt(i, M); head.setMatrixAt(i, M); return; }
    y += bob * Math.abs(Math.sin(T * 7 + i)) * 0.03; const x = E.O[0] + E.U[0] * u + E.N[0] * l, z = E.O[1] + E.U[1] * u + E.N[1] * l;
    if (a.px != null) { const dx = x - a.px, dz = z - a.pz, d = dx * dx + dz * dz; if (d > 1e-6 && d < 1) a.yaw = Math.atan2(dx, dz); } a.px = x; a.pz = z; Qp.setFromAxisAngle(Yv, a.yaw || 0);      // face the way they move
    Sv.set(sc, sc, sc); M.compose(Pv.set(x, y + 0.68 * sc, z), Qp, Sv); body.setMatrixAt(i, M); M.compose(Pv.set(x, y + 1.52 * sc, z), Qp, Sv); head.setMatrixAt(i, M);
  };
  const update = (dtSim, dtReal) => {
    const k = Math.min(dtSim, dtReal * 3); T += k; busy = level('platform', env.minutes, env.day ?? 3); if (seen == null || Math.abs(env.minutes - seen) > 25) for (const a of agents) a.on = a.u < busy; seen = env.minutes; const near = camera.position.distanceTo(Pv.set(c0[0], esc[0].top, c0[1])) < 700; root.visible = near; if (!near) return;
    const ph = T * SPD / 0.5; rtU.offset.x = ph; rtD.offset.x = -ph;
    glowMat.color.setRGB(1.5 + 1.2 * env.night, 1.5 + 1.2 * env.night, 1.4 + 1.1 * env.night);
    let n = 0;
    for (let j = 0; j < esc.length; j++) {
      const E = esc[j]; Q.setFromAxisAngle(Yv, Math.atan2(-E.U[1], E.U[0])); const sp0 = E.P / NS;
      for (const [dc, up] of [[DA, true], [DB, false]]) for (let i = 0; i < NS; i++) {
        let sp = ((i * sp0 + (up ? -T * SPD : T * SPD)) % E.P + E.P) % E.P, sink = 0; if (sp > E.P - 0.4) sink = (sp - (E.P - 0.4)) / 0.4 * 0.3; else if (sp < 0.4) sink = (0.4 - sp) / 0.4 * 0.3;
        hy(E, sp, hyo); const u = hyo[0], l = dc, x = E.O[0] + E.U[0] * u + E.N[0] * l, z = E.O[1] + E.U[1] * u + E.N[1] * l;
        M.compose(Pv.set(x, E.top + hyo[1] - 0.02 - sink, z), Q, One); stepsM.setMatrixAt(n++, M);
      }
    }
    stepsM.count = n; stepsM.instanceMatrix.needsUpdate = true;
    agents.forEach((a, i) => place(a, i, ((T + a.t0) % a.cyc + a.cyc) % a.cyc)); body.instanceMatrix.needsUpdate = head.instanceMatrix.needsUpdate = true;
  };
  update(0, 0); stepsM.count = NS * esc.length * 2;
  let tris = 0, draws = 0; root.traverse(o => { if (o.isMesh) { draws++; tris += (o.geometry.index ? o.geometry.index.count : 0) / 3 * (o.isInstancedMesh ? o.count : 1); } });
  const blocked = (x, z) => esc.some(E => { const a = x - E.O[0], b = z - E.O[1], u = a * E.U[0] + b * E.U[1], l = a * E.N[0] + b * E.N[1]; return u > -6.5 && u < E.LH + 1.2 && l > 1.1 && l < 5.4; });      // keep standing people out of the opening and off the landing
  return { update, blocked, esc, count: esc.length * 2, people: agents.length, root, draws, tris: Math.round(tris) };
}
