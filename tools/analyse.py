import sys,json,math,statistics; sys.path.insert(0,'tools')
from route import *
legs=[('D','RomaP4','Central'),('D','Central','Valley'),('D','Valley','Bowen'),('U','Bowen','Exh'),('U','Exh','Roma')]
out={'legs':[]}
S1=None; pathnodes=[]
posall,adjall=build2(noCRR,services=(None,'crossover','yard','siding'))
for i,(dn,a,b) in enumerate(legs):
    if i==4:
        pos,adj=build2(noCRR,services=(None,'crossover')); na=nearest(pos,STN['Exh'],adj)
        d,p=dijk(adj,na,S1)
    else:
        pos,d,p=leg(dn,a,b)
        if i==0: S1=p[0][0]
    nodes,ways=p
    L=[(pos[n][0],pos[n][1]) for n in nodes]
    out['legs'].append({'from':a,'to':b,'length_m':round(d),'ways':ways,'nodes':nodes,'coords':L})
    pathnodes.append((nodes,ways,pos))
json.dump(out,open('data/loop_path.json','w'),separators=(',',':'))
tot=sum(l['length_m'] for l in out['legs']); print('TOTAL',tot)
# all main rail segments for track counting
segs=[]
for e in els:
    if e['type']=='way' and e['tags'].get('railway')=='rail' and e['tags'].get('service') is None and 'Cross River' not in e['tags'].get('name',''):
        g=e['geometry']
        for a,b in zip(g,g[1:]): segs.append((a['lat'],a['lon'],b['lat'],b['lon'],e['id']))
def proj(lat,lon,lat0): return ((lon)*111320*math.cos(math.radians(lat0)),lat*110574)
def tracks_at(lat,lon,hd):
    # count lateral clusters of parallel segments within 30 m
    offs=[]
    px,py=proj(lat,lon,lat)
    for a,b,c,d,w in segs:
        if abs(a-lat)>0.0006 and abs(c-lat)>0.0006: continue
        ax,ay=proj(a,b,lat);cx,cy=proj(c,d,lat)
        dx,dy=cx-ax,cy-ay;l=math.hypot(dx,dy)
        if l<0.5: continue
        t=((px-ax)*dx+(py-ay)*dy)/l**2
        if t<0 or t>1: continue
        qx,qy=ax+t*dx,ay+t*dy
        dist=math.hypot(px-qx,py-qy)
        if dist>30: continue
        ang=math.degrees(math.atan2(dx,dy))%180
        da=abs((ang-hd+90)%180-90)
        if da>25: continue
        # signed lateral offset
        nx,ny=math.cos(math.radians(hd)),-math.sin(math.radians(hd))
        offs.append((px-qx)*nx+(py-qy)*ny)
    offs.sort(); n=0;last=None
    for o in offs:
        if last is None or o-last>2.2: n+=1
        last=o
    return n
def heading(p,q):
    dx=(q[1]-p[1])*math.cos(math.radians(p[0]));dy=q[0]-p[0]
    return math.degrees(math.atan2(dx,dy))%180
secs=[]
for lg in out['legs']:
    c=lg['coords']; acc=0;res=[];nxt=0
    for p,q in zip(c,c[1:]):
        s=hav(p,q)
        while nxt<=acc+s and s>0:
            f=(nxt-acc)/s; lat=p[0]+f*(q[0]-p[0]);lon=p[1]+f*(q[1]-p[1])
            res.append((round(nxt),tracks_at(lat,lon,heading(p,q)),round(lat,5),round(lon,5))); nxt+=100
        acc+=s
    lg['tracks']=res
    cnt={}
    for r in res: cnt[r[1]]=cnt.get(r[1],0)+1
    print(lg['from'],'->',lg['to'],lg['length_m'],'tracks histogram (100m samples):',dict(sorted(cnt.items())))
    print('  profile',[r[1] for r in res])
json.dump(out,open('data/loop_path.json','w'),separators=(',',':'))
# tags along path
import collections
for lg in out['legs']:
    ways=[]; 
    for w in lg['ways']:
        if not ways or ways[-1]!=w: ways.append(w)
    print('LEG',lg['from'],lg['to'])
    for w in ways:
        t=byid[w]['tags']
        print('  ',w,t.get('name'),t.get('service'),'tun' if t.get('tunnel') else '','br' if t.get('bridge') else '',t.get('layer'),t.get('maxspeed'),t.get('electrified'),t.get('cutting'),t.get('embankment'))
