// Rings on the water: behind somebody who wades or swims (the player too) and round somebody who treads water. Each ring spreads and fades;
// the rings of a moving swimmer run together into a wake. All of them are one mesh. APP.wakes.ring(x, y, z, strength) makes one.
import * as THREE from 'three';
const N = 420, LIFE = 3.4;
export function buildWakes(APP) {
  const g = new THREE.PlaneGeometry(2, 2); g.rotateX(-Math.PI / 2); const aw = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); aw.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aWake', aw);
  const mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -16 });
  mat.onBeforeCompile = s => { s.vertexShader = 'attribute vec4 aWake; varying vec4 vAw; varying vec2 vPw;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vAw = aWake; vPw = position.xz;');
    s.fragmentShader = 'varying vec4 vAw; varying vec2 vPw;\n' + s.fragmentShader.replace('#include <map_fragment>', `float d = length(vPw), a = vAw.x, w = 0.09 + 0.10 * (1.0 - a), mv = length(vAw.zw);
      float up = smoothstep(w, 0.0, abs(d - 0.88)) + 0.55 * smoothstep(w, 0.0, abs(d - 0.62)) * step(a, 0.75), dn = smoothstep(w, 0.0, abs(d - 0.77)) + 0.5 * smoothstep(w, 0.0, abs(d - 0.5)); float foam = smoothstep(0.5, 0.1, d) * smoothstep(0.16, 0.0, a) * 1.3;
      float f = (1.0 - a) * (1.0 - a) * smoothstep(0.0, 0.04, a) * vAw.y; if (mv > 0.01) { float q = (dot(vPw / max(d, 0.001), vAw.zw / mv) - (1.0 - mv)) / 0.34; f *= exp(-q * q) * 1.15; up = smoothstep(w, 0.0, abs(d - 0.88)); dn = smoothstep(w, 0.0, abs(d - 0.72)); } diffuseColor.rgb *= mix(vec3(0.02, 0.05, 0.07), vec3(0.86, 0.93, 0.96), clamp((up + foam) / (up + foam + dn + 0.001), 0.0, 1.0)); diffuseColor.a = clamp(max(up * 0.34, max(dn * 0.22, foam * 0.4)) * f, 0.0, 0.8); if (diffuseColor.a < 0.004) discard;`); };
  const m = new THREE.InstancedMesh(g, mat, N), P = Array.from({ length: N }, () => ({ t: 9 })), M = new THREE.Matrix4(), S = new THREE.Matrix4(); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.visible = false; m.renderOrder = 4; m.name = 'wakes'; APP.scene.add(m); let k = 0, live = false;
  const K = APP.wakes = { mesh: m, ring(x, y, z, s = 1, grow = 0.75, vx = 0, vz = 0) {      // vx, vz: how fast somebody swims there. Then only the two sides of the wake show, not the whole ring.
    const p = P[k++ % N]; p.x = x; p.y = y; p.z = z; p.s = s; p.g = grow; p.t = 0; live = true; const v = Math.hypot(vx, vz), m = v > grow * 1.02 ? Math.max(0.05, 1 - grow / v) : 0; p.vx = m ? vx / v * m : 0; p.vz = m ? vz / v * m : 0; },
    // for somebody in the water at (x, z): a ring now and then, more often when moving. o is any object that keeps the time between calls.
    swim(o, x, y, z, s = 0.7) { const t = performance.now() / 1000; if (t - (o.wkT || 0) < (o.wkG || 0.5)) return; const go = o.wkX === undefined ? 0 : Math.hypot(x - o.wkX, z - o.wkZ), q = go > 0.15 ? Math.max(1, 0.75 / go) / 0.45 : 0, vx = q * (x - o.wkX || 0), vz = q * (z - o.wkZ || 0); o.wkT = t; o.wkX = x; o.wkZ = z; o.wkG = go > 0.15 ? 0.3 : 1.5; K.ring(x, y, z, go > 0.15 ? s : s * 0.6, go > 0.15 ? 0.6 : 0.45, vx, vz); },
    tick(dt) { if (!live) return; let n = 0; for (const p of P) { if (p.t >= LIFE) continue; p.t += dt; if (p.t >= LIFE) continue; const r = 0.25 + p.t * p.g; M.makeTranslation(p.x, p.y + 0.035 + n * 0.00002, p.z).multiply(S.makeScale(r, 1, r)); m.setMatrixAt(n, M); aw.setXYZW(n, p.t / LIFE, p.s, p.vx, p.vz); n++; } m.count = n; m.visible = n > 0; live = n > 0; m.instanceMatrix.needsUpdate = aw.needsUpdate = true; const q = 1 - 0.85 * (APP.env.night || 0); mat.color.setRGB(q, q, q); } };
  return K;
}
