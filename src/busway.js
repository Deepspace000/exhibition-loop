// Busway stations inside the city map: Cultural Centre, South Bank, Roma Street, Normanby, QUT Kelvin Grove, Herston and RBWH.
// Each platform (outline from data/busway.json, made by tools/make_busway.py) gets its paving with a yellow edge line, a long curved white roof on steel posts,
// a glass screen behind, seats, a blue and orange station post, a name board, and stands on piers where the busway is on a bridge.
import * as THREE from 'three';
import { hAt, deckAt } from './world.js';
import { Kit } from './tipkit.js';
import { extra } from './people.js';

const OWN = /^(Cultural Centre Platform|Roma Street busway|Normanby (station, )?platform|QUT Kelvin Grove station, platform)/;
export function prepBusway(S) { for (const b of S.buildings) if (b.n && OWN.test(b.n)) b.lm = 1; }      // the plain blocks the map has for some platforms are not drawn: the stations here take their place

export async function buildBusway(scene, S) {
  const J = await (await fetch('data/busway.json?v=' + (window.BTEL_V || ''))).json(), K = new Kit(), G = new Kit(), boards = [], roads = S.roads.filter(r => r.k === 'busway' && !r.tn);
  const WHT = 0xe3e6e6, STL = 0xbfc5c8, PAVE = 0xb4b1a8, YEL = 0xe6c23a, BLUE = 0x14336e, ORA = 0xf26a21, out = { stations: [] };
  for (const st of J) for (const pl of st.p) {
    const p = pl.p, n = p.length, c = p.reduce((s, q) => [s[0] + q[0] / n, s[1] + q[1] / n], [0, 0]); let far = 0, ux = 1, uz = 0;
    for (const a of p) for (const b of p) { const d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d > far) { far = d; ux = (b[0] - a[0]) / d; uz = (b[1] - a[1]) / d; } }
    let vx = -uz, vz = ux, near = null, nd = 60; for (const r of roads) for (const q of r.p) { const d = Math.hypot(q[0] - c[0], q[1] - c[1]); if (d < nd && Math.abs((q[0] - c[0]) * vx + (q[1] - c[1]) * vz) > 1.5) { nd = d; near = q; } }
    if (near && (near[0] - c[0]) * vx + (near[1] - c[1]) * vz < 0) { vx = -vx; vz = -vz; ux = -ux; uz = -uz; }      // v points to the busway
    const U = p.map(q => (q[0] - c[0]) * ux + (q[1] - c[1]) * uz), V = p.map(q => (q[0] - c[0]) * vx + (q[1] - c[1]) * vz), u0 = Math.min(...U), u1 = Math.max(...U), vs = V.slice().sort((a, b) => a - b), v0 = vs[Math.floor(n * 0.2)] - 0.2, v1 = vs[Math.ceil(n * 0.8) - 1] + 0.2, wd = Math.min(7, Math.max(3.2, v1 - v0)), vb = v1 - wd;      // vb: the back edge
    const at = (u, v) => [c[0] + ux * u + vx * v, c[1] + uz * u + vz * v], g = hAt(c[0], c[1]); let yr = null; if (near) for (let h = g + 14; h > g - 9 && yr === null; h -= 1.5) yr = deckAt(near[0], near[1], h);
    const Y = (yr ?? g + 0.1) + 0.27, high = Y - g > 2, P3 = (u, y, v) => { const q = at(u, v); return [q[0], Y + y, q[1]]; }, box = (kit, ua, ub, ya, yb, va, vb_, hex, top) => kit.prism([at(ua, va), at(ub, va), at(ub, vb_), at(ua, vb_)], Y + ya, Y + yb, hex, top ?? hex);
    K.prism(p, high ? Y - 0.7 : Math.min(g, Y) - 1.2, Y, 0x9a978f, PAVE); box(K, u0 + 0.3, u1 - 0.3, 0, 0.012, v1 - 0.95, v1 - 0.6, YEL); box(K, u0 + 0.2, u1 - 0.2, -0.3, 0.005, v1 - 0.22, v1, 0xd8d6cf);
    if (high) { for (let u = u0 + 3; u < u1 - 2; u += 9) for (const v of [vb + 0.8, v1 - 0.8]) { const q = at(u, v), gy = hAt(q[0], q[1]); K.box(q[0], gy - 0.5, q[1], 0.9, Y - 0.7 - gy + 0.5, 0.9, Math.atan2(ux, uz), 0xa9a69d); } box(K, u0, u1, 0, 1.15, vb - 0.05, vb + 0.06, STL); }
    // the roof: one long curved sheet, low at the back and lifting to the busway, on a row of posts with curved arms
    const a0 = u0 + Math.min(3, (u1 - u0) * 0.08), a1 = u1 - Math.min(3, (u1 - u0) * 0.08), sec = t => [vb + 0.15 + t * (wd + 0.9), 2.75 + 1.25 * Math.sin(t * 1.75)], NS = 7;
    for (let k = 0; k < NS; k++) { const [va, ha] = sec(k / NS), [vb_, hb] = sec((k + 1) / NS); K.quad(P3(a0, ha, va), P3(a1, ha, va), P3(a1, hb, vb_), P3(a0, hb, vb_), k % 2 ? WHT : 0xd6dadb); K.quad(P3(a0, ha + 0.09, va), P3(a0, hb + 0.09, vb_), P3(a1, hb + 0.09, vb_), P3(a1, ha + 0.09, va), 0xcdd2d4); }
    { const [vf, hf] = sec(1), [vk, hk] = sec(0); box(K, a0, a1, hf - 0.02, hf + 0.16, vf - 0.05, vf + 0.1, STL); box(K, a0, a1, hk - 0.02, hk + 0.16, vk - 0.1, vk + 0.05, STL); }
    const nb = Math.max(1, Math.round((a1 - a0) / 6)), bay = (a1 - a0) / nb;
    for (let i = 0; i <= nb; i++) { const u = a0 + i * bay, q = at(u, vb + 0.55); K.box(q[0], Y, q[1], 0.2, 2.95, 0.2, Math.atan2(ux, uz), STL); K.tube([0, 0.35, 0.7, 1].map(t => { const [v, h] = sec(t); return P3(u, h - 0.1, v); }), 0.07, 5, STL);
      if (i < nb) { G.prism([at(u + 0.15, vb + 0.3), at(u + bay - 0.15, vb + 0.3), at(u + bay - 0.15, vb + 0.36), at(u + 0.15, vb + 0.36)], Y + 0.25, Y + 2.3, 0x9fc4cf, 0x9fc4cf); box(K, u + 0.1, u + bay - 0.1, 2.3, 2.38, vb + 0.26, vb + 0.4, STL);
        if (i % 2 === 0) { box(K, u + bay / 2 - 1.1, u + bay / 2 + 1.1, 0.4, 0.47, vb + 0.75, vb + 1.25, 0x6d7478); for (const s of [-0.9, 0.9]) box(K, u + bay / 2 + s - 0.04, u + bay / 2 + s + 0.04, 0, 0.4, vb + 0.95, vb + 1.05, 0x55595c); }
        else if (i % 4 === 1) { const q2 = at(u + bay / 2, vb + 1.6); extra.push([q2[0], Y, q2[1], Math.atan2(vx, vz) + i]); } } }
    // the station post at the city end, and the name board under the roof
    { const q = at(u0 + 1.2, v1 - 1.6); K.box(q[0], Y, q[1], 0.55, 3.3, 0.16, Math.atan2(vx, vz), BLUE); K.box(q[0], Y + 3.3, q[1], 0.55, 0.45, 0.16, Math.atan2(vx, vz), ORA); }
    { const um = (a0 + a1) / 2, [vf, hf] = sec(0.62); box(K, um - 3.1, um + 3.1, hf - 1.0, hf - 0.28, vf - 0.05, vf + 0.02, BLUE); boards.push({ pos: P3(um, hf - 0.64, vf + 0.06), yaw: Math.atan2(vx, vz), text: st.n + '   ' + pl.ref }); boards.push({ pos: P3(um, hf - 0.64, vf - 0.09), yaw: Math.atan2(-vx, -vz), text: st.n + '   ' + pl.ref });
      box(K, um + 5, um + 6.4, hf - 0.95, hf - 0.4, vf - 0.08, vf + 0.02, 0x16181a); box(K, um + 5.08, um + 6.32, hf - 0.88, hf - 0.47, vf + 0.02, vf + 0.04, 0xf2a51c); }      // the departures sign
    out.stations.push({ n: st.n, ref: pl.ref, at: c, y: Y, high });
  }
  const std = o => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide, ...o }); const m = K.mesh(std({}), 'busway stations'); scene.add(m);
  const gm = G.mesh(std({ roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.45, depthWrite: false }), 'busway station glass', false); scene.add(gm);
  // name boards: white letters, one line each, on one shared picture
  { const cv = document.createElement('canvas'), names = [...new Set(boards.map(b => b.text))]; cv.width = 512; cv.height = 64 * names.length; const g = cv.getContext('2d'); g.fillStyle = '#14336e'; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'center';
    names.forEach((t, i) => { let s = 40; do g.font = `bold ${s--}px "Helvetica Neue", Arial`; while (g.measureText(t).width > 490); g.fillText(t, 256, i * 64 + 34); });
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; const P = [], UV = [], I = [];
    boards.forEach(b => { const i = names.indexOf(b.text), o = P.length / 3, c = Math.cos(b.yaw), s = Math.sin(b.yaw); for (const [a, y, u, v] of [[-3, -0.34, 0, 1], [3, -0.34, 1, 1], [3, 0.34, 1, 0], [-3, 0.34, 0, 0]]) { P.push(b.pos[0] + c * a, b.pos[1] + y, b.pos[2] - s * a); UV.push(u, 1 - (i + v) / names.length); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); });
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); q.setIndex(I); q.computeVertexNormals(); const bm = new THREE.Mesh(q, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, toneMapped: false })); bm.name = 'busway name boards'; scene.add(bm); out.boards = bm; }
  return out;
}
