// Brisbane Airport: the control tower and the bridges that swing out to a parked plane.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { settle } from './device.js';
import { hAt } from './world.js';

const canvas = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return settle(t); };
const std = (o) => new THREE.MeshStandardMaterial(o);
const paint = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g; };
const box = (w, h, d, x, y, z, c) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c), cyl = (a, b, h, n, x, y, z, c) => paint(new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z), c);

export function buildTower(G, F) {      // 75 m: a pale concrete shaft that opens out under the control room
  const n = F.tower.length - 1; let x = 0, z = 0; for (let i = 0; i < n; i++) { x += F.tower[i][0] / n; z += F.tower[i][1] / n; }
  const T = new THREE.Group(); T.position.set(x, hAt(x, z), z); T.name = 'control tower';
  const shaft = new THREE.LatheGeometry([[5.2, 0], [4.6, 4], [4.2, 20], [4.1, 48], [4.6, 53], [6.4, 57.5], [8.1, 60], [8.1, 63.4], [7.7, 63.6], [7.7, 64]].map(q => new THREE.Vector2(...q)), 40);
  const parts = [paint(shaft, 0xd9d4c8), cyl(8.9, 8.9, 0.35, 40, 0, 64.1, 0, 0xc6c3ba), cyl(5.9, 5.9, 1.1, 32, 0, 64.8, 0, 0xe4e2da), cyl(7.4, 7.4, 0.5, 32, 0, 69.3, 0, 0xe9e7e0), cyl(6.6, 7.2, 0.5, 32, 0, 69.8, 0, 0xbfc0bd), cyl(1.6, 1.9, 1.5, 16, 0, 70.7, 0, 0xd0d0cc), cyl(0.07, 0.1, 5, 6, 0, 73.4, 0, 0x9a9a9a), cyl(0.05, 0.05, 3.4, 5, 2.6, 71.6, 1.2, 0x9a9a9a), cyl(0.05, 0.05, 3.4, 5, -2.2, 71.6, -1.9, 0x9a9a9a)];
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832; const p = new THREE.BoxGeometry(0.14, 4, 0.14).translate(0, 67.2, 0); p.rotateX(0); p.translate(Math.cos(a) * 6.25, 0, Math.sin(a) * 6.25); parts.push(paint(p, 0xdedcd4)); }
  for (let i = 0; i < 36; i++) { const a = i / 36 * 6.2832; parts.push(box(0.05, 1.1, 0.05, Math.cos(a) * 8.7, 64.8, Math.sin(a) * 8.7, 0x8d9092)); }
  for (const y of [64.85, 65.35]) parts.push(paint(new THREE.TorusGeometry(8.7, 0.04, 5, 48).rotateX(Math.PI / 2).translate(0, y, 0), 0x8d9092));
  for (let y = 8; y < 52; y += 6) parts.push(box(0.3, 2, 1.1, 4.2, y, 0, 0x3a4550));      // stair windows up one side
  parts.push(box(15, 4.4, 10, 9, 2.2, 5, 0xcfcac0), box(15.4, 0.4, 10.4, 9, 4.5, 5, 0x9ea2a3), box(15.1, 1.4, 8, 9, 2.4, 5, 0x35424d));
  const body = new THREE.Mesh(mergeGeometries(parts.map(g => { g.deleteAttribute('uv'); return g; })), std({ vertexColors: true, roughness: 0.85 })); body.castShadow = body.receiveShadow = true; T.add(body);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(6.9, 5.9, 3.9, 16, 1, true).translate(0, 67.2, 0), std({ color: 0x16333a, roughness: 0.08, metalness: 0.65, transparent: true, opacity: 0.82, emissive: 0x4fa08c, emissiveIntensity: 0 })), low = new THREE.Mesh(new THREE.CylinderGeometry(8.15, 8.15, 1.5, 40, 1, true).translate(0, 61.8, 0), std({ color: 0x1b2d38, roughness: 0.1, metalness: 0.6, emissive: 0xffd9a0, emissiveIntensity: 0 })); T.add(glass, low);
  const red = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6).translate(0, 76, 0), new THREE.MeshBasicMaterial({ color: 0x330000 })); T.add(red); G.add(T);
  return { update(night, t) { glass.material.emissiveIntensity = 0.22 * night; low.material.emissiveIntensity = 0.7 * night; red.material.color.setRGB(0.25 + 5 * night * (Math.sin(t * 2.6) > 0.3 ? 1 : 0.06), 0, 0); } };
}

const FLOOR = 4.6, W = 3, H = 2.75;      // floor of the waiting rooms above the ground
export function buildBridges(G, F) {      // each bridge: a round room at the terminal end, an inner tunnel, an outer tunnel that slides over it, legs on wheels and a cab
  const side = canvas(512, 128, (g, w, h) => { g.fillStyle = '#e3e6e8'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 16) { g.fillStyle = 'rgba(60,70,80,.16)'; g.fillRect(x, 0, 3, h); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x + 4, 0, 2, h); } g.fillStyle = '#b9bfc4'; g.fillRect(0, 0, w, 8); g.fillRect(0, h - 12, w, 12); for (let x = 22; x < w; x += 128) { g.fillStyle = '#26323d'; g.fillRect(x, 34, 84, 40); g.fillStyle = 'rgba(160,200,220,.25)'; g.fillRect(x + 4, 38, 30, 32); } });
  const glow = canvas(512, 128, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffe2b0'; for (let x = 22; x < w; x += 128) g.fillRect(x, 34, 84, 40); });
  const skin = std({ map: side, roughness: 0.6, metalness: 0.15, emissiveMap: glow, emissive: 0xffffff, emissiveIntensity: 0 }), roof = std({ color: 0xb4babf, roughness: 0.7 }), plain = std({ vertexColors: true, roughness: 0.7 });
  const n = F.bridges.length, unit = () => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0.5);      // along +z from the terminal
  const inst = (g, m, c = n) => { const q = new THREE.InstancedMesh(g, m, c); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; q.name = 'airport small'; G.add(q); return q; };
  const M6 = [skin, skin, roof, roof, skin, skin], inner = inst(unit(), M6), outer = inst(unit(), M6);
  const room = inst(mergeGeometries([cyl(2.3, 2.3, 3.1, 18, 0, FLOOR + 1.4, 0, 0xd5d9dc), cyl(2.5, 2.5, 0.25, 18, 0, FLOOR + 3, 0, 0xa5abb0), cyl(0.5, 0.65, FLOOR, 10, 0, FLOOR / 2, 0, 0xa8adb0)]), plain);
  const legs = inst(mergeGeometries([box(0.34, 4.3, 0.34, -1.75, 2.5, 0, 0xc9ccce), box(0.34, 4.3, 0.34, 1.75, 2.5, 0, 0xc9ccce), box(3.9, 0.3, 0.4, 0, 1.15, 0, 0x8e9498), cyl(0.5, 0.5, 0.4, 12, 0, 0, 0, 0x1b1c1e).rotateZ(Math.PI / 2).translate(-0.8, 0.5, 0), cyl(0.5, 0.5, 0.4, 12, 0, 0, 0, 0x1b1c1e).rotateZ(Math.PI / 2).translate(0.8, 0.5, 0), box(2.2, 0.5, 0.7, 0, 0.8, 0, 0xe0a41a)]), plain);
  const cab = inst(mergeGeometries([cyl(2, 2, 3, 14, 0, 1.45, 0, 0xd5d9dc), box(3.3, 2.9, 1.8, 0, 1.45, 1.6, 0xbfc5c9), box(3.5, 2.7, 0.5, 0, 1.4, 2.6, 0x24272a), box(0.1, 0.9, 1.1, 1.7, 1.7, 1.5, 0x26323d), box(0.1, 0.9, 1.1, -1.7, 1.7, 1.5, 0x26323d), box(0.9, 0.1, 2.6, 2.4, 0, -0.6, 0x9a9fa3)]), plain);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), q2 = new THREE.Quaternion(), hide = new THREE.Matrix4().makeScale(0, 0, 0);
  const at = new Map(), B_ = F.bridges.map(([line, stand], i) => {
    const a = line[line.length - 2], b = line[line.length - 1], y = hAt(a[0], a[1]), L = Math.max(8, Math.hypot(b[0] - a[0], b[1] - a[1])); p.set(a[0], y, a[1]); room.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z)); const o = { a: new THREE.Vector3(a[0], y, a[1]), b: new THREE.Vector3(b[0], y, b[1]), L, stand, k: 0, door: null }; if (stand >= 0) at.set(stand, o);
    // corridor fixed to the building before the round room
    o.fixed = line.slice(0, -1); return o; });
  { const g = []; for (const o of B_) for (let i = 1; i < o.fixed.length; i++) { const a = o.fixed[i - 1], b = o.fixed[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.5) continue; g.push(new THREE.BoxGeometry(W, H + 0.2, L).translate(0, FLOOR + H / 2, L / 2).rotateY(Math.atan2(b[0] - a[0], b[1] - a[1])).translate(a[0], hAt(a[0], a[1]), a[1])); } if (g.length) { const M = new THREE.Mesh(mergeGeometries(g), skin); M.castShadow = M.receiveShadow = true; G.add(M); } }
  const set = (i, k) => {      // k = 0 pulled back, 1 against the plane
    const o = B_[i], rest = Math.min(o.L, 13); A.copy(o.a); B.copy(o.b).sub(o.a).normalize().multiplyScalar(rest).add(o.a); B.y += FLOOR;
    if (o.door) B.lerp(o.door.p, THREE.MathUtils.smoothstep(k, 0, 1)); A.y += FLOOR; D.subVectors(B, A); const L = D.length(), yaw = Math.atan2(D.x, D.z), pitch = -Math.asin(D.y / L); q.setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')); const half = Math.min(rest - 3, L * 0.62);
    inner.setMatrixAt(i, m.compose(A, q, s.set(W - 0.35, H - 0.25, half))); p.copy(D).multiplyScalar((L - Math.max(half, L * 0.5)) / L).add(A); outer.setMatrixAt(i, m.compose(p, q, s.set(W, H, Math.max(half, L * 0.5) - 1.5)));
    p.copy(D).multiplyScalar(0.8).add(A); const gy = hAt(p.x, p.z); q2.setFromAxisAngle(UP, yaw); legs.setMatrixAt(i, m.compose(p.setY(gy + 0.1), q2, s.set(1, Math.max(0.6, (A.y + D.y * 0.8 - gy) / 4.6), 1)));
    const face = o.door ? yaw + THREE.MathUtils.clamp(THREE.MathUtils.euclideanModulo(o.door.yaw - yaw + Math.PI, Math.PI * 2) - Math.PI, -1.6, 1.6) * k : yaw; q2.setFromAxisAngle(UP, face); p.copy(B); p.x -= Math.sin(face) * 2.8; p.z -= Math.cos(face) * 2.8; cab.setMatrixAt(i, m.compose(p, q2, s.set(1, 1, 1)));
    for (const M of [inner, outer, legs, cab]) M.instanceMatrix.needsUpdate = true; };
  B_.forEach((o, i) => set(i, 0)); room.instanceMatrix.needsUpdate = true;
  return { at, list: B_,
    // the door of the plane on a stand (world place and the direction a person walks in), and how far the bridge has come: 0 to 1
    dock(stand, door, yaw, k) { const o = at.get(stand); if (!o) return; const i = B_.indexOf(o), far = door && Math.hypot(door.x - o.a.x, door.z - o.a.z); if (door && (far < 7 || far > 42)) k = 0, door = null; const key = door ? Math.round(k * 400) + ',' + door.x.toFixed(1) + door.z.toFixed(1) : 0; if (o.key === key) return; o.key = key; o.door = door ? { p: door.clone(), yaw } : null; set(i, door ? k : 0); },
    update(night) { skin.emissiveIntensity = 0.9 * night; } };
}
