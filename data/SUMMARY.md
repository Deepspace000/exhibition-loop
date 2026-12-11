# Exhibition loop - OSM rail data summary

Source: OpenStreetMap via Overpass (snapshot 2026-12-11), bbox S-27.474 W153.008 N-27.436 E153.046. The bbox already holds all five stations, Wilston (north edge), Mayne junctions, Normanby fork and the Roma St west throat, so it was not widened. Endpoints used: overpass-api.de, kumi (down, DB error), maps.mail.ru mirror (some tiles).

## Files (data/)
| file | elements |
|---|---|
| rail.json | 1495 (610 ways, 867 nodes, 18 stop_area relations) - all railway=* except tram, plus public_transport platforms/stations/stop_positions |
| buildings.json | 9647 (9591 ways, 56 relations; 575 have height, 1446 building:levels, 1040 name) |
| roads.json | 10561 ways (all highway=*) |
| landuse.json | 4543 (landuse/leisure/natural/waterway/water + 366 named POI nodes within 150 m of rail) |
| loop_path.json | my derived loop centreline (5 legs, coords, way ids, 100 m track-count samples) |
All files have full geometry (`out body geom`) and are valid JSON. Scripts in tools/ (fetch.py, fetch_poi.py, graph.py, route.py, analyse.py).

## Geography of the loop (important)
- Roma St -> Central -> Fortitude Valley -> Bowen Hills is the Inner City / Suburban lines ("Suburban Line Down/Up", "Suburban Line Loop", "Inner City Line").
- The return is the old **North Coast Line** (OSM names "North Coast Line Up/Down"): Bowen Hills -> Mayne junctions (-27.442..-27.444, 153.036..153.038) -> Exhibition (-27.4501, 153.0311) -> Normanby (-27.459, 153.015) -> "Main Line - North Coast Line Fork" -> Roma St west throat. "Exhibition line" is not a separate name in the data.
- Roma St is entered from the west on the Main Line fork, so the loop passes through the station as a through route.

## Loop length (derived by shortest path on rail graph, direction-restricted, CRR excluded)
Roma St -> Central 761 m; Central -> Valley 1312 m; Valley -> Bowen Hills 1353 m; Bowen Hills -> Exhibition 1691 m; Exhibition -> Roma St 3231 m. **Total ~8348 m (8.35 km)**. Endpoints are platform centroids / node snaps (within ~15 m); the Bowen Hills leg crosses from the Down to the Up side via crossovers at Mayne, so +-100 m uncertainty.

## Parallel tracks (100 m samples, parallel segments within 30 m, 2.2 m lateral clustering)
- Roma St -> Central: 5 tracks at Roma St, 2-3 in the tunnel approach (2 Suburban + loop pair merge).
- Central -> Valley: 5-6 at Central, 1-2 mid-tunnel (readings noisy), 4 on the Valley approach (Suburban + Inner City pairs, tunnels -1/-2).
- Valley -> Bowen Hills: 4 tracks throughout.
- Bowen Hills -> Mayne -> Exhibition: 4 (Bowen), up to 7 in the Mayne throat/yard fan, then 3, then 2.
- Exhibition -> Normanby -> Roma St: mostly 2 (North Coast Up+Down), 3-4 at Normanby fork, 5 into Roma St.
Counts near junctions/yards are inflated by crossovers and yard roads (service=yard excluded only from the main set, but sidings may overlap).

## Tunnels and bridges (layer tags)
Tunnels (tunnel=yes): Inner City Line Down/Up layer -1 (~1.6 km each, Central to Valley area), -2 (156 m Up), -3 (36 m Down at Central); Suburban Line Down/Up layer -1 (~1.5 / 1.0 km), -2 (123 m Down, 757 m Up near Valley); Suburban Line Loop Down/Up -1/-2 at Central; Gold Coast Line -1 (~105 m, west of Roma); crossovers -1.
Bridges (bridge=yes): North Coast Line Up/Down layer 1, ~147 m at Exhibition (-27.4493,153.032); Roma St west: Main/Suburban lines 23 m layer 1 (-27.4653,153.0157); Merivale Bridge 280 m (outside loop); Gold Coast Line layer 1/2 (outside loop); Mayne Freight Bypass layer 2 (679 m, -27.4404,153.0389).
Along the loop path only: tunnels at Central (-1, -2), Central-Valley, Valley and Bowen Hills approach (layer -1/-2); bridges at Exhibition (layer 1) and Roma St west throat (layer 1).

## Platforms (ways with railway=platform; lengths from geometry)
- Roma Street: 2 (737 m?!), 3 (798 m?!), 4 (325), 5 (316), 6 (328), 7 (320), 8 (322), 9 (321), 10 (839 m?!). Lengths of 2, 3, 10 look wrong (polygon spans too much) - doubtful. Stop nodes "Roma Street 2..10".
- Central: 1-6, ~315-321 m each (layer -1).
- Fortitude Valley: 1 (286), 2 (287), 3 (270), 4 (271), layer -1.
- Bowen Hills: 1 (319), 2 (319), 3 (326), 4 (326).
- Exhibition: **no platform ways** - only the station node (id 1875506650). Two unnamed platform ways ref 1/2 (~75 m) at -27.4497,153.0246 are unexplained.
- Also present: Normanby platforms 1/2 (118/71 m, busway/CRR-related), Wilston 1/2 (~325 m), busway/ferry/bus platforms (not rail).
- Platform ways have no `tracks`/`train` tags; platform refs follow ref=*.

## Junctions
- Mayne (Bowen Hills north): switch 26336828 (-27.44418,153.03593) where Mayne Fork meets North Coast Line Up; switch 11164014603; 359350752 (-27.4421,153.0378) Inner City Line Up / North Coast Up; 10797020622 (-27.44435,153.03752); 77690626 (-27.44343,153.03757); railway_crossing diamonds 9706715801, 9586874062, 255786712.
- Normanby / Roma St west: 315274723 (-27.4609,153.0152), 558879302, 315274846 (all railway:switch=default) joining the Main Line - North Coast Line Fork; 4750803649 (turnout_side=left), 4952065863, 4952065864, 256003880 (Suburban Line Down/Loop). Triangle-like geometry is represented by Fork Up/Down plus crossover ways.
- Switch nodes overall: 193 (160 untagged type, 32 default, 1 double_slip), only 25 have turnout_side.
- Also railway_crossing (25), level_crossing (69 - includes yards), hirail_access (13), buffer_stop (13).

## Signals (railway=signal): only 16 in the whole bbox - incomplete
Refs exist on 8: RS 85, RS 83, ME 36, ME 30, ME 28, CL 17, CL 11, CL 13. Tags used: railway:signal:main=AU:QLD:main (light, states YGYR/R), direction, position, route (feather / theatre_box), railway:signal:speed_limit_distant, railway:signal:stop (stop-position signs at Roma platforms, states 3;6).
Sample (all 16; no signals mapped at Valley, Bowen platforms, Exhibition, Normanby):
- RS 85 26335284 -27.46539,153.01995 dir=forward pos=right YGYR
- ME 36 359350586 -27.43986,153.03900 dir=backward pos=right YGYR
- (no ref) 359350696 -27.44106,153.03863 dir=forward pos=left AU:QLD:ahead
- ME 30 1846251020 -27.43733,153.04031 dir=forward pos=left YGYR
- ME 28 1846251021 -27.43733,153.04026 dir=backward pos=left YGYR
- CL 17 13114522486 -27.46501,153.02669 dir=forward pos=right YGYR
- CL 11 13114522487 -27.46525,153.02675 dir=forward pos=left YGYR
- (no ref) 13114522488 -27.46506,153.02673 dir=backward pos=right YGYR
- CL 13 13114522489 -27.46530,153.02678 dir=forward pos=right R
- RS 83 13739238023 -27.46536,153.01997 dir=backward pos=right R
- (no ref) 13739238024 -27.46490,153.01853 dir=forward pos=right AU:QLD:stop_position
- (no ref) 13739238025 -27.46494,153.01853 dir=backward pos=right AU:QLD:stop_position
- (no ref) 13739238026 -27.46475,153.01858 dir=backward pos=right AU:QLD:stop_position
- (no ref) 13739238027 -27.46510,153.01848 dir=backward pos=left AU:QLD:stop_position
- (no ref) 13739238028 -27.46513,153.01845 dir=forward pos=left AU:QLD:stop_position
- (no ref) 13739238029 -27.46529,153.01840 dir=backward pos=left AU:QLD:stop_position

## maxspeed (km/h) on main rail ways
Values present: 15, 20, 25, 30, 40, 50, 60, 70, 80, 90; none on 28 main ways. By section: Roma St platforms 25-40; Central 25; Central-Valley tunnels 25-80 (80 near Valley); Valley-Bowen 40-60; Mayne throat 25-40; Exhibition line 50; Normanby/Roma fork 25-60 (several ways have no value). electrified=contact_line on nearly all; gauge 1067 (some dual 1067;1435).

## Cross River Rail (CRR) - keep separate
- Tunnel: two ways `railway=construction` + tunnel=yes layer -3, names "Cross River Rail Up" (5509 m, from Normanby -27.4576,153.0205) and "Down" (5924 m), opening_date=2026-06-30, construction=rail, width 6, voltage 25000 (still tagged under construction in OSM as of snapshot).
- Surface portal bits: 8 more ways railway=construction (cutting/covered, opening_date 2024-12-31, around -27.4556,153.0238) and 1 untagged-name construction way.
- At Exhibition, 4 ways are already `railway=rail` named "Cross River Rail Up" (8600930 685 m, 1230220437, 1302689987, 1302689988 bridge layer 1) next to the Exhibition station node. Filter by name~"Cross River" or railway=construction to separate; my loop excludes them.
- CRR stations are not mapped as rail stations (no railway=construction nodes); Exhibition station node is tagged as ordinary railway=station.

## Gaps and doubts
- Exhibition station has no platforms; signals sparse (16); no milestone nodes; 'tracks' tag absent on all ways (counts derived geometrically).
- Platform lengths for Roma St 2, 3, 10 implausible; loop length depends on snapping at Roma St and Bowen Hills.
- Rail names Up/Down used to restrict direction; some unnamed ways bridge gaps (e.g. 23631199).
- Yard (Mayne, 18 km of service=yard ways) is included in rail.json; filter on service.
- buildings: most have no height; levels on ~15%.
