// The loading screen inside the game: a box with a bar in the middle of the screen, for everything that takes longer than a moment.
// busy.run: a long piece of work cut into small steps (the trains after a jump to another time). watchJumps: after a long jump over the map, until the streets and houses there are ready.
import { portGap } from './port.js';
import { nudgeeGap } from './nudgee.js';
import { bardonGap } from './bardon.js';
import { daguilarGap } from './daguilar.js';
import { cootGap } from './coottha.js';
import { islandGap, ISLES } from './moreton.js';

let el = null, bar, pct, txt, open = 0;
function make() {
  el = document.createElement('div'); el.id = 'busybox'; el.hidden = true; el.setAttribute('role', 'status'); el.innerHTML = '<div class="bz-box"><div class="bz-text"></div><div class="ld-bar"><div class="bz-fill"></div></div><div class="bz-pct">0%</div></div>';
  document.body.append(el); bar = el.querySelector('.bz-fill'); pct = el.querySelector('.bz-pct'); txt = el.querySelector('.bz-text');
}
export const busy = {
  get on() { return open > 0; },
  set(text, f) { if (!el) make(); const n = Math.round(Math.max(0, Math.min(1, f)) * 100); if (txt.textContent !== text) txt.textContent = text; bar.style.width = n + '%'; pct.textContent = n + '%'; },
  show(text, f = 0) { busy.set(text, f); open++; el.hidden = false; },
  hide() { open = Math.max(0, open - 1); if (!open && el) el.hidden = true; },
  // steps is a generator that gives how far it is (0 to 1). The picture stands still meanwhile, so all the time goes into the work.
  async run(APP, text, steps) {
    busy.show(text); APP.hold = (APP.hold || 0) + 1;
    try { await rest(); for (let r; ;) { const t = performance.now(); do r = steps.next(); while (!r.done && performance.now() - t < 40); if (r.done) return r.value; busy.set(text, r.value); await rest(); } }
    finally { APP.hold--; busy.hide(); }
  },
};
const rest = () => new Promise(r => { let k = 0; const go = () => { if (!k++) r(); }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 60); });      // lets the bar be drawn (a hidden window has no animation frames)

const FAR = 1200, AREA = 1300, WAIT = 25000;      // a jump is this far in one picture; what must be ready lies within AREA of the new place
export function watchJumps(APP) {
  const { camera, controls, hooks } = APP, last = camera.position.clone(); let job = null;
  const isleGap = C => (x, z) => Math.hypot(Math.max(0, Math.abs(x - C.OX) - C.HX), Math.max(0, Math.abs(z - C.OZ) - C.HZ)), models = [['moreton', islandGap], ...ISLES.filter(C => C.cut).map(C => [C.dir, isleGap(C)]), ['port', portGap], ['nudgee', nudgeeGap], ['bardon', bardonGap], ['daguilar', daguilarGap], ['coottha', cootGap]];
  const left = () => { const T = controls.target; let n = APP.packs?.left(AREA) || 0; n += (APP.farGround?.left(400) || 0) * 4; for (const [k, gap] of models) if (APP[k]?.state === 'loading' && gap(T.x, T.z) < 300) n += 12; return n; };
  hooks.tick.push(() => {
    const now = performance.now(), jump = last.distanceTo(camera.position) > FAR; last.copy(camera.position);
    if (jump && !(APP.highUp?.level > 1) && camera.position.y < 5000) { if (job?.up) busy.hide(); job = { t: now, all: 0, best: 0, ok: 0, up: false }; }
    if (!job) return; const n = left(), J = job; J.all = Math.max(J.all, n); APP.rush = n > 0; J.ok = n ? 0 : J.ok + 1;
    if (J.ok > 8 || now - J.t > WAIT) { if (J.up) busy.hide(); APP.rush = false; job = null; return; }
    if (!J.up && n && now - J.t > 350) { J.up = true; busy.show('Loading this part of the map'); }
    if (J.up) { J.best = Math.max(J.best, 1 - n / J.all); busy.set('Loading this part of the map', J.best); }
  });
}
