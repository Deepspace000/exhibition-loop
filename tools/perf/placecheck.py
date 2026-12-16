# Walls, road heights and nearest streets at many points round the Cleveland line's stations, with and without suburb packs.   python tools/perf/placecheck.py 0 ; ... on ; ... cmp
import sys,json,time,glob
from playwright.sync_api import sync_playwright
A=sys.argv[1]; F='tools/dev/place_%s.json'
if A=='cmp':
    a,b=(json.load(open(F%m)) for m in('0','on')); n=0; bad={'wall':0,'deck':0,'street':0,'park':0}; ex={k:[] for k in bad}
    for s in a:
        for p,q in zip(a[s],b[s]):
            n+=1
            for i,k in ((2,'wall'),(5,'park')):
                if p[i]!=q[i]: bad[k]+=1; ex[k].append((s,p[:2],p[i],q[i]))
            if (p[3] is None)!=(q[3] is None) or p[3] is not None and abs(p[3]-q[3])>.05: bad['deck']+=1; ex['deck'].append((s,p[:2],p[3],q[3]))
            if (p[4] is None)!=(q[4] is None) or p[4] is not None and abs(p[4]-q[4])>.15: bad['street']+=1; ex['street'].append((s,p[:2],p[4],q[4]))
    print(n,'points; differ',bad); [print(k,v[:6]) for k,v in ex.items() if v]; sys.exit()
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',headless=True,args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']); g=b.new_page(viewport={'width':640,'height':360}); er=[]; g.on('pageerror',lambda e:er.append(str(e)[:300]))
    g.goto('http://localhost:8079/index.html?nomenu&packs='+A); g.wait_for_function('!!window.APP?.frame',timeout=300000); g.evaluate("""(async()=>{window.SH=await import('/tools/shots.js');const u=n=>performance.getEntriesByType('resource').map(r=>r.name).find(u=>u.includes('/src/'+n+'.js'));window.NB=await import(u('nearby'));window.WD=await import(u('world'));window.BG=NB.buildingGrid(APP.world.S);window.SG=NB.streetGrid(APP.world.S)})()""")
    ST={}; [ST.setdefault(q['name'].split(' station')[0],[q['p'][0][0],q['p'][0][1]]) for f in glob.glob('data/rail/*.json') for q in json.load(open(f))['platforms'] if ' station' in q.get('name','')]; print(ST); R={}
    for n,c in ST.items():
        g.evaluate("([x,z])=>SH.cam([x,260,z+300],[x,0,z],2)",c); g.wait_for_timeout(1500)
        if A=='on': (g.wait_for_timeout(4000),g.wait_for_function('()=>!APP.packs.busy()',timeout=90000))
        g.wait_for_timeout(2500)
        R[n]=g.evaluate("""([X,Z])=>{let s=7;const r=()=>(s=s*16807%2147483647)/2147483647,o=[];for(let i=0;i<1500;i++){const x=X+(r()-.5)*1100,z=Z+(r()-.5)*1100,y=WD.hAt(x,z),a=SG(x,z),b=NB.more.street(x,z),m=!a||b&&b.d<a.d?b:a,d=WD.deckAt(x,z,y);o.push([+x.toFixed(1),+z.toFixed(1),!!BG.at(x,z)||NB.more.inside(x,z),d===null?null:+d.toFixed(3),m&&m.d<14?+m.d.toFixed(2):null,APP.green.inPark(x,z)])}return o}""",c)
    json.dump(R,open(F%A,'w')); print({k:len(v) for k,v in R.items()},er[:5]); b.close()
