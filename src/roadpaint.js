// Road surfaces and everything painted on them. Lanes, turn arrows and bus lanes come from data/streets.json (OpenStreetMap), made by tools/make_streets.py.
import * as THREE from 'three';
import { hAt, deckAt, rng, resample, kerbOf, inMap } from './world.js';
import { pick, settle } from './device.js';
import { planLines } from './roadlines.js';

const FOOT = new Set(['footway', 'cycleway', 'path', 'steps', 'pedestrian', 'track', 'corridor', 'bridleway']);
const LEVEL = { motorway: 9, trunk: 8, primary: 7, secondary: 6, tertiary: 5, busway: 5, residential: 3, unclassified: 3, living_street: 2 };
const lv = k => LEVEL[k] ?? LEVEL[k.replace('_link', '')] ?? 0, key = q => Math.round(q[0] * 2) + ',' + Math.round(q[1] * 2);

// Give every road its lanes: r.ln = [forward, backward, shared turning lane], and where its paint has to stop for a junction: r.jn = [[distance along, half gap], ...]
export function prepareStreets(S, D) {
  S.streets = D; const nodes = new Map(); S.roadNodes = nodes;
  S.roads.forEach((r, ri) => {
    if (FOOT.has(r.k)) return; const t = D.lanes?.[ri], n = Math.max(1, Math.round((r.w - 0.6) / 3.3));
    if (t) r.ln = t; else if (r.k === 'residential' || r.k === 'service' || r.k === 'living_street' || r.k === 'unclassified') r.ln = [0, 0, 0]; else r.ln = r.ow || r.k === 'busway' ? [r.k === 'busway' && !r.ow ? 1 : r.ow ? Math.max(1, n) : 1, r.k === 'busway' && !r.ow ? 1 : 0, 0] : [Math.max(1, n >> 1), Math.max(1, n >> 1), 0];
    if (r.k === 'residential' && r.ln[0] + r.ln[1] < 3) r.ln = [0, 0, 0];
    if (r.k === 'service') r.ln = [0, 0, 0]; if (r.one && r.ln[0] + r.ln[1]) r.ln = [1, 1, 0];      // measured streets: one wide lane each way
    if (r.layer < 0) return; let s = 0;
    r.p.forEach((q, i) => { if (i) s += Math.hypot(q[0] - r.p[i - 1][0], q[1] - r.p[i - 1][1]); const k = key(q), a = r.p[Math.max(0, i - 1)], b = r.p[Math.min(r.p.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let l = nodes.get(k); if (!l) nodes.set(k, l = []); l.push({ ri, i, s, end: i === 0 || i === r.p.length - 1, tx: (b[0] - a[0]) / L, tz: (b[1] - a[1]) / L, x: q[0], z: q[1] }); });
  });
  // traffic lights the council lists that the street map has not got
  for (const [x, z] of D.signals || []) {
    if (!inMap(x, z, 10)) continue; let best = null;
    for (const l of nodes.values()) { const d = Math.hypot(l[0].x - x, l[0].z - z); if (d > 45) continue; const br = l.reduce((a, e) => a + (lv(S.roads[e.ri].k) >= 3 ? e.end ? 1 : 2 : 0), 0); if (br >= 3 && (!best || d < best.d)) best = { d, l }; }
    if (best) S.roadnodes.push({ k: 'traffic_signals', x: best.l[0].x, z: best.l[0].z, added: 1 });
  }
  const C = 20, sg = new Map(); for (const n of S.roadnodes) if (n.k === 'traffic_signals') { const k = Math.floor(n.x / C) + ',' + Math.floor(n.z / C); let l = sg.get(k); if (!l) sg.set(k, l = []); l.push(n); }
  const lit = (x, z) => { const a = Math.floor(x / C), b = Math.floor(z / C); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const n of sg.get((a + i) + ',' + (b + j)) || []) if (Math.hypot(n.x - x, n.z - z) < 18) return true; return false; };
  planLines(S, nodes, lv, lit, key);
}
// how far each drawn point of a road is from the nearest junction mouth (negative inside it)
export const junctionGap = (r, s) => { let d = 99; for (const [at, half] of r.jn || []) d = Math.min(d, Math.abs(s - at) - half); return d; };
const tones = new Map(), toneOf = r => { const n = r.n || r.k; let h = tones.get(n); if (h === undefined) { h = 7; for (let i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) % 9973; tones.set(n, h %= 37); } return h; };      // all the pieces of one street have the same shade
export const roadCode = (r, S, ri) => { const n = r.ln || [0, 0, 0], edge = (/^(motorway|trunk)/.test(r.k) && (r.br || r.k.startsWith('motorway')) || r.k.startsWith('motorway')) && !kerbOf(r, S) ? 1 : 0; return Math.min(7, n[0]) + Math.min(7, n[1]) * 8 + Math.min(3, n[2]) * 64 + edge * 256 + (r.hy && r.k === 'busway' ? 6 : toneOf(r)) * 512; };

function asphaltTexture() {       // 8 m of road: stone grain, sealed cracks and worn places. Middle grey = no change.
  const N = pick(1024, 512, 256), c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), r = rng(31), k = N / 1024; g.fillStyle = '#808080'; g.fillRect(0, 0, N, N);
  const wrap = f => { for (const a of [-N, 0, N]) for (const b of [-N, 0, N]) { g.save(); g.translate(a, b); f(); g.restore(); } };
  for (let i = 0; i < 26; i++) { const x = r() * N, y = r() * N, R = (60 + r() * 150) * k, d = r() < 0.5; wrap(() => { const q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, d ? 'rgba(110,110,110,.10)' : 'rgba(146,146,146,.10)'); q.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R); }); }
  const im = g.getImageData(0, 0, N, N), d = im.data; for (let i = 0; i < d.length; i += 4) { const v = (r() - 0.5) * 46 + (r() < 0.035 ? 58 : 0) - (r() < 0.05 ? 44 : 0); d[i] = d[i + 1] = d[i + 2] = d[i] + v; } g.putImageData(im, 0, 0);
  for (let i = 0; i < 2; i++) { const P = []; let x = r() * N, y = r() * N, a = r() * 6.3; for (let j = 0; j < 16; j++) { P.push([x, y]); a += (r() - 0.5) * 1.1; x += Math.cos(a) * 30 * k; y += Math.sin(a) * 30 * k; } const seal = false; wrap(() => { g.strokeStyle = seal ? 'rgba(62,62,64,.5)' : 'rgba(90,90,92,.3)'; g.lineWidth = (seal ? 4 : 1.4) * k; g.lineJoin = 'round'; g.beginPath(); P.forEach((q, j) => j ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke(); }); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return settle(t);
}
let uAsph = null;
export function roadMaterial(opts) {
  uAsph = uAsph || { value: asphaltTexture() }; const m = new THREE.MeshStandardMaterial({ color: 0xffffff, ...opts });
  m.onBeforeCompile = sh => {
    sh.uniforms.uAsph = uAsph;
    sh.vertexShader = 'attribute vec3 road; attribute vec2 uv2r; varying vec2 vRd; varying float vJ; flat varying float vHw; flat varying float vCode;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRd = uv2r; vHw = road.x; vCode = road.y; vJ = road.z;');
    sh.fragmentShader = `uniform sampler2D uAsph; varying vec2 vRd; varying float vJ; flat varying float vHw; flat varying float vCode;
      float rdH(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float rdLine(float d, float w, float fw) { return clamp((w * 0.5 - abs(d)) / fw + 0.5, 0.0, 1.0) * min(1.0, w / fw); }
      ` + sh.fragmentShader.replace('#include <map_fragment>', `
      { float c = vCode, nF = mod(c, 8.0), nB = mod(floor(c / 8.0), 8.0), nC = mod(floor(c / 64.0), 4.0), edge = mod(floor(c / 256.0), 2.0), id = floor(c / 512.0), n = nF + nB + nC, x = vRd.x, y = vRd.y;
        float fx = max(fwidth(x), 0.004), fy = max(fwidth(y), 0.004), g1 = texture2D(uAsph, vRd / 8.0).r, g2 = texture2D(uAsph, vec2(y, x) / 27.0 + id * 0.173).r;
        float tone = mix(0.107, 0.114, rdH(vec2(id, 3.7))), lw = n > 0.5 ? vHw * 2.0 / n : vHw, u = fract((x + vHw) / lw);
        float wear = 1.0 + 0.10 * (smoothstep(0.17, 0.0, abs(u - 0.26)) + smoothstep(0.17, 0.0, abs(u - 0.74))) - 0.13 * smoothstep(0.2, 0.0, abs(u - 0.5));      // tyre tracks and the oily strip between them
        float gut = 1.0 - 0.18 * smoothstep(0.55, 0.0, vHw - abs(x));
        vec3 col = vec3(tone) * vec3(1.0, 1.005, 1.025) * mix(1.0, g1 * 2.0, clamp(0.06 / fx, 0.25, 1.0)) * (0.88 + 0.24 * g2) * mix(1.0, wear * gut, smoothstep(0.0, 6.0, vJ));
        float on = clamp(vJ / max(fwidth(vJ), 0.02) + 0.5, 0.0, 1.0), solid = 1.0 - step(16.0, vJ), ya = fract(y / 12.0) * 12.0, dash = mix(rdLine(ya - 4.0, 3.0, fy), 0.25, clamp(fy / 6.0 - 0.3, 0.0, 1.0)), pt = 0.0;
        if (n > 1.5) for (float i = 1.0; i < 7.5; i += 1.0) {
          if (i > n - 0.5) break; float d = x + vHw - i * lw; bool mid = nB > 0.5 && (nC > 0.5 ? (abs(i - nF) < 0.5 || abs(i - nF - nC) < 0.5) : abs(i - nF) < 0.5);
          if (mid && n > 3.5 && nC < 0.5) pt = max(pt, max(rdLine(d - 0.13, 0.11, fx), rdLine(d + 0.13, 0.11, fx)));                      // two unbroken lines down the middle of a wide two-way road
          else if (mid && nC > 0.5) pt = max(pt, rdLine(d, 0.13, fx));
          else pt = max(pt, rdLine(d, 0.12, fx) * max(dash, solid)); }
        if (edge > 0.5) pt = max(pt, rdLine(vHw - 0.45 - abs(x), 0.14, fx));
        pt *= on * (0.72 + 0.5 * g1) * smoothstep(0.2, 0.42, g1 + 0.12);
        diffuseColor.rgb = mix(col, vec3(0.74, 0.735, 0.70), clamp(pt, 0.0, 1.0)); }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= diffuseColor.rgb;');
  };
  m.customProgramCacheKey = () => 'roadpaint4'; return m;
}

// Stop lines, crossings, turn arrows and bus-lane words, laid on top of the road
export function buildRoadMarks(scene, S, RS) {
  const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); const W = 256; g.fillStyle = g.strokeStyle = '#e9e7de'; g.lineCap = 'butt';
  const cell = (i, f) => { g.save(); g.translate((i % 4) * W, (i >> 2) * W); g.beginPath(); g.rect(2, 2, W - 4, W - 4); g.clip(); f(); g.restore(); };
  const head = (x, y, a, s = 1) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, -62 * s); g.lineTo(44 * s, 0); g.lineTo(-44 * s, 0); g.fill(); g.restore(); };
  const stem = (x = 128, y0 = 250, y1 = 66) => g.fillRect(x - 12, y1, 24, y0 - y1), side = (d, y) => { g.lineWidth = 24; g.beginPath(); g.moveTo(128, 250); g.lineTo(128, y + 46); g.quadraticCurveTo(128, y, 128 + d * 40, y); g.stroke(); head(128 + d * 38, y, d * Math.PI / 2, 1.15); };
  cell(0, () => g.fillRect(0, 0, W, W)); cell(1, () => { stem(); head(128, 68, 0); }); cell(2, () => side(-1, 70)); cell(3, () => side(1, 70));
  cell(4, () => { stem(); head(128, 68, 0); side(-1, 140); }); cell(5, () => { stem(); head(128, 68, 0); side(1, 140); }); cell(6, () => { side(-1, 70); side(1, 70); }); cell(7, () => { g.lineWidth = 24; g.beginPath(); g.moveTo(168, 250); g.lineTo(168, 110); g.arc(128, 110, 40, 0, Math.PI, true); g.lineTo(88, 150); g.stroke(); head(88, 150, Math.PI); });
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 118px Arial'; cell(8, () => { g.translate(128, 128); g.scale(1, 1.9); g.fillText('BUS', 0, 4); }); cell(9, () => { g.translate(128, 128); g.scale(0.82, 1.9); g.fillText('LANE', 0, 4); });
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; settle(tex);
  const P = [], U = [], I = [], stats = { stop: 0, cross: 0, arrows: 0, words: 0, zebra: 0, give: 0 };
  const at = (r, d) => { let s = 0; for (let i = 1; i < r.p.length; i++) { const a = r.p[i - 1], b = r.p[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6; if (d <= s + L || i === r.p.length - 1) { const f = (d - s) / L; return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, tx: (b[0] - a[0]) / L, tz: (b[1] - a[1]) / L }; } s += L; } };
  const len = r => { if (!r.len) { r.len = 0; for (let i = 1; i < r.p.length; i++) r.len += Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1]); } return r.len; };
  // a painted shape: middle at (x, z), up = travel direction (tx, tz); w across, l along; long shapes follow the slope
  const quad = (x, z, tx, tz, w, l, ce) => {
    const n = Math.max(1, Math.ceil(l / 2.2)), m = Math.max(1, Math.ceil(w / 3.4)), o = P.length / 3, u0 = (ce % 4) / 4 + 0.002, v1 = 1 - (ce >> 2) / 4 - 0.002, K = 0.246; if (ce === 0 && n * m > 40) return;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const a = (i / n - 0.5) * l, b = (j / m - 0.5) * w, px = x + tx * a - tz * b, pz = z + tz * a + tx * b, y0 = hAt(px, pz) + 0.4, y = deckAt(px, pz, y0) ?? y0; P.push(px, y + 0.022, pz); U.push(ce ? u0 + K * j / m : 0.1 + 0.05 * j / m, ce ? v1 - K * (1 - i / n) : 0.9 + 0.02 * i / n); }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = o + i * (m + 1) + j, b = a + 1, d = a + m + 1, e = d + 1; I.push(a, b, d, b, e, d); }
  };
  const lanesOf = (r, dir) => { const n = r.ln || [0, 0, 0], T = Math.max(1, n[0] + n[1] + n[2]), lw = r.w / T, k = r.ow ? n[0] || 1 : dir > 0 ? n[0] || 1 : n[1] || 1; return n[0] + n[1] ? { k, lw } : { k: 1, lw: r.ow ? r.w : r.w / 2 }; };
  // offset to the left of travel of the middle of lane j, counted from the kerb
  const laneAt = (r, j, lw) => r.w / 2 - lw * (j + 0.5);
  const CODE = t => { const s = new Set(t.split(';').map(q => q.replace('slight_', '').replace('sharp_', ''))), T = s.has('through'), L = s.has('left'), R = s.has('right'); return s.has('reverse') ? 7 : T && L ? 4 : T && R ? 5 : L && R ? 6 : T ? 1 : L ? 2 : R ? 3 : 0; };
  const done = new Set();
  const arrows = (r, ri, dir, stop) => {
    const k = ri + ':' + dir; if (done.has(k)) return; done.add(k); const T = S.streets.turn?.[ri]?.[dir > 0 ? 'f' : 'b']; if (!T) return; const q = T.split('|').map(CODE), { lw } = lanesOf(r, dir), L = len(r), run = dir > 0 ? stop : L - stop;
    for (const back of [7, 32, 70]) { if (run < back + 4) break; const p = at(r, stop - dir * back), tx = p.tx * dir, tz = p.tz * dir; q.forEach((ce, j) => { if (!ce) return; const o = laneAt(r, j, lw); quad(p.x + tz * o, p.z - tx * o, tx, tz, Math.min(1.9, lw * 0.6), 4.6, ce); stats.arrows++; }); }
  };
  // a line across the half of the street that comes in (all of a one-way street)
  const bar = (r, d, dir, t, dash) => { const { k, lw } = lanesOf(r, dir), p = at(r, d), tx = p.tx * dir, tz = p.tz * dir, w = k * lw - 0.3, o = r.w / 2 - w / 2 - 0.15; stats.stop++; if (!dash) return quad(p.x + tz * o, p.z - tx * o, tx, tz, w, t, 0);
    const n = Math.max(1, Math.round((w + 0.6) / 1.2)), g = w / (n - 0.5); stats.stop--; stats.give++; for (let i = 0; i < n; i++) { const q = r.w / 2 - 0.15 - g * (i + 0.25); quad(p.x + tz * q, p.z - tx * q, tx, tz, g / 2, t, 0); } };
  const PL = S.lines2; for (const q of PL.stop) bar(S.roads[q.ri], q.d, q.dir, q.t); for (const q of PL.give) bar(S.roads[q.ri], q.d, q.dir, q.t, 1);
  for (const q of PL.walk) { for (const s of [-1.5, 1.5]) quad(q.x + q.tx * s, q.z + q.tz * s, q.tx, q.tz, q.w - 0.2, 0.15, 0); stats.cross++; }
  for (const q of PL.mid) for (let t = q.a; t < q.b - 0.1; t += 1.5) { const l = Math.min(1.5, q.b - t), p = q.point(q.A, t + l / 2); quad(p.x, p.z, p.tx, p.tz, 0.12, l + 0.02, 0); }
  for (const a of RS.approaches) {
    const r = S.roads[a.ri]; if (!a.planned && !r.br) bar(r, a.d + a.dir * 0.8, a.dir, 0.45); if (!r.br) arrows(r, a.ri, a.dir, a.d);
  }
  for (const ri in S.streets.turn || {}) { const r = S.roads[ri]; if (!r || r.br || r.layer < 0) continue; for (const d of [1, -1]) if (S.streets.turn[ri][d > 0 ? 'f' : 'b'] && !done.has(ri + ':' + d)) arrows(r, +ri, d, d > 0 ? len(r) - 1 : 1); }
  // walking crossings: two lines at traffic lights, bars where walkers have right of way
  const near = (x, z) => { const l = S.roadNodes.get(key([x, z])); if (!l) return null; return l.filter(e => lv(S.roads[e.ri].k) >= 2 && !S.roads[e.ri].br).sort((a, b) => lv(S.roads[b.ri].k) - lv(S.roads[a.ri].k))[0]; };
  const seen = new Set();
  for (const n of S.roadnodes) {
    if (PL.used.has(n)) continue;
    if (n.k === 'crossing') { const e = near(n.x, n.z), id = Math.round(n.x) + ',' + Math.round(n.z); if (!e || seen.has(id)) continue; seen.add(id); const r = S.roads[e.ri], w = r.w - 0.3;
      if (n.c === 'traffic_signals') { for (const s of [-1.5, 1.5]) quad(n.x + e.tx * s, n.z + e.tz * s, e.tx, e.tz, w, 0.15, 0); stats.cross++; }
      else if (n.c === 'zebra' || n.c === 'uncontrolled' || n.c === 'marked') { { const c = Math.max(2, Math.round((w + 0.6) / 1.2)), g = w / (c - 0.5); for (let i = 0; i < c; i++) { const o = -w / 2 + g * (i + 0.25); quad(n.x - e.tz * o, n.z + e.tx * o, e.tx, e.tz, g / 2, 3, 0); } } stats.zebra++; } }
    else if (n.k === 'give_way' || n.k === 'stop') { const e = near(n.x, n.z); if (!e) continue; const r = S.roads[e.ri]; if (r.k === 'service') continue; let dir = n.dir === 'backward' ? -1 : n.dir === 'forward' || r.ow ? 1 : e.s > len(r) / 2 ? 1 : -1; const w = r.ow ? r.w : r.w / 2, tx = e.tx * dir, tz = e.tz * dir;
      void w; void tx; void tz; bar(r, e.s, dir, 0.3, n.k !== 'stop'); }
  }
  for (const ri in S.streets.bus || {}) { const r = S.roads[ri]; if (!r || r.br) continue; const { lw } = lanesOf(r, 1), L = len(r); for (const j of S.streets.bus[ri]) for (let d = 18; d < L - 12; d += 70) { const p = at(r, d), q = at(r, d + 4.2), o = laneAt(r, j, lw); quad(p.x + p.tz * o, p.z - p.tx * o, p.tx, p.tz, 2.3, 2.6, 9); quad(q.x + q.tz * o, q.z - q.tx * o, q.tx, q.tz, 2.3, 2.6, 8); stats.words++; } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); const nr = new Int8Array(P.length / 3 * 4); for (let i = 1; i < nr.length; i += 4) nr[i] = 127; geo.setAttribute('normal', new THREE.BufferAttribute(nr, 4, true)); geo.setIndex(I);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75, alphaTest: 0.4, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
  const m = new THREE.Mesh(geo, mat); m.name = 'road-marks'; m.receiveShadow = true; m.userData.cuttable = true; scene.add(m); return stats;
}
