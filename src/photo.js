// Photo button: saves the picture on the screen, without the buttons, at a size itch.io takes (1920 x 1080 for the game page, or 630 x 500 for the cover).
import { TOUCH, LITE } from './device.js';
export const SIZES = { page: [1920, 1080, '1920 x 1080'], big: [3840, 2160, '3840 x 2160'], cover: [630, 500, '630 x 500'] };
const LIMIT = 2.9e6;      // itch.io takes pictures up to 3 MB
export function buildPhoto(APP, resize) {
  const { renderer, camera } = APP, P = { size: 'page', last: null }; let busy = false;
  const blob = (c, t, q) => new Promise(r => c.toBlob(r, t, q));
  P.take = async (size = P.size) => {
    if (busy) return null; busy = true;
    try {
      if (LITE && size === 'big') size = 'page'; const [w, h] = SIZES[size], k = size === 'cover' ? 2 : 1, pr = renderer.getPixelRatio(), c = document.createElement('canvas'); c.width = w; c.height = h;
      const ratio = v => { renderer.setPixelRatio(v); APP.composer?.setPixelRatio?.(v); };
      try { ratio(1); resize(w * k, h * k); APP.frame(2); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(renderer.domElement, 0, 0, w, h); } finally { ratio(pr); resize(); APP.frame(1); }
      let b = await blob(c, 'image/png'), ext = 'png'; for (let q = 0.95; b.size > LIMIT && q > 0.5; q -= 0.07) { b = await blob(c, 'image/jpeg', q); ext = 'jpg'; }
      const d = new Date(), z = n => String(n).padStart(2, '0'), name = `Brisbane Trains ${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}.${z(d.getMinutes())}.${z(d.getSeconds())}.${ext}`;
      P.last = { name, w, h, bytes: b.size, blob: b }; if (P.quiet) return P.last;
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      const f = document.createElement('div'); f.style.cssText = 'position:fixed;inset:0;background:#fff;opacity:.7;pointer-events:none;z-index:90;transition:opacity .35s'; document.body.append(f); requestAnimationFrame(() => requestAnimationFrame(() => { f.style.opacity = 0; setTimeout(() => f.remove(), 400); }));
      APP.shell?.toast?.(`Photo saved to ${/Electron/.test(navigator.userAgent) ? 'Pictures, Brisbane Trains' : 'your downloads'} (${w} x ${h})`, 3500); return P.last;
    } finally { busy = false; }
  };
  const b = document.createElement('button'); b.textContent = TOUCH ? 'Photo' : 'Photo [C]'; b.title = 'Save a picture of this view without the buttons. The size is in the settings'; b.onclick = () => { b.blur(); P.take(); }; document.querySelector('#views .sp-open')?.after(b);
  addEventListener('keydown', e => { if (e.key.toLowerCase() === 'c' && !e.repeat && !e.ctrlKey && !e.metaKey && !document.body.classList.contains('menu-open') && !(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range')) P.take(); });
  return P;
}
