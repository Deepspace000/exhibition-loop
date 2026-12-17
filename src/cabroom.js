// The room round the driver: surfaces (drawn here, no picture files), the wall and door behind the seat, side doors, ceiling, floor, seat and the labels on the desk.
// The door to the passenger area is solid on the NGR and on the SMU, with one small peephole at eye height. The driver looks through that peephole (src/views.js).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const PI = Math.PI;
// ---- surfaces: a tint picture and a height picture each. `m` is the size of one repeat in metres
const SK = {}, rnd = s => () => ((s = Math.imul(s ^ s >>> 15, 1 | s), s ^= s + Math.imul(s ^ s >>> 7, 61 | s)) ^ s >>> 14) >>> 0;
const KIND = { vinyl: 'speck', rubber: 'fine', lining: 'orange', doorw: 'orange', pale: 'leather', grey: 'leather', dark: 'leather', black: 'fine', seat: 'weave', metal: 'brushed', plate: 'chequer', cream: 'fine', mesh: 'perf' };
export function skin(mat) {
  const k = KIND[mat]; if (!k) return null; if (SK[k]) return SK[k];
  const N = 256, r0 = rnd(k.length * 977 + 5), r = () => r0() / 4294967296, tint = new Float32Array(N * N).fill(1), ht = new Float32Array(N * N).fill(0.5); let m = 0.2, b = 1, col = null;
  // soft noise that repeats at the edges
  const noise = n => { const g = Array.from({ length: n * n }, r); return (x, y) => { const u = x / N * n, v = y / N * n, i = Math.floor(u), j = Math.floor(v), s = (u - i) ** 2 * (3 - 2 * (u - i)), t = (v - j) ** 2 * (3 - 2 * (v - j)), q = (a, c) => g[((c % n + n) % n) * n + (a % n + n) % n]; return (q(i, j) * (1 - s) + q(i + 1, j) * s) * (1 - t) + (q(i, j + 1) * (1 - s) + q(i + 1, j + 1) * s) * t; }; };
  const each = f => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) f(x, y, y * N + x); };
  if (k === 'speck') { m = 0.5; b = 0.5; const a = noise(5); each((x, y, i) => { tint[i] = 0.82 + 0.2 * a(x, y); }); for (let n = 0; n < 2600; n++) { const x = r() * N | 0, y = r() * N | 0, v = r() < 0.6 ? 1.9 + r() * 1.3 : 0.35; tint[y * N + x] = v; if (r() < 0.4) tint[y * N + (x + 1) % N] = v; } }
  else if (k === 'fine') { m = 0.1; b = 0.12; const a = noise(64), c = noise(9); each((x, y, i) => { ht[i] = a(x, y); tint[i] = 0.9 + 0.12 * c(x, y); }); }
  else if (k === 'orange') { m = 0.22; b = 0.18; const a = noise(48), c = noise(4), d = noise(23); each((x, y, i) => { ht[i] = a(x, y) * 0.7 + d(x, y) * 0.3; tint[i] = 0.93 + 0.08 * c(x, y); }); }
  else if (k === 'leather') { m = 0.075; b = 0.22; const P = Array.from({ length: 420 }, () => [r() * N, r() * N]), c = noise(5); each((x, y, i) => { let d1 = 1e9, d2 = 1e9; for (const p of P) { let dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y); if (dx > N / 2) dx = N - dx; if (dy > N / 2) dy = N - dy; const d = dx * dx + dy * dy; if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; } const e = Math.min(1, (Math.sqrt(d2) - Math.sqrt(d1)) / 4); ht[i] = e; tint[i] = (0.93 + 0.07 * e) * (0.92 + 0.12 * c(x, y)); }); }
  else if (k === 'weave') { m = 0.16; b = 1.6; col = []; each((x, y, i) => { const a = (x >> 2) + (y >> 2) & 1, u = Math.sin((x % 4) / 4 * PI), v = Math.sin((y % 4) / 4 * PI); ht[i] = a ? u : v; tint[i] = 0.75 + 0.3 * ht[i]; const s = (x * 3 + y * 5) % 64, t = (x * 5 + N * 4 - y * 3) % 85; if (s < 5 && a) col[i] = [2.6, 1.0, 0.9]; else if (t < 4 && !a) col[i] = [2.2, 2.4, 2.2]; }); }
  else if (k === 'brushed') { m = 0.3; b = 0.25; const a = noise(128), c = noise(6); each((x, y, i) => { ht[i] = a(x * 0.06 | 0, y); tint[i] = 0.82 + 0.2 * ht[i] + 0.06 * c(x, y); }); }
  else if (k === 'chequer') { m = 0.16; b = 2.2; const c = noise(7); each((x, y, i) => { ht[i] = 0; const s = N / 4, p = x % s - s / 2, q = y % s - s / 2, o = (Math.floor(x / s) + Math.floor(y / s)) & 1, u = (p + (o ? q : -q)) * 0.7071, v = (p - (o ? q : -q)) * 0.7071, e = (u / 25) ** 2 + (v / 7) ** 2; ht[i] = Math.max(0, 1 - e); tint[i] = 0.78 + 0.22 * Math.min(1, ht[i] * 2) - 0.14 * c(x, y); }); }
  else if (k === 'perf') { m = 0.12; b = 1; each((x, y, i) => { const s = N / 8, o = Math.floor(y / s) & 1, p = (x + o * s / 2) % s - s / 2, q = y % s - s / 2, d = Math.hypot(p, q); tint[i] = d < 8 ? 0.12 : 1; ht[i] = d < 8 ? 0 : 1; }); }
  const tex = (f, srgb) => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), d = g.createImageData(N, N); for (let i = 0; i < N * N; i++) { const v = f(i); d.data.set([v[0], v[1], v[2], 255], i * 4); } g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const T = 0.5;      // the pictures are stored at half brightness so that specks can be brighter than the surface; the colour is doubled in cabdesk.js
  const enc = v => Math.round(255 * Math.pow(Math.max(0, Math.min(1, v * T)), 1 / 2.2));
  return (SK[k] = { m, b, gain: 1 / T, map: tex(i => { const c = col?.[i] || [1, 1, 1]; return c.map(q => enc(q * tint[i])); }, true), bump: tex(i => { const v = ht[i] * 255; return [v, v, v]; }) });
}
// texture places from the shape itself: each triangle is laid flat along the axis it faces most
export function skinUV(g, m) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    const ax = p.getX(i + 1) - p.getX(i), ay = p.getY(i + 1) - p.getY(i), az = p.getZ(i + 1) - p.getZ(i), bx = p.getX(i + 2) - p.getX(i), by = p.getY(i + 2) - p.getY(i), bz = p.getZ(i + 2) - p.getZ(i);
    const nx = Math.abs(ay * bz - az * by), ny = Math.abs(az * bx - ax * bz), nz = Math.abs(ax * by - ay * bx);
    for (let k = i; k < i + 3; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); uv[k * 2] = (nx >= ny && nx >= nz ? z : x) / m; uv[k * 2 + 1] = (ny > nx && ny >= nz ? z : y) / m; }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
// soft shade in the corners: under the desk, along the floor and ceiling edges
export function shade(g) {
  const p = g.attributes.position, c = new Float32Array(p.count * 3), cl = v => Math.max(0, Math.min(1, v)); for (let i = 0; i < p.count; i++) {
    const x = Math.abs(p.getX(i)), y = p.getY(i), z = p.getZ(i); let f = 1; if (z > 0.45 && y < 1.72) f *= 0.42 + 0.58 * cl((y - 1.1) / 0.6) * 0.8 + 0.1; f *= 0.7 + 0.3 * cl((1.36 - x + Math.abs(y - 2.1) * 0.25) / 0.3); f *= 0.72 + 0.28 * cl((3.2 - y) / 0.35); f *= 0.75 + 0.25 * cl((y - 0.98) / 0.3); f *= 0.8 + 0.2 * cl((z + 1.25) / 0.35);
    c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = f;
  } g.setAttribute('color', new THREE.BufferAttribute(c, 3));
}

// ---- all printed labels share one picture
export function labels() {
  const S = 4096, S2 = 2048, c = document.createElement('canvas'); c.width = S; c.height = S2; const g = c.getContext('2d'); g.fillStyle = '#101214'; g.fillRect(0, 0, S, S2); let X = 2, Y = 2, H = 0; const names = [], pos = [], uv = [], nor = []; const v = new THREE.Vector3();
  // M: the place (x right, y up, z out of the wall), w and h in metres, draw(g, w, h) in picture points, d: picture points per metre
  const add = (M, x, y, z, w, h, draw, d = 2600) => {
    const pw = Math.max(8, Math.round(w * d)), ph = Math.max(8, Math.round(h * d)); if (X + pw + 4 > S) { X = 2; Y += H + 4; H = 0; } if (Y + ph > S2) { console.warn('cab labels full'); return; } g.save(); g.translate(X, Y); g.beginPath(); g.rect(0, 0, pw, ph); g.clip(); draw(g, pw, ph); g.restore();
    const a = (X + 0.5) / S, b = (X + pw - 0.5) / S, t = 1 - (Y + 0.5) / S2, u = 1 - (Y + ph - 0.5) / S2; const P = [[-1, -1, a, u], [1, -1, b, u], [1, 1, b, t], [-1, -1, a, u], [1, 1, b, t], [-1, 1, a, t]]; for (const [i, j, s, q] of P) { v.set(x + i * w / 2, y + j * h / 2, z).applyMatrix4(M); pos.push(v.x, v.y, v.z); uv.push(s, q); v.set(0, 0, 1).transformDirection(M); nor.push(v.x, v.y, v.z); } X += pw + 4; H = Math.max(H, ph);
  };
  const text = (M, x, y, z, w, h, s, o = {}) => { if (typeof s === 'string') names.push({ s, p: new THREE.Vector3(x, y, z).applyMatrix4(M) }); add(M, x, y, z, w, h, (g, W, Hh) => {
    const L = [].concat(s); g.fillStyle = o.bg || '#15181b'; g.fillRect(0, 0, W, Hh); if (o.rim) { g.strokeStyle = o.rim; g.lineWidth = Math.max(2, Hh * 0.05); g.strokeRect(g.lineWidth, g.lineWidth, W - 2 * g.lineWidth, Hh - 2 * g.lineWidth); } g.fillStyle = o.fg || '#e8ecee'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const f = Hh / L.length * (o.k || 0.78); L.forEach((t, i) => { g.font = `${o.w || 'bold'} ${f}px Arial`; g.fillText(t, W / 2, Hh * (i + 0.54) / L.length, W * 0.94); });
  }, o.d || 4200); };
  const mesh = mats => { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); mats.push(m); const o = new THREE.Mesh(b, m); o.receiveShadow = true; return o; };
  return { add, text, mesh, names };
}

// ---- walls, doors, ceiling, floor and seat. Returns the place of the peephole
export function fitOut({ ngr, eye, box, rod, put, at, on, pbox, button, knob, L, reg, spotHot }) {
  const soft = (mat, w, h, d, x, y, z, r = 0.02, rx = 0, ry = 0, rz = 0) => put(mat, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.05, h / 2.05, d / 2.05)), at(x, y, z, ry, rx, rz));
  const sheet = (mat, w, h, d, M, x, y, z) => put(mat, new THREE.BoxGeometry(w, h, d, Math.max(1, Math.round(w / 0.25)), Math.max(1, Math.round(h / 0.25)), 1), on(M, x, y, z));
  const screw = (M, x, y, z = 0) => { put('metal', new THREE.CylinderGeometry(0.005, 0.006, 0.003, 10), on(M, x, y, z + 0.0015, PI / 2)); put('dark', new THREE.BoxGeometry(0.0075, 0.0012, 0.0006), on(M, x, y, z + 0.0033, 0, 0, x * 37)); };
  const screws = (M, x, y, w, h, z = 0) => { for (const a of [-1, 1]) for (const b of [-1, 1]) screw(M, x + a * w / 2, y + b * h / 2, z); };
  // a thin dark joint round a panel
  const joint = (M, x, y, w, h, z = 0.001, t = 0.005) => { for (const s of [-1, 1]) { pbox(M, 'dark', w, t, 0.0015, x, y + s * h / 2, z); pbox(M, 'dark', t, h, 0.0015, x + s * w / 2, y, z); } };
  const slots = (M, x, y, w, h, n, z = 0) => { pbox(M, 'rubber', w, h, 0.002, x, y, z); for (let i = 0; i < n; i++) put('lining', new THREE.BoxGeometry(w * 0.96, h / n * 0.55, 0.004), on(M, x, y - h / 2 + (i + 0.5) * h / n, z + 0.006, 0.7)); };
  const latch = (M, x, y, z = 0) => { put('metal', new THREE.CylinderGeometry(0.013, 0.015, 0.006, 18), on(M, x, y, z + 0.003, PI / 2)); pbox(M, 'dark', 0.003, 0.014, 0.001, x, y, z + 0.006); };
  const skinW = ngr ? 'doorw' : 'lining';

  // ---- floor: speckled vinyl, turned up at the walls, a chequer plate under the pedals
  put('vinyl', new THREE.BoxGeometry(2.7, 0.04, 2.7, 12, 1, 12), at(0, 0.99, 0.1));
  for (const s of [-1, 1]) box('rubber', 0.015, 0.09, 2.6, s * 1.292, 1.05, 0.1); box('rubber', 2.6, 0.09, 0.015, 0, 1.05, -1.183);
  box('plate', 1.1, 0.008, 0.5, eye.x, 1.014, 0.72); for (const s of [-1, 1]) box('metal', 0.02, 0.012, 0.5, eye.x + s * 0.55, 1.016, 0.72); box('metal', 1.12, 0.012, 0.02, eye.x, 1.016, 0.47);

  // ---- the wall behind the driver
  const B = at(0, 0, -1.19); sheet(skinW, 2.7, 2.2, 0.06, B, 0, 2.1, -0.03);
  const DW = 0.8, DT = 2.94; for (const s of [-1, 1]) pbox(B, 'metal', 0.055, DT - 1 + 0.05, 0.03, s * (DW / 2 + 0.028), (DT + 1) / 2 + 0.02); pbox(B, 'metal', DW + 0.11, 0.055, 0.03, 0, DT + 0.028);
  sheet('doorw', DW, DT - 1.02, 0.014, B, 0, (DT + 1.02) / 2, 0.007); joint(B, 0, 1.42, 0.56, 0.6, 0.014); screws(B, 0, 1.42, 0.5, 0.54, 0.014);
  rod('metal', [DW / 2 - 0.004, 1.04, -1.168], [DW / 2 - 0.004, DT - 0.03, -1.168], 0.008, 8); for (let y = 1.08; y < DT - 0.05; y += 0.06) box('dark', 0.019, 0.003, 0.018, DW / 2 - 0.004, y, -1.168);      // long hinge
  { const x = -DW / 2 + 0.075, y = 2.0; pbox(B, 'metal', 0.062, 0.19, 0.005, x, y, 0.014); rod('chrome', [x, y + 0.04, -1.17], [x, y + 0.04, -1.118], 0.009, 12); rod('chrome', [x - 0.004, y + 0.04, -1.12], [x + 0.115, y + 0.04, -1.12], 0.009, 12); latch(B, x, y - 0.045, 0.019); screws(B, x, y, 0.04, 0.165, 0.019); pbox(B, 'black', 0.05, 0.1, 0.03, -DW / 2 + 0.03, 2.22, 0.014); pbox(B, 'metal', 0.018, 0.05, 0.012, -DW / 2 + 0.034, 2.22, 0.044); }      // handle, key lock, bolt
  spotHot('DOOR', B, -DW / 2 + 0.12, 2.04, 0.06, 0.08); const py = 2.62; spotHot('PEEPHOLE', B, 0, py, 0.02, 0.035); put('chrome', new THREE.TorusGeometry(0.016, 0.005, 10, 28), on(B, 0, py, 0.016)); put('black', new THREE.CylinderGeometry(0.016, 0.016, 0.006, 24), on(B, 0, py, 0.015, PI / 2)); put('litW', new THREE.SphereGeometry(0.0065, 14, 10), on(B, 0, py, 0.017)); put('metal', new THREE.BoxGeometry(0.03, 0.044, 0.003), on(B, 0.034, py - 0.016, 0.017, 0, 0, 0.5));      // the peephole with its swing cover
  L.text(B, 0, 2.49, 0.0146, 0.2, 0.036, ['LOOK THROUGH BEFORE OPENING'], { bg: '#f2f3f2', fg: '#1a1c1e', k: 0.5 }); L.text(B, 0, 2.28, 0.0146, 0.24, 0.1, ['PASSENGER AREA', 'Close and lock this door'], { bg: '#f2f3f2', fg: '#b01418', rim: '#b01418', k: 0.55 });
  // left when looking back: the equipment cupboard with a folded second seat in front
  const CX = -0.89; joint(B, CX, 2.08, 0.72, 1.98); rod('metal', [CX - 0.355, 1.1, -1.183], [CX - 0.355, 3.05, -1.183], 0.007, 8); latch(B, CX + 0.31, 2.75); latch(B, CX + 0.31, 1.3); slots(B, CX, 2.9, 0.5, 0.16, 8); slots(B, CX, 1.18, 0.5, 0.14, 7);
  L.add(B, CX - 0.17, 2.66, 0.002, 0.16, 0.14, (g, w, h) => { g.fillStyle = '#f5c518'; g.fillRect(0, 0, w, h); g.strokeStyle = '#111'; g.lineWidth = w * 0.06; g.lineJoin = 'round'; g.beginPath(); g.moveTo(w / 2, h * 0.1); g.lineTo(w * 0.9, h * 0.88); g.lineTo(w * 0.1, h * 0.88); g.closePath(); g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.moveTo(w * 0.56, h * 0.3); g.lineTo(w * 0.4, h * 0.58); g.lineTo(w * 0.5, h * 0.58); g.lineTo(w * 0.44, h * 0.8); g.lineTo(w * 0.62, h * 0.5); g.lineTo(w * 0.51, h * 0.5); g.fill(); });
  L.text(B, CX + 0.08, 2.66, 0.002, 0.28, 0.14, ['ELECTRICAL EQUIPMENT', '25 000 V on the roof', 'Turn the power off first'], { bg: '#f2f3f2', fg: '#15181a', k: 0.62, d: 2600 });
  soft('black', 0.46, 0.5, 0.05, CX, 1.72, -1.155, 0.02); soft('seat', 0.42, 0.46, 0.07, CX, 1.72, -1.115, 0.03); for (const s of [-1, 1]) rod('metal', [CX + s * 0.19, 1.5, -1.15], [CX + s * 0.19, 1.5, -1.07], 0.012, 10);      // folded seat
  L.add(B, CX, 2.26, 0.003, 0.44, 0.34, (g, w, h) => {      // notice board: three sheets
    g.fillStyle = '#8c6a45'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c9ced2'; g.lineWidth = w * 0.02; g.strokeRect(0, 0, w, h); const page = (x, y, a, W, H, t, c) => { g.save(); g.translate(w * x, h * y); g.rotate(a); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(4, 5, W * w, H * h); g.fillStyle = '#f7f6f0'; g.fillRect(0, 0, W * w, H * h); g.fillStyle = c; g.fillRect(0, 0, W * w, H * h * 0.16); g.fillStyle = '#fff'; g.font = `bold ${h * 0.065}px Arial`; g.textBaseline = 'middle'; g.fillText(t, w * 0.015, H * h * 0.085, W * w * 0.92); g.fillStyle = '#5a6066'; for (let i = 0; i < 11; i++) g.fillRect(w * 0.015, H * h * (0.24 + i * 0.066), W * w * (0.55 + 0.35 * Math.abs(Math.sin(i * 2.3 + x * 9))), h * 0.012); g.fillStyle = '#c4161c'; g.beginPath(); g.arc(W * w / 2, H * h * 0.03, w * 0.012, 0, 7); g.fill(); g.restore(); };
    page(0.04, 0.08, -0.03, 0.28, 0.8, 'Speed limits', '#1d4f9f'); page(0.37, 0.07, 0.02, 0.28, 0.82, 'Track work', '#e0662a'); page(0.69, 0.09, -0.01, 0.27, 0.6, 'Radio calls', '#0f7f3f');
  }, 1500); screws(B, CX, 2.26, 0.41, 0.31, 0.003);
  // right when looking back: circuit breakers, a first aid box, the fire extinguisher, a safety vest on a hook
  const RX = 0.88; pbox(B, 'black', 0.64, 0.5, 0.012, RX, 2.76); joint(B, RX, 2.76, 0.66, 0.52); screws(B, RX, 2.76, 0.6, 0.46, 0.012); const NM = [['LIGHTS', 'AIR CON', 'WIPER', 'DEMIST', 'RADIO', 'HORN', 'DOORS L', 'DOORS R', 'SCREENS', 'CAMERAS'], ['BRAKE 1', 'BRAKE 2', 'POWER 1', 'POWER 2', 'PANTO', 'SAND', 'HEADLTS', 'TAIL', 'MARKER', 'SPARE'], ['PA', 'HELP PT', 'SIGNS', 'WI-FI', 'DATA LOG', 'VIGIL', 'SOCKETS', 'FANS', 'PUMP', 'SPARE']];
  NM.forEach((r, j) => { const y = 2.91 - j * 0.15; pbox(B, 'cream', 0.58, 0.07, 0.016, RX, y, 0.012); r.forEach((n, i) => { const x = RX - 0.261 + i * 0.058, off = n === 'SPARE'; pbox(B, 'black', 0.024, 0.032, 0.004, x, y, 0.028); reg({ kind: 'breaker', name: n, w: 0.012, h: 0.014, d: 0.012, size: 0.024 }, on(B, x, y, 0.038)); L.text(B, x, y - 0.047, 0.0125, 0.054, 0.013, n, { d: 5200 }); }); });
  soft('green', 0.26, 0.2, 0.09, RX - 0.17, 2.32, -1.145, 0.02); L.add(B, RX - 0.17, 2.32, 0.0905, 0.2, 0.14, (g, w, h) => { g.fillStyle = '#16813c'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(w * 0.43, h * 0.08, w * 0.14, h * 0.5); g.fillRect(w * 0.32, h * 0.25, w * 0.36, h * 0.16); g.font = `bold ${h * 0.2}px Arial`; g.textAlign = 'center'; g.fillText('FIRST AID', w / 2, h * 0.86); }, 1500);
  { const x = RX - 0.17, z = -1.1; put('red', new THREE.CylinderGeometry(0.06, 0.06, 0.36, 24), at(x, 1.55, z)); put('red', new THREE.SphereGeometry(0.06, 24, 10, 0, 7, 0, PI / 2), at(x, 1.73, z)); put('black', new THREE.CylinderGeometry(0.064, 0.064, 0.03, 24), at(x, 1.37, z)); put('metal', new THREE.CylinderGeometry(0.018, 0.022, 0.05, 14), at(x, 1.8, z)); box('black', 0.03, 0.014, 0.13, x, 1.845, z + 0.03, -0.25); box('black', 0.03, 0.012, 0.12, x, 1.82, z + 0.03); rod('rubber', [x + 0.02, 1.8, z], [x + 0.085, 1.7, z], 0.011); rod('rubber', [x + 0.085, 1.7, z], [x + 0.085, 1.48, z], 0.011); for (const y of [1.45, 1.66]) put('metal', new THREE.CylinderGeometry(0.0625, 0.0625, 0.02, 24, 1, true), at(x, y, z)); pbox(B, 'metal', 0.06, 0.4, 0.03, x, 1.56);
    const F = at(x, 1.56, z + 0.0615); L.add(F, 0, 0, 0, 0.07, 0.13, (g, w, h) => { g.fillStyle = '#c2201b'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `bold ${h * 0.11}px Arial`; g.fillText('FIRE', w / 2, h * 0.16); g.font = `${h * 0.06}px Arial`; ['1 Pull the pin', '2 Aim low', '3 Squeeze'].forEach((t, i) => g.fillText(t, w / 2, h * (0.34 + i * 0.12))); g.fillRect(w * 0.1, h * 0.7, w * 0.8, h * 0.22); g.fillStyle = '#111'; g.fillText('2.5 kg powder', w / 2, h * 0.83, w * 0.74); }); L.text(B, x, 2.0, 0.002, 0.2, 0.07, ['FIRE', 'EXTINGUISHER'], { bg: '#c4161c', k: 0.7, d: 2600 }); }
  { const s = new THREE.Shape(), x = RX + 0.2, y = 2.34; s.moveTo(-0.17, -0.58); s.lineTo(0.17, -0.58); s.lineTo(0.18, -0.28); s.quadraticCurveTo(0.12, -0.16, 0.14, 0); s.lineTo(0.06, 0.02); s.quadraticCurveTo(0, -0.22, -0.06, 0.02); s.lineTo(-0.14, 0); s.quadraticCurveTo(-0.12, -0.16, -0.18, -0.28); s.closePath(); put('hivis', new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 6 }), at(x, y, -1.165)); for (const q of [-0.5, -0.36]) box('silver', 0.35, 0.05, 0.062, x, y + q, -1.147); rod('metal', [x, y + 0.02, -1.19], [x, y + 0.035, -1.12], 0.006); }

  // ---- both sides: lower panels, heaters, the crew doors with their windows
  for (const s of [-1, 1]) {
    const W = at(s * 1.3, 0, 0, -s * PI / 2), X = z => s * z;      // X: from metres along the train to the wall's own sideways measure
    sheet(skinW, 1.7, 0.76, 0.05, W, X(0.48), 1.4, -0.025); sheet(skinW, 2.7, 0.34, 0.05, W, X(0.1), 3.02, -0.025); pbox(W, 'black', 1.1, 0.035, 0.03, X(0.1), 1.8);
    // crew door: panels above, below and beside its window
    const dz = -0.76; sheet('doorw', 0.8, 0.98, 0.05, W, X(dz), 1.53, -0.03); sheet('doorw', 0.8, 0.2, 0.05, W, X(dz), 2.78, -0.03); for (const q of [-1, 1]) sheet('doorw', 0.16, 0.7, 0.05, W, X(dz + q * 0.32), 2.35, -0.03); sheet(skinW, 0.14, 2.0, 0.05, W, X(-1.22), 2.0, -0.025); box('dark', 0.07, 1.1, 0.1, s * 1.31, 2.3, 0.52); box('dark', 0.06, 1.1, 0.05, s * 1.31, 2.3, -0.36);
    joint(W, X(dz), 1.95, 0.76, 1.86, -0.004, 0.009); for (const q of [-1, 1]) { pbox(W, 'rubber', 0.022, 0.72, 0.014, X(dz + q * 0.235), 2.35, -0.005); pbox(W, 'rubber', 0.49, 0.022, 0.014, X(dz), 2.35 + q * 0.35, -0.005); } pbox(W, 'metal', 0.46, 0.012, 0.012, X(dz), 2.38); joint(W, X(dz), 1.45, 0.56, 0.5, -0.003); screws(W, X(dz), 1.45, 0.5, 0.44, -0.004);
    { const x = X(dz + 0.3); pbox(W, 'metal', 0.055, 0.16, 0.006, x, 1.86, -0.004); const a = new THREE.Vector3(x, 1.88, 0.045).applyMatrix4(W).toArray(), b = new THREE.Vector3(x, 1.88, 0).applyMatrix4(W).toArray(), c = new THREE.Vector3(x - X(0.12), 1.88, 0.045).applyMatrix4(W).toArray(); rod('chrome', b, a, 0.009, 12); rod('chrome', a, c, 0.009, 12); }
    rod('yellow', [s * 1.245, 1.5, -0.33], [s * 1.245, 2.6, -0.33], 0.016, 14); for (const y of [1.52, 2.58]) rod('metal', [s * 1.245, y, -0.33], [s * 1.3, y, -0.33], 0.012, 12); box('metal', 0.12, 0.012, 0.78, s * 1.24, 1.015, dz); for (let i = 0; i < 6; i++) box('rubber', 0.008, 0.006, 0.74, s * (1.195 + i * 0.018), 1.022, dz);
    L.text(W, X(dz), 2.82, -0.0035, 0.3, 0.05, ['CREW DOOR'], { bg: '#f2f3f2', fg: '#15181a', d: 2600 }); L.text(W, X(dz), 1.95, -0.0035, 0.26, 0.055, ['Look for trains before you step down'], { bg: '#f5c518', fg: '#111', k: 0.42, d: 2600 });
    slots(W, X(0.15), 1.2, 0.62, 0.15, 8); L.text(W, X(0.15), 1.31, 0.001, 0.07, 0.016, 'HEATER', { bg: '#d8dbdc', fg: '#15181a' }); joint(W, X(0.15), 1.5, 0.84, 0.4); screws(W, X(0.15), 1.5, 0.79, 0.35);
    if (s > 0) { pbox(W, 'white', 0.12, 0.075, 0.008, X(0.3), 1.5); for (const q of [-1, 1]) pbox(W, 'black', 0.004, 0.016, 0.001, X(0.3) + q * 0.02, 1.5, 0.008); L.text(W, X(0.3), 1.45, 0.001, 0.08, 0.014, '240 V', { bg: '#d8dbdc', fg: '#15181a' }); }
    // window ledge: an arm rest, and things the driver brought along
    soft('pale', 0.2, 0.03, 0.62, s * 1.2, 1.79, 0.12, 0.012); const T = at(s * 1.2, 1.806, 0.28, PI + (s > 0 ? 0.25 : -0.2), -PI / 2);
    if (s < 0) { put('blue', new THREE.CylinderGeometry(0.032, 0.034, 0.17, 24), at(s * 1.2, 1.89, 0.36)); put('blue', new THREE.CylinderGeometry(0.013, 0.032, 0.03, 24), at(s * 1.2, 1.99, 0.36)); put('white', new THREE.CylinderGeometry(0.016, 0.016, 0.022, 20), at(s * 1.2, 2.012, 0.36)); }
    else { pbox(T, 'black', 0.15, 0.21, 0.006, 0, 0); pbox(T, 'chrome', 0.06, 0.02, 0.01, 0, 0.095, 0.005); L.add(T, 0, -0.008, 0.0068, 0.135, 0.18, (g, w, h) => { g.fillStyle = '#f7f6ef'; g.fillRect(0, 0, w, h); g.fillStyle = '#15181a'; g.font = `bold ${h * 0.07}px Arial`; g.fillText('Driver notes', w * 0.06, h * 0.1); g.strokeStyle = '#9fb4c8'; g.lineWidth = 1.5; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(w * 0.06, h * (0.18 + i * 0.066)); g.lineTo(w * 0.94, h * (0.18 + i * 0.066)); g.stroke(); } g.strokeStyle = '#1b3f9c'; g.lineWidth = 2.4; for (let j = 0; j < 5; j++) { g.beginPath(); for (let x = 0; x < 60 + j * 7 % 30; x++) g.lineTo(w * (0.08 + x * 0.009), h * (0.17 + j * 0.066) - Math.abs(Math.sin(x * 1.3 + j)) * h * 0.028); g.stroke(); } }); }
    // rubber round the side window, a sun visor
    rod('rubber', [s * 1.285, 1.825, -0.33], [s * 1.285, 1.825, 0.48], 0.012); rod('rubber', [s * 1.285, 2.84, -0.33], [s * 1.285, 2.84, 0.48], 0.012); box('metal', 0.02, 1.0, 0.02, s * 1.3, 2.33, 0.08); soft('black', 0.012, 0.16, 0.36, s * 1.27, 2.74, -0.12, 0.006, 0, 0, s * 0.12);
    rod('dark', [s * 1.24, 1.8, 1.5], [s * 1.0, 3.02, 0.8], 0.055, 14); rod('rubber', [s * 1.185, 1.82, 1.47], [s * 0.945, 3.02, 0.78], 0.014, 10);
  }

  // ---- ceiling: perforated air panels, two lights, a speaker, a smoke detector
  put('lining', new THREE.BoxGeometry(2.7, 0.06, 2.1, 10, 1, 8), at(0, 3.17, -0.15)); box('dark', 2.3, 0.14, 0.2, 0, 3.07, 0.8); for (const s of [-1, 1]) box('lining', 0.3, 0.03, 2.0, s * 1.2, 3.11, -0.2, 0, 0, s * 0.35);
  const R = at(0, 3.139, -0.25, 0, PI / 2); pbox(R, 'mesh', 0.56, 0.95, 0.004, 0, 0); joint(R, 0, 0, 0.6, 0.99); screws(R, 0, 0, 0.58, 0.97, 0.002); for (const s of [-1, 1]) { pbox(R, 'metal', 0.14, 1.12, 0.012, s * 0.56, 0); pbox(R, 'glow', 0.1, 1.06, 0.006, s * 0.56, 0, 0.011); }
  put('black', new THREE.CylinderGeometry(0.07, 0.07, 0.006, 28), on(R, 0.86, 0.2, 0.003, PI / 2)); put('mesh', new THREE.CylinderGeometry(0.062, 0.062, 0.004, 28), on(R, 0.86, 0.2, 0.008, PI / 2)); put('white', new THREE.CylinderGeometry(0.04, 0.05, 0.03, 28), on(R, -0.86, 0.2, 0.015, PI / 2)); put('litR', new THREE.SphereGeometry(0.004, 8, 6), on(R, -0.86, 0.2, 0.031));

  // ---- the driver's seat: cushion, side pads, back, pedestal, arm rests
  const ex = eye.x; put('black', new THREE.CylinderGeometry(0.09, 0.2, 0.36, 24), at(ex, 1.19, -0.08)); soft('black', 0.46, 0.06, 0.44, ex, 1.38, -0.05, 0.02); soft('seat', 0.42, 0.1, 0.46, ex, 1.46, -0.02, 0.045); for (const s of [-1, 1]) { soft('seat', 0.08, 0.13, 0.44, ex + s * 0.215, 1.47, -0.02, 0.038); soft('seat', 0.08, 0.6, 0.13, ex + s * 0.2, 1.88, -0.3, 0.038, -0.1); soft('black', 0.075, 0.045, 0.34, ex + s * 0.31, 1.68, -0.02, 0.02); rod('metal', [ex + s * 0.31, 1.66, -0.14], [ex + s * 0.25, 1.5, -0.26], 0.014, 10); }
  soft('seat', 0.36, 0.66, 0.1, ex, 1.88, -0.31, 0.045, -0.1); soft('black', 0.46, 0.7, 0.04, ex, 1.88, -0.37, 0.02, -0.1);
  // a bag on the floor beside the seat
  { const x = -0.98, z = -0.1; soft('black', 0.2, 0.28, 0.42, x, 1.16, z, 0.05); box('dark', 0.205, 0.006, 0.36, x, 1.25, z); rod('black', [x, 1.29, z - 0.08], [x, 1.36, z - 0.05], 0.01); rod('black', [x, 1.36, z - 0.05], [x, 1.36, z + 0.05], 0.01); rod('black', [x, 1.36, z + 0.05], [x, 1.29, z + 0.08], 0.01); }
  return { soft, screw, screws, joint, slots, latch };
}
