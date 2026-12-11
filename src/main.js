import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { buildWorld, hAt, buildingUniforms } from './world.js';
import { buildTrack } from './track.js';
import { buildCutaway, buildOverhead, dressPlatforms, buildStreetLights, streetLamps, cut, platformLamps } from './extras.js';
import { nightGlow } from './world.js';
import { buildSigns, buildTraffic, buildPeople, signMats, lifeMats } from './life.js';
import { buildGreen } from './green.js';
import { buildBoats } from './boats.js';

const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xbfd3e6, 0.00007);
const camera = new THREE.PerspectiveCamera(32, 1, 2, 60000);
camera.position.set(-1150, 420, 1900);
const controls = new OrbitControls(camera, canvas);
controls.target.set(-560, 20, 1150); controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI * 0.485; controls.minDistance = 12; controls.maxDistance = 7000;
controls.zoomToCursor = true; controls.screenSpacePanning = false;

// ---------------------------------------------------------------- sky and light
const sky = new Sky(); sky.scale.setScalar(45000); scene.add(sky);
const skyEnv = new Sky(); skyEnv.scale.setScalar(1000);
skyEnv.material.fragmentShader = skyEnv.material.fragmentShader.replace('L0 += ( vSunE * 19000.0 * Fex ) * sundisk;', '');
 const envScene = new THREE.Scene(); envScene.add(skyEnv);
const pmrem = new THREE.PMREMGenerator(renderer); let envRT = null;
const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xbcd4ff, 0x6b6558, 0.6); scene.add(hemi);
const stars = (() => {
  const n = 2500, p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - u * u); p[i * 3] = r * Math.cos(a) * 40000; p[i * 3 + 1] = Math.abs(u) * 40000; p[i * 3 + 2] = r * Math.sin(a) * 40000; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  scene.add(m); return m;
})();

const LAT = -27.46 * Math.PI / 180, DECL = -23.1 * Math.PI / 180, SOLAR_NOON = 11.7;
const sunDir = new THREE.Vector3(), lightDir = new THREE.Vector3();
export const env = { minutes: 16 * 60 + 50, night: 0, sunEl: 0, rate: 1, tilt: true };
let lastEnvKey = '';
function updateSun() {
  const H = (env.minutes / 60 - SOLAR_NOON) * 15 * Math.PI / 180;
  const sinEl = Math.sin(LAT) * Math.sin(DECL) + Math.cos(LAT) * Math.cos(DECL) * Math.cos(H);
  const east = -Math.cos(DECL) * Math.sin(H), north = Math.cos(LAT) * Math.sin(DECL) - Math.sin(LAT) * Math.cos(DECL) * Math.cos(H);
  sunDir.set(east, sinEl, -north).normalize();
  const el = Math.asin(sinEl) * 180 / Math.PI; env.sunEl = el;
  const day = THREE.MathUtils.smoothstep(el, -5, 6); env.night = 1 - THREE.MathUtils.smoothstep(el, -7, 3);
  buildingUniforms.uNight.value = env.night;
  for (const s of [sky, skyEnv]) {
    const u = s.material.uniforms; u.sunPosition.value.copy(sunDir);
    u.turbidity.value = 2.2; u.rayleigh.value = THREE.MathUtils.lerp(2.6, 1.1, THREE.MathUtils.smoothstep(el, 0, 30)); u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.86;
  }
  const warm = THREE.MathUtils.smoothstep(el, 0, 28);
  if (el > -3) {
    lightDir.copy(sunDir); if (lightDir.y < 0.04) { lightDir.y = 0.04; lightDir.normalize(); }
    sun.color.setRGB(1, THREE.MathUtils.lerp(0.55, 0.96, warm), THREE.MathUtils.lerp(0.3, 0.9, warm));
    sun.intensity = 5.2 * THREE.MathUtils.smoothstep(el, -3, 12);
  } else { // moonlight
    lightDir.set(-0.45, 0.72, 0.35).normalize(); sun.color.setRGB(0.55, 0.68, 1); sun.intensity = 0.5 * THREE.MathUtils.smoothstep(-el, 3, 9);
  }
  hemi.intensity = 0.13 + 0.07 * day; hemi.color.setRGB(THREE.MathUtils.lerp(0.25, 0.74, day), THREE.MathUtils.lerp(0.33, 0.83, day), 1);
  hemi.groundColor.setRGB(0.42 * day + 0.04, 0.4 * day + 0.04, 0.34 * day + 0.05);
  renderer.toneMappingExposure = THREE.MathUtils.lerp(1.1, 0.5, day);
  stars.material.opacity = env.night * 0.9;
  const fogDay = new THREE.Color(0xc4d6e8), fogDusk = new THREE.Color(0xe3a878), fogNight = new THREE.Color(0x0a0e18);
  scene.fog.color.copy(fogNight).lerp(fogDusk, THREE.MathUtils.smoothstep(el, -8, 2)).lerp(fogDay, THREE.MathUtils.smoothstep(el, 2, 18));
  const key = Math.round(el * 2) + ':' + Math.round(Math.atan2(east, north) * 30);
  if (key !== lastEnvKey) {
    lastEnvKey = key; const rt = pmrem.fromScene(envScene, 0, 1, 2000); if (envRT) envRT.dispose(); envRT = rt;
    scene.environment = rt.texture; scene.environmentIntensity = 0.15 + 0.75 * day;
  }
}
function updateShadow() {
  const dist = camera.position.distanceTo(controls.target), size = THREE.MathUtils.clamp(dist * 0.75, 90, 2300), c = sun.shadow.camera;
  c.left = -size; c.right = size; c.top = size; c.bottom = -size; c.near = 10; c.far = 6000; c.updateProjectionMatrix();
  sun.target.position.copy(controls.target); sun.position.copy(controls.target).addScaledVector(lightDir, 3000);
  sun.shadow.normalBias = size / 700 + 0.05;
}

// ---------------------------------------------------------------- post-processing
const TiltShift = {
  uniforms: { tDiffuse: { value: null }, res: { value: new THREE.Vector2(1, 1) }, focus: { value: 0.5 }, band: { value: 0.11 }, strength: { value: 0 }, sat: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 res; uniform float focus, band, strength, sat; varying vec2 vUv;
    void main(){
      float d = abs(vUv.y - focus), r = strength * smoothstep(band, band + 0.4, d);
      vec3 acc = vec3(0.0); float tw = 0.0;
      for (int i = 0; i < 40; i++) {
        float fi = float(i), a = fi * 2.39996323, rad = sqrt((fi + 0.5) / 40.0) * r;
        vec3 c = texture2D(tDiffuse, vUv + vec2(cos(a), sin(a)) * rad / res).rgb;
        float w = 1.0 + 2.0 * max(0.0, dot(c, vec3(0.3333)) - 1.0); acc += c * w; tw += w;
      }
      vec3 col = acc / tw; float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      gl_FragColor = vec4(mix(vec3(l), col, sat), 1.0);
    }`,
};
let composer, bloom, tilt;
function makeComposer() {
  const w = innerWidth, h = innerHeight, pr = renderer.getPixelRatio();
  const rt = new THREE.WebGLRenderTarget(w * pr, h * pr, { type: THREE.HalfFloatType, samples: 4 });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.3, 0.45, 1.05); composer.addPass(bloom);
  tilt = new ShaderPass(TiltShift); composer.addPass(tilt);
  composer.addPass(new OutputPass());
}
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  if (composer) { composer.setSize(w, h); tilt.uniforms.res.value.set(w * renderer.getPixelRatio(), h * renderer.getPixelRatio()); }
}
addEventListener('resize', resize);

// ---------------------------------------------------------------- HUD
const $ = id => document.getElementById(id);
const hooks = { tick: [], buttons: [] };
function addButton(label, get, set, key) {
  const b = document.createElement('button'); b.textContent = label + (key ? ` [${key.toUpperCase()}]` : '');
  const sync = () => b.classList.toggle('on', !!get()); b.onclick = () => { set(!get()); sync(); }; sync();
  $('buttons').appendChild(b); if (key) addEventListener('keydown', e => { if (e.key.toLowerCase() === key && !e.repeat) b.onclick(); });
  return b;
}
$('time').oninput = e => { env.minutes = +e.target.value; };
function hudClock() {
  const m = Math.floor(env.minutes), s = Math.floor((env.minutes - m) * 60);
  $('clock').textContent = `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  if (document.activeElement !== $('time')) $('time').value = m;
}

// ---------------------------------------------------------------- boot
const APP = window.APP = { THREE, scene, camera, controls, renderer, env, hooks, hAt };
async function boot() {
  resize(); makeComposer(); resize();
  const world = await buildWorld(scene); APP.world = world;
  buildTrack(scene, world.S);
  const stn = world.S.railnodes.filter(n => n.r === 'station' && n.name);
  dressPlatforms(scene, world.S, (x, z) => { let best = null, bd = 330; for (const n of stn) { const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; best = n.name; } } return best; });
  APP.ohle = buildOverhead(scene, world.S);
  const stationOf = (x, z) => { let best = null, bd = 330; for (const n of stn) { const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; best = n.name; } } return best; };
  const railPts = []; for (const r of world.S.rails) if (r.kind !== 'tunnel') for (let i = 0; i < r.pts.length; i += 4) railPts.push([r.pts[i].x, r.pts[i].z]);
  const green = APP.green = buildGreen(scene, world.S);
  APP.life = { signs: buildSigns(scene, world.S, railPts), traffic: buildTraffic(scene, world.S), people: buildPeople(scene, world.S, stationOf, green) };
  const boats = APP.boats = buildBoats(scene, world.S);
  buildStreetLights(scene, world.S);
  let lifeT = 0; hooks.tick.push((sdt) => { lifeT += sdt; APP.life.traffic.update(sdt); APP.life.people.update(sdt, lifeT); green.update(sdt, lifeT); boats.update(sdt, lifeT); });
  buildCutaway(scene, world.S);
  addButton('Cutaway', () => cut.uCut.value > 0.5, v => cut.uCut.value = v ? 1 : 0, 'x');
  addButton('Tilt-shift', () => env.tilt, v => env.tilt = v, 't');
  const rates = [1, 10, 60, 600]; let ri = 0;
  const rb = document.createElement('button'); rb.textContent = 'Clock ×1'; rb.onclick = () => { ri = (ri + 1) % rates.length; env.rate = rates[ri]; rb.textContent = 'Clock ×' + env.rate; }; $('buttons').appendChild(rb);
  try { const m = await import('./sim.js'); await m.initSim(APP); } catch (e) { console.warn('sim not loaded', e); }
  $('loading').remove();
  let last = performance.now();
  const frame = now => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    env.minutes = (env.minutes + dt * env.rate / 60) % 1440;
    for (const f of hooks.tick) f(dt * Math.min(env.rate, 60), dt);
    controls.update();
    const ty = hAt(controls.target.x, controls.target.z) + 1.5; if (!APP.follow) controls.target.y += (ty - controls.target.y) * 0.1;
    const gy = hAt(camera.position.x, camera.position.z) + 3; if (camera.position.y < gy) camera.position.y = gy;
    const nearWant = THREE.MathUtils.clamp(Math.min(camera.position.y - gy + 3, camera.position.distanceTo(controls.target) * 0.25) * 0.2, 0.4, 40);
    if (Math.abs(nearWant - camera.near) > camera.near * 0.15) { camera.near = nearWant; camera.updateProjectionMatrix(); }
    updateSun(); updateShadow(); hudClock();
    const dist = camera.position.distanceTo(controls.target);
    tilt.uniforms.strength.value += ((env.tilt ? 15 * innerHeight * renderer.getPixelRatio() / 1080 : 0) - tilt.uniforms.strength.value) * 0.15;
    tilt.uniforms.sat.value = env.tilt ? 1.22 : 1.06;
    tilt.uniforms.band.value = THREE.MathUtils.clamp(0.07 + dist / 9000, 0.07, 0.3);
    bloom.strength = 0.22 + 0.1 * env.night; bloom.threshold = 1.05 + 0.5 * env.night;
    platformLamps.mat.color.setRGB(5 * env.night, 4.4 * env.night, 3.2 * env.night);
    lifeMats.head.color.setRGB(6 * env.night + 0.9, 5.6 * env.night + 0.9, 4.6 * env.night + 0.85); lifeMats.tail.color.setRGB(4 * env.night + 0.5, 0.02, 0.02);
    for (const m of signMats) m.emissiveIntensity = 0.55 * env.night;
    for (const g of nightGlow) g[0].emissiveIntensity = g[1] * env.night;
    streetLamps.mat.color.setRGB(6 * env.night, 4.6 * env.night, 2.6 * env.night);
    composer.render();
  };
  renderer.setAnimationLoop(frame);
  APP.frame = (n = 3) => { for (let i = 0; i < n; i++) frame(performance.now()); renderer.getContext().finish(); return n; };   // for testing in a hidden tab
}
boot();
