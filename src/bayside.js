// Places along the Shorncliffe line built one by one, laid out from the State's aerial photographs:
// Shorncliffe Pier and the old swimming jetty, the sand at Moora Park and its bandstand, Sandgate Town Hall and the old post office,
// the Entertainment Centre at Boondall, the main building of Nudgee College and the cannery at Northgate.
import * as THREE from 'three';
import { hAt, nightGlow } from './world.js';
import { Kit, inPoly } from './tipkit.js';
import { LITE } from './device.js';

const PIER = { a: [5649, -14642], b: [5941, -14837], w: 5 }, JETTY = { a: [5834, -14462], b: [5906, -14590], w: 2.2 };
const BAY = [[6016.7, -13939.9], [6080, -13960], [6250, -14400], [6280, -15150], [5500, -15500], [4900, -15800], [4300, -15720], [4223.4, -15658.7], [4238, -15632.7], [4261, -15583], [4276, -15543.3], [4287.1, -15505.9], [4296.5, -15490], [4327.1, -15446.6], [4320.3, -15441.9], [4323.2, -15440.7], [4324.1, -15438.3], [4323.7, -15437], [4330.8, -15442], [4434.2, -15296.4], [4559.1, -15127.3], [4581.4, -15101.3], [4632.7, -15044.2], [4634.8, -15042.9], [4762.8, -14898.1], [4768.1, -14892.2], [4771.4, -14889.7], [4784.7, -14882.7], [4800.6, -14878.3], [4807.7, -14875.8], [4817, -14871.1], [4863.2, -14855.7], [4993.7, -14788.3], [5058.8, -14747.6], [5077.4, -14740.5], [5087.2, -14739.9], [5126.7, -14741.5], [5153.5, -14743.7], [5254.8, -14724.1], [5272.9, -14721.2], [5287.9, -14719.7], [5313.5, -14719.2], [5331.7, -14720.9], [5364, -14728.5], [5381.2, -14734], [5466.9, -14765.6], [5476.8, -14766.9], [5494, -14766.2], [5505.4, -14761.9], [5515.6, -14756.2], [5545.2, -14737], [5657.5, -14661], [5665.4, -14648.7], [5663.4, -14646.2], [5653.9, -14638.4], [5649.7, -14638.3], [5643.8, -14634.5], [5652.4, -14613.4], [5655.3, -14613], [5680.2, -14583.2], [5701.7, -14560.1], [5734.4, -14530], [5759.4, -14509.9], [5785.6, -14493.1], [5799.3, -14485.7], [5811.7, -14480.2], [5838.2, -14471.3], [5902.8, -14587.7], [5904.1, -14587], [5836, -14464.2], [5834.5, -14457.6], [5837.7, -14457.5], [5838.9, -14456.5], [5839.7, -14453.5], [5837.8, -14451], [5836.3, -14450.6], [5845.2, -14436.3], [5855.4, -14426.5], [5875.4, -14400.9], [5881.5, -14396.5], [5886.2, -14391.3], [5892.5, -14379.9], [5896.8, -14374.1], [5904.7, -14366.6], [5908.6, -14361], [5916.9, -14346.6], [5919, -14334], [5920.7, -14329], [5924.3, -14322.6], [5931.7, -14313.2], [5933.3, -14304.5], [5935.1, -14300.5], [5956.1, -14273.1], [5960.9, -14262.1], [5964.8, -14256.7], [5966.9, -14252.5], [5966.9, -14244.7], [5970.2, -14233.7], [5979.1, -14216.6], [5986.9, -14198.6], [5997.3, -14181.2], [6001.4, -14170.9], [6012.6, -14155.3], [6017.6, -14146.3], [6024.4, -14120.1], [6036.4, -14102.3], [6040, -14071.2], [6045, -14066.3], [6046.3, -14063.6], [6046, -14060.7], [6043.6, -14057.7], [6037.1, -14055.4], [6036, -14050.8], [6039.2, -14042.8], [6039.5, -14032.6], [6041.1, -14025.3], [6047.2, -14013.1], [6051.7, -14009.2], [6049.9, -14003.8], [6040.7, -13993.2], [6039.6, -13990.4], [6040.1, -13987.7], [6046, -13981.5], [6045.1, -13976.8], [6043, -13972.3], [6030.1, -13958.8]];      // the edge of the water at Sandgate and Shorncliffe (OpenStreetMap)
const SAND = [[5654, -14637], [5685, -14605], [5737, -14548], [5789, -14511], [5834, -14468], [5834, -14457], [5774, -14485], [5706, -14527], [5649, -14590], [5633, -14626]];

// before the buildings are drawn: names, heights and walls as they are
export function prepBay(S) {
  if (!S.lines?.length) return;
  const mid = (p, i) => p.reduce((s, v) => s + v[i], 0) / p.length, set = (x, z, o) => { for (const b of S.buildings) if (Math.abs(b.p[0][0] - x) < 420 && Math.abs(b.p[0][1] - z) < 420 && inPoly(b.p, x, z)) { Object.assign(b, o); return b; } };
  set(4290, -14882, { n: 'Sandgate Town Hall', c: 'public', bm: 'plaster', wc: '#e8dcbc', rs: 'gabled', rc: '#a3452f', h: 8.2 });
  set(4154, -14833, { n: 'Old Sandgate Post Office', c: 'retail', bm: 'plaster', wc: '#f0e8d2', rs: 'hipped', rc: '#b9bdbf', h: 8.5 });
  set(4320, -12520, { n: 'Brisbane Entertainment Centre', c: 'public', wc: '#d9dad4', rs: 'flat', rc: '#e4e6e4' });
  set(3440, -10735, { n: 'St Joseph\'s Nudgee College', c: 'school', bm: 'plaster', wc: '#ead9b4', rs: 'hipped', rc: '#9c4632', h: 12.5 });
  set(3470, -10560, { n: 'Nudgee College Chapel', c: 'school', bm: 'plaster', wc: '#efe2c4', rs: 'gabled', rc: '#a3452f', h: 9.5 });
  set(4690, -7950, { n: 'Northgate Cannery', c: 'industrial', h: 10 }); set(4535, -7870, { c: 'industrial', h: 9 });
  for (const b of S.buildings) if (b.sub === 'shorncliffe' && /^St Patricks College/.test(b.n || '')) { b.n = 'St Patrick\'s College'; b.c = 'school'; }
  S.areas.push({ k: 'sand', n: '', p: SAND }); void mid;
}

export function buildBay(scene, S) {
  if (!S.lines?.some(l => (l.id || l) === 'sandgate')) return;
  const K = new Kit(), N = new Kit(), WH = 0xf1efe6, DECK = 0xa08a68, DARK = 0x6f5d45, RED = 0xa3452f, CR = 0xe8dcbc, SEA = 0.25;
  const along = P => { const L = Math.hypot(P.b[0] - P.a[0], P.b[1] - P.a[1]), u = [(P.b[0] - P.a[0]) / L, (P.b[1] - P.a[1]) / L]; return { L, yaw: Math.atan2(u[0], u[1]), at: (s, d) => [P.a[0] + u[0] * s - u[1] * d, P.a[1] + u[1] * s + u[0] * d] }; };
  {      // the pier: timber deck on piles, white rails and lamp posts, a shelter three quarters of the way out and a wider end
    const A = along(PIER), y0 = Math.max(hAt(...PIER.a) + 0.25, 3.2), y1 = 4.4, yd = s => y0 + (y1 - y0) * Math.min(1, Math.max(0, s / 45)), W = PIER.w / 2, step = 4.5;
    const wide = s => s > 262 && s < 280 ? 2.6 : s > A.L - 12 ? 1.8 : 0;
    for (let s = 0; s < A.L; s += step) {
      const e = Math.min(A.L, s + step), w = W + wide((s + e) / 2), p = A.at(s, -w), q = A.at(s, w), r = A.at(e, w), t = A.at(e, -w), a = yd(s), b = yd(e);
      K.quad([p[0], a, p[1]], [q[0], a, q[1]], [r[0], b, r[1]], [t[0], b, t[1]], s / step % 2 < 1 ? DECK : 0x98815f);
      for (const [m, n] of [[p, t], [q, r]]) { K.quad([m[0], a - 0.45, m[1]], [m[0], a, m[1]], [n[0], b, n[1]], [n[0], b - 0.45, n[1]], DARK); for (const h of [1.1, 0.72, 0.36]) K.tube([[m[0], a + h, m[1]], [n[0], b + h, n[1]]], h > 1 ? 0.07 : 0.035, 4, WH); K.box(m[0], a, m[1], 0.13, 1.18, 0.13, A.yaw, WH); }
      if (s > 8) for (const d of [-W + 0.4, W - 0.4]) { const c = A.at(s, d); K.tube([[c[0], -4, c[1]], [c[0], a - 0.3, c[1]]], 0.2, LITE ? 4 : 7, 0x7a6a54); }
      if (s > 8) { const c = A.at(s, 0); K.box(c[0], a - 0.75, c[1], PIER.w + 0.6, 0.32, 0.3, A.yaw, DARK); }
    }
    for (let s = 10, i = 0; s < A.L; s += 27, i++) { const c = A.at(s, (i % 2 ? 1 : -1) * (W - 0.12 + wide(s))), y = yd(s); K.tube([[c[0], y, c[1]], [c[0], y + 4.2, c[1]]], 0.07, 6, WH); N.box(c[0], y + 4.2, c[1], 0.34, 0.42, 0.34, A.yaw, 0xfff3d0); K.cone(c[0], y + 4.62, c[1], 0.32, 0.04, 0.3, 6, 0x2f4a5c); }
    const roof = (s, l, w, h, rise, hex) => { const y = yd(s), P = (a, d, e) => { const c = A.at(s + a, d); return [c[0], y + e, c[1]]; }; for (const a of [-l / 2 + 0.3, 0, l / 2 - 0.3]) for (const d of [-w / 2 + 0.3, w / 2 - 0.3]) { const c = A.at(s + a, d); K.box(c[0], y, c[1], 0.16, h, 0.16, A.yaw, WH); } const o = 0.6, a = l / 2 + o, d = w / 2 + o, r = Math.max(0.3, l / 2 - w / 2 + 0.6);
      K.quad(P(-a, -d, h), P(a, -d, h), P(r, 0, h + rise), P(-r, 0, h + rise), hex); K.quad(P(a, d, h), P(-a, d, h), P(-r, 0, h + rise), P(r, 0, h + rise), hex); K.tri(P(-a, d, h), P(-a, -d, h), P(-r, 0, h + rise), hex); K.tri(P(a, -d, h), P(a, d, h), P(r, 0, h + rise), hex); for (const e of [-1, 1]) { const c = A.at(s, e * 0.45); K.box(c[0], y + 0.42, c[1], 0.45, 0.08, l * 0.6, A.yaw, 0x8a6a48); } };
    roof(271, 12, 8, 2.9, 1.7, 0xdfe2e2); roof(A.L - 5.5, 5, 5, 2.8, 1.4, 0xdfe2e2);
    for (let s = 30; s < A.L - 20; s += 36) { const c = A.at(s, 1.9), y = yd(s); K.box(c[0], y + 0.44, c[1], 0.45, 0.07, 1.8, A.yaw, 0x8a6a48); for (const e of [-0.7, 0.7]) { const q = A.at(s + e, 1.9); K.box(q[0], y, q[1], 0.4, 0.44, 0.08, A.yaw, WH); } }
  }
  {      // the foreshore from Sandgate to Shorncliffe: a low stone wall along the water with a concrete walk behind it and a strip of sand before it
    { const p = BAY, inBay = (x, z) => inPoly(p, x, z); let R = [];
      const flush = () => { if (R.length > 3) { for (let k = 0; k < 3; k++) R = R.map((q, i) => { const a = R[i - 1], b = R[i + 1]; return a && b ? { ...q, y: (a.y + 2 * q.y + b.y) / 4, n: [(a.n[0] + 2 * q.n[0] + b.n[0]) / 4, (a.n[1] + 2 * q.n[1] + b.n[1]) / 4] } : q; });
        for (let i = 1; i < R.length; i++) { const a = R[i - 1], b = R[i], P = (q, d, y) => [q.x + q.n[0] * d, y, q.z + q.n[1] * d], st = (d0, y0, d1, y1, hex) => K.quad(P(a, d0, y0(a)), P(a, d1, y1(a)), P(b, d1, y1(b)), P(b, d0, y0(b)), hex), top = q => q.y, in7 = q => q.b;
          const o = -5;      // the wall stands clear of the uneven edge of the ground
          st(o - 5, () => -0.5, o, () => 0.8, 0xcbb98c); st(o, () => -0.2, o + 0.15, q => q.y + 0.35, i % 2 ? 0x8f897c : 0x9b9587); st(o + 0.15, q => q.y + 0.35, o + 0.6, q => q.y + 0.35, 0xb9b5aa); st(o + 0.6, q => q.y + 0.35, o + 0.62, top, 0x9b9587); st(o + 0.6, top, o + 3.6, top, 0xc4c1b8); st(o + 3.6, top, 3.5, top, 0x5f8440); st(3.5, top, 8.5, in7, 0x5f8440); } } R = []; };
      for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 4)); if (L < 0.1) continue; let nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L; if (inBay((a[0] + b[0]) / 2 + nx * 0.5, (a[1] + b[1]) / 2 + nz * 0.5)) { nx = -nx; nz = -nz; }
        for (let k = 0; k < n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n, h = d => hAt(x + nx * d, z + nz * d), y = Math.min(h(7), h(9)), sand = x > 5640 && z > -14640;      // Moora Park has an open beach
          if (L > 250 || sand || inBay(x + nx * 9, z + nz * 9) || !(y > 1) || y > 9) continue; const e = R[R.length - 1]; if (e && Math.hypot(e.x - x, e.z - z) > 45) flush(); R.push({ x, z, n: [nx, nz], y: Math.min(y, 3.4) + 0.14, b: h(8.5) - 0.05 }); } } flush(); }
  }
  {      // the old jetty round the swimming enclosure: a low stone arm with rails
    const A = along(JETTY); for (let s = 0; s < A.L; s += 6) { const c = A.at(s + 3, 0); K.box(c[0], -3, c[1], JETTY.w, 4.9, 6.04, A.yaw, s / 6 % 2 < 1 ? 0x8c867a : 0x969084); } for (const d of [-1, 1]) { const p = A.at(0, d), q = A.at(A.L, d); for (const h of [0.5, 1]) K.tube([[p[0], 1.9 + h, p[1]], [q[0], 1.9 + h, q[1]]], 0.04, 4, WH); for (let s = 0; s <= A.L; s += 4) { const c = A.at(s, d); K.box(c[0], 1.9, c[1], 0.08, 1.05, 0.08, A.yaw, WH); } } void SEA;
  }
  {      // Moora Park bandstand: eight posts, a low wall and a red roof
    const [x, z] = [5729, -14470], y = hAt(x, z); K.cone(x, y - 0.4, z, 4.2, 4.1, 1.1, 8, 0xd9cba8); K.cone(x, y + 3.7, z, 5, 0.1, 2, 8, RED); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28319, b = (i + 1) / 8 * 6.28319, p = [x + Math.cos(a) * 3.8, z + Math.sin(a) * 3.8], q = [x + Math.cos(b) * 3.8, z + Math.sin(b) * 3.8]; K.tube([[p[0], y + 0.7, p[1]], [p[0], y + 3.8, p[1]]], 0.1, 6, WH); if (i) K.tube([[p[0], y + 1.6, p[1]], [q[0], y + 1.6, q[1]]], 0.05, 4, WH); }
  }
  {      // Sandgate Town Hall: the corner tower with its four clocks, bell-shaped roof and weather vane
    const [x, z] = [4285.5, -14866], y = hAt(x, z), yaw = -0.21, c = Math.cos(yaw), s = Math.sin(yaw), BR = 0x9a5a40, o = (u, v) => [x + u * c + v * s, z - u * s + v * c];
    K.box(x, y - 1, z, 5.2, 10.5, 5.2, yaw, BR); K.box(x, y + 1.2, z, 5.3, 8, 5.3, yaw, CR); for (const [u, v] of [[-2.4, -2.4], [2.4, -2.4], [2.4, 2.4], [-2.4, 2.4]]) { const q = o(u, v); K.box(q[0], y, q[1], 0.75, 15.2, 0.75, yaw, BR); } K.box(x, y + 9.2, z, 5.7, 0.4, 5.7, yaw, WH); K.box(x, y + 9.6, z, 4.7, 5.6, 4.7, yaw, CR); K.box(x, y + 15.2, z, 6.2, 0.45, 6.2, yaw, WH);
    const ring = [[3.1, 15.6], [2.2, 16.6], [1.75, 17.8], [1.2, 19.2], [0.06, 20.6]]; for (let i = 0; i < 4; i++) { const [r0, h0] = ring[i], [r1, h1] = ring[i + 1]; for (let k = 0; k < 4; k++) { const D = [[-1, -1], [1, -1], [1, 1], [-1, 1]], a = D[k], b = D[(k + 1) % 4], P = (d, r, h) => { const q = o(d[0] * r, d[1] * r); return [q[0], y + h, q[1]]; }; K.quad(P(a, r0, h0), P(a, r1, h1), P(b, r1, h1), P(b, r0, h0), RED); } } K.tube([[x, y + 20.4, z], [x, y + 22.6, z]], 0.06, 5, 0x3a3f42); K.box(x, y + 21.8, z, 1.5, 0.1, 0.06, yaw, 0x3a3f42);
    for (let k = 0; k < 4; k++) { const a = yaw + k * Math.PI / 2, n = [Math.sin(a), Math.cos(a)], t = [n[1], -n[0]], P = (u, v, e) => [x + n[0] * (2.36 + e) + t[0] * u, y + 12.6 + v, z + n[1] * (2.36 + e) + t[1] * u], disc = (r, e, hex, T) => { for (let i = 0; i < 20; i++) { const p = i / 20 * 6.28319, q = (i + 1) / 20 * 6.28319; T.tri(P(0, 0, e), P(Math.cos(p) * r, Math.sin(p) * r, e), P(Math.cos(q) * r, Math.sin(q) * r, e), hex); } };
      disc(1.5, 0.03, 0x4a3a2c, K); disc(1.32, 0.06, 0xf6f2e2, N); const hand = (an, l, w) => { const d = [Math.sin(an), Math.cos(an)], e = [d[1], -d[0]]; K.quad(P(-e[0] * w, -e[1] * w, 0.1), P(e[0] * w, e[1] * w, 0.1), P(d[0] * l + e[0] * w, d[1] * l + e[1] * w, 0.1), P(d[0] * l - e[0] * w, d[1] * l - e[1] * w, 0.1), 0x1a1a1a); }; hand(5.2, 0.8, 0.07); hand(1.05, 1.15, 0.05); for (let i = 0; i < 12; i++) { const p = i / 12 * 6.28319; K.tri(P(Math.cos(p) * 1.25, Math.sin(p) * 1.25, 0.1), P(Math.cos(p - 0.05) * 1.02, Math.sin(p - 0.05) * 1.02, 0.1), P(Math.cos(p + 0.05) * 1.02, Math.sin(p + 0.05) * 1.02, 0.1), 0x1a1a1a); }
      if (k < 2) { const q = [x + n[0] * 3.2, z + n[1] * 3.2]; for (const u of [-1.1, 1.1]) K.tube([[q[0] + t[0] * u, y, q[1] + t[1] * u], [q[0] + t[0] * u, y + 3.6, q[1] + t[1] * u]], 0.22, 8, WH); K.box(q[0], y + 3.6, q[1], 3.1, 0.5, 1.2, a, WH); } }
  }
  {      // the arena of the Entertainment Centre: the tall middle block above the foyers
    const x = 4350, z = -12488, yaw = -0.07, y = hAt(x, z); K.box(x, y + 4, z, 119, 18, 97, yaw, 0xdcdeda); K.box(x, y + 13.2, z, 119.5, 2.2, 97.5, yaw, 0x2f5f8e); K.box(x, y + 22, z, 121, 0.9, 99, yaw, 0xeef0ee); for (let i = -2; i <= 2; i++) K.box(x + i * 22, y + 22.9, z, 1, 0.8, 96, yaw, 0xcfd2d0); for (const [a, b] of [[-14, -9], [2, -9], [14, -9], [-14, 9], [2, 9], [14, 9]]) K.box(x + a, y + 22.9, z + b, 3.2, 1.5, 3.2, yaw, 0xb9bdbb);
  }
  {      // Nudgee College: the domed lookout on columns over the main building
    const x = 3454, z = -10713, y = hAt(x, z) + 12.4; K.box(x, y - 1, z, 5.4, 3.4, 5.4, 0.05, 0xead9b4); K.box(x, y + 2.4, z, 6, 0.35, 6, 0.05, WH); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28319; K.tube([[x + Math.cos(a) * 2, y + 2.7, z + Math.sin(a) * 2], [x + Math.cos(a) * 2, y + 6, z + Math.sin(a) * 2]], 0.2, 7, WH); } K.cone(x, y + 6, z, 2.5, 2.5, 0.5, 16, WH); for (let i = 0; i < 5; i++) K.cone(x, y + 6.5 + 2.2 * Math.sin(i / 5 * 1.5708), z, 2.3 * Math.cos(i / 5 * 1.5708), 2.3 * Math.cos((i + 1) / 5 * 1.5708) + 0.01, 2.2 * (Math.sin((i + 1) / 5 * 1.5708) - Math.sin(i / 5 * 1.5708)), 16, 0xb9bfae); K.box(x, y + 2.7, z, 0.7, 2.2, 0.7, 0.4, 0xf6f4ee); K.tube([[x, y + 8.7, z], [x, y + 10.6, z]], 0.06, 5, WH); K.box(x, y + 9.8, z, 0.9, 0.1, 0.1, 0.05, WH);
  }
  {      // the cannery: round tanks and silos beside the sheds
    for (const [x, z, r, h, c] of [[4612, -7806, 7, 8, 0xc9cbc6], [4628, -7800, 3.4, 15, 0xe4e6e4], [4636, -7805, 3.4, 15, 0xe4e6e4], [4644, -7810, 3.4, 15, 0xdfe1df]]) { const y = hAt(x, z); K.cone(x, y - 1, z, r, r, h + 1, 18, c); K.cone(x, y + h, z, r, 0.4, r * 0.3, 18, 0xb4b8b6); K.tube([[x + r + 0.1, y, z], [x + r + 0.1, y + h + 0.8, z]], 0.12, 5, 0x8a8f92); }
  }
  const mat = o => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, ...o }), lamp = mat({ emissive: 0xfff2d0, emissiveIntensity: 0 }); nightGlow.push([lamp, 2]);
  const root = new THREE.Group(); root.name = 'bayside'; root.add(K.mesh(mat({}), 'bayside solid'), N.mesh(lamp, 'bayside lamps', false)); scene.add(root); return root;
}
