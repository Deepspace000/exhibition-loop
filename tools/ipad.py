import sys,time
from playwright.sync_api import sync_playwright
url=sys.argv[1]; out=sys.argv[2]; dev=sys.argv[3] if len(sys.argv)>3 else 'iPad (gen 7) landscape'
with sync_playwright() as p:
    print(p.webkit.executable_path[-40:]); b=p.webkit.launch(headless=True); c=b.new_context(**p.devices[dev]); g=c.new_page()
    g.on('console',lambda m:print('C',m.type,m.text[:300]) if m.type in('error','warning') else None); g.on('pageerror',lambda e:print('PE',str(e)[:400])); g.on('crash',lambda *_:print('CRASH'))
    t=time.time(); g.goto(url); 
    for i in range(60):
        time.sleep(4)
        try: s=g.evaluate("[document.getElementById('ld-pct')?.textContent,document.getElementById('ld-text')?.textContent,!!window.APP?.shell].join(' ')")
        except Exception as e: print('EV',str(e)[:200]); break
        if i%4==0: print(int(time.time()-t),s,flush=True)
        if s.endswith('true'): break
    print('loaded',int(time.time()-t)); time.sleep(6)
    print(g.evaluate("JSON.stringify({ua:navigator.userAgent.slice(0,60),tp:navigator.maxTouchPoints,touch:document.documentElement.className,pr:APP.renderer.getPixelRatio(),wh:[innerWidth,innerHeight],gl:APP.renderer.getContext().getParameter(37446),err:APP.renderer.getContext().getError(),scale:APP.autoScale,sh:APP.renderer.shadowMap.autoUpdate})"))
    g.screenshot(path=out+'_menu.png')
    if len(sys.argv)>4: exec(open(sys.argv[4]).read())
    p.stop if 0 else None
