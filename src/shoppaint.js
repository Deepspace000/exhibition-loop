// The pictures used by streetfronts.js: 32 painted shopfronts, the upper floors of the well-known old buildings, and how name boards are lettered.
import * as THREE from 'three';
import { rng } from './world.js';
import { pick, settle } from './device.js';

export const KIND = { food: [0, 1, 2], cafe: [3, 4], bar: [5, 6], pub: [7, 8], bank: [9], chem: [10], conv: [11], super: [12], cloth: [13, 14, 15], hair: [16], bottle: [17], lease: [18], hotel: [19], office: [20, 21], shop: [22, 23, 24, 25], car: [26], fuel: [26] };
export const LOBBY = [20, 27, 28, 29, 21], LACE = [0.8755, 0.0012, 0.9995, 0.2488];
export const SIGN = [['#16181b', '#f4f2ea'], ['#f3f1ea', '#1b1d20'], ['#7c1f1c', '#f7ead0'], ['#1c3d5a', '#f2f4f6'], ['#1f4a34', '#f3ecd2'], ['#e3b02a', '#1a1a1c'], ['#f5f3ee', '#a5241f'], ['#34302c', '#e6c27a'], ['#0f5f6a', '#f2f7f7'], ['#a83a22', '#fff3e0']];
export const FONT = ['bold {s}px Arial', '600 {s}px Georgia', 'bold {s}px Trebuchet MS', '{s}px Verdana', 'italic bold {s}px Georgia'];

export function shopTexture() {       // each shopfront is 256 x 160 (about 5.5 m by 3.4 m)
  const f = pick(1, 0.6, 0.4), c = document.createElement('canvas'); c.width = 2048 * f | 0; c.height = 640 * f | 0;
  const g = c.getContext('2d'), r = rng(2024); g.scale(c.width / 2048, c.height / 640);
  const P = ['#e8453c', '#f2b632', '#3f8fd0', '#54a860', '#e9e4da', '#c76b98', '#7a5bb0', '#e88a3a', '#2f3338', '#8fc3c9'];
  const any = a => a[(r() * a.length) | 0], R = (x, y, w, h, s) => { g.fillStyle = s; g.fillRect(x, y, w, h); };
  const open = i => { g.save(); g.translate((i % 8) * 256, (i >> 3) * 160); g.beginPath(); g.rect(0, 0, 256, 160); g.clip(); };
  const inside = (x, y, w, h, o) => { const q = g.createLinearGradient(0, 12, 0, 160); q.addColorStop(0, o.a); q.addColorStop(1, o.b); g.fillStyle = q; g.fillRect(x, y, w, h); };
  const base = (i, o) => { open(i); R(0, 0, 256, 160, o.wall); inside(8, 12, 240, 148 - (o.st || 18), o); for (let k = 0; k < (o.lights ?? 7); k++) R(16 + k * 33, 16, 12, 3, 'rgba(255,236,190,.9)'); };
  const frame = (o, cols, door) => {       // window frames, a glass door and the street's reflection
    const h = 148 - (o.st || 18); g.strokeStyle = o.fr; g.lineWidth = 5; g.strokeRect(8, 12, 240, h); for (const x of cols) R(x - 2, 12, 4, h, o.fr);
    if (door) { inside(door + 2, 30, 40, 130, o); R(door - 2, 26, 4, 134, o.fr); R(door + 42, 26, 4, 134, o.fr); R(door, 26, 44, 4, o.fr); R(door + 34, 88, 3, 24, '#d8d8d4'); }
    g.globalAlpha = 0.13; g.fillStyle = '#dff0ff'; for (const q of [[30, 96, 134, 68], [160, 226, 240, 174]]) { g.beginPath(); g.moveTo(q[0], 142); g.lineTo(q[1], 12); g.lineTo(q[2], 12); g.lineTo(q[3], 142); g.fill(); } g.globalAlpha = 1; g.restore();
  };
  const shelves = (x, w, rows = 4) => { for (let k = 0; k < rows; k++) { const y = 46 + k * 25; R(x, y + 17, w, 3, '#d9d5ca'); for (let a = x + 1; a < x + w - 4; a += 5 + r() * 5) { const h = 8 + r() * 8; R(a, y + 17 - h, 4 + r() * 4, h, any(P)); } } };
  const ball = (x, y, q, s) => { g.fillStyle = s; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); };
  const people = n => { for (let k = 0; k < n; k++) { const x = 24 + r() * 200, y = 78 + r() * 18; R(x, y, 12, 62, any(['#2e3440', '#5a4a44', '#7b2f36', '#3c5a70', '#b8b0a0'])); ball(x + 6, y - 6, 6, any(['#caa07e', '#8a6248', '#e0b898'])); } };
  const tables = () => { for (let k = 0; k < 4; k++) { const x = 22 + k * 58; R(x, 112, 34, 3, '#c9a06a'); R(x + 15, 115, 4, 28, '#3a3632'); R(x - 6, 100, 4, 42, '#2a2624'); R(x + 37, 100, 4, 42, '#2a2624'); } };
  const boards = col => { for (let k = 0; k < 5; k++) { R(28 + k * 42, 28, 36, 20, col); for (let j = 0; j < 3; j++) R(31 + k * 42, 32 + j * 5, 12 + r() * 16, 2, '#f4f0e0'); } };
  const pend = () => { for (let k = 0; k < 5; k++) { R(34 + k * 46, 12, 1.5, 24, '#111'); ball(35 + k * 46, 40, 5, '#ffd98a'); } };
  const W = { a: '#8f7452', b: '#3a2c20', fr: '#22201e', wall: '#3b3733' }, L = { a: '#e9e6da', b: '#8f8c84', fr: '#c9cbca', wall: '#d8d4ca' }, N = { a: '#4c5a66', b: '#20262c', fr: '#2a2d30', wall: '#6d6f70' };
  for (const [i, o, col] of [[0, { ...W, wall: '#7a2a22' }, '#8d2a1c'], [1, { ...W, a: '#b59a6a' }, '#1d5a3c'], [2, { ...L, fr: '#b02a22' }, '#d8342a']]) { base(i, o); boards(col); tables(); people(3); R(8, 92, 60, 50, '#b9b2a4'); frame(o, [68, 190], 198); }
  for (const i of [3, 4]) { const o = i === 3 ? W : { ...L, wall: '#2f3a36', fr: '#26302c' }; base(i, o); pend(); R(16, 84, 90, 58, '#6b4a30'); R(16, 80, 90, 5, '#e8e2d2'); R(26, 62, 26, 18, '#c9ccce'); people(4); tables(); frame(o, [120], 186); }
  for (const i of [5, 6]) { const o = { a: i === 5 ? '#4a2440' : '#2c2a44', b: '#100c14', fr: '#0f0f12', wall: '#19181c', lights: 0 }; base(i, o); for (let k = 0; k < 26; k++) R(20 + (k % 13) * 12, 58 + (k / 13 | 0) * 26, 5, 18, any(['#c98a3a', '#58a06a', '#b8d0d8', '#9a3a3a'])); R(16, 76, 164, 2, '#d8a860'); pend(); people(4); R(16, 106, 130, 36, '#3a2418'); frame(o, [150], 196); }
  for (const i of [7, 8]) {        // pubs: tiles to waist height and a heavy timber door
    const o = { a: '#a5824e', b: '#33241a', fr: '#4a2f20', wall: i === 7 ? '#6a2f2a' : '#2f5a50', st: 52 }; base(i, o); people(4); pend(); frame(o, [64, 128, 192], 0); open(i);
    for (let y = 110; y < 160; y += 10) for (let x = 0; x < 256; x += 16) R(x + 0.5, y + 0.5, 15, 9, r() < 0.5 ? 'rgba(255,255,255,.1)' : 'rgba(0,0,0,.12)'); R(0, 106, 256, 5, '#d9c69a'); R(106, 30, 44, 130, '#4a2c1c'); R(112, 38, 32, 60, '#c9a468'); g.restore();
  }
  { const o = { ...L, a: '#dfe6ea', b: '#7f8c94', wall: '#5a6670' }; base(9, o); for (const x of [20, 78]) { R(x, 60, 44, 70, '#3a4652'); R(x + 6, 68, 32, 18, '#7fd0e8'); } people(1); frame(o, [132], 168); }
  { const o = { ...L, a: '#f4f6f2', b: '#a8b4ac' }; base(10, o); shelves(18, 160); frame(o, [100], 190); open(10); R(170, 24, 8, 26, '#2fa05a'); R(161, 33, 26, 8, '#2fa05a'); g.restore(); }
  { const o = { ...L, a: '#f7f4e2', b: '#9c988c', wall: '#3a7a4a' }; base(11, o); shelves(18, 120, 4); for (let k = 0; k < 3; k++) R(144, 34 + k * 34, 40, 30, any(P)); frame(o, [140], 196); }
  { const o = { ...L, a: '#fbf9ee', b: '#a9aca4', wall: '#4a6a4a' }; base(12, o); shelves(18, 220, 3); for (let k = 0; k < 8; k++) ball(26 + k * 24, 128, 9, any(['#e8453c', '#f2b632', '#54a860', '#e88a3a'])); frame(o, [64, 128], 186); }
  for (const i of [13, 14, 15]) { const o = i === 13 ? L : i === 14 ? { a: '#f0e9dc', b: '#b8ac98', fr: '#1c1c1e', wall: '#1f1f22' } : { a: '#e6e0ea', b: '#8a8292', fr: '#e8e6e0', wall: '#b9aa96' }; base(i, o); for (let k = 0; k < 5; k++) { const x = 26 + k * 32, c2 = any(P); ball(x + 8, 58, 6, '#d8c0a8'); R(x, 66, 16, 34, c2); R(x + 1, 100, 14, 36, any(['#24262a', '#5a6a80', '#cfc8ba', c2])); } R(16, 136, 170, 5, '#f4f2ec'); frame(o, [], 198); }
  { const o = { ...L, a: '#efe6ea', b: '#8f868c', wall: '#8a5a6a' }; base(16, o); for (let k = 0; k < 4; k++) { R(20 + k * 42, 44, 28, 44, '#cfe0e6'); R(24 + k * 42, 104, 20, 30, '#2b2a2e'); } people(2); frame(o, [], 198); }
  { const o = { ...W, a: '#d9b878', b: '#4a3420', wall: '#1f4a34' }; base(17, o); for (let k = 0; k < 4; k++) { R(16, 62 + k * 24, 170, 3, '#7a5a38'); for (let x = 18; x < 182; x += 8) R(x, 44 + k * 24, 5, 18, any(['#3a5a2a', '#6a2a2a', '#c9a24a', '#7a9aa8'])); } frame(o, [100], 196); }
  { const o = { ...N, a: '#6d7478', b: '#3d4246', lights: 0 }; base(18, o); R(40, 50, 100, 60, '#b3262a'); g.fillStyle = '#fff'; g.font = 'bold 22px Arial'; g.textAlign = 'center'; g.fillText('FOR', 90, 76); g.fillText('LEASE', 90, 100); frame(o, [], 196); }
  { const o = { a: '#e3c894', b: '#6a4f34', fr: '#2c2a28', wall: '#b7a78c', lights: 4 }; base(19, o); R(24, 94, 90, 46, '#7a5436'); R(24, 90, 90, 5, '#e9dcc0'); people(2); R(140, 96, 34, 40, '#3f6a4a'); pend(); frame(o, [128], 184); }
  for (const i of [20, 21]) { const o = i === 20 ? N : { ...L, a: '#c4d2d8', b: '#6d7a82', wall: '#8d8f8e' }; base(i, o); R(20, 102, 70, 40, '#8a6a4a'); people(2); g.globalAlpha = 0.45; for (let k = 0; k < 10; k++) R(8, 34 + k * 6, 110, 2, '#e8ecee'); g.globalAlpha = 1; frame(o, [66, 124], 190); }
  for (const i of [22, 23, 24, 25]) { const o = [L, { ...W, wall: '#2f4a5a' }, { ...L, wall: '#a5563a', fr: '#f0ece2' }, { ...N, a: '#d8cfa8', b: '#6a624c' }][i - 22]; base(i, o); shelves(18, 70 + r() * 30, 4); for (let k = 0; k < 2; k++) R(120 + k * 34, 48 + r() * 20, 28, 40, any(P)); R(116, 116, 70, 26, '#b9a482'); people(1); frame(o, [112], 194); }
  { const o = { a: '#eef2f4', b: '#9aa4a8', fr: '#3a3d40', wall: '#e4e6e6', st: 6 }; base(26, o); for (const [x, c2] of [[18, '#b8242a'], [132, '#2a4f7a']]) { R(x, 104, 102, 24, c2); g.fillStyle = c2; g.beginPath(); g.moveTo(x + 18, 104); g.lineTo(x + 34, 84); g.lineTo(x + 76, 84); g.lineTo(x + 92, 104); g.fill(); R(x + 36, 88, 38, 15, '#20303a'); for (const q of [22, 80]) ball(x + q, 130, 11, '#17181a'); } frame(o, [128], 0); }
  for (const i of [27, 28, 29]) { const o = [{ a: '#8fa6b4', b: '#2f3c46', fr: '#b8bcbe', wall: '#9b9892', st: 4 }, { a: '#c8b48c', b: '#4a4136', fr: '#1f2225', wall: '#3a3d40', st: 4 }, { a: '#7f959c', b: '#26323a', fr: '#4a5054', wall: '#c8c0ae', st: 4 }][i - 27]; base(i, o); if (i === 28) { R(30, 60, 80, 60, '#a8754a'); people(1); } else { R(150, 100, 70, 40, '#5a6a70'); people(i - 26); } frame(o, [66, 128, 190], i === 29 ? 106 : 0); }
  open(30); R(0, 0, 256, 160, '#8f9598'); for (let y = 0; y < 160; y += 7) R(0, y, 256, 2, '#6d7376'); g.restore();       // roller door
  g.clearRect(7 * 256, 480, 256, 160); open(31); R(0, 0, 256, 9, '#fff'); R(0, 150, 256, 10, '#fff'); g.strokeStyle = '#fff'; g.lineWidth = 5;       // iron lace railing
  for (let x = 0; x <= 256; x += 32) { g.beginPath(); g.moveTo(x, 4); g.lineTo(x, 156); g.moveTo(x, 150); g.quadraticCurveTo(x + 16, 20, x + 32, 150); g.moveTo(x, 10); g.quadraticCurveTo(x + 16, 130, x + 32, 10); g.stroke(); } g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return settle(t);
}

export function heroTexture(list) {      // one cell for each old building: three windows wide, all its upper floors high
  const f = pick(1, 0.45, 0.36), c = document.createElement('canvas'); c.width = c.height = 2048 * f | 0; const g = c.getContext('2d'), r = rng(88); g.scale(c.width / 2048, c.height / 2048);
  list.forEach((h, k) => {
    g.save(); g.translate((k % 8) * 256, (k >> 3) * 512); g.beginPath(); g.rect(0, 0, 256, 512); g.clip(); g.fillStyle = h.w; g.fillRect(0, 0, 256, 512);
    if (h.m) { for (let y = 0; y < 512; y += 6) for (let x = (y / 6 % 2) * 8 - 8; x < 256; x += 16) { const v = r(); g.fillStyle = v < 0.5 ? `rgba(0,0,0,${v * 0.22})` : `rgba(255,220,190,${(v - 0.5) * 0.2})`; g.fillRect(x, y, 15, 5); } }
    else for (let i = 0; i < 700; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.05)'; g.fillRect(r() * 256, r() * 512, 2 + r() * 12, 2 + r() * 20); }
    const top = 46, fh = (512 - top) / h.s; g.fillStyle = h.t; g.fillRect(0, top - 16, 256, 12); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, top - 4, 256, 5); g.fillStyle = h.t; g.fillRect(0, 0, 256, 8);
    g.globalAlpha = 0.55; for (const x of [0, 85.3, 170.6, 256]) g.fillRect(x - 5, top, 10, 512); g.globalAlpha = 1;
    for (let s = 0; s < h.s; s++) {
      const y = top + s * fh; g.fillStyle = h.t; g.fillRect(0, y + fh - 9, 256, 7); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, y + fh - 2, 256, 3);
      for (let j = 0; j < 3; j++) {
        const w = 38, x = 42.6 + j * 85.3 - w / 2, y0 = y + fh * 0.2, hh = fh * 0.58, arch = h.a && (h.s < 3 || s === 0 || s === h.s - 1);
        const shape = d => { g.beginPath(); g.moveTo(x - d, y0 + hh + d * 0.4); g.lineTo(x - d, arch ? y0 + w / 2 : y0 - d); if (arch) g.arc(x + w / 2, y0 + w / 2, w / 2 + d, Math.PI, 0); else g.lineTo(x + w + d, y0 - d); g.lineTo(x + w + d, y0 + hh + d * 0.4); g.closePath(); g.fill(); };
        g.fillStyle = h.t; shape(6); const q = g.createLinearGradient(0, y0, 0, y0 + hh); q.addColorStop(0, '#4a5a68'); q.addColorStop(1, '#1c242c'); g.fillStyle = q; shape(0);
        g.fillStyle = h.t; g.fillRect(x + w / 2 - 1.5, y0, 3, hh); g.fillRect(x, y0 + hh * 0.5, w, 3); g.fillRect(x - 10, y0 + hh, w + 20, 6);
      }
    }
    g.restore();
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return settle(t);
}
