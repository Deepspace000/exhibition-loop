# Which kinds of mesh, materials and shapes of the full world does the railway-only world lack? A pack can only use what the game itself has made.   python tools/perf/kitcheck.py
import json
from playwright.sync_api import sync_playwright
K={}
with sync_playwright() as p:
    for m in ('bare','0'):
        b=p.chromium.launch(channel='chrome',headless=True,args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']); g=b.new_page(viewport={'width':640,'height':360}); er=[]; g.on('pageerror',lambda e:er.append(str(e)[:200])); g.on('console',lambda c:er.append(c.text[:300]) if c.type=='error' else 0)
        g.goto('http://localhost:8079/index.html?nomenu&keep&packs='+m); g.wait_for_function('!!window.APP?.frame',timeout=400000); K[m]=g.evaluate("(async()=>{const P=await import('/tools/packs_page.js');return P.kitCards(APP.scene)})()"); print(m,len(K[m]),'kinds',er[:4],flush=True); b.close()
n=lambda q:q.split('#')[0]
for k,v in K['0'].items():
    B=K['bare'].get(k)
    if not B: print('no mesh   ',k,len(v['m']),'materials',len(v['g']),'shapes'); continue
    a=[q for q in v['m'] if q not in B['m']]; c=[q for q in v['g'] if q not in B['g']]
    if a or c: print('differs   ',k,'materials',len(a),'of',len(v['m']),'shapes',len(c),'of',len(v['g']),[n(q)[:90] for q in a[:2]],c[:2])
