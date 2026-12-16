# what does one line cost? python tools/perf/linecost.py <number of sections kept> [who]
import sys,time,re,json
from playwright.sync_api import sync_playwright
N=int(sys.argv[1])
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',headless=True,args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--enable-precise-memory-info','--js-flags=--expose-gc']); g=b.new_page(viewport={'width':1280,'height':720}); er=[]; g.on('pageerror',lambda e:er.append(str(e)[:200])); g.on('console',lambda m:er.append(m.text[:160]) if m.type=='error' else 0)
    src=open('src/lines.js',encoding='utf8').read(); L=re.search(r"LINES = \[(.*?)\]",src).group(1).split(', '); src=src.replace(', '.join(L),', '.join(L[:N]))
    g.route('**/src/lines.js*',lambda r:r.fulfill(body=src,content_type='text/javascript')); 
    if 'bare' in sys.argv:
        def bare(r):
            n=r.request.url.split('/')[-1].split('.json')[0]
            if f"'{n}'" not in L[28:]: return r.continue_()
            q=json.load(open(f'data/lines/{n}.json',encoding='utf8'))
            for k in ('buildings','roads','areas','trees','pois','roadnodes','footbridges'): q[k]=[]
            for k in ('lanes','turn','bus','power'): q['streets'][k]={}
            for k in ('shops','signals'): q['streets'][k]=[]
            q['base']={}; r.fulfill(json=q)
        g.route('**/data/lines/*.json*',bare)
    c=g.context.new_cdp_session(g)
    t=time.time(); g.goto('http://localhost:8079/index.html?nomenu&packs='+('on' if 'packs' in sys.argv else '0')); g.wait_for_function('!!window.APP?.shell',timeout=400000); t=time.time()-t; g.wait_for_timeout(12000); g.evaluate('gc()'); h=c.send('Runtime.getHeapUsage')
    print(N,'sections load',round(t,1),{k:round(v/1e6) for k,v in h.items()},g.evaluate('Math.round(performance.memory.usedJSHeapSize/1e6)'),g.evaluate('(()=>{const S=APP.world.S;return [S.buildings.length,S.roads.length,S.areas.length,S.trees.length,APP.scene.children.length]})()'),er[:4],flush=True)
    if sys.argv[2:]:
        print(g.evaluate("""()=>{const seen=new Set(),own={};let tot=0;APP.scene.traverse(o=>{const n=(o.name||o.parent?.name||o.type).replace(/[\\d_,.-]+/g,'#')+(o.isInstancedMesh?' (inst)':'');const add=a=>{const x=a?.array||a?.data?.array;if(!x||!x.buffer||seen.has(x.buffer))return;seen.add(x.buffer);tot+=x.buffer.byteLength;own[n]=(own[n]||0)+x.buffer.byteLength};if(o.geometry){for(const k in o.geometry.attributes)add(o.geometry.attributes[k]);add(o.geometry.index)}add(o.instanceMatrix);add(o.instanceColor)});
        return ['in the scene MB '+Math.round(tot/1e6),Object.entries(own).sort((a,b)=>b[1]-a[1]).slice(0,24).map(([k,v])=>k+' '+(v/1e6).toFixed(0)).join('; ')]}"""))
    b.close()
