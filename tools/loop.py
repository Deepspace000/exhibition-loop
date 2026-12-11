import sys,json,collections; sys.path.insert(0,__file__.rsplit('\\',2)[0].replace('/','\\')+'\\tools' if False else 'tools')
from graph import *
els=load(); byid={e['id']:e for e in els if e['type']=='way'}
def build2(excl=lambda t:False, services=(None,'crossover')):
    pos={};adj=collections.defaultdict(list)
    for e in els:
        if e['type']=='way' and e['tags'].get('railway')=='rail' and e['tags'].get('service') in services and not excl(e['tags']):
            for n,p in zip(e['nodes'],e['geometry']): pos[n]=(p['lat'],p['lon'])
            for a,b in zip(e['nodes'],e['nodes'][1:]):
                w=hav(pos[a],pos[b]);adj[a].append((b,w,e['id']));adj[b].append((a,w,e['id']))
    return pos,adj
noCRR=lambda t:'Cross River' in t.get('name','')
def cen(id):
    g=byid[id]['geometry']; return (sum(p['lat'] for p in g)/len(g),sum(p['lon'] for p in g)/len(g))
