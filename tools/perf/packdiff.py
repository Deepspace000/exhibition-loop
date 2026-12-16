import sys,json,re,collections
from playwright.sync_api import sync_playwright
L=re.findall(r"'(\w+)'",re.search(r"LINES = \[(.*?)\]",open('src/lines.js',encoding='utf8').read()).group(1)); P=set(L[28:])
def run(bare):
    with sync_playwright() as p:
        b=p.chromium.launch(channel='chrome',headless=True,args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']); g=b.new_page(viewport={'width':800,'height':450})
        def f(r):
            n=r.request.url.split('/')[-1].split('.json')[0]
            if n not in P: return r.continue_()
            q=json.load(open(f'data/lines/{n}.json',encoding='utf8'))
            for k in ('buildings','roads','areas','trees','pois','roadnodes','footbridges'): q[k]=[]
            for k in ('lanes','turn','bus','power'): q['streets'][k]={}
            for k in ('shops','signals'): q['streets'][k]=[]
            q['base']={}; r.fulfill(json=q)
        if bare: g.route('**/data/lines/*.json*',f)
        g.goto('http://localhost:8079/index.html?nomenu&keep&packs=0'); g.wait_for_function('!!window.APP?.shell',timeout=400000)
        r=g.evaluate("(async()=>{const m=await import('/tools/packs_page.js');return m.cards(APP.scene)})()"); b.close(); return r
A=run(1); B=run(0); json.dump([A,B],open('tools/perf/cards.json','w'))
a=collections.Counter(x[0] for x in A); b=collections.Counter(x[0] for x in B)
more=b-a; less=a-b; W={x[0]:x for x in A+B}
def show(C,t):
    n=collections.defaultdict(lambda:[0,0,0]); 
    for s,c in C.items():
        w=W[s]; k=s.split(' I')[0] if ' I' in s else s.split(' M')[0]; i=2 if w[1] is None else 0 if w[1][0]>3500 or w[1][1]>4000 else 1; n[k][i]+=c
    print(t,sum(C.values()),'[in the east/south, elsewhere, no place]'); print('; '.join(f'{k} {v}' for k,v in sorted(n.items(),key=lambda q:-q[1][1]*1000-q[1][0])[:70]))
print(len(A),len(B)); show(more,'only in full'); show(less,'only in railway version')
