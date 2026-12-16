# What lives in the packed suburbs, compared with the world that is worked out at the start: numbers near a few places, and pictures from street height.   python tools/perf/lifecheck.py 0|on ; python tools/perf/lifecheck.py join
import io,sys,time,json
from PIL import Image
from playwright.sync_api import sync_playwright
V=[('coorparoo','[4300,60,4000],[4000,10,3600]',8.2),('cannon hill','[9100,45,1950],[8900,10,1700]',12.5),('wynnum','[18400,50,900],[18200,5,700]',15.5),('manly','[19450,40,3100],[19700,5,2900]',10.5),('cleveland','[23450,40,7800],[23539,8,7659]',10.5),('cleveland night','[23450,40,7800],[23539,8,7659]',20.5),('coorparoo night','[4300,60,4000],[4000,10,3600]',19.5),('wellington pt','[22900,60,4700],[22700,5,4500]',16.5)]
N="""([x,z])=>{const T=APP.life.traffic,P=APP.life.people,d=(a,b,r)=>Math.hypot(a-x,b-z)<r,W=APP.walkCheck;let y=0;
 return {vehicles:T.veh.filter(v=>d(v.x,v.z,900)).length,buses:T.veh.filter(v=>v.bus&&d(v.x,v.z,900)).length,allVeh:T.veh.length,walkers:P.walkers.filter(w=>d(w.p.pts[0][0],w.p.pts[0][1],900)).length,allWalkers:P.walkers.length,standing:P.standing.filter(w=>d(w[0],w[2],900)).length,junctions:APP.roadsigns.junctions.length,wires:(()=>{let s=0;APP.power.tiles?.forEach(t=>s+=t.W.length/7);return s})(),streets:APP.roadsNear?APP.roadsNear(x,z,300).length:-1,ibis:APP.green.ibis.filter(w=>d(w.x,w.z,900)).length,lampPages:APP.lamps.lamps}}"""
A=sys.argv[1]
if A=='join':
    W=Image.new('RGB',(1920,540*8)); [W.paste(Image.open(f'tools/dev/lc_{m}_{j}.png'),(0 if m=='0' else 960,540*j)) for m in ('0','on') for j in range(8)]
    W.crop((0,0,1920,2160)).save('tools/dev/life1.jpg',quality=85); W.crop((0,2160,1920,4320)).save('tools/dev/life2.jpg',quality=85); sys.exit()
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',headless=True,args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']); g=b.new_page(viewport={'width':1920,'height':1080}); er=[]; g.on('pageerror',lambda e:er.append(str(e)[:400])); g.on('console',lambda m:er.append(m.text[:300]) if m.type in('error','warning') else 0)
    t=time.time(); g.goto('http://localhost:8079/index.html?nomenu&packs='+A); g.wait_for_function('!!window.APP?.shell',timeout=300000); print(A,'start',round(time.time()-t,1),'s',flush=True); g.wait_for_timeout(8000); print(er[:6],flush=True); g.evaluate("(async()=>{window.SH=await import('/tools/shots.js')})()"); g.add_style_tag(content='#hud,#views,#readout,#labels,#toast,#tcard,#tlist,#panel{display:none!important}')
    for i,(n,c,h) in enumerate(V):
        g.evaluate("([c,h])=>{const [p,t]=JSON.parse('['+c+']');SH.cam(p,t,2);SH.setTime(h,{cloud:.2,wind:.3})}",[c,h]); g.wait_for_timeout(2500)
        if A=='on': g.wait_for_function('()=>{const k=APP.packs;return !k.busy()&&!APP.ground.busy()}',timeout=90000)
        g.wait_for_timeout(12000); t=json.loads('['+c+']')[1]; print(n,json.dumps(g.evaluate(N,[t[0],t[2]])),flush=True); Image.open(io.BytesIO(g.screenshot(timeout=120000))).convert('RGB').resize((960,540)).save(f'tools/dev/lc_{A}_{i}.png')
    if A=='on': print(g.evaluate("(()=>{const k=APP.packs,l=APP.packLife;return {packs:k.loaded,failed:k.failed,worst:k.worst,life:l.loaded,lifeFailed:l.failed,lifeWorst:l.worst}})()"))
    print('errors',len(er),er[:8]); b.close()
