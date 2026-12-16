// Places along the line to Petrie built one by one, laid out from the State's aerial photographs:
// the biscuit factory at Sunshine, the radio mast at Bald Hills, Strathpine Centre with its car park on the roof, the old Shire Hall,
// the piece of the old railway bridge kept in the park beside the North Pine River, and the university at Petrie.
import * as THREE from 'three';
import { hAt, nightGlow } from './world.js';
import { Kit, inPoly } from './tipkit.js';
import { LITE } from './device.js';
import { need } from './need.js';

const MAST = [-938, -15885], STANDBY = [[-1284, -16033], [-1346, -15833]], WARM = { c: 'retail', bm: 'plaster' };
const find = (S, x, z) => S.buildings.find(b => Math.abs(b.p[0][0] - x) < 520 && Math.abs(b.p[0][1] - z) < 520 && inPoly(b.p, x, z)), has = S => S.lines?.some(l => (l.id || l) === 'petrie');

// before the buildings are drawn: names, heights and walls as they are
export function prepNorth(S) {
  if (!has(S)) return; const set = (x, z, o) => { const b = find(S, x, z); if (b) Object.assign(b, o); return b; };
  S.trees = S.trees.filter(t => { const u = Math.abs(t[0] + 4686.5), v = Math.abs(t[1] + 19919); return !(u < 9 && v < 24); });      // the old bridge stands in the open
  set(3115, -9174, { n: 'Arnott\'s biscuit factory', c: 'industrial', h: 11, wc: '#e9e6dc', rs: 'flat', rc: '#e2e4e2' }); set(3022, -9242, { n: 'Arnott\'s warehouse', c: 'industrial', h: 10.5, wc: '#d9dcdb', rs: 'flat', rc: '#b9c0c4' });
  set(-3425, -16380, { n: 'Strathpine Centre', ...WARM, h: 8.4, wc: '#e6e0d2', rs: 'flat', rc: '#a9aaa6' });
  set(-3628, -16120, { n: 'Old Pine Rivers Shire Hall', c: 'public', h: 5, bm: 'wood', wc: '#efe6cc', rs: 'gabled', rc: '#c4c9cb' });
  set(-4483, -20386, { n: 'University, Petrie', c: 'school', h: 14, bm: 'glass', wc: '#b9c6cb', rs: 'flat', rc: '#f2f4f4' });
}

const house = (S, x, z) => need(S, 'buildings', find(S, x, z) || S.far?.buildings.find(b => inPoly(b.p, x, z)));
export function buildNorth(scene, S) {
  if (!has(S)) return; const K = new Kit(), N = new Kit(), R = new Kit(), STEEL = 0x9aa0a3, WH = 0xf2f1ea;
  const mast = (x, z, H, side, levels, wide) => {      // a three-sided lattice mast held up by wires
    const y = hAt(x, z), A = [0, 1, 2].map(k => [x + Math.cos(k * 2.0944 + 0.3) * side * 0.577, z + Math.sin(k * 2.0944 + 0.3) * side * 0.577]), st = side * (LITE ? 2.6 : 1.3);
    K.cone(x, y - 0.5, z, side * 1.1, side * 0.9, 1.6, 8, 0x9c9a92);
    for (const q of A) K.tube([[q[0], y + 1, q[1]], [q[0], y + H, q[1]]], 0.11, 4, STEEL);
    for (let h = 1, i = 0; h < H - st; h += st, i++) for (let k = 0; k < 3; k++) { const p = A[k], q = A[(k + 1) % 3]; K.tube([[p[0], y + h, p[1]], [q[0], y + h, q[1]]], 0.045, 3, STEEL); K.tube([[(i % 2 ? q : p)[0], y + h, (i % 2 ? q : p)[1]], [(i % 2 ? p : q)[0], y + h + st, (i % 2 ? p : q)[1]]], 0.045, 3, STEEL); }
    for (const f of levels) for (let k = 0; k < 3; k++) { const a = k * 2.0944 + 0.3, r = H * wide * (0.45 + f * 0.55), g = [x + Math.cos(a) * r, z + Math.sin(a) * r], yg = hAt(...g); K.tube([[x + Math.cos(a) * side * 0.6, y + H * f, z + Math.sin(a) * side * 0.6], [(x + g[0]) / 2, (y + H * f + yg) / 2 - H * 0.012, (z + g[1]) / 2], [g[0], yg, g[1]]], 0.035, 3, 0x6f7578); K.box(g[0], yg - 0.6, g[1], 1.6, 1.5, 1.6, a, 0x9c9a92); }
    for (const f of [0.34, 0.67, 1]) for (const q of A) R.cone(q[0], y + H * f, q[1], 0.28, 0.2, 0.55, 6, 0xff2a1c); return y;
  };
  {      // the radio mast at Bald Hills, 198 m high, with the wires of its top spread like a hat, two smaller masts and the old transmitter hut
    const [x, z] = MAST, y = mast(x, z, 198, 2.44, [0.22, 0.45, 0.68, 0.92], 0.62), top = y + 198; for (let k = 0; k < 8; k++) { const a = k / 8 * 6.28319, b = (k + 1) / 8 * 6.28319, p = q => [x + Math.cos(q) * 9, top - 1.2, z + Math.sin(q) * 9]; K.tube([[x, top, z], p(a)], 0.07, 3, STEEL); K.tube([p(a), p(b)], 0.05, 3, STEEL); }
    for (const q of STANDBY) mast(...q, 61, 0.9, [0.45, 0.92], 0.6);
    K.box(x + 14, y - 0.3, z + 9, 6, 3.6, 8, 0.3, 0xd9cba8); K.box(x + 14, y + 3.3, z + 9, 6.8, 0.3, 8.8, 0.3, 0x8f959a); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.785, b = a + Math.PI / 2, p = [x + Math.cos(a) * 7, z + Math.sin(a) * 7], q = [x + Math.cos(b) * 7, z + Math.sin(b) * 7]; for (const h of [0.6, 1.2, 1.8]) K.tube([[p[0], hAt(...p) + h, p[1]], [q[0], hAt(...q) + h, q[1]]], 0.03, 3, STEEL); }
  }
  {      // Strathpine Centre: the bays and cars on its roof, the skylights and the plant rooms
    const b = house(S, -3425, -16380); if (b) {
      const cx = b.p.map(q => q[0]), cz = b.p.map(q => q[1]), y = hAt(-3425, -16380) + (b.h || 8) + 0.1, yaw = 0.22, ux = Math.sin(yaw), uz = Math.cos(yaw), box = [[-3462, -16476, -3250, -16270], [-3560, -16345, -3440, -16262]];      // where the parking decks are
      const tall = [[-3505, -16412, 46, 62, 5], [-3497, -16372, 78, 34, 4], [-3350, -16486, 112, 14, 5], [-3462, -16352, 14, 9, 3.6], [-3352, -16352, 30, 16, 4.5], [-3318, -16425, 22, 9, 3.2], [-3400, -16370, 11, 11, 3]];
      for (const [x, z, w, d, h] of tall) if (inPoly(b.p, x, z)) { K.box(x, y, z, w, h, d, yaw, 0xdcdad2); K.box(x, y + h, z, w + 0.8, 0.35, d + 0.8, yaw, 0xc3c6c6); }
      const busy = (x, z) => tall.some(([a, c, w, d]) => Math.hypot(x - a, z - c) < Math.max(w, d) / 2 + 4 && Math.abs((x - a) * uz - (z - c) * ux) < w / 2 + 3.5 && Math.abs((x - a) * ux + (z - c) * uz) < d / 2 + 3.5), CAR = [0xf2f2f0, 0xd9dcde, 0x2b2f33, 0x8f969b, 0xb8242a, 0x24508f, 0xe8e6df, 0x555c62]; let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
      const mx = (Math.min(...cx) + Math.max(...cx)) / 2, mz = (Math.min(...cz) + Math.max(...cz)) / 2;
      for (let r = -14; r <= 14; r++) for (let i = -60; i <= 60; i++) for (const e of [-1, 1]) {      // double rows 16 m apart
        const a = r * 16 + e * 2.6, u = i * 2.6, x = mx + uz * u + ux * a, z = mz - ux * u + uz * a; if (!box.some(q => x > q[0] && x < q[2] && z > q[1] && z < q[3]) || busy(x, z)) continue;
        if (![[4, 0], [-4, 0], [0, 4], [0, -4]].every(([p, q]) => inPoly(b.p, x + p, z + q))) continue;
        const L = [x + uz * 1.3, z - ux * 1.3]; K.box(L[0], y, L[1], 0.1, 0.02, 4.8, yaw, 0xf2f2ee); if (rnd() < 0.5) { const c = CAR[rnd() * CAR.length | 0], o = e * 0.35; K.box(x, y + 0.28, z, 1.8, 0.62, 4.4, yaw, c); K.box(x + ux * o, y + 0.9, z + uz * o, 1.6, 0.55, 2.3, yaw, 0x23292e); K.box(x + ux * o, y + 1.4, z + uz * o, 1.45, 0.07, 1.9, yaw, c); }
      }
      for (let i = 0; i < b.p.length; i++) { const p = b.p[i], q = b.p[(i + 1) % b.p.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > 1) K.box((p[0] + q[0]) / 2, y - 0.1, (p[1] + q[1]) / 2, 0.3, 1.15, l, Math.atan2(q[0] - p[0], q[1] - p[1]), 0xe6e0d2); }
    }
  }
  {      // the old Shire Hall: four ventilators along the ridge, a white verandah to the road
    const x = -3628, z = -16119, y = hAt(x, z), yaw = 1.795, c = Math.cos(yaw), s = Math.sin(yaw), o = (u, v) => [x + u * c + v * s, z - u * s + v * c]; for (let i = 0; i < 4; i++) { const q = o(0, -9 + i * 6); K.box(q[0], y + 6.6, q[1], 0.9, 1.3, 0.9, yaw, WH); K.cone(q[0], y + 7.9, q[1], 0.85, 0.1, 0.7, 4, 0xa9aeb1); }
  }
  {      // a span of the old bridge of 1913, kept in the park beside the new one: two riveted girders joined by cross beams, on its stone pier
    const x = -4686.5, z = -19919, yaw = 0.07, y = hAt(x, z), c = Math.cos(yaw), s = Math.sin(yaw), o = (u, v) => [x + u * c + v * s, z - u * s + v * c], OLD = 0x5f4a3f, L = 38; for (const u of [-1.9, 1.9]) { const q = o(u, 0); K.box(q[0], y + 1.1, q[1], 0.08, 2.4, L, yaw, OLD); for (const h of [1.05, 3.45]) K.box(q[0], y + h, q[1], 0.55, 0.1, L, yaw, 0x6e5749); for (let v = -L / 2; v <= L / 2; v += 1.9) { const e = o(u, v); K.box(e[0], y + 1.15, e[1], 0.34, 2.3, 0.07, yaw, 0x6e5749); } }
    for (let v = -L / 2 + 0.5; v <= L / 2; v += 2.4) { const e = o(0, v); K.box(e[0], y + 2, e[1], 3.8, 0.4, 0.25, yaw, OLD); } for (const v of [-L / 2 + 1, 0, L / 2 - 1]) { const e = o(0, v); K.box(e[0], y - 0.5, e[1], 5.4, 1.6, 1.4, yaw, 0xa39c8c); }
  }
  {      // the university: a white roof shaped like a kite that reaches out over the glass walls, with fins of timber
    const b = house(S, -4483, -20386); if (b) { const y = hAt(-4483, -20386) + 14, P = [[-4477, -20448], [-4439, -20412], [-4476, -20311], [-4545, -20372]], g = (f, m = [-4486, -20386]) => P.map(q => [m[0] + (q[0] - m[0]) * f, m[1] + (q[1] - m[1]) * f]); K.prism(g(1), y - 0.2, y + 0.9, 0xf6f7f6); K.prism(g(0.5), y + 0.9, y + 3.4, 0xe9ecec, 0xfafbfa);
      for (let i = 0; i < b.p.length; i++) { const p = b.p[i], q = b.p[(i + 1) % b.p.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), yw = Math.atan2(q[0] - p[0], q[1] - p[1]), y0 = y - 14; for (let d = 1; d < l; d += LITE ? 4 : 2) K.box(p[0] + (q[0] - p[0]) * d / l, y0 + 4.2, p[1] + (q[1] - p[1]) * d / l, 0.7, 9.6, 0.14, yw, 0xa9794c); K.box((p[0] + q[0]) / 2, y0 + 3.9, (p[1] + q[1]) / 2, 0.9, 0.4, l, yw, WH); K.box((p[0] + q[0]) / 2, y0 + 8.8, (p[1] + q[1]) / 2, 0.8, 0.3, l, yw, WH); } }
  }
  {      // the factory at Sunshine: ovens' pipes on the roof and the tall flour room
    const y = hAt(3115, -9174) + 11; for (let i = 0; i < 26; i++) { const u = (i * 37 % 100) / 100, v = (i * 61 % 100) / 100, x = 3082 + u * 42 - v * 4, z = -9255 + v * 72, h = 2 + (i * 13 % 7) * 0.6; K.tube([[x, y, z], [x, y + h, z]], 0.28, 6, 0xd9dcdd); K.cone(x, y + h, z, 0.5, 0.2, 0.4, 6, 0xb9bec1); } K.box(3126, y - 1, -9347, 18, 13, 15, 0.16, 0xe4e6e4); K.box(3126, y + 12, -9347, 18.6, 0.5, 15.6, 0.16, 0xc9cdce); for (const [x, z] of [[3180, -9300], [3184, -9285], [3188, -9270]]) { const g = hAt(x + 12, z); K.cone(x + 12, g - 0.5, z, 3, 3, 13, 14, 0xe9ebea); K.cone(x + 12, g + 12.5, z, 3, 0.3, 1.2, 14, 0xc9cdce); }
  }
  const mat = o => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, ...o }), red = mat({ emissive: 0xff2a1c, emissiveIntensity: 0.25 }); nightGlow.push([red, 4]);
  const root = new THREE.Group(); root.name = 'northside'; root.add(K.mesh(mat({}), 'northside solid')); if (N.p.length) root.add(N.mesh(mat({}), 'northside extra', false)); root.add(R.mesh(red, 'northside lamps', false)); scene.add(root); return root;
}
