// Every on-screen panel is a window: drag its title bar to move it, drag any corner to resize it, and minimise it to its title bar.
// The layout is remembered between visits.
const KEY = 'btel.windows', BAR = 'win-bar', clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

export function buildWindows(APP) {
  const $ = id => document.getElementById(id), wins = [], order = []; let state = read(), saveT = 0;
  const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { const o = {}; for (const w of wins) if (w.s.x != null || w.s.min != null) o[w.id] = w.s; try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* private window */ } }, 200); };
  const small = () => innerWidth < 900 || innerHeight < 560;

  function win(el, o) {
    const w = { id: el.id, el, s: { ...state[el.id] }, o }; wins.push(w); order.push(w); el.classList.add('win');
    // a title bar and a body: use the panel's own header where it has one
    let bar = o.bar && el.querySelector(o.bar), body;
    if (!bar) { bar = mk('div'); body = mk('div', 'win-body ' + (o.body || '')); for (const n of [...el.childNodes]) body.append(n); el.append(bar, body); if (o.title) bar.append(mk('b', '', o.title)); for (const n of o.move?.() || []) bar.append(n); }
    bar.classList.add(BAR); bar.title = 'Drag to move. Double-click to minimise.';
    const mb = w.mb = mk('button', 'win-min-b'); mb.onclick = e => { e.stopPropagation(); setMin(w, !w.s.min); mb.blur(); };
    const close = bar.querySelector('[data-a=x], [data-act=close], #menubtn'); close ? close.before(mb) : o.minFirst ? bar.prepend(mb) : bar.append(mb);
    bar.addEventListener('dblclick', e => { if (!e.target.closest('button, input, select')) setMin(w, !w.s.min); });
    bar.addEventListener('pointerdown', e => { if (e.button || e.target.closest('button, input, select, a')) return; drag(w, e, bar, 0, 0); });
    for (const [c, sx, sy] of [['nw', -1, -1], ['ne', 1, -1], ['sw', -1, 1], ['se', 1, 1]]) { const h = mk('i', 'win-c win-' + c); h.title = 'Drag to resize'; h.addEventListener('pointerdown', e => { if (!e.button) drag(w, e, h, sx, sy); }); el.append(h); }
    el.addEventListener('pointerdown', () => front(w), true);
    new MutationObserver(L => { if (L[0].oldValue != null && !el.hidden) { front(w); if (o.reopen) setMin(w, false); place(w); } }).observe(el, { attributes: true, attributeFilter: ['hidden'], attributeOldValue: true });
    return w;
  }

  function front(w) { const i = order.indexOf(w); if (i < order.length - 1 || !w.el.style.zIndex) { order.splice(i, 1); order.push(w); order.forEach((q, k) => q.el.style.zIndex = 10 + k); } }
  function setMin(w, on) { w.s.min = on; w.auto = false; show(w); save(); }
  function show(w) { const on = !!w.s.min; w.el.classList.toggle('win-min', on); w.mb.textContent = on ? '+' : '–'; w.mb.title = on ? 'Show this panel again' : 'Minimise to the title bar'; w.mb.setAttribute('aria-label', w.mb.title); place(w); }

  // Put a window where its saved position says, kept inside the screen. Windows that were never moved keep their normal place.
  function place(w) {
    const { el, s, o } = w, st = el.style; if (s.x == null) return;
    const W = innerWidth, H = innerHeight, ww = Math.min(s.w, W), fixedH = s.h != null && !s.min;
    el.classList.add('win-free'); st.right = st.bottom = 'auto'; st.transform = 'none'; st.maxWidth = 'none';
    st.width = s.min && o.shrink ? 'max-content' : ww + 'px'; st.height = fixedH ? Math.min(s.h, H) + 'px' : 'auto';
    st.maxHeight = 'none'; const hh = fixedH ? Math.min(s.h, H) : Math.min(el.offsetHeight, H), y = clamp(s.y, 0, Math.max(0, H - hh));
    st.left = clamp(s.x, 0, Math.max(0, W - el.offsetWidth)) + 'px'; st.top = y + 'px'; st.maxHeight = Math.max(30, H - y) + 'px';
    if (o.size) o.size(el.offsetHeight);
    if (w.id === 'views') $('panel').style.setProperty('--vb', '40px');
  }

  function drag(w, e, grip, sx, sy) {
    e.preventDefault(); const { el, s, o } = w, r = el.getBoundingClientRect(), X = e.clientX, Y = e.clientY, start = { x: r.left, y: r.top, w: r.width, h: r.height }; let on = false;
    grip.setPointerCapture(e.pointerId); document.activeElement?.blur?.();
    const minW = Math.min(o.minW, innerWidth), minH = Math.min(o.minH, innerHeight);
    const move = q => {
      const dx = q.clientX - X, dy = q.clientY - Y; if (!on) { if (Math.hypot(dx, dy) < 3) return; on = true; el.classList.add('win-busy'); if (s.x == null && !s.min) { s.w = start.w; if (o.keepH || start.h >= (parseFloat(getComputedStyle(el).maxHeight) || 1e9) - 1) s.h = start.h; } if (s.w == null) s.w = o.defW ? Math.min(o.defW(), innerWidth) : start.w; }
      if (!sx) { s.x = clamp(start.x + dx, 0, Math.max(0, innerWidth - start.w)); s.y = clamp(start.y + dy, 0, Math.max(0, innerHeight - start.h)); }
      else {                         // the opposite corner stays where it is
        const R = start.x + start.w, B = start.y + start.h;
        s.w = sx > 0 ? clamp(start.w + dx, minW, innerWidth - start.x) : clamp(start.w - dx, minW, R); s.h = sy > 0 ? clamp(start.h + dy, minH, innerHeight - start.y) : clamp(start.h - dy, minH, B);
        s.x = sx > 0 ? start.x : R - s.w; s.y = sy > 0 ? start.y : B - s.h;
      }
      place(w);
    };
    const up = () => { grip.removeEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) grip.removeEventListener(n, up); el.classList.remove('win-busy'); if (on) { w.auto = false; save(); } };
    grip.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) grip.addEventListener(n, up);
  }

  win($('hud'), { minW: 240, minH: 120, move: () => [$('clock'), $('menubtn')] });
  win($('views'), { title: 'Camera', body: 'vw-body', minW: 170, minH: 70, shrink: true, defW: () => 1000 });
  win($('panel'), { bar: '.sp-head', minW: 340, minH: 170, keepH: true, shrink: true, reopen: true, defW: () => innerWidth - 24 });
  win($('tlist'), { bar: '.ti-head', minW: 250, minH: 110, reopen: true });
  win($('tcard'), { bar: '.ti-head', minW: 230, minH: 120 });
  win($('readout'), { title: 'Readout', body: 'ro-body', minW: 260, minH: 26, keepH: true, shrink: true, minFirst: true, reopen: true, defW: () => innerWidth, size: h => $('readout').style.setProperty('--roh', h - 1 + 'px') });
  { const w = wins.find(w => w.id === 'readout'); if (w && w.s.min == null) { w.s.min = true; show(w); } }      // the readout starts minimised until the player opens it

  // on a small screen the two big panels start minimised, and open again when the window gets bigger (full screen)
  function fit() { for (const w of wins) { if (['hud', 'views'].includes(w.id) && (w.s.min == null || w.auto)) { const m = small(); if (m || w.auto) { w.s.min = m ? true : undefined; w.auto = m; show(w); continue; } } place(w); } }
  for (const w of wins) show(w); fit(); addEventListener('resize', fit);
  const reset = () => { clearTimeout(saveT); localStorage.removeItem(KEY); state = {}; $('panel').style.removeProperty('--vb'); $('readout').style.removeProperty('--roh'); for (const w of wins) { w.s = {}; w.auto = false; w.el.classList.remove('win-free'); for (const p of ['left', 'top', 'right', 'bottom', 'width', 'height', 'maxWidth', 'maxHeight', 'transform', 'zIndex']) w.el.style[p] = ''; show(w); } fit(); };
  const b = mk('button', '', 'Put panels back'); b.title = 'Every panel goes back to its normal place and size'; b.onclick = () => { reset(); b.blur(); }; $('buttons').append(b);
  return APP.windows = { wins, reset, add: (el, o) => { const w = win(el, o); show(w); return w; } };
}
