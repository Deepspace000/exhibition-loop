// The Glass House Mountains: ground of their own over the plain map, with exact heights every 5 m (peaks/, made by tools/make_glasspeaks.py from the State's survey).
// Each peak is one grid drawn in the plain map's own colours, so the land round its foot looks as it does everywhere; on the peak itself the steep parts are bare rock
// (pale trachyte with dark water streaks and joints), the ledges patchy scrub and the rest forest, in the greens of the far forest. The real trees stand on it from woods/gh_<name>.png (wildwood.js).
// Seen from far off the same grid is drawn with every 2nd, 4th or 8th point. The plain map's own ground is left out under each peak (region.js, uPk).
import * as THREE from 'three';
import { surf, region, uni } from './region.js';
import { peakUni } from './litter.js';
import { inMap, hAt } from './world.js';

const RIM = 120, SKIRT = 60, OVER = 0.35, FULL = 178, DIST = [3500, 9000, 26000];      // the peak's edge settles into the plain map over RIM metres; DIST: up to where each finer grid is drawn
const ss = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const ROCK = `{ float gpH = smoothstep(0.3, 0.7, vHc.x); if (gpH > 0.001) {
  float gpx = length(fwidth(vMw)), gpF = 1.0 - smoothstep(3.0, 14.0, gpx), gpG = 1.0 - smoothstep(20.0, 70.0, gpx); vec3 gpN = normalize(vGpN); vec2 gpW = gpN.xz * gpN.xz + 0.001; gpW /= gpW.x + gpW.y;
  float gpU = fwWave(vec2(vMw.y * 0.42, vPy * 0.035)) * gpW.x + fwWave(vec2(vMw.x * 0.42, vPy * 0.035) + 31.0) * gpW.y;      /* thin upright streaks */
  float gpB = fwWave(vec2(vMw.y * 0.11, vPy * 0.016) + 7.0) * gpW.x + fwWave(vec2(vMw.x * 0.11, vPy * 0.016) + 53.0) * gpW.y;      /* wide water stains */
  float gpL = fwWave(vec2(vPy * 0.4 + fwWave(vMw / 22.0 + 60.0) * 7.0, (vMw.x - vMw.y) * 0.09));      /* ledges and cracks across */
  float gpA = fwWave(vMw / 70.0 + 3.0), gpO = fwWave(vMw / 38.0 + vec2(vPy * 0.02, 90.0));
  vec3 gpR = mix(vec3(0.215, 0.192, 0.158), vec3(0.35, 0.31, 0.245), gpA); gpR = mix(gpR, vec3(0.30, 0.19, 0.105), smoothstep(0.6, 0.9, gpO) * 0.4);
  gpR *= mix(1.0, mix(0.7, 1.0, smoothstep(0.25, 0.7, gpB)), gpG * 0.85) * mix(1.0, mix(0.66, 1.06, smoothstep(0.2, 0.62, gpU)), gpF) * mix(1.0, mix(0.72, 1.0, smoothstep(0.1, 0.26, gpL)), gpF * 0.7);
  float gpFc = 1.0 - smoothstep(1.5, 7.0, gpx), gpFd = 1.0 - smoothstep(0.2, 1.3, gpx);      /* rough rock: joint blocks some metres across, and small broken faces; each fades out before it is smaller than a dot */
  float gpC = fwWave(vec2(vMw.y * 0.17, vPy * 0.085) + 11.0) * gpW.x + fwWave(vec2(vMw.x * 0.17, vPy * 0.085) + 71.0) * gpW.y, gpC2 = fwWave(vec2(vMw.y * 0.45, vPy * 0.28) + 23.0) * gpW.x + fwWave(vec2(vMw.x * 0.45, vPy * 0.28) + 47.0) * gpW.y;
  float gpD = fwWave(vec2(vMw.y * 1.3, vPy * 0.8) + 3.0) * gpW.x + fwWave(vec2(vMw.x * 1.3, vPy * 0.8) + 9.0) * gpW.y, gpRi = 1.0 - abs(gpC * 2.0 - 1.0), gpRj = 1.0 - abs(gpC2 * 2.0 - 1.0);
  gpR *= mix(1.0, 0.6 + 0.55 * gpRi, gpFc * 0.8) * mix(1.0, 0.72 + 0.4 * gpRj, gpFc * 0.7) * mix(1.0, 0.8 + 0.4 * gpD, gpFd);
  gpBump = gpRi * 2.6 * gpFc + gpRj * 0.9 * gpFc + (smoothstep(0.2, 0.62, gpU) * 0.5 + smoothstep(0.1, 0.26, gpL) * 0.45) * gpF + gpD * 0.3 * gpFd;
  gpR = mix(gpR, gpR * 0.86 + vec3(0.008, 0.012, 0.005), smoothstep(0.3, 0.7, gpN.y) * 0.3);      /* lichen and grass where it is less steep */
  float gon = smoothstep(350.0, 1100.0, bayD), gsc = max(24.0, gpx * 2.6), gcl = fwWave(vMw / gsc) * 0.62 + fwWave(vMw / (gsc * 2.7) + 17.0) * 0.38, gam = 1.0 - smoothstep(90.0, 260.0, gpx);
  vec3 gcc = mix(vec3(0.042, 0.068, 0.026), mix(vec3(0.022, 0.036, 0.016), vec3(0.075, 0.105, 0.038), smoothstep(0.28, 0.78, gcl)), gam); if (gon < 0.999) gcc = mix(mix(forestFloor(vMw, bayD) * 0.5, vec3(0.04, 0.062, 0.024), 0.45), gcc, gon);
  float gpK = smoothstep(0.45, 0.6, vHc.y + (fwWave(vMw / 13.0 + 5.0) - 0.5) * 0.6 * (1.0 - abs(vHc.y * 2.0 - 1.0) * 0.7));
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(gpR, gcc, gpK), gpH); gpBump *= (1.0 - gpK) * gpH; } }`;

export function buildGlasspeaks(APP) {
  const { scene, camera, hooks } = APP, v = '?v=' + (window.BTEL_V || ''), P = [], root = new THREE.Group(); root.name = 'glass house peaks'; root.matrixAutoUpdate = false; scene.add(root);
  const find = (x, z) => { for (const p of P) if (x >= p.x0 && z >= p.z0 && x <= p.x1 && z <= p.z1) return p; return null; };
  // the height of the ground on a peak (none outside them, and none where a built section has its own ground)
  const at = (x, z) => { const p = find(x, z); if (!p || inMap(x, z)) return null; const u = Math.min(p.nx - 1.001, (x - p.x0) / p.st), w = Math.min(p.nz - 1.001, (z - p.z0) / p.st), i = u | 0, j = w | 0, a = u - i, b = w - j, H = p.H, o = j * p.nx + i; return (H[o] * (1 - a) + H[o + 1] * a) * (1 - b) + (H[o + p.nx] * (1 - a) + H[o + p.nx + 1] * a) * b; };
  const mats = {}, mat = k => { if (mats[k]) return mats[k]; const src = region.mats[k], was = src.onBeforeCompile, G = region.grid, m = src.clone(), w = (G.nx - 1) * G.c, z0 = k === 'N' ? G.z0 : G.edge, h = k === 'N' ? G.edge - G.z0 : G.south - G.edge;
    m.onBeforeCompile = s => { was(s); s.uniforms.uGpUv = { value: new THREE.Vector4(G.x0, z0, 1 / w, 1 / h) };
      s.vertexShader = 'attribute vec4 hc; varying vec2 vHc; varying float vPy; varying vec3 vGpN; uniform vec4 uGpUv;\n' + s.vertexShader.replace('vKeep = keep;', 'vKeep = 2.0; vHc = hc.xy; vPy = position.y; vGpN = normal; transformed.y += hc.z * clamp((distance(cameraPosition, position) - 1500.0) * 0.002, 0.0, 12.0);').replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = (position.xz - uGpUv.xy) * uGpUv.zw;');
      s.fragmentShader = 'varying vec2 vHc; varying float vPy; varying vec3 vGpN; float gpBump = 0.0;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if (gpBump != 0.0) { vec3 gsx = dFdx(-vViewPosition), gsy = dFdy(-vViewPosition), gr1 = cross(gsy, normal), gr2 = cross(normal, gsx); float gdt = dot(gsx, gr1); normal = normalize(abs(gdt) * normal - sign(gdt) * (dFdx(gpBump) * gr1 + dFdy(gpBump) * gr2)); }').replace('diffuseColor.rgb = farWild(vMw, diffuseColor.rgb, bayD); }', 'diffuseColor.rgb = farWild(vMw, diffuseColor.rgb, bayD); }\n' + ROCK); };
    m.polygonOffset = false; m.customProgramCacheKey = () => 'glasspeak-' + k; return mats[k] = m; };
  // ---- one peak's points: heights that meet the plain map at the rim, the slopes, and a skirt hanging from the rim (the plain map's far ground is coarser)
  const points = p => { const { nx, nz, st, H } = p, n = nx * nz, rim = 2 * (nx + nz), pos = new Float32Array((n + rim) * 3), nor = new Int8Array((n + rim) * 4), hc = new Uint8Array((n + rim) * 4), h = (i, j) => H[Math.max(0, Math.min(nz - 1, j)) * nx + Math.max(0, Math.min(nx - 1, i))];
    for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) { const dx = h(i + 1, j) - h(i - 1, j), dz = h(i, j + 1) - h(i, j - 1), l = 127 / Math.hypot(dx, 2 * st, dz); pos[k * 3] = p.x0 + i * st; pos[k * 3 + 1] = H[k]; pos[k * 3 + 2] = p.z0 + j * st; nor[k * 4] = -dx * l; nor[k * 4 + 1] = 2 * st * l; nor[k * 4 + 2] = -dz * l; hc[k * 4] = p.hill[k]; hc[k * 4 + 1] = p.cover[k]; hc[k * 4 + 2] = p.built[k] ? 255 : 0; }
    let r = n; p.rim = [[], [], [], []]; const copy = (k, side) => { pos[r * 3] = pos[k * 3]; pos[r * 3 + 1] = pos[k * 3 + 1] - SKIRT; pos[r * 3 + 2] = pos[k * 3 + 2]; nor[r * 4] = nor[k * 4]; nor[r * 4 + 1] = nor[k * 4 + 1]; nor[r * 4 + 2] = nor[k * 4 + 2]; hc[r * 4] = 0; hc[r * 4 + 1] = hc[k * 4 + 1]; p.rim[side].push(r++); };
    for (let i = 0; i < nx; i++) copy(i, 0); for (let i = 0; i < nx; i++) copy((nz - 1) * nx + i, 1); for (let j = 0; j < nz; j++) copy(j * nx, 2); for (let j = 0; j < nz; j++) copy(j * nx + nx - 1, 3);
    p.attr = { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(nor, 4, true), hc: new THREE.BufferAttribute(hc, 4, true) }; };
  // (A peak inside a built section, as Tibrogargan is: that section's ground stays, and the peak is drawn just over it wherever it is all hill, on that ground's own heights.)
  // the triangles of one fineness (every s-th point), for the rows of one of the plain map's two pictures; nothing where a built section has its own ground
  const index = (p, s, j0, j1) => { const { nx, nz, built: B } = p, I = [], q = (a, b, c, d) => I.push(a, c, b, b, c, d);
    for (let j = j0; j < j1; j += s) for (let i = 0; i < nx - 1; i += s) { const a = j * nx + i, b = a + s, c = a + s * nx, d = c + s; if (B[a] && B[b] && B[c] && B[d] && !(p.hill[a] >= FULL && p.hill[b] >= FULL && p.hill[c] >= FULL && p.hill[d] >= FULL)) continue; q(a, b, c, d); }
    for (let i = 0; i < nx - 1; i += s) { if (j0 === 0) q(p.rim[0][i], p.rim[0][i + s], i, i + s); if (j1 === nz - 1) q((nz - 1) * nx + i, (nz - 1) * nx + i + s, p.rim[1][i], p.rim[1][i + s]); }
    for (let j = j0; j < j1; j += s) { q(p.rim[2][j], j * nx, p.rim[2][j + s], (j + s) * nx); q(j * nx + nx - 1, p.rim[3][j], (j + s) * nx + nx - 1, p.rim[3][j + s]); }
    return new THREE.BufferAttribute(new Uint32Array(I), 1); };
  const level = (p, L) => { if (p.geo[L]) return; if (!p.attr) points(p); const s = 1 << L, G = region.grid, je = Math.max(0, Math.min(p.nz - 1, Math.round((G.edge - p.z0) / p.st))); p.geo[L] = [];
    for (const [k, j0, j1] of [['N', 0, je], ['S', je, p.nz - 1]]) { if (j1 <= j0) continue; const g = new THREE.BufferGeometry(); for (const n in p.attr) g.setAttribute(n, p.attr[n]); g.setIndex(index(p, s, j0, j1)); g.boundingSphere = p.ball; g.boundingBox = p.bbox; p.geo[L].push([g, k]); } };
  const show = (p, L) => { if (p.L === L) return; level(p, L); p.L = L; p.geo[L].forEach(([g, k], n) => { let m = p.mesh[n]; if (!m) { m = p.mesh[n] = new THREE.Mesh(g, mat(k)); m.name = 'glass house peak ' + p.id; m.matrixAutoUpdate = false; root.add(m); } m.geometry = g; });
    if (L > 0 && p.geo[0] && !p.keep0) { for (const [g] of p.geo[0]) { g.index.array = null; g.dispose(); } p.geo[0] = null; } };      // (the finest triangles are many: let go when the view has left)
  const K = APP.glasspeaks = { root, at, peaks: P, ready: null };
  K.ready = (async () => {
    const J = await (await fetch('peaks/gh.json' + v)).json();
    await Promise.all(J.peaks.map(async q => { const b = await new Response((await fetch('peaks/' + q.id + '.bin' + v)).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = q.nx * q.nz, d = new Int16Array(b.slice(0, n * 2)), H = new Float32Array(n);
      const [x0, z0, x1, z1] = q.box, st = J.step;
      const built = new Uint8Array(n); let any = false; for (let j = 0; j < q.nz && !any; j += 8) for (let i = 0; i < q.nx; i += 8) if (inMap(x0 + i * st, z0 + j * st)) { any = true; break; }
      for (let j = 0, k = 0; j < q.nz; j++) { let a = 0; for (let i = 0; i < q.nx; i++, k++) { a += d[k]; const x = x0 + i * st, z = z0 + j * st, e = Math.min(x - x0, x1 - x, z - z0, z1 - z); if (any && inMap(x, z)) { built[k] = 1; H[k] = hAt(x, z) + OVER; continue; } H[k] = e < RIM ? THREE.MathUtils.lerp(Math.max(0.12, surf(x, z)), a / 10, ss(0, RIM, e)) : a / 10; } }
      let top = 0; for (let k = 0; k < n; k++) if (H[k] > top) top = H[k]; const c = new THREE.Vector3((x0 + x1) / 2, top / 2, (z0 + z1) / 2);
      P.push({ id: q.id, built, x0, z0, x1, z1, nx: q.nx, nz: q.nz, st, H, hill: new Uint8Array(b, n * 2, n), cover: new Uint8Array(b, n * 3, n), tops: q.tops, geo: [], mesh: [], L: -1, ball: new THREE.Sphere(c, Math.hypot(x1 - x0, z1 - z0, top + 2 * SKIRT) / 2), bbox: new THREE.Box3(new THREE.Vector3(x0, -SKIRT, z0), new THREE.Vector3(x1, top, z1)) }); }));
    P.forEach((p, i) => uni.uPk.value[i].set(p.x0 + 1, p.z0 + 1, p.x1 - 1, p.z1 - 1));      // from now on the plain map's ground is left out under them
    { // where a built section's own ground is left out: every 10 m point whose four squares the peak draws there
      const B = P.filter(p => p.built.some(v => v)); if (B.length) { const C = 10, bx0 = Math.min(...B.map(p => p.x0)), bz0 = Math.min(...B.map(p => p.z0)), w = Math.ceil((Math.max(...B.map(p => p.x1)) - bx0) / C) + 1, h = Math.ceil((Math.max(...B.map(p => p.z1)) - bz0) / C) + 1, d = new Uint8Array(w * h);
        for (const p of B) { const { nx, nz, built: b, hill } = p, ok = (i, j) => i >= 0 && j >= 0 && i < nx && j < nz && b[j * nx + i] && hill[j * nx + i] >= FULL; for (let j = 2; j < nz - 2; j += 2) for (let i = 2; i < nx - 2; i += 2) { let all = true; for (let v = -2; v <= 2 && all; v++) for (let u = -2; u <= 2; u++) if (!ok(i + u, j + v)) { all = false; break; } if (all) d[Math.round((p.z0 + j * p.st - bz0) / C) * w + Math.round((p.x0 + i * p.st - bx0) / C)] = 255; } }
        const t = new THREE.DataTexture(d, w, h, THREE.RedFormat); t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true; peakUni.uGpM.value = t; peakUni.uGpB.value.set(bx0 - C / 2, bz0 - C / 2, 1 / (w * C), 1 / (h * C)); } }
    region.addNames?.(P.flatMap(p => p.tops.map(t => [t[0], t[1], t[2]])));
    let wait = 0; const step = () => { const c = camera.position; for (const p of P) { const d = Math.hypot(Math.max(0, p.x0 - c.x, c.x - p.x1), Math.max(0, p.z0 - c.z, c.z - p.z1), Math.max(0, c.y - 600)); show(p, d < DIST[0] ? 0 : d < DIST[1] ? 1 : d < DIST[2] ? 2 : 3); } };
    step(); hooks.tick.push((sdt, dt) => { if ((wait -= dt) <= 0) { wait = 0.5; step(); } });
  })().catch(e => console.warn('no Glass House peaks', e));
  return K;
}
