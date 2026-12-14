# Finds a place for each flower bed in the Spectacle Garden: beside a path, clear of paths, buildings and the other beds. Prints the BEDS list for src/terminals.js.
import json,math,random
S=json.load(open('data/scene.json')); G=json.load(open('art/astra-Roma-Street-Gardens/garden.json'))
P=next(a for a in S['areas'] if a.get('n')=='Spectacle Garden')['p']
W=[(r['p'],r['w']) for r in S['roads'] if any(-850<q[0]<-715 and 800<q[1]<935 for q in r['p'])]+[(b['p']+b['p'][:1],3) for b in S['buildings'] if any(-850<q[0]<-715 and 800<q[1]<935 for q in b['p'])]
B=[b['p'] for b in S['buildings'] if any(-850<q[0]<-715 and 800<q[1]<935 for q in b['p'])]
def ins(x,z,P=P):
    c=False
    for (a,b),(d,e) in zip(P,P[1:]+P[:1]):
        if (b>z)!=(e>z) and x<(d-a)*(z-b)/(e-b)+a: c=not c
    return c
def near(x,z):
    m=(99,0)
    for p,w in W:
        for a,b in zip(p,p[1:]):
            dx,dz=b[0]-a[0],b[1]-a[1];l=dx*dx+dz*dz or 1;t=max(0,min(1,((x-a[0])*dx+(z-a[1])*dz)/l));X,Z=a[0]+dx*t,a[1]+dz*t;d=math.hypot(X-x,Z-z)-w/2
            if d<m[0]: m=(d,math.atan2(X-x,Z-z))
    return m
ext={g['id']:g for g in G}; random.seed(5); out=[['colour_wheel',-812.5,845.5,0]]
def corners(id,x,z,y):
    g=ext[id]; c,s=math.cos(y),math.sin(y); R=[]
    for u in (-1,-.5,0,.5,1):
        for v in (-1,-.4,.4,1):
            a=u*max(-g['min'][0],g['max'][0]); b=v*max(-g['min'][2],g['max'][2])
            if abs(u)==1 and abs(v)==1: a*=.8;b*=.8
            R.append((x+c*a+s*b,z-s*a+c*b))
    return R
taken=[corners(*out[0])]
for ids in (['peacock','barrel','ribbon','crescent','tropics','rosettes'],['rosettes','ribbon','crescent','tropics'],['ribbon','rosettes','crescent','rosettes']):
    for id in ids:
        best=None
        for _ in range(9000):
            x,z=random.uniform(-838,-727),random.uniform(814,922); d,y=near(x,z)
            if d<2 or d>7: continue
            C=corners(id,x,z,y)
            if not all(ins(*q) and near(*q)[0]>.35 and not any(ins(*q,b) for b in B) for q in C): continue
            if min(math.hypot(a[0]-b[0],a[1]-b[1]) for T in taken for a in T for b in C)<1.2: continue
            same=min([math.hypot(o[1]-x,o[2]-z) for o in out if o[0]==id] or [60]); sc=min(same,60)*.5+min(min(math.hypot(o[1]-x,o[2]-z) for o in out),25)-d*2
            if best is None or sc>best[0]: best=(sc,x,z,y,C)
        if best: out.append([id,round(best[1],1),round(best[2],1),round(best[3],2)]); taken.append(best[4])
        else: print('no room',id)
print('export const BEDS = ['+', '.join("['%s', %s, %s, %s]"%tuple(o) for o in out)+'];')
