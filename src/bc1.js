// Packs a picture into the graphics card's own 8-to-1 format (BC1, also called DXT1), with every smaller copy for the distance.
// The card draws straight from the packed form, so a 4096 x 5120 ground picture takes 14 MB there instead of 112 MB.
// No imports: this file runs both in the page and as a background worker (see groundpack.js).
const E5 = new Uint8Array(32), E6 = new Uint8Array(64);
for (let i = 0; i < 32; i++) E5[i] = (i << 3) | (i >> 2);
for (let i = 0; i < 64; i++) E6[i] = (i << 2) | (i >> 4);
// one flat colour: the pair of end colours whose 2/3 mix lands nearest to it
const O5 = new Uint8Array(512), O6 = new Uint8Array(512);
for (const [O, E, n] of [[O5, E5, 32], [O6, E6, 64]]) for (let v = 0; v < 256; v++) {
  let be = 1e9;
  for (let mn = 0; mn < n; mn++) for (let mx = mn; mx < n; mx++) { const e = Math.abs(Math.round((2 * E[mx] + E[mn]) / 3) - v) + 0.03 * (E[mx] - E[mn]); if (e < be) { be = e; O[v * 2] = mx; O[v * 2 + 1] = mn; } }
}
// screen values <-> light, so the smaller copies are averaged the way the card would do it
const S2L = new Float32Array(256), L2S = new Uint8Array(4096);
for (let i = 0; i < 256; i++) { const c = i / 255; S2L[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
for (let i = 0; i < 4096; i++) { const l = i / 4095; L2S[i] = Math.round(255 * (l <= 0.0031308 ? l * 12.92 : 1.055 * Math.pow(l, 1 / 2.4) - 0.055)); }

function half(s, w, h) {
  const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1), d = new Uint8ClampedArray(nw * nh * 4);
  for (let y = 0; y < nh; y++) {
    const y0 = Math.min(h - 1, y * 2) * w, y1 = Math.min(h - 1, y * 2 + 1) * w;
    for (let x = 0; x < nw; x++) {
      const x0 = Math.min(w - 1, x * 2), x1 = Math.min(w - 1, x * 2 + 1), a = (y0 + x0) * 4, b = (y0 + x1) * 4, c = (y1 + x0) * 4, e = (y1 + x1) * 4, o = (y * nw + x) * 4;
      for (let k = 0; k < 3; k++) d[o + k] = L2S[Math.round((S2L[s[a + k]] + S2L[s[b + k]] + S2L[s[c + k]] + S2L[s[e + k]]) * 1023.75)];
      d[o + 3] = 255;
    }
  }
  return d;
}

const R = new Float32Array(16), G = new Float32Array(16), B = new Float32Array(16), I0 = new Uint8Array(16), I1 = new Uint8Array(16), PAL = new Float32Array(12);
const W1 = [3, 0, 2, 1], PROD = [0x090000, 0x000900, 0x040102, 0x010402];
// which of the four colours of a block each of its 16 points is nearest to; returns the squared error
function match(c0, c1, idx) {
  PAL[0] = E5[c0 >> 11]; PAL[1] = E6[(c0 >> 5) & 63]; PAL[2] = E5[c0 & 31]; PAL[3] = E5[c1 >> 11]; PAL[4] = E6[(c1 >> 5) & 63]; PAL[5] = E5[c1 & 31];
  for (let k = 0; k < 3; k++) { PAL[6 + k] = Math.round((2 * PAL[k] + PAL[3 + k]) / 3); PAL[9 + k] = Math.round((PAL[k] + 2 * PAL[3 + k]) / 3); }
  let err = 0;
  for (let i = 0; i < 16; i++) {
    let b = 0, bd = 1e9; const r = R[i], g = G[i], bl = B[i];
    for (let p = 0; p < 4; p++) { const dr = r - PAL[p * 3], dg = g - PAL[p * 3 + 1], db = bl - PAL[p * 3 + 2], d = dr * dr + dg * dg + db * db; if (d < bd) { bd = d; b = p; } }
    idx[i] = b; err += bd;
  }
  return err;
}

function level(s, w, h, stat) {
  const bw = (w + 3) >> 2, bh = (h + 3) >> 2, out = new Uint8Array(bw * bh * 8); let o = 0;
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++, o += 8) {
    let mnR = 255, mxR = 0, mnG = 255, mxG = 0, mnB = 255, mxB = 0, sR = 0, sG = 0, sB = 0;
    for (let j = 0; j < 4; j++) { const row = Math.min(h - 1, by * 4 + j) * w; for (let i = 0; i < 4; i++) { const q = (row + Math.min(w - 1, bx * 4 + i)) * 4, r = s[q], g = s[q + 1], b = s[q + 2], k = j * 4 + i; R[k] = r; G[k] = g; B[k] = b; sR += r; sG += g; sB += b; if (r < mnR) mnR = r; if (r > mxR) mxR = r; if (g < mnG) mnG = g; if (g > mxG) mxG = g; if (b < mnB) mnB = b; if (b > mxB) mxB = b; } }
    let c0, c1, idx = I0;
    if (mxR === mnR && mxG === mnG && mxB === mnB) {      // one flat colour: both ends from the table, every point on the 2/3 mix
      c0 = (O5[mnR * 2] << 11) | (O6[mnG * 2] << 5) | O5[mnB * 2]; c1 = (O5[mnR * 2 + 1] << 11) | (O6[mnG * 2 + 1] << 5) | O5[mnB * 2 + 1];
      out[o] = c0 & 255; out[o + 1] = c0 >> 8; out[o + 2] = c1 & 255; out[o + 3] = c1 >> 8; out[o + 4] = out[o + 5] = out[o + 6] = out[o + 7] = 0xaa; continue;
    }
    // the line through colour space that the block's colours lie along
    const mR = sR / 16, mG = sG / 16, mB = sB / 16; let c00 = 0, c01 = 0, c02 = 0, c11 = 0, c12 = 0, c22 = 0;
    for (let k = 0; k < 16; k++) { const r = R[k] - mR, g = G[k] - mG, b = B[k] - mB; c00 += r * r; c01 += r * g; c02 += r * b; c11 += g * g; c12 += g * b; c22 += b * b; }
    let vr = mxR - mnR, vg = mxG - mnG, vb = mxB - mnB;
    for (let it = 0; it < 4; it++) { const r = vr * c00 + vg * c01 + vb * c02, g = vr * c01 + vg * c11 + vb * c12, b = vr * c02 + vg * c12 + vb * c22, m = Math.max(Math.abs(r), Math.abs(g), Math.abs(b)) || 1; vr = r / m; vg = g / m; vb = b / m; }
    if (Math.abs(vr) + Math.abs(vg) + Math.abs(vb) < 1e-6) { vr = 0.299; vg = 0.587; vb = 0.114; }
    let lo = 1e9, hi = -1e9, li = 0, hiI = 0;
    for (let k = 0; k < 16; k++) { const d = R[k] * vr + G[k] * vg + B[k] * vb; if (d < lo) { lo = d; li = k; } if (d > hi) { hi = d; hiI = k; } }
    const to = k => (((R[k] * 31 + 127) / 255 | 0) << 11) | (((G[k] * 63 + 127) / 255 | 0) << 5) | ((B[k] * 31 + 127) / 255 | 0);
    c0 = to(hiI); c1 = to(li); let err = match(c0, c1, I0);
    // one round of fitting the two end colours to the points as they were sorted
    let akku = 0, a1r = 0, a1g = 0, a1b = 0;
    for (let k = 0; k < 16; k++) { const st = I0[k], w1 = W1[st]; akku += PROD[st]; a1r += w1 * R[k]; a1g += w1 * G[k]; a1b += w1 * B[k]; }
    const a2r = 3 * sR - a1r, a2g = 3 * sG - a1g, a2b = 3 * sB - a1b, xx = akku >> 16, yy = (akku >> 8) & 255, xy = akku & 255, det = xx * yy - xy * xy;
    if (det) {
      const f5 = 3 * 31 / 255 / det, f6 = 3 * 63 / 255 / det, cl = (v, n) => v < 0 ? 0 : v > n ? n : v | 0;
      const n0 = (cl((a1r * yy - a2r * xy) * f5 + 0.5, 31) << 11) | (cl((a1g * yy - a2g * xy) * f6 + 0.5, 63) << 5) | cl((a1b * yy - a2b * xy) * f5 + 0.5, 31);
      const n1 = (cl((a2r * xx - a1r * xy) * f5 + 0.5, 31) << 11) | (cl((a2g * xx - a1g * xy) * f6 + 0.5, 63) << 5) | cl((a2b * xx - a1b * xy) * f5 + 0.5, 31);
      if (n0 !== c0 || n1 !== c1) { const e2 = match(n0, n1, I1); if (e2 < err) { err = e2; c0 = n0; c1 = n1; idx = I1; } }
    }
    if (stat) stat.sse += err;
    if (c0 === c1) idx.fill(0); else if (c0 < c1) { const t = c0; c0 = c1; c1 = t; for (let k = 0; k < 16; k++) idx[k] ^= 1; }      // the first end must be the larger number, or the card reads the block as three colours and a hole
    out[o] = c0 & 255; out[o + 1] = c0 >> 8; out[o + 2] = c1 & 255; out[o + 3] = c1 >> 8;
    for (let j = 0; j < 4; j++) out[o + 4 + j] = idx[j * 4] | (idx[j * 4 + 1] << 2) | (idx[j * 4 + 2] << 4) | (idx[j * 4 + 3] << 6);
  }
  return out;
}

// px: the picture as red, green, blue, alpha bytes (alpha is not used). Returns every size from full down to 1 x 1, and how close the full size is to the original (dB, higher is closer).
export function packBC1(px, w, h) {
  const mips = [], stat = { sse: 0 }; let cur = px, cw = w, ch = h;
  for (;;) { mips.push({ data: level(cur, cw, ch, mips.length ? null : stat), width: cw, height: ch }); if (cw === 1 && ch === 1) break; cur = half(cur, cw, ch); cw = Math.max(1, cw >> 1); ch = Math.max(1, ch >> 1); }
  return { mips, psnr: +(10 * Math.log10(255 * 255 / Math.max(1e-9, stat.sse / (w * h * 3)))).toFixed(1) };
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = e => { const r = packBC1(e.data.px, e.data.w, e.data.h); self.postMessage(r, r.mips.map(m => m.data.buffer)); };
