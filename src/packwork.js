// Runs beside the game, in its own thread: fetches one suburb pack and turns it back into lists of points, so the picture never waits for it.
// A pack (made by tools/packs_page.js) is one file per map square: a list of meshes, then their numbers. What is repeated is stored once:
// - every corner of the map (x, z) once, and then only which corner a point uses; the same for colours and other values that come back;
// - a corner as the difference from a guess (the one before it, the fourth corner of a rectangle, or the same step as four corners ago);
// - other numbers as the difference from the one before, low and high bytes apart;
// - the direction of a flat wall or roof not at all: it follows from its corners.
const inflate = async buf => new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
const zz = v => v >>> 1 ^ -(v & 1);
export async function unpack(buf) {
  const b = await inflate(buf), n = new DataView(b.buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))); let at = 4 + n; const move = [];
  const bytes = c => { const o = b.subarray(at, at + c); at += c; return o; }, wide = (c, w) => { const o = new Uint32Array(c); for (let k = 0; k < w; k++) { const q = bytes(c), f = 2 ** (8 * k); for (let i = 0; i < c; i++) o[i] += q[i] * f; } return o; };
  const ints = (c, [, , bits, lag]) => { const o = new Int32Array(c); if (lag < 0) { const k = bytes(c), l = bytes(-lag), h = bytes(-lag); let j = 0; for (let i = 0; i < c; i++) if (k[i]) o[i] = o[i - k[i]]; else { o[i] = (i ? o[i - 1] : 0) + zz(l[j] | h[j] << 8) & 65535; j++; } return o; } if (bits === 8) { const q = bytes(c); for (let i = 0; i < c; i++) o[i] = (i < lag ? 0 : o[i - lag]) + q[i] & 255; } else { const l = bytes(c), h = bytes(c); for (let i = 0; i < c; i++) o[i] = (i < lag ? 0 : o[i - lag]) + zz(l[i] | h[i] << 8) & 65535; } return o; };
  const refs = (c, w) => { const d = wide(c, w); let hw = 0; for (let i = 0; i < c; i++) { const k = d[i]; d[i] = hw - k; if (!k) hw++; } return d; };
  // one column of c numbers: a constant, or [first, step, bits, lag]; lag below 0: how many values are new, the others equal one of the last eight
  const col = (c, q) => { if (!q[1]) return q[0]; const v = ints(c, q), o = new Float32Array(c); for (let i = 0; i < c; i++) o[i] = q[0] + v[i] * q[1]; return o; }, get = (v, i) => typeof v === 'number' ? v : v[i];
  for (const m of head.m) {
    const c = m.c;
    if (m.i) {      // many copies of one shape
      let M; if (m.l !== undefined) M = head.m[m.l].M.slice(); else {
        M = new Float32Array(c * 16); const V = m.q.map(q => col(c, q));
        for (let i = 0; i < c; i++) { const o = i * 16; M[o + 15] = 1; M[o + 12] = get(V[0], i); M[o + 13] = get(V[1], i); M[o + 14] = get(V[2], i);
          if (m.i === 'y') { const a = get(V[3], i), s = Math.sin(a), k = Math.cos(a), x = get(V[4], i), z = get(V[6], i); M[o] = x * k; M[o + 2] = -x * s; M[o + 5] = get(V[5], i); M[o + 8] = z * s; M[o + 10] = z * k; }
          else for (let j = 0; j < 9; j++) M[o + (j / 3 | 0) * 4 + j % 3] = get(V[3 + j], i); }
      }
      m.M = M; move.push(M.buffer); if (m.k) { const K = m.k.map(q => col(c, q)), C = new Float32Array(c * 3); for (let i = 0; i < c; i++) for (let j = 0; j < 3; j++) C[i * 3 + j] = get(K[j], i); m.C = C; move.push(C.buffer); } delete m.q; delete m.k; continue;
    }
    // corners
    const P = new Float32Array(c * 3), p = m.p, X = new Int32Array(p.n), Z = new Int32Array(p.n), G = bytes(p.n), xl = bytes(p.n), xh = bytes(p.n), zl = bytes(p.n), zh = bytes(p.n);
    for (let i = 0; i < p.n; i++) { const g = G[i], gx = !i ? 0 : g === 1 ? X[i - 1] + X[i - 3] - X[i - 2] : g === 2 ? X[i - 1] + X[i - 4] - X[i - 5] : X[i - 1], gz = !i ? 0 : g === 1 ? Z[i - 1] + Z[i - 3] - Z[i - 2] : g === 2 ? Z[i - 1] + Z[i - 4] - Z[i - 5] : Z[i - 1]; X[i] = gx + zz(xl[i] | xh[i] << 8) & 65535; Z[i] = gz + zz(zl[i] | zh[i] << 8) & 65535; }
    const R = refs(c, p.w), Y = col(c, p.y); for (let i = 0; i < c; i++) { const r = R[i]; P[i * 3] = p.x + X[r] * p.s; P[i * 3 + 1] = get(Y, i); P[i * 3 + 2] = p.z + Z[r] * p.s; } move.push(P.buffer); m.A = [['position', 3, P, false]];
    for (const [name, size, type, L] of m.a) {
      const o = type === 'i8' ? new Int8Array(c * size) : type === 'u8' ? new Uint8Array(c * size) : new Float32Array(c * size);
      for (const g of L) {      // g: [columns, how many different values (0: no list), bytes per reference, the columns' numbers]
        const [js, d, w, Q] = g; let r = null; if (d) r = refs(c, w); if (d && !Q) { const f = new Uint8Array(d * 4); for (let k = 0; k < 4; k++) { const q = bytes(d); for (let i = 0; i < d; i++) f[i * 4 + k] = q[i]; } const V = new Float32Array(f.buffer); for (let i = 0; i < c; i++) o[i * size + js[0]] = V[r[i]]; continue; } js.forEach((j, t) => { const q = Q[t]; if (!q[1]) { if (q[0]) for (let i = 0; i < c; i++) o[i * size + j] = q[0]; return; } const v = ints(d || c, q), lo = q[0], st = q[1]; if (r) for (let i = 0; i < c; i++) o[i * size + j] = lo + v[r[i]] * st; else for (let i = 0; i < c; i++) o[i * size + j] = lo + v[i] * st; });
      }
      move.push(o.buffer); m.A.push([name, size, o, type !== 'f']);
    } delete m.a; delete m.p;
    const D = refs(m.x, m.w), I = c > 65535 ? D : Uint16Array.from(D); m.I = I; move.push(I.buffer);
    if (m.fn !== undefined) {      // flat faces: their direction follows from the corners, with a list of exceptions
      const N = new Int8Array(c * 4); for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, e = I[i + 1] * 3, f = I[i + 2] * 3, ux = P[e] - P[a], uy = P[e + 1] - P[a + 1], uz = P[e + 2] - P[a + 2], vx = P[f] - P[a], vy = P[f + 1] - P[a + 1], vz = P[f + 2] - P[a + 2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z); if (l < 1e-5) continue; x = Math.round(x / l * 127); y = Math.round(y / l * 127); z = Math.round(z / l * 127); for (const k of [a, e, f]) { const o = k / 3 * 4; N[o] = x; N[o + 1] = y; N[o + 2] = z; } }
      const J = wide(m.fn, 3), n0 = bytes(m.fn), n1 = bytes(m.fn), n2 = bytes(m.fn); let j = 0; for (let i = 0; i < m.fn; i++) { j += J[i]; N[j * 4] = n0[i]; N[j * 4 + 1] = n1[i]; N[j * 4 + 2] = n2[i]; } m.A.splice(1, 0, ['normal', 4, N, true]); move.push(N.buffer);
    }
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (let i = 0; i < P.length; i += 3) { if (P[i] < x0) x0 = P[i]; if (P[i] > x1) x1 = P[i]; if (P[i + 1] < y0) y0 = P[i + 1]; if (P[i + 1] > y1) y1 = P[i + 1]; if (P[i + 2] < z0) z0 = P[i + 2]; if (P[i + 2] > z1) z1 = P[i + 2]; } m.s = [x0, y0, z0, x1, y1, z1];
  }
  if (at !== b.length) throw new Error('pack does not end where it should: ' + at + ' of ' + b.length); return [head, move];
}
// The second file of a square (packlife.js): some words and tables (h), then lists of whole numbers, each as the difference from the one `lag` places before, low and high bytes apart.
export async function unlife(buf) {
  const b = await inflate(buf), n = new DataView(b.buffer).getUint32(0, true), { h, t } = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))), a = {}; let at = 4 + n;
  for (const [name, c, w, lag] of t) { const o = a[name] = new Int32Array(c); for (let k = 0; k < w; k++) for (let i = 0; i < c; i++) o[i] |= b[at++] << 8 * k; for (let i = 0; i < c; i++) o[i] = zz(o[i]) + (lag && i >= lag ? o[i - lag] : 0); }
  if (at !== b.length) throw new Error('life file does not end where it should'); return { h, a };
}
// the last few files stay here: their other squares are usually asked for next
const files = new Map(), file = url => { let p = files.get(url); if (p) files.delete(url); else { p = fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }); p.catch(() => files.delete(url)); } files.set(url, p); if (files.size > 6) files.delete(files.keys().next().value); return p; };
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = async e => { const { k, life, at } = e.data; try { const buf = (await file(e.data.url)).slice(at[0], at[0] + at[1]); if (life) { const L = await unlife(buf); self.postMessage({ k, life: L }, Object.values(L.a).map(v => v.buffer)); return; } const [head, move] = await unpack(buf); self.postMessage({ k, head }, [...new Set(move)]); } catch (x) { self.postMessage({ k, err: String(x) }); } };
