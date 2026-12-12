# data/streets.json: lanes, turn arrows, bus lanes, shops and which streets have overhead power, keyed by the road's place in scene.json.
# Sources: OpenStreetMap (lanes, shops, signals), Brisbane City Council open data (signal sites). The power company's map is only looked at to see
# which streets have overhead wires and on which side; no pole position from it is kept (the game sets out its own poles).
import json,math,collections
S=json.load(open('data/scene.json',encoding='utf8'));M=S['meta'];RD=S['roads']
kx=111320*math.cos(math.radians(27.455))
fx=lambda lo,la:((lo-M['lon0'])*kx,-(la-M['lat0'])*KZ)
KZ=110574
def load(p):
    try:d=json.load(open(p,encoding='utf8'));return d['elements']
    except Exception as e:print(p,e);return []
ways={}
for p in('data/roads.json','data/tip/roads.json','data/streets/osm_streets.json'):
    for e in load(p):
        if e['type']=='way' and e.get('tags',{}).get('highway') and 'geometry' in e: ways[e['id']]=e
# find the projection by trying the scene's own points
def proj(kx,kz):
    E={}
    for w in ways.values():
        g=[(round((q['lon']-M['lon0'])*kx),round(-(q['lat']-M['lat0'])*kz)) for q in w['geometry'] if q]
        for a in g: E.setdefault(a,[]).append(w['id'])
    return E
best=None
for a in(111320*math.cos(math.radians(27.455)),98780,111194.9*math.cos(math.radians(27.455)),111412.84*math.cos(math.radians(27.455))-93.5*math.cos(math.radians(82.365))):
    for b in(110574,110750,111320,111194.9,111132.954-559.822*math.cos(math.radians(54.91))):
        E=proj(a,b);n=sum((round(q[0]),round(q[1])) in E for r in RD[::40] for q in r['p'])
        if not best or n>best[0]:best=(n,a,b,E)
print('projection',best[:3],sum(len(r['p']) for r in RD[::40]));_,kx,KZ,E=best
near=lambda q:[w for dx in(0,1,-1) for dz in(0,1,-1) for w in E.get((round(q[0])+dx,round(q[1])+dz),())]
tag=[None]*len(RD)
for i,r in enumerate(RD):
    if r['k'] in('footway','path','steps','cycleway','pedestrian','track','corridor'):continue
    c=collections.Counter()
    for q in r['p']:
        for w in set(near(q)):
            t=ways[w]['tags']
            if t['highway']==r['k'] and (t.get('name')==r.get('n') or not r.get('n')):c[w]+=1
    if c: tag[i]=ways[c.most_common(1)[0][0]]
print('roads tagged',sum(t is not None for t in tag),'of',sum(r['k'] not in('footway','path','steps','cycleway','pedestrian','track','corridor') for r in RD))
lanes={};turn={};bus={};I=lambda v:int(v) if v and v.isdigit() else None
for i,r in enumerate(RD):
    w=tag[i]
    if not w:continue
    t=w['tags'];n=I(t.get('lanes'));f=I(t.get('lanes:forward'));b=I(t.get('lanes:backward'));c=I(t.get('lanes:both_ways')) or 0
    g=w['geometry'];p0=(round((g[0]['lon']-M['lon0'])*kx),round(-(g[0]['lat']-M['lat0'])*KZ))
    ow=bool(r.get('ow'));rev=t.get('oneway')=='-1'
    if n is None and f is None:
        if t.get('lane_markings')=='no' : lanes[i]=[0,0,0]
        continue
    if ow: f,b,c=n or f or 1,0,0
    else:
        if f is None and b is None:
            f=(n+1)//2;b=n-f if n>1 else 0
        elif f is None:f=n-b-c if n else b
        elif b is None:b=n-f-c if n else f
    if t.get('lane_markings')=='no':f=b=c=0
    lanes[i]=[f,max(b,0),c]
    T={}
    for k,kk in(('turn:lanes','f' if ow else None),('turn:lanes:forward','f'),('turn:lanes:backward','b')):
        if t.get(k) and kk:T[kk]=t[k]
    if T:turn[i]=T
    L=[]
    for k in('bus:lanes','psv:lanes','bus:lanes:forward','psv:lanes:forward'):
        if t.get(k):L=[j for j,x in enumerate(t[k].split('|')) if x=='designated']
    if L:bus[i]=L
print('lanes',len(lanes),'turn',len(turn),'bus',len(bus))
# ---- overhead power by street
G=collections.defaultdict(list)
for i,r in enumerate(RD):
    if r['k'] in('footway','path','steps','cycleway','pedestrian','track','corridor') or r.get('br') or r.get('layer',0)<0 or r['k'].startswith('motorway'):continue
    s=0
    for a,b in zip(r['p'],r['p'][1:]):
        d=math.dist(a,b)
        for k in range(int(d//6)+1):
            f=min(1,k*6/d) if d else 0;q=(a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f);G[int(q[0]//16),int(q[1]//16)].append((q,i,s+d*f,((b[0]-a[0])/(d or 1),(b[1]-a[1])/(d or 1))))
        s+=d
pw=lambda lo,la:((lo-M['lon0'])*kx,-(la-M['lat0'])*KZ)
def segs(p):
    o=collections.defaultdict(list)
    for f in json.load(open(p))['features']:
        for P in f['geometry']['paths']:
            P=[pw(*q[:2]) for q in P]
            for a,b in zip(P,P[1:]):
                d=math.dist(a,b)
                for k in range(int(d//3)+1):q=(a[0]+(b[0]-a[0])*min(1,k*3/(d or 1)),a[1]+(b[1]-a[1])*min(1,k*3/(d or 1)));o[int(q[0]//8),int(q[1]//8)].append(q)
    return o
def hit(o,q,r):
    i,j=int(q[0]//8),int(q[1]//8);return any(math.dist(q,u)<r for a in(-1,0,1) for b in(-1,0,1) for u in o.get((i+a,j+b),()))
hv=segs('data/streets/energex_10.json');lv=segs('data/streets/energex_12.json')
run=collections.defaultdict(list);used=0
for f in json.load(open('data/streets/energex_2.json'))['features']:
    q=pw(f['attributes']['LON'],f['attributes']['LAT']);H=hit(hv,q,5)
    if not(H or hit(lv,q,5)):continue
    i,j=int(q[0]//16),int(q[1]//16);B=min((((math.dist(q,u[0])+(3 if RD[u[1]]['k']=='service' else 0)),u) for a in(-1,0,1) for b in(-1,0,1) for u in G.get((i+a,j+b),())),default=None,key=lambda v:v[0])
    if not B or B[0]>15:continue
    used+=1;u=B[1];side=1 if (q[0]-u[0][0])*-u[3][1]+(q[1]-u[0][1])*u[3][0]>0 else -1;run[u[1],side].append((u[2],H))
power={}
for (ri,sd),L in run.items():
    L.sort();n=len(L);tot=sum(math.dist(a,b) for a,b in zip(RD[ri]['p'],RD[ri]['p'][1:]))
    if RD[ri]['k']=='service' and n<2:continue
    out=[[L[0][0],L[0][0],L[0][1],1]]
    for s,h in L[1:]:
        if s-out[-1][1]>80:out.append([s,s,h,1])
        else:out[-1][1]=s;out[-1][2]=out[-1][2] or h;out[-1][3]+=1
    for a,b,h,c in out:
        a=0 if a<30 else round(a/10)*10;b=round(tot) if tot-b<30 else round(b/10)*10
        power.setdefault(ri,[]).append([a,b,sd,int(h)])
# one line of poles for each stretch: keep the side with more of them, unless both are well used
print('overhead poles seen',used,'roads with overhead power',len(power),collections.Counter(RD[i]['k'] for i in power))
nm=collections.defaultdict(float)
for i,L in power.items():
    for a,b,_,h in L:nm[RD[i].get('n')]+=b-a
print({k:round(nm.get(k,0)) for k in('Queen Street','Adelaide Street','Ann Street','Roma Street','George Street','Edward Street','Coronation Drive','Milton Road','Kelvin Grove Road','Petrie Terrace','Caxton Street','Brunswick Street','Wickham Street','Boundary Street','Melbourne Street','Gregory Terrace','Wickham Terrace','Bowen Bridge Road','James Street','Main Street','St Pauls Terrace','Musgrave Road')})
# ---- shops and street-level places
CAT={'restaurant':'food','cafe':'cafe','fast_food':'food','bar':'bar','pub':'pub','nightclub':'bar','bank':'bank','pharmacy':'chem','chemist':'chem','post_office':'bank','convenience':'conv','supermarket':'super','alcohol':'bottle','clothes':'cloth','shoes':'cloth','boutique':'cloth','jewelry':'cloth','bag':'cloth','fashion_accessories':'cloth','tailor':'cloth','hairdresser':'hair','beauty':'hair','massage':'hair','tattoo':'hair','bakery':'cafe','newsagent':'conv','car':'car','car_repair':'car','motorcycle':'car','vacant':'lease','hotel':'hotel','hostel':'hotel','motel':'hotel','clinic':'chem','dentist':'chem','doctors':'chem','estate_agent':'office','travel_agency':'office','fuel':'fuel','theatre':'bar','cinema':'bar'}
P=[];seen=set()
el=load('data/streets/osm_streets.json')
inside=lambda x,z:M['xmin']+5<x<M['xmax']-5 and M['zmin']+5<z<M['zmax']
for e in el:
    t=e.get('tags',{});c=e.get('center') or e
    if 'lat' not in c or not(t.get('name') or t.get('shop')=='vacant'):continue
    v=next((t[k] for k in('shop','amenity','tourism','office','leisure') if t.get(k)),None)
    if not v or v in('mall','place_of_worship','school','university','college','hospital','library','department_store','attraction','museum','gallery','information','bench','parking') or t.get('disused') or t.get('level','0').split(';')[0].lstrip('-').replace('.','').isdigit() and float(t.get('level','0').split(';')[0])>=1:continue
    k=CAT.get(v) or ('office' if t.get('office') else 'shop');x,z=pw(c['lon'],c['lat'])
    if not inside(x,z):continue
    n=(t.get('brand') or t.get('name') or 'For Lease')
    if len(n)>26:n=(t.get('name:en') or n).split(' - ')[0].split(' | ')[0]
    q=(n,round(x/20),round(z/20))
    if q in seen:continue
    seen.add(q);P.append([round(x,1),round(z,1),n[:30],k])
print('street-level places',len(P),collections.Counter(p[3] for p in P).most_common())
# ---- council signal sites with no lights near them on the map
N=[n for n in S['roadnodes'] if n['k']=='traffic_signals'];add=[]
for s in json.load(open('data/streets/bcc_signals.json')):
    g=s['geo_point_2d']
    if not g:continue
    x,z=pw(g['lon'],g['lat'])
    if inside(x,z) and min(math.dist((x,z),(n['x'],n['z'])) for n in N)>45:add.append([round(x,1),round(z,1)])
print('council sites without lights',add)
json.dump({'lanes':lanes,'turn':turn,'bus':bus,'power':power,'shops':P,'signals':add},open('data/streets.json','w',encoding='utf8'),separators=(',',':'),ensure_ascii=False)
import os;print(os.path.getsize('data/streets.json'))
