# Real power poles and overhead wires (Energex open network map) and council signal sites. Writes data/streets/energex_<layer>.json and bcc_signals.json
import json,urllib.request,urllib.parse,sys
U='https://services.arcgis.com/bfVzktoY0OhzQCDj/arcgis/rest/services/Network_Energex/FeatureServer'
def g(u): return json.loads(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'street-model/1.0'}),timeout=90).read())
m=g(U+'?f=json'); L=[(l['id'],l['name'],l.get('geometryType')) for l in m['layers']]; print(m.get('copyrightText','')[:200]); print((m.get('serviceDescription') or m.get('description') or '')[:400])
BB='153.0078,-27.4835,153.0462,-27.4358'
for i,n,t in L:
    b={'f':'json','where':'1=1','geometry':BB,'geometryType':'esriGeometryEnvelope','inSR':4326,'outSR':4326,'outFields':'*','spatialRel':'esriSpatialRelIntersects'}
    try: c=g(f'{U}/{i}/query?'+urllib.parse.urlencode({**b,'returnCountOnly':'true'}))['count']
    except Exception as e: print(i,n,str(e)[:80]); continue
    F=[]; o=0
    while c and o<c and c<60000:
        d=g(f'{U}/{i}/query?'+urllib.parse.urlencode({**b,'resultOffset':o,'resultRecordCount':2000}))['features']
        if not d: break
        F+=d;o+=len(d)
    print(i,n,t,c,len(F),F[0]['attributes'] if F else '')
    if F: json.dump({'name':n,'features':F},open(f'data/streets/energex_{i}.json','w'))
S=g('https://data.brisbane.qld.gov.au/api/explore/v2.1/catalog/datasets/traffic-management-signal-locations/exports/json'); json.dump(S,open('data/streets/bcc_signals.json','w')); print(len(S),S[0])
