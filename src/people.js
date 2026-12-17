// The people of the city. The bodies and clothes come from data/people.bin (sculpted by tools/make_people.py after photographs of people in Brisbane);
// here they get their own colours, and the graphics card bends their knees, hips, elbows and necks while they walk, sit, stand, read and hold on.
import * as THREE from 'three';
import { LITE, pick } from './device.js';
import { lampLight } from './figure.js';

const J = { hip: [0.09, 0.92, 0], knee: [0.095, 0.50, 0.005], ankle: [0.095, 0.085, -0.012], sho: [0.170, 1.412, -0.012], elb: [0.243, 1.147, -0.018], neck: 1.50 };
export const POSE = { stand: 0, walk: 1, sit: 2, read: 3, phone: 4, rail: 5, ground: 6, swim: 7, lie: 8, climb: 10, abseil: 11, cycle: 12, skate: 13, drive: 14 };
const uFace = { value: new THREE.Texture() };      // the sheet of 20 painted faces, 5 x 4 (tools/make_faces.py)
const uT = { value: 0 }, v3 = a => `vec3(${a.map(x => x.toFixed(4)).join(', ')})`;
const HEAD = `
attribute vec4 aB; attribute vec2 aS; attribute vec4 iC1; attribute vec4 iC2; attribute vec4 iP; attribute vec4 iQ; uniform float uT;
varying vec3 vCol; varying vec4 vRest; varying vec3 vPat; varying vec3 vSk;
float aTh[2], aKn[2], aFt[2], aUa[2], aFa[2]; float aLean, aTurn, aNod, aDrop, aSway, aSpl;
vec3 rx(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x, p.y * c + p.z * s, p.z * c - p.y * s); }
vec3 ry(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s); }
vec3 rz(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x * c - p.y * s, p.y * c + p.x * s, p.z); }
vec3 unrgb(float v) { vec3 c = vec3(floor(v / 65536.0), floor(mod(v, 65536.0) / 256.0), mod(v, 256.0)) / 255.0; return pow(c, vec3(2.2)); }
void setPose() {
  float pose = floor(iP.x + 0.5), ph = iP.y, sd = iP.w; aTurn = iP.z; aNod = 0.0; aDrop = 0.0; aSpl = -0.12;
  float id = sin(uT * 0.7 + sd * 40.0); aSway = 0.0; aLean = 0.0;
  for (int i = 0; i < 2; i++) { aTh[i] = 0.0; aKn[i] = 0.0; aFt[i] = 0.0; aUa[i] = 0.06; aFa[i] = 0.18; }
  if (pose == 1.0) {
    float A = 0.40, dr = -2.0;
    for (int i = 0; i < 2; i++) { float f = ph + float(i) * 3.14159, c = cos(f + 0.35); aTh[i] = A * sin(f) + 0.06; aKn[i] = 0.10 + 0.95 * pow(max(0.0, c), 1.6); float tot = aTh[i] - aKn[i]; aFt[i] = -tot * (c > 0.0 ? 0.45 : 0.9); aUa[i] = -0.42 * sin(f); aFa[i] = 0.32 - 0.18 * sin(f); dr = max(dr, 0.42 * cos(aTh[i]) + 0.415 * cos(tot)); }
    aDrop = dr - 0.835; aLean = 0.05; aSway = 0.025 * sin(ph); aTurn *= 0.5;
  } else if (pose == 2.0 || pose == 3.0) {
    aDrop = -0.365; aLean = pose == 3.0 ? 0.05 : -0.08; for (int i = 0; i < 2; i++) { aTh[i] = 1.48; aKn[i] = 1.46; aUa[i] = 0.34; aFa[i] = 0.95; } if (pose == 3.0) { aNod = 0.42; aTurn = 0.0; for (int i = 0; i < 2; i++) { aUa[i] = 0.5; aFa[i] = 1.3; } aSpl = -0.16; } else aTurn += id * 0.12;
  } else if (pose == 14.0) {      // in the driver's seat, both hands on the handles
    aDrop = -0.365; aLean = -0.04; aNod = 0.04; aSpl = -0.1; for (int i = 0; i < 2; i++) { aTh[i] = 1.45; aKn[i] = 1.2; aFt[i] = 0.1; aUa[i] = 0.62; aFa[i] = 0.82; }
  } else if (pose == 6.0) {      // on the sand with the knees up
    aDrop = -0.80; aLean = -0.18; for (int i = 0; i < 2; i++) { float j = fract(sd * 5.3 + float(i) * 0.37); aTh[i] = 1.95 + 0.2 * j; aKn[i] = 1.2 + 0.2 * j; aFt[i] = 0.5; aUa[i] = 0.95; aFa[i] = 0.35; } aTurn += id * 0.25;
  } else if (pose == 7.0) {      // swimming: the arms go round, the legs kick
    for (int i = 0; i < 2; i++) { float f = ph + float(i) * 3.14159; aUa[i] = 3.14159 - f; aFa[i] = 0.25 + 0.5 * max(0.0, sin(f)); aTh[i] = 0.22 * sin(ph * 2.0 + float(i) * 3.14159); aKn[i] = 0.18; aFt[i] = -0.7; } aNod = -0.35; aTurn = 0.6 * sin(ph);
  } else if (pose == 8.0) {      // lying on a towel
    float k = fract(sd * 9.1) < 0.5 ? 0.0 : 1.0; aTh[0] = 0.75 * k; aKn[0] = 1.35 * k; aSpl = -0.3; aFt[1] = -0.4; aFt[0] = -0.4 * (1.0 - k);
  } else if (pose == 10.0) {      // on a rock face, reaching up with one hand after the other
    for (int i = 0; i < 2; i++) { float f = ph + float(i) * 3.14159, s = sin(f); aUa[i] = 2.55 + 0.45 * s; aFa[i] = 0.55 - 0.4 * s; aTh[i] = 1.15 - 0.45 * s; aKn[i] = 1.65 - 0.5 * s; aFt[i] = -0.3; } aNod = -0.4; aSpl = -0.3; aSway = 0.05 * sin(ph);
  } else if (pose == 11.0) {      // going down a rope, leaning back, feet on the rock
    aLean = -0.42; for (int i = 0; i < 2; i++) { float s = sin(ph + float(i) * 3.14159); aTh[i] = 1.12 + 0.22 * s; aKn[i] = 0.35 + 0.25 * s; aFt[i] = 0.5; } aUa[0] = 1.9; aFa[0] = 0.7; aUa[1] = 0.1; aFa[1] = 0.8; aNod = 0.3;
  } else if (pose == 12.0) {      // on a bicycle
    aDrop = 0.04; aLean = 0.5; aNod = -0.4; for (int i = 0; i < 2; i++) { float f = ph + float(i) * 3.14159; aTh[i] = 1.02 + 0.42 * sin(f); aKn[i] = 1.12 + 0.42 * sin(f + 0.9); aUa[i] = 1.2; aFa[i] = 0.25; aFt[i] = 0.1; } aSpl = -0.06;
  } else if (pose == 13.0) {      // on a skateboard, side on
    aDrop = -0.07; aLean = 0.12; for (int i = 0; i < 2; i++) { aTh[i] = 0.42; aKn[i] = 0.78; aFt[i] = 0.36; aUa[i] = 0.25 + 0.1 * id; aFa[i] = 0.35; } aSpl = -0.55; aTurn = 0.9;
  } else {
    float k = fract(sd * 7.31) < 0.5 ? 1.0 : -1.0; aSway = 0.018 * k + id * 0.008; aTurn += id * 0.22; aTh[0] = 0.05 * k; aTh[1] = -0.05 * k; aKn[0] = 0.05; aKn[1] = 0.05; aFt[0] = 0.0; aFt[1] = 0.05 * k; aFt[0] = -0.05 * k + 0.05;
    if (pose == 4.0) { aUa[0] = 0.5; aFa[0] = 1.5; aNod = 0.36; aTurn = -0.12; } else if (pose == 5.0) { aUa[1] = 2.65; aFa[1] = 0.3; } else if (fract(sd * 3.7) < 0.22) { aUa[0] = 0.35; aUa[1] = 0.35; aFa[0] = 0.95; aFa[1] = 0.95; aSpl = -0.2; }
  }
}
void body(inout vec3 p, inout vec3 n, float b) {
  if (b > 6.5) { int i = int(mod(b + 1.0, 2.0)); float q = i == 1 ? 1.0 : -1.0; vec3 s = vec3(q, 1.0, 1.0);
    if (b > 10.5) { vec3 c = ${v3(J.ankle)} * s; p = rx(p - c, aFt[i]) + c; n = rx(n, aFt[i]); }
    if (b > 8.5) { vec3 c = ${v3(J.knee)} * s; p = rx(p - c, -aKn[i]) + c; n = rx(n, -aKn[i]); }
    vec3 c = ${v3(J.hip)} * s; p = rx(p - c, aTh[i]) + c; n = rx(n, aTh[i]); return; }
  if (b < 0.5) return;
  if (b > 2.5) { int i = int(mod(b + 1.0, 2.0)); float q = i == 1 ? 1.0 : -1.0; vec3 s = vec3(q, 1.0, 1.0);
    if (b > 4.5) { vec3 c = ${v3(J.elb)} * s; p = rx(p - c, aFa[i]) + c; n = rx(n, aFa[i]); if (aFa[i] > 0.6) { float t = -q * 0.45 * smoothstep(0.6, 1.2, aFa[i]); p = ry(p - c, t) + c; n = ry(n, t); } }
    vec3 c = ${v3(J.sho)} * s; p = rz(rx(p - c, aUa[i]), q * aSpl) + c; n = rz(rx(n, aUa[i]), q * aSpl); if (iQ.w > 1.5) p.x -= q * 0.020; }
  else if (b > 1.5) { vec3 c = vec3(0.0, ${J.neck.toFixed(3)}, -0.01); p = ry(rx((p - c) * iQ.z, -aNod), aTurn) + c; n = ry(rx(n, -aNod), aTurn); }
  vec3 c = vec3(0.0, 1.0, 0.0); p = rz(rx(p - c, -aLean), aSway) + c; n = rz(rx(n, -aLean), aSway);
}
`;
const SKIN = `
  setPose(); vec3 pA = position; if (aS.y > 0.5 && iP.x > 1.5 && iP.x < 3.5) pA.xz *= mix(vec2(1.0), vec2(0.78, 0.56), smoothstep(0.92, 0.5, pA.y)); vec3 pB = pA, nA = normal, nB = normal; float wB = aB.z / 255.0; if (aS.y > 0.5 && iP.x > 0.5 && iP.x < 1.5) wB *= 0.6 * smoothstep(0.0, 0.08, abs(position.x)); body(pA, nA, aB.x); if (wB > 0.004) body(pB, nB, aB.y); vec3 fP = mix(pA, pB, wB) + vec3(0.0, aDrop, 0.0), fN = normalize(mix(nA, nB, wB) + 1e-5);
`;
const COL = `
  { float s = aB.w; vec3 skin = unrgb(iC1.z), c = skin;
    if (s == 1.0) c = unrgb(iC1.w); else if (s == 2.0) c = unrgb(iC1.x); else if (s == 3.0) c = unrgb(iC1.y); else if (s == 4.0) c = unrgb(iC2.x); else if (s == 5.0) c = unrgb(iC2.y); else if (s == 6.0) c = vec3(0.72); else if (s == 7.0) c = vec3(0.012); else if (s == 8.0) c = skin * vec3(0.80, 0.50, 0.47); else if (s == 9.0) c = vec3(0.62, 0.64, 0.66); else if (s == 10.0) c = unrgb(iC2.z); else if (s == 11.0) c = unrgb(iC2.w); else if (s == 12.0) c = vec3(0.46, 0.44, 0.42); else if (s == 13.0) c = vec3(0.045, 0.018, 0.010);
    vCol = c * aS.x; vRest = vec4(position, s); vPat = vec3(iQ.x, iQ.y, iQ.w); vSk = skin; }
`;
const FRAG = `
  { vec3 c = vCol; float s = floor(vRest.w + 0.5); vec3 r = vRest.xyz;
    if (s == 2.0 && vPat.x > 0.5 && vPat.x < 4.5) { float a = atan(r.x, r.z) * 0.15, e = fwidth(r.y) + fwidth(a) * 2.0, f = smoothstep(0.012, 0.004, e);
      if (vPat.x < 1.5) c = mix(c, c * 0.62 + 0.02, f * step(0.72, fract(a * 70.0))); else if (vPat.x < 2.5) c = mix(c, vec3(0.75), step(0.5, fract(r.y * 14.0)) * step(abs(r.x), 0.2)); else if (vPat.x > 3.5 && vPat.x < 4.5) { c = r.y < 0.955 ? vec3(0.012, 0.022, 0.06) : c; if (abs(r.y - 1.13) < 0.026 || abs(r.y - 1.02) < 0.026 || (r.y > 1.13 && abs(abs(r.x) - 0.1) < 0.024)) c = vec3(0.62, 0.65, 0.68); } else c *= 1.0 - f * 0.42 * (step(0.6, fract(r.y * 26.0)) + step(0.6, fract(a * 30.0))) ; }
    if (s == 2.0 && vPat.x > 5.5 && vPat.x < 6.5 && r.y > 1.365 && abs(r.x) > 0.085 && abs(r.x) < 0.185 && abs(r.z + 0.012) < 0.034) c = abs(r.x) > 0.158 ? vec3(0.8, 0.84, 0.9) : vec3(0.012, 0.045, 0.2);      // the blue shoulder lapels of the ferry crew
    if (s == 3.0 && vPat.x > 3.5 && vPat.x < 4.5 && abs(r.y - 0.33) < 0.028) c = vec3(0.62, 0.65, 0.68);
    if (s == 3.0) c *= 0.97 + 0.03 * sin(r.y * 300.0 + sin(r.x * 260.0) * 2.0);                       // the weave of trousers
    if (vPat.x > 6.5) { vec3 k = vSk * 0.95; if (s == 3.0 && r.y < (vPat.x < 7.5 ? 0.50 : 0.86)) c = k; if (s == 2.0 && (vPat.x < 7.5 ? r.y > 0.97 : abs(r.x) > 0.165 || r.y > 1.36 || abs(r.y - 1.12) < 0.07)) c = k; if (s == 4.0 || s == 5.0 || s == 6.0 || s > 9.5 && s < 11.5) c = k; }      // swimwear
    if (s == 5.0 && vPat.x > 4.5 && vPat.x < 6.5 && (abs(r.y - 1.13) < 0.026 || abs(r.y - 0.99) < 0.026 || (r.y > 1.13 && abs(abs(r.x) - 0.1) < 0.024))) c = vec3(0.66, 0.69, 0.72);
    if (s == 1.0) { float a = r.x * 1.0 + r.z * 0.45, w = sin(r.y * 70.0 + r.x * 40.0) * 1.8; c *= 0.94 + 0.16 * sin(a * 310.0 + w) * sin(a * 730.0 + w * 2.3 + r.y * 90.0) + 0.22 * smoothstep(1.71, 1.79, r.y); }      // strands
    if (s == 0.0 && r.y > 1.5) { float f = floor(abs(vPat.z) + 0.5) - 2.0; vec2 u = vec2((r.x + 0.085) / 0.17, (r.y - 1.5175) / 0.2125), e = fwidth(u); vec2 w = (vec2(mod(f, 5.0), 3.0 - floor(f / 5.0)) + clamp(u, 0.02, 0.98)) / vec2(5.0, 4.0); vec3 q = pow(texture2D(uFace, w).rgb, vec3(2.2)) / vSk;
      c *= mix(vec3(1.0), q, smoothstep(0.0, 0.035, r.z) * step(0.0, u.x) * step(u.x, 1.0) * step(u.y, 1.0) * smoothstep(0.16, 0.07, max(e.x, e.y))); if (r.y < 1.545) c *= 0.95; }
    diffuseColor.rgb *= c; }
`;
let LIB = null;
export const extra = [];      // people placed by hand: [x, feet y, z, yaw]
export async function loadPeople() {
  await new Promise(ok => { const i = new Image(), t = uFace.value; i.onload = () => { t.image = i; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; ok(); }; i.onerror = ok; i.src = 'data/faces.webp?v=' + (window.BTEL_V || ''); });
  const b = await (await fetch('data/people.bin?v=' + (window.BTEL_V || ''))).arrayBuffer(), n = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o = 4 + n;
  LIB = head.map(h => ({ name: h.n, lod: h.l.map(([at, nv, nt]) => {
    const g = new THREE.BufferGeometry(), dv = new DataView(b, o + at, nv * 16), P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), B = new Uint8Array(nv * 4), S = new Uint8Array(nv * 4);
    for (let i = 0; i < nv; i++) { const q = i * 16; for (let k = 0; k < 3; k++) { P[i * 3 + k] = dv.getInt16(q + k * 2, true) / 16000; N[i * 4 + k] = dv.getInt8(q + 8 + k); } S[i * 4] = dv.getInt16(q + 6, true); S[i * 4 + 1] = dv.getUint8(q + 15) * 255; B[i * 4] = dv.getUint8(q + 12); B[i * 4 + 1] = dv.getUint8(q + 13); B[i * 4 + 2] = dv.getUint8(q + 11); B[i * 4 + 3] = dv.getUint8(q + 14); }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(N, 4), 3, 0, true)); g.setAttribute('aB', new THREE.BufferAttribute(B, 4)); g.setAttribute('aS', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(S, 4), 2, 0, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b.slice(o + at + nv * 16, o + at + nv * 16 + nt * 6)), 1)); return g; }) }));
  return LIB;
}
export const ready = () => !!LIB;
// ---------------------------------------------------------------- what somebody looks like. r = random numbers
const MIX = { city: [3.2, 3.4, 1.6, 2.6, 1.3, 2.4, 1.2, 0.8, 1.2, 0.5, 0.8, 0.1], street: [0.8, 1.6, 2.8, 3, 1.6, 1, 1.6, 0.8, 2, 1.3, 0.9, 0.5], bars: [0.5, 1.2, 2.8, 3, 2.6, 0.8, 1.8, 0.2, 1.5, 0.3, 0.5, 0], park: [0.1, 0.5, 3, 2.4, 2, 0.2, 1.4, 0.1, 2.2, 2.6, 0.8, 1], platform: [2.6, 3, 2, 2.8, 1.2, 2, 2, 1, 1.4, 0.6, 0.9, 1.2], train: [2, 2.8, 2.4, 3, 1.2, 1.8, 2.2, 1, 1.5, 0.7, 1, 1] };
const TOPC = {      // the colours seen on each kind of clothes
  suit: [0x1f242d, 0x2a2f3a, 0x15171b, 0x3a3f47, 0x23304a], office: [0xe9edf2, 0xb9cfe6, 0x8fb0d6, 0xd8dee6, 0x5f82b5, 0xe8d6dc, 0x9aa4b0], tee: [0x15171a, 0xe8e8e4, 0x6d7b84, 0x9a2f2a, 0x2c4a6e, 0x4f6b4a, 0xc9a24a, 0x7f8a90, 0x23303c], jeans: [0xe8b9bd, 0xf0ece4, 0x23262b, 0x9fb7a8, 0xb0433a, 0x5d7da3, 0xd9b36a, 0x6a4f73], dress: [0xb3362e, 0x2f5d7a, 0xe6dccb, 0x3a3f58, 0xd98f4a, 0x5f7f5a, 0x8c3f5f, 0x1d1f24], blazer: [0x1c1f26, 0x39404c, 0xc9bca6, 0x6b2b35, 0x2b3a55, 0x8b8f95], student: [0x5b6168, 0x24364f, 0x7a2d31, 0x1d1f23, 0x3f5a46, 0xb9b4a8], hivis: [0xd7e021, 0xf07a1a, 0xd7e021], polo: [0x2f4a6b, 0xe6e6e0, 0x3f6d5a, 0x8a2f35, 0x9fb3c8, 0xd2b04c], gym: [0x15171b, 0xd6476b, 0x3b7f9a, 0xe4e4e2, 0x6a4fa0], scarf: [0x3f5a6b, 0x6b4a55, 0x2c2f36, 0xb59b7a, 0x4f6a58], school: [0xbcd3ea, 0xe9edf0, 0x3c78b4] };
const LEGC = { suit: null, office: [0x1b1e24, 0x2a2e36, 0x4a4f57, 0x22304a], tee: [0x8a7c62, 0x3b4452, 0x5b6168, 0x2f3d55, 0xa89a7e, 0x1f2227], jeans: [0x2f4668, 0x3f5c84, 0x1a1d24, 0x56759c, 0xdad6cc], dress: [0x222222], blazer: [0x15171b, 0x2c313b, 0x5a5049], student: [0x2d4262, 0x1b1e24, 0x47648c, 0x6b6656], hivis: [0x1d2b45, 0x1d2b45, 0x2f3a2f], polo: [0xa8977a, 0x4a5058, 0x6d6a5c, 0x2a3650], gym: [0x14161a, 0x232a3c, 0x3f2f45], scarf: [0x1c1e23, 0x3a3f46, 0x5b5147], school: [0x22304f, 0x4a4f57, 0x2a4a3a] };
const SHOES = { suit: [0x120f0d, 0x2a1a12], office: [0x15110e, 0x3a2415], tee: [0xd9d9d6, 0x22252a, 0x6b7a86, 0x9a3a33], jeans: [0xe4e2dd, 0x22252a, 0xb98f8f], dress: [0x1c1a1a, 0xb58c6a, 0x7a2a2a], blazer: [0x111111, 0x2e2320], student: [0xe2e2de, 0x1d1f23, 0x3c5c8a], hivis: [0x6b4a2c, 0x2b2420], polo: [0x4a3524, 0x8a8d90, 0x222428], gym: [0xe8e8e8, 0xe2557a, 0x39c0b0], scarf: [0x1d1b1b, 0x6a5644], school: [0x111111] };
const BAGC = [0x1b1d21, 0x3a2a20, 0x6b4a30, 0x7c2329, 0x27384f, 0x5a5f58, 0xa8875e], TIE = [0x7a1f2a, 0x1f3a66, 0x2c5a48, 0x4a4a52, 0x6a3f7a], UNDER = [0xeceff2, 0xcfdcea, 0xe8e0e4, 0xf0ece2], SCARVES = [0x24292f, 0xc7b7a0, 0x6f8fa6, 0x8a4f5f, 0xd9d4ca, 0x3c5a4c], CAPS = [0x1d2b45, 0x7a2329, 0x20242a, 0xd8d4c8];
// the 20 people: skin, hair colours, how often each is seen, young. 0 to 9 are men, 10 to 19 women, the number is the place in the sheet
const WHO = [
  [0xddae90, [0x4a3122], 2, 1],
  [0xd9a28b, [0x5a4230, 0x6b5138], 3, 0],
  [0xdaab95, [0x8a5a34, 0x744a2a], 3, 1],
  [0xd0937f, [0xb5b1ab, 0xc6c2bc], 2, 0],
  [0xdaa98e, [0x15110f, 0x1e1714], 2, 1],
  [0xc48764, [0x14100e], 2, 1],
  [0x975d45, [0x120e0c], 1, 1],
  [0xc5896d, [0x3a3532, 0x4c4743], 1, 0],
  [0xb27456, [0x1c1512, 0x3a3532], 1, 0],
  [0xcc8b68, [0x15110f], 1, 1],
  [0xd9a68e, [0x6b3a22, 0x5a3a26, 0xa27a48], 3, 0],
  [0xd9ac98, [0x8a4a24, 0xb58a55, 0x6b3a22], 3, 0],
  [0xd49e83, [0xb8b3ac, 0xcfc9c0, 0xa89a86], 2, 0],
  [0xd29978, [0x1b1310, 0x2a1a12], 2, 0],
  [0xd8a180, [0x14100e, 0x2a1d17], 2, 0],
  [0xd8a07c, [0x15110f, 0x3a251a], 2, 0],
  [0xc58761, [0x15100d], 2, 0],
  [0x975c40, [0x120e0c], 1, 0],
  [0xbb7953, [0x241812, 0x3a2a22], 1, 0],
  [0xcc8e67, [0x1b130f], 1, 0]];
const who = (r, fem, young) => { const L = []; for (let i = fem ? 10 : 0; i < (fem ? 20 : 10); i++) if (!young || fem || WHO[i][3]) for (let k = 0; k < WHO[i][2]; k++) L.push(i); const i = L[r() * L.length | 0], w = WHO[i]; return { f: fem ? -2 - i : 2 + i, skin: w[0], hair: w[1][r() * w[1].length | 0] }; };
const FEM = /jeans|dress|blazer|gym|scarf/, KIND = ['suit', 'office', 'tee', 'jeans', 'dress', 'blazer', 'student', 'hivis', 'polo', 'gym', 'scarf', 'school'];
export function makeLook(r, place = 'street') {
  const fem = r() < 0.5, W = (MIX[place] || MIX.street).map((w, i) => FEM.test(KIND[i]) === fem ? w : 0), pk = a => a[r() * a.length | 0]; let t = r() * W.reduce((a, b) => a + b, 0), k = 0; while (k < W.length - 1 && (t -= W[k]) > 0) k++; while (!W[k]) k--;      // as many women as men
  const n = KIND[k], P = who(r, fem, n === 'student' || n === 'school'), skin = P.skin, top = pk(TOPC[n]);
  const hair = P.hair, pat = n === 'office' ? (r() < 0.35 ? 1 : r() < 0.3 ? 3 : 0) : n === 'tee' || n === 'jeans' ? (r() < 0.18 ? 2 : 0) : n === 'polo' ? (r() < 0.25 ? 2 : 0) : n === 'hivis' ? 4 : 0;
  const under = n === 'scarf' ? pk(SCARVES) : pk(UNDER), bag = n === 'polo' ? pk(CAPS) : n === 'suit' ? pk([0x15110e, 0x2d1c12, 0x1b1d21]) : pk(BAGC);
  return { k, name: n, h: (n === 'school' ? 0.74 + r() * 0.14 : fem ? 0.90 + r() * 0.08 : 0.965 + r() * 0.085), hd: n === 'school' ? 1.14 : 1.0, pat, face: P.f, seed: n === 'suit' ? (0.3 + r() * 0.65) / 3.7 : r(), c: [top, LEGC[n] ? pk(LEGC[n]) : top, skin, hair, pk(SHOES[n]), bag, under, pk(TIE)] };
}
// somebody in swimwear: shorts, or a two-piece
export function makeBather(r) {
  const fem = r() < 0.5, P = who(r, fem), pk = a => a[r() * a.length | 0], c = pk([0x1f3f7a, 0xc8342c, 0x15171b, 0x2f8f8c, 0xe0702a, 0x7a3f7f, 0xe8b02a, 0x2f6f4a, 0xd65a8a]);
  return { k: LIB.findIndex(a => a.name === (fem ? 'gym' : 'tee')), name: 'bather', h: fem ? 0.90 + r() * 0.08 : 0.965 + r() * 0.085, hd: 1, pat: fem ? 8 : 7, face: P.f, seed: r(), c: [c, c, P.skin, P.hair, P.skin, P.skin, P.skin, P.skin] };
}
// railway staff: 'porter' (station staff), 'crew' (drivers and guards), 'works' (track workers and cleaners), 'ferry' (the crew of the river ferries)
export function makeStaff(r, kind) {
  const fem = r() < 0.5, P = who(r, fem), k = LIB.findIndex(a => a.name === (kind === 'ferry' ? 'crew' : kind) + (fem ? 'F' : '')), pk = a => a[r() * a.length | 0], navy = 0x1c2740, blue = pk([0xa9c4e2, 0xb6cde6]);
  return { k, name: kind, h: fem ? 0.91 + r() * 0.07 : 0.975 + r() * 0.06, hd: 1, pat: kind === 'porter' ? 5 : kind === 'works' ? 4 : kind === 'ferry' ? 6 : 0, face: P.f, seed: r(), staff: true, c: [kind === 'works' ? pk([0xf07a1a, 0xd7e021]) : blue, navy, P.skin, P.hair, 0x15120f, kind === 'porter' ? pk([0xf2701a, 0xf2701a, 0xd7e021]) : 0x1a1d23, 0xeceff2, 0x1f2f55] };
}
// ---------------------------------------------------------------- drawing: everybody is sorted by kind and by distance, each group is one draw call
export class Folk {
  constructor(scene, light = 0.16, cap = null) {
    const D = this.D = { value: 0 }, dress = (m, depth) => { m.onBeforeCompile = s => { s.uniforms.uT = uT; s.uniforms.uLamp = lampLight; s.uniforms.uFace = uFace; s.vertexShader = HEAD + s.vertexShader;
      if (depth) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', SKIN + 'vec3 transformed = fP;'); else { s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', SKIN + 'vec3 objectNormal = fN;').replace('#include <begin_vertex>', 'vec3 transformed = fP;' + COL); s.fragmentShader = 'varying vec3 vCol; varying vec4 vRest; varying vec3 vPat; varying vec3 vSk; uniform float uLamp; uniform sampler2D uFace;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + FRAG).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (vec3(1.0, 0.93, 0.8) * uLamp * ${light.toFixed(3)} + vPat.y);`); } }; m.customProgramCacheKey = () => 'folk' + (depth ? 'd' : light); return m; };
    this.mat = dress(new THREE.MeshStandardMaterial({ roughness: 0.82 })); this.depth = dress(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), true); this.g = new THREE.Group(); this.g.name = 'people'; scene.add(this.g); this.cap = cap || pick([50, 260, 1400], [10, 120, 700], [6, 60, 450]); this.R = pick([17, 75], [8, 38], [5, 24]);
    this.B = LIB.map(a => a.lod.map((g0, l) => { const n = this.cap[l], g = new THREE.BufferGeometry(); for (const k in g0.attributes) g.setAttribute(k, g0.attributes[k]); g.setIndex(g0.index); const e = {}; for (const k of ['iC1', 'iC2', 'iP', 'iQ']) { e[k] = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, e[k]); }
      const m = new THREE.InstancedMesh(g, this.mat, n); m.customDepthMaterial = this.depth; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.count = 0; m.visible = false; m.name = 'people ' + a.name + l; this.g.add(m); return { m, e, n, l, k: 0, M: m.instanceMatrix.array }; }));
    const ph = new THREE.BoxGeometry(0.07, 0.14, 0.01); this.phone = new THREE.InstancedMesh(ph, new THREE.MeshStandardMaterial({ color: 0x14171b, roughness: 0.3 }), 400); this.phone.frustumCulled = false; this.phone.count = 0; this.phoneAt = new THREE.Matrix4().makeRotationX(-0.55).setPosition(-0.135, 1.335, 0.475); this.g.add(this.phone); this.M = new THREE.Matrix4();
    this.cam = new THREE.Vector3(); this.zoom = 1; this.open = false;
  }
  begin(camera, t) { for (const a of this.B) for (const b of a) b.k = 0; this.cam.copy(camera.position); this.zoom = Math.tan((camera.fov || 50) * Math.PI / 360) / Math.tan(25 * Math.PI / 180); uT.value = t; this.n = 0; this.np = 0; }
  slot(L, d) { d *= this.zoom; const a = this.B[L.k]; let l = d < this.R[0] ? 0 : d < this.R[1] ? 1 : 2; while (l < 2 && a[l].k >= a[l].n) l++; const b = a[l]; if (b.k >= b.n) return null; this.n++; return b; }
  fill(b, i, L, pose, ph, turn, glow) { const o = i * 4, c = L.c, e = b.e; e.iC1.array.set(c.slice ? [c[0], c[1], c[2], c[3]] : c, o); const q = e.iC2.array, p = e.iP.array, x = e.iQ.array; q[o] = c[4]; q[o + 1] = c[5]; q[o + 2] = c[6]; q[o + 3] = c[7]; p[o] = pose; p[o + 1] = ph % 6.28319; p[o + 2] = turn; p[o + 3] = L.seed; x[o] = L.pat; x[o + 1] = glow; x[o + 2] = L.hd; x[o + 3] = L.face; if (pose === 4 && b.l < 2 && this.np < 400) this.phone.setMatrixAt(this.np++, this.M.fromArray(b.M, i * 16).multiply(this.phoneAt)); }
  // feet at (x, y, z), facing yaw
  add(L, x, y, z, yaw, pose, ph = 0, turn = 0, glow = 0, s = 1) {
    const b = this.slot(L, Math.hypot(x - this.cam.x, y - this.cam.y, z - this.cam.z)); if (!b) return; const i = b.k++, o = i * 16, M = b.M, h = L.h * s, S = Math.sin(yaw) * h, C = Math.cos(yaw) * h;
    M[o] = C; M[o + 1] = 0; M[o + 2] = -S; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = h; M[o + 6] = 0; M[o + 7] = 0; M[o + 8] = S; M[o + 9] = 0; M[o + 10] = C; M[o + 11] = 0; M[o + 12] = x; M[o + 13] = y; M[o + 14] = z; M[o + 15] = 1; this.fill(b, i, L, pose, ph, turn, glow);
  }
  addM(L, m, pose, ph = 0, turn = 0, glow = 0) { const e = m.elements, b = this.slot(L, Math.hypot(e[12] - this.cam.x, e[13] - this.cam.y, e[14] - this.cam.z)); if (!b) return; const i = b.k++; b.M.set(e, i * 16); this.fill(b, i, L, pose, ph, turn, glow); }
  end() { this.phone.count = this.np; this.phone.visible = this.np > 0; this.phone.instanceMatrix.needsUpdate = true;
    for (const a of this.B) for (const b of a) { b.m.count = b.k; b.m.visible = b.k > 0; if (b.k) for (const t of [b.m.instanceMatrix, b.e.iC1, b.e.iC2, b.e.iP, b.e.iQ]) { t.clearUpdateRanges(); t.addUpdateRange(0, b.k * t.itemSize); t.needsUpdate = true; } } }
}
