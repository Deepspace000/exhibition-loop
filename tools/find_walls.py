# Finds flat upright wall faces beside the open tracks near the stations (from the running game on port 8079).  ->  data/walls_raw.json (not shipped)
import json,base64,collections
import numpy as np
from playwright.sync_api import sync_playwright
JS=r"""async PL=>{
 const S=APP.scene,G=new Map(),P=S.position.clone(),V=()=>S.position.clone(); let np=0;
 for(const R of Object.values(APP.sim.routes))for(let d=5;d<R.L-5;d+=4){if(R.tun[R.idx(d)])continue;R.pos(d,P);let b=-1,e=1e9;PL.forEach((w,i)=>{const q=Math.hypot(w[1]-P.x,w[2]-P.z);if(q<w[3]&&q<e){e=q;b=i}});if(b<0)continue;np++;const k=Math.floor(P.x/16)+','+Math.floor(P.z/16);let l=G.get(k);if(!l)G.set(k,l=[]);l.push([P.x,P.y,P.z,b])}
 const bad=/people|train|bus|green|water|river|wire|cloud|sky|kerb|road|terrain|ballast|sign|lamp|light|glass|fence|tactile|lining|crossing|label|rails|battens|boat|mast|power|steel|bird|rain|handrail|mall|shadow/i,out=[],names=[];
 const ms=[];S.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||!o.geometry?.attributes.position||o.material.transparent)return;let p=o,n='',dyn=false;while(p&&p!==S){n+=p.name+' ';if(!p.name&&p.type==='Group')dyn=true;p=p.parent}if(bad.test(n)||dyn)return;ms.push([o,n.trim()])});
 const a=V(),b=V(),c=V(),u=V(),v=V();
 for(const[o,n]of ms){const A=o.geometry.attributes.position,I=o.geometry.index,N=I?I.count:A.count,id=names.push(n)-1;o.updateMatrixWorld();
  for(let i=0;i<N;i+=3){const q=k=>I?I.getX(i+k):i+k;a.fromBufferAttribute(A,q(0)).applyMatrix4(o.matrixWorld);const gx=Math.floor(a.x/16),gz=Math.floor(a.z/16);let any=false;for(let x=-2;x<3&&!any;x++)for(let z=-2;z<3;z++)if(G.has((gx+x)+','+(gz+z))){any=true;break}if(!any)continue;
   b.fromBufferAttribute(A,q(1)).applyMatrix4(o.matrixWorld);c.fromBufferAttribute(A,q(2)).applyMatrix4(o.matrixWorld);u.subVectors(b,a);v.subVectors(c,a);u.cross(v);const L=u.length();if(L<.02||Math.abs(u.y/L)>.1)continue;out.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z,id)}}
 const B=new Uint8Array(new Float32Array(out).buffer);let s='';for(let i=0;i<B.length;i+=32768)s+=String.fromCharCode(...B.subarray(i,i+32768));
 return{t:btoa(s),names,tr:[...G.values()].flat()}}"""
PL=[["RS",-650,1180,420],["C",-60,1180,160],["FV",690,90,170],["BH",1043,-1054,520],["MY",1300,-1900,700],["EX",200,-1300,450],["NM",-400,300,600],["SB",-920,1900,330],["SBE",-853,2207,330],["SBK",-700,2600,500],["AL",1353,-2896,450],["WW",1500,-3700,480],["EJ",2230,-4380,420],["CF",3025,-4089,320],["HE",3560,-3590,300],["AS",3900,-2900,300],["DB",4429,-2651,320]]
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',headless=True,args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']); g=b.new_page(); g.goto('http://localhost:8079/index.html?nomenu'); g.wait_for_function('!!window.APP?.shell',timeout=250000); g.evaluate('APP.renderer.setAnimationLoop(null)'); r=g.evaluate(JS,PL); b.close()
T=np.frombuffer(base64.b64decode(r['t']),np.float32).reshape(-1,10); names=r['names']; tr=np.array(r['tr']); print('triangles',len(T),'track points',len(tr))
A,B,C=T[:,:3].astype(float),T[:,3:6].astype(float),T[:,6:9].astype(float); N=np.cross(B-A,C-A); N/=np.linalg.norm(N,axis=1)[:,None]
ang=np.round(np.degrees(np.arctan2(N[:,2],N[:,0]))/2).astype(int)%180; th=np.radians(ang*2); off=A[:,0]*np.cos(th)+A[:,2]*np.sin(th)
key=collections.defaultdict(list)
cx=(A+B+C)/3
for i in range(len(T)): key[(ang[i],round(off[i]/.25),int(cx[i,0]//60),int(cx[i,2]//60))].append(i)
R=.25; out=[]
for (an,of,_,_),L in key.items():
    n=np.array([np.cos(np.radians(an*2)),np.sin(np.radians(an*2))]); a=np.array([-n[1],n[0]]); L=np.array(L); P=np.stack([A[L],B[L],C[L]],1); U=P[:,:,0]*a[0]+P[:,:,2]*a[1]; Y=P[:,:,1]; d=(P[:,:,0]*n[0]+P[:,:,2]*n[1]).mean()
    u0,u1,y0,y1=U.min(),U.max(),Y.min(),Y.max()
    if u1-u0<1.8 or y1-y0<1.2: continue
    w=int((u1-u0)/R)+1; h=min(60,int((y1-y0)/R)+1); M=np.full((h,w),-1)
    gu=u0+(np.arange(w)+.5)*R; gy=y0+(np.arange(h)+.5)*R
    for k in range(len(L)):
        i0=max(0,int((U[k].min()-u0)/R)); i1=min(w,int((U[k].max()-u0)/R)+2); j0=max(0,int((Y[k].min()-y0)/R)); j1=min(h,int((Y[k].max()-y0)/R)+2)
        if i1<=i0 or j1<=j0: continue
        uu,yy=np.meshgrid(gu[i0:i1],gy[j0:j1]); s=[]
        for q in range(3):
            e=(q+1)%3; s.append((U[k,e]-U[k,q])*(yy-Y[k,q])-(Y[k,e]-Y[k,q])*(uu-U[k,q]))
        s=np.array(s); ins=(s>=-1e-6).all(0)|(s<=1e-6).all(0); M[j0:j1,i0:i1][ins]=int(T[L[k],9])
    # nearest track: which side and how high
    used=np.zeros(w,bool)
    for st in range(0,w-7,4):
        if used[st]: continue
        m=gu[min(w-1,st+6)]; x,z=n*d+a*m; D=np.hypot(tr[:,0]-x,tr[:,2]-z); t=tr[D.argmin()]; dist=D.min()
        if dist<2.2 or dist>17 or ((t[0]-x)*n[0]+(t[2]-z)*n[1])<1.5: continue
        lo=max(0,int((t[1]-1.2-y0)/R)); hi=min(h,int((t[1]+5.2-y0)/R))
        if hi-lo<5: continue
        col=M[lo:hi]>=0; best=None
        for H in (14,11,8,5):
            for j in range(0,hi-lo-H+1,2):
                e=st
                while e<w and e-st<56 and col[j:j+H,e].all() and not used[e]: e+=1
                W=e-st
                if W>=7 and (best is None or W*H>best[0]): best=(W*H,j,H,W)
        if not best: continue
        _,j,H,W=best; used[st:st+W]=True; um=u0+(st+W/2)*R; ym=y0+(lo+j+H/2)*R; nm=names[M[lo+j+H//2,st+W//2]]
        out.append([round(n[0]*d+a[0]*um,2),round(ym,2),round(n[1]*d+a[1]*um,2),round(n[0],4),round(n[1],4),round(W*R,2),round(H*R,2),PL[int(t[3])][0],round(dist,1),nm])
print(len(out),collections.Counter(q[7] for q in out)); print(collections.Counter(q[9] for q in out).most_common(25)); json.dump(out,open('data/walls_raw.json','w'))
