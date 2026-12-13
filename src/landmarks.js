// The twelve Brisbane skyscrapers over 170 m, each modelled on its own: shape, height and facade.
// Facades are drawn by style 12 in buildings.js; `kind` picks the one for each tower. Heights in metres above the street.
import { hAt } from './world.js';
import { LANDMARKS2 } from './landmarks2.js';

// closed outline: rounded box / oval. pw 2 = ellipse, larger = squarer. Angle in radians, long side first.
export const oval = (cx, cz, rx, rz, a = 0, pw = 2, n = 40) => { const o = [], c = Math.cos(a), s = Math.sin(a), e = 2 / pw; for (let i = 0; i < n; i++) { const t = i / n * 2 * Math.PI, u = Math.cos(t), v = Math.sin(t), x = Math.sign(u) * Math.abs(u) ** e * rx, z = Math.sign(v) * Math.abs(v) ** e * rz; o.push([cx + x * c - z * s, cz + x * s + z * c]); } return o; };
export const rect = (cx, cz, hx, hz, a = 0) => { const c = Math.cos(a), s = Math.sin(a); return [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([x, z]) => [cx + x * c - z * s, cz + x * s + z * c]); };
export const cen = p => { let x = 0, z = 0; for (const q of p) { x += q[0]; z += q[1]; } return [x / p.length, z / p.length]; };
export const grow = (p, k) => { const [x, z] = cen(p); return p.map(q => [x + (q[0] - x) * k, z + (q[1] - z) * k]); };
const ccw = p => { let A = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; A += p[i][0] * q[1] - q[0] * p[i][1]; } return A < 0 ? p.slice().reverse() : p; };
export const round = (p, k = 3) => { for (let t = 0; t < k; t++) { const o = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; o.push([a[0] * .8 + b[0] * .2, a[1] * .8 + b[1] * .2], [a[0] * .2 + b[0] * .8, a[1] * .2 + b[1] * .8]); } p = o; } return p; };      // rounds the corners off
const GRID = 0.79;        // direction of the CBD street grid (George Street runs this way)
const WHITE = 0xe9ebea, STEEL = 0x8f989d, DARK = 0x2b3138;

// [name in the map data or a point on the old building, outline used for sight lines, height, builder]
export const LANDMARKS = [
  { n: 'Brisbane Skytower', h: 274.3, plan: b => round(b, 1), build(k, p) {
    k.loft(grow(p, 1.16), [[0], [17]], 0xc9ced0, 10); k.cap(grow(p, 1.16), 17, 0x9c9f9c);
    k.loft(p, [[17], [92]], 0x2f4f6b, 0); k.loft(p, [[92, .93], [96, .93]], DARK, -1); k.cap(p, 92, STEEL);
    k.loft(p, [[96], [184]], 0x35597a, 0); k.loft(p, [[184, .93], [188, .93]], DARK, -1); k.cap(p, 184, STEEL);
    k.loft(p, [[188, .98], [256, .96], [266, .93], [274.3, .86]], 0x3b6285, 0); k.cap(grow(p, .86), 273, 0x51606c);
  } },
  { n: 'The One Residences', h: 274, at: [-478, 1692], plan: () => oval(-478, 1692, 24, 16, GRID + Math.PI / 2, 3.2), podium: 22, build(k, p, foot) {
    k.loft(round(foot, 1), [[0], [7]], 0x55707f, 10); k.slab(round(foot, 1), 7, 1.2, .9, WHITE); k.loft(grow(foot, .95), [[8], [20]], 0x4b6675, 10); k.slab(grow(foot, .95), 20, 1.5, 1, WHITE); k.cap(grow(foot, .95), 20.5, 0x9aa08f);
    k.loft(p, [[20], [148]], 0x2f5a80, 1); k.loft(p, [[148, .93], [152, .93]], DARK, -1); k.cap(p, 148, STEEL); k.loft(p, [[152, .99], [258, .98], [268, .95], [274, .88]], 0x34628a, 1); k.cap(grow(p, .88), 272.5, 0x51606c);
    // 300 George Street: office slab with a slanted top
    const a = GRID, q = rect(-478, 1649, 27, 17, a), q2 = rect(-492, 1663, 15, 19, a), sl = (x, z) => ((x + 478) * Math.cos(a) + (z - 1649) * Math.sin(a)) * 0.34;
    k.loft(q, [[20], [173, 1, sl]], 0x2c5d88, 10, false); k.cap(q, 172.6, 0x59666e, sl); k.loft(q2, [[20], [150]], 0x25506f, 10, false); k.cap(q2, 150, 0x6b7478);
    // the hotel tower on North Quay
    const w = rect(-526, 1700, 23, 11, a + Math.PI / 2); k.loft(round(w, 1), [[20], [104]], 0x2b4a5c, 5); k.cap(w, 104, 0x7b8386);
  }, extra: [[rect(-478, 1649, 27, 17, GRID), 182.2], [rect(-526, 1700, 23, 11, GRID + Math.PI / 2), 104]] },
  { name: '1 William Street', at: [-118, 2235], isNew: true, h: 267, plan: () => oval(-118, 2235, 34.5, 22, .85, 2.7), build(k, p) {      // long sides face the river and the city; the roof slopes down to the river (south-west)
    const a = .85, X = -118, Z = 2235, sl = (x, z) => (-(x - X) * Math.sin(a) + (z - Z) * Math.cos(a)) * -1.0, B = 0x1c3c6c;
    k.loft(grow(p, 1.06), [[0], [13]], 0x27406a, 10); k.cap(grow(p, 1.06), 13, 0x8f979c);
    k.loft(p, [[13], [94]], B, 15); k.loft(p, [[94, .975], [99, .975]], 0x16243c, -1); k.loft(p, [[99], [220, 1, sl]], B, 15); k.loft(p, [[220, 1, sl], [229, 1, sl]], 0x14243f, 0);      // the dark glass rim stands above the sloping roof
    k.cap(grow(p, .985), 225.5, 0x27303a, sl); k.ring(grow(p, 1.004), 229, sl, .9, 0xaab6c4); k.ring(grow(p, 1.012), 218.5, sl, .5, 0x8ea0b6);
    const c = Math.cos(a), s = Math.sin(a), at = (u, v) => [X + u * c - v * s, Z + u * s + v * c];
    for (const u of [-17, 0, 17]) for (const v of [-9, 1.5, 10]) { const q = rect(...at(u, v), 5.2, 3, a); k.loft(q, [[225.5, 1, sl], [227.6, 1, sl]], 0x0d1116, -1, false); k.cap(q, 227.6, 0x0b0e12, sl); }      // openings in the roof
    const [mx, mz] = at(0, -13); k.mast(mx, mz, 236, 274);
  } },
  { n: 'Meriton Infinity Tower', h: 262, podium: 16, plan: () => oval(-739, 1417, 21, 15.5, -.72, 2.9), build(k, p, foot) {
    k.loft(foot, [[0], [16]], 0xe4e6e5, 9, false); k.cap(foot, 16, 0xb9bcb6);
    k.loft(p, [[16, .96], [130, 1], [225, .98], [252, .95]], 0x2d3a48, 3); k.floors(p, 16, 250, 3.25, .55, .95, WHITE, (i, t, u) => Math.abs(Math.sin(u * 3.1416 * 2 + Math.sin(t * 5.2) * 1.25)) > .33, t => t < .5 ? .96 + .08 * t : 1 - .1 * (t - .5));
    k.loft(p, [[252, .95], [262, .9]], 0xdfe3e4, -1); k.cap(grow(p, .9), 260, 0x8d9498);
  } },
  { n: 'Soleil Building', h: 251, podium: 24, plan: () => rect(549, 815, 16, 14, -1.0), build(k, p, foot) {
    const a = -1.0, c = Math.cos(a), s = Math.sin(a), at = (u, v) => [549 + u * c - v * s, 815 + u * s + v * c], part = (u, v, hu, hv) => rect(...at(u, v), hu, hv, a);
    k.loft(foot, [[0], [24]], 0xd9dad6, 9, false); k.cap(foot, 24, 0xa9aca8);
    k.loft(part(0, 0, 14.6, 12.6), [[24], [240]], 0x2f3a44, 4, false); k.cap(part(0, 0, 14.6, 12.6), 240, 0x808689);
    for (const [u, top] of [[-8.6, 251], [8.6, 244]]) {
      const w = part(u, 0, 7.6, 14); k.floors(w, 24, top - 12, 3.3, .5, 1.05, WHITE, () => true);
      for (const v of [-13.6, 13.6]) for (const q of [-7.2, 7.2]) k.col(...at(u + q, v), a, .55, .55, 24, top, 0xf0f1ef);      // white frame that carries on above the roof
      for (const v of [-13.6, 13.6]) k.col(...at(u, v), a, 7.7, .55, top - 1.6, top, 0xf0f1ef); for (const q of [-7.2, 7.2]) k.col(...at(u + q, 0), a, .55, 14, top - 1.6, top, 0xf0f1ef);
      k.col(...at(u, 0), a, 5, 8, 236, top - 5, 0x9aa1a4);
    }
  } },
  { n: 'Casino', name: "Queen's Wharf Residences", h: 242, podium: 32, plan: () => oval(-128, 2084, 25, 18, GRID, 2.4), build(k, p, foot) {
    const f = round(foot, 2); let y = 0; for (const [g, h] of [[1, 9], [1.02, 17], [.97, 24], [.9, 31]]) { const r = grow(f, g); k.loft(grow(r, .965), [[y], [h]], 0x3d5868, 10); k.slab(r, h, 2.4, 1.3, 0xeeece6); k.cap(grow(r, .99), h + .3, 0xa8ab9c); y = h; }
    k.loft(p, [[31], [122]], 0x3a5a76, 5); k.loft(p, [[122, .94], [126, .94]], DARK, -1); k.cap(p, 122, STEEL); k.loft(p, [[126], [232]], 0x3f6280, 5); k.floors(p, 32, 230, 3.35, .28, .5, 0xaeb9c0, (i, t, u) => Math.abs(u - .5) > .14 && Math.abs(u - .5) < .4);
    k.loft(p, [[232, .9], [242, .84]], 0x486c86, 0); k.cap(p, 232, 0x7d878c); k.cap(grow(p, .84), 241, 0x6b757a);
  } },
  { n: 'Aurora Tower', h: 207, plan: b => b, build(k, p) {
    k.loft(grow(p, 1.13), [[0], [16]], 0xdde0de, 9); k.slab(grow(p, 1.13), 16, 1, .8, WHITE); k.cap(grow(p, 1.13), 16.4, 0xa9aca8);
    k.loft(p, [[16], [192]], 0x3b7298, 6); k.floors(p, 17, 190, 3.05, .34, 1.15, 0xe6eaea, (i, t, u) => (u * 5) % 1 > .36); k.cap(p, 192, 0x8b9296);
    k.loft(grow(p, .8), [[192], [203, .97], [207, .9]], 0x4b86ab, 0); k.cap(grow(p, .72), 206, 0x79868d);
  } },
  { n: 'Riparian Plaza', h: 200, plan: b => round(b, 1), build(k, p) {
    k.loft(p, [[0], [52]], 0xbcb6ab, 7); k.loft(p, [[52, .95], [56, .95]], DARK, -1); k.cap(p, 52, 0x9a968d);
    k.loft(p, [[56, .99], [140, .99]], 0x55707f, 13); k.floors(p, 57, 139, 3.8, 1.5, .5, 0xdcdcd6, () => true); k.loft(p, [[140, .93], [145, .93]], DARK, -1);
    k.loft(p, [[145, .95], [188, .92]], 0x41535f, 13); k.floors(p, 146, 186, 3.4, .95, 1.5, 0xe4e4de, (i, t, u) => ((u * 9 + i * .5) % 1) > .12, t => .97 - .05 * t);
    k.loft(p, [[188, .86], [200, .8]], 0xcfd2d0, 7); k.cap(grow(p, .95), 188, 0x8d9290); k.cap(grow(p, .8), 199, 0x8d9290); const [x, z] = cen(p); k.mast(x, z, 199, 250);
  } },
  { n: 'One One One Eagle St', h: 194.7, plan: b => round(b, 2), build(k, p) {
    k.loft(p, [[0, .9], [12, .93]], 0x8fa39b, 10); k.loft(p, [[12], [176], [188, .95], [194.7, .84]], 0x3f6f74, 8); k.cap(grow(p, .84), 193, 0x66706f);
    k.trees(p, 18, 186, 0xe4d9c0);       // the branching white columns
  } },
  { at: [445, 1103], name: '443 Queen Street', h: 183.7, plan: b => round(b, 1), build(k, p) {
    k.loft(p, [[0], [20]], 0x55626a, 10); k.slab(p, 20, 1.4, 1, 0xf1f1ec); k.cap(p, 20.6, 0x8f9a7d); const q = grow(p, .84);
    k.loft(q, [[20], [176]], 0x3c444a, 9); k.floors(q, 24, 178, 3.5, .5, 1.7, 0xf0f0ec, (i, t, u) => !(i % 9 === 4 && (u * 4) % 1 < .5)); k.cap(q, 176, 0x8f9a7d);
    k.plants(q, 25, 176, 3.5, 1.25); k.loft(grow(q, .55), [[176], [183.7]], 0xe8e8e3, -1); k.cap(grow(q, .55), 183.7, 0x9aa08f);
  } },
  { n: 'Central Plaza 1', h: 174, plan: b => b, build(k, p) {
    const [x, z] = cen(p), a = -.66;
    k.loft(p, [[0], [8]], 0x9d9588, 7); k.loft(p, [[8], [138]], 0xcfcabf, 11, false); k.cap(p, 138, 0x99958b); k.loft(grow(p, .86), [[138], [150]], 0xcfcabf, 11, false); k.cap(grow(p, .86), 150, 0x99958b);
    for (let i = 0; i < 4; i++) { const t = a + i * Math.PI / 2, c = Math.cos(t), s = Math.sin(t); k.bay(x + c * 13, z + s * 13, t, 9.5, 10.5, 5, 143, 157, 0x2b6490); }        // blue glass bays with pointed tops
    k.loft(rect(x, z, 10, 10, a), [[150], [160]], 0x3a78a2, 0, false); k.pyramid(rect(x, z, 11, 11, a), 160, 174, 0x5d9cc0); k.mast(x, z, 173, 186);
    k.pyramid(rect(x + Math.cos(a + Math.PI / 2) * 25, z + Math.sin(a + Math.PI / 2) * 25, 6, 6, a), 6, 13, 0x7fb0c4);
  } },
];

const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };

// Marks the map buildings that are replaced and gives every tower its true height (camera sight lines and aircraft lights use this list too).
export function placeLandmarks(S) {
  for (const L of LANDMARKS2) if (!LANDMARKS.includes(L)) LANDMARKS.push(L);
  for (const L of LANDMARKS) {
    const b = L.isNew ? null : S.buildings.find(q => !q.lm && (L.n ? q.n === L.n : inside(q.p, L.at[0], L.at[1]))); if (!b && !L.isNew) { console.warn('landmark not found', L.n || L.name); continue; }
    L.foot = b ? ccw(b.p.length > 3 && b.p[0][0] === b.p[b.p.length - 1][0] && b.p[0][1] === b.p[b.p.length - 1][1] ? b.p.slice(0, -1) : b.p) : null; L.p = ccw(L.plan(L.foot));
    const add = (p, h) => S.buildings.push({ p, h, s: 'o', c: 'commercial', lm: 1 });
    if (b) { b.lm = 1; if (L.podium) { b.h = L.podium; add(L.p, L.h); } else b.h = L.h; } else add(L.p, L.h);
    for (const [p, h] of L.extra || []) add(ccw(p), h);
  }
}

export function buildLandmarks(kit) {
  const { vert, tri, setKind, color } = kit;
  let base = 0;
  const ring = (p, k, y, dy) => { const [cx, cz] = cen(p); return p.map(q => { const x = cx + (q[0] - cx) * k, z = cz + (q[1] - cz) * k; return [x, base + y + (dy ? dy(x, z) : 0), z]; }); };
  const K = {
    loft(p, rings, hex, kind, smooth = p.length > 11) {
      p = ccw(p); const n = p.length, c = color(hex); let per = [0]; for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; per.push(per[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
      const N = p.map((q, i) => { const a = p[(i + n - 1) % n], b = p[(i + 1) % n], x = b[1] - a[1], z = -(b[0] - a[0]), l = Math.hypot(x, z) || 1; return [x / l, z / l]; }), H = rings[rings.length - 1][0]; setKind(kind, H);
      for (let r = 0; r < rings.length - 1; r++) {
        const A = ring(p, rings[r][1] ?? 1, rings[r][0], rings[r][2]), B = ring(p, rings[r + 1][1] ?? 1, rings[r + 1][0], rings[r + 1][2]);
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n, ex = p[j][0] - p[i][0], ez = p[j][1] - p[i][1], l = Math.hypot(ex, ez) || 1, f = [ez / l, -ex / l], n0 = smooth ? N[i] : f, n1 = smooth ? N[j] : f, u0 = smooth ? per[i] : i * 96, u1 = smooth ? per[i + 1] : i * 96 + Math.max(1.5, Math.round(l / 1.5) * 1.5);
          const a = vert(A[i], n0, c, u0, A[i][1] - base), b = vert(A[j], n1, c, u1, A[j][1] - base), d = vert(B[j], n1, c, u1, B[j][1] - base), e = vert(B[i], n0, c, u0, B[i][1] - base); tri(a, b, d); tri(a, d, e);
        }
      }
    },
    cap(p, y, hex, dy) { p = ccw(p); kit.flat(ring(p, 1, y, dy), hex); },
    slab(p, y, out, th, hex) { K.edge(ccw(p), y, th, out, hex, null, 1); },
    // a projecting floor edge round the outline
    edge(p, y, th, out, hex, skip, k) {
      const n = p.length, [cx, cz] = cen(p), P = p.map(q => [cx + (q[0] - cx) * k, cz + (q[1] - cz) * k]), c = color(hex); setKind(-1, 0);
      const O = P.map((q, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], e = (u, v) => { const x = v[1] - u[1], z = -(v[0] - u[0]), l = Math.hypot(x, z) || 1; return [x / l, z / l]; }, n1 = e(a, q), n2 = e(q, b); let x = n1[0] + n2[0], z = n1[1] + n2[1]; const d = Math.max(.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]); return [q[0] + x / d * out, q[1] + z / d * out]; });
      let per = 0; const tot = p.reduce((s, q, i) => s + Math.hypot(p[(i + 1) % n][0] - q[0], p[(i + 1) % n][1] - q[1]), 0);
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, l = Math.hypot(p[j][0] - p[i][0], p[j][1] - p[i][1]), u = (per + l / 2) / tot; per += l; if (skip && !skip(u)) continue;
        const ex = O[j][0] - O[i][0], ez = O[j][1] - O[i][1], L = Math.hypot(ex, ez) || 1, f = [ez / L, -ex / L], y0 = base + y, y1 = y0 + th, q = (x, yy, nn, ny) => vert([x[0], yy, x[1]], nn, c, 0, yy - base, ny);
        let a = q(O[i], y0, f), b = q(O[j], y0, f), d = q(O[j], y1, f), e = q(O[i], y1, f); tri(a, b, d); tri(a, d, e);
        a = q(P[i], y1, [0, 0], 1); b = q(O[i], y1, [0, 0], 1); d = q(O[j], y1, [0, 0], 1); e = q(P[j], y1, [0, 0], 1); tri(a, b, d); tri(a, d, e);
        a = q(P[i], y0, [0, 0], -1); b = q(P[j], y0, [0, 0], -1); d = q(O[j], y0, [0, 0], -1); e = q(O[i], y0, [0, 0], -1); tri(a, b, d); tri(a, d, e);
      }
    },
    floors(p, y0, y1, fh, th, out, hex, keep, scale) { p = ccw(p); if (p.length < 9) p = p.flatMap((a, i) => { const b = p[(i + 1) % p.length]; return [0, 1, 2, 3].map(k => [a[0] + (b[0] - a[0]) * k / 4, a[1] + (b[1] - a[1]) * k / 4]); }); const n = Math.floor((y1 - y0) / fh); for (let i = 0; i <= n; i++) { const t = i / n; K.edge(p, y0 + i * fh, th, out, hex, u => keep(i, t, u), scale ? scale(t) : 1); } },
    col(x, z, a, hx, hz, y0, y1, hex) { setKind(-1, 0); kit.box(x, z, Math.cos(a), Math.sin(a), hx, hz, base + y0, base + y1, hex); },
    mast(x, z, y0, y1) { for (let i = 0; i < 3; i++) K.col(x, z, 0, .55 - i * .17, .55 - i * .17, y0 + (y1 - y0) * i / 3, y0 + (y1 - y0) * (i + 1) / 3, 0xd6dadb); },
    pyramid(q, y0, y1, hex) { q = ccw(q); const [x, z] = cen(q), c = color(hex); setKind(10, y1); for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), f = [(b[1] - a[1]) / l * .8, -(b[0] - a[0]) / l * .8], v0 = 40; tri(vert([a[0], base + y0, a[1]], f, c, 0, v0, .6), vert([b[0], base + y0, b[1]], f, c, l, v0, .6), vert([x, base + y1, z], f, c, l / 2, v0 + (y1 - y0), .6)); } },
    // a glass bay with a pointed top, facing direction t
    bay(x, z, t, hw, dep, y0, y1, yp, hex) { const c = Math.cos(t), s = Math.sin(t), q = (o, w) => [x + c * o - s * w, z + s * o + c * w], C = color(hex); setKind(0, yp + 20);
      const F = [q(dep, -hw), q(dep, hw)], B = [q(0, -hw), q(0, hw)], M = q(dep, 0), M0 = q(0, 0), v = (p, y, n, u) => vert([p[0], base + y, p[1]], n, C, u, y, 0), f = [c, s];
      const a = v(F[0], y0, f, 0), b = v(F[1], y0, f, hw * 2), d = v(F[1], y1, f, hw * 2), e = v(F[0], y1, f, 0), g = v(M, yp, f, hw); tri(a, d, b); tri(a, e, d); tri(e, g, d);
      for (const [i, sg] of [[0, -1], [1, 1]]) { const n = [-s * sg, c * sg], A = v(B[i], y0, n, 0), D = v(F[i], y0, n, dep), E = v(F[i], y1, n, dep), G = v(B[i], y1, n, 0); tri(A, D, E); tri(A, E, G); tri(A, E, D); tri(A, G, E);
        const r = v(F[i], y1, f, 0), w = v(M, yp, f, hw), w2 = v(M0, yp, f, hw), r2 = v(B[i], y1, f, 0); tri(r, w, w2); tri(r, w2, r2); tri(r, w2, w); tri(r, r2, w2); } },
    ribs(p, y, dy) { p = ccw(p); const [cx, cz] = cen(p); for (let i = 0; i < p.length; i += 4) { const q = p[i], c = p[(i + p.length / 2) % p.length | 0]; if (i >= p.length / 2) break; K.strip([[q[0], y + dy(q[0], q[1]), q[1]], [c[0], y + dy(c[0], c[1]), c[1]]], .35, 0xb9bfc2); } },
    // upright bars standing along the outline (open = a single face)
    fins(p, y0, y1, step, w, out, hex, open = false) { if (!open) p = ccw(p); let left = open ? step / 2 : 0; const [cx, cz] = open ? [0, 0] : cen(p); for (let i = 0; i < p.length - (open ? 1 : 0); i++) { const a = p[i], b = p[(i + 1) % p.length], ex = b[0] - a[0], ez = b[1] - a[1], l = Math.hypot(ex, ez); if (l < .01) continue; for (; left < l; left += step) K.col(a[0] + ex * left / l, a[1] + ez * left / l, Math.atan2(ez, ex), w, out, y0, y1, hex); left -= l; } },
    ring(p, y, dy, w, hex) { const q = ccw(p).map(v => [v[0], y + dy(v[0], v[1]), v[1]]); K.strip([...q, q[0]], w, hex); },
    // clock face on a tower side: t = direction it faces, d = distance from the middle, y = height, r = radius
    clock(x, z, t, d, y, r) { const f = [Math.cos(t), Math.sin(t)], e = [-f[1], f[0]], at = (u, v, o = 0) => [x + f[0] * (d + o) + e[0] * u, base + y + v, z + f[1] * (d + o) + e[1] * u], fan = (rr, o, hex) => { const c = color(hex); setKind(-1, 0); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832, b = (i + 1) / 24 * 6.2832; tri(vert(at(0, 0, o), f, c, 0, y), vert(at(Math.cos(a) * rr, Math.sin(a) * rr, o), f, c, 0, y), vert(at(Math.cos(b) * rr, Math.sin(b) * rr, o), f, c, 0, y)); } };
      fan(r, .05, 0x5b4a33); fan(r * .9, .1, 0xf4f1e6); const bar = (a, l0, l1, w) => { const s = -Math.sin(a), c = Math.cos(a), P = (l, q) => at(s * l + c * q, c * l - s * q, .16), k = color(0x1c1a17), v = [P(l0, -w), P(l0, w), P(l1, w), P(l1, -w)].map(q => vert(q, f, k, 0, y)); tri(v[0], v[1], v[2]); tri(v[0], v[2], v[3]); }; for (let i = 0; i < 12; i++) bar(i * .5236, r * .72, r * .85, .09); bar(-5.13, -.3, r * .5, .14); bar(-.94, -.4, r * .76, .09); },
    // low pitched roof with a triangular front: a-b is the front edge, c-d the back edge
    gable(a, b, c, d, y, t, hex, roof) { const m = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], f = m(a, b), g = m(c, d), V = (p, h) => [p[0], base + h, p[1]]; for (const o of [[V(a, y), V(b, y), V(f, t)], [V(c, y), V(d, y), V(g, t)]]) { const col = color(hex), e = [o[1][0] - o[0][0], o[1][2] - o[0][2]], l = Math.hypot(...e); setKind(-1, 0); for (const sg of [1, -1]) { const n = o.map(v => vert(v, [e[1] / l * sg, -e[0] / l * sg], col, 0, y)); sg > 0 ? tri(n[0], n[1], n[2]) : tri(n[0], n[2], n[1]); } } const q = [[V(b, y), V(c, y), V(g, t), V(f, t)], [V(d, y), V(a, y), V(f, t), V(g, t)]]; for (const o of q) { const col = color(roof), n = o.map(v => vert(v, [0, 0], col, 0, y, 1)); tri(n[0], n[1], n[2]); tri(n[0], n[2], n[3]); tri(n[0], n[2], n[1]); tri(n[0], n[3], n[2]); } },
    // square bar between two points
    strip(pt, w, hex) { const c = color(hex); setKind(-1, 0); for (let i = 0; i < pt.length - 1; i++) { const a = pt[i], b = pt[i + 1], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1; let sx = -d[2], sz = d[0]; const l = Math.hypot(sx, sz); if (l < .01 * L) { sx = 1; sz = 0; } else { sx /= l; sz /= l; } const ux = d[1] * sz / L, uy = (d[2] * sx - d[0] * sz) / L, uz = -d[1] * sx / L;
      for (const [nx, ny, nz, mx, my, mz] of [[sx, 0, sz, ux, uy, uz], [-sx, 0, -sz, ux, uy, uz], [ux, uy, uz, sx, 0, sz], [-ux, -uy, -uz, sx, 0, sz]]) { const q = (p, k) => vert([p[0] + nx * w + mx * w * k, base + p[1] + ny * w + my * w * k, p[2] + nz * w + mz * w * k], [nx, nz], c, 0, p[1], ny), A = q(a, -1), B = q(b, -1), C = q(b, 1), D = q(a, 1); tri(A, B, C); tri(A, C, D); } } },
    // columns that split into branches near the street
    trees(p, n, top, hex) { p = ccw(p); const m = p.length, per = [0]; for (let i = 0; i < m; i++) per.push(per[i] + Math.hypot(p[(i + 1) % m][0] - p[i][0], p[(i + 1) % m][1] - p[i][1])); const tot = per[m], [cx, cz] = cen(p), pt = (u, y) => { u = ((u % 1) + 1) % 1 * tot; let i = 0; while (per[i + 1] < u) i++; const t = (u - per[i]) / (per[i + 1] - per[i]), a = p[i], b = p[(i + 1) % m], x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, k = 1.012; return [cx + (x - cx) * k, y, cz + (z - cz) * k]; };
      for (let i = 0; i < n; i++) { const u = i / n, h = .5 / n, s = i % 2 ? 1 : -1; K.strip([pt(u + s * h * .92, 0), pt(u + s * h * .55, 14), pt(u + s * h * .18, 34), pt(u, 58)], .62, hex); K.strip([pt(u, 58), pt(u, top * .72)], .42, hex); K.strip([pt(u, top * .72), pt(u - s * h * .5, top * .88), pt(u - s * h * .9, top)], .36, hex); K.strip([pt(u, 34 + (i % 3) * 5), pt(u + s * h, 62 + (i % 3) * 6), pt(u + s * h, 96 + (i % 4) * 8)], .24, hex); } },
    plants(p, y0, y1, fh, out) { p = ccw(p); const n = p.length; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; setKind(-1, 0); for (let y = y0; y < y1; y += fh) for (let i = 0; i < n; i++) if (r() < .42) { const a = p[i], b = p[(i + 1) % n], t = r(), ex = b[0] - a[0], ez = b[1] - a[1], l = Math.hypot(ex, ez) || 1, x = a[0] + ex * t + ez / l * out, z = a[1] + ez * t - ex / l * out; kit.box(x, z, ex / l, ez / l, .7 + r() * 1.3, .4, base + y, base + y + .7 + r() * .9, [0x3f6b34, 0x54803f, 0x2f5a30][r() * 3 | 0]); } },
  };
  for (const L of LANDMARKS) {
    if (!L.p) continue; let h = 0; const g = L.foot || L.p; for (const q of g) h += hAt(q[0], q[1]); base = h / g.length; kit.setBase(base);
    K.loft(g, [[-4], [0]], 0x77736b, -1, false); L.build(K, L.p, L.foot);
  }
}
