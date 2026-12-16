# The finer shapes of the Gold Coast (beaches, canals, lakes, bush, parks, golf courses, built-up land) from OpenStreetMap, tile by tile. Raw answers go to data/region/gc (not published).
# Run:  python tools/fetch_goldcoast.py      (again after a stop: only what is missing)
import json, os, urllib.request, urllib.parse, time
EP = ['https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter']; os.makedirs('data/region/gc', exist_ok=True)
S0, N0, W0, E0, NI, NJ = -28.185, -27.70, 153.185, 153.565, 4, 5
for j in range(NJ):
    for i in range(NI):
        f = f'data/region/gc/{i}_{j}.json'
        if os.path.exists(f): continue
        b = f'{S0 + (N0 - S0) * j / NJ:.5f},{W0 + (E0 - W0) * i / NI:.5f},{S0 + (N0 - S0) * (j + 1) / NJ:.5f},{W0 + (E0 - W0) * (i + 1) / NI:.5f}'
        q = f'[out:json][timeout:170];(wr["natural"~"^(water|beach|sand|wood|scrub|wetland|heath|grassland|bare_rock)$"]({b});wr["landuse"~"^(forest|residential|commercial|retail|industrial|grass|recreation_ground|farmland|meadow|reservoir|quarry|cemetery)$"]({b});wr["leisure"~"^(park|golf_course|nature_reserve|pitch)$"]({b});wr["waterway"~"^(riverbank|dock)$"]({b}););out geom;'
        for n in range(14):
            try:
                r = urllib.request.urlopen(urllib.request.Request(EP[n % 2], urllib.parse.urlencode({'data': q}).encode(), {'User-Agent': 'osm-region-fetch/1.0'}), timeout=190).read(); d = json.loads(r)
                if 'error' in d.get('remark', ''): raise ValueError(d['remark'])
                open(f, 'wb').write(r); print(i, j, len(d['elements']), len(r) // 1000, 'KB', flush=True); break
            except Exception as e: print(i, j, n, str(e)[:90], flush=True); time.sleep(min(60, 10 + 6 * n))
        time.sleep(3)
