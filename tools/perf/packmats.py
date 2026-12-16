import sys,json,re,collections
exec(open('tools/perf/packdiff.py').read().split('def run')[0])
J="""async()=>{const m=await import('/tools/packs_page.js');const {squaresOf}=0||{};const M=new Map(),G=new Map();const all=m.pieces(APP.scene);const un=[];
 APP.scene.traverse(o=>{if(!o.isMesh)return;const s=m.matSig(o.material);(M.get(s)||M.set(s,new Set()).get(s)).add(o.material);if(o.isInstancedMesh){const q=o.name+' '+m.geoSig(o.geometry);G.set(q,(G.get(q)||0)+1)}});
 const P=all.map(([o,c,s])=>c?[s,m.matSig(o.material),o.isInstancedMesh?o.name+' '+m.geoSig(o.geometry):'',Math.round(c.x),Math.round(c.z),o.name,JSON.stringify(o.userData).slice(0,200),o.isInstancedMesh?'':Object.entries(o.geometry.attributes).map(([k,a])=>k+':'+(a.array?.constructor.name||'gone')+a.itemSize+(a.normalized?'n':'')+(a.isInterleavedBufferAttribute?'IL':'')).join(' '),!!o.customDepthMaterial]:[s,'','',0,0,'','','',false]);
 return {M:[...M].map(([k,v])=>[k,v.size]),G:[...G],P}}"""
def run(bare):
    from playwright.sync_api import sync_playwright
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
        if not bare: g.evaluate("()=>{for(const [i,j] of [[10,4],[14,5],[18,6],[20,4],[22,5],[24,8],[25,12]])APP.squares.build(i+','+j)}")
        r=g.evaluate(J); b.close(); return r
A=run(1); B=run(0); json.dump([A,B],open('tools/perf/cards2.json','w'))
a=collections.Counter(x[0] for x in A['P']); ma=dict(A['M']); ga={x[0] for x in A['G']}; mb=dict(B['M'])
miss=collections.Counter(); amb=collections.Counter(); gm=collections.Counter(); at=collections.Counter(); ud=collections.defaultdict(collections.Counter); cd=collections.Counter()
for x in B['P']:
    if not x[1] or x[0] in a: continue
    if x[1] not in ma: miss[x[5]+' '+x[1][:150]]+=1
    elif max(ma[x[1]],mb[x[1]])>1: amb[f"{x[5]} A{ma[x[1]]} B{mb[x[1]]} "+x[1][:110]]+=1
    if x[2] and x[2] not in ga: gm[x[2]]+=1
    at[x[7]]+=1; ud[x[5]][re.sub(r'-?\d+(\.\d+)?','#',x[6])]+=1; cd[(x[5],x[8])]+=1
for t,C in (('material missing',miss),('material ambiguous',amb),('shape missing',gm),('attributes',at)): print('##',t,len(C),sum(C.values())); print('\n'.join(f'{v} {k}' for k,v in C.most_common(22)))
print('## userData'); print('; '.join(f'{k}: {dict(v.most_common(2))}' for k,v in list(ud.items())[:60])); print('depth',[k for k in cd if k[1]])
