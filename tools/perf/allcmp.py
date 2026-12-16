# Pictures at stations of every line, with everything worked out at the start (left of each pair) and with packs (right), and how much each pair differs.   python tools/perf/allcmp.py 0|on|join
import io,sys,json,glob,numpy as np
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
ST={}
for f in sorted(glob.glob('data/rail/*.json')):
    for q in json.load(open(f,encoding='utf8'))['platforms']:
        if ' station' in q.get('name',''): ST.setdefault(q['name'].split(' station')[0],[q['p'][0][0],q['p'][0][1]])
A=sys.argv[1]; N=list(ST)
if A=='join':
    L=[]; S=[]
    for n in N:
        a,b=(Image.open(f'tools/dev/ac_{m}_{n}.jpg') for m in('0','on')); d=float(np.abs(np.asarray(a.resize((160,90)),float)-np.asarray(b.resize((160,90)),float)).mean()); L.append((d,n,a,b))
    L.sort(key=lambda q:-q[0]); print([(round(d,1),n) for d,n,_,_ in L]); W=Image.new('RGB',(1920,270*8)); D=ImageDraw.Draw(W)
    for i,(d,n,a,b) in enumerate(L[:16]): x=960*(i%2); y=270*(i//2); W.paste(a.resize((480,270)),(x,y)); W.paste(b.resize((480,270)),(x+480,y)); D.text((x+6,y+6),f'{n} {d:.1f}',fill='yellow')
    W.save('tools/dev/allcmp.jpg',quality=85); sys.exit()
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',headless=True,args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']); g=b.new_page(viewport={'width':960,'height':540}); er=[]; g.on('pageerror',lambda e:er.append(str(e)[:300])); g.on('console',lambda m:er.append(m.text[:220]) if m.type in('error','warning') else 0)
    g.goto('http://localhost:8079/index.html?nomenu&packs='+A); g.wait_for_function('!!window.APP?.frame',timeout=400000); g.evaluate("(async()=>{window.SH=await import('/tools/shots.js')})()"); g.add_style_tag(content='#hud,#views,#readout,#labels,#toast,#tcard,#tlist,#panel{display:none!important}')
    for n in N:
        x,z=ST[n]; g.evaluate("([x,z])=>{const y=APP.hAt?APP.hAt(x,z):8;SH.cam([x+150,y+95,z+210],[x,y,z],2);SH.setTime(10.5,{cloud:.2,wind:.3})}",[x,z]); g.wait_for_timeout(2000)
        if A=='on': g.wait_for_function('()=>{const k=APP.packs;return !k.busy()&&!APP.ground.busy()}',timeout=90000)
        g.wait_for_timeout(3500); Image.open(io.BytesIO(g.screenshot(timeout=120000))).convert('RGB').save(f'tools/dev/ac_{A}_{n}.jpg',quality=88)
    print(A,len(N),'stations',er[:6]); b.close()
