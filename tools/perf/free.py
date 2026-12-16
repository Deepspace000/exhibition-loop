# real pictures a second, full size: python tools/perf/free.py [old folder]
import sys,os,json
from playwright.sync_api import sync_playwright
old=sys.argv[1] if sys.argv[1:] else None
V=[('indro','[-5120,60,5400],[-5035,20,5190]'),('city','[-500,120,1500],[-100,20,1100]'),('street','[60,12,900],[10,9,800]'),('roma','[-700,40,1250],[-900,12,1090]'),('riverwide','[-900,200,2600],[-300,10,1300]'),('high','[0,900,3200],[0,0,0]'),('cleveland','[23450,60,7800],[23539,8,7659]'),('ipswich','[-33000,90,16500],[-32800,20,16300]')]
M="""fly=>new Promise(R=>{const A=APP;A.autoScale=1;A.shell?.applyQuality?.();const c=A.camera.position.clone(),t=A.controls.target.clone();const d=t.clone().sub(c).setY(0).normalize();let n=-5,t0,l;const L=[];const f=()=>{const x=performance.now();if(n++<0){t0=l=x;requestAnimationFrame(f);return}L.push(x-l);l=x;if(fly){const k=(x-t0)/1000*60;A.camera.position.copy(c).addScaledVector(d,k);A.controls.target.copy(t).addScaledVector(d,k)}if(x-t0>3500){L.sort((a,b)=>a-b);R([Math.round(L.length/(x-t0)*1000),Math.round(L[L.length*0.95|0]),Math.round(L.at(-1)),A.renderer.domElement.width])}else requestAnimationFrame(f)};requestAnimationFrame(f)})"""
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',headless=True,args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--disable-frame-rate-limit','--disable-gpu-vsync','--enable-precise-memory-info']); g=b.new_page(viewport={'width':1920,'height':1080}); er=[]; g.on('pageerror',lambda e:er.append(str(e)[:200]))
    if old: g.route('**/src/*.js*',lambda r:(lambda f: r.fulfill(body=open(f,encoding='utf8').read(),content_type='text/javascript') if os.path.exists(f) else r.continue_())(os.path.join(old,r.request.url.split('/')[-1].split('?')[0])))
    import time; t=time.time(); g.goto('http://localhost:8079/index.html?nomenu'); g.wait_for_function('!!window.APP?.shell',timeout=400000); print('load',round(time.time()-t)); g.wait_for_timeout(4000); g.evaluate("(async()=>{window.SH=await import('/tools/shots.js')})()")
    for n,c in V:
        g.evaluate("c=>{const [p,t]=JSON.parse('['+c+']');SH.cam(p,t,2);SH.setTime(10.5,{cloud:.2,wind:.3})}",c); g.wait_for_timeout(22000); a=g.evaluate(M,False); f=g.evaluate(M,True); print(n,'still fps/95%/worst',a,'flying',f,flush=True)
    print('memory MB',g.evaluate('Math.round(performance.memory.usedJSHeapSize/1e6)'),g.evaluate('(()=>{const i=APP.renderer.info.memory;return [i.geometries,i.textures]})()'),er[:3]); b.close()
