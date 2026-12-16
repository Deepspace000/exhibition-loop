import re
from playwright.sync_api import sync_playwright
M=re.search(r'M="""(.*?)"""',open('tools/perf/free.py').read(),re.S).group(1).replace("A.autoScale=1;A.shell?.applyQuality?.();","")
T={'as is':'','small picture':"A.renderer.setPixelRatio(.4);A.resize();",'size back':"A.autoScale=1;A.shell?.applyQuality?.();A.resize();",'no shadows':"A.__s=A.renderer.shadowMap.autoUpdate;A.sun2=[];A.scene.traverse(o=>{if(o.isDirectionalLight&&o.castShadow){A.sun2.push(o);o.castShadow=false}});",'shadows back':"A.sun2.forEach(o=>o.castShadow=true);",'no trees':"A.cull.cells.forEach(c=>c.list.forEach(o=>{if(/^green/.test(o.name)){o.__m=o.layers.mask;o.layers.mask=0}}));",'trees back':"A.cull.cells.forEach(c=>c.list.forEach(o=>{if(o.__m!==undefined)o.layers.mask=o.__m}));",'no mirror':"A.river.enabled=false;",'mirror back':"A.river.enabled=true;",'no bloom':"A.composer.passes[2].enabled=false;",'no tilt':"A.composer.passes[2].enabled=true;A.composer.passes[3].enabled=false;",'no msaa':"A.composer.passes[3].enabled=true;for(const k of ['renderTarget1','renderTarget2']){A.composer[k].samples=0;A.composer[k].dispose()}",'no ticks':"for(const k of ['renderTarget1','renderTarget2']){A.composer[k].samples=4;A.composer[k].dispose()};A.__t=A.hooks.tick.splice(0);",'nothing drawn':"A.scene.traverse(o=>{o.layers.mask=0});"}
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',headless=True,args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--disable-frame-rate-limit','--disable-gpu-vsync']); g=b.new_page(viewport={'width':1920,'height':1080})
    g.goto('http://localhost:8079/index.html?nomenu'); g.wait_for_function('!!window.APP?.shell',timeout=400000); g.wait_for_timeout(4000); g.evaluate("(async()=>{window.SH=await import('/tools/shots.js')})()")
    g.evaluate("c=>{const [p,t]=JSON.parse('['+c+']');SH.cam(p,t,2);SH.setTime(10.5,{cloud:.2,wind:.3})}",'[-500,120,1500],[-100,20,1100]'); g.wait_for_timeout(22000)
    for k,j in T.items():
        if j: g.evaluate('()=>{const A=APP;'+j+'}'); g.wait_for_timeout(600)
        print(k,g.evaluate(M,False),flush=True)
    b.close()
