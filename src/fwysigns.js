// The signs along the motorways (data/fwysigns.json, places worked out by tools/make_fwysigns.py): speed limit with a lit panel, trucks entering, start of the motorway, wrong way, exits, and green signs with the towns ahead.
// Every different sign is one shape; only those within 900 m of the camera are drawn.
import * as THREE from 'three';
import { hAt, inMap } from './world.js';
import { landAt } from './region.js';
import { buildingUniforms } from './buildings.js';

const FAR = 900, AW = 2048, AH = 2048;
const rr = (g, x, y, w, h, r, f, s, lw = 6) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = lw; g.beginPath(); g.roundRect(x + lw * 1.2, y + lw * 1.2, w - lw * 2.4, h - lw * 2.4, r * 0.8); g.stroke(); } };
const txt = (g, t, x, y, px, c, max, f = 700) => { g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${f} ${px}px "Arial Narrow", Arial, sans-serif`; const w = g.measureText(t).width; if (max && w > max) g.font = `${f} ${px * max / w}px "Arial Narrow", Arial, sans-serif`; g.fillText(t, x, y); };
// the yellow diamond: the road straight on, and the one that joins from a side
function diamond(g, cx, cy, r, side) {
  g.save(); g.translate(cx, cy); g.save(); g.rotate(Math.PI / 4); const q = r * Math.SQRT1_2; rr(g, -q, -q, q * 2, q * 2, q * 0.16, '#f2a81d'); g.strokeStyle = '#16130c'; g.lineWidth = r * 0.04; g.beginPath(); g.roundRect(-q * 0.9, -q * 0.9, q * 1.8, q * 1.8, q * 0.12); g.stroke(); g.restore();
  if (side === 'L') g.scale(-1, 1); const s = r / 100; g.scale(s, s); g.fillStyle = g.strokeStyle = '#16130c'; g.lineWidth = 15; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(-34, 42); g.lineTo(-34, -22); g.stroke(); g.beginPath(); g.moveTo(-34, -54); g.lineTo(-54, -14); g.lineTo(-14, -14); g.fill();
  g.beginPath(); g.moveTo(3, -62); g.lineTo(3, -4); g.lineTo(44, 48); g.lineTo(3, 62); g.lineTo(-3, 62); g.lineTo(-3, -62); g.fill();
  g.beginPath(); g.moveTo(62, 26); g.quadraticCurveTo(32, 6, 31, -22); g.stroke(); g.beginPath(); g.moveTo(28, -54); g.lineTo(11, -13); g.lineTo(51, -17); g.fill(); g.restore();
}
const ring = (g, x, y, r, n, led) => { g.strokeStyle = led ? '#ff3a26' : '#c8202a'; g.lineWidth = r * 0.17; if (led) g.setLineDash([r * 0.045, r * 0.035]); g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.setLineDash([]); txt(g, String(n), x, y + r * 0.06, r * (n > 99 ? 0.86 : 1.12), led ? '#f4f4ee' : '#161616'); };
// the panels of each kind: [width, height, metres above the ground, pixels wide, how to draw it]
const KINDS = {
  limit: n => [{ w: 1.15, h: 1.25, y: 3.0, box: 1, lit: 1, f: (g, w, h) => { g.fillStyle = '#0b0c0e'; g.fillRect(0, 0, w, h); ring(g, w / 2, h / 2, w * 0.39, n, true); } }, { w: 1.05, h: 1.95, y: 0.95, f: (g, w, h) => { rr(g, 0, 0, w, h, w * 0.08, '#f1f2ee', '#bfc2c0', 3); ['WHEN', 'SIGN', 'BLANK'].forEach((t, i) => txt(g, t, w / 2, h * (0.12 + i * 0.145), h * 0.125, '#161616', w * 0.8)); ring(g, w / 2, h * 0.74, w * 0.34, n); } }],
  truck: s => [{ w: 1.8, h: 2.2, y: 2.2, two: 1, f: (g, w, h) => { rr(g, 0, 0, w, h, w * 0.07, '#b3202a', '#f0e6e0', 4); diamond(g, w / 2, h * 0.37, w * 0.43, s); rr(g, w * 0.17, h * 0.74, w * 0.66, h * 0.2, 8, '#f2a81d', '#16130c', 3); txt(g, 'TRUCKS', w / 2, h * 0.795, h * 0.08, '#16130c'); txt(g, 'ENTERING', w / 2, h * 0.885, h * 0.08, '#16130c', w * 0.58); } }],
  merge: s => [{ w: 1.5, h: 1.5, y: 1.9, cut: 1, f: (g, w, h) => diamond(g, w / 2, h / 2, w * 0.49, s) }],
  wrong: () => [{ w: 1.8, h: 1.35, y: 1.5, two: 1, f: (g, w, h) => { rr(g, 0, 0, w, h, w * 0.06, '#b3202a', '#f3efe9', 5); ['WRONG', 'WAY', 'GO BACK'].forEach((t, i) => txt(g, t, w / 2, h * (0.22 + i * 0.285), h * 0.23, '#f6f3ee', w * 0.84)); } }],
  start: () => [{ w: 1.35, h: 1.75, y: 2.2, two: 1, f: (g, w, h) => { rr(g, 0, 0, w, h, 8, '#eef0ec', '#202122', 3); ['NO', 'PEDESTRIANS', 'ANIMALS', 'TRACTORS', 'MOPEDS', 'BICYCLES', 'BEYOND THIS', 'POINT'].forEach((t, i) => txt(g, t, w / 2, h * (i ? 0.14 + i * 0.112 : 0.11), h * (i ? 0.085 : 0.13), '#1a1b1c', w * 0.84)); } }, { w: 1.35, h: 0.65, y: 1.5, f: (g, w, h) => { rr(g, 0, 0, w, h, 8, '#0c6b43', '#f3f5f1', 3); txt(g, 'START', w / 2, h * 0.31, h * 0.32, '#fff'); txt(g, 'MOTORWAY', w / 2, h * 0.7, h * 0.32, '#fff', w * 0.82); } }],
  end: () => [{ w: 1.5, h: 0.95, y: 1.8, two: 1, f: (g, w, h) => { rr(g, 0, 0, w, h, 8, '#0c6b43', '#f3f5f1', 3); txt(g, 'END', w / 2, h * 0.31, h * 0.32, '#fff'); txt(g, 'MOTORWAY', w / 2, h * 0.7, h * 0.32, '#fff', w * 0.82); } }],
  exit: () => [{ w: 1.7, h: 1.2, y: 1.9, two: 1, f: (g, w, h) => { rr(g, 0, 0, w, h, 10, '#0c6b43', '#f3f5f1', 4); txt(g, 'EXIT', w * 0.4, h * 0.52, h * 0.5, '#fff'); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = h * 0.09; g.beginPath(); g.moveTo(w * 0.72, h * 0.74); g.lineTo(w * 0.83, h * 0.4); g.stroke(); g.beginPath(); g.moveTo(w * 0.89, h * 0.2); g.lineTo(w * 0.73, h * 0.38); g.lineTo(w * 0.92, h * 0.47); g.fill(); } }],
  green: t => { const [n, r, ...to] = t.split('|'); return [{ w: 3.9, h: 1.9, y: 2.1, two: 1, f: (g, w, h) => { rr(g, 0, 0, w, h, 14, '#0c6b43', '#f3f5f1', 5); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = h * 0.06; g.beginPath(); g.moveTo(w * 0.1, h * 0.76); g.lineTo(w * 0.1, h * 0.4); g.stroke(); g.beginPath(); g.moveTo(w * 0.1, h * 0.2); g.lineTo(w * 0.055, h * 0.44); g.lineTo(w * 0.145, h * 0.44); g.fill(); txt(g, r, w * 0.26, h * 0.5, h * 0.27, '#f4c542'); to.forEach((s, i) => txt(g, s, w * 0.65, h * (0.31 + i * 0.4), h * 0.25, '#fff', w * 0.6)); } }, { w: 2.3, h: 0.5, y: 4.05, f: (g, w, h) => { rr(g, 0, 0, w, h, 5, '#d7dad8', '#4b4e50', 2); txt(g, n.replace('Motorway', 'Mwy').replace('Freeway', 'Fwy').replace('Highway', 'Hwy').toUpperCase(), w / 2, h * 0.53, h * 0.6, '#242628', w * 0.9); } }]; },
};
export function buildFwysigns(APP) {
  const { scene, hooks, camera } = APP, F = APP.fwysigns = { drawn: 0 }, cv = document.createElement('canvas'); cv.width = AW; cv.height = AH; const g = cv.getContext('2d'), kinds = new Map(); let root = null, tex, mat;
  let px = 0, py = 24, row = 0; const cell = (w, h) => { if (px + w > AW) { px = 0; py += row + 4; row = 0; } const c = [px, py, w, h]; px += w + 4; row = Math.max(row, h); if (py + h > AH) console.warn('the picture for the motorway signs is full'); return c; };
  function shape(kind, text) {
    const P = [], N = [], U = [], C = [], quad = (a, b, c, d, n, uv, col) => { for (const [p, t] of [[a, 0], [b, 1], [c, 2], [a, 0], [c, 2], [d, 3]]) { P.push(...p); N.push(...n); U.push(...(uv ? uv[t] : [4 / AW, 1 - 4 / AH])); C.push(col, col, col); } };
    const box = (x, y, z, w, h, d, c) => { const a = x - w / 2, b = x + w / 2, e = y, f = y + h, i = z - d / 2, j = z + d / 2; quad([a, e, j], [b, e, j], [b, f, j], [a, f, j], [0, 0, 1], null, c); quad([b, e, i], [a, e, i], [a, f, i], [b, f, i], [0, 0, -1], null, c); quad([a, e, i], [a, e, j], [a, f, j], [a, f, i], [-1, 0, 0], null, c); quad([b, e, j], [b, e, i], [b, f, i], [b, f, j], [1, 0, 0], null, c); quad([a, f, j], [b, f, j], [b, f, i], [a, f, i], [0, 1, 0], null, c); };
    const L = KINDS[kind](text), top = Math.max(...L.map(p => p.y + p.h)), two = L.some(p => p.two), W = Math.max(...L.map(p => p.w)); for (const x of two ? [-W * 0.28, W * 0.28] : [0]) box(x, -0.8, -0.1, 0.1, top + 0.7, 0.1, 1);
    for (const p of L) {
      const s = kind === 'green' ? 80 : 120, [x, y, w, h] = cell(Math.round(p.w * s), Math.round(p.h * s)); g.save(); g.translate(x, y); p.f(g, w, h); g.restore();
      const a = -p.w / 2, b = p.w / 2, e = p.y, f = p.y + p.h, u0 = (x + 0.7) / AW, u1 = (x + w - 0.7) / AW, v1 = 1 - (y + 0.7) / AH, v0 = 1 - (y + h - 0.7) / AH, d = p.box ? 0.3 : 0.03; if (!p.cut) box(0, e + 0.01, -0.03 - d / 2 + (p.box ? 0.15 : 0), p.w - 0.02, p.h - 0.02, d, p.box ? 0.35 : 0.9); const z = p.box ? 0.13 : 0.0; quad([a, e, z], [b, e, z], [b, f, z], [a, f, z], [0, 0, 1], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], 1);
      if (p.cut) { quad([b, e, -0.02], [a, e, -0.02], [a, f, -0.02], [b, f, -0.02], [0, 0, -1], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], 0.18); }
    }
    if (kind === 'limit') { box(0, top, -0.1, 0.16, 0.14, 0.16, 1.2); box(0, top + 0.14, -0.1, 0.24, 0.3, 0.24, 1.35); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); q.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return q;
  }
  function make(J) {
    g.fillStyle = '#7d8487'; g.fillRect(0, 0, 60, 20); root = new THREE.Group(); root.name = 'motorway signs'; root.matrixAutoUpdate = false; tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.08, vertexColors: true, roughness: 0.6, alphaTest: 0.5 });
    for (const [k, x, z, yaw, t] of J.signs) { const id = k + '|' + t; let q = kinds.get(id); if (!q) kinds.set(id, q = { k, t, L: [] }); q.L.push({ x, z, yaw, y: null }); }
    for (const q of kinds.values()) { const m = new THREE.InstancedMesh(shape(q.k, q.t), mat, q.L.length); m.name = 'motorway signs'; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.count = 0; m.visible = false; q.m = m; root.add(m); } tex.needsUpdate = true; scene.add(root); F.total = J.signs.length; F.kinds = kinds.size; F.canvas = cv;
  }
  const floor = (x, z) => { const K = APP.coottha, y = K?.state === 'ready' ? K.at?.(x, z) : null; return y ?? (inMap(x, z) ? hAt(x, z) : landAt(x, z)); };
  const M = new THREE.Matrix4(), V = new THREE.Vector3(1e9, 0, 0); let t = 0, K0 = null;
  hooks.tick.push((sdt, dt) => {
    if (!root || (t -= dt) > 0) return; t = 0.4; mat.emissiveIntensity = 0.08 + 0.42 * buildingUniforms.uNight.value; const c = camera.position, st = APP.coottha?.state; if (V.distanceToSquared(c) < 400 && K0 === st) return; V.copy(c); K0 = st; F.drawn = 0;
    for (const q of kinds.values()) { let n = 0; for (const s of q.L) { if (Math.hypot(s.x - c.x, s.z - c.z) > FAR || c.y > 900) continue; M.makeRotationY(s.yaw); M.setPosition(s.x, floor(s.x, s.z), s.z); q.m.setMatrixAt(n++, M); } q.m.count = n; q.m.visible = n > 0; F.drawn += n; if (n) q.m.instanceMatrix.needsUpdate = true; }
  });
  fetch('data/fwysigns.json?v=' + (window.BTEL_V || '')).then(r => r.json()).then(make).catch(e => console.warn('The motorway signs did not load.', e));
  return F;
}
