// Small shape kit for the southern tip: coloured boxes, tubes, arches and swept decks merged into one mesh.
import * as THREE from 'three';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, f) => a + (b - a) * f;
export const area = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2, ccw = p => area(p) < 0 ? p.slice().reverse() : p;
export const inPoly = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
// the outline moved outwards by o metres (inwards when negative)
export const grow = (p, o) => {
  p = ccw(p); const n = p.length;
  return p.map((q, i) => {
    const a = p[(i + n - 1) % n], b = p[(i + 1) % n], u = [q[0] - a[0], q[1] - a[1]], v = [b[0] - q[0], b[1] - q[1]], lu = Math.hypot(...u) || 1, lv = Math.hypot(...v) || 1;
    const n1 = [u[1] / lu, -u[0] / lu], n2 = [v[1] / lv, -v[0] / lv], k = Math.max(0.6, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [q[0] + (n1[0] + n2[0]) / k * o, q[1] + (n1[1] + n2[1]) / k * o];
  });
};
// joins corners that are closer together than min
export const tidy = (p, min) => {
  const o = p.slice(); if (o.length > 1 && Math.hypot(o[0][0] - o[o.length - 1][0], o[0][1] - o[o.length - 1][1]) < 0.01) o.pop();
  while (o.length > 4) {
    let bi = -1, bl = min; for (let i = 0; i < o.length; i++) { const b = o[(i + 1) % o.length], d = Math.hypot(o[i][0] - b[0], o[i][1] - b[1]); if (d < bl) { bl = d; bi = i; } }
    if (bi < 0) break; const j = (bi + 1) % o.length; o[bi] = [(o[bi][0] + o[j][0]) / 2, (o[bi][1] + o[j][1]) / 2]; o.splice(j, 1);
  }
  return o;
};

const _c = new THREE.Color();
export class Kit {
  constructor() { this.p = []; this.c = []; }
  tri(a, b, c, hex) { this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); _c.setHex(hex); for (let i = 0; i < 3; i++) this.c.push(_c.r, _c.g, _c.b); }
  quad(a, b, c, d, hex) { this.tri(a, b, c, hex); this.tri(a, c, d, hex); }
  // a box standing on y0; sz runs along the direction (sin yaw, cos yaw)
  box(cx, y0, cz, sx, h, sz, yaw, hex) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    this.prism([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [cx + u * sx / 2 * c + v * sz / 2 * s, cz - u * sx / 2 * s + v * sz / 2 * c]), y0, y0 + h, hex);
  }
  prism(poly, y0, y1, hex, top = hex) {
    const p = ccw(poly), n = p.length;
    for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; this.quad([a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [b[0], y0, b[1]], hex); }
    if (top !== null) this.flat(p, y1, top);
  }
  flat(poly, y, hex) {           // always facing up
    const p = ccw(poly), at = i => Array.isArray(y) ? y[i] : y;
    for (const t of THREE.ShapeUtils.triangulateShape(p.map(q => new THREE.Vector2(q[0], q[1])), [])) {
      let [i, j, k] = t; if ((p[j][0] - p[i][0]) * (p[k][1] - p[i][1]) - (p[j][1] - p[i][1]) * (p[k][0] - p[i][0]) > 0) [j, k] = [k, j];
      this.tri([p[i][0], at(i), p[i][1]], [p[j][0], at(j), p[j][1]], [p[k][0], at(k), p[k][1]], hex);
    }
  }
  tube(P, R, n, hex) {           // a round bar through several points, thickness R (a number, or one for each point)
    let prev = null;
    for (let i = 0; i < P.length; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], r = Array.isArray(R) ? R[i] : R;
      const t = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = Math.abs(t.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), s = new THREE.Vector3().crossVectors(u, t).normalize(), w = new THREE.Vector3().crossVectors(t, s), ring = [];
      for (let k = 0; k < n; k++) { const q = k / n * 6.28319, c = Math.cos(q) * r, d = Math.sin(q) * r; ring.push([P[i][0] + s.x * c + w.x * d, P[i][1] + s.y * c + w.y * d, P[i][2] + s.z * c + w.z * d]); }
      if (prev) for (let k = 0; k < n; k++) this.quad(prev[k], prev[(k + 1) % n], ring[(k + 1) % n], ring[k], hex);
      prev = ring;
    }
    if (n > 5) for (let k = 1; k < n - 1; k++) this.tri(prev[0], prev[k], prev[k + 1], hex);
  }
  cone(x, y0, z, r0, r1, h, n, hex) {
    for (let k = 0; k < n; k++) {
      const a = k / n * 6.28319, b = (k + 1) / n * 6.28319, P = (q, r, y) => [x + Math.cos(q) * r, y, z + Math.sin(q) * r];
      this.quad(P(a, r0, y0), P(a, r1, y0 + h), P(b, r1, y0 + h), P(b, r0, y0), hex); if (r1 > 0.01) this.tri([x, y0 + h, z], P(b, r1, y0 + h), P(a, r1, y0 + h), hex);
    }
  }
  // a closed outline [[offset to the side, height from the deck], ...] swept along a line from d0 to d1
  sweep(line, d0, d1, sec, step, hex, skip) {
    const n = Math.max(1, Math.ceil((d1 - d0) / step)), col = k => Array.isArray(hex) ? hex[k % hex.length] : hex; let prev = null;
    const cap = (R, f) => { for (let k = 1; k < R.length - 1; k++) f ? this.tri(R[0], R[k], R[k + 1], col(0)) : this.tri(R[0], R[k + 1], R[k], col(0)); };
    for (let i = 0; i <= n; i++) {
      const d = mix(d0, d1, i / n), q = line.at(d); if (skip && skip(d, q)) { if (prev) cap(prev, false); prev = null; continue; }
      const x = q.x, y = q.y, z = q.z, nx = q.nx, nz = q.nz, R = sec(d, q).map(([o, h]) => [x + nx * o, y + h, z + nz * o]);
      if (prev) for (let k = 0; k < R.length; k++) { const m = (k + 1) % R.length; this.quad(prev[k], prev[m], R[m], R[k], col(k)); } else cap(R, true);
      prev = R;
    }
    if (prev) cap(prev, false);
  }
  mesh(mat, name, shadow = true) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.name = name; m.castShadow = m.receiveShadow = shadow; this.p = this.c = null; return m;
  }
}
