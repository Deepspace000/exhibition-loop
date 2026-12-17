// The river: rippled water that mirrors the buildings, bridges, sky and lights (a second, half-size render from under the surface).
import * as THREE from 'three';
import { pick } from './device.js';
import { rng } from './world.js';
import { uni, BAY } from './region.js';

const WATER_Y = 0.25;
function rippleTexture() {        // tiling: R,G = surface slope, B = height
  const N = 256, H = new Float32Array(N * N), r = rng(4242), waves = [];
  for (let i = 0; i < 46; i++) { const kx = Math.round((r() - 0.5) * 22), kz = Math.round((r() - 0.5) * 22), k = Math.hypot(kx, kz) || 1; waves.push([kx, kz, r() * 6.283, 1 / Math.pow(k, 1.15)]); }
  let mx = 0;
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { let h = 0; for (const w of waves) h += Math.sin((x * w[0] + z * w[1]) * 6.283185 / N + w[2]) * w[3]; H[z * N + x] = h; mx = Math.max(mx, Math.abs(h)); }
  const d = new Uint8Array(N * N * 4);
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const h = i => H[((z + (i === 2 ? 1 : i === 3 ? N - 1 : 0)) % N) * N + (x + (i === 0 ? 1 : i === 1 ? N - 1 : 0)) % N] / mx, o = (z * N + x) * 4;
    d[o] = 128 + Math.max(-127, Math.min(127, (h(1) - h(0)) * 900)); d[o + 1] = 128 + Math.max(-127, Math.min(127, (h(3) - h(2)) * 900)); d[o + 2] = 128 + 127 * H[z * N + x] / mx; d[o + 3] = 255;
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

export function buildRiver(scene, renderer, keep = () => false) {
  const mesh = scene.getObjectByName('water'); if (!mesh) return { update() {}, uniforms: {} };
  const rt = new THREE.WebGLRenderTarget(pick(1536, 768, 512), pick(864, 432, 288), { type: THREE.HalfFloatType, samples: pick(4, 2, 0), resolveDepthBuffer: false });
  // a copy with the brightest spots capped and smaller versions made of it, so small lights do not sparkle when the view moves
  const soft = new THREE.WebGLRenderTarget(rt.width, rt.height, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const capCam = new THREE.Camera(), capScene = new THREE.Scene(), capMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: rt.texture } }, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'varying vec2 v; uniform sampler2D t; void main() { vec3 c = texture2D(t, v).rgb; c = vec3(c.r >= 0.0 ? c.r : 0.0, c.g >= 0.0 ? c.g : 0.0, c.b >= 0.0 ? c.b : 0.0); gl_FragColor = vec4(min(c, vec3(6.0)), 1.0); }' })); capMesh.frustumCulled = false; capScene.add(capMesh);
  const U = { uRefl: { value: soft.texture }, uReflMat: { value: new THREE.Matrix4() }, uRip: { value: rippleTexture() }, uT: { value: 0 }, uChop: { value: 1 }, uReflK: { value: 1 }, uRain: { value: 0 }, uNt: { value: 0 } };
  uni.uRipB.value = U.uRip.value; uni.uTB = U.uT; Object.assign(U, { uBay: uni.uBay, uBayOn: uni.uBayOn, uRipB: uni.uRipB, uTB: uni.uTB });
  const mat = new THREE.MeshPhysicalMaterial({ color: 0x1f5078, roughness: 0.09, metalness: 0, ior: 1.33, reflectivity: 1, envMapIntensity: 1.1 });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec4 vRefl; varying vec3 vWp; uniform mat4 uReflMat;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vec4 wp4 = modelMatrix * vec4(transformed, 1.0); vWp = wp4.xyz; vRefl = uReflMat * wp4;');
    sh.fragmentShader = BAY + 'float bayK; varying vec4 vRefl; varying vec3 vWp; uniform sampler2D uRefl, uRip; uniform float uT, uChop, uReflK, uRain, uNt; vec3 wRip;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec4 bc0 = bayAt(vWp.xz); float seaK = bc0.a * seaAt(vWp.xz); vec3 lq = liquid(vWp.xz, seaK) * (vWp.y > 2.0 ? 0.35 : 1.0); vec2 p = vWp.xz + lq.xy * 1.6; float dv = length(vViewPosition), far = smoothstep(150.0, 2600.0, dv), f2 = smoothstep(500.0, 2600.0, dv), f3 = smoothstep(900.0, 5200.0, dv);
          vec3 a = texture2D(uRip, p * 0.021 + uT * vec2(0.011, 0.004)).rgb - 0.5, b = texture2D(uRip, p * 0.0063 - uT * vec2(0.003, 0.0055)).rgb - 0.5, c = texture2D(uRip, p * 0.083 + uT * vec2(-0.021, 0.016)).rgb - 0.5;
          vec3 d = texture2D(uRip, p * 0.31 + uT * vec2(0.05, -0.04)).rgb - 0.5;
          vec3 e = texture2D(uRip, mat2(0.8, 0.6, -0.6, 0.8) * p * 0.00137 + uT * 0.0006).rgb - 0.5;      // far away the small waves melt together, so the pattern does not show its repeats; broad calm and ruffled stretches stay
          wRip = (a * (1.0 - 0.94 * f2) + b * 1.3 * (1.0 - 0.8 * f3) + e * 0.45 * f2 + c * 0.55 * (1.0 - far) + d * (0.25 + 1.6 * uRain) * (1.0 - far)) * uChop * 0.8 + lq * mix(1.0, uChop, 0.4);
          diffuseColor.rgb *= 0.86 + 0.5 * wRip.z;                                   // darker troughs, lighter crests
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.25, 0.31), 0.35 + 0.3 * b.z); if (vWp.y > 2.0) diffuseColor.rgb = vec3(0.035, 0.075, 0.06);      // ponds and lakes are dark green
          vec4 bc = bc0; bayK = bc.a; if (bayK > 0.002) diffuseColor.rgb = mix(diffuseColor.rgb, bc.rgb * (1.0 + 0.7 * wRip.z * (1.0 - 0.85 * smoothstep(800.0, 5000.0, dv))), bayK);      // out in the bay: by its depth
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, mix(0.34, 0.6, smoothstep(300.0, 4000.0, length(vViewPosition))), bayK);')      // the open sea shines like the sea of the region next to it
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize((viewMatrix * vec4(normalize(vec3(wRip.x * 0.55, 1.0, wRip.y * 0.55)), 0.0)).xyz);`)
      .replace('#include <opaque_fragment>', `{
          vec2 ruv = vRefl.xy / vRefl.w; float dist = length(vViewPosition), sc = 1.0 / (1.0 + dist * 0.004);
          vec3 rc = vec3(0.0); float ws = 0.0;
          for (int j = 0; j < 13; j++) {                                              // smear down the screen: lights stretch into streaks
            float fj = float(j) - 6.0, w = 1.0 - abs(fj) / 7.0;
            vec2 o = vec2(wRip.x * 0.022, wRip.y * 0.05 + fj * (0.011 + 0.018 * abs(wRip.y))) * (0.35 + 0.65 * sc);
            vec3 s = min(texture2D(uRefl, clamp(ruv + o, 0.004, 0.996), 1.9).rgb, vec3(5.0)); w *= 1.0 + 1.2 * max(max(s.r, s.g), s.b); rc += s * w; ws += w;
          }
          rc /= ws; outgoingLight -= reflectedLight.indirectSpecular * bayK * 0.65;
          float ndv = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), fres = (0.3 + 0.7 * pow(1.0 - ndv, 2.2)) * uReflK * (1.0 - 0.8 * bayK * smoothstep(60.0, 900.0, dist));
          vec3 glint = reflectedLight.directSpecular; rc *= 1.0 + 1.6 * uNt;
          rc = mix(rc, vec3(dot(rc, vec3(0.3, 0.55, 0.15))) * vec3(0.92, 1.0, 1.02), 0.3 * (1.0 - uNt)); outgoingLight = mix(outgoingLight - glint, rc * (0.86 + 0.5 * wRip.z) * vec3(0.8, 0.9, 1.06), clamp(fres, 0.0, 1.0) * 0.86) + min(glint, vec3(6.0)) * (1.0 - 0.97 * uNt);
        }
        #include <opaque_fragment>`);
  };
  mesh.material = mat;

  const vcam = new THREE.PerspectiveCamera(), plane = new THREE.Plane(), cp = new THREE.Vector4(), q = new THREE.Vector4();
  const N = new THREE.Vector3(0, 1, 0), P0 = new THREE.Vector3(0, WATER_Y, 0), cw = new THREE.Vector3(), view = new THREE.Vector3(), look = new THREE.Vector3(), tgt = new THREE.Vector3(), rot = new THREE.Matrix4();
  const EVERY = pick(1, 1, 2), WIDE = 1.22;       // drawn with every picture and wider than the screen, so it never lags behind or runs out at the edges
  // Is any water really seen, or is it all behind houses? The graphics card counts it while the water is drawn (after everything solid), and the answer comes a picture or two later.
  const gl = renderer.getContext(), Q = { q: null, wait: false, open: false, no: 0 }, lastM = new THREE.Matrix4(); let odd = 0; mesh.renderOrder = 2;
  const ask = camera => { if (camera === vcam || Q.wait || !gl.beginQuery || !ready) return; try { Q.q ||= gl.createQuery(); gl.beginQuery(gl.ANY_SAMPLES_PASSED, Q.q); Q.open = Q.wait = true; } catch (e) { Q.open = false; } };
  const told = () => { if (!Q.wait || Q.open) return; if (gl.isContextLost()) { Q.q = null; Q.wait = false; Q.no = 0; return; } if (!gl.getQueryParameter(Q.q, gl.QUERY_RESULT_AVAILABLE)) return; Q.no = gl.getQueryParameter(Q.q, gl.QUERY_RESULT) ? 0 : Q.no + 1; Q.wait = false; };
  mesh.onAfterRender = () => { if (Q.open) { gl.endQuery(gl.ANY_SAMPLES_PASSED); Q.open = false; } };
  let cull0 = null, kids = 0, age = 0, skip = 0, hide = null, busy = false, on = true, ready = false;
  // a few points on the water, to know if any of it is in the picture: without water in view the mirror picture is not drawn
  const wet = (() => { mesh.updateMatrixWorld(); const P = mesh.geometry.attributes.position, I = mesh.geometry.index, n = I ? I.count : P.count, seen = new Map(), v = [0, 1, 2].map(() => new THREE.Vector3()); for (let i = 0; i < n; i += 3) { for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(P, I ? I.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld); const L = Math.max(v[0].distanceTo(v[1]), v[1].distanceTo(v[2]), v[2].distanceTo(v[0])), m = Math.min(40, Math.ceil(L / 60)); for (let a = 0; a <= m; a++) for (let b = 0; a + b <= m; b++) { const c = m - a - b, d = m || 1, x = (v[0].x * a + v[1].x * b + v[2].x * c) / d, y = (v[0].y * a + v[1].y * b + v[2].y * c) / d, z = (v[0].z * a + v[1].z * b + v[2].z * c) / d, q = Math.round(x / 60) + ',' + Math.round(z / 60); if (!seen.has(q)) seen.set(q, [x, y, z]); } } return [...seen.values()]; })();
  const fr = new THREE.Frustum(), fm = new THREE.Matrix4(), inView = camera => { fr.setFromProjectionMatrix(fm.multiplyMatrices(camera.projectionMatrix, fm.copy(camera.matrixWorld).invert())); const p = fr.planes; for (const q of wet) { let ok = true; for (let i = 0; i < 4 && ok; i++) { const n = p[i].normal; ok = n.x * q[0] + n.y * q[1] + n.z * q[2] + p[i].constant > -62; } if (ok) return true; } return false; };
  const SMALL = /^(far tree|region (road|main|street)|street islands|parking bays|cut-side|road-marks|road-barriers|ballast|trench|track|rails|road|platform|kerb|mall|green-(trunk|bed|hedge|fence|flower|shrub)|gore|power|buildings-(signs|fronts)|people|crossing|racecourses|escalators|central|stations|tunnels|junction)/, sph = new THREE.Sphere();
  const wetAt = new Map(); for (const q of wet) { const k = Math.floor(q[0] / 400) * 100003 + Math.floor(q[2] / 400); let l = wetAt.get(k); if (!l) wetAt.set(k, l = []); l.push(q); }      // the same points by squares of 400 m, so only those close by are looked at
  const nearWet = (x, z, r) => { for (let a = Math.floor((x - r) / 400); a <= Math.floor((x + r) / 400); a++) for (let b = Math.floor((z - r) / 400); b <= Math.floor((z + r) / 400); b++) for (const q of wetAt.get(a * 100003 + b) || []) { const dx = q[0] - x, dz = q[2] - z; if (dx * dx + dz * dz < r * r) return true; } return false; };
  const dryLand = o => o.isMesh && !!o.geometry?.attributes.position && o.parent === scene && farOff(o);
  const farOff = o => { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); sph.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); return sph.radius < 1500 && !nearWet(sph.center.x, sph.center.z, sph.radius + 380); };      // too far from any water to be mirrored in it
  const dull = o => (o.isInstancedMesh || o.isPoints || o.isSprite || o.isLine || o.userData.dull || !o.name && o.parent === scene && o.userData.still && !o.castShadow && !o.material.isMeshBasicMaterial || SMALL.test(o.name) || dryLand(o)) && !keep(o);      // not worth mirroring
  mesh.onBeforeRender = (rnd, scn, camera) => { if (!ready) mirror(rnd, scn, camera); ask(camera); };
  const mirror = (rnd, scn, camera) => {
    if (busy || !on || camera === vcam) return; if (hide && (++skip % EVERY || window.APP?.tunnelDark > 0.5)) return;
    cw.setFromMatrixPosition(camera.matrixWorld); if (cw.y < WATER_Y + 0.2) return;
    const C = scn.userData.cull?.on ? scn.userData.cull : null, num = C ? C.version : scn.children.length; if (!hide || C !== cull0 || (++age > 150 && num !== kids) || age > 1500) { hide = []; cull0 = C; kids = num; age = 0; const take = o => { if (dull(o)) hide.push(o); }; if (C) for (const o of C.loose) o.traverse(take); else scn.traverse(take); }
    view.subVectors(P0, cw).reflect(N).negate().add(P0);
    rot.extractRotation(camera.matrixWorld); look.set(0, 0, -1).applyMatrix4(rot).add(cw);
    tgt.subVectors(P0, look).reflect(N).negate().add(P0);
    vcam.position.copy(view); vcam.up.set(0, 1, 0).applyMatrix4(rot).reflect(N); vcam.lookAt(tgt);
    vcam.near = camera.near; vcam.far = camera.far; vcam.updateMatrixWorld(); vcam.projectionMatrix.copy(camera.projectionMatrix); for (const k of [0, 5, 8, 9]) vcam.projectionMatrix.elements[k] /= WIDE; vcam.projectionMatrixInverse.copy(vcam.projectionMatrix).invert();
    U.uReflMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(vcam.projectionMatrix).multiply(vcam.matrixWorldInverse);
    plane.setFromNormalAndCoplanarPoint(N, P0).applyMatrix4(vcam.matrixWorldInverse); cp.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const pm = vcam.projectionMatrix.elements;                                      // clip everything below the water (oblique near plane)
    q.set((Math.sign(cp.x) + pm[8]) / pm[0], (Math.sign(cp.y) + pm[9]) / pm[5], -1, (1 + pm[10]) / pm[14]); cp.multiplyScalar(2 / cp.dot(q));
    pm[2] = cp.x; pm[6] = cp.y; pm[10] = cp.z + 1 - 0.003; pm[14] = cp.w;
    busy = true; const was = hide.map(o => o.visible); hide.forEach(o => { o.visible = false; }); mesh.visible = false;
    const tgt0 = rnd.getRenderTarget(), sh0 = rnd.shadowMap.autoUpdate, sh1 = rnd.shadowMap.needsUpdate, xr = rnd.xr.enabled; rnd.xr.enabled = false; rnd.shadowMap.autoUpdate = false; rnd.shadowMap.needsUpdate = false;
    rnd.setRenderTarget(rt); rnd.state.buffers.depth.setMask(true); if (rnd.autoClear === false) rnd.clear(); const list = scn.children; if (C?.busy) scn.children = C.mirror; rnd.render(scn, vcam); scn.children = list; rnd.setRenderTarget(soft); rnd.render(capScene, capCam);
    rnd.xr.enabled = xr; rnd.shadowMap.autoUpdate = sh0; rnd.shadowMap.needsUpdate = sh1; rnd.setRenderTarget(tgt0);
    mesh.visible = true; hide.forEach((o, i) => { o.visible = was[i]; }); busy = false;
  };
  // drawn before the main picture: inside it, the graphics library sets up every material twice
  const before = camera => { ready = false; if (!on || !mesh.visible) return; camera.updateMatrixWorld(); told(); const a = lastM.elements, b = camera.matrixWorld.elements, calm = a[8] * b[8] + a[9] * b[9] + a[10] * b[10] > 0.9999999 && Math.hypot(a[12] - b[12], a[13] - b[13], a[14] - b[14]) < 0.002 + b[13] * 0.00002, rest = calm && renderer.shadowMap.needsUpdate && odd < 1; odd = rest ? 1 : 0; lastM.copy(camera.matrixWorld);      // only while the camera stands still: every second picture, in turn with the shadows
    if (Q.no < 6 && !rest && inView(camera)) { mirror(renderer, scene, camera); R.drawn++; } ready = true; }, after = () => { ready = false; };
  const R = { uniforms: U, mesh, target: rt, drawn: 0, hidden: () => Q.no, before, after, inMirror: o => !dull(o) && (o.parent === scene || !o.isMesh || !farOff(o)), update(dt, wind = 0.2, rain = 0, night = 0) { U.uNt.value = night; U.uT.value += dt * (0.6 + 1.6 * wind); U.uChop.value = 0.7 + 1.1 * wind; U.uRain.value = rain; }, set enabled(v) { on = v; U.uReflK.value = v ? 1 : 0; }, get enabled() { return on; } }; return R;
}
