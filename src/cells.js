// A finished map "cell number -> list of numbers", stored as three plain number arrays instead of one list object per cell.
// The answers are the same as before. It matters because the browser stops a page at about 3.8 GB of script objects, while plain number arrays do not count towards that.
export function packCells(map, Type = Float64Array) {
  const K = Float64Array.from(map.keys()).sort(), at = new Uint32Array(K.length + 1); let n = 0; for (let i = 0; i < K.length; i++) { at[i] = n; n += map.get(K[i]).length; } at[K.length] = n;
  const V = new Type(n); for (let i = 0; i < K.length; i++) V.set(map.get(K[i]), at[i]); map.clear();
  return { get(k) { let a = 0, b = K.length - 1; while (a <= b) { const m = (a + b) >> 1, q = K[m]; if (q === k) return V.subarray(at[m], at[m + 1]); if (q < k) a = m + 1; else b = m - 1; } } };
}
