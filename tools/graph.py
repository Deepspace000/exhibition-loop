import json, math, heapq, collections
def hav(a,b):
    R=6371000; p1=math.radians(a[0]);p2=math.radians(b[0])
    dl=math.radians(b[1]-a[1]); dp=p2-p1
    h=math.sin(dp/2)**2+math.cos(p1)*math.cos(p2)*math.sin(dl/2)**2
    return 2*R*math.asin(math.sqrt(h))
def load(path='data/rail.json'):
    return json.load(open(path))['elements']
def build(els, services=(None,'crossover'), kinds=('rail',)):
    pos={}; adj=collections.defaultdict(list); wayof={}
    for e in els:
        if e['type']=='way' and e['tags'].get('railway') in kinds and e['tags'].get('service') in services:
            ns=e['nodes']; g=e['geometry']
            for n,p in zip(ns,g): pos[n]=(p['lat'],p['lon'])
            for a,b in zip(ns,ns[1:]):
                w=hav(pos[a],pos[b]); adj[a].append((b,w,e['id'])); adj[b].append((a,w,e['id']))
    return pos,adj
def dijk(adj,s,t):
    dist={s:0};prev={};h=[(0,s)]
    while h:
        d,u=heapq.heappop(h)
        if u==t: break
        if d>dist.get(u,1e18): continue
        for v,w,wid in adj[u]:
            nd=d+w
            if nd<dist.get(v,1e18): dist[v]=nd;prev[v]=(u,wid);heapq.heappush(h,(nd,v))
    if t not in dist: return None,None
    path=[t];ways=[]
    while path[-1]!=s: u,w=prev[path[-1]];path.append(u);ways.append(w)
    return dist[t],(path[::-1],ways[::-1])
def nearest(pos,ll,adj):
    return min((n for n in pos if adj[n]),key=lambda n:hav(pos[n],ll))
