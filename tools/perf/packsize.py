import sys,json
from playwright.sync_api import sync_playwright
M="""async()=>{
const z=async u8=>{const s=new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate-raw'));return new Uint8Array(await new Response(s).arrayBuffer()).length};
const SQ=800,key=(x,z)=>Math.floor(x/SQ)+','+Math.floor(z/SQ);const by={},kinds={};
const V=new Map();
for(const o of APP.scene.children){if(!(o.userData.still||o.userData.sq)||!o.isMesh||o.name==='green-far')continue;const s=o.isInstancedMesh?o.boundingSphere:(o.geometry.boundingSphere||(o.geometry.computeBoundingSphere(),o.geometry.boundingSphere));if(!s)continue;const x=s.center.x+o.position.x,zz=s.center.z+o.position.z;if(x<15000||x>23000||zz<-1000||zz>9000)continue;const k=o.userData.sq||key(x,zz);(by[k]||(by[k]=[])).push(o)}
const out={};let n=0;
for(const k in by){n++;for(const o of by[k]){const nm=o.name||'(none)';const q=kinds[nm]||(kinds[nm]={n:0,v:0,i:0,raw:0,z:0});q.n++;
 if(o.isInstancedMesh){const a=o.instanceMatrix.array,c=o.count,u=new Int16Array(c*8);for(let i=0;i<c;i++){const e=a.subarray(i*16,i*16+16);const sx=Math.hypot(e[0],e[1],e[2]),sy=Math.hypot(e[4],e[5],e[6]);u[i]=(e[12]%800)*40;u[c+i]=e[13]*40;u[2*c+i]=(e[14]%800)*40;u[3*c+i]=Math.atan2(e[8],e[0])*10000;u[4*c+i]=sx*1000;u[5*c+i]=sy*1000;if(o.instanceColor)u[6*c+i]=o.instanceColor.array[i*3]*255|((o.instanceColor.array[i*3+1]*255)<<8)}
  q.v+=c;q.raw+=u.byteLength;q.z+=await z(new Uint8Array(u.buffer));continue}
 const g=o.geometry,ix=g.index?.array,P=g.attributes.position;if(!P.array){q.gone=(q.gone||0)+1;continue}
 const use=new Map(),I=[];const cnt=ix?ix.length:P.count;for(let i=0;i<cnt;i++){const a=ix?ix[i]:i;let b=use.get(a);if(b===undefined){b=use.size;use.set(a,b)}I.push(b)}
 const nV=use.size,A=[...use.keys()];const parts=[];for(const [an,at] of Object.entries(g.attributes)){const it=at.itemSize;for(let j=0;j<it;j++){const u=an==='position'?new Int16Array(nV):an==='normal'||an==='color'?new Int8Array(nV):new Int16Array(nV);let p=0;A.forEach((a,m)=>{let v=at.getComponent(a,j);let w=an==='position'?Math.round((j===1?v:((v%800)))*40):an==='normal'?Math.round(v*127):an==='color'?Math.round(v*255):Math.round(v*500);u[m]=w-p;p=w});parts.push(new Uint8Array(u.buffer))}}
 const d=new Int32Array(I.length);let p=0;I.forEach((b,m)=>{d[m]=b-p;p=b});parts.push(new Uint8Array(d.buffer));const T=parts.reduce((a,b)=>a+b.length,0),B=new Uint8Array(T);let w=0;for(const x of parts){B.set(x,w);w+=x.length}
 q.v+=nV;q.i+=I.length;q.raw+=T;q.z+=await z(B)}}
let Z=0,R=0;for(const k in kinds){Z+=kinds[k].z;R+=kinds[k].raw}
return {squares:n,lazy:Object.keys(by).filter(k=>by[k].some(o=>o.name==='buildings-main')).length,MB:+(Z/1e6).toFixed(2),raw:+(R/1e6).toFixed(1),top:Object.entries(kinds).sort((a,b)=>b[1].z-a[1].z).slice(0,30).map(([k,q])=>`${k} n${q.n} v${q.v} i${q.i} raw${(q.raw/1e3).toFixed(0)}k z${(q.z/1e3).toFixed(0)}k${q.gone?' GONE'+q.gone:''}`)}}"""
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',headless=True,args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']); g=b.new_page(viewport={'width':1280,'height':720})
    g.goto('http://localhost:8079/index.html?nomenu&keep&packs=0'); g.wait_for_function('!!window.APP?.shell',timeout=400000); g.wait_for_timeout(4000); g.evaluate("(async()=>{window.SH=await import('/tools/shots.js');SH.cam([19000,300,5000],[19300,10,4300],2)})()"); g.wait_for_timeout(40000)
    r=g.evaluate(M); print(r['squares'],r['lazy'],r['MB'],r['raw']); print('\n'.join(r['top'])); b.close()
