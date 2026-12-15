// Deception Bay: shallow, muddy water over the flats along the shore, the creeks that run into it with their mangroves,
// boats fishing at anchor and trolling, a prawn trawler, small boats on moorings, crab pot floats, and the beacons of the boat ramp channels.
// Where everything stands comes from data/decbay.json (made by tools/make_decbay.py).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hAt } from './world.js';
import { inPoly } from './tipkit.js';
import { loadBoats, boatMaterial, hullOf } from './boatkit.js';

const BOX = [250, -32400, 7450, -27300], WY = 0.25, WIND = 2.2;
const sm = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
const paint = (g, hex) => { g = g.index ? g.toNonIndexed() : g; const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };

export function buildDecBay(APP) {
  const { scene, camera, hooks, env } = APP, K = APP.decbay = { state: 'off', boats: [] }; let J = null, G = null, tk = 0, clock = 0, floats = null, lamps = [], sets = null, folk = null;
  const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
  // ---- the muddy shallows: a thin layer just over the water, mud-coloured on the flats by the shore and clearing further out
  function mud() {
    const [x0, z0, x1, z1] = J.box, C = 50, nx = Math.round((x1 - x0) / C), nz = Math.round((z1 - z0) / C), SP = [];
    for (const l of J.shore) for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 25)); for (let k = 0; k < n; k++) SP.push(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n); }
    const D = new Float32Array((nx + 1) * (nz + 1)), pos = [], rgba = [], idx = [], at = new Int32Array(D.length).fill(-1), mudA = new THREE.Color(0x93856c), mudB = new THREE.Color(0x6e6a58), turA = new THREE.Color(0x7d7b5c), turB = new THREE.Color(0x66786a), bankC = new THREE.Color(0x9a8d70), c = new THREE.Color(), t = new THREE.Color();
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + i * C, z = z0 + j * C; let m = 1e18; for (let k = 0; k < SP.length; k += 2) { const dx = SP[k] - x, dz = SP[k + 1] - z, d = dx * dx + dz * dz; if (d < m) m = d; } D[j * (nx + 1) + i] = inPoly(J.bay, x, z) ? Math.sqrt(m) : -Math.sqrt(m); }
    const vert = (i, j) => { const o = j * (nx + 1) + i; if (at[o] >= 0) return at[o]; const x = x0 + i * C, z = z0 + j * C, d = Math.max(0, D[o]), n = noise(x / 110, z / 110) * 0.6 + noise(x / 27, z / 27) * 0.4, flat = 1 - sm(d, 40, 330 + 260 * (n - 0.5)), bank = sm(noise(x / 270 + 9, z / 270), 0.6, 0.8) * (1 - sm(d, 1000, 2200)) * (1 - flat), edge = sm(Math.min(x - x0, x1 - x, z - z0, z1 - z), 0, 450);
      c.copy(turA).lerp(turB, sm(d, 200, 2200)); c.lerp(bankC, bank * 0.8); t.copy(mudA).lerp(mudB, n); c.lerp(t, flat); pos.push(x, WY + 0.05, z); rgba.push(c.r, c.g, c.b, (flat * 0.93 + (1 - flat) * (0.3 + 0.42 * (1 - sm(d, 300, 2600)) + 0.25 * bank)) * edge); return at[o] = pos.length / 3 - 1; };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const o = j * (nx + 1) + i; if (Math.max(D[o], D[o + 1], D[o + nx + 1], D[o + nx + 2]) < -70) continue; const a = vert(i, j), b = vert(i + 1, j), d = vert(i, j + 1), e = vert(i + 1, j + 1); idx.push(a, d, b, b, d, e); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(rgba, 4)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((v, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false })); m.name = 'deception bay shallows'; m.renderOrder = 6; m.matrixAutoUpdate = false; G.add(m);
  }
  // ---- the creeks: a band of muddy water on a wider band of mud bank, lying on the ground; mangroves along the tidal reaches
  function creeks() {
    const Pp = [], Cc = [], I = [], band = (p, extra, hex, lift) => { col.setHex(hex); const o0 = Pp.length / 3; for (let i = 0; i < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, w = p[i][2] + extra; for (const s of [-1, 1]) { const x = p[i][0] + nx * w / 2 * s, z = p[i][1] + nz * w / 2 * s; Pp.push(x, Math.max(hAt(x, z), WY) + lift, z); Cc.push(col.r, col.g, col.b); } if (i) { const o = o0 + i * 2; I.push(o - 2, o - 1, o, o, o - 1, o + 1); } } };
    const bush = [];
    for (const c of J.creeks) { band(c.p, c.k === 's' ? 2.4 : 1.2, 0x6f6450, 0.1); band(c.p, 0, c.t ? 0x3d5247 : 0x35483e, 0.17);
      if (c.t) c.p.forEach((q, i) => { if (q[3] > 520 || i % 2 || !i || i === c.p.length - 1) return; const a = c.p[i - 1], b = c.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; for (const s of [-1, 1]) for (let k = 0; k < 5; k++) { const r = hash(q[0] + s * 3 + k, q[1] - k * 7), r2 = hash(q[1] + k, q[0] * s), o = q[2] / 2 + 0.6 + r * 6 + k * 0.6; bush.push([q[0] + nx * o * s + (r2 - 0.5) * 6, q[1] + nz * o * s + (r - 0.5) * 6, 0.8 + r2 * 1.3, r]); } }); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Pp, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.setIndex(I); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.name = 'deception bay creeks'; m.receiveShadow = true; m.matrixAutoUpdate = false; G.add(m);
    if (bush.length) { const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ flatShading: true }), bush.length); bush.forEach(([x, z, r, u], i) => { im.setMatrixAt(i, M.compose(P.set(x, Math.max(hAt(x, z), WY) + r * 0.5, z), Q.setFromEuler(E.set(0, u * 6.28, 0)), S.set(r * (1.3 + u * 0.5), r * 0.9, r * (1.5 - u * 0.4)))); im.setColorAt(i, col.setHex(0x4a6b3a).lerp(new THREE.Color(0x6f8f48), u)); }); S.set(1, 1, 1); im.name = 'deception bay mangroves'; im.castShadow = true; im.matrixAutoUpdate = false; G.add(im); K.mangroves = bush.length; }
  }
  // ---- beacons: piles with a top mark. Red cans and green cones line the ramp channels, yellow crosses mark the edge of the closed water, black and yellow piles stand off the shoals
  function beacons() {
    const parts = [], lit = { r: [], g: [], y: [], w: [] }, mv = (g, x, y, z) => g.translate(x, y, z), cyl = (r, h) => new THREE.CylinderGeometry(r, r * 1.15, h, 8), cone = up => { const g = new THREE.ConeGeometry(0.42, 0.8, 10); if (!up) g.rotateX(Math.PI); return g; };
    for (const [x, z, k, on] of J.beacons) {
      const top = WY + 5.2, hex = { r: 0xb3261e, g: 0x1f7a3d, y: 0xe0b21c }[k];
      if (hex) parts.push(paint(mv(cyl(0.16, 7.6), x, top - 3.8, z), hex)); else { parts.push(paint(mv(cyl(0.2, 3.8), x, top - 1.9, z), k === 'n' ? 0x16181a : 0xe0b21c)); parts.push(paint(mv(cyl(0.22, 3.8), x, top - 5.7, z), k === 'n' ? 0xe0b21c : 0x16181a)); }
      if (k === 'r') parts.push(paint(mv(new THREE.CylinderGeometry(0.42, 0.42, 0.8, 10), x, top + 0.5, z), hex));
      else if (k === 'g') parts.push(paint(mv(cone(true), x, top + 0.5, z), hex));
      else if (k === 'y') for (const s of [-1, 1]) parts.push(paint(mv(new THREE.BoxGeometry(1.1, 0.14, 0.14).rotateZ(s * Math.PI / 4), x, top + 0.55, z), hex));
      else for (const o of [0.5, 1.4]) parts.push(paint(mv(cone(k === 'n'), x, top + o, z), 0x16181a));
      if (on) lit[hex ? k : 'w'].push([x, top + (hex ? 1.15 : 2.05), z]);
    }
    const m = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })); m.name = 'deception bay beacons'; m.castShadow = true; m.matrixAutoUpdate = false; G.add(m);
    for (const k in lit) { if (!lit[k].length) continue; const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.26, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), lit[k].length); lit[k].forEach((p, i) => im.setMatrixAt(i, M.makeTranslation(p[0], p[1], p[2]))); im.name = 'deception bay lamps'; im.matrixAutoUpdate = false; im.frustumCulled = false; G.add(im); lamps.push({ im, hue: { r: [9, 0.5, 0.3], g: [0.4, 8, 1.6], y: [8, 6, 0.6], w: [8, 8, 7] }[k], period: { r: 3, g: 3, y: 2.4, w: 1 }[k], dim: { r: 0x4a1410, g: 0x103a1c, y: 0x5a4a10, w: 0x55554e }[k] }); }
  }
  // ---- crab pot floats and mooring buoys, bobbing
  function makeFloats() {
    const L = [...J.pots.map(([x, z, c]) => [x, z, 0.2, [0xf2f0e8, 0xe8641e, 0xe8c81e][c]]), ...J.moor.map(([x, z], i) => [x, z, 0.36, i % 3 ? 0xf0562e : 0xf2f0e8])];
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ roughness: 0.5 }), L.length); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); L.forEach((q, i) => im.setColorAt(i, col.setHex(q[3]))); im.name = 'deception bay floats'; im.matrixAutoUpdate = false; im.frustumCulled = false; G.add(im); floats = { im, L };
  }
  // ---- boats: on moorings (swinging to the wind), at anchor with people fishing, trolling in slow rounds, and one trawler working
  async function makeBoats() {
    const geos = await loadBoats(), B = K.boats, LEN = { tinny: 4.6, fish: 7, canopy: 4.6, moored_yacht: 11.8, trawler_ochre: 18 };
    J.moor.forEach(([x, z, , kind], i) => { const id = kind === 'yacht' ? 'moored_yacht' : kind; B.push({ id, mode: 'moor', x, z, u: i * 1.7 + 0.3, ph: hash(x, z) * 6.28 }); });
    J.fish.forEach(([x, z, yaw, crew], i) => B.push({ id: i % 4 === 3 ? 'canopy' : 'tinny', mode: 'fish', x, z, yaw, crew, u: i * 2.3 + 0.9, ph: hash(z, x) * 6.28 }));
    J.troll.forEach(([x, z, r], i) => B.push({ id: i % 2 ? 'fish' : 'tinny', mode: 'troll', x, z, r, v: 2.1, crew: 1, u: i * 3.1 + 0.5, ph: i * 2.1 }));
    if (J.trawl) B.push({ id: 'trawler_ochre', mode: 'troll', x: J.trawl[0], z: J.trawl[1], r: J.trawl[2], v: 1.5, crew: 0, u: 7.7, ph: 1 });
    sets = new Map(); for (const b of B) { let s = sets.get(b.id); if (!s) sets.set(b.id, s = { list: [] }); b.i = s.list.length; s.list.push(b); b.len = LEN[b.id]; }
    for (const [id, s] of sets) { const g = geos.get(id); if (!g) { s.im = null; continue; } const im = new THREE.InstancedMesh(g, boatMaterial(), s.list.length); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); s.list.forEach((b, i) => im.setColorAt(i, id === 'tinny' ? col.setHex([0xb9c0c4, 0xaab2b6, 0xc8cdd0, 0x8fa3ad][i % 4]) : hullOf(b.u))); im.castShadow = true; im.receiveShadow = true; im.name = 'deception bay boats'; im.matrixAutoUpdate = false; im.frustumCulled = false; G.add(im); s.im = im; }
    // the people fishing: a seated figure with a hat, holding a rod out over the side
    const crew = []; for (const b of B) for (let k = 0; k < (b.crew || 0); k++) crew.push({ b, z: b.mode === 'troll' ? -b.len * 0.3 : (k ? b.len * 0.12 : -b.len * 0.28), turn: b.mode === 'troll' ? Math.PI : (k ? -1 : 1) * (1.35 + hash(b.x, k) * 0.5), shirt: [0x2f6fa8, 0xd8732c, 0xe8e2d0, 0x7a2430, 0x3a7d5a, 0xe2b63a, 0x44484e][(b.i * 3 + k * 5 + (b.x | 0)) % 7] });
    if (crew.length) {
      const body = paint(new THREE.BoxGeometry(0.38, 0.52, 0.3).translate(0, 0.52, 0), 0xffffff), rest = mergeGeometries([paint(new THREE.SphereGeometry(0.115, 8, 6).translate(0, 0.9, 0), 0xd2a27c), paint(new THREE.CylinderGeometry(0.21, 0.23, 0.05, 10).translate(0, 0.99, 0), 0xcdbb8a), paint(new THREE.BoxGeometry(0.34, 0.16, 0.42).translate(0, 0.3, 0.2), 0x39424e), paint(new THREE.CylinderGeometry(0.012, 0.02, 2.5, 5).rotateX(1.05).translate(0, 1.2, 1.25), 0x2a2c2e)]);
      const a = new THREE.InstancedMesh(body, new THREE.MeshLambertMaterial({ vertexColors: true }), crew.length), r = new THREE.InstancedMesh(rest, new THREE.MeshLambertMaterial({ vertexColors: true }), crew.length); crew.forEach((c, i) => a.setColorAt(i, col.setHex(c.shirt)));
      for (const m of [a, r]) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.name = 'deception bay people'; m.matrixAutoUpdate = false; m.frustumCulled = false; m.castShadow = true; G.add(m); } folk = { a, r, crew };
    }
    move(0, true);
  }
  const boatAt = (b, out) => {      // where a boat is now and which way it points
    const bob = Math.sin(clock * 1.1 + b.ph) * 0.035; let x = b.x, z = b.z, yaw, roll = Math.sin(clock * 0.9 + b.ph * 2) * 0.035, pitch = Math.sin(clock * 0.7 + b.ph) * 0.02;
    if (b.mode === 'moor') { yaw = WIND + Math.sin(clock * 0.13 + b.ph) * 0.22; x -= Math.sin(yaw) * b.len * 0.75; z -= Math.cos(yaw) * b.len * 0.75; }
    else if (b.mode === 'fish') yaw = b.yaw + Math.sin(clock * 0.11 + b.ph) * 0.3;
    else { const a = clock * b.v / b.r + b.ph; x += Math.cos(a) * b.r; z += Math.sin(a) * b.r; yaw = Math.atan2(-Math.sin(a), Math.cos(a)); roll *= 0.6; }
    return out.compose(P.set(x, WY + 0.02 + bob, z), Q.setFromEuler(E.set(pitch, yaw, roll)), S);
  };
  K.where = b => { boatAt(b, M); return [M.elements[12], M.elements[13], M.elements[14]]; };
  function move(dt, all) {
    if (sets) { for (const s of sets.values()) { if (!s.im) continue; for (const b of s.list) s.im.setMatrixAt(b.i, boatAt(b, M)); s.im.instanceMatrix.needsUpdate = true; }
      if (folk) { folk.crew.forEach((c, i) => { boatAt(c.b, M); M2.makeRotationY(c.turn).setPosition(0, 0.06, c.z); M.multiply(M2); folk.a.setMatrixAt(i, M); folk.r.setMatrixAt(i, M); }); folk.a.instanceMatrix.needsUpdate = folk.r.instanceMatrix.needsUpdate = true; } }
    if (floats) { floats.L.forEach((q, i) => floats.im.setMatrixAt(i, M.makeScale(q[2], q[2], q[2]).setPosition(q[0], WY + q[2] * 0.25 + Math.sin(clock * 1.3 + q[0]) * 0.03, q[1]))); floats.im.instanceMatrix.needsUpdate = true; }
    const n = env.night || 0; for (const l of lamps) { const on = n > 0.12 && (clock % l.period) < (l.period === 1 ? 0.5 : 0.6); if (on) l.im.material.color.setRGB(l.hue[0] * n, l.hue[1] * n, l.hue[2] * n); else l.im.material.color.setHex(l.dim); }
  }
  async function load() {
    K.state = 'loading';
    try { J = await (await fetch('data/decbay.json?v=' + (window.BTEL_V || ''))).json(); G = new THREE.Group(); G.name = 'deception bay'; G.matrixAutoUpdate = false; scene.add(G); mud(); creeks(); beacons(); makeFloats(); K.state = 'ready'; makeBoats().catch(e => console.warn('The boats of Deception Bay did not load.', e)); }
    catch (e) { K.state = 'failed'; console.error('Deception Bay not built', e); }
  }
  hooks.tick.push((sdt, dt) => {
    clock += sdt; if ((tk -= dt) <= 0) { tk = 0.3; const c = camera.position, d = Math.hypot(Math.max(0, BOX[0] - c.x, c.x - BOX[2]), Math.max(0, BOX[1] - c.z, c.z - BOX[3])); K.near = d < 2500 && c.y < 2500; if (d < 6000 && c.y < 6000 && K.state === 'off') load(); if (G) G.visible = d < 9000 && c.y < 9000; }
    if (K.state === 'ready' && G.visible && K.near) move(dt);
  });
  return K;
}
