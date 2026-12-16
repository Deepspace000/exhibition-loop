# The same places with everything worked out at the start (left) and with suburb packs (right): pictures, start time, memory, real frames a second.   python tools/perf/packcmp.py 0|on pics|fps ; python tools/perf/packcmp.py join
import base64,io,sys,re,time
from PIL import Image
from playwright.sync_api import sync_playwright
M=re.search(r'M="""(.*?)"""',open('tools/perf/free.py',encoding='utf8').read(),re.S).group(1)
V=[('boggo','[200,400,4900],[200,0,3700]',10.5),('coorparoo','[4300,180,4300],[4000,10,3600]',10.5),('cannon hill','[9300,140,2300],[8900,10,1700]',10.5),('manly','[19300,200,3600],[19700,5,2900]',10.5),('cleveland','[23450,60,7800],[23539,8,7659]',10.5),('cleveland high','[23000,900,9800],[23300,0,7200]',10.5),('cleveland night','[23450,60,7800],[23539,8,7659]',20.5),('street','[4050,9,3700],[3950,6,3600]',10.5)]
S={}; A=sys.argv[1]; PIC=sys.argv[2:]==['pics']; F=0
if A=='join':
    for part in (0,4):
        W=Image.new('RGB',(1920,540*4)); [W.paste(Image.open(f'tools/dev/pc_{m}_{part+j}.png'),(0 if m=='0' else 960,540*j)) for m in ('0','on') for j in range(4)]; W.save(f'tools/dev/packcmp{part//4+1}.jpg',quality=85)
    sys.exit()
with sync_playwright() as p:
    for mode in (A,):
        b=p.chromium.launch(channel='chrome',headless=True,args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--enable-precise-memory-info','--js-flags=--expose-gc']+([] if PIC else ['--disable-frame-rate-limit','--disable-gpu-vsync'])); g=b.new_page(viewport={'width':1920,'height':1080}); er=[]; g.on('pageerror',lambda e:er.append(str(e)[:300])); g.on('console',lambda m:er.append(m.text[:220]) if m.type in('error','warning') else 0)
        t=time.time(); g.goto('http://localhost:8079/index.html?nomenu&packs='+mode); g.wait_for_function('!!window.APP?.shell',timeout=400000); print('packs',mode,'start',round(time.time()-t,1),'s'); g.wait_for_timeout(12000); g.evaluate('gc()'); print('memory MB',g.evaluate('Math.round(performance.memory.usedJSHeapSize/1e6)'),flush=True); g.evaluate("(async()=>{window.SH=await import('/tools/shots.js')})()"); g.add_style_tag(content='#hud,#views,#readout,#labels,#toast,#tcard,#tlist,#panel{display:none!important}')
        for i,(n,c,h) in enumerate(V):
            if i<F: continue
            g.evaluate("([c,h])=>{const [p,t]=JSON.parse('['+c+']');SH.cam(p,t,2);SH.setTime(h,{cloud:.2,wind:.3})}",[c,h]); t=time.time(); g.wait_for_timeout(2500)
            if mode=='on': g.wait_for_function('()=>{const k=APP.packs;return !k.busy()&&!APP.ground.busy()}',timeout=90000)
            w=time.time()-t; g.wait_for_timeout(9000 if PIC else 12000)
            if PIC: Image.open(io.BytesIO(g.screenshot(timeout=120000))).convert('RGB').resize((960,540)).save(f'tools/dev/pc_{mode}_{i}.png'); continue
            print(n,'near squares ready',round(w,1),'s fps/95%/worst still',g.evaluate(M,False),'flying',g.evaluate(M,True),flush=True)
        g.evaluate('gc()'); print('memory MB',g.evaluate('Math.round(performance.memory.usedJSHeapSize/1e6)'),g.evaluate("(()=>{const k=APP.packs;return k?{loaded:k.loaded,total:k.total,failed:k.failed,worst:k.worst,MB:k.bytes/1e6}:null})()"),er[:8]); b.close()
