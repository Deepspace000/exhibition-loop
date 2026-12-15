// Tablets and phones: how much this device can hold, and helpers that keep the memory use low enough for Safari on an iPad.
// Testing on a computer: ?touch=1 acts like a tablet, ?touch=2 like a tablet that ran out of memory on the last visit.
const q = new URLSearchParams(location.search), ua = navigator.userAgent, KEY = 'btel.loading', LOW = 'btel.lowmem';
const get = k => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* private window */ } };
const TABLET = /iPad|iPhone|Android/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) || (navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches);      // an iPad says it is a Mac
const forced = +(q.get('touch') || 0), FULL = 'btel.ipadmore';
export const IPAD = !forced && (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1));      // an iPad starts on the lowest picture size and detail; a higher picture quality picked in the settings is remembered
export const TOUCH = forced > 0 || TABLET;
// A note is left while the game loads and removed once it has run for a while. If it is still there, Safari closed the page for using too much memory.
if (TABLET && !forced && Date.now() - +(get(KEY) || 0) < 180e3) put(LOW, '1');
// A computer: the class of PC picked in the settings (high, mid or low) uses the same three levels of detail. ?pc=low and ?pc=mid are for testing.
const PCKEY = 'btel.pc'; export const PC = TABLET || forced ? null : (/^(high|mid|low)$/.test(q.get('pc') || '') ? q.get('pc') : get(PCKEY)) || 'high'; export const setPC = v => put(PCKEY, v === 'high' ? null : v);
export const LITE = forced || (TABLET ? (get(LOW) || (IPAD && !get(FULL)) ? 2 : 1) : PC === 'low' ? 2 : PC === 'mid' ? 1 : 0);      // 0 computer, 1 tablet, 2 tablet with little memory
if (TABLET && !forced) { put(KEY, String(Date.now())); addEventListener('pagehide', () => put(KEY, null)); }
export const running = () => setTimeout(() => put(KEY, null), 20000);
export const forgetLow = quality => { put(LOW, null); put(FULL, quality && quality !== 'low' ? '1' : null); };
export const dropLow = () => put(LOW, '1');
if (TOUCH) document.documentElement.classList.add('touch');

// Finished drawings and mesh numbers are given back once the graphics card has them, on every device. ?keep leaves them in memory, for development tools that read them back.
export const KEEP = q.has('keep');
export const pick = (full, tablet, small) => LITE === 2 ? small ?? tablet : LITE ? tablet : full;
export const gpu = { renderer: null };
// Send a finished drawing to the graphics card now and give its memory back. Call after every setting of the texture is made.
export function settle(tex) { if (!KEEP && gpu.renderer) { const c = tex.image; if (c?.getContext && c.width > 1) tex.needsUpdate = true; gpu.renderer.initTexture(tex); if (c?.getContext) c.width = c.height = 1; } return tex; }      // needsUpdate: a drawing that was already sent for an early picture is sent again as it is now
// The same for a big mesh that never changes: its numbers are dropped once the graphics card has them.
// shape: true keeps the corner positions and the index (for meshes that the walking view or a click still reads), and drops only directions, colours and the rest.
// While the game loads, pictures of the city are already drawn behind the loading bar, so meshes reach the graphics card early while builders still read and change their numbers.
// Until the load ends slim() only notes the mesh; release() then lets them go (main.js sends each one again first, as it is at the end).
const held = []; export const load = { busy: true };
export function release() { load.busy = false; for (const [g, s] of held.splice(0)) slim(g, s); }
export function slim(geo, shape) { if (!KEEP && load.busy) { held.push([geo, shape]); return; } if (!KEEP) for (const a of (shape ? Object.keys(geo.attributes).filter(k => k !== 'position').map(k => geo.attributes[k]) : [...Object.values(geo.attributes), geo.index]).map(q => q?.isInterleavedBufferAttribute ? q.data : q)) if (a && a.array && a.onUpload && a.array.byteLength > 20000) a.onUpload(function () { this.array = null; }); }
// Directions and colours of the big fixed meshes in 1 byte a number instead of 4 (tablets only).
export function pack(scene, BufferAttribute) {
  if (!LITE) return; const seen = new Set();
  scene.traverse(o => { const g = o.geometry; if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !g || seen.has(g)) return; seen.add(g);
    for (const k of ['normal', 'color']) { const a = g.attributes[k]; if (!a || a.isInterleavedBufferAttribute || a.itemSize !== 3 || a.count < 3000 || !(a.array instanceof Float32Array) || k === 'color' && /^tunnel-/.test(o.name)) continue;
      const s = a.array, n = a.count, K = k === 'normal' ? 127 : 255, d = k === 'normal' ? new Int8Array(n * 4) : new Uint8Array(n * 4); let ok = true;
      for (let i = 0; i < n && ok; i++) for (let j = 0; j < 3; j++) { const v = s[i * 3 + j]; if (k === 'color' && (v > 1.001 || v < 0)) { ok = false; break; } d[i * 4 + j] = Math.round(v * K); }
      if (!ok) continue; if (k === 'color') for (let i = 0; i < n; i++) d[i * 4 + 3] = 255; g.setAttribute(k, new BufferAttribute(d, 4, true)); }
  });
}
// Safari has no canvas blur: shrink and enlarge the picture instead
export const CANVAS_BLUR = !forced && 'filter' in CanvasRenderingContext2D.prototype;
export function soften(c, px) {
  if (CANVAS_BLUR) return; const g = c.getContext('2d'), n = Math.max(4, Math.round(c.width / px / 2)), s = document.createElement('canvas'); s.width = s.height = n; const k = s.getContext('2d'); k.imageSmoothingQuality = 'high';
  let from = c, w = c.width; while (w / 2 > n) { w = w / 2 | 0; const m = document.createElement('canvas'); m.width = m.height = w; m.getContext('2d').drawImage(from, 0, 0, w, w); from = m; }
  k.drawImage(from, 0, 0, n, n); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, c.width, c.width);
}
