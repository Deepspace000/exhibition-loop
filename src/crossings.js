// Level crossings: the three road crossings in the map data where something runs. Flashing lights start, traffic stops at the line, the boom
// gates come down, the train passes and the gates go up again. Two of them lie on sidings that no passenger train uses, so a works
// locomotive with two ballast wagons shunts across them now and then.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hAt, deckAt, addDeck, resample } from './world.js';

const SITES = [
  /* north of Petrie to Gympie North */ { name: 'Mackie Road, Narangba', at: [-6478.4, -27846.9], pub: true }, { name: 'Rowley Road, Burpengary', at: [-6883.9, -32510.1], pub: true }, { name: 'Station Road, Morayfield, westbound', at: [-7377.2, -38305.9], pub: true }, { name: 'Station Road, Morayfield, eastbound', at: [-7378.5, -38313.4], pub: true }, { name: 'McKean Street, Caboolture', at: [-7457.2, -41750.4], pub: true }, { name: 'Pumicestone Road, Caboolture, westbound', at: [-7662.5, -42429.0], pub: true }, { name: 'Pumicestone Road, Caboolture, eastbound', at: [-7663.1, -42442.4], pub: true }, { name: 'Barrs Road, Glass House Mountains', at: [-6863.3, -60168.3], pub: true }, { name: 'Landsborough-Maleny Road, Landsborough, westbound', at: [-5998.4, -71488.6], pub: true }, { name: 'Landsborough-Maleny Road, Landsborough, eastbound', at: [-5998.0, -71495.0], pub: true }, { name: 'Gympie Street North, Landsborough', at: [-5949.6, -72164.9], pub: true }, { name: 'Mooloolah Road, Mooloolah Valley', at: [-6381.0, -76420.1], pub: true }, { name: 'Ferntree Creek Road, Image Flat', at: [-6852.4, -95195.0], pub: true }, { name: 'Ferntree Creek Road, Kulangoor', at: [-6651.8, -96259.2], pub: true }, { name: 'Reserve Street, Pomona', at: [-16956.0, -120773.3], pub: true }, { name: 'King Street, Cooran', at: [-20116.4, -123987.5], pub: true },
  { name: 'Wilston Road, Newmarket', at: [-1672.9, -2547.1], pub: true }, { name: 'South Pine Road, Alderley', at: [-2701.7, -3635.9], pub: true }, { name: 'Prospect Road, Gaythorne', at: [-4575.2, -4542.7], pub: true }, { name: 'Osborne Road, Mitchelton', at: [-4923.7, -4738.9], pub: true }, { name: 'Blackwood Street, Mitchelton', at: [-5180.5, -4905.4], pub: true }, { name: 'Glen Holm Street, Mitchelton', at: [-5389.9, -5203.9], pub: true }, { name: 'Dawson Parade, Grovely', at: [-6429, -5492], pub: true }, { name: 'Samford Road, Ferny Grove, westbound', at: [-8606.9, -5536], pub: true }, { name: 'Samford Road, Ferny Grove, eastbound', at: [-8626.5, -5553.3], pub: true }, { name: 'Arbor Street, Ferny Grove, northbound', at: [-8921.6, -5810], pub: true }, { name: 'Arbor Street, Ferny Grove, southbound', at: [-8913.7, -5803.8], pub: true },
  { name: 'Countess Street access, near Roma Street', at: [-1063, 998], shunt: [39, 53] },
  { name: 'Mayne yard, Breakfast Creek side', at: [880.5, -1646], shunt: [11, 13, 411, 31] },
  { name: 'Mayne, on the Exhibition line', at: [845, -1175] },
  { name: 'Zillman Road, Hendra', at: [3592.9, -3541.2], pub: true, node: [3592.5, -3541] },      // node: where two pieces of the same road meet beside the rails
  { name: 'Nudgee Road, northbound', at: [4431.1, -2650.3], pub: true, node: [4431.3, -2651.6] },
  { name: 'Nudgee Road, southbound', at: [4423.6, -2651.1], pub: true },
  { name: 'Northgate Road, Northgate', at: [4004, -7318], pub: true }, { name: 'St Vincents Road, Banyo', at: [4940.5, -8829.8], pub: true }, { name: 'Adams Street, Deagon', at: [3556, -14040.7], pub: true }, { name: 'Kennerley Street, Sandgate', at: [4094.3, -14715.3], pub: true }, { name: 'Palm Avenue, Shorncliffe', at: [4965.4, -14267.7], pub: true },
  { name: 'Bilsen Road, Sunshine', at: [2799, -8861], pub: true }, { name: 'South Pine Road, Strathpine, westbound', at: [-3662, -15784], pub: true }, { name: 'South Pine Road, Strathpine, eastbound', at: [-3666, -15794], pub: true }, { name: 'Todds Road, Lawnton, eastbound', at: [-4521, -19054], pub: true }, { name: 'Todds Road, Lawnton, westbound', at: [-4524, -19062], pub: true },
  { name: 'Railway Parade, Rocklea', at: [-696, 10420], pub: true }, { name: 'Boundary Road, Coopers Plains, westbound', at: [1046, 12773.4], pub: true }, { name: 'Boundary Road, Coopers Plains, eastbound', at: [1046, 12765], pub: true }, { name: 'Stones Road, Sunnybank', at: [2519, 13938], pub: true }, { name: 'Nathan Road, Runcorn', at: [4046.5, 15176], pub: true }, { name: 'Bonemill Road, Runcorn', at: [4672, 15622], pub: true }, { name: 'Warrigal Road, Runcorn', at: [5541, 16052], pub: true, on: true }, { name: 'Beenleigh Road, Kuraby', at: [6517, 16761], pub: true, on: true }, { name: 'Trinder Crossing, Woodridge', at: [7158, 19936], pub: true }, { name: 'Station Road, Bethania', at: [12893, 25726], pub: true }, { name: 'Holmview Road, Holmview', at: [15215, 27517], pub: true }, { name: 'Spanns Road, Holmview', at: [15968, 28309], pub: true, on: true },
];
const FAR = 1e6, PUBLIC = /^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living)/, nk = q => Math.round(q[0] * 2) + ',' + Math.round(q[1] * 2);

// before the roads are drawn: the short link over the Exhibition line, and the access roads that traffic needs to reach the crossings
export function prepareCrossings(S) {
  const a = S.roads[7570], b = S.roads[9217]; if (a?.k === 'service' && b?.k === 'service') { const p = a.p.reduce((m, q) => Math.hypot(q[0] - 842.7, q[1] + 1159.4) < Math.hypot(m[0] - 842.7, m[1] + 1159.4) ? q : m), e = b.p.at(-1); if (Math.hypot(p[0] - e[0], p[1] - e[1]) < 60) S.roads.push({ k: 'service', w: 3.6, p: [p.slice(), [845.2, -1174], e.slice()] }); }
  const J = new Map(); S.roads.forEach((r, i) => { for (const q of r.p) { const k = nk(q); let L = J.get(k); if (!L) J.set(k, L = []); L.push(i); } });
  const far = (r, c) => Math.min(...r.p.map(q => Math.hypot(q[0] - c[0], q[1] - c[1]))), ok = r => r.k === 'service' && !(r.layer < 0); S.accessRoads = new Map();
  const all = [...S.roads, ...(S.far?.cross || [])], id = i => i < S.roads.length ? i : FAR + i - S.roads.length;      // the crossing streets of suburbs that come in packs are kept in their railway files
  for (const s of SITES) {
    if (s.pub) { const near = (q, c) => Math.hypot(q[0] - c[0], q[1] - c[1]) < 1.5, big = r => PUBLIC.test(r.k) && !/_link/.test(r.k) && r.w > 6.4; s.ri = s.node ? id(all.findIndex(r => big(r) && near(r.p.at(-1), s.node))) : -1; if (s.node) s.r2 = id(all.findIndex(r => big(r) && near(r.p[0], s.node))); else { let bd = 4; all.forEach((r, i) => { if (big(r)) for (const q of resample(r.p, 2)) { const d = Math.hypot(q[0] - s.at[0], q[1] - s.at[1]); if (d < bd) { bd = d; s.ri = id(i); } } }); } if (s.node && !(s.r2 >= 0)) s.ri = -1;
      s.chain = s.ri >= 0 ? [{ ri: s.ri }] : []; if (s.r2 >= 0) s.chain.push({ ri: s.r2 });
      if (s.on && s.ri >= 0) {      // on: the map cuts the street into pieces beside the rails: go on along the next piece on both sides, where traffic comes from
        const r0 = all[s.ri >= FAR ? s.ri - FAR + S.roads.length : s.ri], same = r => big(r) && r !== r0 && r.n === r0.n, seek = (q, fwd) => { let i = all.findIndex(r => same(r) && near(r.p.at(-1), q)); if (i >= 0) return { ri: id(i), rev: fwd }; i = all.findIndex(r => same(r) && !r.ow && near(r.p[0], q)); return i >= 0 ? { ri: id(i), rev: !fwd } : null; };
        const a = seek(r0.p[0], false), b = seek(r0.p.at(-1), true); if (a) s.chain.unshift(a); if (b) s.chain.push(b);
      }
      continue; }
    let ri = -1, bd = 12; S.roads.forEach((r, i) => { if (!ok(r)) return; for (const q of resample(r.p, 3)) { const d = Math.hypot(q[0] - s.at[0], q[1] - s.at[1]); if (d < bd - 0.01) { bd = d; ri = i; } } }); s.ri = ri; if (ri < 0) continue;
    const from = new Map([[ri, -1]]), Q = [ri]; let out = 0; S.accessRoads.set(ri, 2);
    while (Q.length) { const i = Q.shift(); if (i !== ri && far(S.roads[i], s.at) < 170 && !S.accessRoads.has(i)) S.accessRoads.set(i, 1); for (const q of S.roads[i].p) for (const j of J.get(nk(q))) { if (from.has(j)) continue; const r = S.roads[j]; if (PUBLIC.test(r.k) && !(r.layer < 0)) { if (out++ < 2) for (let k = i; k >= 0; k = from.get(k)) if (!S.accessRoads.has(k)) S.accessRoads.set(k, 1); } else if (ok(r)) { from.set(j, i); Q.push(j); } } }
  }
  for (const i of S.accessRoads.keys()) S.roads[i].w = Math.max(S.roads[i].w, 5.8);
}

const box = (w, h, d, x, y, z, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rz) g.rotateZ(rz); return g.translate(x, y, z).toNonIndexed(); };
const cyl = (r, h, x, y, z, ax = 'y', n = 14) => { const g = new THREE.CylinderGeometry(r, r, h, n); if (ax === 'z') g.rotateX(Math.PI / 2); if (ax === 'x') g.rotateZ(Math.PI / 2); return g.translate(x, y, z).toNonIndexed(); };
function signTexture(lines, w, h, bg, fg, px) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10); g.fillStyle = fg; g.font = `bold ${px}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; lines.forEach((t, i) => g.fillText(t, w / 2, h * (i + 0.5) / lines.length, w - 24)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

export function buildCrossings(scene, S, APP) {
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o }), M = { steel: std(0xa9aeb2, { metalness: 0.5, roughness: 0.4 }), black: std(0x101214), white: std(0xf2f2ee), red: std(0xc41c1c), asphalt: std(0x55585d, { roughness: 0.95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), groove: std(0xa9aeb2, { metalness: 0.5, roughness: 0.4, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), cross: std(0xffffff, { map: signTexture(['RAILWAY CROSSING'], 512, 72, '#fff', '#c41c1c', 44) }), stop: std(0xffffff, { map: signTexture(['STOP', 'ON RED SIGNAL'], 256, 150, '#fff', '#111', 34) }) };
  const list = [], v = new THREE.Vector3();
  const mesh = (geos, mat, parent) => { const m = new THREE.Mesh(geos.length > 1 ? mergeGeometries(geos) : geos[0], mat); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  for (const site of SITES) {
    if (!(site.ri >= 0)) continue; const road = i => i >= FAR ? S.far.cross[i - FAR] : S.roads[i], rd = road(site.ri), deck = S.far?.decks?.[site.name], P = [], D = [0], CH = site.chain || [{ ri: site.ri }]; for (const c of CH) { const q = resample(road(c.ri).p, 5); if (c.rev) q.reverse(); c.a = Math.max(0, P.length - 1); P.push(...(P.length ? q.slice(1) : q)); } for (let i = 1; i < P.length; i++) D.push(D[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); CH.forEach((c, i) => { c.d0 = D[c.a]; c.d1 = i + 1 < CH.length ? D[CH[i + 1].a] : D.at(-1); });
    const at = d => { let i = 0; while (i < P.length - 2 && D[i + 1] < d) i++; const a = P[i], b = P[i + 1], l = D[i + 1] - D[i] || 1, f = (d - D[i]) / l; return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, tx: (b[0] - a[0]) / l, tz: (b[1] - a[1]) / l }; };
    // where the rails cross the road
    const hit = []; for (const r of S.rails) if (r.kind === 'surface') for (let i = 0; i < r.pts.length - 1; i++) { const c = r.pts[i], e = r.pts[i + 1]; if (Math.hypot(c.x - site.at[0], c.z - site.at[1]) > 40) continue;
      for (let j = 0; j < P.length - 1; j++) { const a = P[j], rx = P[j + 1][0] - a[0], rz = P[j + 1][1] - a[1], sx = e.x - c.x, sz = e.z - c.z, q = rx * sz - rz * sx; if (Math.abs(q) < 1e-6) continue; const t = ((c.x - a[0]) * sz - (c.z - a[1]) * sx) / q, u = ((c.x - a[0]) * rz - (c.z - a[1]) * rx) / q; if (t >= 0 && t < 1 && u >= 0 && u < 1) hit.push({ r, d: D[j] + (D[j + 1] - D[j]) * t, y: c.y + (e.y - c.y) * u, x: c.x + sx * u, z: c.z + sz * u, sk: Math.abs(q) / (Math.hypot(rx, rz) * Math.hypot(sx, sz)) }); } }
    if (!hit.length) continue; hit.sort((a, b) => a.d - b.d); const d0 = hit[0].d, d1 = hit.at(-1).d, skew = Math.min(4, (rd.w / 2) * Math.sqrt(Math.max(0, 1 / Math.max(0.2, Math.min(...hit.map(h => h.sk))) ** 2 - 1))), m0 = 1.4 + skew, w = rd.w;
    const g = new THREE.Group(); g.name = 'crossing'; scene.add(g);
    // the road over the rails: level with the rail heads, with a ramp either side
    const railY = d => { if (d <= d0) return hit[0].y; if (d >= d1) return hit.at(-1).y; let i = 0; while (hit[i + 1].d < d) i++; const a = hit[i], b = hit[i + 1]; return a.y + (b.y - a.y) * (d - a.d) / (b.d - a.d || 1); };
    const A = [], I = A.idx = [], RAMP = 7, s0 = Math.max(0.2, d0 - m0 - RAMP), s1 = Math.min(D.at(-1) - 0.2, d1 + m0 + RAMP), n = Math.ceil((s1 - s0) / 0.6), surf = [], seen = [];      // deck: the street's height beside the rails, when the street itself comes later
    for (let i = 0; i <= n; i++) { const d = s0 + (s1 - s0) * i / n, q = at(d), gd = [-1, 1].map(e => { const x = q.x + q.tz * w / 2 * e * 0.98, z = q.z - q.tx * w / 2 * e * 0.98; const y = deck ? deck[i * 2 + (e > 0 ? 1 : 0)] : deckAt(x, z, hAt(x, z) + 0.3) ?? hAt(x, z) + 0.25; seen.push(+y.toFixed(3)); return y + 0.02; }), gy = (gd[0] + gd[1]) / 2, k0 = Math.min(1, Math.max(0, Math.min((d - s0) / (d0 - m0 - s0 || 1), (s1 - d) / (s1 - d1 - m0 || 1)))), k = k0 * k0 * (3 - 2 * k0), y = gy + (railY(d) - 0.02 - gy) * k; const ed = [0, 1].map(e => Math.max(y + (gd[e] - gy) * (1 - k), gd[e] + 0.01)); surf.push([d, (ed[0] + ed[1]) / 2, ed]);      // never below the street, which would hide it
      for (const [e, dy] of [[-1.12, -0.5], [-1, 0], [1, 0], [1.12, -0.5]]) A.push(q.x + q.tz * w / 2 * e, ed[e > 0 ? 1 : 0] + dy, q.z - q.tx * w / 2 * e, 0, 1, 0, 0, 0); if (i) for (let c = 0; c < 3; c++) { const o = (i - 1) * 4 + c; I.push(o, o + 1, o + 4, o + 1, o + 5, o + 4); } }
    const geo = new THREE.BufferGeometry(), ib = new THREE.InterleavedBuffer(new Float32Array(A), 8); geo.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0)); geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(ib, 3, 3)); geo.setIndex(I); const pad = new THREE.Mesh(geo, M.asphalt); pad.receiveShadow = true; g.add(pad); addDeck(A);
    { // the rails where they run through the road surface
      const V = [], top = (x, z) => { let b = null; for (let i = 0; i < n; i++) { const a = at(surf[i][0]), l = surf[i + 1][0] - surf[i][0], f = (x - a.x) * a.tx + (z - a.z) * a.tz; if (f < -0.05 || f > l + 0.05) continue; const e = (x - a.x) * a.tz - (z - a.z) * a.tx; if (Math.abs(e) > w / 2 || b && Math.abs(b.e) < Math.abs(e)) continue; const g = Math.min(1, Math.max(0, f / l)), h = e / w + 0.5, y = j => surf[j][2][0] * (1 - h) + surf[j][2][1] * h; b = { e, y: y(i) * (1 - g) + y(i + 1) * g }; } return b && b.y + 0.012; };
      const seenR = new Set(); for (const h of hit) { if (seenR.has(h.r)) continue; seenR.add(h.r); const old = [null, null]; for (let i = 0; i < h.r.pts.length - 1; i++) { const a = h.r.pts[i], b = h.r.pts[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z); if (L < 1e-6 || Math.hypot(a.x - h.x, a.z - h.z) > 30 + L) { old[0] = old[1] = null; continue; } const tx = (b.x - a.x) / L, tz = (b.z - a.z) / L, m = Math.ceil(L / 0.5);
        for (let q = 0; q <= m; q++) for (const u of [0, 1]) { const o = (u ? 1 : -1) * 0.5335, x = a.x + tx * L * q / m + tz * o, z = a.z + tz * L * q / m - tx * o, y = top(x, z), c = y == null ? null : [x + tz * 0.035, y, z - tx * 0.035, x - tz * 0.035, y, z + tx * 0.035], p = old[u]; if (c && p) V.push(p[0], p[1], p[2], p[3], p[4], p[5], c[0], c[1], c[2], c[0], c[1], c[2], p[3], p[4], p[5], c[3], c[4], c[5]); old[u] = c; } } }
      if (V.length) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(V.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); const me = new THREE.Mesh(q, M.groove); me.receiveShadow = true; g.add(me); }
    }
    const yAt = d => { const i = surf.findIndex(q => q[0] >= d); return i < 0 ? surf.at(-1)[1] : surf[i][1]; };
    const X = { g, name: site.name, x: (hit[0].x + hit.at(-1).x) / 2, z: (hit[0].z + hit.at(-1).z) / 2, y: hit[0].y, ri: site.ri, seen, pos: 1, on: 0, off: 9, sig: { st: [0] }, booms: [], lamps: [0, 1].map(() => new THREE.MeshBasicMaterial({ color: 0x2a0505, toneMapped: false })), runs: [], blink: 0, downs: 0 }; X.dir = at((d0 + d1) / 2);
    X.approaches = (rd.ow ? [1] : [1, -1]).map(dir => {
      const stop = dir > 0 ? d0 - m0 - 3.4 : d1 + m0 + 3.4, q = at(stop + dir * 1.2), T = new THREE.Vector3(q.tx * dir, 0, q.tz * dir), L = new THREE.Vector3(T.z, 0, -T.x), Z = T.clone().negate(), o = new THREE.Group(), y = yAt(stop + dir * 1.2), reach = w + 0.7;
      o.matrixAutoUpdate = false; o.matrix.makeBasis(L.clone().negate(), new THREE.Vector3(0, 1, 0), Z).setPosition(q.x + L.x * (w / 2 + 0.75), y, q.z + L.z * (w / 2 + 0.75)); g.add(o);      // local x = across the road, z = towards the driver
      mesh([cyl(0.06, 4.1, 0, 1.85, 0), box(0.5, 0.5, 0.5, 0, 0.05, 0), box(0.34, 0.62, 0.3, 0, 0.75, -0.28)], M.steel, o);
      mesh([box(1.02, 0.4, 0.06, 0, 2.45, 0.08), cyl(0.21, 0.04, -0.3, 2.45, 0.1, 'z', 20), cyl(0.21, 0.04, 0.3, 2.45, 0.1, 'z', 20)], M.black, o);
      for (const i of [0, 1]) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.14, 20), X.lamps[i]); m.position.set(i ? 0.3 : -0.3, 2.45, 0.135); o.add(m); const b = new THREE.Mesh(new THREE.CircleGeometry(0.12, 16), X.lamps[i]); b.position.set(i ? 0.3 : -0.3, 2.45, 0.045); b.rotation.y = Math.PI; o.add(b); }
      for (const s of [1, -1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.17, 0.03), M.cross); b.position.set(0, 3.35, 0.07 + s * 0.018); b.rotation.z = s * 0.62; b.castShadow = true; o.add(b); }
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.36, 0.03), M.stop); st.position.set(0, 1.9, 0.08); o.add(st);
      const boom = new THREE.Group(); boom.position.set(0, 1.0, -0.28); o.add(boom); const wh = [], re = []; for (let k = 0, x = 0.2; x < reach; k++, x += 0.7) (k % 2 ? wh : re).push(box(Math.min(0.7, reach - x), 0.11, 0.05, x + Math.min(0.7, reach - x) / 2, 0, 0)); mesh(re, M.red, boom); mesh(wh, M.white, boom); mesh([box(0.7, 0.2, 0.14, -0.35, 0, 0), cyl(0.12, 0.4, 0, 0, 0, 'z')], M.black, boom);
      [0.35, 0.65, 0.97].forEach((f, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), X.lamps[i % 2]); m.position.set(reach * f, 0.1, 0); boom.add(m); }); X.booms.push(boom);
      const c = at(stop), line = new THREE.Mesh(new THREE.BoxGeometry(w / 2 - 0.3, 0.02, 0.4), M.white); line.matrixAutoUpdate = false; line.matrix.makeBasis(L.clone().negate(), new THREE.Vector3(0, 1, 0), Z).setPosition(c.x + L.x * w / 4, yAt(stop) + 0.02, c.z + L.z * w / 4); g.add(line);
      const pc = CH.find((c, i) => stop <= c.d1 || i === CH.length - 1); return { ri: pc.ri, d: pc.rev ? pc.d1 - stop : stop - pc.d0, dir: pc.rev ? -dir : dir, j: X.sig, g: 0 };
    });
    // which timetabled lines come through, and how far along them
    X.find = () => { for (const R of Object.values(APP.sim.routes)) { let b = null; for (let d = 0; d < R.L; d += 1) { R.pos(d, v); for (const h of hit) { const e = Math.hypot(v.x - h.x, v.z - h.z); if (e < 1.6 && Math.abs(v.y - h.y) < 3 && (!b || e < b.e)) b = { e, d }; } } if (b) X.runs.push({ R, d: b.d }); } };
    if (site.shunt) X.shunt = shunter(scene, S, site.shunt, hit);
    list.push(X);
  }
  function busy(X) {
    for (const { R, d } of X.runs) for (const T of APP.sim.trains) { if (T.R !== R) continue; let e = d - (T.ds ?? T.d); if (R.loop) { e = ((e % R.L) + R.L) % R.L; if (e > R.L - T.len - 40) e -= R.L; } if (e < -T.len - 8) continue; if (e <= 4) return true; if (e < Math.max(50, T.v * 26 + 50) && (T.v > 0.4 || e < 22) || T.state === 'dwell' && T.dwell < 5 && e < 110) return true; }
    const H = X.shunt; if (H) { const f = H.s - H.at, b = f - H.len; if (f > -7 && b < 7) return true; if (H.v && (H.dir > 0 ? f < 0 && -f < Math.max(45, H.v * 16) : b > 0 && b < Math.max(45, H.v * 16))) return true; }
    return false;
  }
  let ready = false;
  function update(dt) {
    if (!APP.sim) return; if (!ready) { ready = true; for (const X of list) X.find(); }      // the lines are laid after the roads
    const cp = APP.camera?.position;
    for (const X of list) {
      if (cp) { const v = Math.hypot(cp.x - X.x, cp.y - X.y, cp.z - X.z) < 1100; if (X.g.visible !== v) X.g.visible = v; }      // the posts, lamps and booms are too small to see from further away
      X.shunt?.update(dt); const b = busy(X); if (b) { if (!X.on) X.downs++; X.on += dt; X.off = 0; } else { X.off += dt; if (X.off > 2) X.on = 0; }
      const shut = X.on > 0; if (shut) { if (X.on > 3.5) X.pos = Math.max(0, X.pos - dt / 6); } else X.pos = Math.min(1, X.pos + dt / 5);
      const active = shut || X.pos < 1; X.sig.st[0] = !active ? 0 : shut && X.on < 2 && X.pos >= 1 ? 1 : 2; X.blink += dt; const f = Math.floor(X.blink * 1.8) % 2, k = X.pos * X.pos * (3 - 2 * X.pos);
      X.lamps.forEach((m, i) => active && f === i ? m.color.setRGB(4, 0.12, 0.08) : m.color.setRGB(0.12, 0.01, 0.01)); for (const o of X.booms) o.rotation.z = k * 1.45;
    }
  }
  let next = 0; const look = (camera, controls) => { const X = list[next++ % list.length], t = X.dir; controls.target.set(X.x, X.y + 1, X.z); camera.position.set(X.x - t.tx * 24 + t.tz * 13, X.y + 11, X.z - t.tz * 24 - t.tx * 13); controls.update(); return X; };
  return { list, update, look, approaches: list.flatMap(X => X.approaches) };
}

// ---- the works train: one locomotive and two ballast wagons, going back and forth over the crossing on its siding
function shunter(scene, S, ids, hit) {
  let P = S.rails[ids[0]].pts.slice(); const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  ids.slice(1).forEach((id, n) => { let N = S.rails[id].pts.slice(), best = null; for (const rev of [0, 1]) { const e = rev ? N.at(-1) : N[0]; P.forEach((p, i) => { const d = gap(p, e); if (!best || d < best.d - 0.01) best = { d, i, rev }; }); } if (best.rev) N.reverse(); if (!n && best.i < P.length / 2) { P.reverse(); best.i = P.length - 1 - best.i; } P = P.slice(0, best.i + 1).concat(N.slice(1)); });
  const D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + P[i].distanceTo(P[i - 1])); const L = D.at(-1);
  const on = (s, o) => { s = Math.min(L, Math.max(0, s)); let a = 0, b = D.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (D[m] <= s) a = m; else b = m; } return o.lerpVectors(P[a], P[b], (s - D[a]) / (D[b] - D[a] || 1)); };
  let at = 0, bd = 1e9; const v = new THREE.Vector3(); for (let s = 0; s < L; s += 0.5) { on(s, v); for (const h of hit) { const d = Math.hypot(v.x - h.x, v.z - h.z); if (d < bd) { bd = d; at = s; } } }
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.2, ...o }), body = std(0xe3a21a), dark = std(0x1b1d20), glass = std(0x1c2730, { roughness: 0.1, metalness: 0.6 }), rust = std(0x8a4a2c, { roughness: 0.85 }), stone = std(0x77736c, { roughness: 1 }), lamp = new THREE.MeshBasicMaterial({ color: 0xfff2cc });
  const car = (len, parts) => { const g = new THREE.Group(); for (const [geos, m] of parts) { const o = new THREE.Mesh(mergeGeometries(geos), m); o.castShadow = o.receiveShadow = true; g.add(o); } scene.add(g); return { g, len }; };
  const bogie = z => [box(2.0, 0.35, 2.6, 0, 0.62, z), ...[-0.9, 0.9].flatMap(a => [-0.62, 0.62].map(x => cyl(0.43, 0.13, x, 0.43, z + a, 'x', 18)))];
  const loco = car(14, [[[box(2.6, 0.35, 13.4, 0, 1.12, 0), box(1.75, 1.75, 6.9, 0, 2.15, -2.7), box(2.6, 2.55, 2.5, 0, 2.5, 2.1), box(1.75, 1.35, 2.9, 0, 1.95, 4.75)], body], [[...bogie(-4.2), ...bogie(4.2), box(2.2, 0.55, 3.2, 0, 0.72, 0), box(2.7, 0.1, 2.7, 0, 3.82, 2.1), box(1.2, 0.2, 2, 0, 3.1, -3.8), cyl(0.14, 0.5, 0, 3.25, -1.2), ...[-1.22, 1.22].flatMap(x => [box(0.05, 0.05, 12.8, x, 2.1, 0), ...[-6.2, -4, -2, 4, 6.2].map(z => box(0.05, 0.9, 0.05, x, 1.65, z))]), cyl(0.18, 0.5, 0, 0.95, 6.9, 'z'), cyl(0.18, 0.5, 0, 0.95, -6.9, 'z')], dark], [[box(2.2, 0.85, 2.54, 0, 3.05, 2.1), box(2.64, 0.8, 1.7, 0, 3.05, 2.1)], glass], [[cyl(0.11, 0.06, -0.5, 2.3, 6.2, 'z'), cyl(0.11, 0.06, 0.5, 2.3, 6.2, 'z'), cyl(0.11, 0.06, -0.5, 2.6, -6.16, 'z'), cyl(0.11, 0.06, 0.5, 2.6, -6.16, 'z')], lamp]]);
  const wagon = () => car(12, [[[box(2.5, 1.5, 9.6, 0, 2.2, 0), box(2.3, 0.3, 11.4, 0, 1.12, 0), box(1.6, 0.6, 6, 0, 1.3, 0)], rust], [[...bogie(-4), ...bogie(4), cyl(0.18, 0.5, 0, 0.95, 5.9, 'z'), cyl(0.18, 0.5, 0, 0.95, -5.9, 'z'), ...[-4.8, -2.4, 0, 2.4, 4.8].flatMap(z => [-1.27, 1.27].map(x => box(0.08, 1.5, 0.12, x, 2.2, z)))], dark], [[box(2.2, 0.3, 9.2, 0, 2.9, 0), box(1.3, 0.25, 8, 0, 3.12, 0)], stone]]);
  const cars = [loco, wagon(), wagon()], len = 14 + 12 * 2 + 0.6, a = new THREE.Vector3(), b = new THREE.Vector3();
  const lo = Math.max(len + 2, at - 62), hi = Math.min(L - 2, at + len + 16), H = { at, len, s: lo, v: 0, dir: 1, wait: 25, lo, hi, cars,
    update(dt) {
      if (H.wait > 0) { H.wait -= dt; if (H.wait > 0) return; } const left = H.dir > 0 ? H.hi - H.s : H.s - H.lo; if (left < 0.1) { H.v = 0; H.dir = -H.dir; H.wait = 110 + 70 * Math.random(); return; }
      H.v = Math.max(0.15, Math.min(4.2, H.v + 0.25 * dt, Math.sqrt(2 * 0.25 * left))); H.s += H.dir * Math.min(left, H.v * dt); place();
    } };
  function place() { let s = H.s; for (const c of cars) { on(s - c.len * 0.2, a); on(s - c.len * 0.8, b); c.g.position.addVectors(a, b).multiplyScalar(0.5); c.g.lookAt(a); s -= c.len + 0.3; } }
  place(); return H;
}
