// The beaches of the Redcliffe peninsula, traced from the State's aerial photographs of 2022: the edge of the sand, the waterline, sea walls, shallow water with small waves,
// towels and umbrellas, and the people. How many come depends on the hour and the weather; they swim only when it is warm.
import * as THREE from 'three';
import { grounds, hAt, kerbOf, KERB } from './world.js';
import { need, roadsOf } from './need.js';
import { Kit, inPoly, ccw } from './tipkit.js';
import { makeLook, makeBather, POSE } from './people.js';
import { HEIGHTS, OUTLINES } from './redheights.js';

const SEA = 0.25, has = S => S.lines?.some(l => (l.id || l) === 'redcliffe');
// back: the edge of the sand on the land side; water: the waterline. wall: a concrete sea wall, plank: a timber walk behind it, path: a concrete one. pine: metres between Norfolk pines; crowd: people for each 100 m; flags: where the lifeguards are (0 to 1 along the beach)
export const BEACHES = [
  { n: 'Suttons Beach', wall: 1, path: 1, pine: 17, crowd: 17, flags: 0.42,
    back: [[8931, -24560], [8887, -24561], [8854, -24552], [8820, -24533], [8794, -24507], [8765, -24465], [8735, -24426], [8694, -24335], [8676, -24287], [8668, -24254], [8646, -24176], [8624, -24094], [8610, -24055], [8580, -23977], [8560, -23916], [8546, -23862]],
    water: [[8931, -24546], [8886, -24541], [8860, -24533], [8825, -24513], [8796, -24492], [8771, -24448], [8735, -24350], [8710, -24289], [8688, -24230], [8654, -24094], [8625, -23986], [8592, -23930], [8560, -23850]] },
  { n: 'Margate Beach', wall: 1, plank: 1, pine: 10, crowd: 9, flags: 0.3,
    back: [[8546, -23862], [8535, -23810], [8505, -23709], [8480, -23652], [8451, -23586], [8434, -23539], [8417, -23478], [8392, -23410], [8370, -23346], [8349, -23283], [8333, -23219], [8321, -23156], [8306, -23095], [8294, -23034], [8285, -22970], [8274, -22897], [8253, -22805], [8244, -22756], [8235, -22727], [8226, -22648], [8217, -22575]],
    water: [[8560, -23850], [8547, -23800], [8512, -23674], [8482, -23600], [8446, -23508], [8421, -23440], [8410, -23400], [8389, -23346], [8367, -23278], [8350, -23219], [8334, -23156], [8321, -23095], [8307, -23034], [8301, -22970], [8291, -22888], [8274, -22829], [8258, -22756], [8245, -22690], [8236, -22629], [8228, -22575]] },
  { n: 'Scotts Point Beach', pine: 24, crowd: 4,
    back: [[8217, -22575], [8196, -22501], [8182, -22439], [8168, -22376], [8163, -22326], [8168, -22279], [8177, -22251], [8196, -22226]],
    water: [[8228, -22575], [8207, -22501], [8193, -22439], [8182, -22376], [8174, -22326], [8180, -22279], [8195, -22247], [8209, -22230]] },
  { n: 'Scarborough Beach', path: 1, pine: 9, crowd: 14, flags: 0.5,
    back: [[8853, -28433], [8842, -28377], [8812, -28324], [8791, -28280], [8775, -28242], [8761, -28199], [8750, -28155], [8741, -28105], [8736, -28061], [8737, -28011], [8748, -27960], [8768, -27925], [8776, -27909]],
    water: [[8893, -28398], [8862, -28372], [8834, -28339], [8812, -28292], [8797, -28249], [8781, -28205], [8769, -28142], [8762, -28089], [8759, -28042], [8762, -27999], [8772, -27960], [8786, -27923], [8790, -27913]] },
  { n: 'Queens Beach North', path: 1, pine: 15, crowd: 8,
    back: [[8866, -27532], [8838, -27509], [8827, -27454], [8820, -27386], [8819, -27318], [8826, -27254], [8837, -27205], [8846, -27170], [8857, -27139], [8871, -27111], [8882, -27095]],
    water: [[8882, -27527], [8856, -27482], [8841, -27432], [8836, -27364], [8837, -27300], [8845, -27240], [8855, -27196], [8867, -27161], [8878, -27126], [8894, -27104]] },
  { n: 'Queens Beach', pine: 0, crowd: 8,
    back: [[9080, -26874], [9037, -26830], [9009, -26792], [8962, -26733], [8928, -26692], [8909, -26636], [8894, -26592], [8889, -26567], [8878, -26540], [8846, -26450], [8827, -26361], [8821, -26265], [8827, -26176], [8841, -26161], [8850, -26124], [8856, -26050]],
    water: [[9084, -26840], [9037, -26774], [9003, -26730], [8956, -26674], [8937, -26630], [8919, -26586], [8906, -26540], [8874, -26450], [8854, -26361], [8843, -26272], [8844, -26183], [8861, -26131], [8866, -26079], [8864, -26052]] },
  { n: 'Queens Beach South', pine: 11, crowd: 7,
    back: [[8846, -26020], [8821, -25989], [8799, -25948], [8783, -25920], [8771, -25895], [8764, -25848], [8747, -25801], [8735, -25745], [8727, -25707], [8722, -25661], [8719, -25614], [8716, -25551], [8715, -25500]],
    water: [[8866, -26015], [8833, -25989], [8810, -25936], [8792, -25895], [8780, -25851], [8761, -25807], [8749, -25754], [8738, -25707], [8733, -25667], [8731, -25617], [8731, -25557], [8735, -25500]] },
  { n: 'Redcliffe Beach', wall: 1, path: 1, pine: 0, crowd: 13,
    back: [[8715, -25500], [8715, -25420], [8702, -25402], [8705, -25363], [8706, -25319], [8709, -25290], [8708, -25254]],
    water: [[8735, -25500], [8735, -25439], [8744, -25402], [8752, -25378], [8744, -25344], [8732, -25312], [8720, -25285], [8713, -25254]] },
  { n: 'Scarborough Reserve Beach', pine: 14, crowd: 7,
    back: [[8338, -29153], [8307, -29140], [8250, -29145], [8177, -29161], [8094, -29179], [8021, -29199]],
    water: [[8343, -29161], [8312, -29156], [8260, -29161], [8182, -29175], [8104, -29188], [8021, -29206]] },
  { n: 'Woody Point Beach', wall: 1, pine: 0, crowd: 6,
    back: [[7395, -21619], [7416, -21589], [7434, -21563], [7442, -21547], [7460, -21527], [7486, -21502], [7507, -21464]],
    water: [[7382, -21619], [7405, -21589], [7422, -21563], [7431, -21540], [7448, -21517], [7474, -21493], [7498, -21462]] },
  { n: 'Clontarf Beach', pine: 34, crowd: 8,
    back: [[5707, -21784], [5634, -21753], [5572, -21712], [5520, -21667], [5468, -21618], [5421, -21569], [5374, -21522], [5338, -21470], [5321, -21433]],
    water: [[5710, -21778], [5644, -21748], [5582, -21702], [5531, -21654], [5479, -21607], [5432, -21556], [5388, -21501], [5349, -21452], [5328, -21425]] }];
export const pines = [];      // Norfolk pines behind the sand, planted with the others in peninsula.js
export const traced = p => BEACHES.some(q => q.back.concat(q.water).some(b => p.some(a => Math.hypot(a[0] - b[0], a[1] - b[1]) < 45)));      // is this beach of the map one of those below?

let seed = 4177; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const ST = 4, OUT = 30, WALK = 3.4, LAWN = 6.2;      // metres: one step along the beach, how far the shallow water reaches, the walk behind the wall, and where the old ground begins again
const along = (p, st) => { const D = [0]; for (let i = 1; i < p.length; i++) D.push(D[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const L = D.at(-1), n = Math.max(2, Math.round(L / st)), o = []; for (let k = 0, i = 1; k <= n; k++) { const d = L * k / n; while (i < D.length - 1 && D[i] < d) i++; const f = (d - D[i - 1]) / (D[i] - D[i - 1] || 1); o.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f]); } return [o, L]; };
const nearest = (p, x, z) => { let b = [1e9, 0, 0]; for (let i = 1; i < p.length; i++) { const a = p[i - 1], c = p[i], dx = c[0] - a[0], dz = c[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), X = a[0] + dx * t, Z = a[1] + dz * t, d = Math.hypot(X - x, Z - z); if (d < b[0]) b = [d, X, Z]; } return b; };
const smooth = (a, n) => { for (let k = 0; k < n; k++) { const b = a.map(q => Array.isArray(q) ? q.slice() : q); for (let i = 1; i < a.length - 1; i++) a[i] = Array.isArray(a[i]) ? a[i].map((v, j) => (b[i - 1][j] + v * 2 + b[i + 1][j]) / 4) : (b[i - 1] + b[i] * 2 + b[i + 1]) / 4; } return a; };
const at = (c, d) => [c.b[0] + c.n[0] * d, c.b[1] + c.n[1] * d], yOf = (c, d) => d < 0 ? c.top : d < c.w ? SEA + (c.y - SEA) * (d < c.w * 0.6 ? 1 - 0.3 * d / (c.w * 0.6) : 0.7 * Math.pow((1 - d / c.w) / 0.4, 1.15)) : SEA - Math.min(1.5, (d - c.w) * 0.075);
const inside = (q, x, z) => x > q.box[0] - 12 && x < q.box[1] + 12 && z > q.box[2] - 12 && z < q.box[3] + 12;

// before the ground is made: the lines of each beach, the shallow water and what may not stand there
export function prepSeaside(S) {
  if (!has(S)) return; S.bare ||= []; S.coast = (x, z) => BEACHES.some(q => q.c && x > q.box[0] - 110 && x < q.box[1] && z > q.box[2] - 20 && z < q.box[3] + 20 && nearest(q.back, x, z)[0] < 110);      // by the sea grow palms, figs and cottonwoods, no jacarandas
  for (const q of BEACHES) {
    const [B, L] = along(smooth(along(q.back, ST)[0], 6), ST), A = smooth(along(q.water, ST)[0], 4), dir = smooth(B.map(b => { const [w, x, z] = nearest(A, ...b); return [(x - b[0]) / (w || 1), (z - b[1]) / (w || 1)]; }), 8);
    q.L = L; q.c = B.map((b, i) => { const n = dir[i], l = Math.hypot(n[0], n[1]) || 1, u = [n[0] / l, n[1] / l]; return { b, n: u, w: Math.max(3, nearest(A, ...b)[0]), land: Math.max(1.3, hAt(b[0] - u[0] * 5, b[1] - u[1] * 5)) }; });
    const top = smooth(q.c.map(c => Math.min(q.wall ? 3 : 2.4, c.land)), 260), wd = smooth(q.c.map(c => c.w), 3); q.c.forEach((c, i) => { c.top = top[i]; c.w = wd[i]; c.y = Math.min(top[i] - 0.1, 1.5, 0.8 + wd[i] * 0.03);      // almost flat: about one metre down over the whole width
      });
    const X = q.c.flatMap(c => [c.b[0], at(c, c.w + OUT)[0]]), Z = q.c.flatMap(c => [c.b[1], at(c, c.w + OUT)[1]]); q.box = [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)];
    S.areas.push({ k: 'water', n: '', p: ccw([...q.c.map(c => at(c, c.w - 1)), ...q.c.map(c => at(c, c.w + OUT)).reverse()]) }, { k: 'sand', n: '', p: ccw([...q.c.map(c => c.b), ...q.c.map(c => at(c, c.w + OUT)).reverse()]) });
    q.band = ccw([...q.c.map(c => at(c, q.pine ? -13 : -7)), ...q.c.map(c => at(c, c.w + 4)).reverse()]); S.bare.push(q.band);
    if (q.wall || q.path) { const strip = ccw([...q.c.map(c => at(c, -7)), ...q.c.map(c => at(c, c.w + 6)).reverse()]); for (const r of S.roads) if (/footway|path|cycleway|steps/.test(r.k) && !r.br && r.p.some(p => inside(q, ...p))) { const P = along(r.p, 6)[0]; if (P.filter(p => inPoly(strip, ...p)).length > P.length * 0.6) r.layer = -1; } }      // the walk along the sand is built here
    const RS = roadsOf(S).filter(r => r.w > 4 && r.p[0][0] > q.box[0] - 960 && r.p[0][0] < q.box[1] + 960 && r.p[0][1] > q.box[2] - 960 && r.p[0][1] < q.box[3] + 960);
    if (q.wall || q.path) for (const b of S.buildings) { if (b.lm || !inside(q, ...b.p[0])) continue; let m = -99, cc = null; for (const p of b.p) { let bd = 900, c = null; for (const k of q.c) { const d = (k.b[0] - p[0]) ** 2 + (k.b[1] - p[1]) ** 2; if (d < bd) { bd = d; c = k; } } if (!c) continue; const d = (p[0] - c.b[0]) * c.n[0] + (p[1] - c.b[1]) * c.n[1]; if (d > m) { m = d; cc = c; } } if (m < -3.9 || m > 14) continue;
      const P = b.p.map(p => [p[0] - cc.n[0] * (m + 4.1), p[1] - cc.n[1] * (m + 4.1)]); if (RS.some(r => P.some(p => Math.abs(r.p[0][0] - p[0]) < 900 && Math.abs(r.p[0][1] - p[1]) < 900 && nearest(r.p, ...p)[0] < r.w / 2 + 0.5))) b.lm = 1; else { b.p = P; b.base = undefined; } }      // a kiosk of the map that would stand on the wall moves back behind the walk
    if (q.pine) for (let s = q.pine / 2; s < L; s += q.pine * (0.8 + 0.4 * rnd())) { const c = q.c[Math.min(q.c.length - 1, Math.round(s / ST))], d = -(q.wall || q.path ? 5.2 : 4) - rnd() * (q.pine > 12 ? 4 : 1.6), p = at(c, d); if (!RS.some(r => Math.abs(r.p[0][0] - p[0]) < 900 && Math.abs(r.p[0][1] - p[1]) < 900 && nearest(r.p, ...p)[0] < r.w / 2 + 1.2 && need(S, 'roads', r))) pines.push([p[0], c.top, p[1], rnd() * 6.28, 0.7 + rnd() * 0.45]); }
  }
}
// when the water has been cut in: the old ground goes below the sand
export function groundSeaside(S) {
  if (!has(S)) return;
  for (const g of grounds()) { const m = g.meta; for (const q of BEACHES) { if (!q.c || q.box[1] < m.xmin || q.box[0] > m.xmax || q.box[3] < m.zmin || q.box[2] > m.zmax) continue;
    for (let j = Math.max(0, Math.floor((q.box[2] - 26 - m.zmin) / m.cell)); j < Math.min(m.nz, (q.box[3] + 26 - m.zmin) / m.cell); j++) for (let i = Math.max(0, Math.floor((q.box[0] - 26 - m.xmin) / m.cell)); i < Math.min(m.nx, (q.box[1] + 26 - m.xmin) / m.cell); i++) {
      const x = m.xmin + i * m.cell, z = m.zmin + j * m.cell; let bd = 1e9, c = null; for (const k of q.c) { const d = (k.b[0] - x) ** 2 + (k.b[1] - z) ** 2; if (d < bd) { bd = d; c = k; } } const d = (x - c.b[0]) * c.n[0] + (z - c.b[1]) * c.n[1], e = Math.abs((x - c.b[0]) * -c.n[1] + (z - c.b[1]) * c.n[0]); if (d < -22 || d > c.w + OUT || e > 6 + Math.max(0, d) * 0.5) continue;
      const k = j * m.nx + i, y = d < -m.cell + 0.4 ? c.top - 0.12 + Math.max(0, -d - 7) * 0.22 : yOf(c, Math.max(0, d)) - 0.45; g.H[k] = Math.min(g.H[k], y); if (g.H0 && g.H0 !== g.H) g.H0[k] = Math.min(g.H0[k], y); } } }
  for (const p of pines) p[1] = hAt(p[0], p[2]);
}

function sandTexture() {      // 6 m of trodden sand
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); g.fillStyle = '#e9e9e9'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 60000; i++) { const v = 190 + rnd() * 65 | 0; g.fillStyle = `rgba(${v},${v - 3},${v - 8},.45)`; g.fillRect(rnd() * N, rnd() * N, 1, 1 + rnd()); }
  for (let i = 0; i < 260; i++) { const x = rnd() * N, y = rnd() * N, a = rnd() * 6.28, r = 3 + rnd() * 5; for (const o of [0, 1]) { g.fillStyle = o ? 'rgba(255,255,255,.16)' : 'rgba(140,128,110,.16)'; for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { g.beginPath(); g.ellipse(x + ox + o * 3, y + oy + o * 3, r, r * 0.5, a, 0, 7); g.fill(); } } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const uT = { value: 0 };
function shallowMaterial() {      // clear shallow water over the sand: turning from wet sand to green, with a line of foam that runs up and back, and a second one behind it
  const m = new THREE.MeshStandardMaterial({ roughness: 0.16, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 0.9 });
  m.onBeforeCompile = s => { s.uniforms.uT = uT; s.vertexShader = 'attribute vec2 aP; varying vec2 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = aP;');
    s.fragmentShader = `varying vec2 vP; uniform float uT; float h1(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.5); } float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1.0, 0.0)), f.x), mix(h1(i + vec2(0.0, 1.0)), h1(i + 1.0), f.x), f.y); }\n` + s.fragmentShader.replace('#include <color_fragment>', `
      { float s = vP.x, d = vP.y, w = ns(vec2(s * 0.07, uT * 0.11)) * 2.2 + 0.9 * sin(uT * 0.55 + ns(vec2(s * 0.03, 3.0)) * 9.0), e = d - w + 0.4, br = ns(vec2(s * 0.9, d * 1.6 + uT * 0.3));
        float wetS = 1.0 - smoothstep(0.0, 0.3, e); float edge = smoothstep(0.0, 0.25, e) * (1.0 - smoothstep(0.1, 1.7, e)) * (0.35 + 0.75 * br), q = fract(uT * 0.045 + ns(vec2(s * 0.02, 9.0)) * 0.8), far = 13.0 - 12.0 * q, two = (1.0 - smoothstep(0.0, 0.9, abs(d - far - 1.4 * ns(vec2(s * 0.12, 4.0))))) * smoothstep(0.0, 0.25, q) * (0.15 + 0.6 * br) * smoothstep(0.3, 0.55, ns(vec2(s * 0.035, 20.0)));
        vec3 a = vec3(0.50, 0.38, 0.21), b = vec3(0.20, 0.27, 0.17), c = vec3(0.045, 0.15, 0.14); float rip = ns(vec2(s * 0.45, d * 1.4 + uT * 0.25)) * 0.16;
        vec3 col = mix(a, b, smoothstep(0.5, 9.0, d)); col = mix(col, c, smoothstep(7.0, 26.0, d)); col *= 0.88 + rip; float foam = clamp(edge + two, 0.0, 0.9);
        diffuseColor.rgb = mix(mix(col, vec3(0.86, 0.89, 0.88), foam), vec3(0.36, 0.24, 0.115), wetS); diffuseColor.a = mix(max(foam, 0.93 * (1.0 - smoothstep(6.0, ${(OUT + 14).toFixed(1)}, d))), smoothstep(-2.2, -0.3, d), wetS); }`); };
  return m;
}
const HUES = [0xd8402c, 0x2f7fb0, 0xe8b02a, 0xf4f2ec, 0x2f9c6c, 0xe0702a, 0x7a4f9a, 0x46b0b8];
const strollers = []; let root = null, LOOKS = null;

export function buildSeaside(scene, S, APP) {
  if (!has(S)) return; root = new THREE.Group(); root.name = 'seaside'; scene.add(root);
  LOOKS = { bath: Array.from({ length: 160 }, () => makeBather(rnd)), walk: Array.from({ length: 160 }, () => { let L; do L = makeLook(rnd, 'park'); while (/hivis|suit|office/.test(L.name)); return L; }) };
  const sand = new THREE.MeshStandardMaterial({ vertexColors: true, map: sandTexture(), roughness: 0.95 }), solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), towel = new THREE.MeshStandardMaterial({ roughness: 0.95 }), wet = shallowMaterial();
  sand.onBeforeCompile = s => {      // larger patches of lighter and darker sand, wheel tracks of the beach rake, and a wet, shining strip at the edge of the water
    s.vertexShader = 'attribute vec2 aB; varying vec2 vB; varying vec2 vG;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = aB; vG = position.xz;');
    s.fragmentShader = 'varying vec2 vB; varying vec2 vG; float h2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.5); } float nz(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + 1.0), f.x), f.y); }\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float wetE = vB.y + (nz(vec2(vB.x * 0.06, 2.0)) - 0.5) * 3.5, wetK = smoothstep(-5.5, -2.5, wetE); { float n = nz(vG * 0.13) * 0.5 + nz(vG * 0.45) * 0.3 + nz(vG * 1.7) * 0.2, tr = smoothstep(0.35, 0.5, abs(fract(vB.y * 0.42) - 0.5)) * smoothstep(0.45, 0.6, nz(vec2(vB.x * 0.015, 7.0))) * smoothstep(-6.0, -9.0, vB.y); diffuseColor.rgb *= (0.86 + n * 0.26) * (1.0 - 0.05 * tr);
        float line = smoothstep(0.55, 0.0, abs(wetE + 6.5)) * smoothstep(0.35, 0.7, nz(vG * 2.3)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.12, 0.07), line * 0.5); diffuseColor.rgb *= mix(vec3(1.0), vec3(0.60, 0.53, 0.45), wetK); }`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.22, wetK * 0.9);'); };
  const umb = (() => { const K = new Kit(); K.tube([[0, -0.3, 0], [0, 2.2, 0]], 0.03, 4, 0xe8e6de); for (let k = 0; k < 8; k++) { const a = k * 0.7854, e = a + 0.7854; K.tri([Math.cos(a) * 1.3, 1.9, Math.sin(a) * 1.3], [0, 2.4, 0], [Math.cos(e) * 1.3, 1.9, Math.sin(e) * 1.3], k % 2 ? 0xffffff : 0x9a9a9a); } return K.mesh(solid, '').geometry; })(), tow = new THREE.BoxGeometry(0.85, 0.03, 1.8);
  for (const q of BEACHES) {
    const G = new THREE.Group(); G.name = 'beach ' + q.n; root.add(G); q.G = G; const C = q.c, n = C.length, walk = q.wall || q.path, hue = new THREE.Color(), F = [0, 0.12, 0.3, 0.5, 0.66, 0.74, 0.84, 0.93, 1], E = [3, 9, 22], cols = F.length + E.length, P = [], U = [], K = [], I = [], AB = [];
    const dry = new THREE.Color(0xe6d3a6), mid = new THREE.Color(0xdcc594), damp = new THREE.Color(0xa98a5c), weed = new THREE.Color(0x7d6a48);
    C.forEach((c, i) => { for (let k = 0; k < cols; k++) { const d = k < F.length ? F[k] * c.w : c.w + E[k - F.length], p = at(c, d), f = d / c.w, y = yOf(c, d); P.push(p[0], y, p[1]); U.push(i * ST / 6, d / 6); AB.push(i * ST, d - c.w); const j = Math.sin(i * 1.7 + k * 2.3) * 0.5 + Math.sin(i * 0.31) * 0.5; hue.copy(dry).lerp(mid, Math.min(1, f * 1.2)).multiplyScalar(0.97 + 0.04 * j); if (f > 1) hue.lerp(damp, 0.6); void weed; K.push(hue.r, hue.g, hue.b); if (i && k) { const a = (i - 1) * cols + k - 1, b = a + 1, e = a + cols, g = e + 1; I.push(a, b, e, b, g, e); } } });
    const mk = (P, I, mt, nm, more) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); for (const k in more) g.setAttribute(k, new THREE.Float32BufferAttribute(more[k], k === 'color' ? 3 : 2)); g.setIndex(I); g.computeVertexNormals(); if (g.attributes.normal.getY(P.length / 6 | 0) < 0) { for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g.setIndex(I); g.computeVertexNormals(); } const m = new THREE.Mesh(g, mt); m.name = nm; m.receiveShadow = true; G.add(m); return m; };
    mk(P, I, sand, 'beach sand', { uv: U, color: K, aB: AB });
    { const D = [-2.6, -1, 0, 2, 5, 10, 18, OUT + 14], P = [], A = [], I = []; C.forEach((c, i) => D.forEach((d, k) => { const p = at(c, c.w + d); P.push(p[0], d < 0 ? yOf(c, c.w + d) + 0.05 : SEA + 0.05, p[1]); A.push(i * ST, d); if (i && k) { const a = (i - 1) * D.length + k - 1, b = a + 1, e = a + D.length, g = e + 1; I.push(a, b, e, b, g, e); } })); mk(P, I, wet, 'shallow water', { aP: A }).renderOrder = 2; }
    // the edge on the land side: a low concrete wall with a walk behind it, or grass that runs down to the sand
    const B = new Kit(), GRASS = 0x5f7a41; for (let i = 1; i < n; i++) {
      const a = C[i - 1], b = C[i], Q = (c, d, y) => { const p = at(c, d); return [p[0], y, p[1]]; }, ya = a.top + 0.16, yb = b.top + 0.16, lip = 0.28, far = (c, d) => Q(c, d, Math.max(hAt(...at(c, d)) + 0.06, c.top - 0.8));
      if (q.wall) { B.quad(Q(a, 0.12, -0.6), Q(a, 0.12, ya + lip), Q(b, 0.12, yb + lip), Q(b, 0.12, -0.6), i % 3 ? 0xb3ada0 : 0xa69f91); B.quad(Q(a, 0.12, ya + lip), Q(a, -0.35, ya + lip), Q(b, -0.35, yb + lip), Q(b, 0.12, yb + lip), 0xcac5b8); B.quad(Q(a, -0.35, ya + lip), Q(a, -0.35, ya - 0.1), Q(b, -0.35, yb - 0.1), Q(b, -0.35, yb + lip), 0xb3ada0); }
      if (walk) { const col = q.plank ? (i % 2 ? 0x85796a : 0x7b7062) : i % 2 ? 0xc3beb2 : 0xbbb6aa, o = q.wall ? -0.35 : -1.2; B.quad(Q(a, o, ya), Q(a, o - WALK, ya), Q(b, o - WALK, yb), Q(b, o, yb), col); if (!q.wall) B.quad(Q(a, 0.6, a.y + 0.02), Q(a, o, ya - 0.02), Q(b, o, yb - 0.02), Q(b, 0.6, b.y + 0.02), GRASS); B.quad(Q(a, o - WALK, ya - 0.01), far(a, -LAWN - 1), far(b, -LAWN - 1), Q(b, o - WALK, yb - 0.01), GRASS); }
      else { const o = q.wall ? -0.35 : -2; if (!q.wall) B.quad(Q(a, 1.2, yOf(a, 1.2) + 0.02), Q(a, o, a.top + 0.1), Q(b, o, b.top + 0.1), Q(b, 1.2, yOf(b, 1.2) + 0.02), GRASS); B.quad(Q(a, o, a.top + 0.1), far(a, -LAWN - 1), far(b, -LAWN - 1), Q(b, o, b.top + 0.1), GRASS); } }
    for (let s = 34, k = 0; s < q.L - 10; s += 62, k++) { const c = C[Math.round(s / ST)]; if (!c) break; const yaw = Math.atan2(c.n[0], c.n[1]), put = (d, e, y, w, h, l, col) => { const p = at(c, d); B.box(p[0] + c.n[1] * e, y, p[1] - c.n[0] * e, w, h, l, yaw, col); };
      if (q.wall && k % 2 === 0) { const N2 = Math.ceil((c.top + 0.2 - c.y) / 0.18); for (let i = 0; i < N2; i++) put(0.3 + i * 0.34, 0, c.y - 0.5, 2.6, 0.5 + (N2 - i) * 0.18, 0.36, i % 2 ? 0xbdb8ac : 0xaca698); }      // steps down to the sand
      if (walk) { const o = q.wall ? 0 : -0.8; put(-4.3 + o, 5, c.top + 0.5, 1.9, 0.08, 0.5, 0x7a5f44); put(-4.6 + o, 5, c.top + 0.85, 1.9, 0.42, 0.07, 0x7a5f44); for (const e of [4.3, 5.7]) put(-4.3 + o, e, c.top, 0.08, 0.5, 0.4, 0x5a5f63); if (k % 3 === 1) { put(-4.4 + o, -6, c.top, 0.62, 1.05, 0.62, 0x3f6a4a); put(-4.4 + o, -7, c.top, 0.62, 1.05, 0.62, 0xc9a52a); } if (k % 4 === 2) { put(-4.2 + o, -14, c.top, 0.16, 2.3, 0.16, 0x6f777d); put(-3.9 + o, -14, c.top + 2.2, 0.1, 0.08, 0.6, 0x6f777d); } } }      // a bench, bins, a shower
    if (q.flags) { const B = new Kit(), c = C[Math.round(q.flags * q.L / ST)], to = (d, e) => { const p = at(c, d); return [p[0] + c.n[1] * e, p[1] - c.n[0] * e]; }, y = yOf(c, c.w * 0.9), yt = yOf(c, c.w * 0.5), yaw = Math.atan2(c.n[0], c.n[1]);      // the red and yellow flags, the lifeguards' tent, board and buggy
      for (const e of [-24, 24]) { const p = to(c.w * 0.9, e); B.tube([[p[0], y - 0.4, p[1]], [p[0], y + 2.9, p[1]]], 0.035, 5, 0xf0f0ec); B.box(p[0] + 0.5, y + 2.35, p[1], 1, 0.45, 0.03, 0, 0xd8261c); B.box(p[0] + 0.5, y + 1.9, p[1], 1, 0.45, 0.03, 0, 0xf5c518); }
      for (const [a, b] of [[-1.4, -1.4], [1.4, -1.4], [1.4, 1.4], [-1.4, 1.4]]) { const p = to(c.w * 0.5 + a, 4 + b); B.tube([[p[0], yt - 0.3, p[1]], [p[0], yt + 2.2, p[1]]], 0.04, 4, 0xe8e8e4); } const t = to(c.w * 0.5, 4); B.cone(t[0], yt + 2.2, t[1], 2.25, 0.1, 0.8, 4, 0xf5c518); const b = to(c.w * 0.5 + 2.2, 6.5); B.box(b[0], yt, b[1], 0.62, 0.14, 3.1, yaw + 1.5708, 0xf5d038);
      const g = to(c.w * 0.45, 9.5); B.box(g[0], yt + 0.35, g[1], 1.4, 0.5, 2.5, yaw, 0xd8261c); B.box(g[0], yt + 1.65, g[1], 1.4, 0.07, 1.7, yaw, 0xf4f2ec); for (const [a, e] of [[-0.85, -0.7], [0.85, -0.7], [0.85, 0.7], [-0.85, 0.7]]) { const p = to(c.w * 0.45 + a, 9.5 + e); B.box(p[0], yt, p[1], 0.22, 0.55, 0.55, yaw, 0x26282a); B.tube([[p[0], yt + 0.8, p[1]], [p[0], yt + 1.65, p[1]]], 0.03, 4, 0x33383c); }  q.guard = B.mesh(solid, 'lifeguards', true); G.add(q.guard); }
    if (B.p.length) G.add(B.mesh(solid, 'beach solid', true));
    // people. u: the smaller, the sooner this one comes; a place on the sand is shared by one to four
    const N = Math.round(q.L / 100 * q.crowd), tw = [], um = [], L = q.people = [], col = s => C[Math.min(n - 1, Math.max(0, Math.round(s / ST)))], fc = (q.flags || 0) * q.L, pickS = () => q.flags && rnd() < 0.45 ? Math.max(4, Math.min(q.L - 4, fc + (rnd() + rnd() - 1) * 130)) : 4 + rnd() * (q.L - 8);
    for (let i = 0; i < N;) { const c = col(pickS()), f = 0.22 + rnd() * 0.42, u = rnd(), g = 1 + (rnd() * 3.4 | 0), [x, z] = at(c, f * c.w), sea = Math.atan2(c.n[0], c.n[1]); if (rnd() < 0.45) um.push([u, x, yOf(c, f * c.w), z, rnd() * 6, HUES[rnd() * 8 | 0]]);
      for (let k = 0; k < g; k++, i++) { const e = (k - (g - 1) / 2) * 1.35, fx = x + c.n[1] * e + c.n[0] * 0.8, fz = z - c.n[0] * e + c.n[1] * 0.8, y = yOf(c, f * c.w + 0.8), yaw = sea + (rnd() - 0.5) * 0.5; tw.push([u, fx, y + 0.03, fz, yaw, HUES[rnd() * 8 | 0]]); L.push({ k: rnd() < 0.38 ? 'lie' : 'sit', u, x: fx, y: y + 0.05, z: fz, a: yaw, L: rnd() < 0.8 ? 'bath' : 'walk', i: rnd() * 160 | 0, s: rnd() < 0.18 ? 0.72 : 1 }); } }
    for (let i = 0; i < N * 0.28; i++) L.push({ k: 'wade', u: rnd(), c: col(pickS()), d: 1 + rnd() * 9, e: (rnd() - 0.5) * 3, a: rnd() * 6.28, t: rnd() * 9, i: rnd() * 160 | 0, s: rnd() < 0.3 ? 0.72 : 1 });
    for (let i = 0; i < N * 0.3; i++) L.push({ k: 'swim', u: rnd(), s0: pickS(), d: 11 + rnd() * 17, r: 8 + rnd() * 22, t: rnd() * 60, v: 0.55 + rnd() * 0.5, i: rnd() * 160 | 0, tread: rnd() < 0.35 });
    for (let i = 0; i < Math.max(4, q.L / 28); i++) { const o = { k: 'walk', u: rnd(), s0: rnd() * q.L, v: (1 + rnd() * 0.45) * (rnd() < 0.5 ? 1 : -1), f: 0.72 + rnd() * 0.2, sand: !walk || rnd() < 0.4, o: rnd() * 2.2, i: rnd() * 160 | 0, L: 'walk' }; if (o.sand && rnd() < 0.5) o.L = 'bath'; L.push(o); if (rnd() < 0.4) L.push({ ...o, s0: o.s0 + 0.15, f: o.f + 0.06, o: (o.o + 0.9) % 2.9, i: rnd() * 160 | 0 }); }
    const inst = (A, geo, mt, nm) => { A.sort((a, b) => a[0] - b[0]); const m = new THREE.InstancedMesh(geo, mt, A.length), e = new THREE.Euler(), Q = new THREE.Quaternion(), X = new THREE.Matrix4(), V = new THREE.Vector3(), O = new THREE.Vector3(1, 1, 1), c = new THREE.Color(); A.forEach((a, i) => { m.setMatrixAt(i, X.compose(V.set(a[1], a[2], a[3]), Q.setFromEuler(e.set(0, a[4], 0)), O)); m.setColorAt(i, c.setHex(a[5])); }); m.name = nm; m.castShadow = nm === 'umbrellas'; m.receiveShadow = true; m.computeBoundingSphere(); G.add(m); return [m, A.map(a => a[0])]; };
    q.things = [inst(um, umb, solid, 'umbrellas'), inst(tw, tow, towel, 'towels')];
  }
  // people on the footpaths of the streets by the sea
  const names = /^(Redcliffe Parade|Marine Parade|Margate Parade|Landsborough Avenue|Flinders Parade|Prince Edward Parade|Griffith Road|Sydney Street|Oxley Avenue|Woodcliffe Crescent|Gayundah Esplanade|Hornibrook Esplanade|Elizabeth Avenue)/;
  for (const r of roadsOf(S)) { const st = !r.br && names.test(r.n || '') && kerbOf(r, S), q = r.p[0]; if (!st || q[0] < 5000 || q[1] > -20800) continue; const [p, L] = along(r.p, 5), w = /Redcliffe Parade/.test(r.n) ? 5 : 1.6; if (L < 30) continue; need(S, 'roads', r); for (let i = 0; i < L / 100 * w * 2; i++) strollers.push({ p, L, s: rnd() * L, v: (1 + rnd() * 0.5) * (rnd() < 0.5 ? 1 : -1), o: (rnd() < 0.5 ? 1 : -1) * (r.w / 2 + KERB[st].walk + (rnd() - 0.5)), u: rnd(), i: rnd() * 160 | 0 }); }
  balconies(S); APP.seaside = { root, BEACHES, strollers, lev, uT };
}

// the sides of the blocks of flats that look at the sea have a balcony on every floor: a slab, a glass rail, and a wall between two homes
function balconies(S) {
  const by = new Map(), glass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0.1, side: THREE.DoubleSide }), solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  for (const b of S.buildings) { if (b.h < 11 || b.lm || b.p[0][0] < 7300 || b.p[0][1] > -21000 || b.p[0][1] < -29300 || !/^(apartments|hotel|residential)$/.test(b.c) || b.s !== 'o' && !HEIGHTS.some(q => Math.abs(q[0] - b.p[0][0]) < 120 && inPoly(b.p, q[0], q[1]))) continue;
    const p = ccw(b.p), g = p.reduce((a, q) => a + hAt(...q), 0) / p.length, fl = Math.round(b.h / 3.05), fh = b.h / fl, key = Math.floor(p[0][0] / 800) + ',' + Math.floor(p[0][1] / 800); let K = by.get(key); if (!K) by.set(key, K = [new Kit(), new Kit()]);
    for (let i = 0; i < p.length; i++) { const a = p[i], e = p[(i + 1) % p.length], L = Math.hypot(e[0] - a[0], e[1] - a[1]); if (L < 4.5) continue; const t = [(e[0] - a[0]) / L, (e[1] - a[1]) / L], nn = [t[1], -t[0]], m = [(a[0] + e[0]) / 2, (a[1] + e[1]) / 2]; if (inPoly(p, m[0] + nn[0] * 0.5, m[1] + nn[1] * 0.5)) { nn[0] = -nn[0]; nn[1] = -nn[1]; } if (nn[0] < 0.35 && nn[1] < 0.8) continue;
      const yaw = Math.atan2(nn[0], nn[1]), w = L - 0.8, v = Math.abs(Math.round(p[0][0] * 3 + p[0][1])) % 12, hue = [0xe9e5da, 0xd9d3c4, 0xcfd2d1, 0xe3d3b6, 0xbdb7ac, 0xe6dccb][v % 6], rail = [0x8fb0b4, 0x7f9196, 0xa9c3c4, 0x6f8790][v % 4], solidRail = v % 3 === 1;
      const gap = w > 14 ? 1.6 : 0, parts = gap ? Math.max(2, Math.round(w / (v % 2 ? 9 : 13))) : 1, bw = w / parts;      // a long front is cut into bays with the wall showing between them
      for (let j = 0; j < parts; j++) { const o = -w / 2 + bw * (j + 0.5), X = m[0] + t[0] * o, Z = m[1] + t[1] * o; for (let f = 1; f < fl; f++) { const y = g + f * fh; K[0].box(X + nn[0] * 0.8, y - 0.12, Z + nn[1] * 0.8, bw - gap, 0.2, 1.6, yaw, hue); K[solidRail ? 0 : 1].box(X + nn[0] * 1.55, y + 0.08, Z + nn[1] * 1.55, bw - gap, solidRail ? 0.8 : 0.95, solidRail ? 0.1 : 0.05, yaw, solidRail ? hue : rail); } }
      for (let j = 0; j < parts; j++) for (const s of [0, 1]) { const d = -w / 2 + bw * (j + s) + (s ? -gap / 2 : gap / 2); K[0].box(m[0] + t[0] * d + nn[0] * 0.75, g + fh, m[1] + t[1] * d + nn[1] * 0.75, 0.16, b.h - fh + 0.15, 1.5, yaw, hue); } K[0].box(m[0] + nn[0] * 0.8, g + b.h - 0.05, m[1] + nn[1] * 0.8, w + 0.2, 0.22, 1.7, yaw, hue); } }
  for (const n of [0, 1]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(9), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); const m = new THREE.Mesh(g, n ? glass : solid); m.name = n ? 'balcony glass' : 'balconies'; m.visible = false; root.parent.add(m); }      // an empty one of each, so that the suburb packs find the two materials
  for (const [k, [a, b]] of by) for (const m of [a.p.length && a.mesh(solid, 'balconies', true), b.p.length && b.mesh(glass, 'balcony glass', false)]) if (m) { m.userData.sq = k; root.parent.add(m); } void OUTLINES;
}

const lev = { sit: 0.3, swim: 0, walk: 0.3, t: 0 }, cl = v => Math.max(0, Math.min(1, v)), M = new THREE.Matrix4(), T = new THREE.Matrix4(), R = new THREE.Matrix4(), V = new THREE.Vector3(), FR = new THREE.Frustum();
const seen = (x, y, z) => { for (let i = 0; i < 4; i++) if (FR.planes[i].distanceToPoint(V.set(x, y, z)) < -3) return false; return true; };
// every frame: who is on the beach and what they do
export function updateSeaside(APP, camera, dt) {
  if (!root) return; const cam = camera.position; uT.value = (uT.value + Math.min(dt, 0.1)) % 3600; const t = uT.value;
  if ((lev.t -= dt) < 0) { lev.t = 1; const h = APP.env.minutes / 60 % 24, N = APP.weather?.now?.() || {}, T0 = N.temp ?? 24, s = N.s || {}, dry = cl(1 - (s.rain || 0) * 2.2) * cl(1 - (s.storm || 0) * 3), bell = (a, b, c, d) => cl((h - a) / (b - a)) * cl((d - h) / (d - c));
    lev.sit = bell(6.5, 10, 15, 18.2) * dry * (0.06 + 0.94 * cl((T0 - 18) / 9)); lev.swim = bell(6, 9.5, 16, 18) * dry * cl((T0 - 22) / 6); lev.walk = Math.max(0.05, bell(4.7, 6.2, 18.5, 22)) * (0.2 + 0.8 * dry) * (0.45 + 0.55 * cl((T0 - 12) / 10)); lev.temp = T0; }
  const folk = APP.life?.people?.folk, high = cam.y > 700; if (folk && !high) FR.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  for (const q of BEACHES) { if (!q.G) continue; const d = Math.hypot(Math.max(q.box[0] - cam.x, 0, cam.x - q.box[1]), Math.max(q.box[2] - cam.z, 0, cam.z - q.box[3]), Math.max(0, cam.y) * 0.6); q.G.visible = d < 7000; if (q.guard) q.guard.visible = lev.swim > 0.04 && d < 2500; for (const [m, u] of q.things) { let k = 0; while (k < u.length && u[k] < lev.sit) k++; m.count = k; m.visible = k > 0 && d < 1500; }
    if (!folk || high || d > 620) continue;
    for (const p of q.people) { if (p.u > (p.k === 'walk' ? lev.walk : p.k === 'wade' || p.k === 'swim' ? lev.swim : lev.sit)) continue; const L = LOOKS[p.L || 'bath'][p.i];
      if (p.k === 'sit' || p.k === 'lie') { if (Math.abs(p.x - cam.x) > 520 || Math.abs(p.z - cam.z) > 520 || !seen(p.x, p.y, p.z)) continue; if (p.k === 'sit') { folk.add(L, p.x, p.y, p.z, p.a, POSE.ground, 0, 0.5 * Math.sin(p.i), 0, p.s); continue; }
        const h = L.h * p.s, front = p.i % 3 === 0; M.makeRotationY(p.a + (front ? Math.PI : 0)).setPosition(p.x + Math.sin(p.a) * 0.85 * h, p.y + 0.13, p.z + Math.cos(p.a) * 0.85 * h).multiply(R.makeRotationX(front ? Math.PI / 2 : -Math.PI / 2)).multiply(T.makeScale(h, h, h)); folk.addM(L, M, POSE.lie); }      // head towards the land, on the back or on the front
      else if (p.k === 'wade') { const e = p.e + Math.sin(t * 0.09 + p.t * 2) * 2, d = p.c.w + p.d + Math.sin(t * 0.13 + p.t) * 1.6, w = at(p.c, d), x = w[0] + p.c.n[1] * e, z = w[1] - p.c.n[0] * e, y = Math.max(SEA - 0.98 * p.s, yOf(p.c, d)) + Math.sin(t * 1.1 + p.t) * 0.04; if (seen(x, y, z)) folk.add(L, x, y, z, p.a + Math.sin(t * 0.1 + p.t) * 1.4, Math.abs(Math.cos(t * 0.13 + p.t)) > 0.75 ? POSE.walk : POSE.stand, (t * 2 + p.t) % 6.28319, 0, 0, p.s); }
      else if (p.k === 'swim') { const g = t * p.v / p.r + p.t, s = Math.max(2, Math.min(q.L - 2, p.s0 + Math.sin(g) * p.r)), f0 = s / ST, i = Math.min(q.c.length - 2, Math.floor(f0)), f = f0 - i, out = p.d + Math.cos(g * 0.5) * 2, A = at(q.c[i], q.c[i].w + out), E = at(q.c[i + 1], q.c[i + 1].w + out), x = A[0] + (E[0] - A[0]) * f, z = A[1] + (E[1] - A[1]) * f; if (!seen(x, SEA, z)) continue; const dir = Math.cos(g) > 0 ? 1 : -1, yaw = Math.atan2((E[0] - A[0]) * dir, (E[1] - A[1]) * dir), h = L.h, bob = Math.sin(t * 1.3 + p.t) * 0.05;
        if (p.tread || Math.abs(Math.cos(g)) < 0.3) folk.add(L, x, SEA - 1.36 * h + bob, z, yaw + Math.sin(g) * 2, POSE.stand, 0); else { M.makeRotationY(yaw).setPosition(x - Math.sin(yaw) * 0.9, SEA - 0.02 + bob, z - Math.cos(yaw) * 0.9).multiply(R.makeRotationX(Math.PI / 2 - 0.1)).multiply(T.makeScale(h, h, h)); folk.addM(L, M, POSE.swim, (t * 3.4 + p.t) % 6.28319); } }
      else { const s = ((p.s0 + t * p.v) % q.L + q.L) % q.L, i = Math.min(q.c.length - 2, Math.floor(s / ST)), f = s / ST - i, a = q.c[i], e = q.c[i + 1], side = -(q.wall ? 0.7 : 1.5) - p.o, wa = p.sand ? p.f * a.w : side, wb = p.sand ? p.f * e.w : side, A = at(a, wa), E = at(e, wb), x = A[0] + (E[0] - A[0]) * f, z = A[1] + (E[1] - A[1]) * f; if (Math.abs(x - cam.x) > 560 || Math.abs(z - cam.z) > 560 || !seen(x, a.top, z)) continue;
        const y = p.sand ? yOf(a, wa) * (1 - f) + yOf(e, wb) * f : a.top * (1 - f) + e.top * f + 0.17, v = Math.sign(p.v); folk.add(L, x, y, z, Math.atan2((E[0] - A[0]) * v, (E[1] - A[1]) * v), POSE.walk, ((t * Math.abs(p.v) + p.s0) * 4.8 / L.h) % 6.28319); } } }
  if (folk && !high) for (const p of strollers) { if (p.u > lev.walk) continue; const g = ((p.s + t * p.v) % (2 * p.L) + 2 * p.L) % (2 * p.L), back = g > p.L, f0 = (back ? 2 * p.L - g : g) / p.L * (p.p.length - 1), i = Math.min(p.p.length - 2, Math.floor(f0)), f = f0 - i, a = p.p[i], e = p.p[i + 1]; if (Math.abs(a[0] - cam.x) > 560 || Math.abs(a[1] - cam.z) > 560) continue;
    const l = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1, tx = (e[0] - a[0]) / l, tz = (e[1] - a[1]) / l, x = a[0] + tx * l * f + tz * p.o, z = a[1] + tz * l * f - tx * p.o, y = hAt(x, z) + 0.28; if (!seen(x, y, z)) continue; const v = Math.sign(p.v) * (back ? -1 : 1), L = LOOKS.walk[p.i]; folk.add(L, x, y, z, Math.atan2(tx * v, tz * v), POSE.walk, ((t * Math.abs(p.v) + p.s) * 4.8 / L.h) % 6.28319); }
}
