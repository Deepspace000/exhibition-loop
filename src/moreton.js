// Moreton Island, complete, from Mirko's own Moreton Island Simulator (moreton/, copied by tools/make_moreton.py): ground and sea bed, forests, townships, wrecks, people, 4WDs, boats, planes and animals.
// It keeps its own scene. That scene is drawn first in every picture, with the same camera moved to the island's own zero point, and the rest of the world is then drawn into the same picture, so each hides the other properly.
import * as THREE from 'three';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { uni, region } from './region.js';

export const OX = 35968, OZ = -30176, HX = 10879, HZ = 22437;      // the island's zero point on our map, and half its width and length
const NEAR = 14000;      // loaded when the camera comes this near to its edge
export const islandGap = (x, z) => Math.hypot(Math.max(0, Math.abs(x - OX) - HX), Math.max(0, Math.abs(z - OZ) - HZ));
const pause = () => new Promise(r => setTimeout(r, 20));
function isle(APP, C) {
  const I = { name: C.dir, title: C.title, cx: C.OX, cz: C.OZ, state: 'off', on: false, progress: 0, under: false, ride: { active: false } }, { camera, controls, renderer, env } = APP, scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(), pass = new RenderPass(scene, cam), t = new THREE.Vector3(), v = new THREE.Vector3(); let M = null, acc = 0, cond = 0;
  I.scene = scene; I.pass = pass; pass.clear = true; pass.enabled = false;
  const toast = s => APP.shell?.toast?.(s);
  async function load() {
    I.state = 'loading'; const say = (n, s) => { I.progress = n; toast('Loading ' + C.title + ': ' + s); };
    try {
      say(0.05, 'map'); const at = f => import('../' + C.dir + '/src/' + f + '.js'), [common, terrain, water, sky, weather, features, boats, life, folk, plane, traveller, seabed, detail, drive, avatar] = await Promise.all(['common', 'terrain', 'water', 'sky', 'weather', 'features', 'boats', 'life', 'folk', 'plane', 'traveller', 'seabed', 'detail', 'drive', 'avatar'].map(at));
      const F = JSON.parse(await (await common.getBlob('assets/features.json')).text()); await terrain.loadTerrainData(F); say(0.4, 'ground'); await pause(); terrain.buildTerrain(scene); const sea = water.buildWater(scene); await pause();
      say(0.5, 'buildings and tracks'); await pause(); const feat = features.buildFeatures(scene, F, () => { }); await pause(); say(0.6, 'boats'); await pause(); const bo = boats.buildBoats(scene, F); await pause(); say(0.7, 'animals and 4WDs'); await pause(); const li = life.buildLife(scene, F); await pause();
      say(0.8, 'people'); await pause(); const fo = folk.buildFolk(scene, F), air = plane.buildPlanes(scene, F), trek = traveller.buildTraveller(scene, F); await pause(); const aboard = avatar.buildAboard(scene, { cars: life.rideable, boats: () => bo.boats, planes: () => air.planes, ride: I.ride }); for (const r of aboard.riders) if (r.kind === 'plane') r.seat.size = 0.001;      // (the pilots would stick out of the roof)
      say(0.9, 'sea bed'); await pause(); const bed = seabed.buildSeabed(scene, F, { wrecks: feat.wrecks, plates: feat.bulwerPlates, reefs: fo.reefs }), det = detail.buildDetail(F);
      { // everyone aboard a boat stands on its deck: the highest floor below their eyes
        const rc = new THREE.Raycaster(), floor = new Map(); for (const r of aboard.riders) { if (r.kind !== 'boat' || r.veh.jet) continue; const g = r.veh.m.geometry, at = r.seat.at; if (!floor.has(g)) { const q = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); let best = null; for (const [dx, dz] of [[0, 0], [0.25, 0], [-0.25, 0], [0, 0.3], [0, -0.3]]) { rc.set(new THREE.Vector3(at[0] + dx, at[1] + 0.5, at[2] + dz), new THREE.Vector3(0, -1, 0)); const h = rc.intersectObject(q).find(h => Math.abs(h.face.normal.y) > 0.6); if (h && (best === null || h.point.y > best)) best = h.point.y; } floor.set(g, best); } const y = floor.get(g); if (y !== null) at[1] = y; }
        I.decks = [...floor.values()]; }
      M = { ...common, ...terrain, sky, weather, wx: weather.wx, sea, feat, bo, li, fo, air, trek, aboard, bed, det, drive, F, cars: life.rideable, flyers: life.flyers }; Object.assign(I, { M, F }); I.state = 'ready'; names(); step(0.1); pass.render && await compile(); I.on = true; toast(C.title + ' is ready');
    } catch (e) { I.state = 'failed'; console.error(C.title + ' not loaded', e); toast(C.title + ' could not be loaded'); }
  }
  const compile = async () => { look(); const was = renderer.getRenderTarget(); let p; try { renderer.setRenderTarget(APP.composer.renderTarget2); p = renderer.compileAsync(scene, cam); } finally { renderer.setRenderTarget(was); } try { await p; } catch (e) { void e; } };
  function names() {
    const F = M.F, A = []; const NAME = { 'Ship Wrecks': 'Bulwer Wrecks', 'Dolphin Feeding Viewing': 'Dolphin feeding' }; for (const p of F.views) A.push([NAME[p.n] || p.n, ...p.p]); for (const p of F.lights) A.push([p.n, ...p.p]); for (const p of F.peaks) A.push([p.n, ...p.p]); const s = new Set(); for (const p of F.lakes) if (p.n && !s.has(p.n)) { s.add(p.n); A.push([p.n, ...p.c]); }
    region.addNames?.(A.filter(q => q[0] && q[0] !== 'None').map(([n, x, z]) => [n, x + C.OX, z + C.OZ]));      // (some lights have no name)
  }
  // the height of the island's ground or sea at a place on our map, or null outside it
  I.at = (x, z) => { if (!I.on) return null; const a = x - C.OX, b = z - C.OZ; if (C.cut) { const y = M.meshY(a, b); return y > 0.3 ? y : null; }      // (its sea is the region map's beyond the shore)
    if (Math.abs(a) > C.HX - 1700 || Math.abs(b) > C.HZ - 1700) return null; return Math.max(M.meshY(a, b), M.U.uSeaM.value * M.VEX); };
  const look = () => { camera.updateMatrixWorld(); cam.position.copy(camera.position); cam.position.x -= C.OX; cam.position.z -= C.OZ; cam.quaternion.copy(camera.quaternion); cam.up.copy(camera.up); cam.scale.set(1, 1, 1); cam.fov = camera.fov; cam.aspect = camera.aspect; cam.near = camera.near; cam.far = camera.far; cam.projectionMatrix.copy(camera.projectionMatrix); cam.projectionMatrixInverse.copy(camera.projectionMatrixInverse); cam.updateMatrixWorld(); };
  function weatherNow(dt) {
    const s = APP.weather?.state || { cloud: 0.25, rain: 0, storm: 0, fog: 0, wind: 0.2 }; if (cond-- <= 0) { cond = 60; const W = M.weather, set = (k, x) => { if (Math.abs((W.custom[k] ?? 0) - x) > 0.5 || W.mode !== 'custom') W.setCustom(k, x); }; set('cloud', Math.round(s.cloud * 100)); set('sun', Math.round(95 - s.cloud * 70)); set('rain', Math.round(s.rain * 100)); set('wind', Math.round(6 + s.wind * 45)); set('fog', Math.round(4 + s.fog * 90)); set('storm', s.storm > 0.5 ? 1 : 0); if (Math.abs(W.custom.swell - (0.6 + s.wind * 2.2)) > 0.1) W.setCustom('swell', 0.6 + s.wind * 2.2); }
    M.weather.stepWeather(dt);
  }
  const day0 = Date.UTC(new Date().getFullYear(), 11, 14) - 10 * 3600e3;
  function step(dt) {
    const U = M.U, date = day0 + (env.day ?? 1) * 864e5 + env.minutes * 60000; acc += dt; U.uTime.value = acc; M.weather.setTideDate(date); M.weather.freeTide?.(); weatherNow(dt); M.sky.updateSky(date, M.wx);
    // what is being looked at: the point the camera turns round, or, in a ride, the ground ahead
    if (APP.ride?.now || APP.camLock) { const h = Math.max(6, camera.position.y); camera.getWorldDirection(v); const d = Math.min(600, v.y < -0.05 ? h / -v.y : 600); t.copy(camera.position).addScaledVector(v, h < 60 ? Math.min(d, 12) : d); } else t.copy(controls.target); t.x -= C.OX; t.z -= C.OZ; t.x = Math.max(-C.HX, Math.min(C.HX, t.x)); t.z = Math.max(-C.HZ, Math.min(C.HZ, t.z)); t.y = Math.max(M.meshY(t.x, t.z), 0);
    look(); const far = cam.position.distanceTo(t), m = env.minutes; I.target = t; I.dist = far; M.sea.position.set(t.x, 0, t.z); M.followTerrain(t.x, t.z);
    M.feat.update(dt, acc, cam, false, t); M.bo.update(dt, acc, cam, m); M.det.update(t, far, acc, dt); M.li.update(dt, acc, t, far, renderer); M.bed.update(far, t); M.air.update(dt, acc); M.trek.update(dt, acc); M.aboard.update(dt, acc, t);
    const e = M.sky.sky.sunEl, k0 = Math.max(0, Math.min(1, (e + 10) / 16)), k = k0 * k0 * (3 - 2 * k0); M.EX.uExpo.value = 1.7 + (0.5 - 1.7) * k; M.EX.uTone.value = renderer.toneMappingExposure; const fog = APP.scene.fog; M.EX.uHazeC.value.copy(fog.color); M.EX.uHazeD.value = I.under ? 0 : fog.density; U.uUnder.value = I.under ? 1 : 0; if (!I.under) U.uFogDens.value = 0;
  }
  const UNDER = new THREE.Color(0.02, 0.16, 0.2), under = new THREE.Color(), fail = e => { I.on = I.show = I.under = false; I.state = 'failed'; pass.enabled = false; if (APP.isleShown === I) uni.uMorOn.value = 0; console.error(C.title + ' stopped', e); };
  I.go = () => { if (I.state === 'off' || I.state === 'failed') load(); };
  // called for every picture, just before it is drawn
  I.gap = () => Math.hypot(Math.max(0, Math.abs(camera.position.x - C.OX) - C.HX), Math.max(0, Math.abs(camera.position.z - C.OZ) - C.HZ));
  I.want = () => I.gap() < NEAR && camera.position.y < 60000;
  // called for every picture, just before it is drawn; front: this island is the one drawn in full now
  I.draw = (composer, main, dt, front) => {
    if (I.want() && I.state === 'off') load(); if (composer.passes[0] !== pass && !composer.passes.includes(pass)) composer.insertPass(pass, 0);
    const show = I.on && front; I.show = show; pass.enabled = show; if (!show) return false;
    uni.uMor.value.set(C.OX, C.OZ, C.HX, C.HZ); uni.uMorK.value = C.cut ? 1 : 0; if (C.cut) uni.uMorM.value = M.U.uMask.value; uni.uMorOn.value = 1; main.clear = false; main.enabled = !I.under;
    if (composer.passes[0] !== pass) { composer.passes.splice(composer.passes.indexOf(pass), 1); composer.passes.unshift(pass); }
    try { look(); pass.clearColor = APP.scene.fog?.color || null; pass.clearAlpha = 1; scene.background = I.under ? M.U.uFogCol && under.copy(UNDER).multiplyScalar(0.25 + 0.75 * (1 - env.night)) : null; M.cullUnseen(cam); } catch (e) { fail(e); main.clear = main.enabled = true; return false; }
    return true;
  };
  APP.hooks.tick.unshift((_, dt) => { if (!I.show) return; try { step(Math.min(dt, 0.1)); } catch (e) { fail(e); } });
  return I;
}

// the sand islands made from Mirko's Moreton Island Simulator (tools/make_moreton.py [island]): only the nearest is drawn in full, the others are the region map's picture of them
export const ISLES = [
  { dir: 'moreton', title: 'Moreton Island', OX, OZ, HX, HZ },
  { dir: 'straddie', title: 'Stradbroke Island', OX: 43565, OZ: 24232, HX: 9748, HZ: 33576, cut: true },      // tools/sandisle_setup.py straddie
  { dir: 'bribie', title: 'Bribie Island', OX: 11007, OZ: -58751, HX: 7633, HZ: 19900, cut: true },      // north of its suburbs, which are the game's own
];
export function buildMoreton(APP) {
  const L = ISLES.map(C => isle(APP, C)), I = APP.moreton = L[0]; APP.isles = L; L.forEach((q, i) => { if (i) APP[ISLES[i].dir] = q; });
  // where the land of the other sand islands is (their assets/land.png): the game's own trees keep off it
  const lands = []; APP.sandLand = (x, z) => lands.some(q => { const i = Math.floor((x - q.x0) / q.c), j = Math.floor((z - q.z0) / q.c); return i >= 0 && j >= 0 && i < q.w && j < q.h && q.d[(j * q.w + i) * 4] > 127; });
  APP.sandReady = Promise.all(ISLES.filter(C => C.cut).map(async C => { try { const b = await createImageBitmap(await (await fetch(C.dir + '/assets/land.png?v=' + (window.BTEL_V || ''))).blob()), w = b.width, h = b.height, c = new OffscreenCanvas(w, h), g = c.getContext('2d'); g.drawImage(b, 0, 0); lands.push({ x0: C.OX - C.HX, z0: C.OZ - C.HZ, c: 2 * C.HX / w, w, h, d: g.getImageData(0, 0, w, h).data }); } catch (e) { console.warn('no land map of', C.title, e); } }));
  const mo = I.at; I.at = (x, z) => { for (const q of L) { const h = q === I ? mo(x, z) : q.at(x, z); if (h !== null && h !== undefined) return h; } return null; };
  I.before = (composer, main, dt) => {
    let front = null; for (const q of L) if (q.want() && q.on && (!front || q.gap() < front.gap())) front = q;      // inside both boxes (South Passage): the one whose middle is nearer
    if (front) { const d = q => Math.hypot(APP.camera.position.x - q.cx, APP.camera.position.z - q.cz); for (const q of L) if (q.want() && q.on && q.gap() === 0 && front.gap() === 0 && d(q) < d(front)) front = q; }
    APP.isleShown = null; let shown = false; for (const q of L) if (q.draw(composer, main, dt, q === front)) { shown = true; APP.isleShown = q; }
    if (!shown) { uni.uMorOn.value = 0; main.clear = true; main.enabled = true; }
  };
  return I;
}

// how far a place is from the other sand islands (0 on them), and their places in Go To (name, x, z, distance, direction)
export const sandGap = (x, z) => Math.min(...ISLES.filter(C => C.cut).map(C => Math.hypot(Math.max(0, Math.abs(x - C.OX) - C.HX), Math.max(0, Math.abs(z - C.OZ) - C.HZ))));
export const STRADDIE = [['Point Lookout', 50950, -2350, 520, 20], ['Point Lookout Lighthouse', 50734, -2525, 110, 40], ['North Gorge Walk, Point Lookout', 51138, -2256, 300, 250], ['Cylinder Beach', 49869, -3169, 320, 160], ['Amity Point', 40548, -5907, 520, 60], ['Dunwich', 36984, 5351, 480, 60], ['One Mile, Dunwich', 37158, 4206, 340, 60], ['Brown Lake', 40065, 3884, 700, 20], ['Blue Lake', 44368, 8519, 600, 20], ['Main Beach, North Stradbroke Island', 48410, 3221, 520, 300], ['Jumpinpin', 40474, 31377, 900, 20], ['Tipplers', 39509, 38808, 320, 60], ['Couran Cove', 38236, 40823, 560, 60], ['Currigee', 39045, 48646, 420, 60], ['Gold Coast Seaway', 39425, 52757, 800, 340]];
