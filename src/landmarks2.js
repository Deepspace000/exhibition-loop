// Twenty-five more Brisbane buildings, modelled one by one like landmarks.js: 205 North Quay down to City Hall.
import { oval, rect, cen, grow, round } from './landmarks.js';

const WHITE = 0xe9ebea, CREAM = 0xe9e3d3, STONE = 0xd6cfc0, STEEL = 0x8f989d, DARK = 0x2b3138, GOLD = 0xb98d3e, ROOF = 0x8b9092;
// cuts every corner of an outline back by d metres
const cut = (p, d) => p.flatMap((b, i) => { const a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length], f = q => { const l = Math.hypot(q[0] - b[0], q[1] - b[1]) || 1, t = Math.min(d, l * .45) / l; return [b[0] + (q[0] - b[0]) * t, b[1] + (q[1] - b[1]) * t]; }; return [f(a), f(c)]; });
const slope = (x, z, a, s) => (px, pz) => ((px - x) * Math.cos(a) + (pz - z) * Math.sin(a)) * s;
const local = (x, z, a) => (u, v) => [x + u * Math.cos(a) - v * Math.sin(a), z + u * Math.sin(a) + v * Math.cos(a)];
const all = () => true;

export const LANDMARKS2 = [
  { at: [-779, 1474], name: '205 North Quay', h: 172, podium: 14, plan: () => rect(-779, 1473, 23, 13, -.72), build(k, p, foot) {
    const a = -.72, L = local(-779, 1473, a), A = rect(...L(-5, 0), 17, 13, a), B = rect(...L(13, 0), 9.5, 11, a);
    k.loft(foot, [[0], [14]], 0x7d7568, 10, false); k.slab(foot, 14, .8, .8, WHITE); k.cap(foot, 14.4, ROOF);
    k.loft(A, [[14], [162]], 0x4d606d, 10, false); k.fins(A, 14, 164, 4.6, .35, .5, 0x9c8565); k.loft(grow(A, .96), [[162], [172]], 0xb08a4e, 10, false); k.cap(A, 162, ROOF); k.cap(grow(A, .96), 171, ROOF);
    k.loft(B, [[14], [146]], 0x3f5360, 10, false); k.fins(B, 14, 148, 4.6, .3, .45, 0x9c8565); k.cap(B, 146, ROOF); k.loft(grow(p, 1.01), [[84], [87]], DARK, -1, false);
  } },
  { n: '275 George St', h: 171, plan: b => b, build(k, p) {
    const a = 2.45, L = local(-412, 1633, a); k.loft(p, [[0], [12]], 0x55666b, 10, false); k.loft(p, [[12], [112]], 0x3b6a70, 5, false); k.floors(p, 16, 108, 11.6, .9, .6, 0xdfe6e6, all); k.cap(p, 112, ROOF);
    const q = rect(...L(-3, 0), 18, 15, a); k.loft(q, [[112], [134]], 0x447881, 5, false); k.cap(q, 134, ROOF); const r = rect(...L(-6, 0), 12, 11, a); k.loft(r, [[134], [146]], 0x4d8790, 10, false); k.cap(r, 146, ROOF);
    k.col(...L(13, 0), a, .5, 13, 108, 148, 0xd9e2e4); k.col(...L(6, 0), a, .5, 11, 130, 157, 0xd9e2e4); k.mast(...L(-4, 0), 146, 171);      // the stepped glass blades and the mast
  } },
  { at: [-185, 2030], name: "Queen's Wharf Tower 1", h: 171, plan: b => b, build(k, p) {
    const sl = slope(-185, 2030, 2.81, -.42); k.loft(grow(p, 1.08), [[0], [12]], 0x6f767a, 10); k.cap(grow(p, 1.08), 12, 0x9aa08f);
    k.loft(p, [[12], [158, 1, sl]], 0x2a3a4e, 0); k.fins(p, 12, 146, 3.4, .22, .35, 0x55616e); k.loft(grow(p, 1.012), [[86], [89]], DARK, -1); k.loft(grow(p, .9), [[150, 1, sl], [158, 1, sl]], 0x11161c, -1); k.cap(grow(p, .9), 156.5, 0x2f353b, sl); k.cap(p, 155, 0x3c4248, sl);
    k.ring(p, 158, sl, .45, 0xb9c2c8); k.ribs(p, 158, sl);
  } },
  { n: 'Waterfront Place', h: 162, plan: b => b, build(k, p) {
    const o = oval(348, 1694, 33, 19, -1.69, 2.5, 36); k.loft(grow(o, 1.16), [[0], [11]], 0xcdbfae, 7); k.slab(grow(o, 1.16), 11, 1, 1, 0xd9cdbd); k.cap(grow(o, 1.16), 11.5, ROOF);
    k.loft(p, [[11], [136]], 0x2f626e, 5, false); k.fins(o, 11, 136, 9.5, .5, 1.1, 0xb9a693); k.cap(p, 136, ROOF); k.slab(p, 135.4, .9, 1.2, 0xc9b8a6);
    k.loft(o, [[136, .86], [150, .86]], 0x35707c, 5); k.cap(grow(o, .86), 150, ROOF); k.slab(grow(o, .86), 149.6, .7, 1, 0xc9b8a6); k.loft(o, [[150, .62], [162, .58]], 0x3e7a86, 5); k.cap(grow(o, .58), 162, ROOF);
  } },
  { n: '360 Queen', h: 157, podium: 24, plan: () => rect(228, 1226, 27, 18.5, -.72), build(k, p, foot) {
    const a = -.72, L = local(228, 1226, a), gap = (q, y) => { k.loft(grow(q, .82), [[y], [y + 6]], DARK, 10, false); k.cap(q, y, 0x7f8f6a); k.plants(q, y + .1, y + 1, 9, -1.2); k.plants(q, y + .2, y + 1, 9, -2.2); for (const u of [-.9, .9]) for (const v of [-.9, .9]) k.col(...L(u * 24, v * 16), a, .5, .5, y, y + 6, 0xd8dcdd); };
    k.loft(foot, [[0], [24]], 0x7a868c, 10, false); k.fins(foot, 0, 24, 5, .35, .4, 0xc2b8a4); gap(rect(228, 1226, 26, 18, a), 24);
    const A = rect(...L(0, 0), 26, 18, a), B = rect(...L(1.6, -1.2), 24.5, 17.5, a), sl = slope(228, 1226, a, .2);
    k.loft(A, [[30], [82]], 0x3c6183, 10, false); gap(A, 82); k.loft(B, [[88], [118]], 0x44698a, 10, false); k.loft(grow(B, .9), [[118], [121]], DARK, -1, false); k.cap(B, 118, ROOF); k.loft(A, [[121], [152, 1, sl]], 0x4a7396, 10, false); k.cap(A, 151, ROOF, sl);
  } },
  { n: '480 Queen', h: 153, podium: 20, plan: () => rect(364, 1056, 27, 21, -.71), build(k, p, foot) {
    k.loft(foot, [[0], [20]], 0x5d6c74, 10, false); k.slab(foot, 20, .6, .8, 0xc9ced0); k.cap(foot, 20.6, 0x7f8f6a); k.plants(p, 20.6, 22, 9, 3);
    k.loft(p, [[20], [140]], 0x2c4660, 10, false); k.fins(p, 20, 140, 6, .12, .3, 0x6f8190); k.loft(grow(p, .95), [[140], [143]], DARK, -1, false); k.cap(p, 140, ROOF); k.loft(p, [[143], [153]], 0x47637a, 10, false); k.cap(p, 152, ROOF); k.loft(grow(p, 1.01), [[74], [76.5]], DARK, -1, false);
  } },
  { n: '180 Brisbane', h: 152, plan: b => b, build(k, p) {
    const sl = slope(-252, 1319, 2.45, .18); k.loft(p, [[0], [14]], 0x4a5a60, 10, false); k.slab(p, 14, .7, .7, 0xc2cacc); k.loft(p, [[14], [146, 1, sl]], 0x2b586c, 10, false); k.cap(p, 145, ROOF, sl);
    const wave = (a, b) => { const n = [(b[1] - a[1]), -(b[0] - a[0])], l = Math.hypot(...n), o = []; const m = cen(p), s = (a[0] + b[0] - 2 * m[0]) * n[0] + (a[1] + b[1] - 2 * m[1]) * n[1] > 0 ? 1 : -1; for (let i = 0; i <= 26; i++) { const y = 20 + i * 4.3, t = .5 + .17 * Math.sin(i * .52) + .1 * Math.sin(i * 1.07 + 1); o.push([a[0] + (b[0] - a[0]) * t + n[0] / l * s * .25, y, a[1] + (b[1] - a[1]) * t + n[1] / l * s * .25]); } k.strip(o, .75, 0xd3e6ea); };      // the pale river line down the glass
    wave(p[1], p[2]); wave(p[0], p[1]);
  } },
  { n: 'Brisbane Square', h: 151, podium: 12, plan: () => rect(-441, 1743, 21, 16, .86), build(k, p, foot) {
    const a = .86, L = local(-441, 1743, a), hue = [0x2f6fb0, 0xc23b2e, 0xd98a2b, 0x2f9aa8, 0xe3dfd4, 0x7a3f8a]; k.loft(foot, [[0], [12]], 0x8fa0a6, 10, false); k.cap(foot, 12, ROOF);
    foot.forEach((q, i) => { const r = foot[(i + 1) % foot.length], l = Math.hypot(r[0] - q[0], r[1] - q[1]), t = Math.atan2(r[1] - q[1], r[0] - q[0]), n = Math.floor(l / 3); for (let j = 0; j < n; j++) if ((i * 3 + j * 5) % 4 !== 1) k.col(q[0] + (r[0] - q[0]) * (j + .5) / n, q[1] + (r[1] - q[1]) * (j + .5) / n, t, 1.2, .35, 4.5, 11.4, hue[(i * 2 + j * 3) % 6]); });      // coloured boxes round the library
    const A = rect(...L(-2, 0), 19, 16, a), B = rect(...L(3, 2), 15, 12.5, a); k.loft(A, [[12], [112]], 0x222b39, 0, false); k.fins(A, 12, 112, 5.4, .18, .35, 0x56616c); k.cap(A, 112, ROOF); k.loft(grow(A, 1.01), [[60], [62.5]], 0x9aa4ab, -1, false);
    k.loft(B, [[112], [151]], 0x283345, 0, false); k.fins(B, 112, 151, 5, .18, .3, 0x56616c); k.cap(B, 150, ROOF);
  } },
  { n: 'Santos Place', h: 150, plan: b => b, build(k, p) {
    const a = -2.28, q = rect(-638, 1534, 21.8, 20, a), sl = slope(-638, 1534, a, .16); k.loft(grow(q, .93), [[0], [12]], 0x57635c, 10, false); for (const c of q) k.col(...grow([c, cen(q)], .9)[0], a, .9, .9, 0, 12, STONE);
    k.loft(q, [[12], [144, 1, sl]], 0x3d5a4c, 5, false); k.cap(q, 143.4, ROOF, sl); for (const i of [0, 2]) k.fins([q[i], q[i + 1]], 12, 146, 1.75, .16, 1.1, 0xa88a52, true); for (const i of [1, 3]) k.fins([q[i], q[(i + 1) % 4]], 12, 144, 10, .3, .7, 0xa88a52, true);      // gold sun blades on two sides
  } },
  { n: '400 George', h: 150, plan: b => b, build(k, p) {
    const sl = slope(-610, 1504, .86, .22), q = grow(p, .97); k.loft(p, [[0], [15]], 0x7e898c, 10, false); k.fins(p, 0, 15, 4, .3, .4, 0xb9bfc0); k.slab(p, 15, .8, .8, 0xc9d0d1); k.cap(p, 15.5, ROOF);
    k.loft(q, [[15], [143, 1, sl]], 0x2c7a84, 10, false); k.fins(q, 15, 141, 12, .14, .3, 0x9fd0d4); k.cap(q, 142, ROOF, sl); k.loft(grow(q, 1.006), [[76], [78]], 0x1f4f57, -1, false);
  } },
  { n: 'Skyline Apartments', h: 150, plan: b => b, build(k, p) {
    k.loft(p, [[0], [12]], 0x8a9294, 10, false); k.loft(p, [[12], [128]], 0x53646b, 9, false); k.floors(p, 13, 126, 3.1, .85, .95, 0xdddcd2, (i, t, u) => (u * 8) % 1 > .12); k.cap(p, 128, ROOF); k.loft(grow(p, .82), [[128], [138]], 0x64767d, 9, false); k.floors(grow(p, .82), 128, 137, 3.1, .8, .8, 0xdddcd2, all); k.cap(grow(p, .82), 138, ROOF);
    const L = local(571, 856, -.19); for (const [u, t] of [[-11, 141], [-5, 146], [1, 150], [7, 145], [13, 140]]) k.col(...L(u, 0), -.19, .4, 7.5, 128, t, 0xe9e8e0); k.fins(p, 12, 130, 11, .45, 1.1, 0xe4e2d8);
  } },
  { n: 'M on Mary', h: 145, podium: 16, plan: () => rect(-19, 1888, 18.5, 15, -2.29), build(k, p, foot) {
    const a = -2.29, L = local(-19, 1888, a); k.loft(foot, [[0], [16]], 0x6d8288, 10, false); k.slab(foot, 16, .7, .8, WHITE); k.cap(foot, 16.5, 0x8f9a7d);
    k.loft(p, [[16], [132]], 0x4a5b64, 9, false); k.floors(p, 17, 130, 3.05, .8, .9, 0xeeeeea, (i, t, u) => (u * 12) % 1 > .3); k.cap(p, 132, ROOF); k.loft(grow(p, .7), [[132], [139]], 0x73868d, 9, false); k.cap(grow(p, .7), 139, ROOF);
    [[-18.5, 138], [-9, 143], [0, 145], [9, 141], [18.5, 136]].forEach(([u, t]) => { for (const v of [-15.3, 15.3]) k.col(...L(u, v), a, .45, 1.1, 8, t, 0xf2f2ee); });      // white blades that run past the roof
  } },
  { at: [-148, 1942], name: '111 George Street', h: 145, plan: b => b, build(k, p) {
    const q = cut(rect(-148, 1942, 19.5, 19.5, -2.3), 6), [x, z] = cen(q); k.loft(p, [[0], [13]], STONE, 7, false); k.cap(p, 13, ROOF); k.loft(q, [[13], [118]], 0x235584, 10, false); k.fins(q, 13, 112, 8.5, .5, .5, 0xd9d4c7); k.loft(grow(q, 1.012), [[112], [118]], 0xd9d4c7, 7, false); k.cap(q, 118, ROOF);
    const r = grow(q, .94), top = [x, 145, z]; k.loft(r, [[118, .9], [126, .62]], 0x3a76a6, 10, false); k.cap(grow(r, .62), 126, ROOF);
    for (let i = 0; i < r.length; i++) { const e = r[i], f = r[(i + 1) % r.length], m = t => (s => [x + (s[0] - x) * (1 - t), 118 + 27 * t, z + (s[1] - z) * (1 - t)]); k.strip([[e[0], 118, e[1]], top], .28, 0xf0f2f2); for (const t of [0, .3, .6]) k.strip([m(t)(e), m(t)(f)], .2, 0xf0f2f2); k.strip([m(0)(e), m(.3)(f), m(.6)(e)], .14, 0xe3e7e8); }      // white steel pyramid
  } },
  { n: 'Riverside Centre', h: 142, plan: b => round(b, 1), build(k, p) {
    k.loft(grow(p, 1.12), [[0], [6]], 0xdcdcd6, 7); k.slab(grow(p, 1.12), 6, 1.2, 1, WHITE); k.cap(grow(p, 1.12), 6.6, ROOF); k.loft(p, [[6], [132]], 0x34434e, 10); k.floors(p, 9, 131, 3.85, 1.35, .9, 0xe3e3dd, all); k.fins(p, 6, 132, 3.6, .34, .95, 0xe9e9e4); k.cap(p, 132, ROOF); k.loft(grow(p, .93), [[132], [142]], 0xe3e3dd, 7); k.cap(grow(p, .93), 141, ROOF);
  } },
  { n: 'Oaks Charlotte Towers', h: 138, podium: 18, plan: () => rect(31, 1696, 20.5, 14, -.72), build(k, p, foot) {
    const a = -.72, L = local(31, 1696, a); k.loft(foot, [[0], [18]], 0x6b777c, 10, false); k.fins(foot, 0, 18, 5, .4, .4, 0xcfd3d2); k.slab(foot, 18, .7, .8, WHITE); k.cap(foot, 18.5, ROOF); const A = rect(...L(-7, 1), 12.5, 13, a), B = rect(...L(9.5, -1), 10.5, 13, a);
    for (const [q, h] of [[A, 132], [B, 121]]) { k.loft(q, [[18], [h]], 0x35444e, 3, false); k.floors(q, 20, h - 2, 3.1, .42, 1.15, 0xc9cfd0, (i, t, u) => (u * 4) % 1 > .42); k.cap(q, h, ROOF); } k.fins(A, 18, 134, 12.5, .4, 1.2, 0xe6e8e6); k.col(...L(1.5, 0), a, .7, 13.6, 18, 138, 0xe6e8e6); k.loft(grow(A, .6), [[132], [136]], STEEL, -1, false); k.cap(grow(A, .6), 136, ROOF);
  } },
  { n: 'AMP Place', h: 135, plan: b => b, build(k, p) {
    const q = cut(rect(281, 1571, 20, 20, -.7), 8), r = round(p, 1); k.loft(p, [[12], [126]], 0x86683a, 14, false); k.fins(q, 14, 128, 3.3, .42, .9, 0xa88650); k.loft(p, [[126, 1.02], [135, 1.02]], 0x7c6238, 14, false); k.cap(grow(p, 1.02), 134, 0x8b7a55); k.cap(p, 126, ROOF);
    k.loft(p, [[0, 1.3], [12, 1]], 0x86683a, 14, false); for (let i = 0; i < 8; i++) { const a = q[i], b = q[(i + 1) % 8], o = cen(q), f = (s, y, g) => [o[0] + (s[0] - o[0]) * g, y, o[1] + (s[1] - o[1]) * g], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; k.strip([f(a, 17, 1.06), f(m, 0, 1.38), f(b, 17, 1.06)], .4, 0xb3925a); k.strip([f(a, 0, 1.36), f(m, 11, 1.12), f(b, 0, 1.36)], .3, 0xb3925a); }      // folded gold canopies at the street
  } },
  { n: 'Festival Towers', h: 135, podium: 20, plan: () => rect(-35, 1843, 19, 14.5, -.71), build(k, p, foot) {
    const a = -.71, L = local(-35, 1843, a); k.loft(foot, [[0], [20]], 0x58676e, 9, false); k.floors(foot, 5, 20, 3.8, .7, .7, WHITE, all); k.cap(foot, 20.4, 0x8f9a7d);
    k.loft(p, [[20], [122]], 0x36444d, 4, false); k.floors(p, 21, 120, 3.05, .5, 1.25, 0xd3d7d6, (i, t, u) => Math.abs(((u * 4) % 1) - .5) > .13); k.cap(p, 122, ROOF); k.loft(grow(p, .72), [[122], [129]], 0x4b5c66, 9, false); k.cap(grow(p, .72), 129, ROOF);
    k.col(...L(-3, 0), a, .5, 15.4, 20, 135, 0xe8eae9); k.col(...L(3, 0), a, .5, 15.4, 20, 132, 0xe8eae9); for (const u of [-19, 19]) for (const v of [-14.5, 14.5]) k.col(...L(u, v), a, .6, .6, 20, 126, 0xe8eae9);
  } },
  { n: 'Felix', h: 131, podium: 14, plan: () => oval(283, 1720, 22, 13, .85, 2.3, 36), build(k, p, foot) {
    k.loft(foot, [[0], [14]], 0x8f9ba0, 9, false); k.slab(foot, 14, .6, .8, WHITE); k.cap(foot, 14.5, ROOF); const s = t => t < .86 ? 1 : 1 - 2.6 * (t - .86) ** 1.25 * 1.6;
    k.loft(p, [[14], [114], [121, .9], [127, .74], [131, .5]], 0x4b5c66, 4); k.floors(p, 15, 127, 3.1, 1.05, 1.0, 0xecebe5, (i, t, u) => (u * 6) % 1 > .07 || t > .86, t => Math.max(.7, s(t))); k.cap(grow(p, .5), 131, WHITE);
  } },
  { n: 'State Law Building', h: 128, plan: b => b, build(k, p) {
    const q = cut(p, 6), [x, z] = cen(p); k.loft(p, [[0], [17]], 0xd3c9b6, 7, false); k.slab(p, 17, .7, 1, 0xd8d0c0); k.cap(p, 17.6, ROOF); k.loft(q, [[17], [100]], 0x27323c, 10, false); k.fins(q, 17, 102, 4.8, .85, .8, 0xd3cbbb); k.slab(q, 99, 1, 2, 0xd3cbbb); k.cap(q, 101, ROOF);
    const r = grow(q, .84); k.loft(r, [[101], [111]], 0x27323c, 10, false); k.fins(r, 101, 112, 4.6, .8, .6, 0xd3cbbb); k.slab(r, 110.5, .8, 1.3, 0xd3cbbb); k.cap(r, 111.6, ROOF); const t = grow(q, .62); k.loft(t, [[111], [117]], 0xd3cbbb, 7, false); k.pyramid(t, 117, 128, 0xb9c4c8); k.mast(x, z, 127, 141);
  } },
  { at: [-18, 1735], name: '123 Albert Street', h: 127, plan: b => b, build(k, p) {
    const a = -.72, L = local(-18, 1735, a), A = rect(...L(-11, -1), 18, 21, a), B = rect(...L(14, 1), 14, 19, a); k.loft(p, [[0], [13]], 0x6f8790, 10, false); k.slab(p, 13, .8, .7, 0xd3dadb); k.cap(p, 13.5, ROOF); for (let i = 0; i < 6; i++) k.col(...L(-28 + i * 11, 22.5), a, .5, .5, 0, 13, 0xd8dcdc);
    k.loft(A, [[13], [127]], 0x245070, 10, false); k.cap(A, 126, ROOF); k.loft(B, [[13], [119]], 0x3b6a86, 5, false); k.floors(B, 16, 117, 3.9, .3, .7, 0xd9e0e1, all); k.cap(B, 118.4, ROOF); k.col(...L(-.5 + 7.2, 0), a, .5, 21.4, 13, 127, 0xdfe4e5);
  } },
  { n: 'River Place Apartments', h: 126, podium: 11, plan: () => oval(658, 836, 20, 15.5, -.55, 2.8, 32), build(k, p, foot) { k.loft(foot, [[0], [11]], 0xded7c6, 9, false); k.slab(foot, 11, .6, .7, CREAM); k.cap(foot, 11.5, 0x9aa08f); flats(k, p, 11, 126); } },
  { n: 'Admiralty Towers II', h: 126, plan: b => b, build(k, p) { flats(k, p, 0, 126); } },
  { n: 'Admiralty Towers I', h: 87, plan: b => b, build(k, p) { flats(k, p, 0, 87); } },
  { at: [-340, 1373], name: 'Suncorp Plaza', h: 118, plan: b => b, build(k, p) {
    const q = cut(rect(-340, 1373.5, 22, 12.5, .07), 5); k.loft(p, [[0], [8]], 0x6d6a64, 10, false); k.slab(q, 8, 1.2, 1.2, 0xdedbd2); k.loft(q, [[8], [106]], 0x2b3338, 10, false); k.floors(q, 12, 104, 4.1, 1.9, .75, 0xdcd8cd, all); k.fins(q, 8, 106, 5.6, .7, .9, 0xe2dfd5); k.loft(grow(q, 1.03), [[106], [118]], 0xdedacf, -1, false); k.cap(grow(q, 1.03), 117, ROOF);
    const L = local(-340, 1373.5, .07); k.loft(rect(...L(4, 0), 8, 6, .07), [[117], [122]], 0xb9b6ad, -1, false); k.cap(rect(...L(4, 0), 8, 6, .07), 122, ROOF);
  } },
  { n: 'Westpac', h: 105, plan: b => b, build(k, p) {
    const q = cut(rect(29, 1399, 18.8, 13.2, -2.28), 3.5); k.loft(p, [[0], [7]], 0x77736c, 10, false); k.slab(p, 7, .8, 1.6, 0xe6e4de); k.cap(p, 8.5, ROOF); k.loft(q, [[8], [94]], 0x2c343a, 10, false); k.floors(q, 9, 93, 3.9, 1.75, .6, 0xe4e2dc, all); k.fins(q, 8, 94, 3.8, .42, .7, 0xebe9e3); k.loft(grow(q, 1.03), [[94], [105]], 0xe6e4de, -1, false); k.cap(grow(q, 1.03), 104, ROOF);
  } },
  { n: 'Brisbane City Hall', h: 20, plan: b => b, build(k, p) {
    const S1 = 0xcfb48a, S2 = 0xdcc6a0, a = .85, L = local(-346, 1546, a - Math.PI / 2); k.loft(p, [[0], [4.5]], 0xb79b74, -1, false); k.loft(p, [[4.5], [20]], S1, 7, false); k.slab(p, 4.2, .4, .6, S2); k.slab(p, 18.6, 1, 1.4, S2); k.cap(p, 20, 0x9b8f7c); k.fins(p, 4.8, 18.6, 4.2, .55, .5, S2);
    // concert hall dome
    const d = oval(-350, 1549, 17, 17, 0, 2, 28); k.loft(d, [[20], [25]], S2, 7); k.loft(d, [[25, 1.02], [29, .93], [33, .74], [36, .46], [37.4, .12]], 0x7fa08e, -1); k.cap(grow(d, .12), 37.4, 0x7fa08e);
    // portico facing King George Square (u = outwards)
    const t = a - Math.PI / 2; k.col(...L(41, 0), t, 4, 21, -9, 4.6, 0xb79b74); for (let i = 0; i < 4; i++) k.col(...L(45.3 + i * .7, 0), t, .5, 19 - i * .6, -9, 3.7 - i * 1.5, 0xcbb189);
    for (let i = 0; i < 12; i++) { const v = -19 + i * 38 / 11, c = oval(...L(43.6, v), .8, .8, 0, 2, 12); k.loft(c, [[4.6], [17.6, .86]], 0xe3d2ae, -1); for (const y of [4.5, 17.4]) k.col(...L(43.6, v), t, 1.1, 1.1, y, y + .8, 0xe3d2ae); }
    k.col(...L(41, 0), t, 3.9, 21, 18.2, 20.2, S2); k.col(...L(41, 0), t, 4.5, 21.7, 20.2, 21.1, 0xe3d2ae); k.gable(L(44.6, -21), L(44.6, 21), L(34, 21), L(34, -21), 21.1, 27.4, 0xb89c72, 0x9b8f7c);      // triangle, set back behind its stone edge
    for (const s of [-1, 1]) { const A = L(45, s * 21.6), B = L(45, 0); k.strip([[A[0], 21.4, A[1]], [B[0], 28, B[1]]], .42, 0xe3d2ae); }
  } },
  { n: 'Brisbane City Hall Clock Tower', h: 92, plan: b => b, build(k) {
    const S1 = 0xcfb48a, S2 = 0xdcc6a0, a = .86, c = [-320.5, 1526.5], q = (h, w = h) => rect(...c, h, w, a), L = local(...c, a);
    k.loft(q(7), [[18], [26]], S2, -1, false); k.cap(q(7), 26, S2); k.loft(q(5.8), [[26], [52]], S1, 7, false); for (const u of [-5, 5]) for (const v of [-5, 5]) k.col(...L(u, v), a, 1.1, 1.1, 26, 53, S2); k.slab(q(5.8), 51, 1, 1.4, S2);
    k.loft(q(5.6), [[52.4], [62]], S1, -1, false); for (let i = 0; i < 4; i++) k.clock(...c, a + i * Math.PI / 2, 5.75, 57.2, 3.6); k.slab(q(5.6), 61.6, 1, 1.2, S2); k.cap(q(6), 62.6, S2);
    k.loft(q(3.2), [[62.6], [73]], 0x6b5f4c, -1, false); for (const u of [-4.2, -1.4, 1.4, 4.2]) for (const v of [-4.2, 4.2]) { k.col(...L(u, v), a, .5, .5, 62.6, 73, S2); k.col(...L(v, u), a, .5, .5, 62.6, 73, S2); } k.col(...c, a, 5.4, 5.4, 73, 75, S2);
    k.loft(q(4.4), [[75], [78, .9]], S1, -1, false); k.cap(q(4.4 * .9), 78, S2); k.pyramid(q(4), 78, 88, S1); k.mast(...c, 87, 92);
  } },
];

// cream riverside apartment tower: rounded balconies, blue glass between, stepped top
function flats(k, p, y0, h) {
  k.loft(p, [[y0], [h - 14]], 0x5f8594, 9, p.length > 24); k.floors(p, y0 + 3, h - 15, 3.1, 1.15, .8, CREAM, (i, t, u) => (u * 6) % 1 > .16); k.cap(p, h - 14, ROOF); k.fins(p, y0, h - 13, 17, .7, .6, 0xeee8da);
  const q = grow(p, .84), r = grow(p, .55); k.loft(q, [[h - 14], [h - 6]], 0x6a8f9d, 9, p.length > 24); k.floors(q, h - 14, h - 6, 3.1, 1.1, .7, CREAM, all); k.cap(q, h - 6, ROOF); k.loft(r, [[h - 6], [h - 1, .95]], CREAM, -1, p.length > 24); k.cap(grow(r, .95), h - 1, 0x7fa0a8); const [x, z] = cen(p); k.mast(x, z, h - 1, h + 5);
}
