# Street detail from OpenStreetMap: shops and offices with their street address, signals, crossings, power poles and lines, street furniture. Writes data/streets/osm_streets.json
import json,urllib.request,urllib.parse,time
B='-27.4835,153.0078,-27.4358,153.0462'
q=f'''[out:json][timeout:120];(nwr[shop]({B});nwr[amenity~"^(restaurant|cafe|fast_food|bar|pub|bank|pharmacy|clinic|doctors|dentist|post_office|theatre|cinema|nightclub|police|fire_station|place_of_worship|fuel|library|courthouse|school|college|university|hospital|veterinary|gym|marketplace|bureau_de_change|car_wash|car_rental)$"]({B});nwr[office]({B});nwr[tourism~"hotel|motel|hostel|museum|gallery|apartment"]({B});nwr[leisure~"fitness_centre|sports_centre|bowling_alley"]({B});nwr[building][name]({B}););out tags center;
(node[power]({B});way[power~"line"]({B}););out body;>;out skel qt;
(node[highway~"traffic_signals|crossing|stop|give_way|bus_stop|street_lamp|speed_camera"]({B}););out body;
(way[highway][lanes]({B});way[highway][surface]({B}););out body geom;
(node[amenity~"bench|post_box|telephone|waste_basket|bicycle_parking"]({B});node[barrier~"bollard|gate"]({B}););out body;'''
for u in ('https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter'):
    for k in range(2):
        try:
            r=urllib.request.urlopen(urllib.request.Request(u,urllib.parse.urlencode({'data':q}).encode(),{'User-Agent':'street-model/1.0'}),timeout=150).read();open('data/streets/osm_streets.json','wb').write(r);print(u,len(r));raise SystemExit
        except Exception as e: print(u,str(e)[:120]);time.sleep(15)
