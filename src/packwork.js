// Runs beside the game, in its own thread: fetches one suburb pack and turns it back into lists of points, so the picture never waits for it.
// A pack (made by tools/packs_page.js) is one file per map square: a list of meshes, then their numbers. Every number is stored as the difference from the one before it, low and high bytes apart, which packs very small.
const inflate = async buf => new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
export async function unpack(buf) {
  const b = await inflate(buf), n = new DataView(b.buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))); let at = 4 + n; const move = [];
  const u8 = c => { const o = new Uint8Array(c); let p = 0; for (let i = 0; i < c; i++) o[i] = p = p + b[at + i] & 255; at += c; return o; };
  const u16 = c => { const o = new Uint16Array(c); let p = 0; for (let i = 0; i < c; i++) o[i] = p = p + b[at + i] + (b[at + c + i] << 8) & 65535; at += c * 2; return o; };
  const col = (c, [lo, st, bits]) => { if (!st) return lo; const q = bits === 8 ? u8(c) : u16(c), o = new Float32Array(c); for (let i = 0; i < c; i++) o[i] = lo + q[i] * st; return o; };
  const get = (v, i) => typeof v === 'number' ? v : v[i];
  for (const m of head.m) {
    const c = m.c;
    if (m.i) {      // many copies of one shape
      const V = m.q.map(q => col(c, q)), M = new Float32Array(c * 16);
      for (let i = 0; i < c; i++) { const o = i * 16; M[o + 15] = 1; M[o + 12] = get(V[0], i); M[o + 13] = get(V[1], i); M[o + 14] = get(V[2], i);
        if (m.i === 'y') { const a = get(V[3], i), s = Math.sin(a), k = Math.cos(a), x = get(V[4], i), z = get(V[6], i); M[o] = x * k; M[o + 2] = -x * s; M[o + 5] = get(V[5], i); M[o + 8] = z * s; M[o + 10] = z * k; }
        else for (let j = 0; j < 9; j++) M[o + (j / 3 | 0) * 4 + j % 3] = get(V[3 + j], i); }
      m.M = M; move.push(M.buffer); if (m.k) { const K = m.k.map(q => col(c, q)), C = new Float32Array(c * 3); for (let i = 0; i < c; i++) for (let j = 0; j < 3; j++) C[i * 3 + j] = get(K[j], i); m.C = C; move.push(C.buffer); } delete m.q; delete m.k; continue;
    }
    m.A = m.a.map(([name, size, type, Q]) => {
      let o; if (type === 'f') { const V = Q.map(q => col(c, q)); o = new Float32Array(c * size); for (let j = 0; j < size; j++) { const v = V[j]; for (let i = 0; i < c; i++) o[i * size + j] = get(v, i); } }
      else { const w = new Uint8Array(c * size); for (let j = 0; j < size; j++) { const v = u8(c); for (let i = 0; i < c; i++) w[i * size + j] = v[i]; } o = type === 'i8' ? new Int8Array(w.buffer) : w; }
      move.push(o.buffer); return [name, size, o, type !== 'f'];
    }); delete m.a;
    const I = c > 65535 ? new Uint32Array(m.x) : new Uint16Array(m.x); let hw = 0; const x = m.x, w = m.w; for (let i = 0; i < x; i++) { let d = 0; for (let k = 0; k < w; k++) d += b[at + i + k * x] * 2 ** (8 * k); I[i] = hw - d; if (!d) hw++; } at += x * w; m.I = I; move.push(I.buffer);
    if (m.s === undefined) { const P = m.A[0][2]; let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (let i = 0; i < P.length; i += 3) { if (P[i] < x0) x0 = P[i]; if (P[i] > x1) x1 = P[i]; if (P[i + 1] < y0) y0 = P[i + 1]; if (P[i + 1] > y1) y1 = P[i + 1]; if (P[i + 2] < z0) z0 = P[i + 2]; if (P[i + 2] > z1) z1 = P[i + 2]; } m.s = [x0, y0, z0, x1, y1, z1]; }
  }
  return [head, move];
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = async e => { const { k, url } = e.data; try { const r = await fetch(url); if (!r.ok) throw new Error(r.status); const [head, move] = await unpack(await r.arrayBuffer()); self.postMessage({ k, head }, [...new Set(move)]); } catch (x) { self.postMessage({ k, err: String(x) }); } };
