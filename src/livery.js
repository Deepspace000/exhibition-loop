// The outside of the trains, drawn by the graphics card from the real sizes of the trains, so every edge stays sharp however close the camera is.
// NGR (700 sets), EMU (sets 1 to 88, the yellow face with three windows) and SMU260. Places are in metres: x across, y up, d = ahead of the cab's back wall.
import * as THREE from 'three';
const col = h => { const c = new THREE.Color(h); return `vec3(${[c.r, c.g, c.b].map(v => v.toFixed(5)).join(',')})`; };
let ink = null; function inks() {      // the words and signs: four rows of 1024 x 128
  if (ink) return ink; const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d'), T = (t, x, y, s, col, font = 'bold', al = 'left', max) => { g.fillStyle = col; g.font = `${font} ${s}px Arial`; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(t, x, y, max); };
  const swirl = (x, y, r, a, b) => { g.fillStyle = a; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = b; for (const k of [0, Math.PI]) { g.save(); g.translate(x, y); g.rotate(k - 0.5); g.beginPath(); g.moveTo(-r * 0.1, -r * 0.12); g.bezierCurveTo(r * 0.1, -r * 0.6, r * 0.7, -r * 0.5, r * 0.74, r * 0.02); g.bezierCurveTo(r * 0.5, -r * 0.22, r * 0.2, -r * 0.14, r * 0.02, r * 0.1); g.fill(); g.restore(); } };
  swirl(70, 64, 54, '#fff', '#101214'); T('TRANSLink', 150, 68, 92, '#fff', '900', 'left', 478);      // row 0: the front of the NGR
  const rail = (y, a, b) => { g.save(); g.translate(0, y); g.fillStyle = a; g.beginPath(); g.moveTo(44, 16); g.lineTo(190, 16); g.quadraticCurveTo(206, 16, 200, 34); g.lineTo(172, 98); g.quadraticCurveTo(166, 112, 150, 112); g.lineTo(12, 112); g.quadraticCurveTo(-2, 112, 6, 94); g.lineTo(32, 28); g.quadraticCurveTo(36, 16, 44, 16); g.fill(); g.strokeStyle = b; g.lineWidth = 13; g.beginPath(); g.moveTo(30, 92); g.lineTo(84, 92); g.lineTo(108, 36); g.lineTo(62, 36); g.lineTo(44, 78); g.moveTo(104, 96); g.lineTo(130, 36); g.lineTo(178, 36); g.lineTo(166, 66); g.lineTo(122, 66); g.moveTo(146, 66); g.lineTo(156, 96); g.stroke(); g.restore(); T('QueenslandRail', 226, y + 68, 104, a, 'bold', 'left', 735); };
  rail(128, '#a80f18', '#ffffff'); rail(256, '#ffffff', '#c4262e');      // rows 1 and 2
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(20, 392); g.lineTo(100, 392); g.lineTo(100, 450); g.quadraticCurveTo(96, 486, 60, 500); g.quadraticCurveTo(24, 486, 20, 450); g.fill(); g.fillStyle = '#17191d'; g.fillRect(30, 440, 60, 6); g.fillRect(57, 402, 6, 80); T('Queensland', 128, 424, 62, '#fff'); T('Government', 128, 482, 62, '#fff');      // row 3
  swirl(66, 576, 46, '#f2a31c', '#164f97'); T('TRANSLink', 130, 582, 84, '#fff', '900', 'left', 500); T('Visit translink.com.au', 130, 680, 46, '#dfe9f6', 'normal'); T('Call 13 12 30', 130, 736, 46, '#dfe9f6', 'normal');      // rows 4 and 5
  T('A', 40, 840, 110, '#fff', 'bold'); for (const [k, x] of [[0, 260], [1, 420]]) { g.fillStyle = '#f2b51d'; g.fillRect(x, 776, 120, 116); g.fillStyle = '#16181a'; g.beginPath(); g.moveTo(x + 60, 786); g.lineTo(x + 112, 882); g.lineTo(x + 8, 882); g.fill(); g.fillStyle = '#f2b51d'; g.fillRect(x + 54, 816, 12, 36); g.fillRect(x + 54, 860, 12, 12); }
  ink = new THREE.CanvasTexture(c); ink.colorSpace = THREE.SRGBColorSpace; ink.anisotropy = 16; return ink;
}
const HEAD = `
varying vec3 vT; varying vec3 vUpV; uniform sampler2D uInk; uniform vec4 uCar; uniform vec4 uSpan[3]; uniform vec2 uDoor;   // uCar: half length, cab wall z, cab (0/1)
vec3 pC; float pR, pM, pE, pN, pG = 0.0;      // pG: 1 = glass, 2 = an open doorway
void glz(float d){
#ifdef PANE
  d -= 0.015;
#endif
  if (d < 0.0) pG = 1.0; }
#if defined(SEE) || defined(PANE)
varying vec3 vCam; bool outside(vec3 p){ vec3 n = cross(dFdx(p), dFdy(p)), g = p - vec3(0.0, 2.0, clamp(p.z, -uCar.x + 1.0, uCar.y - 1.0)); return dot(n, vCam - p) * dot(n, g) > 0.0; }      // is this face seen from outside the train?
#endif
float rb(vec2 p, vec2 h, float r){ vec2 q = abs(p) - h + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
void lay(vec3 c, float r, float m, float d){ float k = clamp(0.5 - d / max(fwidth(d), 1e-5), 0.0, 1.0); pC = mix(pC, c, k); pR = mix(pR, r, k); pM = mix(pM, m, k); pE *= 1.0 - k; if (d < 0.0) pG = 0.0; }
void line(vec3 c, float d, float w){ float a = fwidth(d), k = clamp((w - abs(d)) / max(a, 1e-5) + 0.5, 0.0, 1.0) * min(1.0, 2.0 * w / max(a, 1e-5)); pC = mix(pC, c, k); pM *= 1.0 - k; pE *= 1.0 - k; if (abs(d) < w) pG = 0.0; }
void word(vec2 p, vec2 c, vec2 h, vec4 cell){ vec2 q = (p - c) / h * 0.5 + 0.5; vec2 u = vec2(mix(cell.x, cell.z, q.x), 1.0 - mix(cell.w, cell.y, q.y)); vec4 t = textureGrad(uInk, u, dFdx(u), dFdy(u)); if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) return; pC = mix(pC, t.rgb / max(t.a, 0.01), t.a); pR = mix(pR, 0.4, t.a); pM *= 1.0 - t.a; pE *= 1.0 - t.a; if (t.a > 0.5) pG = 0.0; }
float door(float z){ return min(abs(z - uDoor.x), abs(z - uDoor.y)); } float dNear(float z){ return abs(z - uDoor.x) < abs(z - uDoor.y) ? z - uDoor.x : z - uDoor.y; }
float l3(float y, vec2 a, vec2 b){ return mix(a.y, b.y, clamp((y - a.x) / (b.x - a.x), 0.0, 1.0)); }
`;
const C = Object.fromEntries(Object.entries({ SIL: 0xb3b8bc, LOW: 0x8d9297, YEL: 0xf4ab12, BLK: 0x0b0c0f, GLS: 0x12171b, SEAM: 0x2b2e31, ROOF: 0xa9adb0, BLIND: 0xa3ada8, RED: 0xc22034, BLU: 0x1a5596, GRN: 0x127a48, CHR: 0xd5d9dc, DGR: 0x6a6f74, STL: 0x8f9599, RIBD: 0x6f7579, CREAM: 0xcfcabb, EDGE: 0xe0ad4c, EYEL: 0xf3a60d, SKIRT: 0x23272b, WARN: 0xf2b51d, GLE: 0x1d2a2e }).map(([k, v]) => [k, col(v)]));
const on = s => s.replace(/\$(\w+)/g, (_, k) => C[k] || (() => { throw new Error('colour ' + k); })());
const NGR = on(`
void paint(vec3 p, float sd, vec3 tex, float texE){
  float H = uCar.x, d = p.z - uCar.y, ax = abs(p.x), y = p.y; bool cab = uCar.z > 0.5; float dz = dNear(p.z); vec2 q = vec2(p.z, y);
  pC = $SIL; pR = 0.26; pM = 0.45; pE = 0.0; pN = 0.0;
  if (y > 3.3 && !(cab && d > 0.02)) { pC = $ROOF; pR = 0.5; pM = 0.3; float rb_ = abs(fract(p.x * 7.0) - 0.5); pC *= 0.93 + 0.07 * smoothstep(0.05, 0.12, rb_); }
  lay($LOW, 0.34, 0.45, y - 0.98); line($DGR, y - 0.98, 0.006); line($SEAM, y - 3.2, 0.012); line($DGR, y - 3.08, 0.004);
  if (!cab || d < 0.0) {
    float end = cab ? uCar.y - 1.72 : H - 0.42; lay($BLK, 0.12, 0.35, max(abs(y - 2.32) - 0.54, max(-H + 0.42 - p.z, p.z - end)));
    for (int i = 0; i < 3; i++) { vec4 S = uSpan[i]; if (p.z > S.x && p.z < S.y) { float k = fract((p.z - S.x) / S.w) * S.w - S.w * 0.5; float g = rb(vec2(k, y - 2.31), vec2(S.w * 0.5 - 0.07, 0.42), 0.05); line($DGR, g - 0.012, 0.006); lay($GLS, 0.05, 0.7, g); glz(g); if (g < 0.0) { pC = mix(pC, tex, 0.65); pE = texE; } } }
    // beside the doors: blue and red, with the words
    float s1 = rb(vec2(dz + 1.2, y - 2.32), vec2(0.27, 0.54), 0.004), s2 = rb(vec2(dz - 1.2, y - 2.32), vec2(0.27, 0.54), 0.004); lay($BLU, 0.25, 0.0, s1); lay($RED, 0.25, 0.0, s2);
    float m = -sd; word(vec2(dz * m, y), vec2(-1.2 * m, 2.42), vec2(0.235, 0.085), vec4(0.0, 0.5, 0.62, 0.62)); word(vec2(dz * m, y), vec2(-1.2 * m, 2.2), vec2(0.2, 0.06), vec4(0.1, 0.62, 0.62, 0.75)); word(vec2(dz * m, y), vec2(1.2 * m, 2.34), vec2(0.235, 0.036), vec4(0.0, 0.25, 0.95, 0.375));
    lay($SEAM, 0.5, 0.0, rb(vec2(dz, y - 1.95), vec2(0.955, 1.25), 0.03)); lay($YEL, 0.32, 0.0, rb(vec2(dz, y - 1.95), vec2(0.935, 1.235), 0.03)); if (abs(dz) < 0.78 && y > 1.02 && y < 3.06) { pG = 2.0; pC = tex; pR = 0.5; pM = 0.0; pE = texE; }
    line($LOW, max(abs(fract(p.z / 3.0) - 0.5) * 3.0, y < 1.7 ? 0.0 : 1.0), 0.004);
    if (abs(p.z - uDoor.x - 2.1) < 0.6) { float g = rb(vec2(p.z - uDoor.x - 2.1, y - 2.97), vec2(0.5, 0.075), 0.02); lay($BLK, 0.15, 0.0, g); vec2 k = fract(vec2(p.z, y) / 0.03) - 0.5; if (g < -0.02 && fract(sin(floor(p.z / 0.12) * 12.99) * 43758.5) > 0.35) { float a = smoothstep(0.35, 0.2, length(k)) * step(abs(y - 2.97), 0.045); pC = mix(pC, vec3(0.9, 0.3, 0.02), a); pE = max(pE, a * 2.0); } }
    lay($GRN, 0.4, 0.0, rb(vec2(dz - 1.16, y - 1.29), vec2(0.16, 0.09), 0.01)); lay($LOW, 0.4, 0.2, rb(vec2(abs(dz) - 2.3, y - 1.5), vec2(0.11, 0.13), 0.015)); line($DGR, rb(vec2(abs(dz) - 2.3, y - 1.5), vec2(0.11, 0.13), 0.015), 0.005);
    // black rubber at the ends of the car
    if (!cab || p.z < 0.0) lay($SEAM, 0.6, 0.0, H - 0.05 - abs(p.z));
  }
  if (!cab) return;
  if (d < 0.3) {      // behind the cab: the crest, the slanting stripes, the cab door
    float m = -sd, e = d * m; word(vec2(e, y), vec2(-2.1 * m, 2.36), vec2(0.26, 0.085), vec4(0.0, 0.375, 0.5, 0.5));
    for (int i = 0; i < 3; i++) { float k = d + 2.35 + float(i) * 0.42 - (y - 1.35) * 0.62; lay(mix($LOW, $DGR, float(2 - i) * 0.35 + 0.3), 0.35, 0.4, max(abs(k) - 0.085, abs(y - 1.36) - 0.37)); }
    float g = rb(vec2(d + 1.25, y - 2.02), vec2(0.43, 1.05), 0.1); lay($SIL, 0.28, 0.45, g); line($SEAM, g, 0.012); lay($BLK, 0.1, 0.3, rb(vec2(d + 1.25, y - 2.38), vec2(0.31, 0.5), 0.07)); lay($GLS, 0.05, 0.7, rb(vec2(d + 1.25, y - 2.38), vec2(0.27, 0.46), 0.05)); glz(rb(vec2(d + 1.25, y - 2.38), vec2(0.27, 0.46), 0.05)); lay($SEAM, 0.4, 0.3, rb(vec2(d + 0.98, y - 1.74), vec2(0.07, 0.025), 0.02));
  }
  float side = smoothstep(0.0, 0.1, ax - 1.1);      // the cab's own side window, its front edge leaning back
  if (d > -0.85 && d < 1.2 && ax > 1.02) { float g = max(max(-0.72 - d, 1.95 - y), max(y - 2.9, (d - 0.92 + (y - 1.95) * 0.52) * 0.887)); g = max(g, ((d - 0.62) - (y - 1.95) * 0.9) * 0.743); lay($BLK, 0.08, 0.3, g - 0.03); line($LOW, g + 0.03, 0.006); lay($GLS, 0.05, 0.7, g + 0.045); glz(g + 0.045); line($BLK, max(abs(d + 0.08) , g + 0.04), 0.022); }
  if (d < -1.5) return;
  // the front, as seen from straight ahead
  float mw = y < 1.95 ? l3(y, vec2(1.5, 0.5), vec2(1.95, 0.5)) + 0.47 * sqrt(clamp((y - 1.5) / 0.45, 0.0, 1.0)) : y < 2.5 ? l3(y, vec2(1.95, 0.97), vec2(2.5, 1.06)) : y < 3.2 ? l3(y, vec2(2.5, 1.06), vec2(3.2, 1.05)) : l3(y, vec2(3.2, 1.05), vec2(3.87, 0.8));
  float sm = 1.6 - 0.07 * ax * ax, yt = y < 2.1 ? l3(y, vec2(1.55, 0.26), vec2(2.1, 0.13)) : 0.12, mask = max(max(ax - mw, sm - y), 0.02 - d), arch = max(max(ax - mw - yt, sm - y), 0.0 - d);
  float run = max(max(abs(y - 3.4) - 0.085, d - 0.62), -1.25 - d); lay($YEL, 0.3, 0.0, run); lay($YEL, 0.3, 0.0, arch);
  if (d > 0.3) {
    float low = 1.17 + 0.4 * smoothstep(0.5, 1.0, ax) * smoothstep(0.5, 1.0, ax); lay($YEL, 0.3, 0.0, max(max(low - y, y - sm), ax - 0.965)); lay($BLK, 0.07, 0.2, mask); line($SEAM, max(abs(y - sm), ax - 0.97), 0.008); line($SEAM, max(abs(ax - 0.97 + 0.12 * smoothstep(1.2, 0.7, y)), y - sm), 0.008); line($DGR, max(abs(ax - 1.18 + (y - 1.6) * 0.1), max(y - 2.0, 1.0 - y)), 0.004);
    vec2 w = vec2(ax, y - 2.52); float gl = max(rb(w, vec2(0.95 - (y - 2.0) * 0.045, 0.56), 0.09), (ax - 0.93 - (y - 1.98) * 0.95) * 0.72); line($DGR, gl, 0.006); lay($GLS, 0.04, 0.65, gl); glz(gl); lay($BLK, 0.1, 0.2, max(gl, y - 2.13)); lay($BLIND, 0.25, 0.0, max(rb(vec2(ax, y - 2.88), vec2(0.86, 0.155), 0.03), gl + 0.03)); if (y > 2.72 && gl < -0.05 && ax < 0.86) { pC *= 0.86 + 0.14 * smoothstep(2.72, 3.0, y); pC *= 1.0 - 0.25 * smoothstep(0.004, 0.0, abs(y - 2.75)); }
    line($DGR, max(abs(gl + 0.03), 2.1 - y), 0.003); word(vec2(p.x, y), vec2(-0.72, 2.06), vec2(0.045, 0.06), vec4(0.02, 0.76, 0.14, 0.88)); lay($DGR, 0.3, 0.3, max(rb(vec2(p.x + 0.3, y - 2.06), vec2(0.07, 0.035), 0.01), gl + 0.02)); lay($BLK, 0.1, 0.0, length(vec2(p.x + 0.3, y - 2.06)) - 0.024);
    float ds = rb(vec2(p.x, y - 3.33), vec2(0.55, 0.125), 0.025); lay($SEAM, 0.3, 0.1, ds); line($DGR, ds, 0.006);
    for (int i = 0; i < 2; i++) { vec2 c = i == 0 ? vec2(0.82, 3.3) : vec2(0.86, 3.53); float r = i == 0 ? 0.125 : 0.085, g = length(vec2(ax, y) - c) * 1.0; lay($SEAM, 0.3, 0.2, g - r); line($DGR, g - r, 0.005); lay($CHR, 0.15, 0.9, g - r + 0.018); }
    float hp = max(abs(y - 3.68) - 0.13, ax - 0.5 - (y - 3.68) * 0.9); line($DGR, hp, 0.006); float ho = length(vec2((ax - 0.19) / 1.25, (y - 3.67) * 1.0)); line($DGR, ho - 0.1, 0.008); lay(vec3(0.002), 0.9, 0.0, ho - 0.09);
    word(vec2(p.x, y), vec2(0.0, 1.8), vec2(0.43, 0.052), vec4(0.0, 0.0, 0.62, 0.125));
    if (ax > 0.7) { float g = length(vec2(ax - 0.78, y - 1.13)); lay($DGR, 0.4, 0.3, g - 0.016); }
  }
}`);
const EMU = on(`
void rivet(vec2 p, float y, float w){ vec2 q = vec2(mod(p.x, 0.16) - 0.08, p.y - y); if (abs(p.x) < w) lay($EDGE * 0.55, 0.4, 0.1, length(q) - 0.0085); }
void paint(vec3 p, float sd, vec3 tex, float texE){
  float H = uCar.x, d = p.z - uCar.y, ax = abs(p.x), y = p.y; bool cab = uCar.z > 0.5; float dz = dNear(p.z);
  pC = $STL; pR = 0.36; pM = 0.85; pE = 0.0; pN = 0.0; float fy = fwidth(y);
  if (y > 3.32) { pC = $LOW * 0.75; pR = 0.6; pM = 0.4; pC *= 0.9 + 0.1 * smoothstep(0.1, 0.3, abs(fract(p.x * 5.0) - 0.5)); }
  if (y < 3.32) {      // pressed ribs: low on the side and over the windows
    float rib = step(0.66, y) * step(y, 1.86) + step(3.0, y); float f = fract(y / 0.0785), fade = smoothstep(0.05, 0.012, fy); pN = rib * fade * (smoothstep(0.1, 0.3, f) - smoothstep(0.3, 0.5, f) - smoothstep(0.5, 0.7, f) + smoothstep(0.7, 0.9, f)) * 0.9; pC *= 1.0 - rib * (0.34 * fade * smoothstep(0.62, 0.8, f) * (1.0 - smoothstep(0.9, 1.0, f)) + 0.06 * (1.0 - fade)); pC = mix(pC, $DGR, 0.25 * smoothstep(1.9, 0.6, y)); }
  line($SEAM, y - 0.62, 0.012); line($SEAM, y - 3.32, 0.015);
  if (!cab || d < -0.02) {
    for (int i = 0; i < 3; i++) { vec4 S = uSpan[i]; if (p.z > S.x && p.z < S.y) { float k = fract((p.z - S.x) / S.w) * S.w - S.w * 0.5, hw = S.w * 0.5 - 0.1, g = rb(vec2(k, y - 2.38), vec2(hw, 0.5), 0.07); lay($SEAM, 0.5, 0.2, g - 0.012); lay($CHR * 0.8, 0.35, 0.8, g); float n = max(1.0, floor(hw * 2.0 / 0.62 + 0.5)), w = hw * 2.0 / n, j = fract((k + hw) / w) * w - w * 0.5, gl = max(rb(vec2(j, y - 2.38), vec2(w * 0.5 - 0.03, 0.45), 0.045), g + 0.03); lay($GLS, 0.05, 0.7, gl); glz(gl); if (gl < 0.0) { pC = mix(pC, tex, 0.5); pE = max(texE, 0.35); } line($CHR * 0.7, max(abs(y - 2.66), gl), 0.018); line($SEAM, max(abs(j), gl), 0.006); } }
    float r1 = rb(vec2(abs(dz) - 1.04, y - 2.42), vec2(0.13, 0.5), 0.01); lay($RED, 0.35, 0.0, r1); float m = -sd; word(vec2(dz * m, y), vec2(sign(dz * m) * 1.04, 2.42), vec2(0.115, 0.018), vec4(0.0, 0.25, 0.95, 0.375));
    lay($SEAM, 0.6, 0.0, rb(vec2(dz, y - 2.0), vec2(0.905, 1.12), 0.02)); lay($CREAM, 0.4, 0.0, rb(vec2(dz, y - 2.0), vec2(0.885, 1.1), 0.02)); lay($EDGE, 0.4, 0.0, rb(vec2(dz, y - 2.02), vec2(0.83, 1.04), 0.02)); if (abs(dz) < 0.8 && y > 1.02 && y < 3.02) { pG = 2.0; pC = tex; pR = 0.5; pM = 0.0; pE = texE; }
    lay($GRN, 0.4, 0.0, rb(vec2(dz - 1.03, y - 1.42), vec2(0.12, 0.06), 0.01)); lay($CREAM, 0.45, 0.0, max(abs(H - 0.2 - abs(p.z)) - 0.085, (cab && p.z > 0.0) ? 1.0 : 0.5 - y)); lay($SEAM, 0.6, 0.0, H - 0.06 - ((cab && p.z > 0.0) ? 0.0 : abs(p.z)));
  }
  if (!cab) return;
  float g = rb(vec2(d + 1.2, y - 2.02), vec2(0.43, 1.03), 0.05); lay($SEAM, 0.6, 0.0, g); lay($STL * 0.9, 0.38, 0.7, g + 0.03); lay($GLS, 0.06, 0.6, rb(vec2(d + 1.2, y - 2.42), vec2(0.28, 0.44), 0.05)); glz(rb(vec2(d + 1.2, y - 2.42), vec2(0.28, 0.44), 0.05));
  if (d < -0.42) return; pN = 0.0;
  float front = -0.4 - d; lay($SEAM, 0.5, 0.0, front - 0.02); lay($EYEL, 0.3, 0.0, front); if (y < 1.02) { pC = $SKIRT; pR = 0.5; pM = 0.1; } lay($SEAM, 0.5, 0.0, max(max(front, y - 1.04), 1.0 - y));
  // the side of the cab: the corner window runs round
  if (ax > 1.2) { float q = rb(vec2(d - 0.18, y - 2.52), vec2(0.46, 0.5), 0.09); lay($BLK, 0.4, 0.0, q - 0.022); lay($GLE, 0.05, 0.6, q); glz(q); }
  if (d > 0.45) {
    float bow = 1.2 + 0.17 * ax * ax / 1.6; line($EDGE * 1.25, y - bow, 0.011); line($EDGE * 0.45, y - bow + 0.014, 0.005); rivet(vec2(p.x, y), bow + 0.035, 1.28); rivet(vec2(p.x, y), 1.965, 1.3); line($EDGE * 0.5, y - 1.995, 0.008); line($EDGE * 0.6, max(abs(y - 3.06), ax - 1.32), 0.006);
    float c0 = rb(vec2(p.x, y - 2.52), vec2(0.57, 0.48), 0.07), c1 = rb(vec2(ax - 1.0, y - 2.52), vec2(0.29, 0.48), 0.09); float w = min(c0, c1); line($EDGE * 0.7, w - 0.055, 0.006); lay($BLK, 0.35, 0.0, w - 0.026); lay($GLE, 0.04, 0.6, w); glz(max(w, y - 2.7)); if (w < -0.01) { float b = y > 2.72 ? 1.0 : 0.0; if (y > 2.7) pC = mix(pC, $BLIND * 0.75, 0.8); pC *= 1.0 - 0.5 * smoothstep(0.012, 0.0, abs(y - 2.71)); if (y < 2.2) pC *= 0.6; }
    lay($BLK, 0.25, 0.1, rb(vec2(p.x, y - 3.22), vec2(0.51, 0.125), 0.11)); line($EDGE * 0.6, rb(vec2(p.x, y - 3.22), vec2(0.55, 0.165), 0.13), 0.006);
    float lp = rb(vec2(ax - 1.0, y - 3.21), vec2(0.185, 0.085), 0.085); line($EDGE * 0.55, lp, 0.01); for (int i = 0; i < 2; i++) { float r = length(vec2(ax - (i == 0 ? 0.915 : 1.085), y - 3.21)); lay($EDGE * 0.6, 0.4, 0.2, r - 0.066); lay($BLK, 0.2, 0.2, r - 0.055); }
    word(vec2(p.x, y), vec2(0.03, 1.62), vec2(0.66, 0.095), vec4(0.0, 0.125, 0.95, 0.25));
    if (y < 1.0) { lay($LOW, 0.5, 0.3, y - 0.66 + 0.0); float r = length(vec2(ax - 0.8, y - 0.86)); lay($CHR, 0.2, 0.8, r - 0.085); lay($BLK, 0.5, 0.0, r - 0.07); lay($SEAM, 0.7, 0.2, rb(vec2(p.x, y - 0.82), vec2(0.36, 0.2), 0.02)); word(vec2(p.x, y), vec2(-0.44, 0.88), vec2(0.06, 0.09), vec4(0.254, 0.757, 0.372, 0.872)); word(vec2(p.x, y), vec2(0.44, 0.88), vec2(0.06, 0.09), vec4(0.254, 0.757, 0.372, 0.872)); rivet(vec2(p.x, y), 0.96, 1.2); }
  }
}`);
const SMU = on(`
void paint(vec3 p, float sd, vec3 tex, float texE){
  float d = p.z - uCar.y, ax = abs(p.x), y = p.y; bool cab = uCar.z > 0.5; pC = tex; pR = -1.0; pM = -1.0; pE = texE; pN = 0.0; float f = fract(y / 0.075), fade = smoothstep(0.05, 0.012, fwidth(y));
  if (y > 0.6 && y < 1.76 && door(p.z) > 0.9) pN = fade * 0.7 * sin(f * 6.2832);
  for (int i = 0; i < 3; i++) { vec4 S = uSpan[i]; if (p.z > S.x && p.z < S.y) { float k = fract((p.z - S.x) / S.w) * S.w - S.w * 0.5; glz(rb(vec2(k, y - 2.33), vec2(S.w * 0.5 - 0.2, 0.41), 0.01)); } } if (door(p.z) < 0.8 && y > 1.02 && y < 3.02) pG = 2.0; if (cab) glz(rb(vec2(d + 1.2, y - 2.4), vec2(0.3, 0.4), 0.02));
  if (!cab || d < -0.42) return; pR = 0.3; pM = 0.0; pC = $EYEL; pE = 0.0; pN = 0.0; line($SEAM, d + 0.41, 0.012);
  lay($LOW, 0.4, 0.7, y - 0.72); line($SEAM, y - 0.72, 0.008);
  if (ax > 1.15) { float q = rb(vec2(d - 0.12, y - 2.45), vec2(0.4, 0.46), 0.06); lay($BLK, 0.2, 0.0, q - 0.02); lay($GLE, 0.05, 0.6, q); glz(q); }
  if (d > 0.45) {
    lay($BLK, 0.1, 0.2, rb(vec2(p.x, y - 2.72), vec2(1.06, 0.76), 0.13)); for (int i = 0; i < 2; i++) { float q = rb(vec2(ax - 0.49, y - 2.53), vec2(0.455, 0.46), 0.06); line($DGR, q, 0.006); lay($GLE, 0.04, 0.6, q); glz(q); lay($BLIND * 0.7, 0.3, 0.0, max(q + 0.02, 2.86 - y)); }
    lay($SEAM, 0.4, 0.1, rb(vec2(p.x, y - 3.22), vec2(0.8, 0.17), 0.04)); lay($SEAM, 0.5, 0.0, rb(vec2(p.x, y - 3.66), vec2(0.37, 0.075), 0.03)); if (abs(y - 3.66) < 0.06 && ax < 0.34) lay($EYEL, 0.4, 0.0, abs(fract(p.x / 0.08) - 0.5) * 0.08 - 0.012);
    word(vec2(p.x, y), vec2(0.0, 1.76), vec2(0.66, 0.088), vec4(0.0, 0.125, 0.95, 0.25)); lay($SKIRT, 0.5, 0.0, rb(vec2(p.x, y - 1.12), vec2(0.64, 0.4), 0.07)); lay($BLK, 0.2, 0.1, rb(vec2(ax - 0.97, y - 1.38), vec2(0.18, 0.105), 0.07)); line($EDGE * 0.5, max(abs(y - 0.97), abs(ax - 0.98) - 0.22), 0.007); line($EDGE * 0.6, max(abs(y - 1.94), ax - 1.3), 0.005);
  }
}`);
// the sliding doors: their glass, in the same places as in the painted picture (src/trains.js)
const DOORS = `void paint(vec3 p, float sd, vec3 tex, float texE){ float dz = abs(dNear(p.z)); pC = tex; pR = -1.0; pM = -1.0; pE = texE; pN = 0.0; glz(rb(vec2(dz - uCar.w, p.y - 2.29), vec2(uCar.w > 0.425 ? 0.2 : 0.22, 0.54), 0.09)); }`;
const CODE = { NGR, EMU, SMU, DOORS };
// the same paint with holes for the windows (SEE), and only the dark glass in them (PANE)
const CUT = `
#ifdef SEE
  if (pG > 0.5) discard; if (!outside(vT)) { pC = vec3(0.42, 0.42, 0.39); pR = 0.7; pM = 0.0; pE = 0.0; pN = 0.0; }
#endif
#ifdef PANE
  vec3 p0 = vT; if (pG < 0.5 || pG > 1.5) discard; pC = vec3(0.006, 0.008, 0.009); pR = 0.04; pM = 0.0; pE = 0.0; pN = 0.0; diffuseColor.a = outside(vT) ? (uCar.z > 0.5 && p0.z > uCar.y - 1.6 ? 0.58 : 0.7) : 0.3;
#endif
`;
export function dressTrain(base, kind, car, what = '') {      // what: '' | 'SEE' | 'PANE'
  // car: { half, wall, cab, spans: three [from, to], doors: two }
  const m = base.clone(); m.name = 'train ' + kind; m.emissive = base.emissive; const span = car.spans.map(([a, b]) => { const n = Math.max(1, Math.round((b - a) / car.pane)); return new THREE.Vector4(a, b, n, (b - a) / n); });
  const U = { uInk: { value: inks() }, uCar: { value: new THREE.Vector4(car.half, car.wall, car.cab ? 1 : 0, car.pane < 1.8 ? 0.43 : 0.42) }, uSpan: { value: span }, uDoor: { value: new THREE.Vector2(...car.doors) } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = 'varying vec3 vT; varying vec3 vUpV;\n' + (what ? 'varying vec3 vCam;\n' : '') + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n ' + (what ? 'vCam = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; ' : '') + 'vT = position; vUpV = normalMatrix * vec3(0.0, 1.0, 0.0);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD + CODE[kind])
      .replace('#include <map_fragment>', '#include <map_fragment>\n paint(vT, sign(vT.x), diffuseColor.rgb, dot(texture2D(emissiveMap, vEmissiveMapUv).rgb, vec3(0.4))); ' + CUT + 'diffuseColor.rgb = pC;').replace('#include <premultiplied_alpha_fragment>', what === 'PANE' ? '' : '#include <premultiplied_alpha_fragment>')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n if (pR >= 0.0) roughnessFactor = pR;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n if (pM >= 0.0) metalnessFactor = pM;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal + normalize(vUpV) * pN);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance = emissive * vec3(1.0, 0.82, 0.58) * pE;'); };
  m.customProgramCacheKey = () => 'livery ' + kind + what; if (what) m.defines[what] = ''; if (what === 'PANE') { m.transparent = true; m.premultipliedAlpha = true; m.depthWrite = false; m.roughnessMap = m.metalnessMap = null; m.clearcoat = 0; m.envMapIntensity = 1.1; } return m;
}
