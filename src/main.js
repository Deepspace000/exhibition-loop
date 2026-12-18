import * as THREE from 'three';
import { loadPacks } from './packs.js';
import { buildPackLife } from './packlife.js';
import { PACKS } from './lines.js';
import { buildCull } from './cull.js';
import { tileWorld } from './tiles.js';
import { buildSquare, removeSquare, squaresOf, squareFixer, squareGone, squareMaker, manageSquares, lazySquares, laterSquare, SQ } from './squares.js';
if (!/[?&]allsquares\b/.test(location.search)) SQ.later = laterSquare;      // before the city is built
import { groundPacked, groundBusy } from './groundpack.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Sky } from 'three/addons/objects/Sky.js'; import { nearSkins } from './doorskin.js';
import { buildWorld, hAt, grounds, buildingUniforms, packDeck } from './world.js';
import { buildTrack } from './track.js';
import { level, describe, MOMENTS, NAMES as DAYNAMES } from './crowds.js';
import { fitPlatforms, warpPlatforms } from './platfit.js';
import { buildLampLight, lampLight } from './lamplight.js';
import { buildCutaway, buildOverhead, dressPlatforms, buildStreetLights, streetLamps, cut, platformLamps } from './extras.js';
import { nightGlow } from './world.js';
import { buildFarGround } from './farground.js';
import { buildSigns, buildTraffic, buildPeople, signMats, lifeMats, uberPlaces } from './life.js';
import { buildRoadSigns } from './roadsigns.js';
import { buildCrossings } from './crossings.js';
import { LITE, KEEP, TOUCH, PC, pack, pick, gpu, running, dropLow, release } from './device.js';
import { dropPoleCheck } from './railclear.js';
import { buildGreen } from './green.js';
import { buildBoats } from './boats.js';
import { ferryMats } from './ferries.js';
import { loadPeople, extra as byHand } from './people.js';
import { buildBarriers } from './barriers.js'; import { buildIslands } from './islands.js'; import { loadRegion, buildRegion, region, landAt } from './region.js';
import { buildGores } from './gores.js';
import { buildRoadTunnels } from './roadtunnels.js';
import { buildFronts } from './streetfronts.js';
import { buildPower } from './powerlines.js';
import { buildRoadMarks } from './roadpaint.js';
import { buildKerbside } from './kerbside.js';
import { loadFleet, fleetNight } from './vehicles.js';
import { loadRiver, riverNight } from './riverboats.js';
import { loadTerminals, buildBeds, updateTerminals } from './terminals.js'; import { buildHarbour, updateHarbour, harbour } from './harbour.js'; import { buildWakes } from './wakes.js';
import { watchJumps } from './busy.js'; import { buildSeaside, updateSeaside } from './seaside.js'; import { loadMowers, updateMowers } from './mowers.js'; import { buildCBD, updateCBD, cbd } from './cbd.js'; import { buildWest, updateWest, west } from './west.js';
import { buildBridges } from './bridges.js';
import { loader, initShell, peekClock } from './shell.js';
import { buildParkland } from './parkland.js';
import { buildRiver } from './river.js';
import { buildWeather, brisbaneNow } from './weather.js';
import { buildNightFx } from './nightfx.js';

const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !LITE }); gpu.renderer = renderer; renderer.debug.checkShaderErrors = location.search.includes('check');      // asking for errors makes the game wait each time something new comes into view; ?check asks
renderer.setPixelRatio(Math.min(devicePixelRatio, pick(2, 1.2, 0.85)));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = LITE ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
canvas.addEventListener('webglcontextlost', () => {      // the graphics memory was taken back (Safari short of memory, or a graphics card reset): the drawings are no longer kept here, so start again
  if (KEEP) return; const K = 'btel.gpu'; let last = 0; try { last = +sessionStorage.getItem(K) || 0; } catch { /* private window */ }
  if (LITE) { if (!document.hidden) dropLow(); } else { if (Date.now() - last < 60e3) return; try { sessionStorage.setItem(K, String(Date.now())); } catch { /* private window */ } }      // a computer starts again at most once a minute
  const again = () => { if (!document.hidden) location.reload(); }; again(); document.addEventListener('visibilitychange', again);
});
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xbfd3e6, 0.00007);
const camera = new THREE.PerspectiveCamera(32, 1, 2, 180000);
camera.position.set(-1150, 420, 1900);
const controls = new OrbitControls(camera, canvas);
controls.target.set(-560, 20, 1150); controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI * 0.485; controls.minDistance = 12; controls.maxDistance = 90000;
controls.zoomToCursor = true; controls.screenSpacePanning = false;

// ---------------------------------------------------------------- sky and light
const nightSky = { value: 0 };      // deep blue after dark, a little lighter at the horizon
const skyPatch = s => { s.material.uniforms.uNightSky = nightSky; s.material.uniforms.uBlue = { value: 0 }; s.material.fragmentShader = 'uniform float uNightSky, uBlue;\n' + s.material.fragmentShader.replace(/const float sunAngularDiameterCos = [0-9.]+;/, 'const float sunAngularDiameterCos = 0.99989;').replace('gl_FragColor = vec4( retColor, 1.0 );', '{ vec3 d = normalize(vWorldPosition - cameraPosition); float h = max(d.y, 0.0), q = max(dot(d, vSunDirection), 0.0); vec3 blue = mix(vec3(0.46, 1.0, 1.9), vec3(0.085, 0.37, 1.42), smoothstep(0.0, 0.2, h)); blue = mix(blue, vec3(0.03, 0.15, 0.85), smoothstep(0.16, 0.85, h)); blue += vec3(1.0, 0.95, 0.85) * (0.3 * pow(q, 12.0) + 1.6 * pow(q, 180.0)); retColor = mix(retColor, max(blue, retColor * step(6.0, retColor.r)), uBlue); }      // the deep clear blue of a fine Brisbane day\nretColor = mix(retColor, mix(vec3(0.030, 0.055, 0.16), vec3(0.006, 0.013, 0.055), smoothstep(0.0, 0.5, normalize(vWorldPosition - cameraPosition).y)), uNightSky); gl_FragColor = vec4( retColor, 1.0 );'); return s; };
const sky = new Sky(); sky.scale.setScalar(45000); sky.frustumCulled = false; sky.onBeforeRender = (r, s, c) => { sky.matrixWorld.elements[12] = c.matrixWorld.elements[12]; sky.matrixWorld.elements[14] = c.matrixWorld.elements[14]; sky.matrixWorld.elements[13] = Math.max(0, c.matrixWorld.elements[13] - 10000); }; scene.add(sky);      // the sky goes along with the view: the model is now longer than the sky is wide
skyPatch(sky); const skyEnv = new Sky(); skyEnv.scale.setScalar(1000);
skyEnv.material.fragmentShader = skyEnv.material.fragmentShader.replace('L0 += ( vSunE * 19000.0 * Fex ) * sundisk;', '');
 skyPatch(skyEnv); const envScene = new THREE.Scene(); envScene.add(skyEnv);
const pmrem = new THREE.PMREMGenerator(renderer); let envRT = null;
const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true;
sun.shadow.mapSize.set(pick(4096, 2048, 1024), pick(4096, 2048, 1024)); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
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
let lastEnvKey = '', weather = null;
function updateSun() {
  const H = (env.minutes / 60 - SOLAR_NOON) * 15 * Math.PI / 180;
  const sinEl = Math.sin(LAT) * Math.sin(DECL) + Math.cos(LAT) * Math.cos(DECL) * Math.cos(H);
  const east = -Math.cos(DECL) * Math.sin(H), north = Math.cos(LAT) * Math.sin(DECL) - Math.sin(LAT) * Math.cos(DECL) * Math.cos(H);
  sunDir.set(east, sinEl, -north).normalize();
  const el = Math.asin(sinEl) * 180 / Math.PI; env.sunEl = el;
  const day = THREE.MathUtils.smoothstep(el, -5, 6); env.night = 1 - THREE.MathUtils.smoothstep(el, -7, 3);
  buildingUniforms.uNight.value = env.night; nightSky.value = 1 - THREE.MathUtils.smoothstep(el, -11, -4);
  { const hr = env.minutes / 60, late = hr < 12 ? THREE.MathUtils.clamp(1 - (hr - 4.5) / 1.5, 0.25, 1) : THREE.MathUtils.smoothstep(hr, 21, 24.5); buildingUniforms.uClock.value = env.minutes; buildingUniforms.uLate.value = late; }
  for (const s of [sky, skyEnv]) {
    const u = s.material.uniforms; u.sunPosition.value.copy(sunDir);
    u.turbidity.value = 2.2; u.rayleigh.value = THREE.MathUtils.lerp(2.6, 1.1, THREE.MathUtils.smoothstep(el, 0, 30)); u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.86;
  }
  const warm = THREE.MathUtils.smoothstep(el, 3, 30);
  if (el > -3) {
    lightDir.copy(sunDir); if (lightDir.y < 0.04) { lightDir.y = 0.04; lightDir.normalize(); }
    const gold = THREE.MathUtils.smoothstep(el, -1.5, 3) * (1 - THREE.MathUtils.smoothstep(el, 7, 24)); buildingUniforms.uGold.value = gold; buildingUniforms.uSunD.value.copy(lightDir);
    sun.color.setRGB(1, THREE.MathUtils.lerp(0.36, 0.96, warm), THREE.MathUtils.lerp(0.055, 0.9, warm));
    sun.intensity = 6.3 * THREE.MathUtils.smoothstep(el, -3, 12) + 11 * gold;      // strong low light at golden hour
  } else { buildingUniforms.uGold.value = 0; // moonlight
    lightDir.set(-0.45, 0.72, 0.35).normalize(); sun.color.setRGB(0.55, 0.68, 1); sun.intensity = 0.5 * THREE.MathUtils.smoothstep(-el, 3, 9);
  }
  hemi.intensity = 0.13 + 0.07 * day; hemi.color.setRGB(THREE.MathUtils.lerp(0.25, 0.74, day), THREE.MathUtils.lerp(0.33, 0.83, day), 1);
  hemi.groundColor.setRGB(0.42 * day + 0.04, 0.4 * day + 0.04, 0.34 * day + 0.05);
  renderer.toneMappingExposure = THREE.MathUtils.lerp(1.1, 0.45, day) * (el > -3 ? 1 + 0.12 * buildingUniforms.uGold.value : 1);
  stars.material.opacity = env.night * 0.9; stars.position.set(camera.position.x, 0, camera.position.z);      // the star dome goes where the camera goes (it ended before the Gold Coast)
  const fogDay = new THREE.Color(0xb4d0ee), fogDusk = new THREE.Color(0xe3a878), fogNight = new THREE.Color(0x0c1530);
  scene.fog.color.copy(fogNight).lerp(fogDusk, THREE.MathUtils.smoothstep(el, -8, 2)).lerp(fogDay, THREE.MathUtils.smoothstep(el, 2, 18));
  const key = Math.round(el * 2) + ':' + Math.round(Math.atan2(east, north) * 30);
  if (key !== lastEnvKey) {
    lastEnvKey = key; const rt = pmrem.fromScene(envScene, 0, 1, 2000); if (envRT) envRT.dispose(); envRT = rt;
    scene.environment = rt.texture; scene.environmentIntensity = 0.15 + 0.75 * day;
  }
  for (const s of [sky, skyEnv]) s.material.uniforms.uBlue.value = THREE.MathUtils.smoothstep(el, 3, 20) * (s === sky ? 0.92 : 0.45);
  if (weather) weather.apply({ sun, hemi, sky: [sky, skyEnv], renderer, day, night: env.night, sunDir });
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
  defines: { TAPS: pick(40, 18, 12) },
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 res; uniform float focus, band, strength, sat; varying vec2 vUv;
    void main(){
      float d = abs(vUv.y - focus), r = strength * smoothstep(band, band + 0.4, d);
      if (r < 0.35) { vec3 c = texture2D(tDiffuse, vUv).rgb; gl_FragColor = vec4(mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, sat), 1.0); return; }      // sharp here: one look is enough
      vec3 acc = vec3(0.0); float tw = 0.0, n = clamp(ceil(r * r * 0.9), 9.0, float(TAPS));      // a small blur needs fewer looks
      for (int i = 0; i < TAPS; i++) {
        float fi = float(i), a = fi * 2.39996323, rad = sqrt((fi + 0.5) / n) * r; if (fi >= n) break;
        vec3 c = texture2D(tDiffuse, vUv + vec2(cos(a), sin(a)) * rad / res).rgb;
        float w = 1.0 + 2.0 * max(0.0, dot(c, vec3(0.3333)) - 1.0); acc += c * w; tw += w;
      }
      vec3 col = acc / tw; float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      gl_FragColor = vec4(mix(vec3(l), col, sat), 1.0);
    }`,
};
let composer, bloom, tilt, basePass;
function makeComposer() {
  const w = innerWidth, h = innerHeight, pr = renderer.getPixelRatio();
  const rt = new THREE.WebGLRenderTarget(w * pr, h * pr, { type: THREE.HalfFloatType, samples: pick(4, 4, 2), stencilBuffer: true, resolveDepthBuffer: false, resolveStencilBuffer: false });      // nobody looks at the depth afterwards; copying it took 25 ms a picture on a 4K screen
  composer = new EffectComposer(renderer, rt); composer.renderTarget1.samples = 0;      // the scene is always drawn into the second one
  composer.addPass(basePass = new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.3, 0.45, 1.05); composer.addPass(bloom);
  { const m = bloom.materialHighPassFilter, was = m.fragmentShader;      // one pixel that is not a number (or is without limit) would be spread by the glow into a big black block: the glow leaves such a pixel out
    m.fragmentShader = was.replace(/vec4 texel\s*=\s*texture2D\(\s*tDiffuse\s*,\s*vUv\s*\);/, x => x + ' { float bad = texel.r + texel.g + texel.b; if ( isnan( bad ) || isinf( bad ) ) texel = vec4( 0.0 ); }'); if (m.fragmentShader === was) console.warn('glow guard not fitted'); }
  tilt = new ShaderPass(TiltShift); composer.addPass(tilt);
  composer.addPass(new OutputPass());
}
function resize(w, h) {
  if (!(w > 0 && h > 0)) { w = innerWidth; h = innerHeight; } renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  if (composer) { composer.setSize(w, h); tilt.uniforms.res.value.set(w * renderer.getPixelRatio(), h * renderer.getPixelRatio()); }
}
addEventListener('resize', () => resize());

// ---------------------------------------------------------------- HUD
const $ = id => document.getElementById(id);
const hooks = { tick: [], buttons: [] };
function addButton(label, get, set, key) {
  const b = document.createElement('button'); b.textContent = label + (key ? ` [${key.toUpperCase()}]` : '');
  const sync = () => b.classList.toggle('on', !!get()); b.onclick = () => { set(!get()); sync(); }; sync();
  $('buttons').appendChild(b); hooks.buttons.push({ label, get, set, key }); if (key) addEventListener('keydown', e => { if (e.key.toLowerCase() === key && !e.repeat) b.onclick(); });
  return b;
}
$('time').oninput = e => { env.minutes = +e.target.value; };
{ // the day of the week, and times worth seeing
  const opt = (v, t) => Object.assign(document.createElement('option'), { value: v, textContent: t }), manual = () => APP.shell?.manualClock?.();
  DAYNAMES.forEach((n, i) => $('day').append(opt(i, n))); $('day').onchange = e => { manual(); env.day = +e.target.value; e.target.blur(); };
  $('moment').append(opt('', 'Go to a time...'), ...MOMENTS.map((m, i) => opt(i, m[0]))); $('moment').onchange = e => { const m = MOMENTS[+e.target.value]; e.target.value = ''; e.target.blur(); if (!m) return; manual(); env.day = m[1]; env.minutes = m[2]; };
}
function hudClock() {
  const m = Math.floor(env.minutes), s = Math.floor((env.minutes - m) * 60);
  const real = window.APP && APP.shell && APP.shell.settings && APP.shell.settings.clockMode === 'real', bn = brisbaneNow();
  if (real || env.day == null) env.day = bn.getUTCDay();
  $('clock').textContent = `${DAYNAMES[env.day]} ${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  if (weather) { weather.setClock(env.minutes, real); const wx = $('wx'); if (wx) { const tx = weather.report(); if (wx._t !== tx) { wx._t = tx; wx.innerHTML = tx; } if (!wx.onclick) wx.onclick = () => APP.control ? APP.control.show(true, 'weather') : APP.shell?.openWeather?.(); } }
  if (document.activeElement !== $('time')) $('time').value = m;
  if (document.activeElement !== $('day')) $('day').value = env.day; const bz = describe(env.minutes, env.day); if ($('busy')._t !== bz) $('busy').textContent = $('busy')._t = bz;
}

// ---------------------------------------------------------------- boot
const APP = window.APP = { THREE, scene, camera, controls, renderer, env, hooks, hAt };
weather = APP.weather = buildWeather(scene, camera); hooks.tick.push((sdt, dt) => weather.update(dt));
// ---- early pictures: the city as far as it is built, drawn behind the loading bar (computers only)
// A point used only by needle-thin triangles has no surface direction (0,0,0). Its lighting sum is then not a number, and with edge smoothing on one such pixel reaches the picture. The map has these in the airport paving, the racecourse rails, the people and the ground. Here the shaders take 'facing the viewer' for such a point.
{ const C = THREE.ShaderChunk, v = C.defaultnormal_vertex, f = C.normal_fragment_begin;
  C.defaultnormal_vertex = v + '\nif ( ! ( dot( transformedNormal, transformedNormal ) > 1e-12 ) ) transformedNormal = vec3( 0.0, 0.0, 1.0 );\n';
  C.normal_fragment_begin = f.replace(/vec3 normal\s*=\s*normalize\(\s*vNormal\s*\);/, 'vec3 normal = dot( vNormal, vNormal ) > 1e-12 ? normalize( vNormal ) : vec3( 0.0, 0.0, 1.0 );'); if (C.normal_fragment_begin === f) console.warn('direction guard not fitted'); }
for (const C of [THREE.BufferAttribute, THREE.InterleavedBuffer]) C.prototype.onUploadCallback = function () { this._gpu = true; };      // marks what has reached the graphics card
let peeks = 0;
function peek() {
  if (LITE || KEEP || /[?&]nopeek\b/.test(location.search)) return; const t = performance.now();
  try { if (!peeks) peekClock(env); updateSun(); controls.update(); renderer.shadowMap.needsUpdate = true; composer.render(); } catch (e) { console.warn('early picture', e); return; }
  if (!peeks++) { document.body.classList.add('peeking'); $('loading')?.classList.add('peek'); }
  window.PEEKS?.push([performance.now(), performance.now() - t]);
}
const PEEK_AT = new Set((new URLSearchParams(location.search).get('peekat') || 'Track').split(','));      // a picture costs about a second (new meshes go to the card), so only at these steps
// The shader programs are asked for first, without waiting (the card prepares them while the next builders run); the picture is drawn at the first step after they are ready.
let warm = 0;      // 0 nothing asked, 1 being prepared, 2 ready
const step = async (label, frac) => {
  const can = !(LITE || KEEP || /[?&]nopeek\b/.test(location.search));
  if (can && warm === 2 && !groundBusy()) { warm = 0; peek(); }
  if (can && !warm && PEEK_AT.has(label)) { warm = 1; try { controls.update(); updateSun(); const rt = renderer.getRenderTarget(); renderer.setRenderTarget(composer.renderTarget1); const pr = renderer.compileAsync(scene, camera); renderer.setRenderTarget(rt); pr.then(() => { if (warm === 1) warm = 2; }, () => { warm = 0; }); } catch (e) { warm = 0; } }
  await loader.step(label, frac); if (warm === 1) await new Promise(r => setTimeout(r, 12));      // one turn of the event loop, so the 'ready' answer can come in
  if (can && warm === 2 && groundBusy()) await Promise.race([groundPacked(), new Promise(r => setTimeout(r, 80))]);      // the packed ground pictures come back from their workers in this same pause: give the last one a moment
  if (can && warm === 2 && !groundBusy()) { warm = 0; peek(); await loader.step(label, frac); }
};
// Builders went on changing meshes, materials and drawings after an early picture had sent them to the card. Before the first real picture everything already sent is sent again as it is now.
function endLoad() {
  release(); dropPoleCheck(); if (!peeks) return;
  const mats = new Set(), again = a => { const q = a?.isInterleavedBufferAttribute ? a.data : a; if (q && q._gpu && q.array) { q._gpu = false; q.needsUpdate = true; } };
  scene.traverse(o => { const g = o.geometry; if (g) for (const a of [...Object.values(g.attributes), g.index]) again(a); again(o.instanceMatrix); again(o.instanceColor); for (const m of [].concat(o.material || [])) mats.add(m); });
  const live = t => { if (t && t.isTexture && t.image?.getContext && t.image.width > 1) t.needsUpdate = true; };
  for (const m of mats) { m.needsUpdate = true; for (const k in m) live(m[k]); for (const k in m.uniforms || {}) live(m.uniforms[k]?.value); }
}
async function boot() {
  resize(); makeComposer(); resize(); APP.composer = composer; APP.resize = resize;
  if (!LITE && !KEEP) try {      // the programs of the picture effects (glow, tilt-shift, final colours) are asked for now, so the card has them ready while the map downloads
    const sc = new THREE.Scene(), seen = new Set(), take = m => { if (m && m.isMaterial && !seen.has(m)) { seen.add(m); sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)); } };
    for (const p of composer.passes) for (const k in p) { const v = p[k]; if (Array.isArray(v)) v.forEach(take); else if (v && v.material) take(v.material); else take(v); }
    renderer.setRenderTarget(composer.renderTarget1); renderer.compileAsync(sc, camera).catch(() => {}); renderer.setRenderTarget(null);
  } catch (e) { console.warn('effects not prepared', e); }
  loader.progress('Map data', 0.02);
  const world = await buildWorld(scene); APP.world = world; const gnd = APP.ground = await buildFarGround(scene, world.S, camera, controls, window.BTEL_V ? '?v=' + window.BTEL_V : '');
  await step('Track', 0.64);
  fitPlatforms(world.S); buildTrack(scene, world.S);
  const stn = world.S.railnodes.filter(n => n.r === 'station' && n.name);
  await step('Stations and platforms', 0.7);
  dressPlatforms(scene, world.S, (x, z) => { let best = null, bd = 330; for (const n of stn) { const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; best = n.name; } } return best; });
  APP.ohle = buildOverhead(scene, world.S);
  const stationOf = (x, z) => { let best = null, bd = 330; for (const n of stn) { const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; best = n.name; } } return best; };
  const railPts = []; for (const r of world.S.rails) if (r.kind !== 'tunnel') for (let i = 0; i < r.pts.length; i += 4) railPts.push([r.pts[i].x, r.pts[i].z]);
  await step('Trees', 0.78);
  let mall = null; try { mall = await import('./mall.js'); mall.mallTrees(world.S); } catch (e) { console.error('mall not loaded', e); }
  const green = APP.green = buildGreen(scene, world.S);
  await step('Traffic and people', 0.86);
  await loadPeople(); APP.fleet = await loadFleet(); await loadRiver(); await loadTerminals(world.S);
  const xing = APP.crossings = buildCrossings(scene, world.S, APP);
  uberPlaces([-100, 1450, 950], [7600, -5400, 2300]);      // ride-share cars keep mostly to the city centre and the airport
  APP.life = { signs: buildSigns(scene, world.S, railPts), traffic: buildTraffic(scene, world.S, pick(4600, 2800, 1500), APP.roadsigns = buildRoadSigns(scene, world.S, green), xing), people: buildPeople(scene, world.S, stationOf, green) };
  await step('Street details', 0.91);
  { const { mats, ...n } = buildFronts(scene, world.S); APP.front = n; for (const m of mats) nightGlow.push(m); }
  try { const ml = APP.mall = mall?.buildMall(scene, world.S); if (ml) hooks.tick.push(() => ml.update(env.night)); } catch (e) { console.error('mall not built', e); }
  APP.marks = buildRoadMarks(scene, world.S, APP.roadsigns);
  APP.kerb = buildKerbside(scene, world.S); APP.life.people.step.park(APP.kerb.list); APP.life.people.step.traffic(APP.life.traffic);
  APP.bridges = buildBridges(scene, world.S); hooks.tick.push(() => APP.bridges.update(env.night, env.minutes));
  try { (await import('./decbay.js')).buildDecBay(APP); } catch (e) { console.error('Deception Bay not built', e); }
  try { APP.albert = (await import('./albert.js')).buildAlbert(scene, world.S); } catch (e) { console.error('Albert Bridge not built', e); }
  try { APP.busway = await (await import('./busway.js')).buildBusway(scene, world.S); } catch (e) { console.error('busway stations not loaded', e); }
  try { const m = await import('./arts.js'), ar = APP.arts = m.buildArts(scene, world.S); hooks.tick.push((sdt, dt) => ar.update(dt, env.night)); } catch (e) { console.error('arts precinct not loaded', e); }
  try { const m = await import('./southbris.js'), sb = APP.south = m.buildSouth(scene, world.S); hooks.tick.push((sdt, dt) => sb.update(dt, env.night)); } catch (e) { console.error('South Brisbane not loaded', e); }
  try { const m = await import('./riverwalk.js'), rw = APP.riverwalk = await m.buildRiverwalk(scene, camera); hooks.tick.push((sdt, dt) => rw.update(dt, env.night)); } catch (e) { console.error('riverwalk not built', e); }
  try { const m = await import('./tip.js'), tp = APP.tip = m.buildTip(scene, world.S); hooks.tick.push(() => tp.update(env.night)); } catch (e) { console.error('southern tip not built', e); }
  await step('Boats and river', 0.94);
  const boats = APP.boats = buildBoats(scene, world.S, APP.tip); try { (await import('./kpcliffs.js')).buildKpcliffs(APP); } catch (e) { console.error('Kangaroo Point cliffs not built', e); } APP.life.people.place(byHand);
  let harness = null; try { const m = await import('./localmarks.js'); harness = (APP.places = m.buildMarks(scene, world.S)).run; (await import('./bayside.js')).buildBay(scene, world.S); (await import('./northside.js')).buildNorth(scene, world.S); (await import('./peninsula.js')).buildPeninsula(scene, world.S, APP); (await import('./hospital.js')).buildHospital(scene, world.S); const ip = APP.ipswich = (await import('./ipswich.js')).buildIpswich(scene, world.S); if (ip) hooks.tick.push(() => ip.update(camera)); const es = APP.eastside = (await import('./eastside.js')).buildEast(scene, world.S); if (es) hooks.tick.push(() => es.update(camera)); } catch (e) { console.error('places not loaded', e); }
  try { const m = await import('./racecourse.js'); const rc = APP.racecourses = m.buildRacecourses(scene, world.S, harness); hooks.tick.push((sdt, dt) => rc.update(Math.min(sdt, dt * 4), camera, env.minutes / 60)); } catch (e) { console.error('racecourses not loaded', e); }
  if (world.S.airfield) try { const m = await import('./airport.js'), ap = APP.airport = m.buildAirport(scene, world.S.airfield); hooks.tick.push(() => ap.update(env.night, innerHeight * renderer.getPixelRatio()));
    const pm = await import('./planes.js'), pl = APP.planes = pm.buildPlanes(scene, await pm.loadPlanes(window.BTEL_V ? '?v=' + window.BTEL_V : ''), ap); let pc = 0; hooks.tick.push((sdt, dt) => { APP.ride?.now?.move?.(dt, sdt); pl.hold(env.minutes, env.day ?? 3, controls, camera); pl.update(env.minutes, env.day ?? 3, env.night, camera, pc += Math.min(dt, 0.1)); }); } catch (e) { console.error('airport not built', e); }
  const pk = APP.parkland = buildParkland(scene, world.S); buildBeds(scene); hooks.tick.push(() => updateTerminals(scene, camera, env.night)); buildHarbour(world.S); APP.harbour = harbour; buildCBD(world.S); APP.cbd = cbd; hooks.tick.push(() => updateCBD(scene, camera)); buildWest(world.S); APP.west = west; hooks.tick.push(() => { west.saturday = (env.day ?? 3) === 6; updateWest(scene, camera); }); hooks.tick.push((sdt, dt) => updateHarbour(scene, camera, dt, env.night)); hooks.tick.push((sdt, dt) => pk.update(dt, env.night));
  const fx = APP.nightfx = buildNightFx(scene, world.S); hooks.tick.push((sdt, dt) => fx.update(dt, env.night));
  const river = APP.river = buildRiver(scene, renderer, o => o.userData.reflect);
  hooks.tick.push((sdt, dt) => river.update(dt, APP.weather ? APP.weather.state.wind : 0.2, APP.weather ? APP.weather.state.rain : 0, env.night));
  APP.power = buildPower(scene, world.S, APP.roadsigns.poles); hooks.tick.push(() => APP.power.update(camera)); buildStreetLights(scene, world.S, APP.power.list); delete APP.power.list; APP.lamps = buildLampLight(streetLamps.list, world.S.meta.bounds, renderer, PACKS === 'on' ? pick(3000, 800, 300) : 0);
  if (!KEEP) { const S = world.S; S.airfield = null; S._bg = S._sg = S.fronts = S.roadNodes = null; S.tunnelPlan?.near.clear(); packDeck(); S.streets = {}; for (const b of S.buildings) if (b.front) b.front = 1; }      // the plan itself goes; that a wall has a shop front is still needed when a square is built again       // only needed while building
  // the number of cars and people follows the hour and the weekday
  let crowdMin = null, crowdDay = null, crowdT = 0;
  const own = k => APP.traf?.mode === 'own' ? APP.traf[k] : null; APP.trafNow = k => k === 'boats' ? 1 : level(k === 'people' ? 'city' : k === 'bus' ? 'bus' : 'road', env.minutes, env.day ?? 3);
  const crowd = APP.crowd = now => { const d = env.day ?? 3, jump = now === true || crowdMin == null || d !== crowdDay && Math.abs(env.minutes - crowdMin) < 1400 || Math.abs(env.minutes - crowdMin) > 25 && Math.abs(env.minutes - crowdMin) < 1415; if (!jump && ++crowdT % 6) return; crowdMin = env.minutes; crowdDay = d;
    APP.life.traffic.setLevel(own('road') ?? level('road', env.minutes, d), camera.position, jump, own('bus') ?? level('bus', env.minutes, d)); APP.life.people.setLevels(k => own('people') ?? level(k, env.minutes, d)); boats.setLevel?.(own('boats') ?? 1); if (jump) APP.service?.repack?.(); };
  let lifeT = 0, lifeN = 0; hooks.tick.push((sdt) => { lifeT += sdt; const hu = APP.highUp?.level || 0; if (hu > 1 && !APP.ride?.now) return; if (hu) { APP.roadsigns.update(sdt, env.night); xing.update(sdt); APP.life.traffic.update(sdt, camera); boats.update(sdt, lifeT); if (++lifeN % 15 === 0) APP.kerb.update(camera); return; } APP.roadsigns.update(sdt, env.night); xing.update(sdt); APP.life.traffic.walker(APP.views?.walker?.on ? APP.views.walker : null); APP.life.traffic.update(sdt, camera); crowd(); APP.life.people.update(sdt, lifeT, camera); green.update(sdt, lifeT, camera); APP.kerb.update(camera); boats.riders(APP.life.people.folk, camera); boats.update(sdt, lifeT); });
  await step('Cutaway view', 0.96);
  try { const m = await import('./tunnels.js'); APP.tunnels = m.buildTunnels(scene, world.S); } catch (e) { console.error('tunnels not built', e); }
  APP.roadTunnels = buildRoadTunnels(scene, world.S); APP.gores = buildGores(scene, world.S); APP.islands = buildIslands(scene, world.S); APP.barriers = buildBarriers(scene, world.S);
  buildCutaway(scene, world.S);
  pack(scene, THREE.BufferAttribute);
  await gnd.now(); let gn = 0; hooks.tick.push(() => { if (!(APP.highUp?.level > 1) || ++gn % 20 === 0) gnd.update(); });
  await groundPacked();
  APP.squares = { build: k => buildSquare(scene, k), remove: k => removeSquare(scene, k), list: () => squaresOf(scene) };
  const tiles = APP.tiles = tileWorld(scene, green.LOW); tiles.detail = pick(1, 0.55, 0.35); squareFixer(m => { if (m.isInstancedMesh) tiles.add(m); }); squareGone(k => tiles.drop(k)); squareMaker(sc => buildGreen(sc, world.S)); const cull = APP.cull = buildCull(scene, tiles, river.inMirror);
  addButton('Cutaway', () => (APP.views?.cutWas ?? cut.uCut.value) > 0.5, v => { if (APP.views?.cutWas != null) APP.views.cutWas = v ? 1 : 0; else cut.uCut.value = v ? 1 : 0; }, 'x');      // on foot the ground is always closed
  addButton('Tilt-shift', () => env.tilt, v => env.tilt = v, 't');
  { const b = document.createElement('button'); b.textContent = 'Level crossing'; b.title = 'Show the next level crossing'; b.onclick = () => { APP.follow = null; APP.views?.set('orbit'); const X = xing.look(camera, controls); APP.shell?.toast?.(X.name, 3500); b.blur(); }; $('buttons').appendChild(b); }
  if (APP.planes) { const b = document.createElement('button'); b.textContent = 'Next plane'; b.title = 'Follow the next plane that lands or takes off. Press again for another one'; b.onclick = () => { APP.follow = null; APP.views?.set('orbit'); APP.shell?.toast?.(APP.planes.next(env.minutes, env.day ?? 3, controls, camera), 4500); b.blur(); }; $('buttons').appendChild(b); }
  const speed = document.createElement('div'), sb = [1, 2, 5, 10, 60, 600].map(r => { const b = document.createElement('button'); b.textContent = '×' + r; b.title = r === 1 ? 'Clock and trains at normal speed' : `Clock and trains ${r} times faster` + (r > 60 ? ' (trains 60 times)' : ''); b.onclick = () => { APP.shell?.manualClock(); APP.setRate(r); }; b._r = r; speed.appendChild(b); return b; });
  speed.className = 'speed'; speed.prepend(Object.assign(document.createElement('span'), { textContent: 'Speed' })); $('buttons').appendChild(speed);
  APP.setRate = r => { env.rate = r; for (const b of sb) b.classList.toggle('on', b._r === r); }; APP.setRate(env.rate);
  await step('Trains and signals', 0.97);
  try { const t = await import('./timetable.js'); if (await t.loadTimetable()) { APP.timetable = t.tripsFor; APP.timetableDate = d => t.dateText(t.dateOf(d)); } } catch (e) { console.warn('timetable', e); }
  try { const m = await import('./sim.js'); await m.initSim(APP); } catch (e) { console.warn('sim not loaded', e); }
  try { const s = await import('./service.js'); s.buildService(APP); const m = await import('./traininfo.js'); m.buildTrainInfo(APP); } catch (e) { console.error('train info not loaded', e); }
  try { const m = await import('./panel.js'); m.buildPanel(APP); } catch (e) { console.error('panel not loaded', e); }
  try { const m = await import('./views.js'); m.buildViews(APP); const q = await import('./interior.js'); hooks.tick.push(q.buildInteriors(APP).update); } catch (e) { console.error('views not loaded', e); }
  try { const m = await import('./trainbuttons.js'); m.buildTrainButtons(APP); } catch (e) { console.error('train buttons not loaded', e); }
  try { const m = await import('./stations.js'); const st = APP.stations = m.buildStations(APP); hooks.tick.push(st.update); } catch (e) { console.error('stations not loaded', e); }
  try { const m = await import('./escalators.js'); const es = APP.escalators = m.buildEscalators(APP); hooks.tick.push(es.update); } catch (e) { console.error('escalators not loaded', e); }
  try { const m = await import('./central.js'); const A = Object.values(m.SITES).map(q => m.buildCentral(APP, q)); APP.central = { parts: A, blocked: (x, z) => A.some(q => q.blocked(x, z)) || !!APP.stations?.lineTaken?.(x, z) }; for (const q of A) hooks.tick.push(q.update); } catch (e) { console.error('Central not loaded', e); }
  try {                                   // everything on the platforms follows the slope of the track beside them
    const st = APP.stations, meshes = [scene.getObjectByName('platforms')]; for (const q of st?.P || []) if (q.esc && q.pl.bend) { const b = q.pl.bend, E = q.esc; q.pl.flat = (E.O[0] + E.U[0] * 6.5 - b.cx) * b.ax + (E.O[1] + E.U[1] * 6.5 - b.cz) * b.az; }
    st?.root.traverse(o => { if (o.isMesh && !o.isInstancedMesh) meshes.push(o); }); const shift = warpPlatforms(world.S, meshes.filter(Boolean)); st?.shiftClocks?.(shift); APP.life.people.shift(shift); APP.life.people.ground(scene.getObjectByName('platforms')); APP.life.people.clearOut((x, z) => APP.escalators?.blocked?.(x, z) || APP.central?.blocked(x, z) || APP.mall?.blocked(x, z));
  } catch (e) { console.error('platform slopes not applied', e); }
  try { const m = await import('./railbits.js'); m.buildRailbits(APP, APP.ohle); } catch (e) { console.error('trackside detail not loaded', e); }
  try { const m = await import('./graffiti.js'); APP.graffiti = m.buildGraffiti(APP); } catch (e) { console.error('graffiti not painted', e); }
  try { const m = await import('./staff.js'); const st = APP.staff = m.buildStaff(APP); hooks.tick.push(st.update); } catch (e) { console.error('staff not loaded', e); }
  try { const m = await import('./ride.js'), h = await import('./hire.js'), p = await import('./places.js'); m.buildRide(APP); const P = p.buildPlaces(APP); h.buildHire(APP, P.pops.map(q => [q[1], q[2]])); (await import('./ducks.js')).buildDucks(APP); } catch (e) { console.error('Go to a place not loaded', e); }
  try { const m = await import('./goto.js'); m.buildGoto(APP); } catch (e) { console.error('double click not loaded', e); }
  try { const m = await import('./photo.js'); APP.photo = m.buildPhoto(APP, resize); } catch (e) { console.error('photo button not loaded', e); }
  try { const m = await import('./audio.js'); APP.audio = m.buildAudio(APP); } catch (e) { console.error('sound not loaded', e); }
  try { const m = await import('./trainspace.js'); APP.trainSpace = m.clearTrainSpace(scene, APP.sim); } catch (e) { console.error('train space not checked', e); }
  APP.grounds = grounds; APP.squares.later = laterSquare;
  if (SQ.later) { const lz = APP.lazy = lazySquares(scene, camera, controls, world.S, pick(4200, 2600, 1500)); let ln = 0; hooks.tick.push(() => { if (!(APP.highUp?.level > 1) || ++ln % 40 === 0) lz.update(); }); }
  { const r = +new URLSearchParams(location.search).get('squares'); if (r > 0) { const mg = APP.squares.manager = manageSquares(scene, camera, controls, r); hooks.tick.push(() => mg.update()); } }      // trial: see manageSquares
  try { const m = await import('./windows.js'); m.buildWindows(APP); } catch (e) { console.error('windows not loaded', e); }
  if (TOUCH) {      // no keyboard: leave the key letters out of the buttons, and say how to use fingers
    for (const b of document.querySelectorAll('#buttons button, #views button, #walkbar button')) b.textContent = b.textContent.replace(/ \[\w+\]$/, '');
    const c = $('credits').firstChild; if (c) c.textContent = 'One finger turns the view. Tap twice to go to a place. Two fingers move the map and zoom. "Walk inside" lets you walk through a train and get off at a station. "Walk freely" lets you walk the streets. Both show a round stick for walking.';
  }
  endLoad();
  initShell(APP);
  try { const m = await import('./control.js'); m.buildControl(APP, DAYNAMES); APP.windows?.add(document.getElementById('ctl'), { bar: '.ti-head', minW: 260, minH: 130, reopen: true }); if (TOUCH) { const b = document.querySelector('.ct-open'); b.textContent = b.textContent.replace(/ \[\w+\]$/, ''); } } catch (e) { console.error('weather and traffic window not loaded', e); }
  // W A S D or the arrow keys slide the map, Shift goes faster
  const held = new Set(), WAY = { w: [0, 1], s: [0, -1], a: [-1, 0], d: [1, 0], arrowup: [0, 1], arrowdown: [0, -1], arrowleft: [-1, 0], arrowright: [1, 0] }, vel = new THREE.Vector3(), want = new THREE.Vector3(), fwd = new THREE.Vector3();
  addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (!WAY[k] || e.ctrlKey || e.metaKey || e.altKey || document.body.classList.contains('menu-open') || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName || '')) return; held.add(k); e.preventDefault(); });
  addEventListener('keyup', e => held.delete(e.key.toLowerCase())); addEventListener('blur', () => held.clear());
  let fast = false; for (const n of ['keydown', 'keyup']) addEventListener(n, e => fast = e.shiftKey);
  const slide = dt => {
    if (held.size && !document.hasFocus()) held.clear();      // the page lost the keyboard while a key was down: its release never arrives, so let go of it here
    let x = 0, y = 0; if (!document.body.classList.contains('menu-open')) for (const k of held) { x += WAY[k][0]; y += WAY[k][1]; }
    want.set(0, 0, 0);
    if (x || y) { APP.follow = null; if (APP.planes) APP.planes.chase = null; camera.getWorldDirection(fwd); fwd.y = 0; if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1).applyQuaternion(camera.quaternion).setY(0); fwd.normalize(); const sp = THREE.MathUtils.clamp(camera.position.distanceTo(controls.target) * 0.65, 20, 14000) * (fast ? 2.5 : 1) / Math.hypot(x, y); want.set(fwd.x * y - fwd.z * x, 0, fwd.z * y + fwd.x * x).multiplyScalar(sp); }
    vel.lerp(want, 1 - Math.exp(-dt * 9)); if (vel.lengthSq() < 0.01) return;
    const b = world.S.meta.bounds, m = region.box ? { xmin: region.box[0], zmin: region.box[1], xmax: region.box[2], zmax: region.box[3] } : b, nx = THREE.MathUtils.clamp(controls.target.x + vel.x * dt, m.xmin, m.xmax) - controls.target.x, nz = THREE.MathUtils.clamp(controls.target.z + vel.z * dt, m.zmin, m.zmax) - controls.target.z;
    controls.target.x += nx; controls.target.z += nz; camera.position.x += nx; camera.position.z += nz;
  };
  try { buildSeaside(scene, world.S, APP); hooks.tick.push((sdt, dt) => updateSeaside(APP, camera, dt)); } catch (e) { console.error('beaches not built', e); }
  hooks.tick.push(sdt => APP.kpcliffs?.tick(sdt)); loadMowers(scene).catch(e => console.warn('nobody mows the lawns', e)); hooks.tick.push((sdt, dt) => updateMowers(APP, camera, sdt, dt));
  try { await loadRegion('?v=' + (window.BTEL_V || '')); APP.region = buildRegion(scene, world.S, APP); await (await import('./regionroads.js')).buildRegionRoads(APP, '?v=' + (window.BTEL_V || '')); } catch (e) { console.error('region map not loaded', e); }
  try { const I = (await import('./moreton.js')).buildMoreton(APP); const Q = (await import('./port.js')).buildPort(APP); const K = (await import('./coottha.js')).buildCoottha(APP); (await import('./westfwy.js')).buildWestfwy(APP); (await import('./fwysigns.js')).buildFwysigns(APP); const BD = (await import('./bardon.js')).buildBardon(APP), ND = (await import('./nudgee.js')).buildNudgee(APP), RB = (await import('./riverbends.js')).buildRiverBends(APP); const DG = (await import('./daguilar.js')).buildDaguilar(APP); try { (await import('./redair.js')).buildRedAir(APP); } catch (e) { console.error('Redcliffe airfield not set up', e); } (await import('./cutwall.js')).buildCutwall(scene).catch(e => console.error('cutting wall not built', e)); const GP = (await import('./glasspeaks.js')).buildGlasspeaks(APP); region.over = (x, z) => I.at(x, z) ?? Q.at(x, z) ?? K.at(x, z) ?? BD.at(x, z) ?? ND.at(x, z) ?? RB.at(x, z) ?? DG.at(x, z) ?? GP.at(x, z); if (APP.ride) (await import('./moretonride.js')).buildIsleRides(APP); } catch (e) { console.error('Moreton Island not set up', e); }
  try { await (await import('./wildwood.js')).buildWildwood(APP); } catch (e) { console.error('forests of the islands not set up', e); }
  try { (await import('./themeparks.js')).buildThemeParks(APP); } catch (e) { console.error('parks of the Gold Coast not set up', e); }
  try { (await import('./fuel.js')).buildFuel(APP); } catch (e) { console.error('petrol stations not built', e); }
  try { (await import('./schools.js')).buildSchools(APP); } catch (e) { console.error('schools not built', e); }
  try { (await import('./redbeach.js')).buildRedBeach(APP); } catch (e) { console.error('Red Beach not built', e); }
  try { (await import('./coastcity.js')).buildCoastCity(APP); } catch (e) { console.error('Gold Coast buildings not set up', e); }
  try { (await import('./fittings.js')).buildFittings(APP); } catch (e) { console.error('street fittings not set up', e); }
  try { (await import('./goldcoastlife.js')).buildGoldCoastLife(APP); } catch (e) { console.error('Gold Coast life not set up', e); }
  try { (await import('./tramway.js')).buildTramway(APP); } catch (e) { console.error('tramway museum not set up', e); }
  try { (await import('./churches.js')).buildChurches(APP); } catch (e) { console.error('churches not set up', e); }
  if (PACKS === 'on') try { const pk = APP.packs = await loadPacks(scene, camera, controls, tiles, pick(4200, 2600, 1500), window.BTEL_V ? '?v=' + window.BTEL_V : ''); if (pk) { const life = APP.packLife = await buildPackLife(APP, pk, window.BTEL_V ? '?v=' + window.BTEL_V : ''); let pn = 0; hooks.tick.push(() => { if (!(APP.highUp?.level > 1) || ++pn % 20 === 0) { pk.update(); life?.update(); } }); } } catch (e) { console.error('packs not loaded', e); }
  try { (await import('./highup.js')).buildHighUp(APP); } catch (e) { console.error('high view not set up', e); }
  try { APP.cabkeys = (await import('./cabkeys.js')).buildCabKeys(APP); } catch (e) { console.error('cab buttons not loaded', e); }
  try { (await import('./drive.js')).buildDrive(APP); } catch (e) { console.error('driving not loaded', e); }
  try { const m = await import('./dock.js'); m.buildDock(APP); APP.ride.onview.push(() => APP.views.sync()); } catch (e) { console.error('main panel not built', e); }
  hooks.tick.push(() => APP.life.people.folk.end());      // after everybody has been placed
  let last = performance.now();
  const frame = now => {
    if (APP.hold) { last = now; return; }      // the loading screen is up and needs all the time (busy.js)
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now;
    { const nm = env.minutes + dt * env.rate / 60; if (nm >= 1440 && env.day != null) env.day = (env.day + 1) % 7; env.minutes = nm % 1440; }      // past midnight: the next weekday
    for (const f of hooks.tick) { try { f(dt * Math.min(env.rate, 60), dt); } catch (e) { if (!f.failed) { f.failed = 1; console.error('one part of the game failed this frame; the picture goes on', e); } } }      // one failing part must never stop the picture
    const lock = APP.camLock; if (!lock) { slide(dt); controls.update(); }
    const ty = landAt(controls.target.x, controls.target.z) + 1.5; if (!APP.follow && !APP.planes?.chase && !APP.ride?.now) {      // the aim point slides along the line of sight to the ground, so the picture itself never sinks or bounces
      const t = controls.target, c = camera.position, run = Math.hypot(t.x - c.x, t.z - c.z), drop = c.y - t.y;
      if (drop > run * 0.1 && c.y - ty > 2) { const k = 1 + (THREE.MathUtils.clamp((c.y - ty) / drop, 0.5, 2) - 1) * 0.1, L = Math.hypot(run, drop) * k; if (L > controls.minDistance && L < controls.maxDistance) t.sub(c).multiplyScalar(k).add(c); }
      else if (-drop > run * 2.75) t.y += (c.y + run * 2.75 - t.y) * 0.06;      // almost straight up: ease back a little, to about 70 degrees
    }
    const gy = landAt(camera.position.x, camera.position.z) + 3; if (!lock && camera.position.y < gy) camera.position.y = gy;
    const nearWant = THREE.MathUtils.clamp(Math.min(camera.position.y - gy + 3, camera.position.distanceTo(controls.target) * 0.25) * 0.2, 0.4, 400);
    if (!lock && Math.abs(nearWant - camera.near) > camera.near * 0.15) { camera.near = nearWant; camera.updateProjectionMatrix(); }
    updateSun(); if (APP.tunnelDark > 0.01) { const k = 1 - 0.62 * APP.tunnelDark * (1 - 0.7 * env.night); sun.intensity *= 1 - APP.tunnelDark; hemi.intensity *= k; scene.environmentIntensity *= k; } scene.fog.density *= Math.min(1, 6500 / Math.max(6500, camera.position.y + camera.position.distanceTo(controls.target) * 0.6)); region.update?.(env.night); updateShadow(); tiles.update(camera); hudClock();
    const dist = camera.position.distanceTo(controls.target);
    tilt.uniforms.strength.value += ((env.tilt && !lock ? pick(15, 10, 8) * innerHeight * renderer.getPixelRatio() / 1080 : 0) - tilt.uniforms.strength.value) * 0.15;
    tilt.uniforms.sat.value = env.tilt && !lock ? 1.22 : 1.06;
    tilt.uniforms.band.value = THREE.MathUtils.clamp(0.07 + dist / 9000, 0.07, 0.3);
    bloom.strength = 0.22 + 0.34 * env.night; bloom.radius = 0.45 + 0.3 * env.night; bloom.threshold = 1.05 - 0.1 * env.night;
    platformLamps.mat.color.setRGB(5 * env.night, 4.4 * env.night, 3.2 * env.night);
    lifeMats.head.color.setRGB(6 * env.night + 0.9, 5.6 * env.night + 0.9, 4.6 * env.night + 0.85); lifeMats.tail.color.setRGB(4 * env.night + 0.5, 0.02, 0.02); fleetNight(env.night); riverNight(env.night); ferryMats.glass.emissiveIntensity = 0.7 * env.night; ferryMats.label?.color.setScalar(0.85 - 0.6 * env.night); if (lifeMats.bus) lifeMats.bus.emissiveIntensity = 0.85 * env.night;
    for (const m of signMats) m.emissiveIntensity = 0.55 * env.night;
    for (const g of nightGlow) g[0].emissiveIntensity = g[1] * env.night;
    streetLamps.mat.color.setScalar(6 * env.night); lampLight.lampOn.value = env.night > 0.15 ? 5 * env.night : 0;
    if (shadeT-- <= 0) { renderer.shadowMap.needsUpdate = true; shadeT = pick(1, 2); trim(); } pace(dt);      // shadows are redrawn every second frame (every third on a tablet)
    cullTrains(); cull.begin(camera, renderer.shadowMap.needsUpdate ? sun : null); try { scene.matrixWorldAutoUpdate = false; if (cull.busy) cull.move(); else scene.updateMatrixWorld();      // once a frame, not again for the shadows and the reflection
    nearSkins(camera); APP.railbits?.update(); APP.moreton?.before(composer, basePass, dt); river.before(camera); composer.render(); river.after(); } finally { cull.end(); }
  };
  // tablets: if the picture is not smooth, draw it a little smaller (never below 0.6 of the chosen quality)
  const trim = () => { for (const T of APP.sim?.trains || []) for (const c of T.model.cars) { const far = c.obj.position.distanceToSquared(camera.position) > TRIM * TRIM; if (far !== !!c.far) { c.far = far; const k = c.obj.children[0].children; k[3].visible = k[4].visible = !far; } const e = c.obj.position.distanceTo(camera.position); for (const [q, m] of c.small || []) q.layers.mask = e < m ? 2 : 0; } };      // wheels and small parts under far trains
  // cars outside the picture (with room for their shadows) are not drawn and their parts are not moved
  const cF = new THREE.Frustum(), cM = new THREE.Matrix4(), cullTrains = () => { camera.updateMatrixWorld(); cF.setFromProjectionMatrix(cM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const L = cF.planes[0], R = cF.planes[1]; for (const T of APP.sim?.trains || []) for (const c of T.model.cars) { const o = c.obj, p = o.position, b = o.children[0]; if (!c.culler) { c.culler = true; c.small = []; b.traverse(q => { if (q.isMesh) { const g = q.geometry, n = (g.index ? g.index.count : g.attributes.position?.count || 0) / 3; if (n < 420) { q.layers.set(1); c.small.push([q, /Plane|Circle|Cylinder/.test(g.type) ? 600 : 1500]); } } }); camera.layers.enable(1); const f = b.updateMatrixWorld; b.updateMatrixWorld = function (k) { if (this.visible) f.call(this, k); }; } b.visible = p.distanceToSquared(camera.position) < 40000 || o.visible && L.distanceToPoint(p) > -45 && R.distanceToPoint(p) > -45; } };
  const TRIM = pick(650, 360); let paceTold = false, shadeT = 0, pT = 0, pN = 0; const pace = dt => { if (document.hidden || dt > 0.099) { pT = pN = 0; return; } pT += dt; if (++pN && pT > 4) { const slow = pN / pT < (TOUCH ? 26 : 40); const fps = pN / pT; if (APP.scaleTry) { const q = APP.scaleTry; APP.scaleTry = null; if (fps < q * 1.1) { APP.autoScale = 1; APP.noScale = performance.now() + 180000; APP.shell?.applyQuality?.(); } }      // a smaller picture did not help: the graphics card is not the brake, so give the sharp picture back
    if (slow && !(APP.noScale > performance.now()) && (APP.autoScale ?? 1) > 0.62) { APP.scaleTry = fps; APP.autoScale = (APP.autoScale ?? 1) * 0.85; tiles.detail = Math.max(pick(0.6, 0.3, 0.2), tiles.detail * 0.85); APP.shell?.applyQuality?.(); } else if (slow && !TOUCH && PC !== 'low' && !paceTold) { paceTold = true; APP.shell?.toast?.('The picture is not smooth on this computer. In Settings, under Detail, choose ' + (PC === 'high' ? 'Middle' : 'Low') + '.', 12000); } pT = pN = 0; } };
  APP.farGround = gnd; watchJumps(APP); { const wk = buildWakes(APP); hooks.tick.push((s, dt) => wk.tick(Math.min(0.1, dt))); } renderer.setAnimationLoop(frame); running();
  APP.frame = (n = 3) => { for (let i = 0; i < n; i++) frame(performance.now()); renderer.getContext().finish(); return n; };   // for testing in a hidden tab
}
boot();
