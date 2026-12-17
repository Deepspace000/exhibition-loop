"""Adds the shops, cafes, offices and hotels of the Overture places list to a section's shops.json, where OpenStreetMap knows few.   python tools/more_shops.py bribie deepbay
First fetch the list: python -m overturemaps download --bbox=W,S,E,N -f geojson --type=place -o data/<folder>/places.geojson
Left out: trades and services run from a home, and listings that stand alone among houses, unless they are a corner store, a cafe or the like."""
import json, math, os, sys, collections
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data'); gx = lambda lo, la: ((lo - 153.027) * 98782.386, -(la + 27.455) * 110750)
KIND = {'restaurant': 'restaurant', 'casual_eatery': 'fast_food', 'fast_food_restaurant': 'fast_food', 'cafe': 'cafe', 'coffee_shop': 'cafe', 'bar': 'bar', 'pub': 'pub', 'convenience_store': 'convenience', 'grocery_store': 'convenience', 'food_and_beverage_store': 'bakery', 'pharmacy_and_drug_store': 'pharmacy',
        'bank_or_credit_union': 'bank', 'gas_station': 'fuel', 'fueling_station': 'fuel', 'fashion_and_apparel_store': 'clothes', 'flowers_and_gifts_store': 'gift', 'second_hand_store': 'second_hand', 'sporting_goods_store': 'sports', 'arts_crafts_and_hobby_store': 'craft', 'books_music_and_video_store': 'books', 'toys_and_games_store': 'toys',
        'electronics_store': 'electronics', 'hardware_home_and_garden_store': 'hardware', 'animal_and_pet_store': 'pet', 'specialty_store': 'gift', 'discount_store': 'variety_store', 'personal_or_beauty_service': 'hairdresser', 'personal_care_and_beauty_store': 'hairdresser', 'laundry_service': 'laundry', 'real_estate_service': 'estate_agent', 'travel_service': 'travel_agency',
        'dental_clinic': 'dentist', 'primary_care_or_general_clinic': 'doctors', 'vision_or_eye_care_clinic': 'optician', 'hotel': 'hostel', 'motel': 'hostel', 'resort': 'hostel'}
ALONE = {'restaurant', 'fast_food', 'cafe', 'bar', 'pub', 'convenience', 'fuel', 'hostel'}
for k in sys.argv[1:]:
    f = f'{D}/{k}/shops.json'; o = f'{D}/{k}/shops_osm.json'
    if not os.path.exists(o): os.replace(f, o)
    J = json.load(open(o, encoding='utf8')); have = []
    for e in J['elements']:
        c = e.get('center') or e
        if 'lat' in c and e.get('tags', {}).get('name'): have.append((*gx(c['lon'], c['lat']), e['tags']['name'].lower()))
    trade = [gx(*f_['geometry']['coordinates'][0][0][:2]) for f_ in json.load(open(f'{D}/{k}/overture_buildings.geojson', encoding='utf8'))['features'] if f_['geometry']['type'] == 'Polygon' and (f_['properties'].get('subtype') == 'commercial' or f_['properties'].get('class') in ('retail', 'commercial', 'supermarket', 'hotel'))]
    P = []
    for q in json.load(open(f'{D}/{k}/places.geojson', encoding='utf8'))['features']:
        p = q['properties']; n = (p.get('names') or {}).get('primary') or ''; v = KIND.get(p.get('basic_category')); lo, la = q['geometry']['coordinates'][:2]
        if v and n and '�' not in n and len(n) < 40 and p.get('confidence', 0) >= .75: P.append((*gx(lo, la), n, v, lo, la))
    got = []
    for x, z, n, v, lo, la in P:
        if any(math.hypot(x - a, z - b) < 60 and (m in n.lower() or n.lower() in m) for a, b, m in have): continue
        crowd = sum(math.hypot(x - a[0], z - a[1]) < 60 for a in P) - 1 + sum(math.hypot(x - a, z - b) < 60 for a, b, _ in have) + 2 * any(math.hypot(x - a, z - b) < 35 for a, b in trade)
        if crowd < 3 and v not in ALONE: continue
        have.append((x, z, n.lower())); got.append(v); J['elements'].append({'type': 'node', 'id': -len(got), 'lat': la, 'lon': lo, 'tags': {'name': n, 'shop': v}})
    json.dump(J, open(f, 'w', encoding='utf8'), ensure_ascii=False); print(k, 'added', len(got), dict(collections.Counter(got)))
