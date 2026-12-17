// Inside the trains: a walkable saloon for every car (seats, windows, posters, maps, emergency equipment, moving doors)
// and the passengers, who sit, stand, get off and get on while the doors are open.
// Coordinates are those of the car body: +z towards the cab end of the model, floor at y = 1.
import * as THREE from 'three';
import { makeLook, POSE } from './people.js';
import { settle, LITE } from './device.js'; import { buildSeeGlass } from './seeglass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SPEC } from './trains.js';
import { rng } from './world.js';
import { saloonArt } from './saloonart.js';

const FLOOR = 1.0, WX = 1.3, HIP = 0.47, uInt = { value: 0.4 };
const doorsOf = (L, cab) => cab ? [-L / 2 + 5.6, L / 2 - 8.4] : [-L / 2 + 5.8, L / 2 - 5.8];

// ------------------------------------------------------------------ one picture with every surface pattern, poster, map and label
const AT = 2048, AH = 4096, CELL = {};
let atlasTex = null;
function atlas() {
  if (atlasTex) return atlasTex; const c = document.createElement('canvas'); c.width = AT; c.height = AH; const g = c.getContext('2d'), r = rng(4711);
  const cell = (n, x, y, w, h, fn) => { CELL[n] = [x, y, w, h]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); fn(w, h); g.restore(); };
  const T = (s, x, y, px, col, o = {}) => { g.font = `${o.w || 'bold'} ${px}px Arial`; g.textAlign = o.a || 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(s, x, y, o.max); };
  const fill = (col, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); };
  cell('white', 0, 0, 64, 64, (w, h) => fill('#fff', w, h));
  cell('floor', 64, 0, 256, 256, (w, h) => { fill('#59616a', w, h); for (let i = 0; i < 5200; i++) { g.fillStyle = ['#6f7882', '#474e56', '#8b949c', '#3c434a', '#7d8fa0'][r() * 5 | 0]; g.fillRect(r() * w, r() * h, 1 + r() * 2.4, 1 + r() * 2.4); } });
  const bend = (w, h, n, cols) => { g.lineCap = g.lineJoin = 'round'; for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, a = r() * 6.28, l = 14 + r() * 20, b = a + (r() < 0.5 ? 1 : -1) * (0.9 + r() * 0.6); g.strokeStyle = cols[r() * cols.length | 0]; g.lineWidth = 2.6; for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.lineTo(x + ox + Math.cos(a) * l + Math.cos(b) * l * 0.8, y + oy + Math.sin(a) * l + Math.sin(b) * l * 0.8); g.stroke(); } } };      // short bent strokes
  const weave = (w, h) => { for (let y = 0; y < h; y += 2) { g.fillStyle = y % 4 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.1)'; g.fillRect(0, y, w, 1); } for (let x = 0; x < w; x += 3) { g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(x, 0, 1, h); } };
  cell('IMU', 320, 0, 256, 256, (w, h) => { fill('#1c3f6e', w, h); for (let i = 0; i < 150; i++) { const x = r() * w, y = r() * h, l = 10 + r() * 22; g.strokeStyle = ['#2f9aa0', '#e0a62a', '#5d8fc9', '#b23a3f', '#7fb7d8'][r() * 5 | 0]; g.lineWidth = 3 + r() * 3; for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + l, y + oy - l * 0.7); g.stroke(); } } weave(w, h); });
  cell('NGR', 576, 0, 256, 256, (w, h) => { fill('#453a52', w, h); bend(w, h, 46, ['#d9a3a0', '#e9d6cf', '#b8707c', '#8f86a8']); weave(w, h); });
  cell('prio', 832, 0, 256, 256, (w, h) => { fill('#a81f2b', w, h); bend(w, h, 34, ['#f1d9d2', '#e58d88', '#5f0f1a']); weave(w, h); });
  // the network map: a plain line diagram
  cell('map', 1088, 0, 960, 480, (w, h) => {
    fill('#f7f8f6', w, h); g.fillStyle = '#17324f'; g.fillRect(0, 0, w, 44); T('South East Queensland train network', w / 2, 23, 25, '#fff');
    const line = (col, pts, names, side = 1) => { g.strokeStyle = col; g.lineWidth = 9; g.lineJoin = g.lineCap = 'round'; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke(); const D = [0]; for (let i = 1; i < pts.length; i++) D.push(D[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); names.forEach((n, i) => { const d = D.at(-1) * (names.length > 1 ? i / (names.length - 1) : 1); let k = 1; while (k < pts.length - 1 && D[k] < d) k++; const t = (d - D[k - 1]) / (D[k] - D[k - 1]), x = pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * t, y = pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * t; g.fillStyle = '#fff'; g.strokeStyle = '#222'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.stroke(); if (n) T(n, x + 9 * side, y - 9, 13, '#1a1d20', { a: side > 0 ? 'left' : 'right', w: 'normal' }); }); };
    const y0 = 260; for (let i = 0; i < 4; i++) { g.strokeStyle = ['#2f9a4a', '#d3202f', '#1d3f94', '#e5b21f'][i]; g.lineWidth = 8; g.beginPath(); g.moveTo(360, y0 + i * 9); g.lineTo(610, y0 + i * 9); g.stroke(); }
    line('#2f9a4a', [[610, y0], [690, 180], [690, 70]], ['', 'Northgate', 'Petrie', 'Caboolture', 'Nambour']); line('#4aa5d8', [[690, 118], [810, 118], [880, 70]], ['', 'Murrumba Downs', 'Kippa-Ring']); line('#d3202f', [[610, y0 + 9], [560, 170], [440, 80]], ['', 'Newmarket', 'Mitchelton', 'Ferny Grove'], -1);
    line('#1d3f94', [[610, y0 + 18], [760, 220], [880, 170]], ['', 'Nudgee', 'Sandgate', 'Shorncliffe']); line('#e5b21f', [[610, y0 + 27], [730, 290], [890, 290]], ['', 'International', 'Airport']); line('#8a4fa0', [[610, y0 + 27], [690, 350], [800, 350]], ['', 'Ascot', 'Doomben']);
    line('#2f9a4a', [[360, y0], [210, 190], [40, 190]], ['', 'Darra', 'Ipswich', 'Rosewood'], 1); line('#4aa5d8', [[190, 190], [130, 270], [60, 270]], ['', 'Springfield Central']); line('#1d3f94', [[360, y0 + 18], [338, 384], [560, 440]], ['', '', 'Manly', 'Cleveland']); line('#e5b21f', [[348, y0 + 27], [322, 384], [170, 420]], ['', '']); line('#d3202f', [[360, y0 + 9], [330, 384], [170, 420]], ['', 'Beenleigh'], 1); line('#e5b21f', [[170, 420], [40, 455]], ['', 'Varsity Lakes'], 1);
    g.fillStyle = '#fff'; g.strokeStyle = '#222'; g.lineWidth = 2; for (const [n, x] of [['Roma Street', 385], ['Central', 455], ['Fortitude Valley', 525], ['Bowen Hills', 590]]) { g.beginPath(); g.roundRect(x - 6, y0 - 7, 12, 41, 6); g.fillStyle = '#fff'; g.fill(); g.stroke(); g.save(); g.translate(x + 2, y0 + 44); g.rotate(0.6); T(n, 0, 0, 14, '#1a1d20', { a: 'left' }); g.restore(); }
    for (const [n, x, y] of [['South Brisbane', 350, 316], ['South Bank', 341, 350], ['Park Road', 331, 384]]) { g.beginPath(); g.roundRect(x - 15, y - 6, 30, 12, 6); g.fillStyle = '#fff'; g.strokeStyle = '#222'; g.lineWidth = 2; g.fill(); g.stroke(); T(n, x - 22, y, 14, '#1a1d20', { a: 'right' }); }      // the line through South Brisbane
    line('#e87a1c', [[590, y0 - 6], [520, 205], [400, 215], [385, y0 - 6]], ['', 'Exhibition', ''], -1);
  });
  // posters, all invented
  const P = [['#0f6f78', '#fff', 'Keep left', 'on the escalators', '➜'], ['#f0c22e', '#222', 'Behind the line is fine', 'Wait behind the yellow line', '🚆'], ['#23415f', '#fff', 'Quiet carriage', 'Please keep calls and music low', '♪'], ['#8d2b3a', '#fff', 'Bickering Goat', 'Cheese. Loudly good.', '🐐'],
    ['#1f5c57', '#fff6e0', 'In a Cup', 'The new album by Uncle Albert. Out now', 'teacup'], ['#e0662a', '#fff', 'Show Week', 'Take the Exhibition line to the showgrounds', '🎡'], ['#c8472b', '#fff6e0', "It's Alright I Guess", 'The new album by Graeme Stoddart. Out now', 'record'], ['#c2185b', '#fff', 'Do I like you?', 'Sunday 7.30 on Channel 9', 'show']];
  const faces = (x, y, s) => { for (const [d, sk, hr, long] of [[-1, '#e0ac86', '#2a1a12', true], [1, '#8d5a3c', '#14100e', false]]) { const X = x + d * 48 * s, e = (cx, cy, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(cx, cy, rx * s, ry * s, 0, 0, 7); g.fill(); };      // two people who are not sure about each other
    if (long) e(X, y + 6 * s, 43, 50, hr); else e(X, y - 12 * s, 37, 36, hr); e(X, y, 33, 40, sk); e(X, y - 34 * s, 30, 13, hr); for (const q of [-1, 1]) { e(X + q * 13 * s, y - 4 * s, 6.5, 6, '#fff'); e(X + q * 13 * s - d * 4 * s, y - 4 * s, 3, 3.6, '#1a1210'); g.strokeStyle = hr; g.lineWidth = 3.4 * s; g.beginPath(); g.moveTo(X + q * 20 * s, y - (q === d ? 22 : 15) * s); g.lineTo(X + q * 7 * s, y - (q === d ? 20 : 16) * s); g.stroke(); } g.strokeStyle = '#7a2b25'; g.lineWidth = 3 * s; g.beginPath(); g.moveTo(X - 9 * s, y + 20 * s); g.lineTo(X + 10 * s, y + (d > 0 ? 17 : 21) * s); g.stroke(); } };
  const cup = (cx, cy, s) => { g.save();g.translate(cx,cy);g.scale(s/100,s/100);g.lineCap='round';g.strokeStyle='rgba(255,255,255,.75)';g.lineWidth=4;for(const x of [-16,0,16]){g.beginPath();g.moveTo(x,-34);g.bezierCurveTo(x-9,-44,x+9,-50,x,-62);g.stroke();}g.fillStyle='#e9dfcb';g.beginPath();g.ellipse(0,42,50,9,0,0,7);g.fill();g.strokeStyle='#f8f1e2';g.lineWidth=9;g.beginPath();g.arc(38,0,16,-1.5,1.7);g.stroke();g.fillStyle='#f8f1e2';g.beginPath();g.moveTo(-38,-24);g.bezierCurveTo(-36,22,-24,40,0,40);g.bezierCurveTo(24,40,36,22,38,-24);g.fill();g.fillStyle='#101014';g.beginPath();g.ellipse(0,-24,38,10,0,0,7);g.fill();g.strokeStyle='rgba(255,255,255,.3)';g.lineWidth=1;for(const k of [.85,.7,.55]){g.beginPath();g.ellipse(0,-24,38*k,10*k,0,0,7);g.stroke();}g.fillStyle='#e8a13a';g.beginPath();g.ellipse(0,-24,14,3.8,0,0,7);g.fill();g.restore(); };
  const fill2 = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, album = (cx, cy, s, c = '#f5c542') => { g.fillStyle='#101014';g.beginPath();g.arc(cx,cy,s*0.5,0,6.3);g.fill();g.lineWidth=1.2;g.strokeStyle='rgba(255,255,255,.22)';for(let i=0;i<7;i++){g.beginPath();g.arc(cx,cy,s*(0.23+i*0.037),0,6.3);g.stroke();}g.fillStyle='rgba(255,255,255,.16)';for(const a of [0.5,3.64]){g.beginPath();g.moveTo(cx,cy);g.arc(cx,cy,s*0.48,a,a+0.5);g.fill();}g.fillStyle=c;g.beginPath();g.arc(cx,cy,s*0.18,0,6.3);g.fill();g.fillStyle='#101014';g.beginPath();g.arc(cx,cy,s*0.03,0,6.3);g.fill(); };
  P.forEach((p, i) => cell('poster' + i, i * 256, 480, 256, 384, (w, h) => { fill(p[0], w, h); g.fillStyle = 'rgba(255,255,255,.13)'; g.beginPath(); g.arc(w / 2, 150, 92, 0, 7); g.fill(); if (p[4] === 'show') { fill(p[0], w, h); faces(w / 2, 238, 1); ['Do I', 'like you?'].forEach((t, k) => T(t, w / 2, 52 + k * 52, 52, '#fff', { max: w - 22 })); fill2('#ffd740', 0, h - 92, w, 92); T('SUNDAY 7.30', w / 2, h - 62, 33, '#3a0d20', { max: w - 20 }); T('on Channel 9', w / 2, h - 26, 25, '#3a0d20'); return; } if (p[4] === 'record' || p[4] === 'teacup') { const cp = p[4] === 'teacup'; if (cp) cup(w / 2, 154, 140); else album(w / 2, 140, 170); T(cp ? 'Uncle Albert' : 'Graeme Stoddart', w / 2, 30, 27, p[1]); T('New album', w / 2, 248, 20, '#f5c542'); T(p[2], w / 2, 282, 34, p[1], { max: w - 24 }); fill2('#f5c542', 0, h - 66, w, 66); T('OUT NOW', w / 2, h - 32, 34, '#1a1410'); return; } T(p[4], w / 2, 155, 108, p[1]); T(p[2], w / 2, 275, 33, p[1], { max: w - 24 }); const ws = p[3].split(' '), ls = ['']; for (const q of ws) (ls.at(-1) + q).length > 20 ? ls.push(q + ' ') : ls[ls.length - 1] += q + ' '; ls.forEach((l, k) => T(l.trim(), w / 2, 315 + k * 24, 19, p[1], { w: 'normal' })); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 6; g.strokeRect(0, 0, w, h); }));
  P.forEach((p, i) => cell('card' + i, (i % 4) * 512, 1160 + (i >> 2) * 136, 512, 128, (w, h) => { fill(p[0], w, h); g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.arc(64, 64, 54, 0, 7); g.fill(); if (p[4] === 'show') { fill(p[0], w, h); faces(86, 78, 0.72); T(p[2], 172, 44, 50, '#fff', { a: 'left', max: 330 }); T(p[3], 172, 94, 28, '#ffd740', { a: 'left', max: 330 }); return; } if (p[4] === 'record' || p[4] === 'teacup') { const cp = p[4] === 'teacup'; if (cp) cup(62, 74, 96); else album(64, 64, 112); T(cp ? 'Uncle Albert: new album' : 'Graeme Stoddart: new album', 134, 34, 26, '#f5c542', { a: 'left', max: 365 }); T(p[2], 134, 71, 38, p[1], { a: 'left', max: 365 }); T('OUT NOW', 134, 106, 24, '#f5c542', { a: 'left' }); return; } T(p[4], 64, 68, 70, p[1]); T(p[2], 134, 46, 42, p[1], { a: 'left', max: 365 }); T(p[3], 134, 92, 23, p[1], { a: 'left', w: 'normal', max: 365 }); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 4; g.strokeRect(0, 0, w, h); }));
  const lab = (n, i, bg, fg, sym, a, b = '') => cell(n, (i % 8) * 256, 880 + (i >> 3) * 136, 256, 128, (w, h) => { fill(bg, w, h); T(sym, 50, 64, 62, fg); T(a, 96, b ? 45 : 64, 25, fg, { a: 'left', max: 152 }); if (b) T(b, 96, 80, 20, fg, { a: 'left', w: 'normal', max: 152 }); g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(5, 5, w - 10, h - 10); });
  lab('exting', 0, '#c4161c', '#fff', '🧯', 'Fire', 'extinguisher'); lab('release', 1, '#0f7f3f', '#fff', '↺', 'Emergency', 'door release'); lab('help', 2, '#f2c200', '#111', '☎', 'Help point', 'Press to talk to the guard'); lab('aid', 3, '#0f7f3f', '#fff', '✚', 'First aid kit');
  lab('tools', 4, '#c4161c', '#fff', '⚒', 'Emergency', 'tools: break glass'); lab('prio2', 5, '#1d4f9f', '#fff', '♿', 'Priority', 'seats'); lab('nosmoke', 6, '#fff', '#c4161c', '⊘', 'No smoking', 'on trains'); lab('cctv', 7, '#22303c', '#fff', '◉', 'Cameras', 'operate here');
  lab('staff', 8, '#f2f3f2', '#15181a', 'B', 'Keep doorway clear', 'Authorised entry only'); lab('exitw', 9, '#0f7f3f', '#fff', '⇥', 'Emergency', 'exit window'); lab('call', 10, '#1d4f9f', '#fff', '↔', 'Doors', 'Press to open');
  saloonArt(g, cell, T, fill, r);
  atlasTex = new THREE.CanvasTexture(c); atlasTex.colorSpace = THREE.SRGBColorSpace; atlasTex.anisotropy = 8; return settle(atlasTex);
}

// ------------------------------------------------------------------ geometry collector (colour x picture, all in one draw)
class Bag {
  constructor() { this.p = []; this.n = []; this.c = []; this.t = []; this.i = []; }
  quad(a, b, c, d, col, cell = 'white', k = null) {           // corners counter-clockwise from bottom left; k = part of the cell [u0, v0, u1, v1]
    const o = this.p.length / 3, e = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], f = [d[0] - b[0], d[1] - b[1], d[2] - b[2]], n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n) || 1, [x, y, w, h] = CELL[cell], [u0, v0, u1, v1] = cell === 'white' ? [.4, .4, .6, .6] : k || [0.005, 0.005, 0.995, 0.995], C = this.col(col);
    for (const [q, u, v] of [[a, u0, v0], [b, u1, v0], [c, u1, v1], [d, u0, v1]]) { this.p.push(...q); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.c.push(C.r, C.g, C.b); this.t.push((x + w * u) / AT, 1 - (y + h * (1 - v)) / AH); }
    this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  col(h) { return (Bag.m[h] ||= new THREE.Color(h)); }
  box(x, y, z, w, h, d, col, rx = 0) {
    const s = Math.sin(rx), c = Math.cos(rx), v = (a, b, e) => { const py = b * h / 2, pz = e * d / 2; return [x + a * w / 2, y + py * c - pz * s, z + py * s + pz * c]; };
    const q = (a, b, e, f) => this.quad(v(...a), v(...b), v(...e), v(...f), col);
    q([-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]); q([1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]); q([1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]); q([-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]); q([-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]); q([-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]);
  }
  rod(a, b, r, col) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d), u = Math.abs(d[1]) > L * .9 ? [1, 0, 0] : [0, 1, 0], X = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], lx = Math.hypot(...X); X.forEach((_, i) => X[i] /= lx); const Y = [(d[1] * X[2] - d[2] * X[1]) / L, (d[2] * X[0] - d[0] * X[2]) / L, (d[0] * X[1] - d[1] * X[0]) / L]; const P = (q, t) => [0, 1, 2].map(i => q[i] + (X[i] * Math.cos(t) + Y[i] * Math.sin(t)) * r); for (let i = 0; i < 6; i++) { const t = i / 6 * 6.2832, s = (i + 1) / 6 * 6.2832; this.quad(P(a, t), P(a, s), P(b, s), P(b, t), col); } }
  // flat picture on a wall facing x (s = side of the car it hangs on) or facing z (f = +1 / -1)
  wall(s, y, z, w, h, cell, off = 0.012, x = WX, col = 0xd2d2d2) { const X = s * (x - off), a = s > 0 ? z + w / 2 : z - w / 2, b = s > 0 ? z - w / 2 : z + w / 2; this.quad([X, y - h / 2, b], [X, y - h / 2, a], [X, y + h / 2, a], [X, y + h / 2, b], cell === 'steel' ? 0x8f9294 : cell === 'speaker' ? 0xbdbdb9 : col, cell); }
  end(f, x, y, z, w, h, cell) { this.quad([x - f * w / 2, y - h / 2, z], [x + f * w / 2, y - h / 2, z], [x + f * w / 2, y + h / 2, z], [x - f * w / 2, y + h / 2, z], 0xffffff, cell); }
  screw(p, n, q = 0.009, col = 0x8f9598) { const u = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], X = [u[1] * n[2] - u[2] * n[1], u[2] * n[0] - u[0] * n[2], u[0] * n[1] - u[1] * n[0]], Y = [n[1] * X[2] - n[2] * X[1], n[2] * X[0] - n[0] * X[2], n[0] * X[1] - n[1] * X[0]], v = a => p.map((w, i) => w + n[i] * 0.004 + (X[i] * Math.cos(a) + Y[i] * Math.sin(a)) * q); this.quad(v(0.4), v(1.45), v(2.5), v(3.54), col); this.quad(v(3.54), v(4.59), v(5.64), v(0.4), col); }      // the head of a screw: a six-cornered plate. n must be along one axis
  pipe(P, r, col) { for (let i = 1; i < P.length; i++) this.rod(P[i - 1], P[i], r, col); }
  // a piece of wall or floor with a pattern, laid in pieces so that the pattern keeps its size
  side(s, x, y0, y1, a, b, cell, size = 1.3, col = 0xffffff) { for (let z = a; z < b - 0.005; z += size) { const e = Math.min(b, z + size), k = (e - z) / size; this.quad([s * x, y0, s > 0 ? e : z], [s * x, y0, s > 0 ? z : e], [s * x, y1, s > 0 ? z : e], [s * x, y1, s > 0 ? e : z], col, cell, [0.01, 0.01, 0.01 + 0.98 * k, 0.01 + 0.98 * Math.min(1, (y1 - y0) / size)]); } }
  flat(x0, x1, z0, z1, y, cell, size = 1.3, col = 0xffffff) { for (let z = z0; z < z1 - 0.005; z += size) for (let x = x0; x < x1 - 0.005; x += size) { const e = Math.min(z1, z + size), f = Math.min(x1, x + size); this.quad([x, y, e], [f, y, e], [f, y, z], [x, y, z], col, cell, [0.01, 0.01, 0.01 + 0.98 * (f - x) / size, 0.01 + 0.98 * (e - z) / size]); } }
  tape(x0, z0, x1, z1, w, y, col) { const l = Math.hypot(x1 - x0, z1 - z0), a = (z1 - z0) / l * w / 2, b = -(x1 - x0) / l * w / 2; this.quad([x0 - a, y, z0 - b], [x1 - a, y, z1 - b], [x1 + a, y, z1 + b], [x0 + a, y, z0 + b], col); }
  build() { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['uv', this.t, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(this.i); return g; }
}
Bag.m = {};

let MAT = null;
const litWith = (m, u) => { m.onBeforeCompile = s => { s.uniforms.uInt = u; s.fragmentShader = 'uniform float uInt;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uInt * (0.75 + 0.25 * normalize(vNormal).y);'); }; return m; };
function mats() {
  if (MAT) return MAT; const map = atlas();
  const lit = m => litWith(m, uInt);
  return MAT = { solid: lit(new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.72, side: THREE.DoubleSide })), glass: new THREE.MeshStandardMaterial({ color: 0x9fb4bc, transparent: true, opacity: 0.13, roughness: 0.08, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide }), glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 1.12, 1.04), side: THREE.DoubleSide }), skin: lit(new THREE.MeshStandardMaterial({ roughness: 0.85 })) };
}

// ------------------------------------------------------------------ one saloon per kind of car, shared by every train
const saloons = {};
export function saloon(type, role) {
  const key = type + role; if (saloons[key]) return saloons[key]; mats();
  const sp = SPEC[type], L = sp.len[role], cab = role === 'dm', ngr = type === 'NGR', H = L / 2, D = doorsOf(L, cab), end = cab ? H - sp.nose - 2.35 : H - 0.12, g = new Bag(), gl = new Bag(), lo = new Bag(), pid = new Bag(), seats = [], r = rng(key.length * 31 + L * 10 | 0);
  const WALL = ngr ? 0xb4b7b6 : 0xb5b09f, DADO = ngr ? 0xa5a9a9 : 0xaba592, PIL = ngr ? 0xbfc1be : 0xbeb8a5, SEAM = 0x8d908e, YEL = 0xf2a81a, STEEL = 0x83898d, DK = 0x2b3036, z0 = -H + 0.12;
  // floor, ceiling, lights
  g.flat(-WX, WX, z0, end, FLOOR, ngr ? 'floorN' : 'floorB', 0.65);
  for (const dz of D) {      // the ribbed metal-grey floor between the doors, with cut corners towards the aisle, and the pale lines that show the way out in the dark
    const a = 0.98, m = 1.42, y = FLOOR + 0.003, LC = ngr ? 0xcdbb4a : 0xe9e6b4; g.flat(-1.1, 1.1, dz - a, dz + a, y, 'rib', 0.55); for (const e of [-1, 1]) { const z1 = dz + e * a, z2 = Math.max(z0 + 0.05, Math.min(end - 0.05, dz + e * m)), A = [-0.95, y, z1], B = [0.95, y, z1], C = [0.4, y, z2], E = [-0.4, y, z2]; if (e > 0) g.quad(E, C, B, A, 0xffffff, 'rib', [0.1, 0.1, 0.9, 0.5]); else g.quad(A, B, C, E, 0xffffff, 'rib', [0.1, 0.1, 0.9, 0.5]);
      for (const s of [-1, 1]) { g.tape(s * 1.1, z1, s * 0.95, z1, 0.022, y + 0.002, LC); g.tape(s * 0.95, z1, s * 0.4, z2, 0.022, y + 0.002, LC); } } for (const s of [-1, 1]) g.tape(s * 1.085, dz - 0.75, s * 1.085, dz + 0.75, 0.025, y + 0.002, LC);
  }
  for (const s of [-1, 1]) { const LC = ngr ? 0xcdbb4a : 0xe9e6b4, on = z => D.some(d => Math.abs(d - z) < 1.42); if (ngr) { for (const [a, b] of [[z0 + 0.1, D[0] - 1.42], [D[0] + 1.42, D[1] - 1.42], [D[1] + 1.42, end - 0.1]]) if (b > a) g.tape(s * 0.4, a, s * 0.4, b, 0.022, FLOOR + 0.004, LC); } else for (let z = z0 + 0.3; z < end - 0.4; z += 0.62) if (!on(z) && !on(z + 0.34)) g.tape(s * 0.36, z, s * 0.36, z + 0.34, 0.026, FLOOR + 0.004, LC); }
  const cell = (a, b, y0, y1, s, col) => g.quad([s * WX, y0, s > 0 ? b : a], [s * WX, y0, s > 0 ? a : b], [s * WX, y1, s > 0 ? a : b], [s * WX, y1, s > 0 ? b : a], col);      // piece of side wall
  g.quad([-0.95, 3.2, z0], [0.95, 3.2, z0], [0.95, 3.2, end], [-0.95, 3.2, end], ngr ? 0x9ea2a3 : 0xa39f91); for (let z = z0 + 1.9; z < end - 0.5; z += 1.9) g.box(0, 3.198, z, 0.98, 0.004, 0.008, 0x77756d);
  for (const s of [-1, 1]) {
    g.quad([s * 1.2, 3.12, z0], [s * 0.95, 3.2, z0], [s * 0.95, 3.2, end], [s * 1.2, 3.12, end], ngr ? 0x939899 : 0x989484); g.quad([s * WX, 2.92, z0], [s * 1.2, 3.12, z0], [s * 1.2, 3.12, end], [s * WX, 2.92, end], ngr ? 0x8d9294 : 0x938f80);
    { const R = [[-0.105, 3.197], [-0.07, 3.172], [0, 3.16], [0.07, 3.172], [0.105, 3.197]], a = z0 + 0.4, b = end - 0.35; for (let i = 1; i < 5; i++) lo.quad([s * 0.62 + R[i - 1][0], R[i - 1][1], a], [s * 0.62 + R[i][0], R[i][1], a], [s * 0.62 + R[i][0], R[i][1], b], [s * 0.62 + R[i - 1][0], R[i - 1][1], b], 0xffffff);      // a round cover over the lamps, in lengths
      for (let z = a; z < b - 0.05; z += 0.45) { const e = Math.min(b, z + 0.45); g.quad([s * 0.49 - 0.018, 3.194, z], [s * 0.49 + 0.018, 3.194, z], [s * 0.49 + 0.018, 3.194, e], [s * 0.49 - 0.018, 3.194, e], 0xffffff, 'perf', [0, 0.35, 0.65, 0.65]); } for (let z = a + 1.6; z < b; z += 1.9) { g.box(s * 0.62, 3.166, z, 0.2, 0.014, 0.012, 0xc8cbcb); for (const q of [-0.6, 0, 0.6]) g.screw([s * 0.755, 3.185, z + q], [0, -1, 0], 0.008); } g.box(s * 0.75, 3.19, (a + b) / 2, 0.03, 0.014, b - a, 0xbfc2c2); g.box(s * 0.94, 3.185, (a + b) / 2, 0.012, 0.012, b - a, 0x3b3d3d); }
    for (let z = z0 + 1; z < end - 1; z += 2.4) for (let i = 0; i < 4; i++) g.box(s * 0.2, 3.195, z + i * 0.07, 0.3, 0.006, 0.03, 0x6f777d);      // air vents
  }
  const cutA = g.i.length;      // the floor, ceiling and lights end here
  // side walls: doorways left open, windows between
  const spans = [[z0, D[0] - 0.8], [D[0] + 0.8, D[1] - 0.8], [D[1] + 0.8, end]];
  const win = ngr ? [1.9, 2.74] : [1.9, 2.76];
  for (const s of [-1, 1]) {
    spans.forEach(([a, b], si) => {
      g.side(s, WX, FLOOR, 1.12, a, b, 'steel', 0.6, ngr ? 0x6d7276 : 0x565b60); if (ngr) cell(a, b, 1.12, win[0] - 0.02, s, DADO); else { g.side(s, WX, 1.12, 1.72, a, b, 'wallB', 0.6); cell(a, b, 1.72, win[0] - 0.02, s, DADO); g.box(s * 1.288, 1.72, (a + b) / 2, 0.026, 0.03, b - a, 0xd4d6d6); } g.box(s * 1.29, 1.125, (a + b) / 2, 0.022, 0.026, b - a, 0xc9cccc); for (let z = a + 0.5; z < b - 0.2; z += 1.1) { g.screw([s * 1.278, 1.125, z], [-s, 0, 0], 0.007); g.screw([s * 1.3, 2.87, z], [-s, 0, 0], 0.008); } cell(a, b, win[1] + 0.02, 2.92, s, WALL);
      const wa = si ? a + 0.42 : a + 0.55, wb = si === 2 ? b - (cab ? 0.35 : 0.55) : b - 0.42, n = Math.max(1, Math.round((wb - wa) / (ngr ? 1.75 : 2))), w = (wb - wa) / n; cell(a, wa + 0.09, win[0] - 0.02, win[1] + 0.02, s, WALL); cell(wb - 0.09, b, win[0] - 0.02, win[1] + 0.02, s, WALL);
      for (let i = 0; i < n; i++) { const p = wa + i * w + 0.09, q = wa + (i + 1) * w - 0.09, m = (p + q) / 2; if (i) cell(p - 0.18, p, win[0] - 0.02, win[1] + 0.02, s, WALL);
        gl.quad([s * 1.315, win[0], p], [s * 1.315, win[0], q], [s * 1.315, win[1], q], [s * 1.315, win[1], p], 0xffffff); for (const [y, h] of [[win[0], 0.05], [win[1], 0.05]]) g.box(s * 1.305, y, m, 0.05, h, q - p + 0.06, DK); for (const z of [p, q]) g.box(s * 1.305, (win[0] + win[1]) / 2, z, 0.05, win[1] - win[0], 0.04, DK);
        if (si === 1 && i === (s > 0 ? 0 : n - 1)) g.wall(s, 1.98, m, 0.3, 0.12, 'exitw', 0.03); }
    });
    for (const dz of D) {
      // doorway: header with the door gear cover, posts, sill, the strip map and labels
      cell(dz - 0.8, dz + 0.8, 3.03, 3.12, s, WALL); g.box(s * 1.2, 3.0, dz, 0.22, 0.2, 2.1, ngr ? 0xb0b4b5 : 0xb1ac9b); pid.quad([s * 1.083, 2.92, dz - s * 0.72], [s * 1.083, 2.92, dz + s * 0.72], [s * 1.083, 3.08, dz + s * 0.72], [s * 1.083, 3.08, dz - s * 0.72], 0xffffff);
      for (const q of [-1, 1]) {      // the moulded pillars: slanted towards the door, a grey face with the labels, a steel foot
        const zi = dz + q * 0.81, zm = dz + q * 0.9, zo = dz + q * 1.13, X0 = 1.31, X1 = 1.1, up = (P, y0, y1, col) => { for (let k = 1; k < P.length; k++) { const [x0, a] = P[k - 1], [x1, b] = P[k]; g.quad([s * x0, y0, a], [s * x1, y0, b], [s * x1, y1, b], [s * x0, y1, a], col); } };
        up([[X0, zi], [X1 + 0.03, zi + q * 0.02], [X1, zm], [X1, zo - q * 0.02], [X1 + 0.02, zo], [X0, zo]], 1.15, 3.12, PIL); up([[X0, zi - q * 0.008], [X1 + 0.02, zi + q * 0.01], [X1 - 0.012, zm], [X1 - 0.012, zo], [X0, zo + q * 0.01]], FLOOR, 1.16, 0x9a9fa1); g.box(s * (X1 - 0.004), 1.16, (zi + zo) / 2, 0.014, 0.012, 0.3, 0x70767a);
        g.quad([s * 1.31, FLOOR, zi - q * 0.05], [s * 1.31, FLOOR, zi + q * 0.01], [s * 1.31, 3.12, zi + q * 0.01], [s * 1.31, 3.12, zi - q * 0.05], 0x2a2d2f);      // the rubber seal over the edge of the door
        const zc = (zm + zo) / 2, inn = s * (X1 - 0.003); g.box(inn, 1.9, zc, 0.008, 1.1, 0.2, ngr ? 0x6f767b : 0xaca692); for (const y of [1.37, 1.9, 2.43]) for (const e of [-0.088, 0.088]) g.screw([s * (X1 - 0.007), y, zc + e], [-s, 0, 0], 0.007);
        g.pipe([[s * 1.12, 1.3, zi + q * 0.04], [s * 1.04, 1.36, zi + q * 0.04], [s * 1.04, 2.36, zi + q * 0.04], [s * 1.12, 2.42, zi + q * 0.04]], 0.017, YEL);      // the bent rail beside the door
        const L = (y, w, h, c) => g.wall(s, y, zc, w, h, c, 0.012, X1), first = q * s > 0; L(2.93, 0.17, 0.17, 'speaker'); if (first) { L(2.06, 0.185, 0.272, 'release2'); L(2.62, 0.2, 0.098, 'police'); g.box(s * 1.083, 2.066, zc, 0.012, 0.05, 0.016, 0xc4161c); } else { L(2.0, 0.19, 0.298, 'helpy'); L(2.62, 0.2, 0.102, 'loop'); g.box(s * 1.08, 1.903, zc, 0.016, 0.036, 0.036, 0xc4161c); } L(2.76, 0.2, 0.05, 'dont'); L(1.27, 0.12, 0.078, 'exitf'); g.box(s * (X1 - 0.004), 1.6, zc + q * 0.07, 0.004, 0.34, 0.014, 0xdfe9c8);
        g.rod([s * 0.96, FLOOR, dz + q * 1.17], [s * 0.96, 3.17, dz + q * 1.17], 0.018, YEL); g.box(s * 0.96, 3.175, dz + q * 1.17, 0.12, 0.014, 0.05, 0xdfe0dc); for (const e of [-0.042, 0.042]) g.screw([s * 0.96 + e, 3.168, dz + q * 1.17], [0, -1, 0], 0.009); g.rod([s * 0.96, 1.62, dz + q * 1.17], [s * 1.2, 1.62, dz + q * 1.17], 0.016, YEL); g.box(s * 1.12, 1.26, dz + q * 1.165, 0.3, 0.05, 0.03, 0xc9ccd0); g.box(s * 1.12, 2.74, dz + q * 1.165, 0.3, 0.05, 0.03, 0xc9ccd0);
        gl.quad([s * 0.98, 1.28, dz + q * 1.165], [s * 1.28, 1.28, dz + q * 1.165], [s * 1.28, 2.72, dz + q * 1.165], [s * 0.98, 2.72, dz + q * 1.165], 0xffffff); for (const f of [-1, 1]) g.end(f, s * 1.13, 2.3, dz + q * 1.165 + f * 0.006, 0.27, 0.285, 'priority');      // the glass screen with the blue sign on both sides
      }
      g.flat(s > 0 ? 1.11 : -1.3, s > 0 ? 1.3 : -1.11, dz - 0.82, dz + 0.82, FLOOR + 0.007, 'steel', 0.82, 0x8d8f8c); for (let i = -4; i < 5; i++) for (const x of [1.15, 1.25]) g.screw([s * x, FLOOR + 0.006, dz + i * 0.17], [0, 1, 0], 0.011, 0x777c7f);
      g.box(s * 1.09, 2.885, dz, 0.016, 0.014, 2.0, 0x34383a); for (const q of [-0.9, 0, 0.9]) g.screw([s * 1.09, 2.99, dz + q], [-s, 0, 0], 0.011);
    }
  }
  const cutB = g.i.length; g.rod([0, FLOOR, D[0]], [0, 3.2, D[0]], 0.02, YEL); if (!cab) g.rod([0, FLOOR, D[1]], [0, 3.2, D[1]], 0.02, YEL);
  for (const s of [-1, 1]) { g.rod([s * 0.42, 2.98, z0 + 0.7], [s * 0.42, 2.98, end - 0.6], 0.016, YEL); for (let z = z0 + 1.4; z < end - 0.8; z += 1.9) { g.rod([s * 0.42, 2.98, z], [s * 0.42, 3.2, z], 0.011, YEL); g.box(s * 0.42, 3.194, z, 0.05, 0.012, 0.11, 0xe2e1db); for (const e of [-0.036, 0.036]) g.screw([s * 0.42, 3.187, z + e], [0, -1, 0], 0.008); } for (let z = z0 + 1.0; z < end - 0.8; z += 0.95) if (D.some(d => Math.abs(d - z) < 1.7)) { g.rod([s * 0.42, 2.97, z], [s * 0.42, 2.86, z], 0.008, 0x23272b); { const X = s * 0.42, t = [X, 2.87, z], u = [X, 2.78, z - 0.06], v = [X, 2.78, z + 0.06]; g.box(X, 2.885, z, 0.03, 0.035, 0.04, 0xb9bdbe); g.rod(t, u, 0.009, 0x1c1f22); g.rod(t, v, 0.009, 0x1c1f22); g.rod(u, v, 0.011, 0x1c1f22); } } }
  // seats, two and two
  const fabric = ngr ? 'NGR' : 'IMU';
  // a piece of fabric: its place in the pattern is given in pattern repeats and may run past 1, where the pattern starts again
  const lerp = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t), cloth = (A, B, C, E, cel, u0, v0, u1, v1) => {
    const cut = (a, b) => { const lo = Math.min(a, b), n = Math.floor(lo + 1e-6) + 1; return Math.max(a, b) > n + 1e-6 ? (n - a) / (b - a) : 0; }, tu = cut(u0, u1), tv = tu ? 0 : cut(v0, v1);
    if (tu) { const M = lerp(A, B, tu), N = lerp(E, C, tu), m = u0 + (u1 - u0) * tu; cloth(A, M, N, E, cel, u0, v0, m, v1); cloth(M, B, C, N, cel, m, v0, u1, v1); return; }
    if (tv) { const M = lerp(A, E, tv), N = lerp(B, C, tv), m = v0 + (v1 - v0) * tv; cloth(A, B, N, M, cel, u0, v0, u1, m); cloth(M, N, C, E, cel, u0, m, u1, v1); return; }
    const bu = Math.floor(Math.min(u0, u1) + 1e-6), bv = Math.floor(Math.min(v0, v1) + 1e-6), k = t => Math.min(0.996, Math.max(0.004, t)); g.quad(A, B, C, E, 0xffffff, cel, [k(u0 - bu), k(v0 - bv), k(u1 - bu), k(v1 - bv)]);
  };
  const seat = (x, z, f, prio) => {       // f = the way it faces. One cover: up the front, over the top, down the back and round both sides
    const cel = prio ? 'prio' : fabric, w = 0.43, S = 1.81, SH = ngr ? 0xb3b3ae : 0xaca796, at = (e, q) => [x + e * f * w / 2, FLOOR + q[0], z + f * q[1]], len = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) * S, U0 = 0.02, U1 = U0 + w * S;
    // pts: the line down the middle of the cover. rim: where the side panel ends, opposite each point (only where there is a side)
    const cover = (pts, rim, v) => { for (let i = 0; i < pts.length - 1; i++) {
      const p = pts[i], q = pts[i + 1], v1 = v + len(p, q); cloth(at(-1, p), at(1, p), at(1, q), at(-1, q), cel, U0, v, U1, v1);
      if (rim[i + 1]) { const d = Math.max(len(p, rim[i]), len(q, rim[i + 1])); cloth(at(1, p), at(1, rim[i]), at(1, rim[i + 1]), at(1, q), cel, U1, v, U1 + d, v1); cloth(at(-1, rim[i]), at(-1, p), at(-1, q), at(-1, rim[i + 1]), cel, U0 - d, v, U0, v1); }
      v = v1; } return v; };
    const v = cover([[0.35, 0.43], [0.43, 0.44], [0.47, 0.38], [0.44, 0.02]], [[0.35, 0.43], [0.35, 0.425], [0.345, 0.38], [0.34, -0.06]], 0);      // cushion
    cover([[0.44, 0.04], [0.62, -0.02], [0.95, -0.07], [1.12, -0.13], [1.15, -0.17], [0.95, -0.155], [0.34, -0.068]], [[0.4, -0.077], [0.62, -0.108], [0.95, -0.155], [1.12, -0.168], [1.15, -0.17]], v);      // back rest, front and rear
    g.quad(at(-1, [0.34, -0.068]), at(1, [0.34, -0.068]), at(1, [0.35, 0.43]), at(-1, [0.35, 0.43]), SH);      // the tray underneath
    seats.push({ x, z: z + f * 0.07, f, prio });
  };
  const PITCH = 0.84;
  spans.forEach(([a, b], si) => {
    const lo2 = a + (si ? 0.36 : 0.62), hi = b - (si === 2 ? (cab ? 0.5 : 0.62) : 0.36), n = Math.floor((hi - lo2 + 0.1) / PITCH); if (n < 1) return; const pad = (hi - lo2 - n * PITCH) / 2;
    for (let i = 0; i < n; i++) { const f = si === 0 ? 1 : si === 2 ? -1 : i < n / 2 ? -1 : 1, z = lo2 + pad + i * PITCH + (f > 0 ? 0.2 : PITCH - 0.2), prio = si === 1 && (i === 0 || i === n - 1);
      for (const s of [-1, 1]) { if (role === 'mid' && si === 1 && i === 0 && s > 0) continue; for (const x of [0.62, 1.06]) seat(s * x, z, f, prio); g.box(s * 0.84, FLOOR + 0.17, z + f * 0.2, 0.5, 0.34, 0.07, STEEL); g.box(s * 0.84, FLOOR + 0.02, z + f * 0.2, 0.62, 0.04, 0.3, STEEL); g.rod([s * 0.42, FLOOR + 1.0, z - f * 0.16], [s * 0.42, FLOOR + 1.18, z - f * 0.15], 0.016, YEL); g.rod([s * 0.42, FLOOR + 1.18, z - f * 0.15], [s * 0.62, FLOOR + 1.2, z - f * 0.15], 0.016, YEL); }
      if (prio) for (const s of [-1, 1]) if (seats.length) g.wall(s, 2.84, z, 0.26, 0.12, 'prio2'); }
  });
  if (role === 'mid') { const z = D[0] + 1.5; g.quad([0.5, FLOOR + 0.006, z + 0.5], [1.2, FLOOR + 0.006, z + 0.5], [1.2, FLOOR + 0.006, z - 0.3], [0.5, FLOOR + 0.006, z - 0.3], 0xffffff, 'prio2', [0.02, 0.15, 0.37, 0.85]); for (let i = 0; i < 3; i++) { const q = D[0] + 1.48 + i * 0.5; if (q > D[1] - 1.5) break; g.box(1.25, 1.5, q, 0.09, 0.5, 0.45, 0xdad6ca); g.box(1.25, 1.235, q, 0.1, 0.035, 0.45, 0xaab0b2); g.wall(1, 1.56, q, 0.34, 0.178, 'fold', 0.004, 1.205); for (const a of [-0.2, 0.2]) g.screw([1.205, 1.3, q + a], [-1, 0, 0], 0.008); } g.pipe([[1.28, 1.86, D[0] + 1.25], [1.2, 1.86, D[0] + 1.3], [1.2, 1.86, D[0] + 2.7], [1.28, 1.86, D[0] + 2.75]], 0.017, YEL); }        // wheelchair space: folding seats on the wall and a rail
  const cutC = g.i.length;
  // posters above and between the windows
  let pi = (key.length * 3 + (cab ? 2 : 0)) % 8; for (const s of [-1, 1]) spans.forEach(([a, b], si) => { if (b - a < 2.5) return; for (const z of si === 1 ? [a + 2.3, (a + b) / 2, b - 2.3] : [(a + b) / 2]) { g.quad([s * 1.285, 2.8, z - s * 0.6], [s * 1.285, 2.8, z + s * 0.6], [s * 1.2, 3.1, z + s * 0.6], [s * 1.2, 3.1, z - s * 0.6], 0xffffff, 'card' + (pi++ % 8)); } });
  const cutD = g.i.length;
  // car ends
  const ending = (f, z, gang) => {       // f = the way the wall faces
    if (gang) {
      for (const s of [-1, 1]) g.box(s * 0.88, 2.1, z - f * 0.03, 0.86, 2.24, 0.06, WALL); g.box(0, 3.1, z - f * 0.03, 0.92, 0.24, 0.06, WALL); for (const s of [-1, 1]) { g.box(s * 0.47, 2.0, z - f * 0.02, 0.05, 2.0, 0.1, DK); g.box(s * 0.5, 2.0, z - f * 0.32, 0.05, 2.05, 0.6, 0x23272b); } g.box(0, 3.0, z - f * 0.32, 1.0, 0.05, 0.6, 0x23272b); g.box(0, FLOOR - 0.012, z - f * 0.32, 0.95, 0.03, 0.62, 0x777d82);
    } else { g.box(0, 2.1, z - f * 0.03, 2.6, 2.24, 0.06, WALL); const W2 = ngr ? 0xb9bcbc : 0xb7b2a2; g.box(0, 1.98, z + f * 0.012, 0.78, 1.94, 0.02, W2); for (const s of [-1, 1]) g.box(s * 0.415, 1.99, z + f * 0.018, 0.05, 2.0, 0.036, STEEL); g.box(0, 2.98, z + f * 0.018, 0.88, 0.05, 0.036, STEEL); g.box(0, 3.08, z + f * 0.02, 0.8, 0.09, 0.03, 0x4a5157); for (let i = 0; i < 5; i++) g.box(0, 3.048 + i * 0.016, z + f * 0.037, 0.78, 0.005, 0.004, 0x7c858b);      // the solid crew door in its metal frame, the air grille over it
      for (const s of [-1, 1]) { g.box(s * 0.27, 1.4, z + f * 0.023, 0.005, 0.6, 0.003, 0x8b9196); g.box(0, 1.4 + s * 0.3, z + f * 0.023, 0.54, 0.005, 0.003, 0x8b9196); } g.box(-f * 0.3, 1.92, z + f * 0.024, 0.075, 0.2, 0.008, STEEL); g.box(-f * 0.3, 1.93, z + f * 0.029, 0.045, 0.13, 0.002, 0x4a4f53); g.rod([0, 2.62, z + f * 0.02], [0, 2.62, z + f * 0.03], 0.02, STEEL); g.rod([0, 2.62, z + f * 0.02], [0, 2.62, z + f * 0.032], 0.011, 0x0c0e10);      // recessed handle, the driver's peephole
      g.end(f, 0, 2.3, z + f * 0.0235, 0.36, 0.18, 'staff'); }
    { const X = f * -0.9, F = z + f * 0.012; g.box(X, 2.18, z + f * 0.004, 0.66, 0.9, 0.012, 0xc3c6c5); g.end(f, X, 2.18, F, 0.6, 0.84, 'mapd'); for (const a of [-0.315, 0.315]) for (const b of [-0.4, 0, 0.4]) g.screw([X + a, 2.18 + b, z + f * 0.011], [0, 0, f], 0.008); g.box(X, 1.42, z + f * 0.004, 0.5, 0.46, 0.012, 0xc3c6c5); g.end(f, X, 1.42, F, 0.46, 0.23, 'map'); }
    if (!gang) { const P = [[-0.42, 3.0], [0.42, 3.0]]; void P; pid.quad([-f * 0.36, 3.04, z + f * 0.045], [f * 0.36, 3.04, z + f * 0.045], [f * 0.36, 3.12, z + f * 0.045], [-f * 0.36, 3.12, z + f * 0.045], 0xffffff); g.rod([f * 0.5, 3.2, z + f * 0.3], [f * 0.5, 3.15, z + f * 0.3], 0.06, 0xe8e8e4); g.rod([f * 0.5, 3.16, z + f * 0.3], [f * 0.5, 3.12, z + f * 0.3], 0.038, 0x15181b); for (let i = -3; i < 4; i++) for (const e of [1.1, 1.7]) g.screw([i * 0.085, e, z + f * 0.022], [0, 0, f], 0.008); }      // where the train goes, over the crew door, and a camera
    // emergency equipment on the other side
    const x = f * 0.88; g.box(x, 1.62, z + f * 0.05, 0.36, 0.72, 0.1, 0xd9dde0); g.box(x, 1.62, z + f * 0.102, 0.3, 0.64, 0.006, 0x8f989e); g.rod([x - 0.06, 1.36, z + f * 0.16], [x - 0.06, 1.82, z + f * 0.16], 0.062, 0xc4161c); g.rod([x - 0.06, 1.82, z + f * 0.16], [x - 0.06, 1.9, z + f * 0.16], 0.025, 0x1b1d1f); g.rod([x - 0.06, 1.88, z + f * 0.16], [x + 0.05, 1.7, z + f * 0.17], 0.012, 0x1b1d1f); g.end(f, x, 2.08, z + f * 0.004, 0.36, 0.18, 'exting');
    g.box(x - 0.14, 2.36, z + f * 0.05, 0.28, 0.2, 0.1, 0x0f7f3f); g.end(f, x - 0.14, 2.36, z + f * 0.102, 0.27, 0.15, 'aid'); g.box(x + 0.17, 2.38, z + f * 0.04, 0.24, 0.26, 0.07, 0xc4161c); gl.quad([x + 0.06, 2.27, z + f * 0.09], [x + 0.28, 2.27, z + f * 0.09], [x + 0.28, 2.49, z + f * 0.09], [x + 0.06, 2.49, z + f * 0.09], 0xffffff); g.rod([x + 0.1, 2.3, z + f * 0.082], [x + 0.2, 2.46, z + f * 0.082], 0.01, 0x8a5a2c); g.box(x + 0.21, 2.46, z + f * 0.082, 0.1, 0.03, 0.02, 0xb9bec2); g.end(f, x + 0.17, 2.6, z + f * 0.004, 0.26, 0.13, 'tools');
    g.end(f, f * -0.9, 2.62, z + f * 0.004, 0.24, 0.12, 'cctv');
  };
  ending(1, z0, true); ending(-1, end, !cab);
const cutE = g.i.length;
for (const [s, dz] of [[1, D[0]], [-1, D[1]]]) g.wall(-s, 2.84, dz + 1.4, 0.24, 0.12, 'nosmoke');
  for (const z of [D[0] + 2, D[1] - 2]) { g.rod([0, 3.2, z], [0, 3.165, z], 0.07, 0xe8e8e4); g.rod([0, 3.17, z], [0, 3.135, z], 0.045, 0x15181b); for (const a of [-0.09, 0.09]) g.screw([a, 3.197, z], [0, -1, 0], 0.008); }      // cameras
  if (ngr) for (const dz of D) for (const s of [-1, 1]) { const z = dz + s * 1.62; g.box(s * 1.285, 2.32, z, 0.03, 0.36, 0.56, 0x24282b); g.wall(s, 2.32, z, 0.5, 0.3125, 'screen', 0.032); }
  // door leaves: side s, sliding towards d
  const leaves = {}; for (const s of [-1, 1]) for (const d of [-1, 1]) { const a = new Bag(), w = new Bag(), hw = ngr ? 0.78 : 0.8, X = s * 1.33; for (const dz of D) { const p = dz + (d < 0 ? -hw : 0), q = p + hw, m = (p + q) / 2; const LF = ngr ? 0xbabcb9 : 0xb9b4a3, IX = 1.3125, e0 = d < 0 ? p + 0.1 : p + 0.18, e1 = d < 0 ? q - 0.18 : q - 0.1, wm = (e0 + e1) / 2, ww = e1 - e0, left = d === -s; a.box(X, 1.415, m, 0.035, 0.83, hw, LF); a.box(X, 2.935, m, 0.035, 0.27, hw, LF); a.box(X, 2.32, (p + e0) / 2, 0.035, 0.98, e0 - p, LF); a.box(X, 2.32, (q + e1) / 2, 0.035, 0.98, q - e1, LF);
      for (const y of [1.835, 2.795]) a.box(X, y, wm, 0.05, 0.03, ww + 0.03, 0x17191b); for (const z of [e0, e1]) a.box(X, 2.315, z, 0.05, 0.96, 0.03, 0x17191b);      // the black rubber round the window
      const at = (y, z, w2, h, c, o = 0.004) => a.wall(s, y, z, w2, h, c, o, IX); at(1.98, dz + d * 0.073, 0.128, 1.62, left ? 'stripe0' : 'stripe1'); a.box(X - s * 0.004, 2.0, dz + d * 0.004, 0.04, 2.0, 0.009, 0x101214); at(2.885, wm + d * 0.01, 0.4, 0.0875, 'keep'); at(1.67, wm, 0.36, 0.176, 'caution'); at(1.12, m, hw - 0.02, 0.22, 'steel', 0.003); at(1.98, dz + d * 0.075, 0.112, left ? 0.15 : 0.168, left ? 'push' : 'button', 0.007);
      a.box(s * 1.306, 1.8, dz + d * 0.075, 0.008, 0.12, 0.05, 0xb9bec0); a.box(s * 1.3, 1.8, dz + d * 0.075, 0.004, 0.08, 0.026, 0x4c5154); if (!left) { a.rod([s * 1.31, 2.005, dz + d * 0.075], [s * 1.294, 2.005, dz + d * 0.075], 0.03, 0x22262a); a.rod([s * 1.3, 2.005, dz + d * 0.075], [s * 1.29, 2.005, dz + d * 0.075], 0.021, 0x35c46a); } for (const y of [1.28, 3.02]) for (const z of [p + 0.08, q - 0.08]) if (Math.abs(z - dz) > 0.2) a.screw([s * 1.3125, y, z], [-s, 0, 0], 0.008);
      w.quad([X, 1.85, e0], [X, 1.85, e1], [X, 2.78, e1], [X, 2.78, e0], 0xffffff); }
    leaves[s + ',' + d] = [a.build(), w.build()]; }
  // places to stand: the door areas first, then along the aisle
  const stand = []; for (const [gx, gz] of [[0.85, 0.66], [-0.85, 0.66], [0.85, -0.66], [-0.85, -0.66], [0.45, 0.3], [-0.45, -0.3], [0.5, -0.72], [-0.5, 0.72], [0.9, 0.12], [-0.9, -0.12], [0.02, 0.8], [0.0, -0.85], [0.45, -0.22], [-0.42, 0.24]]) for (const d of D) stand.push([gx, d + gz]);
  for (let z = z0 + 1.1; z < end - 0.9; z += 0.62) if (!D.some(d => Math.abs(d - z) < 1.25)) stand.push([(stand.length % 2 ? 0.1 : -0.1), z]);
  return saloons[key] = { stand, L, cab, D, end, z0, seats, solid: g.build(), outer: (q => { q.setIndex([...g.i.slice(0, cutA), ...g.i.slice(cutB, cutC), ...g.i.slice(cutD, cutE)]); return q; })(g.build()), glass: gl.build(), glow: lo.build(), pid: (q => { const u = q.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, i % 4 === 1 || i % 4 === 2 ? 1 : 0, i % 4 > 1 ? 1 : 0); return q; })(pid.build()), leaves };
}

// ------------------------------------------------------------------ people: instanced body parts, posed from a few joint angles
// what people read: the text is drawn with small dark bars, so no picture is needed. The page faces the reader (+z is up the page, y = towards the eyes)
const READ = () => {
  const bx = (x, y, z, sx, sy, sz, hex, rz = 0) => { const g = new THREE.BoxGeometry(sx, sy, sz); g.rotateZ(rz); g.translate(x, y, z); const c = new THREE.Color(hex), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const page = (s, w, h, tilt, hex, lines, pic) => { const L = [bx(s * w / 2 * Math.cos(tilt), w / 2 * Math.sin(tilt), 0, w, 0.004, h, hex, s * tilt)]; const up = u => [s * u * Math.cos(tilt), u * Math.sin(tilt) + 0.004]; for (let i = 0; i < lines; i++) { const z = h * (0.42 - 0.84 * (i + 0.5) / lines); if (pic && z > 0 && z < h * 0.36) continue; const [x, y] = up(w * 0.5); L.push(bx(x, y, z, w * (i % 5 === 4 ? 0.55 : 0.8), 0.002, h * 0.28 / lines, 0x55565a, s * tilt)); } if (pic) { const [x, y] = up(w * 0.5); L.push(bx(x, y, h * 0.18, w * 0.8, 0.002, h * 0.3, 0x7f8f9c, s * tilt), bx(x, y, h * 0.42, w * 0.84, 0.002, h * 0.07, 0x1c1c1e, s * tilt)); } return L; };
  return {
    paper: mergeGeometries([...page(-1, 0.29, 0.4, 0.28, 0xe9e5d8, 11, false), ...page(1, 0.29, 0.4, 0.28, 0xece8dc, 11, true)]),
    book: mergeGeometries([...page(-1, 0.125, 0.2, 0.3, 0xf3eedf, 12, false), ...page(1, 0.125, 0.2, 0.3, 0xf3eedf, 12, false), bx(-0.063, 0.008, 0, 0.134, 0.006, 0.21, 0x7a2430, -0.3), bx(0.063, 0.008, 0, 0.134, 0.006, 0.21, 0x7a2430, 0.3), bx(0, -0.008, 0, 0.022, 0.012, 0.21, 0x7a2430)]),
    tablet: mergeGeometries([bx(0, 0, 0, 0.19, 0.009, 0.26, 0x26292d), bx(0, 0.006, 0, 0.17, 0.002, 0.236, 0xdfeaf2), bx(0, 0.008, 0.07, 0.15, 0.002, 0.075, 0x3f86c4), ...[0, 1, 2, 3, 4].map(i => bx(i === 4 ? -0.03 : 0, 0.008, 0.012 - i * 0.024, i === 4 ? 0.09 : 0.15, 0.002, 0.008, 0x6a7278))]),
    cell: mergeGeometries([bx(0, 0, 0, 0.078, 0.009, 0.155, 0x17191c), bx(0, 0.006, 0, 0.07, 0.002, 0.142, 0xe6eef4), bx(0, 0.008, 0.035, 0.06, 0.002, 0.05, 0xd98a3a), ...[0, 1, 2].map(i => bx(0, 0.008, -0.008 - i * 0.018, 0.058, 0.002, 0.007, 0x6a7278))]),
  };
}, READS = ['paper', 'book', 'cell', 'tablet'];
const PART = READ(), CAP = 150;
let readMat = null;
class Crowd {      // the passengers of one car. Their bodies are drawn together with everybody else in the city (people.js), here are only the things they read
  constructor() { this.g = new THREE.Group(); this.m = {}; for (const k in PART) { const m = new THREE.InstancedMesh(PART[k], readMat ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, emissive: 0xffffff, emissiveIntensity: 0.04 }), CAP); m.frustumCulled = false; m.receiveShadow = true; m.count = 0; m.setColorAt(0, C1.setHex(0)); m.k = 0; this.g.add(m); this.m[k] = m; } }
  begin() { for (const k in this.m) this.m[k].k = 0; this.g.parent.updateWorldMatrix(true, false); this.W = this.g.parent.matrixWorld; }
  // one person: feet at (x, y, z), turned to yaw; pose 'sit' | 'stand' | 'walk' with phase
  put(P, x, y, z, yaw, pose, ph) {
    const h = P.h, sit = pose === 'sit', k = sit ? (P.look ? P.read : P.phone ? 'cell' : '') : ''; BASE.makeTranslation(x, y, z).multiply(RY.makeRotationY(yaw)).multiply(TMP.makeScale(h, h, h));
    if (k) { const m = this.m[k]; if (m.k < CAP) { m.setMatrixAt(m.k, TMP.makeRotationX(k === 'paper' ? -0.95 : -0.75).multiply(RY.makeRotationY(Math.PI)).setPosition(0, k === 'paper' ? 0.97 : 0.93, k === 'paper' ? 0.5 : 0.47).premultiply(BASE)); m.setColorAt(m.k++, C1.setHex(k === 'book' ? P.bookc : 0xffffff)); } }
    BASE.premultiply(this.W); folk.addM(P, BASE, sit ? (k ? POSE.read : POSE.sit) : pose === 'walk' ? POSE.walk : P.rail ? POSE.rail : P.phone ? POSE.phone : POSE.stand, ph, P.turn, this.glow ?? uInt.value);
  }
  end() { for (const k in this.m) { const m = this.m[k]; m.count = m.k; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }
  dispose() { this.g.removeFromParent(); for (const k in this.m) this.m[k].dispose(); }
}
let folk = null;
const RY = new THREE.Matrix4(), BASE = new THREE.Matrix4(), TMP = new THREE.Matrix4(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0), C1 = new THREE.Color();
const person = r => { const pk = a => a[r() * a.length | 0], L = makeLook(r, 'train'); return Object.assign(L, { phone: r() < 0.34, read: ['paper', 'book', 'cell', 'cell', 'tablet', 'book', 'cell', 'tablet', 'paper'][r() * 9 | 0], bookc: pk([0xffffff, 0xf6f2ff, 0xfff4e0]), look: r() < 0.4, turn: (r() - 0.5) * 0.9, rail: r() < 0.5 && L.name !== 'suit' && L.name !== 'school' }); };

const standee = (C, k, p) => { const [x, z] = C.S.stand[k], r = C.r; C.inUse.add(k); return Object.assign(p, { P: p.P || person(r), seat: -1, spot: k, st: 'stand', x: x + (r() - 0.5) * 0.08, z: z + (r() - 0.5) * 0.08, yaw: Math.abs(x) > 0.3 ? -Math.sign(x) * 1.57 + (r() - 0.5) * 1.6 : r() * 6.28, home: true }); };
// ------------------------------------------------------------------ the people of one car
const eyeV = new THREE.Vector3(); let serial = 0;
function fillCar(T, ci) {
  const car = T.model.cars[ci], S = saloon(T.model.base, car.role), r = rng(7000 + (++serial) * 131), all = T.cars?.[ci] ?? 40, full = Math.min(1, all / (T.cap / T.model.cars.length)), want = Math.min(S.seats.length * (full > 0.7 ? 1 : 0.9), all * 0.75) | 0, list = [], order = S.seats.map((s, i) => [r() + (Math.abs(s.x) < 0.8 ? 0.35 : 0), i]).sort((a, b) => a[0] - b[0]);
  const taken = new Set(); for (let k = 0; k < want; k++) { const i = order[k][1], s = S.seats[i]; taken.add(i); list.push({ P: person(r), seat: i, st: 'sit', x: s.x, z: s.z, yaw: s.f > 0 ? 0 : Math.PI }); }
  const inUse = new Set(), C = { T, ci, car, S, r, list, taken, inUse, crowd: null, leg: -1, packed: T.packed, full };
  for (let k = 0, n = Math.min(S.stand.length, Math.round(1 + r() * 3 + Math.max(0, full - 0.45) / 0.55 * S.stand.length)); k < n; k++) list.push(standee(C, k, {}));
  return C;
}
// people leave and join while the doors are open: side = the platform side in body coordinates
function startExchange(C, side) {
  const { S, r, list, taken, T } = C, stop = T.R.stop(T.si), busy = stop && /^(C|RS)$/.test(stop.st) ? 1.5 : 1, log = T.log?.get(T.si), nc = T.model.cars.length, nOff = Math.min(22, list.length, Math.max(1, Math.round(log ? log.off / nc * (0.8 + r() * 0.4) : list.length * 0.15 * busy))), free = S.seats.map((_, i) => i).filter(i => !taken.has(i)), rest = S.stand.map((_, i) => i).filter(i => !C.inUse.has(i)), nOn = Math.min(22, free.length + rest.length, Math.max(1, Math.round(log ? log.on / nc * (0.8 + r() * 0.4) : (3 + r() * 4) * busy)));
  const near = z => S.D.reduce((a, b) => Math.abs(b - z) < Math.abs(a - z) ? b : a), q = { [S.D[0]]: 0, [S.D[1]]: 0 };
  const go = list.filter(p => p.st === 'sit' || p.st === 'stand').sort(() => r() - 0.5).slice(0, nOff);
  for (const p of go) { const dz = near(p.z), k = q[dz]++, j = (r() - 0.5) * 0.5, off = (r() < 0.5 ? -1 : 1) * (3 + r() * 7); p.wait = 0.2 + k * 0.62; if (p.seat >= 0) taken.delete(p.seat); if (p.spot != null) { C.inUse.delete(p.spot); p.spot = null; } p.st = 'go'; p.path = [...(p.seat >= 0 ? [[(r() - 0.5) * 0.16, p.z + (Math.cos(p.yaw) > 0 ? 0.42 : -0.42)]] : []), [side * 0.25, dz + j * 0.6], [side * 1.2, dz + j], [side * 2.2, dz + j * 2], [side * (2.4 + r() * 0.6), dz + off]]; p.seat = -1; p.gone = true; }
  for (let k = 0; k < nOn; k++) { const dz = S.D[k % 2], w = q[dz]++, sg = k % 4 < 2 ? 1 : -1;
    if (!free.length) { const i = rest.shift(), [sx, sz] = S.stand[i], ph = 0.2; C.inUse.add(i); list.push({ P: person(r), seat: -1, spot: i, standAt: i, st: 'queue', wait: 1.2 + w * 0.62, x: side * (2.1 + r() * 0.8), z: dz + sg * (0.9 + r() * 2), yaw: -side * 1.57, path: [[side * 1.9, dz + (r() - 0.5) * 0.5], [side * 0.7, dz + (r() - 0.5) * ph], [0, dz + (sz > dz ? 0.3 : -0.3)], [sx, sz]] }); continue; }
    const i = free.splice(r() * free.length | 0, 1)[0], s = S.seats[i], f = s.f; taken.add(i);
    list.push({ P: person(r), seat: i, st: 'queue', wait: 1.2 + w * 0.62, x: side * (2.1 + r() * 0.8), z: dz + sg * (1.1 + r() * 1.5), yaw: -side * 1.57, path: [[side * 1.9, dz + (r() - 0.5) * 0.5], [side * 0.7, dz + (r() - 0.5) * 0.4], [(r() - 0.5) * 0.16, dz + (s.z > dz ? 0.6 : -0.6)], [(r() - 0.5) * 0.16, s.z + f * 0.42], [s.x, s.z + f * 0.3]], sitAt: i }); }
}
function stepPeople(C, dt, side, open) {
  const { S, list } = C;
  for (let i = list.length - 1; i >= 0; i--) { const p = list[i]; if (p.st === 'sit' || p.st === 'stand') continue;
    if (p.wait > 0) { p.wait -= dt; continue; } const out = Math.abs(p.x) > 1.4;
    if (!open && p.st === 'queue' && Math.abs(p.x) > 1.25) { if (p.sitAt != null) { C.taken.delete(p.sitAt); p.sitAt = null; } if (p.spot != null) { C.inUse.delete(p.spot); p.spot = null; } p.seat = -1; p.st = 'go'; p.gone = true; p.path = [[p.x + Math.sign(p.x) * 1.2, p.z + 4]]; }      // too late: the doors are closing
    if (!open && p.gone && !out && Math.abs(p.x) > 0.3 === false) { p.gone = false; p.st = 'stand'; p.home = true; continue; }          // missed the stop, stays on board
    if (!open && p.gone && !out) { p.path = [[Math.sign(p.x || 1) * 0.6, p.z]]; p.gone = false; p.st = 'go'; p.stay = true; }
    p.st = p.st === 'queue' ? 'queue' : 'go'; let d = 1.25 * dt; p.ph = (p.ph || 0) + dt * 6.6;
    while (d > 0 && p.path.length) { const [tx, tz] = p.path[0], ex = tx - p.x, ez = tz - p.z, l = Math.hypot(ex, ez); if (l <= d) { p.x = tx; p.z = tz; d -= l; p.path.shift(); } else { p.x += ex / l * d; p.z += ez / l * d; const w = Math.atan2(ex, ez), e = Math.atan2(Math.sin(w - p.yaw), Math.cos(w - p.yaw)); p.yaw += e * Math.min(1, dt * 7); d = 0; } }
    if (!p.path.length) { if (p.gone) list.splice(i, 1); else if (p.sitAt != null) { const s = S.seats[p.sitAt]; p.x = s.x; p.z = s.z; p.yaw = s.f > 0 ? 0 : Math.PI; p.st = 'sit'; p.sitAt = null; } else { p.st = 'stand'; p.home = true; } }
  }
}
function drawPeople(C, inside, hide, t) {
  const R = C.crowd; R.begin();
  for (const p of C.list) { if (!inside && Math.abs(p.x) < 1.42) continue; if (inside && C.eye && Math.abs(p.x - C.eye.x) < 0.5 && Math.abs(p.z - C.eye.z) < 0.5) continue;      // whoever stands where the camera is steps out of the picture
    if (p.seat >= 0 && p.seat === hide && p.st === 'sit') continue; const pose = p.st === 'sit' ? 'sit' : p.st === 'stand' || p.wait > 0 ? 'stand' : 'walk', sway = pose === 'stand' && p.home ? Math.sin(t * 1.3 + p.z * 7) * 0.02 : 0; R.put(p.P, p.x + sway, FLOOR, p.z, p.yaw, pose, p.ph || 0); }
  R.end();
}

// ------------------------------------------------------------------ manager
export function buildInteriors(APP) {
  folk = APP.life.people.folk; const { hooks, env, sim, camera } = APP, cars = new Map(), key = (T, ci) => T.id + ':' + ci; let ride = null, t = 0, pic = 0;
  const pc = document.createElement('canvas'); pc.width = 1024; pc.height = 114; const ptex = new THREE.CanvasTexture(pc); ptex.colorSpace = THREE.SRGBColorSpace; ptex.anisotropy = 4; const pmat = new THREE.MeshBasicMaterial({ map: ptex, toneMapped: false }); let last = '';
  function drawPid(T) {                    // sign over the doors: line diagram with the next stop
    const R = T.R, n = R.stops.length, st = R.stop(T.si), dw = T.state === 'dwell', tx = [T.id, T.si, dw, T.door > 0.05].join(); if (tx === last) return; last = tx; const g = pc.getContext('2d'); g.fillStyle = '#0a1016'; g.fillRect(0, 0, 1024, 114); g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = 'bold 40px Arial'; g.fillStyle = '#ffb52e';
    g.fillText(st ? (dw ? 'This stop: ' : 'Next stop: ') + st.name : 'To ' + T.dest.replace(/^\S+ /, ''), 20, 30, 620); g.textAlign = 'right'; g.font = '28px Arial'; g.fillStyle = '#dfe8ee'; g.fillText(T.door > 0.05 ? 'Doors open' : 'To ' + T.dest.replace(/^\S+ /, ''), 1004, 30, 350);
    g.strokeStyle = '#3f9bd8'; g.lineWidth = 6; g.beginPath(); g.moveTo(60, 72); g.lineTo(964, 72); g.stroke(); const i0 = ((T.si % n) + n) % n; R.stops.forEach((s, i) => { const x = 60 + 904 * (n > 1 ? i / (n - 1) : 0.5); g.fillStyle = i === i0 ? '#ffb52e' : R.loop || i > i0 ? '#fff' : '#5a6872'; g.beginPath(); g.arc(x, 72, i === i0 ? 10 : 7, 0, 7); g.fill(); g.font = (i === i0 ? 'bold ' : '') + '17px Arial'; g.textAlign = i === 0 ? 'left' : i === n - 1 ? 'right' : 'center'; g.fillText(s.name, i === 0 ? 20 : i === n - 1 ? 1004 : x, 98, 904 / Math.max(1, n - 1) - 6); }); ptex.needsUpdate = true;
  }
  const rec = (T, ci) => { const k = key(T, ci); let C = cars.get(k); if (C && C.packed !== T.packed) { drop(k, C); C = null; } if (!C) cars.set(k, C = fillCar(T, ci)); C.seen = t; return C; };
  const show = C => { if (!C.crowd) { C.crowd = new Crowd(); C.holder = new THREE.Group(); C.holder.rotation.y = C.car.flip ? Math.PI : 0; C.holder.add(C.crowd.g); C.car.obj.add(C.holder); } };
  const room = C => {                  // the saloon model itself
    if (C.room) return; SG?.drop(C); show(C); const M = mats(), S = C.S, g = C.room = new THREE.Group(); const add = (geo, m, sh) => { const o = new THREE.Mesh(geo, m); o.castShadow = !!sh; o.receiveShadow = !!sh; o.frustumCulled = false; g.add(o); return o; };
    add(S.solid, M.solid, true); add(S.glow, M.glow); add(S.pid, pmat); C.leaf = {}; for (const k in S.leaves) { const q = new THREE.Group(); const a = new THREE.Mesh(S.leaves[k][0], M.solid), b = new THREE.Mesh(S.leaves[k][1], M.glass); a.receiveShadow = true; b.renderOrder = 4; q.add(a, b); a.frustumCulled = b.frustumCulled = false; g.add(q); C.leaf[k] = q; } add(S.glass, M.glass).renderOrder = 4;
    C.holder.add(g); C.shell = []; C.car.obj.children[0].traverse(o => { if (o.isMesh && o.visible && o.material.blending !== THREE.AdditiveBlending) { o.visible = false; C.shell.push(o); } });
  };
  const unroom = C => { if (!C.room) return; C.room.removeFromParent(); C.room = null; for (const o of C.shell) if (o.userData.cab) o.userData.cab(o); else o.visible = true; C.shell = []; };      // a car whose cab is being looked out of stays hidden
  const SG = LITE ? null : buildSeeGlass(APP, { saloon, mats, Bag, litWith }), drop = (k, C) => { unroom(C); SG?.drop(C); C.crowd?.dispose(); C.holder?.removeFromParent(); cars.delete(k); };
  const api = APP.interiors = {
    saloon, rec, uInt, glass: SG,
    ride(T, ci, hide = -1) { ride = T ? { T, ci, hide } : null; },            // called every frame by the inside views
    joined: (T, a, b) => { const n = T.model.spec.cars.length; return b >= 0 && b < T.model.cars.length && Math.floor(a / n) === Math.floor(b / n); },
    update(dtSim, dt) {
      t += dt; const keep = new Set(), dts = Math.min(dtSim, 0.5);
      if (ride && sim.trains.includes(ride.T)) { const { T, ci } = ride; for (const j of [ci - 1, ci, ci + 1]) if (T.model.cars[j] && (j === ci || api.joined(T, ci, j))) { const C = rec(T, j); room(C); keep.add(C); } drawPid(T); uInt.value = (0.11 + 0.6 * Math.max(env.night, APP.tunnelDark || 0)) * (T.noLights ? 0.12 : 1); }
      else { let best = null, bd = 190; for (const T of sim.trains) if (T.state === 'dwell' && T.doorSide) for (const c of [0, T.model.cars.length >> 1, T.model.cars.length - 1]) { const d = camera.position.distanceTo(T.model.cars[c].obj.position); if (d < bd) { bd = d; best = T; } } if (best) best.model.cars.forEach((_, j) => { const C = rec(best, j); unroom(C); show(C); keep.add(C); }); uInt.value = 0.1 + 0.4 * env.night; }
      if (SG) { pic++; SG.light(); const now = SG.pick(); let fresh = 0; for (const [T, i, d] of now) { const ob = T.model.cars[i].obj; if (!ob.children[0].children[0].visible && !cars.get(key(T, i))?.see || cars.get(key(T, i))?.room || !cars.has(key(T, i)) && fresh++ > 1) continue; const C = rec(T, i); if (!ob.children[0].children[0].visible) { SG.drop(C); continue; } show(C); if (!C.see) SG.add(C); C.near = d; C.mark = pic; keep.add(C); } for (const C of cars.values()) if (C.see && C.mark !== pic) SG.drop(C); }      // cars close by: dark windows with the people behind them
      for (const [k, C] of cars) {
        const T = C.T, inside = !!ride && ride.T === T; if (!keep.has(C)) { if (!sim.trains.includes(T) || t - C.seen > 20) { drop(k, C); continue; } unroom(C); if (C.crowd) { C.crowd.dispose(); C.crowd = null; C.holder.removeFromParent(); C.holder = null; } }
        const side = T.doorSide ? (C.car.flip ? -T.doorSide : T.doorSide) : 0, open = T.state === 'dwell' && T.door > 0.55 && T.dwell > 6; if (open && side && C.leg !== T.si) { C.leg = T.si; startExchange(C, side); } if (dtSim > 0) stepPeople(C, dts, side, open || (T.door > 0.55 && T.state === 'dwell'));
        if (!C.crowd) continue; C.eye = inside && ride.hide < 0 && C.room ? C.holder.worldToLocal(eyeV.copy(camera.position)) : null; C.crowd.glow = C.see ? SG.uOut.value * 0.8 : null; if (C.see) SG.frame(C, C.near, folk); drawPeople(C, inside && !!C.room || !!C.see, inside && ride.ci === C.ci ? ride.hide : -1, t);
        if (C.room) { const a = T.door || 0, e = a * a * (3 - 2 * a); for (const s of [-1, 1]) for (const d of [-1, 1]) { const q = C.leaf[s + ',' + d], on = side === s ? 1 : 0; q.position.set(s * 0.03 * Math.min(1, a * 5) * on, 0, d * 0.74 * e * on); } }
      }
      ride = null;
    },
  };
  return api;
}
