// Brisbane's buses, painted from photographs: the 12.5 m city bus (white and blue with a yellow front), the blue and the maroon CityGlider,
// the 18 m articulated bus, and the 24.4 m Brisbane Metro with three cars. Articulated buses bend: every rear car is pulled along by the one in front.
import * as THREE from 'three';
import { pick, settle, LITE } from './device.js';

const PX = 64, RH = 208, BL = '#1f5fae', YE = '#f5b81c', GLASS = '#11161b', WHITE = '#f3f5f6', BLACK = '#15181b';
// L = length of the front car, tail = what is pulled behind it, cars = [texture, length, wheels]; heights and widths in metres
export const BUS = {
  std: { L: 12.5, tail: 0, w: 2.5, h: 3.12, cars: [['std', 12.5, [4.35, -2.35]]], door: [0.75, 5.6], face: 'std' },
  glider: { L: 12.5, tail: 0, w: 2.5, h: 3.12, cars: [['glider', 12.5, [4.35, -2.35]]], door: [0.75, 5.6], face: 'glider' },
  maroon: { L: 12.5, tail: 0, w: 2.5, h: 3.12, cars: [['maroon', 12.5, [4.35, -2.35]]], door: [0.75, 5.6], face: 'maroon' },
  bendy: { L: 10.3, tail: 7.7, w: 2.5, h: 3.12, cars: [['bendyF', 10.3, [3.2, -2.6]], ['bendyR', 6.7, [-4.1]]], door: [0.75, 5.2], face: 'std' },
  metro: { L: 9.5, tail: 14.9, w: 2.55, h: 3.3, cars: [['metroF', 9.5, [2.1, -3.1]], ['metroM', 6.4, [-4.3]], ['metroR', 6.5, [-3.4]]], door: [5.4], face: 'metro' },
};
const GAP = 1.0;      // length of a bellows
const CELL = {};      // texture cells: [x, y, width, height]
{ let y = 0; const two = (n, L) => { const w = Math.round(L * PX); CELL[n + 'L'] = [0, y, w, RH]; CELL[n + 'R'] = [w + 8, y, w, RH]; y += RH + 4; };
  two('std', 12.5); two('glider', 12.5); two('maroon', 12.5); two('bendyF', 10.3); two('bendyR', 6.7); two('metroF', 9.5); two('metroM', 6.4); two('metroR', 6.5);
  ['std', 'glider', 'maroon', 'metro'].forEach((n, i) => { CELL[n + 'A'] = [i * 336, y, 160, RH]; CELL[n + 'Z'] = [i * 336 + 168, y, 160, RH]; });
  ['#f3f5f6', '#15181b', '#8b9196', '#f5b81c', '#1f5fae', '#c4c8cb', '#2a2d30', '#e9dfc0'].forEach((c, i) => { CELL['c' + i] = [1380 + i * 70, y, 60, 60, c]; }); }
const WH = 0, BK = 1, GR = 2, YL = 3, BU = 4, LG = 5, TY = 6;

function atlas() {
  const s = pick(1, 0.5, 0.5), mk = (s) => { const c = document.createElement('canvas'); c.width = c.height = 2048 * s; const g = c.getContext('2d'); g.scale(s, s); return [c, g]; }, [c1, g] = mk(s), [c2, e] = mk(LITE ? s / 2 : s);
  g.fillStyle = WHITE; g.fillRect(0, 0, 2048, 2048); e.fillStyle = '#000'; e.fillRect(0, 0, 2048, 2048);
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const side = (name, L, right, f) => {       // f draws with x from the front of the car in metres and y up from the road
    const [X, Y, Wd] = CELL[name + (right ? 'R' : 'L')]; for (const k of [g, e]) { k.save(); k.beginPath(); k.rect(X, Y, Wd, RH); k.clip(); }
    const mx = (x, w = 0) => right ? X + (L - x - w) * PX : X + x * PX, my = y => Y + RH - y * PX;
    const A = {
      right, L, box: (x, y, w, h, c, k = g) => { k.fillStyle = c; k.fillRect(mx(x, w), my(y + h), w * PX, h * PX); },
      poly: (pts, c, k = g) => { k.fillStyle = c; k.beginPath(); pts.forEach((p, i) => i ? k.lineTo(mx(p[0]), my(p[1])) : k.moveTo(mx(p[0]), my(p[1]))); k.fill(); },
      line: (pts, c, w, dash) => { g.strokeStyle = c; g.lineWidth = w * PX; g.setLineDash(dash || []); g.lineCap = 'round'; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(mx(p[0]), my(p[1])) : g.moveTo(mx(p[0]), my(p[1]))); g.stroke(); g.setLineDash([]); },
      text: (t, x, y, h, c, font = 'italic bold') => { g.fillStyle = c; g.font = `${font} ${h * PX}px "Trebuchet MS", Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, mx(x), my(y)); },
      arch: xs => { for (const x of xs) { g.fillStyle = BLACK; g.beginPath(); g.arc(mx(x), my(0.5), 0.6 * PX, 0, 7); g.fill(); } },
      // a row of windows; the light inside and the passengers' heads show at night
      glass: (x, y, w, h, n) => {
        A.box(x, y, w, h, GLASS); const gr = g.createLinearGradient(0, my(y + h), 0, my(y)); gr.addColorStop(0, 'rgba(120,150,170,.32)'); gr.addColorStop(0.5, 'rgba(60,80,95,.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(mx(x, w), my(y + h), w * PX, h * PX);
        A.box(x + 0.06, y + 0.08, w - 0.12, h - 0.16, '#b9a67c', e); A.box(x + 0.06, y + h - 0.22, w - 0.12, 0.1, '#fff3d2', e);
        for (let k = 0; k < w / 0.55; k++) if (rnd() < 0.6) { const q = x + 0.3 + k * 0.55, u = 0.28 + rnd() * 0.12; if (q > x + w - 0.2) break; e.fillStyle = '#1a1511'; e.beginPath(); e.arc(mx(q), my(y + u + 0.12), 0.12 * PX, 0, 7); e.fill(); A.box(q - 0.19, y, 0.38, u, '#1f1a16', e); A.box(q - 0.1, y + 0.1, 0.2, u, 'rgba(90,80,72,.35)'); }
        for (let i = 1; i < n; i++) { A.box(x + i * w / n - 0.025, y, 0.05, h, '#0a0d10'); A.box(x + i * w / n - 0.03, y, 0.06, h, '#000', e); }
      },
      door: (x, w, y0, y1, chev) => { A.box(x, y0, w, y1 - y0, '#1a1f24'); for (const q of [x + 0.07, x + w / 2 + 0.03]) { A.box(q, y0 + 0.12, w / 2 - 0.1, y1 - y0 - 0.24, '#2c3a44'); A.box(q, y0 + 0.12, w / 2 - 0.1, y1 - y0 - 0.24, '#c9b88e', e); if (chev) for (let y = y0 + 0.35; y < y1 - 0.4; y += 0.3) A.line([[q + 0.05, y], [q + w / 4 - 0.05, y + 0.14], [q + w / 2 - 0.15, y]], YE, 0.055); } if (!chev) { A.box(x - 0.03, y0, 0.04, y1 - y0, YE); A.box(x + w, y0, 0.04, y1 - y0, YE); } },
    };
    f(A); g.restore(); e.restore();
  };
  const seam = (A, y) => { for (let x = 1.1; x < A.L; x += 1.35) A.box(x, y, 0.012, 0.62, 'rgba(0,0,0,.22)'); A.box(0, y + 0.62, A.L, 0.012, 'rgba(0,0,0,.2)'); };
  const city = (L, doors, wheels, look, o = {}) => A => {      // the city bus body
    A.box(0, 0, L, 3.3, WHITE); if (look === 'std') { A.box(0, 0.3, L, 0.55, BL); } else {
      const [c1, c2, c3] = look === 'glider' ? ['#79c3ee', '#2c6fd0', '#ffffff'] : ['#8d2340', '#5b1230', '#e7c9cf']; A.box(0, 0, L, 3.3, c1);
      const wave = (y0, a, c, w) => { const p = []; for (let x = 0; x <= L; x += 0.25) p.push([x, y0 + a * Math.sin(x * 0.62 + 0.4)]); if (w) A.line(p, c, w); else A.poly([[0, 0], ...p, [L, 0]], c); };
      wave(1.0, 0.34, c2); wave(1.1, 0.36, c3, 0.12); wave(0.82, 0.3, c1, 0.16); }
    seam(A, 0.42); A.glass(o.rear ? 0.1 : A.right ? 0.35 : 1.9, 1.42, L - (o.rear ? 0.75 : A.right ? 1.5 : 3.0) - (o.join ? -0.9 : 0), 1.12, Math.round((L - 2.5) / 1.45));
    A.box(0, 2.62, L, 0.05, 'rgba(0,0,0,.18)');
    if (look === 'std') { if (!o.join) { const b = L - 1.15; A.poly([[b, 0.85], [L, 0.85], [L, 2.5], [b + 0.5, 1.9]], '#2f9e8f'); A.poly([[b + 0.35, 0.85], [L, 0.85], [L, 1.75], [b + 0.8, 1.45]], '#e8842c'); } if (!o.rear) A.text('Transport for Brisbane', L * 0.62, 2.83, 0.17, '#24435f', 'bold'); }
    else A.text('CityGlider', A.right ? L * 0.55 : 9.25, 1.98, 0.6, '#ffffff');
    A.arch(wheels.map(z => L / 2 - z)); if (!A.right) for (const d of doors) A.door(d, 1.25, 0.34, 2.56); if (A.right && !o.rear) { A.box(0.5, 1.25, 0.95, 1.2, GLASS); A.box(0.55, 1.3, 0.85, 1.1, '#6d6550', e); }
    if (!o.join) { A.box(L - 0.75, 0.62, 0.62, 0.5, '#39414a'); for (let i = 0; i < 5; i++) A.box(L - 0.75, 0.67 + i * 0.09, 0.62, 0.03, '#15191d'); }
  };
  const metro = (L, doors, wheels, part, axle) => A => {
    A.box(0, 0, L, 3.5, '#14171b'); A.box(0, 0, L, 0.52, WHITE); A.box(0, 0.52, L, 0.17, '#1d56b4'); A.box(0, 2.98, L, 0.09, '#e9dfc0'); A.box(0, 3.07, L, 0.4, '#1b1f24');
    A.glass(0.1, 1.15, L - 0.2, 1.62, Math.round(L / 1.6)); const p = []; for (let x = 0; x <= L; x += 0.15) p.push([x, 1.75 + 0.5 * Math.sin(x * 1.1 + part) * Math.sin(x * 0.31 + part * 2)]); A.line(p, '#e8b93a', 0.028, [3, 5]);
    if (part === 0) { A.box(1.05, 2.0, 1.75, 0.36, '#1f62c4'); A.text('Brisbane Metro', 1.92, 2.18, 0.24, '#ffffff', 'bold'); if (A.right) { A.box(0.45, 1.2, 0.55, 1.5, GLASS); } else A.box(0.35, 0.45, 0.62, 2.3, '#252c33'); }
    A.arch(axle ?? wheels.map(z => L / 2 - z)); if (!A.right) for (const d of doors) A.door(d, 1.35, 0.36, 2.72, true);
  };
  const both = (n, L, f) => { side(n, L, false, f); side(n, L, true, f); };
  both('std', 12.5, city(12.5, BUS.std.door, BUS.std.cars[0][2], 'std')); both('glider', 12.5, city(12.5, BUS.std.door, BUS.std.cars[0][2], 'glider')); both('maroon', 12.5, city(12.5, BUS.std.door, BUS.std.cars[0][2], 'maroon'));
  both('bendyF', 10.3, city(10.3, BUS.bendy.door, BUS.bendy.cars[0][2], 'std', { join: true })); both('bendyR', 6.7, city(6.7, [1.2], [6.7 / 2 - 4.1], 'std', { rear: true }));
  both('metroF', 9.5, metro(9.5, [5.4], BUS.metro.cars[0][2], 0)); both('metroM', 6.4, metro(6.4, [1.6], [], 1, [4.3])); both('metroR', 6.5, metro(6.5, [0.9], [], 2, [3.4]));
  // ---- fronts and backs, 160 x 208 for 2.5 x 3.25 m
  const end = (n, f) => { const [X, Y, Wd] = CELL[n]; for (const k of [g, e]) { k.save(); k.beginPath(); k.rect(X, Y, Wd, RH); k.clip(); k.translate(X, Y); } f((x, y, w, h, c, k = g) => { k.fillStyle = c; k.fillRect(x, y, w, h); }, g, e); g.restore(); e.restore(); };
  const rr = (k, x, y, w, h, r, c) => { k.fillStyle = c; k.beginPath(); k.roundRect(x, y, w, h, r); k.fill(); };
  for (const [n, mask, low, roof] of [['std', YE, BL, YE], ['glider', '#79c3ee', '#2c6fd0', '#79c3ee'], ['maroon', '#a23a55', '#5b1230', '#8d2340']]) {
    end(n + 'A', (B, k) => { B(0, 0, 160, RH, mask); B(0, 168, 160, 40, low); rr(k, 8, 4, 144, 138, 16, '#0f1418'); const gr = k.createLinearGradient(0, 40, 160, 140); gr.addColorStop(0, '#3d4f5c'); gr.addColorStop(0.5, '#1d262d'); gr.addColorStop(1, '#31414c'); rr(k, 13, 40, 134, 98, 12, gr); B(44, 33, 72, 7, '#f1d21a'); k.fillStyle = '#111'; k.font = 'bold 6px Arial'; k.textAlign = 'center'; k.fillText('PLEASE HAIL DRIVER', 80, 39); k.strokeStyle = '#0b0e10'; k.lineWidth = 3; k.beginPath(); k.moveTo(80, 138); k.lineTo(38, 92); k.moveTo(84, 138); k.lineTo(126, 100); k.stroke(); B(116, 62, 20, 58, 'rgba(20,24,28,.85)'); k.fillStyle = '#8a6b54'; k.beginPath(); k.arc(126, 70, 8, 0, 7); k.fill(); B(60, 182, 40, 11, '#e9ecec'); k.fillStyle = '#1b3f2a'; k.font = 'bold 9px Arial'; k.fillText('XQ 25HL', 80, 191); k.fillStyle = n === 'std' ? '#10315c' : '#fff'; k.font = 'italic bold 13px "Trebuchet MS"'; k.fillText(n === 'std' ? 'Brisbane' : 'CityGlider', 80, 160); for (const x of [8, 122]) rr(k, x, 147, 30, 13, 6, '#20262b'); });
    end(n + 'Z', (B, k, em) => { B(0, 0, 160, RH, n === 'std' ? WHITE : mask); B(0, 160, 160, 48, low); if (n === 'std') { k.fillStyle = '#2f9e8f'; k.beginPath(); k.moveTo(0, 160); k.lineTo(160, 160); k.lineTo(160, 95); k.fill(); k.fillStyle = '#e8842c'; k.beginPath(); k.moveTo(60, 160); k.lineTo(160, 160); k.lineTo(160, 122); k.fill(); } rr(k, 20, 22, 120, 44, 8, GLASS); rr(em, 22, 24, 116, 40, 8, '#93835f'); B(24, 92, 112, 50, '#59616a'); for (let y = 95; y < 140; y += 6) B(26, y, 108, 3, '#23282d'); B(58, 180, 44, 11, '#e9ecec'); for (const x of [5, 143]) { B(x, 108, 12, 34, '#8f1414'); B(x, 96, 12, 11, '#d98a1c'); } });
  }
  end('metroA', (B, k) => { B(0, 0, 160, RH, '#14171b'); k.fillStyle = '#1f62c4'; k.beginPath(); k.moveTo(0, 60); k.quadraticCurveTo(14, 150, 34, 158); k.lineTo(126, 158); k.quadraticCurveTo(146, 150, 160, 60); k.lineTo(160, 190); k.lineTo(0, 190); k.fill(); B(0, 0, 160, 5, '#e9dfc0'); k.fillStyle = WHITE; k.beginPath(); k.moveTo(0, 208); k.lineTo(0, 172); k.quadraticCurveTo(80, 196, 160, 172); k.lineTo(160, 208); k.fill(); const gr = k.createLinearGradient(0, 44, 160, 150); gr.addColorStop(0, '#42525e'); gr.addColorStop(0.5, '#1a2228'); gr.addColorStop(1, '#34444f'); k.fillStyle = gr; k.beginPath(); k.moveTo(10, 46); k.lineTo(150, 46); k.quadraticCurveTo(146, 140, 122, 152); k.lineTo(38, 152); k.quadraticCurveTo(14, 140, 10, 46); k.fill(); B(104, 78, 20, 46, 'rgba(16,20,24,.85)'); k.fillStyle = '#8a6b54'; k.beginPath(); k.arc(114, 80, 8, 0, 7); k.fill(); k.fillStyle = '#fff'; k.font = 'bold 12px Arial'; k.textAlign = 'center'; k.fillText('METRO', 80, 172); B(62, 190, 36, 10, '#f5f7f7'); });
  end('metroZ', (B, k, em) => { B(0, 0, 160, RH, '#14171b'); B(0, 0, 160, 5, '#e9dfc0'); rr(k, 14, 30, 132, 66, 10, GLASS); rr(em, 16, 32, 128, 62, 10, '#93835f'); B(0, 164, 160, 12, '#1d56b4'); B(0, 176, 160, 32, WHITE); k.fillStyle = '#fff'; k.font = 'bold 18px Arial'; k.textAlign = 'center'; k.fillText('METRO', 80, 124); for (const x of [6, 142]) B(x, 104, 12, 44, '#8f1414'); });
  for (let i = 0; i < 8; i++) { const q = CELL['c' + i]; g.fillStyle = q[4]; g.fillRect(q[0], q[1], q[2], q[3]); }
  return [c1, c2].map(c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; settle(t); return t; });
}

// ---- shape
class G { constructor() { this.p = []; this.n = []; this.u = []; this.i = []; }
  uv(cell, a, b) { const q = CELL[cell]; return [(q[0] + a * q[2]) / 2048, 1 - (q[1] + (1 - b) * q[3]) / 2048]; }
  grid(nu, nv, f, uv, flip) { const o = this.p.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { this.p.push(...f(i / nu, j / nv)); this.u.push(...uv(i / nu, j / nv)); this.n.push(0, 0, 0); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; flip ? this.i.push(a, c, b, b, c, d) : this.i.push(a, b, c, b, d, c); } }
  box(x, y, z, sx, sy, sz, c, r = 0) { const uv = () => this.uv('c' + c, 0.5, 0.5), g = new THREE.BoxGeometry(sx, sy, sz); if (r) g.rotateY(r); g.translate(x, y, z); this.add(g, uv()); }
  add(g, uv) { const o = this.p.length / 3, P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i)); this.u.push(uv[0], uv[1]); } for (const i of g.index.array) this.i.push(o + i); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i); g.computeVertexNormals(); return g; }
}
function car(B, k) {      // one car of a bus. Front car: centred on 0. Cars behind: they hang at 0 and reach backwards.
  const [tex, L, wheels] = B.cars[k], g = new G(), hw = B.w / 2, H = B.h, met = B.face === 'metro', first = k === 0, last = k === B.cars.length - 1, z1 = first ? L / 2 : 0, z0 = z1 - L, low = 0.3, sh = 0.3;
  const lean = y => first ? (met ? 0.42 : 0.2) * Math.max(0, (y - 1.1) / (H - 1.1)) ** 1.6 + (y < 0.6 ? (0.6 - y) * 0.25 : 0) : 0, bulge = x => first ? (met ? 0.5 : 0.3) * Math.abs(x / hw) ** 3 : 0;
  const prof = t => t < 0.75 ? [hw, low + (H - sh - low) * t / 0.75] : (a => [hw - sh * (1 - Math.cos(a)), H - sh + sh * Math.sin(a)])((t - 0.75) * 4 * Math.PI / 2);      // side, then the rounded edge of the roof
  for (const s of [-1, 1]) g.grid(6, 10, (a, b) => { const [x, y] = prof(b), zf = z1 - lean(y) - bulge(x), z = zf + (z0 - zf) * a; return [s * x, y, z]; }, (a, b) => { const [, y] = prof(b); return g.uv(tex + (s > 0 ? 'L' : 'R'), s > 0 ? a : 1 - a, y / 3.25); }, s < 0);
  g.grid(4, 4, (a, b) => { const x = (a * 2 - 1) * (hw - sh), zf = z1 - lean(H) - bulge(x); return [x, H + 0.03 * (1 - (a * 2 - 1) ** 2), zf + (z0 - zf) * b]; }, () => g.uv('c' + (met ? BK : WH), 0.5, 0.5), false);
  const face = (cell, z, inv) => g.grid(8, 10, (a, b) => { const [pw, y] = prof(b), x = (a * 2 - 1) * pw * (inv ? -1 : 1); return [x, y, inv ? z : z - lean(y) - bulge(x)]; }, (a, b) => { const [pw, y] = prof(b), x = (a * 2 - 1) * pw; return g.uv(cell, inv ? 0.5 + x / B.w * 0.98 : 0.5 + x / B.w * 0.98, y / 3.25); }, false);
  if (first) face(B.face + 'A', z1, false); else { g.box(0, 1.7, z1, B.w - 0.06, H - 0.6, 0.06, BK); }
  if (last) { face(B.face + 'Z', z0, true); g.box(0, 0.42, z0 - 0.03, B.w - 0.1, 0.24, 0.1, met ? WH : BU); } else g.box(0, 1.7, z0, B.w - 0.06, H - 0.6, 0.06, BK);
  g.box(0, 0.36, (z0 + z1) / 2, B.w - 0.12, 0.2, L - 0.7, TY);      // floor
  for (const z of wheels) for (const s of [-1, 1]) { const t = new THREE.CylinderGeometry(0.49, 0.49, 0.3, 16); t.rotateZ(Math.PI / 2); t.translate(s * (hw - 0.14), 0.49, z); g.add(t, g.uv('c' + TY, 0.5, 0.5)); const r = new THREE.CylinderGeometry(0.27, 0.27, 0.04, 10); r.rotateZ(Math.PI / 2); r.translate(s * (hw + 0.005), 0.49, z); g.add(r, g.uv('c' + (met ? BK : LG), 0.5, 0.5)); const n = new THREE.CylinderGeometry(0.1, 0.12, 0.08, 8); n.rotateZ(Math.PI / 2); n.translate(s * (hw + 0.02), 0.49, z); g.add(n, g.uv('c' + GR, 0.5, 0.5)); }
  const zc = (z0 + z1) / 2; if (met) { g.box(0, H + 0.1, zc, B.w - 0.7, 0.2, L - 1.6, LG); if (first) { g.box(0, H + 0.26, zc - 0.6, 0.5, 0.16, 1.9, GR); g.box(0, H + 0.37, zc - 0.6, 1.5, 0.05, 0.1, YL); } }
  else { g.box(0, H + 0.13, zc + (last ? -L * 0.18 : 0.6), 1.7, 0.24, 2.6, WH); g.box(0, H + 0.26, zc + (last ? -L * 0.18 : 0.6), 1.3, 0.05, 1.9, LG); if (last) g.box(0, H + 0.09, zc + L * 0.18, 1.1, 0.16, 1.2, LG); }
  if (first) for (const s of [-1, 1]) { g.box(s * (hw + 0.1), H - 0.5, z1 - 0.25, 0.2, 0.06, 0.12, BK); g.box(s * (hw + 0.2), H - 0.85, z1 - 0.2, 0.1, 0.6, 0.24, met ? BK : YL); }      // mirrors
  return g.geo();
}
function bellows(B) { const g = new G(), c = B.face === 'metro' ? LG : GR; for (let i = 0; i < 7; i++) g.box(0, 1.72, (i - 3) * 0.17, B.w - (i % 2 ? 0.2 : 0.06), B.h - 0.62, 0.15, i % 2 ? GR : c); return g.geo(); }

// ---- the route sign on the front (and the words on it)
const ROUTES = ['100  Forest Lake', '120  Garden City', '130  Parkinson', '140  Browns Plains', '150  Browns Plains', '180  Garden City', '196  New Farm', '199  West End', '200  Carindale', '222  Carindale', '330  Bracken Ridge', '333  Chermside', '340  Carseldine', '345  Aspley', '385  The Gap', '412  UQ St Lucia', '444  Moggill', '60  City Glider', '61  City Glider', 'M1  Eight Mile Plains', 'M1  Roma Street', 'M2  UQ Lakes', 'M2  RBWH', 'Not in service'];
function signTex() { const c = document.createElement('canvas'); const q = LITE ? 0.5 : 1; c.width = 512 * q; c.height = 64 * 24 * q; const g = c.getContext('2d'); g.scale(q, q); g.fillStyle = '#06080a'; g.fillRect(0, 0, 512, 1536); ROUTES.forEach((t, i) => { g.fillStyle = '#f6f2df'; let s = 46; do g.font = `bold ${s--}px "Arial Narrow", Arial`; while (g.measureText(t).width > 494); g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(t, 256, i * 64 + 34); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; settle(t); return t; }

export function buildBuses(scene, list, mats) {       // list = the vehicles with a .bus kind
  const [map, em] = atlas(), mat = mats.bus = new THREE.MeshStandardMaterial({ map, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.32, metalness: 0.12 });
  const sm = new THREE.MeshBasicMaterial({ map: signTex(), toneMapped: false }); sm.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float row;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv.y = 1.0 - (row + 1.0 - uv.y) / 24.0;'); };
  const K = {}, bx = (x, y, z, w, h) => { const g = new THREE.PlaneGeometry(w, h); g.translate(x, y, z); return g; };
  const merge = a => { const g = new THREE.BufferGeometry(), p = [], n = [], i = []; for (const q of a) { const o = p.length / 3; p.push(...q.attributes.position.array); n.push(...q.attributes.normal.array); for (const k of q.index.array) i.push(o + k); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(i); return g; };
  const mesh = (g, m, n, sh) => { const q = new THREE.InstancedMesh(g, m, n); q.frustumCulled = false; q.castShadow = !!sh; q.userData.cuttable = true; q.name = 'buses'; q.count = 0; scene.add(q); return q; };
  for (const t of Object.keys(BUS)) {
    const own = list.filter(v => v.bus === t), n = own.length; if (!n) continue; const B = BUS[t], met = B.face === 'metro', hw = B.w / 2, last = B.cars[B.cars.length - 1], zb = B.cars.length > 1 ? -last[1] : -B.L / 2;
    const M = [], cars = B.cars.map((c, k) => { const q = mesh(car(B, k), mat, n, true); q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); M.push(q.instanceMatrix); return q; });
    const sign = new THREE.PlaneGeometry(met ? 1.7 : 1.9, 0.32); sign.rotateX(met ? -0.22 : -0.1); sign.translate(0, met ? 2.92 : 2.83, B.L / 2 - (met ? 0.18 : 0.1)); const rows = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); rows.setUsage(THREE.DynamicDrawUsage); sign.setAttribute('row', rows);
    const zh = B.L / 2 + 0.02 - (met ? 0.22 : 0.12), heads = merge([bx(-hw + 0.34, met ? 0.62 : 0.86, zh, 0.36, 0.15), bx(hw - 0.34, met ? 0.62 : 0.86, zh, 0.36, 0.15)]), back = [bx(-hw + 0.17, 1.2, 0, 0.14, 0.5), bx(hw - 0.17, 1.2, 0, 0.14, 0.5)].map(q => { q.rotateY(Math.PI); q.translate(0, 0, zb - 0.02); return q; });
    const parts = [...cars, mesh(sign, sm, n), mesh(heads, mats.head, n), mesh(merge(back), mats.tail, n)]; parts[cars.length].instanceMatrix = M[0]; parts[cars.length + 1].instanceMatrix = M[0]; parts[cars.length + 2].instanceMatrix = M[M.length - 1];
    if (cars.length > 1) { const j = mesh(bellows(B), mat, n * (cars.length - 1), true); parts.push(j); j.userData.per = cars.length - 1; M.push(j.instanceMatrix); }
    K[t] = { B, M, parts, rows, n: 0, nc: cars.length };
    own.forEach((v, i) => { v.row = t === 'glider' ? 17 : t === 'maroon' ? 18 : t === 'metro' ? 19 + i % 4 : (i * 7 + 3) % 17; v.paint = 0; });
  }
  const mat4 = (e, o, fx, fy, fz, x, y, z, ro = 0) => { const h = Math.hypot(fx, fz) || 1, tx = fx / h, tz = fz / h; e[o] = tz; e[o + 1] = ro; e[o + 2] = -tx; e[o + 3] = 0; e[o + 4] = -fy * tx - ro * tz; e[o + 5] = h; e[o + 6] = -fy * tz + ro * tx; e[o + 7] = 0; e[o + 8] = fx; e[o + 9] = fy; e[o + 10] = fz; e[o + 11] = 0; e[o + 12] = x; e[o + 13] = y; e[o + 14] = z; e[o + 15] = 1; };
  return {
    begin() { for (const t in K) K[t].n = 0; },
    // x, y, z = middle of the front car on the road; f = its direction; frame = a number that goes up by one with every picture
    place(v, x, y, z, fx, fy, fz, ro, frame) {
      const q = K[v.bus], B = q.B, i = q.n++; mat4(q.M[0].array, i * 16, fx, fy, fz, x, y, z, ro); q.rows.array[i] = v.row; if (q.nc === 1) return;
      let jx = x - fx * (B.L / 2 + GAP / 2), jy = y - fy * (B.L / 2 + GAP / 2), jz = z - fz * (B.L / 2 + GAP / 2), dx = fx, dy = fy, dz = fz; const T = v.trail ||= [], fresh = v.seen !== frame - 1 || Math.hypot(jx - v.jx, jz - v.jz) > 6; v.seen = frame; v.jx = jx; v.jz = jz;
      for (let k = 1; k < q.nc; k++) {
        const L = B.cars[k][1], ax = GAP / 2 - B.cars[k][2][0], t = T[k] ||= { x: 0, y: 0, z: 0 }; if (fresh) { t.x = jx - dx * ax; t.y = jy - dy * ax; t.z = jz - dz * ax; }
        let ex = jx - t.x, ey = jy - t.y, ez = jz - t.z, l = Math.hypot(ex, ez) || 1; ey = Math.max(-0.12, Math.min(0.12, ey / l)); ex /= l; ez /= l; { const c = ex * dx + ez * dz, s = ex * dz - ez * dx, m = 0.85; if (Math.atan2(Math.abs(s), c) > m) { const a = Math.sign(s) * -m, h = Math.hypot(dx, dz) || 1, cx = dx / h, cz = dz / h; ex = cx * Math.cos(a) - cz * Math.sin(a); ez = cx * Math.sin(a) + cz * Math.cos(a); } }
        t.x = jx - ex * ax; t.z = jz - ez * ax; t.y += (jy - ey * ax - t.y) * 0.2; const h = Math.sqrt(1 - ey * ey); mat4(q.M[k].array, i * 16, ex * h, ey, ez * h, jx - ex * GAP / 2, jy - ey * GAP / 2, jz - ez * GAP / 2);
        const bx = dx + ex, bz = dz + ez, bl = Math.hypot(bx, bz) || 1; mat4(q.M[q.M.length - 1].array, (i * (q.nc - 1) + k - 1) * 16, bx / bl, 0, bz / bl, jx, jy, jz);
        const r = GAP + L; jx -= ex * r; jy -= ey * r; jz -= ez * r; dx = ex; dy = ey; dz = ez;
      }
    },
    end() { for (const t in K) { const q = K[t]; for (const m of q.parts) { m.count = q.n * (m.userData.per || 1); m.visible = q.n > 0; } q.M.forEach((b, k) => { b.clearUpdateRanges(); b.addUpdateRange(0, q.n * 16 * (k === q.M.length - 1 && q.nc > 1 ? q.nc - 1 : 1)); b.needsUpdate = true; }); q.rows.needsUpdate = true; } },
  };
}
