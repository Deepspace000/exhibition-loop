// The buildings of the whole Gold Coast outside the suburbs along the railway: Astra's model (goldcoast/), 196,000 houses and 907 towers with 58 well-known ones, Q1 among them.
// Loaded when the camera comes near, in squares of 800 m. The streets, the water and the ground below are the game's own map (region.js, regionroads.js).
import { inMap } from './world.js';
import { landAt } from './region.js';
import { pick } from './device.js';

const BOX = [14400, 26400, 52000, 90400], NEAR = 9000, AWAY = 13000;
export function buildCoastCity(APP) {
  const { scene, camera, env, hooks } = APP, v = window.BTEL_V ? '?v=' + window.BTEL_V : ''; const K = APP.coastCity = { state: 'off', city: null }; let t = 0, lit = -1, dusk = -1;
  const gap = p => Math.hypot(Math.max(0, BOX[0] - p.x, p.x - BOX[2]), Math.max(0, BOX[1] - p.z, p.z - BOX[3]));
  const open = async () => {
    K.state = 'loading'; try {
      const { attachGoldCoast } = await import('../goldcoast/GoldCoast.js' + v);
      K.city = await attachGoldCoast({ scene, hAt: landAt, base: new URL('goldcoast/data/', document.baseURI), v, skip: (x, z) => inMap(x, z), excludeSouthStradbroke: true, range: pick(4400, 3000, 1800), onError: e => console.error('Gold Coast buildings', e) });
      lit = dusk = -1; K.state = 'on';
    } catch (e) { K.state = 'failed'; console.error('Gold Coast buildings not loaded', e); }
  };
  hooks.tick.push((sdt, dt) => {
    if ((t -= dt) > 0) return; t = 0.25; const p = camera.position, d = gap(p) + Math.max(0, p.y - 6000);
    if (K.state === 'off' && d < NEAR) open(); else if (K.state === 'on' && d > AWAY) { K.city.dispose(); K.city = null; K.state = 'off'; }
    if (K.state !== 'on') return; K.city.update(p.x, p.y, p.z); const n = Math.round((env.night || 0) * 40) / 40, u = Math.round(4 * n * (1 - n) * 40) / 40; if (n !== lit) K.city.night(lit = n); if (u !== dusk) K.city.dusk(dusk = u);
    K.city.screen(Math.floor((env.minutes || 0) / 2) % 2);
  });
  return K;
}
