from playwright.sync_api import sync_playwright
import collections,re,sys
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',headless=True,args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--js-flags=--expose-gc','--enable-precise-memory-info']); g=b.new_page(viewport={'width':1600,'height':900}); c=g.context.new_cdp_session(g)
    c.send('HeapProfiler.enable'); c.send('HeapProfiler.startSampling',{'samplingInterval':262144}); g.goto('http://localhost:8079/index.html?nomenu'); g.wait_for_function('!!window.APP?.shell',timeout=280000); g.wait_for_timeout(5000); g.evaluate('gc()')
    P=c.send('HeapProfiler.getSamplingProfile')['profile']['head']; S=collections.Counter(); O=collections.Counter()
    def walk(n,own):
        st=[(n,'')]
        while st:
            n,own=st.pop(); f=n['callFrame']; u=f['url'].split('/')[-1].split('?')[0]; k=f"{u}:{f['lineNumber']+1} {f['functionName']}"
            if u.endswith('.js') and 'three' not in u and 'Utils' not in u: own=k
            S[k]+=n['selfSize']; O[own or k]+=n['selfSize']
            for q in n['children']: st.append((q,own))
    walk(P,''); print('total',sum(S.values())/1e6)
    for k,v in O.most_common(45): print(round(v/1e6,1),k)
    print(g.evaluate('Math.round(performance.memory.usedJSHeapSize/1e6)')); b.close()
