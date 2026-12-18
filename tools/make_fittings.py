# Where Brisbane City Council has traffic lights (open data, CC BY 4.0) -> src/signalsites.js, read by src/fittings.js for the suburbs that are only streets.
# Needs data/streets/bcc_signals.json (tools/fetch_power.py).   python tools/make_fittings.py
import json, os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
P = sorted({(round((q['lon'] - 153.027) * 98782.386), round(-(q['lat'] + 27.455) * 110750)) for q in (s['geo_point_2d'] for s in json.load(open('data/streets/bcc_signals.json'))) if q})
open('src/signalsites.js', 'w', encoding='utf8', newline='\n').write('// Made by tools/make_fittings.py from Brisbane City Council open data (CC BY 4.0): x, z in metres of each set of traffic lights.\nexport const SITES = [' + ','.join(f'{x},{z}' for x, z in P) + '];\n')
print(len(P), 'sites', os.path.getsize('src/signalsites.js'), 'bytes')
