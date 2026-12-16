import base64,io
from PIL import Image
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',headless=True,args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']); g=b.new_page(viewport={'width':1280,'height':720}); er=[]; g.on('pageerror',lambda e:er.append(str(e)[:300])); g.on('console',lambda m:er.append(m.text[:300]) if m.type=='error' else 0)
    g.goto('http://localhost:8079/index.html?nomenu'); g.wait_for_function('!!window.APP?.shell',timeout=400000); g.wait_for_timeout(4000); g.evaluate("(async()=>{window.SH=await import('/tools/shots.js')})()"); S=[]
    def pic(n): S.append((n,Image.open(io.BytesIO(g.screenshot(timeout=120000))).convert('RGB')))
    cam=lambda c,h=10.5:g.evaluate("([c,h])=>{const [p,t]=JSON.parse('['+c+']');SH.cam(p,t,2);SH.setTime(h,{cloud:.2,wind:.3})}",[c,h])
    cam('[-4300,160,2200],[-4650,60,1200]'); g.wait_for_timeout(20000); pic('bardon')
    cam('[-5120,60,5400],[-5035,20,5190]'); g.wait_for_timeout(9000); h0=g.evaluate('APP.river.hidden()')
    cam('[-900,200,2600],[-300,10,1300]'); g.wait_for_timeout(700); pic('water'); print('hidden before',h0,'after',g.evaluate('APP.river.hidden()'))
    print(g.evaluate("()=>{const V=APP.views;return [Object.keys(V||{}),Object.keys(APP.ride||{})]}"))
    for m in ('walk','cab'):
        try: print(m,g.evaluate("m=>{const T=APP.sim.trains.find(t=>t.v>5)||APP.sim.trains[0];if(m==='cab')APP.follow=T;APP.views.set(m);return APP.views.mode||APP.views.now}",m)); g.wait_for_timeout(7000); pic(m)
        except Exception as e: print(m,str(e)[:200])
    g.evaluate("()=>APP.views.set('orbit')"); g.evaluate("()=>{APP.follow=null}"); cam('[0,12000,9000],[0,0,0]'); g.wait_for_timeout(6000); pic('12km')
    cam('[-100,60,2300],[0,10,1500]',20.5); g.wait_for_timeout(8000); pic('night river')
    W=Image.new('RGB',(1280,360*3)); [W.paste(im.resize((640,360)),((i%2)*640,(i//2)*360)) for i,(n,im) in enumerate(S)]; W.save('tools/perf/modes.jpg',quality=88); print([n for n,_ in S],er[:5]); b.close()
