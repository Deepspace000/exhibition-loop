# which functions of the game take the time of the start: python tools/perf/bootprof.py
import collections
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',headless=True,args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']); g=b.new_page(viewport={'width':1280,'height':720}); c=g.context.new_cdp_session(g); c.send('Profiler.enable'); c.send('Profiler.setSamplingInterval',{'interval':2000}); c.send('Profiler.start')
    g.goto('http://localhost:8079/index.html?nomenu'); g.wait_for_function('!!window.APP?.shell',timeout=400000); P=c.send('Profiler.stop')['profile']
    nn={n['id']:n for n in P['nodes']}; par={q:n['id'] for n in P['nodes'] for q in n.get('children',[])}; T=collections.Counter(); F=collections.Counter(); tot=0
    def nm(i): f=nn[i]['callFrame']; return f"{f['functionName'] or '?'} {f['url'].split('/')[-1].split('?')[0]}:{f['lineNumber']+1}"
    for s,d in zip(P['samples'],P['timeDeltas']):
        j=s; seen=set(); top=None
        if nm(s).startswith('(idle)'): T['idle']+=d; continue
        tot+=d
        while j:
            q=nm(j)
            if 'three' not in q and '.js' in q and q not in seen: seen.add(q); T[q]+=d; top=top or q
            j=par.get(j)
        F[(top or nm(s)).split(' ')[-1].split(':')[0]]+=d
    print('busy s',round(tot/1e6,1)); print('files:', '; '.join(f"{k} {v/1e6:.1f}" for k,v in F.most_common(26))); print('incl:','; '.join(f"{k} {v/1e6:.1f}" for k,v in T.most_common(60))); b.close()
