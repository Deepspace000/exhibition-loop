// Screenshot helper for the itch.io pictures. In the page console: const m = await import('/tools/shots.js'); await m.run();
// Pictures are POSTed to tools/shot_receiver.py (port 8097), which saves them.
const APP = window.APP, THREE = APP.THREE, V3 = THREE.Vector3;
const hud = () => { document.getElementById('hud').style.display = 'none'; document.getElementById('labels').style.display = 'none'; };
const blockers = () => APP.scene.children.filter(o => o.name === 'terrain' || o.name.startsWith('buildings') || o.name.startsWith('bridge'));
const ray = new THREE.Raycaster();
export function clear(p, t) { const d = new V3().subVectors(t, p), L = d.length(); ray.set(p, d.normalize()); ray.far = L - 3; return ray.intersectObjects(blockers(), false).length === 0; }
export function cam(p, t, n = 6) { hud(); APP.follow = null; APP.camera.position.set(...p); APP.controls.target.set(...t); APP.controls.update(); APP.frame(n); APP.camera.position.set(...p); APP.controls.target.set(...t); APP.controls.update(); APP.frame(2); }
export function setTime(h, w = {}) { APP.env.rate = 0; APP.env.minutes = h * 60; APP.weather.setMode('manual'); APP.weather.set({ cloud: 0.25, rain: 0, storm: 0, fog: 0, wind: 0.2, ...w }); }
const carPos = t => { const k = t.model.group.children.filter(c => c.visible && c.children.length), a = new V3(), b = new V3(); if (k.length < 2) return null; k[0].getWorldPosition(a); k[Math.min(k.length - 1, 3)].getWorldPosition(b); return [a, b]; };
export function trainShot(filter, presets = [[34, 13, 6], [48, 18, 10], [26, 9, 4.5], [70, 30, 22]], tilt = false) {
  for (const t of APP.sim.trains.filter(filter)) {
    const cp = carPos(t); if (!cp) continue; const [a, b] = cp, d = new V3().subVectors(a, b); d.y = 0; if (d.length() < 1) continue; d.normalize();
    if (Math.abs(a.y - APP.hAt(a.x, a.z)) > 9) continue;                         // in a tunnel
    for (const [back, side, up] of presets) for (const s of [1, -1]) {
      const p = new V3(a.x + d.x * back - d.z * side * s, a.y + up, a.z + d.z * back + d.x * side * s), tg = new V3(a.x - d.x * 14, a.y + 1.6, a.z - d.z * 14);
      if (p.y < APP.hAt(p.x, p.z) + 2.5 || !clear(p, tg) || !clear(p, new V3(a.x, a.y + 2, a.z))) continue;
      APP.env.tilt = tilt; cam([p.x, p.y, p.z], [tg.x, tg.y, tg.z]); return t.kind + ' ' + t.run + ' ' + t.state;
    }
  }
  return null;
}
export function streetShot(sel, back = 26, up = 9, fwd = 40, side = 0) {
  for (const rd of APP.world.S.roads.filter(sel)) {
    const i = rd.p.length >> 1, q = rd.p[i], q2 = rd.p[i + 1] || rd.p[i - 1], tx = q2[0] - q[0], tz = q2[1] - q[1], L = Math.hypot(tx, tz) || 1, y = APP.hAt(q[0], q[1]);
    const p = new V3(q[0] - tx / L * back - tz / L * side, y + up, q[1] - tz / L * back + tx / L * side), tg = new V3(q[0] + tx / L * fwd, y + 1.5, q[1] + tz / L * fwd);
    if (!clear(p, tg)) continue; cam([p.x, p.y, p.z], [tg.x, tg.y, tg.z]); return rd.n;
  }
  return null;
}
export async function save(name, w = 1920, h = 1080, q = 0.9, paint = null) {
  APP.frame(3); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), src = APP.renderer.domElement, da = w / h; let sw = src.width, sh = src.height; if (sw / sh > da) sw = sh * da; else sh = sw / da;
  g.imageSmoothingQuality = 'high'; g.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, 0, 0, w, h); if (paint) paint(g, w, h);
  const png = name.endsWith('.png'), b = await (await fetch(c.toDataURL(png ? 'image/png' : 'image/jpeg', q))).blob();
  let r = null; for (let i = 0; i < 4 && !r; i++) { try { r = await fetch('http://127.0.0.1:8097/' + name, { method: 'POST', body: b }); } catch (e) { await new Promise(k => setTimeout(k, 300)); } }
  return name + ' ' + Math.round(b.size / 1024) + 'k ' + (r ? r.status : 'FAILED');
}
export function step(seconds) { for (let i = 0; i < seconds * 2; i++) APP.sim.step(0.5); APP.frame(2); }
const st = n => { const s = (Array.isArray(APP.sim.stations) ? APP.sim.stations : Object.values(APP.sim.stations)).find(s => s.n === n); return s.p; };
// look at a point from the first unobstructed direction on a ring around it
export function around(x, y, z, dist, height, az0 = 0, tilt = false) {
  const tg = new V3(x, y + 2, z); let best = null, bs = -1;
  for (let i = 0; i < 16; i++) { const az = (az0 + Math.ceil(i / 2) * (i % 2 ? 1 : -1) * 22.5) * Math.PI / 180, p = new V3(x + Math.sin(az) * dist, y + height, z + Math.cos(az) * dist);
    if (p.y < APP.hAt(p.x, p.z) + 3) continue; let sc = clear(p, tg) ? 3 : 0; for (const o of [[30, 0], [-30, 0], [0, 30], [0, -30]]) if (clear(p, new V3(x + o[0], y + 2, z + o[1]))) sc++;
    if (sc > bs) { bs = sc; best = [p, az]; } if (sc === 7) break; }
  if (!best || bs < 1) return null; APP.env.tilt = tilt; cam([best[0].x, best[0].y, best[0].z], [x, y + 2, z]); return 'az ' + Math.round(best[1] * 180 / Math.PI) + ' score ' + bs;
}
const stationShot = (n, dist, height, az, tilt = false) => { const p = st(n); return around(p.x, p.y, p.z, dist, height, az, tilt) && n; };
const far = (p, t, tilt = false) => { APP.env.tilt = tilt; cam(p, t); return 'ok'; };
const lit = t => t.state !== 'hidden';

export const SHOTS = [
  ['01-morning-city-from-afar', () => { setTime(5.9, { cloud: 0.35 }); return far([-2600, 520, 300], [-300, 60, 1150]); }],
  ['02-morning-roma-street-station', () => { setTime(6.3); return stationShot('Roma Street', 300, 120, 220, true); }],
  ['03-morning-train-close', () => { setTime(6.5); return trainShot(t => t.kind === 'NGR' && t.state === 'dwell') || trainShot(t => t.kind === 'NGR'); }],
  ['04-morning-spectacle-garden', () => { setTime(8.5, { cloud: 0.2 }); APP.env.tilt = false; return far([-850, 58, 935], [-790, 10, 865]); }],
  ['05-morning-central-station', () => { setTime(7.3); const p = st('Central'); return far([p.x + 95, p.y + 120, p.z - 130], [p.x, p.y, p.z]); }],
  ['06-cbd-towers', () => { setTime(11, { cloud: 0.3 }); return far([1050, 210, 2150], [150, 90, 1350]); }],
  ['07-cbd-street-traffic', () => { setTime(12); APP.env.tilt = false; return streetShot(r => r.kerb === 'cityP' && r.w >= 8 && r.p.length > 3 && /Adelaide|Ann Street|Queen|Edward|George/.test(r.n || ''), 30, 10, 45, 0); }],
  ['08-story-bridge-and-city', () => { setTime(13, { cloud: 0.4 }); return far([1330, 95, 700], [560, 70, 1180]); }],
  ['09-kelvin-grove-urban-village', () => { setTime(10, { cloud: 0.3 }); return far([-1420, 120, -420], [-1225, 20, -50]); }],
  ['10-bowen-hills-station', () => { setTime(14); return stationShot('Bowen Hills', 190, 70, 120); }],
  ['11-exhibition-station', () => { setTime(14.5); return stationShot('Exhibition', 190, 70, 200); }],
  ['12-traffic-lights', () => { setTime(15); APP.env.tilt = false; const j = APP.world.S.roadnodes.filter(n => n.k === 'traffic_signals').sort((a, b) => Math.hypot(a.x - 700, a.z - 300) - Math.hypot(b.x - 700, b.z - 300))[0]; return around(j.x, APP.hAt(j.x, j.z), j.z, 42, 20, 40); }],
  ['13-houses-and-gardens', () => { setTime(15.3); APP.env.tilt = false; const hs = APP.world.S.buildings.filter(b => b.c === 'house' && Math.hypot(b.p[0][0] + 1300, b.p[0][1] - 200) < 500), b = hs[hs.length >> 1]; return around(b.p[0][0], APP.hAt(b.p[0][0], b.p[0][1]), b.p[0][1], 46, 20, 200); }],
  ['14-whole-loop-from-above', () => { setTime(12.5, { cloud: 0.2 }); return far([-1500, 3300, 3300], [250, 0, 150], false); }],
  ['15-ngr-train-side', () => { setTime(16); return trainShot(t => t.kind === 'NGR', [[6, 22, 5], [10, 30, 8], [0, 40, 12]]); }],
  ['16-imu-train', () => { setTime(16.3); return trainShot(t => t.kind === 'IMU', [[30, 11, 5], [44, 16, 9], [60, 26, 18]]); }],
  ['17-golden-hour-skyline', () => { setTime(18.1, { cloud: 0.4 }); return far([-1450, 120, 2000], [-250, 80, 1400]); }],
  ['18-roma-street-parkland', () => { setTime(16.8, { cloud: 0.2 }); return far([-960, 105, 1010], [-835, 15, 860]); }],
  ['19-golden-hour-train-and-city', () => { setTime(17.7); return trainShot(t => t.state === 'run', [[70, 34, 24], [90, 45, 34], [50, 22, 14]], true); }],
  ['20-golden-hour-merivale-bridge', () => { setTime(18.1, { cloud: 0.3 }); return far([-1150, 50, 1760], [-1373, 22, 1587]); }],
  ['21-night-skyline', () => { setTime(20.5, { cloud: 0.15 }); return far([850, 170, -250], [100, 100, 1300]); }],
  ['22-night-river-and-story-bridge', () => { setTime(20.7, { cloud: 0.15 }); return far([1380, 70, 700], [520, 75, 1200]); }],
  ['23-night-roma-street', () => { setTime(20.9); return stationShot('Roma Street', 170, 60, 200); }],
  ['24-night-train', () => { setTime(21); return trainShot(t => t.state === 'run' || t.state === 'dwell'); }],
  ['25-night-street', () => { setTime(21.2); APP.env.tilt = false; return streetShot(r => r.kerb === 'cityP' && r.w >= 8 && r.p.length > 3 && /Ann Street|Wickham|Brunswick/.test(r.n || ''), 30, 10, 45, 0); }],
];
export const NIGHT = [
  ['night-1-cbd-from-the-river', () => { setTime(19.6, { cloud: 0.15 }); return far([1000, 55, 2050], [250, 85, 1300]); }],
  ['night-2-story-bridge', () => { setTime(20.2, { cloud: 0.35 }); return far([1290, 60, 720], [800, 42, 1010]); }],
  ['night-8-city-from-the-story-bridge', () => { setTime(19.4, { cloud: 0.55 }); return far([850, 62, 1010], [330, 60, 1380]); }],
  ['night-3-merivale-bridge', () => { setTime(20.5, { cloud: 0.15 }); return far([-1190, 45, 1770], [-1373, 22, 1587]); }],
  ['night-4-towers-up-close', () => { setTime(20.5, { cloud: 0.15 }); return far([720, 150, 1750], [230, 110, 1330]); }],
  ['night-5-late-most-windows-off', () => { setTime(2.5, { cloud: 0.15 }); return far([1000, 55, 2050], [250, 85, 1300]); }],
  ['night-6-storm', () => { setTime(20.5, { cloud: 1, rain: 0.8, storm: 0.6, wind: 0.5 }); return far([1000, 120, 2050], [250, 85, 1300]); }],
  ['night-7-kurilpa-and-city', () => { setTime(19.9, { cloud: 0.15 }); return far([-1230, 45, 1850], [-760, 45, 1540]); }],
];
export async function run(only = null, w = 1920, h = 1080, list = SHOTS) {
  const out = [];
  for (const [name, fn] of list) { if (only && !only.some(o => name.startsWith(o))) continue; let r; try { r = fn(); } catch (e) { r = 'ERR ' + e.message; } out.push(name + ': ' + r + ' | ' + (r ? await save(name + '.jpg', w, h) : 'skipped')); }
  return out;
}
export async function cover() {
  setTime(17.7, { cloud: 0.35 }); APP.env.tilt = false; if (!trainShot(t => t.kind === 'NGR' && t.state === 'run', [[26, 9, 4], [30, 11, 5], [36, 14, 7]])) cam([-1450, 120, 2000], [-250, 80, 1400]);
  return save('cover-630x500.png', 630, 500, 1, (g, w, h) => {
    const gr = g.createLinearGradient(0, h * 0.45, 0, h); gr.addColorStop(0, 'rgba(6,10,20,0)'); gr.addColorStop(1, 'rgba(6,10,20,0.9)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 8;
    g.font = '700 58px "Segoe UI", Arial, sans-serif'; g.fillText('Brisbane Trains', w / 2, h - 118);
    g.font = '600 38px "Segoe UI", Arial, sans-serif'; g.fillStyle = '#ffd24a'; g.fillText('Exhibition Loop', w / 2, h - 70);
    g.font = '400 17px "Segoe UI", Arial, sans-serif'; g.fillStyle = '#d7dde6'; g.fillText('Bickering Goat Studios', w / 2, h - 30);
  });
}
