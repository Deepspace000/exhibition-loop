# Models made of several parts (groups) on the Cleveland line: which are in the full world and not in the world with packs?   python tools/perf/packgroups.py
import json, sys; MODE = sys.argv[1] if len(sys.argv) > 1 else 'on'
from playwright.sync_api import sync_playwright
JS = """()=>{const R={};const L=[...APP.scene.children,...(APP.scene.children.find(o=>o.name==='stations')?.children||[])];for(const o of L){if(o.parent!==APP.scene&&o.isMesh&&!o.geometry.attributes.position)continue;if(o.parent===APP.scene&&o.isMesh&&!o.children.length||o.isLight||o.isCamera)continue;let n=0,t=0,x=0,z=0;const P=o.position.clone();o.updateWorldMatrix(true,true);o.traverse(q=>{if(!q.isMesh||!q.geometry.attributes.position)return;n++;const c=q.isInstancedMesh?q.count:1;t+=(q.geometry.index?q.geometry.index.count:q.geometry.attributes.position.count)/3*c;if(!q.geometry.boundingSphere)q.geometry.computeBoundingSphere();P.copy(q.geometry.boundingSphere.center).applyMatrix4(q.matrixWorld);if(isFinite(P.x)){x+=P.x;z+=P.z}});if(!n)continue;const k=(o.name||o.type)+'|'+n+'|'+Math.round(t)+'|'+Math.round(x/n/20)+','+Math.round(z/n/20);R[k]=(R[k]||0)+1}return R}"""
W = {}
with sync_playwright() as p:
    for m in ('0', MODE):
        b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']); g = b.new_page(viewport={'width': 1280, 'height': 720}); g.set_default_timeout(60000)
        g.goto('http://localhost:8079/index.html?nomenu&packs=' + m); g.wait_for_function('!!window.APP?.shell', timeout=400000); g.wait_for_timeout(20000); W[m] = g.evaluate(JS); b.close()
        print(m, 'groups', sum(W[m].values()), flush=True)
for a, c, t in (('0', MODE, 'only in the full world'), (MODE, '0', 'only with packs')):
    L = [k for k, n in W[a].items() if n > W[c].get(k, 0)]; print(t, len(L)); [print('  ', k) for k in sorted(L)[:120]]
