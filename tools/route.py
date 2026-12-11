import sys,json; sys.path.insert(0,'tools')
from loop import *
def mk(dirn):
    bad=' Up' if dirn=='D' else ' Down'
    return build2(lambda t:'Cross River' in t.get('name','') or t.get('name','').endswith(bad))
STN={'Roma':(-27.46498,153.01835),'RomaP4':cen(482267976),'Central':cen(455180973),'Valley':cen(455181471),'Bowen':cen(219366863),'Exh':(-27.4501081,153.0311046)}
def leg(dirn,a,b,na=None,nb=None):
    pos,adj=mk(dirn)
    na=na or nearest(pos,STN[a],adj); nb=nb or nearest(pos,STN[b],adj)
    d,p=dijk(adj,na,nb); return pos,d,p
def seqnames(p):
    seq=[]
    for w in p[1]:
        t=byid[w]['tags'];n=(t.get('name','?'),t.get('service'))
        if not seq or seq[-1]!=n: seq.append(n)
    return seq
if __name__=='__main__':
    tot=0
    for dirn,a,b in [('D','RomaP4','Central'),('D','Central','Valley'),('D','Valley','Bowen'),('U','Bowen','Exh'),('U','Exh','Roma')]:
        pos,d,p=leg(dirn,a,b)
        print(a,b,round(d) if d else None, seqnames(p) if p else None); tot+=d or 0
    print(tot)
