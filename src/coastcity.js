// The buildings of the whole Gold Coast outside the suburbs along the railway: Astra's model (goldcoast/), 196,000 houses and 907 towers with 58 well-known ones, Q1 among them.
// Loaded when the camera comes near, in squares of 800 m. The streets, the water and the ground below are the game's own map (region.js, regionroads.js).
import { inMap } from './world.js';
import { landAt } from './region.js';
import { pick } from './device.js';

const BOX = [14400, 26400, 52000, 90400], NEAR = 9000, AWAY = 13000;
// The lit windows of the Gold Coast towers show the room behind the glass, as in Brisbane (buildings.js): a ceiling light in each room, and what it lights of the ceiling, floor and walls;
// some rooms have the curtains drawn. The model's own shader is kept; only its line for the light of a window is exchanged.
const ROOM = `{ vec3 Tg = normalize(vec3(-wn.z, 0.0, wn.x) + 1e-5), dg = vec3(dot(-vr, Tg), -vr.y, max(0.05, abs(dot(vr, wn))));
      float chg = 2.6, Dg = 4.4, cwg = 2.68, lxg = w.x * cwg, fyg = min(w.y * 3.14, chg - 0.02), Lg = 0.38, shg = 1.0 - smoothstep(0.1, 0.4, aa); vec2 cg = vec2(cwg * 0.5, 2.0);
      if (shg > 0.01) {
        float tzg = Dg / dg.z, tyg = dg.y > 0.0 ? (chg - fyg) / dg.y : fyg / max(1e-4, -dg.y), txg = dg.x > 0.0 ? (cwg - lxg) / dg.x : lxg / max(1e-4, -dg.x), tg = min(tzg, min(tyg, txg)); vec3 qg = vec3(lxg, fyg, 0.0) + dg * tg;
        float hg = max(0.4, chg - qg.y), Eg = 5.0 * hg / pow(dot(qg.xz - cg, qg.xz - cg) + hg * hg, 1.5), Ln;
        if (tyg <= tg && dg.y > 0.0) Ln = length(qg.xz - cg) < 0.22 ? 3.0 : 0.6 / pow(dot(qg.xz - cg, qg.xz - cg) + 1.44, 1.5) + 0.05;
        else if (tyg <= tg) Ln = Eg * (0.2 + 0.1 * hashGC(floor(qg.xz / 1.1) + ra));
        else Ln = Eg * (txg <= tg ? 0.42 : 0.36 + 0.1 * step(0.5, fract(qg.x / cwg * 2.0 + seed)));
        if (hashGC(ra + 77.0) < 0.3) Ln = 0.3 * (0.93 + 0.07 * sin(xy.x * 26.0)) * (0.7 + 0.3 * fyg / chg);
        Lg = mix(Lg, Ln, shg);
      }
      totalEmissiveRadiance += night * room * (frame * 1.19 * Lg * 2.4 * (0.6 + 0.4 * dg.z) + .039); }`;
function rooms(city) {      /* the towers come in piece by piece: look until the facade material is found */
  if (city.roomsDone) return; city.root.traverse(o => { const m = o.material; if (m && m.name === 'Gold Coast facades' && !city.roomsDone) { roomsMaterial(m); city.roomsDone = true; } });
}
export function roomsMaterial(m) {
  if (m.userData.rooms) return; m.userData.rooms = true; const was = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = function (s, r) { was.call(this, s, r); const line = 'totalEmissiveRadiance+=night*room*(frame*1.19+.039);'; if (s.fragmentShader.includes(line)) s.fragmentShader = s.fragmentShader.replace(line, ROOM); else console.warn('Gold Coast window line not found'); };
  m.customProgramCacheKey = function () { return (key ? key.call(this) : '') + '|rooms'; }; m.needsUpdate = true;
}
export function buildCoastCity(APP) {
  const { scene, camera, env, hooks } = APP, v = window.BTEL_V ? '?v=' + window.BTEL_V : ''; const K = APP.coastCity = { state: 'off', city: null }; let t = 0, lit = -1, dusk = -1;
  const gap = p => Math.hypot(Math.max(0, BOX[0] - p.x, p.x - BOX[2]), Math.max(0, BOX[1] - p.z, p.z - BOX[3]));
  const open = async () => {
    K.state = 'loading'; try {
      const { attachGoldCoast } = await import('../goldcoast/GoldCoast.js' + v);
      K.city = await attachGoldCoast({ scene, hAt: landAt, base: new URL('goldcoast/data/', document.baseURI), v, skip: (x, z) => inMap(x, z), excludeSouthStradbroke: true, range: pick(4400, 3000, 1800), onError: e => console.error('Gold Coast buildings', e) });
      rooms(K.city); lit = dusk = -1; K.state = 'on';
    } catch (e) { K.state = 'failed'; console.error('Gold Coast buildings not loaded', e); }
  };
  hooks.tick.push((sdt, dt) => {
    if ((t -= dt) > 0) return; t = 0.25; const p = camera.position, d = gap(p) + Math.max(0, p.y - 6000);
    if (K.state === 'off' && d < NEAR) open(); else if (K.state === 'on' && d > AWAY) { K.city.dispose(); K.city = null; K.state = 'off'; }
    if (K.state !== 'on') return; rooms(K.city); K.city.update(p.x, p.y, p.z); const n = Math.round((env.night || 0) * 40) / 40, u = Math.round(4 * n * (1 - n) * 40) / 40; if (n !== lit) K.city.night(lit = n); if (u !== dusk) K.city.dusk(dusk = u);
    K.city.screen(Math.floor((env.minutes || 0) / 2) % 2);
  });
  return K;
}
