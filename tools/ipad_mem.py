# What a tablet has to hold while the game loads: largest canvas, canvas memory, graphics memory and script memory.
# python -u tools/ipad_mem.py <url> [<url> ...]      (old and new version side by side)
import sys, time, json
from playwright.sync_api import sync_playwright
INIT = r"""
(() => {
  const M = window.MEM = { canvas: 0, canvasMax: 0, tex: 0, texMax: 0, buf: 0, bufMax: 0, big: [], img: 0, imgN: [] };
  const size = new WeakMap(), all = new Set();
  const note = c => { const b = c.width * c.height * 4, o = size.get(c) || 0; M.canvas += b - o; size.set(c, b); M.canvasMax = Math.max(M.canvasMax, M.canvas); if (b > 24e6) M.big.push(c.width + 'x' + c.height); };
  for (const k of ['width', 'height']) { const d = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, k); Object.defineProperty(HTMLCanvasElement.prototype, k, { ...d, set(v) { d.set.call(this, v); note(this); } }); }
  const gi = CanvasRenderingContext2D.prototype.getImageData; CanvasRenderingContext2D.prototype.getImageData = function (x, y, w, h) { if (w * h * 4 > 8e6) M.imgN.push(w + 'x' + h); return gi.apply(this, arguments); };
  const G = WebGL2RenderingContext.prototype, bd = {}, sz = new WeakMap();
  const bb = G.bindBuffer; G.bindBuffer = function (t, b) { bd[t] = b; return bb.call(this, t, b); };
  const bdt = G.bufferData; G.bufferData = function (t, d, ...r) { const n = typeof d === 'number' ? d : d?.byteLength || 0, b = bd[t]; if (b) { M.buf += n - (sz.get(b) || 0); sz.set(b, n); M.bufMax = Math.max(M.bufMax, M.buf); } return bdt.call(this, t, d, ...r); };
  const db = G.deleteBuffer; G.deleteBuffer = function (b) { if (b) { M.buf -= sz.get(b) || 0; sz.delete(b); } return db.call(this, b); };
  const bt = G.bindTexture; let cur = null; G.bindTexture = function (t, x) { cur = x; return bt.call(this, t, x); };
  const px = { 0x8058: 4, 0x8C43: 4, 0x881A: 8, 0x8229: 1, 0x822B: 2, 0x81A5: 2, 0x81A6: 4, 0x8CAC: 4, 0x88F0: 4 };
  const ts = G.texStorage2D; G.texStorage2D = function (t, l, f, w, h) { let n = w * h * (f >= 0x83F0 && f <= 0x83F1 || f >= 0x8C4C && f <= 0x8C4D ? 0.5 : px[f] || 4); if (l > 1) n *= 1.33;      /* BC1 packed pictures: half a byte a point */ if (t === 0x8513) n *= 6; M.tex += n; if (cur) sz.set(cur, n); M.texMax = Math.max(M.texMax, M.tex); return ts.apply(this, arguments); };
  const dt = G.deleteTexture; G.deleteTexture = function (x) { if (x) M.tex -= sz.get(x) || 0; return dt.call(this, x); };
  const rs = G.renderbufferStorageMultisample; G.renderbufferStorageMultisample = function (t, s, f, w, h) { M.rb = (M.rb || 0) + w * h * (px[f] || 4) * Math.max(1, s); return rs.apply(this, arguments); };
})();
"""
with sync_playwright() as p:
    for url in sys.argv[1:]:
        b = p.chromium.launch(channel='chrome', headless=True, args=['--enable-precise-memory-info', '--js-flags=--expose-gc']); d = dict(p.devices['iPad (gen 7) landscape']); d.pop('default_browser_type', None)
        g = b.new_context(**d).new_page(); g.add_init_script(INIT); g.on('pageerror', lambda e: print('PE', str(e)[:300])); g.on('console', lambda m: print('C', m.text[:200]) if m.type == 'error' else None)
        t = time.time(); top = 0; g.goto(url)
        while time.time() - t < 400:
            time.sleep(1); top = max(top, g.evaluate("performance.memory.usedJSHeapSize"))
            if g.evaluate("!!window.APP?.shell"): break
        time.sleep(8); m = g.evaluate("gc(),{...MEM,js:performance.memory.usedJSHeapSize}")
        print(url, int(time.time() - t), 's', json.dumps({k: (round(v / 1e6) if isinstance(v, (int, float)) else v) for k, v in m.items()}), 'js peak', round(top / 1e6)); b.close()
