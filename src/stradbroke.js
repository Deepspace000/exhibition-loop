// North and South Stradbroke Island: Astra's model (stradbroke/, copied by tools/make_stradbroke.py). It is fetched square by square when the camera comes near, and given back when it leaves.
// Round the camera the plain ground of the region is pressed down to the sea, so that the model's own ground takes its place; the shallow water along the shore is coloured on it (region.js).
import * as THREE from 'three';
import { uni } from './region.js';
import { LITE, pick } from './device.js';
import { buildPlants } from './straddieplants.js';

const BOX = [[36173, -7279, 51351, 31638], [37489, 31159, 41818, 53025]];
export const straddieGap = (x, z) => Math.min(...BOX.map(b => Math.hypot(Math.max(0, b[0] - x, x - b[2]), Math.max(0, b[1] - z, z - b[3]))));
export const STRADDIE = [['Point Lookout', 50950, -2350, 520, 20], ['Point Lookout Lighthouse', 50734, -2525, 110, 40], ['North Gorge Walk, Point Lookout', 51138, -2256, 300, 250], ['Cylinder Beach', 49869, -3169, 320, 160], ['Amity Point', 40548, -5907, 520, 60], ['Dunwich', 36984, 5351, 480, 60], ['One Mile, Dunwich', 37158, 4206, 340, 60], ['Brown Lake', 40065, 3884, 700, 20], ['Blue Lake', 44368, 8519, 600, 20], ['Main Beach, North Stradbroke Island', 48410, 3221, 520, 300], ['Jumpinpin', 40474, 31377, 900, 20], ['Tipplers', 39509, 38808, 320, 60], ['Couran Cove', 38236, 40823, 560, 60], ['Currigee', 39045, 48646, 420, 60], ['Gold Coast Seaway', 39425, 52757, 800, 340]];
const IN = 4000, OUT = 5000, HIGH = 7000, U0 = 40, V0 = -12, NU = 32, NV = 80;

export function buildStraddie(APP) {
  const K = APP.stradbroke = { state: 'off', on: false, get busy() { return coast?.busy || 0; } }, { camera, hooks, scene, env } = APP, done = new Set(), full = new Set(), sky = { value: new THREE.Color() }; let coast = null, plants = null, mod = null, t = 0, shore = 0;
  const had = new Uint8Array(NU * NV), tex = uni.uStrT.value = new THREE.DataTexture(had, NU, NV, THREE.RedFormat); tex.needsUpdate = true;      // which squares of the model are there
  const dress = () => {      // after every square that comes or goes
    had.fill(0); full.clear(); for (const o of coast.root.children) { if (o.children.length > 1) full.add(o.name.split(' ')[1]); const [u, v] = o.name.split(' ')[1].split('_').map(Number); had[(v - V0) * NU + u - U0] = 255; } tex.needsUpdate = true;
    coast.root.traverse(o => { if (!o.isMesh) return; if (LITE > 1) o.castShadow = false; const m = o.material; if (!done.has(m)) { done.add(m); m.addEventListener('dispose', () => done.delete(m)); const leaf = m.name === 'Branch canopy', was = m.onBeforeCompile; m.color.multiplyScalar(leaf ? 1.35 : 0.8); m.onBeforeCompile = s => { was(s); s.uniforms.uSky = sky; s.fragmentShader = 'uniform vec3 uSky;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * uSky;'); }; m.customProgramCacheKey = () => 'stradbroke' + leaf; m.needsUpdate = true; } });      // to suit the light here: this kind of material gets no light from the sky by itself, so its shaded sides were black
  };
  const at = (x, z) => coast?.hAt(x, z);
  K.bed = (x, z) => { const h = at(x, z); return h === undefined ? null : h; };      // the same with the sea bed
  K.at = (x, z) => { const h = at(x, z); return h === undefined || h < 0.3 ? null : h; };      // dry ground to stand on
  K.over = (x, z) => { const h = at(x, z); return h === undefined ? null : Math.max(0.12, h); };
  const enter = async () => {
    K.state = 'loading'; try { mod ||= await import('../stradbroke/stradbroke.js'); const v = '?v=' + (window.BTEL_V || ''); if (K.state !== 'loading') return;
      coast = mod.createStradbroke({ scene, range: pick(14000, 6000, 3250), detail: pick(2200, 1300, 900), onChange: dress, onError: e => console.error('Stradbroke', e), read: async p => { const r = await fetch(new URL('stradbroke/data/' + p + v, document.baseURI)); if (!r.ok) throw new Error(p + ' ' + r.status); return r.arrayBuffer(); } });
      const c = camera.position; coast.update(c.x, c.y, c.z, true); K.on = true; K.state = 'ready'; const own = coast; buildPlants(APP, at).then(p => { if (coast === own) K.plants = plants = p; else p.dispose(); }, e => console.error('Stradbroke plants', e)); } catch (e) { K.state = 'failed'; console.error('Stradbroke not loaded', e); } };
  const leave = () => { plants?.dispose(); K.plants = plants = null; coast?.dispose(); coast = null; K.on = false; K.state = 'off'; had.fill(0); tex.needsUpdate = true; };
  const fine = k => full.has(k);
  hooks.tick.push((sdt, dt) => {
    if (plants) { try { plants.tick(sdt); } catch (e) { console.error('Brown Lake', e); plants.dispose(); plants = null; } }
    if ((t -= dt) > 0) return; t = 0.22; const c = camera.position, d = straddieGap(c.x, c.z);
    if (!shore && d < 25000) { shore = 1; new THREE.TextureLoader().loadAsync('stradbroke/shore.png?v=' + (window.BTEL_V || '')).then(m => { m.flipY = false; m.generateMipmaps = false; m.minFilter = THREE.LinearFilter; m.colorSpace = THREE.NoColorSpace; uni.uStrS.value = m; uni.uStrOn.value = 1; }, () => console.warn('no picture of the Stradbroke shore')); }
    if (K.state === 'off' && d < IN && c.y < HIGH) enter(); else if (K.state === 'ready' && (d > OUT || c.y > HIGH + 800)) leave();
    if (coast && K.on) { coast.update(c.x, c.y, c.z); coast.night(env.night); plants?.update(fine); const s = APP.weather?.now?.().s || {}, k = (1 - 0.95 * env.night) * (1 - 0.35 * Math.max(s.cloud || 0, s.rain || 0)); sky.value.setRGB(0.36 * k, 0.42 * k, 0.48 * k); }
  });
  return K;
}
