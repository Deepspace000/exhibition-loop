import json, subprocess, sys, time, os
S,W,N,E = [float(x) for x in sys.argv[1:5]] if len(sys.argv)>4 else (-27.474,153.008,-27.436,153.046)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', os.environ.get('FOLDER', 'doom'))
EPS = ["https://overpass-api.de/api/interpreter","https://maps.mail.ru/osm/tools/overpass/api/interpreter","https://overpass.kumi.systems/api/interpreter"]
def run(q):
    for attempt in range(int(os.environ.get('TRIES', '4'))):
        for ep in EPS:
            try:
                r = subprocess.run(["curl","-s","-m","200","-A","map-research/1.0","--data-urlencode","data="+q,ep],capture_output=True)
                d = json.loads(r.stdout)
                if 'elements' in d: return d, ep
            except Exception: pass
        time.sleep(min(90,15*(attempt+1)))
    raise SystemExit("failed: "+q[:80])
def tiles(nx,ny):
    for i in range(nx):
        for j in range(ny):
            yield (S+(N-S)*i/nx, W+(E-W)*j/ny, S+(N-S)*(i+1)/nx, W+(E-W)*(j+1)/ny)
TL = [int(q) for q in os.environ.get('TILES', '2,2').split(',')]
def fetch(name, tmpl, nx=1, ny=1):
    if os.environ.get('MORE') and os.path.exists(os.path.join(OUT, name + '.json')): return      # MORE=1: only what is still missing
    els = {}
    for (s,w,n,e) in tiles(nx,ny):
        bb = f"{s:.6f},{w:.6f},{n:.6f},{e:.6f}"
        d, ep = run("[out:json][timeout:180];"+tmpl.replace("BBOX",bb))
        for el in d['elements']: els[(el['type'],el['id'])] = el
        print(name, bb, len(d['elements']), ep, flush=True)
    out = {"bbox":[S,W,N,E],"source":"OpenStreetMap via Overpass, ODbL","elements":list(els.values())}
    json.dump(out, open(os.path.join(OUT,name+'.json'),'w'), separators=(',',':'))
    print("WROTE", name, len(els))
R = '["railway"]["railway"!="tram"]'
fetch('rail', f'(way{R}(BBOX);node{R}(BBOX);way["public_transport"="platform"](BBOX);node["public_transport"~"platform|station|stop_position"](BBOX);relation["public_transport"="stop_area"](BBOX););out body geom;')
fetch('buildings', '(way["building"](BBOX);relation["building"](BBOX);way["building:part"](BBOX););out body geom;', *TL)
fetch('roads', 'way["highway"](BBOX);out body geom;', *TL)
fetch('landuse', '''(way["landuse"](BBOX);relation["landuse"](BBOX);way["leisure"](BBOX);relation["leisure"](BBOX);node["leisure"](BBOX);way["natural"](BBOX);relation["natural"](BBOX);node["natural"="tree"]["natural"!=""](BBOX);way["waterway"](BBOX);relation["waterway"](BBOX);way["water"](BBOX););out body geom;''', *TL)
