// Redcliffe Hospital, built by hand. The main building has six levels (the hospital's own map: wards up to 6 East and 6 West): an open arcade at street level, a wide second level,
// four ward floors set back behind a terrace, and the taller plant room with its brown bands. Positions from the map outline and the State's aerial photo; heights counted in floors from photos.
import * as THREE from 'three';
import { hAt, nightGlow } from './world.js';
import { Kit, inPoly } from './tipkit.js';

const O = [7631, -25103], U = [0.985, 0.172], V = [-0.172, 0.985], at = (u, v) => [O[0] + u * U[0] + v * V[0], O[1] + u * U[1] + v * V[1]], YAW = Math.atan2(V[0], V[1]);      // u = to the east along the front, v = towards Anzac Avenue
const SAND = 0xcbb792, SAND2 = 0xb9a582, BROWN = 0x4a3228, BLUE = 0x6fa9b8, ROOF = 0xe6e4dc, GLASS = 0x2c3a44, TILE = 0xa05a48, GREEN = [0x9fc3a8, 0xc3dcbf, 0x7fae94, 0xd5e4cc];
const BLADE = [0x1c6fb4, 0x2f9bd6, 0x14508c, 0x58b4dd, 0x1f83c4, 0xa7cfe2];      // the folded blue metal strips round the car park
const v0 = (i, m, L, p) => { const v = p[1] + (i + 0.5) / m * L; return v > 24 && v < 42; };      // no strips at the stair tower
const here = S => S.lines?.some(l => (l.id || l) === 'redcliffe');
const rect = (a, b, c, d) => [at(a, c), at(b, c), at(b, d), at(a, d)];
// the map's outlines of the parts built here are left out; the car park gets its real height
export function prepHospital(S) {
  if (!here(S)) return; for (const b of S.buildings) { const q = b.p[0]; if (q[0] < 7440 || q[0] > 7800 || q[1] < -25280 || q[1] > -24980) continue; const x = b.p.reduce((s, p) => s + p[0], 0) / b.p.length, z = b.p.reduce((s, p) => s + p[1], 0) / b.p.length;
    if (inPoly(b.p, ...at(60, -20)) || inPoly(b.p, ...at(60, 15))) b.lm = 1; else if (b.c === 'parking' && Math.hypot(x - at(-150, 40)[0], z - at(-150, 40)[1]) < 60) b.lm = 1; }
}
export function buildHospital(scene, S) {
  if (!here(S)) return; const K = new Kit(), N = new Kit(), g = Math.min(...[[0, 0], [120, 0], [120, -70], [0, -43], [60, 28]].map(q => hAt(...at(...q)))) - 0.1, B = (a, b, c, d, y0, y1, hex, top) => K.prism(rect(a, b, c, d), g + y0, g + y1, hex, top ?? hex);
  let sign = null, seed = 77; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, L1 = 4.6, L2 = 9.1, F = 3.7, TOP = L2 + F * 4;      // floor levels: 4.6, 9.1, then 3.7 m each; roof at 23.9 m
  // windows on a wall that faces v (front: +1, back: -1): some rooms lit at night
  const win = (u0, u1, v, y0, y1, f, lit = 0.35) => { const a = at(u0, v + f * 0.04), b = at(u1, v + f * 0.04); (rnd() < lit ? N : K).quad([a[0], g + y0, a[1]], [a[0], g + y1, a[1]], [b[0], g + y1, b[1]], [b[0], g + y0, b[1]], GLASS); };
  const side = (v0, v1, u, y0, y1, f, lit = 0.35) => { const a = at(u + f * 0.04, v0), b = at(u + f * 0.04, v1); (rnd() < lit ? N : K).quad([a[0], g + y0, a[1]], [a[0], g + y1, a[1]], [b[0], g + y1, b[1]], [b[0], g + y0, b[1]], GLASS); };
  // ---- levels 1 and 2 under everything, with the arcade along the front
  B(-0.5, 120, -73, -3.6, -1.5, L1, SAND2); B(-0.5, 120, -73, 0, L1, L2, SAND, 0xb9b5ab); B(9, 120, -17, 0, L2, L2 + 0.05, TILE); B(0, 120, -0.25, 0, L2, L2 + 1, SAND);
  for (let u = 1; u <= 120; u += 6.6) { B(u - 0.45, u + 0.45, -0.95, -0.05, -1.5, L1, SAND); if (u < 114 && (u < 42 || u > 76)) { win(u + 0.9, u + 5.7, 0, L1 + 0.9, L2 - 0.6, 1); win(u + 0.9, u + 5.7, -3.6, 0.6, 3.4, 1, 0.7); } }
  for (let v = -70; v < -4; v += 6.6) for (const [y0, y1] of [[1, 3], [L1 + 1, L1 + 3.2]]) { side(v + 0.8, v + 5.4, 120, y0, y1, 1); }
  for (let u = 50; u < 118; u += 6.6) for (const [y0, y1] of [[1, 3], [L1 + 1, L1 + 3.2]]) win(u, u + 4.6, -73, y0, y1, -1);
  // ---- the west wards: piers from the terrace to the roof, blue sunshades over every row of windows, a wide flat roof
  const ward = (a, b, c, d, top, shade) => {
    B(a, b, c, d, L2, top, SAND, ROOF); for (let k = 0; k < 4; k++) { const y = L2 + k * F; for (const f of [1, -1]) { const v = f > 0 ? d : c; for (let u = a + 1.2; u + 3.2 < b; u += 4.3) { win(u, u + 3.3, v, y + 1.1, y + 2.9, f); if (shade) { const q = [u, u + 3.3].map(w => at(w, v + f * 0.05)), p = [u, u + 3.3].map(w => at(w, v + f * 0.95)); K.quad([q[0][0], g + y + 3.25, q[0][1]], [q[1][0], g + y + 3.25, q[1][1]], [p[1][0], g + y + 2.75, p[1][1]], [p[0][0], g + y + 2.75, p[0][1]], BLUE); } } } }
    for (const f of [1, -1]) { const v = f > 0 ? d : c; for (let u = a; u <= b + 0.1; u += (b - a) / Math.round((b - a) / 4.3)) B(u - 0.3, u + 0.3, Math.min(v, v + f * 0.8), Math.max(v, v + f * 0.8), L2, top, SAND2); for (let k = 1; k < 4; k++) B(a, b, Math.min(v, v + f * 0.3), Math.max(v, v + f * 0.3), L2 + k * F - 0.2, L2 + k * F + 0.6, SAND); }
  };
  ward(9, 45, -37, -3, TOP, true); B(7, 46, -38.6, -0.9, TOP, TOP + 0.45, BROWN, ROOF);
  B(4.5, 9, -26, -18, 0, TOP - 1.2, SAND); B(3.4, 9.5, -27, -16.4, TOP - 1.2, TOP - 0.8, BROWN, ROOF); for (let k = 0; k < 4; k++) { const y = L2 + k * F; B(5.2, 8.8, -18, -15.6, y - 0.15, y, SAND2); B(5.2, 8.8, -15.7, -15.6, y, y + 1, 0xa8a59c); }      // the stair with its open landings at the west end
  B(24, 34, -2.6, 0, L2 + 2.6, L2 + 2.9, 0xf2f1ec);
  // ---- the east wards, one long block with a raised strip of windows along its roof
  ward(69, 120, -35, -17, TOP - 0.4, false); B(69, 120.4, -35.4, -16.6, TOP - 0.4, TOP, BROWN, 0x8a7f74); B(75, 114, -27.5, -24.5, TOP, TOP + 1.5, 0x9b9488, 0x77706a);
  // ---- the plant room over the middle: three floors higher than the wards, with the machines on top
  ward(45, 69, -33, -2, TOP + 1, false); const MID = TOP + 11.2, OPEN = TOP + 3;      // measured from a photo of the back: 10 m above the roof of the wards, 22.5 m wide, a row of open bays at the bottom and one brown band near the top
  B(46, 68, -32.4, -2.6, TOP + 1, OPEN, 0x2e2824); for (let i = 0; i <= 4; i++) { const u = 45 + i * 5.85; B(u - 0.1, u + 0.7, -33.2, -1.8, TOP + 1, OPEN, SAND); } for (let i = 0; i <= 5; i++) { const v = -33.2 + i * 6.1; B(45, 69, v, v + 0.8, TOP + 1, OPEN, SAND); }
  B(44.6, 69.4, -33.6, -1.4, OPEN, TOP + 7.8, SAND); B(44.55, 69.45, -33.65, -1.35, TOP + 7.8, TOP + 8.8, BROWN); B(44.6, 69.4, -33.6, -1.4, TOP + 8.8, MID, SAND, 0x9a968c);
  for (const [u, v, w, d, h] of [[48, -28, 4, 5, 2], [54, -29, 3.4, 4, 2.4], [60, -28, 5, 4, 1.8], [48, -18, 4, 4, 2.2], [56, -16, 6, 5, 1.6], [64, -20, 3, 8, 2], [49, -8, 5, 4, 1.8], [60, -7, 6, 4, 2.2]]) B(u, u + w, v, v + d, MID, MID + h, 0xc3c7c6, 0x8f9596);
  for (const [u, v, h] of [[46, -3, 5], [52, -3, 6.5], [66, -4, 8], [67, -30, 5]]) { const q = at(u, v); K.tube([[q[0], g + MID, q[1]], [q[0], g + MID + h, q[1]]], 0.06, 4, 0xb9bdbe); }
  // ---- the main entrance: a pale flat roof on columns over the drop-off
  B(48, 76, 0, 11, -1, L2 - 1.5, SAND2); B(46.5, 77.5, 0, 29, L2 - 1.5, L2 - 0.5, 0xf1efe8, ROOF); for (const v of [13, 20, 27.4]) for (const u of [48, 57, 67, 76]) B(u - 0.35, u + 0.35, v - 0.35, v + 0.35, -1.5, L2 - 1.5, 0xe9e6dd); for (let u = 49; u < 74; u += 4.5) win(u, u + 3.8, 11, 0.3, 4.6, 1, 0.9);
  { const a = at(52, 12), b = at(72, 24); N.prism(rect(52, 72, 15, 15.3), g + L2 - 1.62, g + L2 - 1.56, 0xfff3d8); N.prism(rect(52, 72, 23, 23.3), g + L2 - 1.62, g + L2 - 1.56, 0xfff3d8); void a; void b; }
  // ---- the emergency department at the west end: low white roof, and the two-level box with green panels beside the wards
  B(-23, -0.5, -52, -14, -1.5, 5.4, 0xdfe3df, 0xf0f1ee); B(-24.5, 0, -53, -13, 5.4, 5.8, 0xf6f6f3); for (let v = -50; v < -18; v += 5) side(v, v + 3.8, -23, 0.6, 3.4, -1, 0.8);
  for (const [a, b, c, d, h] of [[-12, 9, -14, 0, 8.2], [-23, -12, -14, -6, 6.6]]) { B(a, b, c, d, -1.5, h, 0xb9d3b9, 0xeef0ec); for (let y = 0.2; y < h - 0.5; y += 1.35) for (let u = a + 0.1; u < b - 1; u += 2.9) { const p = at(u, d + 0.05), q = at(Math.min(b - 0.1, u + 2.8), d + 0.05), t = y + 1.27; K.quad([p[0], g + y, p[1]], [p[0], g + t, p[1]], [q[0], g + t, q[1]], [q[0], g + y, q[1]], GREEN[rnd() * 4 | 0]); } }
  { const p = at(-12, 0.12), q = at(-3, 0.12); N.quad([p[0], g + 3.4, p[1]], [p[0], g + 4.4, p[1]], [q[0], g + 4.4, q[1]], [q[0], g + 3.4, q[1]], 0xc8202c); }      // the red emergency sign
  // ---- the boiler chimney behind the wards, red and white
  { const q = at(-27, -118); for (let k = 0; k < 8; k++) K.tube([[q[0], g - 1 + k * 5.1, q[1]], [q[0], g - 1 + (k + 1) * 5.1, q[1]]], [2 - k * 0.07, 1.93 - k * 0.07], 12, k < 4 ? 0xd6d0c4 : k % 2 ? 0xb5483c : 0xe9e6de); }
  // ---- the car park, with its wavy white screen, joined to the hospital by the covered walkway
  { const a = -177, b = -126, c = -6, d = 92, n = CARPARK, h = 3.1, y0 = Math.min(...[[a, c], [b, c], [a, d], [b, d]].map(q => hAt(...at(...q)))) - g - 0.2; for (let k = 0; k <= n; k++) { const y = y0 + k * h; B(a + 1, b - 1, c + 1, d - 1, y, y + 0.35, 0xb5b3ac, k === n ? 0x9c9b96 : 0xa5a39c); B(a + 1, b - 1, d - 1.15, d - 1, y, y + 1.1, 0xc9c7bf); B(a + 1, b - 1, c + 1, c + 1.15, y, y + 1.1, 0xc9c7bf); B(a + 1, a + 1.15, c + 1, d - 1, y, y + 1.1, 0xc9c7bf); B(b - 1.15, b - 1, c + 1, d - 1, y, y + 1.1, 0xc9c7bf); if (k < n) { N.prism(rect(a + 16, a + 16.4, c + 6, d - 6), g + y + 2.9, g + y + 2.96, 0xfff3d8); N.prism(rect(b - 16.4, b - 16, c + 6, d - 6), g + y + 2.9, g + y + 2.96, 0xfff3d8); } }
    for (let u = a + 2; u < b; u += 8) for (let v = c + 2; v < d; v += 16) B(u - 0.25, u + 0.25, v - 0.3, v + 0.3, y0 - 1, y0 + n * h, 0xbdbbb3);
    for (const [p, q, s, f] of [[[a, c], [b, c], 0, -1], [[a, d], [b, d], 0, 1], [[a, c], [a, d], 1, -1], [[b, c], [b, d], 1, 1]]) { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), m = Math.floor(L / 1.15); for (let i = 0; i < m; i++) { if (f > 0 && s && v0(i, m, L, p)) continue; const t = (i + 0.5) / m, o = Math.sin(t * L / 9) * 0.45 + 0.5, u = p[0] + (q[0] - p[0]) * t + s * o * f, v = p[1] + (q[1] - p[1]) * t + (1 - s) * o * f, e = at(u, v), w = Math.sin(t * L / 13 + 1) * 1.3; const lo = g + y0 + 2.6 + w * 0.5, hi = g + y0 + n * h + 1.6 + w; let pv = null; for (let z = 0; z <= 3; z++) { const b2 = z % 2 ? 0.7 : 0.15, k = f * b2, c0 = at(u + s * k - (1 - s) * 0.38, v + (1 - s) * k - s * 0.38), c1 = at(u + s * k + (1 - s) * 0.38, v + (1 - s) * k + s * 0.38), y = lo + (hi - lo) * z / 3; if (pv) { const col = BLADE[(i * 7 + (i >> 3)) % 11 === 0 ? 5 : (i * 5 + (i >> 2)) % 5], t2 = z === 2 ? BLADE[(i + 1) % 4] : col; K.tri([pv[0][0], pv[2], pv[0][1]], [pv[1][0], pv[2], pv[1][1]], [c1[0], y, c1[1]], t2); K.tri([pv[0][0], pv[2], pv[0][1]], [c1[0], y, c1[1]], [c0[0], y, c0[1]], col); } pv = [c0, c1, y]; } } }
    B(b - 1, b + 4, 27, 33, y0, y0 + n * h + 4.2, 0x8f9294, 0x77797b); B(b - 1, b + 3, 34.5, 40, y0, y0 + n * h + 3, 0xa9abac, 0x8f8d86); side(33, 34.5, b + 2, y0 + 3.4, y0 + n * h + 2, 1, 1); sign = { p: at(b + 4.06, 30), y: g + y0 + n * h / 2 + 2.2, h: n * h + 2.4 }; }
  const c = document.createElement('canvas'); c.width = 96; c.height = 640; { const x = c.getContext('2d'); x.fillStyle = '#1d6fb2'; x.fillRect(0, 0, 96, 640); x.fillStyle = '#eaf4fa'; x.font = 'bold 84px Arial'; x.textAlign = 'center'; x.translate(48, 320); x.rotate(-Math.PI / 2); x.fillText('CARPARK', 0, 30, 600); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; const bm = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.7 }), bd = new THREE.Mesh(new THREE.PlaneGeometry(2.2, sign.h), bm); bd.position.set(sign.p[0], sign.y, sign.p[1]); bd.rotation.y = Math.atan2(U[0], U[1]); nightGlow.push([bm, 0.7]);
  const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), lit = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, side: THREE.DoubleSide, emissive: 0xffe2b0, emissiveIntensity: 0 });
  nightGlow.push([lit, 0.9]); const r = new THREE.Group(); r.name = 'Redcliffe Hospital'; r.add(K.mesh(solid, 'hospital'), N.mesh(lit, 'hospital lights', false), bd); scene.add(r); return r;
}
const CARPARK = 4;      // parking levels above the ground
