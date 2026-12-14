// The flight deck of the airliners, for sitting in the captain's seat.
// Frame: +z to the nose, +x to the left, the origin is between the two pilots at eye height.
import * as THREE from 'three';
import { tools, mat } from './dash.js';

const KIND = { B738: 'boeing', B77W: 'boeing', B789: 'dream', A320: 'airbus', A21N: 'airbus', A333: 'airbus', A388: 'wide', A359: 'wide', E190: 'regional', DH8D: 'prop' };
const LOOK = {
  boeing: { trim: 0x8f8a7c, panel: 0x77736a, seat: 0x4a4f58, yoke: true }, dream: { trim: 0x6a6f76, panel: 0x4c5056, seat: 0x3a3e46, yoke: true, big: true },
  airbus: { trim: 0x7d8f9c, panel: 0x5d7281, seat: 0x2f4152 }, wide: { trim: 0x8a949b, panel: 0x596670, seat: 0x35424f, big: true },
  regional: { trim: 0x8b8d8c, panel: 0x63676a, seat: 0x3c3f45, yoke: true }, prop: { trim: 0x7c7f80, panel: 0x53575a, seat: 0x3a3b3d, yoke: true },
};
const CW = 1024, CH = 640, AT = { pfd: [0, 0, 320, 320], nd: [320, 0, 320, 320], eng: [640, 0, 320, 320], fms: [0, 330, 200, 250], mcp: [210, 330, 800, 90], ovh: [210, 430, 380, 200] };

export function makeCockpit(type, engines) {
  const g = new THREE.Group(), T = tools(g), L = LOOK[KIND[type]] || LOOK.boeing, w = type === 'DH8D' || type === 'E190' ? 0.98 : L.big || type === 'A333' || type === 'B77W' ? 1.3 : 1.08, px = w * 0.48, out = g.userData;
  const R = mat(L.trim, 0.9), P = mat(L.panel, 0.85), D = mat(0x1d2023, 0.95), K = mat(0x0f1012, 0.6), S = mat(L.seat, 0.95), M = mat(0xb9bec3, 0.35, 0.7), LI = mat(0xa9aca8, 0.95), V = THREE.Vector3;
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH; const c = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; const SC = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, side: THREE.DoubleSide });
  const scr = (k, sw, sh, x, y, z, rx, ry = 0) => { const [a, b, W, H] = AT[k], q = new THREE.PlaneGeometry(sw, sh), u = q.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (a + u.getX(i) * W) / CW, 1 - (b + (1 - u.getY(i)) * H) / CH); const o = T.add(q, SC, x, y, z); o.rotation.set(-rx, Math.PI + ry, 0, 'YXZ'); return o; };
  const quad = (m, a, b, c1, d) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c1, ...d], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); q.computeVertexNormals(); return T.add(q, m); };
  // ---- the main instrument panel, tilted towards the pilots, and the hood above it
  const pz = 0.95, py = -0.44, tilt = 0.2, sz = L.big ? 0.27 : 0.215;
  T.rb(P, w * 2, 0.52, 0.04, 0, py - 0.05, pz + 0.045, 0.01, tilt);
  for (const s of [-1, 1]) for (const [k, i] of [['pfd', 1], ['nd', 0]]) { const x = s * (px + (i - 0.45) * (sz + 0.03) + 0.02); T.rb(K, sz + 0.02, sz + 0.02, 0.02, x, py, pz + 0.012, 0.008, tilt); scr(k, sz, sz, x, py, pz - 0.001, tilt); }
  T.rb(K, sz + 0.02, sz + 0.02, 0.02, 0, py, pz + 0.012, 0.008, tilt); scr('eng', sz, sz, 0, py, pz - 0.001, tilt);
  T.rb(D, w * 1.74, 0.075, 0.07, 0, -0.225, 0.775, 0.02); for (const s of [-1, 1]) { quad(D, [0, -0.19, 0.76], [s * w * 0.86, -0.19, 0.76], [s * w * 0.72, -0.18, 1.08], [0, -0.19, 1.32]); quad(D, [0, -0.7, 1.02], [s * w * 0.95, -0.7, 1.02], [s * w * 0.95, -1.25, 1.0], [0, -1.25, 1.0]); T.rb(D, 0.3, 0.03, 0.14, s * px, -1.02, 0.9, 0.01, -0.7); }
  T.rb(K, 0.92, 0.1, 0.05, 0, -0.245, 0.765, 0.012, 0.12); scr('mcp', 0.84, 0.084, 0, -0.245, 0.737, 0.12);      // the autopilot panel under the hood
  for (let i = 0; i < 5; i++) T.add(new THREE.CylinderGeometry(0.012, 0.014, 0.025, 16), M, 0.3 - i * 0.15, -0.272, 0.727, Math.PI / 2);
  // ---- the middle console: thrust levers, flap lever, two keyboards with screens
  T.prof(P, [[0.92, -0.62], [0.62, -0.66], [0.1, -0.7], [-0.3, -0.72], [-0.3, -1.2], [0.92, -1.2]], 0.42);
  for (const s of [-1, 1]) { const x = s * 0.115; T.rb(K, 0.19, 0.012, 0.25, x, -0.645, 0.7, 0.006, 0.12); const o = scr('fms', 0.17, 0.21, x, -0.634, 0.7, -Math.PI / 2 + 0.12); o.rotation.set(-Math.PI / 2 + 0.12 * -1, 0, Math.PI, 'XYZ'); }
  const N = type === 'A388' ? 4 : engines || 2, lev = out.lev = []; for (let i = 0; i < N; i++) { const a = new THREE.Group(), t = tools(a), x = (i - (N - 1) / 2) * 0.062; a.position.set(x, -0.74, 0.34); t.rb(M, 0.016, 0.17, 0.016, 0, 0.1, 0, 0.004); t.rb(K, 0.05, 0.035, 0.04, 0, 0.19, 0, 0.012); g.add(a); lev.push(a); }
  T.rb(K, 0.26, 0.012, 0.2, 0, -0.685, 0.34, 0.004, 0.06); T.rb(M, 0.014, 0.1, 0.014, -0.17, -0.65, 0.3, 0.004, 0.3); T.rb(LI, 0.05, 0.018, 0.04, -0.17, -0.6, 0.285, 0.006); T.rb(M, 0.014, 0.1, 0.014, 0.17, -0.65, 0.34, 0.004, -0.3); T.rb(K, 0.045, 0.02, 0.05, 0.17, -0.6, 0.355, 0.006);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { T.rb(K, 0.17, 0.012, 0.075, s * 0.1, -0.7, 0.14 - i * 0.1, 0.004, 0.03); for (let j = 0; j < 4; j++) T.add(new THREE.CylinderGeometry(0.008, 0.009, 0.014, 10), M, s * 0.1 + (j - 1.5) * 0.038, -0.69, 0.14 - i * 0.1); }
  // ---- what the pilots hold
  out.hands = []; for (const s of [-1, 1]) {
    if (L.yoke) { const a = new THREE.Group(), t = tools(a), y = -0.5; a.position.set(s * px, y, 0.6); t.bar(K, [0, -0.02, 0.02], [0, -0.55, 0.14], 0.055); t.rb(K, 0.09, 0.07, 0.05, 0, 0, 0, 0.02); for (const q of [-1, 1]) { t.bar(K, [0, 0, 0], [q * 0.13, 0.005, -0.01], 0.032); t.tube(K, [[q * 0.13, 0, -0.01], [q * 0.165, 0.06, -0.015], [q * 0.15, 0.13, -0.02]], 0.016); t.rb(M, 0.014, 0.01, 0.01, q * 0.15, 0.135, -0.03, 0.003); } g.add(a); out.hands.push([a, 'z']); }
    else { const a = new THREE.Group(), t = tools(a), x = s * (w - 0.16); T.rb(P, 0.2, 0.12, 0.5, x, -0.52, 0.36, 0.03); T.add(new THREE.CylinderGeometry(0.045, 0.055, 0.03, 20), K, x, -0.45, 0.42); a.position.set(x, -0.45, 0.42); t.bar(K, [0, 0, 0], [0, 0.07, -0.01], 0.03); t.rb(K, 0.045, 0.11, 0.05, 0, 0.11, -0.012, 0.02, 0.15); t.add(new THREE.CylinderGeometry(0.006, 0.006, 0.01, 10), mat(0xc8201c, 0.5), 0, 0.165, -0.035, 1.2); g.add(a); out.hands.push([a, 's']); T.rb(R, 0.36, 0.015, 0.22, s * px, -0.6, 0.68, 0.006, 0.1); }
  }
  // ---- windows: two in front, two at each side, with posts between them
  const base = [[0, -0.19, 1.32], [w * 0.72, -0.18, 1.08], [w * 0.98, -0.16, 0.55], [w, -0.14, -0.2]], top = [[0, 0.36, 0.9], [w * 0.62, 0.36, 0.72], [w * 0.84, 0.35, 0.36], [w * 0.88, 0.33, -0.2]], mir = (p, s) => [p[0] * s, p[1], p[2]];
  T.bar(R, base[0], top[0], 0.055, 0.05); for (const s of [-1, 1]) {
    for (let i = 1; i < 4; i++) T.bar(R, mir(base[i], s), mir(top[i], s), i === 3 ? 0.12 : 0.085, 0.07);
    for (let i = 0; i < 3; i++) { T.bar(R, mir(base[i], s), mir(base[i + 1], s), 0.06); T.bar(R, mir(top[i], s), mir(top[i + 1], s), 0.07); const a = mir(base[i], s), b = mir(base[i + 1], s); quad(i ? R : D, a, b, [b[0], -0.45, b[2]], [a[0], -0.45, a[2]]); const u = mir(top[i], s), v = mir(top[i + 1], s); quad(LI, u, v, [v[0] * 0.72, 0.5, v[2] - 0.12], [u[0] * 0.72, 0.5, u[2] - 0.2]); }
    quad(LI, [0, 0.5, 0.7], [s * w * 0.45, 0.5, 0.6], [s * w * 0.62, 0.5, -0.3], [0, 0.5, -0.3]); quad(LI, [0, 0.5, -0.3], [s * w * 0.64, 0.5, -0.3], [s * w * 0.75, 0.45, -1.2], [0, 0.5, -1.2]);
    quad(R, [s * w, -0.14, -0.2], [s * w * 0.88, 0.33, -0.2], [s * w * 0.8, 0.45, -1.2], [s * w, -0.14, -1.2]); quad(R, [s * w, -0.14, 0.9], [s * w, -0.14, -1.2], [s * w * 0.95, -1.25, -1.2], [s * w * 0.95, -1.25, 0.9]);
    quad(R, [s * w * 0.88, 0.33, -0.2], [s * w * 0.63, 0.5, -0.3], [s * w * 0.75, 0.45, -1.2], [s * w * 0.8, 0.45, -1.2]);
    T.rb(K, 0.16, 0.03, 0.02, s * w * 0.32, 0.335, 0.79, 0.008, 0.3); T.bar(M, [s * w * 0.86, 0.1, 0.42], [s * w * 0.9, -0.06, 0.45], 0.022);      // sun shades and a handle on the post
    T.rb(P, 0.2, 0.1, 0.9, s * (w - 0.1), -0.6, -0.1, 0.03); for (let i = 0; i < 3; i++) T.rb(K, 0.12, 0.01, 0.12, s * (w - 0.1), -0.547, 0.1 - i * 0.2, 0.004);
    // ---- seats
    const x = s * px; T.rb(S, 0.48, 0.13, 0.46, x, -0.74, -0.06, 0.05, -0.06); T.rb(S, 0.46, 0.72, 0.13, x, -0.36, -0.4, 0.05, -0.14); T.rb(S, 0.26, 0.17, 0.1, x, 0.07, -0.47, 0.04, -0.1); for (const q of [-1, 1]) T.rb(K, 0.06, 0.04, 0.32, x + q * 0.27, -0.5, -0.14, 0.02); T.rb(K, 0.2, 0.4, 0.3, x, -1.0, -0.1, 0.02);
  }
  T.rb(D, w * 2, 0.04, 2.2, 0, -1.25, -0.1, 0.01); T.rb(LI, w * 2, 1.8, 0.04, 0, -0.4, -1.2, 0.01); T.rb(R, 0.6, 1.55, 0.03, 0, -0.5, -1.17, 0.02); T.rb(M, 0.03, 0.1, 0.03, 0.23, -0.5, -1.14, 0.008);
  // ---- switches overhead
  { const o = scr('ovh', 0.66, 0.78, 0, 0.452, 0.2, 0); o.rotation.set(Math.PI / 2 - 0.08, 0, Math.PI); T.rb(P, 0.74, 0.04, 0.86, 0, 0.485, 0.2, 0.012, -0.08); for (let i = 0; i < 7; i++) for (let j = 0; j < 6; j++) if ((i * 5 + j * 3) % 4) T.rb((i + j) % 3 ? M : K, 0.012, 0.02, 0.012, -0.27 + j * 0.108, 0.437 + (0.45 - i * 0.1 - 0.2) * -0.02, -0.1 + i * 0.1, 0.003); }
  // ---- the pictures on the screens
  const box = (k, f) => { const [x, y, W, H] = AT[k]; c.save(); c.beginPath(); c.rect(x, y, W, H); c.clip(); c.translate(x, y); c.fillStyle = '#05070a'; c.fillRect(0, 0, W, H); f(W, H); c.restore(); }, txt = (t, x, y, s = 18, col = '#fff', al = 'center', b = '') => { c.fillStyle = col; c.font = `${b} ${s}px Arial`; c.textAlign = al; c.textBaseline = 'middle'; c.fillText(t, x, y); };
  box('ovh', (W, H) => { c.fillStyle = '#3b4146'; c.fillRect(0, 0, W, H); const n = ['FUEL', 'ELEC', 'HYD', 'AIR', 'ICE', 'LIGHTS', 'OXYGEN', 'CABIN', 'ENGINE', 'WIPER', 'FIRE', 'RADIO']; for (let i = 0; i < 12; i++) { const x = (i % 4) * W / 4 + 3, y = (i / 4 | 0) * H / 3 + 3; c.fillStyle = i === 10 ? '#5a2320' : '#262b2f'; c.fillRect(x, y, W / 4 - 6, H / 3 - 6); txt(n[i], x + W / 8 - 3, y + 8, 10, '#dfe4e6'); for (let j = 0; j < 8; j++) { c.fillStyle = (i * 7 + j * 3) % 5 === 0 ? '#58d36b' : (i + j) % 7 === 0 ? '#e8a33a' : '#11161a'; c.fillRect(x + 8 + (j % 4) * 20, y + 20 + (j / 4 | 0) * 19, 14, 11); } } });
  out.draw = q => {
    const k = Math.round(q.v * 1.944), ft = Math.round(q.alt * 3.281 / 10) * 10, hd = Math.round((180 - q.yaw * 57.2958 + 720) % 360) % 360, rd = 57.2958, nm = 1852;
    box('pfd', (W, H) => { // speed, horizon, height, heading
      c.save(); c.beginPath(); c.roundRect(66, 46, 172, 200, 16); c.clip(); c.translate(152, 146); c.rotate(-q.bank); const d = q.pitch * rd * 6.5; c.fillStyle = '#2f86d8'; c.fillRect(-260, -420 + d, 520, 420); c.fillStyle = '#8a5a2b'; c.fillRect(-260, d, 520, 420); c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(-260, d); c.lineTo(260, d); for (let i = -20; i <= 20; i += 5) if (i) { const l = i % 10 ? 14 : 30; c.moveTo(-l, d - i * 6.5); c.lineTo(l, d - i * 6.5); } c.stroke(); c.restore();
      c.fillStyle = '#05070a'; c.strokeStyle = '#ffe04a'; c.lineWidth = 3; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(152 + s * 62, 146); c.lineTo(152 + s * 24, 146); c.lineTo(152 + s * 24, 156); c.stroke(); } c.fillRect(148, 142, 8, 8);
      const tape = (x, w0, v, st, px1, right) => { c.save(); c.beginPath(); c.rect(x, 40, w0, 212); c.clip(); c.fillStyle = '#23292f'; c.fillRect(x, 40, w0, 212); for (let a = Math.floor(v / st - 5) * st; a < v + st * 6; a += st) if (a >= 0) txt(a, x + w0 / 2, 146 + (v - a) * px1, 14, '#cfd6da'); c.restore(); c.fillStyle = '#000'; c.strokeStyle = '#fff'; c.lineWidth = 2; c.fillRect(x, 131, w0, 30); c.strokeRect(x, 131, w0, 30); txt(v, x + w0 / 2, 147, right ? 17 : 20, '#7cf08a', 'center', 'bold'); };
      tape(6, 52, k, 20, 1.6); tape(246, 60, ft, 200, 0.16, true); txt('AUTOPILOT', 152, 22, 16, '#7cf08a', 'center', 'bold'); txt('kt', 32, 266, 13, '#9fb0ba'); txt('ft', 276, 266, 13, '#9fb0ba'); txt(String(hd).padStart(3, '0') + '°', 152, 284, 24, '#fff', 'center', 'bold'); txt((q.vs >= 0 ? '+' : '') + Math.round(q.vs * 196.85 / 50) * 50 + ' ft/min', 152, 308, 13, '#9fb0ba'); });
    box('nd', (W, H) => { // the map: railway lines, stations and the airport, with the nose up
      const s = 130 / 9000, cx = W / 2, cy = 215, co = Math.cos(q.yaw), si = Math.sin(q.yaw), X = (x, z) => { const a = x - q.x, b = z - q.z; return [cx - (a * co - b * si) * s, cy - (a * si + b * co) * s]; };
      c.lineWidth = 3; for (const l of q.lines || []) { c.strokeStyle = l[1]; for (const p of l[2]) { c.beginPath(); let on = false; for (const e of p) { const [u, v] = X(e[0], e[1]); if (u < -80 || u > W + 80 || v < -80 || v > H + 80) { on = false; continue; } on ? c.lineTo(u, v) : c.moveTo(u, v); on = true; } c.stroke(); } }
      c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.arc(cx, cy, 130, 0, 7); c.stroke(); for (let a = 0; a < 360; a += 30) { const t = (a - hd) / rd; txt(a / 10 || 'N', cx + Math.sin(t) * 145, cy - Math.cos(t) * 145, 14); } { const [u, v] = X(8300, -8300); c.strokeStyle = '#4fd0ff'; c.beginPath(); c.arc(u, v, 7, 0, 7); c.stroke(); txt('BNE', u + 10, v - 10, 13, '#4fd0ff', 'left'); }
      if (q.to) { const [u, v] = X(q.to.x, q.to.z); c.strokeStyle = '#ff7cf0'; c.lineWidth = 3; c.beginPath(); c.moveTo(cx, cy); c.lineTo(u, v); c.stroke(); txt(q.to.name, W / 2, 306, 17, '#ff7cf0', 'center', 'bold'); } else txt(q.place || '', W / 2, 306, 17, '#fff', 'center', 'bold');
      c.fillStyle = '#ffe04a'; c.beginPath(); c.moveTo(cx, cy - 12); c.lineTo(cx + 9, cy + 9); c.lineTo(cx, cy + 4); c.lineTo(cx - 9, cy + 9); c.fill(); txt(q.clock, 8, 14, 15, '#7cf08a', 'left'); });
    box('eng', (W, H) => { const n = Math.min(N, 4); for (let i = 0; i < n; i++) { const x = W * (i + 0.5) / n, r0 = n > 2 ? 34 : 52, p = 20 + q.power * 76; c.strokeStyle = '#56626b'; c.lineWidth = 5; c.beginPath(); c.arc(x, 80, r0, 0.2, 3.9); c.stroke(); c.strokeStyle = '#7cf08a'; c.beginPath(); c.arc(x, 80, r0, 0.2, 0.2 + 3.7 * p / 100); c.stroke(); txt(p.toFixed(1), x, 80, n > 2 ? 18 : 24, '#fff', 'center', 'bold'); txt(type === 'DH8D' ? 'TRQ' : 'N1', x, 140, 13, '#9fb0ba'); } txt('FLAPS ' + Math.round(q.flap * 30), W * 0.28, 190, 18, '#7cf08a'); txt(q.gear > 0.95 ? 'GEAR DOWN' : q.gear < 0.05 ? 'GEAR UP' : 'GEAR', W * 0.72, 190, 18, q.gear > 0.95 ? '#7cf08a' : q.gear < 0.05 ? '#9fb0ba' : '#ffb13a'); txt('FUEL ' + (type === 'DH8D' ? '3.1' : L.big ? '61.4' : '9.8') + ' t', W / 2, 232, 18); txt('OUTSIDE ' + q.temp, W / 2, 268, 16, '#cfd6da'); });
    box('fms', (W, H) => { c.fillStyle = '#2a2f33'; c.fillRect(0, 0, W, H); c.fillStyle = '#061018'; c.fillRect(16, 10, W - 32, 92); txt('ROUTE', W / 2, 24, 13, '#fff'); txt(q.to ? q.to.name.slice(0, 18) : q.real || '', W / 2, 48, 13, '#ff7cf0'); txt(`${k} KT  ${ft} FT`, W / 2, 74, 13, '#7cf08a'); for (let i = 0; i < 40; i++) { c.fillStyle = '#4b5359'; c.fillRect(14 + (i % 8) * 22, 112 + (i / 8 | 0) * 26, 17, 20); } });
    box('mcp', (W, H) => { c.fillStyle = '#4e555b'; c.fillRect(0, 0, W, H); [['SPEED', k], ['HEADING', String(hd).padStart(3, '0')], ['AUTO', 'ON'], ['HEIGHT', ft], ['CLIMB', Math.round(q.vs * 196.85 / 100) * 100]].forEach(([a, b], i) => { const x = 80 + i * 160; txt(a, x, 12, 14, '#e6eaec'); c.fillStyle = '#080502'; c.fillRect(x - 52, 22, 104, 32); txt(b, x, 39, 26, '#ffb13a', 'center', 'bold'); }); });
    tex.needsUpdate = true; for (const l of lev) l.rotation.x = -0.5 + q.power * 1.0; for (const [a, m] of out.hands) { if (m === 'z') { a.rotation.z = q.roll * 1.6; a.rotation.x = -q.pull * 0.12; } else { a.rotation.z = q.roll * 0.5; a.rotation.x = -q.pull * 0.3; } }
  };
  out.eye = [px, 0, 0]; out.w = w;
  g.traverse(o => { o.frustumCulled = false; if (o.material?.isMeshStandardMaterial) o.material.envMapIntensity = 0.45; }); return g;
}

// a passenger's window: the wall with one opening, seen from the seat beside it. The wall stands at x = 0 and the passenger at x < 0.
export function makeWindow() {
  const g = new THREE.Group(), T = tools(g), W = mat(0x9c9d9a, 0.95), s = new THREE.Shape(), h = new THREE.Path(), rr = (p, w, t, r) => { p.moveTo(-w + r, -t); p.lineTo(w - r, -t); p.quadraticCurveTo(w, -t, w, -t + r); p.lineTo(w, t - r); p.quadraticCurveTo(w, t, w - r, t); p.lineTo(-w + r, t); p.quadraticCurveTo(-w, t, -w, t - r); p.lineTo(-w, -t + r); p.quadraticCurveTo(-w, -t, -w + r, -t); };
  s.moveTo(-1.6, -1.1); s.lineTo(1.6, -1.1); s.lineTo(1.6, 0.9); s.lineTo(-1.6, 0.9); s.closePath(); for (const x of [-0.53, 0, 0.53]) { const q = new THREE.Path(); rr(q, 0.135, 0.185, 0.11); q.curves.forEach(c => { for (const k of ['v0', 'v1', 'v2']) if (c[k]) c[k].x += x; }); q.currentPoint.x += x; s.holes.push(q); }
  const e = new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.015, bevelSegments: 3, curveSegments: 12 }); e.rotateY(Math.PI / 2); T.add(e, W); T.rb(mat(0x2f3f58, 0.95), 0.5, 0.75, 0.12, -0.3, -0.45, 0.62, 0.05, 0.12); T.rb(mat(0x2f3f58, 0.95), 0.32, 0.2, 0.11, -0.3, 0.0, 0.66, 0.05, 0.12);
  g.traverse(o => { o.frustumCulled = false; if (o.material) o.material.envMapIntensity = 0.4; }); return g;
}
