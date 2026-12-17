// The inside of the cars, vans, trucks, buses and motorbikes, for sitting in them ("Go to a place").
// Frame: +z forward, +x to the left, y = 0 on the road, the middle of the vehicle at z = 0. The driver sits on the right.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// what the menu offers: [group, [model, name, kind of dashboard]]. Buses are drawn by buses.js and start with "bus:".
export const SEATS = [
  ['Cars', [['sedan', 'Family sedan', 'car'], ['hatch', 'Hatchback', 'car'], ['city_hatch', 'Small hatchback', 'car'], ['compact_hybrid', 'Small hybrid', 'car'], ['hybrid_liftback', 'Hybrid liftback', 'car'], ['ev_fastback', 'Electric sedan', 'ev'], ['ev_compact', 'Small electric car', 'ev'], ['ev_crossover', 'Electric SUV', 'ev'], ['performance_sedan', 'Performance sedan', 'sport'], ['sports_coupe', 'Sports car', 'sport'], ['supercar', 'Supercar', 'sport'], ['old_sedan', 'Old sedan', 'old'], ['old_hatch', 'Old hatchback', 'old'], ['taxi', 'Taxi', 'taxi'], ['rideshare', 'Ride-share car', 'car']]],
  ['SUVs, 4WDs and utes', [['suv', 'SUV', 'car'], ['suv_family', 'Seven-seat SUV', 'car'], ['suv_coupe', 'SUV coupe', 'sport'], ['outback_wagon', 'Outback wagon', 'car'], ['wagon4wd', '4WD wagon', 'four'], ['4wd_touring', 'Touring 4WD', 'four'], ['4wd_compact', 'Small 4WD', 'four'], ['ute_dualcab', 'Dual-cab ute', 'four'], ['ute_tray', 'Tray ute', 'work']]],
  ['Vans and trucks', [['van', 'Delivery van', 'van'], ['van_small', 'Small van', 'van'], ['truck_box', 'Box truck', 'truck'], ['truck_tipper', 'Tipper truck', 'truck'], ['truck_semi', 'Semi-trailer', 'truck'], ['truck_garbage', 'Garbage truck', 'truck'], ['truck_mixer', 'Concrete mixer', 'truck']]],
  ['Buses', [['bus:std', 'City bus', 'bus'], ['bus:bendy', 'Articulated bus', 'bus'], ['bus:glider', 'Blue CityGlider', 'bus'], ['bus:maroon', 'Maroon CityGlider', 'bus'], ['bus:metro', 'Brisbane Metro', 'metro']]],
  ['Emergency vehicles', [['police', 'Police car', 'police'], ['ambulance', 'Ambulance', 'ambo'], ['fire_engine', 'Fire engine', 'fire']]],
  ['Motorbikes', [['motorbike', 'Motorbike', 'bike'], ['motorbike_courier', 'Courier motorbike', 'bike']]],
];
export const seatOf = id => { for (const [, L] of SEATS) for (const q of L) if (q[0] === id) return q; return null; };

// wr: size of the steering wheel, tilt: 0 = upright wheel, cowl: from the eyes to the bottom of the windscreen, fwd: the driver sits this far behind the front end
const TYPE = {
  car: { wr: 0.185, tilt: 0.42, cowl: 1.28, trim: 0x3a3e43, dash: 0x2b2e32, seat: 0x2d3034, line: 0x9aa0a6, gauge: 'lcd', screen: [0.25, 0.15] },
  ev: { wr: 0.18, tilt: 0.4, cowl: 1.42, trim: 0xd9d8d3, dash: 0x2a2c2f, seat: 0xe4e2dc, line: 0x9b7a54, gauge: 'none', screen: [0.36, 0.22] },
  sport: { wr: 0.175, tilt: 0.34, cowl: 1.22, trim: 0x2a2c2f, dash: 0x222427, seat: 0x6d1514, line: 0xb3201c, gauge: 'rev', screen: [0.24, 0.11], low: true },
  old: { wr: 0.2, tilt: 0.5, cowl: 1.12, trim: 0x8f7d5f, dash: 0x4a3e2e, seat: 0x9a8562, line: 0xc9c2b2, gauge: 'old', screen: null },
  taxi: { wr: 0.185, tilt: 0.42, cowl: 1.28, trim: 0x3a3e43, dash: 0x2b2e32, seat: 0x26282b, line: 0x9aa0a6, gauge: 'dial', screen: [0.23, 0.14], meter: true },
  four: { wr: 0.19, tilt: 0.48, cowl: 1.15, trim: 0x3a3c3e, dash: 0x222426, seat: 0x4b463d, line: 0x8c9197, gauge: 'dial', screen: [0.23, 0.14], grip: true },
  work: { wr: 0.19, tilt: 0.48, cowl: 1.1, trim: 0x55585a, dash: 0x2c2e30, seat: 0x35383b, line: 0x6a6f74, gauge: 'dial', screen: null, grip: true },
  van: { wr: 0.2, tilt: 0.72, cowl: 1.18, trim: 0x55595d, dash: 0x26282b, seat: 0x34373b, line: 0x6f757a, gauge: 'dial', screen: [0.2, 0.12], fwd: 1.5 },
  truck: { wr: 0.235, tilt: 0.95, cowl: 0.98, trim: 0x6b6d6b, dash: 0x313437, seat: 0x3a4148, line: 0x7c8287, gauge: 'dial', screen: [0.18, 0.11], fwd: 1.3, big: true },
  police: { wr: 0.185, tilt: 0.42, cowl: 1.24, trim: 0x3a3e43, dash: 0x2b2e32, seat: 0x23262a, line: 0x9aa0a6, gauge: 'dial', screen: [0.25, 0.15], radio: true, laptop: true },
  ambo: { wr: 0.2, tilt: 0.72, cowl: 1.18, trim: 0x62676b, dash: 0x26282b, seat: 0x2d3237, line: 0x6f757a, gauge: 'dial', screen: [0.2, 0.12], fwd: 1.75, radio: true, siren: true },
  fire: { wr: 0.235, tilt: 0.95, cowl: 0.98, trim: 0x55585a, dash: 0x2a2d30, seat: 0x2b2e32, line: 0xb3201c, gauge: 'dial', screen: [0.2, 0.13], fwd: 1.4, big: true, radio: true, siren: true },
  bus: { wr: 0.25, tilt: 1.02, cowl: 1.05, trim: 0xa9adb0, dash: 0x2a2d31, seat: 0x1f4f8f, line: 0xf5b81c, gauge: 'dial', screen: [0.2, 0.13], fwd: 1.42, big: true, bus: true },
  metro: { wr: 0.24, tilt: 0.95, cowl: 1.15, trim: 0xc9cdd0, dash: 0x22262b, seat: 0x1d6a73, line: 0x3bb8b0, gauge: 'lcd', screen: [0.24, 0.15], fwd: 1.5, big: true, bus: true },
};
export const mat = (c, r = 0.8, m = 0, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, side: THREE.DoubleSide, emissive: c, emissiveIntensity: 0.09, ...o });
export function tools(g) {
  const add = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.frustumCulled = false; g.add(o); return o; };
  const rb = (m, w, h, d, x, y, z, r = 0.02, rx = 0, ry = 0, rz = 0) => add(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m, x, y, z, rx, ry, rz);
  const V = THREE.Vector3, bar = (m, a, b, w, h = w) => { const A = new V(...a), B = new V(...b), o = add(new THREE.BoxGeometry(w, h, A.distanceTo(B)), m); o.position.copy(A).add(B).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new V(0, 0, 1), B.sub(A).normalize()); return o; };
  const tube = (m, pts, r, n = 20) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new V(...p))), n, r, 8), m);
  const prof = (m, pts, w, x = 0) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(-p[0], p[1]))), e = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); e.translate(0, 0, -w / 2); e.rotateY(Math.PI / 2); return add(e, m, x); };      // a (z, y) outline pulled across the car
  return { add, rb, bar, tube, prof };
}
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { c, g: c.getContext('2d'), t, m: new THREE.MeshBasicMaterial({ map: t, toneMapped: false }) }; };
const face = (T, K, w, h, x, y, z, tilt) => { const o = T.add(new THREE.PlaneGeometry(w, h), K.m, x, y, z); o.rotation.set(-tilt, Math.PI, 0, 'YXZ'); return o; };      // a screen that looks back at the driver

// ---- the pictures on the dials and screens
function dial(g, x, y, r, v, max, step, label, old) {
  const A0 = 0.75 * Math.PI, A = q => A0 + q / max * 1.5 * Math.PI; g.fillStyle = old ? '#17150f' : '#0a0c0e'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.lineWidth = r * 0.035; g.strokeStyle = old ? '#b9ae93' : '#5c666e'; g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = old ? '#efe6cc' : '#e8eef2'; g.strokeStyle = g.fillStyle; g.font = `${Math.round(r * 0.17)}px Arial`;
  for (let q = 0; q <= max; q += step / 2) { const a = A(q), big = q % step === 0, c = Math.cos(a), s = Math.sin(a); g.lineWidth = big ? r * 0.03 : r * 0.014; g.beginPath(); g.moveTo(x + c * r * 0.92, y + s * r * 0.92); g.lineTo(x + c * r * (big ? 0.8 : 0.86), y + s * r * (big ? 0.8 : 0.86)); g.stroke(); if (big) g.fillText(q, x + c * r * 0.65, y + s * r * 0.65); }
  g.font = `${Math.round(r * 0.13)}px Arial`; g.fillText(label, x, y + r * 0.45); const a = A(Math.min(max, Math.max(0, v))); g.strokeStyle = old ? '#e0602a' : '#ff4a36'; g.lineWidth = r * 0.045; g.beginPath(); g.moveTo(x - Math.cos(a) * r * 0.15, y - Math.sin(a) * r * 0.15); g.lineTo(x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82); g.stroke(); g.fillStyle = '#22262a'; g.beginPath(); g.arc(x, y, r * 0.11, 0, 7); g.fill();
}
function drawGauge(K, kind, q) {
  const g = K.g, W = K.c.width, H = K.c.height; g.fillStyle = kind === 'old' ? '#2b251a' : '#050607'; g.fillRect(0, 0, W, H); const rev = q.rpm != null ? Math.min(6.9, q.rpm / 1000) : Math.min(6.4, 0.8 + (q.kmh % 24) / 24 * 1.7 + q.kmh / 60);
  if (kind === 'lcd') { g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f2f6f8'; g.font = 'bold 108px Arial'; g.fillText(q.kmh, W / 2, 108); g.font = '24px Arial'; g.fillStyle = '#93a3ae'; g.fillText('km/h', W / 2, 172); g.font = '26px Arial'; g.fillStyle = '#dfe6ea'; g.textAlign = 'left'; g.fillText(q.clock, 18, 30); g.fillText(q.temp, 18, 230); g.textAlign = 'right'; g.fillText(q.gear || 'D', W - 18, 30); g.strokeStyle = '#2d9fe0'; g.lineWidth = 10; g.beginPath(); g.arc(W / 2, 128, 112, 0.75 * Math.PI, (0.7501 + 1.5 * Math.min(1, q.kmh / 160)) * Math.PI); g.stroke(); }
  else if (kind === 'rev') { dial(g, W / 2, 128, 120, rev, 8, 1, 'x1000 rpm'); g.fillStyle = '#fff'; g.font = 'bold 46px Arial'; g.fillText(q.kmh, W / 2, 210); g.font = '22px Arial'; g.textAlign = 'left'; g.fillText(q.clock, 6, 18); g.textAlign = 'right'; g.fillText(q.temp, W - 6, 18); }
  else { dial(g, 130, 128, 116, rev, 7, 1, 'x1000 rpm', kind === 'old'); dial(g, W - 130, 128, 116, q.kmh, kind === 'old' ? 180 : 200, 20, 'km/h', kind === 'old'); g.textAlign = 'center'; g.fillStyle = '#cfd8dd'; g.font = '20px Arial'; if (kind !== 'old') { g.fillText(q.clock, W / 2, 22); g.fillText(q.temp, W / 2, 238); } }
  K.t.needsUpdate = true;
}
function drawScreen(K, q) {
  const g = K.g, W = K.c.width, H = K.c.height; g.fillStyle = '#0c1116'; g.fillRect(0, 0, W, H); g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#f1f5f7'; g.font = 'bold 40px Arial'; g.fillText(q.clock, 22, 36); g.textAlign = 'right'; g.font = '34px Arial'; g.fillText(q.temp, W - 22, 36);
  g.save(); g.beginPath(); g.rect(0, 70, W, H - 130); g.clip(); g.fillStyle = '#1c262c'; g.fillRect(0, 70, W, H - 130); const cx = W / 2, cy = 70 + (H - 130) * 0.66, s = 0.55, c0 = Math.cos(q.yaw), s0 = Math.sin(q.yaw); g.lineCap = 'round';
  for (const pass of [0, 1]) for (const r of q.roads || []) { g.lineWidth = Math.max(2, r.w * s) + (pass ? 0 : 3); g.strokeStyle = pass ? (r.big ? '#e0b24a' : '#8c9aa3') : '#10171b'; g.beginPath(); r.p.forEach((e, i) => { const dx = e[0] - q.x, dz = e[1] - q.z, X = cx - (dx * c0 - dz * s0) * s, Y = cy - (dx * s0 + dz * c0) * s; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.stroke(); }      // the streets around, with the way ahead at the top
  g.fillStyle = '#39a0ff'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy - 16); g.lineTo(cx + 11, cy + 11); g.lineTo(cx, cy + 5); g.lineTo(cx - 11, cy + 11); g.closePath(); g.fill(); g.stroke(); g.restore();
  g.textAlign = 'center'; g.fillStyle = '#f1f5f7'; g.font = 'bold 32px Arial'; g.fillText(q.place, W / 2, H - 30); K.t.needsUpdate = true;
}

// the inside of one vehicle
export function makeInside({ kind, L, W, H, colour }) {
  const g = new THREE.Group(), T = tools(g), P = mat(colour, 0.3, 0.25), K = mat(0x0f1012, 0.55), CH = mat(0xb9bec3, 0.3, 0.8); if (kind === 'bike') return bike(g, T, P, K, CH, H);
  const C = TYPE[kind] || TYPE.car, D = mat(C.dash, 0.85), R = mat(C.trim, 0.85), ST = mat(C.seat, 0.9), LN = mat(C.line, 0.45, 0.3), LI = mat(C.bus || C.big ? 0xb4b7b7 : kind === 'sport' ? 0x232528 : 0xbdbbb4, 0.95), dark = mat(0x17181a, 0.95);
  const big = C.big, floor = big ? (C.bus ? 0.72 : Math.min(1.25, H - 2.0)) : C.fwd ? 0.52 : 0.3 * (H / 1.45), ey = big ? (C.bus ? floor + 1.3 : Math.min(H - 0.45, floor + 1.22)) : C.fwd ? H * 0.8 : H * 0.79, roof = big ? (C.bus ? H - 0.25 : Math.min(H - 0.05, ey + 0.62)) : H - 0.06;
  const ez = C.fwd ? L / 2 - C.fwd : L * 0.035, cz = ez + C.cowl, hw = W / 2 - 0.06, dx = C.bus ? -hw + 0.62 : -W * 0.2, dt = ey - (big ? 0.5 : C.low ? 0.27 : 0.33), dz = ez + 0.66;      // dt: top of the dashboard
  // ---- the dashboard
  T.prof(D, [[cz + 0.04, dt + 0.03], [dz + 0.14, dt + 0.035], [dz + 0.04, dt + 0.01], [dz, dt - 0.05], [dz + 0.03, dt - 0.2], [dz + 0.12, dt - 0.4], [cz + 0.04, dt - 0.45]], hw * 2);
  T.rb(LN, hw * 2 - 0.06, 0.022, 0.02, 0, dt - 0.1, dz + 0.004, 0.008); T.rb(R, hw * 2 - 0.04, 0.2, 0.05, 0, dt - 0.25, dz + 0.07, 0.02, 0.16);
  const vent = (x, w = 0.13) => { T.rb(K, w, 0.07, 0.03, x, dt - 0.055, dz + 0.004, 0.012); for (let i = 0; i < 4; i++) T.rb(R, w - 0.02, 0.005, 0.02, x, dt - 0.079 + i * 0.016, dz - 0.008, 0.002, 0.5); T.rb(CH, 0.012, 0.016, 0.02, x, dt - 0.055, dz - 0.016, 0.004); };
  if (kind === 'ev') T.rb(K, hw * 2 - 0.1, 0.014, 0.02, 0, dt - 0.055, dz, 0.004); else { vent(hw - 0.12); vent(-hw + 0.12, 0.1); if (!C.bus) { vent(0.11, 0.1); vent(-0.02, 0.1); } }
  T.rb(K, 0.34, 0.006, 0.02, hw * 0.55, dt - 0.2, dz + 0.04, 0.002); T.rb(CH, 0.06, 0.014, 0.02, hw * 0.55, dt - 0.225, dz + 0.04, 0.004);      // the glove box
  // ---- the instruments in front of the driver
  const out = g.userData; let G = null, S = null;
  if (C.gauge !== 'none') { const one = C.gauge === 'lcd' || C.gauge === 'rev', cw = C.gauge === 'rev' ? 300 : one ? 384 : 512, w = C.gauge === 'rev' ? 0.22 : one ? 0.27 : 0.34, h = w * 256 / cw; G = canvas(cw, 256);
    const gy = dt + h * 0.5 - (big ? 0.05 : 0.07), gz = dz + 0.07; face(T, G, w, h, dx, gy, gz - 0.03, 0.22); T.rb(K, w + 0.05, h + 0.03, 0.03, dx, gy, gz - 0.008, 0.015, 0.22); T.rb(D, w + 0.08, 0.02, 0.15, dx, gy + h / 2 + 0.022, gz - 0.02, 0.01, 0.1); for (const s of [-1, 1]) T.rb(D, 0.02, h + 0.04, 0.12, dx + s * (w / 2 + 0.03), gy, gz - 0.005, 0.01, 0.1); }
  // ---- the screen in the middle
  const mx = C.bus ? dx + 0.42 : 0.045;
  if (C.screen) { const [w, h] = C.screen; S = canvas(512, Math.round(512 * h / w)); const y = dt + h * (big ? 0.45 : 0.32), z = dz - 0.01; face(T, S, w, h, mx, y, z - 0.013, 0.16); T.rb(K, w + 0.022, h + 0.022, 0.02, mx, y, z, 0.008, 0.16); }
  else { T.rb(K, 0.2, 0.06, 0.02, 0.045, dt - 0.15, dz + 0.02, 0.006); T.rb(mat(0x3d5a3c, 0.6, 0, { emissiveIntensity: 0.4 }), 0.1, 0.025, 0.01, 0.045, dt - 0.145, dz + 0.007, 0.003); for (const s of [-1, 1]) T.add(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 14), CH, 0.045 + s * 0.078, dt - 0.15, dz + 0.005, Math.PI / 2); }      // an old radio
  // ---- the column of switches, the gear lever and the box between the seats
  if (!C.bus) {
    T.rb(R, 0.26, 0.34, 0.12, 0.045, dt - 0.3, dz + 0.07, 0.03, 0.2); if (kind !== 'ev') for (const i of [-1, 0, 1]) { T.add(new THREE.CylinderGeometry(0.021, 0.023, 0.03, 18), K, 0.045 + i * 0.07, dt - 0.24, dz, Math.PI / 2); T.add(new THREE.CylinderGeometry(0.022, 0.022, 0.006, 18), CH, 0.045 + i * 0.07, dt - 0.24, dz + 0.008, Math.PI / 2); }
    for (let i = 0; i < 5; i++) T.rb(K, 0.03, 0.014, 0.012, -0.045 + i * 0.045, dt - 0.3, dz + 0.012, 0.004);
    const ch = big ? floor + 0.42 : floor + 0.27; T.rb(R, big ? 0.34 : 0.2, big ? 0.4 : 0.2, 0.95, 0.045, ch - (big ? 0.2 : 0.1), ez + 0.12, 0.04); T.rb(K, 0.13, 0.02, 0.2, 0.045, ch + 0.002, ez + 0.4, 0.008); T.add(new THREE.CylinderGeometry(0.008, 0.011, big ? 0.3 : 0.15, 10), CH, 0.045, ch + (big ? 0.15 : 0.07), ez + 0.4, 0.14); T.add(new THREE.SphereGeometry(big ? 0.032 : 0.025, 16, 12), K, 0.045, ch + (big ? 0.3 : 0.15), ez + 0.42);
    for (const i of [0, 1]) T.add(new THREE.CylinderGeometry(0.037, 0.034, 0.01, 20), K, 0.045, ch + 0.008, ez + 0.17 - i * 0.09); T.add(new THREE.CylinderGeometry(0.034, 0.03, 0.1, 20), mat(0xe9e6df, 0.7), 0.045, ch + 0.05, ez + 0.17); T.add(new THREE.CylinderGeometry(0.036, 0.036, 0.008, 20), mat(0x4a3325, 0.7), 0.045, ch + 0.104, ez + 0.17);      // a paper coffee cup
    T.rb(ST, 0.17, 0.06, 0.3, 0.045, ch + 0.03, ez - 0.18, 0.025); if (kind === 'old' || kind === 'work') T.rb(K, 0.035, 0.035, 0.26, 0.14, ch + 0.04, ez + 0.08, 0.015, -0.2);
  }
  // ---- the steering wheel: turns about the column
  const sw = new THREE.Group(), w2 = tools(sw), r = C.wr, RIM = mat(kind === 'old' ? 0x2c2015 : 0x141517, 0.6); w2.add(new THREE.TorusGeometry(r, kind === 'old' ? 0.011 : 0.016, 12, 44), RIM); if (C.low) w2.add(new THREE.TorusGeometry(r, 0.0165, 12, 6, 0.1), mat(0xb3201c, 0.6), 0, 0, 0, 0, 0, Math.PI / 2 - 0.05);
  w2.rb(RIM, 0.12, big ? 0.11 : 0.1, 0.045, 0, -0.005, 0.02, 0.03); w2.add(new THREE.CylinderGeometry(0.017, 0.017, 0.006, 20), CH, 0, 0, -0.005, Math.PI / 2); for (const a of big ? [0, Math.PI, -Math.PI / 2 - 0.4, -Math.PI / 2 + 0.4] : [0, Math.PI, -Math.PI / 2]) w2.rb(kind === 'old' ? CH : RIM, r - 0.05, big ? 0.022 : 0.03, 0.014, Math.cos(a) * (r / 2 + 0.02), Math.sin(a) * (r / 2 + 0.02), 0.012, 0.005, 0, 0, a);
  if (kind !== 'old' && !big) for (const s of [-1, 1]) for (const i of [0, 1]) w2.rb(CH, 0.016, 0.01, 0.006, s * (0.078 + i * 0.02), 0.002, 0.002, 0.002);
  const wy = dt - (big ? -0.05 : C.low ? 0.075 : 0.065), wz = dz - 0.2, col = new THREE.Group(); col.position.set(dx, wy, wz); col.rotation.x = C.tilt; col.add(sw); g.add(col); out.wheel = sw;
  { const X = new THREE.Vector3(1, 0, 0), q = d => { const a = new THREE.Vector3(0, 0, d).applyAxisAngle(X, C.tilt); return [dx, wy + a.y, wz + a.z]; }, m = q(0.07); T.bar(K, q(0.03), q(0.34), 0.075); for (const s of [-1, 1]) T.bar(K, [dx + s * 0.03, m[1], m[2]], [dx + s * 0.19, m[1] + 0.02, m[2] - 0.01], 0.014); }
  // ---- windscreen posts, roof, mirrors
  const rx = hw - (big ? 0.05 : W * 0.085), ez2 = big ? cz - 0.12 : ez + (C.fwd ? 0.62 : C.low ? 0.2 : 0.34), bt = big ? ey - 0.42 : ey - (C.low ? 0.22 : 0.29);
  for (const s of [-1, 1]) { T.bar(big ? R : LI, [s * (hw - 0.02), dt + 0.02, cz + 0.03], [s * rx, roof - 0.05, ez2], big ? 0.11 : 0.07, big ? 0.07 : 0.075); T.bar(LI, [s * rx, roof - 0.05, ez2], [s * rx, roof - 0.06, ez - (big ? 0.6 : 1.5)], 0.07); T.bar(R, [s * (hw - 0.01), bt, ez - 0.28], [s * rx, roof - 0.05, ez - 0.34], 0.06, 0.13); }
  T.bar(LI, [-rx, roof - 0.045, ez2], [rx, roof - 0.045, ez2], 0.09, 0.05); { const rl = big ? (C.bus ? L - 1.6 : 1.5) : C.fwd ? 1.0 : 1.95 + (H > 1.6 ? 0.35 : 0); T.rb(LI, rx * 2 + 0.05, 0.04, rl, 0, roof, ez2 - rl / 2, 0.015); }
  for (const s of [-1, 1]) T.rb(LI, rx * 0.72, 0.018, 0.15, s * rx * 0.5, roof - 0.06, ez2 - 0.09, 0.008, 0.12);
  const MR = mat(0x8fa3b2, 0.06, 1); if (!big && kind !== 'van' && kind !== 'ambo') { T.bar(K, [0, roof - 0.04, ez2], [0, roof - 0.12, ez2 - 0.03], 0.015); T.rb(K, 0.24, 0.065, 0.025, 0, roof - 0.14, ez2 - 0.04, 0.02, 0.05, 0.12); T.rb(MR, 0.222, 0.05, 0.006, 0, roof - 0.14, ez2 - 0.054, 0.003, 0.05, 0.12); }
  for (const s of [-1, 1]) if (big) { T.bar(K, [s * (hw + 0.02), ey + 0.28, cz - 0.1], [s * (hw + 0.28), ey + 0.2, cz + 0.02], 0.03); T.rb(K, 0.2, 0.42, 0.07, s * (hw + 0.28), ey - 0.02, cz + 0.02, 0.03); T.rb(MR, 0.17, 0.38, 0.008, s * (hw + 0.28), ey - 0.02, cz - 0.022, 0.004); } else { T.rb(P, 0.19, 0.12, 0.08, s * (hw + 0.14), bt + 0.1, cz - 0.34, 0.03); T.rb(K, 0.1, 0.03, 0.05, s * (hw + 0.03), bt + 0.05, cz - 0.34, 0.01); T.rb(MR, 0.165, 0.095, 0.008, s * (hw + 0.14), bt + 0.1, cz - 0.385, 0.004); }
  T.bar(K, [-hw * 0.55, dt + 0.06, cz + 0.06], [hw * 0.05, dt + 0.1, cz + 0.03], 0.018); T.bar(K, [hw * 0.1, dt + 0.06, cz + 0.06], [hw * 0.75, dt + 0.1, cz + 0.03], 0.018);      // the wipers
  // ---- doors
  const back = big ? ez - 0.55 : ez - 0.95; for (const s of [-1, 1]) {
    if (C.bus && s === 1) continue; const x = s * (hw - 0.01); T.rb(R, 0.06, bt - floor, cz - back, x, (bt + floor) / 2, (cz + back) / 2, 0.02); T.rb(ST, 0.03, 0.15, 0.75, x - s * 0.045, bt - 0.17, ez + 0.1, 0.02); T.rb(R, 0.075, 0.05, 0.42, x - s * 0.055, bt - 0.2, ez + 0.14, 0.02); T.rb(CH, 0.012, 0.022, 0.1, x - s * 0.036, bt - 0.08, ez + 0.42, 0.005); for (const i of [0, 1]) T.rb(K, 0.025, 0.012, 0.035, x - s * 0.07, bt - 0.17, ez + 0.2 + i * 0.05, 0.004); T.rb(K, 0.03, 0.02, cz - back - 0.1, x, bt + 0.002, (cz + back) / 2, 0.008);
    if (C.grip) T.bar(K, [s * (rx + 0.01), dt + 0.12, cz - 0.1], [s * rx, roof - 0.2, ez2 + 0.02], 0.028);
  }
  // ---- seats
  const seat = (x, z, w = 0.48) => { const y = floor + (big ? 0.5 : C.low ? 0.17 : 0.27); T.rb(ST, w, 0.14, 0.5, x, y, z + 0.06, 0.05, -0.1); T.rb(ST, w, 0.62, 0.13, x, y + 0.33, z - 0.24, 0.05, -0.2); for (const s of [-1, 1]) { T.rb(R, 0.07, 0.5, 0.17, x + s * (w / 2 - 0.02), y + 0.3, z - 0.2, 0.03, -0.2); T.rb(R, 0.07, 0.1, 0.46, x + s * (w / 2 - 0.02), y + 0.05, z + 0.04, 0.03, -0.1); } T.rb(ST, 0.26, 0.17, 0.1, x, y + 0.75, z - 0.33, 0.04, -0.15); };
  seat(dx, ez - 0.16); if (!C.bus) { seat(-dx, ez - 0.16); if (!big && !C.fwd && !C.low) { T.rb(ST, hw * 2 - 0.12, 0.16, 0.5, 0, floor + 0.26, ez - 1.0, 0.05, -0.08); T.rb(ST, hw * 2 - 0.12, 0.6, 0.14, 0, floor + 0.55, ez - 1.28, 0.05, -0.3); } }
  T.rb(dark, hw * 2, 0.04, cz - back + (C.bus ? 0 : 0.8), 0, floor, (cz + back) / 2 - (C.bus ? 0 : 0.4), 0.01);
  if (!big && !C.fwd) { const z1 = ez - 1.5; for (const s of [-1, 1]) T.bar(R, [s * (hw - 0.03), bt, z1 - 0.15], [s * rx, roof - 0.05, ez - 1.35], 0.1, 0.16); T.rb(R, hw * 2, 0.03, 0.4, 0, bt - 0.02, z1 - 0.12, 0.01); for (const s of [-1, 1]) T.rb(R, 0.05, bt - floor, 1.0, s * (hw - 0.01), (bt + floor) / 2, ez - 1.2, 0.02); }
  else if (!C.bus) T.rb(LI, hw * 2, roof - floor, 0.04, 0, (roof + floor) / 2, back + 0.05, 0.01);
  if (C.bus) saloon(T, { hw, floor, roof, L, ez, dx, ST, LI, R, K });
  // ---- the bonnet, in the colour of the car
  if (!big) { const z1 = L / 2 - 0.06, w = hw * 2 - 0.02, yc = dt, geo = new THREE.PlaneGeometry(w, 1, 12, 14), a = geo.attributes.position, fall = C.fwd ? 0.35 : C.low ? 0.2 : 0.13 * (H / 1.45); for (let i = 0; i < a.count; i++) { const u = a.getY(i) + 0.5, q = a.getX(i) / (w / 2), z = cz + 0.1 + (z1 - cz - 0.1) * u; a.setXYZ(i, a.getX(i) * (1 - 0.1 * u * u), yc - 0.05 - fall * u ** 2.2 - 0.07 * Math.abs(q) ** 3 - (u > 0.97 ? 0.1 : 0) + (Math.abs(Math.abs(q) - 0.55) < 0.12 ? 0.012 : 0), z); } geo.computeVertexNormals(); if (z1 > cz + 0.25) T.add(geo, P); T.rb(K, hw * 2 - 0.06, 0.02, 0.14, 0, yc - 0.03, cz + 0.07, 0.006); }
  // ---- things only some of them have
  if (C.meter) { const M = canvas(256, 96); M.g.fillStyle = '#120505'; M.g.fillRect(0, 0, 256, 96); M.g.fillStyle = '#ff5a3c'; M.g.font = 'bold 60px Consolas, monospace'; M.g.textAlign = 'center'; M.g.fillText('12.40', 128, 62); M.g.font = '16px Arial'; M.g.fillText('FARE  $', 128, 86); M.t.needsUpdate = true; face(T, M, 0.13, 0.05, 0.25, dt + 0.06, dz + 0.04, 0.2); T.rb(K, 0.15, 0.07, 0.04, 0.25, dt + 0.06, dz + 0.064, 0.01, 0.2); }
  if (C.radio) { T.rb(K, 0.17, 0.055, 0.05, 0.045, dt - 0.16, dz - 0.01, 0.01); T.rb(mat(0x7fc8a0, 0.5, 0, { emissiveIntensity: 0.8 }), 0.07, 0.022, 0.01, 0.075, dt - 0.155, dz - 0.037, 0.003); T.rb(K, 0.06, 0.085, 0.03, 0.19, dt - 0.16, dz - 0.02, 0.014); T.tube(K, [[0.19, dt - 0.2, dz - 0.02], [0.2, dt - 0.32, dz - 0.05], [0.12, dt - 0.36, dz - 0.03], [0.07, dt - 0.2, dz]], 0.005); }
  if (C.siren) for (let i = 0; i < 6; i++) T.rb(mat([0xc8201c, 0x2456c8, 0xf2c200, 0xe8e8e4, 0x2f7d4f, 0xe8e8e4][i], 0.5, 0, { emissiveIntensity: 0.35 }), 0.028, 0.018, 0.012, -0.05 + i * 0.037, dt - 0.11, dz - 0.004, 0.004);
  if (C.laptop) { const M = canvas(256, 160); M.g.fillStyle = '#0d2238'; M.g.fillRect(0, 0, 256, 160); M.g.fillStyle = '#cfe2f2'; M.g.font = '18px Arial'; ['Brisbane', 'On patrol', 'Unit 4'].forEach((t, i) => M.g.fillText(t, 16, 36 + i * 30)); M.t.needsUpdate = true; face(T, M, 0.25, 0.155, 0.34, dt - 0.07, dz - 0.16, 0.3); T.rb(K, 0.27, 0.175, 0.015, 0.34, dt - 0.07, dz - 0.15, 0.006, 0.3); T.rb(K, 0.27, 0.015, 0.18, 0.34, dt - 0.165, dz - 0.25, 0.006); }
  out.eye = [dx, ey, ez]; out.fov = big ? 74 : 72; out.pitch = big ? -0.24 : -0.17;
  out.draw = q => { if (G) drawGauge(G, C.gauge, q); if (S) { drawScreen(S, q); if (kind === 'ev') { const c = S.g; c.fillStyle = '#0c1116'; c.fillRect(160, 2, 190, 66); c.fillStyle = '#fff'; c.font = 'bold 54px Arial'; c.textAlign = 'center'; c.fillText(q.kmh, 226, 38); c.font = '20px Arial'; c.fillText('km/h', 304, 48); } } }; return g;
}
// the passengers' part of a bus, behind the driver
function saloon(T, { hw, floor, roof, L, ez, dx, ST, LI, R, K }) {
  const z0 = -L / 2 + 0.2, z1 = ez - 0.6, Y = mat(0xf5c400, 0.4); T.rb(R, hw * 2, 0.04, z1 + 1.6 - z0, 0, floor - 0.3, (z0 + z1 + 1.6) / 2, 0.01);
  for (const s of [-1, 1]) { T.rb(LI, 0.05, 0.75, z1 - z0, s * (hw - 0.01), floor + 0.1, (z0 + z1) / 2, 0.01); for (let z = z0; z < z1 + 0.1; z += 1.55) T.rb(LI, 0.06, roof - floor, 0.1, s * (hw - 0.01), (roof + floor) / 2, z, 0.02); T.rb(LI, 0.07, 0.16, z1 - z0, s * (hw - 0.03), roof - 0.1, (z0 + z1) / 2, 0.03); T.bar(Y, [s * 0.42, roof - 0.16, z0 + 0.6], [s * 0.42, roof - 0.16, z1], 0.03); }
  T.rb(LI, hw * 2, roof - floor + 0.3, 0.05, 0, (roof + floor) / 2 - 0.15, z0, 0.02);
  for (let z = z1 - 0.9, n = 0; z > z0 + 0.5; z -= 0.82, n++) for (const s of [-1, 1]) { if (s === 1 && Math.abs(z + 2.2) < 0.9) continue; for (const i of [0, 1]) { const x = s * (hw - 0.28 - i * 0.44); T.rb(ST, 0.41, 0.07, 0.4, x, floor + 0.14, z, 0.03); T.rb(ST, 0.41, 0.6, 0.07, x, floor + 0.46, z - 0.21, 0.03, -0.12); } T.rb(Y, 0.4, 0.03, 0.03, s * (hw - 0.5), floor + 0.8, z - 0.25, 0.012); if (n % 2 === 0) T.bar(Y, [s * (hw - 0.98), floor - 0.28, z - 0.2], [s * (hw - 0.98), roof - 0.05, z - 0.2], 0.032); }
  T.rb(R, 0.04, 0.9, 1.1, dx + 0.46, floor + 0.2, ez - 0.35, 0.02); T.bar(Y, [dx + 0.46, floor - 0.28, ez + 0.2], [dx + 0.46, roof - 0.05, ez + 0.2], 0.035); T.rb(R, 0.92, roof - floor - 0.2, 0.05, dx - 0.05, (roof + floor) / 2, ez - 0.92, 0.02); T.rb(K, 0.14, 0.3, 0.07, dx + 0.5, floor + 0.85, ez + 0.28, 0.02); T.rb(mat(0x1f8fd0, 0.5, 0, { emissiveIntensity: 0.6 }), 0.1, 0.08, 0.01, dx + 0.5, floor + 0.92, ez + 0.24, 0.004);      // the driver's door and the card reader
}
function bike(g, T, P, K, CH, H) {
  const st = new THREE.Group(), S = tools(st), out = g.userData; g.add(st); st.position.set(0, 1.03, 0.42); st.rotation.x = -0.3;
  S.tube(CH, [[-0.36, 0.03, -0.13], [-0.22, 0.05, -0.02], [-0.08, 0, 0.02], [0.08, 0, 0.02], [0.22, 0.05, -0.02], [0.36, 0.03, -0.13]], 0.012, 30); for (const s of [-1, 1]) { S.tube(K, [[s * 0.24, 0.048, -0.04], [s * 0.37, 0.028, -0.135]], 0.018, 6); S.tube(K, [[s * 0.2, 0.05, 0.03], [s * 0.3, 0.04, 0.02], [s * 0.38, 0.02, -0.05]], 0.006, 10); S.bar(CH, [s * 0.2, 0.05, -0.01], [s * 0.27, 0.22, 0.02], 0.009); S.rb(K, 0.14, 0.085, 0.03, s * 0.29, 0.26, 0.02, 0.03); S.rb(mat(0x8fa3b2, 0.06, 1), 0.122, 0.068, 0.006, s * 0.29, 0.26, 0.004, 0.003); S.bar(CH, [s * 0.09, 0, 0.03], [s * 0.1, -0.6, 0.33], 0.04); }
  const G = canvas(300, 256); face(S, G, 0.13, 0.11, 0, 0.07, 0.04, 0.75); S.rb(K, 0.15, 0.13, 0.05, 0, 0.06, 0.072, 0.03, 0.75); S.rb(P, 0.3, 0.16, 0.05, 0, 0.12, 0.18, 0.05, -0.7); S.add(new THREE.SphereGeometry(0.1, 20, 14), K, 0, 0, 0.18); S.rb(P, 0.13, 0.03, 0.5, 0, -0.42, 0.36, 0.015);
  S.add(new THREE.TorusGeometry(0.26, 0.055, 12, 30), K, 0, -0.66, 0.36, 0, Math.PI / 2);
  const tank = T.add(new THREE.SphereGeometry(0.2, 24, 16), P, 0, 0.9, 0.14); tank.scale.set(0.8, 0.62, 1.35); T.add(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 18), CH, 0, 1.025, 0.18); T.rb(K, 0.28, 0.09, 0.62, 0, 0.84, -0.36, 0.04, 0.05); T.rb(K, 0.3, 0.4, 0.4, 0, 0.5, 0.05, 0.05); T.add(new THREE.TorusGeometry(0.26, 0.065, 12, 30), K, 0, 0.32, -0.7, 0, Math.PI / 2);
  out.bars = st; out.eye = [0, 1.55, -0.2]; out.draw = q => drawGauge(G, 'rev', q); out.fov = 70; out.pitch = -0.2; return g;
}
export function drop(g) { g.removeFromParent(); g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } }); }
