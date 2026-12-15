// Mouse in the free camera: left drag turns the view around the place in the middle, right drag turns it around the place under the pointer, middle drag or Shift and drag moves the map, and a double click flies to that spot.
import * as THREE from 'three';
import { region } from './region.js';
import { hAt, inMap } from './world.js';

export function buildGoto(APP) {
  const { scene, camera, controls, renderer, hooks } = APP, canvas = renderer.domElement, ray = new THREE.Raycaster(), m2 = new THREE.Vector2();
  controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.PAN, RIGHT: -1 };
  // ---- right drag: turn the view around the place under the pointer (camera and aim both swing around that spot)
  { const v = new THREE.Vector3(), w = new THREE.Vector3(), r = new THREE.Vector3(), P = new THREE.Vector3(), q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), HIGH = controls.maxPolarAngle; let id = null, px = 0, py = 0;
    const turn = (axis, a) => { q.setFromAxisAngle(axis, a); camera.position.sub(P).applyQuaternion(q).add(P); controls.target.sub(P).applyQuaternion(q).add(P); };
    canvas.addEventListener('pointerdown', e => { if (e.button !== 2) { if (id === null && controls.enabled) { v.subVectors(camera.position, controls.target); controls.maxPolarAngle = Math.max(HIGH, v.angleTo(camera.up)); } return; } if (!controls.enabled || e.pointerType === 'touch') return;
      let at = null; try { at = pick(e.clientX, e.clientY); } catch { /* no picture of the depth: use the ground */ } at ||= ground(e.clientX, e.clientY); P.copy(at || camera.position);      // on the sky there is no place: look around from where you are
      id = e.pointerId; px = e.clientX; py = e.clientY; canvas.setPointerCapture(id); });
    canvas.addEventListener('pointermove', e => { if (e.pointerId !== id || !controls.enabled) return; const k = 2 * Math.PI / innerHeight * 0.45, dx = e.clientX - px, dy = e.clientY - py; px = e.clientX; py = e.clientY;
      turn(UP, -dx * k);
      v.subVectors(camera.position, controls.target); const phi = v.angleTo(UP), want = Math.max(0.05, Math.min(Math.PI * 0.92, phi - dy * k)), a = want - phi; controls.maxPolarAngle = Math.max(HIGH, want);
      if (Math.abs(a) > 1e-5) { r.crossVectors(UP, v).normalize(); w.copy(camera.position); const t0 = controls.target.clone(); turn(r, a); const low = (region.over?.(camera.position.x, camera.position.z) ?? hAt(camera.position.x, camera.position.z)) + 1.5; if (camera.position.y < low) { camera.position.copy(w); controls.target.copy(t0); } }
      camera.lookAt(controls.target); });
    const end = e => { if (e.pointerId === id) id = null; }; canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end); }
  // ---- what is under the pointer: draw one pixel of the scene as distance and read it back
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), px = new Uint8Array(4); depth.blending = THREE.NoBlending; let rt = null;
  function pick(x, y) {
    const w = innerWidth, h = innerHeight; rt ||= new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const hid = []; scene.traverse(o => { if (!o.visible || !o.material) return; const m = [].concat(o.material)[0]; if (o.isSprite || o.isPoints || o.isLine || m.depthWrite === false || m.side === THREE.BackSide || m.transparent && m.opacity < 0.5) { o.visible = false; hid.push(o); } });
    const was = { o: scene.overrideMaterial, b: scene.background, t: renderer.getRenderTarget(), c: renderer.getClearColor(new THREE.Color()), a: renderer.getClearAlpha(), s: renderer.shadowMap.autoUpdate, n: renderer.shadowMap.needsUpdate };
    try {
      camera.setViewOffset(w, h, x, y, 1, 1); scene.overrideMaterial = depth; scene.background = null; renderer.shadowMap.autoUpdate = renderer.shadowMap.needsUpdate = false; renderer.setRenderTarget(rt); renderer.setClearColor(0xffffff, 1); renderer.clear(); renderer.render(scene, camera); renderer.readRenderTargetPixels(rt, 0, 0, 1, 1, px);
    } finally { camera.clearViewOffset(); scene.overrideMaterial = was.o; scene.background = was.b; renderer.setRenderTarget(was.t); renderer.setClearColor(was.c, was.a); renderer.shadowMap.autoUpdate = was.s; renderer.shadowMap.needsUpdate = was.n; for (const o of hid) o.visible = true; }
    const d = (px[0] + px[1] / 256 + px[2] / 65536 + px[3] / 16777216) / 255; if (d > 0.999999) return null;
    m2.set(x / w * 2 - 1, 1 - y / h * 2); const p = new THREE.Vector3(m2.x, m2.y, Math.min(d, 1) * 2 - 1).unproject(camera); return p;
  }
  function ground(x, y) {      // the sky or the far distance: where the line of sight meets the ground
    m2.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(m2, camera); const o = ray.ray.origin, d = ray.ray.direction; for (let t = 5; t < 60000; t *= 1.015) { const X = o.x + d.x * t, Z = o.z + d.z * t; const isle = region.over?.(X, Z), h = isle ?? (inMap(X, Z, 0) ? hAt(X, Z) : null); if (h !== null && o.y + d.y * t <= h) return new THREE.Vector3(X, h, Z); } return null;
  }
  // ---- the flight
  let fly = null; const T0 = new THREE.Vector3(), C0 = new THREE.Vector3(), T1 = new THREE.Vector3(), C1 = new THREE.Vector3();
  function go(x, y) {
    let p = pick(x, y); if (!p || !inMap(p.x, p.z, 0)) p = ground(x, y);      // (Moreton Island too) if (!p) return false;
    if (APP.views && APP.views.mode !== 'orbit') { const at = camera.position.clone(), q = p.clone().sub(at); APP.views.set('orbit'); camera.position.copy(at); controls.target.copy(at).add(q); }
    APP.follow = null; if (APP.planes) APP.planes.chase = null; T0.copy(controls.target); C0.copy(camera.position); T1.set(p.x, (region.over?.(p.x, p.z) ?? hAt(p.x, p.z)) + 1.5, p.z);
    const v = C0.clone().sub(T0), L = v.length(), far = Math.min(L, Math.max(140, L * 0.5)), high = Math.max(0, p.y - T1.y); v.multiplyScalar(Math.max(far, high * 1.6) / L); C1.copy(T1).add(v); fly = { t: 0, n: Math.min(1.6, 0.6 + T0.distanceTo(T1) / 2500) }; return true;
  }
  hooks.tick.push((_, dt) => {
    if (!fly) return; if (APP.camLock || APP.follow) { fly = null; return; }
    fly.t = Math.min(1, fly.t + dt / fly.n); const k = fly.t * fly.t * (3 - 2 * fly.t); controls.target.lerpVectors(T0, T1, k); camera.position.lerpVectors(C0, C1, k); if (fly.t >= 1) fly = null;
  });
  const stop = () => { fly = null; }; canvas.addEventListener('wheel', stop, { passive: true }); addEventListener('keydown', e => { if (/^(w|a|s|d|arrow\w+)$/i.test(e.key)) stop(); });
  const IN = new Set(['cab', 'guard', 'seat', 'walk', 'free']), ok = () => !IN.has(APP.views?.mode);      // inside a train or on foot a double click still only straightens the view
  canvas.addEventListener('pointerdown', stop);
  canvas.addEventListener('dblclick', e => { if (e.button === 0 && ok()) go(e.clientX, e.clientY); });
  // two quick taps on a touch screen
  let tap = null, down = null; canvas.addEventListener('pointerdown', e => { down = e.pointerType === 'touch' && e.isPrimary ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null; });
  canvas.addEventListener('pointerup', e => { if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12 || e.timeStamp - down.t > 250) { tap = null; return; } if (tap && e.timeStamp - tap.t < 380 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 34) { tap = null; if (ok()) go(e.clientX, e.clientY); } else tap = { x: e.clientX, y: e.clientY, t: e.timeStamp }; });
  return APP.goto = { go, pick, flying: () => !!fly };
}
