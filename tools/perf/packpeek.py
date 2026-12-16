# What takes the space inside the packs: python tools/perf/packpeek.py [square ...]
import sys,os,zlib,json,struct,collections
F=[f'data/packs/{k.replace(",","_")}.bin' for k in sys.argv[1:]] or ['data/packs/'+f for f in os.listdir('data/packs') if f.endswith('.bin')]
C=collections.defaultdict(lambda:[0,0,0]); T=0
for f in F:
    z=open(f,'rb').read(); T+=len(z); b=zlib.decompress(z,-15); n=struct.unpack('<I',b[:4])[0]; H=json.loads(b[4:4+n]); at=4+n; C['header'][1]+=n; C['header'][2]+=len(zlib.compress(b[4:4+n],9))
    def eat(k,l):
        global at
        q=b[at:at+l]; at+=l; C[k][0]+=1; C[k][1]+=l; C[k][2]+=len(zlib.compress(q,9)) if l else 0
    for m in H['m']:
        c=m['c']; nm=(m['n'] or '(none)')
        if m.get('i'):
            for j,q in enumerate(m['q']+m.get('k',[])): eat(nm+' '+('xyzrabcdefgh'[j] if j<len(m['q']) else 'colour'),0 if not q[1] else c if q[2]==8 else c*2)
        else:
            for a,s,t,Q in [(*q,None)[:4] for q in m['a']]:
                for j in range(s): eat(f'{nm} {a}{j}',c if t!='f' else 0 if not Q[j][1] else c if Q[j][2]==8 else c*2)
            eat(nm+' index',m['x']*m['w'])
    assert at==len(b),(at,len(b))
print(len(F),'packs',round(T/1e6,2),'MB'); 
G=collections.Counter()
for k,v in C.items(): G[k.rsplit(' ',1)[0]]+=v[2]
print('by name KB',[(k,v//1000) for k,v in G.most_common(14)]); print('\n'.join(f'{v[2]//1000:7d} KB of {v[1]//1000:7d}  {k}' for k,v in sorted(C.items(),key=lambda q:-q[1][2])[:44]))
